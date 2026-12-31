// Todo lo que hay que pasar antes de subir a main, en una orden: `pnpm antes-de-subir`.
// Pasa las pruebas de lo que toca el cambio (lib/pruebas-afectadas.mjs) y la batería completa la primera vez de cada
// día en cada equipo, cuando el cambio toca piezas comunes o si se pide con `--todo`.
// Las pruebas van a la vez que lo demás (tipos, lint y build, uno detrás de otro, para ocupar solo
// un proceso más). Si otro agente ya está con la suya en este equipo, espera: dos juntas tardan más del doble.
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pruebasAfectadas } from './lib/pruebas-afectadas.mjs';

const TURNO = path.join(os.tmpdir(), 'toldos-testar-bateria.pid');
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const segundos = (desde) => `${Math.round((performance.now() - desde) / 1000)} s`;

/** El proceso que tiene el turno, o null si nadie lo tiene o el que lo tenía ya no existe. */
function ocupado() {
  try {
    const pid = Number(readFileSync(TURNO, 'utf8'));
    if (!pid) return null;
    process.kill(pid, 0);
    return pid;
  } catch (e) {
    return e.code === 'EPERM' ? 'otro usuario' : null;
  }
}

async function pedirTurno() {
  for (let avisado = false; ;) {
    try {
      writeFileSync(TURNO, String(process.pid), { flag: 'wx' });
      return;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
    const quien = ocupado();
    if (quien === null) { rmSync(TURNO, { force: true }); continue; }
    if (!avisado) console.log(`  … otra batería en marcha (proceso ${quien}): espero a que acabe`);
    avisado = true;
    await espera(2000);
  }
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter(Boolean);

// La última batería completa que pasó en este equipo. Lo que se escapara al elegir pruebas sale al día siguiente.
const ULTIMA = 'node_modules/.cache/bateria-completa.txt';
const hoy = new Date().toLocaleDateString('sv-SE');

/** Lo que hay sin subir, con commit o sin él, y qué pruebas le tocan. */
function elegir() {
  if (process.argv.includes('--todo')) return { todo: true, porque: 'se ha pedido' };
  if (!existsSync(ULTIMA) || readFileSync(ULTIMA, 'utf8') !== hoy) return { todo: true, porque: 'la primera del día' };
  const [base] = execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { encoding: 'utf8' }).split('\n');
  const nuevos = git('ls-files', '-z', '--others', '--exclude-standard');
  const cambiados = [...git('diff', '-z', '--name-only', '--no-renames', base), ...nuevos];
  if (!cambiados.length) return { todo: true, porque: 'no hay nada sin subir' };
  const ficheros = [...new Set([...git('ls-files', '-z'), ...nuevos])].filter((f) => existsSync(f));
  return pruebasAfectadas(cambiados, ficheros, (f) => readFileSync(f, 'utf8'));
}

function paso(nombre, orden, args) {
  const t = performance.now();
  return new Promise((acaba) => {
    let salida = '';
    // Con shell para que en Windows encuentre pnpm.cmd. Las órdenes son fijas. Con `args` va sin él: son cientos de rutas.
    const stdio = ['ignore', 'pipe', 'pipe'];
    const hijo = args ? spawn(orden, args, { stdio, env: { ...process.env, npm_lifecycle_event: 'test:completo' } }) : spawn(orden, { shell: true, stdio });
    hijo.stdout.on('data', (d) => { salida += d; });
    hijo.stderr.on('data', (d) => { salida += d; });
    hijo.on('close', (codigo) => {
      const bien = codigo === 0, pruebas = /Tests\s+(.*)/.exec(salida)?.[1] ?? '';
      console.log(`  ${bien ? '✓' : '✗'} ${nombre.padEnd(9)}${segundos(t).padStart(6)}  ${pruebas}`);
      if (!bien) console.log(`\n${salida.trimEnd().split('\n').slice(-80).join('\n')}\n`);
      acaba(bien);
    });
  });
}

await pedirTurno();
process.on('exit', () => rmSync(TURNO, { force: true }));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));

// Las reglas miran cada fichero por separado, así que uno que no ha cambiado da lo mismo que la última vez.
// Si cambian las reglas o las dependencias, la caché es otra y se repasa todo.
const versiones = createHash('sha256').update(readFileSync('pnpm-lock.yaml')).update(readFileSync('eslint.config.js')).digest('hex').slice(0, 12);
const cacheLint = `node_modules/.cache/eslint/${versiones}`;

const inicio = performance.now();
const resto = async () => {
  const tipos = await paso('tipos', 'pnpm typecheck');
  const lint = await paso('lint', `pnpm exec eslint . --cache --cache-strategy content --cache-location ${cacheLint}`);
  const build = await paso('build', 'pnpm exec vite build --outDir tmp/antes-de-subir --emptyOutDir');
  return tipos && lint && build;
};
const elegidas = elegir();
const pruebas = async () => {
  if (!elegidas.todo && !elegidas.pruebas.length) return true;
  return paso('pruebas', process.execPath, ['node_modules/vitest/vitest.mjs', 'run', '--no-allowOnly', ...(elegidas.todo ? [] : elegidas.pruebas)]);
};
console.log(elegidas.todo ? `Batería completa: ${elegidas.porque}.`
  : elegidas.pruebas.length ? `Solo lo que toca el cambio: ${elegidas.pruebas.length} ficheros de pruebas.` : 'El cambio no toca ninguna prueba.');
const [pasan, demas] = await Promise.all([pruebas(), resto()]), bien = pasan && demas;
if (pasan && elegidas.todo) {
  mkdirSync(path.dirname(ULTIMA), { recursive: true });
  writeFileSync(ULTIMA, hoy);
}
console.log(bien ? `Todo bien en ${segundos(inicio)}: se puede subir.` : `Hay fallos (${segundos(inicio)}): no se sube.`);
process.exitCode = bien ? 0 : 1;

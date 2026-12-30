// Pasa los recorridos de navegador (test-*-e2e.mjs), cada uno en su propia web aislada recién abierta, y
// dice cuáles fallan. Así no dependen de lo que dejó el anterior ni de recordar qué puerto y carpeta quiere cada uno.
//   node scripts/pasar-recorridos.mjs                      todos
//   node scripts/pasar-recorridos.mjs borradores puertas   solo esos
// N=4 a la vez · LIMITE=300 segundos por recorrido · PUERTO=4360 primero de los libres (dos agentes a la vez: uno cada uno).
// La interfaz se compila una vez y la usan todos (COMPILAR=0 aprovecha la última).
// Lo que escribe cada uno queda en tmp/recorridos/<nombre>.log y <nombre>.web.log.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const LOGS = 'tmp/recorridos';
const DIST = `${LOGS}/dist`;
// Los que exigen un puerto o una carpeta concretos; el resto usa los primeros libres.
const FIJOS = {
  'cortina-config': [4312, 'tmp/cortina-cabecera-codex'],
  'cortina-pdf-layout': [4312, 'tmp/tarea-13-pdf'],
  dibujos: [4312, 'tmp/dibujos-codex'],
  entregas: [4314, 'tmp/ui-audit/flujo-editable-fase3/instancia'],
  'entregas-numeracion': [4312, 'tmp/ui-audit/fase3/instancia'],
  'flujo-editable-fix': [4314, 'tmp/ui-audit/flujo-editable-fase2-fix/instancia'],
  'guardar-registro': [4331, 'tmp/ui-audit/menu-opciones/instancia'],
  produccion: [4340, 'tmp/ui-audit/produccion/instancia'],
  'puertas-pedidos': [4318, 'tmp/puertas-pedidos'],
  'remolques-buscador': [4314, 'tmp/buscador'],
  'remolques-clientes': [4313, 'tmp/clientes'],
};
// No van en la pasada completa: necesitan RPS de verdad (solo lectura) o lo que deja otro recorrido.
const APARTE = { rps: 'necesita RPS', assa: 'necesita RPS', 'assa-flujo': 'necesita RPS', 'entregas-pdf-registro': 'va detrás de «entregas»' };

// Los que miden tiempos van al final y de uno en uno: con el PC ocupado por los demás fallarían sin motivo.
const SOLOS = ['hoja-estructura'];

const LIMITE = Number(process.env.LIMITE || 300) * 1000;
const PRIMERO = Number(process.env.PUERTO || 4360);
const coordinaDe = (puerto) => (puerto >= 4350 ? puerto + 100 : puerto + 10);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const BASH = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash';

const pedidos = process.argv.slice(2);
const nombres = pedidos.length ? pedidos : fs.readdirSync('scripts')
  .map((f) => /^test-(.*)-e2e\.mjs$/.exec(f)?.[1]).filter((n) => n && !APARTE[n]);
if (!pedidos.length) for (const [n, motivo] of Object.entries(APARTE)) console.log(`– ${n}: aparte, ${motivo}`);

// Quién escucha en los puertos de esta web: se mira libre antes de abrir y se cierra solo lo abierto aquí.
function escuchando(puerto) {
  const lineas = execFileSync('netstat', ['-ano', '-p', 'TCP']).toString().split('\n');
  return [...new Set(lineas.filter((l) => /LISTENING/.test(l) && [puerto, coordinaDe(puerto)].some((p) => l.includes(`:${p} `)))
    .map((l) => Number(l.trim().split(/\s+/).at(-1))))];
}

async function abrirWeb(nombre, puerto, carpeta) {
  for (let i = 0; escuchando(puerto).length; i += 1) {
    if (i > 300) throw new Error(`el puerto ${puerto} sigue ocupado`);
    await espera(2000);
  }
  // Las carpetas que abre este lanzador empiezan vacías; las fijas pueden guardar capturas de otra tarea y no se tocan.
  if (path.dirname(path.resolve(carpeta)) === path.resolve(LOGS)) fs.rmSync(carpeta, { recursive: true, force: true });
  fs.mkdirSync(carpeta, { recursive: true });
  const log = fs.openSync(`${LOGS}/${nombre}.web.log`, 'w');
  const web = spawn(BASH, ['.claude/skills/running-toldos-testar/start-isolated.sh'], {
    env: { ...process.env, PORT: String(puerto), FAKE_COORDINA_PORT: String(coordinaDe(puerto)), ISOLATED_DIR: carpeta,
      AISLADA_ENTORNO: 'production', DIST_DIR: DIST },
    stdio: ['ignore', log, log],
  });
  for (const fin = Date.now() + 60000; Date.now() < fin; await espera(400)) {
    const salud = await fetch(`http://127.0.0.1:${puerto}/api/health`).then((r) => r.json()).catch(() => null);
    if (!salud?.ok) continue;
    const propios = escuchando(puerto);
    const cerrar = async () => {
      for (const pid of propios) try { process.kill(pid); } catch { /* ya estaba cerrado */ }
      web.kill();
      await espera(600);
    };
    if (salud.simulationMode && !salud.fileWritesEnabled) return cerrar;
    await cerrar();
    throw new Error('la web no está aislada');
  }
  web.kill();
  throw new Error(`la web no arranca: mira ${LOGS}/${nombre}.web.log`);
}

function ejecutar(nombre, puerto, carpeta) {
  const salida = fs.openSync(`${LOGS}/${nombre}.log`, 'w');
  const hijo = spawn(process.execPath, [`scripts/test-${nombre}-e2e.mjs`], {
    env: {
      ...process.env, TOLDOS_ISOLATED_URL: `http://127.0.0.1:${puerto}`, TOLDOS_ISOLATED_DIR: path.resolve(carpeta),
      FAKE_COORDINA_PORT: String(coordinaDe(puerto)), E2E_PORT: String(puerto), E2E_FAKE_PORT: String(coordinaDe(puerto)),
    },
    stdio: ['ignore', salida, salida],
  });
  return new Promise((resolve) => {
    const limite = setTimeout(() => {
      if (process.platform === 'win32') try { execFileSync('taskkill', ['/T', '/F', '/PID', String(hijo.pid)]); } catch { /* ya acabó */ }
      else hijo.kill('SIGKILL');
      resolve('se pasa del tiempo');
    }, LIMITE);
    hijo.on('exit', (codigo) => { clearTimeout(limite); resolve(codigo === 0 ? '' : `sale con ${codigo}`); });
  });
}

fs.mkdirSync(LOGS, { recursive: true });
if (process.env.COMPILAR !== '0' || !fs.existsSync(`${DIST}/index.html`)) {
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', DIST, '--emptyOutDir', '--logLevel', 'error'], { stdio: 'inherit' });
}
const cola = nombres.filter((n) => !SOLOS.includes(n));
const ocupados = new Set();
const fallos = [];
let siguiente = PRIMERO;
const atender = async () => {
  while (cola.length) {
    const i = cola.findIndex((n) => !ocupados.has(FIJOS[n]?.[0]));
    if (i < 0) { await espera(500); continue; }
    const [nombre] = cola.splice(i, 1);
    const [puerto, carpeta] = FIJOS[nombre] ?? [siguiente++, `${LOGS}/${nombre}`];
    ocupados.add(puerto);
    const inicio = Date.now();
    let motivo;
    try {
      const cerrar = await abrirWeb(nombre, puerto, carpeta);
      try { motivo = await ejecutar(nombre, puerto, carpeta); } finally { await cerrar(); }
    } catch (error) { motivo = error.message; }
    ocupados.delete(puerto);
    if (motivo) fallos.push(nombre);
    console.log(`${motivo ? '✗' : '✓'} ${nombre} · ${Math.round((Date.now() - inicio) / 1000)} s${motivo ? ` · ${motivo}` : ''}`);
  }
};
await Promise.all(Array.from({ length: Math.min(Number(process.env.N || 4), cola.length) }, atender));
cola.push(...nombres.filter((n) => SOLOS.includes(n)));
await atender();
console.log(fallos.length ? `Fallan ${fallos.length} de ${nombres.length}: ${fallos.join(', ')}` : `Los ${nombres.length} recorridos pasan.`);
process.exitCode = fallos.length ? 1 : 0;

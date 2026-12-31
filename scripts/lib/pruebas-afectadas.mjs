// Qué pruebas hacen falta según los ficheros que han cambiado, para no pasar la batería entera por un cambio
// pequeño. Sigue los imports hacia arriba: de cada fichero cambiado, a todas las pruebas que acaban usándolo.
// Ante la duda, todo: solo se recorta cuando se sabe a qué afecta el cambio.
import path from 'node:path/posix';

const CODIGO = /\.[mc]?[jt]sx?$/;
const PRUEBA = /\.(test|spec)\.[mc]?[jt]sx?$/;
/** No cambian el resultado de ninguna prueba. */
const SIN_PRUEBAS = /\.md$|^docs\/.*\.(png|jpe?g|pdf|txt)$|^\.superpowers\/|^scripts\/desplegar\.sh$/;
/** Las pruebas no los importan: como mucho los leen del disco, y las que leen el disco van siempre. */
const SOLO_LEIDOS = /\.css$|^docs\//;
/** import, export … from, import(), require, vi.mock, new URL('./x', import.meta.url). */
const RUTAS = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\(\s*|\bmock\(\s*(?:import\(\s*)?|\bnew URL\(\s*|\bimportActual[^(]*\(\s*|\bimportOriginal[^(]*\(\s*)['"`](\.{1,2}\/[^'"`?$]+)/g;
/** Los tipos no existen al ejecutar: ni `import type` ni los que se nombran en un comentario cambian una prueba. De ellos se ocupa tsc. */
const SOLO_TIPOS = /\b(?:import|export)\s+type\s+(?:\{[^}]*\}|[\w*]+(?:\s+as\s+\w+)?)\s+from\s*['"][^'"]+['"]|^[ \t]*(?:\/\*\*|\*|\/\/).*$/gm;
const LEE_DISCO = /readFile|readdir|existsSync|createReadStream|spawn|execFile|\bfork\(/;
const RUTA_DEL_REPO = /import\.meta\.(url|dirname)|process\.cwd\(|__dirname|['"`](\.\/)?(src|docs|scripts|public|data)\//;

/**
 * @param {string[]} cambiados rutas desde la raíz, con `/`
 * @param {string[]} ficheros todos los del repositorio (los borrados no están)
 * @param {(ruta: string) => string} leer
 * @returns {{ todo: true, porque: string } | { todo: false, pruebas: string[] }}
 */
export function pruebasAfectadas(cambiados, ficheros, leer) {
  const importan = cambiados.filter((f) => !SIN_PRUEBAS.test(f));
  if (!importan.length) return { todo: false, pruebas: [] };

  const existe = new Set(ficheros), usadoPor = new Map(), nombrados = new Set(), siempre = new Set();
  const resolver = (base) => [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.mjs`, `${base}/index.ts`, `${base}/index.js`,
    base.replace(/\.js$/, '.ts'), base.replace(/\.js$/, '.tsx')].find((r) => existe.has(r));
  const deDisco = new Set();
  for (const f of ficheros) {
    if (!CODIGO.test(f)) continue;
    const entero = leer(f), texto = entero.replace(SOLO_TIPOS, '');
    for (const [, ruta] of entero.matchAll(RUTAS)) nombrados.add(resolver(path.join(path.dirname(f), ruta)));
    for (const [, ruta] of texto.matchAll(RUTAS)) {
      const usado = resolver(path.join(path.dirname(f), ruta));
      if (!usado) continue;
      if (!usadoPor.has(usado)) usadoPor.set(usado, new Set());
      usadoPor.get(usado).add(f);
    }
    if (LEE_DISCO.test(texto) && RUTA_DEL_REPO.test(texto)) deDisco.add(f);
  }
  // Las que leen ficheros del repositorio, ellas o su ayudante: sus imports no dicen de qué dependen.
  for (const f of deDisco) {
    if (PRUEBA.test(f)) siempre.add(f);
    else if (!f.startsWith('src/') || f.startsWith('src/fixtures/')) for (const p of usadoPor.get(f) ?? []) if (PRUEBA.test(p)) siempre.add(p);
  }

  const vistos = new Set();
  for (const f of importan) {
    if (SOLO_LEIDOS.test(f)) continue;
    if (!existe.has(f)) return { todo: true, porque: `se ha borrado ${f}` };
    // `nombrados`: solo se usan sus tipos, y de eso se ocupa tsc. Un código que nadie nombra puede arrancarse de otra forma.
    const conocido = CODIGO.test(f) ? PRUEBA.test(f) || nombrados.has(f) || f.startsWith('scripts/') : usadoPor.has(f);
    if (!conocido || /^[^/]+$/.test(f)) return { todo: true, porque: `no se sabe a qué afecta ${f}` };
    vistos.add(f);
  }
  for (const f of vistos) for (const quien of usadoPor.get(f) ?? []) vistos.add(quien);
  const todas = ficheros.filter((f) => PRUEBA.test(f)), pruebas = todas.filter((f) => vistos.has(f) || siempre.has(f));
  if (pruebas.length > todas.length / 2) return { todo: true, porque: 'el cambio toca piezas comunes' };
  return { todo: false, pruebas };
}

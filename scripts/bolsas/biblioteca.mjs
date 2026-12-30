// Genera el fichero individual de cada bolsa en DXF y CMT, para revisarlo antes de llevarlo a la máquina.
// Uso: node scripts/bolsas/biblioteca.mjs <lista.json con códigos de artículo> <carpeta de salida, dentro de tmp>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { corteIndividual } from '../../src/bolsas/individual.ts';
import { leerReferencia } from '../../src/bolsas/referencia.ts';
import { dxfACmt } from '../../src/cmt/index.ts';

const [lista, salida] = process.argv.slice(2);
if (!lista || !salida) throw new Error('Faltan la lista de códigos y la carpeta de salida');
if (!path.resolve(salida).startsWith(path.resolve('tmp') + path.sep)) throw new Error('La biblioteca solo se genera dentro de tmp');
const dibujos = {}, avisos = [];
for (const codigo of JSON.parse(readFileSync(lista, 'utf8'))) {
  const r = leerReferencia(codigo);
  if (!r) { avisos.push(`${codigo}: no es una bolsa de la biblioteca`); continue; }
  for (const patron of 'largo' in r ? ['normal'] : ['normal', 'reforzado']) {
    let c;
    try { c = corteIndividual(r, patron); } catch (e) { avisos.push(`${codigo}: ${e.message}`); break; }
    const { cmt, dudas } = dxfACmt(c.dxf, { sinLeyenda: true });
    avisos.push(...c.avisos.map(a => `${c.nombre}: ${a}`), ...dudas.map(d => `${c.nombre}: ${d.motivo}`));
    const carpeta = path.join(salida, `BOLSA_${r.modelo}`);
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(path.join(carpeta, `${c.nombre}.dxf`), c.dxf, 'latin1');
    if (cmt) writeFileSync(path.join(carpeta, `${c.nombre}.cmt`), cmt);
    dibujos[c.nombre] = c.entidades;
  }
}
writeFileSync(path.join(salida, 'dibujos.json'), JSON.stringify(dibujos));
console.log(`${Object.keys(dibujos).length} ficheros en ${salida}`);
console.log([...new Set(avisos)].join('\n'));

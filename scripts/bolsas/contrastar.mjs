// Compara las piezas calculadas con las de los ficheros de la máquina, una a una, y dice en qué cambian.
// Uso: node scripts/bolsas/contrastar.mjs <carpeta con copias de los DXF>
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { leerDxf, number, value } from '../../src/cmt/dxf.ts';
import { piezasBolsa } from '../../src/bolsas/piezas.ts';
import { leerPiezas } from './extraer-patrones.mjs';

const carpeta = process.argv[2];
if (!carpeta) throw new Error('Falta la carpeta con las copias de los DXF');
const TOLERANCIA = 3;
const n0 = v => Math.round(v);
const leer = nombre => {
  const br2 = /^BR2-(\d+)X(\d+)H(\d+)$/.exec(nombre), redonda = /^(CAC|BN)(\d+)H(\d+)$/.exec(nombre);
  return br2 ? { modelo: 'BR2', largo: +br2[1], ancho: +br2[2], alto: +br2[3] } : { modelo: redonda[1], diametro: +redonda[2], alto: +redonda[3] };
};
// Cada raya, con el extremo de menor x (y luego de menor y) por delante.
const orden = ls => ls.map(l => [l.x1, l.y1, l.x2, l.y2]).map(l => l[0] < l[2] - .5 || (Math.abs(l[0] - l[2]) <= .5 && l[1] <= l[3]) ? l : [l[2], l[3], l[0], l[1]]);
const largas = ls => orden(ls).filter(l => Math.hypot(l[2] - l[0], l[3] - l[1]) > 60);

let iguales = 0; const distintos = [];
for (const f of readdirSync(carpeta).filter(n => /\.dxf$/i.test(n)).sort()) {
  const nombre = f.slice(0, -4), r = leer(nombre), fallos = [];
  const nuestras = piezasBolsa(r, r.modelo === 'CAC' ? 'reforzado' : 'normal').piezas;
  const suyas = leerPiezas(path.join(carpeta, f)).piezas;
  for (const p of nuestras.filter(p => p.forma !== 'disco')) {
    const s = [...suyas].sort((a, b) => Math.abs(a.w - p.w) + Math.abs(a.h - p.h) - Math.abs(b.w - p.w) - Math.abs(b.h - p.h))[0];
    if (Math.abs(s.w - p.w) > TOLERANCIA || Math.abs(s.h - p.h) > TOLERANCIA) fallos.push(`${p.clave}: máquina ${n0(s.w)}×${n0(s.h)}, regla ${n0(p.w)}×${n0(p.h)}`);
    const suyasM = largas(s.marcas.map(l => ({ x1: l.x1 - s.x0, y1: l.y1 - s.y0, x2: l.x2 - s.x0, y2: l.y2 - s.y0 })));
    const nuestrasM = largas(p.entidades.lineas.filter(l => l.capa === 'ROTULADOR'));
    // El extremo que la regla de 1,5 cm retira del borde no cuenta como diferencia.
    const cerca = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= TOLERANCIA || (i % 2 === 0 && b[i] >= p.w - 1 && Math.abs(v - p.w + 15) < 1));
    const faltan = suyasM.filter(m => !nuestrasM.some(q => cerca(q, m))), sobran = nuestrasM.filter(m => !suyasM.some(q => cerca(m, q)));
    if (faltan.length) fallos.push(`${p.clave}: rayas solo en la máquina ${faltan.map(m => m.map(n0).join(',')).join(' | ')}`);
    if (sobran.length) fallos.push(`${p.clave}: rayas solo en la regla ${sobran.map(m => m.map(n0).join(',')).join(' | ')}`);
  }
  const discos = leerDxf(readFileSync(path.join(carpeta, f), 'latin1')).entities.filter(e => e.type === 'CIRCLE' && value(e, 8) === 'DISCO1')
    .map(e => n0(2 * number(e, 40))).sort((a, b) => b - a).join(' y ');
  const reglas = nuestras.filter(p => p.forma === 'disco').map(p => p.w).join(' y ');
  if (discos !== reglas) fallos.push(`discos: máquina ${discos || 'ninguno'}, regla ${reglas}`);
  if (fallos.length) distintos.push([nombre, fallos]); else iguales++;
}
console.log(`${iguales} iguales y ${distintos.length} con diferencias`);
for (const [nombre, fallos] of distintos) console.log(`\n${nombre}\n  ${fallos.join('\n  ')}`);

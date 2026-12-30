// Saca de los ficheros de la máquina las piezas que no se calculan: BR2 enteras y la cordura de CAC y BN.
// Uso: node scripts/bolsas/extraer-patrones.mjs <carpeta con copias de los DXF> [salida.json]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { leerDxf, number, value } from '../../src/cmt/dxf.ts';

const [carpeta, salida = 'src/bolsas/patrones.json'] = process.argv.slice(2);
if (!carpeta) throw new Error('Falta la carpeta con las copias de los DXF');
const a = (v, paso) => Math.round(v / paso) * paso;
const d1 = v => Math.round(v * 10) / 10;

export function leerPiezas(fichero) {
  const ents = leerDxf(readFileSync(fichero, 'latin1')).entities;
  const lineas = [], arcos = [], textos = [];
  for (const e of ents) {
    const capa = value(e, 8), n = c => number(e, c);
    if (e.type === 'LINE') lineas.push({ capa, x1: n(10), y1: n(20), x2: n(11), y2: n(21) });
    if (e.type === 'ARC') arcos.push({ capa, x: n(10), y: n(20), r: n(40), desde: n(50), hasta: n(51) });
    if (e.type === 'TEXT') textos.push(value(e, 1).trim());
  }
  const punta = (r, g) => [r.x + r.r * Math.cos(g * Math.PI / 180), r.y + r.r * Math.sin(g * Math.PI / 180)];
  const trazos = [
    ...lineas.filter(l => l.capa === 'DISCO1').map(l => ({ linea: l, pts: [[l.x1, l.y1], [l.x2, l.y2]] })),
    ...arcos.filter(r => r.capa === 'DISCO1').map(r => {
      const hasta = r.hasta < r.desde ? r.hasta + 360 : r.hasta;
      return { arco: r, pts: Array.from({ length: 41 }, (_, i) => punta(r, r.desde + (hasta - r.desde) * i / 40)) };
    }),
  ];
  const grupos = [];
  for (const t of trazos) {
    const ex = [t.pts[0], t.pts.at(-1)];
    const toca = grupos.filter(g => g.some(o => [o.pts[0], o.pts.at(-1)].some(p => ex.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 3))));
    for (const g of toca) grupos.splice(grupos.indexOf(g), 1);
    grupos.push([t, ...toca.flat()]);
  }
  return { textos, piezas: grupos.map(g => {
    const xs = g.flatMap(t => t.pts.map(p => p[0])), ys = g.flatMap(t => t.pts.map(p => p[1]));
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
    const dentro = (x, y) => x > x0 - 2 && x < x0 + w + 2 && y > y0 - 2 && y < y0 + h + 2;
    return { x0, y0, w, h, lineas: g.flatMap(t => t.linea ?? []), arcos: g.flatMap(t => t.arco ?? []),
      marcas: lineas.filter(l => l.capa === 'ROTULADOR' && dentro(l.x1, l.y1) && dentro(l.x2, l.y2)) };
  }).filter(p => p.w > 100 && p.h > 100).sort((p, q) => q.w * q.h - p.w * p.h) };
}

function recta(p, l, paso) { return [a(l.x1 - p.x0, paso), a(l.y1 - p.y0, paso), a(l.x2 - p.x0, paso), a(l.y2 - p.y0, paso)]; }
const unicas = ls => [...new Map(ls.filter(l => l[0] !== l[2] || l[1] !== l[3])
  .map(l => [JSON.stringify([[l[0], l[1]], [l[2], l[3]]].sort((p, q) => p[0] - q[0] || p[1] - q[1])), l])).values()];

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const br2 = {}, cordura = {};
  const pasar = p => ({ w: a(p.w, 5), h: a(p.h, 5), corte: unicas(p.lineas.map(l => recta(p, l, 5))), marcas: unicas(p.marcas.map(l => recta(p, l, 1))) });
  for (const f of readdirSync(carpeta).filter(n => /\.dxf$/i.test(n)).sort()) {
    const nombre = f.slice(0, -4), { piezas, textos } = leerPiezas(path.join(carpeta, f));
    if (nombre.startsWith('BR2-')) {
      const banda = piezas.find(p => p.w > 3.5 * p.h), [cuerpo, funda] = piezas.filter(p => p !== banda);
      if (piezas.length !== 3) throw new Error(`${nombre}: se esperaban 3 piezas y hay ${piezas.length}`);
      const cinta = Number(/1 CINTA DE\s+(\d+)/.exec(textos.join('\n'))?.[1]);
      const pares = [...textos.join('\n').matchAll(/2 CINTAS DE (\d+)/g)].map(m => Number(m[1])).sort((x, y) => y - x);
      br2[nombre] = { cuerpo: pasar(cuerpo), funda: pasar(funda), cordura: { w: a(banda.w, 5), h: a(banda.h, 5) }, cintas: [cinta, ...pares] };
    } else {
      const D = Number(/^\D+(\d+)H/.exec(nombre)[1]), curva = piezas.find(p => p.arcos.length), cuerpo = piezas.find(p => !p.arcos.length);
      const clave = D === 45 ? `45-${Math.round(cuerpo.w)}` : String(D);
      cordura[clave] ??= { origen: nombre, w: d1(curva.w), h: d1(curva.h),
        lineas: curva.lineas.map(l => [l.x1 - curva.x0, l.y1 - curva.y0, l.x2 - curva.x0, l.y2 - curva.y0].map(d1)),
        arcos: curva.arcos.map(r => [r.x - curva.x0, r.y - curva.y0, r.r, r.desde, r.hasta].map(v => Math.round(v * 1000) / 1000)) };
    }
  }
  const filas = o => Object.entries(o).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  writeFileSync(salida, `{\n  "br2": {\n${filas(br2)}\n  },\n  "cordura": {\n${filas(cordura)}\n  }\n}\n`);
  console.log(Object.keys(br2).length, 'BR2;', 'cordura', Object.keys(cordura).join(' '));
  for (const [k, v] of Object.entries(br2)) {
    const uso = new Map(); for (const [x1, y1, x2, y2] of v.cuerpo.corte) for (const p of [`${x1},${y1}`, `${x2},${y2}`]) uso.set(p, (uso.get(p) ?? 0) + 1);
    const mal = [...uso.values()].some(n => n !== 2) || v.cuerpo.corte.length !== 12 || v.funda.corte.length !== 4 || v.cintas.some(n => !(n > 0)) || v.cintas.length !== 3;
    if (mal) console.log('REVISAR', k, v.cuerpo.corte.length, v.funda.corte.length, v.cintas, JSON.stringify(v.cuerpo.corte));
  }
}

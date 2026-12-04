// Segunda vuelta (04/12): descuento de caída frente a tipo de rueda, y rótulos de orientación.
// Solo lee el corpus preparado (ruta por argumento; por defecto el tmp/riel/corpus del repo principal).
// node scripts/cortina-riel/descuento.mjs [corpus] [salida.json]
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { leerDxf } from '../lib/leer-dxf.mjs';

const base = pathToFileURL((process.argv[2] ?? 'C:/Users/ivan.sanchez/Documents/Proyectos DEV/toldos-testar/tmp/riel/corpus').replace(/[/]?$/, '/'));
const salida = process.argv[3] ?? 'tmp/cortina-riel-descuento.json';
const lineas = JSON.parse(fs.readFileSync(new URL('lineas-rps.json', base), 'utf8'));
const dxfs = new Set(fs.readdirSync(new URL('dxf/', base)));
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ');
const num = (s) => Number(String(s).replace(',', '.'));

const porPedido = new Map();
for (const l of lineas) {
  if (l.fecha < '2023-01-01') continue;
  const k = l.numero.trim();
  (porPedido.get(k) ?? porPedido.set(k, []).get(k)).push(l);
}

const filas = [];
const orient = [];
for (const [pedido, ls] of porPedido) {
  const m = pedido.match(/AR\.(\d\d)\.(\d+)/); if (!m) continue;
  const fichero = [...dxfs].find((f) => f.toUpperCase().startsWith('AR' + m[1] + m[2]));
  let textos = [], cotas = [];
  if (fichero) {
    try {
      const { entidades } = leerDxf(new URL('dxf/' + fichero, base));
      textos = entidades.filter((e) => /TEXT/.test(e.tipo)).map((e) => ({ capa: e.capa, t: norm(e.valor) })).filter((x) => x.t);
      cotas = entidades.filter((e) => e.tipo === 'DIMENSION').map((e) => Number(e.medida ?? e.valor)).filter((v) => Number.isFinite(v) && v > 0);
    } catch { /* plano ilegible */ }
  }
  const todo = textos.map((x) => x.t).join(' | ');
  // rótulos de orientación
  for (const re of [/DERECHO/, /REVES/, /\bC\.S\./, /VISTO|VISTA/, /EXTERIOR/, /INTERIOR/, /DENTRO/, /FUERA/]) {
    const hit = textos.filter((x) => re.test(x.t));
    if (hit.length) orient.push({ pedido, rotulo: re.source, capas: [...new Set(hit.map((h) => h.capa))], ej: hit[0].t.slice(0, 80) });
  }
  for (const l of ls) {
    if (!['CORTINARS', 'LCRSESCENARIOS'].includes(l.articulo)) continue;
    const c = norm(l.comentario);
    const mm = c.match(/(\d+(?:[.,]\d+)?)\s*(?:CM)?\s*(?:DE FRENTE|DE ANCHO)?\s*X\s*(\d+(?:[.,]\d+)?)(?!\s*\/)/);
    if (!mm || /\d\/\d/.test(c.slice(mm.index, mm.index + 40))) { filas.push({ pedido, motivo: 'sin medida simple' }); continue; }
    const ancho = num(mm[1]), caida = num(mm[2]);
    // la cota terminada: la que queda entre 0 y 12 por debajo de la caída pedida (la más cercana)
    const cand = cotas.filter((v) => caida - v >= -0.01 && caida - v <= 12).sort((a, b) => (caida - a) - (caida - b));
    const igual = cand.find((v) => Math.abs(caida - v) < 0.05);
    const menor = cand.find((v) => caida - v >= 0.5);
    const terminada = menor ?? igual ?? null;
    const doble = /DOBLE/.test(c.match(/RUEDA[^.,]{0,25}/)?.[0] ?? '') || /RUEDAS? DOBLE|DOBLES? RUEDA|RUEDAS SAHECO DOBLE|CARRO DOBLE/.test(c + ' ' + todo);
    const ruedas = /RUEDA|CARRO/.test(c + ' ' + todo);
    const marca = (todo + ' ' + c).match(/SAHECO|TORRES|KLEIN|HENDERSON|ROLLER|TAULINER|TAUTLINER/)?.[0] ?? '';
    filas.push({
      pedido, fecha: l.fecha, cliente: l.cliente.trim(), ancho, caida, terminada,
      descuento: terminada == null ? null : Math.round((caida - terminada) * 10) / 10,
      rueda: !ruedas ? 'sin ruedas' : doble ? 'doble' : 'simple', marca,
      hueco: /HUECO|LUZ/.test(c), perfil: /PERFIL|TUBO/.test(c),
      tecnico: (todo.match(/TECNICO:?\s*([A-Z]+)/)?.[1]) ?? '', dxf: !!fichero,
    });
  }
}
fs.writeFileSync(salida, JSON.stringify({ filas, orient }, null, 1));
const ok = filas.filter((f) => f.descuento != null);
console.log('lineas con riel', filas.length, 'con descuento medido', ok.length);
const tabla = {};
for (const f of ok) { const k = f.rueda + ' | ' + f.descuento; (tabla[k] ??= []).push(f.pedido.replace('AR.', '')); }
for (const k of Object.keys(tabla).sort()) console.log(k.padEnd(18), String(tabla[k].length).padStart(3), tabla[k].slice(0, 6).join(' '));
const o = {}; for (const x of orient) { (o[x.rotulo] ??= new Set()).add(x.pedido); }
console.log('orientación:', Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.size])));

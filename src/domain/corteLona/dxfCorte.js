// Escribe un DXF 2004 (AC1018) en mm a partir de una plantilla guardada por AutoCAD: cabecera,
// tablas y objetos tal cual; solo se cambian las entidades. Lleva la leyenda del corte explotada.
import { leerPlantilla } from './plantillas.js';
import leyendaCorte from './plantillas/leyenda-corte.json' with { type: 'json' };
import { anchoArial, textoLatin1 } from './texto.js';
import { encuadrarModelo } from './vista.js';

export const CAPAS_DXF_CORTE = ['DISCO1', 'DISCO2', 'CUTTER', 'ROTULADOR', 'taladro', 'texto'];

const MODEL_SPACE = '1F';

/** lineas: { capa, x1, y1, x2, y2 }; textos: { capa, x, y, h, valor, giro? en grados }; circulos (los
 *  ollaos de remolque): { capa, x, y, r }; arcos (esquinas redondeadas): { capa, x, y, r, desde, hasta }
 *  en grados, en sentido antihorario. Desplaza todo a (dx, dy). Con `escala` 0,001 y `leyenda` false sale el
 *  plano de revisión de remolques en metros (Iván, 20/10/2026), sin la leyenda del corte. */
/** @param {{lineas: Array<{capa:string,x1:number,y1:number,x2:number,y2:number}>, textos: Array<{capa:string,x:number,y:number,h:number,valor:string,giro?:number,centrado?:boolean,literal?:boolean}>, circulos?: Array<{capa:string,x:number,y:number,r:number}>, arcos?: Array<{capa:string,x:number,y:number,r:number,desde:number,hasta:number}>, textosCad?: Array<{capa:string, pares:[number,string][]}>}} entidades */
export function escribirDxf2004({ lineas, textos, circulos = [], arcos = [], textosCad = [] }, { dx = 1000, dy = 1000, escala = 1, leyenda = true } = {}) {
  const src = leerPlantilla('base-corte.dxf');
  if ([...lineas, ...textos, ...circulos, ...arcos, ...textosCad].some((e) => !CAPAS_DXF_CORTE.includes(e.capa))) throw new Error('El DXF de corte solo admite capas del corte.');
  const start = src.indexOf('\nENTITIES\n') + '\nENTITIES\n'.length;
  const head = src.slice(0, start);
  const tail = src.slice(src.indexOf('  0\nENDSEC\n', start));
  let handle = parseInt(/\$HANDSEED\n\s*5\n([0-9A-F]+)/.exec(src)[1], 16);
  const n = (v) => Number(v).toFixed(6);
  const ent = (tipo, capa, sub, cuerpo) => {
    const h = (handle++).toString(16).toUpperCase();
    return `  0\n${tipo}\n  5\n${h}\n330\n${MODEL_SPACE}\n100\nAcDbEntity\n  8\n${capa}\n100\n${sub}\n${cuerpo}`;
  };
  const linea = (c, x1, y1, x2, y2) => ent('LINE', c, 'AcDbLine', ` 10\n${n(x1)}\n 20\n${n(y1)}\n 30\n0.0\n 11\n${n(x2)}\n 21\n${n(y2)}\n 31\n0.0\n`);
  // Centrado: punto de alineación (11/21) en el centro del texto (72 = 1, 73 = 2). AutoCAD dibuja desde
  // el punto de inicio (10/20) sin recalcularlo, así que también se da, con el ancho aproximado en Arial.
  const texto = (c, x, y, h, v, giro = 0, centrado = false, literal = false) => {
    // Literal: sin pasar a mayúsculas (las uniones de empate de remolque son «a1», «a2», como a mano).
    v = literal ? String(v ?? '').replace(/[\r\n\t\\{}]+/g, ' ').trim().replace(/[^\x20-\xff]/gu, (ch) => '\\U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')) : textoLatin1(v);
    let [x0, y0] = [x, y];
    if (centrado) {
      const a = (giro * Math.PI) / 180, w = anchoArial(v, h);
      [x0, y0] = [x - (w / 2) * Math.cos(a) + (h / 2) * Math.sin(a), y - (w / 2) * Math.sin(a) - (h / 2) * Math.cos(a)];
    }
    return ent('TEXT', c, 'AcDbText', ` 10\n${n(x0)}\n 20\n${n(y0)}\n 30\n0.0\n 40\n${n(h)}\n  1\n${v}\n${giro ? ` 50\n${n(giro)}\n` : ''}${centrado ? ` 72\n     1\n 11\n${n(x)}\n 21\n${n(y)}\n 31\n0.0\n` : ''}100\nAcDbText\n${centrado ? ' 73\n     2\n' : ''}`);
  };
  const circulo = (c, x, y, r) => ent('CIRCLE', c, 'AcDbCircle', ` 10\n${n(x)}\n 20\n${n(y)}\n 30\n0.0\n 40\n${n(r)}\n`);
  const arco = (c, x, y, r, a0, a1) => ent('ARC', c, 'AcDbCircle', ` 10\n${n(x)}\n 20\n${n(y)}\n 30\n0.0\n 40\n${n(r)}\n100\nAcDbArc\n 50\n${n(a0)}\n 51\n${n(a1)}\n`);
  let body = '';
  for (const e of leyenda ? leyendaCorte : []) {
    const v = (c) => e.g.find((x) => x[0] === c)?.[1];
    if (e.t === 'LINE') body += linea(v('8'), v('10'), v('20'), v('11'), v('21'));
    if (e.t === 'TEXT') body += texto(v('8'), v('10'), v('20'), v('40'), v('1'));
    if (e.t === 'CIRCLE') body += circulo(v('8'), v('10'), v('20'), v('40'));
    if (e.t === 'ARC') body += arco(v('8'), v('10'), v('20'), v('40'), v('50'), v('51'));
  }
  const k = escala;
  for (const l of lineas) body += linea(l.capa, (l.x1 + dx) * k, (l.y1 + dy) * k, (l.x2 + dx) * k, (l.y2 + dy) * k);
  for (const t of textos) body += texto(t.capa, (t.x + dx) * k, (t.y + dy) * k, t.h * k, t.valor, t.giro, t.centrado, t.literal);
  for (const c of circulos) body += circulo(c.capa, (c.x + dx) * k, (c.y + dy) * k, c.r * k);
  for (const a of arcos) body += arco(a.capa, (a.x + dx) * k, (a.y + dy) * k, a.r * k, a.desde, a.hasta);
  for (const t of textosCad) {
    const g = (c) => t.pares.find((p) => p[0] === c)?.[1];
    const valor = String(g(1) ?? '').replace(/[^\x20-\xff]/gu, (ch) => '\\U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'));
    const pt = (cx, cy) => g(cx) === undefined ? '' : ` ${cx}\n${n((Number(g(cx)) + dx) * k)}\n ${cy}\n${n((Number(g(cy)) + dy) * k)}\n ${cx + 20}\n0.0\n`;
    const opc = (c) => g(c) === undefined ? '' : `${String(c).padStart(3)}\n${g(c)}\n`;
    body += ent('TEXT', t.capa, 'AcDbText', `${pt(10, 20)} 40\n${n(Number(g(40)) * k)}\n  1\n${valor}\n${opc(50)}${opc(41)}${opc(51)}${opc(71)}${opc(72)}${Number(g(72) ?? 0) || Number(g(73) ?? 0) ? pt(11, 21) : ''}100\nAcDbText\n${opc(73)}`);
  }
  let cabecera = head;
  if (k !== 1) cabecera = cabecera.replace(/(\$INSUNITS\n\s*70\n\s*)\d+/, `$1${k === 0.001 ? 6 : 0}`);
  const out = encuadrarModelo(cabecera.replace(/(\$HANDSEED\n\s*5\n)[0-9A-F]+/, `$1${handle.toString(16).toUpperCase()}`) + body + tail);
  return out.replace(/\n/g, '\r\n');
}

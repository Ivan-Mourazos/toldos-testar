// Las notas del alzado de una puerta señalan lo suyo con una flecha: la línea sale del borde del texto más cercano a lo
// que señala, sin atravesar las letras, y acaba en punta (Iván, 22/12/2026: «indicadores profesionales»). En metros.
import { anchoArial } from '../domain/corteLona/texto.js';

const AIRE = 0.02, PUNTA = 0.06, CORTA = 0.09;
const NO_ES_NOTA = /^(?:[A-Z]\d*|REVÉS|DERECHO|\d{7}|X\d+)$/;

function cajaTexto(t) {
  const renglones = String(t.valor).split('\n');
  const w = Math.max(...renglones.map(r => anchoArial(r, t.h))), h = t.h * (1 + 1.66 * (renglones.length - 1));
  const ancla = t.ancla ?? (t.centrado ? 5 : 7);
  // 4 y 7 anclan por la izquierda; 7, además, por abajo.
  const x0 = ancla === 5 ? t.x - w / 2 : t.x, y0 = ancla === 7 ? t.y : t.y - h / 2;
  return { x0, x1: x0 + w, y0, y1: y0 + h };
}
const cajaBloque = bloque => bloque.map(cajaTexto).reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1) }));
const acercar = (v, a, b) => Math.min(Math.max(v, a), b);
const cercano = (c, x, y) => [acercar(x, c.x0, c.x1), acercar(y, c.y0, c.y1)];

/**
 * Empareja cada línea de nota (capa «texto», de la nota a lo que señala) con su bloque de texto, el más cercano a donde
 * empieza. `ajustar` la vuelve a sacar del borde del texto, esté donde esté; `flechas` le pone la punta, al acabar.
 */
export function guiasDeNotas(plano, bloques) {
  const notas = bloques.filter(b => b.every(t => !NO_ES_NOTA.test(t.valor) && !(t.giro % 180)));
  const guias = !notas.length ? [] : plano.lineas.filter(l => l.capa === 'texto').map(linea => {
    const lejos = b => { const [x, y] = cercano(cajaBloque(b), linea.x1, linea.y1); return Math.hypot(x - linea.x1, y - linea.y1); };
    return { linea, bloque: notas.reduce((a, b) => (lejos(b) < lejos(a) ? b : a)) };
  });
  return {
    ajustar() {
      for (const { linea, bloque } of guias) {
        const c = cajaBloque(bloque), aire = { x0: c.x0 - AIRE, x1: c.x1 + AIRE, y0: c.y0 - AIRE, y1: c.y1 + AIRE };
        const [x, y] = cercano(aire, linea.x2, linea.y2);
        if (Math.hypot(linea.x2 - x, linea.y2 - y) > AIRE) { Object.assign(linea, { x1: x, y1: y }); continue; }
        // Sin sitio para el aire: sale del propio borde del texto, recta hacia lo que señala (AR2605036).
        const [bx, by] = cercano(c, linea.x2, linea.y2);
        if (Math.hypot(linea.x2 - bx, linea.y2 - by) > 1e-3) Object.assign(linea, { x1: bx, y1: by });
      }
    },
    flechas() {
      for (const { linea } of guias) {
        const { x1, y1 } = linea, hasta = Math.hypot(linea.x2 - x1, linea.y2 - y1);
        if (hasta <= 1e-4) continue;
        // Muy pegada a su nota no se vería: entra un poco en lo que señala (los refuerzos).
        const largo = Math.max(hasta, CORTA), [x2, y2] = [x1 + (linea.x2 - x1) * largo / hasta, y1 + (linea.y2 - y1) * largo / hasta];
        const p = Math.min(PUNTA, largo / 2), ux = (x2 - x1) / largo, uy = (y2 - y1) / largo, [bx, by] = [x2 - ux * p, y2 - uy * p];
        plano.sombreados.push({ capa: 'texto', solido: true, puntos: [[x2, y2], [bx - uy * p * .22, by + ux * p * .22], [bx + uy * p * .22, by - ux * p * .22]] });
        Object.assign(linea, { x2: bx, y2: by });
      }
    },
  };
}

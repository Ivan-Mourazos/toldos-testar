// Corte del remolque de ganado (docs/modelos/remolque-ganado.md): el juego de piezas de su plantilla tal como
// se cortó a mano (economicoDatos.ts, del DXF de corte de AR2600752), como una sola pieza para el colocador:
// así sus piezas siguen encajadas unas con otras como en el corte real. Para varias unidades del
// económico se recuperan sus piezas sueltas y se colocan juntas (AR2605708).
import { CORTE_ECONOMICO } from '../ganado/economicoDatos.ts';
import { CORTE_ESTANDAR } from '../ganado/estandarDatos.ts';
import { calcularMedidasCal } from '../ganado/medidas.ts';
import { juegoCorteCal } from '../ganado/salidasCal.ts';
import { RECTANGULOS_ESTANDAR_PENDIENTES } from '../ganado/estandarConfeccion.ts';
import { piezasEconomico } from '../ganado/economicoPiezas.js';

/** Iván, 27/10/2026: en el económico, los ollaos a 4,5 cm del borde de corte, como en sus cortes a mano. */
export const OLLAO_AL_BORDE = 45;
const PLANTILLAS = { REMOLCAR_ECONOMICO: CORTE_ECONOMICO, REMOLCAR_ESTANDAR: CORTE_ESTANDAR };
const r1 = (v) => Math.round(v * 10) / 10;

/** Null si se sabe cortar; si no, el motivo para dejarlo a mano. */
export function soportadaGanado(el) {
  if (el.input?.ganado === 'CAL_MEDIDAS') {
    try {
      const g = calcularMedidasCal(el.input.medidasCal);
      if (g.pendientes.length) return g.pendientes.join(' ');
      juegoCorteCal(el.input.medidasCal);
      return null;
    } catch (e) { return `Cal por medidas: ${e.message}; cortarlo a mano`; }
  }
  return PLANTILLAS[el.input?.ganado] ? null : 'remolque de ganado sin plantilla de corte: cortarlo a mano';
}

/** El juego de piezas en mm, con el orillo abajo (y = 0), en el formato de las piezas de lonaAlta.js. */
export function piezaGanado(el) {
  if (el.input.ganado === 'CAL_MEDIDAS') {
    const motivo = soportadaGanado(el);
    if (motivo) throw Error(motivo);
    return juegoCorteCal(el.input.medidasCal, el.of, Math.max(1, Math.round(el.input.cantidad || 1)));
  }
  const c = PLANTILLAS[el.input.ganado];
  const cantidad = Math.max(1, Math.round(el.input.cantidad || 1));
  // Las piezas que van contra el orillo no llevan corte abajo; si el colocador las sube, sí: la raya del orillo
  // va siempre y, si el juego queda pegado a él, la quita como cualquier corte por el orillo.
  const p = {
    w: c.ancho, h: c.alto,
    lineas: [...c.lineas, ...(c.cierresOrillo ?? [c.cierreOrillo])].map((l) => [...l]),
    arcos: c.arcos.map((a) => ({ ...a })),
    // En el estándar se conservan las posiciones del original: la puerta y las solapas tienen
    // distancias distintas; aplicarles los 4,5 cm del económico estropearía su reparto.
    ollaos: el.input.ganado === 'REMOLCAR_ESTANDAR' ? c.ollaos.map(([x, y]) => [x, y])
      : c.ollaos.map(([x, y, nx, ny, d]) => [r1(x + nx * (d - OLLAO_AL_BORDE)), r1(y + ny * (d - OLLAO_AL_BORDE))]),
    rot: c.rot.map((l) => [...l]),
    numeros: [],
  };
  // La OF en el cuerpo. El estándar conserva la indicación histórica de repetir el juego.
  const cx = (c.cuerpo.x0 + c.cuerpo.x1) / 2, cy = (c.cuerpo.y0 + c.cuerpo.y1) / 2;
  p.textos = [
    ...(c.textos ?? []),
    ...(el.input.ganado === 'REMOLCAR_ESTANDAR' ? RECTANGULOS_ESTANDAR_PENDIENTES.map(r => ({
      x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, h: 40, valor: r.nombre,
    })) : []),
    { x: cx, y: cy + 200, h: 150, valor: el.of },
    ...(el.input.ganado === 'REMOLCAR_ESTANDAR' && cantidad > 1 ? [{ x: cx, y: cy - 250, h: 150, valor: `X${cantidad}` }] : []),
  ];
  return p;
}

export function piezasGanado(el) {
  const cantidad = Math.max(1, Math.round(el.input.cantidad || 1));
  return el.input.ganado === 'REMOLCAR_ECONOMICO' && cantidad > 1
    ? piezasEconomico(cantidad, el.of)
    : [piezaGanado(el)];
}

/** Lo que se dice en la lista de lonas del corte. */
export const descripcionGanado = (el) => `remolque de ganado ${el.input.largo}×${el.input.ancho}${el.input.ganado !== 'REMOLCAR_ECONOMICO' && (el.input.cantidad || 1) > 1 ? ` X${el.input.cantidad}` : ''}`;

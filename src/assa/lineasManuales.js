import catalogo from './catalogoModelos.json' with { type: 'json' };
import validacion from './validacionCatalogo.json' with { type: 'json' };
import { codigoAssa } from './codigos.js';
import { codigosCortina410, descripcionCortina410 } from './cortinas410.js';

// Iván, 10/12/2026: si RPS falla, o a un lote le falta una línea, el técnico la mete a mano con la referencia, la
// cantidad y el palet. Las medidas salen de la descripción, como en RPS: se propone la última conocida y se corrige.
export const SIN_RPS = 'SIN RPS';
export const MAXIMO_LINEAS_MANUALES = 200;
const error = mensaje => Object.assign(new Error(mensaje), { statusCode: 409 });

function ultimaDeRps(codigo) {
  const descripciones = validacion.referencias[codigo]?.descripciones ?? [];
  return descripciones.toSorted((a, b) => String(b.ultimaFecha ?? '').localeCompare(String(a.ultimaFecha ?? '')))[0]?.descripcion ?? null;
}

export function descripcionConocida(referencia) {
  const codigo = codigoAssa(referencia);
  if (!codigo) return null;
  return ultimaDeRps(codigo) ?? descripcionCortina410(codigo) ??
    catalogo.referencias[codigo]?.medidasPedidoCliente?.descripcion ?? null;
}

/** Referencias que la web sabe cortar o ha visto en RPS, para la lista del formulario. */
export function referenciasConocidas() {
  const codigos = new Set([...Object.keys(validacion.referencias), ...codigosCortina410(), ...Object.keys(catalogo.referencias)]);
  return [...codigos].sort().map(codigo => ({ codigo, descripcion: descripcionConocida(codigo) }));
}

/** Convierte lo que manda el navegador en líneas con la misma forma que las del SELECT de RPS. */
export function lineasManuales(entrada, fecha, pedido) {
  if (entrada == null) return [];
  if (!Array.isArray(entrada) || entrada.length > MAXIMO_LINEAS_MANUALES) throw error('Las líneas a mano no son válidas.');
  const ids = new Set();
  return entrada.map((m, i) => {
    const n = i + 1;
    if (!m || typeof m !== 'object') throw error(`La línea a mano ${n} no es válida.`);
    if (typeof m.id !== 'string' || !/^[A-Za-z0-9-]{1,40}$/.test(m.id)) throw error(`La línea a mano ${n} no es válida.`);
    if (ids.has(m.id)) throw error('Hay una línea a mano repetida.');
    ids.add(m.id);
    const referencia = typeof m.referencia === 'string' ? m.referencia.trim().toUpperCase() : '';
    if (!referencia || referencia.length > 40 || !codigoAssa(referencia)) {
      throw error(`La referencia de la línea a mano ${n} no es de Combursa: escríbela como 420150-0002.`);
    }
    if (typeof m.descripcion !== 'string' || m.descripcion.length > 300) throw error(`La descripción de la línea a mano ${n} no es válida.`);
    if (!Number.isSafeInteger(m.cantidad) || m.cantidad < 1 || m.cantidad > 9999) throw error(`La cantidad de la línea a mano ${n} debe ser un número entero.`);
    if (m.of != null && (typeof m.of !== 'string' || m.of.length > 20)) throw error(`La OF de la línea a mano ${n} no es válida.`);
    return { IDOrderLine: `manual-${m.id}`, CodOrder: pedido ?? SIN_RPS, NumLine: pedido ? n : `M${n}`, CodArticle: referencia,
      descripcion: m.descripcion.trim(), comentarioLinea: null, cantidad: m.cantidad, of_: m.of?.trim() || null,
      entregaSolicitada: fecha, manual: true };
  });
}

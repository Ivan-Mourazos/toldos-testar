import { r, REGLAS_CORTINA } from './cortina.ts';
import { nuevaCortina } from './nuevaCortina.ts';
import type { LineaPuertaRps } from './rps.ts';
import type { Puerta } from './tipos.ts';

const CON_RIEL = new Set(['CORTINARS', 'LCRSESCENARIOS']);
const SIN_RIEL = 'LONACORTINASRIEL';
const TRAMOS: Readonly<Record<string, number>> = { DOS: 2, TRES: 3, CUATRO: 4, CINCO: 5, SEIS: 6 };
const numero = (t: string) => Number(t.replace(',', '.'));
const unidadesValidas = (n: number) => Number.isInteger(n) && n >= 1 && n <= 50;

const MEDIDAS = /(\d+(?:[.,]\d+)?)\s*(CM|MM|M)?\s*(?:DE\s+FRENTE\s+)?[X×]\s*(\d+(?:[.,]\d+)?)\s*(?:(CM|MM|M)\b)?(?:\s*(?:DE\s+CA[IÍ]DA\s*)?\(?\s*\+\s*(\d+(?:[.,]\d+)?)\s*CM\b)?/;

/** Propone la medida comercial. Si hay dos caídas, la oficina debe dibujar la forma. */
function medidasDelTexto(texto: string) {
  const m = MEDIDAS.exec(texto);
  if (!m || [m[2], m[4]].some(u => u && u !== 'CM')) return null;
  const antes = texto.slice(0, m.index), despues = texto.slice(m.index + m[0].length);
  if (/\/\s*$/.test(antes) || /^\s*\//.test(despues)) return null;
  return { frente: numero(m[1]), alto: r(numero(m[3]) + (m[5] ? numero(m[5]) : 0)), suplemento: Boolean(m[5]) };
}

/** La línea de RPS da una propuesta. La oficina confirma la confección y la bobina. */
export function cortinasDesdeRps(l: LineaPuertaRps): { puertas: Puerta[]; avisos: string[] } | null {
  const articulo = l.articulo.trim().toUpperCase();
  const conRiel = CON_RIEL.has(articulo);
  if (!conRiel && articulo !== SIN_RIEL) return null;

  const of = l.of.trim();
  const observaciones = [l.articulo.trim(), l.descripcion.trim(), l.comentario.trim()].filter(Boolean).join(' · ');
  const texto = [l.comentario, l.descripcion].join(' ').replace(/\s+/g, ' ').trim().toUpperCase();
  const medidas = medidasDelTexto(texto);
  const tramosTexto = /\bEN\s+(DOS|TRES|CUATRO|CINCO|SEIS|\d+)\s+TRAMOS\b/.exec(texto)?.[1];
  const tramosPedidos = tramosTexto ? TRAMOS[tramosTexto] ?? Number(tramosTexto) : 1;
  const tramos = unidadesValidas(tramosPedidos) ? tramosPedidos : 1;
  const doble = /\bRUEDAS?\s+DOBLES?\b/.test(texto);
  const pvc = /\bPVC\s*(\d{3})\b/.exec(texto)?.[1] ?? /\b(\d{3})\s*GR?\/M/.exec(texto)?.[1];
  const ignifugo = /\bIGN[IÍ]FUG[OA]\s+M2\b/.test(texto);
  const material = pvc ? 'PVC ' + pvc + (ignifugo ? ' IGNÍFUGO M2' : '') : '';
  const color = /\bCOLOR\s+([A-ZÁÉÍÓÚÑ]+(?:\s+(?!(?:CON|Y|EN|RAL)\b)[A-ZÁÉÍÓÚÑ]+)?(?:\s+(?:RAL\s+)?\d{4})?)/.exec(texto)?.[1];
  const unidades = unidadesValidas(l.cantidad) ? l.cantidad : 1;
  const fichas = tramos > 1 ? tramos : unidades <= 4 ? unidades : 1;
  const cantidad = tramos === 1 && fichas === 1 ? unidades : 1;
  const puertas = Array.from({ length: fichas }, (_, i): Puerta => {
    const base = nuevaCortina(conRiel);
    const c = base.cortina!;
    if (doble) {
      c.ruedas.doble = true;
      if (conRiel) {
        c.montaje = 'sahecoTubo';
        c.descuento = REGLAS_CORTINA.descuentos.sahecoTubo;
      }
    }
    if (tramos > 1) {
      c.medidaDe = 'hueco';
      c.lonasEnHueco = tramos;
      if (i > 0) c.bordes.izquierda.lleva.push('union');
      if (i < tramos - 1) c.bordes.derecha.lleva.push('union');
    }
    return { ...base, of, cantidad, frente: medidas?.frente ?? 0, alto: medidas?.alto ?? 0,
      material: material || base.material, color: color ?? base.color, observaciones };
  });
  const aviso = 'Cortina · OF ' + (of || 'SIN OF') + ': ';
  const avisos = [aviso + 'revisa con la hoja del pedido los bordes, ruedas y ollaos, la bobina y si la medida es del hueco o de la lona.'];
  if (!medidas) avisos.push(aviso + 'revisa la forma y pon a mano el ancho × caída.');
  if (medidas?.suplemento) avisos.push(aviso + 'se ha sumado el suplemento a la caída. Comprueba en la hoja a qué medida corresponde.');
  if (tramos > 1 && unidades > 1) avisos.push(aviso + 'confirma cuántos conjuntos corresponden a los tramos indicados.');
  if (!unidadesValidas(l.cantidad) || !unidadesValidas(tramosPedidos)) avisos.push(aviso + 'comprueba el número de lonas y tramos.');
  return { puertas, avisos };
}

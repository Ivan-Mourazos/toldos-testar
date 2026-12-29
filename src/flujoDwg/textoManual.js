import { anchoArial } from '../domain/corteLona/texto.js';

// Un texto puesto a mano en ZWCAD se queda exactamente donde lo dejó el técnico (Iván, 28/12/2026). El MTEXT dice dónde está
// por una de nueve anclas y puede llevar varios renglones; la máquina recibe un TEXT por renglón, por el principio de su línea
// base o centrado en su punto medio.

const ACENTO = /[ÁÀÂÄÃÉÈÊËÍÌÎÏÓÒÔÖÕÚÙÛÜÑ]/;
const radianes = (g) => (g * Math.PI) / 180;

/** Los renglones de un MTEXT: los saltos escritos y los que hace el CAD al llegar al ancho de su caja. */
function partir(renglones, ancho, h) {
  if (!(ancho > 0)) return renglones;
  return renglones.flatMap((renglon) => {
    // Con un pelo de margen: la caja que calcula la web va justa y su texto no se parte.
    if (anchoArial(renglon, h) <= ancho * 1.02) return [renglon];
    const salida = [''];
    for (const palabra of renglon.split(' ')) {
      const junto = salida.at(-1) ? `${salida.at(-1)} ${palabra}` : palabra;
      if (salida.at(-1) && anchoArial(junto, h) > ancho) salida.push(palabra);
      else salida[salida.length - 1] = junto;
    }
    return salida;
  });
}

/**
 * Los renglones de un texto en su sitio.
 * @param {{ x: number, y: number, h: number, giro: number, ancla: number, renglones: string[], ancho?: number, interlineado?: number, exacto?: boolean }} puesto
 *   `ancla`: la del MTEXT, de 1 (arriba a la izquierda) a 9 (abajo a la derecha).
 * @returns {Array<{ valor: string, x: number, y: number, centrado: boolean }>}
 */
export function renglonesEnSuSitio({ x, y, h, giro, ancla, renglones, ancho = 0, interlineado = 1, exacto = false }) {
  const lado = (ancla - 1) % 3, fila = Math.floor((ancla - 1) / 3);   // 0 izquierda, 1 centro, 2 derecha · 0 arriba, 1 medio, 2 abajo
  const lineas = partir(renglones, ancho, h);
  // Lo que sube cada renglón sobre su base. Anclado por arriba, el CAD cuenta también la tilde de la mayúscula (un cuarto más).
  const alto = lineas.map((l) => (fila === 0 && ACENTO.test(l) ? 1.25 * h : h)), paso = (5 / 3) * h * interlineado;
  const bases = [];
  for (const i of lineas.keys()) bases.push(i === 0 ? -alto[0] : exacto ? bases[i - 1] - paso : bases[i - 1] - paso - (alto[i] - h));
  const subir = (fila / 2) * -bases.at(-1);
  const [c, s] = [Math.cos(radianes(giro)), Math.sin(radianes(giro))];
  return lineas.flatMap((valor, i) => {
    if (!valor.trim()) return [];
    const centrado = lado === 1;
    const dx = lado === 2 ? -anchoArial(valor, h) : 0, dy = bases[i] + subir + (centrado ? h / 2 : 0);
    return [{ valor, centrado, x: x + dx * c - dy * s, y: y + dx * s + dy * c }];
  });
}

/** El mismo texto después de un espejo: se lee del derecho y ocupa el mismo sitio, así que la izquierda pasa a ser la derecha. */
export const anclaEnEspejo = (ancla) => ancla + [2, 0, -2][(ancla - 1) % 3];

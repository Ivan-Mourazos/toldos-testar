import type { CotaEscena, EscenaRemolque, Vec3 } from '../../../remolques/escena/tipos.ts';

// Cotas de la 3/4 girada con el ratón: las de las caras que se ven desde donde se mira. Las de las
// caras de atrás no, porque se pintarían encima de la lona.
//  - Dos caras a la vista (una punta y un lateral), como en la 3/4 fija: el largo en el lateral que
//    se ve; de la punta, el ancho y el alto, este en la arista de fuera para no montarse en el lateral.
//  - De frente a una punta: todas las cotas de esa vista. De lado: todas las del lateral.
//  - Casi desde arriba: las de la vista de arriba.

/** Una cara que se ve con menos de ~15° se ve de canto: sus cotas no se leen. */
const DE_CANTO = 0.26;
/** Mirando desde más de ~65° sobre el suelo. */
const DESDE_ARRIBA = 0.9;

const reflejar = (p: Vec3): Vec3 => [-p[0], p[1], p[2]];

/** La misma cota al otro lado del eje del remolque. */
function reflejada(c: CotaEscena): CotaEscena {
  return {
    ...c, desde: reflejar(c.desde), hasta: reflejar(c.hasta),
    ...(c.hueco ? { hueco: { borde: reflejar(c.hueco.borde), dentro: { desde: reflejar(c.hueco.dentro.desde), hasta: reflejar(c.hueco.dentro.hasta) } } } : {}),
  };
}

const esHorizontal = (c: CotaEscena) => c.desde[1] === c.hasta[1] && c.desde[0] !== c.hasta[0];
const esVertical = (c: CotaEscena) => c.desde[0] === c.hasta[0] && c.desde[1] !== c.hasta[1];
const arriba = (c: CotaEscena) => Math.max(c.desde[1], c.hasta[1]);
const largoDe = (c: CotaEscena) => Math.abs(c.hasta[1] - c.desde[1]);

/** De detrás, las mismas que la 3/4 enseña delante: el ancho de abajo y, si delante lleva alto, el alto entero. */
function deDetrasComoLa34(escena: EscenaRemolque): CotaEscena[] {
  const detras = escena.cotas.filter((c) => c.vistas.includes('detras'));
  const delante34 = escena.cotas.filter((c) => c.vistas.includes('delante') && c.vistas.includes('tres-cuartos'));
  const ancho = detras.filter(esHorizontal).sort((a, b) => a.desde[1] - b.desde[1])[0];
  const alto = delante34.some(esVertical)
    ? detras.filter(esVertical).sort((a, b) => arriba(b) - arriba(a) || largoDe(b) - largoDe(a))[0]
    : undefined;
  return [ancho, alto].filter((c): c is CotaEscena => c !== undefined);
}

/** `mirada`: de dónde mira la cámara respecto al centro del remolque, en ejes de la escena. */
export function cotasLibres(escena: EscenaRemolque, mirada: Vec3): CotaEscena[] {
  const [mx, my, mz] = mirada;
  const total = Math.hypot(mx, my, mz) || 1;
  if (my / total > DESDE_ARRIBA) return escena.cotas.filter((c) => c.vistas.includes('arriba'));
  const horizontal = Math.hypot(mx, mz) || 1;
  const verLado = Math.abs(mx) / horizontal > DE_CANTO;
  const verPunta = Math.abs(mz) / horizontal > DE_CANTO;
  // Las cotas del lateral van en el derecho (x > 0); mirando desde la izquierda, se reflejan.
  const derecha = mx >= 0;
  const punta = mz >= 0 ? 'delante' : 'detras';
  const alLado = (c: CotaEscena) => (derecha ? c : reflejada(c));

  if (!verPunta) {
    return escena.cotas.filter((c) => c.vistas.includes('lateral'))
      .filter((c) => !c.soloEnSuLado || (c.desde[0] >= 0) === derecha)
      .map((c) => (c.soloEnSuLado ? c : alLado(c)));
  }
  if (!verLado) return escena.cotas.filter((c) => c.vistas.includes(punta));

  const largo = escena.cotas.filter((c) => c.vistas.includes('lateral') && c.vistas.includes('tres-cuartos')).map(alLado);
  const dePunta = punta === 'delante'
    ? escena.cotas.filter((c) => c.vistas.includes('delante') && c.vistas.includes('tres-cuartos'))
    : deDetrasComoLa34(escena);
  // El alto de delante va a la izquierda y el de detrás a la derecha: la arista de fuera vista desde
  // la 3/4 de cada punta. Desde el otro lado, se reflejan.
  const alOtroLado = punta === 'delante' ? !derecha : derecha;
  return [...largo, ...dePunta.map((c) => (alOtroLado ? reflejada(c) : c))];
}

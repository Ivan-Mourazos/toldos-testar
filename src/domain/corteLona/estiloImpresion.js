// Cómo se ven los planos en pantalla y en papel (Iván, 23/12/2026): los colores de siempre de la oficina, vivos, también en
// el PDF. Textos en verde oscuro, cotas en verde fluorescente, rotulador en rojo, ventanas en azul y recortes y curvas de
// cutter en menta, que antes compartían el verde con las cotas. Producción imprime en blanco y negro: ahí cada color se
// vuelve un gris, así que la carga de cada uno está elegida por el gris que da y los más claros llevan la raya más gruesa.

/** Capas con el contorno de las piezas. Las ventanas no: llevan dos rayas juntas y, gruesas, se hacen un marco negro. */
const CONTORNO = new Set(['DISCO1', 'corte', 'cortes - lona']);
/** Colores (ACI) que no son los de la plantilla de la oficina. */
export const MENTA = 122, AZUL_VENTANA = 150;
/** Por capa, el color de cada plantilla y el nuevo. «curv» es el hueco de la ventana en puertas (3) y una curva de corte en toldos y remolques (112). */
export const COLOR_CAPA = { CUTTER: { 112: MENTA, 3: MENTA }, curv: { 112: MENTA, 3: AZUL_VENTANA } };
/** El cristal de la ventana, igual en todos los productos (Iván, 12/2026): en DISCO1, porque se corta, y en azul de ventana.
 * La capa «corte (vent)» es de plantillas antiguas: no se usa. */
export const CRISTAL = { capa: 'DISCO1', color: AZUL_VENTANA };
/** Las rayas de una pieza de cristal: las de corte, en azul. El color no va a la máquina, solo cuenta la capa. */
export const rayasCristal = (lineas) => lineas.map(l => (l.capa === CRISTAL.capa ? { ...l, color: CRISTAL.color } : l));
export const GROSOR = { contorno: .3, medio: .18, fino: .13 };
/** Capas de color claro: en gris, una raya fina se imprime a puntos y casi no se ve. */
const CLARAS = new Set(['cotas', 'CUTTER', 'curv', 'ejes']);
/** Grosor en papel, en mm. */
/** El cristal va junto al hueco: con el grosor del contorno, las dos rayas se hacían un marco. */
const esCristal = (capa, color) => capa === CRISTAL.capa && color === CRISTAL.color;
export const grosorCapa = (capa, deCota = false, color = undefined) => (deCota || CLARAS.has(capa) || esCristal(capa, color) ? GROSOR.medio : CONTORNO.has(capa) ? GROSOR.contorno : GROSOR.fino);

/** Lo que engorda en papel la letra de color claro (mm): un número pequeño en gris medio se quedaba flojo. */
export const cargaLetra = (capa, alto, deCota = false) => (deCota || CLARAS.has(capa) ? Math.min(.1, alto * .05) : 0);

/** El color en la web y en el PDF, sobre blanco. El verde fluorescente y la menta del CAD, sobre blanco, no se leerían: van
 * igual de vivos y con más carga (gris de 60 a 115 sobre 255 al imprimir). */
export const COLOR_BLANCO = { 1: '#f00000', 2: '#c4bd00', 3: '#00b400', 4: '#009c9c', 5: '#0000e8', 6: '#d800d8', 7: '#000000', 8: '#777777', 9: '#bbbbbb',
  11: '#e0605c', 23: '#a8481c', 30: '#e67200', 40: '#d38d00', 51: '#c9c97a', 106: '#00702c', [MENTA]: '#00a88f', 112: '#00a88f', [AZUL_VENTANA]: '#0070ff', 160: '#003fff' };
/** Los fondos (franjas del saco, velcro), claros: llevan rayas y letra encima. */
export const FONDO_BLANCO = { 2: '#ffdc1f', 11: '#f6c4c2' };

// Unas plantillas alinean los números con espacios y otras no: se respeta la de cada una.
const comoEstaba = (n, sangria) => (sangria ? String(n).padStart(6) : String(n));

/** Color de cutter y ventanas, grosor de impresión por capa y salida en color. Del dibujo solo cambia el color propio del hueco de la ventana. */
export function estiloImpresionDxf(src) {
  const inicio = src.search(/\n {2}2\nLAYER\n/), fin = src.indexOf('\n  0\nENDTAB\n', inicio);
  if (inicio < 0 || fin < 0) return src;
  const capas = src.slice(inicio, fin).split(/(?=\n {2}0\nLAYER\n)/).map((registro, i) => {
    const capa = i ? /\n {2}2\n([^\n]+)\n/.exec(registro)?.[1] : null;
    if (!capa) return registro;
    const conGrosor = registro.replace(/(\n370\n)( *)[^\n]+/, (_, codigo, sangria) => codigo + comoEstaba(Math.round(grosorCapa(capa) * 100), sangria));
    return conGrosor.replace(/(\n 62\n)( *)(\d+)/, (todo, codigo, sangria, n) => (COLOR_CAPA[capa]?.[n] ? codigo + comoEstaba(COLOR_CAPA[capa][n], sangria) : todo));
  }).join('');
  const cristal = `\n  8\n${CRISTAL.capa}\n 62\n${CRISTAL.color}\n`;
  // El COLOR.ctb de la plantilla no está en los PC de la oficina; zwcad.ctb viene con ZWCAD: imprime cada color y respeta el grosor de cada capa.
  return (src.slice(0, inicio) + capas + src.slice(fin).replaceAll('\n  8\ncurv\n 62\n3\n', `\n  8\ncurv\n 62\n${AZUL_VENTANA}\n`)
    .replaceAll(cristal, `${cristal}370\n${String(Math.round(GROSOR.medio * 100)).padStart(6)}\n`))
    .replaceAll('\nCOLOR.ctb\n', '\nzwcad.ctb\n');
}

// Cómo se ven los planos en pantalla y en papel (Iván, 22/12/2026). Producción los imprime en blanco y negro, así que en
// papel manda el grosor: el contorno de la lona, grueso; ventanas, cotas y marcas, finas; y toda la letra, negra. En la
// web y en el CAD siguen en color: notas en negro y cotas en naranja, para que el verde quede solo para el cutter.

/** Capas con el contorno de las piezas. Las ventanas no: llevan dos rayas juntas y, gruesas, se hacen un marco negro. */
const CONTORNO = new Set(['DISCO1', 'corte', 'cortes - lona']);
/** Color (ACI) de las capas que cambian: el de la plantilla de la oficina y el nuevo. */
export const COLOR_CAPA = { texto: { plantilla: 106, nuevo: 7 }, cotas: { plantilla: 3, nuevo: 30 } };
export const GROSOR = { contorno: .3, fino: .13 };
/** Grosor en papel, en mm. */
export const grosorCapa = (capa, deCota = false) => (CONTORNO.has(capa) && !deCota ? GROSOR.contorno : GROSOR.fino);

// Unas plantillas alinean los números con espacios y otras no: se respeta la de cada una.
const comoEstaba = (n, sangria) => (sangria ? String(n).padStart(6) : String(n));

/** Color de notas y cotas, grosor de impresión por capa y salida en negro. No toca ninguna entidad del dibujo. */
export function estiloImpresionDxf(src) {
  const inicio = src.search(/\n {2}2\nLAYER\n/), fin = src.indexOf('\n  0\nENDTAB\n', inicio);
  if (inicio < 0 || fin < 0) return src;
  const capas = src.slice(inicio, fin).split(/(?=\n {2}0\nLAYER\n)/).map((registro, i) => {
    const capa = i ? /\n {2}2\n([^\n]+)\n/.exec(registro)?.[1] : null;
    if (!capa) return registro;
    const conGrosor = registro.replace(/(\n370\n)( *)[^\n]+/, (_, codigo, sangria) => codigo + comoEstaba(Math.round(grosorCapa(capa) * 100), sangria));
    const color = COLOR_CAPA[capa];
    return color ? conGrosor.replace(/(\n 62\n)( *)(\d+)/, (todo, codigo, sangria, n) => (Number(n) === color.plantilla ? codigo + comoEstaba(color.nuevo, sangria) : todo)) : conGrosor;
  }).join('');
  // El estilo de impresión viene con ZWCAD: imprime todo en negro y respeta el grosor de cada capa.
  return (src.slice(0, inicio) + capas + src.slice(fin)).replaceAll('\nCOLOR.ctb\n', '\nMonochrome.ctb\n');
}

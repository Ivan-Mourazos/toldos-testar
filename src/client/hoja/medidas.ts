import { lineasObservaciones } from '../../remolques/hoja/observaciones.ts';
import { COLUMNAS_POR_TRAMO_A_LO_ANCHO, llevaDetalles, nivelVistas, type NivelVistas, type PaginaHojaDatos } from '../../remolques/hoja/pagina.ts';
import { esDetalle, type VistaDetalle, type VistaHoja } from '../remolques/render/captura';

// Tamaños de la hoja de taller, en milímetros de papel (A4 apaisado). hoja.css usa los mismos
// números: si cambias uno aquí, cámbialo allí. Las vistas se capturan a 220 ppp de su tamaño
// impreso para que el papel no las pixele (mínimo pedido: 200 ppp).

export const PX_POR_MM = 220 / 25.4;
export const aPixeles = (mm: number) => Math.round(mm * PX_POR_MM);

/** Ancho del hueco del dibujo (a la derecha de la columna de datos) y separación entre vistas. */
export const ANCHO_DIBUJO_MM = 211;
export const HUECO_MM = 3;
// Encima de cada recuadro va el nombre de la vista, en una línea de 3,5 mm (hoja.css): el cuerpo
// de la hoja mide el alto de las dos filas de vistas, más el hueco, más dos nombres.

/** Letra de cotas y números de ollaos: 2,5 mm (algo más de 7 pt, lo mínimo que se lee bien
 *  impreso; 1 pt = 0,3528 mm). */
export const LETRA_COTA_MM = 2.5;

/** Franja al pie de la vista de delante y de la de detrás para la recogida de esa cara (Iván,
 *  30/09/2026): una línea de 7 pt como mucho (`.hoja-vista-nota` en hoja.css). El dibujo se
 *  encuadra por encima de ella. */
export const NOTA_VISTA_MM = 3.5;

export interface MedidaMm { ancho: number; alto: number }

const NORMAL: Record<Exclude<VistaHoja, VistaDetalle>, MedidaMm> = {
  'tres-cuartos': { ancho: 104, alto: 56 },
  'tres-cuartos-detras': { ancho: 104, alto: 56 },
  delante: { ancho: 52, alto: 47 },
  detras: { ancho: 52, alto: 47 },
  lateral: { ancho: 101, alto: 47 },
};

/** Con la tabla de ganchos no cabe todo: primero encogen las vistas rectas, luego las 3/4. */
const CON_GANCHOS: Record<Exclude<VistaHoja, VistaDetalle>, MedidaMm> = {
  'tres-cuartos': { ancho: 104, alto: 44 },
  'tres-cuartos-detras': { ancho: 104, alto: 44 },
  delante: { ancho: 52, alto: 35 },
  detras: { ancho: 52, alto: 35 },
  lateral: { ancho: 101, alto: 35 },
};

/** Con las dos tablas a tramos (hoja.css: `.vistas-minimas`). */
const MINIMAS: Record<Exclude<VistaHoja, VistaDetalle>, MedidaMm> = {
  'tres-cuartos': { ancho: 104, alto: 40 },
  'tres-cuartos-detras': { ancho: 104, alto: 40 },
  delante: { ancho: 52, alto: 31 },
  detras: { ancho: 52, alto: 31 },
  lateral: { ancho: 101, alto: 31 },
};

/** Con el dibujo de confección (Iván, 10/12/2026): las tres vistas rectas en una columna de 84 mm entre los datos y el
 *  dibujo (arriba delante y detrás, una al lado de otra; debajo la lateral), con sus cotas; sin 3/4 («en vez de la 3/4,
 *  las tres: lado, delante y atrás»). Caben en el cuerpo de siempre (113, 89 y 81 mm: dos filas, un hueco de 3 y dos
 *  nombres de 3,5). hoja.css: `.con-cad`. */
export const ANCHO_COLUMNA_VISTAS_MM = 84;
const ANCHO_CARA_MM = (ANCHO_COLUMNA_VISTAS_MM - 3) / 2;
const CON_DIBUJO: Record<NivelVistas, { caras: number; lateral: number }> = {
  0: { caras: 48, lateral: 44 },
  1: { caras: 38, lateral: 34 },
  2: { caras: 34, lateral: 30 },
};
/** Con el detalle de la recogida de cada cara, una tercera fila (Iván, 15/12/2026): las caras y la lateral encogen,
 *  pero sin la recogida al pie su dibujo apenas pierde. */
const CON_DETALLES: Record<NivelVistas, { caras: number; lateral: number; detalle: number }> = {
  0: { caras: 37, lateral: 29, detalle: 36 },
  1: { caras: 30, lateral: 26, detalle: 26 },
  2: { caras: 26, lateral: 22, detalle: 22 },
};

export function tamanoVista(vista: VistaHoja, nivel: NivelVistas, conDibujo = false, conDetalles = false): MedidaMm {
  if (conDibujo) {
    const altos = conDetalles ? CON_DETALLES[nivel] : { ...CON_DIBUJO[nivel], detalle: 30 };
    if (vista === 'lateral') return { ancho: ANCHO_COLUMNA_VISTAS_MM, alto: altos.lateral };
    if (vista === 'delante' || vista === 'detras') return { ancho: ANCHO_CARA_MM, alto: altos.caras };
    if (esDetalle(vista)) return { ancho: ANCHO_CARA_MM, alto: altos.detalle };
    // Las 3/4 no salen en esta hoja: se capturan pequeñas.
    return { ancho: ANCHO_CARA_MM, alto: 30 };
  }
  // Sin el dibujo no hay detalles: se capturarían como una cara.
  if (esDetalle(vista)) return NORMAL.delante;
  return [NORMAL, CON_GANCHOS, MINIMAS][nivel][vista];
}

// Las observaciones que caben seguro con las tablas a todo el ancho, en líneas de unos 28 caracteres a 9 pt. Medido en
// la hoja: unas 9 con la tabla de ollaos y 3 con la de ganchos debajo; se deja margen por los datos de dos líneas.
const CARACTERES_POR_LINEA = 28;
const LINEAS_A_LO_ANCHO = { sinGanchos: 6, conGanchos: 2 };

function observacionesCortas(pagina: PaginaHojaDatos): boolean {
  const lineas = lineasObservaciones(pagina.observaciones === '—' ? '' : pagina.observaciones)
    .reduce((n, linea) => n + Math.ceil(linea.length / CARACTERES_POR_LINEA), 0);
  return lineas <= LINEAS_A_LO_ANCHO[pagina.ganchos ? 'conGanchos' : 'sinGanchos'];
}

/**
 * La captura y la impresión deben elegir el mismo nivel antes de medir las vistas. Las vistas, siempre lo más grandes
 * que se pueda (Iván, 15/12/2026): si las tablas a todo el ancho se ahorran tramos y las observaciones son cortas, el
 * nivel se calcula con ellas. Esa hoja lleva las tablas a todo el ancho sí o sí (`soloAncho`): estrechas, con las
 * vistas grandes, no cabría la derecha.
 */
export function distribucionHoja(pagina: PaginaHojaDatos) {
  const conDibujo = Boolean(pagina.dibujoCad) && !pagina.ganado;
  const nivelEstrecho = nivelVistas(pagina);
  const nivelAncho = nivelVistas(pagina, COLUMNAS_POR_TRAMO_A_LO_ANCHO);
  const soloAncho = conDibujo && nivelAncho < nivelEstrecho && observacionesCortas(pagina);
  const nivel = soloAncho ? nivelAncho : nivelEstrecho;
  const conDetalles = llevaDetalles(pagina);
  const medida = (vista: VistaHoja): MedidaMm => tamanoVista(vista, nivel, Boolean(pagina.dibujoCad), conDetalles);
  return { nivel, conDetalles, medida, soloAncho };
}

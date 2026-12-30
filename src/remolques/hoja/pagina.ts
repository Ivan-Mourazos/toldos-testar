import type { BaquetonInput } from "../calc/baqueton.ts";
import { sinReves, type Lado } from "../calc/ganchos.ts";
import type { CabeceraInput, LonaInput } from "../calc/lona.ts";
import { sinPosiciones, type RepartoLados } from "../calc/ollaos.ts";
import type { CalcParams } from "../calc/params.ts";
import { nombreRecogida, notaRecogida } from "../etiquetas.ts";
import { rolloMm } from "../rollo.ts";
import type { TipoPlanteamiento } from "../store/types.ts";
import { datosHoja, type DatosHoja } from "./datos-hoja.ts";
import { lineasObservaciones } from "./observaciones.ts";
import type { ElementoHoja } from "./tipos.ts";

// Todo lo que lleva una hoja de taller, en texto: lo de la web vieja (cabecera, título, banda,
// grupos y tabla de ollaos) y lo nuevo de la fase 4 (tabla de ganchos).

const fmt = (n: number) => n.toLocaleString("es-ES", { maximumFractionDigits: 2 });
const oRaya = (valor: string | undefined) => (valor ?? "").trim() || "—";

export interface CabeceraHoja {
  cliente: string;
  realizadoPor: string;
  /** Vacío en la vista previa; al generar, el revisor de CoordinaOT (fase 5). */
  revisadoPor: string;
  numeroPedido: string;
  of: string;
  fecha: string;
}
export interface FilaPosiciones { nombre: string; posiciones: number[] }
export type NivelVistas = 0 | 1 | 2;
export interface TablaPosiciones { titulo: string; columnas: number; filas: FilaPosiciones[] }
export interface PaginaHojaDatos extends DatosHoja {
  /** La versión del elemento (10, 11…): identifica la hoja. */
  clave: string;
  tipo: TipoPlanteamiento;
  cabecera: CabeceraHoja;
  ollaos: TablaPosiciones;
  ganchos: TablaPosiciones | null;
  /** Lo que se escribe al pie de la vista de delante y de la de detrás: su recogida (Iván,
   *  30/09/2026). null en el baquetón, que no lleva. */
  notasVistas: { delante: string; detras: string } | null;
  /** El nombre de la recogida de cada cara («GOMA», «PUENTES ESVA»…), null si esa cara no recoge; todo null
   *  en el baquetón. Con el dibujo de confección, cada cara que recoge lleva su detalle de esquina (Iván,
   *  15/12/2026). */
  recogidas: { delante: string | null; detras: string | null } | null;
  /** Debajo del MATERIAL: los ML del corte de su lona (Iván, 16/11/2026). "" si no se sabe. */
  metrosCorte: string;
  /** El dibujo de confección de su presentación del plano (Iván, 10/12/2026); sin él, la hoja de siempre. */
  dibujoCad?: import("./tipos.ts").DibujoCadHoja | null;
  /** Remolque de ganado: su modelo y cantidad, para pintar el dibujo de la plantilla en vez de las vistas. */
  ganado?: { modelo: string; cantidad: number; medidasCal?: import("../ganado/medidas.ts").MedidasCal };
}

/** 12 columnas como la hoja de siempre; más si algún lado lleva más (la vieja cortaba en 12). */
export const COLUMNAS_MINIMAS = 12;
const columnas = (filas: FilaPosiciones[]) => Math.max(COLUMNAS_MINIMAS, ...filas.map((f) => f.posiciones.length));

/** Las columnas que caben en el A4 con cifras como 1357,5 (a 7 pt); con más, la tabla sigue debajo en otro tramo. */
export const COLUMNAS_POR_TRAMO = 20;
/** En la hoja con dibujo, con la tabla a todo el ancho (también bajo los datos): 215 mm para las cifras. */
export const COLUMNAS_POR_TRAMO_A_LO_ANCHO = 26;
export interface TramoTabla { inicio: number; columnas: number; filas: FilaPosiciones[] }

/** Una tabla corta va entera; una larga, a tramos con la numeración seguida y solo los lados que llegan a cada tramo. */
export function tramosTabla(tabla: TablaPosiciones, porTramo = COLUMNAS_POR_TRAMO): TramoTabla[] {
  if (tabla.columnas <= porTramo) return [{ inicio: 0, columnas: tabla.columnas, filas: tabla.filas }];
  const tramos: TramoTabla[] = [];
  for (let inicio = 0; inicio < tabla.columnas; inicio += porTramo) {
    tramos.push({ inicio, columnas: porTramo, filas: tabla.filas.filter((f) => f.posiciones.length > inicio) });
  }
  return tramos;
}
const LADOS_TABLA: Lado[] = ["laterales", "atras", "delante"];

export function fechaEs(fecha: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : fecha;
}

export function cabeceraHoja(c: CabeceraInput, revisadoPor = ""): CabeceraHoja {
  return {
    cliente: oRaya(c.cliente),
    realizadoPor: oRaya(c.realizadoPor),
    revisadoPor,
    numeroPedido: oRaya(c.numeroPedido.toUpperCase()),
    of: oRaya(c.ordenFabricacion),
    fecha: oRaya(fechaEs(c.fecha)),
  };
}

export function tituloOllaos(input: LonaInput | BaquetonInput, primerOllao: number): string {
  if (input.modoOllaos === "REPARTIDOS") {
    return `OLLAOS · REPARTIDOS · PRIMER Y ÚLTIMO OLLAO A ${fmt(primerOllao)} CM DEL BORDE`;
  }
  if (input.modoOllaos === "SEGUN GANCHOS") {
    return (input.ollaosExtremos ?? true)
      ? `OLLAOS · SEGÚN GANCHOS · UNO ENTRE CADA DOS GANCHOS Y LOS DE LOS EXTREMOS A ${fmt(primerOllao)} CM DEL BORDE`
      : "OLLAOS · SEGÚN GANCHOS · UNO ENTRE CADA DOS GANCHOS, SIN OLLAOS EN LOS EXTREMOS";
  }
  if (input.modoOllaos === "SIN OLLAOS") return "SIN OLLAOS";
  return `OLLAOS · ${input.modoOllaos || "SIN ELEGIR"}`;
}

const NOMBRE_OLLAOS: Record<Lado, string> = {
  laterales: "OLLAOS LATERALES DE ATRÁS A ADELANTE",
  atras: "OLLAOS ATRÁS DE IZQUIERDA A DERECHA",
  delante: "OLLAOS DELANTE DE IZQUIERDA A DERECHA",
};

/** Las posiciones de los ollaos sobre la lona hecha (o el remolque hecho del baquetón). */
export function tablaOllaos(input: LonaInput | BaquetonInput, reparto: RepartoLados, primerOllao: number): TablaPosiciones {
  // Sin ollaos no hay tabla: la hoja lleva solo el título.
  const filas = input.modoOllaos === "SIN OLLAOS" ? [] : LADOS_TABLA.map((lado) => ({ nombre: NOMBRE_OLLAOS[lado], posiciones: reparto[lado] }));
  return { titulo: tituloOllaos(input, primerOllao), columnas: columnas(filas), filas };
}

/** [normal, medido al revés]: el lado medido desde el otro extremo se lee al revés. */
const NOMBRE_GANCHOS: Record<Lado, [string, string]> = {
  laterales: ["GANCHOS LATERALES DE ATRÁS A ADELANTE", "GANCHOS LATERALES DE ADELANTE A ATRÁS (MEDIDO AL REVÉS)"],
  atras: ["GANCHOS ATRÁS DE IZQUIERDA A DERECHA", "GANCHOS ATRÁS DE DERECHA A IZQUIERDA (MEDIDO AL REVÉS)"],
  delante: ["GANCHOS DELANTE DE IZQUIERDA A DERECHA", "GANCHOS DELANTE DE DERECHA A IZQUIERDA (MEDIDO AL REVÉS)"],
};

/** Solo con «Según ganchos»: los ganchos tal cual vienen en el pedido, medidos sobre el remolque. */
export function tablaGanchos(input: LonaInput | BaquetonInput): TablaPosiciones | null {
  if (input.modoOllaos !== "SEGUN GANCHOS") return null;
  const ganchos = input.ganchos ?? sinPosiciones();
  const alReves = input.ganchosAlReves ?? sinReves();
  const filas = LADOS_TABLA.map((lado) => ({ nombre: NOMBRE_GANCHOS[lado][alReves[lado] ? 1 : 0], posiciones: ganchos[lado] }));
  return { titulo: "GANCHOS · SOBRE EL REMOLQUE, COMO VIENEN EN EL PEDIDO", columnas: columnas(filas), filas };
}

/** Lo que ocupan en la hoja la tabla de ganchos y cada tramo de más, y lo que libera encoger las vistas una vez. */
const ALTO_TABLA_GANCHOS_MM = 20, ALTO_TRAMO_MM = 8.5, ALTO_LIBERADO_MM = 24;

/** Con tabla de ganchos o tablas a tramos no cabe todo: 0 = vistas normales, 1 = pequeñas, 2 = mínimas.
 *  `porTramo`: las columnas de cada tramo (más con las tablas a todo el ancho de la hoja con dibujo). */
export function nivelVistas(pagina: Pick<PaginaHojaDatos, "ganchos" | "ollaos">, porTramo = COLUMNAS_POR_TRAMO): NivelVistas {
  const tramos = tramosTabla(pagina.ollaos, porTramo).length - 1 + (pagina.ganchos ? tramosTabla(pagina.ganchos, porTramo).length - 1 : 0);
  const alto = (pagina.ganchos ? ALTO_TABLA_GANCHOS_MM : 0) + tramos * ALTO_TRAMO_MM;
  return alto === 0 ? 0 : alto <= ALTO_LIBERADO_MM ? 1 : 2;
}

// Iván, 26/11/2026: «en todos los remolques que llevan empate, a partir de ahora debe incluir en las
// observaciones en mayúsculas que necesita soldadura». Mismo criterio que el corte (src/remolques/corte):
// el contorno de la lona se empata si no cabe en el rollo ni a lo largo ni a lo ancho (lonaAlta.js, conEmpate;
// en trapecio con su holgura de 1 cm a cada lado), y el baquetón igual (baqueton.js, cabeEnRollo). El contorno
// soldado de las aguas a lo largo no se empata (lo que no cabe se corta a mano).
export const LINEA_SOLDADURA = "NECESITA SOLDADURA";
const HOLGURA_TRAPECIO_CM = 1;

/** true si algún paño del elemento no cabe en el rollo y el corte lo empata. */
export function llevaEmpate(elemento: ElementoHoja): boolean {
  const rolloCm = rolloMm(elemento.input.material) / 10;
  if (elemento.tipo === "baqueton") {
    const p = elemento.result.panoUnico;
    return p.largo > rolloCm && p.ancho > rolloCm;
  }
  if (elemento.tipo !== "lona" || elemento.result.contornoSoldado) return false;
  const c = elemento.result.panoContorno;
  if (!c) return false;
  const atras = c.altoAtras ?? c.alto;
  const alto = Math.max(c.alto, atras) + (atras !== c.alto ? 2 * HOLGURA_TRAPECIO_CM : 0);
  return c.ancho > rolloCm && alto > rolloCm;
}

/** Las observaciones con «NECESITA SOLDADURA» al final si lleva empate (una vez, aunque ya la escribieran). */
function observacionesConSoldadura(elemento: ElementoHoja, observaciones: string): string {
  if (!llevaEmpate(elemento)) return observaciones;
  const lineas = lineasObservaciones(observaciones === "—" ? "" : observaciones);
  if (lineas.some((l) => /SOLDADURA/i.test(l))) return observaciones;
  return [...lineas, LINEA_SOLDADURA].join("\n");
}

export function paginaHoja(elemento: ElementoHoja, indice: number, total: number, params: CalcParams, revisadoPor = "", metrosCorte = "",
  dibujoCad: import("./tipos.ts").DibujoCadHoja | null = null): PaginaHojaDatos {
  // El de ganado no reparte ollaos: van en su dibujo de confección y en el corte.
  if (elemento.tipo === "ganado") {
    return {
      ...datosHoja(elemento, indice, total),
      metrosCorte,
      clave: elemento.version,
      tipo: elemento.tipo,
      cabecera: cabeceraHoja(elemento.input.cabecera, revisadoPor),
      ollaos: { titulo: "OLLAOS · LOS DEL DIBUJO DE CONFECCIÓN", columnas: COLUMNAS_MINIMAS, filas: [] },
      ganchos: null,
      notasVistas: null,
      recogidas: null,
      ganado: { modelo: elemento.input.ganado, cantidad: elemento.input.cantidad, medidasCal: elemento.input.medidasCal },
    };
  }
  const datos = datosHoja(elemento, indice, total);
  return {
    ...datos,
    observaciones: observacionesConSoldadura(elemento, datos.observaciones),
    metrosCorte,
    clave: elemento.version,
    tipo: elemento.tipo,
    cabecera: cabeceraHoja(elemento.input.cabecera, revisadoPor),
    ollaos: tablaOllaos(elemento.input, elemento.result.reparto, elemento.input.primerOllao ?? params.primerOllao),
    ganchos: tablaGanchos(elemento.input),
    notasVistas: elemento.tipo === "lona"
      ? { delante: notaRecogida(elemento.input.recogeDelante), detras: notaRecogida(elemento.input.recogeAtras) }
      : null,
    recogidas: elemento.tipo === "lona"
      ? { delante: recogidaDeCara(elemento.input.recogeDelante), detras: recogidaDeCara(elemento.input.recogeAtras) }
      : null,
    dibujoCad,
  };
}

/** El nombre de la recogida para el pie de su detalle; null si esa cara no recoge. */
function recogidaDeCara(valor: string | undefined): string | null {
  const v = (valor ?? "").trim();
  return v && v.toUpperCase() !== "NO" ? nombreRecogida(v) : null;
}

/** Si la hoja dibuja de cerca la recogida de cada cara (Iván, 15/12/2026): solo con el dibujo de confección (allí las
 *  vistas ya no llevan la recogida al pie) y si alguna cara recoge. Van las dos; la que no recoge lo dice. */
export function llevaDetalles(pagina: Pick<PaginaHojaDatos, "dibujoCad" | "recogidas" | "ganado">): boolean {
  const r = pagina.recogidas;
  return Boolean(pagina.dibujoCad && !pagina.ganado && r && (r.delante != null || r.detras != null));
}

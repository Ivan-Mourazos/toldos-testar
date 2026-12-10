import type { BaquetonInput, BaquetonResult } from "../calc/baqueton.ts";
import type { GanadoInput, GanadoResult } from "../calc/ganado.ts";
import type { LonaInput, LonaResult } from "../calc/lona.ts";
import type { CalcParams } from "../calc/params.ts";
import type { TipoPlanteamiento } from "../store/types.ts";

// Lo que viaja de la pantalla al servidor y del servidor a la página interna de la hoja (fase 4).

/** Un elemento tal como lo manda la pantalla: sin resultado, que lo calcula el servidor. */
export interface ElementoPedidoHoja {
  version: string;
  tipo: TipoPlanteamiento;
  input: LonaInput | BaquetonInput | GanadoInput;
}

/** Un elemento ya calculado con los parámetros comunes. */
export type ElementoHoja =
  | { version: string; tipo: "lona"; input: LonaInput; result: LonaResult }
  | { version: string; tipo: "baqueton"; input: BaquetonInput; result: BaquetonResult }
  | { version: string; tipo: "ganado"; input: GanadoInput; result: GanadoResult };

/** El pedido entero que pinta la página de la hoja: una hoja por elemento, en este orden. */
export interface DatosHojaPedido {
  elementos: ElementoHoja[];
  params: CalcParams;
  /** «REVISADO POR» de la cabecera: quien aprobó en CoordinaOT (fase 5). Vacío en la vista previa. */
  revisadoPor?: string;
  /** Por versión de elemento, los ML del corte de su lona (hoja/metros-corte.ts). Sin él, la hoja no los pone. */
  metrosCorte?: Record<string, string>;
  /** Por versión de elemento, el dibujo de confección de su presentación del plano (corte/archivos.js, dibujos). */
  dibujosCad?: Record<string, DibujoCadHoja>;
}

/** El dibujo de un remolque tal como se ve en la ventana de su presentación del plano, en SVG (mm de papel). */
export interface DibujoCadHoja {
  svg: string;
  anchoMm: number;
  altoMm: number;
  /** De dónde sale: el DWG revisado o el plano que escribe la web. */
  origen: "dwg" | "web";
}

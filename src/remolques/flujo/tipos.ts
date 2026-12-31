import type { BaquetonInput, BaquetonResult } from "../calc/baqueton.ts";
import type { GanadoInput, GanadoResult } from "../calc/ganado.ts";
import type { LonaInput, LonaResult } from "../calc/lona.ts";
import type { CalcParams } from "../calc/params.ts";
import type { TipoPlanteamiento } from "../store/types.ts";

// Un pedido de remolques guardado en Planteamientos TGM (fase 5): un JSON por pedido en la carpeta
// interna de remolques. Los campos de fuera se llaman como los de un pedido de toldos (orderCode,
// status, summary…) para que Pedidos los trate igual; lo de dentro es de remolques.

export const TIPO_PEDIDO_REMOLQUES = "remolques";
export const ESQUEMA_PEDIDO_REMOLQUES = 1;

/** Los mismos estados que toldos (src/reviewRules.js). */
export type EstadoPedidoRemolques = "PENDING_REVIEW" | "CHANGES_REQUESTED" | "APPROVED" | "PRODUCED" | "TERMINADO_SIN_GENERAR";

export interface ElementoGuardado {
  version: string;
  tipo: TipoPlanteamiento;
  input: LonaInput | BaquetonInput | GanadoInput;
  result: LonaResult | BaquetonResult | GanadoResult;
  /** Los parámetros con que se calculó este elemento (los de la web vieja si viene de ella). */
  paramsSnapshot: CalcParams;
}

export interface FicheroGenerado {
  type: "pdf";
  filename: string;
  savedPath: string;
}

/** Un archivo del corte de lona (20/10/2026): el DXF de corte o el plano de revisión, por lona. */
export interface FicheroCorte {
  type: "corte-lona" | "plano-corte-lona";
  /** La lona resumida («LONA PVC 580 GRIS CLARO 7038»). */
  material: string;
  filename: string;
  savedPath: string;
}

export interface ProduccionRemolques {
  createdAt: string;
  createdBy: string;
  /** Los dos PDF: el de planteamientos (AR…-10.pdf) y el de oficina técnica (<año>/AR….pdf). */
  files: FicheroGenerado[];
  /** El corte de lona que se escribió al generar y lo que hay que saber de él (lo que va a mano). */
  corte?: { files: FicheroCorte[]; avisos: string[] };
}

/** Lo que Pedidos enseña de cada elemento: su letra, su perfil, su OF y si está completo. */
export interface ResumenElemento {
  letter: string;
  model: string;
  of: string;
  state: "ok" | "warn" | "error";
  notes: string[];
}

export interface ResumenPedido {
  customer: string;
  orderDate: string;
  technician: string;
  reviewer: string;
  awnings: number;
  ofs: string[];
  /** Los perfiles de las lonas («Recto con aguas») y «Baquetón»: lo que busca Pedidos como modelo. */
  models: string[];
  diagnostics: number;
  /** Se calcula al listar (resumenBandeja), no se guarda. */
  awningList?: ResumenElemento[];
}

/**
 * El cliente de RPS del pedido (02/10/2026): su código no falla al buscar; el nombre escrito, sí.
 * Lo manda la pantalla si los elementos se trajeron de RPS, o lo pone el comando que completa los
 * pedidos guardados antes. Es opcional: los pedidos de antes siguen valiendo sin él.
 */
export interface ClienteRpsPedido {
  codigo: string;
  nombre: string;
}

export interface OrigenMigracion {
  web: "remolques-tgm";
  ids: string[];
  migradoEn: string;
}

export interface PedidoRemolques {
  ofsEntregaActual?: string[];
  entregas?: import('../../entregasTipos.ts').EntregaPedido[];
  entregaActual?: number;
  enviosCorte?: import('../../corteEnviosTipos.ts').EnvioCorte[];
  schemaVersion: typeof ESQUEMA_PEDIDO_REMOLQUES;
  kind: typeof TIPO_PEDIDO_REMOLQUES;
  /** El número normalizado (AR2604286): nombre del fichero y clave en Pedidos. */
  orderCode: string;
  /** El número tal como se escribió (AR.26.04286). */
  numeroPedido: string;
  status: EstadoPedidoRemolques;
  createdAt: string;
  updatedAt: string;
  /** El autor: quien lo guardó la primera vez. */
  createdBy: string;
  updatedBy?: string;
  ediciones?: { usuario: string; fecha: string; nota: string }[];
  terminadoSinGenerar?: { usuario: string; fecha: string; estadoAnterior: EstadoPedidoRemolques; motivo?: string };
  planosWeb?: string[];
  datosOfsConservadas?: Record<string, string>;
  corteNoRegenerado?: boolean;
  corteSimulado?: boolean;
  reviewedAt: string | null;
  /** Quien aprobó en CoordinaOT (se apunta al generar). */
  reviewedBy: string;
  reviewNote: string;
  production: ProduccionRemolques | null;
  summary: ResumenPedido;
  /** Los parámetros con que se calculó el pedido al guardarlo: «Corregir» vuelve a ellos. */
  params: CalcParams;
  elementos: ElementoGuardado[];
  /** El cliente de RPS, si se sabe. Va también en lo que lista Pedidos. */
  clienteRps?: ClienteRpsPedido;
  /** Solo en los que vienen de la web vieja (comando de migración). */
  origen?: OrigenMigracion;
  /** Flujo del DWG: el corte que confirmó el autor en su borrador y dónde quedó el DWG al guardar para revisión. */
  corteConfirmado?: import("../../cadPaginas/cambiosManuales.ts").CorteConfirmadoConEscritos;
}

/** Lo que lista Pedidos: el pedido sin los elementos ni los parámetros. */
export type ResumenPedidoRemolques = Omit<PedidoRemolques, "elementos" | "params">;

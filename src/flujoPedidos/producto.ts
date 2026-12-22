import type { EnvioCorte } from "../corteEnviosTipos.ts";
import type { ClienteRpsPedido, EstadoPedidoRemolques, ResumenPedido } from "../remolques/flujo/tipos.ts";
import type { ResumenElemento } from '../remolques/flujo/tipos.ts';
import type { LineaLona } from '../stockLona.js';

export interface Cabecera {
  cliente: string;
  /** AAAA-MM-DD; la del pedido de RPS si se trajo de allí. */
  fecha: string;
  clienteRps?: ClienteRpsPedido;
}

export interface FicheroPlano<K extends string = string> {
  type: `plano-${K}`;
  filename: string;
  savedPath: string;
}

export interface Produccion<K extends string> {
  createdAt: string;
  createdBy: string;
  files: (FicheroPlano<K> | { type: 'pdf'; filename: string; savedPath: string })[];
}

export type EstadoPedido = EstadoPedidoRemolques | "TERMINADO_SIN_GENERAR";

export interface EdicionPedido {
  usuario: string;
  fecha: string;
  nota?: string;
}

export interface TerminadoSinGenerar {
  usuario: string;
  fecha: string;
  motivo?: string;
  estadoAnterior?: string;
}

export interface PedidoFlujo<K extends string = string, I extends { of: string } = { of: string }> {
  schemaVersion: 1;
  kind: K;
  orderCode: string;
  elementos: { id: string; input: I }[];
  /** Metros que trae el rollo de cada lona: el corte se reparte en rollos de ese largo. Sin él, sin límite. */
  largosRollo?: Record<string, number>;
  ofsEntregaActual?: string[];
  entregas?: import('../entregasTipos.ts').EntregaPedido[];
  entregaActual?: number;
  updatedBy?: string;
  ediciones?: EdicionPedido[];
  terminadoSinGenerar?: TerminadoSinGenerar;
  corteNoRegenerado?: boolean;
  corteSimulado?: boolean;
  /** El número tal como se escribió (AR.26.05134). */
  numeroPedido: string;
  cabecera: Cabecera;
  status: EstadoPedido;
  createdAt: string;
  updatedAt: string;
  /** El autor: quien lo guardó la primera vez. */
  createdBy: string;
  reviewedAt: string | null;
  /** Quien aprobó en CoordinaOT (se apunta al generar). */
  reviewedBy: string;
  reviewNote: string;
  production: Produccion<K> | null;
  summary: ResumenPedido;
  enviosCorte?: EnvioCorte[];
  /** Flujo del DWG: el corte que confirmó el autor en su borrador y dónde quedó el DWG al guardar para revisión. */
  corteConfirmado?: CorteConfirmado;
  /** Fase 4: el PDF de las presentaciones que guardó la web (AR…-10.pdf o el siguiente): al rehacerlo, se sustituye. */
  presentacionesPdf?: { numero: number; ruta: string; fecha: string };
}

export interface CorteConfirmado {
  huella: string;
  por: string;
  fecha: string;
  filename: string;
  /** El DWG en la carpeta del año, el que abre el revisor. */
  plano: string;
  /** La huella de los datos del pedido con que salió este corte. */
  datos?: string;
  /** Huella de los archivos escritos por la web, para avisar antes de pisar cambios a mano en ZWCAD. */
  archivosEscritos?: import('../cadPaginas/cambiosManuales.ts').RegistroArchivoEscrito[];
}

export type Formulario<P extends PedidoFlujo> = Pick<P, 'schemaVersion' | 'kind' | 'orderCode' | 'elementos' | 'largosRollo'> & { summary?: ResumenPedido };
export type Elementos<P extends PedidoFlujo> = Pick<P, 'elementos'>;

export interface CorteFlujo {
  avisos: { nivel: 'error' | 'aviso'; texto: string }[];
  archivo: { nombre: string; dxf: string } | null;
  cortes: unknown[];
}

export interface ReglasProducto<P extends PedidoFlujo> {
  tipo: P['kind'];
  textos: { deProducto: string; revisa: string };
  modelo(input: P['elementos'][number]['input']): string;
  resumenElementos(pedido: Elementos<P>): ResumenElemento[];
  nombres(pedido: Elementos<P>): { one: string; many: string; none: string; femenino: boolean };
}

export interface ProductoFlujo<P extends PedidoFlujo, C extends CorteFlujo, R extends unknown[] = unknown[]> extends ReglasProducto<P> {
  tipoPlano: `plano-${P['kind']}`;
  leer(valor: unknown): Formulario<P>;
  calcular(pedido: Formulario<P>, opciones?: { ofStockSacos?: string }): C;
  escribirPlano(datos: { pedido: Formulario<P>; calculado?: C; ofStockSacos?: string;
    cabecera: { cliente: string; tecnico: string; revisor: string; fecha: string } }): string;
  resultados(calculado: C): R;
  materiales(calculado: C, pedido: Formulario<P>): { of: string; codigo: string; cantidad: number; unidad: string }[];
  ofsStock?(pedido: P): string[];
  lineasLona(calculado: C, ofs: string[]): LineaLona[];
  lonasPorElegir(calculado: C, ofs: string[]): {
    descripcion: string; ml: number; ofs: string[]; opciones: { codigo: string; nombre: string }[];
  }[];
  colorOpcionesDxf?(dxf: string): string;
}

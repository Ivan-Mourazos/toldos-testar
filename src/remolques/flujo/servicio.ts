import { envioVigente, convertirCmtRemolques } from '../../corteMaquina.js';
import { prepararPlanoProduccion } from '../../produccion.js';
import { entregaStockLona, lineasLonaRemolques, necesidadesLona, type CorteStockRemolque } from '../../stockLona.js';
import { generarCorteRemolques } from '../corte/index.js';
import { actualizarStockLona as comprobarDeNuevo, pasarAProduccionConStock, type ServiciosStockLona } from '../../stockLonaProduccion.js';
import type { Material } from '../calc/materiales-seed.ts';
import { numerarEntrega, aplicarDestino, necesitaPrepararDestino } from '../../entregasRps.js';
import { apuntarEdicion } from "../../workflow.js";
import { filaPedidos, type FilaPedidos } from "../../filaPedidos.ts";
import { recordarResultados } from "../../recordarResultados.js";
import { reabrirRegistro, terminarRegistro } from "../../gestionRegistro.js";
import { guardarEscritosBorrador, leerEscritosBorrador, detectarCambiosManualesDwg, registrarArchivosEscritos, MENSAJE_CAMBIOS_A_MANO } from "../../cadPaginas/cambiosManuales.ts";
import { listarBorradoresCad } from "../../cadPaginas/servicioCadPaginas.ts";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { abrirEntrega, conservarOfsGeneradas, ofsNuevas, avisoEntradaEntrega, codigoCorteEditable, cerrarEntrega, codigoAnual, codigoEntrega, entregasPedido, ofsEntrega, pedidoEntrega, pasosEntrega, numeroEntrega, entregaSinCambios } from '../../entregas.js';
import { materialesRemolques } from '../../materialesEntrega.js';
import { enviarCorte as enviarCorteCompartido } from "../../corteEnvios.js";
import { aprobacionDeTodas, crearFlujoDwg, huellaDatos, planosDe, type AjustesFlujoDwg, type ConfirmacionesCorte } from "../../flujoDwg/flujo.ts";
import { prepararGuardadoEditable, type DecisionCorteEditable } from "../../flujoDwg/guardarEditable.ts";
import { comprobarCorteNoRegenerado } from "../../flujoDwg/salidaEditable.ts";
import { aprobacionToldos } from "../../toldosEditable.js";
import {
  approvalReviewers, ELEMENT_NOUNS, generateFilesDecision, generationBlock, saveReviewDecision, uniqueOfs, TERMINADO_SIN_GENERAR,
} from "../../reviewRules.js";
import type { CalcParams } from "../calc/params.ts";
import { exigirOfsCorte } from "../corte/of.js";
import { validarParams } from "../calc/validar-params.ts";
import { ErrorPedidoHoja, prepararPedidoHoja } from "../hoja/pedido.ts";
import { metrosCortePorElemento, type VistaCorteMetros } from "../hoja/metros-corte.ts";
import type { DatosHojaPedido, DibujoCadHoja } from "../hoja/tipos.ts";
import { normalizeOf } from "../../reviewRules.js";
import { archivarPdfRemolques, destinosPdfRemolques, ErrorArchivoPdf, mensajeCarpetaNoDisponible, type CarpetasRemolques } from "../salida/archivo.ts";
import { nombrePdf } from "../salida/nombre-pdf.ts";
import { adjuntarDatosPedido } from "./adjunto.ts";
import { buscarRemolques, validarFiltros, type FichaBusqueda, type ResultadoBusqueda } from "./buscar.ts";
import type { AlmacenPedidosRemolques } from "./almacen.ts";
import {
  anioPedido, codigoPedido, crearPedidoRemolques, elementosAprobacion, elementosPedidoHoja, ErrorPedidoRemolques,
  marcarPedidoGenerado, resumenBandeja, validarClienteRps,
} from "./pedido.ts";
import type { FicheroCorte, FicheroGenerado, PedidoRemolques, ResumenPedidoRemolques } from "./tipos.ts";

// El flujo de un pedido de remolques en el servidor (fase 5), con las reglas de toldos de
// src/reviewRules.js. Las rutas de src/server.js solo pasan la petición y devuelven la respuesta.
// Los errores llevan su código (statusCode): 400 dato mal, 403 generación apagada, 404 no está,
// 409 conflicto, 503 CoordinaOT o Chromium no responden.

/** Lo que devuelve coordinaStatus.js (statusOf). */
export type EstadoCoordina = {
  disponible: boolean;
  motivo?: string;
  ofs?: Record<string, { estado?: string; nota?: string; revisor?: string; actualizado?: string | null; autor?: string }>;
};

export interface DependenciasPedidosRemolques {
  almacen: AlmacenPedidosRemolques;
  /** Configuración → Rutas de trabajo en este momento. */
  ajustes: () => Promise<CarpetasRemolques & AjustesFlujoDwg & { corteDirectoEnabled?: boolean; corteMaquinaDxfDirectory?: string; corteMaquinaCmtDirectory?: string; corteLonaBotDirectory?: string; corteLonaDxfDirectory?: string; rpsPlanteamientosDirectory?: string; planteamientosDirectory?: string }>;
  /** Espera a las carpetas de red dormidas antes de generar (workflow.js, waitForDirectories). */
  despertarCarpetas?: (carpetas: string[]) => Promise<unknown>;
  /** Los parámetros comunes de remolques, si la pantalla no manda los suyos. */
  parametros: () => Promise<CalcParams>;
  coordina: { statusOf(ofs: string[], opciones?: { fresh?: boolean }): Promise<EstadoCoordina> };
  stockLona?: ServiciosStockLona;
  materialesStock?: () => Promise<Material[]>;
  materialesPropuesta?: () => Material[] | Promise<Material[]>;
  /** La lista de técnicos de toldos (la de «Soy»): da el nombre del revisor de CoordinaOT. */
  tecnicos: string[];
  /** La hoja de taller en PDF (servicio de Chromium de la fase 4). */
  hacerPdf: (datos: DatosHojaPedido) => Promise<Uint8Array>;
  /** true si ese número ya está guardado como pedido de toldos (nunca hay pedidos mixtos). */
  esPedidoDeToldos: (orderCode: string) => Promise<boolean>;
  /** Las fichas de cliente con que se calcula (remolquesClientesStore.get): el buscador busca por su nombre. */
  fichas?: () => Promise<readonly FichaBusqueda[]>;
  /** El corte de lona (corte/archivos.js): sin él, «Generar archivos» deja solo los PDF. */
  corte?: CorteRemolques;
  /** Flujo del DWG: lo confirmado con «Confirmar corte» (src/flujoDwg/confirmaciones.js). Sin él, todo como antes. */
  confirmaciones?: ConfirmacionesCorte;
  /** Dónde se apuntan los fallos que no paran nada (por defecto, console.error). */
  registrar?: (mensaje: string) => void;
  ahora?: () => Date;
}

export type ArchivoCorte = FicheroCorte & { contenido: Uint8Array };

export interface CorteRemolques {
  /** Todos los bytes del corte del pedido (con los resultados con que se genera), sin escribir nada. */
  preparar(pedido: PedidoRemolques, carpetaBorradores?: string): Promise<{ ficheros: ArchivoCorte[]; avisos: string[] }>;
  escribir(ficheros: ArchivoCorte[]): Promise<void>;
  /** El corte para verlo en pantalla: piezas, metros de rollo y avisos, sin los archivos. */
  vista(pedido: PedidoRemolques): unknown | Promise<unknown>;
  prepararDxf?(pedido: PedidoRemolques): { filename: string; contents: Uint8Array }[] | Promise<{ filename: string; contents: Uint8Array }[]>;
  /** Flujo del DWG: el plano de una carpeta en DXF (el DWG pasado por ODA). */
  leer?(ruta: string): Promise<string>;
  /** El dibujo de cada remolque para su hoja de taller, por OF: del DWG revisado si se da su ruta, o de la web. */
  dibujos?(pedido: PedidoRemolques, rutaRevisada?: string): Promise<Record<string, DibujoCadHoja>>;
  leerContenido?(fichero: { filename: string; contenido: Uint8Array }): Promise<string>;
}

export interface Respuesta {
  status: number;
  cuerpo: unknown;
  ejecutar?: () => Promise<Respuesta>;
  finalizar?: () => Promise<void>;
}

/** Los parámetros que manda la pantalla, comprobados como se guardan los de Parámetros. */
export function paramsDeLaPantalla(bruto: unknown): CalcParams {
  const resultado = validarParams(bruto);
  if (!resultado.ok) {
    throw new ErrorPedidoRemolques(`Los parámetros de remolques del pedido no son válidos: ${resultado.errores.join("; ")}.`);
  }
  return resultado.params;
}

async function existeFichero(fichero: string): Promise<boolean> {
  try {
    return (await stat(fichero)).isFile();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw new ErrorPedidoRemolques(mensajeCarpetaNoDisponible(path.dirname(fichero)), 503);
  }
}

export const MENSAJE_TOLDOS_SIN_COMPROBAR = "No se puede comprobar si este número ya es un pedido de toldos; inténtalo en un momento.";

/**
 * Qué significa un error al leer el pedido de toldos con ese número: no está (ENOENT) → no es de
 * toldos; el fichero existe pero no se entiende (no editable, datos rotos) → el número está cogido;
 * cualquier otro fallo (carpeta caída, permisos) → no se sabe, y no se guarda como remolques.
 */
export function esPedidoDeToldosSegunError(error: unknown): boolean {
  const e = error as { code?: string; name?: string } | null;
  if (e?.code === "ENOENT") return false;
  if (e?.code === "NOT_EDITABLE_REVIEW_PDF" || error instanceof SyntaxError || e?.name === "InvalidPDFException") return true;
  throw new ErrorPedidoRemolques(MENSAJE_TOLDOS_SIN_COMPROBAR, 503);
}

/** Lo que hace falta de workflowStore (src/workflow.js) para mirar si un número es de toldos. */
export interface TiendaToldos {
  getSettings(): Promise<{ reviewDirectory?: string }>;
  getReview(orderCode: string): Promise<unknown>;
}

/**
 * true si ese número ya está guardado como pedido de toldos. Lo usan el servidor (no se guarda como
 * remolques) y el paso desde la web vieja (no se pasa). Sin carpeta de toldos no hay nada que mirar.
 */
export function comprobadorPedidoToldos(tienda: TiendaToldos): (orderCode: string) => Promise<boolean> {
  return async (orderCode) => {
    if (!(await tienda.getSettings()).reviewDirectory) return false;
    try {
      await tienda.getReview(orderCode);
      return true;
    } catch (error) {
      return esPedidoDeToldosSegunError(error);
    }
  };
}

export const mensajePedidoDeRemolques = (orderCode: string) =>
  `${orderCode} ya está guardado como pedido de remolques: un pedido es de toldos o de remolques. Revisa el número.`;

/**
 * true si ese número ya está guardado como pedido de remolques (lo pregunta el guardado de toldos).
 * Si la carpeta interna no está puesta, no hay pedidos de remolques; si falla al leerla, se apunta y
 * se responde false: toldos tiene que seguir funcionando aunque la carpeta de remolques esté rota.
 */
export async function yaEsPedidoDeRemolques(
  almacen: Pick<AlmacenPedidosRemolques, "obtener">,
  orderCode: string,
  registrar: (mensaje: string) => void = (mensaje) => console.error(mensaje),
): Promise<boolean> {
  let codigo: string;
  try {
    codigo = codigoPedido(orderCode);
  } catch {
    return false;
  }
  try {
    return (await almacen.obtener(codigo)) !== null;
  } catch (error) {
    registrar(`No se pudo mirar si ${codigo} es un pedido de remolques; se guarda como toldos: ${error instanceof Error ? error.message : String(error)}`);
    return false;
  }
}

/**
 * El pedido con el resultado de cada elemento tal como lo ha calculado la hoja (por su versión) y los
 * parámetros del pedido como los de cada elemento: así lo que va dentro del PDF es lo que se imprime.
 */
function conResultadosDeLaHoja(pedido: PedidoRemolques, datos: DatosHojaPedido): PedidoRemolques {
  return {
    ...pedido,
    elementos: pedido.elementos.map((elemento) => {
      const calculado = datos.elementos.find((e) => e.version === elemento.version);
      if (!calculado) throw new Error(`La hoja no trae el elemento ${elemento.version} del pedido ${pedido.orderCode}.`);
      return { ...elemento, result: calculado.result, paramsSnapshot: pedido.params };
    }),
  };
}

const sinContenido = ({ contenido: _contenido, ...fichero }: ArchivoCorte): FicheroCorte => fichero;

/**
 * La hoja con los ML del corte de cada lona debajo del material (Iván, 16/11/2026). Si el corte no se
 * puede calcular, la hoja sale igual, sin los ML: no se para un PDF por eso.
 */
async function conMetrosCorte(datos: DatosHojaPedido, corte: CorteRemolques | undefined, pedido: () => PedidoRemolques,
  registrar: (mensaje: string) => void, rutaRevisada?: string): Promise<DatosHojaPedido> {
  if (!corte) return datos;
  let conMetros = datos;
  try {
    conMetros = { ...datos, metrosCorte: metrosCortePorElemento(await corte.vista(pedido()) as VistaCorteMetros | null) };
  } catch (error) {
    registrar(`No se pudieron calcular los ML del corte para la hoja: ${error instanceof Error ? error.message : String(error)}`);
  }
  return conDibujos(conMetros, corte, pedido, registrar, rutaRevisada);
}

/**
 * La hoja con el dibujo de confección de cada remolque (Iván, 10/12/2026): el de su presentación del DWG revisado si
 * lo hay, o el del plano de la web. Si no se puede, la hoja sale sin él, como antes.
 */
export async function conDibujos(datos: DatosHojaPedido, corte: CorteRemolques | undefined, pedido: () => PedidoRemolques,
  registrar: (mensaje: string) => void, rutaRevisada?: string): Promise<DatosHojaPedido> {
  if (!corte?.dibujos) return datos;
  try {
    const porOf = await corte.dibujos(pedido(), rutaRevisada);
    const dibujosCad: Record<string, DibujoCadHoja> = {};
    for (const el of datos.elementos) {
      const of = normalizeOf(el.input.cabecera?.ordenFabricacion ?? "");
      if (of && porOf[of]) dibujosCad[el.version] = porOf[of];
    }
    return Object.keys(dibujosCad).length ? { ...datos, dibujosCad } : datos;
  } catch (error) {
    registrar(`No se pudo sacar el dibujo del plano para la hoja: ${error instanceof Error ? error.message : String(error)}`);
    return datos;
  }
}

/** El plano revisado de un pedido, para sacar de él el dibujo de la hoja. */
const rutaPlanoRevisado = (pedido: PedidoRemolques) => (pedido.corteConfirmado ? planosDe(pedido.corteConfirmado)[0]?.plano : undefined);

async function prepararCorte(corte: CorteRemolques, pedido: PedidoRemolques, registrar: (mensaje: string) => void) {
  try {
    return await corte.preparar(pedido);
  } catch (error) {
    registrar(`Pedido ${pedido.orderCode}: no se pudo preparar el corte de lona: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
    return { ficheros: [], avisos: ["No se pudo preparar el corte de lona: hay que hacerlo a mano."] };
  }
}

/** Del cajetín solo cuenta la OF, que va en el corte. */
const datosCorte = (datos: { elementos: { input: PedidoRemolques['elementos'][number]['input'] }[]; params: CalcParams }) => huellaDatos({ params: datos.params,
  elementos: datos.elementos.map(({ input }) => ({ ...input, cabecera: input.cabecera.ordenFabricacion })) });
/** La firma de lo que va en el corte (también para saber si el dibujo del CAD está al día). */
export const firmaCorteRemolques = (pedido: PedidoRemolques) => datosCorte(pedidoEntrega(pedido));

export function crearServicioPedidosRemolques(deps: DependenciasPedidosRemolques) {
  const reloj = deps.ahora ?? (() => new Date());
  const registrar = deps.registrar ?? ((mensaje: string) => console.error(mensaje));
  const ahora = () => reloj().toISOString();
  // Un bloqueo por pedido: dos «Generar archivos» a la vez no escriben dos veces, y «Guardar» y
  // «Generar archivos» del mismo pedido nunca se cruzan (el almacén se queda con lo último que
  // escribe: un guardado a mitad de una generación pisaría el pedido generado, o al revés).
  const ocupados = new Map<string, "guardando" | "generando">();
  const MENSAJE_GUARDANDO = "Se está guardando este pedido: vuelve a intentarlo en un momento.";

  // Flujo del DWG (plan del 24/10/2026, src/flujoDwg/flujo.ts), como en puertas. Los remolques no imprimen el plano: sin PDF
  // de presentaciones.
  const flujo = crearFlujoDwg({ editable: true, ajustes: deps.ajustes, leer: deps.corte?.leer, leerContenido: deps.corte?.leerContenido, confirmaciones: deps.confirmaciones, registrar, ahora: reloj,
    escribir: (fichero) => deps.corte!.escribir([{ type: "plano-corte-lona", material: "", ...fichero }]) });

  /** Los elementos de la pantalla, completos y calculados aquí: nunca se guarda un resultado que no salga del cálculo. */
  async function deLaPantalla(c: { elementos?: unknown; params?: unknown }, exigirOf = true) {
    const params = c.params == null ? await deps.parametros() : paramsDeLaPantalla(c.params);
    const datos = prepararPedidoHoja(c.elementos, params);
    if (exigirOf) exigirOfsCorte(datos);
    return { datos, orderCode: codigoPedido(datos.elementos[0].input.cabecera.numeroPedido) };
  }


  const datosEdicion = (pedido: PedidoRemolques) => huellaDatos({ params: pedido.params, clienteRps: pedido.clienteRps,
    elementos: pedido.elementos.map(({ input }) => ({ ...input, cabecera: { ...input.cabecera, realizadoPor: '', revision: '' } })) });

  /**
   * Flujo del DWG, fase 1: el plano del corte tal como está en pantalla, en la carpeta de borradores, para abrirlo en ZWCAD.
   * Si ya hay uno, se abre el que hay, salvo que el autor pida generarlo de nuevo (`regenerar`).
   */
  async function borradorCorte(cuerpo: unknown): Promise<Respuesta> {
    const c = (cuerpo ?? {}) as { elementos?: unknown; params?: unknown; orderCode?: unknown; savedBy?: unknown; clienteRps?: unknown; regenerar?: unknown; abrirCorteIgual?: unknown; confirmarPerderCambiosDwg?: unknown };
    const autor = typeof c.savedBy === "string" ? c.savedBy.trim() : "";
    if (!autor || !deps.tecnicos.includes(autor)) throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de abrir el corte.");
    const codigoExistente = typeof c.orderCode === 'string' ? codigoPedido(c.orderCode) : '';
    if (codigoExistente && c.regenerar !== true) {
      const pedido = await deps.almacen.obtener(codigoExistente);
      const revisado = pedido?.corteConfirmado;
      const codigo = codigoCorteEditable(pedido, codigoExistente);
      const estado = await flujo.estado(codigo);
      const hayBorrador = estado.activo && estado.borrador;
      if (revisado || hayBorrador) {
        const firmaGuardada = (hayBorrador ? estado.datos : revisado?.datos) ?? (pedido ? firmaCorteRemolques(pedido) : undefined);
        if (c.abrirCorteIgual !== true) {
          const pantalla = Array.isArray(c.elementos) && c.elementos.length ? await deLaPantalla(c, false).catch(error => {
            if (error instanceof ErrorPedidoHoja || (error instanceof ErrorPedidoRemolques && error.statusCode === 400)) return null;
            throw error;
          }) : null;
          if (pantalla && pantalla.orderCode !== codigoExistente) throw new ErrorPedidoRemolques('El número del formulario debe coincidir con el del corte.');
          const preparado = pantalla && crearPedidoRemolques({ datos: pantalla.datos, autoria: { technician: '', reviewer: '' }, existente: pedido, ahora: ahora() });
          const firmaPantalla = preparado && firmaCorteRemolques(pedido ? { ...pedido, elementos: preparado.elementos, params: preparado.params } : preparado);
          if ((pedido?.corteNoRegenerado && !hayBorrador) || (firmaPantalla && firmaGuardada && firmaGuardada !== firmaPantalla)) {
            return { status: 409, cuerpo: { corteDesactualizado: true } };
          }
        }
        return flujo.borrador({ orderCode: codigo, revisado: revisado && planosDe(revisado).map(p => p.plano),
          preparar: async () => ({ fichero: null, avisos: [] }) });
      }
    }
    if (!deps.corte) throw new ErrorPedidoRemolques("El corte de lona no está disponible en este servidor.", 404);
    const { datos, orderCode } = await deLaPantalla(c);
    if (ocupados.has(orderCode)) return { status: 409, cuerpo: { error: MENSAJE_GUARDANDO } };
    ocupados.set(orderCode, "guardando");
    try {
      const existente = await deps.almacen.obtener(orderCode);
      const pedido = await numerarEntrega(crearPedidoRemolques({ datos, autoria: { technician: datos.elementos[0].input.cabecera.realizadoPor || autor, reviewer: "" },
        existente, ahora: ahora(), clienteRps: validarClienteRps(c.clienteRps) }), await deps.ajustes());
      const mismoCorte = existente && ofsNuevas(existente, datos.elementos).length === 0;
      const seleccionado = mismoCorte ? { ...existente, elementos: pedido.elementos, params: pedido.params } : pedido;
      const codigo = codigoAnual(seleccionado);
      const confirmado = seleccionado.corteConfirmado;
      if (c.regenerar === true && c.confirmarPerderCambiosDwg !== true) {
        const aviso = await comprobarCambiosManuales(codigo, confirmado);
        if (aviso) return aviso;
      }
      const respuesta = await flujo.borrador({ orderCode: codigo, regenerar: c.regenerar === true, revisado: confirmado?.plano, datos: firmaCorteRemolques(seleccionado), datosRevisado: confirmado?.datos,
        preparar: async (carpeta) => {
          const { ficheros, avisos } = await deps.corte!.preparar(pedidoEntrega(seleccionado, 'anual'), carpeta);
          const plano = ficheros.find((fichero) => fichero.type === "plano-corte-lona") ?? null;
          return { fichero: plano, avisos: plano || avisos.length ? avisos : ["Este pedido no tiene corte de lona."] };
        } });
      if (respuesta.status === 200 && !(respuesta.cuerpo as { existente?: boolean }).existente) {
        const archivos = await listarBorradoresCad((await deps.ajustes()).corteBorradoresDirectory, codigo);
        await guardarEscritosBorrador(deps.confirmaciones, codigo, archivos.map(f => ({ filename: f.filename, plano: f.ruta })), ahora());
      }
      return respuesta;
    } finally {
      ocupados.delete(orderCode);
    }
  }

  /** «Confirmar corte» (fase 2): el corte del borrador, tal como quedó en ZWCAD, apuntado para guardar para revisión. */
  /** En qué paso está el corte del pedido (borrador, confirmado, tocado después), para los botones de arriba (26/10/2026). */
  async function estadoCorte(orderCode: unknown) {
    const codigo = typeof orderCode === "string" ? orderCode.trim() : "";
    if (!codigo) return { activo: false as const };
    const pedido = await deps.almacen.obtener(codigoPedido(codigo));
    return { ...await flujo.estado(codigoCorteEditable(pedido, codigoPedido(codigo))), revisado: Boolean(pedido?.corteConfirmado), corteSimulado: Boolean(pedido?.corteSimulado) };
  }

  async function confirmarCorte(cuerpo: unknown): Promise<Respuesta> {
    const c = (cuerpo ?? {}) as { orderCode?: unknown; savedBy?: unknown };
    const autor = typeof c.savedBy === "string" ? c.savedBy.trim() : "";
    if (!autor || !deps.tecnicos.includes(autor)) throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de confirmar el corte.");
    const codigo = codigoPedido(typeof c.orderCode === 'string' ? c.orderCode : '');
    const existente = await deps.almacen.obtener(codigo);
    return flujo.confirmar(codigoCorteEditable(existente, codigo), autor);
  }

  /** «Abrir corte» en la revisión: el DWG revisado del pedido, en ZWCAD (Iván, 26/10/2026). */
  async function enlacesCorte(orderCode: string) {
    const pedido = await obtener(orderCode);
    if (!pedido.corteConfirmado) throw new ErrorPedidoRemolques("Este pedido no tiene el corte del DWG confirmado.", 409);
    return flujo.enlacesRevisado(pedido.corteConfirmado);
  }

  async function obtener(orderCode: string): Promise<PedidoRemolques> {
    const pedido = await deps.almacen.obtener(codigoPedido(orderCode));
    if (!pedido) throw new ErrorPedidoRemolques("No se encontró el pedido de remolques.", 404);
    return pedido;
  }

  const filaConAnio = (pedido: PedidoRemolques) => ({ anio: anioPedido(pedido), fila: filaPedidos(resumenBandeja(pedido)) });
  async function listar(anio: number): Promise<{ year: number; reviews: FilaPedidos<ResumenPedidoRemolques>[] }> {
    const filas = await deps.almacen.listarResumen(filaConAnio);
    return { year: anio, reviews: filas.filter((f) => f.anio === anio).map((f) => f.fila) };
  }

  /** El buscador (diseño 02/10/2026): todos los pedidos guardados, de todos los años, elemento a elemento. */
  async function buscar(cuerpo: unknown): Promise<ResultadoBusqueda> {
    const filtros = validarFiltros(cuerpo);
    return buscarRemolques(await deps.almacen.listar(), filtros, { fichas: filtros.cliente ? await fichasParaBuscar() : [] });
  }

  /** Si las fichas no se pueden leer se busca igual, por el nombre y el código: se apunta y sigue. */
  async function fichasParaBuscar(): Promise<readonly FichaBusqueda[]> {
    try {
      return (await deps.fichas?.()) ?? [];
    } catch (error) {
      (deps.registrar ?? console.error)(`El buscador de remolques no pudo leer las fichas de cliente: ${error instanceof Error ? error.message : String(error)}`);
      return [];
    }
  }

  async function gestionar(orderCode: string, accion: 'terminar' | 'reabrir' | 'papelera',
    { usuario, confirmacion }: { usuario: string; confirmacion?: unknown }) {
    if (!deps.tecnicos.includes(usuario)) throw new ErrorPedidoRemolques('Elige quién eres en «Soy» antes de continuar.');
    const codigo = codigoPedido(orderCode);
    if (ocupados.has(codigo)) throw new ErrorPedidoRemolques(MENSAJE_GUARDANDO, 409);
    ocupados.set(codigo, 'guardando');
    try {
      const opciones = { usuario, fecha: ahora() };
      if (accion === 'papelera') {
        if (!deps.almacen.enviarAPapelera) throw new ErrorPedidoRemolques('La papelera no está disponible.', 409);
        await deps.almacen.enviarAPapelera(codigo, { ...opciones, confirmacion });
        return null;
      }
      const pedido = await obtener(codigo);
      const actualizado: PedidoRemolques = accion === 'terminar' ? terminarRegistro(pedido, opciones) : reabrirRegistro(pedido, opciones);
      await deps.almacen.guardar(actualizado);
      return actualizado;
    } finally {
      ocupados.delete(codigo);
    }
  }

  async function comprobarCambiosManuales(codigo: string, confirmado: PedidoRemolques['corteConfirmado']): Promise<Respuesta | null> {
    const ajustes = await deps.ajustes();
    const [borradores, escritosBorrador] = await Promise.all([
      listarBorradoresCad(ajustes.corteBorradoresDirectory, codigo),
      leerEscritosBorrador(deps.confirmaciones, codigo),
    ]);
    const manuales = await detectarCambiosManualesDwg({ corteConfirmado: confirmado, borradores, escritosBorrador });
    return manuales.modificadoAMano ? { status: 409, cuerpo: {
      needsManualDwgConfirmation: true, archivosModificados: manuales.archivosModificados, error: MENSAJE_CAMBIOS_A_MANO,
    } } : null;
  }

  async function guardar(cuerpo: unknown, { registro = false } = {}): Promise<Respuesta> {
    const c = (cuerpo ?? {}) as DecisionCorteEditable & { elementos?: unknown; params?: unknown; savedBy?: unknown; confirmOverwrite?: unknown; clienteRps?: unknown; confirmarPerderCambiosDwg?: unknown };
    const salvador = typeof c.savedBy === "string" ? c.savedBy.trim() : "";
    if (!salvador || !deps.tecnicos.includes(salvador)) throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de guardar.");
    const clienteRps = validarClienteRps(c.clienteRps);
    const { datos, orderCode } = await deLaPantalla(c);
    const ocupado = ocupados.get(orderCode);
    if (ocupado === "generando") {
      return { status: 409, cuerpo: { error: "Espera a que se generen los archivos antes de volver a guardar." } };
    }
    if (ocupado === "guardando") return { status: 409, cuerpo: { error: MENSAJE_GUARDANDO } };
    ocupados.set(orderCode, "guardando");
    try {
      const existente = await deps.almacen.obtener(orderCode);
      if ((!registro || !existente) && await deps.esPedidoDeToldos(orderCode)) {
        throw new ErrorPedidoRemolques(`${orderCode} ya está guardado como pedido de toldos: un pedido es de toldos o de remolques. Revisa el número.`, 409);
      }
      const nuevas = registro && existente?.status === 'PRODUCED' ? ofsNuevas(existente, datos.elementos) : [];
      // Regenerar algo de una entrega anterior la vuelve a preparar, como en toldos y puertas. Aquí solo se rehacía el
      // plano de la última: el de la corregida se quedaba viejo y sin aviso (30/12/2026).
      const deOtraEntrega = existente?.status === 'PRODUCED' && c.decisionCorte === 'regenerar'
        && corrigeEntregaAnterior(crearPedidoRemolques({ datos, autoria: { technician: '', reviewer: '' }, existente, ahora: ahora(), clienteRps }), existente);
      if (registro && existente && nuevas.length === 0 && !deOtraEntrega) {
        return await guardarRegistro(existente, datos, salvador, clienteRps, c);
      }
      if (existente?.status === TERMINADO_SIN_GENERAR) {
        throw new ErrorPedidoRemolques('Vuelve a abrir el pedido para preparar otra entrega.', 409);
      }
      // Las OF nuevas abren otra entrega; las correcciones conservan su número.
      const decision = saveReviewDecision(existente, true);
      if (decision.action === "refuse") throw new ErrorPedidoRemolques(decision.error, decision.statusCode);
      const aprobacion = datos.elementos.map((e, i) => ({ letter: String(i + 1), of: e.input.cabecera.ordenFabricacion || '' }));
      const estado = aprobacionToldos(await deps.coordina.statusOf(uniqueOfs(aprobacion)));
      const autoria = { technician: existente?.summary.technician || salvador, reviewer: approvalReviewers(aprobacion, estado, deps.tecnicos) };
      let pedido = await numerarEntrega({ ...crearPedidoRemolques({ datos, autoria, existente, ahora: ahora(), clienteRps }), updatedBy: salvador }, await deps.ajustes());
      if (nuevas.length) {
        pedido = await numerarEntrega(abrirEntrega(conservarOfsGeneradas(pedido), existente), await deps.ajustes());
        pedido = apuntarEdicion({ ...pedido, ediciones: existente?.ediciones }, salvador, pedido.updatedAt);
        delete pedido.corteConfirmado;
      }
      if ((cuerpo as { destinoEntrega?: unknown })?.destinoEntrega) {
        const destino = await aplicarDestino(pedido, await deps.ajustes(), cuerpo);
        if (destino.respuesta) return destino.respuesta;
        pedido = destino.pedido;
        if (existente?.entregaActual !== pedido.entregaActual) delete pedido.corteConfirmado;
      }
      pedido.entregaPorPreparar = false;
      pedido = entregaSinCambios(pedido, existente, c.decisionCorte);
      if (existente?.status === 'PRODUCED' && !ofsEntrega(pedido).length) return { status: 200, cuerpo: { ok: true, unchanged: true, review: resumenBandeja(existente) } };
      const avisoEntrada = avisoEntradaEntrega(pedido, existente, c);
      if (avisoEntrada) return { status: 409, cuerpo: avisoEntrada };
      // Flujo del DWG (fase 2): solo con el corte confirmado y sin cambios; el borrador pasa a la carpeta del año, donde lo abre
      // el revisor, y la web ya no genera el plano.
      // Sin corte de lona (todo a mano), no hay plano que confirmar.
      const anteriorCorte = existente?.status === 'PRODUCED' ? (pedido.entregas?.some((e: { numero: number }) => e.numero === pedido.entregaActual) ? { ...existente, corteConfirmado: pedido.corteConfirmado } : null) : existente;
      const estadoCorte = await flujo.estado(codigoAnual(pedido));
      const conCorteLona = Boolean(ofsEntrega(pedido).length && deps.corte && ((await deps.corte.vista(pedidoEntrega(pedido)) as { cortes?: unknown[] } | null)?.cortes?.length
        || anteriorCorte?.corteConfirmado || anteriorCorte?.corteSimulado || (estadoCorte.activo && estadoCorte.borrador)));
      if (conCorteLona && c.decisionCorte === 'regenerar' && c.confirmarPerderCambiosDwg !== true && (await deps.ajustes()).productionEnabled) {
        const aviso = await comprobarCambiosManuales(codigoAnual(pedido), anteriorCorte?.corteConfirmado);
        if (aviso) return aviso;
      }
      const desdeBorrador = conCorteLona ? await prepararGuardadoEditable({ flujo, orderCode: codigoAnual(pedido), technician: autoria.technician, usuario: salvador,
        datos: datosCorte(pedidoEntrega(pedido)), datosAnteriores: anteriorCorte ? datosCorte(pedidoEntrega(anteriorCorte)) : undefined, existente: anteriorCorte, entrada: c,
        cambiosPedido: existente ? datosEdicion(pedido) !== datosEdicion(existente) : undefined,
        produccion: Boolean((await deps.ajustes()).productionEnabled), preparar: async carpeta => {
          const preparado = await deps.corte!.preparar(pedidoEntrega(pedido, 'anual'), carpeta);
          return { ...preparado, ficheros: preparado.ficheros.filter(f => f.type === 'plano-corte-lona') };
        } }) : null;
      if (desdeBorrador && "respuesta" in desdeBorrador) return desdeBorrador.respuesta;
      if (desdeBorrador) {
        const conCorte = { ...pedido, ...desdeBorrador.metadata };
        try {
          await desdeBorrador.escribir();
          if (conCorte.corteConfirmado) {
            conCorte.corteConfirmado = await registrarPlano(conCorte.corteConfirmado);
          }
          await deps.almacen.guardar(conCorte);
        }
        catch (error) { await desdeBorrador.deshacer(); throw error; }
        const avisos = [...desdeBorrador.avisos, ...await desdeBorrador.limpiar()];
        const confirmado = conCorte.corteConfirmado;
        const material = [...new Set(pedido.elementos.map((e: PedidoRemolques["elementos"][number]) => e.input.material).filter(Boolean))].join(" / ");
        return { status: 200, cuerpo: { ok: true, review: resumenBandeja(conCorte), overwritten: Boolean(existente),
          planoCorte: { files: confirmado ? [{ type: "plano-corte-lona", material, filename: confirmado.filename, savedPath: confirmado.plano }] : [], avisos } } };
      }
      await deps.almacen.guardar(pedido);
      // Como en toldos: el plano del corte sale ya al guardar, para revisarlo antes de aprobar.
      const planoCorte = await escribirPlanoRevision(pedido);
      return { status: 200, cuerpo: { ok: true, review: resumenBandeja(pedido), overwritten: Boolean(existente), planoCorte } };
    } finally {
      ocupados.delete(orderCode);
    }
  }

  function corrigeEntregaAnterior(editado: PedidoRemolques, existente: PedidoRemolques): boolean {
    const entregas = entregasPedido(existente);
    const paso = pasosEntrega({ ...editado, entregas, datosOfsConservadas: existente.datosOfsConservadas })[0];
    // Los generados de antes de las entregas no guardan su número: es el de la última.
    return paso?.modo === 'sustituir' && paso.numero !== (existente.entregaActual ?? entregas.at(-1)?.numero);
  }

  async function registrarPlano(confirmado: NonNullable<PedidoRemolques['corteConfirmado']>) {
    return { ...confirmado, archivosEscritos: await registrarArchivosEscritos(planosDe(confirmado)) };
  }

  async function guardarRegistro(existente: PedidoRemolques, datos: DatosHojaPedido, usuario: string,
    clienteRps: PedidoRemolques['clienteRps'], entrada: DecisionCorteEditable & { confirmarPerderCambiosDwg?: unknown }): Promise<Respuesta> {
    const autoria = { technician: existente.summary.technician, reviewer: existente.summary.reviewer };
    const editado = crearPedidoRemolques({ datos, autoria, existente, ahora: ahora(), clienteRps });
    let pedido: PedidoRemolques = apuntarEdicion({
      ...existente, elementos: editado.elementos, params: editado.params, numeroPedido: editado.numeroPedido,
      summary: editado.summary, clienteRps: editado.clienteRps, entregas: entregasPedido(existente),
    }, usuario, editado.updatedAt);
    if (existente.datosOfsConservadas) pedido = conservarOfsGeneradas(pedido);
    const codigo = codigoAnual(existente);
    const estado = await flujo.estado(codigo);
    const firma = firmaCorteRemolques(pedido);
    const firmaAnterior = existente.corteConfirmado?.datos ?? (estado.activo ? estado.datos : undefined) ?? firmaCorteRemolques(existente);
    const hayCorte = existente.corteConfirmado || (estado.activo && estado.borrador) || existente.corteSimulado;
    if (hayCorte && (firma !== firmaAnterior || datosEdicion(pedido) !== datosEdicion(existente))) {
      pedido.corteNoRegenerado = true;
    }

    if (entrada.decisionCorte === 'regenerar') {
      if (existente.status === TERMINADO_SIN_GENERAR) throw new ErrorPedidoRemolques('Vuelve a abrir el pedido para regenerar el corte.', 409);
      if (!deps.corte) throw new ErrorPedidoRemolques('El corte no está disponible.', 409);
      const ajustes = await deps.ajustes();
      if (entrada.confirmarPerderCambiosDwg !== true && ajustes.productionEnabled) {
        const aviso = await comprobarCambiosManuales(codigo, existente.corteConfirmado);
        if (aviso) return aviso;
      }
      const preparado = await prepararGuardadoEditable({ flujo, orderCode: codigo, technician: autoria.technician, usuario,
        datos: firma, existente, entrada, produccion: Boolean(ajustes.productionEnabled), preparar: async carpeta => {
          const salida = await deps.corte!.preparar({ ...pedidoEntrega(pedido), orderCode: codigo }, carpeta);
          return { ...salida, ficheros: salida.ficheros.filter(f => f.type === 'plano-corte-lona') };
        } });
      if (!preparado) throw new ErrorPedidoRemolques('Configura la carpeta del corte para regenerar el plano.', 409);
      if ('respuesta' in preparado) return preparado.respuesta;
      pedido = { ...pedido, ...preparado.metadata };
      try {
        await preparado.escribir();
        if (pedido.corteConfirmado) pedido.corteConfirmado = await registrarPlano(pedido.corteConfirmado);
        await deps.almacen.guardar(pedido);
      } catch (error) {
        await preparado.deshacer();
        throw error;
      }
      await preparado.limpiar();
    } else {
      await deps.almacen.guardar(pedido);
    }
    return { status: 200, cuerpo: { ok: true, review: resumenBandeja(pedido) } };
  }

  async function generar(orderCodeBruto: string, cuerpo: unknown, prepararSolo = false, bloqueado = false): Promise<Respuesta> {
    const orderCode = codigoPedido(orderCodeBruto);
    const ocupado = bloqueado ? undefined : ocupados.get(orderCode);
    if (ocupado === "generando") return { status: 409, cuerpo: { error: "Ya se están generando los archivos de este pedido." } };
    if (ocupado === "guardando") return { status: 409, cuerpo: { error: MENSAJE_GUARDANDO } };
    ocupados.set(orderCode, "generando");
    try {
      const confirmar = (cuerpo as { confirmOverwrite?: unknown } | null)?.confirmOverwrite === true;
      const ajustes = await deps.ajustes();
      if (!ajustes.productionEnabled) {
        throw new ErrorPedidoRemolques("La generación de archivos está desactivada en Configuración: no se ha generado nada.", 403);
      }
      let pedido = await obtener(orderCode);
      if (pedido.status === 'PRODUCED' && !(cuerpo as { soloPdf?: boolean })?.soloPdf) return { status: 200, cuerpo: { ok: true, unchanged: true, review: resumenBandeja(pedido), saved: pedido.production?.files ?? [] } };
      const destinoEntrega = pedido.status === 'PRODUCED' ? { pedido, respuesta: undefined } : await aplicarDestino(pedido, await deps.ajustes(), cuerpo);
      if (destinoEntrega.respuesta) return destinoEntrega.respuesta;
      if (necesitaPrepararDestino(pedido, destinoEntrega.pedido)) return { status: 409, cuerpo: { needsPrepararEntrega: true } };
      pedido = destinoEntrega.pedido;
      const decision = generateFilesDecision(pedido.status);
      if (decision.action === "unchanged" && !(cuerpo as { soloPdf?: boolean })?.soloPdf) {
        return { status: 200, cuerpo: { ok: true, unchanged: true, review: resumenBandeja(pedido), saved: pedido.production?.files ?? [] } };
      }
      if (decision.action === "refuse") throw new ErrorPedidoRemolques(decision.error, decision.statusCode);
      const actual = pedidoEntrega(pedido);
      if (!actual.elementos.length) throw new ErrorPedidoRemolques('No hay OF nuevas o cambiadas para esta entrega.', 409);

      // Dónde irá: si faltan las carpetas o el número no vale, se dice antes de preguntar a nadie.
      if (pedido.corteSimulado) throw new ErrorPedidoRemolques('El corte es de simulación. Vuelve a generarlo para guardar el plano antes de generar los archivos.', 409);
      const { nombre, destinos, raices } = destinosPdfRemolques(pedido.numeroPedido, pedido.summary.orderDate, ajustes, reloj(), pedido.entregaActual ? numeroEntrega(pedido) : undefined);
      // Las carpetas de red se despiertan aquí, para no tener que pasar antes por Configuración.
      await deps.despertarCarpetas?.(raices);

      // Solo se genera lo que CoordinaOT ha aprobado, OF por OF, preguntando en el momento.
      const aprobacion = elementosAprobacion(actual);
      const estado = aprobacionToldos(await deps.coordina.statusOf(uniqueOfs(aprobacion), { fresh: true }));
      const bloqueo = generationBlock(aprobacion, estado, ELEMENT_NOUNS);
      if (bloqueo) throw new ErrorPedidoRemolques(bloqueo, estado.disponible ? 409 : 503);
      const revisor = approvalReviewers(aprobacion, estado, deps.tecnicos);
      const datos: DatosHojaPedido = { ...prepararPedidoHoja(elementosPedidoHoja(actual), pedido.params), revisadoPor: revisor };
      const calculadoEntrega = conResultadosDeLaHoja(actual, datos);
      const materiales = materialesRemolques(calculadoEntrega);
      const salida = await comprobarCorteNoRegenerado(flujo, pedido, (cuerpo ?? {}) as { aceptarCorteNoRegenerado?: unknown },
        (cuerpo as { savedBy?: string } | null)?.savedBy || pedido.updatedBy || pedido.summary.technician);
      if ('respuesta' in salida) return salida.respuesta;
      Object.assign(pedido, salida.pedido);
      if (pedido.corteConfirmado) {
        const entrada = (cuerpo ?? {}) as { aceptarHuellaCorte?: string; savedBy?: string };
        const aceptado = await flujo.aceptarActual(pedido.corteConfirmado, entrada.aceptarHuellaCorte, entrada.savedBy || pedido.updatedBy || pedido.summary.technician, Boolean(pedido.corteNoRegenerado));
        if (aceptado.respuesta) return aceptado.respuesta;
        pedido.corteConfirmado = aceptado.corteConfirmado;
        pedido.corteNoRegenerado = false;
      }

      // Si ya hay un PDF de este pedido, se pregunta antes de hacer el nuevo.
      const yaEstan = (await Promise.all(destinos.map(existeFichero)))
        .map((existe, indice) => (existe ? path.basename(destinos[indice]) : ""))
        .filter(Boolean);
      if (yaEstan.length > 0 && !confirmar) return { status: 409, cuerpo: { needsConfirmation: true, existing: yaEstan } };

      const ficheros: FicheroGenerado[] = destinos.map((savedPath) => ({ type: "pdf", filename: path.basename(savedPath), savedPath }));
      // La hoja se recalcula con los parámetros del pedido; los datos que van dentro del PDF (y el
      // pedido generado) llevan esos mismos resultados, no los de cuando se guardó.
      const calculado = conResultadosDeLaHoja(pedido, { ...prepararPedidoHoja(elementosPedidoHoja(pedido), pedido.params), revisadoPor: revisor });
      // El corte sale solo con sus botones: «Generar archivos» deja los PDF.
      let generado = marcarPedidoGenerado(calculado, { revisor, ficheros, ahora: ahora() });
      const usuario = (cuerpo as { savedBy?: string } | null)?.savedBy;
      if (usuario && deps.tecnicos.includes(usuario) && generado.production) generado.production.createdBy = usuario;
      generado = cerrarEntrega(generado, materiales);
      const pdf = await adjuntarDatosPedido(await deps.hacerPdf(await conMetrosCorte(datos, deps.corte, () => calculadoEntrega, registrar, rutaPlanoRevisado(pedido))),(cuerpo as { soloPdf?: boolean })?.soloPdf ? { ...pedido, production: generado.production } : generado);
      const finalizar = async () => {
        const actual = await obtener(orderCode);
        await deps.almacen.guardar({ ...generado, enviosCorte: actual.enviosCorte });
      };
      const ejecutar = async (): Promise<Respuesta> => {
      try {
        await archivarPdfRemolques(pdf, { numeroPedido: pedido.numeroPedido, fecha: pedido.summary.orderDate, entrega: pedido.entregaActual ? numeroEntrega(pedido) : undefined }, ajustes, { sustituir: confirmar });
      } catch (error) {
        // Apareció un PDF desde la comprobación de arriba: se pregunta igual.
        if (error instanceof ErrorArchivoPdf && error.codigo === "PDF_EXISTENTE") {
          return { status: 409, cuerpo: { needsConfirmation: true, existing: destinos.map((destino) => path.basename(destino)) } };
        }
        throw error;
      }
      // Primero los PDF y después el estado: si el archivo falla, el pedido sigue pendiente y se puede repetir.
      try {
        await deps.almacen.guardar(prepararSolo || (cuerpo as { soloPdf?: boolean })?.soloPdf ? { ...pedido, production: generado.production } : generado);
      } catch (error) {
        console.error(`Pedido ${orderCode}: los PDF están archivados (${destinos.join(", ")}) pero no se pudo guardar el estado generado:`, error);
        throw new ErrorPedidoRemolques(
          "PDF guardados, pero el pedido sigue sin marcar como generado. Avisa a informática antes de repetir.",
          500,
        );
      }
      return { status: 200, cuerpo: { ok: true, review: resumenBandeja(generado), saved: ficheros, nombre, corte: generado.production?.corte ?? null } };
      };
      return prepararSolo ? { status: 200, cuerpo: { ok: true }, ejecutar, finalizar } : await ejecutar();
    } finally {
      if (!bloqueado) ocupados.delete(orderCode);
    }
  }

  /**
   * El plano del corte para revisar antes de aprobar (Iván, 20/10/2026: «para aprobar necesitamos revisar el
   * corte primero»). Solo el plano: el DXF del bot sale con su botón propio. Nunca hace fallar a quien lo
   * llama; lo que pase va en los avisos. Si el plano ya está en su carpeta (el DWG de Oficina Tecnica/<año>,
   * quizá hecho a mano), no se sustituye sin `confirmar` (Iván, 20/10/2026): se devuelve en `existentes`.
   */
  async function escribirPlanoRevision(pedido: PedidoRemolques, confirmar = false): Promise<{ files: FicheroCorte[]; avisos: string[]; existentes?: string[] } | null> {
    exigirOfsCorte(pedido);
    if (!deps.corte) return null;
    if (!(await deps.ajustes()).productionEnabled) return { files: [], avisos: ["Modo simulación: no se ha escrito el plano del corte."] };
    const { ficheros, avisos } = await prepararCorte(deps.corte, pedidoEntrega(pedido, 'anual'), registrar);
    const planos = ficheros.filter((fichero) => fichero.type === "plano-corte-lona");
    const yaEstan = (await Promise.all(planos.map((plano) => existeFichero(plano.savedPath))))
      .map((esta, indice) => (esta ? planos[indice].filename : ""))
      .filter(Boolean);
    if (yaEstan.length > 0 && !confirmar) return { files: [], avisos, existentes: yaEstan };
    try {
      await deps.corte.escribir(planos);
    } catch (error) {
      registrar(`Pedido ${pedido.orderCode}: no se pudo escribir el plano del corte: ${(error as Error).message}`);
      // Lo que más pasa al sustituir (AR2605158, 21/10/2026): el plano que había lo hizo un técnico y la cuenta
      // del servidor solo puede leerlo, o está abierto en AutoCAD. Se dice para que no parezca que no hace nada.
      const nombres = planos.map((plano) => plano.filename).join(" · ");
      const codigo = (error as NodeJS.ErrnoException).code;
      const motivo = codigo === "EACCES" || codigo === "EPERM"
        ? `No se pudo sustituir ${nombres}: lo creó otra persona. Bórralo o cámbiale el nombre y guarda otra vez.`
        : codigo === "EBUSY"
          ? `${nombres} está abierto. Ciérralo y vuelve a guardar el plano.`
          : "No se pudo escribir el plano del corte en su carpeta.";
      return { files: [], avisos: [...avisos, motivo] };
    }
    return { files: planos.map(sinContenido), avisos };
  }

  /** «Guardar plano para revisar» de la ficha: el plano del corte de un pedido ya guardado, sin tocar el pedido. */
  async function planoCorte(orderCodeBruto: string, cuerpo?: unknown): Promise<Respuesta> {
    const orderCode = codigoPedido(orderCodeBruto);
    if (ocupados.has(orderCode)) return { status: 409, cuerpo: { error: MENSAJE_GUARDANDO } };
    if (!deps.corte) throw new ErrorPedidoRemolques("El corte de lona no está disponible en este servidor.", 404);
    const pedido = await obtener(orderCode);
    if (pedido.corteConfirmado) {
      throw new ErrorPedidoRemolques("El corte ya está confirmado. Modifica el DWG revisado en ZWCAD.", 409);
    }
    const datos: DatosHojaPedido = { ...prepararPedidoHoja(elementosPedidoHoja(pedido), pedido.params), revisadoPor: "" };
    const confirmar = (cuerpo as { confirmOverwrite?: unknown } | null)?.confirmOverwrite === true;
    const planoCorte = await escribirPlanoRevision(conResultadosDeLaHoja(pedido, datos), confirmar);
    if (planoCorte?.existentes?.length) {
      return { status: 409, cuerpo: { needsConfirmation: true, existing: planoCorte.existentes, error: "El plano de este pedido ya está en su carpeta." } };
    }
    return { status: 200, cuerpo: { ok: true, planoCorte } };
  }

  /** El corte de lona como saldría al generar (con los resultados recalculados como la hoja), para verlo. */
  async function corte(orderCode: string): Promise<unknown> {
    if (!deps.corte) throw new ErrorPedidoRemolques("El corte de lona no está disponible en este servidor.", 404);
    const pedido = await obtener(orderCode);
    const actual = pedidoEntrega(pedido);
    const datos: DatosHojaPedido = { ...prepararPedidoHoja(elementosPedidoHoja(actual), pedido.params), revisadoPor: "" };
    return deps.corte.vista(conResultadosDeLaHoja(actual, datos));
  }

  /** El planteo del formulario, calculado aquí sin consultar ni tocar el almacén de pedidos. */
  async function vistaPreviaCorte(cuerpo: unknown): Promise<unknown> {
    if (!deps.corte) throw new ErrorPedidoRemolques("El corte de lona no está disponible en este servidor.", 404);
    const c = (cuerpo ?? {}) as { elementos?: unknown; params?: unknown; clienteRps?: unknown };
    // La pantalla siempre los manda: leer valores por defecto podría inicializar archivos de configuración.
    const params = paramsDeLaPantalla(c.params);
    const datos = prepararPedidoHoja(c.elementos, params);
    const pedido = crearPedidoRemolques({ datos, autoria: { technician: datos.elementos[0].input.cabecera.realizadoPor || "", reviewer: "" },
      existente: null, ahora: ahora(), clienteRps: validarClienteRps(c.clienteRps) });
    return deps.corte.vista(pedido);
  }

  /** El dibujo de cada remolque para la vista previa de la hoja desde el formulario (el del plano de la web). */
  async function dibujosDeLaPantalla(cuerpo: unknown, datos: DatosHojaPedido): Promise<DatosHojaPedido> {
    if (!deps.corte?.dibujos) return datos;
    try {
      const c = (cuerpo ?? {}) as { clienteRps?: unknown };
      const pedido = crearPedidoRemolques({ datos, autoria: { technician: datos.elementos[0].input.cabecera.realizadoPor || "", reviewer: "" },
        existente: null, ahora: ahora(), clienteRps: validarClienteRps(c.clienteRps) });
      return await conDibujos(datos, deps.corte, () => pedido, registrar);
    } catch (error) {
      registrar(`No se pudo sacar el dibujo del plano para la vista previa: ${error instanceof Error ? error.message : String(error)}`);
      return datos;
    }
  }

  /** Los ML del corte para la vista previa de la hoja desde el formulario; sin corte, nada. */
  async function metrosCorteDeLaPantalla(cuerpo: unknown): Promise<Record<string, string> | undefined> {
    if (!deps.corte) return undefined;
    try {
      return metrosCortePorElemento(await vistaPreviaCorte(cuerpo) as VistaCorteMetros | null);
    } catch (error) {
      registrar(`No se pudieron calcular los ML del corte para la vista previa: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    }
  }

  const recordarVistaPrevia: (clave: string, hacer: () => Promise<Uint8Array>) => Promise<Uint8Array> = recordarResultados(40);
  async function vistaPrevia(orderCode: string): Promise<{ pdf: Uint8Array; nombre: string }> {
    const pedido = await obtener(orderCode);
    const datos: DatosHojaPedido = {
      ...prepararPedidoHoja(elementosPedidoHoja(pedidoEntrega(pedido)), pedido.params),
      revisadoPor: pedido.status === "PRODUCED" ? pedido.reviewedBy : "",
    };
    const conMetros = await conMetrosCorte(datos, deps.corte, () => conResultadosDeLaHoja(pedidoEntrega(pedido), datos), registrar, rutaPlanoRevisado(pedido));
    // Se recuerda la hoja ya pintada por todo lo que lleva dentro (medidas, ML, dibujo del DWG): abrir otra vez el mismo
    // pedido no la vuelve a pintar, y con cualquier cambio sale otra. Los datos del pedido se adjuntan siempre los de ahora.
    const huella = createHash("sha256").update(JSON.stringify(conMetros)).digest("hex");
    const hoja = await recordarVistaPrevia(huella, () => deps.hacerPdf(conMetros));
    return { pdf: await adjuntarDatosPedido(hoja, pedido), nombre: pedido.entregaActual ? `${codigoEntrega(pedido)}.pdf` : nombrePdf(pedido.numeroPedido) };
  }

  async function archivo(orderCode: string): Promise<{ pdf: Uint8Array; nombre: string }> {
    const pedido = await obtener(orderCode);
    if (pedido.status !== "PRODUCED" || !pedido.production?.files.length) {
      throw new ErrorPedidoRemolques("Este pedido todavía no tiene archivos generados.", 404);
    }
    for (const fichero of pedido.production.files) {
      try {
        return { pdf: await readFile(fichero.savedPath), nombre: fichero.filename };
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
    throw new ErrorPedidoRemolques("El PDF generado ya no está en sus carpetas de archivo.", 404);
  }

  function pedidoCalculado(pedido: PedidoRemolques) {
    const actual = pedidoEntrega(pedido, true);
    return conResultadosDeLaHoja(actual, { ...prepararPedidoHoja(elementosPedidoHoja(actual), pedido.params), revisadoPor: pedido.reviewedBy });
  }

  async function descargarCorte(orderCode: string) {
    if (!deps.corte?.prepararDxf) throw new ErrorPedidoRemolques("El corte de lona no está disponible.", 404);
    const pedido = await obtener(orderCode);
    exigirOfsCorte(pedido);
    // Fase 3: con el corte confirmado, el DXF del bot sale del DWG revisado tal como está ahora.
    if (pedido.corteConfirmado) return { filename: `${codigoEntrega(pedido)}.dxf`, contents: Buffer.from((await flujo.corteDelDwg(pedido.corteConfirmado)).dxf, "latin1") };
    return (await deps.corte.prepararDxf(pedidoCalculado(pedido)))[0];
  }

  async function enviarCorte(orderCodeBruto: string, cuerpo: unknown, prepararSolo = false, bloqueado = false): Promise<Respuesta> {
    const orderCode = codigoPedido(orderCodeBruto);
    if (!bloqueado && ocupados.has(orderCode)) return { status: 409, cuerpo: { error: MENSAJE_GUARDANDO } };
    ocupados.set(orderCode, "generando");
    try {
      const c = (cuerpo ?? {}) as { usuario?: unknown; destino?: unknown; confirmBot?: unknown; confirmOverwrite?: unknown; aceptarCambioCorte?: unknown; aceptarCorteNoRegenerado?: unknown; tecnicoDestino?: string };
      const usuario = typeof c.usuario === "string" ? c.usuario.trim() : "";
      if (!deps.tecnicos.includes(usuario)) throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de mandar o guardar el corte.");
      if (!deps.corte?.prepararDxf) throw new ErrorPedidoRemolques("El corte de lona no está disponible.", 404);
      const pedido = await obtener(orderCode);
      exigirOfsCorte(pedido);
      const salida = await comprobarCorteNoRegenerado(flujo, pedido, c, usuario);
      if ('respuesta' in salida) return salida.respuesta;
      Object.assign(pedido, salida.pedido);
      const calculado = pedidoCalculado(pedido);
      // Si el corte del DWG ya no es el que se confirmó (y revisó), se pregunta antes de mandarlo.
      const original = c.destino === 'maquina' && envioVigente(pedido);
      let nota = original ? 'Reenvío del DXF original del último envío registrado.' : salida.nota;
      let preparar = () => deps.corte!.prepararDxf!(calculado);
      let avisosCorte: string[] = [];
      if (pedido.corteConfirmado && !original) {
        // Pasado a revisión en CoordinaOT y aprobado otra vez después del cambio: sale sin preguntar.
        const ofs = uniqueOfs(elementosAprobacion(pedidoEntrega(pedido)));
        const aprobadoEn = aprobacionDeTodas(await deps.coordina.statusOf(ofs, { fresh: true }), ofs);
        const comprobado = await flujo.antesDeMandar(pedido.corteConfirmado, c.aceptarCambioCorte === true, usuario, aprobadoEn);
        if ("respuesta" in comprobado) return comprobado.respuesta;
        nota = [nota, comprobado.nota].filter(Boolean).join(' ');
        avisosCorte = comprobado.avisos ?? [];
        const contents = Buffer.from(comprobado.dwg.dxf, "latin1");
        preparar = () => [{ filename: `${codigoEntrega(pedido)}.dxf`, contents }];
      }
      return await enviarCorteCompartido({ nota, avisos: avisosCorte, pedido, order: { orderCode: codigoEntrega(pedido), technician: pedido.summary.technician }, settings: await deps.ajustes(),
        usuario, destino: c.destino, tecnicoDestino: c.tecnicoDestino, prepararSolo, confirmBot: c.confirmBot === true, confirmOverwrite: c.confirmOverwrite === true,
        elementos: elementosAprobacion(pedidoEntrega(pedido)), coordina: deps.coordina, nombres: ELEMENT_NOUNS,
        comprobarCorte: () => {}, preparar, convertir: convertirCmtRemolques,
        obtenerActual: () => obtener(orderCode), guardarRegistro: (actualizado: PedidoRemolques) => deps.almacen.guardar(actualizado), ahora: reloj });
    } finally { if (!bloqueado) ocupados.delete(orderCode); }
  }

  async function propuestaStockLona(orderCode: string) {
    const actual = pedidoEntrega(await obtener(orderCode));
    const materiales = await deps.materialesPropuesta?.() ?? [];
    const { cortes } = generarCorteRemolques(actual);
    return { ofs: uniqueOfs(elementosAprobacion(actual)), lonas: necesidadesLona(lineasLonaRemolques(cortes, materiales)) };
  }

  /** El material del stock, corregido a mano con el pedido ya pasado, vuelve a CoordinaOT. */
  async function actualizarStockLona(orderCode: string, cuerpo: unknown): Promise<Respuesta> {
    const { stockLona, materialesStock } = deps;
    if (!stockLona || !materialesStock) return { status: 503, cuerpo: { error: 'La comprobación del stock de lona no está disponible.' } };
    const entrada = (cuerpo ?? {}) as Record<string, unknown>;
    const codigo = codigoPedido(orderCode);
    const pedido = await obtener(codigo);
    const actual = pedidoEntrega(pedido);
    return comprobarDeNuevo({
      ...stockLona, pedido: codigo, entrega: entregaStockLona(pedido), cliente: pedido.summary.customer, ofs: uniqueOfs(elementosAprobacion(actual)),
      consultadoPor: typeof entrada.savedBy === 'string' ? entrada.savedBy : null,
      lineas: async () => lineasLonaRemolques(generarCorteRemolques(actual).cortes, await materialesStock()),
      lonasAprobadas: entrada.lonasAprobadas,
    });
  }

  async function produccion(orderCodeBruto: string, cuerpo: unknown): Promise<Respuesta> {
    const codigo = codigoPedido(orderCodeBruto);
    if (ocupados.has(codigo)) return { status: 409, cuerpo: { error: MENSAJE_GUARDANDO } };
    ocupados.set(codigo, "generando");
    try {
      const entrada = (cuerpo ?? {}) as Record<string, unknown>;
      const pedido = await obtener(codigo);
      if (pedido.status === 'PRODUCED') return { status: 200, cuerpo: { ok: true, unchanged: true, mensaje: 'Este pedido ya está en producción.' } };
      // `vista` es asíncrona desde los sacos de stock (lee la OF de stock): sin esperarla no se veía el corte.
      const actual = pedidoEntrega(pedido);
      const vista = deps.corte ? await deps.corte.vista(actual) as { cortes?: Array<CorteStockRemolque & { materialOriginal?: string }> } | null : null;
      const conCorte = Boolean(deps.corte && (vista?.cortes?.length || pedido.corteConfirmado));
      const { stockLona, materialesStock } = deps;
      return await pasarAProduccionConStock([
        { nombre: "PDF", preparar: () => generar(codigo, { ...entrada, soloPdf: false, confirmOverwrite: entrada.confirmPdfOverwrite === true }, true, true) },
        ...(conCorte ? [
          { nombre: "Plano", preparar: () => prepararPlanoProduccion({ confirmado: pedido.corteConfirmado, confirmOverwrite: entrada.confirmPlanoOverwrite === true,
            preparar: async () => { const p = await deps.corte!.preparar(pedidoEntrega(pedido, "anual")); return { ...p, ficheros: p.ficheros.filter(f => f.type === "plano-corte-lona") }; },
            escribir: (ficheros: ArchivoCorte[]) => deps.corte!.escribir(ficheros) }) },
          { nombre: (await deps.ajustes()).corteDirectoEnabled ? 'DXF y CMT a la máquina' : 'DXF al bot', preparar: () => enviarCorte(codigo, { ...entrada, usuario: entrada.savedBy, destino: "bot", confirmOverwrite: entrada.confirmDxfOverwrite === true }, true, true) },
        ] : []),
      ], stockLona && materialesStock ? {
        ...stockLona, pedido: codigo, entrega: entregaStockLona(pedido), cliente: pedido.summary.customer, ofs: uniqueOfs(elementosAprobacion(actual)),
        consultadoPor: typeof entrada.savedBy === 'string' ? entrada.savedBy : null,
        lineas: async () => {
          const cortes = vista?.cortes?.map(c => ({ ...c, material: c.materialOriginal ?? c.material })) ?? [];
          return lineasLonaRemolques(cortes, await materialesStock());
        },
        lonasAprobadas: entrada.lonasAprobadas,
        avisarAncho: entrada.avisarAncho,
      } : undefined);
    } finally { ocupados.delete(codigo); }
  }

  async function guardarPlano(orderCode: string, cuerpo: unknown): Promise<Respuesta> {
    const codigo = codigoPedido(orderCode);
    if (ocupados.has(codigo)) return { status: 409, cuerpo: { error: MENSAJE_GUARDANDO } };
    if (!(await deps.ajustes()).productionEnabled) throw new ErrorPedidoRemolques('La generación de archivos está desactivada.', 403);
    const pedido = await obtener(codigo);
    // El DWG revisado ya está guardado: conservarlo no debe perder los retoques de ZWCAD.
    return pedido.corteConfirmado ? prepararPlanoProduccion({ confirmado: pedido.corteConfirmado }) : planoCorte(codigo, cuerpo);
  }

  return { guardarPlano, produccion, propuestaStockLona, actualizarStockLona, listar, obtener, guardar, gestionar, borradorCorte, confirmarCorte, estadoCorte, enlacesCorte, generar, vistaPrevia, archivo, buscar, corte, vistaPreviaCorte, metrosCorteDeLaPantalla, dibujosDeLaPantalla, planoCorte, enviarCorte, descargarCorte };
}

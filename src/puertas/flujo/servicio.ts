import { ultimoEnvioCorte } from '../../corteMaquina.js';
import { prepararPlanoProduccion } from '../../produccion.js';
import { colorOpcionesDxf } from '../opcionesRestos.ts';
import { entregaStockLona, lineasLonaPuertas, lonasPorElegirPuertas, necesidadesLona } from '../../stockLona.js';
import { actualizarStockLona as comprobarDeNuevo, pasarAProduccionConStock, type ServiciosStockLona } from '../../stockLonaProduccion.js';
import { numerarEntrega, aplicarDestino, necesitaPrepararDestino } from '../../entregasRps.js';
import { mkdir, mkdtemp, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { avisoEntradaEntrega, codigoCorteEditable, cerrarEntrega, codigoAnual, codigoEntrega, entregasPedido, ofsEntrega, pedidoEntrega, numeroEntrega, abrirEntrega, entregaSinCambios } from '../../entregas.js';
import { materialesPuertas } from '../../materialesEntrega.js';
import { adjuntarPedido } from '../../adjuntosPedido.js';
import { enviarCorte as enviarCorteCompartido } from "../../corteEnvios.js";
import { aprobacionDeTodas, crearFlujoDwg, huellaDatos, planosDe } from "../../flujoDwg/flujo.ts";
import { conRevisor, htmlPresentaciones, sinDibujarEnPdf } from "../../flujoDwg/planoDxf.js";
import { prepararGuardadoEditable, type DecisionCorteEditable } from "../../flujoDwg/guardarEditable.ts";
import { comprobarCorteNoRegenerado } from "../../flujoDwg/salidaEditable.ts";
import { aprobacionToldos } from "../../toldosEditable.js";
import { writeFileAtomic } from "../../workflow.js";
import { renombrarAtomico } from "../../renombrarAtomico.js";
import { normalizarNumeroPedido } from "../../remolques/pedidos/numero-pedido.ts";
import { anioDelPlanteamiento } from "../../remolques/salida/nombre-pdf.ts";
import {
  approvalReviewers, generateFilesDecision, generationBlock, isPendingGeneration, saveReviewDecision, TERMINADO_SIN_GENERAR, uniqueOfs,
} from "../../reviewRules.js";
import { ficheroPedido, type AlmacenPedidos } from "../../remolques/flujo/almacen.ts";
import { codigoPedido, ErrorPedidoRemolques } from "../../remolques/flujo/pedido.ts";
import type { EstadoCoordina, Respuesta } from "../../remolques/flujo/servicio.ts";
import { listarBorradoresCad } from "../../cadPaginas/servicioCadPaginas.ts";
import {
  MENSAJE_CAMBIOS_A_MANO, borrarEscritosBorrador, detectarCambiosManualesDwg, guardarEscritosBorrador,
  leerEscritosBorrador, registrarArchivosEscritos, type AlmacenEscritos, type RegistroArchivoEscrito,
} from "../../cadPaginas/cambiosManuales.ts";
import { generarCortePuertas } from "../corte.ts";
import { escribirPlanoPuertas } from "../plano.ts";
import { cortesDelDxf } from "../../cadPaginas/cortesDxf.ts";
import { leerPedidoPuertas } from "../pedido.ts";
import {
  anioPedido, apuntarEdicionPuertas, crearPedidoPuertas, datosParaHuellaCorte, nombresElementosPuertas, elementosAprobacion, exigirOfsPuertas,
  marcarPedidoGenerado, ofsSinGenerarPuertas, puertasSinOf, resumenBandeja, resumenPedido, validarCabeceraPuertas,
} from "./pedido.ts";
import type { FicheroPlanoPuertas, PedidoPuertasGuardado, ResumenPedidoPuertas } from "./tipos.ts";

// El flujo de un pedido de puertas en el servidor (fase 2, 22/10/2026), con las reglas de toldos y remolques
// (src/reviewRules.js): guardar para revisión (y el plano DWG para revisarlo), CoordinaOT aprueba por OF, el
// autor genera y manda el corte. No hay PDF ni reserva en RPS (Iván: «No se reserva el PVC»; el documento es
// el plano, «una presentación de CAD, como toldos»). Los errores llevan su código, como en remolques.

/** El plano del pedido (archivos.ts): bytes y dónde va, sin escribir nada hasta `escribir`. */
export interface PlanoPuertas {
  preparar(pedido: PedidoPuertasGuardado, revisor: string, carpetaBorradores?: string): Promise<{ fichero: (FicheroPlanoPuertas & { contenido: Uint8Array }) | null; avisos: string[] }>;
  escribir(fichero: FicheroPlanoPuertas & { contenido: Uint8Array }): Promise<void>;
  /** El plano de una carpeta en DXF (el DWG pasado por ODA), para leer su corte. */
  leer?(ruta: string): Promise<string>;
  leerContenido?(fichero: { filename: string; contenido: Uint8Array }): Promise<string>;
}

/** Lo confirmado con «Confirmar corte», antes de guardar el pedido (src/flujoDwg/confirmaciones.js). */
export interface ConfirmacionesCorte {
  leer(orderCode: string): Promise<{ huella: string; por: string; fecha: string; filename: string } | null>;
  guardar(orderCode: string, datos: { huella: string; por: string; fecha: string; filename: string }): Promise<void>;
  borrar(orderCode: string): Promise<void>;
}

export interface DependenciasPedidosPuertas {
  almacen: AlmacenPedidos<PedidoPuertasGuardado>;
  /** Carpeta donde se guardan los JSON de puertas (para apartar registros a la papelera sin tocar almacen.ts). */
  carpetaPedidos?: () => Promise<string>;
  /** Borradores de puertas: se borran al guardar un pedido nuevo en Pedidos. */
  borradores?: { borrarTrasRevision(orderCode: string): Promise<void> };
  /** Si true, regenerar un DWG editado a mano en ZWCAD devuelve 409 needsManualDwgConfirmation antes de pisarlo. */
  avisarCambiosManualesDwg?: boolean;
  ajustes: () => Promise<{ productionEnabled?: boolean; corteDirectoEnabled?: boolean; corteMaquinaDxfDirectory?: string; corteMaquinaCmtDirectory?: string; corteLonaBotDirectory?: string; corteLonaPlanoDirectory?: string; corteLonaDxfDirectory?: string;
    corteBorradoresDirectory?: string; corteBorradoresRed?: string; remolquesPlanteamientosDirectory?: string; remolquesOficinaTecnicaDirectory?: string; rpsPlanteamientosDirectory?: string; planteamientosDirectory?: string }>;
  coordina: { statusOf(ofs: string[], opciones?: { fresh?: boolean }): Promise<EstadoCoordina> };
  stockLona?: ServiciosStockLona;
  /** La lista de técnicos (la de «Soy»). */
  tecnicos: string[];
  /** La OF de los sacos de stock (src/ofStockSacos.js): sin ella, el corte va sin sacos. */
  ofStockSacos?: () => Promise<{ of: string }>;
  /** El producto con que ya está guardado ese número, si es otro («toldos», «remolques»): nunca hay pedidos mixtos. */
  otroProducto: (orderCode: string) => Promise<string | null>;
  plano?: PlanoPuertas;
  confirmaciones?: ConfirmacionesCorte;
  /** Fase 4 del flujo del DWG: una página HTML de presentaciones, en PDF (el Chromium del servidor). */
  presentacionesPdf?: (html: string) => Promise<Uint8Array>;
  registrar?: (mensaje: string) => void;
  ahora?: () => Date;
}

/** Los datos de las puertas de los que sale el corte, para comprobarlos desde cualquier PC al guardar. */
const datosCorte = (pedido: Pick<PedidoPuertasGuardado, 'elementos' | 'largosRollo'>) => huellaDatos(datosParaHuellaCorte(pedido));
const huellaPedido = ({ cabecera, elementos, largosRollo }: PedidoPuertasGuardado) => huellaDatos({ cabecera, elementos, largosRollo });

async function existeFichero(fichero: string): Promise<boolean> {
  try {
    return (await stat(fichero)).isFile();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw new ErrorPedidoRemolques(`No se puede leer la carpeta ${path.dirname(fichero)}: comprueba que está disponible.`, 503);
  }
}

/** El texto de por qué no se puede escribir el plano, como en remolques (AR2605158). */
function motivoPlano(error: unknown, nombre: string): string {
  const codigo = (error as NodeJS.ErrnoException).code;
  if (codigo === "EACCES" || codigo === "EPERM") {
    return `No se pudo sustituir ${nombre}: el servidor no tiene permiso para cambiar el plano que hay (lo hizo otra persona). Bórralo o cámbiale el nombre y vuelve a guardar el plano.`;
  }
  if (codigo === "EBUSY") return `No se pudo sustituir ${nombre}: está abierto (quizá en AutoCAD). Ciérralo y vuelve a guardar el plano.`;
  return "No se pudo escribir el plano en su carpeta.";
}

export function crearServicioPedidosPuertas(deps: DependenciasPedidosPuertas) {
  const reloj = deps.ahora ?? (() => new Date());
  const registrar = deps.registrar ?? ((mensaje: string) => console.error(mensaje));
  const ahora = () => reloj().toISOString();
  // Un bloqueo por pedido, como en remolques: guardar, generar y mandar el corte nunca se cruzan.
  const ocupados = new Map<string, "guardando" | "generando">();
  const MENSAJE_OCUPADO = "Se está guardando este pedido: vuelve a intentarlo en un momento.";
  const almacenEscritos = deps.confirmaciones as unknown as AlmacenEscritos | undefined;

  function exigirAbierto(pedido: PedidoPuertasGuardado | null | undefined) {
    if (pedido?.status === TERMINADO_SIN_GENERAR) {
      throw new ErrorPedidoRemolques("El pedido está terminado sin generar. Vuelve a abrirlo para continuar.", 409);
    }
  }

  async function obtener(orderCode: string): Promise<PedidoPuertasGuardado> {
    const pedido = await deps.almacen.obtener(codigoPedido(orderCode));
    if (!pedido) throw new ErrorPedidoRemolques("No se encontró el pedido de puertas.", 404);
    return pedido;
  }

  async function listar(anio: number): Promise<{ year: number; reviews: ResumenPedidoPuertas[] }> {
    const pedidos = await deps.almacen.listar();
    return { year: anio, reviews: pedidos.filter((pedido) => anioPedido(pedido) === anio).map(resumenBandeja) };
  }

  /**
   * El plano para revisar (como el corte de toldos y remolques, al guardar). Nunca hace fallar a quien lo llama:
   * lo que pase va en los avisos. Si ya está en su carpeta (quizá hecho a mano), no se sustituye sin confirmar.
   */
  async function escribirPlano(pedido: PedidoPuertasGuardado, revisor: string, confirmar: boolean) {
    if (!deps.plano) return null;
    if (!(await deps.ajustes()).productionEnabled) return { files: [], avisos: ["Modo simulación: no se ha escrito el plano."] };
    let preparado;
    try {
      preparado = await deps.plano.preparar(pedidoEntrega(pedido, 'anual'), revisor);
    } catch (error) {
      registrar(`Pedido ${pedido.orderCode}: no se pudo preparar el plano de puertas: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
      return { files: [], avisos: ["No se pudo preparar el plano: hay que hacerlo a mano."] };
    }
    const { fichero, avisos } = preparado;
    if (!fichero) return { files: [], avisos };
    if (!confirmar && await existeFichero(fichero.savedPath)) return { files: [], avisos, existentes: [fichero.filename] };
    try {
      await deps.plano.escribir(fichero);
    } catch (error) {
      registrar(`Pedido ${pedido.orderCode}: no se pudo escribir el plano de puertas: ${(error as Error).message}`);
      return { files: [], avisos: [...avisos, motivoPlano(error, fichero.filename)] };
    }
    return { files: [{ type: fichero.type, filename: fichero.filename, savedPath: fichero.savedPath }], avisos };
  }

  // Flujo del DWG (plan del 24/10/2026, src/flujoDwg/flujo.ts): borrador, confirmar, guardar desde el borrador y el bot desde el DWG.
  const flujo = crearFlujoDwg({ editable: true, ajustes: deps.ajustes, leer: deps.plano?.leer, leerContenido: deps.plano?.leerContenido, confirmaciones: deps.confirmaciones, registrar, ahora: reloj,
    escribir: (fichero) => deps.plano!.escribir({ type: "plano-puertas", ...fichero }) });

  /** En qué paso está el corte del pedido (borrador, confirmado, tocado después), para los botones de la pantalla. */
  async function estadoCorte(orderCode: unknown) {
    const codigo = typeof orderCode === "string" ? orderCode.trim() : "";
    if (!codigo) return { activo: false as const };
    const pedido = await deps.almacen.obtener(codigoPedido(codigo));
    return { ...await flujo.estado(codigoCorteEditable(pedido, codigoPedido(codigo))), revisado: pedido?.status !== 'PRODUCED' && Boolean(pedido?.corteConfirmado), corteSimulado: pedido?.status !== 'PRODUCED' && Boolean(pedido?.corteSimulado) };
  }

  /** «Abrir corte» en la revisión: el DWG revisado del pedido, en ZWCAD (Iván, 26/10/2026). */
  async function enlacesCorte(orderCode: string) {
    const pedido = await obtener(orderCode);
    if (!pedido.corteConfirmado) throw new ErrorPedidoRemolques("Este pedido no tiene el corte del DWG confirmado.", 409);
    return flujo.enlacesRevisado(pedido.corteConfirmado);
  }

  /** «Confirmar corte» (fase 2): el corte del borrador, tal como quedó en ZWCAD, apuntado para guardar para revisión. */
  async function confirmarCorte(cuerpo: unknown): Promise<Respuesta> {
    const c = (cuerpo ?? {}) as { orderCode?: unknown; savedBy?: unknown };
    const autor = typeof c.savedBy === "string" ? c.savedBy.trim() : "";
    if (!autor || !deps.tecnicos.includes(autor)) throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de confirmar el corte.");
    const codigo = codigoPedido(typeof c.orderCode === 'string' ? c.orderCode : '');
    const existente = await deps.almacen.obtener(codigo);
    return flujo.confirmar(codigoCorteEditable(existente, codigo), autor);
  }

  async function guardar(cuerpo: unknown): Promise<Respuesta> {
    const c = (cuerpo ?? {}) as DecisionCorteEditable & { pedido?: unknown; savedBy?: unknown; confirmOverwrite?: unknown; soloNuevo?: unknown; confirmarPerderCambiosDwg?: unknown };
    const salvador = typeof c.savedBy === "string" ? c.savedBy.trim() : "";
    if (!salvador || !deps.tecnicos.includes(salvador)) throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de guardar.");
    let enviado;
    try {
      enviado = leerPedidoPuertas(c.pedido);
    } catch (error) {
      throw new ErrorPedidoRemolques((error as Error).message);
    }
    const orderCode = codigoPedido(enviado.orderCode);
    exigirOfsPuertas(enviado);
    // Con errores en las comprobaciones no sale el corte: se corrigen antes de mandarlo a revisar.
    const errores = generarCortePuertas(enviado).avisos.filter((aviso) => aviso.nivel === "error");
    if (errores.length) {
      throw new ErrorPedidoRemolques(`Antes de guardar, resuelve las comprobaciones: ${errores.slice(0, 3).map((aviso) => aviso.texto).join(" · ")}${errores.length > 3 ? ` (y ${errores.length - 3} más)` : ""}.`);
    }
    const cabecera = validarCabeceraPuertas((c.pedido as { cabecera?: unknown }).cabecera ?? {}, ahora().slice(0, 10));
    const ocupado = ocupados.get(orderCode);
    if (ocupado === "generando") {
      return { status: 409, cuerpo: { error: "Se están generando los archivos de este pedido: espera a que terminen antes de volver a guardarlo." } };
    }
    if (ocupado === "guardando") return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    ocupados.set(orderCode, "guardando");
    try {
      const otro = await deps.otroProducto(orderCode);
      if (otro) throw new ErrorPedidoRemolques(`${orderCode} ya está guardado como pedido de ${otro}: un pedido es de un solo producto. Revisa el número.`, 409);
      const existente = await deps.almacen.obtener(orderCode);
      if (c.soloNuevo === true && existente) {
        throw new ErrorPedidoRemolques("El pedido se acaba de guardar en otro puesto. Pulsa «Guardar» de nuevo para actualizarlo.", 409);
      }
      exigirAbierto(existente);
      const decision = saveReviewDecision(existente, true);
      if (decision.action === "refuse") throw new ErrorPedidoRemolques(decision.error, decision.statusCode);
      const aprobacion = enviado.elementos.map((e, i) => ({ letter: String(i + 1), of: e.input.of }));
      const estado = aprobacionToldos(await deps.coordina.statusOf(uniqueOfs(aprobacion)));
      const autoria = { technician: existente?.summary.technician || salvador, reviewer: approvalReviewers(aprobacion, estado, deps.tecnicos) };
      const ajustesActuales = await deps.ajustes();
      let pedido = await numerarEntrega({ ...crearPedidoPuertas({ pedido: enviado, cabecera, autoria, existente, ahora: ahora() }), updatedBy: salvador }, ajustesActuales);
      if ((cuerpo as { destinoEntrega?: unknown })?.destinoEntrega) {
        const destino = await aplicarDestino(pedido, ajustesActuales, cuerpo);
        if (destino.respuesta) return destino.respuesta;
        pedido = destino.pedido;
        if (existente?.entregaActual !== pedido.entregaActual) delete pedido.corteConfirmado;
      }
      pedido.entregaPorPreparar = false;
      pedido = entregaSinCambios(pedido, existente, c.decisionCorte);
      if (existente?.status === 'PRODUCED' && !ofsEntrega(pedido).length) return { status: 200, cuerpo: { ok: true, unchanged: true, review: resumenBandeja(existente) } };
      const avisoEntrada = avisoEntradaEntrega(pedido, existente, c);
      if (avisoEntrada) return { status: 409, cuerpo: avisoEntrada };
      const anteriorCorte = existente?.status === 'PRODUCED' ? (pedido.entregas?.some((e: { numero: number }) => e.numero === pedido.entregaActual) ? { ...existente, corteConfirmado: pedido.corteConfirmado } : null) : existente;
      const codigoCorte = codigoAnual(pedido);
      const estadoDwgPrevio = deps.plano && ofsEntrega(pedido).length ? await flujo.estado(codigoCorte) : null;
      if (deps.avisarCambiosManualesDwg && deps.plano && ofsEntrega(pedido).length && ajustesActuales.productionEnabled && c.decisionCorte === "regenerar" && c.confirmarPerderCambiosDwg !== true) {
        const borradoresExistentes = await listarBorradoresCad(ajustesActuales.corteBorradoresDirectory, codigoCorte);
        const escritosBorrador = await leerEscritosBorrador(almacenEscritos, codigoCorte);
        const manuales = await detectarCambiosManualesDwg({
          corteConfirmado: anteriorCorte?.corteConfirmado,
          borradores: borradoresExistentes.map((b) => ({ filename: b.filename, ruta: b.ruta })),
          escritosBorrador,
        });
        if (manuales.modificadoAMano) {
          return {
            status: 409,
            cuerpo: { needsManualDwgConfirmation: true, archivosModificados: manuales.archivosModificados, error: MENSAJE_CAMBIOS_A_MANO },
          };
        }
      }
      const desdeBorrador = deps.plano && ofsEntrega(pedido).length ? await prepararGuardadoEditable({ flujo, orderCode: codigoCorte, technician: autoria.technician, usuario: salvador,
        datos: datosCorte(pedidoEntrega(pedido)), datosAnteriores: anteriorCorte ? datosCorte(pedidoEntrega(anteriorCorte)) : undefined, existente: anteriorCorte, entrada: c,
        cambiosPedido: existente ? huellaPedido(pedido) !== huellaPedido(existente) : undefined,
        produccion: Boolean(ajustesActuales.productionEnabled), preparar: async carpeta => {
          const { fichero, avisos } = await deps.plano!.preparar(pedidoEntrega(pedido, 'anual'), autoria.reviewer, carpeta);
          return { ficheros: fichero ? [fichero] : [], avisos };
        } }) : null;
      if (desdeBorrador && "respuesta" in desdeBorrador) return desdeBorrador.respuesta;
      if (desdeBorrador) {
        const conCorte: PedidoPuertasGuardado = { ...pedido, ...desdeBorrador.metadata };
        try {
          await desdeBorrador.escribir();
          if (conCorte.corteConfirmado && ajustesActuales.productionEnabled) {
            const regeneradoAhora = c.decisionCorte === "regenerar" || (!anteriorCorte?.corteConfirmado && !(estadoDwgPrevio?.activo && estadoDwgPrevio.borrador));
            if (regeneradoAhora) {
              conCorte.corteConfirmado = {
                ...conCorte.corteConfirmado,
                archivosEscritos: await registrarArchivosEscritos(planosDe(conCorte.corteConfirmado)),
              };
            } else if (!conCorte.corteConfirmado.archivosEscritos?.length) {
              const previos: RegistroArchivoEscrito[] = anteriorCorte?.corteConfirmado?.archivosEscritos?.length
                ? anteriorCorte.corteConfirmado.archivosEscritos
                : await leerEscritosBorrador(almacenEscritos, codigoCorte);
              const destino = planosDe(conCorte.corteConfirmado);
              const trasladados = previos.length
                ? previos.map((r) => {
                  const par = destino.find((p) => p.filename.toLowerCase() === r.filename.toLowerCase());
                  return par ? { ...r, plano: par.plano } : r;
                })
                : await registrarArchivosEscritos(destino);
              conCorte.corteConfirmado = { ...conCorte.corteConfirmado, archivosEscritos: trasladados };
            }
          }
          await deps.almacen.guardar(conCorte);
        } catch (error) { await desdeBorrador.deshacer(); throw error; }
        const avisos = [...desdeBorrador.avisos, ...await desdeBorrador.limpiar()];
        await borrarEscritosBorrador(almacenEscritos, codigoCorte);
        await deps.borradores?.borrarTrasRevision(orderCode);
        const confirmado = conCorte.corteConfirmado;
        const files = confirmado ? [{ type: "plano-puertas", filename: confirmado.filename, savedPath: confirmado.plano }] : [];
        return { status: 200, cuerpo: { ok: true, review: resumenBandeja(conCorte), overwritten: Boolean(existente), plano: { files, avisos } } };
      }
      await deps.almacen.guardar(pedido);
      await deps.borradores?.borrarTrasRevision(orderCode);
      // El plano sale ya al guardar, para revisarlo antes de aprobar (como el corte de toldos y remolques).
      const plano = await escribirPlano(pedido, "", false);
      return { status: 200, cuerpo: { ok: true, review: resumenBandeja(pedido), overwritten: Boolean(existente), plano } };
    } finally {
      ocupados.delete(orderCode);
    }
  }

  /**
   * Un único «Guardar» en pedidos existentes: guarda los cambios del registro sin pasar a revisión,
   * sin cambiar el estado ni el autor original y apuntando quién editó y cuándo.
   */
  async function guardarRegistroSinRevisar(orderCodeBruto: string, cuerpo: unknown): Promise<Respuesta> {
    const c = (cuerpo ?? {}) as { pedido?: unknown; usuario?: unknown; siExiste?: unknown };
    const usuario = typeof c.usuario === "string" ? c.usuario.trim() : "";
    if (!usuario || !deps.tecnicos.includes(usuario)) {
      throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de guardar.");
    }
    let enviado;
    try {
      enviado = leerPedidoPuertas(c.pedido);
    } catch (error) {
      throw new ErrorPedidoRemolques((error as Error).message);
    }
    const orderCode = codigoPedido(orderCodeBruto);
    if (codigoPedido(enviado.orderCode) !== orderCode) {
      throw new ErrorPedidoRemolques("El número del formulario debe coincidir con el del pedido guardado.");
    }
    const cabecera = validarCabeceraPuertas((c.pedido as { cabecera?: unknown }).cabecera ?? {}, ahora().slice(0, 10));
    const ocupado = ocupados.get(orderCode);
    if (ocupado === "generando") {
      return { status: 409, cuerpo: { error: "Se están generando los archivos de este pedido: espera a que terminen antes de volver a guardarlo." } };
    }
    if (ocupado === "guardando") return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    ocupados.set(orderCode, "guardando");
    let delegarNuevaEntrega = false;
    try {
      const existente = await deps.almacen.obtener(orderCode);
      if (!existente && c.siExiste === true) return { status: 204, cuerpo: null };
      if (!existente) throw new ErrorPedidoRemolques("No se encontró el pedido de puertas.", 404);
      const nuevas = existente.status === "PRODUCED" ? ofsSinGenerarPuertas(existente, enviado) : [];
      if (nuevas.length > 0) {
        delegarNuevaEntrega = true;
      } else {
        const entregas = existente.status === "PRODUCED" && !Array.isArray(existente.entregas)
          ? { entregas: entregasPedido(existente) } : {};
        const conCliente = cabecera.clienteRps || !existente.cabecera.clienteRps
          ? cabecera
          : { ...cabecera, clienteRps: existente.cabecera.clienteRps };
        const actualizado = apuntarEdicionPuertas({
          ...existente,
          ...entregas,
          numeroPedido: enviado.orderCode.trim(),
          cabecera: conCliente,
          largosRollo: enviado.largosRollo,
          elementos: enviado.elementos.map(({ id, input }) => ({ id, input })),
          summary: resumenPedido(enviado, conCliente, {
            technician: existente.summary.technician,
            reviewer: existente.summary.reviewer,
          }),
        }, usuario, ahora());
        await deps.almacen.guardar(actualizado);
        return { status: 200, cuerpo: { ok: true, review: resumenBandeja(actualizado), pedido: actualizado } };
      }
    } finally {
      ocupados.delete(orderCode);
    }
    if (delegarNuevaEntrega) {
      const res = await guardar({ pedido: c.pedido, savedBy: usuario, confirmOverwrite: true, confirmarEntradaEntrega: true });
      if (res.status === 200 && res.cuerpo && typeof res.cuerpo === "object") {
        return { status: 200, cuerpo: { ...(res.cuerpo as object), nuevaEntrega: true } };
      }
      return res;
    }
    return { status: 500, cuerpo: { error: "No se pudo guardar el pedido." } };
  }

  /** «Marcar como terminado» sin pedir motivo obligatorio (un clic con confirmación). */
  async function terminar(orderCodeBruto: string, cuerpo: unknown): Promise<Respuesta> {
    const c = (cuerpo ?? {}) as { usuario?: unknown; motivo?: unknown };
    const usuario = typeof c.usuario === "string" ? c.usuario.trim() : "";
    if (!usuario || !deps.tecnicos.includes(usuario)) {
      throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de continuar.");
    }
    const motivo = typeof c.motivo === "string" ? c.motivo.trim().slice(0, 200) : "";
    const codigo = codigoPedido(orderCodeBruto);
    if (ocupados.has(codigo)) return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    ocupados.set(codigo, "guardando");
    try {
      const pedido = await obtener(codigo);
      if (!isPendingGeneration(pedido.status)) {
        throw new ErrorPedidoRemolques("Solo puedes marcar como terminado un pedido pendiente.", 409);
      }
      const fecha = ahora();
      const actualizado: PedidoPuertasGuardado = {
        ...pedido,
        status: TERMINADO_SIN_GENERAR,
        updatedAt: fecha,
        updatedBy: usuario,
        terminadoSinGenerar: {
          usuario,
          fecha,
          ...(motivo ? { motivo } : {}),
          estadoAnterior: pedido.status,
        },
      };
      await deps.almacen.guardar(actualizado);
      return { status: 200, cuerpo: { ok: true, review: actualizado } };
    } finally {
      ocupados.delete(codigo);
    }
  }

  /** Vuelve a pendiente un pedido marcado como terminado sin generar. */
  async function reabrir(orderCodeBruto: string, cuerpo: unknown): Promise<Respuesta> {
    const c = (cuerpo ?? {}) as { usuario?: unknown };
    const usuario = typeof c.usuario === "string" ? c.usuario.trim() : "";
    if (!usuario || !deps.tecnicos.includes(usuario)) {
      throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de continuar.");
    }
    const codigo = codigoPedido(orderCodeBruto);
    if (ocupados.has(codigo)) return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    ocupados.set(codigo, "guardando");
    try {
      const pedido = await obtener(codigo);
      if (pedido.status !== TERMINADO_SIN_GENERAR) {
        throw new ErrorPedidoRemolques("Este pedido no está terminado sin generar.", 409);
      }
      const anterior = pedido.terminadoSinGenerar?.estadoAnterior;
      const sinCierre = { ...pedido };
      delete sinCierre.terminadoSinGenerar;
      const actualizado: PedidoPuertasGuardado = {
        ...sinCierre,
        status: anterior && isPendingGeneration(anterior) ? (anterior as PedidoPuertasGuardado["status"]) : "PENDING_REVIEW",
        updatedAt: ahora(),
        updatedBy: usuario,
      };
      await deps.almacen.guardar(actualizado);
      return { status: 200, cuerpo: { ok: true, review: actualizado } };
    } finally {
      ocupados.delete(codigo);
    }
  }

  /** Envía el registro JSON a la subcarpeta «papelera», conservando sus archivos de producción. */
  async function papelera(orderCodeBruto: string, cuerpo: unknown): Promise<Respuesta> {
    const c = (cuerpo ?? {}) as { usuario?: unknown; confirmacion?: unknown };
    const usuario = typeof c.usuario === "string" ? c.usuario.trim() : "";
    if (!usuario || !deps.tecnicos.includes(usuario)) {
      throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de continuar.");
    }
    const codigo = codigoPedido(orderCodeBruto);
    if (c.confirmacion !== codigo) {
      throw new ErrorPedidoRemolques("Escribe el código completo del pedido para enviarlo a la papelera.");
    }
    if (ocupados.has(codigo)) return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    ocupados.set(codigo, "guardando");
    try {
      await obtener(codigo);
      const carpeta = (await deps.carpetaPedidos?.())?.trim() ?? "";
      if (!carpeta) throw new ErrorPedidoRemolques("No se conoce la carpeta de pedidos de puertas.", 500);
      const ruta = ficheroPedido(carpeta, codigo);
      const fecha = ahora();
      const carpetaPapelera = path.join(carpeta, "papelera");
      await mkdir(carpetaPapelera, { recursive: true });
      const destino = await mkdtemp(path.join(carpetaPapelera, `${codigo}-${fecha.slice(0, 10)}-`));
      await writeFile(path.join(destino, "papelera.json"), `${JSON.stringify({ codigo, usuario, fecha }, null, 2)}\n`);
      await renombrarAtomico(ruta, path.join(destino, path.basename(ruta)));
      return { status: 200, cuerpo: { ok: true, destino } };
    } finally {
      ocupados.delete(codigo);
    }
  }

  /**
   * Flujo del DWG, fase 1 (plan del 24/10/2026): el plano del pedido tal como está en pantalla, en la carpeta de
   * borradores, para abrirlo en ZWCAD y perfilarlo. Si ya hay uno, no se pisa: se abre el que hay, salvo que el autor
   * pida generarlo de nuevo (`regenerar`). Devuelve el enlace `tgm-pedidos:` con su ruta de red.
   */
  async function borradorCorte(cuerpo: unknown): Promise<Respuesta> {
    const c = (cuerpo ?? {}) as {
      pedido?: unknown; orderCode?: unknown; savedBy?: unknown; regenerar?: unknown;
      avisarCorteDesactualizado?: unknown; abrirCorteIgual?: unknown; confirmarPerderCambiosDwg?: unknown;
    };
    const autor = typeof c.savedBy === "string" ? c.savedBy.trim() : "";
    if (!autor || !deps.tecnicos.includes(autor)) throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de abrir el corte.");
    const codigoExistente = typeof c.orderCode === 'string' ? codigoPedido(c.orderCode) : '';
    if (c.avisarCorteDesactualizado === true && c.regenerar !== true) {
      let enviado;
      try { enviado = leerPedidoPuertas(c.pedido); }
      catch (error) { throw new ErrorPedidoRemolques((error as Error).message); }
      const orderCode = codigoPedido(enviado.orderCode);
      const existente = await deps.almacen.obtener(orderCode);
      exigirAbierto(existente);
      const codigo = codigoCorteEditable(existente, orderCode);
      const estado = await flujo.estado(codigo);
      const confirmado = existente?.status === 'PRODUCED' ? undefined : existente?.corteConfirmado;
      const hayBorrador = estado.activo && estado.borrador;
      if (hayBorrador || confirmado) {
        const actual = existente ? pedidoEntrega({ ...existente, elementos: enviado.elementos, largosRollo: enviado.largosRollo }) : enviado;
        const huellaActual = datosCorte(actual);
        const desactualizado = estado.activo && estado.borrador && estado.datos
          ? estado.datos !== huellaActual
          : Boolean(existente?.corteNoRegenerado || (confirmado?.datos && confirmado.datos !== huellaActual));
        if (desactualizado && c.abrirCorteIgual !== true) {
          return { status: 409, cuerpo: { corteDesactualizado: true } };
        }
        return flujo.borrador({
          orderCode: codigo,
          revisado: confirmado?.plano,
          preparar: async () => { throw new ErrorPedidoRemolques("El plano se ha movido. Vuelve a abrir el corte.", 409); },
        });
      }
    }
    if (codigoExistente && c.regenerar !== true) {
      const pedido = await deps.almacen.obtener(codigoExistente);
      exigirAbierto(pedido);
      const revisado = pedido?.status === 'PRODUCED' ? undefined : pedido?.corteConfirmado;
      const codigo = codigoCorteEditable(pedido, codigoExistente);
      const estado = await flujo.estado(codigo);
      if (pedido?.status !== 'PRODUCED' && (revisado || (estado.activo && estado.borrador))) return flujo.borrador({ orderCode: codigo, revisado: revisado?.plano,
        preparar: async () => ({ fichero: null, avisos: [] }) });
    }
    let enviado;
    try {
      enviado = leerPedidoPuertas(c.pedido);
    } catch (error) {
      throw new ErrorPedidoRemolques((error as Error).message);
    }
    const orderCode = codigoPedido(enviado.orderCode);
    exigirOfsPuertas(enviado);
    const errores = generarCortePuertas(enviado).avisos.filter((aviso) => aviso.nivel === "error");
    if (errores.length) {
      throw new ErrorPedidoRemolques(`Antes de abrir el corte, resuelve las comprobaciones: ${errores.slice(0, 3).map((aviso) => aviso.texto).join(" · ")}${errores.length > 3 ? ` (y ${errores.length - 3} más)` : ""}.`);
    }
    if (!deps.plano) throw new ErrorPedidoRemolques("El plano de puertas no está disponible en este servidor.", 404);
    if (ocupados.has(orderCode)) return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    ocupados.set(orderCode, "guardando");
    try {
      const cabecera = validarCabeceraPuertas((c.pedido as { cabecera?: unknown }).cabecera ?? {}, ahora().slice(0, 10));
      const existente = await deps.almacen.obtener(orderCode);
      exigirAbierto(existente);
      const ajustesActuales = await deps.ajustes();
      const borrador = await numerarEntrega(abrirEntrega({ ...enviado, orderCode, status: 'PENDING_REVIEW', cabecera, summary: { customer: cabecera.cliente || cabecera.clienteRps?.nombre || "", technician: autor,
        orderDate: cabecera.fecha } } as unknown as PedidoPuertasGuardado, existente), ajustesActuales);
      const confirmado = borrador.corteConfirmado;
      const codigoBorrador = codigoAnual(borrador);
      if (deps.avisarCambiosManualesDwg && c.regenerar === true && c.confirmarPerderCambiosDwg !== true) {
        const borradoresExistentes = await listarBorradoresCad(ajustesActuales.corteBorradoresDirectory, codigoBorrador);
        const escritosBorrador = await leerEscritosBorrador(almacenEscritos, codigoBorrador);
        const manuales = await detectarCambiosManualesDwg({
          corteConfirmado: existente?.status === 'PRODUCED' ? null : confirmado,
          borradores: borradoresExistentes.map((b) => ({ filename: b.filename, ruta: b.ruta })),
          escritosBorrador,
        });
        if (manuales.modificadoAMano) {
          return {
            status: 409,
            cuerpo: { needsManualDwgConfirmation: true, archivosModificados: manuales.archivosModificados, error: MENSAJE_CAMBIOS_A_MANO },
          };
        }
      }
      const resultado = await flujo.borrador({ orderCode: codigoBorrador, regenerar: c.regenerar === true, revisado: confirmado?.plano, datos: datosCorte(pedidoEntrega(borrador)), datosRevisado: confirmado?.datos,
        preparar: (carpeta) => deps.plano!.preparar(pedidoEntrega(borrador, 'anual'), "", carpeta) });
      if (resultado.status === 200 && (resultado.cuerpo as { existente?: boolean })?.existente === false && ajustesActuales.corteBorradoresDirectory) {
        const escritosAhora = await listarBorradoresCad(ajustesActuales.corteBorradoresDirectory, codigoBorrador);
        await guardarEscritosBorrador(almacenEscritos, codigoBorrador, escritosAhora.map((f) => ({ filename: f.filename, plano: f.ruta })), ahora());
      }
      return resultado;
    } finally {
      ocupados.delete(orderCode);
    }
  }

  /** «Guardar plano para revisar» de la ficha: el plano de un pedido ya guardado, sin tocar el pedido. */
  async function planoRevision(orderCodeBruto: string, cuerpo?: unknown): Promise<Respuesta> {
    const orderCode = codigoPedido(orderCodeBruto);
    if (ocupados.has(orderCode)) return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    if (!deps.plano) throw new ErrorPedidoRemolques("El plano de puertas no está disponible en este servidor.", 404);
    const pedido = await obtener(orderCode);
    if (pedido.corteConfirmado) {
      throw new ErrorPedidoRemolques("Este pedido tiene el corte confirmado: su plano es el DWG revisado y se cambia en ZWCAD, la web no lo vuelve a hacer.", 409);
    }
    const confirmar = (cuerpo as { confirmOverwrite?: unknown } | null)?.confirmOverwrite === true;
    const plano = await escribirPlano(pedido, pedido.status === "PRODUCED" ? pedido.reviewedBy : "", confirmar);
    if (plano?.existentes?.length) {
      return { status: 409, cuerpo: { needsConfirmation: true, existing: plano.existentes, error: "El plano de este pedido ya está en su carpeta." } };
    }
    return { status: 200, cuerpo: { ok: true, plano } };
  }

  /**
   * «Generar archivos»: con todo aprobado en CoordinaOT, el plano definitivo (con quién lo revisó en el
   * cajetín) y el pedido pasa a Generados. El de revisión ya está en la carpeta: se pregunta antes de sustituirlo.
   */
  async function generar(orderCodeBruto: string, cuerpo: unknown): Promise<Respuesta> {
    const orderCode = codigoPedido(orderCodeBruto);
    const ocupado = ocupados.get(orderCode);
    if (ocupado === "generando") return { status: 409, cuerpo: { error: "Ya se están generando los archivos de este pedido." } };
    if (ocupado === "guardando") return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    ocupados.set(orderCode, "generando");
    try {
      const confirmar = (cuerpo as { confirmOverwrite?: unknown } | null)?.confirmOverwrite === true;
      if (!(await deps.ajustes()).productionEnabled) {
        throw new ErrorPedidoRemolques("La generación de archivos está desactivada en Configuración: no se ha generado nada.", 403);
      }
      if (!deps.plano) throw new ErrorPedidoRemolques("El plano de puertas no está disponible en este servidor.", 404);
      let pedido = await obtener(orderCode);
      exigirAbierto(pedido);
      if (pedido.status === 'PRODUCED') return { status: 200, cuerpo: { ok: true, unchanged: true, review: resumenBandeja(pedido), saved: pedido.production?.files ?? [] } };
      const destinoEntrega = await aplicarDestino(pedido, await deps.ajustes(), cuerpo);
      if (destinoEntrega.respuesta) return destinoEntrega.respuesta;
      if (necesitaPrepararDestino(pedido, destinoEntrega.pedido)) return { status: 409, cuerpo: { needsPrepararEntrega: true } };
      pedido = destinoEntrega.pedido;
      const decision = generateFilesDecision(pedido.status);
      if (decision.action === "unchanged") {
        return { status: 200, cuerpo: { ok: true, unchanged: true, review: resumenBandeja(pedido), saved: pedido.production?.files ?? [] } };
      }
      if (decision.action === "refuse") throw new ErrorPedidoRemolques(decision.error, decision.statusCode);
      const actual = pedidoEntrega(pedido);
      if (!actual.elementos.length) throw new ErrorPedidoRemolques('No hay OF nuevas o cambiadas para esta entrega.', 409);
      exigirOfsPuertas(actual);
      if (pedido.corteSimulado) throw new ErrorPedidoRemolques('El corte se calculó en simulación: regenera el corte para escribir el plano antes de generar archivos.', 409);
      const aprobacion = elementosAprobacion(actual);
      const estado = aprobacionToldos(await deps.coordina.statusOf(uniqueOfs(aprobacion), { fresh: true }));
      const bloqueo = generationBlock(aprobacion, estado, nombresElementosPuertas(pedido));
      if (bloqueo) throw new ErrorPedidoRemolques(bloqueo, estado.disponible ? 409 : 503);
      const revisor = approvalReviewers(aprobacion, estado, deps.tecnicos);
      const materiales = materialesPuertas(generarCortePuertas({ ...actual, summary: undefined }).resultados);
      const salida = await comprobarCorteNoRegenerado(flujo, pedido, (cuerpo ?? {}) as { aceptarCorteNoRegenerado?: unknown },
        (cuerpo as { savedBy?: string } | null)?.savedBy || pedido.updatedBy || pedido.summary.technician);
      if ('respuesta' in salida) return salida.respuesta;
      Object.assign(pedido, salida.pedido);
      // Con el corte confirmado, el plano es el DWG revisado: no se rehace (perdería los cambios hechos en ZWCAD).
      const confirmado = pedido.corteConfirmado;
      if (confirmado) {
        const entrada = (cuerpo ?? {}) as { aceptarHuellaCorte?: string; savedBy?: string };
        const aceptado = await flujo.aceptarActual(confirmado, entrada.aceptarHuellaCorte, entrada.savedBy || pedido.updatedBy || pedido.summary.technician, Boolean(pedido.corteNoRegenerado));
        if (aceptado.respuesta) return aceptado.respuesta;
        pedido.corteConfirmado = aceptado.corteConfirmado;
        pedido.corteNoRegenerado = false;
      }
      const plano: { files: FicheroPlanoPuertas[]; avisos: string[]; existentes?: string[] } | null = confirmado
        ? (await existeFichero(confirmado.plano)
          ? { files: [{ type: "plano-puertas", filename: confirmado.filename, savedPath: confirmado.plano }], avisos: [] }
          : { files: [], avisos: [`No está el plano revisado ${confirmado.filename} en su carpeta: no se ha generado nada.`] })
        : await escribirPlano(pedido, revisor, confirmar);
      if (plano?.existentes?.length) {
        return { status: 409, cuerpo: { needsConfirmation: true, existing: plano.existentes,
          error: "El plano de revisión de este pedido ya está en su carpeta: se sustituye por el definitivo, con el revisor." } };
      }
      if (!plano?.files.length) {
        throw new ErrorPedidoRemolques(plano?.avisos.at(-1) ?? "No se pudo escribir el plano: no se ha generado nada.", 500);
      }
      let generado = marcarPedidoGenerado(pedido, { revisor, ficheros: plano.files, ahora: ahora() });
      const usuario = (cuerpo as { savedBy?: string } | null)?.savedBy;
      if (usuario && deps.tecnicos.includes(usuario) && generado.production) generado.production.createdBy = usuario;
      if (deps.presentacionesPdf) {
        const destino = await destinoPresentaciones(generado, confirmar ? 'sustituir' : undefined);
        if ('respuesta' in destino) return destino.respuesta;
        if (generado.production) generado.production.files.push(...await ficherosPdf(generado, destino));
        generado.presentacionesPdf = { numero: destino.numero, ruta: destino.ruta, fecha: ahora() };
        generado = cerrarEntrega(generado, materiales);
        const fuente = pedido.corteConfirmado ?? { filename: plano.files[0].filename, plano: plano.files[0].savedPath, huella: '', por: usuario || pedido.createdBy, fecha: ahora() };
        await guardarPdf({ ...generado, entregaActual: pedido.entregaActual, ofsSeleccionadas: ofsEntrega(pedido) } as PedidoPuertasGuardado, (await flujo.corteDelDwg(fuente)).plano, destino, false, generado);
      } else {
        generado = cerrarEntrega(generado, materiales);
      }
      try {
        await deps.almacen.guardar(generado);
      } catch (error) {
        console.error(`Pedido ${orderCode}: el plano está escrito pero no se pudo guardar el estado generado:`, error);
        throw new ErrorPedidoRemolques("El plano ya está en su carpeta, pero no se pudo apuntar el pedido como generado. Avisa a informática antes de volver a generarlo.", 500);
      }
      return { status: 200, cuerpo: { ok: true, review: resumenBandeja(generado), saved: generado.production?.files, avisos: plano.avisos } };
    } finally {
      ocupados.delete(orderCode);
    }
  }

  /** El corte como saldría (piezas, rollos y avisos), para verlo: sin archivos ni nada escrito. */
  const ofStock = async () => (await deps.ofStockSacos?.())?.of || undefined;

  async function corte(orderCode: string) {
    const pedido = await obtener(orderCode);
    const entrega = { ...pedidoEntrega(pedido), summary: undefined }, ofStockSacos = await ofStock();
    const calculado = generarCortePuertas(entrega, { ofStockSacos });
    const { resultados, cortes, avisos } = calculado;
    // Iván, 26/11/2026: el recuadro CORTE del plano que escribiría la web, con sus cotas, como el panel del formulario.
    const s = pedido.summary;
    const cortesPlano = cortesDelDxf(escribirPlanoPuertas({ pedido: entrega, calculado, ofStockSacos,
      cabecera: { cliente: s.customer, tecnico: s.technician, revisor: "", fecha: s.orderDate } }));
    return { resultados, cortes, avisos, sinOf: puertasSinOf(pedido), cortesPlano };
  }

  /** Fase 3: con el corte confirmado, el DXF del bot sale del DWG revisado tal como está ahora. */
  const corteDelDwg = (pedido: PedidoPuertasGuardado) => flujo.corteDelDwg(pedido.corteConfirmado!);

  /** Un solo DXF por pedido, con las opciones de saco y de restos dentro (el técnico de la máquina elige). */
  async function prepararDxf(pedido: PedidoPuertasGuardado): Promise<{ filename: string; contents: Uint8Array }[]> {
    pedido = pedidoEntrega(pedido, true);
    exigirOfsPuertas(pedido);
    if (pedido.corteConfirmado) return [{ filename: `${pedido.orderCode}.dxf`, contents: Buffer.from(colorOpcionesDxf((await corteDelDwg(pedido)).dxf), "latin1") }];
    const { archivo } = generarCortePuertas({ ...pedido, summary: undefined }, { ofStockSacos: await ofStock() });
    if (!archivo) throw new ErrorPedidoRemolques("Este pedido no tiene corte disponible: revisa las comprobaciones de las puertas.", 409);
    return [{ filename: `${archivo.nombre}.dxf`, contents: Buffer.from(archivo.dxf, "latin1") }];
  }

  async function descargarCorte(orderCode: string) {
    return (await prepararDxf(await obtener(orderCode)))[0];
  }

  async function enviarCorte(orderCodeBruto: string, cuerpo: unknown, prepararSolo = false, bloqueado = false): Promise<Respuesta> {
    const orderCode = codigoPedido(orderCodeBruto);
    if (!bloqueado && ocupados.has(orderCode)) return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    ocupados.set(orderCode, "generando");
    try {
      const c = (cuerpo ?? {}) as { usuario?: unknown; destino?: unknown; confirmBot?: unknown; confirmOverwrite?: unknown; aceptarCambioCorte?: unknown; aceptarCorteNoRegenerado?: unknown; pdfModo?: unknown; sinPdf?: unknown; tecnicoDestino?: string };
      const usuario = typeof c.usuario === "string" ? c.usuario.trim() : "";
      if (!deps.tecnicos.includes(usuario)) throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de mandar o guardar el corte.");
      const pedido = await obtener(orderCode);
      exigirAbierto(pedido);
      exigirOfsPuertas(pedido);
      const salida = await comprobarCorteNoRegenerado(flujo, pedido, c, usuario);
      if ('respuesta' in salida) return salida.respuesta;
      Object.assign(pedido, salida.pedido);
      // Si el corte del DWG ya no es el que se confirmó (y revisó), se pregunta antes de mandarlo.
      const original = c.destino === 'maquina' && ultimoEnvioCorte(pedido);
      let nota = original ? 'Reenvío del DXF original del último envío registrado.' : salida.nota;
      let dwg: Awaited<ReturnType<typeof corteDelDwg>> | null = null;
      if (pedido.corteConfirmado && !original) {
        // Pasado a revisión en CoordinaOT y aprobado otra vez después del cambio: sale sin preguntar.
        const ofs = uniqueOfs(elementosAprobacion(pedidoEntrega(pedido)));
        const aprobadoEn = aprobacionDeTodas(await deps.coordina.statusOf(ofs, { fresh: true }), ofs);
        const comprobado = await flujo.antesDeMandar(pedido.corteConfirmado, c.aceptarCambioCorte === true, usuario, aprobadoEn);
        if ("respuesta" in comprobado) return comprobado.respuesta;
        dwg = comprobado.dwg;
        nota = [nota, comprobado.nota].filter(Boolean).join(' ');
      }
      // Fase 4: al mandar al bot, las presentaciones del DWG revisado en PDF, en planteamientos como AR…-10.pdf (Iván,
      // 24/10/2026). Se mira antes de mandar nada: si ya hay uno que no hizo la web, se pregunta si es otra parte del pedido.
      let pdf: { ruta: string; numero: number } | null = null;
      // Al volver a mandar solo el corte, el PDF no se toca (Iván, 26/10/2026).
      if (c.destino === "bot" && dwg && deps.presentacionesPdf && c.sinPdf !== true) {
        const destino = await destinoPresentaciones(pedido, c.pdfModo);
        if ("respuesta" in destino) return destino.respuesta;
        pdf = destino;
      }
      const respuesta = await enviarCorteCompartido({ nota, pedido, order: { orderCode: codigoEntrega(pedido), technician: pedido.summary.technician }, settings: await deps.ajustes(),
        usuario, destino: c.destino, tecnicoDestino: c.tecnicoDestino, prepararSolo, confirmBot: c.confirmBot === true, confirmOverwrite: c.confirmOverwrite === true,
        elementos: elementosAprobacion(pedidoEntrega(pedido)), coordina: deps.coordina, nombres: nombresElementosPuertas(pedido),
        comprobarCorte: () => {}, preparar: () => dwg ? [{ filename: `${codigoEntrega(pedido)}.dxf`, contents: Buffer.from(colorOpcionesDxf(dwg.dxf), "latin1") }] : prepararDxf(pedido),
        obtenerActual: () => obtener(orderCode), guardarRegistro: (actualizado: PedidoPuertasGuardado) => deps.almacen.guardar(actualizado), ahora: reloj });
      if (prepararSolo) return respuesta;
      // Con el corte del DWG confirmado, mandarlo al bot cierra el pedido: queda generado, sin «Generar archivos», que ya
      // no escribía nada (Iván, 26/10/2026: «si al mandar corte a bot ya crea el PDF, ¿para qué sirve después generar?»).
      if (respuesta.status === 200 && c.sinPdf !== true && c.destino === "bot" && pedido.corteConfirmado && pedido.status !== "PRODUCED") {
        const aprobacion = elementosAprobacion(pedido);
        const revisor = approvalReviewers(aprobacion, aprobacionToldos(await deps.coordina.statusOf(uniqueOfs(aprobacion))), deps.tecnicos);
        const confirmado = pedido.corteConfirmado;
        const actualizado = marcarPedidoGenerado(await obtener(orderCode), { revisor, ahora: ahora(),
          ficheros: [{ type: "plano-puertas", filename: confirmado.filename, savedPath: confirmado.plano }] });
        if (actualizado.production) actualizado.production.createdBy = usuario;
        if (actualizado.production && pdf) actualizado.production.files.push(...await ficherosPdf(actualizado, pdf));
        if (pdf) actualizado.presentacionesPdf = { numero: pdf.numero, ruta: pdf.ruta, fecha: ahora() };
        await deps.almacen.guardar(cerrarEntrega(actualizado, materialesPuertas(generarCortePuertas({ ...pedidoEntrega(pedido), summary: undefined }).resultados)));
      }
      if (respuesta.status !== 200 || !pdf || !dwg) return respuesta;
      // El corte ya está en el bot: un fallo del PDF solo se avisa.
      try {
        const hecho = await guardarPdf(await obtener(orderCode), dwg.plano, pdf);
        const avisos = [...((respuesta.cuerpo as { avisos?: string[] }).avisos ?? []), ...hecho.avisos];
        return { status: 200, cuerpo: { ...(respuesta.cuerpo as object), presentaciones: hecho.presentaciones, ...(avisos.length ? { avisos } : {}) } };
      } catch (error) {
        registrar(`Pedido ${orderCode}: el corte salió al bot, pero no se pudo guardar el PDF de las presentaciones: ${(error as Error).stack ?? (error as Error).message}`);
        return { status: 200, cuerpo: { ...(respuesta.cuerpo as object), avisos: [`El corte ya está en el bot, pero no se pudo guardar el PDF de las presentaciones: ${(error as Error).message}`] } };
      }
    } finally {
      if (!bloqueado) ocupados.delete(orderCode);
    }
  }

  /** Escribe el PDF de las presentaciones del DWG y lo apunta en el pedido. Avisa si el DWG lleva algo que no sabe dibujar. */
  async function ficherosPdf(pedido: PedidoPuertasGuardado, pdf: { ruta: string }) {
    const destinos = [pdf.ruta];
    const oficina = (await deps.ajustes()).remolquesOficinaTecnicaDirectory;
    if (oficina && pedido.entregaActual) destinos.push(path.join(oficina.replaceAll('{YYYY}', String(anioPedido(pedido))), `${codigoAnual(pedido)}.pdf`));
    return destinos.map(savedPath => ({ type: 'pdf' as const, filename: path.basename(savedPath), savedPath }));
  }

  async function guardarPdf(pedido: PedidoPuertasGuardado, plano: string, pdf: { ruta: string; numero: number }, guardarEstado = true, datosAdjuntos = pedido) {
    const aprobacion = elementosAprobacion(pedidoEntrega(pedido));
    const revisor = approvalReviewers(aprobacion, aprobacionToldos(await deps.coordina.statusOf(uniqueOfs(aprobacion))), deps.tecnicos);
    const contenido = await adjuntarPedido(await deps.presentacionesPdf!(htmlPresentaciones(conRevisor(plano, revisor), codigoEntrega(pedido))), datosAdjuntos, 'puertas');
    await mkdir(path.dirname(pdf.ruta), { recursive: true });
    await writeFileAtomic(pdf.ruta, contenido);
    const oficina = (await deps.ajustes()).remolquesOficinaTecnicaDirectory;
    if (oficina && pedido.entregaActual) {
      const rutaAnual = path.join(oficina.replaceAll('{YYYY}', String(anioPedido(pedido))), `${codigoAnual(pedido)}.pdf`);
      await mkdir(path.dirname(rutaAnual), { recursive: true });
      await writeFileAtomic(rutaAnual, contenido);
    }
    if (guardarEstado) await deps.almacen.guardar({ ...(await obtener(pedido.orderCode)), presentacionesPdf: { numero: pdf.numero, ruta: pdf.ruta, fecha: ahora() } });
    // Si el DWG lleva algo que el PDF no sabe dibujar, se dice (Iván, 26/10/2026: «que el PDF lleve todo lo del DWG»).
    const faltan = Object.entries(sinDibujarEnPdf(plano)).map(([tipo, cuantas]) => `${cuantas} ${tipo}`);
    if (faltan.length) registrar(`Pedido ${pedido.orderCode}: el PDF de las presentaciones no lleva ${faltan.join(', ')} del DWG.`);
    return { presentaciones: { filename: path.basename(pdf.ruta), ruta: pdf.ruta },
      avisos: faltan.length ? [`El PDF de las presentaciones no lleva algunas cosas del DWG (${faltan.join(', ')}): revísalo con el DWG.`] : [] };
  }

  /**
   * «Rehacer el PDF» (Iván, 26/10/2026): solo el PDF de las presentaciones, del DWG tal como esté ahora, sin mandar nada al
   * bot. Va al mismo número que ya tenía el pedido.
   */
  async function rehacerPdf(orderCodeBruto: string, cuerpo: unknown): Promise<Respuesta> {
    const orderCode = codigoPedido(orderCodeBruto);
    if (ocupados.has(orderCode)) return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    ocupados.set(orderCode, "generando");
    try {
      const c = (cuerpo ?? {}) as { usuario?: unknown; pdfModo?: unknown };
      const usuario = typeof c.usuario === "string" ? c.usuario.trim() : "";
      if (!deps.tecnicos.includes(usuario)) throw new ErrorPedidoRemolques("Elige quién eres en «Soy» antes de rehacer el PDF.");
      if (!deps.presentacionesPdf) throw new ErrorPedidoRemolques("Este servidor no puede hacer el PDF de las presentaciones.", 404);
      const pedido = await obtener(orderCode);
      if (!pedido.corteConfirmado) throw new ErrorPedidoRemolques("El PDF sale del DWG del corte y este pedido no tiene el corte del DWG confirmado.", 409);
      const destino = await destinoPresentaciones(pedido, c.pdfModo);
      if ("respuesta" in destino) return destino.respuesta;
      const hecho = await guardarPdf(pedido, (await corteDelDwg(pedido)).plano, destino);
      return { status: 200, cuerpo: { ok: true, presentaciones: hecho.presentaciones, ...(hecho.avisos.length ? { avisos: hecho.avisos } : {}) } };
    } finally {
      ocupados.delete(orderCode);
    }
  }

  /**
   * Dónde va el PDF de las presentaciones: el número que ya usó este pedido (lo mismo rehecho sustituye) o el -10; si ese ya
   * existe y no es suyo, se pregunta: sustituirlo o pasar al siguiente libre (otra parte del pedido).
   */
  async function destinoPresentaciones(pedido: PedidoPuertasGuardado, modo: unknown): Promise<{ ruta: string; numero: number } | { respuesta: Respuesta }> {
    const carpeta = (await deps.ajustes()).remolquesPlanteamientosDirectory?.trim();
    if (!carpeta) {
      throw new ErrorPedidoRemolques("Falta la carpeta de planteamientos de remolques en Configuración: allí va el PDF de las presentaciones (AR…-10.pdf). No se ha mandado nada.", 409);
    }
    const base = carpeta.replaceAll("{YYYY}", String(anioDelPlanteamiento(pedido.numeroPedido, pedido.summary.orderDate)));
    if (pedido.entregaActual) {
      const ruta = path.join(base, `${codigoEntrega(pedido)}.pdf`);
      // Al corregir una entrega se pierde el apunte del PDF, pero el de esa misma entrega es suyo: se rehace (AR2605256).
      const deLaEntrega = pedido.entregas?.some((e) => e.numero === pedido.entregaActual && e.archivos?.some((f: { savedPath?: string }) => f.savedPath === ruta));
      if (pedido.presentacionesPdf?.ruta !== ruta && !deLaEntrega && modo !== 'sustituir' && await existeFichero(ruta)) return { respuesta: {
        status: 409, cuerpo: { needsConfirmation: true, motivo: 'pdf', existing: [path.basename(ruta)],
          error: 'Ya hay un PDF de esta entrega que no está apuntado en el pedido. Comprueba si se puede sustituir.' } } };
      return { ruta, numero: numeroEntrega(pedido) };
    }
    const codigo = normalizarNumeroPedido(pedido.numeroPedido) || pedido.orderCode;
    const ruta = (n: number) => path.join(base, `${codigo}-${n}.pdf`);
    const suyo = pedido.presentacionesPdf?.numero;
    if (suyo != null) return { ruta: ruta(suyo), numero: suyo };
    if (!(await existeFichero(ruta(10)))) return { ruta: ruta(10), numero: 10 };
    let siguiente = 11;
    while (await existeFichero(ruta(siguiente))) siguiente += 1;
    if (modo === "siguiente") return { ruta: ruta(siguiente), numero: siguiente };
    if (modo === "sustituir") return { ruta: ruta(10), numero: 10 };
    return { respuesta: { status: 409, cuerpo: { pdfExiste: true, existente: path.basename(ruta(10)), siguiente: path.basename(ruta(siguiente)),
      error: `Ya hay ${path.basename(ruta(10))} de este pedido. Si es de otra parte del pedido, las presentaciones irán en ${path.basename(ruta(siguiente))}; si es lo mismo, se sustituye.` } } };
  }


  /** PDF independiente o preparación de la entrega completa: todavía no se publica ningún archivo. */
  async function prepararPdfProduccion(codigo: string, entrada: Record<string, unknown>): Promise<Respuesta> {
    const usuario = typeof entrada.savedBy === 'string' ? entrada.savedBy.trim() : '';
    if (!deps.tecnicos.includes(usuario)) throw new ErrorPedidoRemolques('Elige quién eres en «Soy» antes de generar el PDF.');
    if (!(await deps.ajustes()).productionEnabled) throw new ErrorPedidoRemolques('La generación de archivos está desactivada.', 403);
    if (!deps.presentacionesPdf || !deps.plano) throw new ErrorPedidoRemolques('El PDF de las presentaciones no está disponible.', 404);
    let pedido = await obtener(codigo);
    exigirAbierto(pedido);
    if (pedido.status !== 'PRODUCED') {
      const elegido = await aplicarDestino(pedido, await deps.ajustes(), entrada);
      if (elegido.respuesta) return elegido.respuesta;
      if (necesitaPrepararDestino(pedido, elegido.pedido)) return { status: 409, cuerpo: { needsPrepararEntrega: true } };
      pedido = elegido.pedido;
    }
    if (pedido.corteSimulado) throw new ErrorPedidoRemolques('El corte se calculó en simulación: regenera el corte antes de continuar.', 409);
    const actual = pedidoEntrega(pedido, true);
    exigirOfsPuertas(actual);
    const aprobacion = elementosAprobacion(actual);
    const estado = aprobacionToldos(await deps.coordina.statusOf(uniqueOfs(aprobacion), { fresh: true }));
    const bloqueo = generationBlock(aprobacion, estado, nombresElementosPuertas(pedido));
    if (bloqueo) throw new ErrorPedidoRemolques(bloqueo, estado.disponible ? 409 : 503);
    const salida = await comprobarCorteNoRegenerado(flujo, pedido, entrada, usuario);
    if ('respuesta' in salida) return salida.respuesta;
    pedido = salida.pedido;
    if (pedido.corteConfirmado) {
      const aceptado = await flujo.aceptarActual(pedido.corteConfirmado, entrada.aceptarHuellaCorte as string | undefined, usuario, Boolean(pedido.corteNoRegenerado));
      if (aceptado.respuesta) return aceptado.respuesta;
      pedido.corteConfirmado = aceptado.corteConfirmado;
    }
    const revisor = approvalReviewers(aprobacion, estado, deps.tecnicos);
    const pdf = await destinoPresentaciones(pedido, entrada.pdfModo ?? (entrada.confirmOverwrite ? 'sustituir' : undefined));
    if ('respuesta' in pdf) return pdf.respuesta;
    const destinos = await ficherosPdf(pedido, pdf);
    const existentes = [];
    for (const fichero of destinos) if (await existeFichero(fichero.savedPath)) existentes.push(fichero.filename);
    if (existentes.length && entrada.confirmOverwrite !== true) return { status: 409, cuerpo: { needsConfirmation: true, motivo: 'pdf', existing: existentes,
      error: 'Ya hay PDF de esta entrega. Comprueba las copias de planteamientos y de la carpeta del año antes de sustituirlas.' } };
    let plano: string;
    if (pedido.corteConfirmado) plano = (await corteDelDwg(pedido)).plano;
    else {
      const preparado = await deps.plano.preparar(pedidoEntrega(pedido, 'anual'), revisor);
      if (!preparado.fichero || !deps.plano.leerContenido) throw new ErrorPedidoRemolques('No se puede leer el plano para el PDF.', 409);
      plano = await deps.plano.leerContenido(preparado.fichero);
    }
    const generado = cerrarEntrega(marcarPedidoGenerado(pedido, { revisor, ahora: ahora(), ficheros: [] }),
      materialesPuertas(generarCortePuertas({ ...actual, summary: undefined }).resultados));
    generado.production!.files.push(...await ficherosPdf(pedido, pdf));
    generado.presentacionesPdf = { numero: pdf.numero, ruta: pdf.ruta, fecha: ahora() };
    if (generado.production) generado.production.createdBy = usuario;
    return { status: 200, cuerpo: { ok: true }, ejecutar: async () => {
      const hecho = await guardarPdf(pedido, plano, pdf, false, entrada.soloPdf ? { ...pedido, production: generado.production, presentacionesPdf: generado.presentacionesPdf } : generado);
      await deps.almacen.guardar({ ...pedido, production: generado.production, presentacionesPdf: generado.presentacionesPdf });
      return { status: 200, cuerpo: { ok: true, ...hecho } };
    }, finalizar: async () => {
      const actual = await obtener(codigo);
      await deps.almacen.guardar({ ...generado, enviosCorte: actual.enviosCorte });
    } };
  }

  async function pdfPedido(orderCode: string, cuerpo: unknown): Promise<Respuesta> {
    const codigo = codigoPedido(orderCode);
    if (ocupados.has(codigo)) return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    ocupados.set(codigo, 'generando');
    try {
      const plan = await prepararPdfProduccion(codigo, { ...(cuerpo ?? {}) as Record<string, unknown>, soloPdf: true });
      if (plan.status !== 200) return plan;
      return await plan.ejecutar!();
    } finally { ocupados.delete(codigo); }
  }

  // Los tramos de una puerta Araujo pueden llevar su propia OF dentro de la entrega.
  function ofsStockPuertas(actual: PedidoPuertasGuardado) {
    return uniqueOfs([...elementosAprobacion(actual),
      ...actual.elementos.flatMap(e => (e.input.araujo?.tramos ?? []).map(t => ({ letter: '', of: t.of ?? '' })))]);
  }

  async function propuestaStockLona(orderCode: string) {
    const actual = pedidoEntrega(await obtener(orderCode));
    const ofs = ofsStockPuertas(actual);
    const corte = generarCortePuertas({ ...actual, summary: undefined });
    return { ofs, lonas: necesidadesLona(lineasLonaPuertas(corte, ofs)), porElegir: lonasPorElegirPuertas(corte, ofs) };
  }

  /** El material del stock, corregido a mano con el pedido ya pasado, vuelve a CoordinaOT. */
  async function actualizarStockLona(orderCode: string, cuerpo: unknown): Promise<Respuesta> {
    if (!deps.stockLona) return { status: 503, cuerpo: { error: 'La comprobación del stock de lona no está disponible.' } };
    const entrada = (cuerpo ?? {}) as Record<string, unknown>;
    const codigo = codigoPedido(orderCode);
    const pedido = await obtener(codigo);
    const actual = pedidoEntrega(pedido);
    const ofsStock = ofsStockPuertas(actual);
    return comprobarDeNuevo({
      ...deps.stockLona, pedido: codigo, entrega: entregaStockLona(pedido), cliente: pedido.summary.customer, ofs: ofsStock,
      consultadoPor: typeof entrada.savedBy === 'string' ? entrada.savedBy : null,
      lineas: async () => lineasLonaPuertas(generarCortePuertas({ ...actual, summary: undefined }, { ofStockSacos: await ofStock() }), ofsStock),
      lonasAprobadas: entrada.lonasAprobadas,
    });
  }

  async function produccion(orderCode: string, cuerpo: unknown): Promise<Respuesta> {
    const codigo = codigoPedido(orderCode);
    if (ocupados.has(codigo)) return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    ocupados.set(codigo, 'generando');
    try {
      const entrada = (cuerpo ?? {}) as Record<string, unknown>;
      const pedido = await obtener(codigo);
      exigirAbierto(pedido);
      if (pedido.status === 'PRODUCED') return { status: 200, cuerpo: { ok: true, unchanged: true, mensaje: 'Este pedido ya está en producción.' } };
      const actual = pedidoEntrega(pedido);
      const aprobacion = elementosAprobacion(actual);
      const ofs = uniqueOfs(aprobacion);
      const ofsStock = ofsStockPuertas(actual);
      const revisor = approvalReviewers(aprobacion, aprobacionToldos(await deps.coordina.statusOf(ofs, { fresh: true })), deps.tecnicos);
      return await pasarAProduccionConStock([
        { nombre: 'PDF', preparar: () => prepararPdfProduccion(codigo, { ...entrada, confirmOverwrite: entrada.confirmPdfOverwrite === true }) },
        { nombre: 'Plano', preparar: () => prepararPlanoProduccion({ confirmado: pedido.corteConfirmado, confirmOverwrite: entrada.confirmPlanoOverwrite === true,
          preparar: async () => { const p = await deps.plano!.preparar(pedidoEntrega(pedido, 'anual'), revisor); return { ficheros: p.fichero ? [p.fichero] : [], avisos: p.avisos }; },
          escribir: async (ficheros: (FicheroPlanoPuertas & { contenido: Uint8Array })[]) => { for (const f of ficheros) await deps.plano!.escribir(f); } }) },
        { nombre: (await deps.ajustes()).corteDirectoEnabled ? 'DXF y CMT a la máquina' : 'DXF al bot', preparar: () => enviarCorte(codigo, { ...entrada, usuario: entrada.savedBy, destino: 'bot', sinPdf: true, confirmOverwrite: entrada.confirmDxfOverwrite === true }, true, true) },
      ], deps.stockLona && {
        ...deps.stockLona, pedido: codigo, entrega: entregaStockLona(pedido), cliente: pedido.summary.customer, ofs: ofsStock,
        consultadoPor: typeof entrada.savedBy === 'string' ? entrada.savedBy : null,
        lineas: async () => lineasLonaPuertas(generarCortePuertas({ ...actual, summary: undefined }, { ofStockSacos: await ofStock() }), ofsStock),
        lonasAprobadas: entrada.lonasAprobadas,
        avisarAncho: entrada.avisarAncho,
      });
    } finally { ocupados.delete(codigo); }
  }

  async function guardarPlano(orderCode: string, cuerpo: unknown): Promise<Respuesta> {
    const codigo = codigoPedido(orderCode);
    if (ocupados.has(codigo)) return { status: 409, cuerpo: { error: MENSAJE_OCUPADO } };
    if (!(await deps.ajustes()).productionEnabled) throw new ErrorPedidoRemolques('La generación de archivos está desactivada.', 403);
    const pedido = await obtener(codigo);
    return pedido.corteConfirmado ? prepararPlanoProduccion({ confirmado: pedido.corteConfirmado }) : planoRevision(codigo, cuerpo);
  }

  return {
    guardarPlano, produccion, propuestaStockLona, actualizarStockLona, pdfPedido, listar, obtener, guardar, guardarRegistroSinRevisar,
    terminar, reabrir, papelera, borradorCorte, confirmarCorte, estadoCorte, enlacesCorte, planoRevision, generar,
    corte, descargarCorte, enviarCorte, rehacerPdf,
  };
}

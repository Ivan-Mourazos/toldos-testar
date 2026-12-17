import { registrarDescargasCorte, convertirCmtRemolques } from './corteMaquina.js';
import { registrarRutasCmtMaquina } from './cmtMaquinaRoutes.js';
import { prepararPlanoProduccion } from './produccion.js';
import { entregaStockLona, esLonaAcrilica, lineasLonaToldos, necesidadesLona } from './stockLona.js';
import { fueraDeReservas, ofsEnReservas } from './domain/stockSinComprobar.js';
import { actualizarStockLona, pasarAProduccionConStock } from './stockLonaProduccion.js';
import { catalogoEntregas, numerarEntrega, aplicarDestino, necesitaPrepararDestino } from './entregasRps.js';
import { avisoEntradaEntrega, codigoCorteEditable, abrirEntrega, codigoAnual, codigoEntrega, numeroEntrega, ofsEntrega, pedidoEntrega, entregaSinCambios, ofsSinGenerar, conservarOfsGeneradas } from './entregas.js';
import { materialesReserva } from './materialesEntrega.js';
import { adjuntarPedido } from './adjuntosPedido.js';
import { medirFaseGenerar, tiemposGenerar } from './tiemposGenerar.js';
import { apuntarEdicion, comprobarLetrasToldos, leerPdfParaActualizarDatos } from './workflow.js';
import { crearCierreHttp } from './cierreHttp.js';
import compression from 'compression';
import { carpetaDist } from './carpetaDist.js';
import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { crearOdaConverter } from './odaConverter.js';
import { crearCorteRemolques } from './remolques/corte/archivos.js';
import { registrarRutaVistaPreviaCorte } from './remolques/corte/rutas.js';
import { registrarRutaPuertas } from './puertas/rutas.js';
import { crearPlanoPuertas } from './puertas/flujo/archivos.ts';
import { crearServicioPedidosPuertas } from './puertas/flujo/servicio.ts';
import { crearServicioBorradoresPuertas } from './puertas/flujo/borradores.ts';
import { crearCarpetaPedidosPuertas, registrarRutasExtraPuertas } from './puertas/flujo/rutasPedidos.ts';
import { crearAlmacenConfirmaciones } from './flujoDwg/confirmaciones.js';
import { registrarRutasCadPaginas } from './cadPaginas/rutas.ts';
import { listarBorradoresCad } from './cadPaginas/servicioCadPaginas.ts';
import {
  MENSAJE_CAMBIOS_A_MANO,
  MENSAJE_PLANO_AUSENTE,
  borrarEscritosBorrador,
  detectarCambiosManualesDwg,
  guardarEscritosBorrador,
  leerEscritosBorrador,
  registrarArchivosEscritos
} from './cadPaginas/cambiosManuales.ts';
import { firmasCorteLona, corteLonaPendiente, crearEstadoCorteLona, letrasCorteCambiadas, corteLonaDesactualizado } from './corteLonaEstado.js';
import { generarCorteLona } from './domain/corteLona/index.js';
import { TERMINADO_SIN_GENERAR } from './reviewRules.js';
import { aprobacionToldos, autoriaToldos, decisionRegenerar, generarToldosPermitido } from './toldosEditable.js';
import { aprobacionDeTodas, crearFlujoDwg, huellaDatos, planosDe } from './flujoDwg/flujo.ts';
import { carpetasPlanosToldos } from './flujoDwg/planosToldos.ts';
import { comprobarCorteNoRegenerado } from './flujoDwg/salidaEditable.ts';
import { conConversionesDwg, convertirDwgUnaVez } from './flujoDwg/conversionesPeticion.js';
import { conRevisor, htmlPresentaciones, presentacionesDxf, sinDibujarEnPdf } from './flujoDwg/planoDxf.js';
import { SUBCARPETA_PUERTAS, TIPO_PEDIDO_PUERTAS } from './puertas/flujo/tipos.ts';
import { crearOfStockSacos, OF_STOCK_POR_DEFECTO } from './ofStockSacos.js';
import { registrarRutasCmtHerramienta } from './cmtHerramientaRoutes.js';
import { registrarRutasStockPlano } from './cmtStockLona.js';
import { crearTablaCapas } from './cmtTablaCapas.js';
import { crearCarpetaPlanos, plantillaPlanos } from './cmtPlanosCarpeta.js';
import capasIniciales from './cmt/preparacion/capasIniciales.json' with { type: 'json' };
import { registrarRutasCorteLona } from './corteLonaRoutes.js';
import { registrarRutasAssa } from './assa/rutas.js';
import { exigirCorteAlDia, exigirCorteParaSalir, escribirPlanosCorte, prepararArchivosCorte } from './corteLonaArchivos.js';
import { registrarRutasEnviosCorte } from './corteEnviosRoutes.js';
import { estadoBotCompartido } from './botEstado.js';
import { createCoordinaClient } from './coordinaStatus.js';
import { letraToldo } from './domain/awningCompleteness.js';
import { getCatalog } from './domain/catalog.js';
import { searchStaticFabrics } from './domain/fabricCatalog.js';
import { registrarEstructuraToldos } from './estructuraToldos.js';
import { buildFabricDiagramPreviewPdf, buildOrderPlanteamientoPdf } from './domain/planteamientoPdf.js';
import { exampleAwning, webDrawingVariants } from './domain/drawingCatalog.js';
import { buildOrderReviewPdf } from './domain/reviewPdf.js';
import { calculateOrder } from './domain/rules.js';
import { verifyStructureArticles } from './domain/structureEdits.js';
import { buildOrderAutofill } from './domain/orderAutofill.js';
import { buildOfWorkbook, buildOrderArchiveWorkbook, buildReservationWorkbook } from './domain/reservationWorkbook.js';
import { excludeFabricCodes, findNonAcrylicReservationFabrics } from './domain/reservationFabrics.js';
import { normalizeOrder, normalizeReservation } from './domain/validation.js';
import { formOptions, modelNames } from './domain/modelBehavior.js';
import { normalizeModelName } from './domain/modelNames.js';
import { createRuleParametersStore } from './ruleParametersStore.js';
import { createRemolquesParametersStore } from './remolquesParametersStore.js';
import { createRemolquesClientesStore } from './remolquesClientesStore.js';
import { paramsConFichas } from './remolques/clientes/params-efectivos.ts';
import { errorPorRecogidasEnUso, normalizarNombre as normalizarNombreFicha } from './remolques/clientes/reglas.ts';
import { fichasSemilla } from './remolques/clientes/semilla.ts';
import { getMaterialesConOrigen, materialesParaPropuesta } from './remolques/materiales.ts';
import { getGomasConOrigen } from './remolques/gomas.ts';
import { gomaPropuestaRps } from './remolques/rps/goma-rps.ts';
import { filasPedidoRps, pedidoRpsPorNumero } from './remolques/rps/pedido-rps.ts';
import { puertasDesdeRps } from './puertas/rps.ts';
import { materialPreferidoRps } from './remolques/rps/material-rps.ts';
import { ErrorPedidoHoja, prepararPedidoHoja } from './remolques/hoja/pedido.ts';
import { crearAlmacenFichas } from './remolques/salida/fichas.ts';
import { crearServicioPdf, ErrorSalidaPdf } from './remolques/salida/navegador.ts';
import { nombrePdf } from './remolques/salida/nombre-pdf.ts';
import { crearAlmacenPedidos, crearAlmacenPedidosRemolques } from './remolques/flujo/almacen.ts';
import { ErrorPedidoRemolques } from './remolques/flujo/pedido.ts';
import {
  comprobadorPedidoToldos, crearServicioPedidosRemolques, firmaCorteRemolques, mensajePedidoDeRemolques, paramsDeLaPantalla, yaEsPedidoDeRemolques
} from './remolques/flujo/servicio.ts';
import { crearServicioCadPaginasFlujo } from './puertas/flujo/cadPaginas.ts';
import { crearAlmacenBorradores } from './borradores/almacen.ts';
import { crearServicioBorradores } from './borradores/servicio.ts';
import {
  applyDeploymentFeaturesToCatalog,
  assertDeploymentModelsEnabled,
  assertLegacyExportsEnabled,
  respuestaPuertasEnPausa
} from './deploymentFeatures.js';
import {
  closeRpsCatalog,
  getRpsOrder,
  queryRpsFabricReserveRows,
  getRpsStockPlano,
  getRpsArticulosVenta,
  queryRpsFabricStockRows,
  searchRpsFabrics,
  searchRpsArticles,
  getRpsArticle
} from './rpsCatalog.js';
import { createFabricStockService, fabricGroupHandler, fabricStockHandler } from './fabricRpsServices.js';
import { crearImpresoraHojaTelas } from './hojaTelasPdf.js';
import {
  checkWorkflowDirectories,
  directoryTemplateRoot,
  createReviewPackage,
  createWorkflowStore,
  defaultWorkflowSettings,
  buildReviewPath,
  fileExists,
  getOrderYear,
  markReviewApproved,
  markReviewChangesRequested,
  markReviewFilesGenerated,
  resolveGeneratedReviewFiles,
  resolveDirectoryTemplate,
  sanitizeOrderCode,
  waitForDirectories,
  workflowReadiness,
  writeFileAtomic
} from './workflow.js';
import { generateFilesDecision, approvalReviewers, saveReviewDecision, uniqueOfs } from './reviewRules.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = carpetaDist(path.join(__dirname, '..'));
const isProduction = process.env.NODE_ENV === 'production';
const workflowStore = createWorkflowStore({
  settingsFile: config.workflowSettingsFile,
  defaults: defaultWorkflowSettings({
    fileWritesEnabled: config.fileWritesEnabled,
    corteDirectoEnabled: config.corteDirectoEnabled,
    corteMaquinaDxfDirectory: config.corteMaquinaDxfDirectory,
    corteMaquinaCmtDirectory: config.corteMaquinaCmtDirectory,
    corteLonaBotDirectory: config.corteLonaBotDirectory,
    corteLonaPlanoDirectory: config.corteLonaPlanoDirectory,
    corteLonaDxfDirectory: config.corteLonaDxfDirectory,
    corteBorradoresDirectory: config.corteBorradoresDirectory,
    corteBorradoresRed: config.corteBorradoresRed,
    exportDirectory: config.exportDirectory,
    orderArchiveRoot: config.orderArchiveRoot,
    reviewDirectory: config.reviewDirectory,
    planteamientosDirectory: config.planteamientosDirectory,
    rpsUploadDirectory: config.rpsUploadDirectory,
    rpsPlanteamientosDirectory: config.rpsPlanteamientosDirectory,
    remolquesPlanteamientosDirectory: config.remolquesPlanteamientosDirectory,
    remolquesOficinaTecnicaDirectory: config.remolquesOficinaTecnicaDirectory,
    remolquesRevisionDirectory: config.remolquesRevisionDirectory,
    draftsDirectory: config.draftsDirectory
  })
});
// Parámetros de cálculo comunes a todos los puestos, con versión e historial.
const ruleParametersStore = createRuleParametersStore({
  file: config.ruleParametersFile,
  historyFile: config.ruleParametersFile.replace(/\.json$/i, '') + '-history.jsonl',
  technicians: formOptions.tecnicos
});
// Remolques usa la misma lista de técnicos que Toldos.
const remolquesParametersStore = createRemolquesParametersStore({ file: config.remolquesParametersFile, technicians: formOptions.tecnicos });
// Fichas de cliente de remolques (fase 3): lo que era de cada cliente en los parámetros vive aquí.
// La primera vez se crean con lo que había en los parámetros guardados.
const remolquesClientesStore = createRemolquesClientesStore({
  file: config.remolquesClientesFile,
  technicians: formOptions.tecnicos,
  semilla: async () => fichasSemilla(await remolquesParametersStore.entradasDeCliente()),
  recogidasGenerales: async () => (await remolquesParametersStore.get()).recogidas.map((r) => r.nombre)
});
/** Con lo que se calcula: los parámetros generales y lo de cada ficha (extras de baquetón, recogidas propias). */
async function parametrosRemolques() {
  const [generales, fichas] = await Promise.all([remolquesParametersStore.get(), remolquesClientesStore.get()]);
  return paramsConFichas(generales, fichas);
}
const deploymentFeatures = {
  heraEnabled: config.heraEnabled,
  puertasEnabled: config.puertasEnabled,
  legacyExportsEnabled: config.legacyExportsEnabled
};

const app = express();
const cierreHttp = crearCierreHttp();
app.use(cierreHttp.middleware);
// Todo fallo del servidor queda en el log de PM2 con la ruta (y el pedido): sin esto, el 5535 (16/11/2026) no dejó rastro.
app.use((req, res, next) => {
  const json = res.json.bind(res);
  res.json = (cuerpo) => {
    if (res.statusCode >= 500) console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} → ${res.statusCode}: ${cuerpo?.error ?? ''}`);
    return json(cuerpo);
  };
  next();
});
const coordina = createCoordinaClient({ url: config.coordinaUrl, key: config.coordinaClave });
const fabricStock = createFabricStockService({ loadRows: queryRpsFabricStockRows, loadReserves: queryRpsFabricReserveRows });
const stockLona = { stock: fabricStock, coordina, articulosVenta: getRpsArticulosVenta, resolverTela: async codigo =>
  (await searchCatalogFabrics(codigo, 10)).items.find(tela => tela.code === codigo)?.description };

// La propuesta de lonas no enseña las de OF con un artículo incluido en reservas: las lista aparte
// para que la ventana diga que no se comprueban. Si RPS no responde, se propone todo.
async function sinOfsEnReservas(pedido, propuesta) {
  const enReservas = ofsEnReservas(await getRpsArticulosVenta(pedido).catch(() => []))
    .filter(({ of }) => propuesta.ofs.includes(of));
  return enReservas.length
    ? { ...propuesta, lonas: fueraDeReservas(propuesta.lonas, enReservas.map(({ of }) => of)), enReservas,
      ...(propuesta.porElegir && { porElegir: fueraDeReservas(propuesta.porElegir, enReservas.map(({ of }) => of)) }) }
    : propuesta;
}
const generationLocks = new Set();
// Hoja de taller de remolques (fase 4): los datos de cada PDF esperan aquí, en memoria y un
// minuto como mucho, a que la página interna los pida una sola vez; Chromium la imprime.
const fichasHojaRemolques = crearAlmacenFichas({ duracionMs: 60_000 });
const servicioPdfRemolques = crearServicioPdf({ urlHoja: urlHojaRemolques });
// Flujo del DWG, fase 4: las presentaciones del DWG revisado en PDF, con el mismo Chromium. La página se guarda un minuto y se
// pide una sola vez.
const fichasPresentaciones = crearAlmacenFichas({ duracionMs: 60_000 });
async function presentacionesPdf(html) {
  let id = null;
  try {
    return await servicioPdfRemolques.generar({ preparar: () => (id = fichasPresentaciones.guardar(html)),
      url: (clave) => urlPaginaInterna('presentaciones-pdf.html', clave) });
  } finally {
    if (id) fichasPresentaciones.borrar(id);
  }
}
// Hoja de telas (fase 1) y página de estructura (fase 2) de toldos en HTML: mismos datos de un
// solo uso y el mismo Chromium.
const fichasHojaTelas = crearAlmacenFichas({ duracionMs: 60_000 });
const impresoraHojaTelas = crearImpresoraHojaTelas({
  telas: config.telasHtml,
  dibujos: config.dibujosHtml,
  estructura: config.estructuraHtml,
  fichas: fichasHojaTelas,
  servicio: servicioPdfRemolques,
  url: urlHojaTelas
});
// Pedidos de remolques (fase 5): un JSON por pedido en la carpeta interna de Configuración y el
// mismo camino que toldos (CoordinaOT aprueba, el autor genera, los dos PDF con sus datos dentro).
// El almacén va aparte porque también lo mira el guardado de toldos: nunca hay pedidos mixtos.
const almacenPedidosRemolques = crearAlmacenPedidosRemolques({
  carpeta: async () => (await workflowStore.getSettings()).remolquesRevisionDirectory
});
// ODA pasa los planos del corte a DWG (toldos y remolques).
const oda = crearOdaConverter({ executable: config.odaFileConverter });
// Pedidos de puertas (fase 2, 22/10/2026): como los de remolques, en la subcarpeta «puertas» de su carpeta
// interna (así no hace falta otra ruta en Configuración). Un número es de un solo producto.
const carpetaPedidosPuertas = crearCarpetaPedidosPuertas(() => workflowStore.getSettings());
const almacenPedidosPuertas = crearAlmacenPedidos({
  carpeta: carpetaPedidosPuertas,
  tipo: TIPO_PEDIDO_PUERTAS,
  nombre: 'puertas',
  sinCarpeta: 'Falta la carpeta interna de remolques en Configuración: los pedidos de puertas se guardan en su subcarpeta «puertas».'
});
const mensajePedidoDePuertas = (orderCode) => `${orderCode} ya está guardado como pedido de puertas: un pedido es de un solo producto. Revisa el número.`;
// Si la carpeta de puertas falla, toldos y remolques siguen guardando.
const yaEsPedidoDePuertas = (orderCode) => yaEsPedidoDeRemolques(almacenPedidosPuertas, orderCode,
  (mensaje) => console.error(mensaje.replace('de remolques', 'de puertas').replace('como toldos', 'igual')));
const esPedidoDeToldos = comprobadorPedidoToldos(workflowStore);
// La OF de los sacos de stock (MATERIAL PARA STOCK.dwg): la usan el corte de toldos y el de puertas.
const ofStockSacos = crearOfStockSacos({ oficinaTecnicaDirectory: config.oficinaTecnicaDirectory, oda });
const confirmacionesRemolques = crearAlmacenConfirmaciones({ carpeta: async () => {
  const carpeta = (await workflowStore.getSettings()).remolquesRevisionDirectory;
  return carpeta ? path.join(carpeta, 'cortes-confirmados') : '';
} });
// Huecos del corte con sacos de stock y, de último recurso, tiras de 1,5 m o más: encendido de nuevo el 23/11/2026
// (Iván, a raíz del AR2605686). Lo comparten la generación y el plano de la web de la ficha.
const corteRemolques = crearCorteRemolques({ ajustes: () => workflowStore.getSettings(), oda, ofStockSacos, aprovecharStock: true });
const pedidosRemolques = crearServicioPedidosRemolques({
  almacen: almacenPedidosRemolques,
  ajustes: () => workflowStore.getSettings(),
  despertarCarpetas: waitForDirectories,
  parametros: parametrosRemolques,
  coordina,
  stockLona,
  materialesPropuesta: materialesParaPropuesta,
  materialesStock: async () => [...(await getMaterialesConOrigen()).materiales, ...materialesParaPropuesta()],
  tecnicos: formOptions.tecnicos,
  hacerPdf: hojaRemolquesPdf,
  // Sin carpeta de toldos configurada no puede haber pedidos de toldos que comprobar. Tampoco puede ser de puertas.
  esPedidoDeToldos: async (orderCode) => {
    if (await yaEsPedidoDePuertas(orderCode)) throw new ErrorPedidoRemolques(mensajePedidoDePuertas(orderCode), 409);
    return esPedidoDeToldos(orderCode);
  },
  // El buscador busca también por el nombre de una ficha (sus códigos de RPS).
  fichas: () => remolquesClientesStore.get(),
  // Al generar, también el corte de lona: DXF del bot y plano, en las carpetas del corte de toldos.
  corte: corteRemolques,
  // Flujo del DWG: los cortes confirmados, junto a los pedidos de remolques (carpeta interna, no la que ven los PC).
  confirmaciones: confirmacionesRemolques
});
const confirmacionesPuertas = crearAlmacenConfirmaciones({ carpeta: async () => {
  const carpeta = (await workflowStore.getSettings()).remolquesRevisionDirectory;
  return carpeta ? path.join(carpeta, SUBCARPETA_PUERTAS, 'cortes-confirmados') : '';
} });
const borradoresPuertas = crearServicioBorradoresPuertas({
  carpeta: async () => (await workflowStore.getSettings()).draftsDirectory || '',
  tecnicos: formOptions.tecnicos,
  existePedido: async (orderCode) => (await yaEsPedidoDePuertas(orderCode)) || (await esPedidoDeToldos(orderCode)) || (await yaEsPedidoDeRemolques(almacenPedidosRemolques, orderCode)),
});
const pedidosPuertas = crearServicioPedidosPuertas({
  almacen: almacenPedidosPuertas,
  carpetaPedidos: carpetaPedidosPuertas,
  borradores: borradoresPuertas,
  avisarCambiosManualesDwg: true,
  ajustes: () => workflowStore.getSettings(),
  coordina,
  stockLona,
  tecnicos: formOptions.tecnicos,
  otroProducto: async (orderCode) => {
    if (await esPedidoDeToldos(orderCode)) return 'toldos';
    return (await yaEsPedidoDeRemolques(almacenPedidosRemolques, orderCode)) ? 'remolques' : null;
  },
  ofStockSacos,
  plano: crearPlanoPuertas({ ajustes: () => workflowStore.getSettings(), oda, ofStockSacos }),
  // Flujo del DWG: los cortes confirmados, junto a los pedidos de puertas (carpeta interna, no la que ven los PC).
  presentacionesPdf,
  confirmaciones: confirmacionesPuertas
});

// Borradores en el servidor (diseño 01/10/2026): un JSON por número de pedido en la carpeta de
// Configuración (paso 08), de toldos o de remolques. No son pedidos: no cuentan ni van a CoordinaOT.
const borradores = crearServicioBorradores({
  almacen: crearAlmacenBorradores({ carpeta: async () => (await workflowStore.getSettings()).draftsDirectory }),
  tecnicos: formOptions.tecnicos,
  esPedidoDeToldos: comprobadorPedidoToldos(workflowStore),
  esPedidoDeRemolques: (orderCode) => yaEsPedidoDeRemolques(almacenPedidosRemolques, orderCode)
});

app.use(compression());
// La vista previa de la hoja de taller solo recibe un pedido: 1 MB de sobra. Va antes del límite
// general porque el primer express.json que lee el cuerpo es el que manda.
app.use('/api/remolques/pdf', express.json({ limit: '1mb' }));
const tablaCapas = crearTablaCapas({ archivo: path.join(path.dirname(config.workflowSettingsFile), 'capas-corte.json'), inicial: capasIniciales });
const carpetaPlanosCorte = crearCarpetaPlanos({ plantilla: async () => plantillaPlanos(await workflowStore.getSettings()) });
registrarRutasCmtHerramienta(app, { oda, tablaCapas, planos: carpetaPlanosCorte });
registrarRutasCmtMaquina(app, { ajustes: () => workflowStore.getSettings(), tecnicos: formOptions.tecnicos,
  carpetaRegistro: () => path.join(path.dirname(config.workflowSettingsFile), 'corte-maquina-envios') });
app.use(express.json({ limit: '20mb' }));
registrarRutasStockPlano(app, {
  ...stockLona,
  consultar: getRpsStockPlano,
  buscar: query => searchRpsFabrics({ query, limit: 40 }),
  tecnicos: formOptions.tecnicos,
});

app.use('/api', (req, _res, next) => {
  try {
    assertDeploymentModelsEnabled(req.body, deploymentFeatures);
    next();
  } catch (error) {
    next(error);
  }
});

// Puertas en pausa (ENABLE_PUERTAS): se cierran todas sus rutas antes de registrarlas.
app.use('/api/puertas', (req, res, next) => {
  const pausa = respuestaPuertasEnPausa(deploymentFeatures, req);
  if (!pausa) return next();
  res.status(pausa.status).json(pausa.body);
});

app.get('/favicon.ico', (_req, res) => res.redirect(308, '/favicon.png'));

// Junto a los pedidos de remolques (carpeta interna, no la que ven los PC), aparte de los de remolques y puertas.
const confirmacionesToldos = crearAlmacenConfirmaciones({ carpeta: async () => {
  const carpeta = (await workflowStore.getSettings()).remolquesRevisionDirectory;
  return carpeta ? path.join(carpeta, 'toldos', 'cortes-confirmados') : '';
} });

// Flujo del DWG en toldos (plan del 24/10/2026), como en puertas y remolques: un plano por tela, en la carpeta de borradores
// para abrirlo en ZWCAD, «Confirmar corte», al guardar para revisión pasa a la carpeta del año y el bot sale del DWG revisado.
const flujoToldos = crearFlujoDwg({
  editable: true,
  toldos: true,
  async leerContenido(fichero) {
    if (!fichero.filename.toLowerCase().endsWith('.dwg')) return Buffer.from(fichero.contenido).toString('utf8');
    if (!oda.disponible) throw new Error('ODA no está disponible: no se puede leer el DWG del corte.');
    return Buffer.from(await oda.convertir(fichero.contenido, { desde: 'dwg', hasta: 'dxf' })).toString('utf8');
  },
  ajustes: () => workflowStore.getSettings(),
  async leer(ruta) {
    const contenido = await fs.readFile(ruta);
    if (!ruta.toLowerCase().endsWith('.dwg')) return contenido.toString('utf8');
    if (!oda.disponible) throw new Error('ODA no está disponible: no se puede leer el DWG del corte.');
    return convertirDwgUnaVez(ruta, contenido, async bytes => Buffer.from(await oda.convertir(bytes, { desde: 'dwg', hasta: 'dxf' })).toString('utf8'));
  },
  async escribir(fichero) {
    await fs.mkdir(path.dirname(fichero.savedPath), { recursive: true });
    await writeFileAtomic(fichero.savedPath, fichero.contenido, { conservarAnterior: true });
  },
  confirmaciones: confirmacionesToldos
});
const dxfToldosDesdeDwg = async (review) => (await flujoToldos.corteDelDwg(review.corteConfirmado)).dxf;

registrarRutasCadPaginas(app, {
  obtenerReview: async (codigo) => {
    try { return await workflowStore.getReview(codigo); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  },
  ajustes: () => workflowStore.getSettings(),
  oda,
  almacenEscritos: confirmacionesToldos
});

registrarRutasCorteLona(app, { workflowStore, oda, ofStockSacos, dxfDesdeDwg: dxfToldosDesdeDwg });
registrarRutasAssa(app, { oda });

/** El pedido de toldos que manda la pantalla, con su número limpio, para el borrador del corte. */
function pedidoToldosDeLaPantalla(body) {
  const raw = body?.order;
  if (!raw || typeof raw !== 'object') throw httpError(400, 'Falta el pedido.');
  const savedBy = typeof body?.savedBy === 'string' ? body.savedBy.trim() : '';
  if (!formOptions.tecnicos.includes(savedBy)) throw httpError(400, 'Elige quién eres en «Soy» antes de abrir o confirmar el corte.');
  const orderCode = sanitizeOrderCode(normalizeOrder(raw).orderCode);
  return { order: { ...raw, orderCode, technician: raw.technician || savedBy }, orderCode, savedBy };
}

// Los datos de los que sale el corte de toldos, para comprobarlos desde cualquier PC al guardar.
const datosCorteToldos = (corteLona) => huellaDatos(firmasCorteLona(corteLona));

// Flujo del DWG, fase 1: los planos del corte de la pantalla en la carpeta de borradores y el enlace para abrirlos en ZWCAD.
app.post('/api/corte-lona/borrador', async (req, res, next) => {
  let lockKey = '';
  try {
    const { order, orderCode } = pedidoToldosDeLaPantalla(req.body);
    if (generationLocks.has(orderCode)) throw httpError(409, 'Este pedido está ocupado: espera un momento.');
    generationLocks.add(orderCode);
    lockKey = orderCode;
    let existente = null;
    try { existente = await workflowStore.getReview(orderCode); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    exigirToldosAbierto(existente);
    const regenerar = req.body?.regenerar === true;
    if (req.body?.avisarCorteDesactualizado === true && !regenerar) {
      const codigo = codigoCorteEditable(existente, orderCode);
      const estado = await flujoToldos.estado(codigo);
      const confirmado = existente?.corteConfirmado;
      if (estado.borrador || confirmado) {
        const actual = existente ? pedidoEntrega({ ...existente, order }).order : order;
        const corte = estado.borrador ? req.body.corteLona ?? existente?.corteLona : existente.corteLona;
        let desactualizado = !actual.awnings.length;
        if (!desactualizado && estado.borrador && estado.datos) {
          const opciones = { ajustes: corte?.ajustes || {}, ofStockSacos: corte?.ofStockSacos || OF_STOCK_POR_DEFECTO };
          const actualizado = crearEstadoCorteLona(actual, { ...opciones, resultado: generarCorteLona(actual, opciones) });
          desactualizado = estado.datos !== datosCorteToldos(actualizado);
        } else if (!desactualizado) {
          desactualizado = corteLonaDesactualizado(actual, corte)
            || Boolean(confirmado?.datos && confirmado.datos !== datosCorteToldos(corte));
        }
        if (desactualizado && req.body?.abrirCorteIgual !== true) {
          return res.status(409).json({ corteDesactualizado: true });
        }
        const resultado = await flujoToldos.borrador({
          orderCode: codigo, revisado: confirmado ? planosDe(confirmado).map(p => p.plano) : undefined,
          preparar: async () => { throw httpError(409, 'El plano se ha movido. Vuelve a abrir el corte.'); }
        });
        return res.status(resultado.status).json(resultado.cuerpo);
      }
    }
    const entrega = await numerarEntrega(abrirEntrega({ kind: 'toldos-testar-review', orderCode, order, status: 'PENDING_REVIEW' }, existente), await workflowStore.getSettings());
    comprobarLetrasToldos(entrega.order);
    const actual = pedidoEntrega(!ofsEntrega(entrega).length && existente?.status === 'PRODUCED' ? { ...existente, order } : entrega).order;
    if (existente?.status === 'PRODUCED' && !entrega.entregas.some(e => e.numero === entrega.entregaActual)) existente = null;
    let corteLona = req.body?.corteLona;
    if (entrega.entregas.length || (regenerar && req.body?.avisarCorteDesactualizado === true)) {
      const stock = await ofStockSacos();
      const ajustes = corteLona?.ajustes || {};
      corteLona = crearEstadoCorteLona(actual, { ajustes, resultado: generarCorteLona(actual, { ajustes, ofStockSacos: stock.of }), ofStockSacos: stock.of });
    }
    const codigoBorrador = codigoAnual(entrega);
    const ajustesBorrador = await workflowStore.getSettings();
    if (regenerar && req.body?.confirmarPerderCambiosDwg !== true) {
      const borradoresExistentes = await listarBorradoresCad(ajustesBorrador.corteBorradoresDirectory, codigoBorrador);
      const escritosBorrador = await leerEscritosBorrador(confirmacionesToldos, codigoBorrador);
      const manuales = await detectarCambiosManualesDwg({
        corteConfirmado: existente?.corteConfirmado,
        borradores: borradoresExistentes.map(b => ({ filename: b.filename, ruta: b.ruta })),
        escritosBorrador, contarAusentes: true
      });
      if (manuales.modificadoAMano) {
        return res.status(409).json({
          needsManualDwgConfirmation: true,
          archivosModificados: manuales.archivosAusentes ?? manuales.archivosModificados,
          planoAusente: Boolean(manuales.archivosAusentes?.length),
          error: manuales.archivosAusentes?.length ? MENSAJE_PLANO_AUSENTE : MENSAJE_CAMBIOS_A_MANO
        });
      }
    }
    const { status, cuerpo } = await flujoToldos.borrador({
      orderCode: codigoBorrador, regenerar, datos: datosCorteToldos(corteLona), datosRevisado: existente?.corteConfirmado?.datos,
      revisado: existente?.corteConfirmado ? planosDe(existente.corteConfirmado).map((p) => p.plano) : undefined,
      preparar: async (carpeta) => {
        const salida = await prepararArchivosCorte({ order: actual, codigoSalida: codigoBorrador, corteLona, settings: ajustesBorrador, oda, tipo: 'plano', carpeta });
        return { ficheros: salida.files.map((f) => ({ filename: f.filename, savedPath: f.savedPath, contenido: f.contents })),
          avisos: salida.files.length || salida.avisos.length ? salida.avisos : ['Este pedido no tiene corte de lona.'] };
      }
    });
    if (status === 200 && cuerpo?.existente === false && ajustesBorrador.corteBorradoresDirectory) {
      const escritosAhora = await listarBorradoresCad(ajustesBorrador.corteBorradoresDirectory, codigoBorrador);
      await guardarEscritosBorrador(confirmacionesToldos, codigoBorrador, escritosAhora.map(f => ({ filename: f.filename, plano: f.ruta })));
    }
    res.status(status).json(regenerar && req.body?.avisarCorteDesactualizado === true && status === 200 ? { ...cuerpo, corteLona } : cuerpo);
  } catch (error) {
    next(error);
  } finally {
    if (lockKey) generationLocks.delete(lockKey);
  }
});

// En qué paso está el corte, para los botones de arriba (26/10/2026), como en puertas y remolques.
app.get('/api/corte-lona/borrador/estado', async (req, res, next) => {
  try {
    const codigo = String(req.query?.orderCode ?? '').trim();
    let review = null;
    if (codigo) try { review = await workflowStore.getReview(sanitizeOrderCode(codigo)); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const revisado = Boolean(review?.corteConfirmado);
    const estado = codigo ? await flujoToldos.estado(codigoCorteEditable(review, sanitizeOrderCode(codigo))).catch(error => {
      if (!revisado) throw error;
      console.error('No se pudo consultar el borrador del corte de ' + codigo + ':', error);
      return { activo: true };
    }) : { activo: false };
    const corteSimulado = review?.status !== 'PRODUCED' && review?.corteSimulado === true;
    const planos = review?.corteConfirmado ? await flujoToldos.estadoRevisado(review.corteConfirmado) : {};
    res.set('Cache-Control', 'no-store').json({ ...estado, revisado, corteSimulado, ...planos });
  } catch (error) {
    next(error);
  }
});

app.get('/api/reviews/:orderCode/corte-dwg', async (req, res, next) => {
  try {
    const review = await workflowStore.getReview(sanitizeOrderCode(req.params.orderCode));
    if (!review.corteConfirmado) throw httpError(409, 'Este pedido no tiene el corte del DWG confirmado.');
    res.set('Cache-Control', 'no-store').json(await flujoToldos.enlacesRevisado(review.corteConfirmado));
  } catch (error) {
    if (error.code === 'ENOENT') return next(httpError(404, 'No se encontró el pedido de revisión.'));
    next(error);
  }
});

app.get('/api/reviews/:orderCode/planos-candidatos', async (req, res, next) => {
  try {
    const codigo = sanitizeOrderCode(req.params.orderCode);
    const review = await workflowStore.getReview(codigo);
    if (!review.corteConfirmado) throw httpError(409, 'El pedido todavía no tiene un plano de corte guardado.');
    res.set('Cache-Control', 'no-store').json(await flujoToldos.buscarCandidatos(codigoCorteEditable(review, codigo),
      review.order.technician, review.corteConfirmado, String(req.query.plano ?? ''), typeof req.query.vista === 'string' ? req.query.vista : undefined));
  } catch (error) { next(error); }
});

app.post('/api/reviews/:orderCode/planos-candidatos', async (req, res, next) => {
  const codigo = sanitizeOrderCode(req.params.orderCode);
  const soltar = bloquearRegistroToldos(codigo);
  try {
    const { usuario, plano, id, sha256 } = req.body ?? {};
    if (!formOptions.tecnicos.includes(usuario)) throw httpError(400, 'Elige quién eres en «Soy» antes de guardar el plano.');
    const review = await workflowStore.getReview(codigo);
    exigirToldosAbierto(review);
    if (!review.corteConfirmado) throw httpError(409, 'El pedido todavía no tiene un plano de corte guardado.');
    const settings = await workflowStore.getSettings();
    if (!settings.productionEnabled) throw httpError(403, 'La escritura del corte no está activada.');
    const pdf = await leerPdfParaActualizarDatos(review, settings);
    if (!pdf) throw httpError(409, 'No se encontró el PDF editable del pedido. Avisa a informática.');
    const ofs = uniqueOfs(pedidoEntrega(review).order.awnings);
    const aprobadoEn = aprobacionDeTodas(await coordina.statusOf(ofs, { fresh: true }), ofs);
    const resultado = await flujoToldos.usarCandidato(codigoCorteEditable(review, codigo), review.order.technician,
      review.corteConfirmado, plano, id, sha256, usuario, async (corteConfirmado, nota) => {
        const fecha = corteConfirmado.fecha;
        const actualizado = { ...review, corteConfirmado, updatedAt: fecha, updatedBy: usuario,
          ediciones: [...(review.ediciones ?? []), { usuario, fecha, nota }] };
        await workflowStore.saveReview(actualizado, await adjuntarPedido(pdf, actualizado, 'toldos'));
      }, aprobadoEn);
    res.json({ ok: true, requiereRevision: resultado.requiereRevision, faltanPlanos: resultado.faltanPlanos, planos: await flujoToldos.estadoRevisado(resultado.corteConfirmado) });
  } catch (error) { next(error); }
  finally { soltar(); }
});

// Fase 2: el corte de los borradores, tal como quedaron en ZWCAD, confirmado para poder guardar para revisión.
app.post('/api/corte-lona/borrador/confirmar', async (req, res, next) => {
  const soltar = bloquearRegistroToldos(req.body?.orderCode);
  try {
    const savedBy = typeof req.body?.savedBy === 'string' ? req.body.savedBy.trim() : '';
    if (!formOptions.tecnicos.includes(savedBy)) throw httpError(400, 'Elige quién eres en «Soy» antes de confirmar el corte.');
    const codigo = sanitizeOrderCode(String(req.body?.orderCode ?? ''));
    let review = null;
    try { review = await workflowStore.getReview(codigo); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    exigirToldosAbierto(review);
    const { status, cuerpo } = await flujoToldos.confirmar(codigoCorteEditable(review, codigo), savedBy);
    res.status(status).json(cuerpo);
  } catch (error) {
    next(error);
  } finally {
    soltar();
  }
});

const enviarCorteToldos = registrarRutasEnviosCorte(app, {
  ruta: '/api/reviews/:orderCode/corte-lona', obtener: (codigo) => workflowStore.getReview(codigo),
  ajustes: () => workflowStore.getSettings(), coordina, tecnicos: formOptions.tecnicos, locks: generationLocks,
  contexto: (review) => {
    exigirToldosAbierto(review);
    comprobarLetrasToldos(review.order);
    const { order } = pedidoEntrega(review);
    return { order: { ...order, orderCode: codigoEntrega(review) },
      elementos: order.awnings.map((a, i) => ({ letter: letraToldo(a, i), of: a.of })),
      comprobarCorte: () => exigirCorteParaSalir(review, order) };
  },
  preparar: async (review) => (await prepararArchivosCorte({ order: pedidoEntrega(review).order, codigoSalida: codigoEntrega(review), corteLona: review.corteLona,
    settings: await workflowStore.getSettings(), tipo: 'bot', soloContenido: true })).files,
  // Flujo del DWG, fase 3: con el corte confirmado, el DXF sale del DWG revisado; si cambió después, se pregunta.
  desdeDwg: async (review, cuerpo, usuario) => {
    const confirmado = review.corteConfirmado;
    const salida = await comprobarCorteNoRegenerado(flujoToldos, review, cuerpo, usuario);
    if ('respuesta' in salida) return salida;
    Object.assign(review, salida.pedido);
    if (!review.corteConfirmado) return null;
    // Pasado a revisión en CoordinaOT y aprobado otra vez después del cambio: sale sin preguntar.
    const ofs = uniqueOfs(pedidoEntrega(review).order.awnings.map((a) => ({ of: String(a?.of || '') })));
    const aprobadoEn = aprobacionDeTodas(await medirFaseGenerar('coordina', () => coordina.statusOf(ofs, { fresh: true })), ofs);
    const comprobado = await flujoToldos.antesDeMandar(confirmado, cuerpo.mandarCorteIgual, usuario, aprobadoEn);
    if ('respuesta' in comprobado) return { respuesta: { ...comprobado.respuesta, cuerpo: {
      ...comprobado.respuesta.cuerpo, coordinaUrl: /^https?:\/\//i.test(config.coordinaUrl) ? config.coordinaUrl : null
    } } };
    return { nota: [salida.nota, comprobado.nota].filter(Boolean).join(' '), excepcionCorte: comprobado.excepcion, avisos: comprobado.avisos, archivos: [{ type: 'corte-lona', filename: `${codigoEntrega(review)}.dxf`, savedPath: '', contents: Buffer.from(comprobado.dwg.dxf, 'latin1') }] };
  },
  guardar: async (review) => {
    const anterior = await leerPdfParaActualizarDatos(review, await workflowStore.getSettings());
    let pdf;
    if (anterior) pdf = await adjuntarPedido(anterior, review, 'toldos');
    else {
      const order = review.status === 'PRODUCED' ? pedidoEntrega(review).order : review.order;
      const calculation = await calculateConfiguredOrder(order);
      pdf = review.status === 'PRODUCED'
        ? await buildOrderPlanteamientoPdf({ order, calculation, review, ...opcionesHojaTelas({ codigoPedido: review.orderCode }) })
        : await buildOrderReviewPdf({ order, calculation, review });
    }
    await workflowStore.saveReview(review, pdf);
  },
});

registrarDescargasCorte(app, { ruta: '/api/reviews/:orderCode/corte-lona', obtener: codigo => workflowStore.getReview(sanitizeOrderCode(codigo)),
  preparar: async review => {
    if (review.corteConfirmado) return [{ filename: review.orderCode + '.dxf', contents: Buffer.from(await dxfToldosDesdeDwg(review), 'latin1') }];
    return (await prepararArchivosCorte({ order: pedidoEntrega(review).order, codigoSalida: codigoEntrega(review), corteLona: review.corteLona,
      settings: { productionEnabled: true }, tipo: 'bot', soloContenido: true })).files;
  } });

// Semáforo del bot de corte de la cabecera: solo lee la carpeta de pendientes.
const consultarBot = estadoBotCompartido(async () => (await workflowStore.getSettings()).corteLonaBotDirectory);
app.get('/api/bot/estado', async (_req, res, next) => {
  try {
    const settings = await workflowStore.getSettings();
    res.json(settings.corteDirectoEnabled ? { estado: 'directo', cola: [], carpetas: [], desde: null, comprobado: new Date().toISOString() } : await consultarBot());
  } catch (error) {
    next(error);
  }
});

app.get('/api/health', async (_req, res, next) => {
  try {
    const settings = await workflowStore.getSettings();
    const readiness = workflowReadiness(settings);
  res.json({
    ok: true,
    app: 'toldos-testar',
      simulationMode: !readiness.productionReady,
      fileWritesEnabled: settings.productionEnabled,
      reviewReady: readiness.reviewReady,
      productionReady: readiness.productionReady
  });
  } catch (error) {
    next(error);
  }
});

app.get('/api/catalog', (_req, res) => {
  res.json(applyDeploymentFeaturesToCatalog(getCatalog(), deploymentFeatures));
});

// Búsqueda de telas con reserva: primero RPS, y si falla, el Excel local. La
// usan tanto el buscador de tela como las propuestas del autorrelleno.
async function searchCatalogFabrics(query, limit) {
  try {
    return { source: 'RPSNext', items: await searchRpsFabrics({ query, limit }) };
  } catch (error) {
    console.error('RPSNext no disponible para telas:', error.message);
    return { source: 'Excel local', items: searchStaticFabrics(query, limit) };
  }
}

app.get('/api/catalog/fabrics', async (req, res) => {
  const query = String(req.query.q || '').trim();
  const limit = Number(req.query.limit) || 30;
  res.json(await searchCatalogFabrics(query, limit));
});

// Stock de las telas elegidas (informe tela-0930): solo lectura de RPS, 60 s en caché.
app.get('/api/catalog/fabrics/stock', fabricStockHandler(fabricStock));
app.get('/api/catalog/fabrics/grupo', fabricGroupHandler(fabricStock));


app.get('/api/catalog/articles', async (req, res) => {
  try {
    res.json({ source: 'RPSNext', items: await searchRpsArticles({ query: req.query.q, limit: req.query.limit }) });
  } catch (error) {
    console.error('RPSNext no disponible para artículos:', error.message);
    res.status(503).json({ error: 'No se pudo consultar RPS. Reintenta la búsqueda.' });
  }
});

app.get('/api/orders/:orderCode/autofill', async (req, res, next) => {
  try {
    const orderCode = String(req.params.orderCode || '').trim();
    if (!orderCode) return res.status(400).json({ error: 'Indica un número de pedido.' });
    const source = await getRpsOrder(orderCode);
    if (!source) return res.status(404).json({ error: `El pedido ${orderCode} no existe en RPSNext.` });
    // Iván, 02/10/2026: sin telas adivinadas del texto del pedido. Desde el 15/12/2026
    // (AR2605672) tampoco se pone la reservada en RPS: se avisa de ella y se elige a mano.
    const result = buildOrderAutofill(source);
    return res.json(result);
  } catch (error) {
    return next(error);
  }
});

// Las OF que pertenecen al pedido, para avisar de una tecleada por error. Solo
// lectura y sin SQL propio: reutiliza la consulta del autorrelleno.
app.get('/api/orders/:orderCode/ofs', async (req, res, next) => {
  try {
    const orderCode = String(req.params.orderCode || '').trim();
    if (!orderCode) return res.status(400).json({ error: 'Indica un número de pedido.' });
    const source = await getRpsOrder(orderCode);
    if (!source) return res.status(404).json({ error: `El pedido ${orderCode} no existe en RPSNext.` });
    const ofs = [...new Set((source.lines || [])
      .map((line) => String(line.manufacturingOrder || '').trim())
      .filter(Boolean))];
    return res.json({ orderCode: source.header?.orderCode || orderCode, ofs });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/calculate', async (req, res, next) => {
  try {
    res.json(await calculateConfiguredOrder(req.body));
  } catch (error) {
    next(error);
  }
});

app.post('/api/export', async (req, res, next) => {
  try {
    assertLegacyExportsEnabled(deploymentFeatures);
    const reservation = normalizeReservation(req.body);
    const workbook = await buildReservationWorkbook(reservation);
    const filename = buildFilename(reservation);

    res
      .status(200)
      .setHeader('Content-Type', 'application/vnd.ms-excel; charset=windows-1252')
      .setHeader('Content-Disposition', `attachment; filename="${filename}"`)
      .send(workbook);
  } catch (error) {
    next(error);
  }
});

app.post('/api/planteamiento', async (req, res, next) => {
  // La vista previa se aborta en cada cambio del panel: si el cliente se va, sus hojas de
  // telas no se encolan en el Chromium que comparte con remolques.
  let seFue = false;
  res.on('close', () => {
    if (!res.writableFinished) seFue = true;
  });
  try {
    const order = normalizeOrder(req.body?.order || req.body);
    const calculation = await calculateConfiguredOrder(order);
    // El panel «Despiece y dibujo» pide el pedido entero y un solo toldo, para que salga
    // con su letra.
    const onlyAwningId = typeof req.body?.onlyAwningId === 'string' && req.body.onlyAwningId ? req.body.onlyAwningId : null;
    const pdf = await buildOrderPlanteamientoPdf({
      order,
      calculation,
      onlyAwningId,
      ...opcionesHojaTelas({ codigoPedido: order.orderCode, sigueEsperando: () => !seFue })
    });
    if (seFue) return;
    const filename = `${order.orderCode ? sanitizeOrderCode(order.orderCode) : 'PLANTEAMIENTO'}-1.pdf`;

    res
      .status(200)
      .setHeader('Cache-Control', 'no-store')
      .setHeader('Content-Type', 'application/pdf')
      .setHeader('Content-Disposition', `attachment; filename="${filename}"`)
      .send(pdf);
  } catch (error) {
    next(error);
  }
});

app.post('/api/review-pdf', async (req, res, next) => {
  try {
    const rawOrder = req.body?.order || req.body;
    const normalizedOrder = normalizeOrder(rawOrder);
    const orderCode = normalizedOrder.orderCode ? sanitizeOrderCode(normalizedOrder.orderCode) : 'PEDIDO';
    const order = structuredClone({ ...rawOrder, orderCode });
    const calculation = await calculateConfiguredOrder(order);
    const review = createReviewPackage({ order, calculation });
    const pdf = await buildOrderReviewPdf({ order, calculation, review });
    const filename = `${orderCode}.pdf`;

    res
      .status(200)
      .setHeader('Cache-Control', 'no-store')
      .setHeader('Content-Type', 'application/pdf')
      .setHeader('Content-Disposition', `attachment; filename="${filename}"`)
      .send(pdf);
  } catch (error) {
    next(error);
  }
});

app.get('/api/workflow/settings', async (_req, res, next) => {
  try {
    const settings = await workflowStore.getSettings();
    res.json({ settings, readiness: workflowReadiness(settings) });
  } catch (error) {
    next(error);
  }
});

app.put('/api/workflow/settings', async (req, res, next) => {
  try {
    const settings = await workflowStore.saveSettings(req.body);
    res.json({ settings, readiness: workflowReadiness(settings) });
  } catch (error) {
    next(error);
  }
});

app.get('/api/rule-parameters', async (_req, res, next) => {
  try {
    res.json(await ruleParametersStore.get());
  } catch (error) {
    next(error);
  }
});

// Errores del almacén de parámetros de toldos con su código HTTP.
function sendRuleParametersError(res, error, next) {
  if (error.code === 'VERSION_CONFLICT') {
    res.status(409).json({ error: error.message, current: error.current });
    return;
  }
  if (error.code === 'INVALID_INPUT') {
    res.status(400).json({ error: error.message });
    return;
  }
  if (error.code === 'UNREADABLE') {
    res.status(503).json({ error: error.message });
    return;
  }
  next(error);
}

// La de antes: guarda todos los modelos cambiados con la versión de todo el fichero (pestañas que
// sigan abiertas con la web anterior). La web de ahora guarda cada modelo con la de abajo.
app.put('/api/rule-parameters', async (req, res, next) => {
  try {
    res.json(await ruleParametersStore.save(req.body || {}));
  } catch (error) {
    sendRuleParametersError(res, error, next);
  }
});

// Un modelo (o lo común de los trabajos de tela) con su versión: 409 solo si otro guardó ese mismo.
app.put('/api/rule-parameters/models/:scope', async (req, res, next) => {
  try {
    res.json(await ruleParametersStore.saveScope({ ...(req.body || {}), scope: req.params.scope }));
  } catch (error) {
    sendRuleParametersError(res, error, next);
  }
});

// Con `scope`, el historial de ese modelo (también lo de antes, repartido); sin él, todo como antes.
app.get('/api/rule-parameters/history', async (req, res, next) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const scope = typeof req.query.scope === 'string' ? req.query.scope : '';
    res.json({ entries: await ruleParametersStore.history(limit, { scope }) });
  } catch (error) {
    next(error);
  }
});

// Miniatura de «Lo que sale hoy» (Parámetros › Dibujos): el dibujo de la web de una variante con su
// toldo de ejemplo, hecho por el mismo código que la hoja de tela del PDF.
app.get('/api/rule-parameters/drawing-preview', async (req, res, next) => {
  try {
    const model = normalizeModelName(typeof req.query.model === 'string' ? req.query.model : '');
    const id = typeof req.query.variant === 'string' ? req.query.variant : '';
    const variant = modelNames.includes(model) && webDrawingVariants(model).find((item) => item.id === id && item.webDrawing);
    if (!variant) {
      res.status(404).json({ error: 'Ese dibujo no existe.' });
      return;
    }
    const [awning] = normalizeOrder({ orderCode: 'EJEMPLO', awnings: [exampleAwning(variant)] }).awnings;
    const pdf = await buildFabricDiagramPreviewPdf({ awning });
    res.status(200).setHeader('Cache-Control', 'no-cache').setHeader('Content-Type', 'application/pdf').send(pdf);
  } catch (error) {
    next(error);
  }
});

app.post('/api/workflow/check-directories', async (req, res, next) => {
  try {
    res.json(await checkWorkflowDirectories(req.body?.settings || req.body));
  } catch (error) {
    next(error);
  }
});

// Remolques (fase 2a, solo lectura). Cuerpos y códigos son los de las rutas de
// Remolques-TGM (api/materiales, api/rps/pedido, api/parametros); lo único añadido
// es `origen` en materiales, para poder avisar si RPS no ha respondido.
app.get('/api/remolques/materiales', async (_req, res, next) => {
  try {
    res.json(await getMaterialesConOrigen());
  } catch (error) {
    next(error);
  }
});

// Goma perimetral (17/12/2026): las gomas elásticas de RPS, solo lectura, con copia de reserva.
app.get('/api/remolques/gomas', async (_req, res, next) => {
  try {
    res.json(await getGomasConOrigen());
  } catch (error) {
    next(error);
  }
});

app.get('/api/remolques/rps-pedido', async (req, res) => {
  try {
    const numero = typeof req.query.numero === 'string' ? req.query.numero : '';
    const [pedido, { materiales }, { gomas }] = await Promise.all([pedidoRpsPorNumero(numero), getMaterialesConOrigen(), getGomasConOrigen()]);
    // Número no válido o pedido inexistente: 200 con pedido null, como en el original.
    const enriquecido = pedido
      ? { ...pedido, lineas: pedido.lineas.map((linea) => ({ ...linea, materialSugerido: materialPreferidoRps(linea, materiales) || null, gomaSugerida: gomaPropuestaRps(pedido, linea, gomas) })) }
      : null;
    res.set('Cache-Control', 'no-store').json({ pedido: enriquecido });
  } catch (error) {
    console.error('No se pudo consultar RPS para remolques', error instanceof Error ? error.message : error);
    res.status(503).json({ error: error instanceof Error ? error.message : 'No se pudo consultar RPS.' });
  }
});

// Sin `detalle`, los efectivos (con lo de cada ficha): con ellos calcula Remolques. Con `detalle=1`,
// los generales con su versión, para la hoja de Parámetros.
app.get('/api/remolques/parametros', async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store').json(await (req.query.detalle === '1' ? remolquesParametersStore.getSnapshot() : parametrosRemolques()));
  } catch (error) {
    next(error);
  }
});

app.put('/api/remolques/parametros', async (req, res, next) => {
  try {
    // Al guardar se quitan de este fichero las entradas de cliente: solo si ya están a salvo en sus fichas.
    const estadoFichas = await remolquesClientesStore.estado();
    if (estadoFichas === 'ilegible') return res.status(503).json({ error: MENSAJE_FICHAS_ILEGIBLES });
    if (estadoFichas !== 'ok') return res.status(503).json({ error: 'Las fichas de cliente aún no se han podido guardar; inténtalo más tarde.' });
    // No se quita una recogida general que una ficha use: la ficha se quedaría sin ella.
    const nuevas = req.body?.parameters?.recogidas;
    if (Array.isArray(nuevas)) {
      const siguen = new Set(nuevas.map((r) => normalizarNombreFicha(String(r?.nombre ?? ''))));
      const quitadas = (await remolquesParametersStore.get()).recogidas.map((r) => r.nombre).filter((n) => !siguen.has(normalizarNombreFicha(n)));
      const enUso = errorPorRecogidasEnUso(await remolquesClientesStore.get(), quitadas);
      if (enUso) return res.status(400).json({ error: enUso });
    }
    res.json(await remolquesParametersStore.save(req.body));
  } catch (error) {
    if (error.code === 'VERSION_CONFLICT') return res.status(409).json({ error: error.message, current: error.current });
    if (error.code === 'INVALID_INPUT') return res.status(400).json({ error: error.message });
    next(error);
  }
});

app.get('/api/remolques/parametros/history', async (req, res, next) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    res.set('Cache-Control', 'no-store').json({ entries: await remolquesParametersStore.history(limit) });
  } catch (error) { next(error); }
});

// Fichas de cliente de remolques (fase 3): cada ficha con su versión y su historial (Iván,
// 01/10/2026), y «desde un pedido» para el botón de Remolques (una ficha, sin versión).
const MENSAJE_FICHAS_ILEGIBLES = 'Las fichas de cliente no se pueden leer; revisa el fichero antes de guardar.';
function errorFichas(error, res, next) {
  if (error.code === 'FICHAS_ILEGIBLES') return res.status(503).json({ error: MENSAJE_FICHAS_ILEGIBLES });
  if (error.code === 'VERSION_CONFLICT') return res.status(409).json({ error: error.message, current: error.current });
  if (error.code === 'CODE_TAKEN') return res.status(409).json({ error: error.message });
  if (error.code === 'NOT_FOUND') return res.status(404).json({ error: error.message });
  if (error.code === 'INVALID_INPUT') return res.status(400).json({ error: error.message });
  return next(error);
}

app.get('/api/remolques/clientes', async (_req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store').json(await remolquesClientesStore.getSnapshot());
  } catch (error) { next(error); }
});

// Antes se guardaban todas a la vez: una pestaña abierta con la web de antes lo sabrá al guardar.
app.put('/api/remolques/clientes', (_req, res) => {
  res.status(410).json({ error: 'La web se ha actualizado: recarga la página (F5) y guarda la ficha con su botón «Guardar».' });
});

// Crear una ficha: se guarda al momento con «Ficha creada» en su historial.
app.post('/api/remolques/clientes', async (req, res, next) => {
  try {
    res.status(201).json(await remolquesClientesStore.crearFicha(req.body ?? {}));
  } catch (error) { errorFichas(error, res, next); }
});

// Guardar una ficha: { ficha, baseVersion, updatedBy, motivo? }. 409 solo si esa ficha cambió.
app.put('/api/remolques/clientes/:id', async (req, res, next) => {
  try {
    res.json(await remolquesClientesStore.guardarFicha({ ...(req.body ?? {}), id: req.params.id }));
  } catch (error) { errorFichas(error, res, next); }
});

// Quitar una ficha: { baseVersion, updatedBy }. Queda en su historial como «Ficha quitada».
app.delete('/api/remolques/clientes/:id', async (req, res, next) => {
  try {
    res.json(await remolquesClientesStore.quitarFicha({ ...(req.body ?? {}), id: req.params.id }));
  } catch (error) { errorFichas(error, res, next); }
});

app.get('/api/remolques/clientes/:id/historial', async (req, res, next) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    res.set('Cache-Control', 'no-store').json({ entries: await remolquesClientesStore.history(req.params.id, limit) });
  } catch (error) { next(error); }
});

app.post('/api/remolques/clientes/desde-pedido', async (req, res, next) => {
  try {
    // Los extras de otro cliente que se copien salen de los parámetros efectivos de este momento.
    res.json(await remolquesClientesStore.desdePedido({ ...req.body, params: await parametrosRemolques() }));
  } catch (error) { errorFichas(error, res, next); }
});

// La página interna de la hoja pide sus datos con el identificador que le dio el PDF. Un solo uso.
app.get('/api/remolques/hoja/:id', (req, res) => {
  const datos = fichasHojaRemolques.tomar(req.params.id);
  if (!datos) {
    res.status(404).json({ error: 'Los datos de esta hoja ya no están disponibles: vuelve a pedir el PDF.' });
    return;
  }
  res.set('Cache-Control', 'no-store').json(datos);
});

// La página interna con las presentaciones de un plano, ya pintadas (fase 4 del flujo del DWG). Un solo uso.
app.get('/presentaciones-pdf.html', (req, res) => {
  const html = fichasPresentaciones.tomar(String(req.query.id ?? ''));
  if (!html) {
    res.status(404).type('text/plain').send('Estas presentaciones ya no están disponibles.');
    return;
  }
  res.set('Cache-Control', 'no-store').type('html').send(html);
});

// La página interna de la hoja de telas de toldos pide sus datos igual. Un solo uso.
app.get('/api/hoja-telas/:id', (req, res) => {
  const datos = fichasHojaTelas.tomar(req.params.id);
  if (!datos) {
    res.status(404).json({ error: 'Los datos de esta hoja de telas ya no están disponibles: vuelve a pedir el PDF.' });
    return;
  }
  res.set('Cache-Control', 'no-store').json(datos);
});

// Vista previa de la hoja de taller: hace el PDF y lo devuelve. Nunca lo guarda en ninguna
// carpeta; el archivo (src/remolques/salida/archivo.ts) lo llamará la fase 5.
app.post('/api/remolques/pdf', async (req, res, next) => {
  let id = null;
  // Si quien pidió el PDF cierra la conexión mientras espera en la cola, su hoja no se hace.
  let seFue = false;
  res.on('close', () => {
    if (!res.writableFinished) seFue = true;
  });
  try {
    // «Corregir» un pedido guardado manda los parámetros con que se guardó; si no, los comunes.
    const params = req.body?.params == null
      ? await parametrosRemolques()
      : paramsDeLaPantalla(req.body.params);
    // Con los ML del corte debajo del material (Iván, 16/11/2026); si el corte falla, la hoja sale sin ellos.
    const metrosCorte = await pedidosRemolques.metrosCorteDeLaPantalla({ ...req.body, params });
    // Y con el dibujo de confección de cada remolque, el del plano de la web (Iván, 10/12/2026).
    const datos = await pedidosRemolques.dibujosDeLaPantalla(req.body,
      { ...prepararPedidoHoja(req.body?.elementos, params), ...(metrosCorte ? { metrosCorte } : {}) });
    const pdf = await servicioPdfRemolques.generar({
      // La ficha se guarda al salir de la cola: su minuto empieza cuando Chromium va a pedirla.
      preparar: () => (id = fichasHojaRemolques.guardar(datos)),
      sigueEsperando: () => !seFue
    });
    if (seFue) return;
    res.set('Cache-Control', 'no-store')
      .setHeader('Content-Type', 'application/pdf')
      .setHeader('Content-Disposition', `inline; filename="${nombrePdf(datos.elementos[0].input.cabecera.numeroPedido)}"`)
      .send(pdf);
  } catch (error) {
    if (seFue) return;
    if (error instanceof ErrorPedidoHoja || error instanceof ErrorPedidoRemolques) {
      next(error);
    } else if (error instanceof ErrorSalidaPdf) {
      console.error('No se pudo hacer la hoja de taller de remolques:', error.message);
      next(error);
    } else {
      // Un fallo que no es del pedido ni de Chromium es del servidor: 500, no el 400 por defecto.
      console.error('Fallo inesperado al hacer la hoja de taller de remolques:', error);
      next(httpError(500, 'No se pudo hacer la hoja de taller por un fallo del servidor. Avisa a informática.'));
    }
  } finally {
    if (id) fichasHojaRemolques.borrar(id);
  }
});

// Pedidos de remolques (fase 5). Un error del pedido llega con su código; uno inesperado es 500.
function rutaRemolques(manejar) {
  return async (req, res, next) => {
    try {
      await manejar(req, res);
    } catch (error) {
      if (error?.statusCode) return next(error);
      console.error('Fallo inesperado en los pedidos de remolques:', error);
      return next(httpError(500, 'No se pudo completar la operación por un fallo del servidor. Avisa a informática.'));
    }
  };
}

registrarRutaVistaPreviaCorte(app, pedidosRemolques);
registrarRutaPuertas(app, { ofStockSacos });

app.get('/api/remolques/pedidos', rutaRemolques(async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  if (year < 2000 || year > 2100) throw httpError(400, 'El año no es válido.');
  res.set('Cache-Control', 'no-store').json(await pedidosRemolques.listar(year));
}));

app.post(['/api/remolques/pedidos', '/api/remolques/pedidos/guardar-registro'], rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosRemolques.guardar(req.body, { registro: /\/guardar-registro\/?$/.test(req.path) });
  // Guardado para revisión: su borrador sobra (diseño 01/10/2026). Nunca falla.
  if (status === 200) await borradores.borrarTrasRevision(cuerpo.review.orderCode, 'remolques');
  res.status(status).json(cuerpo);
}));

for (const accion of ['terminar', 'reabrir', 'papelera']) {
  app.post(`/api/remolques/pedidos/:orderCode/${accion}`, rutaRemolques(async (req, res) => {
    const usuario = typeof req.body?.usuario === 'string' ? req.body.usuario.trim() : '';
    const review = await pedidosRemolques.gestionar(req.params.orderCode, accion, { usuario, confirmacion: req.body?.confirmacion });
    res.json(review ? { ok: true, review } : { ok: true });
  }));
}

// Flujo del DWG, fase 1: el borrador del plano en su carpeta y el enlace para abrirlo en ZWCAD (tgm-pedidos).
app.post('/api/remolques/borrador-corte', rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosRemolques.borradorCorte(req.body);
  res.status(status).json(cuerpo);
}));

// En qué paso está el corte, para los botones de arriba (26/10/2026), como en puertas.
app.get('/api/remolques/borrador-corte/estado', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await pedidosRemolques.estadoCorte(req.query.orderCode));
}));

app.get('/api/remolques/pedidos/:orderCode/corte-dwg', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await pedidosRemolques.enlacesCorte(req.params.orderCode));
}));

app.post('/api/remolques/borrador-corte/confirmar', rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosRemolques.confirmarCorte(req.body);
  res.status(status).json(cuerpo);
}));

// El plano del corte tal como está en el CAD (presentaciones y corte), como en toldos y puertas.
const cadPaginasRemolques = crearServicioCadPaginasFlujo({
  obtenerPedido: (codigo) => almacenPedidosRemolques.obtener(codigo),
  ajustes: () => workflowStore.getSettings(),
  oda,
  almacenEscritos: confirmacionesRemolques,
  tipoPlano: 'plano-corte-lona',
  huella: firmaCorteRemolques,
  // Sin DWG todavía: el plano que escribiría la web, con el corte y sus cotas como en el CAD (Iván, 26/11/2026).
  planoDeLaWeb: async (pedido) => corteRemolques.planoDxf(pedidoEntrega(pedido, 'anual'))
});
app.get('/api/remolques/pedidos/:orderCode/cad-paginas', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await cadPaginasRemolques.obtenerPaginas(String(req.params.orderCode ?? '')));
}));

app.get('/api/remolques/pedidos/:orderCode', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await pedidosRemolques.obtener(req.params.orderCode));
}));

// La hoja de un pedido guardado, con sus parámetros: nunca se archiva.
app.get('/api/remolques/pedidos/:orderCode/vista-previa', rutaRemolques(async (req, res) => {
  const { pdf, nombre } = await pedidosRemolques.vistaPrevia(req.params.orderCode);
  enviarPdf(res, pdf, nombre);
}));

// El corte de lona del pedido, para verlo antes de generar (no escribe nada).
app.get('/api/remolques/pedidos/:orderCode/corte', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await pedidosRemolques.corte(req.params.orderCode));
}));

app.post('/api/remolques/pedidos/:orderCode/corte/enviar', rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosRemolques.enviarCorte(req.params.orderCode, req.body);
  res.status(status).json(cuerpo);
}));

registrarDescargasCorte(app, { ruta: '/api/remolques/pedidos/:orderCode/corte', obtener: codigo => pedidosRemolques.obtener(codigo),
  preparar: async pedido => [await pedidosRemolques.descargarCorte(pedido.orderCode)], convertir: convertirCmtRemolques });

app.get('/api/remolques/pedidos/:orderCode/corte/dxf', rutaRemolques(async (req, res) => {
  const { filename, contents } = await pedidosRemolques.descargarCorte(req.params.orderCode);
  res.set('Cache-Control', 'no-store').type('application/dxf')
    .attachment(filename).send(Buffer.from(contents));
}));

// El plano del corte para revisar antes de aprobar (sin DXF del bot ni tocar el pedido).
app.post('/api/remolques/pedidos/:orderCode/plano-corte', rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosRemolques.planoCorte(req.params.orderCode, req.body);
  res.status(status).json(cuerpo);
}));

app.get('/api/remolques/pedidos/:orderCode/destinos-entrega', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await catalogoEntregas(await pedidosRemolques.obtener(req.params.orderCode), await workflowStore.getSettings()));
}));

app.get('/api/remolques/pedidos/:orderCode/stock-lona/propuesta', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await sinOfsEnReservas(req.params.orderCode, await pedidosRemolques.propuestaStockLona(req.params.orderCode)));
}));

app.post('/api/remolques/pedidos/:orderCode/generar', rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosRemolques.generar(req.params.orderCode, req.body);
  res.status(status).json(cuerpo);
}));

app.get('/api/remolques/pedidos/:orderCode/archivo', rutaRemolques(async (req, res) => {
  const { pdf, nombre } = await pedidosRemolques.archivo(req.params.orderCode);
  enviarPdf(res, pdf, nombre);
}));

// «Buscar pedido» de un pedido de puertas: cliente, fecha y una puerta por línea con artículo de puerta (solo
// lectura en RPS). Número no válido o pedido inexistente: 200 con pedido null, como el de remolques.
app.get('/api/puertas/rps-pedido', async (req, res) => {
  try {
    const numero = typeof req.query.numero === 'string' ? req.query.numero : '';
    const leido = await filasPedidoRps(numero);
    const { puertas, avisos } = puertasDesdeRps((leido?.filas ?? []).map((f) => ({
      articulo: f.CodArticle ?? '', cantidad: Number(f.Quantity ?? 1), descripcion: f.Description ?? '', comentario: f.Comment ?? '', of: f.CodManufacturingOrder ?? ''
    })), { clienteCodigo: leido?.cliente?.codigo ?? '' });
    const pedido = leido ? { numero: leido.numero, fecha: leido.fecha, cliente: leido.cliente, puertas, avisos } : null;
    res.set('Cache-Control', 'no-store').json({ pedido });
  } catch (error) {
    console.error('No se pudo consultar RPS para puertas', error instanceof Error ? error.message : error);
    res.status(503).json({ error: error instanceof Error ? error.message : 'No se pudo consultar RPS.' });
  }
});

// Pedidos de puertas (fase 2): las mismas rutas que remolques, sin hoja PDF (el documento es el plano).
app.get('/api/puertas/pedidos', rutaRemolques(async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  if (year < 2000 || year > 2100) throw httpError(400, 'El año no es válido.');
  res.set('Cache-Control', 'no-store').json(await pedidosPuertas.listar(year));
}));

app.post('/api/puertas/pedidos', rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosPuertas.guardar(req.body);
  res.status(status).json(cuerpo);
}));

// Flujo del DWG, fase 1: el borrador del plano en su carpeta y el enlace para abrirlo en ZWCAD (tgm-pedidos).
app.post('/api/puertas/borrador-corte', rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosPuertas.borradorCorte(req.body);
  res.status(status).json(cuerpo);
}));

// En qué paso está el corte (borrador, confirmado, tocado después de confirmar): la pantalla pone los botones cuando tocan.
app.get('/api/puertas/borrador-corte/estado', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await pedidosPuertas.estadoCorte(req.query.orderCode));
}));

// «Abrir corte» en la revisión: el enlace del DWG revisado (Iván, 26/10/2026), en puertas, remolques y toldos.
app.get('/api/puertas/pedidos/:orderCode/corte-dwg', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await pedidosPuertas.enlacesCorte(req.params.orderCode));
}));

app.post('/api/puertas/borrador-corte/confirmar', rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosPuertas.confirmarCorte(req.body);
  res.status(status).json(cuerpo);
}));

app.get('/api/puertas/pedidos/:orderCode', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await pedidosPuertas.obtener(req.params.orderCode));
}));

app.get('/api/puertas/pedidos/:orderCode/corte', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await pedidosPuertas.corte(req.params.orderCode));
}));

app.post('/api/puertas/pedidos/:orderCode/corte/enviar', rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosPuertas.enviarCorte(req.params.orderCode, req.body);
  res.status(status).json(cuerpo);
}));

// «Rehacer el PDF»: solo las presentaciones del DWG actual, sin mandar nada al bot (Iván, 26/10/2026).
app.post('/api/puertas/pedidos/:orderCode/corte/pdf', rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosPuertas.rehacerPdf(req.params.orderCode, req.body);
  res.status(status).json(cuerpo);
}));

registrarDescargasCorte(app, { ruta: '/api/puertas/pedidos/:orderCode/corte', obtener: codigo => pedidosPuertas.obtener(codigo),
  preparar: async pedido => [await pedidosPuertas.descargarCorte(pedido.orderCode)] });

app.get('/api/puertas/pedidos/:orderCode/corte/dxf', rutaRemolques(async (req, res) => {
  const { filename, contents } = await pedidosPuertas.descargarCorte(req.params.orderCode);
  res.set('Cache-Control', 'no-store').type('application/dxf').attachment(filename).send(Buffer.from(contents));
}));

app.post('/api/puertas/pedidos/:orderCode/plano', rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosPuertas.planoRevision(req.params.orderCode, req.body);
  res.status(status).json(cuerpo);
}));

app.get('/api/puertas/pedidos/:orderCode/destinos-entrega', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await catalogoEntregas(await pedidosPuertas.obtener(req.params.orderCode), await workflowStore.getSettings()));
}));

app.get('/api/puertas/pedidos/:orderCode/stock-lona/propuesta', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await sinOfsEnReservas(req.params.orderCode, await pedidosPuertas.propuestaStockLona(req.params.orderCode)));
}));

app.post('/api/puertas/pedidos/:orderCode/generar', rutaRemolques(async (req, res) => {
  const { status, cuerpo } = await pedidosPuertas.generar(req.params.orderCode, req.body);
  res.status(status).json(cuerpo);
}));

registrarRutasExtraPuertas(app, {
  pedidosPuertas,
  obtenerPedidoOptional: (orderCode) => almacenPedidosPuertas.obtener(orderCode),
  borradoresPuertas,
  ajustes: () => workflowStore.getSettings(),
  oda,
  confirmaciones: confirmacionesPuertas,
  rutaRemolques,
  ofStockSacos,
});

// Buscador de remolques (diseño 02/10/2026): todos los pedidos guardados, de todos los años, con
// los filtros en el cuerpo. Unos filtros mal hechos son un 400 que dice cuál.
app.post('/api/remolques/buscar', rutaRemolques(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await pedidosRemolques.buscar(req.body));
}));

// Borradores (diseño 01/10/2026). Un error del borrador llega con su código; uno inesperado es 500.
function rutaBorradores(manejar) {
  return async (req, res, next) => {
    try {
      await manejar(req, res);
    } catch (error) {
      if (error?.statusCode) return next(error);
      console.error('Fallo inesperado en los borradores:', error);
      return next(httpError(500, 'No se pudo completar la operación por un fallo del servidor. Avisa a informática.'));
    }
  };
}

app.get('/api/borradores', rutaBorradores(async (_req, res) => {
  res.set('Cache-Control', 'no-store').json(await borradores.listar());
}));

app.get('/api/borradores/:orderCode', rutaBorradores(async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await borradores.obtener(req.params.orderCode));
}));

app.put('/api/borradores/:orderCode', rutaBorradores(async (req, res) => {
  const { status, cuerpo } = await borradores.guardar(req.params.orderCode, req.body);
  res.status(status).json(cuerpo);
}));

app.delete('/api/borradores/:orderCode', rutaBorradores(async (req, res) => {
  const { status, cuerpo } = await borradores.descartar(req.params.orderCode);
  res.status(status).json(cuerpo);
}));

// Estado de las OF en CoordinaOT para la web (Pedidos y el pedido abierto). La clave
// vive aquí, en el servidor: el navegador nunca la ve.
app.get('/api/coordina/ofs', async (req, res, next) => {
  try {
    const ofs = String(req.query.ofs || '').split(',').map((of) => of.trim()).filter(Boolean).slice(0, 500);
    res.set('Cache-Control', 'no-store').json(await coordina.statusOf(ofs));
  } catch (error) {
    next(error);
  }
});

app.get('/api/reviews', async (req, res, next) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();
    if (year < 2000 || year > 2100) throw new Error('El año de revisión no es válido.');
    res.json({ year, reviews: await workflowStore.listReviews(year) });
  } catch (error) {
    next(error);
  }
});

app.get('/api/reviews/:orderCode/destinos-entrega', async (req, res, next) => {
  try { res.set('Cache-Control', 'no-store').json(await catalogoEntregas(await workflowStore.getReview(req.params.orderCode), await workflowStore.getSettings())); }
  catch (e) { next(e); }
});

app.get('/api/reviews/:orderCode/stock-lona/propuesta', async (req, res, next) => {
  try {
    const pedido = pedidoEntrega(await workflowStore.getReview(req.params.orderCode));
    const order = normalizeOrder(pedido.order);
    const reserva = normalizeReservation({ orderCode: order.orderCode, ofs: calculateOrder(order).ofs });
    const todas = necesidadesLona(lineasLonaToldos({ ...pedido, order }, materialesReserva(reserva)));
    // Las acrílicas no se comprueban (se asignan con el Excel): van aparte para que la ventana lo diga.
    const lonas = todas.filter(lona => !esLonaAcrilica(lona));
    const acrilicas = todas.filter(lona => esLonaAcrilica(lona)).map(({ codigo, descripcion }) => ({ codigo, descripcion }));
    res.set('Cache-Control', 'no-store').json(await sinOfsEnReservas(req.params.orderCode, { ofs: uniqueOfs(order.awnings), lonas, acrilicas }));
  } catch (error) {
    next(error.code === 'ENOENT' ? httpError(404, 'No se encontró el pedido de revisión.') : error);
  }
});

// «Material para el stock» con el pedido ya pasado (Iván, 04/12/2026): la lista corregida vuelve a CoordinaOT.
app.post('/api/reviews/:orderCode/stock-lona', async (req, res, next) => {
  try {
    const guardado = await workflowStore.getReview(req.params.orderCode);
    const pedido = pedidoEntrega(guardado);
    const order = normalizeOrder(pedido.order);
    const materiales = materialesReserva(normalizeReservation({ orderCode: order.orderCode, ofs: calculateOrder(order).ofs }));
    const entrada = req.body ?? {};
    const r = await actualizarStockLona({
      ...stockLona, pedido: guardado.orderCode, entrega: entregaStockLona(guardado), cliente: order.customer || '', ofs: uniqueOfs(order.awnings),
      consultadoPor: typeof entrada.savedBy === 'string' ? entrada.savedBy : null,
      lineas: () => lineasLonaToldos({ ...pedido, order }, materiales),
      enExcel: materiales.map(m => m.codigo),
      lonasAprobadas: entrada.lonasAprobadas,
    });
    res.status(r.status).json(r.cuerpo);
  } catch (error) {
    next(error.code === 'ENOENT' ? httpError(404, 'No se encontró el pedido de revisión.') : error);
  }
});

app.get('/api/reviews/:orderCode', async (req, res, next) => {
  try {
    res.json(await workflowStore.getReview(req.params.orderCode));
  } catch (error) {
    if (error.code === 'ENOENT') return next(httpError(404, 'No se encontró el pedido de revisión.'));
    next(error);
  }
});

app.get('/api/reviews/:orderCode/generated-files/:fileIndex', async (req, res, next) => {
  try {
    const [review, settings] = await Promise.all([
      workflowStore.getReview(req.params.orderCode),
      workflowStore.getSettings()
    ]);
    const candidates = resolveGeneratedReviewFiles(review, settings, req.params.fileIndex);
    let file = null;
    let contents = null;
    for (const candidate of candidates) {
      try {
        contents = await fs.readFile(candidate.savedPath);
        file = candidate;
        break;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    if (!file || !contents) {
      const error = new Error('El archivo generado ya no está disponible en sus carpetas de destino o procesados.');
      error.code = 'ENOENT';
      throw error;
    }
    const disposition = file.type === 'pdf' ? 'inline' : 'attachment';
    const contentType = file.type === 'pdf' ? 'application/pdf' : 'application/vnd.ms-excel';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `${disposition}; filename="${file.filename.replace(/["\\\r\n]/g, '_')}"`);
    res.setHeader('X-Toldos-File-Source', file.source);
    res.send(contents);
  } catch (error) {
    if (error.code === 'ENOENT') return next(httpError(404, 'El archivo generado ya no está disponible en su carpeta de destino.'));
    next(error);
  }
});

app.post(['/api/reviews', '/api/reviews/:orderCode/guardar-registro'], async (req, res, next) => {
  const guardarRegistro = req.params.orderCode !== undefined;
  let soltar;
  try {
    const rawOrder = guardarRegistro ? req.body?.order : req.body?.order || req.body;
    const normalizedOrder = normalizeOrder(rawOrder);
    const orderCode = sanitizeOrderCode(normalizedOrder.orderCode);
    if (guardarRegistro && sanitizeOrderCode(req.params.orderCode) !== orderCode) {
      throw httpError(400, 'El número del formulario debe coincidir con el del pedido guardado.');
    }
    const autorGuardado = guardarRegistro ? req.body?.usuario : req.body?.savedBy;
    const savedBy = typeof autorGuardado === 'string' ? autorGuardado.trim() : '';
    if (!formOptions.tecnicos.includes(savedBy)) throw httpError(400, 'Elige quién eres en «Soy» antes de guardar.');
    soltar = bloquearRegistroToldos(orderCode);
    let existing = null;
    try {
      existing = await workflowStore.getReview(orderCode);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }

    if (guardarRegistro && !existing && req.body?.siExiste === true) return res.sendStatus(204);
    if (guardarRegistro && (!existing?.order || !existing.orderCode || sanitizeOrderCode(existing.orderCode) !== orderCode)) {
      throw httpError(404, 'No se encontró el registro editable de este pedido.');
    }
    comprobarLetrasToldos(normalizedOrder);
    const nuevas = guardarRegistro && existing.status === 'PRODUCED' ? ofsSinGenerar(existing, normalizedOrder) : [];
    if (guardarRegistro && nuevas.length === 0) {
      const review = await workflowStore.guardarRegistroSinRevisar(orderCode, { order: rawOrder, usuario: savedBy });
      return res.json({ ok: true, review });
    }
    if (req.body?.soloNuevo === true && existing) {
      throw httpError(409, 'El pedido se acaba de guardar en otro puesto. Pulsa «Guardar» de nuevo para actualizarlo.');
    }
    if (!guardarRegistro) {
      // Un pedido es de toldos o de remolques. Si la carpeta interna de remolques falla, toldos sigue.
      if (await yaEsPedidoDeRemolques(almacenPedidosRemolques, orderCode)) {
        throw httpError(409, mensajePedidoDeRemolques(orderCode));
      }
      if (await yaEsPedidoDePuertas(orderCode)) throw httpError(409, mensajePedidoDePuertas(orderCode));
    }
    exigirToldosAbierto(existing);
    const decision = saveReviewDecision(existing, existing?.status === 'PRODUCED' || req.body?.confirmOverwrite === true);
    if (decision.action === 'refuse') throw httpError(decision.statusCode, decision.error);
    if (decision.action === 'confirm') {
      res.status(409).json({
        needsConfirmation: true,
        existing: [`${orderCode}.pdf`],
        error: 'Este pedido ya existe en la bandeja de revisión.'
      });
      return;
    }

    // Quien guarda queda en updatedBy; el cajetín recoge solo revisores de CoordinaOT.
    const estadoRevision = await coordina.statusOf(uniqueOfs(normalizedOrder.awnings));
    const authorship = autoriaToldos({ ...rawOrder, technician: existing ? existing.order?.technician : savedBy }, savedBy, estadoRevision, formOptions.tecnicos);
    if (existing) authorship.technician = existing.order?.technician ?? '';
    const completo = structuredClone({ ...rawOrder, orderCode, ...authorship });
    const calculation = await calculateConfiguredOrder(completo);
    let review = createReviewPackage({ order: completo, calculation, existing, corteLona: nuevas.length ? undefined : req.body?.corteLona, savedBy });
    if (nuevas.length) {
      review = apuntarEdicion(conservarOfsGeneradas(review), savedBy, review.updatedAt);
      delete review.corteConfirmado;
    }
    review = await numerarEntrega(review, await workflowStore.getSettings());
    if (nuevas.length) {
      review.destinoEntrega = { modo: 'nuevo', numero: review.entregaActual };
      review.ofsSeleccionadas = nuevas;
    } else if (req.body?.destinoEntrega) {
      const destino = await aplicarDestino(review, await workflowStore.getSettings(), req.body);
      if (destino.respuesta) return res.status(destino.respuesta.status).json(destino.respuesta.cuerpo);
      review = destino.pedido;
      if (existing?.entregaActual !== review.entregaActual) { delete review.corteConfirmado; existing = null; }
    }
    review.entregaPorPreparar = false;
    review = entregaSinCambios(review, existing, req.body?.decisionCorte);
    comprobarLetrasToldos(review.order);
    if (existing?.status === 'PRODUCED' && !ofsEntrega(review).length) return res.json({ ok: true, unchanged: true, review: existing });
    // Solo los planos que la web escribió para este pedido se pueden sustituir en la carpeta del año (Iván, 19/11/2026).
    const planosWebPrevios = [...new Set([...(existing?.planosWeb ?? []), ...(existing?.corteConfirmado ? planosDe(existing.corteConfirmado).map(p => p.plano) : [])])];
    if (planosWebPrevios.length) review.planosWeb = planosWebPrevios;
    const avisoEntrada = nuevas.length ? null : avisoEntradaEntrega(review, existing, req.body);
    if (avisoEntrada) return res.status(409).json(avisoEntrada);
    // Las correcciones parten del corte de su entrega; una entrega nueva prepara otro plano.
    if (existing?.status === 'PRODUCED' && !review.entregas.some(e => e.numero === review.entregaActual)) existing = null;
    else if (existing) existing = { ...existing, ...review.entregas.find(e => e.numero === review.entregaActual)?.instantanea, corteConfirmado: review.corteConfirmado ?? existing.corteConfirmado };
    const order = normalizeOrder(pedidoEntrega(review).order);
    const codigoCorte = codigoAnual(review);
    if (!nuevas.length && review.entregas.length && ofsEntrega(review).length) {
      const ajustes = review.corteLona?.ajustes || {};
      const stock = await ofStockSacos();
      review.corteLona = crearEstadoCorteLona(order, { ajustes, resultado: generarCorteLona(order, { ajustes, ofStockSacos: stock.of }), ofStockSacos: stock.of });
    }
    review.corteSimulado = existing?.corteSimulado === true;
    const ajustesCorte = await workflowStore.getSettings();
    const estadoDwg = await flujoToldos.estado(codigoCorte);
    const hayCorte = Boolean(existing?.corteConfirmado || existing?.corteLona || estadoDwg.borrador);
    const cambiaronLetras = letrasCorteCambiadas(order, existing?.corteLona);
    if (!nuevas.length && cambiaronLetras && req.body?.decisionCorte !== 'regenerar') {
      return res.status(409).json({ needsRegenerateConfirmation: true, cambiaronLetras: true });
    }
    const cambio = decisionRegenerar(existing ? { ...existing, order: normalizeOrder(existing.order) } : null,
      normalizeOrder(order), hayCorte, req.body?.decisionCorte,
      Boolean(existing?.corteLona) && datosCorteToldos(existing.corteLona) !== datosCorteToldos(review.corteLona));
    // Un pedido nuevo con borrador solo pregunta si el formulario dejó atrás su corte.
    const decisionCorte = nuevas.length || req.body?.decisionCorte === 'regenerar' ? 'regenerar'
      : !existing && !corteLonaPendiente(order, review.corteLona).length ? 'seguir' : cambio;
    if (decisionCorte === 'preguntar') return res.status(409).json({ needsRegenerateConfirmation: true });
    const regeneradoConDatos = estadoDwg.borrador && estadoDwg.datos === datosCorteToldos(review.corteLona) && !corteLonaPendiente(order, review.corteLona).length;
    if (regeneradoConDatos) review.corteNoRegenerado = false;
    const mantener = decisionCorte === 'mantener';
    if (mantener) {
      review.corteNoRegenerado = true;
      review.corteLona = existing?.corteLona || review.corteLona;
    }
    if (decisionCorte === 'regenerar') {
      const ajustes = review.corteLona?.ajustes || {};
      const stock = await ofStockSacos();
      const resultado = generarCorteLona(order, { ajustes, ofStockSacos: stock.of });
      review.corteLona = crearEstadoCorteLona(order, { ajustes, resultado, ofStockSacos: stock.of });
      review.corteNoRegenerado = false;
    }
    if (!mantener && !existing?.corteConfirmado) exigirCorteAlDia(order, review.corteLona);
    const generarPlano = !mantener && review.corteLona?.toldos?.length
      && (decisionCorte === 'regenerar' || (!estadoDwg.borrador && !existing?.corteConfirmado));
    let desdeBorrador = null;
    if (generarPlano && ajustesCorte.productionEnabled) {
      if (decisionCorte === 'regenerar' && req.body?.confirmarPerderCambiosDwg !== true) {
        const borradoresExistentes = await listarBorradoresCad(ajustesCorte.corteBorradoresDirectory, codigoCorte);
        const escritosBorrador = await leerEscritosBorrador(confirmacionesToldos, codigoCorte);
        const manuales = await detectarCambiosManualesDwg({
          corteConfirmado: existing?.corteConfirmado,
          borradores: borradoresExistentes.map(b => ({ filename: b.filename, ruta: b.ruta })),
          escritosBorrador, contarAusentes: true
        });
        if (manuales.modificadoAMano) {
          return res.status(409).json({
            needsManualDwgConfirmation: true,
            archivosModificados: manuales.archivosAusentes ?? manuales.archivosModificados,
            planoAusente: Boolean(manuales.archivosAusentes?.length),
            error: manuales.archivosAusentes?.length ? MENSAJE_PLANO_AUSENTE : MENSAJE_CAMBIOS_A_MANO
          });
        }
      }
      desdeBorrador = await flujoToldos.prepararRegeneracion({ orderCode: codigoCorte, technician: order.technician, usuario: savedBy,
        datos: datosCorteToldos(review.corteLona), revisado: existing?.corteConfirmado, propios: planosWebPrevios,
        preparar: async carpeta => {
          const salida = await prepararArchivosCorte({ order, codigoSalida: codigoCorte, corteLona: review.corteLona, settings: ajustesCorte, oda, tipo: 'plano', carpeta });
          return { ficheros: salida.files.map(f => ({ filename: f.filename, savedPath: f.savedPath, contenido: f.contents })), avisos: salida.avisos };
        } });
      review.corteSimulado = false;
    } else if (generarPlano) {
      // Se guarda el cálculo, pero no se atribuye un DWG nuevo a archivos anteriores.
      delete review.corteConfirmado;
      review.corteSimulado = true;
      review.corteNoRegenerado = false;
    } else if (review.corteLona?.toldos?.length && (estadoDwg.borrador || existing?.corteConfirmado || !mantener)) {
      desdeBorrador = await flujoToldos.alGuardar({ orderCode: codigoCorte, technician: order.technician, usuario: savedBy,
        confirmOverwrite: req.body?.confirmPlanoOverwrite === true, datos: datosCorteToldos(review.corteLona),
        revisado: existing?.corteConfirmado, propios: planosWebPrevios, aceptarHuella: req.body?.aceptarHuellaCorte, mantener, pendienteAceptacion: review.corteNoRegenerado });
    }
    if (desdeBorrador && 'respuesta' in desdeBorrador) {
      if (desdeBorrador.respuesta.cuerpo.cambioCorte) return res.status(409).json(desdeBorrador.respuesta.cuerpo);
      const { existing, error } = desdeBorrador.respuesta.cuerpo;
      return res.status(409).json({ needsPlanoConfirmation: true, motivo: 'plano', existing, error });
    }
    let planosCorte;
    if (desdeBorrador) {
      review.corteConfirmado = desdeBorrador.corteConfirmado;
      review.planosWeb = [...new Set([...planosWebPrevios, ...planosDe(review.corteConfirmado).map(p => p.plano)])];
      review.corteSimulado = false;
      if (!mantener) review.corteNoRegenerado = false;
      planosCorte = { files: planosDe(review.corteConfirmado).map((p) => ({ type: 'plano-corte-lona', filename: p.filename, savedPath: p.plano, writtenAt: new Date().toISOString() })), avisos: desdeBorrador.avisos || [] };
    } else if (generarPlano) {
      planosCorte = { files: [], avisos: ['Modo simulación: el corte está calculado; no se ha escrito ningún plano.'] };
    } else if (mantener) {
      planosCorte = existing?.planosCorte || { files: [], avisos: [] };
    } else {
      planosCorte = await escribirPlanosCorte({ order, corteLona: review.corteLona, settings: await workflowStore.getSettings(), oda, confirmOverwrite: req.body?.confirmPlanoOverwrite === true });
      if (planosCorte.existentes?.length) {
        return res.status(409).json({ needsPlanoConfirmation: true, existing: planosCorte.existentes, error: 'El plano de este pedido ya existe. ¿Sustituirlo?' });
      }
    }
    review.planosCorte = planosCorte;
    let pdf = await buildOrderReviewPdf({ order, calculation: await calculateConfiguredOrder(order), review });
    let savedPath;
    try {
      if (desdeBorrador) await desdeBorrador.escribir();
      if (desdeBorrador && review.corteConfirmado) {
        if (generarPlano && ajustesCorte.productionEnabled) {
          review.corteConfirmado = {
            ...review.corteConfirmado,
            archivosEscritos: await registrarArchivosEscritos(planosDe(review.corteConfirmado))
          };
          pdf = await adjuntarPedido(pdf, review, 'toldos');
        } else if (!review.corteConfirmado.archivosEscritos?.length) {
          const previos = existing?.corteConfirmado?.archivosEscritos?.length
            ? existing.corteConfirmado.archivosEscritos
            : await leerEscritosBorrador(confirmacionesToldos, codigoCorte);
          const destino = planosDe(review.corteConfirmado);
          const trasladados = previos.length
            ? previos.map(r => {
              const par = destino.find(p => p.filename.toLowerCase() === r.filename.toLowerCase());
              return par ? { ...r, plano: par.plano } : r;
            })
            : await registrarArchivosEscritos(destino);
          review.corteConfirmado = { ...review.corteConfirmado, archivosEscritos: trasladados };
          pdf = await adjuntarPedido(pdf, review, 'toldos');
        }
      }
      savedPath = await workflowStore.saveReview(review, pdf);
    } catch (error) {
      await desdeBorrador?.deshacer?.();
      throw error;
    }
    if (desdeBorrador) {
      planosCorte.avisos.push(...await desdeBorrador.limpiar());
      await borrarEscritosBorrador(confirmacionesToldos, codigoCorte);
    }
    // Pasado a revisión, su borrador sobra (diseño 01/10/2026). Si no se puede borrar, se apunta
    // y el pedido queda guardado igual.
    await borradores.borrarTrasRevision(orderCode, 'toldos');
    res.json({ ok: true, review, savedPath, planosCorte, overwritten: Boolean(existing), ...(nuevas.length ? { nuevaEntrega: true } : {}) });
  } catch (error) {
    next(guardarRegistro && error.code === 'ENOENT' ? httpError(404, 'No se encontró el registro editable de este pedido.') : error);
  } finally {
    soltar?.();
  }
});

function exigirToldosAbierto(review) {
  if (review?.status === TERMINADO_SIN_GENERAR) throw httpError(409, 'El pedido está terminado sin generar. Vuelve a abrirlo para continuar.');
}

function bloquearRegistroToldos(orderCode) {
  const codigo = sanitizeOrderCode(orderCode);
  if (generationLocks.has(codigo)) throw httpError(409, 'Este pedido está ocupado. Espera un momento.');
  generationLocks.add(codigo);
  return () => generationLocks.delete(codigo);
}

for (const [ruta, actualizar] of [
  ['terminar', workflowStore.terminarRevision],
  ['reabrir', workflowStore.reabrirRevision],
  ['papelera', workflowStore.enviarRevisionAPapelera]
]) {
  app.post(`/api/reviews/:orderCode/${ruta}`, async (req, res, next) => {
    const codigo = sanitizeOrderCode(req.params.orderCode);
    const usuario = typeof req.body?.usuario === 'string' ? req.body.usuario.trim() : '';
    if (!formOptions.tecnicos.includes(usuario)) return next(httpError(400, 'Elige quién eres en «Soy» antes de continuar.'));
    const soltar = bloquearRegistroToldos(codigo);
    try {
      const resultado = await actualizar(codigo, { usuario, confirmacion: req.body?.confirmacion });
      res.json(ruta === 'papelera' ? { ok: true } : { ok: true, review: resultado });
    } catch (error) {
      next(error.code === 'ENOENT' ? httpError(404, 'No se encontró el pedido de revisión.') : error);
    } finally {
      soltar();
    }
  });
}

app.post('/api/reviews/:orderCode/request-changes', async (req, res, next) => {
  const soltar = bloquearRegistroToldos(req.params.orderCode);
  try {
    const review = await workflowStore.getReview(req.params.orderCode);
    exigirToldosAbierto(review);
    if (review.status === 'APPROVED' || review.status === 'PRODUCED') {
      throw httpError(409, 'La revisión ya está cerrada y no se puede devolver sin guardar antes una nueva versión del pedido.');
    }
    const reviewer = String(req.body?.reviewer || '').trim();
    const note = String(req.body?.note || '').trim();
    if (!reviewer) throw new Error('Indica quién realiza la revisión.');
    if (!note) throw new Error('Describe los cambios que hay que realizar.');
    const updated = markReviewChangesRequested(review, { reviewer, note });
    const calculation = await calculateConfiguredOrder(updated.order);
    const pdf = await buildOrderReviewPdf({ order: updated.order, calculation, review: updated });
    await workflowStore.saveReview(updated, pdf);
    res.json({ ok: true, review: updated });
  } catch (error) {
    if (error.code === 'ENOENT') return next(httpError(404, 'No se encontró el pedido de revisión.'));
    next(error);
  } finally {
    soltar();
  }
});

app.post(['/api/reviews/:orderCode/mark-approved', '/api/reviews/:orderCode/approve'], async (req, res, next) => {
  const soltar = bloquearRegistroToldos(req.params.orderCode);
  try {
    const review = await workflowStore.getReview(req.params.orderCode);
    exigirToldosAbierto(review);
    if (review.status === 'PRODUCED') {
      throw httpError(409, 'Este pedido ya pertenece al histórico de producción y no se puede cambiar desde la revisión web.');
    }
    if (review.status === 'APPROVED') {
      res.json({ ok: true, review, unchanged: true });
      return;
    }
    const reviewer = String(req.body?.reviewer || review.order?.reviewer || review.order?.technician || '').trim();
    if (!reviewer) throw new Error('El pedido necesita un técnico o revisor asignado para aprobarlo.');
    const updated = markReviewApproved(review, { reviewer, note: req.body?.note });
    const calculation = await calculateConfiguredOrder(updated.order);
    const pdf = await buildOrderReviewPdf({ order: updated.order, calculation, review: updated });
    await workflowStore.saveReview(updated, pdf);
    res.json({ ok: true, review: updated });
  } catch (error) {
    if (error.code === 'ENOENT') return next(httpError(404, 'No se encontró el pedido de revisión.'));
    next(error);
  } finally {
    soltar();
  }
});

async function generarArchivosToldos(orderCode, cuerpo, prepararSolo = false) {
  const req = { body: cuerpo };
  const res = { codigo: 200, status(codigo) { this.codigo = codigo; return this; }, json(cuerpo) { return { status: this.codigo, cuerpo }; } };
  try {
    let review = await medirFaseGenerar('lecturaPedido', () => workflowStore.getReview(orderCode));
    exigirToldosAbierto(review);
    comprobarLetrasToldos(review.order);
    const settings = await workflowStore.getSettings();
    const readiness = workflowReadiness(settings);
    if (!readiness.productionReady) {
      throw httpError(403, readiness.missing.length
        ? `Las carpetas de salida no están configuradas: ${readiness.missing.join(', ')}.`
        : 'Activa las salidas manuales en Configuración.');
    }
    // Despierta las carpetas de red antes de leer el pedido y escribir, para no tener que pasar
    // por Configuración. Si alguna sigue sin llegar, se sigue igual: el fallo lo dirá su paso.
    await medirFaseGenerar('carpetasRed', () => waitForDirectories([settings.reviewDirectory, settings.planteamientosDirectory, settings.rpsUploadDirectory].map(directoryTemplateRoot)));

    if (review.status === 'PRODUCED' && !cuerpo.soloPdf) return res.json({ ok: true, review, unchanged: true, saved: review.production?.files || [] });
    const destino = review.status === 'PRODUCED' ? { pedido: review } : await medirFaseGenerar('carpetasRed', () => aplicarDestino(review, settings, req.body));
    if (destino.respuesta) return res.status(destino.respuesta.status).json(destino.respuesta.cuerpo);
    if (necesitaPrepararDestino(review, destino.pedido)) return res.status(409).json({
      needsPrepararEntrega: true, entregaCorte: review.entregaPorPreparar || !review.corteConfirmado ? null : numeroEntrega(review),
      entregaElegida: numeroEntrega(destino.pedido)
    });
    review = destino.pedido;
    const decision = generateFilesDecision(review.status);
    if (decision.action === 'unchanged' && !cuerpo.soloPdf) {
      return res.json({ ok: true, review, unchanged: true, saved: review.production?.files || [] });
    }
    if (decision.action === 'refuse') throw httpError(decision.statusCode, decision.error);

    if (!pedidoEntrega(review).order.awnings.length) throw httpError(409, 'No hay OF nuevas o cambiadas para esta entrega.');
    const order = normalizeOrder(pedidoEntrega(review).order);
    assertDeploymentModelsEnabled(order, deploymentFeatures);
    if (review.corteSimulado) throw httpError(409, 'El corte se calculó en simulación: regenera el corte para escribir el plano antes de generar archivos.');
    exigirCorteParaSalir(review, order);

    // Solo se genera lo que CoordinaOT ha aprobado, OF por OF, preguntando en el momento.
    // Si CoordinaOT no responde, no se genera (diseño 29/09/2026, opción A).
    const approvalAwnings = order.awnings.map((awning, index) => ({ letter: letraToldo(awning, index), of: awning.of }));
    const approval = await medirFaseGenerar('coordina', () => coordina.statusOf(uniqueOfs(approvalAwnings), { fresh: true }));
    const approvalBlock = generarToldosPermitido(approvalAwnings, approval);
    if (approvalBlock) throw httpError(approval.disponible ? 409 : 503, approvalBlock);
    const confirmadoAntesDeGenerar = review.corteConfirmado;
    const salida = await medirFaseGenerar('comprobarDwg', () => comprobarCorteNoRegenerado(flujoToldos, review, req.body ?? {}, req.body?.savedBy || review.updatedBy || review.createdBy));
    if ('respuesta' in salida) return res.status(salida.respuesta.status).json(salida.respuesta.cuerpo);
    Object.assign(review, salida.pedido);
    if (review.corteConfirmado && !prepararSolo) {
      const aceptacion = await medirFaseGenerar('comprobarDwg', () => flujoToldos.aceptarActual(review.corteConfirmado, req.body?.aceptarHuellaCorte,
        req.body?.savedBy || review.updatedBy || review.createdBy, review.corteNoRegenerado === true));
      if ('respuesta' in aceptacion) return res.status(409).json(aceptacion.respuesta.cuerpo);
      const huellaAprobada = confirmadoAntesDeGenerar.huellaAprobada ?? confirmadoAntesDeGenerar.huella;
      review.corteConfirmado = { ...aceptacion.corteConfirmado, huellaAprobada };
      review.corteNoRegenerado = false;
    }
    const reviewer = approvalReviewers(approvalAwnings, aprobacionToldos(approval), formOptions.tecnicos);

    const calculation = await medirFaseGenerar('calculo', () => calculateConfiguredOrder(order));
    const blockingDiagnostics = calculation.diagnostics.filter((item) => item.level === 'error' || item.level === 'pending');
    if (calculation.ofs.length !== order.awnings.length || blockingDiagnostics.length > 0) {
      throw new Error('El pedido tiene toldos incompletos o diagnósticos bloqueantes. Guarda una nueva revisión corregida antes de generar archivos.');
    }

    const nonAcrylicFabrics = findNonAcrylicReservationFabrics(order, calculation);
    const hasNonAcrylicDecision = typeof req.body?.includeNonAcrylicFabrics === 'boolean';
    if (!cuerpo.soloPdf && nonAcrylicFabrics.length > 0 && !hasNonAcrylicDecision) {
      return res.status(409).json({ needsFabricConfirmation: true, fabrics: nonAcrylicFabrics });
    }

    let reservation = normalizeReservation({ orderCode: order.orderCode, ofs: calculation.ofs });
    const excludedNonAcrylicFabrics = nonAcrylicFabrics.length > 0 && req.body.includeNonAcrylicFabrics === false
      ? nonAcrylicFabrics
      : [];
    if (excludedNonAcrylicFabrics.length > 0) {
      reservation = excludeFabricCodes(reservation, excludedNonAcrylicFabrics);
    }

    const materiales = materialesReserva(reservation);
    const cleanOrder = sanitizeOrderCode(codigoEntrega(review));
    const rpsDirectory = resolveDirectoryTemplate(settings.rpsUploadDirectory, cleanOrder);
    const pdfDirectory = resolveDirectoryTemplate(settings.planteamientosDirectory, cleanOrder);
    const pdfAnual = path.join(resolveDirectoryTemplate(settings.reviewDirectory, review.orderCode), `${codigoAnual(review)}.pdf`);
    const targets = reservation.ofs.map((ofBlock) => ({
      type: 'rps',
      of: ofBlock.of,
      filename: `${sanitizeOf(ofBlock.of)}.xls`,
      archivedFilename: `${cleanOrder}-${sanitizeOf(ofBlock.of)}.xls`,
      savedPath: path.join(rpsDirectory, `${sanitizeOf(ofBlock.of)}.xls`),
      build: () => buildOfWorkbook(ofBlock)
    }));
    if (cuerpo.soloPdf) targets.splice(0);
    const duplicated = findDuplicatedFilenames(targets);
    if (duplicated.length > 0) throw new Error(`Hay OFs duplicadas en la reserva: ${duplicated.join(', ')}.`);
    targets.push({
      type: 'pdf',
      filename: `${review.entregaActual ? cleanOrder : `${cleanOrder}-1`}.pdf`,
      savedPath: path.join(pdfDirectory, `${review.entregaActual ? cleanOrder : `${cleanOrder}-1`}.pdf`)
    });

    await Promise.all(targets.map(async (target) => {
      if (target.build) target.contents = await medirFaseGenerar('excel', target.build);
      target.exists = await medirFaseGenerar('carpetasRed', () => fileExists(target.savedPath));
    }));
    // En la primera entrega el PDF del año es el propio pedido de TOLDOS: ya existe siempre y lo escribe saveReview.
    // Contarlo hacía preguntar «¿sobrescribir?» en pedidos que nunca se habían pasado (Iván, 16/11/2026).
    const pdfAnualEsElPedido = path.resolve(pdfAnual) === path.resolve(buildReviewPath(settings.reviewDirectory, review.orderCode));
    const existing = [...new Set([
      ...targets.filter((target) => target.exists).map((target) => target.filename),
      ...(!pdfAnualEsElPedido && await medirFaseGenerar('carpetasRed', () => fileExists(pdfAnual)) ? [path.basename(pdfAnual)] : []),
    ])];
    if (existing.length > 0 && req.body?.confirmOverwrite !== true) {
      return res.status(409).json({ needsConfirmation: true, existing });
    }

    const saved = targets.map((target) => ({
      type: target.type,
      of: target.of,
      filename: target.filename,
      ...(target.archivedFilename ? { archivedFilename: target.archivedFilename } : {}),
      savedPath: target.savedPath,
      overwritten: target.exists
    }));
    const updated = markReviewFilesGenerated(review, {
      generatedBy: req.body?.savedBy || review.updatedBy || review.order?.technician || review.createdBy,
      materiales,
      files: saved.map(({ type, of, filename, savedPath, archivedFilename }) => ({ type, of, filename, savedPath, ...(archivedFilename ? { archivedFilename } : {}) })),
      excludedNonAcrylicFabrics
    });
    // Quien aprobó en CoordinaOT queda como revisor del pedido antes de dibujar el PDF, para
    // que «REVISOR:» del planteamiento definitivo salga relleno sin que nadie lo teclee.
    updated.order = { ...updated.order, reviewer };
    updated.reviewedBy = reviewer;
    const pdfTarget = targets.find((target) => target.type === 'pdf');
    // Flujo del DWG, fase 4 (Iván, 25/10/2026): con el corte confirmado, el -1.pdf lleva delante las presentaciones de los DWG
    // revisados, con el revisor en el cajetín, y del planteamiento solo lo que se imprime: los toldos que van en el CAD (PVC con
    // corte, no los de corte a mano) sin su hoja de telas, que ya son los CAD; su estructura sí (A5, en la OT). Si las
    // presentaciones fallan, no se publican el PDF ni las reservas.
    const avisos = [];
    const cad = [];
    if (review.corteConfirmado) {
      try {
        for (const plano of await medirFaseGenerar('comprobarDwg', () => flujoToldos.planosDelDwg(review.corteConfirmado))) {
          const paraImprimir = conRevisor(plano, reviewer || '');
          if (!presentacionesDxf(paraImprimir).length) throw new Error('El plano no contiene presentaciones.');
          cad.push(await medirFaseGenerar('presentacionesChromium', () => presentacionesPdf(htmlPresentaciones(paraImprimir, cleanOrder))));
          // Si el DWG lleva algo que el PDF no sabe dibujar, se avisa (Iván, 26/10/2026).
          const faltan = Object.entries(sinDibujarEnPdf(plano)).map(([tipo, cuantas]) => `${cuantas} ${tipo}`);
          if (faltan.length) avisos.push(`El PDF de las presentaciones no lleva algunas cosas del DWG (${faltan.join(', ')}): revísalo con el DWG.`);
        }
      } catch (error) {
        console.error(`Pedido ${cleanOrder}: no se pudieron sacar las presentaciones del CAD:`, error);
        throw httpError(409, 'No se ha podido sacar el plano del CAD en el PDF. Avisa a informática.');
      }
    }
    const enElCad = new Set((review.corteLona?.toldos ?? []).filter((t) => !t.manual).map((t) => t.letra));
    pdfTarget.contents = await medirFaseGenerar('planteamientoPdf', () => buildOrderPlanteamientoPdf({ order: { ...order, orderCode: cleanOrder, reviewer }, calculation, review: updated, ...opcionesHojaTelas({ codigoPedido: cleanOrder }),
      ...(updated.corteConfirmado ? { cadEmbudo: null } : {}),
      ...(cad.length ? { sinHojaTelas: (toldo, indice) => enElCad.has(letraToldo(toldo, indice)) } : {}) }));
    const pedidoPdf = cuerpo.soloPdf ? { ...review, production: updated.production } : updated;
    pdfTarget.contents = await medirFaseGenerar('adjuntos', () => adjuntarPedido(pdfTarget.contents, pedidoPdf, 'toldos', cad));
    const conCad = cad.length > 0;

    const finalizar = async () => {
      const actual = await workflowStore.getReview(orderCode);
      // El envío al bot puede haber añadido datos a la ficha entre ejecutar y finalizar.
      const mismosEnvios = JSON.stringify(updated.enviosCorte) === JSON.stringify(actual.enviosCorte);
      updated.enviosCorte = actual.enviosCorte;
      const pdf = pedidoPdf === updated && mismosEnvios ? pdfTarget.contents
        : await medirFaseGenerar('adjuntos', () => adjuntarPedido(pdfTarget.contents, updated, 'toldos'));
      await medirFaseGenerar('saveReview', () => workflowStore.saveReview(updated, pdf));
    };
    const ejecutar = async () => {
      const escritos = [];
      try {
        await Promise.all([fs.mkdir(rpsDirectory, { recursive: true }), fs.mkdir(pdfDirectory, { recursive: true })]);
        for (const target of targets) {
          await fs.mkdir(path.dirname(target.savedPath), { recursive: true });
          if (target.archivedFilename) await writeFileAtomic(path.join(pdfDirectory, target.archivedFilename), target.contents);
          await writeFileAtomic(target.savedPath, target.contents);
          escritos.push(target.savedPath);
        }
        if (!pdfAnualEsElPedido) {
          await fs.mkdir(path.dirname(pdfAnual), { recursive: true });
          await writeFileAtomic(pdfAnual, pdfTarget.contents);
          escritos.push(pdfAnual);
        }

        // El PDF conserva las mismas páginas en ambos destinos y en la ficha editable.
        const guardado = prepararSolo && !cuerpo.soloPdf ? { ...review, production: updated.production } : pedidoPdf;
        const pdf = guardado === pedidoPdf ? pdfTarget.contents
          : await medirFaseGenerar('adjuntos', () => adjuntarPedido(pdfTarget.contents, guardado, 'toldos'));
        await medirFaseGenerar('saveReview', () => workflowStore.saveReview(guardado, pdf));
        return res.json({ ok: true, review: updated, saved, excludedNonAcrylicFabrics, conCad, avisos });
      } catch (error) {
        throw httpError(500, `${escritos.length ? `Archivos guardados: ${escritos.join(', ')}.` : 'No se ha guardado ningún archivo.'} No se completaron los PDF y las reservas: ${error.message}`);
      }
    };
    return prepararSolo ? {
      status: 200, cuerpo: { ok: true }, ejecutar, finalizar,
      datosStock: { cliente: order.customer || '', ofs: uniqueOfs(approvalAwnings), materiales, pedido: { order, corteLona: review.corteLona } },
    } : await ejecutar();
  } catch (error) {
    if (error.code === 'ENOENT') throw httpError(404, 'No se encontró el pedido de revisión.');
    throw error;
  }
}

app.post('/api/reviews/:orderCode/generate-files', tiemposGenerar('generate-files', sanitizeOrderCode), (_req, _res, next) => conConversionesDwg(next), async (req, res, next) => {
  const clave = sanitizeOrderCode(req.params.orderCode);
  if (generationLocks.has(clave)) return res.status(409).json({ error: 'Este pedido está ocupado.' });
  generationLocks.add(clave);
  try { const r = await generarArchivosToldos(clave, req.body ?? {}); res.status(r.status).json(r.cuerpo); }
  catch (error) { next(error); }
  finally { generationLocks.delete(clave); }
});


app.post('/api/reviews/:orderCode/produccion', tiemposGenerar('produccion', sanitizeOrderCode), (_req, _res, next) => conConversionesDwg(next), async (req, res, next) => {
  const codigo = sanitizeOrderCode(req.params.orderCode);
  if (generationLocks.has(codigo)) return res.status(409).json({ error: 'Este pedido está ocupado.' });
  generationLocks.add(codigo);
  try {
    const pedido = await workflowStore.getReview(codigo), entrada = req.body ?? {}, settings = await workflowStore.getSettings();
    if (pedido.status === 'PRODUCED') return res.json({ ok: true, unchanged: true, mensaje: 'Este pedido ya está en producción.' });
    const conCorte = Boolean(pedido.corteConfirmado || pedido.corteLona?.toldos?.length);
    const pdf = await generarArchivosToldos(codigo, { ...entrada, soloPdf: false, confirmOverwrite: entrada.confirmPdfOverwrite === true }, true);
    const r = await pasarAProduccionConStock([
      { nombre: 'PDF y reservas de RPS', preparar: () => pdf },
      ...(conCorte ? [
        { nombre: 'Plano', preparar: () => prepararPlanoProduccion({ confirmado: pedido.corteConfirmado, confirmOverwrite: entrada.confirmPlanoOverwrite === true,
          preparar: async () => { const p = await prepararArchivosCorte({ order: pedidoEntrega(pedido).order, corteLona: pedido.corteLona, settings, oda, tipo: 'plano', codigoSalida: codigoAnual(pedido), carpeta: carpetasPlanosToldos(settings.corteLonaPlanoDirectory, codigoAnual(pedido), pedido.order.technician).toldos }); return { ficheros: p.files, avisos: p.avisos }; },
          escribir: async files => { for (const f of files) { await fs.mkdir(path.dirname(f.savedPath), { recursive: true }); await writeFileAtomic(f.savedPath, f.contents, { conservarAnterior: true }); } } }) },
        { nombre: settings.corteDirectoEnabled ? 'DXF y CMT a la máquina' : 'DXF al bot', preparar: () => enviarCorteToldos(codigo, { ...entrada, usuario: entrada.savedBy, destino: 'bot', confirmOverwrite: entrada.confirmDxfOverwrite === true }, true) },
      ] : []),
    ], pdf.datosStock && {
      ...stockLona, pedido: codigo, entrega: entregaStockLona(pedido), cliente: pdf.datosStock.cliente, ofs: pdf.datosStock.ofs,
      consultadoPor: typeof entrada.savedBy === 'string' ? entrada.savedBy : null,
      lineas: () => lineasLonaToldos(pdf.datosStock.pedido, pdf.datosStock.materiales),
      enExcel: pdf.datosStock.materiales.map(m => m.codigo),
      lonasAprobadas: entrada.lonasAprobadas,
      avisarAncho: entrada.avisarAncho,
    });
    res.status(r.status).json(r.cuerpo);
  } catch (error) { next(error); }
  finally { generationLocks.delete(codigo); }
});
registrarEstructuraToldos(app, { obtener: codigo => workflowStore.getReview(codigo), ajustes: () => workflowStore.getSettings(),
  calcular: calculateConfiguredOrder, opcionesPdf: opcionesHojaTelas, enviarPdf, locks: generationLocks });

app.post('/api/reviews/:orderCode/plano', async (req, res, next) => {
  const codigo = sanitizeOrderCode(req.params.orderCode);
  if (generationLocks.has(codigo)) return res.status(409).json({ error: 'Este pedido está ocupado.' });
  generationLocks.add(codigo);
  try {
    const pedido = await workflowStore.getReview(codigo), settings = await workflowStore.getSettings();
    exigirToldosAbierto(pedido);
    comprobarLetrasToldos(pedido.order);
    if (!settings.productionEnabled) throw httpError(403, 'La generación de archivos está desactivada.');
    const { order } = pedidoEntrega(pedido);
    if (letrasCorteCambiadas(order, pedido.corteLona)) throw httpError(409, 'Han cambiado las letras de los toldos. Regenera el corte antes de guardar el plano.');
    const plan = await prepararPlanoProduccion({ confirmado: pedido.corteConfirmado, confirmOverwrite: req.body?.confirmOverwrite === true,
      preparar: async () => { const p = await prepararArchivosCorte({ order: pedidoEntrega(pedido).order, corteLona: pedido.corteLona, settings, oda, tipo: 'plano', codigoSalida: codigoAnual(pedido), carpeta: carpetasPlanosToldos(settings.corteLonaPlanoDirectory, codigoAnual(pedido), pedido.order.technician).toldos }); return { ficheros: p.files, avisos: p.avisos }; },
      escribir: async files => { for (const f of files) { await fs.mkdir(path.dirname(f.savedPath), { recursive: true }); await writeFileAtomic(f.savedPath, f.contents, { conservarAnterior: true }); } } });
    const r = plan.status === 200 && plan.ejecutar ? await plan.ejecutar() : plan;
    res.status(r.status).json(r.cuerpo);
  } catch (error) { next(error); }
  finally { generationLocks.delete(codigo); }
});
for (const [familia, servicio] of [['remolques', pedidosRemolques], ['puertas', pedidosPuertas]]) {
  app.post(`/api/${familia}/pedidos/:orderCode/guardar-plano`, rutaRemolques(async (req, res) => {
    const r = await servicio.guardarPlano(req.params.orderCode, req.body); res.status(r.status).json(r.cuerpo);
  }));
  app.post(`/api/${familia}/pedidos/:orderCode/produccion`, rutaRemolques(async (req, res) => {
    const r = await servicio.produccion(req.params.orderCode, req.body); res.status(r.status).json(r.cuerpo);
  }));
  app.post(`/api/${familia}/pedidos/:orderCode/stock-lona`, rutaRemolques(async (req, res) => {
    const r = await servicio.actualizarStockLona(req.params.orderCode, req.body); res.status(r.status).json(r.cuerpo);
  }));
}
app.post('/api/puertas/pedidos/:orderCode/pdf', rutaRemolques(async (req, res) => {
  const r = await pedidosPuertas.pdfPedido(req.params.orderCode, req.body); res.status(r.status).json(r.cuerpo);
}));

app.post('/api/export/save', async (req, res, next) => {
  try {
    assertLegacyExportsEnabled(deploymentFeatures);
    if (!config.fileWritesEnabled) {
      res.status(403).json({
        error: 'Modo de simulación activo: el guardado de reservas y archivos compartidos está deshabilitado.'
      });
      return;
    }

    if (!config.exportDirectory) {
      res.status(400).json({
        error: 'No hay carpeta de guardado configurada. Define EXPORT_DIRECTORY en .env.'
      });
      return;
    }

    const reservation = normalizeReservation(req.body?.reservation || req.body);
    const orderPayload = req.body?.order ? normalizeOrder(req.body.order) : null;
    const confirmOverwrite = req.body?.confirmOverwrite === true;
    const targets = reservation.ofs.map((ofBlock) => {
      const filename = `${sanitizeOf(ofBlock.of)}.xls`;
      return {
        ofBlock,
        of: ofBlock.of,
        filename,
        savedPath: path.join(config.exportDirectory, filename)
      };
    });
    const duplicated = findDuplicatedFilenames(targets);

    if (duplicated.length > 0) {
      res.status(400).json({
        error: `Hay OFs duplicadas en la reserva: ${duplicated.join(', ')}.`
      });
      return;
    }

    await Promise.all(targets.map(async (target) => {
      target.workbook = await buildOfWorkbook(target.ofBlock);
    }));

    let archiveTarget = null;
    if (config.orderArchiveRoot && reservation.orderCode) {
      archiveTarget = {
        savedPath: buildOrderArchivePath(reservation.orderCode),
        workbook: await buildOrderArchiveWorkbook(reservation, orderPayload)
      };
      archiveTarget.filename = path.basename(archiveTarget.savedPath);
    }

    let planteamientoTarget = null;
    if (orderPayload && reservation.orderCode) {
      if (!config.orderArchiveRoot) {
        res.status(400).json({
          error: 'No hay carpeta raíz de archivo configurada. Define ORDER_ARCHIVE_ROOT en .env.'
        });
        return;
      }

      const calculation = await calculateConfiguredOrder(orderPayload);
      planteamientoTarget = {
        savedPath: buildPlanteamientoPath(reservation.orderCode),
        workbook: await buildOrderPlanteamientoPdf({ order: orderPayload, calculation, ...opcionesHojaTelas({ codigoPedido: orderPayload.orderCode || reservation.orderCode }) })
      };
      planteamientoTarget.filename = path.basename(planteamientoTarget.savedPath);
    }

    await fs.mkdir(config.exportDirectory, { recursive: true });

    const existing = await Promise.all(targets.map(async (target) => {
      target.exists = await fileExists(target.savedPath);
      return target.exists ? target.filename : null;
    })).then((filenames) => filenames.filter(Boolean));

    if (archiveTarget) {
      archiveTarget.exists = await fileExists(archiveTarget.savedPath);
      if (archiveTarget.exists) existing.push(`${archiveTarget.filename} (archivo de pedido)`);
    }

    if (planteamientoTarget) {
      planteamientoTarget.exists = await fileExists(planteamientoTarget.savedPath);
      if (planteamientoTarget.exists) existing.push(`${planteamientoTarget.filename} (planteamiento)`);
    }

    if (existing.length > 0 && !confirmOverwrite) {
      res.status(409).json({ needsConfirmation: true, existing });
      return;
    }

    const saveResults = await Promise.allSettled(
      targets.map(async (target) => {
        await writeFileAtomic(target.savedPath, target.workbook);
        return {
          of: target.of,
          filename: target.filename,
          savedPath: target.savedPath,
          overwritten: Boolean(target.exists)
        };
      })
    );

    const saved = saveResults.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
    const failedIndex = saveResults.findIndex((result) => result.status === 'rejected');
    if (failedIndex !== -1) {
      console.error(saveResults[failedIndex].reason);
      throw httpError(500, buildPartialSaveMessage(targets[failedIndex].filename, saved));
    }

    let orderArchive = null;
    if (archiveTarget) {
      try {
        await fs.mkdir(path.dirname(archiveTarget.savedPath), { recursive: true });
        await writeFileAtomic(archiveTarget.savedPath, archiveTarget.workbook);
      } catch (error) {
        console.error(error);
        throw httpError(
          500,
          `Las reservas de OF se guardaron, pero no se pudo escribir el archivo de pedido ${archiveTarget.filename}. Revisa la carpeta de archivo.`
        );
      }
      orderArchive = {
        filename: archiveTarget.filename,
        savedPath: archiveTarget.savedPath,
        overwritten: Boolean(archiveTarget.exists)
      };
    }

    let planteamiento = null;
    if (planteamientoTarget) {
      try {
        await fs.mkdir(path.dirname(planteamientoTarget.savedPath), { recursive: true });
        await writeFileAtomic(planteamientoTarget.savedPath, planteamientoTarget.workbook);
      } catch (error) {
        console.error(error);
        throw httpError(
          500,
          `Las reservas se guardaron, pero no se pudo escribir el planteamiento ${planteamientoTarget.filename}. Revisa la carpeta de TOLDOS.`
        );
      }
      planteamiento = {
        filename: planteamientoTarget.filename,
        savedPath: planteamientoTarget.savedPath,
        overwritten: Boolean(planteamientoTarget.exists)
      };
    }

    res.json({ ok: true, saved, orderArchive, planteamiento });
  } catch (error) {
    next(error);
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Ruta de API no disponible.' });
});

await configureFrontend();

app.use((error, req, res, _next) => {
  const status = error.statusCode || 400;
  // Los errores sin código propio (de disco, red…) también se apuntan aunque se respondan como 400.
  if (status >= 500 || !error.statusCode) console.error(`${req.method} ${req.originalUrl}:`, error);
  res.status(status).json({ error: error.message || 'No se pudo completar la operación.' });
});

const server = app.listen(config.port, config.host, () => {
  console.log(`Toldos Testar disponible en http://${config.host}:${config.port}`);
  process.send?.('ready');
  // Las fichas de cliente de remolques se crean al arrancar si aún no existen (fase 3).
  remolquesClientesStore.get().catch((error) => console.warn('No se pudieron preparar las fichas de cliente de remolques:', error.message));
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`El puerto ${config.port} ya está en uso.`);
  } else {
    console.error('Error al iniciar el servidor:', error.message);
  }
  process.exit(1);
});

let shutdownStarted = false;

async function shutdown(signal) {
  if (shutdownStarted) return;
  shutdownStarted = true;
  cierreHttp.iniciar();
  console.log(`${signal} recibido: cerrando Toldos Testar…`);

  const forceTimer = setTimeout(() => {
    console.error('El cierre ordenado superó 12 segundos; se fuerza la salida.');
    server.closeAllConnections?.();
    process.exit(1);
  }, 12_000);
  forceTimer.unref();

  let exitCode = 0;
  const closeErrors = [];
  // Chromium se cierra a la vez que el servidor HTTP, no después: las hojas de taller que esperan
  // en la cola se rechazan enseguida con 503 y el cierre no espera a hacerlas (con la cola llena
  // pasaría de los 12 s del forzado).
  const pdfClosed = servicioPdfRemolques.cerrar().catch((error) => {
    closeErrors.push(error);
  });
  try {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeIdleConnections?.();
    });
  } catch (error) {
    closeErrors.push(error);
  }

  try {
    await closeRpsCatalog();
  } catch (error) {
    closeErrors.push(error);
  }

  await pdfClosed;

  try {
    if (closeErrors.length > 0) throw new AggregateError(closeErrors, 'Falló el cierre de uno o más recursos.');
    console.log('Servidor HTTP y conexión RPS cerrados correctamente.');
  } catch (error) {
    exitCode = 1;
    console.error('No se pudo completar el cierre ordenado:', error.message);
  } finally {
    if (exitCode === 0) clearTimeout(forceTimer);
    else server.closeAllConnections?.();
    process.exitCode = exitCode;
  }
}

process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.once('SIGINT', () => void shutdown('SIGINT'));

function buildFilename(reservation) {
  const now = new Date();
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const suffix = reservation.orderCode || reservation.ofs.map((item) => item.of).join('-');
  return `reserva-toldos-${sanitize(suffix)}-${stamp}.xls`;
}

function sanitize(value) {
  return String(value || 'rps')
    .replace(/[^a-z0-9_-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'rps';
}

function sanitizeOf(value) {
  const clean = String(value || '')
    .trim()
    .replace(/[^a-z0-9_-]+/gi, '');

  if (!clean) {
    throw new Error('Hay una OF sin número válido.');
  }

  return clean.slice(0, 80);
}

/** Dirección de una página interna (hoja de remolques o de telas) para el Chromium del propio servidor. */
function urlPaginaInterna(pagina, id) {
  const { port } = server.address();
  const comodin = ['', '0.0.0.0', '::'].includes(config.host);
  const host = comodin ? '127.0.0.1' : config.host.includes(':') ? `[${config.host}]` : config.host;
  return `http://${host}:${port}/${pagina}?id=${encodeURIComponent(id)}`;
}

function urlHojaRemolques(id) {
  return urlPaginaInterna('hoja-remolques.html', id);
}

function urlHojaTelas(id) {
  return urlPaginaInterna('hoja-telas.html', id);
}

/** La hoja de taller de remolques en PDF con el servicio de Chromium; su ficha se borra siempre. */
async function hojaRemolquesPdf(datos) {
  let id = null;
  try {
    return await servicioPdfRemolques.generar({ preparar: () => (id = fichasHojaRemolques.guardar(datos)) });
  } finally {
    if (id) fichasHojaRemolques.borrar(id);
  }
}

/**
 * Opciones para buildOrderPlanteamientoPdf: las páginas de estructura y de telas en HTML, o
 * nada si las dos están apagadas.
 * `sigueEsperando` solo en la vista previa: si el cliente la aborta, sus hojas no ocupan Chromium.
 */
function opcionesHojaTelas({ codigoPedido, sigueEsperando } = {}) {
  return { ...impresoraHojaTelas.opciones({ codigoPedido, sigueEsperando }),
    cadEmbudo: { render: presentacionesPdf, ofStockSacos } };
}

function enviarPdf(res, pdf, nombre) {
  res.set('Cache-Control', 'no-store')
    .setHeader('Content-Type', 'application/pdf')
    .setHeader('Content-Disposition', `inline; filename="${String(nombre).replace(/["\\\r\n]/g, '_')}"`)
    .send(Buffer.from(pdf));
}

function findDuplicatedFilenames(targets) {
  const seen = new Set();
  const duplicated = new Set();

  for (const target of targets) {
    const key = target.filename.toLowerCase();
    if (seen.has(key)) {
      duplicated.add(target.of);
    }
    seen.add(key);
  }

  return Array.from(duplicated);
}

function httpError(status, message) {
  const error = new Error(message);
  error.statusCode = status;
  return error;
}

function buildPartialSaveMessage(failedFilename, saved) {
  const savedList = saved.map((item) => item.filename).join(', ');
  return saved.length > 0
    ? `No se pudo guardar ${failedFilename}. Sí se guardaron: ${savedList}. Revisa la carpeta compartida y vuelve a generar.`
    : `No se pudo guardar ${failedFilename}. Revisa el acceso a la carpeta compartida.`;
}

function buildOrderArchivePath(orderCode) {
  const cleanOrder = sanitizeOrderCode(orderCode);
  const year = getOrderYear(cleanOrder);

  if (!year) {
    throw new Error('No pude determinar el año desde el número de pedido.');
  }

  return path.join(config.orderArchiveRoot, String(year), 'Reserva Materiales', `M.${cleanOrder}.xlsx`);
}

function buildPlanteamientoPath(orderCode) {
  const cleanOrder = sanitizeOrderCode(orderCode);
  const year = getOrderYear(cleanOrder);

  if (!year) {
    throw new Error('No pude determinar el año desde el número de pedido.');
  }

  return path.join(config.orderArchiveRoot, String(year), 'TOLDOS', `${cleanOrder}.pdf`);
}

function serveDistFolder() {
  // Los recursos con hash se guardan un año; las páginas HTML no (hoja-remolques.html la abre
  // Chromium directamente y tiene que llevar siempre los recursos del último despliegue).
  app.use(express.static(distDir, {
    index: false,
    maxAge: '1y',
    immutable: true,
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
    }
  }));
  app.use((req, res, next) => {
    if (req.method === 'GET' && req.accepts('html')) {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
      return;
    }
    next();
  });
}

async function configureFrontend() {
  if (isProduction) {
    try {
      await fs.access(path.join(distDir, 'index.html'));
    } catch {
      throw new Error('Falta dist/index.html. Ejecuta `pnpm build` antes de iniciar la aplicación en producción.');
    }
    serveDistFolder();
    return;
  }

  const { createServer } = await import('vite');
  // VITE_HMR_PORT: cada instancia aislada usa su propio puerto de recarga; con el de
  // siempre (24678) dos instancias a la vez se estorban y la hoja en PDF falla.
  const hmrPort = Number(process.env.VITE_HMR_PORT) || undefined;
  const vite = await createServer({
    server: { middlewareMode: true, ...(hmrPort ? { hmr: { port: hmrPort } } : {}) },
    appType: 'spa'
  });
  app.use(vite.middlewares);
}

async function calculateConfiguredOrder(order) {
  return verifyStructureArticles(calculateOrder(order), getRpsArticle);
}

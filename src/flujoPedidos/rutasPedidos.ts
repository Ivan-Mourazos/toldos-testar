import path from 'node:path';
import type { AlmacenEscritos } from '../cadPaginas/cambiosManuales.ts';
import type { AjustesCadMinimos, OdaMinimo } from '../cadPaginas/servicioCadPaginas.ts';
import { crearServicioBorradores } from './borradores.ts';
import { crearServicioCadPaginas } from './cadPaginas.ts';
import { pedidoEntrega } from '../entregas.js';
import { registrarDescargasCorte } from '../corteMaquina.js';
import { catalogoEntregas } from '../entregasRps.js';
import type { crearServicioPedidos } from './servicio.ts';
import type { CorteFlujo, PedidoFlujo, ProductoFlujo } from './producto.ts';

type Servicio<P extends PedidoFlujo, C extends CorteFlujo> = ReturnType<typeof crearServicioPedidos<P, C>>;

interface ReqMinimo {
  query: Record<string, unknown>;
  params: Record<string, string>;
  body?: unknown;
}

interface ResMinimo {
  set: (nombre: string, valor: string) => ResMinimo;
  json: (cuerpo: unknown) => unknown;
  type: (tipo: string) => ResMinimo;
  attachment: (nombre: string) => ResMinimo;
  send: (contenido: Uint8Array) => unknown;
  status: (codigo: number) => { json: (cuerpo: unknown) => unknown };
  sendStatus: (codigo: number) => unknown;
}

type HandlerExpress = (req: ReqMinimo, res: ResMinimo, next: (error?: unknown) => void) => unknown;
type EnvolturaRuta = (handler: (req: ReqMinimo, res: ResMinimo) => Promise<void>) => HandlerExpress;

export interface AppExpressMinima {
  get: (ruta: string, handler: HandlerExpress) => unknown;
  post: (ruta: string, handler: HandlerExpress) => unknown;
  put: (ruta: string, handler: HandlerExpress) => unknown;
  delete: (ruta: string, handler: HandlerExpress) => unknown;
}

export function crearCarpetaPedidos(subcarpeta: string, ajustes: () => Promise<{ remolquesRevisionDirectory?: string }>) {
  return async () => {
    const carpeta = (await ajustes()).remolquesRevisionDirectory;
    return carpeta ? path.join(carpeta, subcarpeta) : '';
  };
}

export function registrarRutasExtra<P extends PedidoFlujo, C extends CorteFlujo>(
  app: AppExpressMinima, base: string, producto: ProductoFlujo<P, C>, {
  pedidos,
  obtenerPedidoOptional,
  borradores,
  ajustes,
  oda,
  confirmaciones,
  rutaRemolques,
  ofStockSacos,
}: {
  pedidos: Servicio<P, C>;
  obtenerPedidoOptional: (orderCode: string) => Promise<P | null>;
  borradores: ReturnType<typeof crearServicioBorradores<P>>;
  ajustes: () => Promise<AjustesCadMinimos>;
  oda: OdaMinimo;
  confirmaciones?: AlmacenEscritos;
  rutaRemolques: EnvolturaRuta;
  /** Los mismos sacos de stock que el plano que se guarda. */
  ofStockSacos?: () => Promise<{ of: string }>;
}) {
  const servicioCad = crearServicioCadPaginas<P>(producto.tipoPlano, {
    obtenerPedido: obtenerPedidoOptional,
    ajustes,
    oda,
    almacenEscritos: confirmaciones,
    // El mismo plano que se escribe al guardar, sin escribirlo: para ver el corte antes de tener el DWG.
    planoDeLaWeb: async (guardado) => {
      const pedido = pedidoEntrega(guardado, 'anual') as P;
      const s = pedido.summary;
      return producto.escribirPlano({
        pedido: { ...pedido, summary: undefined },
        cabecera: { cliente: s.customer, tecnico: s.technician, revisor: '', fecha: s.orderDate },
        ofStockSacos: (await ofStockSacos?.())?.of || undefined,
      });
    },
  });

  app.post(`${base}/pedidos/:orderCode/guardar-registro`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await pedidos.guardarRegistroSinRevisar(String(req.params.orderCode ?? ''), req.body);
    if (status === 204) { res.sendStatus(204); return; }
    res.status(status).json(cuerpo);
  }));

  app.post(`${base}/pedidos/:orderCode/terminar`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await pedidos.terminar(String(req.params.orderCode ?? ''), req.body);
    res.status(status).json(cuerpo);
  }));

  app.post(`${base}/pedidos/:orderCode/reabrir`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await pedidos.reabrir(String(req.params.orderCode ?? ''), req.body);
    res.status(status).json(cuerpo);
  }));

  app.post(`${base}/pedidos/:orderCode/papelera`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await pedidos.papelera(String(req.params.orderCode ?? ''), req.body);
    res.status(status).json(cuerpo);
  }));

  app.get(`${base}/pedidos/:orderCode/cad-paginas`, rutaRemolques(async (req, res) => {
    const resultado = await servicioCad.obtenerPaginas(String(req.params.orderCode ?? ''));
    res.set('Cache-Control', 'no-store').json(resultado);
  }));

  app.get(`${base}/borradores/:orderCode`, rutaRemolques(async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await borradores.obtener(String(req.params.orderCode ?? '')));
  }));

  app.put(`${base}/borradores/:orderCode`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await borradores.guardar(String(req.params.orderCode ?? ''), req.body);
    res.status(status).json(cuerpo);
  }));

  app.delete(`${base}/borradores/:orderCode`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await borradores.descartar(String(req.params.orderCode ?? ''));
    res.status(status).json(cuerpo);
  }));

  return { servicioCad };
}

export function registrarRutasPedidos<P extends PedidoFlujo, C extends CorteFlujo>(
  app: AppExpressMinima, base: string, { pedidos, ajustes, rutaRemolques, sinOfsEnReservas }: {
    pedidos: Servicio<P, C>;
    ajustes: () => Promise<unknown>;
    rutaRemolques: EnvolturaRuta;
    sinOfsEnReservas: (codigo: string, propuesta: Awaited<ReturnType<Servicio<P, C>['propuestaStockLona']>>) => Promise<unknown>;
  }
) {
  app.get(`${base}/pedidos`, rutaRemolques(async (req, res) => {
    const year = Number(req.query.year) || new Date().getFullYear();
    if (year < 2000 || year > 2100) throw Object.assign(new Error('El año no es válido.'), { statusCode: 400 });
    res.set('Cache-Control', 'no-store').json(await pedidos.listar(year));
  }));

  app.post(`${base}/pedidos`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await pedidos.guardar(req.body);
    res.status(status).json(cuerpo);
  }));

  // Flujo del DWG, fase 1: el borrador del plano en su carpeta y el enlace para abrirlo en ZWCAD (tgm-pedidos).
  app.post(`${base}/borrador-corte`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await pedidos.borradorCorte(req.body);
    res.status(status).json(cuerpo);
  }));

  // En qué paso está el corte (borrador, confirmado, tocado después de confirmar): la pantalla pone los botones cuando tocan.
  app.get(`${base}/borrador-corte/estado`, rutaRemolques(async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await pedidos.estadoCorte(req.query.orderCode));
  }));

  // «Abrir corte» en la revisión: el enlace del DWG revisado (Iván, 26/10/2026).
  app.get(`${base}/pedidos/:orderCode/corte-dwg`, rutaRemolques(async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await pedidos.enlacesCorte(req.params.orderCode));
  }));

  app.post(`${base}/borrador-corte/confirmar`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await pedidos.confirmarCorte(req.body);
    res.status(status).json(cuerpo);
  }));

  app.get(`${base}/pedidos/:orderCode`, rutaRemolques(async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await pedidos.obtener(req.params.orderCode));
  }));

  app.get(`${base}/pedidos/:orderCode/corte`, rutaRemolques(async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await pedidos.corte(req.params.orderCode));
  }));

  app.post(`${base}/pedidos/:orderCode/corte/enviar`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await pedidos.enviarCorte(req.params.orderCode, req.body);
    res.status(status).json(cuerpo);
  }));

  // «Rehacer el PDF»: solo las presentaciones del DWG actual, sin mandar nada a la máquina (Iván, 26/10/2026).
  app.post(`${base}/pedidos/:orderCode/corte/pdf`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await pedidos.rehacerPdf(req.params.orderCode, req.body);
    res.status(status).json(cuerpo);
  }));

  registrarDescargasCorte(app, { ruta: `${base}/pedidos/:orderCode/corte`, obtener: (codigo: string) => pedidos.obtener(codigo),
    preparar: async (pedido: P) => [await pedidos.descargarCorte(pedido.orderCode)], convertir: undefined });

  app.get(`${base}/pedidos/:orderCode/corte/dxf`, rutaRemolques(async (req, res) => {
    const { filename, contents } = await pedidos.descargarCorte(req.params.orderCode);
    res.set('Cache-Control', 'no-store').type('application/dxf').attachment(filename).send(Buffer.from(contents));
  }));

  app.post(`${base}/pedidos/:orderCode/plano`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await pedidos.planoRevision(req.params.orderCode, req.body);
    res.status(status).json(cuerpo);
  }));

  app.get(`${base}/pedidos/:orderCode/destinos-entrega`, rutaRemolques(async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await catalogoEntregas(await pedidos.obtener(req.params.orderCode), await ajustes()));
  }));

  app.get(`${base}/pedidos/:orderCode/stock-lona/propuesta`, rutaRemolques(async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await sinOfsEnReservas(req.params.orderCode, await pedidos.propuestaStockLona(req.params.orderCode)));
  }));

  app.post(`${base}/pedidos/:orderCode/generar`, rutaRemolques(async (req, res) => {
    const { status, cuerpo } = await pedidos.generar(req.params.orderCode, req.body);
    res.status(status).json(cuerpo);
  }));
}

// El servidor registra estas rutas después de las de revisión, también para remolques.
export function registrarRutasProduccion(app: AppExpressMinima, base: string, servicio: Pick<Servicio<PedidoFlujo, CorteFlujo>,
  'guardarPlano' | 'produccion' | 'actualizarStockLona'>, rutaRemolques: EnvolturaRuta) {
  app.post(`${base}/pedidos/:orderCode/guardar-plano`, rutaRemolques(async (req, res) => {
    const r = await servicio.guardarPlano(req.params.orderCode, req.body); res.status(r.status).json(r.cuerpo);
  }));
  app.post(`${base}/pedidos/:orderCode/produccion`, rutaRemolques(async (req, res) => {
    const r = await servicio.produccion(req.params.orderCode, req.body); res.status(r.status).json(r.cuerpo);
  }));
  app.post(`${base}/pedidos/:orderCode/stock-lona`, rutaRemolques(async (req, res) => {
    const r = await servicio.actualizarStockLona(req.params.orderCode, req.body); res.status(r.status).json(r.cuerpo);
  }));
}

export function registrarRutasSalida<P extends PedidoFlujo, C extends CorteFlujo>(
  app: AppExpressMinima, base: string, pedidos: Servicio<P, C>, rutaRemolques: EnvolturaRuta
) {
  registrarRutasProduccion(app, base, pedidos, rutaRemolques);
  app.post(`${base}/pedidos/:orderCode/pdf`, rutaRemolques(async (req, res) => {
    const r = await pedidos.pdfPedido(req.params.orderCode, req.body);
    res.status(r.status).json(r.cuerpo);
  }));
}

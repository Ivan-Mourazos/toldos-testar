import fs from 'node:fs/promises';
import path from 'node:path';
import pdfLib from 'pdf-lib';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AppExpressMinima } from '../../flujoPedidos/rutasPedidos.ts';
import * as guardado from '../corteGuardado.ts';
import { AZUL_EUROPA } from '../lonas.ts';
import { crearFlujoBolsas } from './rutas.ts';

const orderCode = 'AR2606170', savedBy = 'IVÁN', of = '0235126';
const bolsa = (cambios = {}) => ({ of, articulo: 'CAC30CM50CM', cantidad: 2, patron: 'normal', lona: AZUL_EUROPA, ...cambios });
const pedidoDe = (...inputs: ReturnType<typeof bolsa>[]) => ({ schemaVersion: 1, kind: 'bolsas', orderCode: 'AR.26.06170', cabecera: { cliente: 'PRUEBA', fecha: '2026-12-22' },
  elementos: inputs.map((input, i) => ({ id: `b${i + 1}`, input })) });
let raiz: string;
beforeEach(async () => {
  await fs.mkdir('tmp', { recursive: true });
  raiz = await fs.mkdtemp(path.resolve('tmp/bolsas-flujo-'));
  await fs.mkdir(path.join(raiz, 'maquina/2026/DXF'), { recursive: true });
});
afterEach(async () => { vi.restoreAllMocks(); await fs.rm(raiz, { recursive: true, force: true }); });

function preparar(otro: string | null = null) {
  const ajustes = async () => ({
    productionEnabled: true, remolquesRevisionDirectory: path.join(raiz, 'pedidos'), draftsDirectory: path.join(raiz, 'fichas'),
    corteDirectoEnabled: true, corteMaquinaDxfDirectory: path.join(raiz, 'maquina/{YYYY}/DXF'), corteMaquinaCmtDirectory: path.join(raiz, 'maquina/{YYYY}'), corteLonaPlanoDirectory: path.join(raiz, 'planos'),
    corteLonaDxfDirectory: path.join(raiz, 'DXFs'), remolquesPlanteamientosDirectory: path.join(raiz, 'pdf'),
    corteBorradoresDirectory: path.join(raiz, 'borradores'), corteBorradoresRed: String.raw`\\prueba\borradores`,
  });
  return crearFlujoBolsas({
    ajustes, tecnicos: [savedBy], otroProducto: async () => otro,
    oda: { disponible: false, convertir: async b => Buffer.from(b) },
    coordina: { statusOf: async () => ({ disponible: true, ofs: { [of]: { estado: 'aprobada' } } }) },
    stockLona: { stock: { reset: vi.fn(), getStock: async () => [{ code: AZUL_EUROPA.codigo, disponible: 100 }] }, coordina: { enviarStockLona: vi.fn(async () => ({ ok: true })) }, resolverTela: async () => AZUL_EUROPA.nombre },
    presentacionesPdf: async () => { const pdf = await pdfLib.PDFDocument.create(); pdf.addPage(); return pdf.save(); },
  });
}

it('de la ficha a la máquina: borrador, corte confirmado, revisión, plano, PDF y un solo DXF y CMT a la máquina', async () => {
  const { pedidos, borradores } = preparar(), pedido = pedidoDe(bolsa(), bolsa({ articulo: 'BR260X40:55CM', cantidad: 1 }));
  expect((await borradores.guardar(orderCode, { savedBy, contenido: { pedido } })).status).toBe(200);
  expect((await pedidos.guardar({ pedido, savedBy })).status).toBe(200);
  expect(await borradores.obtener(orderCode)).toBeNull();
  expect(await pedidos.obtener(orderCode)).toMatchObject({ kind: 'bolsas', entregaActual: 10, summary: { models: ['Bolsa de elevación'], awnings: 2 } });
  expect(await pedidos.borradorCorte({ pedido, savedBy, regenerar: true })).toMatchObject({ status: 200 });
  // Del plano se lee solo el corte: ni las hojas ni la raya del orillo dejan avisos.
  expect(await pedidos.confirmarCorte({ orderCode, savedBy })).toMatchObject({ status: 200, cuerpo: { confirmado: { por: savedBy } } });
  expect(await pedidos.guardar({ pedido, savedBy, confirmOverwrite: true })).toMatchObject({ status: 200 });
  const propuesta = await pedidos.propuestaStockLona(orderCode);
  expect(propuesta.lonas.map((l: { codigo: string }) => l.codigo).sort()).toEqual(['CORDUR33NEGRP160', 'LAC900AZEUP300']);
  const hecho = await pedidos.produccion(orderCode, { savedBy, confirmarMaquina: true, confirmPlanoOverwrite: true });
  expect(hecho).toMatchObject({ status: 200, cuerpo: { hechos: ['PDF', 'Plano', 'DXF y CMT a la máquina'] } });
  expect(JSON.stringify(hecho.cuerpo)).not.toContain('no van a la máquina');
  expect((await pedidos.obtener(orderCode)).status).toBe('PRODUCED');
  expect(await fs.readdir(path.join(raiz, 'maquina/2026/DXF'))).toEqual(['AR2606170.dxf']);
});

it('con una duda abierta no deja guardar para revisión ni abrir el corte', async () => {
  const { pedidos } = preparar(), pedido = pedidoDe(bolsa({ articulo: 'BR250X35:50CM' }));
  await expect(pedidos.guardar({ pedido, savedBy })).rejects.toThrow('marcas');
  await expect(pedidos.borradorCorte({ pedido, savedBy })).rejects.toThrow('marcas');
});

it('no permite guardar sobre un pedido de otro producto', async () => {
  await expect(preparar('puertas').pedidos.guardar({ pedido: pedidoDe(bolsa()), savedBy })).rejects.toMatchObject({ statusCode: 409 });
});

it('las rutas que sacan el corte lo preparan antes en su hilo; las de consulta no esperan', async () => {
  const rutas = new Map<string, (...a: never[]) => unknown>(), prepararCorte = vi.spyOn(guardado, 'prepararCorte');
  const ruta = (metodo: string) => (url: string, f: never) => rutas.set(`${metodo} ${url}`, f);
  const app: AppExpressMinima = { get: ruta('GET'), post: ruta('POST'), put: ruta('PUT'), delete: ruta('DELETE') } as never;
  const flujo = preparar();
  flujo.registrar(app, { rutaRemolques: manejar => manejar, sinOfsEnReservas: async (_, propuesta) => propuesta });
  expect([...rutas.keys()].every(r => r.includes(' /api/bolsas/'))).toBe(true);
  const pedir = async (cual: string, req: object) => {
    const res = { status: () => res, set: () => res, json: vi.fn() };
    await rutas.get(cual)!(...[{ params: {}, query: {}, ...req }, res, vi.fn()] as never[]);
    return res.json.mock.calls[0][0];
  };
  await pedir('POST /api/bolsas/pedidos', { body: { pedido: pedidoDe(bolsa({ cantidad: 3 })), savedBy } });
  expect(prepararCorte).toHaveBeenCalled();
  prepararCorte.mockClear();
  await pedir('GET /api/bolsas/pedidos/:orderCode', { params: { orderCode } });
  await pedir('GET /api/bolsas/pedidos', {});
  expect(prepararCorte).not.toHaveBeenCalled();
  await pedir('GET /api/bolsas/pedidos/:orderCode/corte', { params: { orderCode } });
  expect(prepararCorte).toHaveBeenCalled();
});

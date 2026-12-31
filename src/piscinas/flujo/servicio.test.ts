import fs from 'node:fs/promises';
import path from 'node:path';
import pdfLib from 'pdf-lib';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import leyendaCorte from '../../domain/corteLona/plantillas/leyenda-corte.json';
import { registrosDxf, numero, valor } from '../../domain/corteLona/dxfTestHelpers.js';
import type { AppExpressMinima } from '../../flujoPedidos/rutasPedidos.ts';
import { catalogoEntregas } from '../../entregasRps.js';
import { AR2605269 } from '../casos.ts';
import { crearFlujoPiscinas } from './rutas.ts';

const orderCode = 'AR2605269', savedBy = 'IVÁN', of = '0234001';
const lona = { codigo: 'RECOVEAZCLP250', nombre: 'RECOVER AZUL CLARO', rollo: 250 };
// Rejilla del plano de la oficina, igual que en la prueba de desagües.
// La opción 1 va sola a la máquina. Con los dos repartos habría dos juegos de ranuras.
const input = { ...AR2605269, of, lona, reparto: 'largo', rejilla: { lado: 0, ancho: 30, largo: 767, distancia: 218, material: 'PANPISCINA' } };
const pedido = { schemaVersion: 1, kind: 'piscinas', orderCode: 'AR.26.05269', cabecera: { cliente: 'PRUEBA', fecha: '2026-12-22' },
  elementos: [{ id: 'A', input }] };
let raiz: string;
beforeEach(async () => {
  await fs.mkdir('tmp', { recursive: true });
  raiz = await fs.mkdtemp(path.resolve('tmp/piscinas-'));
  await fs.mkdir(path.join(raiz, 'maquina/2026/DXF'), { recursive: true });
  await fs.mkdir(path.join(raiz, 'rps'));
});
afterEach(async () => { await fs.rm(raiz, { recursive: true, force: true }); });

function preparar(otro: string | null = null, reservaActiva = false) {
  const ajustes = async () => ({
    productionEnabled: true, remolquesRevisionDirectory: path.join(raiz, 'pedidos'), draftsDirectory: path.join(raiz, 'fichas'),
    corteDirectoEnabled: true, corteMaquinaDxfDirectory: path.join(raiz, 'maquina/{YYYY}/DXF'), corteMaquinaCmtDirectory: path.join(raiz, 'maquina/{YYYY}'), corteLonaPlanoDirectory: path.join(raiz, 'planos'),
    corteLonaDxfDirectory: path.join(raiz, 'DXFs'), remolquesPlanteamientosDirectory: path.join(raiz, 'pdf'),
    rpsUploadDirectory: path.join(raiz, 'rps'), corteBorradoresDirectory: path.join(raiz, 'borradores'), corteBorradoresRed: String.raw`\\prueba\borradores`,
  });
  const enviarStockLona = vi.fn(async () => ({ ok: true }));
  const getStock = vi.fn(async () => [{ code: lona.codigo, disponible: 0 }]);
  const flujo = crearFlujoPiscinas({
    ajustes, tecnicos: [savedBy], otroProducto: async () => otro, reservaActiva,
    oda: { disponible: false, convertir: async b => Buffer.from(b) },
    coordina: { statusOf: async () => ({ disponible: true, ofs: { [of]: { estado: 'aprobada' } } }) },
    stockLona: { stock: { reset: vi.fn(), getStock }, coordina: { enviarStockLona }, resolverTela: async () => lona.nombre },
    presentacionesPdf: async () => { const pdf = await pdfLib.PDFDocument.create(); pdf.addPage(); return pdf.save(); },
  });
  return { ...flujo, ajustes, enviarStockLona, getStock };
}

it('5269 guarda, confirma el borrador y entrega el plano, el PDF con sus datos y el corte a la máquina', async () => {
  const { pedidos, ajustes, borradores } = preparar();
  expect((await borradores.guardar(orderCode, { savedBy, contenido: { pedido } })).status).toBe(200);
  expect((await pedidos.guardar({ pedido, savedBy })).status).toBe(200);
  expect(await borradores.obtener(orderCode)).toBeNull();
  const guardado = await pedidos.obtener(orderCode);
  expect(guardado).toMatchObject({ kind: 'piscinas', entregaActual: 10, summary: { models: ['Lona Piscina'] } });
  expect(await fs.readdir(path.join(raiz, 'pedidos/piscinas'))).toContain(orderCode + '.json');
  expect(await pedidos.borradorCorte({ pedido, savedBy, regenerar: true })).toMatchObject({ status: 200 });
  expect(await pedidos.confirmarCorte({ orderCode, savedBy })).toMatchObject({ status: 200, cuerpo: { confirmado: { por: savedBy } } });
  expect(await pedidos.guardar({ pedido, savedBy, confirmOverwrite: true })).toMatchObject({ status: 200 });
  expect((await pedidos.obtener(orderCode)).corteConfirmado?.por).toBe(savedBy);
  expect(await pedidos.produccion(orderCode, { savedBy, confirmarMaquina: true, confirmPlanoOverwrite: true })).toMatchObject({
    status: 200, cuerpo: { hechos: ['PDF', 'Plano', 'DXF y CMT a la máquina', 'Reserva simulada'] },
  });
  expect(await fs.readdir(path.join(raiz, 'rps'))).toEqual([]);
  const generado = await pedidos.obtener(orderCode);
  expect(generado.status).toBe('PRODUCED');
  expect((await catalogoEntregas(generado, {})).existentes).toMatchObject([{ numero: 10, modelos: ['Lona Piscina'] }]);
  expect((await catalogoEntregas(guardado, await ajustes())).existentes).toMatchObject([{ numero: 10, origen: 'Web', ofs: [of], modelos: ['Lona Piscina'] }]);
  const dxf = await fs.readFile(path.join(raiz, 'maquina/2026/DXF/AR2605269.dxf'), 'latin1');
  // La leyenda del corte también tiene líneas DISCO1, antes de las piezas.
  const entidades = registrosDxf(dxf).slice(leyendaCorte.length);
  const arcos = entidades.filter(r => r.tipo === 'ARC' && valor(r, 8) === 'CUTTER');
  expect(arcos).toHaveLength(152);
  for (const arco of arcos) expect((numero(arco, 51) - numero(arco, 50) + 360) % 360).toBeCloseTo(180);
  const extremos = entidades.filter(r => r.tipo === 'LINE' && valor(r, 8) === 'DISCO1').flatMap(r => [numero(r, 10), numero(r, 11)]);
  expect((Math.max(...extremos) - Math.min(...extremos)) / 1000).toBeCloseTo(17.52, 3);
});

it('con la reserva encendida escribe el XLS de la OF y pregunta antes de sustituirlo', async () => {
  const { pedidos } = preparar(null, true);
  await pedidos.guardar({ pedido, savedBy });
  const xls = path.join(raiz, 'rps', of + '.xls'), entrada = { savedBy, confirmarMaquina: true, confirmPlanoOverwrite: true };
  await fs.writeFile(xls, 'anterior');
  expect(await pedidos.produccion(orderCode, entrada)).toMatchObject({ status: 409, cuerpo: { needsConfirmation: true, paso: 'Reserva en RPS', existing: [of + '.xls'] } });
  expect(await fs.readFile(xls, 'utf8')).toBe('anterior');
  expect((await pedidos.obtener(orderCode)).status).not.toBe('PRODUCED');
  expect(await pedidos.produccion(orderCode, { ...entrada, confirmReservaOverwrite: true })).toMatchObject({
    status: 200, cuerpo: { hechos: ['PDF', 'Plano', 'DXF y CMT a la máquina', 'Reserva en RPS'] } });
  expect(await fs.readFile(xls, 'latin1')).toContain(of + '\tRECOVEAZCLP250\t18');
});

it('avisa de la falta de lona en producción y vuelve a comprobarla al reponer el stock', async () => {
  const { pedidos, getStock, enviarStockLona } = preparar();
  await pedidos.guardar({ pedido, savedBy });
  const propuesta = await pedidos.propuestaStockLona(orderCode);
  expect(propuesta).toMatchObject({ ofs: [of], lonas: [{ codigo: lona.codigo, ml: 17.52, ofs: [of] }], porElegir: [] });
  const resultado = await pedidos.produccion(orderCode, { savedBy, confirmarMaquina: true, confirmPlanoOverwrite: true });
  expect(resultado).toMatchObject({ status: 200, cuerpo: { stockLona: { faltas: [{ codigo: lona.codigo, necesita: 17.52 }] } } });
  expect(enviarStockLona).toHaveBeenCalledWith(expect.objectContaining({ pedido: orderCode, entrega: 10, faltas: [expect.objectContaining({ codigo: lona.codigo })] }));
  getStock.mockResolvedValue([{ code: lona.codigo, disponible: 20 }]);
  expect(await pedidos.actualizarStockLona(orderCode, { savedBy, lonasAprobadas: propuesta.lonas }))
    .toMatchObject({ status: 200, cuerpo: { stockLona: { faltas: [] } } });
  expect(getStock).toHaveBeenCalledTimes(2);
  expect(enviarStockLona).toHaveBeenLastCalledWith(expect.objectContaining({ pedido: orderCode, entrega: 10, faltas: [] }));
});

it('registra las rutas de corte, CAD, borradores y producción en piscinas', () => {
  const rutas: string[] = [];
  const ruta = (metodo: string) => (url: string) => rutas.push(metodo + ' ' + url);
  const app: AppExpressMinima = { get: ruta('GET'), post: ruta('POST'), put: ruta('PUT'), delete: ruta('DELETE') };
  preparar().registrar(app, { rutaRemolques: manejar => manejar, sinOfsEnReservas: async (_, propuesta) => propuesta });
  expect(rutas.every(r => r.includes(' /api/piscinas/'))).toBe(true);
  expect(new Set(rutas).size).toBe(rutas.length);
  expect(rutas).toEqual(expect.arrayContaining([
    'GET /api/piscinas/pedidos', 'POST /api/piscinas/borrador-corte', 'PUT /api/piscinas/borradores/:orderCode',
    'GET /api/piscinas/pedidos/:orderCode/cad-paginas', 'GET /api/piscinas/pedidos/:orderCode/corte/cmt',
    'GET /api/piscinas/pedidos/:orderCode/stock-lona/propuesta', 'POST /api/piscinas/pedidos/:orderCode/stock-lona',
    'POST /api/piscinas/pedidos/:orderCode/produccion', 'POST /api/piscinas/pedidos/:orderCode/papelera',
  ]));
});

it.each(['puertas', 'toldos', 'remolques'])('no permite guardar ni crear un borrador sobre un pedido de %s', async otro => {
  const { pedidos, borradores } = preparar(otro);
  await expect(pedidos.guardar({ pedido, savedBy })).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining(otro) });
  await expect(borradores.guardar(orderCode, { savedBy, contenido: { pedido } })).rejects.toMatchObject({ statusCode: 409 });
});

import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import pdfLib from 'pdf-lib';
import revision from './domain/corteLona/fixtures/revision-AR2604784.json' with { type: 'json' };
import { calculateOrder } from './domain/rules.js';
import { registrarEstructuraToldos } from './estructuraToldos.js';
import { catalogoEntregas } from './entregasRps.js';

let raiz;
beforeEach(async () => {
  await fs.mkdir('tmp', { recursive: true });
  raiz = await fs.mkdtemp(path.resolve('tmp/estructura-toldos-'));
});
afterEach(() => fs.rm(raiz, { recursive: true, force: true }));

function routes(pedido, productionEnabled = true) {
  const rutas = new Map(), res = { json: vi.fn(), set: vi.fn().mockReturnThis(), send: vi.fn() };
  const app = { get: (ruta, f) => rutas.set('GET ' + ruta, f), post: (ruta, f) => rutas.set('POST ' + ruta, f) };
  const ajustes = { productionEnabled, planteamientosDirectory: path.join(raiz, 'plan'), reviewDirectory: path.join(raiz, 'anual', '{YYYY}', 'TOLDOS') };
  registrarEstructuraToldos(app, { obtener: async () => pedido, ajustes: async () => ajustes,
    calcular: calculateOrder, opcionesPdf: () => ({}), enviarPdf: (r, pdf, nombre) => r.send({ pdf, nombre }) });
  async function pedir(metodo) {
    await rutas.get(metodo + ' /api/reviews/:orderCode/estructura')({ params: { orderCode: pedido.orderCode } }, res, error => { throw error; });
  }
  return { pedir, res, ajustes };
}

it.each([[undefined, ''], [2, '-2']])('solo imprime y guarda la estructura de la entrega %s con sus dos nombres', async (entregaActual, anual) => {
  const pedido = { ...structuredClone(revision), status: 'PENDING_REVIEW', production: null, entregaActual, corteConfirmado: { plano: path.join(raiz, 'no-existe.dwg') } };
  const copia = structuredClone(pedido);
  const { pedir, res, ajustes } = routes(pedido);
  const nombre = pedido.orderCode + '-' + (entregaActual ?? 1) + ' (estructura).pdf';
  const editar = path.join(raiz, 'anual', '2026', 'TOLDOS', pedido.orderCode + '.pdf');
  await fs.mkdir(path.dirname(editar), { recursive: true });
  await fs.writeFile(editar, 'Ficha editable');
  await pedir('GET');
  expect(res.send).toHaveBeenCalledWith({ pdf: expect.any(Uint8Array), nombre });
  expect((await pdfLib.PDFDocument.load(res.send.mock.calls[0][0].pdf)).getPageCount()).toBe(1);
  await expect(fs.readdir(path.join(raiz, 'plan'))).rejects.toMatchObject({ code: 'ENOENT' });
  await pedir('POST');
  const planteamiento = path.join(ajustes.planteamientosDirectory, nombre);
  const anualGuardado = path.join(path.dirname(editar), pedido.orderCode + anual + ' (estructura).pdf');
  expect(await fs.readFile(planteamiento)).toEqual(await fs.readFile(anualGuardado));
  await fs.writeFile(planteamiento, 'PDF anterior');
  await pedir('POST');
  expect(await fs.readFile(planteamiento)).toEqual(await fs.readFile(anualGuardado));
  expect(await fs.readFile(editar, 'utf8')).toBe('Ficha editable');
  expect(await catalogoEntregas(pedido, ajustes)).toMatchObject({ existentes: [] });
  expect(pedido).toEqual(copia);
});

it('explica el cambio de tela y respeta la simulación al guardar', async () => {
  const soloTela = structuredClone(revision);
  soloTela.order.awnings[0].model = 'CAMBIO TELA';
  await expect(routes(soloTela).pedir('GET')).rejects.toMatchObject({ statusCode: 409, message: 'Esta entrega solo lleva tela.' });
  await expect(routes(revision, false).pedir('POST')).rejects.toMatchObject({ statusCode: 403 });
});

import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { calculateOrder } from './domain/rules.js';
import revision from './domain/corteLona/fixtures/revision-AR2604784.json' with { type: 'json' };
import { registrarReservaToldos } from './reservaToldos.js';
import { normalizeOrder } from './domain/validation.js';
import { normalizeOf } from './reviewRules.js';
import { createReviewPackage } from './workflow.js';

const of = normalizeOf(revision.order.awnings[0].of);
let raiz;
beforeEach(async () => {
  await fs.mkdir('tmp', { recursive: true });
  raiz = await fs.mkdtemp(path.resolve('tmp/reserva-toldos-'));
  await fs.mkdir(path.join(raiz, 'rps', 'procesados'), { recursive: true });
  await fs.mkdir(path.join(raiz, 'plan'));
});
afterEach(() => fs.rm(raiz, { recursive: true, force: true }));

function montar({ estado = 'aprobada', productionEnabled = true, ...datos } = {}) {
  let pedido = { ...structuredClone(revision), status: 'TERMINADO_SIN_GENERAR', production: null, entregaActual: 2, ofsSeleccionadas: [of], ...datos };
  const rutas = new Map();
  const ajustes = { productionEnabled, reviewDirectory: raiz, planteamientosDirectory: path.join(raiz, 'plan'), rpsUploadDirectory: path.join(raiz, 'rps') };
  registrarReservaToldos({ post: (ruta, f) => rutas.set(ruta, f) }, {
    obtener: async () => pedido, ajustes: async () => ajustes, calcular: calculateOrder,
    estadoOfs: async ofs => ({ disponible: true, ofs: Object.fromEntries(ofs.map(o => [o, { estado }])) }),
    apuntar: async (_codigo, reservas) => { pedido = { ...pedido, reservasAparte: { ...pedido.reservasAparte, ...reservas } }; },
    esperarCarpetas: async () => [],
  });
  async function pedir(body = {}) {
    const res = { codigo: 200, status(c) { this.codigo = c; return this; }, json(c) { this.cuerpo = c; return this; } };
    let error;
    await rutas.get('/api/reviews/:orderCode/reserva')({ params: { orderCode: pedido.orderCode }, body: { savedBy: 'IVÁN', includeNonAcrylicFabrics: true, ...body } }, res, e => { error = e; });
    if (error) throw error;
    return { status: res.codigo, cuerpo: res.cuerpo };
  }
  return { pedir, pedido: () => pedido };
}
const rps = () => path.join(raiz, 'rps', `${of}.xls`);

it('reserva el material de un pedido terminado sin generar y lo deja apuntado sin cambiar su estado', async () => {
  const { pedir, pedido } = montar();
  expect(await pedir()).toMatchObject({ status: 200, cuerpo: { ok: true, mensaje: `Reserva de material enviada a RPS: OF ${of}.` } });
  expect(await fs.readFile(rps())).toEqual(await fs.readFile(path.join(raiz, 'plan', `${revision.orderCode}-2-${of}.xls`)));
  expect(pedido()).toMatchObject({ status: 'TERMINADO_SIN_GENERAR', reservasAparte: { [of]: { usuario: 'IVÁN', file: { type: 'rps', filename: `${of}.xls` } } } });
});

it('pregunta por las telas no acrílicas antes de escribir', async () => {
  const { pedir } = montar();
  expect(await pedir({ includeNonAcrylicFabrics: undefined })).toMatchObject({ status: 409, cuerpo: { needsFabricConfirmation: true } });
  await expect(fs.stat(rps())).rejects.toMatchObject({ code: 'ENOENT' });
});

it.each(['subida', 'procesados', 'apuntada', 'entrega'])('avisa si la reserva ya está hecha (%s) y solo la repite al confirmarlo', async donde => {
  const { pedir } = montar({
    ...(donde === 'apuntada' && { reservasAparte: { [of]: { fecha: '2026-12-28T10:00:00Z', usuario: 'JAIME', file: {} } } }),
    ...(donde === 'entrega' && { entregas: [{ numero: 1, ofs: [of], datos: {}, archivos: [{ type: 'rps', of, filename: `${of}.xls` }] }] }),
  });
  if (donde === 'subida') await fs.writeFile(rps(), 'anterior');
  if (donde === 'procesados') await fs.writeFile(path.join(raiz, 'rps', 'procesados', `${of}.xls`), 'anterior');
  const aviso = await pedir();
  expect(aviso).toMatchObject({ status: 409, cuerpo: { reservaExistente: true, existing: [expect.stringContaining(of)] } });
  if (donde === 'subida') expect(await fs.readFile(rps(), 'utf8')).toBe('anterior');
  else await expect(fs.stat(rps())).rejects.toMatchObject({ code: 'ENOENT' });
  expect(await pedir({ confirmarReserva: true })).toMatchObject({ status: 200 });
  expect((await fs.stat(rps())).size).toBeGreaterThan(100);
});

it('no reserva sin aprobar, sin técnico ni en simulación', async () => {
  await expect(montar({ estado: 'por_revisar' }).pedir()).rejects.toMatchObject({ statusCode: 409 });
  await expect(montar().pedir({ savedBy: '' })).rejects.toMatchObject({ statusCode: 400 });
  await expect(montar({ productionEnabled: false }).pedir()).rejects.toMatchObject({ statusCode: 403 });
  await expect(fs.stat(rps())).rejects.toMatchObject({ code: 'ENOENT' });
});

it('si no se puede apuntar, dice que la reserva ya está enviada', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const rutas = new Map(), pedido = { ...structuredClone(revision), status: 'PENDING_REVIEW', production: null };
  registrarReservaToldos({ post: (r, f) => rutas.set(r, f) }, { obtener: async () => pedido,
    ajustes: async () => ({ productionEnabled: true, reviewDirectory: raiz, planteamientosDirectory: path.join(raiz, 'plan'), rpsUploadDirectory: path.join(raiz, 'rps') }),
    calcular: calculateOrder, estadoOfs: async ofs => ({ disponible: true, ofs: Object.fromEntries(ofs.map(o => [o, { estado: 'pasada' }])) }),
    apuntar: async () => { throw new Error('disco'); }, esperarCarpetas: async () => [] });
  const next = vi.fn();
  await rutas.get('/api/reviews/:orderCode/reserva')({ params: { orderCode: pedido.orderCode }, body: { savedBy: 'IVÁN', includeNonAcrylicFabrics: true } }, {}, next);
  expect(next.mock.calls[0][0].message).toContain('ya está enviada a RPS');
  error.mockRestore();
});

it('volver a guardar el pedido conserva la reserva apuntada', () => {
  const order = normalizeOrder(revision.order);
  const existing = { ...structuredClone(revision), status: 'PENDING_REVIEW', production: null, reservasAparte: { [of]: { usuario: 'IVÁN' } } };
  expect(createReviewPackage({ order, calculation: calculateOrder(order), existing })).toMatchObject({ reservasAparte: { [of]: { usuario: 'IVÁN' } } });
});

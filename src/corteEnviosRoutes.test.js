import express from 'express';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import revision from './domain/corteLona/fixtures/revision-AR2604784.json' with { type: 'json' };
import { crearEstadoCorteLona } from './corteLonaEstado.js';
import { generarCorteLona } from './domain/corteLona/index.js';
import { exigirCorteAlDia, prepararArchivosCorte } from './corteLonaArchivos.js';
import { registrarRutasEnviosCorte } from './corteEnviosRoutes.js';

let server, url, raiz, pedido, settings, aprobada, guardar, dwg;
beforeEach(async () => {
  dwg = null;
  raiz = await fs.mkdtemp(path.resolve('tmp/rutas-envios-'));
  pedido = structuredClone(revision);
  pedido.order.technician = 'IVÁN';
  pedido.corteLona = crearEstadoCorteLona(pedido.order, { resultado: generarCorteLona(pedido.order, { ofStockSacos: '0230811' }), ofStockSacos: '0230811' });
  settings = { productionEnabled: true, corteDirectoEnabled: true, corteMaquinaDxfDirectory: path.join(raiz, 'maquina/{YYYY}/DXF'), corteMaquinaCmtDirectory: path.join(raiz, 'maquina/{YYYY}'), corteLonaDxfDirectory: path.join(raiz, '{YYYY}/DXFs') };
  aprobada = true;
  guardar = vi.fn(async (actualizado) => { pedido = actualizado; });
  const app = express();
  app.use(express.json());
  registrarRutasEnviosCorte(app, {
    ruta: '/api/reviews/:orderCode/corte-lona', obtener: async () => pedido, ajustes: async () => settings,
    contexto: (p) => ({ order: p.order, elementos: p.order.awnings.map((a) => ({ letter: 'A', of: a.of })), comprobarCorte: () => exigirCorteAlDia(p.order, p.corteLona) }),
    preparar: async (p) => (await prepararArchivosCorte({ order: p.order, corteLona: p.corteLona, settings, tipo: 'corte' })).files,
    desdeDwg: async (p, cuerpo, usuario) => dwg?.(p, cuerpo, usuario) ?? null,
    convertir: () => ({ cmt: Buffer.from('CMT de prueba'), dudas: [] }),
    guardar, tecnicos: ['IVÁN'], coordina: { statusOf: async () => ({ disponible: true, ofs: { '0232568': { estado: aprobada ? 'aprobada' : 'pendiente' } } }) },
  });
  app.use((e, _req, res, _next) => res.status(e.statusCode || 500).json({ error: e.message }));
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  url = `http://127.0.0.1:${server.address().port}/api/reviews/AR2604784/corte-lona/enviar`;
});
afterEach(async () => { await new Promise((resolve) => server.close(resolve)); await fs.rm(raiz, { recursive: true, force: true }); });
const enviar = (extra = {}) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario: 'IVÁN', destino: 'dxfs', ...extra }) });

it('el pedido aprobado escribe por su acción propia y persiste el registro; repetir exige confirmación', async () => {
  expect((await enviar()).status).toBe(200);
  expect(pedido.enviosCorte[0]).toMatchObject({ usuario: 'IVÁN', destino: 'dxfs' });
  const res = await enviar();
  expect(res.status).toBe(409);
  expect((await res.json()).needsConfirmation).toBe(true);
  expect(guardar).toHaveBeenCalledTimes(1);
  expect((await enviar({ confirmOverwrite: true })).status).toBe(200);
});
// Flujo del DWG: con el corte confirmado, lo que se manda sale del DWG; si cambió, se pregunta y, aceptado, queda la nota.
it('con el corte del DWG, pregunta si cambió y manda sus archivos con la nota', async () => {
  dwg = (_p, cuerpo, usuario) => cuerpo.aceptarCambioCorte
    ? { nota: `Cambiado; lo mandó ${usuario}.`, archivos: [{ type: 'corte-lona', filename: 'AR2604784.dxf', savedPath: '', contents: Buffer.from('DEL DWG') }] }
    : { respuesta: { status: 409, cuerpo: { cambioCorte: true, error: 'Ha cambiado.' } } };
  const res = await enviar();
  expect(res.status).toBe(409);
  expect(await res.json()).toMatchObject({ cambioCorte: true });
  expect(guardar).not.toHaveBeenCalled();
  expect((await enviar({ aceptarCambioCorte: true })).status).toBe(200);
  expect(pedido.enviosCorte[0]).toMatchObject({ nota: 'Cambiado; lo mandó IVÁN.' });
  expect(await fs.readFile(path.join(raiz, '2026/DXFs/AR2604784.dxf'), 'utf8')).toBe('DEL DWG');
});
it('rechaza sin aprobación, corte viejo, sin OF, usuario inventado y simulación sin archivos', async () => {
  aprobada = false;
  expect((await enviar()).status).toBe(409);
  aprobada = true;
  pedido.order.awnings[0].width += 1;
  expect((await enviar()).status).toBe(409);
  pedido.order.awnings[0].of = '';
  expect((await enviar()).status).toBe(409);
  expect((await enviar({ usuario: 'inventado' })).status).toBe(400);
  settings.productionEnabled = false;
  expect((await enviar()).status).toBe(403);
  expect(await fs.readdir(raiz)).toEqual([]);
  expect(guardar).not.toHaveBeenCalled();
});

it('el reenvío explícito usa el original registrado aunque falte o cambie el DWG', async () => {
  settings.corteDirectoEnabled = true;
  settings.corteMaquinaDxfDirectory = path.join(raiz, '{YYYY}/maquina-dxf');
  settings.corteMaquinaCmtDirectory = path.join(raiz, '{YYYY}/maquina-cmt');
  pedido.enviosCorte = [{ archivos: [{ filename: 'AR2604784.dxf', dxfBase64: Buffer.from('DXF enviado').toString('base64') }] }];
  dwg = vi.fn(() => { throw new Error('El DWG ya no está'); });
  expect((await enviar({ destino: 'maquina', confirmarMaquina: true })).status).toBe(200);
  expect(dwg).not.toHaveBeenCalled();
  expect(await fs.readFile(path.join(raiz, '2026/maquina-dxf/AR2604784.dxf'), 'utf8')).toBe('DXF enviado');
  expect(pedido.enviosCorte.at(-1).nota).toContain('DXF original');
});

it('«DXF de corte» manda el corte de ahora, aunque haya un envío anterior', async () => {
  settings.corteDirectoEnabled = true;
  settings.corteMaquinaDxfDirectory = path.join(raiz, '{YYYY}/maquina-dxf');
  settings.corteMaquinaCmtDirectory = path.join(raiz, '{YYYY}/maquina-cmt');
  pedido.enviosCorte = [{ archivos: [{ filename: 'AR2604784.dxf', dxfBase64: Buffer.from('DXF enviado').toString('base64') }] }];
  dwg = () => ({ nota: '', archivos: [{ type: 'corte-lona', filename: 'AR2604784.dxf', savedPath: '', contents: Buffer.from('DEL DWG') }] });
  expect((await enviar({ destino: 'maquina', corteActual: true, confirmarMaquina: true })).status).toBe(200);
  expect(await fs.readFile(path.join(raiz, '2026/maquina-dxf/AR2604784.dxf'), 'utf8')).toBe('DEL DWG');
  expect(pedido.enviosCorte.at(-1).nota).toBeUndefined();
});

it('con el corte regenerado después del último envío, el botón de la máquina manda el del DWG actual', async () => {
  settings.corteDirectoEnabled = true;
  settings.corteMaquinaDxfDirectory = path.join(raiz, '{YYYY}/maquina-dxf');
  settings.corteMaquinaCmtDirectory = path.join(raiz, '{YYYY}/maquina-cmt');
  pedido.corteConfirmado = { fecha: '2026-12-29T10:34:00.000Z' };
  pedido.enviosCorte = [{ fecha: '2026-12-29T07:25:00.000Z', archivos: [{ filename: 'AR2604784.dxf', dxfBase64: Buffer.from('DXF anterior').toString('base64') }] }];
  dwg = () => ({ nota: '', archivos: [{ type: 'corte-lona', filename: 'AR2604784.dxf', savedPath: '', contents: Buffer.from('DEL DWG') }] });
  expect((await enviar({ destino: 'maquina', confirmarMaquina: true })).status).toBe(200);
  expect(await fs.readFile(path.join(raiz, '2026/maquina-dxf/AR2604784.dxf'), 'utf8')).toBe('DEL DWG');
  expect(pedido.enviosCorte.at(-1).nota).toBeUndefined();
});

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import pdfLib from 'pdf-lib';
import fixture from '../../corte/__fixtures__/AR2605132.json';
import { crearCorteRemolques } from '../../corte/archivos.js';
import { crearAlmacenPedidosRemolques } from '../almacen.ts';
import { crearServicioPedidosRemolques } from '../servicio.ts';
import type { PedidoRemolques } from '../tipos.ts';

const getStock = vi.fn(async () => [{ code: 'NS86GR38P250', disponible: 1 }]);
const prepararPdf = vi.fn();
const enviarStockLona = vi.fn(async () => ({ ok: true }));
const materialesStock = vi.fn(async () => [{ nombre: fixture.elementos[0].input.material, codigoBobina: 'NS86GR38P250' }]);
let raiz: string;
let activa: boolean;
let aprobada: boolean;
let servicio: ReturnType<typeof crearServicioPedidosRemolques>;
let almacen: ReturnType<typeof crearAlmacenPedidosRemolques>;
beforeEach(async () => {
  await fs.mkdir(path.resolve('tmp'), { recursive: true });
  raiz = await fs.mkdtemp(path.resolve('tmp/remolques-envios-'));
  vi.clearAllMocks();
  activa = true;
  aprobada = true;
  almacen = crearAlmacenPedidosRemolques({ carpeta: async () => path.join(raiz, 'pedidos') });
  await almacen.guardar(structuredClone(fixture) as PedidoRemolques);
  const ajustes = async () => ({ productionEnabled: activa, corteDirectoEnabled: true, corteMaquinaDxfDirectory: path.join(raiz, 'maquina/{YYYY}/DXF'), corteMaquinaCmtDirectory: path.join(raiz, 'maquina/{YYYY}'),
    corteLonaPlanoDirectory: path.join(raiz, 'planos'), corteLonaDxfDirectory: path.join(raiz, '{YYYY}/DXFs'),
    remolquesPlanteamientosDirectory: path.join(raiz, 'pdf'), remolquesOficinaTecnicaDirectory: path.join(raiz, '{YYYY}/oficina') });
  servicio = crearServicioPedidosRemolques({ almacen, ajustes, parametros: async () => fixture.params,
    coordina: { statusOf: async (ofs) => ({ disponible: true, ofs: Object.fromEntries(ofs.map((of) => [of, { estado: aprobada ? 'aprobada' : 'en_revision' }])) }) },
    stockLona: { stock: { reset: vi.fn(), getStock }, coordina: { enviarStockLona } },
    materialesStock, materialesPropuesta: () => [{ nombre: fixture.elementos[0].input.material, codigoBobina: 'NS86GR38P250' }],
    tecnicos: ['IVÁN'], hacerPdf: async () => { prepararPdf(); const pdf = await pdfLib.PDFDocument.create(); pdf.addPage(); return pdf.save(); },
    esPedidoDeToldos: async () => false, corte: crearCorteRemolques({ ajustes, oda: { disponible: false } }),
  });
});
afterEach(async () => { await fs.rm(raiz, { recursive: true, force: true }); });

it('descarga el DXF sin ODA ni carpetas y sin registrar un envío', async () => {
  const dxf = await servicio.descargarCorte(fixture.orderCode);
  expect(dxf.filename).toBe('AR2605132.dxf');
  expect(Buffer.from(dxf.contents).toString('latin1')).toContain('AC1018');
  expect((await servicio.obtener(fixture.orderCode)).enviosCorte).toBeUndefined();
});
it('el envío del remolque usa las comprobaciones comunes, crea DXFs y registra el historial', async () => {
  const cuerpo = { usuario: 'IVÁN', destino: 'dxfs' };
  expect((await servicio.enviarCorte(fixture.orderCode, cuerpo)).status).toBe(200);
  expect((await servicio.obtener(fixture.orderCode)).enviosCorte?.[0].destino).toBe('dxfs');
  expect((await servicio.enviarCorte(fixture.orderCode, cuerpo)).status).toBe(409);
  expect((await servicio.enviarCorte(fixture.orderCode, { ...cuerpo, confirmOverwrite: true })).status).toBe(200);
  expect((await servicio.obtener(fixture.orderCode)).enviosCorte).toHaveLength(2);
});
it('ni sin aprobación, ni sin OF, ni en simulación se manda el corte; no se crea la carpeta de la máquina', async () => {
  const cuerpo = { usuario: 'IVÁN', destino: 'maquina', corteActual: true, confirmarMaquina: true };
  aprobada = false;
  await expect(servicio.enviarCorte(fixture.orderCode, cuerpo)).rejects.toMatchObject({ statusCode: 409 });
  aprobada = true;
  await expect(servicio.enviarCorte(fixture.orderCode, cuerpo)).rejects.toThrow(/carpeta de la máquina/);
  expect(await fs.stat(path.join(raiz, 'maquina')).catch(() => null)).toBeNull();
  activa = false;
  await expect(servicio.enviarCorte(fixture.orderCode, cuerpo)).rejects.toMatchObject({ statusCode: 403 });
  const pedido = await servicio.obtener(fixture.orderCode);
  pedido.elementos[0].input.cabecera.ordenFabricacion = '';
  await almacen.guardar(pedido);
  await expect(servicio.descargarCorte(fixture.orderCode)).rejects.toThrow(/OF/);
});
it('el corte también se puede enviar después de generar los PDF y queda registrado', async () => {
  await fs.mkdir(path.join(raiz, 'pdf'), { recursive: true });
  await servicio.generar(fixture.orderCode, {});
  const pedido = await servicio.obtener(fixture.orderCode);
  expect(pedido.production?.corte).toBeUndefined();
  expect((await servicio.enviarCorte(fixture.orderCode, { usuario: 'IVÁN', destino: 'dxfs' })).status).toBe(200);
  expect((await servicio.obtener(fixture.orderCode)).status).toBe('PRODUCED');
});

it('pasar a producción guarda PDF y plano y manda a la máquina; solo entonces cierra la entrega', async () => {
  await fs.mkdir(path.join(raiz, 'pdf'), { recursive: true });
  await fs.mkdir(path.join(raiz, 'maquina/2026/DXF'), { recursive: true });
  const r = await servicio.produccion(fixture.orderCode, { savedBy: 'IVÁN', confirmarMaquina: true });
  expect(r).toMatchObject({ status: 200, cuerpo: { hechos: ['PDF', 'Plano', 'DXF y CMT a la máquina'],
    stockLona: { consultado: expect.any(String), faltas: [{ codigo: 'NS86GR38P250', necesita: 8.41, disponible: 1, ofs: ['0233152', '0233153'] }] },
  } });
  const { avisos } = r.cuerpo as { avisos: string[] };
  expect(avisos.slice(0, 2)).toEqual([
    expect.stringMatching(/^NS86GR38P250.*: faltan /), expect.stringContaining('Compras y Almacén'),
  ]);
  expect(getStock).toHaveBeenCalledBefore(prepararPdf);
  expect(prepararPdf).toHaveBeenCalledBefore(enviarStockLona);
  expect(enviarStockLona).toHaveBeenCalledWith(expect.objectContaining({
    pedido: fixture.orderCode, entrega: null, cliente: 'REMOLCAR', ofs: ['0233152', '0233153'], consultadoPor: 'IVÁN',
  }));
  const p = await servicio.obtener(fixture.orderCode);
  expect(p.status).toBe('PRODUCED');
  expect(p.enviosCorte).toHaveLength(1);
  expect(await fs.readFile(path.join(raiz, 'maquina/2026/DXF/AR2605132.dxf'), 'utf8')).toContain('AC1018');
  expect((await fs.readdir(path.join(raiz, 'pdf'))).some(f => f.endsWith('-10.pdf'))).toBe(true);
  expect((await fs.readdir(path.join(raiz, 'planos'))).some(f => f.endsWith('.dxf'))).toBe(true);
});

it('propone el corte de la entrega sin consultar stock ni producir archivos', async () => {
  const pedido = await servicio.obtener(fixture.orderCode);
  const entrega = { ...pedido, entregaActual: 11, ofsSeleccionadas: ['0233152'],
    elementos: [...pedido.elementos, { ...pedido.elementos[0], input: { ...pedido.elementos[0].input,
      cabecera: { ...pedido.elementos[0].input.cabecera, ordenFabricacion: '0233154' } } }] };
  await almacen.guardar(entrega);
  expect(await servicio.propuestaStockLona(fixture.orderCode)).toEqual({ ofs: ['0233152'], lonas: [
    { codigo: 'NS86GR38P250', descripcion: fixture.elementos[0].input.material, ml: expect.any(Number), ofs: ['0233152'], origen: 'corte' },
  ] });
  expect(getStock).not.toHaveBeenCalled();
  expect(materialesStock).not.toHaveBeenCalled();
  expect(enviarStockLona).not.toHaveBeenCalled();
  expect(prepararPdf).not.toHaveBeenCalled();
  expect(await fs.readdir(raiz)).toEqual(['pedidos']);
});
it('con el pedido ya pasado, el material corregido vuelve a CoordinaOT (Iván, 04/12/2026)', async () => {
  await fs.mkdir(path.join(raiz, 'pdf'), { recursive: true });
  await fs.mkdir(path.join(raiz, 'maquina/2026/DXF'), { recursive: true });
  expect((await servicio.produccion(fixture.orderCode, { savedBy: 'IVÁN', confirmarMaquina: true })).status).toBe(200);
  enviarStockLona.mockClear();
  await expect(servicio.actualizarStockLona(fixture.orderCode, { savedBy: 'IVÁN' })).rejects.toMatchObject({ statusCode: 400 });
  const r = await servicio.actualizarStockLona(fixture.orderCode, { savedBy: 'IVÁN', lonasAprobadas: [{ codigo: 'NS86GR38P250', ml: 5 }] });
  expect(r).toMatchObject({ status: 200, cuerpo: { ok: true, stockLona: { faltas: [{ codigo: 'NS86GR38P250', necesita: 5, disponible: 1 }] } } });
  expect(enviarStockLona).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    pedido: fixture.orderCode, entrega: 10, ofs: ['0233152', '0233153'], consultadoPor: 'IVÁN',
    lonas: [expect.objectContaining({ codigo: 'NS86GR38P250', ml: 5, origen: 'manual' })],
  }));
});
it('carpeta de la máquina inexistente o plano pendiente de sobrescribir no deja PDF ni cierra la entrega', async () => {
  await fs.mkdir(path.join(raiz, 'pdf'), { recursive: true });
  await expect(servicio.produccion(fixture.orderCode, { savedBy: 'IVÁN', confirmarMaquina: true })).rejects.toThrow(/carpeta de la máquina/);
  expect(await fs.readdir(path.join(raiz, 'pdf'))).toEqual([]);
  expect((await servicio.obtener(fixture.orderCode)).status).not.toBe('PRODUCED');
  await fs.mkdir(path.join(raiz, 'maquina/2026/DXF'), { recursive: true });
  await servicio.planoCorte(fixture.orderCode);
  const r = await servicio.produccion(fixture.orderCode, { savedBy: 'IVÁN', confirmarMaquina: true });
  expect(r).toMatchObject({ status: 409, cuerpo: { paso: 'Plano', needsConfirmation: true } });
  expect(enviarStockLona).not.toHaveBeenCalled();
  expect(await fs.readdir(path.join(raiz, 'pdf'))).toEqual([]);
  expect(await fs.readdir(path.join(raiz, 'maquina/2026/DXF'))).toEqual([]);
});
it('un PDF separado conserva el pedido pendiente y no manda DXF', async () => {
  await fs.mkdir(path.join(raiz, 'pdf'), { recursive: true });
  expect((await servicio.generar(fixture.orderCode, { savedBy: 'IVÁN', soloPdf: true })).status).toBe(200);
  const p = await servicio.obtener(fixture.orderCode);
  expect(p.status).not.toBe('PRODUCED');
  expect(p.enviosCorte).toBeUndefined();
});

it('el corte pendiente de sobrescribir no publica PDF; si cae al escribir, informa sin cerrar la entrega', async () => {
  await fs.mkdir(path.join(raiz, 'pdf'), { recursive: true });
  const carpeta = path.join(raiz, 'maquina/2026/DXF');
  await fs.mkdir(carpeta, { recursive: true });
  await fs.writeFile(path.join(carpeta, 'AR2605132.dxf'), 'corte anterior');
  expect(await servicio.produccion(fixture.orderCode, { savedBy: 'IVÁN', confirmarMaquina: true }))
    .toMatchObject({ status: 409, cuerpo: { paso: 'DXF y CMT a la máquina', needsConfirmation: true } });
  expect(await fs.readdir(path.join(raiz, 'pdf'))).toEqual([]);
  await fs.unlink(path.join(carpeta, 'AR2605132.dxf'));
  const abrir = fs.open.bind(fs);
  const fallo = vi.spyOn(fs, 'open').mockImplementation(async (destino, ...resto) => {
    if (path.dirname(String(destino)) === carpeta) throw new Error('Máquina sin conexión');
    return abrir(destino, ...resto);
  });
  try {
    expect(await servicio.produccion(fixture.orderCode, { savedBy: 'IVÁN', confirmarMaquina: true }))
      .toMatchObject({ status: 500, cuerpo: { hechos: ['PDF', 'Plano'], pendientes: ['DXF y CMT a la máquina'], error: expect.stringContaining('Máquina sin conexión') } });
    expect((await servicio.obtener(fixture.orderCode)).status).not.toBe('PRODUCED');
  } finally { fallo.mockRestore(); }
});

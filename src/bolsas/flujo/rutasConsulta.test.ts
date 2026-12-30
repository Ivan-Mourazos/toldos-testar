import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
// @ts-expect-error Express no trae tipos en este proyecto.
import express from 'express';
import { afterEach, expect, it, vi } from 'vitest';
import type { AppExpressMinima } from '../../flujoPedidos/rutasPedidos.ts';
import { AZUL_EUROPA, LONAS_SEMILLA } from '../lonas.ts';
import { registrarConsultasBolsas } from './rutasConsulta.ts';

let servidor: Server | null = null;
afterEach(() => { servidor?.close(); servidor = null; vi.restoreAllMocks(); });

async function abrir(deps: Parameters<typeof registrarConsultasBolsas>[1] = {}) {
  const app = express();
  app.use(express.json());
  registrarConsultasBolsas(app as unknown as AppExpressMinima, deps);
  const abierto: Server = app.listen(0);
  servidor = abierto;
  await new Promise(listo => abierto.once('listening', listo));
  const base = `http://127.0.0.1:${(abierto.address() as AddressInfo).port}/api/bolsas`;
  return async (ruta: string, cuerpo?: unknown) => {
    const r = await fetch(base + ruta, cuerpo === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
    return { status: r.status, cuerpo: await r.json() };
  };
}
const cliente = { codigo: '000001', nombre: 'BATIC SYSTEM S.L' };
const bolsa = (articulo: string, cantidad = 1) => ({ of: '0234001', articulo, cantidad, patron: 'normal', lona: AZUL_EUROPA });
const pedido = (...inputs: ReturnType<typeof bolsa>[]) => ({ schemaVersion: 1, kind: 'bolsas', orderCode: 'AR2606170', elementos: inputs.map((input, i) => ({ id: `b${i}`, input })) });

it('busca el pedido en RPS y da sus bolsas, su patrón y lo que no es bolsa', async () => {
  const filas = [{ CodArticle: 'CAC30CM50CM', Quantity: 15, Description: 'BOLSA', Comment: 'COLOR AZUL', CodManufacturingOrder: '0234001' },
    { CodArticle: 'TRAMEX', Quantity: 1, Description: 'LONA', Comment: '', CodManufacturingOrder: '0234002' }];
  const { cuerpo } = await (await abrir({ leerPedido: vi.fn(async () => ({ numero: 'AR.26.06170', fecha: '2026-12-10', cliente, filas })) as never }))('/rps-pedido?numero=AR2606170');
  expect(cuerpo.pedido).toMatchObject({ numero: 'AR.26.06170', cliente, patron: { patron: 'normal' }, bolsas: [bolsa('CAC30CM50CM', 15)], fuera: [{ articulo: 'TRAMEX' }] });
});

it('si RPS falla lo dice en claro y las lonas salen de la lista de reserva', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const falla = async () => { throw new Error('ECONNREFUSED 10.0.0.1'); };
  const pedir = await abrir({ leerPedido: falla, leerLonas: falla });
  expect(await pedir('/rps-pedido?numero=AR2606170')).toEqual({ status: 503, cuerpo: { error: 'No se ha podido leer el pedido de RPS. Prueba otra vez o añade las bolsas a mano.' } });
  expect((await pedir('/lonas')).cuerpo).toEqual({ lonas: LONAS_SEMILLA });
});

it('la vista da la hoja de cada bolsa dibujable y el corte de los dos rollos', async () => {
  const pedir = await abrir();
  const { status, cuerpo } = await pedir('/vista', { pedido: pedido(bolsa('CAC30CM50CM'), bolsa(''), bolsa('BR260X40:55CM')), cabecera: { cliente: 'X', fecha: '2026-12-22' }, tecnico: 'IVÁN' });
  expect(status).toBe(200);
  expect(cuerpo.hojas.map((h: { id: string }) => h.id)).toEqual(['b0', 'b2']);
  expect(cuerpo.hojas[0].svg).toMatch(/^<svg/);
  expect(cuerpo.avisos).toEqual([{ nivel: 'error', texto: 'Bolsa B: elige el modelo y la medida.' }]);
  expect(cuerpo.rollos).toMatchObject([{ titulo: 'PVC 900 GR AZUL EUROPA 941', ancho: 3 }, { titulo: 'CORDURA', ancho: 1.6 }]);
  // Las letras son las del pedido: la que falta no corre las demás.
  expect([...new Set(cuerpo.rollos.flatMap((r: { letras: { letra: string }[] }) => r.letras.map(l => l.letra)))].sort()).toEqual(['A', 'C']);
  expect((await pedir('/vista', { pedido: pedido() })).status).toBe(400);
});

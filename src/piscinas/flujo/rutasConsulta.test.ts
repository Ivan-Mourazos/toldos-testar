import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
// @ts-expect-error Express no trae tipos en este proyecto.
import express from 'express';
import { afterEach, expect, it, vi } from 'vitest';
import * as casos from '../casos.ts';
import { LONAS_SEMILLA } from '../lonas.ts';
import type { AppExpressMinima } from '../../puertas/flujo/rutasPedidos.ts';
import { registrarConsultasPiscinas } from './rutasConsulta.ts';

let servidor: Server | null = null;
afterEach(() => { servidor?.close(); servidor = null; vi.restoreAllMocks(); });

async function abrir(deps: Parameters<typeof registrarConsultasPiscinas>[1]) {
  const app = express();
  app.use(express.json());
  registrarConsultasPiscinas(app as unknown as AppExpressMinima, deps);
  const abierto: Server = app.listen(0);
  servidor = abierto;
  await new Promise(listo => abierto.once('listening', listo));
  const base = `http://127.0.0.1:${(abierto.address() as AddressInfo).port}/api/piscinas`;
  return async (ruta: string, cuerpo?: unknown) => {
    const r = await fetch(base + ruta, cuerpo === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
    return { status: r.status, cuerpo: await r.json() };
  };
}
const cliente = { codigo: '000001', nombre: 'CLIENTE DE PRUEBA' };
const fila = { CodArticle: 'PISCINARECOVER', Quantity: 1, Description: 'LONA', Comment: 'DE MEDIDAS 867 CM X 467 CM', CodManufacturingOrder: '0234001' };

it('busca el pedido en RPS y da una ficha por lona', async () => {
  const leerPedido = vi.fn(async () => ({ numero: 'AR.26.05269', fecha: '2026-09-01', cliente, filas: [fila] })) as never;
  const pedir = await abrir({ leerPedido });
  const { status, cuerpo } = await pedir('/rps-pedido?numero=AR2605269');
  expect(status).toBe(200);
  expect(leerPedido).toHaveBeenCalledWith('AR2605269');
  expect(cuerpo.pedido).toMatchObject({ numero: 'AR.26.05269', cliente, textos: ['DE MEDIDAS 867 CM X 467 CM'], lonas: [{ of: '0234001' }] });
});

it('sin pedido contesta null y si RPS falla lo dice en claro', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(await (await abrir({ leerPedido: async () => null }))('/rps-pedido?numero=x')).toEqual({ status: 200, cuerpo: { pedido: null } });
  servidor?.close();
  const { status, cuerpo } = await (await abrir({ leerPedido: async () => { throw new Error('ECONNREFUSED 10.0.0.1'); } }))('/rps-pedido?numero=AR2605269');
  expect(status).toBe(503);
  expect(cuerpo.error).toBe('No se ha podido leer el pedido de RPS. Prueba otra vez o rellena la ficha a mano.');
});

it('las lonas salen de RPS y, si no responde, de la lista de reserva', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const leerLonas = async () => [{ code: 'RECOVEAZCLP220', description: 'LONA RECOVER 1L 620 :AZUL CLARO :220 AN' }];
  expect((await (await abrir({ leerLonas }))('/lonas')).cuerpo).toEqual({ lonas: [{ codigo: 'RECOVEAZCLP220', nombre: 'RECOVER AZUL CLARO', rollo: 220 }] });
  servidor?.close();
  expect((await (await abrir({ leerLonas: async () => { throw new Error('sin RPS'); } }))('/lonas')).cuerpo).toEqual({ lonas: LONAS_SEMILLA });
});

it('la vista contesta con la hoja, y a una ficha ilegible con 400', async () => {
  const pedir = await abrir({});
  const pedido = { schemaVersion: 1, kind: 'piscinas', orderCode: 'AR.26.05269', elementos: [{ id: 'l1', input: { ...casos.AR2605269, of: '0234001' } }] };
  const { status, cuerpo } = await pedir('/vista', { pedido, cabecera: { cliente: 'X', fecha: '2026-12-22' }, tecnico: 'IVÁN' });
  expect(status).toBe(200);
  expect(cuerpo.hojas).toHaveLength(1);
  expect((await pedir('/vista', { pedido: { kind: 'puertas' } })).status).toBe(400);
});

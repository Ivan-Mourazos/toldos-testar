import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { pasarAProduccion } from '../../produccion.js';
import * as casos from '../casos.ts';
import type { FichaPiscina } from '../tipos.ts';
import { pasoReserva } from './pasoReserva.ts';

const lona = { codigo: 'RECOVEAZCLP250', nombre: 'RECOVER AZUL CLARO', rollo: 250 };
const pedido = (...ofs: string[]) => ({ orderCode: 'AR2605269', elementos: ofs.map((of, i) => ({ id: String(i), input: { ...casos.AR2605269, lona, of } as FichaPiscina })) });
let carpeta = '';
beforeEach(async () => { await fs.mkdir('tmp', { recursive: true }); carpeta = await fs.mkdtemp(path.resolve('tmp', 'reserva-')); });
afterEach(() => fs.rm(carpeta, { recursive: true, force: true }));

it('apagada no escribe nada en la carpeta de RPS y lo dice', async () => {
  const { status, cuerpo } = await pasarAProduccion([pasoReserva(pedido('0234001'), { activa: false, carpeta })]);
  expect(status).toBe(200);
  expect(cuerpo.avisos).toEqual(['Reserva en simulación: no se ha escrito en RPS. Reserva los materiales a mano.']);
  expect(await fs.readdir(carpeta)).toEqual([]);
});

it('encendida escribe un XLS por OF con la lona al medio metro', async () => {
  expect((await pasarAProduccion([pasoReserva(pedido('0234001', '0234002'), { activa: true, carpeta })])).status).toBe(200);
  expect((await fs.readdir(carpeta)).sort()).toEqual(['0234001.xls', '0234002.xls']);
  expect(await fs.readFile(path.join(carpeta, '0234001.xls'), 'latin1')).toContain('0234001\tRECOVEAZCLP250\t18');
});

it('pregunta antes de sustituir y no toca nada hasta que se confirma', async () => {
  await fs.writeFile(path.join(carpeta, '0234001.xls'), 'anterior');
  const { status, cuerpo } = await pasarAProduccion([pasoReserva(pedido('0234001', '0234002'), { activa: true, carpeta })]);
  expect(status).toBe(409);
  expect(cuerpo).toMatchObject({ needsConfirmation: true, existing: ['0234001.xls'], paso: 'Reserva en RPS' });
  expect(await fs.readdir(carpeta)).toEqual(['0234001.xls']);
  expect(await fs.readFile(path.join(carpeta, '0234001.xls'), 'utf8')).toBe('anterior');
  await pasarAProduccion([pasoReserva(pedido('0234001'), { activa: true, carpeta, confirmOverwrite: true })]);
  expect(await fs.readFile(path.join(carpeta, '0234001.xls'), 'latin1')).toContain('PIQUETACIN25MM4,\t40');
});

it('si falla otro paso no se reserva', async () => {
  const roto = { nombre: 'DXF y CMT a la máquina', preparar: async () => ({ status: 200, cuerpo: {}, ejecutar: async () => { throw new Error('sin red'); } }) };
  const { cuerpo } = await pasarAProduccion([roto, pasoReserva(pedido('0234001'), { activa: true, carpeta })]);
  expect(cuerpo.pendientes).toEqual(['DXF y CMT a la máquina', 'Reserva en RPS']);
  expect(await fs.readdir(carpeta)).toEqual([]);
});

it('avisa de lo que hay que reservar a mano y exige la carpeta', async () => {
  const p = pedido('0234001');
  p.elementos[0].input.amarre = { tipo: 'goma', distancia: 50, diametro: 10, metros: 30, ganchos: 12 };
  const { cuerpo } = await pasarAProduccion([pasoReserva(p, { activa: true, carpeta })]);
  expect(cuerpo.avisos).toHaveLength(2);
  expect(cuerpo.avisos[1]).toMatch(/^Resérvalo a mano en RPS: 12 ud de Gancho San Cristóbal/);
  await expect(pasoReserva(p, { activa: true, carpeta: '' }).preparar()).rejects.toThrow('Falta la carpeta de subida de material');
});

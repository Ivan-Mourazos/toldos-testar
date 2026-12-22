import { expect, it } from 'vitest';
import { buildOfWorkbook } from '../../domain/reservationWorkbook.js';
import * as casos from '../casos.ts';
import type { FichaPiscina } from '../tipos.ts';
import { reservaPiscinas } from './reserva.ts';

const lona = { codigo: 'RECOVEAZCLP250', nombre: 'RECOVER AZUL CLARO', rollo: 250 };
const f5269: FichaPiscina = { ...casos.AR2605269, of: '0234001', lona };
const pedido = (...fichas: FichaPiscina[]) => ({ orderCode: 'AR2605269', elementos: fichas.map((input, i) => ({ id: String(i), input })) });
const cantidades = (bloque: { materials: { code: string; quantity: number }[] }) => Object.fromEntries(bloque.materials.map(m => [m.code, m.quantity]));

it('AR.26.05269: reserva la opción que menos lona gasta, con el XLS que importa RPS', async () => {
  const { ofs, aMano } = reservaPiscinas(pedido(f5269));
  expect(ofs).toHaveLength(1);
  expect(cantidades(ofs[0])).toEqual({ RECOVEAZCLP250: 18, 'PIQUETACIN25MM4,': 40, PASABLSNEGR25MM: 40, HEBIPRHC25MM: 37, TENCARAC25MMNM: 4,
    CINTASNEGR25MM: 32, CONPISACINM8: 40, CINPVCNEGR45MM: 26.68 });
  expect(aMano).toEqual([]);
  const lineas = (await buildOfWorkbook(ofs[0])).toString('latin1').split('\r\n');
  expect(lineas[0]).toBe('OF\tARTICULO\tCANTIDAD');
  expect(lineas).toContain('0234001\tRECOVEAZCLP250\t18');
  expect(lineas).toContain('0234001\tPIQUETACIN25MM4,\t40');
});

it.each(['RECOVEAZCLP300', 'POOLAZ/NEP250', 'NS86PAZ/NEP250'])('sube al medio metro también %s, esté o no en el catálogo de toldos', codigo => {
  expect(cantidades(reservaPiscinas(pedido({ ...f5269, lona: { ...lona, codigo } })).ofs[0])[codigo]).toBe(18);
});

it('con el reparto elegido reserva sus metros', () => {
  expect(cantidades(reservaPiscinas(pedido({ ...f5269, reparto: 'corto' })).ofs[0]).RECOVEAZCLP250).toBe(19.5);
});

it('manda la cantidad escrita a mano y con cero no se reserva', () => {
  const [bloque] = reservaPiscinas(pedido({ ...f5269, materialesAMano: { CINTASNEGR25MM: 35.5, CONPISACINM8: 0, NOEXISTE: 9 } })).ofs;
  expect(cantidades(bloque)).toMatchObject({ CINTASNEGR25MM: 35.5 });
  expect(cantidades(bloque)).not.toHaveProperty('CONPISACINM8');
  expect(cantidades(bloque)).not.toHaveProperty('NOEXISTE');
});

it('dos lonas con la misma OF suman y con otra OF van aparte', () => {
  expect(cantidades(reservaPiscinas(pedido(f5269, f5269)).ofs[0])).toMatchObject({ RECOVEAZCLP250: 35.5, PASABLSNEGR25MM: 80 });
  expect(reservaPiscinas(pedido(f5269, { ...f5269, of: '0234002' })).ofs.map(b => b.of)).toEqual(['0234001', '0234002']);
});

it('lo que no tiene artículo en RPS sale aparte para reservarlo a mano', () => {
  const goma: FichaPiscina = { ...f5269, amarre: { tipo: 'goma', distancia: 50, diametro: 10, metros: 30, ganchos: 12 } };
  const { ofs, aMano } = reservaPiscinas(pedido(goma));
  expect(aMano.map(m => [m.of, m.cantidad, m.unidad])).toEqual([['0234001', 30, 'm'], ['0234001', 12, 'ud']]);
  expect(cantidades(ofs[0])).toEqual({ RECOVEAZCLP250: 18, CINPVCNEGR45MM: 26.68 });
});

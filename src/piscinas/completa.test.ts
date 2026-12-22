import { expect, it } from 'vitest';
import { calcularPiscina } from './calcular.ts';
import * as casos from './casos.ts';
import { materialesPiscina } from './materiales.ts';
import { notaFabricacion } from './nota.ts';
import { leerPedidoPiscinas } from './pedido.ts';
import type { FichaPiscina } from './tipos.ts';

const leer = (input: FichaPiscina) => leerPedidoPiscinas({ schemaVersion: 1, kind: 'piscinas', orderCode: 'AR2600000', elementos: [{ id: '1', input }] }).elementos[0].input;

it('AR.26.05269: de la ficha a la reserva y la nota', () => {
  const ficha = leer({ ...casos.AR2605269, reparto: 'corto', lona: { ...casos.AR2605269.lona, codigo: 'LONA' } });
  const calculo = calcularPiscina(ficha);
  expect(Object.fromEntries(materialesPiscina(ficha, calculo).map(m => [m.codigo, m.cantidad]))).toEqual({
    LONA: 19.04, 'PIQUETACIN25MM4,': 40, PASABLSNEGR25MM: 40, HEBIPRHC25MM: 37, TENCARAC25MMNM: 4,
    CINTASNEGR25MM: 32, CONPISACINM8: 40, CINPVCNEGR45MM: 26.68,
  });
  expect(notaFabricacion(ficha, calculo)).toEqual(expect.arrayContaining(['- 4 CARRACAS (2,5) COSIDAS (EN ESQUINAS)', '- 36 MORDAZAS (2,5) COSIDAS']));
});
it('no reserva goma de 8 si la ficha pide otra', () => {
  const ficha = leer({ ...casos.AR2605269, amarre: { tipo: 'goma', distancia: 50, diametro: 9, metros: 40, ganchos: 0 } });
  expect(materialesPiscina(ficha, calcularPiscina(ficha))[0]).toEqual({ codigo: '', nombre: 'Goma de 9 mm (código por confirmar)', cantidad: 40, unidad: 'm' });
});
it('rechaza medidas y cantidades imposibles', () => {
  expect(() => leer({ ...casos.AR2605269, forma: { tipo: 'rectangulo', largo: 1e6, ancho: 500 } })).toThrow('Lona A: revisa el largo.');
  expect(() => leer({ ...casos.AR2605269, amarre: { ...casos.AR2605269.amarre, porLado: [1e6] } as FichaPiscina['amarre'] })).toThrow('Lona A');
});
it('una piscina enorme se calcula en un momento', () => {
  const rectangulo = calcularPiscina({ ...casos.AR2605269, forma: { tipo: 'rectangulo', largo: 6000, ancho: 2500 } });
  expect(rectangulo.reparto!.panos).toHaveLength(25);
  const forma = casos.AR2605710.forma;
  if (forma.tipo !== 'poligono') throw new Error('El caso no es un polígono');
  const x4 = calcularPiscina({ ...casos.AR2605710, forma: { ...forma, lados: forma.lados.map(l => l * 4), diagonales: forma.diagonales.map(d => ({ ...d, medida: d.medida * 4 })) } });
  expect(x4.reparto!.panos.length).toBeGreaterThan(10);
}, 5000);

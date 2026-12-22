import { describe, expect, it } from 'vitest';
import { esPedidoMixto, productoDeElementos, productoDeModelos } from './producto.ts';

describe('producto de los pedidos de puertas existentes', () => {
  it('abre las lonas heredadas en System Dock sin cambiar su formato', () => {
    expect(productoDeElementos([{ input: { modelo: 'SYSTEMDOCK' } }])).toBe('systemdock');
    expect(productoDeModelos(['System Dock'])).toBe('systemdock');
  });
  it('conserva las puertas y no clasifica un pedido vacío como System Dock', () => {
    expect(productoDeElementos([])).toBe('puertas');
    expect(productoDeElementos([{ input: { modelo: 'PUERTAENR' } }])).toBe('puertas');
    expect(productoDeModelos(['Enrollable'])).toBe('puertas');
  });
  it('detecta una respuesta mixta de RPS para impedir su importación', () => {
    expect(esPedidoMixto([{ input: { modelo: 'SYSTEMDOCK' } }, { input: { modelo: 'PUERTAPLE' } }])).toBe(true);
    expect(esPedidoMixto([{ input: { modelo: 'SYSTEMDOCK' } }])).toBe(false);
    expect(esPedidoMixto([])).toBe(false);
  });
});

it('separa las cortinas sin confundirlas con toldos ni pedidos mixtos', () => {
  const cortinas = [{ input: { modelo: 'CORTINARIEL' } }, { input: { modelo: 'CORTINASINRIEL' } }] as const;
  expect(productoDeElementos(cortinas)).toBe('cortinas');
  expect(productoDeElementos([...cortinas, { input: { modelo: 'PUERTAENR' } }])).toBe('puertas');
  expect(productoDeModelos(['CORTINARIEL', 'CORTINASINRIEL'])).toBe('cortinas');
  expect(productoDeModelos(['Cortina con riel', 'Cortina sin riel'])).toBe('cortinas');
  for (const modelos of [[], ['Cortina'], ['CORTINA'], ['Enrollable', 'Cortina con riel']]) {
    expect(productoDeModelos(modelos)).toBe('puertas');
  }
});

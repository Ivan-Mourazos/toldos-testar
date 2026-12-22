import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { FichaPiscina, MaterialPiscina } from '../../piscinas/tipos';
import { corregirCantidad, MaterialesPiscina } from './MaterialesPiscina';

const materiales: MaterialPiscina[] = [
  { codigo: 'RECOVEAZCLP250', nombre: 'RECOVER AZUL CLARO', cantidad: 17.52, unidad: 'm' },
  { codigo: 'CINTASNEGR25MM', nombre: 'Cinta negra de 25 mm', cantidad: 32, unidad: 'm' },
  { codigo: '', nombre: 'Gancho San Cristóbal', cantidad: 12, unidad: 'ud' },
];
const pintar = (aMano?: FichaPiscina['materialesAMano'], lista = materiales) =>
  renderToStaticMarkup(<MaterialesPiscina materiales={lista} codigoLona="RECOVEAZCLP250" aMano={aMano} onChange={() => {}} />);
const casilla = (html: string, nombre: string) => new RegExp(`<input[^>]*aria-label="Cantidad de ${nombre}"[^>]*>`).exec(html)?.[0] ?? '';

it('enseña la cantidad calculada en gris y lo que se reserva de lona', () => {
  const html = pintar();
  expect(casilla(html, 'RECOVER AZUL CLARO')).toMatch(/placeholder="17,52".*value=""/);
  expect(html).toContain('En RPS se reservan 18 m.');
  expect(html).not.toContain('Volver a lo calculado');
});

it('la cantidad escrita a mano va en la casilla y se puede quitar', () => {
  const html = pintar({ CINTASNEGR25MM: 0, RECOVEAZCLP250: 20.25 });
  expect(casilla(html, 'RECOVER AZUL CLARO')).toContain('value="20,25"');
  expect(html).toContain('En RPS se reservan 20,5 m.');
  expect(html).toContain('No se reserva.');
  expect(html).toContain('Volver a lo calculado');
});

it('al vaciar una casilla vuelve la calculada y el cero se guarda', () => {
  expect(corregirCantidad(undefined, 'X', 35.5)).toEqual({ X: 35.5 });
  expect(corregirCantidad({ X: 35.5, Y: 1 }, 'X', null)).toEqual({ Y: 1 });
  expect(corregirCantidad({ X: 35.5 }, 'X', null)).toBeUndefined();
  expect(corregirCantidad(undefined, 'X', 0)).toEqual({ X: 0 });
});

it('lo que no tiene artículo no se edita y pide reservarlo a mano', () => {
  const html = pintar();
  expect(html).toContain('Resérvalo a mano en RPS.');
  expect(casilla(html, 'Gancho San Cristóbal')).toBe('');
});

it('sin medidas dice qué falta', () => {
  expect(pintar(undefined, [])).toContain('Los materiales salen al completar las medidas.');
});

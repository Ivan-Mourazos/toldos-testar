import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { DEFAULT_PARAMS } from '../../remolques/calc/params.ts';
import type { LonaInput } from '../../remolques/calc/lona.ts';
import { emptyLona } from '../../remolques/entradas-vacias.ts';
import type { PedidoRemolques } from '../../remolques/flujo/tipos.ts';
import { FormularioLona } from './FormularioLona';
import { cuerpoGuardar, lineasDesdePedidoGuardado } from './guardarPedido';

it('abre los campos y recupera las medidas y el cierre guardados', () => {
  const puertaLateral = { lado: 'izquierdo', desde: 'detras', distancia: 4, ancho: 90, alto: 40, cierre: 'cremallera9' } as const;
  const input = { ...emptyLona(), puertaLateral };
  const cuerpo = cuerpoGuardar([{ version: '13', tipo: 'lona', input }], DEFAULT_PARAMS, 'IVÁN', false);
  const pedido = JSON.parse(JSON.stringify(cuerpo)) as PedidoRemolques;
  const [recuperada] = lineasDesdePedidoGuardado(pedido, 'corregir', 'IVÁN', '2026-12-09');
  if (recuperada.tipo !== 'lona') throw new Error('Se esperaba una lona alta.');
  const lona = recuperada.input as LonaInput;
  expect(lona.puertaLateral).toEqual(puertaLateral);
  const formulario = renderToStaticMarkup(<FormularioLona input={lona} materiales={[]} onChange={() => {}} />);
  expect(formulario).toMatch(/aria-label="Puerta lateral"[^>]*><button[^>]+aria-pressed="false">No<\/button><button[^>]+aria-pressed="true">Sí<\/button>/);
  expect(formulario).toContain('Cremallera del 9');
  expect(formulario).toContain('Izquierdo');
  expect(formulario).toContain('Detrás');
  expect(formulario).toContain('value="90"');
  const anterior = renderToStaticMarkup(<FormularioLona input={emptyLona()} materiales={[]} onChange={() => {}} />);
  expect(anterior).toMatch(/aria-label="Puerta lateral"[^>]*><button[^>]+aria-pressed="true">No<\/button><button[^>]+aria-pressed="false">Sí<\/button>/);
  expect(anterior).not.toContain('Ancho puerta (cm)');
});

it('muestra las dos medidas de solapa y los datos editables de velcro', () => {
  const puertaLateral = { lado: 'derecho', desde: 'delante', distancia: 4, ancho: 90, alto: 40, cierre: 'velcro' } as const;
  const input = { ...emptyLona(), puertaLateral: { ...puertaLateral, anchoVelcro: 5, colorVelcro: 'Blanco' } };
  const formulario = renderToStaticMarkup(<FormularioLona input={input} materiales={[]} onChange={() => {}} />);
  expect(formulario).toContain('Largo terminado de solapas (cm)');
  expect(formulario).toMatch(/name="puertaLateral.solapas.largo"[^>]+value="40"/);
  expect(formulario).toMatch(/name="puertaLateral.solapas.ancho"[^>]+value="12,5"/);
  expect(formulario).toMatch(/name="puertaLateral.anchoVelcro"[^>]+value="5"/);
  expect(formulario).toMatch(/name="puertaLateral.colorVelcro"[^>]+value="Blanco"/);
  const sinVelcro = renderToStaticMarkup(<FormularioLona input={{ ...input, puertaLateral }} materiales={[]} onChange={() => {}} />);
  expect(sinVelcro).toContain('Indica el ancho y el color del velcro de la puerta.');
});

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
  expect(formulario).toContain('role="switch"');
  expect(formulario).toContain('checked=""');
  expect(formulario).toContain('Cremallera del 9');
  expect(formulario).toContain('Izquierdo');
  expect(formulario).toContain('Detrás');
  expect(formulario).toContain('value="90"');
  const anterior = renderToStaticMarkup(<FormularioLona input={emptyLona()} materiales={[]} onChange={() => {}} />);
  expect(anterior).not.toContain('Ancho puerta (cm)');
});

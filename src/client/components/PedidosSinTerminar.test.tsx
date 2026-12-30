import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PedidosSinTerminar } from './PedidosSinTerminar';
import { pedidosSinTerminar } from '../pedidosSinTerminar';

const nada = () => undefined;

describe('pedidos sin terminar de la portada', () => {
  it('no sale nada si no hay ningún pedido con datos', () => {
    expect(renderToStaticMarkup(<PedidosSinTerminar pedidos={{ toldos: { numero: ' ', elementos: 0 }, puertas: { numero: '', elementos: 0, cliente: '' } }} onSeguir={nada} onLimpiar={nada} />)).toBe('');
  });

  it('dice número, producto, cuántos y cliente', () => {
    expect(pedidosSinTerminar({
      piscinas: { numero: '', elementos: 1 },
      toldos: { numero: 'AR2600001', elementos: 2, cliente: 'Cliente de prueba' },
      remolques: { numero: 'AR2600002', elementos: 0 },
    })).toEqual([
      { producto: 'toldos', nombre: 'Toldos', titulo: 'AR2600001', detalle: 'Toldos · 2 toldos · Cliente de prueba' },
      { producto: 'remolques', nombre: 'Remolques', titulo: 'AR2600002', detalle: 'Remolques' },
      { producto: 'piscinas', nombre: 'Piscinas', titulo: 'Sin número', detalle: 'Piscinas · 1 lona' },
    ]);
    expect(pedidosSinTerminar({ toldos: { numero: '', elementos: 1 } }, true)[0].detalle).toBe('Embudos · 1 embudo');
  });

  it('cada fila se puede seguir y limpiar', () => {
    const html = renderToStaticMarkup(<PedidosSinTerminar pedidos={{ toldos: { numero: 'AR2600001', elementos: 1 } }} onSeguir={nada} onLimpiar={nada} />);
    expect(html).toContain('aria-label="Seguir con AR2600001: Toldos · 1 toldo"');
    expect(html).toContain('aria-label="Limpiar AR2600001, Toldos"');
  });
});

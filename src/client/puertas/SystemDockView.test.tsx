import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PuertasView } from './PuertasView';
import { REGLAS_SYSTEM_DOCK } from '../../puertas/systemDock.ts';

const pintar = (producto: 'puertas' | 'systemdock' | 'cortinas') => renderToStaticMarkup(<PuertasView producto={producto} activo={false} usuario="IVÁN" onResumenChange={() => undefined} notify={() => undefined} askForConfirmation={async () => 'cancel'} />);

describe('formulario propio de System Dock', () => {
  it('fija la lona con sus materiales y muestra solo sus campos', () => {
    const html = pintar('systemdock');
    for (const texto of ['Largo de la lona (mm)', 'Ancho de la lona (mm)', 'OF de lona', 'Confirmado con el pedido', REGLAS_SYSTEM_DOCK.material, REGLAS_SYSTEM_DOCK.color]) expect(html).toContain(texto);
    for (const texto of ['Modelo de puerta', 'Artículo indicado en RPS', 'Texto del pedido', 'Nota en el plano', 'Partes de la puerta', 'Rollo transparente', 'Añadir puerta']) expect(html).not.toContain(texto);
    expect(html).toContain(`value="${REGLAS_SYSTEM_DOCK.rollo*10}"`);
    expect(html).toContain('Añadir lona');
    // Varilla negra de 4,5 o macarrón de 8 (pedido de 03/12/2026).
    for (const texto of ['Varilla', 'Negra 4,5', 'Macarrón 8']) expect(html).toContain(texto);
  });
  it('Puertas sigue ofreciendo su selector de modelo', () => {
    expect(pintar('puertas')).toContain('Modelo de puerta');
  });
});

it('abre Cortinas y permite añadir lonas', () => {
  const html = pintar('cortinas');
  expect(html).toContain('Cliente de Cortinas');
  expect(html).toContain('Añadir lona en espejo');
  expect(html).not.toContain('Modelo de puerta');
});

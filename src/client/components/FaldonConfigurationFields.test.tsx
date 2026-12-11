import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FaldonConfigurationFields } from './FaldonConfigurationFields';
import { sanitizeAwning } from '../hooks/useDraft';
import { getMissingFields } from '../../domain/awningCompleteness.js';
import type { FaldonConfiguration } from '../types';

const noop = () => undefined;
const render = (value: FaldonConfiguration) => renderToStaticMarkup(
  <FaldonConfigurationFields value={value} onChange={noop} isMissing={() => false} />
);

describe('Ficha de faldones', () => {
  it('pide mano y medidas de pared en el lateral', () => {
    const html = render({ tipo: 'LATERAL', mano: 'MFD' });
    for (const etiqueta of ['Encuentro con el tubo', 'Separación (cm)', 'Medida desde pared (cm)', 'Medida desde centro a centro (cm)',
      'Altura del faldón atrás (cm)', 'Altura del faldón delante (cm)', 'Altura desde suelo atrás (cm)', 'Altura desde suelo delante (cm)', 'MFI', 'MFD']) {
      expect(html).toContain(etiqueta);
    }
    expect(html).toContain('role="group" aria-label="Mano"');
    expect(html).toMatch(/aria-label="Mano"[^>]*>.*>MFI<.*aria-pressed="true">MFD</);
    expect(html).toContain('role="group" aria-label="Con ventana"');
    expect(html).toContain('segmented-control is-si-no');
    expect(html).not.toContain('type="radio"');
    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toContain('Con puerta');
  });

  it('conserva la ventana sin terminar al abrir un borrador y aplica los márgenes de partida', () => {
    const awning = sanitizeAwning({ model: 'FALDON FRONTAL', faldon: { frente: 337, alturaIzq: 204, alturaDer: 204, ventana: { alto: null } } });
    expect(awning.faldon).toMatchObject({ tipo: 'FRONTAL', ventana: { alto: null, izquierda: 20, derecha: 20, abajo: 70 } });
    expect(getMissingFields(awning).map((i: { field: string }) => i.field)).toContain('faldon_ventana');
    const html = render(awning.faldon!);
    expect(html).toContain('Alto de la ventana (cm)');
    expect(html).toContain('Con puerta');
  });

  it('conserva el remate de velcro y muestra tipo, cara, ancho y la bastilla BN1', () => {
    const awning = sanitizeAwning({ model: 'FALDON FRONTAL', faldon: { remates: { izquierda: { tipo: 'BN_VELCRO' } } } });
    expect(awning.faldon?.remates?.izquierda).toMatchObject({ tipo: 'BN_VELCRO', bastilla: 1, velcro: 'SUAVE' });
    const html = render(awning.faldon!);
    for (const etiqueta of ['Remate izquierda', 'Velcro izquierda', 'Cara del velcro izquierda', 'Ancho del velcro izquierda (cm)']) {
      expect(html).toContain(etiqueta);
    }
  });
});

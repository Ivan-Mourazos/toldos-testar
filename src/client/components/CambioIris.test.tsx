import React from 'react';
import { describe, expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AwningColumn } from './AwningColumn';
import { createAwning } from '../constants';
import { sanitizeAwning, switchAwningModel } from '../hooks/useDraft';
import { normalizeRuleParameters } from '../../domain/ruleParameters.js';
import type { Awning, RuleParameters } from '../types';

// Cambio Iris (Iván, 17/12/2026): medidas como el Cambio de tela y telón como el Iris nuevo.
const noop = () => {};
const pvc = 'PVC580BL|||250|||LONA PVC 580 BLANCO :250 AN|||PLASTICA (LONA)';

function tarjeta(extra: Partial<Awning> = {}, model = 'CAMBIO IRIS') {
  const awning = { ...switchAwningModel(createAwning(), model), width: 300, projection: 250, ...extra };
  return renderToStaticMarkup(<AwningColumn awning={awning} index={0} parameters={normalizeRuleParameters() as RuleParameters} sameFabric orderFabric={pvc} onUpdate={noop} onDuplicate={noop} onRemove={noop} />);
}

describe('tarjeta del Cambio Iris', () => {
  test('pide la suma para enrolle y tubo, el telón y la cremallera nueva', () => {
    const html = tarjeta();
    for (const texto of ['Sumar para enrolle y tubo (cm)', 'Telón', 'Lona con ventana', 'Todo cristal', 'Cremallera nueva']) expect(html).toContain(texto);
    expect(html).not.toContain('Altura ventana');
    // Los laterales del telón llevan la cremallera: no se elige bastilla.
    expect(html).not.toContain('data-field="Laterales"');
  });

  test('con ventana pide su posición y su alto y dibuja la ventana', () => {
    const html = tarjeta({ curtainHasWindow: true, curtainWindowHeight: 140, curtainWindowFloorHeight: 60, curtainWindowReference: 'SUELO' });
    for (const texto of ['Medida a ventana desde', 'Suelo-ventana', 'Altura ventana']) expect(html).toContain(texto);
    expect(html.indexOf('Altura ventana')).toBeGreaterThan(html.indexOf('Telón'));
  });

  test('hasta arriba solo se ofrece en Cambio Iris con ventana y el dibujo muestra el alto calculado', () => {
    const ventana: Partial<Awning> = { curtainHasWindow: true, curtainWindowFloorHeight: 90, curtainWindowReference: 'TUBO DE CARGA' };
    expect(tarjeta()).not.toContain('Ventana hasta arriba');
    expect(tarjeta(ventana, 'IRIS')).not.toContain('Ventana hasta arriba');
    expect(tarjeta(ventana)).toContain('aria-label="Ventana hasta arriba"');
    expect(tarjeta(ventana)).toContain('Altura ventana');
    const hastaArriba = tarjeta({ ...ventana, curtainWindowToTop: true });
    expect(hastaArriba).not.toContain('Altura ventana');
    expect(hastaArriba).toContain('Ventana de 160 cm de alto');
    expect(hastaArriba).toContain('Ventana hasta arriba, sin lona por encima');
    // Q-CI03: lo sumado para enrolle y tubo también es cristal.
    expect(hastaArriba).toContain('con los 40 cm de enrolle y tubo, 200 cm de cristal');
    expect(hastaArriba).toContain('Cristal en 2 piezas');
    expect(hastaArriba.match(/>Lona<\/text>/g)).toHaveLength(1);
  });

  // Iván, 17/12/2026 (Q-CI01): el color solo se pregunta con todo cristal y cremallera nueva.
  test('con todo cristal pregunta el color de la cremallera', () => {
    expect(tarjeta({ irisGlassCurtain: true, curtainHasWindow: false })).toContain('Color cremallera');
    expect(tarjeta({ irisGlassCurtain: true, curtainHasWindow: false, cambioIrisNewZip: false })).not.toContain('Color cremallera');
    expect(tarjeta()).not.toContain('Color cremallera');
  });

  test('el Iris sigue enseñando su telón y su ventana', () => {
    const html = tarjeta({ curtainHasWindow: true, curtainWindowHeight: 140, curtainWindowFloorHeight: 60 }, 'IRIS');
    for (const texto of ['Telón', 'Altura ventana']) expect(html).toContain(texto);
    expect(html).not.toContain('Cremallera nueva');
  });
});

describe('borrador del Cambio Iris', () => {
  test('al cambiar a Cambio Iris: suma de 40 y cremallera nueva', () => {
    expect(switchAwningModel(createAwning(), 'CAMBIO IRIS')).toMatchObject({ model: 'CAMBIO IRIS', cambioTelaExtraCm: 40, cambioIrisNewZip: true });
  });

  test('al reabrir conserva telón, ventana y cremallera', () => {
    const awning = sanitizeAwning({ ...createAwning(), model: 'CAMBIO IRIS', curtainHasWindow: true, curtainWindowHeight: 150, curtainWindowFloorHeight: 40, curtainWindowReference: 'TUBO DE CARGA', cambioIrisNewZip: false });
    expect(awning).toMatchObject({ curtainHasWindow: true, curtainWindowHeight: 150, curtainWindowFloorHeight: 40, curtainWindowReference: 'TUBO DE CARGA', cambioIrisNewZip: false, cambioTelaExtraCm: 40 });
    expect(sanitizeAwning({ ...createAwning(), model: 'CAMBIO IRIS', irisGlassCurtain: true, curtainHasWindow: false, cambioIrisZipColor: 'GRIS' })).toMatchObject({ irisGlassCurtain: true, cambioIrisZipColor: 'GRIS' });
    expect(sanitizeAwning({ ...createAwning(), model: 'CAMBIO IRIS', cambioIrisZipColor: 'ROJA' }).cambioIrisZipColor).toBe('');
  });

  // Antes de este cambio un Iris con ventana perdía el alto y la posición al reabrir el borrador.
  test('un Iris con ventana conserva su alto y su posición al reabrir', () => {
    const awning = sanitizeAwning({ ...createAwning(), model: 'IRIS', curtainHasWindow: true, curtainWindowHeight: 140, curtainWindowFloorHeight: 60 });
    expect(awning).toMatchObject({ curtainWindowHeight: 140, curtainWindowFloorHeight: 60 });
  });
});

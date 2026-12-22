import { describe, expect, it } from 'vitest';
import { CON_RESTOS, TODO_EN_ROLLO } from '../../puertas/opcionesRestos.ts';
import { explicacionOpciones } from './VistaCortePuertas';

describe('Aviso de las dos opciones del corte', () => {
  it('en Puertas sigue hablando de rollo y restos', () => {
    expect(explicacionOpciones([TODO_EN_ROLLO, CON_RESTOS])).toBe('Opción 1 · Todo en el rollo. Opción 2 · Con restos, si hay un resto suficiente.');
  });
  it('en Lona Piscina dice cómo van los paños de cada opción', () => {
    expect(explicacionOpciones(['OPCIÓN 1 · MENOS LONA', 'OPCIÓN 2 · PAÑOS AL LADO CORTO'])).toBe('Opción 1 · Menos lona. Opción 2 · Paños al lado corto.');
  });
  it('con lonas de repartos distintos remite al dibujo', () => {
    expect(explicacionOpciones(['OPCIÓN 1 · MENOS LONA', 'OPCIÓN 2 · PAÑOS AL LADO CORTO', 'OPCIÓN 2 · PAÑOS PARALELOS A UN LADO']))
      .toBe('El dibujo dice cuáles son en cada lona.');
  });
});

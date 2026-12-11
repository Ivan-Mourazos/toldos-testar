import { describe, expect, it } from 'vitest';
import { calculateFaldon, mlTelaFaldon, mlCristalFaldon } from './faldonRules.js';

describe('reserva de faldones', () => {
  it('paños verticales: AR2602384 A, 250,6 × 327,1 en acrílico de 120 → 3 paños × 3,271 = 9,81 → 10 (RPS 10)', () => {
    expect(mlTelaFaldon({ ancho: 250.6, alto: 327.1 }, 120)).toBe(10);
  });
  it('frontal AR2602384 B, 342 × 214 → 3 × 2,14 = 6,42 → 6,5', () => {
    expect(mlTelaFaldon({ ancho: 342, alto: 214 }, 120)).toBe(6.5);
  });
  it('PVC de 300 que cabe en un paño', () => {
    expect(mlTelaFaldon({ ancho: 268, alto: 400 }, 300)).toBe(4);
  });
  it('cristal: la ventana a lo ancho del rollo de 140 si cabe', () => {
    expect(mlCristalFaldon({ ancho: 301, alto: 113 })).toBe(3.5); // 3,01 → 3,5
  });
  it('AR2603365 A: reserva tres largos de 144 cm para el cristal de 337 × 144', () => {
    expect(mlCristalFaldon({ ancho: 337, alto: 144 })).toBe(4.5);
  });

  it('avisa de la discrepancia entre centros sin impedir la reserva', () => {
    const r = calculateFaldon({ order: { fabric: 'ACRILI2170P120' },
      awning: { model: 'FALDON LATERAL', faldon: { tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: 245.6,
        separacion: 0, alturaAtras: 309, alturaDelante: 207.5, medidaCentroACentro: 270 } } });
    expect(r.calculation.valid).toBe(true);
    expect(r.calculation.reservedFabricMl).toBeGreaterThan(0);
    expect(r.diagnostics).toEqual([expect.objectContaining({ level: 'warn', message: expect.stringMatching(/desde centro a centro/) })]);
  });
  it('reserva los ollaos N14 de la bastilla a 20 cm de los extremos y con paso de 50 cm', () => {
    const r = calculateFaldon({
      order: { fabric: 'ACRILI2170P120' },
      awning: { model: 'FALDON LATERAL', units: 2,
        faldon: { tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: 200, alturaAtras: 240, alturaDelante: 150 } }
    });
    expect(r.materials).toContainEqual(expect.objectContaining({ code: 'OLLAOLPN14', quantity: 10 }));
  });

  it('reserva las tiras y sus centros de ollao en la misma OF del cuerpo', () => {
    const r = calculateFaldon({ order: { fabric: 'ACRILI2170P120' },
      awning: { of: '0234183', units: 2, faldon: { mano: 'MFI', medidaDesdePared: 100, alturaAtras: 245,
        alturaDelante: 200, remates: { pared: { tipo: 'BN_TIRA' }, abajo: { tipo: 'BN_TIRA', tiraConOreja: true } } } } });
    expect(r.materials).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: 'ACRILI2170P120', quantity: 13 }),
      expect.objectContaining({ code: 'OLLAOLPN14', quantity: 18 })
    ]));
  });

  it('calculateFaldon avisa si falta una medida', () => {
    const r = calculateFaldon({ order: { sameFabric: false }, awning: { id: 'a', of: '0000001', model: 'FALDON LATERAL', faldon: { tipo: 'LATERAL' } } });
    expect(r.diagnostics.some((d) => d.level === 'error')).toBe(true);
  });
});

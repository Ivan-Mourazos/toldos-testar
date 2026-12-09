import { describe, expect, it } from 'vitest';
import { piezasFaldon } from './faldon.js';

const AR2602384B = { tipo: 'FRONTAL', frente: 337, alturaIzq: 204, alturaDer: 204, ventana: { alto: 109 },
  remates: { izquierda: { tipo: 'BN_VELCRO', bastilla: 1 }, derecha: { tipo: 'BN', bastilla: 4 } } };
const por = (lineas, capa) => lineas.filter((l) => l.capa === capa);

describe('piezasFaldon', () => {
  it('acrílico: contorno 3420 × 2140 mm en ROTULADOR y ningún DISCO1 en la tela', () => {
    const [tela] = piezasFaldon({ faldon: AR2602384B, letra: 'B', esPvc: false });
    expect([Math.round(tela.largo), Math.round(tela.alto)]).toEqual([3420, 2140]);
    expect(por(tela.geometria.lineas, 'DISCO1')).toHaveLength(0);
    expect(por(tela.geometria.lineas, 'ROTULADOR').length).toBe(4 + 4 + 4); // contorno + 4 rayas (12, 8, 20, 8) + hueco
  });
  it('PVC: contorno en DISCO1, rayas en ROTULADOR', () => {
    const [tela] = piezasFaldon({ faldon: { ...AR2602384B, ventana: null }, letra: 'B', esPvc: true });
    expect(por(tela.geometria.lineas, 'DISCO1')).toHaveLength(4);
    expect(por(tela.geometria.lineas, 'ROTULADOR')).toHaveLength(4);
  });
  it('cristal aparte, 3010 × 1130 mm en DISCO1', () => {
    const piezas = piezasFaldon({ faldon: AR2602384B, letra: 'B', esPvc: false });
    const cristal = piezas.find((p) => p.nombre === 'B CRISTAL');
    expect([Math.round(cristal.largo), Math.round(cristal.alto)]).toEqual([3010, 1130]);
    expect(por(cristal.geometria.lineas, 'DISCO1')).toHaveLength(4);
  });
});

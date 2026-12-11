import { describe, expect, it } from 'vitest';
import { dibujoFaldones, piezasFaldon } from './faldon.js';

const AR2602384B = { tipo: 'FRONTAL', frente: 337, alturaIzq: 204, alturaDer: 204, ventana: { alto: 109 },
  remates: { izquierda: { tipo: 'BN_VELCRO', bastilla: 1 }, derecha: { tipo: 'BN', bastilla: 4 } } };
const por = (lineas, capa) => lineas.filter((l) => l.capa === capa);

describe('piezasFaldon', () => {
  it('AR2603365 A: la unión con el frontal lleva el corte a 392 cm sin ensanchar el cristal', () => {
    const faldon = { tipo: 'LATERAL', mano: 'MFD', medidaDesdePared: 377, saliente: 4, separacion: 8,
      alturaAtras: 373, alturaDelante: 214, ventana: { alto: 140 },
      remates: { pared: { tipo: 'ET_FLEJE', flejeDesde: 65, desplazamientoFleje: 4 },
        delante: { tipo: 'UNION_FRONTAL' }, abajo: { tipo: 'BN_TIRA' } } };
    const [tela, ...cristales] = piezasFaldon({ faldon, letra: 'A', esPvc: false });
    expect(tela.largo).toBeCloseTo(3920);
    expect(tela.alto).toBeCloseTo(3848.6, 1);
    expect(cristales.filter(p => p.cristal).map(({ largo, alto }) => [largo, alto])).toEqual([[1440, 1400], [1440, 1400], [1440, 610]]);
  });

  it('AR2603626: saca flejes de 19 × 372 y 19 × 361 separados en DISCO1', () => {
    const toldos = [[385, 260, 257, 'MFI'], [374, 259, 252, 'MFD']].map(([alturaAtras, medidaDesdePared, alturaDelante, mano], i) => ({
      letra: i ? 'B' : 'A', unidades: 1, esPvc: true, faldon: { tipo: 'LATERAL', mano, separacion: 0,
        alturaAtras, medidaDesdePared, alturaDelante, remates: { pared: { tipo: 'ET_FLEJE' } } }
    }));
    const dibujo = dibujoFaldones(toldos);
    const flejes = dibujo.piezas.flatMap(t => t.piezas.filter(p => p.nombre.includes('FLEJE')));
    expect(flejes.map(p => [p.largo, p.alto])).toEqual([[3720, 190], [3610, 190]]);
    for (const p of flejes) {
      expect(por(p.geometria.lineas, 'DISCO1')).toHaveLength(4);
      expect(por(p.geometria.lineas, 'ROTULADOR')).toHaveLength(0);
    }
    expect(dibujoFaldones([{ ...toldos[0], flejePvc: false }]).piezas[0].piezas).toHaveLength(1);
  });
  it('corta dos tiras propias y marca doblez y centros de ollaos en rotulador', () => {
    const faldon = { mano: 'MFI', medidaDesdePared: 120, alturaAtras: 240, alturaDelante: 200,
      remates: { pared: { tipo: 'BN_TIRA', anchoTira: 14, largoTira: 190 },
        abajo: { tipo: 'BN_TIRA', tiraConOreja: true, extremoOllaos: 10, pasoOllaos: 50 } } };
    const [, oreja, llaos] = piezasFaldon({ faldon, esPvc: true });
    expect([oreja.nombre, oreja.largo, oreja.alto]).toEqual(['A TIRA OREJA', 1200, 120]);
    expect([llaos.nombre, llaos.largo, llaos.alto]).toEqual(['A TIRA LLAOS', 1900, 140]);
    expect(por(llaos.geometria.lineas, 'DISCO1')).toHaveLength(4);
    expect(por(llaos.geometria.lineas, 'ROTULADOR')).toContainEqual(
      { capa: 'ROTULADOR', x1: 0, x2: 1900, y1: 70, y2: 70 });
    expect(oreja.geometria.circulos.map(c => c.x)).toEqual([100, 600, 1100]);
  });

  it('el arco acompaña al contorno de PVC y el círculo del tubo va en rotulador', () => {
    const faldon = { tipo: 'LATERAL', mano: 'MFD', medidaDesdePared: 240, separacion: 9, alturaAtras: 300, alturaDelante: 200 };
    const dibujo = dibujoFaldones([{ faldon, letra: 'A', unidades: 1, esPvc: true }]);
    expect(dibujo.arcos).toEqual([expect.objectContaining({ capa: 'DISCO1', r: 100, desde: 180, hasta: 270 })]);
    expect(dibujo.circulos).toEqual([expect.objectContaining({ capa: 'ROTULADOR', r: 40 })]);
  });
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
  it('AR2603365 A: corta tres tramos verticales con 20 mm de empate cada uno', () => {
    const faldon = { tipo: 'LATERAL', mano: 'MFD', medidaDesdePared: 377, saliente: 4,
      alturaAtras: 373, alturaDelante: 214, ventana: { alto: 140 } };
    const dibujo = dibujoFaldones([{ faldon, letra: 'A', unidades: 1, soloCristal: true }]);
    const tramos = dibujo.piezas[0].piezas;
    expect(tramos.map(({ nombre, largo, alto }) => [nombre, largo, alto])).toEqual([
      ['A CRISTAL 1', 1440, 1400], ['A CRISTAL 2', 1440, 1400], ['A CRISTAL 3', 1440, 610]
    ]);
    expect(dibujo.alto).toBe(1400);
    expect(dibujo.lineas).toHaveLength(12);
    expect(por(dibujo.lineas, 'DISCO1')).toHaveLength(12);
    expect(dibujo.textos.map(({ valor }) => valor)).toEqual([
      'A CRISTAL 1', 'TRANSPARENTE 650 MI', 'A CRISTAL 2', 'TRANSPARENTE 650 MI', 'A CRISTAL 3', 'TRANSPARENTE 650 MI'
    ]);
  });
});

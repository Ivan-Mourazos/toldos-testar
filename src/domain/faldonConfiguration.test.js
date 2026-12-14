import { describe, expect, it } from 'vitest';
import { avisosDiagonales, diagonalesLateral, normalizeFaldon, faldonIssues, aumentoRemate, rayaRemate, etiquetaRemate, bordesFaldon } from './faldonConfiguration.js';

describe('faldonConfiguration', () => {
  it('compara la diagonal real con la de la hoja sin invalidar el lateral', () => {
    const lateral = { mano: 'MFI', medidaDesdePared: 209, alturaAtras: 249, alturaDelante: 208,
      bajoDesdeSuelo: 10, diagonal: 271, separacion: 10, medidaCentroACentro: 181 };
    expect(avisosDiagonales(normalizeFaldon(lateral))).toEqual([expect.stringMatching(/271 cm.*287,9 cm/)]);
    expect(avisosDiagonales(normalizeFaldon({ ...lateral, medidaDesdePared: 185 }))).toEqual([]);
    expect(faldonIssues(lateral)).toEqual([]);
  });

  it('comprueba la diagonal desde el tramo elevado y exige dos medidas válidas del recorte', () => {
    const f = { mano: 'MFI', medidaDesdePared: 185, anchoFaldon: 128, alturaAtras: 249,
      alturaDelante: 208, bajoDesdeSuelo: 0, diagonal: 271, recorteAbajo: { ancho: 28, alto: 10 } };
    expect(avisosDiagonales(normalizeFaldon(f))).toEqual([]);
    expect(avisosDiagonales(normalizeFaldon({ ...f, recorteAbajo: null }))).toEqual([expect.stringMatching(/271 cm.*278,4 cm/)]);
    expect(faldonIssues(f)).toEqual([]);
    expect(faldonIssues({ ...f, recorteAbajo: { ancho: 128, alto: null } }).map(x => x.field))
      .toEqual(expect.arrayContaining(['faldon_anchoRecorteAbajo', 'faldon_altoRecorteAbajo']));
  });

  it('solo avisa si la diferencia supera 2 cm y descuenta el saliente', () => {
    const f = { medidaDesdePared: 84, saliente: 4, alturaDelante: 60, diagonal: 98 };
    expect(avisosDiagonales(normalizeFaldon(f))).toEqual([]);
    expect(avisosDiagonales(normalizeFaldon({ ...f, diagonal: 102.1 }))).toEqual([expect.stringMatching(/102,1 cm.*100 cm/)]);
  });

  it('permite elegir las dos esquinas del escalón sobre un bajo con desnivel', () => {
    const f = normalizeFaldon({ medidaDesdePared: 180, alturaDelante: 210, anchoFaldon: 100, desnivelBajo: 10,
      recorteAbajo: { ancho: 30, alto: 12 }, diagonal: 220, origenDiagonal: 'RECORTE', diagonal2: '230,5', origenDiagonal2: 'ESCALON' });
    expect(diagonalesLateral(f).map(d => [d.x, d.y, d.hoja])).toEqual([[30, 7, 220], [30, 19, 230.5]]);
    expect(avisosDiagonales(f)).toHaveLength(2);
    expect(diagonalesLateral(normalizeFaldon({ ...f, diagonal2: '', origenDiagonal: 'DELANTE' })))
      .toEqual([expect.objectContaining({ x: 100, y: 0 })]);
  });

  it('al quitar el recorte descarta solo la medida de la esquina que desaparece', () => {
    const f = normalizeFaldon({ medidaDesdePared: 209, alturaDelante: 208, anchoFaldon: 128,
      recorteAbajo: { ancho: 28, alto: 10 }, diagonal: 271, origenDiagonal: 'RECORTE', diagonal2: 288, origenDiagonal2: 'PARED' });
    const sin = normalizeFaldon({ ...f, recorteAbajo: null });
    expect(sin).toMatchObject({ diagonal: null, diagonal2: 288, origenDiagonal2: 'PARED' });
    expect(diagonalesLateral(sin)).toEqual([expect.objectContaining({ numero: 2, x: 0, y: 0 })]);
  });

  it('lateral con los valores por defecto de la auditoría', () => {
    const f = normalizeFaldon({ tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: 377, saliente: 4, alturaAtras: 373, alturaDelante: 214 });
    expect(f.remates.arriba).toMatchObject({ tipo: 'ET' });
    expect(f.remates.abajo).toMatchObject({ tipo: 'BN', bastilla: 4 });
    expect(f.remates.pared).toMatchObject({ tipo: 'BN_OLLAOS', bastilla: 4, pasoOllaos: 50 });
    expect(f.remates.delante).toMatchObject({ tipo: 'BN', bastilla: 4 });
    expect(f.cara).toBe('DERECHO');
    expect(faldonIssues(f)).toEqual([]);
  });

  it('frontal con los valores por defecto', () => {
    const f = normalizeFaldon({ tipo: 'FRONTAL', frente: 337, alturaIzq: 204, alturaDer: 204 });
    expect(f.remates.arriba.tipo).toBe('ET');
    expect(f.remates.abajo.tipo).toBe('ET_BN');
    expect(f.remates.izquierda).toMatchObject({ tipo: 'BN', bastilla: 4 });
    expect(bordesFaldon(f)).toEqual(['arriba', 'abajo', 'izquierda', 'derecha']);
  });

  it('ventana con márgenes por defecto 20/20/70', () => {
    const f = normalizeFaldon({ tipo: 'FRONTAL', frente: 337, alturaIzq: 204, alturaDer: 204, ventana: { alto: 109 } });
    expect(f.ventana).toEqual({ alto: 109, izquierda: 20, derecha: 20, abajo: 70, rolloCristal: 140 });
  });

  it('avisa de lo que falta', () => {
    const labels = faldonIssues({ tipo: 'LATERAL' }).map((i) => i.field);
    expect(labels).toEqual(expect.arrayContaining(['faldon_mano', 'faldon_medidaDesdePared', 'faldon_alturaAtras', 'faldon_alturaDelante']));
    expect(faldonIssues({ tipo: 'FRONTAL', frente: 300 }).map((i) => i.field)).toEqual(expect.arrayContaining(['faldon_alturaIzq', 'faldon_alturaDer']));
  });

  it('avisa si la ventana no cabe', () => {
    const issues = faldonIssues({ tipo: 'FRONTAL', frente: 100, alturaIzq: 100, alturaDer: 100, ventana: { alto: 50 } });
    expect(issues.map((i) => i.field)).toContain('faldon_ventana');
  });

  it('aumentos: E.T. 6 en acrílico y 6,5 en PVC; BN(x) = x; E.T. en bastilla 4; al corte 0', () => {
    expect(aumentoRemate({ tipo: 'ET' }, false)).toBe(6);
    expect(aumentoRemate({ tipo: 'ET' }, true)).toBe(6.5);
    expect(aumentoRemate({ tipo: 'BN', bastilla: 4.5 }, false)).toBe(4.5);
    expect(aumentoRemate({ tipo: 'BN_VELCRO', bastilla: 1 }, false)).toBe(1);
    expect(aumentoRemate({ tipo: 'ET_BN', bastilla: 4 }, false)).toBe(4);
    expect(aumentoRemate({ tipo: 'AL_CORTE' }, false)).toBe(0);
  });

  it('rayas desde el corte: 2 × aumento; BN1 y al corte sin raya; E.T. en bastilla con la raya del bolsillo a 16 del terminado', () => {
    expect(rayaRemate({ tipo: 'ET' }, false)).toEqual([12]);
    expect(rayaRemate({ tipo: 'ET' }, true)).toEqual([13]);
    expect(rayaRemate({ tipo: 'BN', bastilla: 4 }, false)).toEqual([8]);
    expect(rayaRemate({ tipo: 'BN_VELCRO', bastilla: 1 }, false)).toEqual([]);
    expect(rayaRemate({ tipo: 'AL_CORTE' }, false)).toEqual([]);
    expect(rayaRemate({ tipo: 'ET_BN', bastilla: 4 }, false)).toEqual([8, 20]); // AR2602384 B: 211,5 y 223,5 sobre corte 203,5
  });

  it('rótulos como en los planos de la oficina', () => {
    expect(etiquetaRemate({ tipo: 'ET' })).toBe('E.T. FALDÓN');
    expect(etiquetaRemate({ tipo: 'BN', bastilla: 4 })).toBe('B.N.(4)');
    expect(etiquetaRemate({ tipo: 'BN', bastilla: 4.5 })).toBe('B.N.(4,5)');
    expect(etiquetaRemate({ tipo: 'BN_OLLAOS', bastilla: 4 })).toBe('B.N.(4) + OLLAOS');
    expect(etiquetaRemate({ tipo: 'BN_VELCRO', bastilla: 1, velcro: 'SUAVE', velcroCara: 'REVÉS' })).toBe('B.N.(1) + VELCRO SUAVE REVÉS');
    expect(etiquetaRemate({ tipo: 'ET_BN', bastilla: 4 })).toBe('E.T. FALDÓN + B.N.(4)');
    expect(etiquetaRemate({ tipo: 'AL_CORTE' })).toBe('AL CORTE');
  });
});

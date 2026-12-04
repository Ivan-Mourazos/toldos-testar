import { describe, expect, it } from 'vitest';
import { cortina5591A, cortina5863A } from './__fixtures__/cortinas.ts';
import { cambiarLleva, medidaBastilla, medidasCortina, nuevaConfiguracionCortina } from './cortina.ts';
import { nuevaCortina } from './nuevaCortina.ts';

describe('medidas de la cortina', () => {
  it('05591: hueco 270 en dos lonas con 5 de solape y −3 de caída', () => {
    expect(medidasCortina(cortina5591A())).toEqual({ ancho: 140, caida: 297, anchoCorte: 153.5, altoCorte: 306 });
  });
  it('05863: medida de lona, −3,5, atornillado 10 y doble 9', () => {
    expect(medidasCortina(cortina5863A())).toEqual({ ancho: 363, caida: 321.5, anchoCorte: 382, altoCorte: 330.5 });
  });
  it('bastillas propuestas', () => {
    expect([medidaBastilla('normal', true), medidaBastilla('normal', false), medidaBastilla('doble', true), medidaBastilla('corte', true), medidaBastilla('especial', true)])
      .toEqual([4.5, 5, 9, 0, 10]);
  });
  it('nueva con riel: ruedas arriba, Saheco directo −3; sin riel: 5 en todos y sin descuento', () => {
    const con = nuevaConfiguracionCortina(true), sin = nuevaConfiguracionCortina(false);
    expect(con.bordes.arriba).toEqual({ bastilla: 'normal', medida: 4.5, lleva: ['ruedas'] });
    expect([con.montaje, con.descuento]).toEqual(['saheco', 3]);
    expect(Object.values(sin.bordes).map(b => b.medida)).toEqual([5, 5, 5, 5]);
    expect([sin.montaje, sin.descuento]).toEqual(['ninguno', 0]);
    expect(nuevaCortina(true)).toMatchObject({ modelo: 'CORTINARIEL', rollo: 250, ventanasConfirmadas: true });
  });
  it('ollaos ponen doble 9 y atornillado especial 10', () => {
    const b = { bastilla: 'normal' as const, medida: 4.5, lleva: [] };
    expect(cambiarLleva(b, 'ollaos', true, true)).toMatchObject({ bastilla: 'doble', medida: 9, lleva: ['ollaos'], ollaos: { modelo: 'N14 LP', distancia: 2.5, paso: 50, desde: 0, hasta: null } });
    expect(cambiarLleva(b, 'atornillado', true, true)).toMatchObject({ bastilla: 'especial', medida: 10, lleva: ['atornillado'] });
    expect(cambiarLleva({ ...b, lleva: ['union'] }, 'union', false, true).lleva).toEqual([]);
  });
});

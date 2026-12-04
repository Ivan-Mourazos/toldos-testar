import { describe, expect, it } from 'vitest';
import { cortina5591A, cortina5591B, cortina5863A, cortina5863B } from './__fixtures__/cortinas.ts';
import { calcularPuerta } from './calcular.ts';
import { calcularCortina, cambiarLleva, espejoCortina, medidaBastilla, medidasCortina, notasCortina, nuevaConfiguracionCortina, ollaosCortina, repartir, rotuloBorde, ruedasCortina } from './cortina.ts';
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

describe('ollaos y ruedas', () => {
  it('reparto: el menor número que no pasa del paso', () => {
    expect(repartir(2.5, 294.5, 50).map(x => Math.round(x * 100) / 100)).toEqual([2.5, 51.17, 99.83, 148.5, 197.17, 245.83, 294.5]);
  });
  it('05591 A: 7 ollaos en la izquierda a 2,5 del borde', () => {
    const o = ollaosCortina(cortina5591A());
    expect(o).toHaveLength(7);
    expect(new Set(o.map(x => x.x))).toEqual(new Set([2.5]));
    expect([o[0].y, o[6].y]).toEqual([2.5, 294.5]);
  });
  it('05863 A: 6 ollaos en la unión, de 2,5 a 247,5', () => {
    const o = ollaosCortina(cortina5863A());
    expect(o.map(x => x.y)).toEqual([2.5, 51.5, 100.5, 149.5, 198.5, 247.5]);
    expect(new Set(o.map(x => x.x))).toEqual(new Set([360.5]));
  });
  it('05591: 10 del lado de fuera, 15 de la unión y una en medio', () => {
    expect(ruedasCortina(cortina5591A())).toEqual([10, 67.5, 125]);
    expect(ruedasCortina(cortina5591B())).toEqual([15, 72.5, 130]);
  });
  it('05863: punta a 15 y repartidas desde el lado atornillado (confirmado por el comercial el 04/12)', () => {
    expect(ruedasCortina(cortina5863A())).toEqual([116, 232, 348]);
    expect(ruedasCortina(cortina5863B())).toEqual([15, 131, 247]);
  });
  it('rótulos como el plano de Jaime', () => {
    const a = cortina5591A();
    expect(rotuloBorde(a, 'arriba')).toBe('B.N. + 3 RUEDAS SAHECO');
    expect(rotuloBorde(a, 'izquierda')).toBe('B.D. + 7 OLLAOS N14 LP CADA 50 CM +/- + 7 MORDAZAS');
    expect(rotuloBorde(a, 'derecha')).toBe('B.N. + UNIÓN');
    expect(rotuloBorde(cortina5863A(), 'izquierda')).toBe('BASTILLA 10 + ATORNILLADA A PARED');
  });
  it('notas: ruedas desde el lado atornillado y mordazas', () => {
    expect(notasCortina(cortina5863A())).toContain('- ARRIBA: 3 RUEDAS DEL CLIENTE A 116, 232 Y 348 CM DEL LADO ATORNILLADO');
    expect(notasCortina(cortina5591A())).toContain('- 7 MORDAZAS CON CINTA DE 40 CM (IZQUIERDA)');
  });
  it('espejo: cambia izquierda y derecha', () => {
    const b = espejoCortina(cortina5863A());
    expect(b.cortina!.bordes.izquierda.lleva).toEqual(['union', 'ollaos']);
    expect(b.cortina!.bordes.derecha.lleva).toEqual(['atornillado']);
  });
});

describe('piezas de la cortina', () => {
  it('05591: empate a 2 en el rollo de 250 (A1 250, A2 58) y ollaos repartidos entre las dos', () => {
    const r = calcularCortina(cortina5591A());
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
    expect(r.piezas.map(p => [p.nombre, p.ancho, p.alto, p.sinGiro ?? false])).toEqual([
      ['Tira del empate', 153.5, 58, false], ['Lona', 153.5, 250, true]]);
    const [tira, lona] = r.piezas;
    expect(lona.circulosMarca!.map(c => [c.x, c.y])).toEqual([[11.5, 7], [11.5, 55.6667], [11.5, 104.3333], [11.5, 153], [11.5, 201.6667]]);
    expect(tira.circulosMarca!.map(c => [c.x, Math.round(c.y * 10) / 10])).toEqual([[11.5, 2.3], [11.5, 51]]);
    // Mininúmeros del empate, a 1 cm del borde que se suelda y de cada punta, como en las puertas.
    expect(lona.unionesCorte).toEqual([{ x: 1, y: 249, numero: 1 }, { x: 152.5, y: 249, numero: 1 }]);
    expect(tira.unionesCorte).toEqual([{ x: 1, y: 1, numero: 1 }, { x: 152.5, y: 1, numero: 1 }]);
    expect(calcularPuerta(cortina5591A()).piezas).toEqual(r.piezas);
  });
  it('sin empate cuando la caída cortada cabe en el rollo', () => {
    const p = { ...cortina5591A(), rollo: 310 };
    expect(calcularCortina(p).piezas.map(x => [x.nombre, x.alto, x.unionesCorte])).toEqual([['Lona', 306, undefined]]);
  });
  it('avisos: confirmar, medidas y ruedas', () => {
    const p = { ...cortina5863A(), confirmada: false, frente: 0 };
    expect(calcularCortina(p).avisos.map(a => a.codigo)).toEqual(expect.arrayContaining(['MODELO', 'MEDIDAS']));
    const sinRuedas = { ...cortina5863A(), cortina: { ...cortina5863A().cortina!, ruedas: { ...cortina5863A().cortina!.ruedas, cantidad: 0 } } };
    expect(calcularCortina(sinRuedas).avisos.map(a => a.codigo)).toContain('RUEDAS');
  });
});

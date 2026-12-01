import { describe, expect, it } from 'vitest';
import { apilableVentanal } from './__fixtures__/apilableVentanal.ts';
import { calcularPuerta } from './calcular.ts';
import { soldaduraSacoEnrollable } from './saco.ts';

// El saco amarillo/negro se corta de LAC900 amarillo y las franjas negras se pintan después (Iván, 01/12/2026).
describe('Saco amarillo con franjas negras', () => {
  it('en puerta negra se corta de LAC900 amarillo, no de la lona negra', () => {
    const p = { ...apilableVentanal(), materialSaco: 'LAC900 AMARILLO', rolloSaco: 300, sacoDiagonalesAmarillas: true };
    const r = calcularPuerta(p);
    expect(r.alternativasSaco?.entero).toMatchObject([{ material: 'LAC900 AMARILLO', rollo: 300 }]);
    expect(r.piezas.filter(x => x.clase === 'saco' && /NEGRO/.test(x.material))).toEqual([]);
  });

  it('los guardados antes en negro siguen cortándose de la lona negra', () => {
    const p = { ...apilableVentanal(), materialSaco: 'LAC900 NEGRO', sacoDiagonalesAmarillas: true };
    expect(calcularPuerta(p).piezas.filter(x => x.clase === 'saco')).toMatchObject([{ material: 'LAC900 NEGRO 9005', rollo: p.rollo }]);
  });

  it('la nota de soldar dice amarillo', () => {
    expect(soldaduraSacoEnrollable({ ...apilableVentanal(), modelo: 'PUERTAENR', materialSaco: 'LAC900 AMARILLO', sacoDiagonalesAmarillas: true }))
      .toBe('SOLDAR SACO AMARILLO 2 CM MÁXIMO');
  });
});

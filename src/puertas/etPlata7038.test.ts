import { describe, expect, it } from 'vitest';
import { calcularPuerta, calcularPuertaDerivada, nuevaPuerta } from './calcular.ts';
import type { Puerta } from './tipos.ts';

// Iván, 03/12/2026: en las puertas de gris 9006 (plata en el stock) las E.T. se cortan en gris 7038.
function puerta(color: string): Puerta {
  const p = nuevaPuerta('PUERTAENR');
  return { ...p, frente: 312, alto: 345, of: '0234164', confirmada: true, ventanasConfirmadas: true,
    material: 'LAC900', color,
    enrollable: { ...p.enrollable, T: 154, D: 60, margen: 6, saco: 80, sacoPartido: true },
    entradas: [60, 131, 191].map(altura => ({ altura, diametro: 30 as const, largo: 312, alto: 8, huecos: [] })) };
}

describe('E.T. de las puertas plata', () => {
  for (const color of ['GRIS 9006', 'PLATA 9006', 'PLATA']) {
    it(`con ${color}, las E.T. van en LAC900 GRIS 7038 y los paños en la lona de la puerta`, () => {
      for (const r of [calcularPuerta(puerta(color)), calcularPuertaDerivada(puerta(color))]) {
        const ets = r.piezas.filter(x => x.clase === 'entrada');
        expect(ets.length).toBe(3);
        expect(ets.every(x => x.material === 'LAC900 GRIS 7038')).toBe(true);
        expect(r.piezas.filter(x => x.clase === 'pano').every(x => x.material === `LAC900 ${color}`)).toBe(true);
        expect(r.avisos.find(a => a.codigo === 'ET_7038')?.nivel).toBe('aviso');
      }
    });
  }
  it('con otro color, las E.T. siguen en la lona de la puerta y sin aviso', () => {
    const r = calcularPuerta(puerta('GRIS 7038'));
    expect(r.piezas.filter(x => x.clase === 'entrada').every(x => x.material === 'LAC900 GRIS 7038')).toBe(true);
    expect(r.avisos.some(a => a.codigo === 'ET_7038')).toBe(false);
    const blanca = calcularPuerta(puerta('BLANCO 9010'));
    expect(blanca.piezas.filter(x => x.clase === 'entrada').every(x => x.material === 'LAC900 BLANCO 9010')).toBe(true);
  });
});

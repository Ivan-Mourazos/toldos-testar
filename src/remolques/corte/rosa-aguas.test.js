import { describe, expect, it } from 'vitest';
import { calcLona } from '../calc/lona.ts';
import { DEFAULT_PARAMS } from '../calc/params.ts';
import { emptyLona } from '../entradas-vacias.ts';
import { generarCorteRemolques } from './index.js';
import { registrosDxf, valor } from '../../domain/corteLona/dxfTestHelpers.js';

// AR2605358 (Iván, 03/11/2026): en el recto con aguas, la raya del terminado quedaba en las esquinas unos 2 mm
// más separada del corte que en el resto. Tiene que ir paralela a la pendiente y a 1 cm en perpendicular.
describe('rosa del terminado en el recto con aguas (TIPO 02)', () => {
  it('va a 1 cm de la pendiente del corte, también en la esquina', () => {
    const input = { ...emptyLona(), largo: 262, ancho: 148, altoDelante: 102, altoAtras: 102, tipoPerfil: 'TIPO 02', aguas: 15,
      recogeDelante: 'CREMALLERA', recogeAtras: 'CREMALLERA', bastillaEnfundar: true };
    const result = calcLona(input, DEFAULT_PARAMS);
    const corte = generarCorteRemolques({ orderCode: 'AR2605358', params: DEFAULT_PARAMS, elementos: [{ tipo: 'lona', input, result, paramsSnapshot: DEFAULT_PARAMS }] });
    const regs = registrosDxf(corte.archivo.plano.dxf);
    const puntos = (r) => { const xs = r.pares.filter(([c]) => c === 10).map(([, v]) => Number(v)); const ys = r.pares.filter(([c]) => c === 20).map(([, v]) => Number(v)); return xs.map((x, k) => [x, ys[k]]); };
    const rosas = regs.filter(r => r.tipo === 'LWPOLYLINE' && valor(r, 8) === 'referencias').map(puntos).filter(p => p.length === 5);
    expect(rosas.length).toBeGreaterThan(0);
    const cortes = regs.filter(r => r.tipo === 'LINE' && valor(r, 8) === 'DISCO1')
      .map(r => [[Number(valor(r, 10)), Number(valor(r, 20))], [Number(valor(r, 11)), Number(valor(r, 21))]]);
    for (const p of rosas) {
      const [esquina, pico] = [p[1], p[2]];
      const pend = (pico[1] - esquina[1]) / (pico[0] - esquina[0]);
      // La línea de corte paralela más cercana por encima de la esquina.
      const distancias = cortes
        .filter(([a, b]) => b[0] !== a[0] && Math.abs((b[1] - a[1]) / (b[0] - a[0]) - pend) < 1e-3)
        .map(([a]) => Math.abs(a[1] - (esquina[1] + pend * (a[0] - esquina[0]))) / Math.hypot(1, pend));
      expect(Math.min(...distancias)).toBeCloseTo(0.01, 4);
    }
  });

  // AR2605769 (Iván, 26/11/2026): Camacho, 204 × 138 × 78 con 13 de aguas («65 + 13»). La raya del terminado
  // bajaba 12,8 y el lado quedaba en 65,2: la pendiente salía del ancho del corte (141), no del terminado (139).
  // Como a mano (AR2505086): las aguas exactas en el terminado y el corte paralelo, 1 cm por fuera.
  it('el terminado tiene las aguas exactas y mide lo mismo que el contorno (AR2605769)', () => {
    const input = { ...emptyLona(), largo: 204, ancho: 138, altoDelante: 78, altoAtras: 78, tipoPerfil: 'TIPO 02', aguas: 13,
      recogeDelante: 'NO', recogeAtras: 'GOMA' };
    const result = calcLona(input, DEFAULT_PARAMS);
    const corte = generarCorteRemolques({ orderCode: 'AR2605769', params: DEFAULT_PARAMS, elementos: [{ tipo: 'lona', input, result, paramsSnapshot: DEFAULT_PARAMS }] });
    const regs = registrosDxf(corte.archivo.plano.dxf);
    const puntos = (r) => { const xs = r.pares.filter(([c]) => c === 10).map(([, v]) => Number(v)); const ys = r.pares.filter(([c]) => c === 20).map(([, v]) => Number(v)); return xs.map((x, k) => [x, ys[k]]); };
    const rosas = regs.filter(r => r.tipo === 'LWPOLYLINE' && valor(r, 8) === 'referencias').map(puntos).filter(p => p.length === 5);
    expect(rosas.length).toBe(2);
    // Con la caja abierta cada cabeza va girada: se mide con distancias, que no dependen del giro.
    const dist = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (const [base, esquina, pico, esquinaDcha] of rosas) {
      // En el plano, 1 unidad = 1 m: aguas de 13 cm y lado de 65 cm, al milímetro.
      const ancho = dist(esquina, esquinaDcha);
      const aguas = Math.abs((esquinaDcha[0] - esquina[0]) * (pico[1] - esquina[1]) - (esquinaDcha[1] - esquina[1]) * (pico[0] - esquina[0])) / ancho;
      expect(aguas).toBeCloseTo(0.13, 3);
      expect(dist(pico, esquina)).toBeCloseTo(dist(pico, esquinaDcha), 4);
      expect(dist(base, esquina)).toBeCloseTo(0.65, 3);
      expect(ancho).toBeCloseTo(1.39, 4);
      // Lado + pendiente + pendiente + lado = el contorno que calcula la web.
      const perimetro = 2 * dist(base, esquina) + 2 * dist(pico, esquina);
      expect(perimetro * 100).toBeCloseTo(result.contornoIntroducido, 1);
    }
    // El corte, paralelo al terminado y 1 cm por fuera en perpendicular: baja 13 × 141 / 139 en la mitad del paño.
    const cortes = regs.filter(r => r.tipo === 'LINE' && valor(r, 8) === 'DISCO1')
      .map(r => [[Number(valor(r, 10)), Number(valor(r, 20))], [Number(valor(r, 11)), Number(valor(r, 21))]]);
    // [a lo ancho, lo que baja] de cada línea, sea cual sea el giro de la cabeza.
    const tramos = cortes.flatMap(([a, b]) => {
      const [dx, dy] = [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])];
      return [[dx, dy], [dy, dx]].filter(([u, v]) => Math.abs(u - 0.705) < 1e-6 && v > 0.1);
    });
    expect(tramos.length).toBeGreaterThan(0);
    for (const [, baja] of tramos) expect(baja).toBeCloseTo(0.13 * 141 / 139, 4);
  });
});

import { describe, expect, it } from 'vitest';
import { construir, radioMedioTubo, type ConfigEnrolle, type Punto } from '../../puertas/enrolle/geometria.ts';
import { largoDe, perfilEnrolle } from './perfilEnrolle';
import { prepararTrayectoria } from './trayectoriaEnrolle';

const base: ConfigEnrolle = { diametroEnrolle: 90, diametroTubo: 50, grosor: 0.8, altoPerfil: 0, anchoPerfil: 0, conFunda: true, mediaEntrada: 55 };
const MODOS: Array<[string, ConfigEnrolle]> = [['como se suelda', base], ['ajustadas', { ...base, mediaEntrada: 0 }], ['holgadas', { ...base, conFunda: false }]];
const lejos = (puntos: Punto[], c: Punto) => Math.min(...puntos.map(p => Math.hypot(p.x - c.x, p.y - c.y)));

describe.each(MODOS)('perfil del enrolle, entradas %s', (_, cfg) => {
  const m = construir(cfg, [900, 1900, 2900], 3800), t = prepararTrayectoria(m);
  const ver = (mm: number) => perfilEnrolle(t, m.proyectar(mm), { anchos: [170, 170, 170], grosor: 0.8 });

  it('cada tubo va entre dos lonas, la puerta y la E.T., y ninguna lo atraviesa', () => {
    for (const mm of [0, 400, 1500, 3800]) {
      const p = ver(mm);
      expect(p.tiras).toHaveLength(3);
      p.tubos.forEach((c, i) => {
        for (const lona of [p.lona, p.tiras[i]]) {
          expect(lejos(lona, c)).toBeGreaterThan(25 - 0.3);
          expect(lejos(lona, c)).toBeLessThan(radioMedioTubo(cfg) + 1.5);
        }
      });
    }
  });

  it('colgando, el tubo queda centrado en la línea de la lona', () => {
    const p = ver(0), cos = Math.cos(p.giro), sin = Math.sin(p.giro), x = (q: Punto) => q.x * cos - q.y * sin;
    const c = p.tubos[1], xs = [p.lona, p.tiras[1]].map(l => l.filter(q => Math.hypot(q.x - c.x, q.y - c.y) < 26.5).map(q => x(q) - x(c)));
    expect(Math.abs(x(c) - x(p.lona.at(-1)!))).toBeLessThan(0.5);
    // Una lona a cada lado.
    expect(Math.sign(xs[0][0])).toBe(-Math.sign(xs[1][0]));
  });

  it('la E.T. mide lo que se corta y va soldada por los dos bordes', () => {
    const p = ver(0);
    for (const tira of p.tiras) expect(largoDe(tira)).toBeCloseTo(170, -1);
    for (const s of p.soldaduras) expect(s).toBeGreaterThanOrEqual(6);
  });
});

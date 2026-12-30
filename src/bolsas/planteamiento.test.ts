import { describe, expect, it } from 'vitest';
import { piezasBolsa } from './piezas.ts';
import { vistaBolsa, vistaCintas, vistaPiezas } from './planteamiento.ts';
import { vistaBolsaRectangular, vistaCintasRectangular, vistaPiezasRectangular } from './planteamientoRectangular.ts';
import { herrajesBolsa, tituloBolsa } from './plano.ts';

const r = { modelo: 'CAC', diametro: 30, alto: 50 } as const;
const redondo = (n: number) => Math.round(n * 10) / 10;
type Redonda = Parameters<typeof vistaBolsa>[0];
/** Las tres vistas juntas, cada una con su letra. */
const dibujar = (b: Redonda, patron: 'normal' | 'reforzado') => {
  const vs = [vistaBolsa(b, patron, 3), vistaPiezas(b, patron, 3), vistaCintas(b, patron, 3)].map(v => v.lienzo);
  return { cotas: vs.flatMap(v => v.cotas), textos: vs.flatMap(v => v.textos) };
};
const medidas = (l: Pick<ReturnType<typeof vistaBolsa>['lienzo'], 'cotas'>) => l.cotas.map(c => redondo(c.alineada ? Math.hypot(c.x2 - c.x1, c.y2 - c.y1) : c.giro ? Math.abs(c.y2 - c.y1) : Math.abs(c.x2 - c.x1)));

describe('planteamiento de las bolsas redondas', () => {
  it('da las medidas de la hoja de la oficina de la CAC30H50 (AR2406119)', () => {
    const lienzo = dibujar(r, 'normal'), m = medidas(lienzo);
    // Terminada, cuerpo de corte, reflectante a 19,5, fondo, cordura y los tres tramos de la cinta.
    for (const v of [30, 50, 19.5, 97.3, 64.5, 31.5, 60, 85]) expect(m, String(v)).toContain(v);
    const textos = lienzo.textos.map(t => t.valor).join('\n');
    for (const t of ['ARO %%C30', 'CORDURA', 'REFLECTANTE', 'TABLERO %%C29', '2 CINTAS NEGRAS DE SOLDAR DE 205 CM']) expect(textos).toContain(t);
    expect(herrajesBolsa({ referencia: r, patron: 'normal' })).toEqual(['BASE MADERA %%C29 CM', 'ARO %%C30 CM']);
    expect(tituloBolsa({ referencia: r, patron: 'normal', cantidad: 15, color: '' })).toBe('CAC30H50 · 15 UNIDADES');
  });

  it('cada cota mide lo que dice', () => {
    for (const patron of ['normal', 'reforzado'] as const) for (const diametro of [20, 30, 45, 50]) {
      const lienzo = dibujar({ modelo: 'BN', diametro, alto: 100 }, patron);
      const real = medidas(lienzo);
      lienzo.cotas.forEach((c, i) => expect(redondo(c.valor)).toBe(real[i]));
    }
  });

  it('el cuerpo lleva las mismas rayas que van a la máquina', () => {
    const { lienzo, origenCuerpo: [ox, oy] } = vistaPiezas(r, 'normal', 3);
    const clave = (l: { capa: string; x1: number; y1: number; x2: number; y2: number }, k = 1, x = 0, y = 0) =>
      [l.capa, ...[(l.x1 - x) * k, (l.y1 - y) * k, (l.x2 - x) * k, (l.y2 - y) * k].map(n => n.toFixed(1).replace('-0.0', '0.0'))].join(' ');
    const dibujadas = new Set(lienzo.lineas.map(l => clave(l, 10, ox, oy)));
    for (const l of piezasBolsa(r, 'normal').piezas[0].entidades.lineas) expect(dibujadas).toContain(clave(l));
  });

  it('el reforzado lleva el fondo doble y el bolsillo', () => {
    const b = { ...r, diametro: 45 }, lienzo = dibujar(b, 'reforzado');
    expect(herrajesBolsa({ referencia: b, patron: 'reforzado' }).join('\n')).toContain('BOLSILLO TRANSPARENTE');
    expect(medidas(lienzo)).toEqual(expect.arrayContaining([46.5, 45.5]));
  });

  it('la cinta por el revés y las costuras en cruz del cuerpo son solo de las reforzadas', () => {
    const cuerpo = (patron: 'normal' | 'reforzado') => vistaPiezas(r, patron, 3).lienzo;
    const reves = (l: ReturnType<typeof cuerpo>) => l.textos.some(t => t.valor.includes('POR EL REVÉS'));
    const cruces = (l: ReturnType<typeof cuerpo>) => l.polilineas.filter(p => p.capa === 'ejes').length;
    expect([reves(cuerpo('normal')), cruces(cuerpo('normal'))]).toEqual([false, 0]);
    expect([reves(cuerpo('reforzado')), cruces(cuerpo('reforzado'))]).toEqual([true, 4]);
  });
});

describe('planteamiento de las BR2', () => {
  const br2 = { modelo: 'BR2', largo: 60, ancho: 40, alto: 55 } as const;
  it('da las medidas de la ficha de la oficina de la 60 × 40 × 55', () => {
    const vs = [vistaBolsaRectangular(br2, 3), vistaPiezasRectangular(br2, 3), vistaCintasRectangular(br2, 3)].map(v => v.lienzo);
    const m = medidas({ cotas: vs.flatMap(v => v.cotas) });
    for (const v of [60, 55, 160, 103, 61.5, 37, 20, 40, 45, 59.5, 205, 480]) expect(m, String(v)).toContain(v);
    const textos = vs.flatMap(v => v.textos).map(t => t.valor).join('\n');
    for (const t of ['ANCHO 40', '2 DE 40 CM, AL LARGO', '2 DE 30 CM, AL ANCHO']) expect(textos).toContain(t);
    expect(herrajesBolsa({ referencia: br2, patron: 'reforzado' }).slice(0, 2)).toEqual(['BASE MADERA 59 × 40 CM', '2 ANILLAS']);
    expect(tituloBolsa({ referencia: br2, patron: 'reforzado', cantidad: 1, color: '' })).toBe('BR2 60 × 40 × 55 · 1 UNIDAD');
  });

  it('una cinta sin medida confirmada no se acota', () => {
    const { lienzo } = vistaCintasRectangular({ ...br2, largo: 50, ancho: 30, alto: 45 }, 3);
    expect(lienzo.cotas).toEqual([]);
    expect(lienzo.textos[0].valor).toContain('SIN CONFIRMAR');
  });
});

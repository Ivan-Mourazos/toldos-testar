import { describe, expect, it } from 'vitest';
import { auditarDxf } from '../../domain/corteLona/auditoriaPlano.js';
import AR2605071 from './__fixtures__/AR2605071.json' with { type: 'json' };
import AR2605078 from './__fixtures__/AR2605078.json' with { type: 'json' };
import AR2605192 from './__fixtures__/AR2605192.json' with { type: 'json' };
import AR2605809 from './__fixtures__/AR2605809.json' with { type: 'json' };
import { generarCorteRemolques } from './index.js';
import { colocarLetra } from './rotulosPlano.js';

type Hoja = { nombre: string; solapes: unknown[]; cruces: { texto: string; capa: string }[]; recortes: unknown[]; textos: { texto: string }[] };
const hojas = (pedido: unknown) => auditarDxf(generarCorteRemolques(pedido as never).archivo!.plano.dxf, { capasTextosExcluidas: [] }).hojas as unknown as Hoja[];

describe('rótulos del dibujo de confección de los remolques', () => {
  it.each([
    ['dos iguales en un dibujo (A2 · B2 no cabía en la cabeza)', AR2605078],
    ['cremalleras detrás y empate sobre la escalera de ollaos', AR2605192],
    ['ganchos corazón con bastilla de enfundar', AR2605809],
    ['baquetón', AR2605071],
  ])('%s: ningún texto ni número pisa rayas ni otros textos', (_caso, pedido) => {
    const todas = hojas(pedido);
    expect(todas.length).toBeGreaterThan(0);
    for (const h of todas) {
      expect(h.solapes, h.nombre).toEqual([]);
      expect(h.cruces.map((c) => `${c.texto} × ${c.capa}`), h.nombre).toEqual([]);
      expect(h.recortes, h.nombre).toEqual([]);
    }
  });

  const cuadro = { lineas: [], arcos: [], circulos: [], cotas: [], polilineas: [{ capa: 'DISCO1', cerrada: true, puntos: [[0, 0], [100, 0], [100, 100], [0, 100]] }] };
  const letra = { valor: 'A1', x: 50, y: 50, h: 14, giro: 0, centrado: true };

  it('la letra se queda en su sitio si está libre', () => {
    expect(colocarLetra({ ...cuadro, textos: [letra] }, letra)).toEqual({ x: 50, y: 50, h: 14 });
  });

  it('se aparta de otro texto sin encoger si hay sitio al lado', () => {
    const otro = { ...letra, valor: 'DERECHO', h: 8 };
    const r = colocarLetra({ ...cuadro, textos: [letra, otro] }, letra);
    expect(r.h).toBe(14);
    expect(Math.hypot(r.x - 50, r.y - 50)).toBeGreaterThan(8);
  });

  it('sin ningún sitio libre no se sale de la pieza: se queda donde estaba', () => {
    const pequeno = { ...cuadro, polilineas: [{ ...cuadro.polilineas[0], puntos: [[45, 45], [55, 45], [55, 55], [45, 55]] }], textos: [letra] };
    expect(colocarLetra(pequeno, letra)).toEqual({ x: 50, y: 50, h: 14 });
  });
});

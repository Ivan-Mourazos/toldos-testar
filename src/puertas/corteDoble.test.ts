import { describe, expect, it } from 'vitest';
import { fusionarCortesPuertas, generarCortePuertas } from './corte.ts';
import { pedidosCompatibilidadClientes } from './__fixtures__/compatibilidadClientes.ts';

type Linea = { capa: string; x1: number; y1: number; x2: number; y2: number };
/** Milímetros que el disco pasaría dos veces por la misma recta (a menos de 0,05 mm). */
function repasados(lineas: Linea[]) {
  const rectas = lineas.filter(l => l.capa === 'DISCO1').flatMap(l => Math.abs(l.y1 - l.y2) < .01 ? [{ e: 'h', c: l.y1, a: Math.min(l.x1, l.x2), b: Math.max(l.x1, l.x2) }]
    : Math.abs(l.x1 - l.x2) < .01 ? [{ e: 'v', c: l.x1, a: Math.min(l.y1, l.y2), b: Math.max(l.y1, l.y2) }] : []);
  let mm = 0;
  for (const [i, p] of rectas.entries()) for (const q of rectas.slice(i + 1)) if (p.e === q.e && Math.abs(p.c - q.c) < .05) mm += Math.max(0, Math.min(p.b, q.b) - Math.max(p.a, q.a));
  return mm;
}
const vacias = (lineas: Linea[]) => ({ lineas, textos: [], circulos: [], arcos: [] }) as unknown as Parameters<typeof fusionarCortesPuertas>[0];

describe('el disco no pasa dos veces por la misma raya', () => {
  it('une dos rayas separadas por una milésima, aunque caigan a los dos lados del redondeo', () => {
    const e = vacias([{ capa: 'DISCO1', x1: 0, y1: 959.9184, x2: 2121, y2: 959.9184 }, { capa: 'DISCO1', x1: 4, y1: 959.9186, x2: 2121, y2: 959.9186 }]);
    fusionarCortesPuertas(e);
    expect(e.lineas).toHaveLength(1);
    expect(Math.abs(e.lineas[0].x2 - e.lineas[0].x1)).toBe(2121);
  });
  it('deja separadas dos rayas que de verdad son dos', () => {
    const e = vacias([{ capa: 'DISCO1', x1: 0, y1: 100, x2: 500, y2: 100 }, { capa: 'DISCO1', x1: 0, y1: 101, x2: 500, y2: 101 }]);
    fusionarCortesPuertas(e);
    expect(e.lineas).toHaveLength(2);
  });
  it('AR2605035: ninguna opción repasa un corte (el saco en dos lo hacía con 4,24 m)', () => {
    const { cortes } = generarCortePuertas(pedidosCompatibilidadClientes().find(p => p.orderCode === 'AR2605035')!);
    expect(cortes.some(c => c.opcion === 'saco-partido')).toBe(true);
    for (const c of cortes) expect(repasados(c.entidades.lineas), c.opcion).toBeLessThan(.1);
  });
});

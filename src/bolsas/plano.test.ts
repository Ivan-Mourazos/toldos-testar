import { expect, it } from 'vitest';
import { auditarDxf } from '../domain/corteLona/auditoriaPlano.js';
import patrones from './patrones.json' with { type: 'json' };
import { cortePedido } from './pedido.ts';
import { escribirPlanoBolsas, type LineaPlano } from './plano.ts';

interface Caja { texto: string }
interface Hoja { solapes: Array<{ a: Caja; b: Caja }>; cruces: Array<{ caja: Caja; capa: string }>; recortes: Caja[]; encimaCajetin: unknown[]; textos: Array<{ texto: string; ventana: unknown; alturaMm: number }> }

const cabecera = { pedido: 'AR.26.00001', cliente: 'Cliente', tecnico: '', revisor: '', fecha: '2026-12-30' };
const linea = (modelo: 'CAC' | 'BN', diametro: number, alto: number, patron: 'normal' | 'reforzado') => [`${modelo}${diametro}H${alto} ${patron}`,
  { referencia: { modelo, diametro, alto }, patron, cantidad: 2, color: 'AZUL', of: '0200001' } satisfies LineaPlano] as const;

const legible = (h: Hoja, minimo = 1.5) => {
  expect(h.solapes.map(s => [s.a.texto, s.b.texto])).toEqual([]);
  expect(h.cruces.map(c => `${c.caja.texto} / ${c.capa}`)).toEqual([]);
  expect(h.recortes.map(c => c.texto)).toEqual([]);
  expect(h.encimaCajetin).toEqual([]);
  expect(Math.min(...h.textos.filter(t => t.ventana).map(t => t.alturaMm))).toBeGreaterThan(minimo);
};
const hojasDe = (lineas: LineaPlano[], corte = cortePedido(lineas)) => (auditarDxf(escribirPlanoBolsas(lineas, corte, cabecera), { capasTextosExcluidas: ['ROTULADOR'] as never[] }) as unknown as { hojas: Hoja[] }).hojas;

// Bajas y altas, finas y anchas: el sitio de cada vista es fijo y la letra tiene que leerse en todas.
it.each([linea('CAC', 30, 50, 'normal'), linea('CAC', 45, 45, 'reforzado'), linea('CAC', 20, 25, 'normal'), linea('CAC', 50, 90, 'reforzado'), linea('BN', 30, 100, 'reforzado'), linea('BN', 20, 200, 'normal')])(
  'la hoja de %s se lee entera y sin nada encima', (_nombre, l) => {
    const hojas = hojasDe([l]);
    expect(hojas).toHaveLength(1);
    legible(hojas[0]);
  });

it.each(Object.keys(patrones.br2))('la hoja de %s se lee entera y sin nada encima', (nombre) => {
  const [, largo, ancho, alto] = /^BR2-(\d+)X(\d+)H(\d+)$/.exec(nombre)!.map(Number);
  legible(hojasDe([{ referencia: { modelo: 'BR2', largo, ancho, alto }, patron: 'normal', cantidad: 1, color: 'AZUL', of: '1' }])[0]);
});

it('AR2606156: una hoja por bolsa, con su OF, y su letra en todas sus piezas del corte', () => {
  const lineas: LineaPlano[] = ([[{ modelo: 'CAC', diametro: 45, alto: 45 }, 1], [{ modelo: 'CAC', diametro: 45, alto: 50 }, 8], [{ modelo: 'BN', diametro: 30, alto: 100 }, 1],
    [{ modelo: 'BR2', largo: 60, ancho: 40, alto: 55 }, 1]] as const).map(([referencia, cantidad], i) => ({ referencia, cantidad, patron: 'reforzado', color: 'AZUL', of: `023513${3 + i}` }));
  const corte = cortePedido(lineas), dxf = escribirPlanoBolsas(lineas, corte, cabecera);
  const hojas = hojasDe(lineas, corte);
  expect(hojas).toHaveLength(4);
  hojas.forEach(h => legible(h));
  for (const { of } of lineas) expect(dxf).toContain(of);
  // Cuerpo, dos fondos y cordura en las redondas; cuerpo, funda y cordura en la BR2.
  const letras = hojas[0].textos.map(t => t.texto).filter(t => /^[A-D]$/.test(t));
  expect(['A', 'B', 'C', 'D'].map(v => letras.filter(t => t === v).length)).toEqual([4, 32, 4, 3]);
});

it('no dibuja un corte con las bolsas en otro orden: las letras dirían la de al lado', () => {
  const lineas = [linea('CAC', 30, 50, 'normal')[1], linea('BN', 30, 100, 'reforzado')[1]];
  expect(() => escribirPlanoBolsas([...lineas].reverse(), cortePedido(lineas), cabecera)).toThrow('El corte no es el de estas bolsas');
});

// Las 18 fichas de BR4.dxf, desde 40 cm de alto hasta el largo de la base.
const cuatroAsas = [50, 55, 60, 65].flatMap(largo => Array.from({ length: (largo - 40) / 5 + 1 },
  (_, i) => ({ modelo: 'BR4' as const, largo, ancho: largo / 2, alto: 40 + 5 * i })));
it.each(cuatroAsas)('la hoja BR4 $largo × $ancho × $alto se lee entera y sin nada encima', referencia => {
  const hojas = hojasDe([{ referencia, patron: 'normal', cantidad: 1, color: 'AZUL', of: '1' }]);
  expect(hojas).toHaveLength(1);
  legible(hojas[0]);
});

it('las letras de varias BR4 dejan libres las flechas de la banda y los frentes', () => {
  const hojas = hojasDe([cuatroAsas[0], cuatroAsas.at(-1)!].map(referencia =>
    ({ referencia, patron: 'normal', cantidad: 1, color: 'AZUL', of: '1' })));
  expect(hojas).toHaveLength(2);
  for (const hoja of hojas) {
    legible(hoja);
    expect(hoja.textos.filter(t => /^[AB]$/.test(t.texto))).toHaveLength(8);
  }
});

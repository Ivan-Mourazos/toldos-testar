import { describe, expect, it } from 'vitest';
import { calcLona, type LonaInput } from '../calc/lona.ts';
import { calcBaqueton } from '../calc/baqueton.ts';
import { DEFAULT_PARAMS } from '../calc/params.ts';
import { emptyBaqueton, emptyLona } from '../entradas-vacias.ts';
import { llevaEmpate } from '../hoja/pagina.ts';
import type { ElementoHoja } from '../hoja/tipos.ts';
import { rolloMm } from '../rollo.ts';
import { generarCorteRemolques } from './index.js';

// Iván, 30/12/2026 (AR2606153): «el remolque A va a cortarse en el rollo de 300». El contorno de 253 × 307,6 no
// cabe en 250 y salía con empate; en 300 va entero. El B y C, grises en 250, siguen con el suyo.
const ROJO_300 = 'PVC 580 ROJO 3020 · 300 AN', GRIS_250 = 'PVC 580 GRIS 7037 · 250 AN';
const lona = (version: string, material: string, extra: Partial<LonaInput> = {}) => {
  const input: LonaInput = {
    ...emptyLona(), largo: 250, ancho: 143, altoDelante: 81, altoAtras: 81, aguas: 0, radioEsquina: 8, tipoPerfil: 'TIPO 05',
    recogeDelante: 'NO', recogeAtras: 'GOMA', ventana: true, ventanaAncho: 50, ventanaAlto: 35,
    modoOllaos: 'REPARTIDOS', pasoOllaos: 35, primerOllao: 2.5, material, ...extra,
  };
  input.cabecera = { ...input.cabecera, ordenFabricacion: version === '10' ? '0235104' : '0235105' };
  return { version, tipo: 'lona', input, result: calcLona(input, DEFAULT_PARAMS), paramsSnapshot: DEFAULT_PARAMS };
};
const generar = (elementos: unknown[]) => generarCorteRemolques({ orderCode: 'AR2606153', params: DEFAULT_PARAMS, elementos, summary: {} } as never);
const valores = (c: { entidades: { textos: Array<{ valor: unknown }> } }) => c.entidades.textos.map((t) => String(t.valor));

describe('ancho del rollo según la lona', () => {
  it('lo lee del nombre del material y, si no lo dice, 250', () => {
    expect(rolloMm(ROJO_300)).toBe(3000);
    expect(rolloMm(GRIS_250)).toBe(2500);
    expect(rolloMm('LONA G650 2L 650 :ROJO P12030 :270AN')).toBe(2700);
    expect(rolloMm('LONA LAC650 IGN.M2 680 :GRIS 654 :300 CM')).toBe(3000);
    expect(rolloMm('LONA NS86 2L 630 g/m² :GRIS CLARO 7038 :250 AN (580)')).toBe(2500);
    expect(rolloMm('PVC GRIS')).toBe(2500);
    expect(rolloMm(undefined)).toBe(2500);
  });

  it('el contorno que en 250 lleva empate, en 300 va entero y nada se sale del rollo', () => {
    const { cortes, aMano } = generar([lona('10', ROJO_300), lona('11', GRIS_250, { cantidad: 2 })]);
    expect(aMano).toEqual([]);
    const rojos = cortes.filter((c) => c.material === ROJO_300), grises = cortes.filter((c) => c.material === GRIS_250);
    expect(rojos).toHaveLength(1);
    const [rojo] = rojos;
    expect(rojo.anchoRollo).toBe(3000);
    expect(rojo.opcion).toBeUndefined();
    expect(rojo.avisos.join(' ')).not.toMatch(/empate/);
    expect(rojo.ocupadas.every((p) => p.y >= 0 && p.y + p.hueco <= 3000.01)).toBe(true);
    expect(rojo.ocupadas.some((p) => p.y + p.hueco > 2500)).toBe(true);
    expect(grises.every((c) => c.anchoRollo === 2500 && c.avisos.some((a) => /empate/.test(a)))).toBe(true);
  });

  it('el DXF avisa del rollo que no es el de siempre', () => {
    const { cortes } = generar([lona('10', ROJO_300), lona('11', GRIS_250)]);
    expect(valores(cortes[0])).toEqual(expect.arrayContaining(['LONA PVC 580 ROJO 3020', 'DERECHO', 'ROLLO DE 300']));
    expect(valores(cortes[1])).toContain('LONA PVC 580 GRIS 7037');
    expect(valores(cortes[1]).join(' ')).not.toMatch(/ROLLO DE/);
  });

  it('el plano rotula el rollo de cada corte y no pinta empate en el de 300', () => {
    const solo = generar([lona('10', ROJO_300)]).archivo!.plano.dxf;
    expect(solo).not.toMatch(/EMPATE/);
    expect(generar([lona('10', GRIS_250)]).archivo!.plano.dxf).toMatch(/EMPATE 2 CM/);
  });

  it('lo que tampoco cabe en 300 se empata a 300', () => {
    const [corte] = generar([lona('10', ROJO_300, { largo: 400 })]).cortes;
    // Contorno de 403: 300 + tira de 105 (103 + 2 de empate).
    expect(corte.avisos.join(' ')).toMatch(/tira(?: entera)? de (?:\S+ × )?105 cm/);
    expect(corte.ocupadas.every((p) => p.y + p.hueco <= 3000.01)).toBe(true);
  });

  it('un baquetón en 300 tampoco se empata si cabe', () => {
    const baq = (material: string) => {
      const input = { ...emptyBaqueton(), largo: 260, ancho: 255, baqueton: 10, cantidad: 1, material };
      return { version: '10', tipo: 'baqueton', input, result: calcBaqueton(input, DEFAULT_PARAMS), paramsSnapshot: DEFAULT_PARAMS };
    };
    expect(generar([baq(GRIS_250)]).cortes[0].avisos.join(' ')).toMatch(/empate/);
    expect(generar([baq(ROJO_300)]).cortes[0].avisos.join(' ')).not.toMatch(/empate/);
    expect(llevaEmpate(baq(GRIS_250) as unknown as ElementoHoja)).toBe(true);
    expect(llevaEmpate(baq(ROJO_300) as unknown as ElementoHoja)).toBe(false);
  });

  it('la hoja de taller solo pide soldadura si de verdad lleva empate', () => {
    expect(llevaEmpate(lona('10', ROJO_300) as unknown as ElementoHoja)).toBe(false);
    expect(llevaEmpate(lona('10', GRIS_250) as unknown as ElementoHoja)).toBe(true);
  });
});

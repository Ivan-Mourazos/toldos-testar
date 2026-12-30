import { describe, expect, it } from 'vitest';
import { calcLona, type LonaInput } from '../calc/lona.ts';
import { DEFAULT_PARAMS } from '../calc/params.ts';
import { emptyLona } from '../entradas-vacias.ts';
import { generarCorteRemolques } from './index.js';

// Iván, 30/12/2026 (AR2606153, B y C): la opción de la tira entera sacaba dos restos, uno por remolque, y «sería un
// resto solo»: las tiras apiladas sin hueco, como en su DWG (307,6 × 10, con la raya de abajo suelta).
const corte = (cantidad: number) => {
  const input: LonaInput = {
    ...emptyLona(), largo: 250, ancho: 143, altoDelante: 81, altoAtras: 81, aguas: 0, radioEsquina: 8, tipoPerfil: 'TIPO 05',
    recogeDelante: 'NO', recogeAtras: 'GOMA', ventana: true, ventanaAncho: 50, ventanaAlto: 35, cantidad,
    modoOllaos: 'REPARTIDOS', pasoOllaos: 35, primerOllao: 2.5, material: 'PVC 580 GRIS 7037 · 250 AN',
  };
  input.cabecera = { ...input.cabecera, ordenFabricacion: '0235105' };
  const el = { version: '11', tipo: 'lona', input, result: calcLona(input, DEFAULT_PARAMS), paramsSnapshot: DEFAULT_PARAMS };
  const { cortes } = generarCorteRemolques({ orderCode: 'AR2606153', params: DEFAULT_PARAMS, elementos: [el], summary: {} } as never);
  return cortes.find((c) => /TIRA ENTERA/.test(String(c.opcion ?? '')))!;
};

describe('tiras enteras de varios remolques, para cortar de restos', () => {
  it('salen en un solo resto, apiladas sin hueco', () => {
    const c = corte(2);
    expect(c.apartes).toHaveLength(1);
    const [resto] = c.apartes;
    expect([resto.y, resto.w, resto.h]).toEqual([0, 3076, 100]);
    expect(resto.nombre).toBe('TIRAS ENTERAS A4 + B4 307.6 × 10 CM');
    const valores = c.entidades.textos.map((t) => String(t.valor));
    expect(valores.filter((v) => v === 'CORTAR DE RESTOS')).toHaveLength(1);
    // Una sola raya entre las dos tiras, de lado a lado, y la de abajo suelta a 5 mm de cada lado.
    const rayas = c.entidades.lineas.filter((l) => l.capa === 'DISCO1' && l.x1 >= resto.x - 1 && l.y1 === l.y2)
      .map((l) => [l.y1, Math.min(l.x1, l.x2) - resto.x, Math.max(l.x1, l.x2) - resto.x].map((v) => Math.round(v))).sort((a, b) => a[0] - b[0]);
    expect(rayas).toEqual([[0, 5, 3071], [50, 0, 3076], [100, 0, 3076]]);
  });

  it('los nombres grandes de las tiras no se pisan', () => {
    const c = corte(2), [resto] = c.apartes;
    const nombres = c.entidades.textos.filter((t) => t.capa === 'texto' && t.x > resto.x && /^[AB]4$/.test(String(t.valor)));
    expect(nombres).toHaveLength(2);
    const [a, b] = nombres;
    expect(Math.abs(a.x - b.x) > 300 || Math.abs(a.y - b.y) >= Math.max(a.h, b.h)).toBe(true);
  });

  it('con un remolque solo, como siempre', () => {
    const [resto] = corte(1).apartes;
    expect([resto.nombre, resto.w, resto.h]).toEqual(['TIRA ENTERA 307.6 × 5 CM', 3076, 50]);
  });
});

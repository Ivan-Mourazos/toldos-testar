import { describe, expect, it } from 'vitest';
import { anchoArial } from '../domain/corteLona/texto.js';
import { dxfACmt } from '../cmt/index.ts';
import { leerDxf, number, value } from '../cmt/dxf.ts';
import { corteIndividual } from './individual.ts';
import { leerReferencia } from './referencia.ts';
import type { Patron } from './tipos.ts';

const corte = (codigo: string, patron: Patron = 'normal') => corteIndividual(leerReferencia(codigo)!, patron);
const textos = (codigo: string, patron?: Patron) => corte(codigo, patron).entidades.textos.map(t => t.valor);

describe('corte individual de una bolsa', () => {
  it('el nombre dice el patrón, porque los ficheros de siempre no lo distinguen', () => {
    expect(corte('CAC45CM50CM', 'reforzado').nombre).toBe('CAC45H50 REFORZADA');
    expect(corte('CAC45CM50CM').nombre).toBe('CAC45H50 NORMAL');
    expect(corte('BR260X40:55CM', 'reforzado').nombre).toBe('BR2-60X40H55');
    expect(corte('BR455X27,5:40CM').nombre).toBe('BR4-55X27,5H40');
  });

  it('corta lo mismo que el fichero CAC45H50 de la máquina', () => {
    const e = corte('CAC45CM50CM', 'reforzado').entidades;
    const largo = e.lineas.filter(l => l.capa === 'DISCO1').reduce((s, l) => s + Math.hypot(l.x2 - l.x1, l.y2 - l.y1), 0)
      + e.circulos.reduce((s, c) => s + 2 * Math.PI * c.r, 0)
      + e.arcos.reduce((s, a) => s + a.r * (a.hasta - a.desde) * Math.PI / 180, 0);
    // Cuerpo 1441 × 660, discos de 465 y 455, y la cordura: dos arcos y dos rectas.
    const arcos = (3417.4 * 24.1 + 3848.2 * 24) * Math.PI / 180;
    const maquina = 2 * (1441 + 660) + Math.PI * (465 + 455) + arcos + 2 * 430.8;
    expect(Math.abs(largo - maquina)).toBeLessThan(15);
  });

  it('escribe lo que no corta la máquina', () => {
    expect(textos('CAC45CM45CM', 'reforzado')).toEqual(expect.arrayContaining([
      'CAC45H45 REFORZADA', 'BASE MADERA Ø45 CM', 'ARO Ø45 CM', '2 CINTAS NEGRAS DE SOLDAR DE 239 CM (62 + 115 + 62)', 'BOLSILLO TRANSPARENTE DE 10 × 12 CM, ABIERTO POR UN LADO', 'CORDURA']));
    expect(textos('BR260X40:55CM')).toEqual(expect.arrayContaining([
      'BR2-60X40H55', 'BASE MADERA 59 × 40 CM', '2 ANILLAS', '1 CINTA DE 480 CM', '2 CINTAS DE 40 CM', '2 CINTAS DE 30 CM']));
  });

  it('dice que falta la medida de la cinta en vez de callarla', () => {
    expect(textos('BR265X35:55CM')).toContain('1 CINTA: MEDIDA SIN CONFIRMAR');
  });

  // Todas las formas que hay: bajas y anchas, altas y estrechas, y rectangulares.
  const VARIADAS = ['CAC30CM40CM', 'CAC45CM50CM', 'CAC50CM100CM', 'BN20CM200CM', 'BN40CM100CM', 'BR275X40:60CM', 'BR260X40:55CM', 'BR460X30:50CM', 'BR465X32,5:65CM'];
  const caja = (cs: ReturnType<typeof corte>['colocadas']) => ({
    largo: Math.max(...cs.map(c => c.x + c.w)) - Math.min(...cs.map(c => c.x)), ancho: Math.max(...cs.map(c => c.y + c.h)) - Math.min(...cs.map(c => c.y)) });

  it.each(VARIADAS)('%s: las piezas no se pisan, caben en el rollo y no gastan más que puestas en fila', codigo => {
    for (const patron of ['normal', 'reforzado'] as const) {
      const { colocadas } = corte(codigo, patron);
      colocadas.forEach((a, i) => colocadas.slice(i + 1).forEach(b => {
        const hueco = Math.max(b.x - a.x - a.w, a.x - b.x - b.w, b.y - a.y - a.h, a.y - b.y - b.h);
        expect(hueco, `${a.pieza.clave} y ${b.pieza.clave}`).toBeGreaterThanOrEqual(20 - .01);
      }));
      const pvc = colocadas.filter(c => c.pieza.tela === 'pvc'), cordura = colocadas.filter(c => c.pieza.tela === 'cordura');
      expect(caja(pvc).ancho).toBeLessThanOrEqual(3000);
      expect(caja(cordura).ancho).toBeLessThanOrEqual(1606);
      expect(caja(pvc).largo).toBeLessThanOrEqual(pvc.reduce((s, c) => s + c.pieza.w + 20, -20));
    }
  });

  it('gira el cuerpo a lo ancho del rollo si así gasta menos', () => {
    const pvc = (c: string) => corte(c, 'reforzado').colocadas.filter(p => p.pieza.tela === 'pvc');
    expect(caja(pvc('CAC45CM50CM')).largo).toBeCloseTo(660, 0);
    expect(pvc('CAC45CM50CM')[0].girada).toBe(true);
    expect(pvc('BN30CM200CM')[0].girada).toBe(false);
  });

  it('la cordura va a lo ancho del rollo de 1,60, también la de 160,5 cm; las más largas, a lo largo', () => {
    const cordura = (p: Patron, codigo = 'CAC45CM50CM') => corte(codigo, p).colocadas.find(c => c.pieza.tela === 'cordura')!;
    expect(cordura('normal').girada).toBe(true);
    expect(cordura('reforzado').girada).toBe(true);
    expect(cordura('reforzado', 'CAC50CM100CM').girada).toBe(false);
    expect(cordura('normal', 'BR465X32,5:65CM').girada).toBe(false);
  });

  it('el nombre de cada pieza no toca ninguna raya ni se sale de los discos', () => {
    for (const codigo of [...VARIADAS, 'CAC50CM90CM', 'BR450X25:40CM', 'BR450X25:50CM']) {
      const { textos: rotulos, lineas, circulos } = corte(codigo, 'reforzado').entidades;
      for (const t of rotulos.filter(t => t.centrado)) {
        const largo = anchoArial(t.valor, t.h) / 2 + 8, alto = t.h / 2 + 8, [w, h] = t.giro ? [alto, largo] : [largo, alto];
        const pisa = lineas.some(l => Array.from({ length: 201 }, (_, i) => i / 200)
          .some(k => Math.abs(l.x1 + (l.x2 - l.x1) * k - t.x) < w && Math.abs(l.y1 + (l.y2 - l.y1) * k - t.y) < h));
        expect(pisa, `${codigo}: ${t.valor}`).toBe(false);
        for (const c of circulos.filter(c => Math.hypot(c.x - t.x, c.y - t.y) < 1)) expect(Math.hypot(w, h), `${codigo}: ${t.valor}`).toBeLessThan(c.r);
      }
    }
  });

  it('lo dibujado queda dentro de la caja de su pieza, también al girarla', () => {
    for (const codigo of VARIADAS) {
      const { colocadas, entidades: e } = corte(codigo, 'reforzado');
      const dentro = (x: number, y: number) => colocadas.some(c => x >= c.x - 1 && x <= c.x + c.w + 1 && y >= c.y - 1 && y <= c.y + c.h + 1);
      for (const l of e.lineas) expect(dentro(l.x1, l.y1) && dentro(l.x2, l.y2), codigo).toBe(true);
      for (const c of e.circulos) expect(dentro(c.x - c.r, c.y - c.r) && dentro(c.x + c.r, c.y + c.r), codigo).toBe(true);
      for (const a of e.arcos) for (const g of [a.desde, (a.desde + a.hasta) / 2, a.hasta]) {
        const t = g * Math.PI / 180;
        expect(dentro(a.x + a.r * Math.cos(t), a.y + a.r * Math.sin(t)), `${codigo}: arco`).toBe(true);
      }
    }
  });

  it.each(['CAC45CM50CM', 'BN30CM100CM', 'BR260X40:55CM', 'BR455X27,5:40CM'])('%s sale en DXF con capas del corte y pasa a CMT sin dudas', codigo => {
    const { dxf } = corte(codigo, 'reforzado');
    const entidades = leerDxf(dxf).entities;
    expect(new Set(entidades.map(e => value(e, 8)))).toEqual(new Set(['DISCO1', 'DISCO2', 'CUTTER', 'ROTULADOR', 'taladro', 'texto']));
    expect(entidades.every(e => Number.isFinite(number(e, 10)))).toBe(true);
    const r = dxfACmt(dxf, { sinLeyenda: true });
    expect(r.dudas).toEqual([]);
    expect(r.cmt).not.toBeNull();
  });
});

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { puerta5743 } from '../../../puertas/__fixtures__/tgm5743.ts';
import type { CotaAlzado } from '../../../puertas/alzado.ts';
import { calcularPuerta } from '../../../puertas/calcular.ts';
import { nuevaPuertaDeCliente } from '../../../puertas/nuevaPuertaCliente.ts';
import { puertaParaAlzadoTgm } from '../../../puertas/tgm.ts';
import type { Puerta } from '../../../puertas/tipos.ts';
import { geometriaPantallaPuerta } from '../alzadoPantalla';
import { admiteRealista, letraQueCabe, piezasFrente, relieveEntrada, sobreLona } from './piezasFrente';
import { PuertaRealista } from './PuertaRealista';

type Tgm = NonNullable<Puerta['tgm']>;
const puerta = (cliente: string, tipo: string, tgm: Partial<Tgm> = {}): Puerta => {
  const p = nuevaPuertaDeCliente(cliente, tipo), alto = cliente === 'tgm' ? 400 : 427.5;
  return puertaParaAlzadoTgm({ ...p, frente: 400, color: 'VERDE 6026', tgm: { ...p.tgm!, altoHueco: alto, ...tgm } });
};
const ver = (p: Puerta) => {
  const g = geometriaPantallaPuerta(p, calcularPuerta(p), 'A');
  return { g, piezas: piezasFrente(p, g) };
};
const variantes: Array<[string, Puerta]> = [
  ['TGM con saco', puerta('tgm', 'enrollable', { abajo: 'saco' })],
  ['TGM con tubo', puerta('tgm', 'enrollable', { abajo: 'tubo' })],
  ['TGM de rejilla', puerta('tgm', 'enrollable', { abajo: 'saco', lona: 'rejilla' })],
  ['Alvarellos', puerta('alvarellos', 'enrollable')],
  ['TGM con ventanal', puertaParaAlzadoTgm(puerta5743('tgm'))],
  ['genérica con ventanal', puertaParaAlzadoTgm(puerta5743('general'))],
];

describe('piezas del dibujo realista', () => {
  it.each(variantes)('%s: todo cae dentro de la puerta y las cotas son las del alzado', (_, p) => {
    const { g, piezas } = ver(p);
    expect(admiteRealista(p)).toBe(true);
    const delAlzado = g.formas.filter((f): f is CotaAlzado => f.tipo === 'cota');
    for (const c of piezas.cotas) expect(delAlzado).toContain(c);
    // Nunca faltan el frente y el alto.
    expect(piezas.cotas.some(c => Math.abs(c.x2 - c.x1 - piezas.F) < 0.01), 'frente').toBe(true);
    expect(piezas.cotas.some(c => Math.abs(Math.abs(c.y2 - c.y1) - piezas.H) < 0.01), 'alto').toBe(true);
    expect(piezas.entradas.length).toBeGreaterThan(0);
    for (const e of piezas.entradas) {
      expect(e.y).toBeGreaterThanOrEqual(-0.01);
      expect(e.y + e.alto).toBeLessThanOrEqual(piezas.H + 0.01);
      expect(e.eje).toBeGreaterThan(e.y); expect(e.eje).toBeLessThan(e.y + e.alto);
      expect(e.bulto).toBeGreaterThan(0);
    }
    const { vista } = piezas;
    expect(vista.yMin + vista.alto).toBeGreaterThan(piezas.fondo);
  });

  it('pone los tubos donde los pone el alzado', () => {
    const { g, piezas } = ver(puerta('tgm', 'enrollable', { abajo: 'saco' }));
    const tubos = g.formas.flatMap(f => f.tipo === 'linea' && f.clase === 'puerta-tubo' ? [f.y1] : []);
    expect(tubos.length).toBeGreaterThan(0);
    expect(piezas.entradas.map(e => e.eje)).toEqual(expect.arrayContaining(tubos));
  });

  it('el saco termina abajo del todo y el ventanal enseña el plástico que se ve, de lado a lado', () => {
    const { piezas } = ver(puertaParaAlzadoTgm(puerta5743('tgm')));
    expect(piezas.saco).not.toBeNull();
    expect(piezas.saco!.y + piezas.saco!.alto).toBeCloseTo(piezas.fondo, 5);
    expect(piezas.cristales).toHaveLength(1);
    // Se cortan 39 cm; 2 cm por borde quedan soldados debajo de la lona.
    expect(piezas.cristales[0].visto.alto).toBeCloseTo(35, 5);
    expect(piezas.cristales[0].visto.ancho).toBeCloseTo(piezas.F, 5);
  });

  it('las demás puertas no lo ofrecen todavía', () => {
    expect(admiteRealista(nuevaPuertaDeCliente('belts', 'enrollable'))).toBe(false);
  });
});

describe('relieve de la E.T.', () => {
  const e = { diametro: 50, bulto: 5 };
  it('sobresale el radio del tubo más la lona, baja sin saltos y acaba plana', () => {
    expect(relieveEntrada(e, 0)).toBeCloseTo(2.54, 5);
    expect(relieveEntrada(e, 5)).toBe(0);
    for (let v = 0; v < 5; v += 0.05) {
      const baja = relieveEntrada(e, v) - relieveEntrada(e, v + 0.05);
      expect(baja).toBeGreaterThanOrEqual(0); expect(baja).toBeLessThan(0.1);
      expect(relieveEntrada(e, -v)).toBe(relieveEntrada(e, v));
    }
  });
});

describe('pestaña «Realista»', () => {
  it('distingue las cotas que caen sobre la lona', () => {
    const { piezas } = ver(puertaParaAlzadoTgm(puerta5743('tgm')));
    const deFrente = piezas.cotas.filter(c => Math.abs(c.x2 - c.x1 - piezas.F) < 0.01);
    // La del frente va por encima de la puerta; la del ventanal, dentro.
    expect(deFrente.some(c => !sobreLona(piezas, c))).toBe(true);
    expect(deFrente.every(c => sobreLona(piezas, c) === (c.texto.y > 0))).toBe(true);
  });
  it('achica la letra solo si un número pisaría la cota de al lado', () => {
    const cota = (linea: number, x: number, giro = 0) => ({ tipo: 'cota', x1: 0, x2: 0, y1: 0, y2: 10, linea, valor: 1, marcas: 0, texto: { x, y: 5, giro } }) as unknown as CotaAlzado;
    const dos = [cota(10, 12), cota(50, 48, -90)];
    expect(letraQueCabe(dos, 8, () => '1081')).toBe(8);
    const letra = letraQueCabe(dos, 12, () => 'T 1807,5');
    expect(letra).toBeLessThan(12);
    expect(8 * 0.53 * 0.85 * letra).toBeLessThan(38);
  });
  it('sin 3D enseña el alzado de siempre', () => {
    const p = puerta('tgm', 'enrollable', { abajo: 'saco' });
    const html = renderToStaticMarkup(<PuertaRealista puerta={p} resultado={calcularPuerta(p)} letra="A" />);
    expect(html).toContain('puerta-alzado'); expect(html).not.toContain('Dibujo realista');
  });
});

import { expect, it } from 'vitest';
import { calcularPiscina } from './calcular.ts';
import * as casos from './casos.ts';
import { ALTO_NUMERO, CAPA_ROLLOS, dibujarEmpates, numerosEmpate } from './empates.ts';
import { ranurasDesague } from './desagues.ts';
import { caja, distancia, superficie } from './geometria.ts';
import type { Punto } from './tipos.ts';

function dentro([x, y]: Punto, p: Punto[]) {
  let si = false;
  p.forEach(([x1, y1], i) => {
    const [x2, y2] = p[(i + 1) % p.length];
    if ((y1 > y) !== (y2 > y) && x < x1 + (x2 - x1) * (y - y1) / (y2 - y1)) si = !si;
  });
  return si;
}

it.each(Object.entries(casos))('%s: cada número cae entero en los dos paños que se sueldan y en el mismo sitio', (_, ficha) => {
  const calculo = calcularPiscina(ficha);
  for (const reparto of calculo.repartos) {
    const numeros = numerosEmpate(calculo, reparto, ficha.lona.rollo);
    expect(numeros.map(n => n.numero)).toEqual(reparto.panos.slice(1).map((_, i) => i + 1));
    for (const n of numeros) {
      expect(n.enRollo.map(e => e.pano)).toEqual([String(n.numero), String(n.numero + 1)]);
      for (const { pano, punto } of n.enRollo) {
        const p = reparto.panos.find(q => q.nombre === pano)!, m = ALTO_NUMERO / 2;
        for (const [dx, dy] of [[-m, -m], [m, -m], [m, m], [-m, m]]) expect(dentro([punto[0] + dx, punto[1] + dy], p.enRollo)).toBe(true);
        // A la misma distancia de cada esquina que sobre la lona: al soldar coinciden.
        p.enLona.forEach((v, i) => expect(distancia(punto, p.enRollo[i])).toBeCloseTo(distancia(n.enLona, v), 4));
      }
    }
  }
});

it.each(Object.entries(casos))('%s: los rollos tapan todo el corte y se pisan 2 cm', (_, ficha) => {
  const calculo = calcularPiscina(ficha), { lienzo } = dibujarEmpates(ficha, calculo, 'A')!;
  const rollos = lienzo.polilineas.filter(p => p.capa === CAPA_ROLLOS).map(p => caja(p.puntos));
  const corte = lienzo.polilineas.find(p => p.capa === 'DISCO1')!.puntos, c = caja(corte);
  expect(rollos).toHaveLength(calculo.reparto!.panos.length);
  rollos.slice(1).forEach((r, i) => expect(rollos[i].x1 - r.x0).toBeCloseTo(2, 6));
  expect(c.x0).toBeCloseTo(0, 6);
  expect(rollos.at(-1)!.x1).toBeGreaterThanOrEqual(c.x1 - 1e-6);
  // Girada, pero no en espejo.
  expect(superficie(corte)).toBeCloseTo(superficie(calculo.corte), 2);
});
it('nombra cada paño y numera cada empate, también en el reparto elegido como opción 2', () => {
  const textos = (f: typeof casos.AR2605434) => dibujarEmpates(f, calcularPiscina(f), 'B')!.lienzo.textos.map(t => t.valor);
  expect(textos(casos.AR2605434)).toEqual(['B1', 'B2', 'B3', '1', '2']);
  expect(textos({ ...casos.AR2605434, reparto: 'corto' })).toHaveLength(11);
});
it('la punta estrecha del AR.26.05710 lleva su nombre fuera de la pieza y a tamaño legible', () => {
  const calculo = calcularPiscina(casos.AR2605710), { lienzo } = dibujarEmpates(casos.AR2605710, calculo, 'A')!;
  const punta = lienzo.textos.find(t => t.valor === 'A6')!;
  expect(punta.h).toBe(30);
  expect(punta.x).toBeGreaterThan(caja(lienzo.polilineas.find(p => p.capa === 'DISCO1')!.puntos).x1);
});
it('lleva la rejilla y no dibuja nada sin reparto', () => {
  const ficha = { ...casos.AR2605269, rejilla: { ancho: 30, largo: 700, lado: 0, distancia: 200, material: 'PANPISCINA' as const } };
  expect(dibujarEmpates(ficha, calcularPiscina(ficha), 'A')!.lienzo.polilineas.filter(p => p.capa === 'ROTULADOR')).toHaveLength(1);
  const sinLona = { ...ficha, lona: { codigo: '', nombre: '', rollo: 0 } };
  expect(dibujarEmpates(sinLona, calcularPiscina(sinLona), 'A')).toBeNull();
});
it('ningún nombre de paño pisa la rejilla', () => {
  const ficha = { ...casos.AR2605269, reparto: 'corto', rejilla: { ancho: 30, largo: 767, lado: 0, distancia: 218, material: 'PANPISCINA' as const } };
  const { lienzo } = dibujarEmpates(ficha, calcularPiscina(ficha), 'A')!;
  const r = caja(lienzo.polilineas.find(p => p.capa === 'ROTULADOR')!.puntos);
  const nombres = lienzo.textos.filter(t => t.capa === 'texto');
  expect(nombres).toHaveLength(4);
  for (const t of nombres) expect(t.y + t.h / 2 < r.y0 || t.y - t.h / 2 > r.y1).toBe(true);
});
it('lleva las marcas de anclaje y las ranuras, como el AR.26.05710 de la oficina', () => {
  const ficha = { ...casos.AR2605710, rejilla: { ancho: 30, largo: 400, lado: 0, distancia: 150, material: 'PANPISCINA' as const } };
  const calculo = calcularPiscina(ficha), { lienzo } = dibujarEmpates(ficha, calculo, 'A')!;
  const marcas = [...calculo.esquinas, ...calculo.intermedias.flat()];
  const corte = lienzo.polilineas.find(p => p.capa === 'DISCO1')!.puntos;
  const circulos = lienzo.circulos.filter(c => c.capa === 'ROTULADOR');
  expect(circulos).toHaveLength(marcas.length);
  // Cada marca, a la misma distancia de las esquinas que sobre la lona.
  circulos.forEach((c, i) => corte.forEach((v, k) => expect(distancia([c.x, c.y], v)).toBeCloseTo(distancia(marcas[i], calculo.corte[k]), 4)));
  const ranuras = lienzo.polilineas.filter(p => p.capa === 'CUTTER');
  expect(ranuras).toHaveLength(ranurasDesague(ficha, calculo, calculo.reparto).length);
  const rejilla = lienzo.polilineas.find(p => p.capa === 'ROTULADOR')!.puntos;
  for (const r of ranuras) {
    expect(r).toMatchObject({ cerrada: true, curvas: [0, 1, 0, 1] });
    for (const p of r.puntos) expect(dentro(p, rejilla)).toBe(true);
  }
});

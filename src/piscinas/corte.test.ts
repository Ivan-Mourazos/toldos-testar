import { expect, it } from 'vitest';
import { CAPAS_DXF_CORTE } from '../domain/corteLona/dxfCorte.js';
import { registrosDxf, valor } from '../domain/corteLona/dxfTestHelpers.js';
import { tieneOpciones } from '../puertas/opcionesRestos.ts';
import { AR2605207, AR2605269, AR2605434, AR2605710 } from './casos.ts';
import { generarCortePiscinas } from './corte.ts';
import { ranurasDesague } from './desagues.ts';
import { distancia } from './geometria.ts';
import type { FichaPiscina, PedidoPiscinas, Punto } from './tipos.ts';

const pedido = (...fichas: FichaPiscina[]): PedidoPiscinas => ({
  schemaVersion: 1, kind: 'piscinas', orderCode: 'AR2605269',
  elementos: fichas.map((input, i) => ({ id: String(i), input })),
});
const conRejilla = (f: FichaPiscina, largo: number, distancia = 150): FichaPiscina =>
  ({ ...f, of: '123', rejilla: { lado: 0, ancho: 30, largo, distancia, material: 'PANPISCINA' } });

function dentro([x, y]: Punto, puntos: Punto[]) {
  return puntos.filter(([a, b], i) => {
    const [c, d] = puntos[(i + 1) % puntos.length];
    return (b > y) !== (d > y) && x < a + (c - a) * (y - b) / (d - b);
  }).length % 2 === 1;
}

it('AR2605269 al lado corto ocupa 1904 cm y marca los 40 amarres en todos sus paños', () => {
  const { lonas: [{ calculo }], cortes: [c] } = generarCortePiscinas(pedido({ ...AR2605269, reparto: 'corto' }));
  expect(c.largo).toBeCloseTo(19040);
  const puntos = [...calculo.esquinas, ...calculo.intermedias.flat()];
  expect(puntos).toHaveLength(40);
  let total = 0;
  for (const p of calculo.reparto!.panos) {
    for (const punto of puntos.filter(q => dentro(q, p.enLona))) {
      total++;
      expect(c.entidades.circulos.some(m => m.capa === 'ROTULADOR' && m.r === 3 && p.enLona.every((a, i) =>
        Math.abs(distancia(a, punto) - distancia(p.enRollo[i], [m.x / 10, m.y / 10])) < 1e-6))).toBe(true);
    }
  }
  expect(c.entidades.circulos).toHaveLength(total);
  expect(c.entidades.textos.filter(t => t.capa === 'ROTULADOR' && t.h === 10 && t.centrado)).toHaveLength(6);
});

it('marca en ambos paños la mordaza que cae en el solape', () => {
  const ficha = { ...AR2605269, reparto: 'corto', lona: { ...AR2605269.lona, rollo: 273 } };
  const { lonas: [{ calculo }], cortes: [c] } = generarCortePiscinas(pedido(ficha));
  const [x] = calculo.intermedias[0][8];
  // El primer solape va de 598,5 a 600,5 cm sobre la lona.
  for (const [u, v] of [[65, (871.5 - x) * 10], [4825, (600.5 - x) * 10]]) {
    expect(c.entidades.circulos.some(m => Math.hypot(m.x - u, m.y - v) < 1e-6)).toBe(true);
  }
});

it('recorta solo los cuatro lados de la rejilla y deja libres los nombres', () => {
  const ficha = conRejilla({ ...AR2605269, reparto: 'corto' }, 767, 218);
  const { cortes: [c] } = generarCortePiscinas(pedido(ficha));
  const marcas = c.entidades.lineas.filter(l => l.capa === 'ROTULADOR');
  expect(marcas).toHaveLength(10);
  const largo = marcas.reduce((s, l) => s + Math.hypot(l.x2 - l.x1, l.y2 - l.y1), 0);
  expect(largo).toBeCloseTo(2 * (767 + 30 + 3 * 2) * 10);
  for (const [i, t] of c.colocadas.entries()) {
    expect(t.pieza.id).toBe('0:pano-' + (i + 1));
    const nombre = c.entidades.textos.find(n => n.valor === 'A' + (i + 1))!;
    expect(nombre).toMatchObject({ capa: 'texto', h: 300, centrado: true });
    expect(Math.abs(nombre.x - t.x - 2375)).toBeGreaterThan(450);
  }
});

it('si el reparto elegido ya no existe con estas medidas, corta los propuestos en vez de nada', () => {
  const { lonas: [{ calculo, cortes }] } = generarCortePiscinas(pedido({ ...AR2605434, reparto: 'lado' }));
  expect(cortes).toHaveLength(calculo.repartos.length);
});

it('AR2605434 ofrece los dos repartos salvo que se elija uno', () => {
  const { cortes } = generarCortePiscinas(pedido(AR2605434));
  expect(cortes.map(c => [c.opcion, c.largo])).toEqual([['principal', 38910], ['con-restos', 44100]]);
  expect(cortes.every(tieneOpciones)).toBe(true);
  expect(cortes.flatMap(c => c.entidades.textos.map(t => t.valor))).toEqual(expect.arrayContaining([
    'OPCIÓN 1 · MENOS LONA', 'OPCIÓN 2 · PAÑOS AL LADO CORTO', '38,91 ML DE ROLLO', '44,10 ML DE ROLLO',
  ]));
  const elegido = generarCortePiscinas(pedido({ ...AR2605434, reparto: 'corto' })).cortes;
  expect(elegido.map(c => c.largo)).toEqual([44100]);
  expect(tieneOpciones(elegido[0])).toBe(false);
});

it.each([
  ['AR2605269', conRejilla(AR2605269, 767, 218)],
  ['AR2605710', conRejilla(AR2605710, 400)],
  ['AR2605207', conRejilla(AR2605207, 200)],
] as const)('%s corta una vez cada borde y deja las ranuras cerradas en su paño', (_, ficha) => {
  const { cortes, lonas: [{ calculo }], archivo } = generarCortePiscinas(pedido(ficha));
  const capas = registrosDxf(archivo!.dxf).map(r => valor(r, 8));
  expect(capas).toContain('CUTTER');
  expect(capas.every(c => CAPAS_DXF_CORTE.includes(c))).toBe(true);
  cortes.forEach(({ entidades, anchoRollo, largo }, k) => {
    const reparto = calculo.repartos[k];
    const disco = entidades.lineas.filter(l => l.capa === 'DISCO1');
    expect(disco.length).toBeGreaterThan(0);
    disco.forEach(({ x1, y1, x2, y2 }, i) => {
      expect([x1, x2].every(x => x >= 0 && x <= largo)).toBe(true);
      expect([y1, y2].every(y => y >= 0 && y <= anchoRollo)).toBe(true);
      expect(y1 === y2 && [0, anchoRollo].includes(y1)).toBe(false);
      const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy);
      const cerca = (x: number, y: number) => Math.abs(dx * (y - y1) - dy * (x - x1)) < .001 * l;
      const t = (x: number, y: number) => ((x - x1) * dx + (y - y1) * dy) / l;
      for (const b of disco.slice(i + 1)) if (cerca(b.x1, b.y1) && cerca(b.x2, b.y2)) {
        const a0 = t(b.x1, b.y1), a1 = t(b.x2, b.y2);
        expect(Math.min(l, Math.max(a0, a1)) - Math.max(0, Math.min(a0, a1))).toBeLessThan(.001);
      }
    });
    const lados = entidades.lineas.filter(l => l.capa === 'CUTTER');
    const ranuras = ranurasDesague(ficha, calculo, reparto);
    expect(ranuras.length).toBeGreaterThan(0);
    expect(lados).toHaveLength(2 * ranuras.length);
    expect(entidades.arcos).toHaveLength(lados.length);
    for (const r of ranuras) {
      const p = reparto.panos.find(p => dentro(r.centro, p.enLona))!;
      const arcos = entidades.arcos.filter(a => {
        const punto: Punto = [a.x / 10, a.y / 10];
        return p.enLona.every((q, i) => Math.abs(distancia(q, r.centro) - distancia(p.enRollo[i], punto)) <= 1.50001);
      });
      expect(arcos).toHaveLength(2);
      const [a, b] = arcos;
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(30);
      for (const signo of [-1, 1]) {
        const rad = r.giro * Math.PI / 180;
        const centro: Punto = [r.centro[0] + signo * 1.5 * Math.cos(rad), r.centro[1] + signo * 1.5 * Math.sin(rad)];
        expect(arcos.some(m => p.enLona.every((q, i) =>
          Math.abs(distancia(q, centro) - distancia(p.enRollo[i], [m.x / 10, m.y / 10])) < 1e-6))).toBe(true);
      }
      for (const arco of arcos) {
        expect(arco).toMatchObject({ capa: 'CUTTER', r: 10 });
        expect((arco.hasta - arco.desde + 360) % 360).toBeCloseTo(180);
        for (const g of [0, 90, 180]) {
          const rad = (arco.desde + g) * Math.PI / 180;
          const x = arco.x + 10 * Math.cos(rad), y = arco.y + 10 * Math.sin(rad);
          expect(dentro([x / 10, y / 10], p.enRollo)).toBe(true);
          if (g === 90) expect(Math.hypot(x - (a.x + b.x) / 2, y - (a.y + b.y) / 2)).toBeCloseTo(25);
          else expect(lados.some(l => Math.abs(Math.hypot(l.x2 - l.x1, l.y2 - l.y1) - 30) < 1e-6 &&
            Math.min(Math.hypot(x - l.x1, y - l.y1), Math.hypot(x - l.x2, y - l.y2)) < 1e-6)).toBe(true);
        }
      }
    }
  });
});

it('bloquea el archivo del pedido entero si falta OF, número de pedido o un cálculo válido', () => {
  const f = { ...AR2605269, of: '123' };
  const corte = generarCortePiscinas(pedido(AR2605269, { ...f, of: ' SIN OF ' }));
  expect(corte.sinOf).toEqual(['0', '1']);
  expect(corte.archivo).toBeNull();
  expect(generarCortePiscinas({ ...pedido(f), orderCode: ' ' }).archivo).toBeNull();
  const error = generarCortePiscinas(pedido(f, conRejilla(f, 1000)));
  expect(error.avisos[0].texto).toMatch(/^Lona B: /);
  expect(error.archivo).toBeNull();
});

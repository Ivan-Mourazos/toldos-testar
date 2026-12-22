import { describe, expect, it } from 'vitest';
import { intermediasPorLado } from './amarres.ts';
import { calcularPiscina, contornoRejilla } from './calcular.ts';
import * as casos from './casos.ts';
import { caja, contornoForma, desplazar, distancia, superficie } from './geometria.ts';
import type { CalculoPiscina, FichaPiscina, FormaPiscina, Punto } from './tipos.ts';

const cuentas = (c: CalculoPiscina) => c.intermedias.map(i => i.length);
const total = (c: CalculoPiscina) => cuentas(c).reduce((a, b) => a + b, 0);
const con = (f: FichaPiscina, cambios: Partial<FichaPiscina>): FichaPiscina => ({ ...f, ...cambios });
const mordaza = (f: FichaPiscina, porLado: (number | null)[]) => {
  if (f.amarre.tipo !== 'mordaza') throw new Error('El caso no lleva mordazas');
  return con(f, { amarre: { ...f.amarre, porLado } });
};

function dentro([x, y]: Punto, p: Punto[]) {
  let si = false;
  p.forEach(([x1, y1], i) => {
    const [x2, y2] = p[(i + 1) % p.length];
    if ((y1 > y) !== (y2 > y) && x < x1 + (x2 - x1) * (y - y1) / (y2 - y1)) si = !si;
  });
  return si;
}

describe('contornos', () => {
  it('levanta el hexágono del AR.26.05710 con sus lados y diagonales', () => {
    const { puntos, avisos } = contornoForma(casos.AR2605710.forma);
    expect(avisos).toEqual([]);
    expect(distancia(puntos[1], puntos[3])).toBeCloseTo(932.63, 0);
    expect(distancia(puntos[5], puntos[0])).toBeCloseTo(677.8, 3);
  });
  it('levanta el escalonado del AR.26.05207 desde la esquina que entra', () => {
    const { puntos, avisos } = contornoForma(casos.AR2605207.forma);
    expect(avisos).toEqual([]);
    expect(superficie(puntos)).toBeCloseTo(1066.5 * 452 - 121.5 * 274, -2);
  });
  it('avisa si una diagonal de más no cuadra, y no avisa por menos de 1 cm', () => {
    const forma = casos.AR2605710.forma as Extract<FormaPiscina, { tipo: 'poligono' }>;
    const medida = (m: number) => contornoForma({ ...forma, diagonales: [...forma.diagonales, { desde: 1, hasta: 3, medida: m }] }).avisos;
    expect(medida(933)).toEqual([]);
    expect(medida(900)[0]).toMatchObject({ nivel: 'aviso', texto: expect.stringContaining('La diagonal BD medida (900) no cuadra con los lados: daría 932,') });
  });
  it('una U no sale de las diagonales desde A: otra diagonal medida la delata', () => {
    const u: Punto[] = [[0, 0], [900, 0], [900, 600], [600, 600], [600, 300], [300, 300], [300, 600], [0, 600]];
    const { avisos } = contornoForma({ tipo: 'poligono', lados: u.map((p, i) => distancia(p, u[(i + 1) % u.length])),
      diagonales: [...[2, 3, 4, 5, 6].map(hasta => ({ desde: 0, hasta, medida: distancia(u[0], u[hasta]) })), { desde: 1, hasta: 6, medida: distancia(u[1], u[6]) }] });
    expect(avisos.map(a => a.codigo)).toContain('diagonal-no-cuadra');
  });
  it('dice qué falta o qué no cierra', () => {
    const p = (lados: number[], ac: number) => contornoForma({ tipo: 'poligono', lados, diagonales: [{ desde: 0, hasta: 2, medida: ac }] }).avisos[0].texto;
    expect(p([500, 400, 500, 400], 0)).toBe('Falta la diagonal AC.');
    expect(p([500, 0, 500, 400], 640)).toBe('Falta la medida del lado BC.');
    expect(p([500, 400, 500, 400], 950)).toContain('El triángulo ABC no cierra');
  });
  it('mueve los lados en paralelo', () => {
    expect(caja(desplazar([[0, 0], [100, 0], [100, 50], [0, 50]], 25))).toEqual({ x0: -25, y0: -25, x1: 125, y1: 75 });
  });
});

describe('mordazas', () => {
  it.each([['AR2605269', 36], ['AR2603912', 38], ['AR2604000', 42], ['AR2604665', 36]] as const)('%s: %i entre esquinas', (pedido, n) => {
    const c = calcularPiscina(casos[pedido]);
    expect(total(c)).toBe(n);
    expect(c.esquinas).toHaveLength(4);
  });
  it('el número escrito en un lado manda (AR.26.05710: 49 puntos)', () => {
    const c = calcularPiscina(mordaza(casos.AR2605710, [6, null, null, null, 9, null]));
    expect(cuentas(c)).toEqual([6, 6, 6, 7, 9, 9]);
    expect(total(c) + c.esquinas.length).toBe(49);
  });
  it('AR.26.05207: los mismos por lado que el plano', () => {
    expect(cuentas(calcularPiscina(casos.AR2605207))).toEqual([3, 13, 6, 15, 2, 1]);
  });
  it('las reparte por igual a 2 cm del borde', () => {
    const c = calcularPiscina(casos.AR2605269);
    expect(c.esquinas[0]).toEqual([2, 2]);
    expect(c.intermedias[0].every(p => Math.abs(p[1] - 2) < 1e-6)).toBe(true);
    expect(c.intermedias[0][1][0] - c.intermedias[0][0][0]).toBeCloseTo(863 / 13, 6);
  });
  it('no suma una de más cuando la distancia divide justo', () => {
    expect(intermediasPorLado(700, 70)).toBe(9);
    expect(intermediasPorLado(50, 70)).toBe(0);
  });
});

describe('paños', () => {
  const reparto = (f: FichaPiscina, id: string) => calcularPiscina(f).repartos.find(r => r.id === id)!;
  it.each([['AR2605269', 4, 1904], ['AR2604000', 5, 2795], ['AR2604665', 4, 1872], ['AR2605434', 6, 4410]] as const)(
    '%s: %i paños al lado corto, %i cm', (pedido, n, largo) => {
      const r = reparto(casos[pedido], 'corto');
      expect(r.panos).toHaveLength(n);
      expect(r.largoRollo).toBeCloseTo(largo, 3);
    });
  it('AR.26.05434: propone los paños girados, que ahorran lona, y deja elegir los habituales', () => {
    const girados = reparto(casos.AR2605434, 'largo');
    expect(girados.panos).toHaveLength(3);
    expect(girados.largoRollo).toBeCloseTo(3891, 3);
    expect(calcularPiscina(casos.AR2605434).reparto!.id).toBe('largo');
    expect(calcularPiscina(con(casos.AR2605434, { reparto: 'corto' })).reparto!.id).toBe('corto');
  });
  it.each(Object.entries(casos))('%s: propone el reparto que menos lona gasta', (_, ficha) => {
    const { repartos, reparto } = calcularPiscina(ficha);
    expect(reparto!.largoRollo).toBe(Math.min(...repartos.map(r => r.largoRollo)));
  });
  it('polígonos: gasta lo mismo o menos que el plano de la oficina', () => {
    expect(calcularPiscina(casos.AR2605207).reparto!.largoRollo).toBeLessThanOrEqual(1928);
    expect(calcularPiscina(casos.AR2605710).reparto!.largoRollo).toBeLessThanOrEqual(2979);
  });
  it.each(Object.entries(casos))('%s: ningún paño pisa a otro, ni se sale, ni pierde lona', (_, ficha) => {
    const c = calcularPiscina(ficha);
    for (const r of c.repartos) {
      for (const p of r.panos) {
        const b = caja(p.enRollo);
        expect(Math.min(b.x0, b.y0)).toBeGreaterThan(-1e-3);
        expect(b.y1).toBeLessThan(ficha.lona.rollo + 1e-3);
        expect(b.x1).toBeLessThan(r.largoRollo + 1e-3);
        // Girado, pero no en espejo: la superficie conserva también el signo.
        expect(superficie(p.enRollo)).toBeCloseTo(superficie(p.enLona), 2);
      }
      // Se cuentan los fallos y se comprueban al final: un expect por punto tardaba segundos.
      let pisados = 0, malCubiertos = 0;
      for (let x = 0.7; x < r.largoRollo; x += 3.1) for (let y = 0.7; y < ficha.lona.rollo; y += 3.1) {
        if (r.panos.filter(p => dentro([x, y], p.enRollo)).length > 1) pisados++;
      }
      // Todo el corte queda cubierto y solo se pisan los solapes.
      const { x0, y0, x1, y1 } = caja(c.corte);
      for (let x = x0 + 0.7; x < x1; x += 7.3) for (let y = y0 + 0.7; y < y1; y += 7.3) {
        const cubren = r.panos.filter(p => dentro([x, y], p.enLona)).length;
        if (dentro([x, y], c.corte) ? cubren < 1 || cubren > 2 : cubren > 0) malCubiertos++;
      }
      expect({ pisados, malCubiertos }).toEqual({ pisados: 0, malCubiertos: 0 });
    }
  });
});

describe('ficha completa', () => {
  it('suma el aumento al hueco y la bastilla al corte', () => {
    const c = calcularPiscina(con(casos.AR2605269, { medidasSon: 'hueco' }));
    expect(c.lados).toEqual([917, 517, 917, 517]);
    expect(c.hueco).not.toBeNull();
    const b = caja(c.corte);
    expect(b.x1 - b.x0).toBeCloseTo(926, 6);
  });
  it('da el perímetro y la línea de refuerzo', () => {
    const c = calcularPiscina(casos.AR2605269);
    expect(c.perimetro).toBeCloseTo(2668, 6);
    expect(caja(c.refuerzo!)).toEqual({ x0: 35, y0: 35, x1: 832, y1: 432 });
  });
  it('centra la rejilla en su lado y avisa si se sale', () => {
    const rejilla = { ancho: 30, largo: 700, lado: 0, distancia: 200, material: 'PANPISCINA' as const };
    const c = calcularPiscina(con(casos.AR2605269, { rejilla }));
    expect(contornoRejilla(c.hecha, rejilla)![0]).toEqual([83.5, 200]);
    expect(c.avisos).toEqual([]);
    expect(calcularPiscina(con(casos.AR2605269, { rejilla: { ...rejilla, largo: 900 } })).avisos[0].codigo).toBe('rejilla-fuera');
  });
  it('avisa del refuerzo que no cabe y de la lona sin elegir', () => {
    const c = calcularPiscina(con(casos.AR2605269, { refuerzo: 40, forma: { tipo: 'rectangulo', largo: 300, ancho: 70 }, lona: { codigo: '', nombre: '', rollo: 0 } }));
    expect(c.avisos.map(a => a.codigo)).toEqual(expect.arrayContaining(['refuerzo', 'lona']));
    expect(c.reparto).toBeNull();
  });
  it('sin medidas dice qué escribir', () => {
    expect(calcularPiscina(con(casos.AR2605269, { forma: { tipo: 'rectangulo', largo: 0, ancho: 0 } })).avisos[0].texto).toBe('Escribe el largo y el ancho.');
  });
});

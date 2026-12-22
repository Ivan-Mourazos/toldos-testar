import { describe, expect, it } from 'vitest';
import { dibujarAlzadoPiscina } from './alzado.ts';
import { calcularPiscina } from './calcular.ts';
import { AR2605269, AR2605710 } from './casos.ts';
import { materialesPiscina } from './materiales.ts';
import { notaFabricacion } from './nota.ts';
import { leerPedidoPiscinas } from './pedido.ts';
import type { FichaPiscina, MordazasAMedida } from './tipos.ts';

const con = (f: FichaPiscina, aMedida: (MordazasAMedida | null)[], resto: Partial<FichaPiscina> = {}): FichaPiscina => {
  if (f.amarre.tipo !== 'mordaza') throw new Error('El caso no lleva mordazas');
  return { ...f, ...resto, amarre: { ...f.amarre, esquinas: 'mordaza', aMedida } };
};
const LARGO_A = [75, 148, 215, 289, 357, 428, 501, 575, 649], LARGO_B = [75, 153, 223, 297, 366, 438, 508, 575, 649];
/** AR.26.06005: ganchos ya puestos, medidos en los dos largos desde la misma punta. */
const AR2606005 = con(AR2605269, [
  { desde: 'fin', medidas: LARGO_A }, { desde: 'inicio', medidas: [82, 152, 226, 302] }, { desde: 'inicio', medidas: LARGO_B }, null,
], { forma: { tipo: 'rectangulo', largo: 735, ancho: 384 }, refuerzo: 0 });
const codigos = (f: FichaPiscina) => calcularPiscina(f).avisos.map(a => `${a.nivel}:${a.codigo}`);

describe('mordazas a medida (Iván, 22/12/2026: AR.26.06005, ganchos ya colocados)', () => {
  it('cada una va a su distancia de la esquina hecha y a 2 cm del borde; el lado vacío se reparte por igual', () => {
    const { intermedias, avisos } = calcularPiscina(AR2606005);
    expect(avisos).toEqual([]);
    expect(intermedias.map(l => l.length)).toEqual([9, 4, 9, 5]);
    expect(intermedias[0].map(([x]) => +(735 - x).toFixed(6)).sort((a, b) => a - b)).toEqual(LARGO_A);
    expect(intermedias[0].every(([, y]) => Math.abs(y - 2) < 1e-9)).toBe(true);
    expect(intermedias[1].map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)])).toEqual([82, 152, 226, 302].map(d => [733, d]));
    // CD empieza en C, la misma punta de la que se mide AB «desde B».
    expect(intermedias[2].map(([x]) => +(735 - x).toFixed(6))).toEqual(LARGO_B);
  });

  it('siguen el orden del lado aunque se escriban desordenadas o desde la otra esquina', () => {
    const [ab] = calcularPiscina(con(AR2606005, [{ desde: 'fin', medidas: [300, 100, 200] }])).intermedias;
    expect(ab.map(([x]) => +x.toFixed(6))).toEqual([435, 535, 635]);
  });

  it('en un lado inclinado también se mide sobre el borde', () => {
    const { hecha, intermedias } = calcularPiscina(con(AR2605710, [null, { desde: 'inicio', medidas: [100] }]));
    const [p] = intermedias[1], [b, c] = [hecha[1], hecha[2]], l = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const u = [(c[0] - b[0]) / l, (c[1] - b[1]) / l];
    expect((p[0] - b[0]) * u[0] + (p[1] - b[1]) * u[1]).toBeCloseTo(100, 6);
    expect(Math.abs((p[0] - b[0]) * u[1] - (p[1] - b[1]) * u[0])).toBeCloseTo(2, 6);
  });

  it('no deja guardar una medida que cae fuera del lado y avisa de dos casi juntas', () => {
    expect(codigos(con(AR2606005, [{ desde: 'inicio', medidas: [75, 740] }]))).toContain('error:mordaza-fuera');
    expect(codigos(con(AR2606005, [{ desde: 'inicio', medidas: [75, 77] }]))).toEqual(['aviso:mordazas-juntas']);
    // Un lado corto escrito a medida ya está decidido: no se pregunta por su número.
    const corto = { forma: { tipo: 'rectangulo' as const, largo: 735, ancho: 120 } };
    expect(codigos(con(AR2606005, [null, { desde: 'inicio', medidas: [60] }, null, { desde: 'inicio', medidas: [60] }], corto))).toEqual([]);
  });

  it('se reservan las que hay y la nota lleva las medidas', () => {
    const c = calcularPiscina(AR2606005);
    expect(materialesPiscina(AR2606005, c).find(m => /^Piquete/.test(m.nombre))?.cantidad).toBe(31);
    const nota = notaFabricacion(AR2606005, c);
    expect(nota).toContain('- MORDAZAS A MEDIDA, EN CM DESDE LA ESQUINA DE LA LONA HECHA:');
    expect(nota).toContain('AB DESDE B: 75 - 148 - 215 - 289 - 357 - 428 - 501 - 575 - 649');
    expect(nota).toContain('BC DESDE B: 82 - 152 - 226 - 302');
    expect(nota.some(l => l.startsWith('DA'))).toBe(false);
  });

  it('el dibujo lleva las letras de las esquinas y solo acota la separación de los lados repartidos por igual', () => {
    const { lienzo } = dibujarAlzadoPiscina(AR2606005, calcularPiscina(AR2606005), 'A');
    for (const l of ['A', 'B', 'C', 'D']) expect(lienzo.textos.filter(t => t.valor === l), l).toHaveLength(1);
    // 735 y 384 de la lona, y la separación de DA.
    expect(lienzo.cotas).toHaveLength(3);
  });

  it('se guarda y se lee; sin medidas, el pedido queda como antes', () => {
    const pedido = (input: FichaPiscina) => ({ schemaVersion: 1, kind: 'piscinas', orderCode: 'AR2606005', elementos: [{ id: 'a', input }] });
    expect(leerPedidoPiscinas(pedido(AR2606005)).elementos[0].input.amarre).toEqual(AR2606005.amarre);
    expect(leerPedidoPiscinas(pedido(AR2605269)).elementos[0].input.amarre).not.toHaveProperty('aMedida');
    for (const malo of ['75', [{ desde: 'medio', medidas: [] }], [{ desde: 'fin', medidas: ['75'] }]]) {
      expect(() => leerPedidoPiscinas(pedido({ ...AR2606005, amarre: { ...AR2606005.amarre, aMedida: malo } as unknown as FichaPiscina['amarre'] }))).toThrow('Lona A');
    }
  });
});

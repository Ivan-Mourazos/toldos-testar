import { describe, expect, it } from 'vitest';
import { calcularFamilia, calleDeCorte, fechaLote, generarProgramas, piezaDePlantilla } from './faseA.js';

const linea = { CodArticle: 'H0K420102-0034', descripcion: 'NH=3200-200 NT=600 SCHWARZ', cantidad: 8, of_: '0232434', CodOrder: 'AR.26.04704', IDOrderLine: 'linea' };

describe('lote del sábado: reglas de fase A', () => {
  it('admite cualquier fecha real de entrega sin depender de la zona horaria', () => {
    expect(fechaLote('2026-10-31')).toBe('LOTE 31-10');
    // Iván, 10/12/2026: Producción ya no entrega solo en sábado (el del 11/12 es viernes).
    expect(fechaLote('2026-12-11')).toBe('LOTE 11-12');
    for (const f of ['2026-02-31', '31-10-2026', '', null]) expect(() => fechaLote(f)).toThrow();
  });
  it('descuenta NH una sola vez en un lateral y distingue terminado y corte', () => {
    const g = calcularFamilia(linea);
    expect(g.terminadoMm).toEqual([3000, 600]);
    expect(g.pieza.medidasMm).toEqual([3010, 666]);
    expect(g.pieza.entidades.lineas).toHaveLength(3);
    expect(g.pieza.entidades.lineas.some(l => l.y1 === 0 && l.y2 === 0)).toBe(false);
  });
  it('la envolvente sencilla no hereda agujeros de la 420150', () => {
    const g = calcularFamilia({ ...linea, CodArticle: 'H0K420148-0002', descripcion: 'NB=3450 NH=3600 NT=600' });
    expect(g.terminadoMm).toEqual([10645, 595]);
    expect(g.pieza.medidasMm).toEqual([10655, 661]);
    expect(g.pieza.entidades.circulos).toEqual([]);
  });
  it('NW equivale a NB con y sin H; NK requiere un contraste explícito', () => {
    const l = { ...linea, CodArticle: '0K420148-0105', descripcion: 'NW=3450-8 NK=3680 NT=600-5' };
    expect(calcularFamilia(l).estado).toBe('a-mano');
    expect(calcularFamilia(l, { nkValidado: true }).pieza.medidasMm).toEqual([10815, 661]);
  });
  it('recupera la medida truncada de 0088 solo de la ficha de medidas autorizada', () => {
    const l = { ...linea, CodArticle: 'H0K420150-0088', descripcion: 'NT600 NB3250 NH348' };
    expect(calcularFamilia(l).estado).toBe('a-mano');
    const g = calcularFamilia(l, { terminadoMm: [10202, 600] });
    expect(g.pieza.medidasMm).toEqual([10212, 666]);
    expect(g.medidas.NH).toBe(3480);
    expect(g.avisos.join(' ')).toMatch(/recortada/);
  });
  it.each([1, 2, 3, 8, 90])('cantidad exacta %i con juegos o sueltas, sin stock añadido', cantidad => {
    const g = calcularFamilia({ ...linea, cantidad });
    for (const sueltas of [false, true]) {
      const ps = generarProgramas(g, { sueltas });
      expect(ps.reduce((n, p) => n + p.panos * p.repeticiones, 0)).toBe(cantidad);
      expect(ps.every(p => p.anchoOcupadoMm <= 2040)).toBe(true);
      if (sueltas) expect(ps.every(p => p.filas === 1)).toBe(true);
      expect(ps.every(p => p.entidades.textos.every(t => t.capa === 'texto'))).toBe(true);
    }
  });
  it('la 420102 va de dos en dos a lo largo, con raya de rotulador en la unión', () => {
    const ps = generarProgramas(calcularFamilia({ ...linea, cantidad: 13 }));
    expect(ps.map(p => [p.filas, p.panos, p.repeticiones, p.largoMm])).toEqual([[3, 6, 2, 6020], [0, 0, 1, 6020], [1, 1, 1, 3010]].filter(p => p[0]));
    const [juego] = ps, union = juego.entidades.lineas.filter(l => l.x1 === 3010 && l.x2 === 3010);
    expect(union.map(l => [l.capa, l.y1, l.y2])).toEqual([
      ['ROTULADOR', 15, 651], ['ROTULADOR', 681, 1317], ['ROTULADOR', 1347, 1983],
    ]);
    expect(juego.entidades.lineas.filter(l => l.capa === 'DISCO1' && l.y1 === l.y2)).toHaveLength(6);
  });
  it('la 420150 solo va unida con menos de 5 m de largo', () => {
    const g = calcularFamilia({ ...linea, CodArticle: 'H0K420150-0001', descripcion: 'NT600 NB3250 NH3600' });
    expect(generarProgramas(g).every(p => !p.unidos)).toBe(true);
  });
  it('el techo usa NB y NT, sin pedir una NH que no tiene', () => {
    const g = calcularFamilia({ ...linea, CodArticle: 'H0K430125-0002', descripcion: 'NB3450 NT600' });
    expect(g.estado).toBe('generado');
    expect(g.terminadoMm).toEqual([3453, 625]);
    expect(g.pieza.medidasMm).toEqual([3503, 691]);
  });
  it('NB+3 y NT+25 describen el terminado del techo y no se vuelven a sumar al corte', () => {
    const g = calcularFamilia({ ...linea, CodArticle: 'H0K430125-0002', descripcion: 'DACHPLANE NB=3450+3 NT=600+25' });
    expect(g.estado).toBe('generado');
    expect(g.pieza.medidasMm).toEqual([3503, 691]);
    expect(g.terminadoMm).toEqual([3453, 625]);
  });
  it.each([1, 2, 3, 4, 5, 6, 7, 13])('techo: %i unidades exactas y 680 solo en pilas de tres', cantidad => {
    const g = calcularFamilia({ ...linea, CodArticle: 'H0K430125-9999', descripcion: 'NB3450 NT600', cantidad });
    const ps = generarProgramas(g);
    expect(ps.reduce((n, p) => n + p.panos * p.repeticiones, 0)).toBe(cantidad);
    expect(ps.some(p => p.filas === 3)).toBe(cantidad >= 3);
    for (const p of ps) expect(p.anchoOcupadoMm / p.filas).toBe(p.filas >= 3 ? 680 : 691);
    expect(generarProgramas(g, { sueltas: true }).every(p => p.filas === 1 && p.anchoOcupadoMm === 691)).toBe(true);
  });
  it('el techo de fondo 900 conserva 991 y nunca se estrecha para meter tres', () => {
    const g = calcularFamilia({ ...linea, CodArticle: 'H0K430125-0003', descripcion: 'NB3250 NT900', cantidad: 9 });
    expect(g.estado).toBe('generado');
    expect(generarProgramas(g).every(p => p.filas <= 2 && p.anchoOcupadoMm / p.filas === 991)).toBe(true);
  });
  it('los agujeros completos de la plantilla se escriben como círculos de corte', () => {
    const g = calcularFamilia({ ...linea, CodArticle: 'H0K430127-0002', descripcion: 'NB3450 NT600' });
    expect(g.pieza.entidades.circulos).toHaveLength(11);
    expect(g.pieza.entidades.circulos.every(c => c.capa === 'CUTTER' && c.r === 7)).toBe(true);
    expect(g.pieza.entidades.arcos).toHaveLength(0);
  });
  it.each([
    { of_: '' }, { cantidad: 1.5 }, { descripcion: 'NH=3 NT=600' },
    { descripcion: 'NH=3200-100 NT=600' }, { descripcion: 'NH3200 NH3600 NT600' },
    { descripcion: 'NH=3200 NT=2200' }, { descripcion: 'NH3200 NT600 RED' },
    { CodArticle: 'H0K430172-0007' },
  ])('retiene entradas insuficientes o fuera del alcance: %j', cambios => {
    const g = calcularFamilia({ ...linea, ...cambios });
    expect(g.estado).toBe('a-mano');
    expect(g.motivos.length).toBeGreaterThan(0);
    expect(generarProgramas(g)).toEqual([]);
  });
});

it('retranquea las marcas cortas del paño antes de unir la pareja', () => {
  const operaciones = [
    { tipo: 'raya', capa: 'ROTULADOR', a: [980, 100], b: [1000, 100] },
    { tipo: 'raya', capa: 'CUTTER', a: [150, 100], b: [150, 180] },
    { tipo: 'raya', capa: 'ROTULADOR', a: [150, 140], b: [170, 140] },
  ];
  const pieza = piezaDePlantilla([1000, 666], operaciones);
  const pareja = calleDeCorte(pieza, 666, true);
  expect(pareja.entidades.lineas.filter(l => l.capa === 'ROTULADOR')).toEqual([
    { capa: 'ROTULADOR', x1: 965, y1: 100, x2: 985, y2: 100 },
    { capa: 'ROTULADOR', x1: 165, y1: 140, x2: 185, y2: 140 },
    { capa: 'ROTULADOR', x1: 1965, y1: 100, x2: 1985, y2: 100 },
    { capa: 'ROTULADOR', x1: 1165, y1: 140, x2: 1185, y2: 140 },
    { capa: 'ROTULADOR', x1: 1000, y1: 15, x2: 1000, y2: 651 },
  ]);
});

// Lo que un técnico añade a mano en ZWCAD dentro del recuadro CORTE (Iván, 28/12/2026).
import { describe, expect, it } from 'vitest';
import { apilable, pedidoDe } from '../puertas/__fixtures__/ejemplos.ts';
import { escribirPlanoPuertas } from '../puertas/plano.ts';
import { escribirDxf2004 } from '../domain/corteLona/dxfCorte.js';
import { corteDelPlano, entidadesCorte } from './corteDwg.js';

const base = escribirPlanoPuertas({ pedido: pedidoDe('AR2600001', { ...apilable(), of: '0239999' }),
  cabecera: { cliente: 'OTRO', tecnico: 'IVÁN', revisor: '', fecha: '2026-10-24' } }).replace(/\r\n/g, '\n');
const limpio = corteDelPlano(base), antes = entidadesCorte(limpio.entidades);
const con = (...entidades) => {
  const fin = base.indexOf('  0\nENDSEC\n', base.indexOf('\nENTITIES\n'));
  const texto = entidades.map(([tipo, ...pares]) => `  0\n${tipo}\n${pares.map(([c, v]) => `${c}\n${v}\n`).join('')}`).join('');
  return corteDelPlano(base.slice(0, fin) + texto + base.slice(fin));
};
// Dónde está el origen del corte (en metros), para comparar posiciones en mm.
const delCorte = limpio.entidades.filter((e) => ['DISCO1', 'DISCO2', 'CUTTER', 'ROTULADOR', 'taladro', 'texto'].includes(e.capa)).flatMap((e) => e.puntos);
const [ox, oy] = [0, 1].map((i) => Math.min(...delCorte.map((p) => p[i])));
const X = ox + 1.0137, Y = oy + 1.0137;   // dentro del corte, donde no cae ninguna raya suya
const mm = (x, y) => [(x - ox) * 1000, (y - oy) * 1000];
const linea = (capa, dx = 0, largo = 0.1, dy = 0) => ['LINE', [8, capa], [10, X + dx], [20, Y + dy], [11, X + dx + largo], [21, Y + dy]];
const texto = (pares, valor = 'HOLA') => ['MTEXT', [8, 'ROTULADOR'], [10, X], [20, Y], [40, 0.02], ...pares, [1, valor]];
const nuevos = (corte) => entidadesCorte(corte.entidades).textos.slice(antes.textos.length);

describe('capas que no van a la máquina', () => {
  it('un plano de la web no avisa de nada', () => expect(limpio.avisos).toEqual([]));
  it('avisa de lo que hay en la 0 o en otra capa, sin parar el corte', () => {
    const c = con(linea('0'), linea('0', 0.2), linea('MARCA'));
    expect(c.error).toBeNull();
    expect(c.avisos).toHaveLength(1);
    expect(c.avisos[0]).toMatch(/3 objetos/);
    expect(c.avisos[0]).toMatch(/«0» \(2\)/);
    expect(c.avisos[0]).toMatch(/«MARCA» \(1\)/);
    expect(entidadesCorte(c.entidades).lineas).toHaveLength(antes.lineas.length);
  });
  it('una capa escrita en minúsculas es la misma, como en ZWCAD', () => {
    const c = con(linea('disco1'));
    expect(c.avisos).toEqual([]);
    expect(entidadesCorte(c.entidades).lineas).toHaveLength(antes.lineas.length + 1);
    expect(entidadesCorte(c.entidades).lineas.at(-1).capa).toBe('DISCO1');
  });
  it('las cotas y Defpoints no avisan', () => expect(con(linea('cotas'), linea('Defpoints')).avisos).toEqual([]));
});

describe('rayas repetidas', () => {
  it('quita la copia exacta y une la que pisa a otra de su capa', () => {
    const c = con(linea('DISCO1'), linea('DISCO1'), linea('DISCO1', 0.05));
    const l = entidadesCorte(c.entidades).lineas.slice(antes.lineas.length);
    expect(l).toHaveLength(1);
    expect(Math.abs(l[0].x2 - l[0].x1)).toBeCloseTo(150, 3);
  });
  it('también las inclinadas, los arcos y los círculos', () => {
    const inclinada = ['LINE', [8, 'DISCO1'], [10, X], [20, Y], [11, X + 0.03], [21, Y + 0.04]];
    const arco = ['ARC', [8, 'DISCO1'], [10, X], [20, Y], [40, 0.05], [50, 10], [51, 80]], circulo = ['CIRCLE', [8, 'taladro'], [10, X], [20, Y], [40, 0.005]];
    const b = entidadesCorte(con(inclinada, inclinada, arco, arco, circulo, circulo).entidades);
    expect(b.lineas).toHaveLength(antes.lineas.length + 1);
    expect(b.arcos).toHaveLength(antes.arcos.length + 1);
    expect(b.circulos).toHaveLength(antes.circulos.length + 1);
  });
  it('no toca dos rayas que solo se tocan ni las de capas distintas', () => {
    const b = entidadesCorte(con(linea('DISCO1'), linea('DISCO1', 0.1), linea('ROTULADOR')).entidades);
    expect(b.lineas).toHaveLength(antes.lineas.length + 3);
  });
});

describe('textos puestos a mano: se quedan donde están', () => {
  const [x, y] = mm(X, Y), h = 20;
  // Punto de referencia de cada ancla de un MTEXT de una línea y dónde queda su renglón (alto h).
  it.each([[1, 'izq', -h], [4, 'izq', -h / 2], [7, 'izq', 0], [2, 'centro', -h / 2], [5, 'centro', 0], [8, 'centro', h / 2]])('ancla %i', (ancla, lado, dy) => {
    const [t] = nuevos(con(texto([[71, ancla]])));
    expect(t.centrado).toBe(lado === 'centro');
    expect(t.x).toBeCloseTo(x, 2);
    expect(t.y).toBeCloseTo(y + dy, 2);
  });
  it.each([[3, -h], [6, -h / 2], [9, 0]])('ancla %i, a la derecha: el texto acaba en su punto', (ancla, dy) => {
    const [t] = nuevos(con(texto([[71, ancla]])));
    expect(t.centrado).toBe(false);
    expect(t.x).toBeLessThan(x - 40);
    expect(t.y).toBeCloseTo(y + dy, 2);
  });
  it('girado 90°, el desplazamiento gira con él', () => {
    const [t] = nuevos(con(texto([[71, 1], [11, 0], [21, 1]])));
    expect(t.giro).toBeCloseTo(90, 6);
    expect(t.x).toBeCloseTo(x + h, 2);
    expect(t.y).toBeCloseTo(y, 2);
  });
  it('varios renglones salen en varios textos, uno debajo de otro', () => {
    const ts = nuevos(con(texto([[71, 1]], 'UNO\\PDOS')));
    expect(ts.map((t) => t.valor)).toEqual(['UNO', 'DOS']);
    expect(ts[0].y - ts[1].y).toBeCloseTo(h * 5 / 3, 2);
  });
  it('un TEXT centrado por su línea base no baja media letra', () => {
    const [t] = nuevos(con(['TEXT', [8, 'ROTULADOR'], [10, X - 0.03], [20, Y], [40, 0.02], [1, 'HOLA'], [72, 1], [11, X], [21, Y], [73, 0]]));
    expect(t).toMatchObject({ centrado: false });
    expect([t.x, t.y]).toEqual([expect.closeTo(x - 30, 2), expect.closeTo(y, 2)]);
  });
  it('sale así en el DXF de la máquina', () => {
    const dxf = escribirDxf2004({ lineas: [], arcos: [], circulos: [], textos: nuevos(con(texto([[71, 1]]))) }, { dx: 0, dy: 0 }).replace(/\r\n/g, '\n');
    expect(dxf).toContain(` 10\n${x.toFixed(6).slice(0, -4)}`);
    expect(dxf).toContain('\n  1\nHOLA\n');
  });
});

describe('objetos invertidos (vistos por detrás, normal −Z)', () => {
  const detras = [[210, 0], [220, 0], [230, -1]];
  it('círculo, arco y polilínea caen donde se ven', () => {
    const c = con(['CIRCLE', [8, 'taladro'], [10, -X], [20, Y], [40, 0.005], ...detras],
      ['ARC', [8, 'DISCO1'], [10, -X], [20, Y], [40, 0.05], [50, 10], [51, 80], ...detras],
      ['LWPOLYLINE', [8, 'CUTTER'], [90, 2], [70, 0], [10, -X], [20, Y], [42, 0.5], [10, -X - 0.1], [20, Y], ...detras]);
    expect(c.error).toBeNull();
    const b = entidadesCorte(c.entidades), [x, y] = mm(X, Y);
    expect(b.circulos.at(-1)).toMatchObject({ x: expect.closeTo(x, 2), y: expect.closeTo(y, 2) });
    expect(b.arcos.at(-2)).toMatchObject({ x: expect.closeTo(x, 2), desde: 100, hasta: 170 });
    // Un abombamiento de 0,5 en una cuerda de 100 mm sube 25; vista del derecho, la cuerda va hacia la derecha.
    const curva = b.arcos.at(-1), g = ((curva.desde + (((curva.hasta - curva.desde) % 360) + 360) % 360 / 2) * Math.PI) / 180;
    expect(curva.x).toBeCloseTo(x + 50, 2);
    expect(curva.y + curva.r * Math.sin(g)).toBeCloseTo(y + 25, 2);
  });
  it('las rectas y los MTEXT no llevan ese giro: se quedan igual', () => {
    const b = entidadesCorte(con([...linea('DISCO1'), ...detras], texto([[71, 7], ...detras])).entidades), [x, y] = mm(X, Y);
    expect(b.lineas.at(-1)).toMatchObject({ x1: expect.closeTo(x, 2), y1: expect.closeTo(y, 2) });
    expect(b.textos.at(-1)).toMatchObject({ x: expect.closeTo(x, 2), y: expect.closeTo(y, 2) });
  });
  it('un bloque en espejo: la raya donde se ve y el texto, del derecho y en el mismo sitio', () => {
    const bloque = ['BLOCK', [8, '0'], [2, 'MIO'], [70, 0], [10, 0], [20, 0]];
    const dentro = [['LINE', [8, 'DISCO1'], [10, 0], [20, 0], [11, 0.1], [21, 0]], ['MTEXT', [8, 'ROTULADOR'], [10, 0], [20, 0], [40, 0.02], [71, 7], [1, 'HOLA']], ['ENDBLK', [8, '0']]];
    const crudo = [bloque, ...dentro].map(([tipo, ...pares]) => `  0\n${tipo}\n${pares.map(([c, v]) => `${c}\n${v}\n`).join('')}`).join('');
    const i = base.indexOf('  0\nENDSEC\n', base.indexOf('\nBLOCKS\n'));
    const conBloque = (...pares) => {
      const dxf = base.slice(0, i) + crudo + base.slice(i), fin = dxf.indexOf('  0\nENDSEC\n', dxf.indexOf('\nENTITIES\n'));
      return entidadesCorte(corteDelPlano(dxf.slice(0, fin) + `  0\nINSERT\n${[[8, 'DISCO1'], [2, 'MIO'], ...pares].map(([c, v]) => `${c}\n${v}\n`).join('')}` + dxf.slice(fin)).entidades);
    };
    const [x, y] = mm(X, Y);
    // El mismo espejo, dicho con la escala o con la normal.
    for (const pares of [[[10, X], [20, Y], [41, -1]], [[10, -X], [20, Y], ...detras]]) {
      const b = conBloque(...pares), l = b.lineas.at(-1), t = b.textos.at(-1);
      expect([l.x1, l.x2]).toEqual([expect.closeTo(x, 2), expect.closeTo(x - 100, 2)]);
      expect(t.giro).toBeCloseTo(0, 6);
      expect(t.x).toBeLessThan(x - 40);   // acaba en su punto, como se ve
      expect(t.y).toBeCloseTo(y, 2);
    }
  });
  it('un objeto inclinado en el espacio no se manda a ciegas', () => {
    const b = entidadesCorte(con(['CIRCLE', [8, 'taladro'], [10, X], [20, Y], [40, 0.005], [210, 1], [220, 0], [230, 0]]).entidades);
    expect(b.noConvertibles).toHaveLength(1);
  });
});

describe('la huella de lo ya revisado no cambia', () => {
  it('cambia al añadir algo, también en una capa que no va a la máquina', () => {
    expect(con(linea('0')).huella).not.toBe(limpio.huella);
    expect(con(texto([[71, 1]])).huella).not.toBe(limpio.huella);
  });
});

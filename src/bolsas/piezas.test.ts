import { describe, expect, it } from 'vitest';
import { CATALOGO } from './catalogo.ts';
import { MARGEN_ROTULADOR, piezasBolsa } from './piezas.ts';
import { leerReferencia, nombreReferencia } from './referencia.ts';
import type { Patron, Referencia } from './tipos.ts';

const bolsa = (codigo: string, patron: Patron = 'normal') => piezasBolsa(leerReferencia(codigo)!, patron);
const medidas = (codigo: string, patron?: Patron) => bolsa(codigo, patron).piezas.map(p => `${p.clave} ${p.w}x${p.h}`);
const horizontales = (codigo: string, patron: Patron) => bolsa(codigo, patron).piezas[0].entidades.lineas
  .filter(l => l.capa === 'ROTULADOR' && l.y1 === l.y2 && Math.abs(l.x2 - l.x1) > 500).map(l => l.y1);

describe('piezas de CAC y BN', () => {
  // Medidas de los cortes fabricados: AR2604708 y AR2600722 (reforzadas), AR2406119 y AR2602781 (normales).
  it.each<[string, Patron, string[]]>([
    ['CAC45CM50CM', 'reforzado', ['cuerpo 1441x660', 'fondo 465x465', 'fondo-interior 455x455', 'cordura 1605.1x507.3']],
    ['BN30CM100CM', 'reforzado', ['cuerpo 973x1160', 'fondo 315x315', 'fondo-interior 305x305', 'cordura 1203.7x421.6']],
    ['BN30CM100CM', 'normal', ['cuerpo 973x1145', 'fondo 315x315', 'cordura 1203.7x421.6']],
    ['CAC30CM50CM', 'normal', ['cuerpo 973x645', 'fondo 315x315', 'cordura 1203.7x421.6']],
    ['CAC45CM60CM', 'normal', ['cuerpo 1451x745', 'fondo 460x460', 'cordura 1595.6x505.3']],
    ['CAC45CM70CM', 'reforzado', ['cuerpo 1451x860', 'fondo 465x465', 'fondo-interior 455x455', 'cordura 1595.6x505.3']],
    ['CAC25CM40CM', 'normal', ['cuerpo 816x545', 'fondo 265x265', 'cordura 1053.9x401']],
  ])('%s %s', (codigo, patron, esperado) => expect(medidas(codigo, patron)).toEqual(esperado));

  it('marca el bajo, la reflectante y la cordura a la altura de cada patrón', () => {
    expect(horizontales('BN30CM100CM', 'normal')).toEqual([100, 310, 1055]);
    expect(horizontales('BN30CM100CM', 'reforzado')).toEqual([100, 325, 1070]);
  });

  it('las cintas suben desde el bajo hasta el alto de la bolsa, como en el AR2406119', () => {
    const cintas = bolsa('CAC30CM50CM').piezas[0].entidades.lineas.filter(l => l.capa === 'ROTULADOR' && Math.abs(l.y2 - l.y1) > 200);
    // Medidas del corte fabricado, redondeadas al milímetro.
    const medido = [[125, 115, 191, 495], [406, 115, 340, 495], [597, 115, 663, 495], [878, 115, 812, 495]];
    expect(cintas).toHaveLength(4);
    cintas.forEach((l, i) => [l.x1, l.y1, l.x2, l.y2].forEach((n, j) => expect(Math.abs(n - medido[i][j])).toBeLessThanOrEqual(1)));
  });

  it('las cintas son las de la plantilla de la oficina', () => {
    const tramos = (codigo: string) => bolsa(codigo).herrajes.cintas[0].tramos;
    // Fichas de «CON CORDURA - ACCIONA - EROM-CIRCULARES» y «BOLSAS DE NITRÓGENO».
    expect(tramos('CAC45CM45CM')).toEqual([62, 115, 62]);
    expect(tramos('CAC25CM40CM')).toEqual([44, 87, 44]);
    expect(tramos('CAC25CM30CM')).toEqual([44, 67, 44]);
    expect(tramos('CAC20CM30CM')).toEqual([30, 72, 30]);
    expect(tramos('CAC40CM80CM')).toEqual([94.5, 105, 94.5]);
    expect(tramos('CAC50CM60CM')).toEqual([79.5, 126, 79.5]);
    expect(tramos('BN30CM100CM')).toEqual([110, 98, 110]);
    expect(tramos('BN40CM100CM')).toEqual([138, 120, 138]);
    expect(bolsa('BN20CM100CM').herrajes.cintas[0].medida).toBe(302);
  });

  it('la cinta no cambia con el patrón; la base y el bolsillo, sí', () => {
    // Planos de 2026: AR2604708 (reforzada) y AR2604888 (normal).
    expect(bolsa('BN30CM100CM', 'reforzado').herrajes).toEqual({ tablero: 'Ø30', aro: 'Ø30', bolsillo: '10 × 12',
      cintas: [{ cantidad: 2, medida: 318, tramos: [110, 98, 110] }] });
    expect(bolsa('CAC35CM60CM').herrajes).toEqual({ tablero: 'Ø34', aro: 'Ø35', cintas: [{ cantidad: 2, medida: 238, tramos: [72, 94, 72] }] });
  });

  it('la BN de 180 no repite el cuerpo ni las cintas de otra medida', () => {
    expect(medidas('BN25CM180CM')[0]).toBe('cuerpo 816x1945');
    expect(bolsa('BN35CM180CM').herrajes.cintas[0].medida).toBe(493);
  });
});

describe('piezas de BR2', () => {
  it('son las del fichero de la máquina', () => {
    expect(medidas('BR260X40:55CM')).toEqual(['cuerpo 1600x1030', 'funda 450x595', 'cordura 2050x400']);
    expect(bolsa('BR260X40:55CM').herrajes).toEqual({ tablero: '59 × 40', anillas: 2,
      cintas: [{ cantidad: 1, medida: 480 }, { cantidad: 2, medida: 40 }, { cantidad: 2, medida: 30 }] });
    expect(bolsa('BR260X40:55CM').avisos).toEqual([]);
  });
  it('la cordura de la 50X40H45 es la que se fabricó en AR2601451, igual que en la de 50 de alto', () => {
    for (const alto of [45, 50]) expect(medidas(`BR250X40:${alto}CM`)[2]).toBe('cordura 1850x400');
  });
  it('no cambian con el patrón', () => {
    expect(bolsa('BR265X40:60CM', 'reforzado')).toEqual(bolsa('BR265X40:60CM', 'normal'));
  });
  it('la que no tiene fichero sale de la misma base con otro alto, y lo avisa', () => {
    const b = bolsa('BR250X35:50CM');
    expect(b.piezas.map(p => `${p.clave} ${p.w}x${p.h}`)).toEqual(['cuerpo 1450x880', 'funda 400x465', 'cordura 1720x400']);
    expect(b.avisos).toEqual(['No hay fichero de BR2-50X35H50: sale de BR2-50X35H45 cambiando el alto.']);
    // El plano de la oficina pone 415, no los 390 de la de 45 de alto.
    expect(b.herrajes.cintas.map(c => c.medida)).toEqual([415, 40, 30]);
  });
  it('las rayas de la cinta de la 50X35H50 son las de su ficha y del corte de AR2603802', () => {
    const rayas = bolsa('BR250X35:50CM').piezas[0].entidades.lineas.filter(l => l.capa === 'ROTULADOR' && Math.abs(l.x2 - l.x1) > 200);
    const fondo = rayas.filter(l => l.y1 === l.y2), ramas = rayas.filter(l => l.y1 !== l.y2);
    expect(fondo.map(l => l.y1).sort()).toEqual([295, 585]);
    expect(ramas.map(l => Math.max(Math.abs(l.y1 - 440), Math.abs(l.y2 - 440)))).toEqual([145, 145, 145, 145]);
    // 88,4 mm en 500 de rama; aquí la raya acaba antes, a 1,5 cm del corte.
    ramas.forEach(l => expect(Math.abs((l.y2 - l.y1) / (l.x2 - l.x1))).toBeCloseTo(88.4 / 500, 2));
  });
  it('sin plano, la cinta larga queda sin confirmar', () => {
    const b = bolsa('BR265X35:55CM');
    expect(b.herrajes.cintas.map(c => c.medida)).toEqual([null, 40, 30]);
    expect(b.avisos).toContain('Falta confirmar la medida de la cinta larga de BR2-65X35H55.');
  });
  it('una base desconocida no se inventa', () => {
    expect(() => bolsa('BR290X60:60CM')).toThrow('No hay piezas de la bolsa BR2-90X60H60');
  });
});

describe('piezas de BR4', () => {
  it('son la banda de costados y fondo, dos frentes y la cordura, como en los AR2500305 y AR2501589', () => {
    expect(medidas('BR460X30:50CM')).toEqual(['banda 1700x300', 'frente 660x580', 'frente 660x580', 'cordura 1850x330']);
    expect(medidas('BR460X30:60CM')).toEqual(['banda 1900x300', 'frente 660x680', 'frente 660x680', 'cordura 1850x330']);
    expect(medidas('BR455X27,5:40CM')).toEqual(['banda 1450x275', 'frente 610x480', 'frente 610x480', 'cordura 1700x310']);
  });
  it('llevan una cinta de cada medida, y el largo cuadra con el Excel de reservas', () => {
    expect(bolsa('BR460X30:60CM').herrajes).toEqual({ tablero: '59 × 30', cintas: [
      { cantidad: 1, medida: 384, tramos: [58, 268, 58] }, { cantidad: 1, medida: 314, tramos: [45, 224, 45] }] });
    expect(bolsa('BR450X25:40CM').herrajes.cintas.map(c => c.medida)).toEqual([314, 256]);
    expect(bolsa('BR455X27,5:55CM').herrajes).toMatchObject({ tablero: '54 × 27,5', cintas: [{ medida: 360 }, { medida: 298 }] });
  });
  it('la 65X32,5H65 lleva la cinta corta con la que se fabricó, y lo avisa', () => {
    const b = bolsa('BR465X32,5:65CM');
    expect(b.herrajes.cintas.map(c => c.medida)).toEqual([420, 330]);
    expect(b.avisos).toEqual(['La cinta corta de BR4-65X32,5H65 es la de la bolsa de 60 de alto: por la serie serían 340 cm.']);
  });
  it('marcan dónde va la cinta y dónde se suelda cada frente', () => {
    const [banda, frente] = bolsa('BR460X30:50CM').piezas.map(p => p.entidades.lineas.filter(l => l.capa === 'ROTULADOR'));
    expect(banda[0]).toMatchObject({ x1: 50, y1: 175, x2: 1650, y2: 175 });
    expect(banda.filter(l => l.x1 === l.x2 && Math.abs(l.y2 - l.y1) === 10).map(l => l.x1)).toEqual([520, 1180, 520, 1180]);
    expect(frente[0]).toMatchObject({ x1: 355, y1: 30, x2: 355, y2: 530 });
  });
  it('una base que no es del catálogo no se inventa', () => {
    expect(() => bolsa('BR470X35:50CM')).toThrow('No hay piezas de la bolsa BR4-70X35H50');
  });
});

describe('rotulador a 1,5 cm del corte', () => {
  const distancia = (x: number, y: number, l: { x1: number; y1: number; x2: number; y2: number }) => {
    const dx = l.x2 - l.x1, dy = l.y2 - l.y1, largo = dx * dx + dy * dy;
    const t = largo ? Math.max(0, Math.min(1, ((x - l.x1) * dx + (y - l.y1) * dy) / largo)) : 0;
    return Math.hypot(x - l.x1 - t * dx, y - l.y1 - t * dy);
  };
  const deRegla: Referencia[] = [20, 25, 30, 35, 40, 45, 50].flatMap(diametro => [25, 100].map(alto => ({ modelo: 'CAC' as const, diametro, alto })));
  it.each(['normal', 'reforzado'] as const)('en todas las referencias, patrón %s', patron => {
    for (const r of [...CATALOGO, ...deRegla]) for (const p of piezasBolsa(r, patron).piezas) {
      const corte = p.entidades.lineas.filter(l => l.capa === 'DISCO1');
      for (const m of p.entidades.lineas.filter(l => l.capa === 'ROTULADOR')) {
        const cerca = Math.min(...corte.flatMap(l => [distancia(m.x1, m.y1, l), distancia(m.x2, m.y2, l)]));
        expect(cerca, `${nombreReferencia(r)} ${p.clave} ${JSON.stringify(m)}`).toBeGreaterThanOrEqual(MARGEN_ROTULADOR - 1e-6);
      }
    }
  });
  it('la marca corta de la funda se corre entera y conserva su sitio', () => {
    const funda = bolsa('BR260X40:55CM').piezas[1].entidades.lineas.filter(l => l.capa === 'ROTULADOR' && l.y1 > 300);
    expect(funda.map(l => [l.x1, l.y1, l.x2, l.y2])).toEqual([[20, 580, 20, 567], [430, 580, 430, 567]]);
  });
});

describe('bolsas que no están en la biblioteca', () => {
  it.each(['BN30CM00CM', 'CAC30CM999CM', 'BR460X30:65CM', 'BR260X40:70CM'])('%s no se corta', codigo => {
    expect(() => bolsa(codigo)).toThrow('No hay piezas de la bolsa');
  });
  it('una redonda con un alto de los que se venden sale de la regla, con aviso', () => {
    expect(bolsa('CAC30CM55CM').avisos.join()).toContain('CAC30H55 no está en la biblioteca');
    expect(bolsa('CAC30CM50CM').avisos).toEqual([]);
  });
});

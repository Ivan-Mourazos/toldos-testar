import { describe, expect, it } from 'vitest';
import { extraerPanos } from './leerCorte.js';
import { codigosAssa } from './codigos.js';

const raya = (a, b, capa = 'DISCO1') => ({ tipo: 'raya', a, b, capa, curva: 0 });
const texto = (valor, punto) => ({ tipo: 'texto', valor, punto, h: 200, capa: 'texto' });

describe('lectura independiente de los paños del lote', () => {
  it('cuenta el paño abierto en el orillo sin inventar un corte inferior', () => {
    const modelo = [texto('HOK420150-0090', [3500, 2200]), texto('x30', [4000, 2900])];
    for (const y of [666, 1332, 1998]) {
      modelo.push(raya([0, y], [10412, y]));
    }
    modelo.push(raya([0, 0], [0, 1998]), raya([10412, 0], [10412, 1998]));
    const grupos = extraerPanos(modelo);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].codigo).toBe('420150-0090');
    expect(grupos[0].repeticiones).toBe(30);
    expect(grupos[0].panos.map(p => p.medidasMm)).toEqual(Array(3).fill([10412, 666]));
    expect(grupos[0].panos.filter(p => p.orilloInferior)).toHaveLength(1);
  });

  it('no asigna el rótulo de un accesorio situado a la derecha', () => {
    const modelo = [texto('HOK420150-0090', [3500, 2200]), texto('HOK420150-0088', [11000, 2100]),
      raya([0, 1998], [10412, 1998]), raya([0, 1332], [10412, 1332]),
      raya([0, 1332], [0, 1998]), raya([10412, 1332], [10412, 1998])];
    expect(extraerPanos(modelo).map(g => g.codigo)).toEqual(['420150-0090']);
  });

  it('rechaza una caja sin los dos costados y separa títulos entre paños', () => {
    expect(extraerPanos([texto('HOK420150-0090', [3500, 2200]), raya([0, 1998], [10412, 1998])])).toEqual([]);
    const modelo = [texto('HOK420150-0090', [3500, 2200]), texto('HOK420150-0002', [3500, 1200]),
      raya([0, 1998], [10412, 1998]), raya([0, 1332], [10412, 1332]),
      raya([0, 999], [10412, 999]), raya([0, 333], [10412, 333]),
      raya([0, 1332], [0, 1998]), raya([10412, 1332], [10412, 1998]),
      raya([0, 333], [0, 999]), raya([10412, 333], [10412, 999])];
    expect(extraerPanos(modelo).map(g => g.codigo).sort()).toEqual(['420150-0002', '420150-0090']);
  });

  it('lee sueltas con el rótulo dentro y un corte compartido que sobrepasa el costado', () => {
    // El paño inferior es más largo: su corte superior también separa el de arriba.
    const modelo = [texto('HOK420150-0002', [3500, 333]), texto('HOK420150-0021', [3500, 999]),
      raya([0, 0], [0, 1332]), raya([10652, 0], [10652, 666]), raya([10052, 666], [10052, 1332]),
      raya([0, 666], [10652, 666]), raya([0, 1332], [10052, 1332])];
    const grupos = extraerPanos(modelo);
    expect(grupos.find(g => g.codigo === '420150-0002').panos.map(p => p.medidasMm)).toEqual([[10652, 666]]);
    expect(grupos.find(g => g.codigo === '420150-0021').panos.map(p => p.medidasMm)).toEqual([[10052, 666]]);
    expect(grupos.find(g => g.codigo === '420150-0021').panos[0].orilloInferior).toBe(false);
  });

  it('no toma por costado un corte del paño siguiente que penetra solo 25 mm', () => {
    const modelo = [texto('HOK420150-0091', [3500, 400]), texto('HOK420150-0090', [3500, 1000]),
      raya([0, 0], [0, 666]), raya([10812, 0], [10812, 666]), raya([0, 666], [10812, 666]),
      raya([0, 641], [0, 1307]), raya([10412, 641], [10412, 1307]), raya([0, 1307], [10412, 1307])];
    const grupos = extraerPanos(modelo);
    expect(grupos.find(g => g.codigo === '420150-0091').panos[0].medidasMm).toEqual([10812, 666]);
    // El corte anterior sí deja solo 641 mm útiles al de arriba: no se oculta esa diferencia.
    expect(grupos.find(g => g.codigo === '420150-0090').panos[0].medidasMm).toEqual([10412, 641]);
  });

  it('cuenta también la suelta que acaba en el orillo superior', () => {
    const modelo = [texto('HOK420150-0090', [3500, 333]), texto('HOK420150-0090', [3500, 999]),
      raya([0, 0], [10412, 0]), raya([0, 666], [10412, 666]),
      raya([0, 0], [0, 1332]), raya([10412, 0], [10412, 1332])];
    const grupos = extraerPanos(modelo);
    expect(grupos.flatMap(g => g.panos)).toHaveLength(2);
    expect(grupos.flatMap(g => g.panos).filter(p => p.orilloSuperior)).toHaveLength(1);
    expect(grupos.flatMap(g => g.panos).every(p => p.orilloDelConjunto)).toBe(true);
  });

  it('propaga un único rótulo interior común a las dos sueltas contiguas', () => {
    const modelo = [texto('HOK420150-0090', [3500, 999]),
      raya([0, 666], [10412, 666]), raya([0, 1332], [10412, 1332]),
      raya([0, 0], [0, 1332]), raya([10412, 0], [10412, 1332])];
    const grupos = extraerPanos(modelo);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].panos).toHaveLength(2);
    expect(grupos[0].repeticiones).toBe(1);
  });
});

// Tamara, 28/10/2026 (LOTE 31-10, 420102-0034): dos paños unidos a lo largo, con una raya de rotulador entre ellos, para
// envarillar dos de un golpe y separarlos después. La raya de arriba de cada fila va en dos tramos.
describe('paños unidos de dos en dos', () => {
  it('lee el rótulo de túnel separado 1126 mm del último corte', () => {
    const modelo = [texto('P001602304-002', [1200, 3168]), texto('x3', [3000, 3872])];
    for (const y of [1021, 2042]) {
      modelo.push(raya([0, y], [3860, y]), raya([3860, y], [7720, y]));
    }
    modelo.push(raya([0, 0], [0, 2042]), raya([7720, 0], [7720, 2042]), raya([3860, 0], [3860, 2042], 'ROTULADOR'));
    const [grupo] = extraerPanos(modelo);
    expect(grupo?.codigo).toBe('P1602304-0002');
    expect(grupo.panos.map(p => p.medidasMm)).toEqual(Array(4).fill([3860, 1021]));
    expect(grupo.repeticiones).toBe(3);
  });

  // Plantilla CRAWFORD del 15/12/2026, 430172-0043: paño suelto al orillo con el rótulo 730 mm por encima.
  it('admite un rótulo más alejado solo si se pide (catálogo de plantillas)', () => {
    const modelo = [texto('HOK430172-043', [3600, 1696]),
      raya([0, 966], [9630, 966]), raya([0, 0], [0, 966]), raya([9630, 0], [9630, 966])];
    expect(extraerPanos(modelo)).toEqual([]);
    const [grupo] = extraerPanos(modelo, { distanciaRotulo: 1000 });
    expect(grupo?.codigo).toBe('430172-0043');
    expect(grupo.panos.map(p => p.medidasMm)).toEqual([[9630, 966]]);
  });

  it('lee la pareja entera y la cuenta como dos paños, con el rótulo y las repeticiones de la de la izquierda', () => {
    const modelo = [texto('HOK420102-0034', [2800, 2200]), texto('x6', [4000, 2400])];
    for (const y of [666, 1332, 1998]) modelo.push(raya([0, y], [4010, y]), raya([4010, y], [8020, y]));
    modelo.push(raya([0, 0], [0, 1998]), raya([8020, 0], [8020, 1998]), raya([4010, 20], [4010, 1998], 'ROTULADOR'));
    const grupos = extraerPanos(modelo);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].codigo).toBe('420102-0034');
    expect(grupos[0].panos.map(p => p.medidasMm)).toEqual(Array(6).fill([4010, 666]));
    expect(grupos[0].panos.length * grupos[0].repeticiones).toBe(36);
    expect(grupos[0].panos.every(p => p.uniones.length === 1 && p.uniones[0] === 4010)).toBe(true);
  });

  // Lotes 21-06-2025 y 03-10-2026 (420102-0021): tiras de tres paños de 3610 unidos (10830 × 666),
  // con marcas de rotulador a 1/3 y 2/3, y rótulo a veces centrado sobre el paño intermedio.
  it('lee tiras de tres paños unidos con dos marcas de rotulador y rótulo sobre el paño central', () => {
    const modelo = [texto('HOK420102-0021', [4200, 2200]), texto('X3', [5400, 2500])];
    for (const y of [666, 1332, 1998]) {
      modelo.push(raya([0, y], [3610, y]), raya([3610, y], [7220, y]), raya([7220, y], [10830, y]));
    }
    modelo.push(
      raya([0, 0], [0, 1998]),
      raya([10830, 0], [10830, 1998]),
      raya([3610, 20], [3610, 1998], 'ROTULADOR'),
      raya([7220, 20], [7220, 1998], 'ROTULADOR'),
    );
    const grupos = extraerPanos(modelo);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].codigo).toBe('420102-0021');
    expect(grupos[0].repeticiones).toBe(3);
    expect(grupos[0].panos.map(p => p.medidasMm)).toEqual(Array(9).fill([3610, 666]));
    expect(grupos[0].panos.length * grupos[0].repeticiones).toBe(27);
    const porX0 = grupos[0].panos.filter(p => p.caja.y0 === 0).sort((a, b) => a.caja.x0 - b.caja.x0);
    expect(porX0.map(p => p.uniones)).toEqual([[3610], [3610, 7220], [7220]]);
  });
});
it('normaliza las referencias de RPS y los nombres de los dibujos sin truncar variantes', () => {
  expect(codigosAssa('HOK420102-049, 0K420102-0490, H420102-059, OK410129-105, H0K410129-0105')).toEqual([
    '420102-0049', '420102-0490', '420102-0059', '410129-0105',
  ]);
  expect(codigosAssa('H7A006007 7A006007.pdf H7A006014 7A006014.dwg H7A006007-0002')).toEqual([
    'H7A006007', 'H7A006014', 'H7A006007-0002',
  ]);
  expect(codigosAssa('D001602298-001 P1602298.dwg D001602304.dwg P1602304.dwg')).toEqual([
    'D001602298-001', 'D001602304-001',
  ]);
  expect(codigosAssa('HOK420102-04900 HOK420102-049A 410170-2 XP1602298 D001602298-002')).toEqual([]);
});

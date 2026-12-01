import { expect, it } from 'vitest';
import { prepararLote } from './lote.js';

export function loteJaime(codigo, descripcion, cantidad = 5) {
  const fecha = '2026-09-26';
  const linea = {
    IDOrderLine: 'linea-jaime', NumLine: 2, CodOrder: 'AR.26.04400', of_: '0232003',
    CodArticle: codigo.startsWith('D00') ? codigo : 'H0K' + codigo,
    descripcion, cantidad, entregaSolicitada: fecha,
  };
  return prepararLote(fecha, [linea], {}, undefined, { palets: { [linea.IDOrderLine]: 3 } });
}

function piezasPorMaterial(lote) {
  expect(lote.lineas[0].estado).toBe('validado');
  expect(lote.programas.every(p => p.anchoOcupadoMm <= p.anchoRolloMm)).toBe(true);
  for (const fila of lote.cortador) {
    expect(fila).toMatchObject({ cuadra: true, unidades: fila.pedidas, palet: 3 });
  }
  return Object.fromEntries(lote.cortador.map(f => [f.material, f.unidades]));
}

it.each([
  ['410129-0003', 'TOP CURTAIN TWP 300X300X2500', 2500, 1000, 6, 850],
  ['410129-0105', 'PLANE TWP OBEN 300X400X2500 SCHWARZ SCHWARZ', 2500, 1200, 6, 950],
  ['410129-0005', 'PLANE TWP OBEN 300X300X300', 3000, 1000, 8, 850],
  ['410129-0211', 'Top PVC WB300XWT200X2200 black', 2200, 800, 5, 675],
])('corta el cuerpo, dos tapas y el frente de %s', (codigo, descripcion, largo, alto, agujeros, y) => {
  const lote = loteJaime(codigo, descripcion, 1);
  expect(piezasPorMaterial(lote)).toEqual({ 'PLASTEL 8800 TE62 negra': 3, 'Lona 3 mm': 1 });
  expect(lote.lineas[0]).toMatchObject({ corteMm: [largo, alto], fuentePlantilla: { fichero: 'OK410129.dwg' } });
  const cuerpo = lote.programas.find(p => p.nombrePiezas.includes('cuerpo'));
  expect(cuerpo.entidades.circulos).toHaveLength(agujeros);
  expect(cuerpo.entidades.circulos.every(c => c.capa === 'CUTTER' && c.r === 20 && c.y === y)).toBe(true);
  const frente = lote.programas.find(p => p.material === 'Lona 3 mm');
  expect(frente).toMatchObject({ largoMm: largo, anchoOcupadoMm: 300 });
});

it.each([
  ['410143-0003', 'PLANE PWP OBEN TWB400xTWT300xB3100 OP=700', 3100, 1100, 7, 400, 675],
  ['410143-0004', 'PLANE TWP OBEN TWB300XTWT300XB2850 OP=700 PVC BLACK 2MM REINFORCED', 2850, 1000, 6, 300, 675],
  ['410143-0005', 'PLANE SC IN COMPLETE WIDTH WB300XWT300XB3000 OP=400 PVC BLACK, 2MM REINFORCED', 3000, 1000, 7, 300, 375],
])('corta con la abertura del maestro y las herramientas acordadas de %s', (codigo, descripcion, largo, alto, agujeros, hombro, frenteAlto) => {
  const lote = loteJaime(codigo, descripcion, 1);
  expect(piezasPorMaterial(lote)).toEqual({ 'Lona 2 mm': 3, 'Lona 3 mm': 1 });
  expect(lote.lineas[0].corteMm).toEqual([largo, alto]);
  const cuerpo = lote.programas.find(p => p.nombrePiezas === 'cuerpos');
  expect(cuerpo.entidades.circulos).toHaveLength(agujeros);
  expect(cuerpo.entidades.circulos.every(c => c.r === 20 && c.capa === 'CUTTER')).toBe(true);
  const frente = lote.programas.find(p => p.material === 'Lona 3 mm');
  expect(frente.anchoOcupadoMm).toBe(frenteAlto);
  expect(frente.entidades.lineas).toEqual(expect.arrayContaining([
    expect.objectContaining({ capa: 'CUTTER', x1: 0, x2: hombro }),
    expect.objectContaining({ capa: 'CUTTER', x1: largo - hombro, x2: largo }),
  ]));
  expect(frente.entidades.circulos.map(c => [c.x, c.capa, c.r])).toEqual([
    [hombro + 200, 'ROTULADOR', 4], [largo - hombro - 200, 'ROTULADOR', 4],
  ]);
});

it('corta la 410179-0053 con cuchilla en el cuerpo y en los agujeros de las tapas', () => {
  const lote = loteJaime('410179-0053', 'PLANE 2MM WB=300 WT=300 H=2900, SCHWARZPVC, WHITE PKG IN CONTINUOUS HEIGHT, H=2900', 1);
  expect(piezasPorMaterial(lote)).toEqual({ 'Lona 2 mm': 1, 'PVC 900 g negro': 2 });
  const [cuerpo, tapas] = lote.programas;
  expect(cuerpo).toMatchObject({ largoMm: 2900, anchoOcupadoMm: 1000 });
  expect(cuerpo.entidades.lineas.filter(l => l.capa === 'CUTTER')).toHaveLength(5);
  expect(tapas).toMatchObject({ largoMm: 340, anchoOcupadoMm: 744 });
  expect(tapas.entidades.lineas.every(l => l.capa === 'DISCO1')).toBe(true);
  expect(tapas.entidades.circulos).toHaveLength(6);
  expect(tapas.entidades.circulos.every(c => c.capa === 'CUTTER' && c.r === 20)).toBe(true);
});

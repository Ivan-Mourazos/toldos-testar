import { expect, it } from 'vitest';
import { extraerGeometriasAssa } from '../../scripts/extraer-geometrias-assa.mjs';
import { calcularDesdePlantilla } from './modeloCorte.js';
import catalogo from './catalogoModelos.json' with { type: 'json' };

it('el canalón acotado de la fila identifica el bloque aunque se haya copiado el rótulo de la fila anterior', () => {
  const modelo = [{ tipo: 'texto', valor: 'HOK430127-0065', punto: [11, 2.1], handle: '10952C' }];
  for (let i = 0; i < 8; i++) {
    for (const [y, dy] of [[i * .26, .05], [i * .26 + .18, -.05]]) {
      const centro = [11.4165, y + dy];
      modelo.push({ tipo: 'raya', capa: 'cortes - lona', a: [10, y], b: centro },
        { tipo: 'raya', capa: 'cortes - lona', a: centro, b: [12.833, y] });
    }
  }
  const dibujo = { codigo: '430127-0070', rotulo: '108F43', pieza: { medidasMm: [2833, 180],
    caja: { x0: 0, x1: 2.833, y0: 1.3, y1: 1.48 }, capas: ['cortes - lona'] } };
  expect(extraerGeometriasAssa(modelo, [dibujo]).bloques[0]).toMatchObject({ codigo: '430127-0070', mitad: 1416.5, rotulo: '108F43' });
  expect(extraerGeometriasAssa(modelo, []).bloques[0].codigo).toBe('430127-0065');
});

it.each([
  ['430127-0065', 'NT600 NB=2650', [2703, 691], 2813],
  ['430127-0070', 'ROOF CURTAIN WITH RAIN CHANNEL DS6060P BW2670 NT600 CONFIGURATION:', [2723, 691], 2833],
  ['420150-0134', 'CLAD W.R.C. NW3390 NH3400 NT600', [10192, 666], 3550],
  ['420150-0135', 'CLAD W.R.C. NW3300 NH3500 NT600', [10302, 666], 3460],
])('CRAWFORD del 15/12 corta %s con un solo canalón', (codigo, descripcion, medidasMm, largo) => {
  const g = calcularDesdePlantilla({ CodArticle: '0K' + codigo, descripcion, cantidad: 1, of_: '1' });
  expect(g.motivos).toEqual([]);
  expect(g.pieza.medidasMm).toEqual(medidasMm);
  expect(g.canalon.mitad * 2).toBe(largo);
  expect(catalogo.referencias[codigo].canalones.filter(c => c.ruta === g.fuentePlantilla.fichero)).toHaveLength(1);
});

it.each([['430127-0104', 3200], ['430127-0105', 3400]])('lee el paño al orillo de 1291 mm de %s', (codigo, nb) => {
  const g = calcularDesdePlantilla({ CodArticle: 'H0K' + codigo, descripcion: 'NT1200 NB=' + nb, cantidad: 1, of_: '1' });
  expect(g.pieza?.medidasMm).toEqual([nb + 53, 1291]);
});

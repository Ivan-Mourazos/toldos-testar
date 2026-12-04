import { expect, it } from 'vitest';
import { cortina5591A, cortina5591B, cortina5863A, cortina5863B } from './__fixtures__/cortinas.ts';
import { pedidoDe, puerta4638 } from './__fixtures__/ejemplos.ts';
import { generarCortePuertas } from './corte.ts';
import { dibujarCortina } from './planoCortina.ts';
import { escribirPlanoPuertas } from './plano.ts';
import { nombresElementosPuertas } from './flujo/pedido.ts';

it('05591 A como el plano de Jaime: corte 153,5 × 306, terminada 140 × 297, 7 ollaos y rótulos', () => {
  const { lienzo: l } = dibujarCortina(cortina5591A(), 'A');
  const corte = l.polilineas.find(x => x.capa === 'DISCO1')!;
  expect(corte.puntos).toEqual([[0, 0], [153.5, 0], [153.5, 306], [0, 306]]);
  const terminada = l.polilineas.find(x => x.capa === 'DISCO2')!;
  expect(terminada.puntos).toEqual([[9, 4.5], [149, 4.5], [149, 301.5], [9, 301.5]]);
  expect(l.lineas.some(x => x.capa === 'DISCO2' && x.x1 === 144 && x.x2 === 144)).toBe(true); // solape de 5 en la unión
  // La B.D. va con una sola raya rosa, la de la terminada: sin la del doblez (Iván, 04/12/2026).
  expect(l.lineas.some(x => x.capa === 'DISCO2' && x.x1 === 4.5 && x.x2 === 4.5)).toBe(false);
  // El empate en otro color que la terminada (Iván, 04/12/2026): en «ejes», como en los toldos.
  expect(l.lineas.filter(x => x.capa === 'DISCO2' && x.x1 === 0 && x.x2 === 153.5)).toEqual([]);
  expect(l.lineas.filter(x => x.capa === 'ejes' && x.x1 === 0 && x.x2 === 153.5).map(x => x.y1)).toEqual([248, 250]);
  // Los mininúmeros del empate en las esquinas, en rotulador, una vez por sitio.
  expect(l.textos.filter(t => t.capa === 'ROTULADOR').map(t => [t.valor, t.x, t.y, t.h])).toEqual([
    ['a1', 1, 249, 1], ['a1', 152.5, 249, 1]]);
  expect(l.circulos.filter(c => c.capa === 'ROTULADOR')).toHaveLength(7);
  const textos = l.textos.map(t => t.valor);
  expect(textos).toEqual(expect.arrayContaining(['B.N. + 3 RUEDAS SAHECO', 'B.D. + 7 OLLAOS N14 LP CADA 50 CM +/- + 7 MORDAZAS', 'EMPATE 2 CM', 'VISTA POR EL DERECHO']));
  expect(l.cotas.map(c => c.valor)).toEqual(expect.arrayContaining([297, 140, 135, 5, 10, 57.5, 15]));
});

it('05863: plano completo de Portanova con ruedas y notas desde el lado atornillado', () => {
  const { lienzo: l } = dibujarCortina(cortina5863A());
  expect(l.polilineas.find(x => x.capa === 'DISCO1')?.puntos).toEqual([[0, 0], [382, 0], [382, 330.5], [0, 330.5]]);
  expect(l.cotas.map(c => c.valor)).toEqual(expect.arrayContaining([363, 321.5, 116, 15]));
  expect(l.circulos.map(c => [c.x, c.y])).toEqual([[370.5, 7], [370.5, 56], [370.5, 105], [370.5, 154], [370.5, 203], [370.5, 252]]);
  expect(l.textos.map(t => t.valor)).toContain('- ARRIBA: 3 RUEDAS DEL CLIENTE A 116, 232 Y 348 CM DEL LADO ATORNILLADO');
  const pedido = pedidoDe('AR2605863', cortina5863A(), cortina5863B());
  const dxf = escribirPlanoPuertas({ pedido, cabecera: { cliente: 'PORTANOVA', tecnico: 'IVAN', revisor: '', fecha: '2026-12-04' } });
  expect(dxf).toContain('LONA A');
  expect(dxf).toContain('LONA B');
  expect(dxf).toContain('CORTINA');
  expect(dxf).toContain('11,46 ML');
  expect(dxf.includes('LAC 900 NEGRO')).toBe(false);
  expect(dxf.includes('NOTAS DE CONFECCIÓN')).toBe(false);
  expect(nombresElementosPuertas(pedido).one).toBe('lona cortina');
});

it('05591: el plano conserva la nota libre una vez y el corte indica la cara del dibujo', () => {
  const a = { ...cortina5591A(), notaPlano: '1 PERFIL SAHECO DE 270 CM' };
  const pedido = pedidoDe('AR2605591', a, cortina5591B());
  const calculado = generarCortePuertas(pedido);
  expect(calculado.archivo?.entidades.textos.map(t => t.valor)).toContain('CORTAR POR EL DERECHO');
  const dxf = escribirPlanoPuertas({ pedido, calculado, cabecera: { cliente: 'TGM', tecnico: 'JAIME', revisor: '', fecha: '2026-12-04' } });
  expect(dxf.match(/1 PERFIL SAHECO DE 270 CM/g)).toHaveLength(1);
  expect(dxf).toContain('4,23 ML');
});

it('rotula cada cara en su corte si una cortina comparte material con una puerta', () => {
  const cortina = cortina5591A();
  const puerta = { ...puerta4638(), material: cortina.material, color: cortina.color, rollo: cortina.rollo };
  const { cortes } = generarCortePuertas(pedidoDe('AR2605591', cortina, puerta));
  const caras = cortes.filter(c => c.colocadas.some(t => t.pieza.clase === 'pano'))
    .map(c => c.entidades.textos.filter(t => t.valor.startsWith('CORTAR POR EL')).map(t => t.valor));
  expect(caras).toEqual([['CORTAR POR EL DERECHO'], ['CORTAR POR EL REVÉS']]);
});

it('la vista previa pide las medidas si la cortina sigue sin ancho y caída', () => {
  const { lienzo } = dibujarCortina({ ...cortina5591A(), frente: 0, alto: 0 });
  expect(lienzo.polilineas).toHaveLength(0);
  expect(lienzo.textos.map(t => t.valor)).toContain('INDICA EL ANCHO Y LA CAÍDA DE LA LONA');
});

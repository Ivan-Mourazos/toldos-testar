import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leerDxf, value } from '../dxf.ts';
import { cajaTextos } from './cajaDudosa.ts';
import { preparar } from './index.ts';
import { dxfPrueba } from './pruebaDxf.ts';

const L = (capa: string, x1: number, y1: number, x2: number, y2: number) => `0\nLINE\n8\n${capa}\n10\n${x1}\n20\n${y1}\n11\n${x2}\n21\n${y2}`;
const marco = (x0: number, y0: number, x1: number, y1: number) => `0\nLWPOLYLINE\n8\n0\n90\n4\n70\n1\n10\n${x0}\n20\n${y0}\n10\n${x1}\n20\n${y0}\n10\n${x1}\n20\n${y1}\n10\n${x0}\n20\n${y1}`;

it('agrupa en un aviso los textos de bloques enderezados dentro del marco del corte', () => {
  const bloque = '0\nBLOCK\n2\nROTULO\n0\nTEXT\n8\nROTULADOR\n1\nH.M.\n10\n0\n20\n0\n40\n15\n999\nNota del CAD\n0\nENDBLK';
  const insert = (x: number) => `0\nINSERT\n2\nROTULO\n10\n${x}\n20\n100\n41\n-1`;
  const r = preparar(dxfPrueba({ insunits: 4, bloques: [bloque],
    entidades: [marco(0, 0, 1000, 500), L('CUTTER', 100, 200, 400, 200), insert(100), insert(200), insert(2000)] }),
    { origen: 'dwg', tabla: {} });
  expect(r.dudas).toEqual([]);
  expect(r.listo).toBe(true);
  expect(r.avisos.filter(a => a.motivo.includes('enderezado'))).toEqual([
    { motivo: 'Se han enderezado 2 textos reflejados de bloques: revísalos en la vista previa' },
  ]);
  const textos = leerDxf(r.dxf ?? '').entities.filter(e => e.type === 'TEXT');
  expect(textos.map(e => value(e, 72))).toEqual(['2', '2']);
  // Nada de comentarios 999 en el DXF que va a la máquina.
  expect(textos.every(e => !e.pairs.some(([c]) => c === 999))).toBe(true);
});

it.skipIf(!existsSync(process.env.CMT_ARIAL_PATH ?? 'C:/Windows/Fonts/arial.ttf'))(
  'endereza los TEXT de un MTEXT dentro de un bloque y mantiene la duda del MTEXT suelto con normal negativa', () => {
    const texto = '0\nMTEXT\n8\nROTULADOR\n1\nH.M.\n10\n0\n20\n0\n40\n15';
    const bloque = `0\nBLOCK\n2\nROTULO\n${texto}\n0\nENDBLK`;
    const base = [marco(0, 0, 1000, 500), L('CUTTER', 100, 200, 400, 200)];
    const opciones = { origen: 'dwg', tabla: {} } as const;
    const reflejado = preparar(dxfPrueba({ insunits: 4, bloques: [bloque],
      entidades: [...base, '0\nINSERT\n2\nROTULO\n10\n100\n20\n100\n41\n-1'] }), opciones);
    expect(reflejado.dudas).toEqual([]);
    expect(reflejado.listo).toBe(true);
    expect(reflejado.avisos.some(a => a.motivo.includes('enderezado 1'))).toBe(true);
    const suelto = preparar(dxfPrueba({ insunits: 4, entidades: [...base, `${texto}\n230\n-1`] }), opciones);
    expect(suelto.dudas[0].motivo).toMatch(/MTEXT reflejado/);
  });

describe('preparar', () => {
  it('DWG con marco: coge lo de dentro, ×1000 y genera', () => {
    const r = preparar(dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), L('DISCO1', 20, 20, 21, 20)] }), { origen: 'dwg', tabla: {} });
    expect(r.listo).toBe(true); expect(r.escala).toBe(1000); expect(r.medidasMm).toEqual({ ancho: 3000, alto: 0 });
  });
  it('DWG sin marco es duda', () => {
    expect(preparar(dxfPrueba({ entidades: [L('DISCO1', 1, 1, 4, 1)] }), { origen: 'dwg', tabla: {} }).dudas[0].motivo).toMatch(/capa 0/);
  });
  it('dos marcos piden elegir y con la decisión sigue', () => {
    const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), marco(20, 0, 30, 5), L('DISCO1', 1, 1, 4, 1), L('DISCO1', 21, 1, 22, 1)] });
    expect(preparar(t, { origen: 'dwg', tabla: {} }).pendientes.marcos).toHaveLength(2);
    expect(preparar(t, { origen: 'dwg', tabla: {}, decisiones: { marco: 1 } }).medidasMm?.ancho).toBe(1000);
  });
  it('capa desconocida pendiente; con decisión se genera y se devuelve para guardar', () => {
    const t = dxfPrueba({ capas: { LINEAS: 3 }, entidades: [marco(0, 0, 10, 5), L('LINEAS', 1, 1, 4, 1)] });
    expect(preparar(t, { origen: 'dwg', tabla: {} }).pendientes.capas).toEqual([{ capa: 'LINEAS', color: 3, piezas: 1 }]);
    const r = preparar(t, { origen: 'dwg', tabla: {}, decisiones: { capas: { LINEAS: 'DISCO1' } } });
    expect(r.listo).toBe(true); expect(r.capasNuevas).toEqual({ LINEAS: 'DISCO1' });
  });
  it('solape entre capas pide decisión', () => {
    const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), L('ROTULADOR', 1, 1, 4, 1)] });
    expect(preparar(t, { origen: 'dwg', tabla: {} }).pendientes.solapes?.[0].clave).toBe('DISCO1|ROTULADOR');
    expect(preparar(t, { origen: 'dwg', tabla: {}, decisiones: { solapes: { 'DISCO1|ROTULADOR': 'DISCO1' } } }).listo).toBe(true);
  });
  it('lo que cruza el marco pide decisión', () => {
    const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), L('DISCO1', 9, 1, 12, 1)] });
    expect(preparar(t, { origen: 'dwg', tabla: {} }).pendientes.cruces).toBe(1);
    expect(preparar(t, { origen: 'dwg', tabla: {}, decisiones: { cruces: 'excluir' } }).listo).toBe(true);
  });
  it('DXF de la web en mm sin marco se trata entero (×1)', () => {
    const r = preparar(dxfPrueba({ insunits: 4, entidades: [L('DISCO1', 0, 0, 3000, 0)] }), { origen: 'dxf', tabla: {} });
    expect(r.listo).toBe(true); expect(r.escala).toBe(1);
  });
});
const spline = (capa: string, x: number) => `0\nSPLINE\n8\n${capa}\n10\n${x}\n20\n1\n10\n${x + 1}\n20\n2`;

it('no bloquea por una spline fuera o por una capa que no se corta', () => {
  const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), spline('DISCO1', 20), spline('REFERENCIAS', 2)] });
  expect(preparar(t, { origen: 'dwg', tabla: { REFERENCIAS: 'NO_CORTAR' } }).listo).toBe(true);
});

it('una entidad dudosa dentro bloquea al elegir una herramienta para su capa', () => {
  const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), spline('CURVA', 2)] });
  expect(preparar(t, { origen: 'dwg', tabla: {} }).pendientes.capas?.[0].capa).toBe('CURVA');
  expect(preparar(t, { origen: 'dwg', tabla: {}, decisiones: { capas: { CURVA: 'CUTTER' } } }).dudas[0].tipo).toBe('SPLINE');
});

it('no genera si al descartar capas se queda vacío', () => {
  const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('REF', 1, 1, 4, 1)] });
  const r = preparar(t, { origen: 'dwg', tabla: { REF: 'NO_CORTAR' } });
  expect(r.listo).toBe(false);
  expect(r.dudas[0].motivo).toMatch(/No queda nada que cortar/);
});

it('marca el tramo que cruza y avisa de la capa 0 sobrante', () => {
  const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), L('DISCO1', 9, 1, 12, 1), L('0', 9, 2, 12, 2)] });
  const r = preparar(t, { origen: 'dwg', tabla: {} });
  expect(r.vista.filter(p => p.cruza)).toHaveLength(1);
  expect(r.avisos.some(a => /capa 0/.test(a.motivo))).toBe(true);
  expect(preparar(t, { origen: 'dwg', tabla: {}, decisiones: { cruces: 'incluir' } }).listo).toBe(true);
});

it('escala los marcos en metros aunque la cabecera de DXF indique mm', () => {
  const t = dxfPrueba({ insunits: 4, entidades: [marco(0, 0, 10, 5), marco(20, 0, 32, 5), L('DISCO1', 1, 1, 4, 1), L('DISCO1', 21, 1, 22, 1)] });
  expect(preparar(t, { origen: 'dxf', tabla: {} }).pendientes.marcos?.[1].x1).toBe(32000);
});

it('excluye referencias de las medidas y del cálculo de escala sin marco', () => {
  const t = dxfPrueba({ entidades: [L('DISCO1', 1, 1, 4, 1), L('REF', 1000, 1, 2000, 1)] });
  expect(preparar(t, { origen: 'dxf', tabla: { REF: 'NO_CORTAR' } }).medidasMm).toEqual({ ancho: 3000, alto: 0 });
});

it('excluye del análisis una polilínea con anchura que queda fuera del marco', () => {
  const ancha = '0\nLWPOLYLINE\n8\nDISCO1\n90\n2\n43\n1\n10\n20\n20\n20\n10\n25\n20\n25';
  const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), ancha] });
  expect(preparar(t, { origen: 'dwg', tabla: {} }).listo).toBe(true);
});

// Flecha con texto como la del AR2605727: puntos en CONTEXT_DATA; los 10/20 de después son la escala.
const flecha = (x: number, y: number) => [
  '0', 'MULTILEADER', '5', '235CA', '8', 'texto', '100', 'AcDbMLeader', '300', 'CONTEXT_DATA{',
  '40', '1.0', '10', x, '20', y, '41', '0.075', '290', '1', '304', 'CORREAS', '11', '0', '21', '0',
  '12', x + 0.14, '22', y + 0.23, '13', '0.775', '23', '0.632', '110', x + 0.1, '120', y - 0.05,
  '302', 'LEADER{', '10', x - 0.28, '20', y - 0.23, '11', '0.775', '21', '0.632',
  '304', 'LEADER_LINE{', '10', x + 0.1, '20', y - 0.05, '305', '}', '303', '}', '301', '}',
  '10', '1.0', '20', '1.0', '30', '1.0',
].join('\n');

it('excluye una flecha con texto que queda fuera del marco (AR2605727)', () => {
  const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), flecha(15, 2)] });
  const r = preparar(t, { origen: 'dwg', tabla: { TEXTO: 'texto' } });
  expect(r.dudas).toEqual([]);
  expect(r.listo).toBe(true);
});

it('una flecha con texto dentro del marco sigue siendo duda', () => {
  const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), flecha(5, 2)] });
  expect(preparar(t, { origen: 'dwg', tabla: { TEXTO: 'texto' } }).dudas[0]?.motivo).toMatch(/MULTILEADER/);
});

// Texto de pie de la vista 3D como los del AR2605979: normal −X, en planta cae en (−z, −x).
const textoDePie = (x: number, z: number) => ['0', 'TEXT', '5', '1F4EA', '8', 'ROTULADOR', '10', x, '20', '0.4375', '30', z,
  '40', '0.015', '1', 'VELCRO(5) NEGRO', '210', '-1.0', '220', '0', '230', '0'].join('\n');

it('excluye un texto de pie que en planta queda fuera del marco (AR2605979)', () => {
  const r = preparar(dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), textoDePie(-2, -15)] }),
    { origen: 'dwg', tabla: {} });
  expect(r.dudas).toEqual([]);
  expect(r.listo).toBe(true);
});

it('un texto de pie que en planta cae dentro del marco sigue siendo duda', () => {
  const r = preparar(dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), textoDePie(-2, -5)] }),
    { origen: 'dwg', tabla: {} });
  expect(r.dudas[0]?.motivo).toMatch(/plano XY/);
});

// Polilínea 3D (POLYLINE con 70=8 y vértices 70=32) como las de la vista 3D del AR2604082.
const polilinea3d = (capa: string, puntos: [number, number, number][], cerrada = false) => [
  '0', 'POLYLINE', '5', '1B475', '8', capa, '66', '1', '70', cerrada ? '9' : '8',
  ...puntos.flatMap(([x, y, z]) => ['0', 'VERTEX', '8', capa, '10', x, '20', y, '30', z, '70', '32']),
  '0', 'SEQEND',
].join('\n');

it('una polilínea 3D fuera del marco no tumba el plano (AR2604082)', () => {
  const curva = polilinea3d('ROTULADOR', [[20, 1, 0.38], [21, 1.5, 0.39], [22, 1, 0.4]]);
  const r = preparar(dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), curva] }), { origen: 'dwg', tabla: {} });
  expect(r.dudas).toEqual([]);
  expect(r.listo).toBe(true);
});

it('una polilínea 3D dentro del marco pide aplanarla', () => {
  const curva = polilinea3d('ROTULADOR', [[2, 2, 0.38], [3, 2.5, 0.39], [4, 2, 0.4]]);
  const r = preparar(dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), curva] }), { origen: 'dwg', tabla: {} });
  expect(r.dudas[0]?.motivo).toMatch(/polilínea 3D.*aplánala/);
});

it('una polilínea 3D plana se corta como una polilínea', () => {
  const plana = polilinea3d('DISCO1', [[2, 2, 0], [4, 2, 0], [4, 4, 0]], true);
  const r = preparar(dxfPrueba({ entidades: [marco(0, 0, 10, 5), plana] }), { origen: 'dwg', tabla: {} });
  expect(r.dudas).toEqual([]);
  expect(r.medidasMm).toEqual({ ancho: 2000, alto: 2000 });
});

it('los rectángulos de la capa 0 sin nada de corte dentro no son marco (AR2604761)', () => {
  const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), marco(20, 0, 20.15, 0.37), marco(22, 0, 22.15, 0.37), L('DISCO1', 1, 1, 4, 1)] });
  const r = preparar(t, { origen: 'dwg', tabla: {} });
  expect(r.pendientes.marcos).toBeUndefined();
  expect(r.listo).toBe(true);
});

it('si ningún rectángulo de la capa 0 rodea el corte, falta el marco', () => {
  // Rectangulitos de plantilla con una referencia dentro, que no se corta.
  const t = dxfPrueba({ entidades: [marco(20, 0, 20.15, 0.37), marco(22, 0, 22.15, 0.37), L('REF', 20.05, 0.1, 20.1, 0.1),
    L('REF', 22.05, 0.1, 22.1, 0.1), L('DISCO1', 1, 1, 4, 1)] });
  const r = preparar(t, { origen: 'dwg', tabla: { REF: 'NO_CORTAR' } });
  expect(r.pendientes.marcos).toBeUndefined();
  expect(r.dudas[0]?.motivo).toMatch(/No hay marco del corte.*no rodean/);
});

it('acepta como marco el rectángulo de la capa 0 con grosor (AR2605336)', () => {
  const grueso = marco(0, 0, 10, 5).replace('70\n1\n', '70\n1\n43\n0.02\n');
  const r = preparar(dxfPrueba({ entidades: [grueso, L('DISCO1', 1, 1, 4, 1), L('DISCO1', 20, 20, 21, 20)] }), { origen: 'dwg', tabla: {} });
  expect(r.dudas).toEqual([]);
  expect(r.listo).toBe(true); expect(r.medidasMm).toEqual({ ancho: 3000, alto: 0 });
});

it('sin marco explica qué falla en la capa 0', () => {
  const inclinado = marco(0, 0, 10, 5).replace('70\n1\n', '70\n1\n210\n0.5\n');
  const r = preparar(dxfPrueba({ entidades: [inclinado, L('DISCO1', 1, 1, 4, 1)] }), { origen: 'dwg', tabla: {} });
  expect(r.dudas[0].motivo).toMatch(/No hay marco/);
  expect(r.dudas[1]?.motivo).toMatch(/plano XY/);
});

it('no usa el contorno de un bloque de capa 0 como marco', () => {
  const bloque = ['0', 'BLOCK', '2', 'CAJETIN', marco(0, 0, 10, 5), '0', 'ENDBLK'].join('\n');
  const referencia = ['0', 'INSERT', '2', 'CAJETIN', '8', '0', '10', '0', '20', '0'].join('\n');
  const t = dxfPrueba({ bloques: [bloque], entidades: [referencia, L('DISCO1', 1, 1, 4, 1)] });
  expect(preparar(t, { origen: 'dwg', tabla: {} }).dudas[0]?.motivo).toMatch(/No hay marco/);
});

it('un bloque con normal no admitida bloquea aunque se inserte en capa 0', () => {
  const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), '0\nINSERT\n8\n0\n230\n-1'] });
  const r = preparar(t, { origen: 'dwg', tabla: {} });
  expect(r.listo).toBe(false);
  expect(r.dudas[0]?.tipo).toBe('INSERT');
});

const arial = process.env.CMT_ARIAL_PATH ?? 'C:/Windows/Fonts/arial.ttf';

it.skipIf(!existsSync(arial))('conserva la capa de las barras de fracción al descomponer MTEXT', () => {
  const mtext = ['0', 'MTEXT', '8', 'ROTULADOR', '5', 'A1', '10', '2', '20', '2', '40', '0.1', '1', '\\S12/34;'].join('\n');
  const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), mtext] });
  const r = preparar(t, { origen: 'dwg', tabla: {}, rutaFuente: arial });
  expect(r.dudas).toEqual([]);
  expect(r.dxf).not.toBeNull();
  const entidades = leerDxf(r.dxf!).entities;
  expect(entidades.some(e => e.type === 'LINE' && value(e, 8) === 'ROTULADOR')).toBe(true);
  expect(entidades.filter(e => e.type === 'TEXT').map(e => value(e, 8))).toEqual(['ROTULADOR', 'ROTULADOR']);
});

describe('textos con un signo que no tiene ninguna fuente', () => {
  // AR2605806 (16/12/2026): la lista de calderería del plano lleva «TUBO ⌀30» y quedaba fuera del marco.
  const mtext = (texto: string, x: number, y: number) =>
    ['0', 'MTEXT', '8', 'texto', '5', 'T1', '10', x, '20', y, '40', '0.2', '41', '6', '71', '1', '1', texto].join('\n');
  const plano = (texto: string, x: number, y: number) =>
    dxfPrueba({ entidades: [marco(30, 0, 45, 10), L('DISCO1', 31, 1, 40, 1), mtext(texto, x, y)] });
  const lucida = 'C:/Windows/Fonts/l_10646.ttf';

  it.skipIf(!existsSync(arial))('fuera del marco no frena el corte', () => {
    const r = preparar(plano('MATERIAL CALDERERIA\\P1UD TUBO 𝄞30 DE 2310mm DE LARGO', 8, 9.8), { origen: 'dwg', tabla: {}, rutaFuente: arial });
    expect(r.dudas).toEqual([]);
    expect(r.listo).toBe(true);
  });
  it.skipIf(!existsSync(arial))('dentro del marco sigue siendo duda', () => {
    const r = preparar(plano('TUBO 𝄞30', 32, 5), { origen: 'dwg', tabla: {}, rutaFuente: arial });
    expect(r.listo).toBe(false);
    expect(r.dudas[0]).toMatchObject({ handle: 'T1', motivo: expect.stringMatching(/Glifo ausente/) });
  });
  it('la caja sigue el giro del texto', () => {
    const texto = (giro: number) => ({ type: 'TEXT', pairs: [[1, 'ABCD'], [10, '10'], [20, '5'], [40, '1'], [50, String(giro)]] as [number, string][] });
    expect(cajaTextos([texto(0)])).toEqual({ x0: 9, y0: 4, x1: 15, y1: 7 });
    const girada = cajaTextos([texto(90)])!;
    expect([girada.x0, girada.y0, girada.x1, girada.y1].map(n => Math.round(n * 1e9) / 1e9)).toEqual([8, 4, 11, 10]);
  });
  it.skipIf(!existsSync(arial) || !existsSync(lucida))('⌀ se dibuja como ∅, que es el mismo signo, y lo avisa', () => {
    const r = preparar(plano('TUBO ⌀30', 32, 5), { origen: 'dwg', tabla: {}, rutaFuente: arial });
    expect(r.dudas).toEqual([]);
    expect(r.listo).toBe(true);
    expect(r.avisos.some(a => /⌀.*∅/.test(a.motivo))).toBe(true);
  });
});

it('captura el fallo al leer la fuente del MTEXT', () => {
  const t = dxfPrueba({ entidades: [L('DISCO1', 1, 1, 4, 1), '0\nMTEXT\n8\ntexto\n10\n1\n20\n1\n40\n0.1\n1\nCorte'] });
  const r = preparar(t, { origen: 'dxf', tabla: {}, rutaFuente: 'fuente-que-no-existe.ttf' });
  expect(r.dudas[0].motivo).toMatch(/Arial/);
});

it('la vista previa lleva los textos del corte en mm y deja fuera los del plano (Iván, 24/11/2026)', () => {
  const T = (capa: string, x: number, y: number, texto: string) => `0\nTEXT\n8\n${capa}\n10\n${x}\n20\n${y}\n40\n0.1\n1\n${texto}`;
  const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), T('texto', 2, 2, 'A1'), T('ROTULADOR', 3, 3, 'B1'), T('texto', 20, 20, 'NOTA DEL PLANO')] });
  const r = preparar(t, { origen: 'dwg', tabla: {} });
  const textos = r.vista.filter(p => p.tipo === 'texto');
  expect(textos.map(p => [p.capa, p.pares.find(([c]) => c === 1)?.[1]])).toEqual([['texto', 'A1'], ['ROTULADOR', 'B1']]);
  expect(Number(textos[0].pares.find(([c]) => c === 40)?.[1])).toBeCloseTo(100);
  expect(Number(textos[0].pares.find(([c]) => c === 10)?.[1])).toBeCloseTo(2000);
});

it('cada raya de la vista previa lleva el color que tiene en el plano (Iván, 24/11/2026)', () => {
  const t = dxfPrueba({
    capas: { DISCO1: 7, ROTULADOR: 1, CUTTER: 112 },
    entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), L('ROTULADOR', 1, 2, 4, 2), L('CUTTER', 1, 3, 4, 3),
      '0\nLINE\n8\nCUTTER\n62\n5\n10\n1\n20\n4\n11\n4\n21\n4', '0\nLINE\n8\nDISCO1\n62\n256\n10\n5\n20\n1\n11\n8\n21\n1'],
  });
  const r = preparar(t, { origen: 'dwg', tabla: {} });
  expect(r.vista.map(p => [p.capa, p.color])).toEqual([
    ['DISCO1', undefined], ['ROTULADOR', '#ff0000'], ['CUTTER', '#00a552'], ['CUTTER', '#0000ff'], ['DISCO1', undefined]]);
});

describe('recuadro CORTE de la web como marco', () => {
  // Como presentacion.js: polilínea cerrada con anchura en RECUADROS y el rótulo encima, pegada al de DIBUJO.
  const recuadro = (x0: number, y0: number, x1: number, y1: number) =>
    marco(x0, y0, x1, y1).replace('8\n0\n', '8\nRECUADROS\n').replace('70\n1\n', '70\n1\n43\n0.1\n');
  const rotulo = (texto: string, x: number, y: number) => `0\nMTEXT\n8\nRECUADROS\n10\n${x}\n20\n${y}\n40\n0.5\n71\n7\n1\n${texto}`;
  const plano = (rotuloCorte = 'CORTE') => dxfPrueba({ capas: { RECUADROS: 30 }, entidades: [
    recuadro(0, 0, 10, 5), rotulo('DIBUJO', 0, 6), L('ROTULADOR', 1, 1, 4, 4),
    recuadro(10, 0, 20, 5), rotulo(rotuloCorte, 10, 6), L('DISCO1', 11, 1, 14, 1),
  ] });

  it('vale igual que el rectángulo de la capa 0 y se queda solo con lo de dentro', () => {
    const r = preparar(plano(), { origen: 'dwg', tabla: {} });
    expect(r.dudas).toEqual([]);
    expect(r.listo).toBe(true);
    expect(r.planoWeb).toBe(true);
    expect(r.vista.map(p => p.capa)).toEqual(['DISCO1']);
  });

  it('reconoce el cajetín de la web aunque esté en la presentación', () => {
    const dxf = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), '0\nINSERT\n67\n1\n2\nCAJETIN TGM'] });
    expect(preparar(dxf, { origen: 'dxf', tabla: {} }).planoWeb).toBe(true);
  });

  it('también con el rótulo con formato de MTEXT', () => {
    expect(preparar(plano(String.raw`{\fArial|b0;CORTE}`), { origen: 'dwg', tabla: {} }).listo).toBe(true);
  });

  it('el recuadro DIBUJO solo no vale como marco', () => {
    expect(preparar(plano('OTRO'), { origen: 'dwg', tabla: {} }).dudas[0]?.motivo).toMatch(/No hay marco.*recuadro CORTE/);
  });
});

describe('capas del plano', () => {
  const tabla = { Ejes: 'NO_CORTAR', REFERENCIAS: 'NO_CORTAR' } as const;
  const base = [marco(0, 0, 10, 5), L('CUTTER', 1, 1, 4, 1), L('Ejes', 1, 2, 4, 2),
    L('REFERENCIAS', 1, 3, 4, 3), L('Fuera', 20, 1, 22, 1)];

  it('lista capas originales, también las descartadas, mientras hay decisiones pendientes', () => {
    const r = preparar(dxfPrueba({ capas: { Ejes: 3 }, entidades: [...base, L('Nueva', 1, 4, 4, 4)] }),
      { origen: 'dwg', tabla });
    expect(r.pendientes.capas).toHaveLength(1);
    expect(r.capas).toEqual([
      { capa: 'CUTTER', color: 0, piezas: 1, herramienta: 'CUTTER', origen: 'fija' },
      { capa: 'Ejes', color: 3, piezas: 1, herramienta: 'NO_CORTAR', origen: 'tabla' },
      { capa: 'REFERENCIAS', color: 0, piezas: 1, herramienta: 'NO_CORTAR', origen: 'tabla' },
      { capa: 'Nueva', color: 0, piezas: 1, origen: 'nueva' },
    ]);
  });

  it('escribe la herramienta elegida en el DXF sin incorporarla a la tabla', () => {
    const r = preparar(dxfPrueba({ entidades: base }),
      { origen: 'dwg', tabla, decisiones: { capas: { CUTTER: 'DISCO1', Ejes: 'texto' } } });
    expect(r.listo).toBe(true);
    expect(leerDxf(r.dxf ?? '').entities.map(e => value(e, 8))).toEqual(['DISCO1', 'texto']);
    expect(r.capas).toEqual(expect.arrayContaining([
      expect.objectContaining({ capa: 'CUTTER', herramienta: 'DISCO1', origen: 'plano' }),
      expect.objectContaining({ capa: 'Ejes', herramienta: 'texto', origen: 'plano' }),
    ]));
    expect(r.capasNuevas).toEqual({});
  });

  it('lista las capas de un DXF sin marco aunque todas estén en No cortar', () => {
    const r = preparar(dxfPrueba({ entidades: [L('Ejes', 1, 2, 4, 2)] }), { origen: 'dxf', tabla });
    expect(r.capas).toEqual([{ capa: 'Ejes', color: 0, piezas: 1, herramienta: 'NO_CORTAR', origen: 'tabla' }]);
  });

  it('mantiene el marco elegido al descartar su única capa de corte', () => {
    const t = dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('CUTTER', 1, 1, 4, 1),
      marco(20, 0, 30, 5), L('DISCO1', 21, 1, 24, 1)] });
    expect(preparar(t, { origen: 'dwg', tabla }).capas).toBeUndefined();
    const r = preparar(t, { origen: 'dwg', tabla, decisiones: { marco: 0, capas: { CUTTER: 'NO_CORTAR' } } });
    expect(r.capas).toEqual([{ capa: 'CUTTER', color: 0, piezas: 1, herramienta: 'NO_CORTAR', origen: 'plano' }]);
    expect(r.listo).toBe(false);
  });
});

describe('dudas fuera del marco (AR2605410, 17/12/2026)', () => {
  // MULTILEADER como la de ZWCAD: punto base, texto, origen del plano, una directriz y, tras el contexto, la escala del bloque (10/20 = 1).
  const directriz = (x: number, y: number) => ['0', 'MULTILEADER', '8', 'Texto', '5', 'ML1', '100', 'AcDbMLeader', '300', 'CONTEXT_DATA{',
    '40', '1.0', '10', `${x}`, '20', `${y}`, '41', '0.07', '304', 'Paneles', '11', '0.0', '21', '0.0', '12', `${x + 1}`, '22', `${y}`,
    '110', `${x + 1.2}`, '120', `${y + 0.1}`, '111', '1.0', '121', '0.0', '302', 'LEADER{', '10', `${x + 1}`, '20', `${y}`,
    '304', 'LEADER_LINE{', '10', `${x + 1.2}`, '20', `${y + 0.4}`, '305', '}', '303', '}', '301', '}', '172', '2', '10', '1.0', '20', '1.0'].join('\n');

  it('una MULTILEADER fuera del marco no bloquea el corte', () => {
    const r = preparar(dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), directriz(900, 30)] }), { origen: 'dwg', tabla: {} });
    expect(r.dudas).toEqual([]);
    expect(r.listo).toBe(true);
  });

  it('una MULTILEADER dentro del marco sigue bloqueando', () => {
    const r = preparar(dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), directriz(2, 2)] }), { origen: 'dwg', tabla: {} });
    expect(r.listo).toBe(false);
    expect(r.dudas[0]?.tipo).toBe('MULTILEADER');
  });

  // AR2604875 (21/12/2026): un objeto OLE (tabla pegada) en la capa «corte», a 30 m del marco, bloqueaba el corte.
  const ole = (x0: number, y0: number, x1: number, y1: number) => ['0', 'OLE2FRAME', '5', '1B647', '8', 'corte', '100', 'AcDbOle2Frame',
    '70', '2', '10', `${x0}`, '20', `${y0}`, '30', '0.0', '11', `${x1}`, '21', `${y1}`, '31', '0.0', '72', '0', '73', '1', '90', '0'].join('\n');

  it('un OLE fuera del marco no bloquea el corte', () => {
    const r = preparar(dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), ole(28.6, 19.2, 31.4, 12.2)] }),
      { origen: 'dwg', tabla: { corte: 'DISCO1' } });
    expect(r.dudas).toEqual([]);
    expect(r.listo).toBe(true);
  });

  it('un OLE dentro del marco sigue bloqueando', () => {
    const r = preparar(dxfPrueba({ entidades: [marco(0, 0, 10, 5), L('DISCO1', 1, 1, 4, 1), ole(2, 4, 3, 2)] }),
      { origen: 'dwg', tabla: { corte: 'DISCO1' } });
    expect(r.listo).toBe(false);
    expect(r.dudas[0]?.tipo).toBe('OLE2FRAME');
  });

  it('un plano DWG en mm con marco grande se corta a escala 1', () => {
    const r = preparar(dxfPrueba({ entidades: [marco(-500, -500, 140000, 36000), L('DISCO1', 0, 0, 133400, 0)] }), { origen: 'dwg', tabla: {} });
    expect(r.escala).toBe(1);
    expect(r.medidasMm).toEqual({ ancho: 133400, alto: 0 });
  });
});

it('prepara un lote de Combursa de más de 250 m dibujado en mm, con su marco (LOTE 09-01, 22/12/2026)', () => {
  const r = preparar(dxfPrueba({ insunits: 4, entidades: [marco(0, 0, 302418, 96206), L('DISCO1', 100, 200, 300000, 200)] }), { origen: 'dwg', tabla: {} });
  expect(r.dudas).toEqual([]);
  expect(r).toMatchObject({ listo: true, escala: 1, medidasMm: { ancho: 299900 } });
});

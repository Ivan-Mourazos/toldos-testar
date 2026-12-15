import { expect, it } from 'vitest';
import { prepararLote } from './lote.js';
import { calcularDesdePlantilla } from './modeloCorte.js';
import { maquetarLote } from './documentoLote.js';
import { firmaCanalon } from './canalon.js';

const fecha = '2026-10-31';
const techo = { IDOrderLine: 'a', CodOrder: 'AR.26.05047', NumLine: 1, of_: '0232434',
  CodArticle: '0K430129-0006', descripcion: 'DACHPL. REGENR. NT=900 NW=3500 SCHWARZ',
  cantidad: 3, entregaSolicitada: fecha };

it('corta el cuerpo y el canalón de plantilla sin depender de la descripción del histórico', () => {
  const lote = prepararLote(fecha, [techo]);
  expect(lote.lineas[0]).toMatchObject({ estado: 'validado', corteMm: [3553, 991] });
  expect(lote.cortador.map(f => [f.unidades, f.cuadra])).toEqual([[3, true], [3, true]]);
});

it('prioriza las medidas de la plantilla cuando identifica la misma variante del pedido', () => {
  const linea = { ...techo, CodArticle: '0K430125-0012', descripcion: 'DACHPLANE NB=3500+3 NT=600+25 SCHWARZ' };
  const lote = prepararLote(fecha, [linea]);
  expect(lote.lineas[0]).toMatchObject({ estado: 'validado', corteMm: [3563, 691],
    fuentePlantilla: { fichero: 'COMBURSA (CRAWFORD).dwg' } });
  expect(lote.programas.map(p => [p.panos, p.anchoOcupadoMm])).toEqual([[3, 2040]]);
});

it.each([
  ['430127-0005', 'NB3000 NT600', [3053, 691]],
  ['430129-0001', 'NB3250 NT900', [3313, 991]],
])('habilita el cuerpo y el canalón de %s identificados en la plantilla', (codigo, descripcion, corteMm) => {
  const lote = prepararLote(fecha, [{ ...techo, CodArticle: `0K${codigo}`, descripcion }]);
  expect(lote.lineas[0]).toMatchObject({ estado: 'validado', corteMm });
  expect(lote.programas.some(p => p.tipo === 'canalon')).toBe(true);
});

it('retiene una referencia ausente de la plantilla y explica el motivo', () => {
  const lote = prepararLote(fecha, [{ ...techo, CodArticle: '0K430129-9999' }]);
  expect(lote.lineas[0].motivos.join(' ')).toMatch(/no aparece/i);
  expect(lote.programas).toEqual([]);
});

it('corta la 430127-0023 con las medidas del pedido del cliente y no con la descripción errónea de RPS', () => {
  const linea = { ...techo, CodArticle: 'H0K430127-0023', descripcion: 'LONA ENVOLVENTE C VIERTEAGUAS NT600NB3450NH3600 BL' };
  const lote = prepararLote(fecha, [linea]);
  expect(lote.lineas[0]).toMatchObject({ estado: 'validado', corteMm: [2953, 691],
    fuentePlantilla: { fichero: 'COMBURSA (CRAWFORD).dwg' } });
  expect(lote.lineas[0].avisos.join(' ')).toMatch(/CRW3 022074/);
  expect(lote.programas.some(p => p.tipo === 'canalon')).toBe(true);
});

it('corta la 420150-0126 con NB2900 de la plantilla del 27/11/2026 aunque RPS siga diciendo NB2950', () => {
  const linea = { ...techo, CodArticle: 'H0K420150-0126',
    descripcion: 'ABDECKPLANE MIT REGENRINNE NT=600 NB=2950 NH=3400 SCHWARZ' };
  const lote = prepararLote(fecha, [linea]);
  expect(lote.lineas[0]).toMatchObject({ estado: 'validado', corteMm: [9702, 666],
    fuentePlantilla: { fichero: 'COMBURSA (CRAWFORD).dwg' } });
  expect(lote.lineas[0].canalon.mitad).toBe(1530);
  expect(lote.lineas[0].avisos.join(' ')).toMatch(/ROBA012908/);
  const agujeros = calcularDesdePlantilla(linea).pieza.entidades.arcos.filter(a => a.r === 7 && a.desde === 0 && a.hasta === 360);
  expect(agujeros.length + calcularDesdePlantilla(linea).pieza.entidades.circulos.filter(c => c.r === 7).length).toBe(12);
});

// AR.26.05945 línea 6: en CRAWFORD desde el 15/12/2026, con el rótulo 730 mm sobre el paño.
it('corta la 430172-0043 de la plantilla del 15/12/2026 (9630 × 966 y canalón de 3030)', () => {
  const linea = { ...techo, CodArticle: '0K430172-0043',
    descripcion: 'CONT.CLADD. & RAIN CHAN DS6060A NW2820 NH3400 NT900 CONFIGURATION:' };
  const lote = prepararLote(fecha, [linea]);
  expect(lote.lineas[0]).toMatchObject({ estado: 'validado', corteMm: [9630, 966],
    fuentePlantilla: { fichero: 'COMBURSA (CRAWFORD).dwg' } });
  expect(lote.lineas[0].canalon.mitad).toBe(1515);
});

it('corta la 420148-0118 a NT900 (10615 × 961) como la plantilla corregida el 30/11/2026', () => {
  const linea = { ...techo, CodArticle: '0K420148-0118', descripcion: 'CLADDING NW3250 NH3680 NT900' };
  const lote = prepararLote(fecha, [linea]);
  expect(lote.lineas[0]).toMatchObject({ estado: 'validado', corteMm: [10615, 961] });
  expect(calcularDesdePlantilla(linea).fuentePlantilla.fichero).toBe('COMBURSA (CRAWFORD).dwg');
  expect(prepararLote(fecha, [{ ...linea, descripcion: 'CLADDING NW3250 NH3680 NT600' }]).lineas[0].estado).toBe('a-mano');
});

it('corta la 420148-0115 por la plantilla (guardada por la oficina el 30/11/2026)', () => {
  const linea = { ...techo, CodArticle: 'H0K420148-0115', descripcion: 'CLADDING NW3250 NH3280 NT600 CONFIGURATION:' };
  const lote = prepararLote(fecha, [linea]);
  expect(lote.lineas[0]).toMatchObject({ estado: 'validado', corteMm: [9815, 661] });
  expect(calcularDesdePlantilla(linea).fuentePlantilla.fichero).toBe('COMBURSA (CRAWFORD).dwg');
});

it('corta los abrigos bajos 420150-0109 y 0116 (NH=400 confirmada por la ficha) con su canalón', () => {
  for (const [ref, descripcion, medidas] of [
    ['H0K420150-0109', 'LONA ENVOLV. CON VIERTEA NT600 NB2200 NH400 BLACK', [3002, 666]],
    ['H0K420150-0116', 'Lona envolvente con vierteagua NT=600 NB=2300 NH=400 black PCV', [3102, 666]],
  ]) {
    const g = calcularDesdePlantilla({ ...techo, CodArticle: ref, descripcion });
    expect(g.estado, ref).toBe('generado');
    expect(g.pieza.medidasMm).toEqual(medidas);
    expect(g.canalon).toBeTruthy();
    expect(g.avisos.join(' ')).not.toMatch(/recortada/);
  }
  // Una NH recortada que la ficha no confirma sigue a mano o se recupera de la ficha, como antes.
  expect(calcularDesdePlantilla({ ...techo, CodArticle: 'H0K420150-0109', descripcion: 'NT600 NB2200 NH40' }).estado).not.toBe('error');
});

it('corta la 430127-0068 con el cuerpo y el canalón que guardó la oficina el 30/11/2026', () => {
  const linea = { ...techo, CodArticle: 'H0K430127-0068', descripcion: 'ROOF CURTAIN WITH RAIN CHANNEL DS6060P NW3750 NT600 CONFIGURATION:' };
  const g = calcularDesdePlantilla(linea);
  expect(g.estado).toBe('generado');
  expect(g.fuentePlantilla.fichero).toBe('COMBURSA (CRAWFORD).dwg');
  expect(g.pieza.medidasMm).toEqual([3803, 691]);
  expect(g.canalon).toBeTruthy();
  expect(prepararLote(fecha, [linea]).lineas[0].estado).toBe('validado');
});

// 03/12/2026: RPS corrigió la 0010 a NB=3450 (antes NB=3250, igual que la 0005); la plantilla ya la dibujaba así.
it('corta la 0010 con su propio cuerpo y canalón de la plantilla (NB 3450), no como la 0005', () => {
  const base = { ...techo, CodArticle: 'HOK430172-0005', descripcion: 'ABDECKPLANE MIT REGENRINNE NT=900 NB=3250 NH=3200' };
  const nueva = { ...base, IDOrderLine: 'b', CodArticle: 'H0K430172-0010',
    descripcion: 'ABDECKPLANE MIT REGENRINNE NT=900 NB=3450 NH=3200' };
  const lote = prepararLote(fecha, [base, nueva]);
  expect(lote.lineas[1]).toMatchObject({ estado: 'validado', codigo: '430172-0010', corteMm: [9860, 966] });
  expect(lote.lineas[0].corteMm).toEqual([9660, 966]);
  expect(calcularDesdePlantilla(nueva).fuentePlantilla.referencia).toBeUndefined();
  expect(lote.lineas[1].canalon).not.toEqual(lote.lineas[0].canalon);
  expect(prepararLote(fecha, [{ ...nueva, descripcion: 'NT=900 NB=3250 NH=3200' }]).lineas[0].estado).toBe('a-mano');
});

it('identifica paño y canalón de la 0133 y los rotula y agrupa por separado de la lona negra', () => {
  const negra = { ...techo, CodArticle: '0K420150-0090', descripcion: 'NW3450 NH3480 NT600 SCHWARZ' };
  const roja = { ...negra, IDOrderLine: 'b', CodArticle: '0K420150-0133',
    descripcion: 'CLAD W.R.C. NW3450 NH3480 NT600 RED RAL 3002 PVC CONFIGURATION:' };
  const mismoCanalon = { ...negra, IDOrderLine: 'c', CodArticle: 'H0K420150-0002', descripcion: 'NT=600 NB=3450 NH=3600' };
  const lote = prepararLote(fecha, [negra, roja, mismoCanalon], {}, undefined, { palets: { a: 1, b: 1, c: 1 } });
  expect(lote.lineas[0].estado).toBe('validado');
  expect(lote.lineas[1]).toMatchObject({ estado: 'validado', corteMm: lote.lineas[0].corteMm, canalon: { mitad: 1800 } });
  expect(lote.lineas[2].estado).toBe('validado');
  expect(firmaCanalon(lote.lineas[2].canalon)).toBe(firmaCanalon(lote.lineas[1].canalon));
  const programas = Map.groupBy(lote.programas, p => p.material);
  expect([...programas.keys()]).toEqual(['PLASTEL 8800 TE62 negra', 'PLASTEL roja']);
  const filasNegras = programas.get('PLASTEL 8800 TE62 negra').map(p => p.y);
  expect(programas.get('PLASTEL roja').every(p => !filasNegras.includes(p.y))).toBe(true);
  expect(programas.get('PLASTEL roja').every(p => p.entidades.textos.some(t => t.valor === 'PLASTEL roja'))).toBe(true);
  expect(programas.get('PLASTEL roja').find(p => p.tipo === 'canalon').referencias).toEqual([roja.CodArticle]);
  expect(lote.cortador.filter(f => f.material === 'PLASTEL roja')).toHaveLength(2);
  expect(lote.cortador.every(f => f.cuadra)).toBe(true);
  expect(maquetarLote(lote).primitivas.some(p => p.valor?.startsWith('P1 · 0K420150-0133 · PLASTEL roja'))).toBe(true);
  expect(prepararLote(fecha, [{ ...roja, descripcion: roja.descripcion + ' BLUE' }]).aMano).toBe(1);
});

it('separa 15 mm del borde las rayas de rotulador que lo tocan, como en puertas, sin acortar las marcas cortas', async () => {
  const { separarRotuladorDelBorde } = await import('./faseA.js');
  expect(separarRotuladorDelBorde(0, 300, 2000, 300, 2000, 1000)).toEqual([15, 300, 1985, 300]);
  expect(separarRotuladorDelBorde(500, 0, 500, 1000, 2000, 1000)).toEqual([500, 15, 500, 985]);
  expect(separarRotuladorDelBorde(100, 300, 1900, 300, 2000, 1000)).toEqual([100, 300, 1900, 300]);
  expect(separarRotuladorDelBorde(0, 300, 20, 300, 2000, 1000)).toEqual([15, 300, 35, 300]);
  expect(separarRotuladorDelBorde(1980, 300, 2000, 300, 2000, 1000)).toEqual([1965, 300, 1985, 300]);
  expect(separarRotuladorDelBorde(50, 0, 70, 0, 2000, 1000)).toEqual([50, 15, 70, 15]);
  expect(separarRotuladorDelBorde(500, 1000, 500, 955, 2000, 1000)).toEqual([500, 985, 500, 940]);
  expect(separarRotuladorDelBorde(16, 300, 36, 300, 2000, 1000)).toEqual([16, 300, 36, 300]);
});

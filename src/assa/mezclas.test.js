import { expect, it } from 'vitest';
import { prepararLote } from './lote.js';
import { escribirDocumentoLote, maquetarLote } from './documentoLote.js';
import { corteDelPlano, entidadesCorte } from '../flujoDwg/corteDwg.js';

const fecha = '2026-11-28';
const linea = (id, codigo, descripcion, cantidad = 1) => ({
  IDOrderLine: String(id), CodOrder: `AR.26.0500${id}`, NumLine: id, CodArticle: `H0K${codigo}`,
  of_: `023240${id}`, entregaSolicitada: fecha, descripcion, cantidad,
});
const lateral = linea(1, '420102-0021', 'NH3800 NT600');
const techo = linea(2, '430125-0012', 'NB3500 NT600');
const otroTecho = linea(3, '430127-0005', 'NB3000 NT600');
const rojo = linea(4, '420150-0133', 'NT600 NB3450 NH3480 RED RAL 3002');
const negro = linea(5, '420150-0090', 'NT600 NB3450 NH3480');
const alto = linea(6, '430129-0006', 'NT900 NB3500');
const preparar = (ls, palets = Object.fromEntries(ls.map(l => [l.IDOrderLine, 1])), sueltas = {}) =>
  prepararLote(fecha, ls, sueltas, undefined, { palets });
const cuerpos = lote => lote.programas.filter(p => p.tipo !== 'canalon');
const consumo = lote => cuerpos(lote).reduce((s, p) => s + p.largoMm * p.repeticiones, 0);

it('alinea dos referencias por el extremo común y mantiene el techo a 691', () => {
  const lote = preparar([lateral, techo]);
  const [p] = cuerpos(lote);
  expect(cuerpos(lote)).toHaveLength(1);
  expect(p).toMatchObject({ largoMm: 3610, anchoOcupadoMm: 1357, panos: 2, filas: 2, repeticiones: 1 });
  expect(p.calles.map(c => [c.largoMm, c.altoMm])).toEqual([[3610, 666], [3563, 691]]);
  expect(p.entidades.lineas.filter(l => l.capa === 'DISCO1' && l.x1 === 0 && l.x2 === 0))
    .toEqual(expect.arrayContaining([expect.objectContaining({ y1: 0, y2: 666 }),
      expect.objectContaining({ y1: 666, y2: 1357 })]));
  expect(consumo(lote)).toBeLessThan(consumo(preparar([lateral, techo], {})));
});

it('combina tres referencias reduciendo solo los techos NT600 necesarios para que quepan', () => {
  const lote = preparar([lateral, techo, otroTecho]);
  const [p] = cuerpos(lote);
  expect(cuerpos(lote)).toHaveLength(1);
  expect(p).toMatchObject({ largoMm: 3610, anchoOcupadoMm: 2037, panos: 3, filas: 3 });
  expect(p.calles.map(c => c.altoMm).sort()).toEqual([666, 680, 691]);
});

it('mantiene 691 mm cuando el techo cabe con otras dos calles', () => {
  const otroLateral = linea(7, '420102-0034', 'NH3790 NT600');
  const ps = cuerpos(preparar([lateral, otroLateral, techo]));
  expect(ps).toHaveLength(1);
  expect(ps[0]).toMatchObject({ anchoOcupadoMm: 2023, panos: 3 });
  expect(ps[0].calles.find(c => c.codigo === '430125-0012').altoMm).toBe(691);
});

it('admite exactamente 1000 mm de diferencia y conserva las pasadas que sobran', () => {
  const corta = linea(7, '420148-0115', 'CLADDING NW3250 NH3280 NT600 CONFIGURATION:', 5);
  const larga = linea(8, '420148-0105', 'LONA ENVOLVENTE NB=3450-8 NK=3680 NT=600-5 SCHWARZ');
  const ps = cuerpos(preparar([corta, larga]));
  expect(ps.map(p => [p.largoMm, p.panos, p.calles?.length])).toEqual([[9815, 3, undefined], [10815, 3, 3]]);
  expect(ps[1].calles.map(c => c.largoMm)).toEqual([10815, 9815, 9815]);
});

it.each([
  ['los palets difieren', [lateral, techo], { 1: 1, 2: 2 }],
  ['falta asignar el palet', [lateral, techo], {}],
  ['el material difiere', [rojo, negro], { 4: 1, 5: 1 }],
  ['el largo de la calle difiere más de 1000 mm', [{ ...lateral, cantidad: 2 }, techo], { 1: 1, 2: 1 }],
  ['el ancho supera el rollo incluso a 680', [alto, { ...techo, cantidad: 2 }], { 2: 1, 6: 1 }],
])('conserva las tiradas originales cuando %s', (_motivo, ls, palets) => {
  const lote = preparar(ls, palets);
  expect(lote.aMano).toBe(0);
  expect(cuerpos(lote)).toHaveLength(2);
  expect(cuerpos(lote).every(p => !p.calles)).toBe(true);
});

it('respeta la opción de colocar una referencia en sueltas', () => {
  expect(cuerpos(preparar([lateral, techo], undefined, { '430125-0012': true }))).toHaveLength(2);
});

it('conserva los unidos, rotula cada paño y cuadra con RPS en el papel del cortador', () => {
  const a = { ...lateral, cantidad: 3 };
  const b = { ...linea(7, '420102-0021', a.descripcion), cantidad: 2 };
  const c = linea(8, '420102-0034', 'NH3790 NT600', 2);
  const lote = preparar([a, b, c]);
  const p = cuerpos(lote).find(p => p.calles);
  expect(p).toMatchObject({ largoMm: 8020, anchoOcupadoMm: 1998, panos: 6, repeticiones: 1 });
  expect(p.entidades.lineas.filter(l => l.capa === 'ROTULADOR' && l.x1 === l.x2)).toEqual(
    expect.arrayContaining([expect.objectContaining({ x1: 3610, y1: 666 + 15, y2: 1332 - 15 })]));
  expect(p.entidades.textos.filter(t => t.valor === a.CodArticle)).toHaveLength(4);
  expect(p.entidades.textos.filter(t => t.valor === c.CodArticle)).toHaveLength(2);
  expect(p.calles.flatMap(c => c.reparto).map(r => [r.pedido, r.linea, r.of, r.palet, r.cantidad])).toEqual([
    [c.CodOrder, c.IDOrderLine, c.of_, 1, 2],
    [a.CodOrder, a.IDOrderLine, a.of_, 1, 2],
    [a.CodOrder, a.IDOrderLine, a.of_, 1, 1],
    [b.CodOrder, b.IDOrderLine, b.of_, 1, 1],
  ]);
  expect(lote.cortador.map(r => [r.referencia, r.unidades, r.pedidas, r.cuadra])).toEqual([
    [a.CodArticle, 5, 5, true], [c.CodArticle, 2, 2, true],
  ]);
  expect(maquetarLote(lote).primitivas.filter(p => p.tipo === 'texto').map(p => p.valor)).toEqual(
    expect.arrayContaining([expect.stringContaining('tirada mixta'), expect.stringContaining(`${a.CodArticle} · 3 UDS`)]));
  const corte = corteDelPlano(escribirDocumentoLote(lote));
  expect(corte.error).toBeNull();
  const bot = entidadesCorte(corte.entidades);
  expect(bot.lineas).toHaveLength(lote.entidades.lineas.length);
  expect(bot.textos.filter(t => t.valor === c.CodArticle)).toHaveLength(2);
  expect(bot.textos.some(t => t.valor === 'TIRADA MIXTA M1')).toBe(true);
});

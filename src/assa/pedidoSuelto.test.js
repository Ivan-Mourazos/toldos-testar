import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { crearServicioLotes, planoDelLote } from './archivos.js';
import { leerPlanoTexto, presentacionesDxf } from '../flujoDwg/planoDxf.js';
import { corteDelPlano } from '../flujoDwg/corteDwg.js';

const carpeta = path.resolve('tmp/assa-suelto-tests');
const leer = vi.fn(async () => []);
const servicio = crearServicioLotes({ carpeta, leer, oda: { disponible: true, convertir: async b => b } });
const linea = { id: 'a', referencia: 'H0K420150-0090', cantidad: 22, of: '0234810',
  descripcion: 'ABDECKPLANE MIT REGENRINNE NT600NB3450NH3480 SCHWA' };
const input = { pedido: 'AR.26.06013', savedBy: 'IVÁN', manuales: [linea], palets: { 'manual-a': 1 } };
afterEach(async () => {
  vi.useRealTimers();
  leer.mockClear();
  await fs.rm(carpeta, { recursive: true, force: true });
});

it('normaliza el AR y rechaza rutas, números incompletos y peticiones ambiguas sin consultar RPS', async () => {
  for (const pedido of ['AR2606013', input.pedido, 'ar 26 06013']) {
    expect((await servicio.vista({ pedido })).nombre).toBe('AR2606013');
  }
  for (const datos of [{}, { ...input, fecha: '2026-01-01' }, ...['../AR2606013', 'AR260601', 'AR26060130', '', null, ['AR2606013']].map(pedido => ({ pedido }))]) {
    await expect(servicio.vista(datos)).rejects.toMatchObject({ statusCode: 409 });
  }
  expect(leer).not.toHaveBeenCalled();
});

it('6013 cuadra en el papel y solo imprime confección y corte en una hoja', async () => {
  const l = await servicio.vista(input);
  expect(l.lineas[0]).toMatchObject({ CodOrder: input.pedido, NumLine: 1, palet: 1 });
  expect(l.avisos).toEqual([]);
  expect(l.cortador).toHaveLength(2);
  expect(l.cortador).toEqual(expect.arrayContaining([
    expect.objectContaining({ referencia: linea.referencia, unidades: 22, cuadra: true, como: ['x7 de 3 paños', 'x1 de 1 paño'] }),
    expect.objectContaining({ referencia: 'CANALÓN 361', unidades: 22, cuadra: true,
      como: ['x1 pila de 8 enteros + 14 mitades', 'x1 pila de 4 enteros + 6 mitades'] }),
  ]));
  const src = planoDelLote(l), plano = leerPlanoTexto(src), hojas = presentacionesDxf(src);
  expect(hojas.map(h => h.nombre)).toEqual(['AR2606013']);
  expect(plano.ventanas).toMatchObject([
    { centro: [148.5, 153.4], ancho: 281.1, alto: 96.9 },
    { centro: [148.5, 55.1], ancho: 281.1, alto: 62.1 },
  ]);
  const inferior = plano.ventanas.find(v => v.centro[1] === 55.1);
  // Como la hoja que dejó Iván (8,75): el corte a todo el ancho, encima del cajetín.
  expect(inferior.escala).toBeGreaterThan(8.7);
  const textos = plano.modelo.filter(p => p.tipo === 'texto').map(p => p.valor);
  const impresos = hojas[0].primitivas.filter(p => p.tipo === 'texto').map(p => p.valor);
  expect(impresos).toEqual(expect.arrayContaining([input.pedido, linea.of, 'x7', 'H0K420150-0090 · 22 UDS · OF 0234810']));
  expect(impresos).not.toContain('PAPEL DEL CORTADOR');
  expect(impresos).not.toContain('AR2606013');
  expect(textos).toContain('PAPEL DEL CORTADOR');
  expect(plano.modelo.find(p => p.valor === 'x7').punto).toEqual([3.4, 4.918]);
  expect(textos).toContain('H0K420150-0090 · 22 UDS · OF 0234810');
  expect(textos.some(t => t.startsWith('L1   H0K420150'))).toBe(true);
  expect(textos.some(t => /PALET|^1$|AR2606013 · 1\/1|LOTE/i.test(t))).toBe(false);
  expect(corteDelPlano(src).error).toBeNull();
  expect(leer).not.toHaveBeenCalled();
});

it('separa hojas cada tres líneas y conserva los dos palets y las OF sin repetir', async () => {
  const manuales = ['1', '2', '3', '4'].map(id => ({ ...linea, id, of: id === '4' ? '123' : linea.of }));
  const palets = Object.fromEntries(manuales.map(m => ['manual-' + m.id, m.id === '1' ? 1 : 2]));
  const l = await servicio.vista({ ...input, manuales, palets });
  expect(l.lineas.map(m => m.NumLine)).toEqual([1, 2, 3, 4]);
  const src = planoDelLote(l);
  expect(presentacionesDxf(src).map(h => h.nombre)).toEqual(['AR2606013', 'AR2606013 - 2']);
  for (const t of ['PALET 1', 'PALET 2', '0234810 / 123']) expect(src).toContain(t);
});

it('sin OF deja una raya y bloquea solo el mismo pedido aunque se escriba distinto', async () => {
  const l = await servicio.vista({ ...input, manuales: [{ ...linea, of: '' }] });
  const src = planoDelLote(l);
  expect(src).not.toContain('VARIAS');
  expect(presentacionesDxf(src)[0].primitivas.some(p => p.valor === '—')).toBe(true);
  const apertura = servicio.abrir(input);
  await expect(servicio.abrir({ ...input, pedido: 'ar 26 06013' })).rejects.toThrow(/pedido está ocupado/);
  await apertura;
});

it('abre, confirma y manda en días distintos sin RPS ni colisiones con otro pedido o entrega', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2027, 0, 1));
  const lote = { manuales: input.manuales, palets: input.palets, savedBy: input.savedBy, fecha: '2026-12-22', sinRps: true };
  await Promise.all([input, lote, { ...input, pedido: 'AR2606014' }].map(servicio.abrir));
  vi.setSystemTime(new Date(2027, 0, 2));
  const registro = path.join(carpeta, 'COMBURSA/2026/Registro');
  expect(await fs.readdir(registro)).toEqual(expect.arrayContaining(['AR2606013.json', 'AR2606014.json', '2026-12-22.json']));
  expect(await fs.readFile(path.join(registro, '../Borradores/AR2606013.dwg'), 'utf8')).toMatch(/\n01\/01\/27\r?\n/);
  expect(await fs.readFile(path.join(registro, '../Borradores/AR2606013.dwg'), 'utf8')).toMatch(/\nIVÁN\r?\n/);
  await servicio.confirmar(input);
  expect(await fs.readdir(path.join(registro, 'Confirmaciones'))).toContain('AR2606013.json');
  await servicio.confirmar(lote);
  vi.setSystemTime(new Date(2027, 0, 3));
  expect((await servicio.mandar(input)).ruta).toBe(path.join(carpeta, 'COMBURSA/2026/DXF/AR2606013.dxf'));
  expect((await servicio.mandar(lote)).ruta).toContain('LOTE 22-12');
  expect(leer).not.toHaveBeenCalled();
});

import { existsSync } from 'node:fs';
import { convertirCorte } from '../corteMaquina.js';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { dxfACmt } from '../cmt/index.ts';
import { COLOR_OPCIONES, colorOpcionesDxf, esAvisoOpcion, rotularOpciones } from './opcionesRestos.ts';
import { entidadesCorte } from '../flujoDwg/corteDwg.js';
import { escribirDxf2004 } from '../domain/corteLona/dxfCorte.js';
import { auditarDxf } from '../domain/corteLona/auditoriaPlano.js';
import { numero, registrosDxf, valor } from '../domain/corteLona/dxfTestHelpers.js';
import { corteDelPlano } from '../flujoDwg/corteDwg.js';
import { presentacionesDxf, svgPrimitivas } from '../flujoDwg/planoDxf.js';
import { lineasLonaPuertas } from '../stockLona.js';
import { pedidoDe, puerta4638 } from './__fixtures__/ejemplos.ts';
import { pedido6017 } from './__fixtures__/pedido6017.ts';
import { generarCortePuertas } from './corte.ts';
import { textoMlPuerta } from './metrosPorOf.ts';
import { escribirPlanoPuertas } from './plano.ts';

const pedido = pedido6017();
const calculado = generarCortePuertas(pedido);
const cabecera = { cliente: 'PORTANOVA', tecnico: '', revisor: '', fecha: '2026-12-15' };
const plano = escribirPlanoPuertas({ pedido, calculado, cabecera });
const avisos = ['OPCIÓN 1 · TODO EN EL ROLLO', 'OPCIÓN 2 · CON RESTOS', 'CORTAR SOLO UNA DE LAS DOS OPCIONES'];

describe('AR2606017 · dos formas de cortar la misma lona', () => {
  it('mantiene todas las piezas en el principal y deja A2 y tres entradas aparte solo en la alternativa', () => {
    const azules = calculado.cortes.filter(c => c.material === 'LAC900 AZUL 5002');
    expect(azules.map(c => [c.opcion, c.largo])).toEqual([['principal', 3020], ['con-restos', 1762.5]]);
    const [todo, restos] = azules;
    expect(todo.colocadas.some(t => t.aparte)).toBe(false);
    expect(restos.colocadas.filter(t => t.aparte).map(t => t.pieza.clase)).toEqual(['entrada', 'entrada', 'entrada', 'pano']);
    expect(restos.largoRestos).toBe(2000);
    expect(todo.colocadas.map(t => t.pieza.id).sort()).toEqual(restos.colocadas.map(t => t.pieza.id).sort());
    // Las dos dicen solo que son opciones y sus ML de rollo, sin «ahorra» ni el resto (Iván, 16/12/2026).
    const avisos = (c: typeof todo) => c.entidades.textos.filter(t => t.color === COLOR_OPCIONES).map(t => t.valor);
    expect(avisos(todo)).toEqual(['CORTAR SOLO UNA DE LAS DOS OPCIONES', 'OPCIÓN 1 · TODO EN EL ROLLO', '3,02 ML DE ROLLO']);
    expect(avisos(restos)).toEqual(['CORTAR SOLO UNA DE LAS DOS OPCIONES', 'OPCIÓN 2 · CON RESTOS', '1,76 ML DE ROLLO']);
  });
  it('solo imputa los 3,02 ML de la principal al cajetín y al stock', () => {
    expect(textoMlPuerta(calculado.cortes, pedido.elementos[0])).toBe('3,02 ML');
    const conStock = generarCortePuertas(pedido, { ofStockSacos: '0230811' });
    expect(textoMlPuerta(conStock.cortes, pedido.elementos[0])).toBe('3,02 ML');
    expect(plano).toContain('3,02 ML');
    expect(lineasLonaPuertas(calculado).filter(l => l.descripcion?.includes('AZUL')).map(l => l.ml)).toEqual([3.02]);
  });
  it('señala ambas opciones y la exclusión en el plano, el corte extraído y el DXF directo', () => {
    expect(corteDelPlano(plano).error).toBeNull();
    const bot = colorOpcionesDxf(escribirDxf2004(entidadesCorte(corteDelPlano(plano).entidades)));
    for (const dxf of [plano, calculado.archivo!.dxf, bot]) {
      const textos = registrosDxf(dxf).filter(r => ['TEXT', 'MTEXT'].includes(r.tipo) && !numero(r, 67) && valor(r, 8) === 'texto');
      for (const aviso of avisos) expect(textos.some(r => valor(r, 1)?.includes(aviso) && numero(r, 62) === 23)).toBe(true);
    }
    for (const ofStockSacos of ['', '0230811']) {
      const dxf = escribirPlanoPuertas({ pedido, ofStockSacos, cabecera });
      const [revision] = auditarDxf(dxf).hojas;
      expect(revision.solapes).toEqual([]);
      expect(revision.recortes).toEqual([]);
    }
    const hoja = presentacionesDxf(plano)[0];
    for (const aviso of avisos) expect(hoja.primitivas.some((t: { valor?: string; color?: number }) => t.valor?.includes(aviso) && t.color === 23)).toBe(true);
    expect(svgPrimitivas(hoja.primitivas)).toContain('#a8481c');
  });
  it('el color del texto no cambia las herramientas ni las trayectorias del CMT', () => {
    const dxf = calculado.archivo!.dxf;
    const sinColor = dxf.replace(/ 62\r\n23\r\n/g, '');
    expect(sinColor).not.toBe(dxf);
    const cmt = (s: string) => dxfACmt(s, { sinTextos: true });
    expect(cmt(dxf).dudas).toEqual([]);
    expect(cmt(dxf).objetos).toEqual(cmt(sinColor).objetos);
  });
  const arial = process.env.CMT_ARIAL_PATH ?? 'C:/Windows/Fonts/arial.ttf';
  it.skipIf(!existsSync(arial))('con los textos y la conversión real de máquina, el CMT es idéntico byte a byte', async () => {
    const bot = colorOpcionesDxf(escribirDxf2004(entidadesCorte(corteDelPlano(plano).entidades)));
    for (const dxf of [calculado.archivo!.dxf, bot]) {
      const convertir = (texto: string) => convertirCorte(Buffer.from(texto, 'latin1'));
      const cmt = await convertir(dxf);
      expect(cmt.length).toBeGreaterThan(0);
      expect(cmt.equals(await convertir(dxf.replace(/ 62\r\n23\r\n/g, '')))).toBe(true);
    }
  });
  it('sin piezas apartadas conserva el corte previo de AR2604638', () => {
    const { cortes } = generarCortePuertas(pedidoDe('AR2604638', puerta4638()), { ofStockSacos: '0230811' });
    expect(createHash('sha256').update(JSON.stringify(cortes)).digest('hex')).toBe('17327e4178fc45b719fa696c68c8312a4792e25031f592013bf71099006a2d52');
  });
});

it('admite otros títulos de opción y conserva su color en el DXF', () => {
  const [a, b] = [0, 1].map(() => ({ ...calculado.cortes[0], entidades: { lineas: [], textos: [], arcos: [], circulos: [] } }));
  const titulos = ['OPCIÓN 1 · MENOS LONA', 'OPCIÓN 2 · PAÑOS AL LADO CORTO'] as const;
  rotularOpciones(a, b, titulos);
  for (const [i, corte] of [a, b].entries()) {
    expect(esAvisoOpcion(titulos[i])).toBe(true);
    const textos = registrosDxf(colorOpcionesDxf(escribirDxf2004(corte.entidades)));
    expect(textos.some(r => valor(r, 1) === titulos[i] && numero(r, 62) === COLOR_OPCIONES)).toBe(true);
  }
});

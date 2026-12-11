import { describe, expect, it } from 'vitest';
import { calculateOrder } from '../rules.js';
import { generarCorteLona } from './index.js';
import { archivoCorte } from './opcionesArchivo.js';
import { pedido5652 } from './fixtures/pedido5652.js';
import { auditarDxf } from './auditoriaPlano.js';
import { pedidoFaldon } from './fixtures/pedidoFaldon.js';
import { corteDelPlano, entidadesBot } from '../../flujoDwg/corteDwg.js';
import { cortesDelDxf } from '../../cadPaginas/cortesDxf.ts';

describe('plano de faldones', () => {
  it('AR2605652 dibuja el terminado con escalón y acota la ventana en las dos hojas legibles', () => {
    const { plano: [{ dxf, geometria }] } = generarCorteLona(pedido5652(), { ofStockSacos: '0230811' });
    expect(geometria.hojas.map(h => [h.nombre, h.cajetin.OF])).toEqual([['FALDÓN A', '0234183'], ['FALDÓN B', '0234183']]);
    const cuerpos = geometria.polilineas.filter(p => p.capa === 'referencias' && p.puntos.length > 4);
    expect(cuerpos).toHaveLength(2);
    expect(geometria.cotas.map(c => c.valor.toFixed(1))).toEqual(expect.arrayContaining(['28.0', '18.0', '88.0', '60.0']));
    expect(geometria.corte.textos.filter(t => t.valor === 'ACR NEGRO')).toHaveLength(1);
    expect(geometria.corte.textos.map(t => t.valor)).toContain('CRISTAL · ROLLO 137');
    expect(geometria.corte.cotas.map(c => c.valor.toFixed(1))).toEqual(expect.arrayContaining([
      '136.0', '108.0', '92.0', '139.2', '249.0', '255.6', '130.0', '64.0'
    ]));
    for (const hoja of auditarDxf(dxf, { capasTextosExcluidas: ['ROTULADOR'] }).hojas) {
      expect([...hoja.solapes, ...hoja.cruces, ...hoja.recortes, ...hoja.encimaCajetin]).toEqual([]);
    }
  });

  it('indica las tiras solo en los remates del plano', () => {
    const pedido = pedidoFaldon();
    pedido.awnings[0].faldon.remates.abajo = { tipo: 'BN_TIRA', tiraConOreja: true };
    pedido.awnings[0].faldon.remates.izquierda = { tipo: 'BN_TIRA' };
    const r = generarCorteLona(pedido, { ofStockSacos: '0230811' });
    expect(r.plano[0].dxf).toContain('B.N.(4) + TIRA DE LLAOS');
    expect(r.plano[0].dxf).toContain('B.N.(4) + TIRA CON OREJA');
    expect(r.cortes.conSacos[0].piezas[0].piezas.map(p => p.nombre)).toEqual(['B']);
  });

  it('reserva y corta el cristal de 137 cuando lo indica la ficha', () => {
    const pedido = pedidoFaldon();
    pedido.awnings[0].faldon.ventana = { alto: 134, abajo: 60, rolloCristal: 137 };
    const r = generarCorteLona(pedido, { ofStockSacos: '0230811' });
    const cristal = r.cortes.conSacos.find(c => c.codigoTela === 'CRISTATP137650');
    expect(cristal.anchoRollo).toBe(1370);
    expect(cristal.piezas[0].piezas.map(p => [p.largo, p.alto])).toEqual([[1380, 1370], [1380, 1370], [1380, 310]]);
    expect(r.plano[0].cristales).toEqual(['CRISTATP137650']);
    expect(calculateOrder(pedido).ofs[0].materials).toContainEqual(
      expect.objectContaining({ code: 'CRISTATP137650', quantity: 4.5 }));
  });

  it('lleva el fleje y las curvas del tubo al plano y al DXF del pedido de PVC', () => {
    const pedido = pedidoFaldon();
    pedido.fabric = 'STPLUSMA13P300';
    pedido.awnings = [{ ...pedido.awnings[0], model: 'FALDON LATERAL',
      faldon: { tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: 260, separacion: 0, alturaAtras: 385,
        alturaDelante: 257, remates: { pared: { tipo: 'ET_FLEJE' } } } }];
    const resultado = generarCorteLona(pedido, { ofStockSacos: '0230811' });
    const [{ dxf, geometria }] = resultado.plano;
    expect(dxf).toContain('E.T. FALDÓN + FLEJE');
    expect(geometria.cotas.map(c => c.valor)).toEqual(expect.arrayContaining([19, 372]));
    const archivo = archivoCorte(resultado.cortes, 'AR2603626');
    expect(archivo.dibujo.circulos).toEqual([expect.objectContaining({ capa: 'ROTULADOR', r: 40 })]);
    expect(archivo.dibujo.arcos).toEqual([expect.objectContaining({ capa: 'DISCO1', r: 100 })]);
    expect(archivo.dibujo.textos.map(t => t.valor)).toContain('B FLEJE PARED');
  });
  it('un encuentro a mano tiene plano y queda fuera del DXF de máquina', () => {
    const pedido = pedidoFaldon();
    pedido.awnings = [{ ...pedido.awnings[0], model: 'FALDON LATERAL',
      faldon: { tipo: 'LATERAL', mano: 'MFD', medidaDesdePared: 272, alturaAtras: 295, alturaDelante: 206,
        encuentroTubo: 'MANUAL' } }];
    const resultado = generarCorteLona(pedido, { ofStockSacos: '0230811' });
    expect(resultado.cortes.conSacos).toHaveLength(0);
    expect(resultado.avisos.join(' ')).toMatch(/encuentro con el tubo.*a mano/i);
    expect(resultado.plano[0].geometria.hojas.map(h => h.nombre)).toEqual(['FALDÓN B']);
    expect(resultado.plano[0].dxf).toContain('ENCUENTRO CON EL TUBO A MANO');
  });
  it('rótulos y cotas del frontal AR2602384 B', () => {
    const r = generarCorteLona(pedidoFaldon(), { ofStockSacos: '0230811' });
    const [{ dxf, geometria }] = r.plano;
    for (const rotulo of ['E.T. FALDÓN', 'B.N.(4)', 'B.N.(1) + VELCRO SUAVE REVÉS', 'E.T. FALDÓN + B.N.(4)', 'FALDÓN B · FRONTAL']) {
      expect(dxf.includes(rotulo), rotulo).toBe(true);
    }
    expect(geometria.cotas.map(c => c.valor)).toEqual(expect.arrayContaining([337, 204, 342, 214, 20, 70, 109]));
    expect(geometria.hojas.map(h => h.nombre)).toEqual(['FALDÓN B']);
    expect(geometria.polilineas).toContainEqual(expect.objectContaining({ capa: 'referencias', tipoLinea: 'JIS_02_1.0' }));
    expect(dxf.includes('TRANSPARENTE 650 MI')).toBe(true);
    const corte = corteDelPlano(dxf);
    expect(corte.error).toBeNull();
    expect(entidadesBot(corte.entidades).lineas.filter(l => l.capa === 'ROTULADOR')).toHaveLength(12);
    const vista = cortesDelDxf(dxf).flatMap(c => c.vista).filter(e => e.tipo === 'linea');
    expect(vista.filter(e => e.capa === 'ROTULADOR')).toHaveLength(12);
    expect(vista.filter(e => e.capa === 'DISCO1')).toHaveLength(4);
    for (const medida of ['337', '204', '342', '214']) expect(dxf.includes(medida), medida).toBe(true);
  });
});

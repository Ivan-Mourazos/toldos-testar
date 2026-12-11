import { describe, expect, it } from 'vitest';
import { pedidoDe } from './__fixtures__/ejemplos.ts';
import { geometriaAlzado } from './alzado.ts';
import { calcularPuerta } from './calcular.ts';
import { generarCortePuertas } from './corte.ts';
import { nuevaPuertaDeCliente } from './nuevaPuertaCliente.ts';
import { escribirPlanoPuertas } from './plano.ts';
import { leerPedidoPuertas } from './pedido.ts';
import { dibujarAlzadoTaller } from './planoTaller.ts';
import { admiteSoloSaco } from './soloSaco.ts';
import type { Puerta } from './tipos.ts';

// Iván, 11/12/2026 (AR2605880): saco de abajo suelto de 140 (se hace de 150, rematado 15) para un frente de 2810 mm.
const saco = (tipo: 'enrollable' | 'apilable' | 'autorreparable', util: number): Puerta => {
  const p = nuevaPuertaDeCliente('portanova', tipo);
  return { ...p, soloSaco: true, frente: 281, alto: 0, of: '0234557', confirmada: true, materialSaco: 'LAC900 NEGRO',
    enrollable: { ...p.enrollable, saco: util }, apilable: { ...p.apilable, saco: util }, autorreparable: { ...p.autorreparable, saco: util } };
};
const cabecera = { cliente: '2006 PORTANOVA, S.L.', tecnico: 'IVÁN', revisor: '', fecha: '2026-12-11' };

describe('Saco de abajo solo, sin la puerta (Iván, 11/12/2026)', () => {
  it('enrollable de 140: rematado 15, corte 34 y solo piezas de saco, sin avisos de la puerta', () => {
    const r = calcularPuerta(saco('enrollable', 140));
    expect(r.piezas.map(x => [x.clase, x.ancho, x.alto])).toEqual([['saco', 287.5, 34]]);
    expect(r.alternativasSaco?.partido.map(x => x.ancho)).toEqual([144.75, 144.75]);
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
  });

  it.each([['apilable', 80, 26], ['autorreparable', 120, 30]] as const)('%s de %s: el corte del saco de su modelo (%s)', (tipo, util, corte) => {
    const cortes = generarCortePuertas(pedidoDe('AR2605880', saco(tipo, util))).cortes;
    expect(cortes.length).toBeGreaterThan(0);
    for (const c of cortes) {
      expect(c.colocadas.every(t => t.pieza.clase === 'saco')).toBe(true);
      expect(c.colocadas.every(t => t.pieza.alto === corte)).toBe(true);
    }
  });

  it('el plano solo lleva el saco, con su lona en el cajetín y la hoja SACO A', () => {
    const p = saco('enrollable', 140);
    const l = dibujarAlzadoTaller(p, 'A').lienzo;
    expect(l.lineas.some(a => a.capa === 'DISCO1')).toBe(false);
    expect(l.textos.map(t => t.valor)).toContain('SACO DE 140');
    expect(l.textos.some(t => /CACHOS|CERRAR E\.?T|REVÉS$/.test(t.valor))).toBe(false);
    const dxf = escribirPlanoPuertas({ pedido: pedidoDe('AR2605880', p), cabecera });
    expect(dxf).toContain('SACO A');
    expect(dxf).toContain('SACO DE PUERTA');
    expect(dxf).not.toContain('PUERTA DE LONA');
    expect(dxf).not.toContain('TRANSP.');
  });

  it('la vista de la pantalla enseña solo la pieza del saco', () => {
    const p = saco('enrollable', 140);
    const g = geometriaAlzado(p, calcularPuerta(p));
    expect(g.formas.some(f => f.tipo === 'poligono' && f.clase === 'puerta-saco-pieza')).toBe(true);
    expect(g.formas.some(f => 'clase' in f && f.clase === 'puerta-lona')).toBe(false);
  });

  it('solo para el motor de Portanova y las generales; se guarda como casilla', () => {
    expect(admiteSoloSaco(saco('enrollable', 140))).toBe(true);
    expect(admiteSoloSaco({ ...saco('enrollable', 140), modelo: 'SYSTEMDOCK' })).toBe(false);
    expect(leerPedidoPuertas(pedidoDe('AR2605880', saco('enrollable', 140))).elementos[0].input.soloSaco).toBe(true);
    expect(() => leerPedidoPuertas(pedidoDe('AR2605880', { ...saco('enrollable', 140), soloSaco: 'si' as unknown as boolean }))).toThrow();
  });

  it('amarillo con franjas negras: se corta de LAC900 amarillo y el plano dice AMARILLO/NEGRO', () => {
    const p = { ...saco('enrollable', 140), materialSaco: 'LAC900 AMARILLO', sacoDiagonalesAmarillas: true };
    const cortes = generarCortePuertas(pedidoDe('AR2605880', p)).cortes;
    expect(new Set(cortes.map(c => c.material))).toEqual(new Set(['LAC900 AMARILLO']));
    expect(dibujarAlzadoTaller(p, 'A').lienzo.textos.map(t => t.valor)).toContain('SACO 900 GR AMARILLO/NEGRO');
    const dxf = escribirPlanoPuertas({ pedido: pedidoDe('AR2605880', p), cabecera });
    expect(dxf).toContain('LAC 900 AMARILLO/NEGRO');
    expect(dxf).toContain('LAC900 AMARILLO/NEGRO');
  });
});

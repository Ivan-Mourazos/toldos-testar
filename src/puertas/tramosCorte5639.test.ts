import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { corteDelPlano, entidadesBot } from '../flujoDwg/corteDwg.js';
import { presentacionesDxf } from '../flujoDwg/planoDxf.js';
import { nuevaPuerta } from './calcular.ts';
import { escribirPlanoPuertas } from './plano.ts';
import type { PedidoPuertas } from './tipos.ts';

// AR2605639: un solo rollo completo y los restos en su propia ventana, en todas las hojas.
const puerta = (frente: number, alto: number, of: string, cantidad: number, T: number) => {
  const p = nuevaPuerta('PUERTAENR');
  return { ...p, frente, alto, of, cantidad, confirmada: true, ventanasConfirmadas: true, material: 'LAC900', color: 'GRIS 7038',
    enrollable: { ...p.enrollable, T, D: 60, margen: 6, saco: 80, sacoPartido: true },
    entradas: [60, 131, 191].map(altura => ({ altura, diametro: 30 as const, largo: frente, alto: 8, huecos: [] })) };
};

describe('corte completo en la presentación', () => {
  it('AR2605639: repite el rollo entero y los restos a la misma escala', () => {
    const pedido = { orderCode: 'AR2605639', elementos: [
      { id: 'A', input: puerta(312, 345, '0234164', 1, 154) },
      { id: 'B', input: puerta(322, 345, '0234165', 2, 154) },
      { id: 'C', input: puerta(312, 360, '0234166', 2, 169) },
    ] } as unknown as PedidoPuertas;
    const dxf = escribirPlanoPuertas({ pedido, ofStockSacos: '0230811', cabecera: { cliente: 'PORTANOVA', tecnico: 'IVÁN', revisor: '', fecha: '2026-11-20' } });
    const corte = corteDelPlano(dxf);
    expect(corte.error).toBeNull();
    expect(corte.huella).toBe('5016e4b0dde60d6ccd001f756e156595021be27ebda47c622d9683ff0edef6b2');
    expect(createHash('sha256').update(JSON.stringify(entidadesBot(corte.entidades))).digest('hex'))
      .toBe('5947a5ab7c722c951d853dc9b235b5cd763c434c4d7bc54e6565a17a9a0535c7');
    const hojas = presentacionesDxf(dxf);
    expect(hojas).toHaveLength(3);
    type Vista = { id: number; modelo: number[]; escala: number; zona: { x0: number; x1: number } };
    for (const hoja of hojas) {
      const primitivas: Array<{ recorte?: Vista }> = hoja.primitivas;
      const ventanas = [...new Map(primitivas.flatMap(p => p.recorte ? [[p.recorte.id, p.recorte] as const] : [])).values()]
        .filter(v => v.modelo[0] > corte.recuadro!.x0).sort((a, b) => a.modelo[0] - b.modelo[0]);
      // Desde el 02/12 (A2 bajo a restos y saco con sus dos opciones) este pedido ya no lleva trozo de restos aparte: el
      // rollo va entero en una ventana. Si hay restos, en la suya, a la misma escala y a la derecha del rollo.
      const [rollo, restos] = ventanas;
      expect(ventanas.length).toBeGreaterThanOrEqual(1);
      expect(ventanas.length).toBeLessThanOrEqual(2);
      expect(rollo.zona.x1 - rollo.zona.x0).toBeGreaterThan(16);
      if (restos) {
        expect(restos.escala).toBeCloseTo(rollo.escala, 5);
        expect(restos.zona.x0).toBeGreaterThan(rollo.zona.x1);
      }
    }
  });
});

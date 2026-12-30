import { describe, expect, it } from 'vitest';
import { cortePedido } from './pedido.ts';
import { comprobarPedido, linea } from './pedidoTestHelpers.ts';

const PEDIDOS: Parameters<typeof comprobarPedido>[0][] = [
  { pedido: 'AR2606156', lineas: [linea('CAC45CM45CM', 1, 'reforzado'), linea('CAC45CM50CM', 8, 'reforzado'), linea('BN30CM100CM', 1, 'reforzado'), linea('BR260X40:55CM', 1, 'reforzado')] },
  { pedido: 'AR2606170', lineas: [linea('CAC30CM50CM', 15, 'normal')] },
  // Ya fabricados.
  { pedido: 'AR2601451', oficina: [7.067, 6.151], lineas: [linea('BR250X40:45CM', 7, 'reforzado'), linea('BN30CM120CM', 2, 'reforzado'), linea('BR255X40:50CM', 1, 'reforzado'),
    linea('CAC30CM50CM', 1, 'reforzado'), linea('BR270X40:55CM', 1, 'reforzado'), linea('CAC45CM70CM', 1, 'reforzado')] },
  { pedido: 'AR2502313', oficina: [9.835, 8.192], lineas: [linea('BR260X30:55CM', 12, 'normal', 'NARANJA'), linea('BR270X35:55CM', 4, 'normal', 'NARANJA'), linea('BN20CM100CM', 2, 'normal', 'NARANJA')] },
];
PEDIDOS.forEach(comprobarPedido);

describe('corte de un pedido de bolsas', () => {
  it('separa el PVC por color y junta la cordura', () => {
    const c = cortePedido([linea('CAC30CM50CM', 1, 'normal', 'AZUL 941'), linea('CAC30CM50CM', 1, 'normal', 'amarillo')]);
    expect(c.rollos.map(r => r.titulo)).toEqual(['PVC 900 GR AZUL 941', 'PVC 900 GR AMARILLO', 'CORDURA']);
    expect(c.rollos[2].puestas).toHaveLength(2);
  });
  it('cada cordura sale entera, sin que el orillo le quite nada', () => {
    const c = cortePedido([linea('BR250X40:45CM', 7, 'normal')]).rollos[1], ys = c.entidades.lineas.flatMap(l => [l.y1, l.y2]);
    for (const p of c.puestas) expect(p.y + p.h).toBeLessThanOrEqual(1600);
    expect(Math.max(...ys)).toBeLessThanOrEqual(1600);
  });
  it('da siempre el mismo corte', () => {
    const l = [linea('CAC30CM50CM', 3, 'normal'), linea('BR260X40:55CM', 1, 'normal')];
    expect(cortePedido(l).dxf).toBe(cortePedido(l).dxf);
  });
  it('avisa de lo que falta por confirmar', () => {
    expect(cortePedido([linea('BR250X30:45CM', 1, 'normal')]).avisos.join()).toContain('cinta larga');
  });
  it('no admite una cantidad que no es un número de bolsas', () => {
    expect(() => cortePedido([linea('CAC30CM50CM', 0, 'normal')])).toThrow('CAC30H50');
  });
});

import type { PedidoPuertas } from '../tipos.ts';
import { base } from './ejemplos.ts';

// Medidas del AR2605997 (22/12/2026): quince enrollables de Portanova en la misma lona, más de 100 m de corte.
export function pedido5997(): PedidoPuertas {
  const puertas: Array<[cantidad: number, frente: number, alto: number, margen: number]> =
    [[5, 322, 510, 11], [1, 522, 510, 11], [1, 312, 435, 6], [5, 422, 510, 11], [1, 422, 435, 11], [2, 312, 360, 6]];
  return { schemaVersion: 1, kind: 'puertas', orderCode: 'AR2605997', elementos: puertas.map(([cantidad, frente, alto, margen], i) => {
    const p = base('PUERTAENR', frente, alto);
    return { id: `p${i + 1}`, input: {
      ...p, cantidad, of: `023478${i}`, color: 'GRIS 9006', clientePuertas: 'portanova', tipoPuerta: 'enrollable',
      materialCristal: 'TRANSP. 1000MI', materialSaco: 'LAC900 NEGRO',
      enrollable: { T: alto - 191, D: 60, margen, empates: [], saco: 80 },
      entradas: [60, 131, 191, 241, 301].slice(0, alto === 510 ? 5 : alto === 435 ? 4 : 3)
        .map(altura => ({ altura, diametro: 30 as const, largo: frente, alto: 8, huecos: [] })),
    } };
  }) };
}

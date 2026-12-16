import { base, pedidoDe } from './ejemplos.ts';

// Datos de corte del pedido guardado, sin cabecera, autores ni rutas del taller.
export function pedido6017() {
  const p = base('PUERTAENR', 200, 360);
  return pedidoDe('AR2606017', {
    ...p, of: '0234840', clientePuertas: 'portanova', tipoPuerta: 'enrollable',
    materialCristal: 'TRANSP. 1000MI', materialSaco: 'LAC900 NEGRO',
    enrollable: { T: 169, D: 60, margen: 6, empates: [], saco: 80 },
    entradas: [60, 131, 191].map(altura => ({ altura, diametro: 30, largo: 200, alto: 8, huecos: [] })),
  });
}

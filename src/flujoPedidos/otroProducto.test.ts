import { expect, it, vi } from 'vitest';
import { crearComprobadorProducto } from './otroProducto.ts';

const productos = ['toldos', 'remolques', 'puertas', 'piscinas', 'bolsas'] as const;
it.each(productos)('un pedido de %s bloquea el mismo número en los demás productos', async guardado => {
  const comprobar = crearComprobadorProducto({
    toldos: async () => guardado === 'toldos', remolques: async () => guardado === 'remolques',
    puertas: async () => guardado === 'puertas', piscinas: async () => guardado === 'piscinas',
    bolsas: async () => guardado === 'bolsas',
  });
  for (const destino of productos) {
    expect(await comprobar(destino, 'AR2605269')).toBe(destino === guardado ? null : guardado);
  }
});

it('con piscinas en pausa conserva el orden de consulta de los otros tres almacenes', async () => {
  const consultas: string[] = [];
  const mirar = (tipo: string) => vi.fn(async () => { consultas.push(tipo); return false; });
  const comprobar = crearComprobadorProducto({ toldos: mirar('toldos'), remolques: mirar('remolques'), puertas: mirar('puertas') });
  for (const destino of ['toldos', 'remolques', 'puertas'] as const) {
    expect(await comprobar(destino, 'AR2605269')).toBeNull();
  }
  expect(consultas).toEqual(['remolques', 'puertas', 'puertas', 'toldos', 'toldos', 'remolques']);
});

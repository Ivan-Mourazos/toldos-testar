import { expect, it, vi } from 'vitest';
import type { PedidoFlujo, ProductoFlujo, CorteFlujo } from './producto.ts';
import { crearServicioPedidos } from './servicio.ts';

type Pedido = PedidoFlujo<'muestras', { of: string }>;
const pedido = { schemaVersion: 1, kind: 'muestras', orderCode: 'AR2605134',
  elementos: [{ id: '1', input: { of: '0290002' } }] } as const;
const entrada = { pedido, savedBy: 'Ana' };

function preparar(error = false) {
  const producto: ProductoFlujo<Pedido, CorteFlujo> = {
    tipo: 'muestras', tipoPlano: 'plano-muestras',
    textos: { deProducto: 'de muestras', revisa: 'las muestras' },
    leer: () => ({ ...pedido, elementos: [...pedido.elementos] }),
    calcular: () => ({ avisos: error ? [{ nivel: 'error', texto: 'Falta el ancho' }] : [], archivo: null, cortes: [] }),
    escribirPlano: () => '', resultados: () => [], materiales: () => [],
    lineasLona: () => [], lonasPorElegir: () => [], modelo: () => 'Muestra',
    resumenElementos: () => [],
    nombres: () => ({ one: 'muestra', many: 'muestras', femenino: true, none: 'Sin muestras' }),
  };
  const guardar = vi.fn<(pedido: Pedido) => Promise<string>>().mockResolvedValue('');
  const servicio = crearServicioPedidos(producto, {
    almacen: { guardar, obtener: async () => null, crear: async () => 'creado', listar: async () => [], listarResumen: async () => [] },
    tecnicos: ['Ana'], otroProducto: async () => null, ajustes: async () => ({}),
    coordina: { statusOf: async () => ({ disponible: true }) },
  });
  return { servicio, guardar };
}

it('impide guardar si el cálculo encuentra errores', async () => {
  const { servicio, guardar } = preparar(true);
  await expect(servicio.guardar(entrada)).rejects.toThrow('Antes de guardar, corrige lo siguiente: Falta el ancho.');
  expect(guardar).not.toHaveBeenCalled();
});

it('guarda con el tipo del producto', async () => {
  const { servicio, guardar } = preparar();
  expect((await servicio.guardar(entrada)).status).toBe(200);
  expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ kind: 'muestras' }));
});

it('nombra el producto al buscar un pedido que falta', async () => {
  await expect(preparar().servicio.obtener(pedido.orderCode)).rejects.toThrow(/^No se encontró el pedido de muestras\.$/);
});

import { describe, expect, it } from 'vitest';
import { filaPedidos } from './filaPedidos.ts';

describe('filaPedidos — lo que viaja en las listas de Pedidos', () => {
  it('deja lo que enseña la bandeja y quita lo que solo hace falta al abrir el pedido', () => {
    const fila = {
      kind: 'remolques', orderCode: 'AR2604286', numeroPedido: 'AR.26.04286', status: 'PRODUCED', updatedAt: '2026-10-01',
      reviewNote: 'ojo', ofsEntregaActual: ['0231780'], corteNoRegenerado: true,
      terminadoSinGenerar: { usuario: 'IVÁN', motivo: 'anulado' }, summary: { customer: 'CAL', models: ['LONA'] },
    };
    const pesado = {
      entregas: [{ numero: 1, instantanea: { elementos: ['x'.repeat(50_000)] } }],
      enviosCorte: [{ id: '1', archivos: [{ dxfBase64: 'x'.repeat(50_000) }] }],
      corteLona: {}, corteConfirmado: {}, production: { files: [] }, ediciones: [], datosOfsConservadas: {}, elementos: [], params: {},
    };
    expect(filaPedidos({ ...fila, ...pesado })).toEqual(fila);
  });

  it('no inventa los campos que el pedido no trae', () => {
    expect(Object.keys(filaPedidos({ kind: 'puertas', orderCode: 'AR2600001' }))).toEqual(['kind', 'orderCode']);
  });
});

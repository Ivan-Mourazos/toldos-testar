import { describe, expect, it, vi } from 'vitest';
import type { Capturador } from '../remolques/render/captura';
import { calentar } from './calentar';

function capturadorFalso() {
  const vistas: string[] = [];
  const capturador: Capturador = {
    capturar: (_escena, vista, ancho, alto) => { vistas.push(vista); return { png: '', ancho, alto, cotas: null, rotulos: [] }; },
    liberar: () => {},
  };
  return { vistas, crear: vi.fn(() => capturador) };
}

describe('calentar', () => {
  // Si el cálculo cambia y el remolque inventado deja de valer, la página preparada no serviría: se nota aquí.
  it('dibuja las vistas de una lona y de un baquetón sin pedirle nada al servidor', async () => {
    const { vistas, crear } = capturadorFalso();
    await calentar(crear, () => true);
    expect(vistas).toHaveLength(10);
    expect(crear).toHaveBeenCalledTimes(1);
  });

  it('en cuanto llega un pedido lo deja, aunque no haya terminado', async () => {
    const { vistas, crear } = capturadorFalso();
    await calentar(crear, () => vistas.length < 2);
    expect(vistas).toHaveLength(2);
    const otro = capturadorFalso();
    await calentar(otro.crear, () => false);
    expect(otro.crear).not.toHaveBeenCalled();
  });
});

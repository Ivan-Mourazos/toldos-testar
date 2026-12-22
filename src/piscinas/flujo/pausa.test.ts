import { afterEach, expect, it, vi } from 'vitest';
import { applyDeploymentFeaturesToCatalog, respuestaPiscinasEnPausa } from '../../deploymentFeatures.js';

vi.mock('dotenv', () => ({ default: { config: () => ({}) } }));
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

it.each([[undefined, true], ['true', true], ['false', false]])('piscinas y su reserva: con %s en el entorno, activas = %s', async (valor, activo) => {
  vi.stubEnv('ENABLE_PISCINAS', valor);
  vi.stubEnv('ENABLE_PISCINAS_RESERVA', valor);
  const { config } = await import('../../config.js');
  expect(config).toMatchObject({ piscinasEnabled: activo, piscinasReservaEnabled: activo });
  expect(applyDeploymentFeaturesToCatalog({ models: [] }, config).features).toMatchObject({ piscinasEnabled: activo });
});

it('en pausa solo se devuelve la lista vacía y se cierran también las consultas', () => {
  const pausa = { piscinasEnabled: false };
  expect(respuestaPiscinasEnPausa(pausa, { method: 'GET', path: '/pedidos/' })).toEqual({ status: 200, body: { reviews: [] } });
  for (const [method, path] of [['POST', '/pedidos'], ['GET', '/pedidos/AR2605269'], ['GET', '/lonas'], ['GET', '/rps-pedido'], ['POST', '/vista']]) {
    expect(respuestaPiscinasEnPausa(pausa, { method, path })).toEqual({
      status: 404, body: { error: 'Las piscinas están en pausa: todavía se están preparando.' },
    });
    expect(respuestaPiscinasEnPausa({ piscinasEnabled: true }, { method, path })).toBeNull();
  }
});

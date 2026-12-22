import { afterEach, expect, it, vi } from 'vitest';
import { applyDeploymentFeaturesToCatalog, respuestaPiscinasEnPausa } from '../../deploymentFeatures.js';

vi.mock('dotenv', () => ({ default: { config: () => ({}) } }));
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

it.each([false, true])('el catálogo indica si se permiten piscinas (%s) sin activar la reserva', async activo => {
  vi.stubEnv('ENABLE_PISCINAS', activo ? 'true' : undefined);
  vi.stubEnv('ENABLE_PISCINAS_RESERVA', undefined);
  const { config } = await import('../../config.js');
  expect(config).toMatchObject({ piscinasEnabled: activo, piscinasReservaEnabled: false });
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

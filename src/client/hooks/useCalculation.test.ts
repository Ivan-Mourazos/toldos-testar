import { afterEach, describe, expect, it, vi } from 'vitest';
import { pedirCalculo } from './useCalculation';

const responde = (respuesta: Partial<Response>) => vi.stubGlobal('fetch', vi.fn(async () => respuesta as Response));
const cortada = async () => { throw new DOMException('The user aborted a request.', 'AbortError'); };

afterEach(() => vi.unstubAllGlobals());

describe('pedirCalculo', () => {
  it('devuelve el cálculo del servidor', async () => {
    const calculo = { ofs: [], diagnostics: [] };
    responde({ ok: true, status: 200, json: async () => calculo });
    await expect(pedirCalculo({}, new AbortController().signal)).resolves.toBe(calculo);
  });

  // Al seguir escribiendo se cancela el cálculo anterior: si su respuesta estaba a medio leer se daba por buena
  // vacía, sin OF, y la pantalla entera se quedaba en blanco (30/12/2026).
  it('una respuesta cortada a medio leer no pasa por un cálculo vacío', async () => {
    responde({ ok: true, status: 200, json: cortada });
    await expect(pedirCalculo({}, new AbortController().signal)).rejects.toThrow();
  });

  it('lo que el servidor rechaza por los datos lleva su explicación', async () => {
    responde({ ok: false, status: 400, json: async () => ({ error: 'Falta el frente.' }) });
    await expect(pedirCalculo({}, new AbortController().signal)).rejects.toMatchObject({ message: 'Falta el frente.', delServidor: true });
  });

  it('un error sin explicación legible se puede reintentar', async () => {
    responde({ ok: false, status: 502, json: cortada });
    await expect(pedirCalculo({}, new AbortController().signal)).rejects.toMatchObject({ delServidor: false });
  });
});

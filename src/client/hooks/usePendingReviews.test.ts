import { afterEach, expect, it, vi } from 'vitest';
import { usePendingReviews as leerPendientes } from './usePendingReviews';

// El proyecto prueba sin DOM: un React mínimo que repite los efectos cuando cambian sus dependencias.
const runtime = vi.hoisted(() => ({ slots: [] as unknown[], index: 0, pendientes: [] as (() => void)[] }));
vi.mock('react', () => {
  const hueco = (inicial: () => unknown) => {
    const i = runtime.index++;
    if (!(i in runtime.slots)) runtime.slots[i] = inicial();
    return i;
  };
  return {
    useState: (inicial: unknown) => {
      const i = hueco(() => inicial);
      return [runtime.slots[i], (valor: unknown) => { runtime.slots[i] = valor; }];
    },
    useRef: (valor: unknown) => runtime.slots[hueco(() => ({ current: valor }))],
    useEffect: (efecto: () => void, deps: unknown[]) => {
      const i = hueco(() => null);
      const antes = runtime.slots[i] as unknown[] | null;
      if (antes && deps.every((d, n) => Object.is(d, antes[n]))) return;
      runtime.slots[i] = deps;
      runtime.pendientes.push(efecto);
    },
  };
});
const avisar = vi.fn();
function pintar(piscinas: boolean | null, refresco = 0) {
  runtime.index = 0;
  const resultado = leerPendientes(refresco, avisar, piscinas);
  runtime.pendientes.splice(0).forEach((efecto) => efecto());
  return resultado;
}
function servidor() {
  const pedidas: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string) => { pedidas.push(url); return { ok: true, json: async () => ({ reviews: [] }) }; }));
  return pedidas;
}
afterEach(() => { runtime.slots = []; runtime.pendientes = []; vi.unstubAllGlobals(); });

it('no pide las listas hasta saber por el catálogo qué productos hay, para no hacerle esperar', () => {
  const pedidas = servidor();
  expect(pintar(null).loading).toBe(true);
  expect(pedidas).toEqual([]);
});

it('al llegar el catálogo pide cada lista una sola vez', async () => {
  const pedidas = servidor();
  pintar(null);
  pintar(true);
  await vi.waitFor(() => expect(pintar(true).loading).toBe(false));
  expect(pedidas).toHaveLength(10);
  expect(new Set(pedidas).size).toBe(10);
});

it('sin piscinas (o si el catálogo falla) lee las demás listas', () => {
  const pedidas = servidor();
  pintar(null);
  pintar(false);
  expect(pedidas).toHaveLength(8);
  expect(pedidas.some((url) => url.includes('piscinas'))).toBe(false);
});

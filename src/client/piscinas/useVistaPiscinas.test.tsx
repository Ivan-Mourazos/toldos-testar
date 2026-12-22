import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntradaVistaPiscinas, RespuestaVistaPiscinas } from '../../piscinas/flujo/tipos.ts';
import { nuevaPiscina } from '../../piscinas/pedido.ts';
import { ERROR_VISTA_PISCINAS, ESPERA_VISTA_MS, useVistaPiscinas } from './useVistaPiscinas';

// Igual que useFichasClientes.test.tsx: Vitest corre sin DOM y este arnés ejecuta el hook con soporte de deps y desmontaje.
interface EstadoHook {
  slots: unknown[];
  efectos: Array<{ deps?: unknown[]; cleanup?: () => void }>;
  pendientes: Array<{ indice: number; fn: () => void | (() => void) }>;
  indice: number;
  efectoIndice: number;
  montado: boolean;
}

const rt = vi.hoisted((): EstadoHook => ({
  slots: [],
  efectos: [],
  pendientes: [],
  indice: 0,
  efectoIndice: 0,
  montado: false,
}));

function depsIguales(a?: unknown[], b?: unknown[]) {
  if (!a || !b || a.length !== b.length) return false;
  return a.every((valor, i) => Object.is(valor, b[i]));
}

vi.mock('react', () => ({
  useState: (inicial: unknown) => {
    const i = rt.indice++;
    if (!rt.montado) rt.slots[i] = typeof inicial === 'function' ? (inicial as () => unknown)() : inicial;
    const set = (valor: unknown) => {
      rt.slots[i] = typeof valor === 'function' ? (valor as (prev: unknown) => unknown)(rt.slots[i]) : valor;
    };
    return [rt.slots[i], set];
  },
  useRef: (inicial: unknown) => {
    const i = rt.indice++;
    if (!rt.montado) rt.slots[i] = { current: inicial };
    return rt.slots[i];
  },
  useCallback: (fn: unknown) => fn,
  useEffect: (fn: () => void | (() => void), deps?: unknown[]) => {
    const i = rt.efectoIndice++;
    const previo = rt.efectos[i];
    if (!rt.montado || !deps || !depsIguales(previo?.deps, deps)) {
      rt.efectos[i] = { deps, cleanup: previo?.cleanup };
      rt.pendientes.push({ indice: i, fn });
    }
  },
}));

function montarHook<TEntrada, TResultado>(hook: (entrada: TEntrada) => TResultado, entradaInicial: TEntrada) {
  rt.slots = [];
  rt.efectos = [];
  rt.pendientes = [];
  rt.montado = false;
  let entradaActual = entradaInicial;

  function ejecutar() {
    rt.indice = 0;
    rt.efectoIndice = 0;
    rt.pendientes = [];
    const resultado = hook(entradaActual);
    rt.montado = true;
    const pendientes = rt.pendientes.splice(0);
    for (const p of pendientes) {
      rt.efectos[p.indice]?.cleanup?.();
      const limpieza = p.fn();
      rt.efectos[p.indice] = { deps: rt.efectos[p.indice]?.deps, cleanup: typeof limpieza === 'function' ? limpieza : undefined };
    }
    return resultado;
  }

  ejecutar();

  return {
    get current() {
      rt.indice = 0;
      rt.efectoIndice = 0;
      rt.pendientes = [];
      return hook(entradaActual);
    },
    rerender(siguiente: TEntrada) {
      entradaActual = siguiente;
      return ejecutar();
    },
    unmount() {
      for (const e of rt.efectos) e?.cleanup?.();
      rt.efectos = [];
    },
  };
}

const montarVista = (entradaInicial: EntradaVistaPiscinas) => montarHook(useVistaPiscinas, entradaInicial);

function entradaEjemplo(largo: number): EntradaVistaPiscinas {
  const ficha = nuevaPiscina();
  return {
    pedido: {
      schemaVersion: 1,
      kind: 'piscinas',
      orderCode: 'AR2605269',
      elementos: [{ id: 'lona-1', input: { ...ficha, forma: { tipo: 'rectangulo', largo, ancho: 467 } } }],
    },
    cabecera: { cliente: 'CLIENTE PRUEBA', fecha: '2026-12-22' },
    tecnico: 'IVÁN',
  };
}

function respuestaEjemplo(marca: string): RespuestaVistaPiscinas {
  return {
    hojas: [{ id: 'lona-1', svg: `<svg xmlns="http://www.w3.org/2000/svg"><text>${marca}</text></svg>` }],
    lonas: [{ id: 'lona-1', letra: 'A', avisos: [], repartos: [], materiales: [], intermedias: [5, 3, 5, 3], lados: [867, 467, 867, 467] }],
  };
}

function diferida<T>() {
  let resolve!: (valor: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useVistaPiscinas', () => {
  it('espera 400 ms tras el último cambio y manda POST /api/piscinas/vista con EntradaVistaPiscinas', async () => {
    const resp = respuestaEjemplo('HOJA-867');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(resp), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const hook = montarVista(entradaEjemplo(800));
    expect(fetchMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(250);
    expect(fetchMock).not.toHaveBeenCalled();

    // Nuevo cambio reinicia la espera de 400 ms.
    hook.rerender(entradaEjemplo(867));
    await vi.advanceTimersByTimeAsync(399);
    expect(fetchMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(ESPERA_VISTA_MS).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/piscinas/vista');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual(entradaEjemplo(867));
    expect(hook.current.datos).toEqual(resp);
    expect(hook.current.cargando).toBe(false);
    expect(hook.current.error).toBeNull();
    hook.unmount();
  });

  it('cancela la petición anterior con AbortController y mantiene la hoja anterior mientras llega la nueva', async () => {
    const primeraResp = respuestaEjemplo('HOJA-1');
    const segundaDiferida = diferida<Response>();
    const senales: AbortSignal[] = [];

    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.signal) senales.push(init.signal);
      if (senales.length === 1) return Promise.resolve(new Response(JSON.stringify(primeraResp), { status: 200 }));
      return segundaDiferida.promise;
    });
    vi.stubGlobal('fetch', fetchMock);

    const hook = montarVista(entradaEjemplo(800));
    await vi.advanceTimersByTimeAsync(400);
    expect(hook.current.datos).toEqual(primeraResp);

    // Segundo cambio: lanza la segunda petición, manteniendo la hoja anterior mientras carga.
    hook.rerender(entradaEjemplo(900));
    await vi.advanceTimersByTimeAsync(400);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(hook.current.cargando).toBe(true);
    expect(hook.current.datos).toEqual(primeraResp);
    expect(senales[1].aborted).toBe(false);

    // Tercer cambio antes de que llegue la segunda: aborta la segunda petición.
    hook.rerender(entradaEjemplo(950));
    expect(senales[1].aborted).toBe(true);

    hook.unmount();
  });

  it('una respuesta vieja que llega tarde nunca pisa a una nueva', async () => {
    const vieja = diferida<Response>();
    const nueva = diferida<Response>();
    const respVieja = respuestaEjemplo('VIEJA');
    const respNueva = respuestaEjemplo('NUEVA');

    const fetchMock = vi.fn()
      .mockImplementationOnce(() => vieja.promise)
      .mockImplementationOnce(() => nueva.promise);
    vi.stubGlobal('fetch', fetchMock);

    const hook = montarVista(entradaEjemplo(700));
    await vi.advanceTimersByTimeAsync(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Llega otro cambio y se dispara la segunda petición.
    hook.rerender(entradaEjemplo(850));
    await vi.advanceTimersByTimeAsync(400);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Resuelve primero la nueva.
    nueva.resolve(new Response(JSON.stringify(respNueva), { status: 200 }));
    await vi.advanceTimersByTimeAsync(0);
    expect(hook.current.datos).toEqual(respNueva);
    expect(hook.current.cargando).toBe(false);

    // Ahora llega tarde la vieja (ignorando el abort): NO debe pisar la nueva.
    vieja.resolve(new Response(JSON.stringify(respVieja), { status: 200 }));
    await vi.advanceTimersByTimeAsync(0);
    expect(hook.current.datos).toEqual(respNueva);
    hook.unmount();
  });

  it('si falla enseña el mensaje y permite volver a intentar', async () => {
    const okResp = respuestaEjemplo('RECUPERADA');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('Fallo interno', { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(okResp), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const hook = montarVista(entradaEjemplo(867));
    await vi.advanceTimersByTimeAsync(400);

    expect(hook.current.cargando).toBe(false);
    expect(hook.current.error).toBe(ERROR_VISTA_PISCINAS);
    expect(hook.current.error).toBe('No se pudo preparar la vista previa.');

    hook.current.reintentar();
    await vi.advanceTimersByTimeAsync(0);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(hook.current.error).toBeNull();
    expect(hook.current.cargando).toBe(false);
    expect(hook.current.datos).toEqual(okResp);
    hook.unmount();
  });
});

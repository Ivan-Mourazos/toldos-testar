import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import type { CambioPendiente, EstadoModelos, NuevaDuda, Pendiente } from '../../estadoModelos/tipos.ts';

const RUTA = '/api/estado-modelos';

/** Otra persona la ha cambiado mientras tanto: la lista ya enseña lo suyo. */
export class CambioDeOtro extends Error {}

async function pedir<T>(ruta: string, fallo: string, init?: RequestInit): Promise<T> {
  let respuesta: Response;
  try { respuesta = await fetch(ruta, init); } catch { throw new Error('No hay conexión con el servidor. Prueba otra vez.'); }
  const datos = await respuesta.json().catch(() => null) as (T & { error?: string; current?: Pendiente }) | null;
  if (respuesta.status === 409 && datos?.current) throw Object.assign(new CambioDeOtro('Otra persona la acaba de cambiar. Mira lo que ha puesto y vuelve a guardar si hace falta.'), { actual: datos.current });
  if (!respuesta.ok || !datos) throw new Error(datos?.error || fallo);
  return datos;
}

const enviar = (method: string, cuerpo: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });

export const conPendiente = (estado: EstadoModelos | null, p: Pendiente): EstadoModelos => {
  const antes = estado ?? { pendientes: [] };
  return { ...antes, pendientes: antes.pendientes.some((x) => x.id === p.id) ? antes.pendientes.map((x) => (x.id === p.id ? p : x)) : [...antes.pendientes, p] };
};

export interface EstadoModelosCliente {
  /** null mientras no se ha podido leer: el selector sale sin marcas. */
  estado: EstadoModelos | null;
  error: string;
  cargar: () => Promise<void>;
  crear: (duda: NuevaDuda) => Promise<Pendiente>;
  cambiar: (id: string, cambio: CambioPendiente) => Promise<Pendiente>;
}

/** `activo`: se está viendo el selector o la página; al volver a ellos se lee otra vez. */
export function useEstadoModelos(activo: boolean): EstadoModelosCliente {
  const [estado, setEstado] = useState<EstadoModelos | null>(null);
  const [error, setError] = useState('');
  const turno = useRef(0);

  const cargar = useCallback(() => {
    const mio = ++turno.current;
    return pedir<EstadoModelos>(RUTA, 'No se ha podido leer el estado de los modelos.').then(
      (datos) => { if (mio === turno.current) { setEstado(datos); setError(''); } },
      (e: Error) => { if (mio === turno.current) setError(e.message); }
    );
  }, []);

  useEffect(() => { if (activo) void cargar(); }, [activo, cargar]);

  // Lo guardado manda sobre una lectura que saliera antes: su respuesta ya es vieja.
  const poner = useCallback((p: Pendiente) => { turno.current++; setEstado((antes) => conPendiente(antes, p)); }, []);
  const crear = useCallback(async (duda: NuevaDuda) => {
    const nueva = await pedir<Pendiente>(RUTA, 'No se ha podido guardar la duda.', enviar('POST', duda));
    poner(nueva);
    return nueva;
  }, [poner]);
  const cambiar = useCallback(async (id: string, cambio: CambioPendiente) => {
    try {
      const guardada = await pedir<Pendiente>(`${RUTA}/${encodeURIComponent(id)}`, 'No se ha podido guardar.', enviar('PUT', cambio));
      poner(guardada);
      return guardada;
    } catch (e) {
      if (e instanceof CambioDeOtro) poner((e as CambioDeOtro & { actual: Pendiente }).actual);
      throw e;
    }
  }, [poner]);

  return { estado, error, cargar, crear, cambiar };
}

/** Lo que necesita la marca del selector. Sin proveedor no hay marcas. */
export const EstadoModelosContexto = createContext<{ estado: EstadoModelos | null; abrir: (modelo?: string) => void }>({ estado: null, abrir: () => undefined });

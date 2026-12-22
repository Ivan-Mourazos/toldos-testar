import { useCallback, useEffect, useRef, useState } from 'react';
import type { EntradaVistaPiscinas, RespuestaVistaPiscinas } from '../../piscinas/flujo/tipos.ts';

export const ESPERA_VISTA_MS = 400;
export const ERROR_VISTA_PISCINAS = 'No se pudo preparar la vista previa.';

export interface EstadoVistaPiscinas {
  datos: RespuestaVistaPiscinas | null;
  cargando: boolean;
  error: string | null;
  reintentar: () => void;
}

interface EstadoInterno {
  datos: RespuestaVistaPiscinas | null;
  cargando: boolean;
  error: string | null;
}

/**
 * Pide la vista previa del DWG al servidor 400 ms después del último cambio.
 * Cancela la petición anterior y descarta respuestas viejas que lleguen tarde.
 */
export function useVistaPiscinas(entrada: EntradaVistaPiscinas): EstadoVistaPiscinas {
  const cuerpo = JSON.stringify({
    pedido: entrada.pedido,
    cabecera: entrada.cabecera,
    tecnico: entrada.tecnico,
  });

  const [estado, setEstado] = useState<EstadoInterno>({ datos: null, cargando: false, error: null });
  const ultimoId = useRef(0);
  const controladorRef = useRef<AbortController | null>(null);
  const temporizadorRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lanzar = useCallback((json: string) => {
    if (temporizadorRef.current !== null) {
      clearTimeout(temporizadorRef.current);
      temporizadorRef.current = null;
    }
    controladorRef.current?.abort();
    const controlador = new AbortController();
    controladorRef.current = controlador;
    const id = ++ultimoId.current;

    setEstado(anterior => ({ datos: anterior.datos, cargando: true, error: null }));

    void (async () => {
      try {
        const respuesta = await fetch('/api/piscinas/vista', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: json,
          signal: controlador.signal,
        });
        const datos = await respuesta.json() as RespuestaVistaPiscinas & { error?: string };
        if (!respuesta.ok) {
          if (controlador.signal.aborted || id !== ultimoId.current) return;
          setEstado(anterior => ({ datos: anterior.datos, cargando: false, error: datos.error || ERROR_VISTA_PISCINAS }));
          return;
        }
        if (controlador.signal.aborted || id !== ultimoId.current) return;
        setEstado({ datos, cargando: false, error: null });
      } catch {
        if (controlador.signal.aborted || id !== ultimoId.current) return;
        setEstado(anterior => ({ datos: anterior.datos, cargando: false, error: ERROR_VISTA_PISCINAS }));
      }
    })();
  }, []);

  useEffect(() => {
    controladorRef.current?.abort();
    controladorRef.current = null;

    const temporizador = setTimeout(() => {
      temporizadorRef.current = null;
      lanzar(cuerpo);
    }, ESPERA_VISTA_MS);
    temporizadorRef.current = temporizador;

    return () => {
      clearTimeout(temporizador);
      if (temporizadorRef.current === temporizador) temporizadorRef.current = null;
      controladorRef.current?.abort();
      controladorRef.current = null;
    };
  }, [cuerpo, lanzar]);

  useEffect(() => () => {
    ultimoId.current += 1;
    controladorRef.current?.abort();
    controladorRef.current = null;
  }, []);

  const reintentar = useCallback(() => {
    lanzar(cuerpo);
  }, [cuerpo, lanzar]);

  return {
    datos: estado.datos,
    cargando: estado.cargando,
    error: estado.error,
    reintentar,
  };
}

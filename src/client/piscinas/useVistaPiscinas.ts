import type { EntradaVistaPiscinas, RespuestaVistaPiscinas } from '../../piscinas/flujo/tipos.ts';
import { ERROR_VISTA, useVistaServidor, type EstadoVista } from '../producto/useVistaServidor';

export { ESPERA_VISTA_MS } from '../producto/useVistaServidor';
export const ERROR_VISTA_PISCINAS = ERROR_VISTA;
export type EstadoVistaPiscinas = EstadoVista<RespuestaVistaPiscinas>;

export function useVistaPiscinas({ pedido, cabecera, tecnico }: EntradaVistaPiscinas): EstadoVistaPiscinas {
  return useVistaServidor<RespuestaVistaPiscinas>('/api/piscinas/vista', { pedido, cabecera, tecnico });
}

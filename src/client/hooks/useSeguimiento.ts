import { useLayoutEffect, useState } from 'react';
import { crearSeguimiento, type SeguimientoPedido } from '../seguimientoPedido';

/** El seguimiento de una pantalla, siempre al día con lo que hay en ella. */
export function useSeguimiento(contenido: unknown): SeguimientoPedido {
  const [seguimiento] = useState(crearSeguimiento);
  useLayoutEffect(() => { seguimiento.alPintar(contenido); });
  return seguimiento;
}

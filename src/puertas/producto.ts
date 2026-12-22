import type { ModeloPuerta } from './tipos.ts';

export function esPedidoMixto(elementos: ReadonlyArray<{ input: { modelo: ModeloPuerta } }>): boolean {
  return elementos.some(e => e.input.modelo === 'SYSTEMDOCK') && elementos.some(e => e.input.modelo !== 'SYSTEMDOCK');
}

/** El formato y el servicio siguen siendo de puertas, también para pedidos antiguos. */
export function productoDeElementos(elementos: ReadonlyArray<{ input: { modelo: ModeloPuerta } }>): 'puertas' | 'systemdock' | 'cortinas' {
  return productoDeModelos(elementos.map(e => e.input.modelo));
}

/** Las listas no incluyen los elementos; sus modelos ya vienen en el resumen guardado. */
export function productoDeModelos(modelos: readonly string[]): 'puertas' | 'systemdock' | 'cortinas' {
  if (!modelos.length) return 'puertas';
  if (modelos.every(m => m === 'CORTINARIEL' || m === 'CORTINASINRIEL' || m === 'Cortina con riel' || m === 'Cortina sin riel')) return 'cortinas';
  return modelos.every(m => m === 'System Dock' || m === 'SYSTEMDOCK') ? 'systemdock' : 'puertas';
}

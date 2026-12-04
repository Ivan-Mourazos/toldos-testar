import { nuevaPuerta } from './calcular.ts';
import { nuevaConfiguracionCortina } from './cortina.ts';
import type { Puerta } from './tipos.ts';

/** Cortina nueva, a mano o desde RPS. PVC 580 blanco en rollo de 250 de partida; la ficha lo cambia. */
export function nuevaCortina(conRiel: boolean): Puerta {
  return { ...nuevaPuerta(conRiel ? 'CORTINARIEL' : 'CORTINASINRIEL'), material: 'PVC 580', color: 'BLANCO', rollo: 250,
    ventanasConfirmadas: true, cortina: nuevaConfiguracionCortina(conRiel) };
}

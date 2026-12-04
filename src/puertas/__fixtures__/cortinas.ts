import { nuevaCortina } from '../nuevaCortina.ts';
import type { BordeCortina, Puerta } from '../tipos.ts';

const borde = (b: Partial<BordeCortina> & Pick<BordeCortina, 'bastilla' | 'medida'>): BordeCortina => ({ lleva: [], ...b });
const ollaos = { modelo: 'N14 LP', distancia: 2.5, paso: 50, desde: 0, hasta: null };

/** AR.26.05591 (Jaime): hueco de 270 en dos lonas, 300 de caída, VIP-FR naranja en rollo de 250. Lona A. */
export function cortina5591A(): Puerta {
  const p = nuevaCortina(true);
  return { ...p, of: '0234059', frente: 270, alto: 300, material: 'VIP-FR', color: 'NARANJA 2004', rollo: 250, confirmada: true,
    cortina: { ...p.cortina!, medidaDe: 'hueco', lonasEnHueco: 2, montaje: 'saheco', descuento: 3,
      bordes: {
        arriba: borde({ bastilla: 'normal', medida: 4.5, lleva: ['ruedas'] }),
        abajo: borde({ bastilla: 'normal', medida: 4.5 }),
        izquierda: borde({ bastilla: 'doble', medida: 9, lleva: ['ollaos', 'mordazas'], ollaos, mordazas: { cantidad: null, largoCinta: 40 } }),
        derecha: borde({ bastilla: 'normal', medida: 4.5, lleva: ['union'] }),
      } } };
}
/** La B del 05591: la A en espejo. */
export function cortina5591B(): Puerta {
  const a = cortina5591A();
  return { ...a, cortina: { ...a.cortina!, bordes: { ...a.cortina!.bordes, izquierda: a.cortina!.bordes.derecha, derecha: a.cortina!.bordes.izquierda } } };
}
/** AR.26.05863 (Portanova): lona 363 × (315 + 10), −3,5 medido, atornillada a la izquierda, ollaos de unión hasta 250. */
export function cortina5863A(): Puerta {
  const p = nuevaCortina(true);
  return { ...p, of: '0234551', frente: 363, alto: 325, material: 'PVC 650', color: 'AZUL EUROPA', rollo: 250, confirmada: true,
    cortina: { ...p.cortina!, medidaDe: 'lona', lonasEnHueco: 1, montaje: 'saheco', descuento: 3.5,
      ruedas: { marca: 'DEL CLIENTE', doble: false, cantidad: 3, posiciones: null },
      bordes: {
        arriba: borde({ bastilla: 'normal', medida: 4.5, lleva: ['ruedas'] }),
        abajo: borde({ bastilla: 'normal', medida: 4.5 }),
        izquierda: borde({ bastilla: 'especial', medida: 10, lleva: ['atornillado'] }),
        derecha: borde({ bastilla: 'doble', medida: 9, lleva: ['union', 'ollaos'], ollaos: { ...ollaos, hasta: 250 } }),
      } } };
}
export function cortina5863B(): Puerta {
  const a = cortina5863A();
  return { ...a, cortina: { ...a.cortina!, bordes: { ...a.cortina!.bordes, izquierda: a.cortina!.bordes.derecha, derecha: a.cortina!.bordes.izquierda } } };
}

import { MODELOS } from './catalogo.ts';
import type { FichaBolsa } from './ficha.ts';
import { AZUL_EUROPA } from './lonas.ts';
import { piezasBolsa } from './piezas.ts';
import { leerReferencia, nombreReferencia } from './referencia.ts';
import type { Referencia } from './tipos.ts';

export interface AvisoBolsa { nivel: 'error' | 'aviso'; texto: string }

/** Esperan respuesta de Iván (docs/modelos/bolsas.md): se ven, pero no se mandan a la máquina. */
const CINTA_LARGA = 'falta saber cuánto mide la cinta larga';
const DUDAS: Record<string, string> = {
  'BR2-50X35H50': 'falta confirmar a qué distancia del borde van las marcas',
  'BR2-50X30H45': CINTA_LARGA, 'BR2-55X35H45': CINTA_LARGA, 'BR2-65X35H55': CINTA_LARGA,
  'BR4-65X32,5H65': 'falta confirmar si la cinta corta mide 330 o 340 cm',
};

export const nuevaBolsa = (): FichaBolsa => ({ of: '', articulo: '', cantidad: 1, patron: 'normal', lona: { ...AZUL_EUROPA } });
export const sinOf = ({ of }: FichaBolsa) => ['', 'SIN OF'].includes(of.trim().toUpperCase());

/** Lo que se sabe de una línea sin calcular el corte. Sin `referencia`, no se puede dibujar. */
export function revisarBolsa(ficha: FichaBolsa, letra: string): { referencia: Referencia | null; avisos: AvisoBolsa[] } {
  const error = (texto: string): AvisoBolsa => ({ nivel: 'error', texto: `Bolsa ${letra}: ${texto}` });
  const referencia = leerReferencia(ficha.articulo);
  if (!referencia) {
    const articulo = ficha.articulo.trim();
    return { referencia: null, avisos: [error(!articulo ? 'elige el modelo y la medida.' : (MODELOS as string[]).includes(articulo) ? 'elige la medida.' : `«${articulo}» no es una bolsa conocida.`)] };
  }
  const avisos: AvisoBolsa[] = [];
  try {
    const duda = DUDAS[nombreReferencia(referencia)];
    if (duda) avisos.push(error(`${duda}. Contesta la duda en «Estado de los modelos» antes de cortarla.`));
    // Con la duda ya dicha, los avisos de sus piezas la repetirían.
    else avisos.push(...piezasBolsa(referencia, ficha.patron).avisos.map((texto): AvisoBolsa => ({ nivel: 'aviso', texto: `Bolsa ${letra}: ${texto}` })));
    piezasBolsa(referencia, ficha.patron);
  } catch (e) {
    const texto = (e as Error).message;
    return { referencia: null, avisos: [error(`${texto[0].toLowerCase()}${texto.slice(1)}.`)] };
  }
  if (!ficha.lona.codigo.trim()) avisos.push(error('elige la lona.'));
  return { referencia, avisos };
}

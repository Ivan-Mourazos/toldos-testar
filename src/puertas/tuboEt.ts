import type { Puerta, TuboEt } from './tipos.ts';

// Qué tubo lleva cada E.T.: el que dice el plano, el que escribe la oficina o, si no hay dato, el que cuadra por tamaño.

/** Si la E.T. va justa se suelda lo mínimo, en cm por borde: Portanova corta 8 para Ø30 (Iván) y Puertas Luz 9 para Ø40. */
export const SOLDADURA_MINIMA = 1.3;
const PLETINA: TuboEt = { diametro: 30, grueso: 10 };

/** Cm huecos que pide: la mitad de su vuelta, la otra la da la lona. */
export const huecoDeTubo = ({ diametro, grueso }: TuboEt) => grueso ? (diametro + grueso) / 10 : Math.PI * diametro / 20;
/** Lo mínimo que hay que cortar la E.T. para ese tubo, en cm. */
export const entradaMinima = (t: TuboEt) => huecoDeTubo(t) + 2 * SOLDADURA_MINIMA;
export const cabeEnEntrada = (t: TuboEt, alto: number) => entradaMinima(t) <= alto + 0.001;

/** El tubo que dice el rótulo de la E.T.: «E.T Ø40 mm», «E.T 30X10 (5,5 CM) HUECOS»… */
export function tuboDelRotulo(rotulo = ''): TuboEt | null {
  const redondo = /Ø\s*(\d+(?:[.,]\d+)?)/.exec(rotulo), plano = /(\d+)\s*[x×]\s*(\d+)/i.exec(rotulo);
  return redondo ? { diametro: Number(redondo[1].replace(',', '.')) } : plano ? { diametro: Number(plano[1]), grueso: Number(plano[2]) } : null;
}

export const tuboValido = (t: TuboEt) => t.diametro >= 10 && t.diametro <= 200 && (t.grueso === undefined || t.grueso >= 2 && t.grueso <= t.diametro);
/** Lo que se escribe a mano, en mm: «40» es un tubo redondo y «30x10», una pletina. */
export function leerTubo(texto: string): TuboEt | null {
  const m = /^\s*Ø?\s*(\d+(?:[.,]\d+)?)\s*(?:[x×*]\s*(\d+(?:[.,]\d+)?))?\s*(?:mm)?\s*$/i.exec(texto);
  if (!m) return null;
  const [diametro, grueso] = [m[1], m[2]].map(n => n === undefined ? undefined : Number(n.replace(',', '.')));
  const t: TuboEt = { diametro: diametro!, ...(grueso === undefined ? {} : { grueso }) };
  return tuboValido(t) ? t : null;
}

/** De dónde sale el tubo: lo dice el plano, lo ha escrito la oficina, se deduce del tamaño o no hay por dónde saberlo. */
export type DatoTubo = 'sabido' | 'escrito' | 'deducido' | 'falta';

/** El tubo de una E.T. de Belts, Puertas Luz o Santa Pau. El rótulo manda si cabe soldando lo mínimo. Si no lo dice, el
 *  tamaño da la pista: en sus planos, las cortadas a 10 cm o menos son de pletina. */
export function tuboDeEntrada(alto: number, rotulo?: string, escrito?: TuboEt): { tubo: TuboEt | null; dato: DatoTubo } {
  const t = tuboDelRotulo(rotulo);
  if (t && cabeEnEntrada(t, alto)) return { tubo: t, dato: 'sabido' };
  if (escrito) return { tubo: escrito, dato: 'escrito' };
  return { tubo: alto < 11 ? PLETINA : t, dato: 'deducido' };
}

/** Lo que rotula el plano de estos clientes en sus E.T. intermedias. */
export const rotuloEntradas = (p: Puerta) => p.belts ? p.belts.etiquetaEt : p.puertasluz && p.puertasluz.variante !== 'transparente' ? 'E.T Ø40 mm' : undefined;

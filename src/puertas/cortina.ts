import type { BordeCortina, ConfiguracionCortina, FijacionBorde, LadoCortina, MontajeCortina, Puerta, TipoBastilla } from './tipos.ts';

// Lona cortina con o sin riel (docs/modelos/cortina-riel.md; diseño en docs/superpowers/specs/2026-12-04-cortina-riel-design.md).
// Medidas en cm. Bastillas y descuentos según el estudio de 2023-2026 y lo decidido con Iván el 03 y 04/12/2026.
export const REGLAS_CORTINA = {
  descuentos: { saheco: 3, sahecoTubo: 7, torres: 10, ganchos: 4, ninguno: 0 } satisfies Record<MontajeCortina, number>,
  solape: 5, empate: 2,
  ollao: { modelo: 'N14 LP', distancia: 2.5, paso: 50 },
  ruedas: { punta: 15, extremo: 10, extremoUnion: 15, marca: 'SAHECO', cantidad: 3 },
  radioOllao: 0.25, largoCinta: 40,
} as const;
export const MONTAJES_CORTINA: Record<MontajeCortina, string> = {
  saheco: 'Saheco directo a techo o pared', sahecoTubo: 'Saheco con tubo o ruedas dobles', torres: 'Riel Torres',
  ganchos: 'Ganchos', ninguno: 'Sin descuento (medida de la lona)',
};
export const LADOS_CORTINA: LadoCortina[] = ['arriba', 'abajo', 'izquierda', 'derecha'];
export const r = (x: number) => Math.round(x * 10000) / 10000;
export const numeroCortina = (x: number) => x.toLocaleString('es-ES', { maximumFractionDigits: 2 });
export const esCortina = (p: Pick<Puerta, 'modelo'>) => p.modelo === 'CORTINARIEL' || p.modelo === 'CORTINASINRIEL';

export function medidaBastilla(tipo: TipoBastilla, conRiel: boolean): number {
  return tipo === 'normal' ? (conRiel ? 4.5 : 5) : tipo === 'doble' ? 9 : tipo === 'corte' ? 0 : 10;
}

export function nuevaConfiguracionCortina(conRiel: boolean): ConfiguracionCortina {
  const normal = medidaBastilla('normal', conRiel);
  const b = (lleva: FijacionBorde[] = []): BordeCortina => ({ bastilla: 'normal', medida: normal, lleva });
  const montaje: MontajeCortina = conRiel ? 'saheco' : 'ninguno';
  return { conRiel, medidaDe: 'lona', lonasEnHueco: 1, montaje, descuento: REGLAS_CORTINA.descuentos[montaje],
    solape: REGLAS_CORTINA.solape, empate: REGLAS_CORTINA.empate,
    bordes: { arriba: b(conRiel ? ['ruedas'] : []), abajo: b(), izquierda: b(), derecha: b() },
    ruedas: { marca: REGLAS_CORTINA.ruedas.marca, doble: false, cantidad: REGLAS_CORTINA.ruedas.cantidad, posiciones: null } };
}

export function cambiarBastilla(borde: BordeCortina, tipo: TipoBastilla, conRiel: boolean): BordeCortina {
  return { ...borde, bastilla: tipo, medida: medidaBastilla(tipo, conRiel) };
}

/** Marcar o quitar lo que lleva un borde. Ollaos → doble 9; atornillado → especial 10 (Iván, 03-04/12/2026). */
export function cambiarLleva(borde: BordeCortina, fijacion: FijacionBorde, activo: boolean, conRiel: boolean): BordeCortina {
  const lleva = activo ? [...new Set([...borde.lleva, fijacion])] : borde.lleva.filter(f => f !== fijacion);
  let b: BordeCortina = { ...borde, lleva };
  if (!activo) return b;
  if (fijacion === 'ollaos') b = { ...cambiarBastilla(b, 'doble', conRiel), ollaos: b.ollaos ?? { ...REGLAS_CORTINA.ollao, desde: 0, hasta: null } };
  if (fijacion === 'atornillado') b = cambiarBastilla(b, 'especial', conRiel);
  if (fijacion === 'mordazas') b = { ...b, mordazas: b.mordazas ?? { cantidad: null, largoCinta: REGLAS_CORTINA.largoCinta } };
  return b;
}

/** Terminada y cortada. Con medida del hueco, el ancho se reparte entre las lonas y la unión suma el solape. */
export function medidasCortina(p: Puerta) {
  const c = p.cortina!, b = c.bordes;
  const solapes = (['izquierda', 'derecha'] as const).filter(l => b[l].lleva.includes('union')).length;
  const ancho = r(c.medidaDe === 'hueco' ? p.frente / Math.max(1, c.lonasEnHueco) + solapes * c.solape : p.frente);
  const caida = r(p.alto - c.descuento);
  return { ancho, caida, anchoCorte: r(ancho + b.izquierda.medida + b.derecha.medida), altoCorte: r(caida + b.arriba.medida + b.abajo.medida) };
}

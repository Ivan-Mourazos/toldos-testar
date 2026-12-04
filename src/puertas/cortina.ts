import type { AvisoPuerta, BordeCortina, ConfiguracionCortina, FijacionBorde, LadoCortina, MontajeCortina, PiezaPuerta, Puerta, ResultadoPuerta, TipoBastilla } from './tipos.ts';
import { numerarBorde } from './unionesCorte.ts';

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

/** Puntos repartidos por igual de `desde` a `hasta`, el menor número que no pasa del paso (05591: 7 a 48,67). */
export function repartir(desde: number, hasta: number, paso: number): number[] {
  if (!(hasta > desde) || !(paso > 0)) return [r(desde)];
  const n = Math.ceil((hasta - desde) / paso - 1e-9);
  return Array.from({ length: n + 1 }, (_, i) => r(desde + (i * (hasta - desde)) / n));
}

/** Ollaos en coordenadas de la terminada (cm, origen abajo a la izquierda, vista por el derecho). */
export function ollaosCortina(p: Puerta): Array<{ lado: LadoCortina; x: number; y: number }> {
  const m = medidasCortina(p), out: Array<{ lado: LadoCortina; x: number; y: number }> = [];
  for (const lado of LADOS_CORTINA) {
    const b = p.cortina!.bordes[lado], o = b.ollaos;
    if (!b.lleva.includes('ollaos') || !o) continue;
    const largo = lado === 'arriba' || lado === 'abajo' ? m.ancho : m.caida;
    const hasta = Math.min(largo, o.hasta ?? largo);
    for (const t of repartir(o.desde + o.distancia, hasta - o.distancia, o.paso)) {
      out.push(lado === 'izquierda' ? { lado, x: o.distancia, y: t } : lado === 'derecha' ? { lado, x: r(m.ancho - o.distancia), y: t }
        : lado === 'abajo' ? { lado, x: t, y: o.distancia } : { lado, x: t, y: r(m.caida - o.distancia) });
    }
  }
  return out;
}

export function ladoFijo(p: Puerta): 'izquierda' | 'derecha' | null {
  const b = p.cortina!.bordes, iz = b.izquierda.lleva.includes('atornillado'), de = b.derecha.lleva.includes('atornillado');
  return iz === de ? null : iz ? 'izquierda' : 'derecha';
}

/** Ruedas en x desde la izquierda de la terminada. Con un lado atornillado, punta a 15 y el resto repartidas desde
 * el lado fijo (05863); sin lado fijo, 10 y 15 en los extremos, 15 en la unión (05591). */
export function ruedasCortina(p: Puerta): number[] {
  const c = p.cortina!, L = medidasCortina(p).ancho, n = Math.max(0, Math.round(c.ruedas.cantidad));
  if (!c.bordes.arriba.lleva.includes('ruedas') || n === 0) return [];
  if (c.ruedas.posiciones?.length) return [...c.ruedas.posiciones].sort((a, b) => a - b);
  const fijo = ladoFijo(p), R = REGLAS_CORTINA.ruedas;
  if (fijo) {
    const d = Array.from({ length: n }, (_, i) => r(((i + 1) * (L - R.punta)) / n));
    return (fijo === 'izquierda' ? d : d.map(x => r(L - x))).sort((a, b) => a - b);
  }
  const unionIz = c.bordes.izquierda.lleva.includes('union');
  const iz = unionIz ? R.extremoUnion : R.extremo, de = unionIz ? R.extremo : R.extremoUnion;
  if (n === 1) return [r(L / 2)];
  return Array.from({ length: n }, (_, i) => r(iz + (i * (L - iz - de)) / (n - 1)));
}

const ABREVIATURA: Record<TipoBastilla, string> = { normal: 'B.N.', doble: 'B.D.', corte: 'AL CORTE', especial: '' };
const NOMBRE_LADO: Record<LadoCortina, string> = { arriba: 'ARRIBA', abajo: 'ABAJO', izquierda: 'IZQUIERDA', derecha: 'DERECHA' };
const ollaosDeLado = (p: Puerta, lado: LadoCortina) => ollaosCortina(p).filter(o => o.lado === lado).length;
export const mordazasDeLado = (p: Puerta, lado: LadoCortina) => p.cortina!.bordes[lado].mordazas?.cantidad ?? ollaosDeLado(p, lado);

/** Rótulo del borde en el plano, como los de la oficina (AR.26.05591). */
export function rotuloBorde(p: Puerta, lado: LadoCortina): string {
  const c = p.cortina!, b = c.bordes[lado];
  const partes = [b.bastilla === 'especial' ? `BASTILLA ${numeroCortina(b.medida)}` : ABREVIATURA[b.bastilla]];
  if (b.lleva.includes('ruedas')) partes.push(`${c.ruedas.cantidad} RUEDAS ${c.ruedas.marca}${c.ruedas.doble ? ' DOBLES' : ''}`);
  if (b.lleva.includes('ollaos') && b.ollaos) partes.push(`${ollaosDeLado(p, lado)} OLLAOS ${b.ollaos.modelo} CADA ${numeroCortina(b.ollaos.paso)} CM +/-`);
  if (b.lleva.includes('mordazas')) partes.push(`${mordazasDeLado(p, lado)} MORDAZAS`);
  if (b.lleva.includes('atornillado')) partes.push('ATORNILLADA A PARED');
  if (b.lleva.includes('union')) partes.push('UNIÓN');
  if (b.lleva.includes('bolsaTubo')) partes.push('BOLSA DE TUBO');
  if (b.lleva.includes('velcro')) partes.push('VELCRO');
  if (b.lleva.includes('tiraOjetes')) partes.push('TIRA CON OJETES');
  return partes.join(' + ');
}

const lista = (xs: number[]) => xs.length < 2 ? xs.map(numeroCortina).join('') : `${xs.slice(0, -1).map(numeroCortina).join(', ')} Y ${numeroCortina(xs.at(-1)!)}`;

/** Notas del plano: ruedas, mordazas y la nota libre de la ficha. */
export function notasCortina(p: Puerta): string[] {
  const c = p.cortina!, notas: string[] = [], ruedas = ruedasCortina(p), fijo = ladoFijo(p);
  if (ruedas.length) {
    const L = medidasCortina(p).ancho, desde = fijo === 'derecha' ? ruedas.map(x => r(L - x)).sort((a, b) => a - b) : ruedas;
    notas.push(`- ARRIBA: ${ruedas.length} RUEDAS ${c.ruedas.marca}${c.ruedas.doble ? ' DOBLES' : ''} A ${lista(desde)} CM ${fijo ? 'DEL LADO ATORNILLADO' : 'DESDE LA IZQUIERDA'}`);
  }
  for (const lado of LADOS_CORTINA) {
    const b = c.bordes[lado];
    if (b.lleva.includes('mordazas')) notas.push(`- ${mordazasDeLado(p, lado)} MORDAZAS CON CINTA DE ${numeroCortina(b.mordazas?.largoCinta ?? REGLAS_CORTINA.largoCinta)} CM (${NOMBRE_LADO[lado]})`);
  }
  for (const linea of (p.notaPlano ?? '').split('\n').map(x => x.trim()).filter(Boolean)) notas.push(linea.toUpperCase());
  return notas;
}

/** La otra lona de la pareja: izquierda y derecha cambiadas; las ruedas a mano, en espejo. */
export function espejoCortina(p: Puerta): Puerta {
  const c = p.cortina!, L = medidasCortina(p).ancho;
  return { ...p, cortina: { ...c, bordes: { ...c.bordes, izquierda: c.bordes.derecha, derecha: c.bordes.izquierda },
    ruedas: { ...c.ruedas, posiciones: c.ruedas.posiciones ? c.ruedas.posiciones.map(x => r(L - x)).sort((a, b) => a - b) : null } } };
}

/** Piezas de corte. Si la caída cortada no cabe en el rollo, empate a 2 cm: lona entera abajo y la tira arriba (05591). */
export function calcularCortina(p: Puerta): ResultadoPuerta {
  const avisos: AvisoPuerta[] = [], piezas: PiezaPuerta[] = [];
  const res: ResultadoPuerta = { version: 1, piezas, alternativasSaco: null, empates: [], uniones: [], bolsillo: null, avisos };
  const aviso = (codigo: string, texto: string, nivel: AvisoPuerta['nivel'] = 'error') => avisos.push({ codigo, texto, nivel });
  const positivo = (x: number) => Number.isFinite(x) && x > 0 && x <= 5000;
  const c = p.cortina;
  if (!c) { aviso('CORTINA', 'Falta la configuración de la cortina: vuelve a elegir el modelo.'); return res; }
  if (!p.confirmada) aviso('MODELO', 'Falta marcar «Confirmado con el pedido»: revisa medidas, bordes, ruedas y ollaos con la hoja.');
  if (!positivo(p.frente) || !positivo(p.alto)) aviso('MEDIDAS', 'Faltan el ancho y la caída de la cortina (en cm).');
  if (!Number.isInteger(p.cantidad) || p.cantidad < 1 || p.cantidad > 50) aviso('CANTIDAD', 'La cantidad de lonas iguales debe ser un entero entre 1 y 50.');
  if (!positivo(p.rollo)) aviso('ROLLO', 'Falta el ancho del rollo de la lona.');
  if (!p.material.trim() || !p.color.trim()) aviso('MATERIAL', 'Faltan el material o el color de la lona.');
  if (c.bordes.arriba.lleva.includes('ruedas') && !(c.ruedas.cantidad >= 1)) aviso('RUEDAS', 'Indica cuántas ruedas lleva la lona.');
  if (!p.of.trim() || p.of.trim().toUpperCase() === 'SIN OF') aviso('SIN_OF', 'Sin OF: se puede revisar, pero no se guardan archivos hasta poner la OF.', 'aviso');
  if (avisos.some(a => ['MEDIDAS', 'CANTIDAD', 'ROLLO'].includes(a.codigo))) return res;
  const m = medidasCortina(p), b = c.bordes;
  if (!(m.caida > 0) || !(m.ancho > 0)) { aviso('MEDIDAS', 'Con el descuento y el solape la lona se queda sin medida: revisa la caída y el ancho.'); return res; }
  const ollaos = ollaosCortina(p).map(o => ({ x: r(o.x + b.izquierda.medida), y: r(o.y + b.abajo.medida), r: REGLAS_CORTINA.radioOllao }));
  const material = `${p.material.trim()} ${p.color.trim()}`.trim(), of = p.of.trim() || 'SIN OF';
  const pieza = (nombre: string, alto: number, circulos: typeof ollaos, sinGiro: boolean): PiezaPuerta => ({
    id: `${nombre === 'Lona' ? 'pano-0' : 'pano-1'}-${nombre}`, nombre, clase: 'pano', ancho: m.anchoCorte, alto, cantidad: p.cantidad,
    material, rollo: p.rollo, of, radio: 0, contorno: [[0, 0], [m.anchoCorte, 0], [m.anchoCorte, alto], [0, alto]],
    marcas: [], textos: [], huecos: [], circulosMarca: circulos, ...(sinGiro ? { sinGiro: true } : {}) });
  if (m.altoCorte <= p.rollo) { piezas.push(pieza('Lona', m.altoCorte, ollaos, false)); return res; }
  const corteTira = r(p.rollo - c.empate), altoTira = r(m.altoCorte - corteTira);
  if (altoTira > p.rollo) aviso('NO_CABE', `La caída cortada de ${numeroCortina(m.altoCorte)} cm necesita más de un empate en el rollo de ${numeroCortina(p.rollo)} cm: prueba con un rollo más ancho.`);
  const tira = pieza('Tira del empate', altoTira, ollaos.filter(o => o.y > corteTira).map(o => ({ ...o, y: r(o.y - corteTira) })), false);
  const lona = pieza('Lona', p.rollo, ollaos.filter(o => o.y <= corteTira), true);
  // Mininúmeros en las esquinas del empate, como en las puertas (Iván, 04/12/2026).
  numerarBorde(tira, 1, 'abajo');
  numerarBorde(lona, 1, 'arriba');
  piezas.push(tira, lona);
  res.empates.push(p.rollo);
  res.uniones.push({ altura: corteTira, solape: c.empate });
  return res;
}

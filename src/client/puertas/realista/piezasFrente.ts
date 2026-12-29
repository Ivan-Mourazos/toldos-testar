import type { CotaAlzado, FormaAlzado, GeometriaAlzado, LineaAlzado, RectAlzado } from '../../../puertas/alzado.ts';
import { mediaBolsa } from '../../../puertas/enrolle/geometria.ts';
import { sacoIntegradoEnrollable, sacoPuerta } from '../../../puertas/saco.ts';
import { tiraLateralTgm } from '../../../puertas/tgm.ts';
import type { Puerta } from '../../../puertas/tipos.ts';

// La puerta terminada, vista de frente, sacada de las mismas formas que pinta el alzado: así el dibujo realista y sus
// cotas no pueden decir otra cosa. En cm, con la y hacia abajo. Aquí no hay three.js.

export interface EntradaFrente {
  y: number; alto: number;
  /** Centro y diámetro del tubo que lleva dentro. */
  eje: number; diametro: number;
  /** Lo que ocupa el bulto a cada lado del eje, hasta donde se juntan las dos lonas. */
  bulto: number;
}
export interface CajaFrente { x: number; y: number; ancho: number; alto: number }
export interface PiezasFrente {
  F: number; H: number;
  /** Alto de la lona y, con saco o faldilla, hasta dónde llega lo que cuelga. */
  lona: number; fondo: number;
  entradas: EntradaFrente[];
  /** `plano`: la faldilla, que cuelga sin relleno. */
  saco: (CajaFrente & { plano: boolean; deLona: boolean }) | null;
  /** El plástico: lo que se corta, soldado sobre la lona, y lo que se ve. */
  cristales: Array<{ corte: CajaFrente; visto: CajaFrente }>;
  varilla: { diametro: number; negra: boolean } | null;
  /** Tira de PVC de cada lado, en cm; 0 si no lleva. */
  tira: number;
  /** Distancia del borde a la soldadura del dobladillo lateral. */
  dobladillo: number;
  empates: number[];
  cotas: CotaAlzado[];
  vista: { xMin: number; yMin: number; ancho: number; alto: number };
}

const VARILLA = { negra: 0.45, blanca: 0.55 };
const GROSOR = 0.8; // mm de lona
const AIRE = 16; // cm por debajo del dibujo

/** De momento, las que llevan la configuración de TGM: TGM, Alvarellos y Puertas genéricas. */
export const admiteRealista = (p: Puerta) => p.modelo === 'PUERTAENR' && p.tgm !== undefined;

const esRect = (clase: string) => (f: FormaAlzado): f is RectAlzado => f.tipo === 'rect' && f.clase === clase;
const esLinea = (clase: string) => (f: FormaAlzado): f is LineaAlzado => f.tipo === 'linea' && f.clase === clase;

/** `libre`: cm de E.T. sin soldar entre el eje y ese borde. */
const bultoDe = (diametro: number, libre: number) =>
  mediaBolsa({ diametroEnrolle: 1, diametroTubo: diametro, grosor: GROSOR, altoPerfil: 0, anchoPerfil: 0, conFunda: true, mediaEntrada: Math.max(0, libre * 10) }).avance / 10;

/** `p` es la puerta que se pinta en el alzado, con sus E.T. ya puestas. */
export function piezasFrente(p: Puerta, { formas, F, H, vista }: GeometriaAlzado): PiezasFrente {
  const t = p.tgm!, soldadura = (t.ajustes.soldaduraEntrada ?? 20) / 10;
  const lona = formas.find(esRect('puerta-lona'))?.alto ?? H;
  const tubos = formas.filter(esLinea('puerta-tubo')).map(l => l.y1);
  const entrada = (y: number, alto: number, eje: number, diametro: number): EntradaFrente => {
    const lado = Math.min(eje - y, y + alto - eje);
    return { y, alto, eje, diametro, bulto: bultoDe(diametro, lado - soldadura) };
  };
  const entradas = formas.filter(esRect('puerta-entrada-alzado')).map(r => {
    const eje = tubos.find(y => y > r.y && y < r.y + r.alto);
    // Sin eje dibujado es la de arriba, que envuelve el tubo de enrolle en el borde.
    return eje === undefined ? entrada(r.y, r.alto, r.y + t.diametroEnrolle / 20, t.diametroEnrolle) : entrada(r.y, r.alto, eje, t.diametroTubo);
  });

  // En PVC los tubos de los extremos van en un doblez de la propia lona, que en el alzado sale desplegado.
  const doblez = formas.filter(esRect('puerta-pano')).filter(r => r.x === 0);
  const arriba = doblez.find(r => r.y < 0);
  if (arriba && arriba.alto > t.diametroEnrolle / 10) entradas.unshift(entrada(0, arriba.alto, t.diametroEnrolle / 20, t.diametroEnrolle));
  const { cierreBajo, marcaCierre } = p.enrollable;
  if (t.lona === 'pvc' && t.abajo === 'tubo' && cierreBajo && marcaCierre && marcaCierre - cierreBajo > t.diametroTubo / 10)
    entradas.push(entrada(H - (marcaCierre - cierreBajo), marcaCierre - cierreBajo, H - t.diametroTubo / 20, t.diametroTubo));

  const colgado = formas.find(esRect('puerta-saco'));
  const saco: PiezasFrente['saco'] = colgado
    ? { x: colgado.x, y: colgado.y, ancho: colgado.ancho, alto: colgado.alto, plano: Boolean(t.faldilla) && t.lona === 'pvc', deLona: false }
    : sacoIntegradoEnrollable(p) ? { x: 0, y: H - sacoPuerta(p).rematado, ancho: F, alto: sacoPuerta(p).rematado, plano: false, deLona: true } : null;
  const ventanas = formas.filter(esRect('puerta-ventana'));
  const cristales = formas.filter(esRect('puerta-cristal')).map(({ x, y, ancho, alto }) => {
    const corte = { x, y, ancho, alto }, v = ventanas.find(w => w.x >= x - 0.01 && w.y >= y - 0.01 && w.x + w.ancho <= x + ancho + 0.01 && w.y + w.alto <= y + alto + 0.01);
    return { corte, visto: v ? { x: v.x, y: v.y, ancho: v.ancho, alto: v.alto } : corte };
  });
  const fondo = Math.max(H, saco ? saco.y + saco.alto : 0);

  // Las cotas de la pieza terminada. Se quedan fuera las del patrón: dobladillos por fuera y el saco desplegado.
  const dentro = (x: number, y: number) => x > -0.01 && x < F + 0.01 && y > -0.01 && y < fondo + 0.01;
  const cotas = formas.filter((f): f is CotaAlzado => f.tipo === 'cota' && dentro(f.x1, f.y1) && dentro(f.x2, f.y2));
  const abajo = Math.max(fondo, ...cotas.map(c => c.x1 === c.x2 ? 0 : c.linea)) + AIRE;
  const negra = t.varilla !== 'blanca';
  return {
    F, H, lona, fondo, entradas, saco, cristales, cotas,
    varilla: formas.some(esLinea('puerta-varilla')) ? { diametro: negra ? VARILLA.negra : VARILLA.blanca, negra } : null,
    tira: tiraLateralTgm(p), dobladillo: t.laterales === 'bastilla' ? t.bastilla ?? 0 : 0,
    empates: [...new Set(formas.filter(esLinea('puerta-empate')).map(l => l.y1))],
    vista: { ...vista, alto: abajo - vista.yMin },
  };
}

/** Altura del bulto de una E.T. a `v` cm de su eje: arco pegado al tubo y recta hasta donde se juntan las lonas. */
export function relieveEntrada({ diametro, bulto }: Pick<EntradaFrente, 'diametro' | 'bulto'>, v: number): number {
  const r = diametro / 20 + GROSOR / 20, u = Math.abs(v), tangente = r * r / bulto;
  if (u >= bulto) return 0;
  if (u <= tangente || bulto <= r) return Math.sqrt(Math.max(0, r * r - u * u));
  return Math.sqrt(r * r - tangente * tangente) * (bulto - u) / (bulto - tangente);
}

/** Si el número de la cota cae encima de la lona, para que se lea sobre el color. */
export const sobreLona = ({ F, lona }: Pick<PiezasFrente, 'F' | 'lona'>, { texto: { x, y } }: CotaAlzado) => x > 0 && x < F && y > 0 && y < lona;

/** Tamaño de letra con el que ningún número de una cota vertical pisa la cota que tiene a su derecha. */
export function letraQueCabe(cotas: CotaAlzado[], letra: number, texto: (c: CotaAlzado) => string): number {
  const verticales = cotas.filter(c => c.x1 === c.x2);
  return Math.min(letra, ...verticales.filter(c => !c.texto.giro).flatMap(c => {
    const huecos = verticales.map(o => o.linea - c.texto.x).filter(h => h > 0);
    // Los números van al 85 % de la letra y cada cifra ocupa algo más de medio cuerpo; se deja un poco de aire.
    return huecos.length ? [Math.min(...huecos) * 0.94 / (texto(c).length * 0.53 * 0.85)] : [];
  }));
}

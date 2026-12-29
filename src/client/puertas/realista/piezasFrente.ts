import type { FormaAlzado, GeometriaAlzado, LineaAlzado, RectAlzado } from '../../../puertas/alzado.ts';
import { medidasTramoAraujo } from '../../../puertas/araujo.ts';
import { alturasTubos } from '../../../puertas/calcular.ts';
import { fichaDePuerta, usaCotasCliente } from '../../../puertas/clientes.ts';
import { mediaBolsa } from '../../../puertas/enrolle/geometria.ts';
import { desnivelSuelo, sacoIntegradoEnrollable, sacoPuerta } from '../../../puertas/saco.ts';
import { aumentoSantaPau, REGLAS_SANTA_PAU } from '../../../puertas/santapau.ts';
import { esSoloSaco } from '../../../puertas/soloSaco.ts';
import { tiraLateralTgm } from '../../../puertas/tgm.ts';
import type { Puerta, ResultadoPuerta, TuboEt } from '../../../puertas/tipos.ts';
import { huecoDeTubo, rotuloEntradas, SOLDADURA_MINIMA, tuboDeEntrada, tuboDelRotulo, type DatoTubo } from '../../../puertas/tuboEt.ts';
import { acotarFrente, type Acotado } from './cotasFrente';

// La puerta terminada, vista de frente, sacada de las mismas formas que pinta el alzado: así el dibujo realista y sus
// cotas no pueden decir otra cosa. En cm, con la y hacia abajo. Aquí no hay three.js.

export interface EntradaFrente {
  y: number; alto: number;
  /** Centro y diámetro del tubo que lleva dentro. */
  eje: number; diametro: number;
  /** En una pletina, su grueso en mm; `diametro` es entonces lo ancha que es. */
  grueso?: number;
  /** Lo que ocupa el bulto a cada lado del eje, hasta donde se juntan las dos lonas. */
  bulto: number;
  /** Solo si no va de lado a lado. */
  x?: number; ancho?: number;
  /** De dónde sale el tubo. Sin él, lo que lleva dentro no es un tubo de E.T. (la varilla de un canutillo). */
  dato?: DatoTubo;
}
export interface CajaFrente { x: number; y: number; ancho: number; alto: number }
/** Una lona. Todas las puertas son una sola, menos las de Araujo por tramos. */
export interface PanelFrente {
  /** Dónde cae su borde de arriba en el dibujo. */
  y0: number;
  F: number; H: number;
  /** Alto de la lona y, con saco o faldilla, hasta dónde llega lo que cuelga. */
  lona: number; fondo: number;
  entradas: EntradaFrente[];
  /** Cortes de cutter en las E.T., por donde se ve el tubo y pasan las cintas. */
  huecos: CajaFrente[];
  /** `plano`: la faldilla, que cuelga sin relleno. */
  saco: (CajaFrente & { plano: boolean; deLona: boolean }) | null;
  /** El tubo de la E.T. del bajo, que queda tapado por el saco. */
  tuboBajo: (Tubo & { y: number }) | null;
  /** El plástico: lo que se corta, soldado sobre la lona, y lo que se ve. */
  cristales: Array<{ corte: CajaFrente; visto: CajaFrente; radio: number }>;
  varillas: Array<{ y: number; diametro: number; negra: boolean }>;
  /** Tira de PVC de cada lado, en cm; 0 si no lleva. */
  tira: number;
  /** Distancia del borde a la soldadura del dobladillo lateral. */
  dobladillo: number;
  empates: number[];
  /** Autorreparable: cremallera a los dos lados y soldaduras verticales de los espaciadores. */
  cremallera: boolean; espaciadores: number[];
  /** Suelo inclinado: lo que el lado derecho acaba más arriba que el izquierdo. */
  desnivel: number;
  /** Ancho de los refuerzos que llevan las E.T. en cada punta. */
  refuerzo: number;
  /** Bolsillo: solo se marcan sus esquinas en la lona. */
  bolsillo: CajaFrente | null;
  /** Araujo: dónde va lo impreso. `y` es su línea de base. */
  rotulacion: { x: number; y: number; ancho: number } | null;
  /** Material de este tramo, si no es el de la puerta. */
  material?: string;
}
export interface DibujoFrente extends Acotado { paneles: PanelFrente[]; F: number; H: number; fondo: number }

const VARILLA = { negra: 0.45, blanca: 0.55 };
const GROSOR = 0.8; // mm de lona
const SOLDADURA = 2; // cm en cada borde de la E.T.
/** Si ni el dibujo ni la ficha dicen el tubo, el de 30. */
const TUBO = 30;
type Tubo = Pick<EntradaFrente, 'diametro' | 'grueso' | 'dato'>;
const conDato = (e: EntradaFrente, dato: EntradaFrente['dato']): EntradaFrente => ({ ...e, dato });

/** Las puertas que se ven colgadas: ni abrigos, ni lonas de cortina, ni el saco solo. */
export const admiteRealista = (p: Puerta) => ['PUERTAENR', 'PUERTAPLE', 'PUERTAUTO'].includes(p.modelo) && !esSoloSaco(p);

const esRect = (clase: string) => (f: FormaAlzado): f is RectAlzado => f.tipo === 'rect' && f.clase === clase;
const esLinea = (clase: string) => (f: FormaAlzado): f is LineaAlzado => f.tipo === 'linea' && f.clase === clase;
const caja = ({ x, y, ancho, alto }: CajaFrente): CajaFrente => ({ x, y, ancho, alto });

/** `libre`: cm de E.T. sin soldar entre el eje y ese borde. */
const bultoDe = (diametro: number, libre: number) =>
  mediaBolsa({ diametroEnrolle: 1, diametroTubo: diametro, grosor: GROSOR, altoPerfil: 0, anchoPerfil: 0, conFunda: true, mediaEntrada: Math.max(0, libre * 10) }).avance / 10;
const entrada = (y: number, alto: number, eje: number, diametro: number, soldadura = SOLDADURA): EntradaFrente =>
  ({ y, alto, eje, diametro, bulto: bultoDe(diametro, Math.min(eje - y, y + alto - eje) - Math.max(SOLDADURA_MINIMA, Math.min(soldadura, (alto - huecoDeTubo({ diametro })) / 2))) });
/** La misma E.T. con el tubo que toca. La lona se ciñe al canto de la pletina. */
const conTubo = (e: EntradaFrente, tubo: TuboEt | null | undefined): EntradaFrente => !tubo ? e : !tubo.grueso ? { ...e, ...entrada(e.y, e.alto, e.eje, tubo.diametro) }
  : { ...e, ...tubo, bulto: Math.min(e.alto / 2 - 0.5, tubo.diametro / 20 + tubo.grueso * 0.06) };
/** Sin dato en la hoja: el que se haya escrito y, si no, el que se le supone. */
const conEscrito = (p: Puerta, e: EntradaFrente, dato: DatoTubo): EntradaFrente => p.tuboEt ? conDato(conTubo(e, p.tuboEt), 'escrito') : conDato(e, dato);
/** El tubo va en un doblez, pegado al borde de arriba o al de abajo. */
const doblezArriba = (alto: number, diametro: number, y = 0) => entrada(y, alto, y + diametro / 20, diametro);
const doblezAbajo = (fin: number, alto: number, diametro: number) => entrada(fin - alto, alto, fin - diametro / 20, diametro);

function cristalesDe(formas: FormaAlzado[], y0 = 0): PanelFrente['cristales'] {
  const ventanas = formas.filter(esRect('puerta-ventana'));
  return formas.filter(esRect('puerta-cristal')).map(c => {
    const v = ventanas.find(w => w.x >= c.x - 0.01 && w.y >= c.y - 0.01 && w.x + w.ancho <= c.x + c.ancho + 0.01 && w.y + w.alto <= c.y + c.alto + 0.01) ?? c;
    return { corte: { ...caja(c), y: c.y - y0 }, visto: { ...caja(v), y: v.y - y0 }, radio: v.radio ?? 0 };
  });
}
const liso = (F: number, H: number): PanelFrente => ({ y0: 0, F, H, lona: H, fondo: H, entradas: [], huecos: [], saco: null, tuboBajo: null, cristales: [], varillas: [],
  tira: 0, dobladillo: 0, empates: [], cremallera: false, espaciadores: [], desnivel: 0, refuerzo: 0, bolsillo: null, rotulacion: null });

function panelTgm(p: Puerta, { formas, F, H }: GeometriaAlzado): PanelFrente {
  const t = p.tgm!, soldadura = (t.ajustes.soldaduraEntrada ?? 20) / 10;
  const lona = formas.find(esRect('puerta-lona'))?.alto ?? H;
  const tubos = formas.filter(esLinea('puerta-tubo')).map(l => l.y1);
  const entradas = formas.filter(esRect('puerta-entrada-alzado')).map(r => {
    const eje = tubos.find(y => y > r.y && y < r.y + r.alto);
    // Sin eje dibujado es la de arriba, que envuelve el tubo de enrolle en el borde.
    return eje === undefined ? entrada(r.y, r.alto, r.y + t.diametroEnrolle / 20, t.diametroEnrolle, soldadura) : entrada(r.y, r.alto, eje, t.diametroTubo, soldadura);
  });

  // En PVC los tubos de los extremos van en un doblez de la propia lona, que en el alzado sale desplegado.
  const doblez = formas.filter(esRect('puerta-pano')).filter(r => r.x === 0);
  const arriba = doblez.find(r => r.y < 0);
  if (arriba && arriba.alto > t.diametroEnrolle / 10) entradas.unshift(entrada(0, arriba.alto, t.diametroEnrolle / 20, t.diametroEnrolle, soldadura));
  const { cierreBajo, marcaCierre } = p.enrollable;
  if (t.lona === 'pvc' && t.abajo === 'tubo' && cierreBajo && marcaCierre && marcaCierre - cierreBajo > t.diametroTubo / 10)
    entradas.push(entrada(H - (marcaCierre - cierreBajo), marcaCierre - cierreBajo, H - t.diametroTubo / 20, t.diametroTubo, soldadura));

  const colgado = formas.find(esRect('puerta-saco'));
  const saco: PanelFrente['saco'] = colgado
    ? { ...caja(colgado), plano: Boolean(t.faldilla) && t.lona === 'pvc', deLona: false }
    : sacoIntegradoEnrollable(p) ? { x: 0, y: H - sacoPuerta(p).rematado, ancho: F, alto: sacoPuerta(p).rematado, plano: false, deLona: true } : null;
  const negra = t.varilla !== 'blanca';
  // En las genéricas el tubo es el de la ficha: el plano tampoco lo rotula. El de enrolle no se sabe.
  const rotulada = (e: EntradaFrente) => !usaCotasCliente(p) ? conDato(e, 'sabido') : e.diametro === t.diametroTubo ? conEscrito(p, e, 'deducido') : e;
  return { ...liso(F, H), lona, fondo: Math.max(H, saco ? saco.y + saco.alto : 0), entradas: entradas.map(rotulada), saco, cristales: cristalesDe(formas),
    varillas: formas.some(esLinea('puerta-varilla')) ? [{ y: 0, diametro: negra ? VARILLA.negra : VARILLA.blanca, negra }] : [],
    tira: tiraLateralTgm(p), dobladillo: t.laterales === 'bastilla' ? t.bastilla ?? 0 : 0,
    empates: [...new Set(formas.filter(esLinea('puerta-empate')).map(l => l.y1))] };
}

/** Portanova y las genéricas que siguen su confección, Belts, Puertas Luz y Santa Pau. */
function panelCliente(p: Puerta, { formas, F, H }: GeometriaAlzado): PanelFrente {
  const { belts: b, puertasluz: luz, santapau: sp } = p, ple = p.modelo === 'PUERTAPLE', auto = p.modelo === 'PUERTAUTO';
  const desnivel = desnivelSuelo(p), panel: PanelFrente = { ...liso(F, H), desnivel, fondo: Math.max(H, H - desnivel), cristales: cristalesDe(formas) };
  const alturas = ple ? alturasTubos(p) : p.entradas.map(e => e.altura);
  const deLista = (anchoEt: number, rotulo?: string) => p.entradas.map((e, i) => {
    const alto = e.alto || anchoEt, eje = H - (alturas[i] ?? e.altura);
    const { tubo, dato } = tuboDeEntrada(alto, rotulo, p.tuboEt);
    return { ...conTubo(entrada(eje - alto / 2, alto, eje, e.diametro || TUBO), tubo), dato, ...(e.largo > 0 && e.largo < F - 1 ? { x: 0, ancho: e.largo } : {}) };
  });
  const saco = (alto: number): PanelFrente['saco'] => alto > 0 ? { x: 0, y: H - alto, ancho: F, alto, plano: false, deLona: false } : null;
  const varilla = { y: 0, diametro: VARILLA.negra, negra: true };
  let tuboArriba: TuboEt | null = null;

  if (sp) {
    const v = p.ventanas[0];
    panel.entradas = deLista(9);
    panel.refuerzo = sp.refuerzos ? sp.anchoRefuerzo ?? REGLAS_SANTA_PAU.anchoRefuerzo : 0;
    // El faldón se suelda por el derecho a la altura de arriba del velcro, abraza el tubo y se pega por el revés.
    panel.saco = saco(20 - aumentoSantaPau(sp));
    panel.varillas = [{ ...varilla, diametro: VARILLA.blanca }];
    panel.cristales = v ? [{ corte: { x: Math.max(0, v.x - 2), y: H - v.y - v.alto - 2, ancho: Math.min(F, v.ancho + 4), alto: v.alto + 4 }, visto: { x: v.x, y: H - v.y - v.alto, ancho: v.ancho, alto: v.alto }, radio: 0 }] : [];
  } else if (luz?.variante === 'transparente') {
    panel.saco = saco(luz.altoFaldon);
    panel.varillas = [varilla];
    // Entre cristal y cristal, la tira de lona con su tubo: el alzado la marca con una raya de lado a lado.
    panel.entradas = formas.filter(esLinea('puerta-marca')).filter(l => l.x1 === 0 && l.x2 === F && l.y1 === l.y2 && l.y1 < H - luz.altoFaldon).map(l => {
      const { tubo, dato } = tuboDeEntrada(6, undefined, p.tuboEt);
      return conDato(conTubo(entrada(l.y1 - 3, 6, l.y1, TUBO, 1), tubo), dato);
    });
  } else if (b || luz) {
    const rotulo = rotuloEntradas(p);
    panel.entradas = deLista(b?.anchoEt ?? luz!.anchoEt, rotulo);
    tuboArriba = tuboDelRotulo(rotulo);
    if (b) {
      // El saco va doblado y soldado con la E.T. de abajo, en su misma soldadura, y cuelga por debajo de ella. El alto
      // de la puerta se mide hasta el bajo de esa E.T.
      panel.saco = b.altoSaco > 0 ? { x: 0, y: H - b.bajoEt, ancho: F, alto: b.altoSaco / 2, plano: false, deLona: false } : null;
      if (panel.saco) panel.fondo = Math.max(H, panel.saco.y + panel.saco.alto);
      const bajo = b.bajoEt > 0 ? tuboDelRotulo(b.etiquetaEtInferior) : null;
      if (bajo) panel.tuboBajo = { ...bajo, dato: 'sabido', y: H - b.bajoEt / 2 };
    } else {
      panel.saco = saco(luz!.altoFaldon);
      if (luz!.bajoEt > 0) panel.tuboBajo = { diametro: 40, dato: 'sabido', y: H - luz!.altoFaldon / 2 };
    }
    if (!ple && (b ?? luz!).cabecera !== 'corte') panel.varillas = [varilla];
  } else {
    const colgado = formas.find(esRect('puerta-saco'));
    const tubos = formas.filter(esLinea('puerta-tubo')).map(l => l.y1);
    panel.entradas = formas.filter(esRect('puerta-entrada-alzado')).flatMap(r => {
      const eje = tubos.find(y => y > r.y && y < r.y + r.alto);
      if (eje === undefined) return auto ? [{ ...conEscrito(p, entrada(r.y, r.alto, r.y + r.alto / 2, TUBO), 'falta'), x: r.x, ancho: r.ancho }] : [];
      const e = p.entradas.reduce((a, c, i) => Math.abs(H - alturas[i] - eje) < Math.abs(a.d) ? { d: H - alturas[i] - eje, diametro: c.diametro } : a, { d: Infinity, diametro: TUBO });
      return [conDato(entrada(r.y, r.alto, eje, e.diametro || TUBO), 'sabido')];
    });
    panel.saco = colgado ? { ...caja(colgado), plano: false, deLona: false } : desnivel && !p.enrollable.sinSaco ? saco(sacoPuerta(p).rematado) : null;
    if (!ple && !auto) panel.varillas = [varilla];
  }
  // El bolsillo de arriba se acota desplegado y se cose por la mitad: terminado queda la mitad.
  // Portanova lo rotula siempre de Ø30.
  if (ple && p.apilable.bolsillo > 0) panel.entradas.unshift(conDato(doblezArriba(p.apilable.bolsillo / 2, tuboArriba?.diametro ?? p.tuboEt?.diametro ?? TUBO), tuboArriba || !b && !luz ? 'sabido' : p.tuboEt ? 'escrito' : 'falta'));

  panel.huecos = [...formas.filter(esRect('puerta-hueco-alzado')), ...formas.filter(esRect('puerta-ventana puerta-entrada-tubo'))].map(h => {
    // Los de las puntas van abiertos: la E.T. se corta hasta el borde.
    const x = h.x <= 1.01 ? 0 : h.x, fin = h.x + h.ancho >= F - 2.01 ? F : h.x + h.ancho;
    return { ...caja(h), x, ancho: fin - x };
  });
  const lineasAuto = [...new Set(formas.filter(esLinea('puerta-empate-autorreparable')).map(l => l.y1))].sort((u, v) => u - v);
  panel.empates = auto ? lineasAuto.filter((_, i) => i % 2 === 0).map((y, i) => (y + lineasAuto[2 * i + 1]) / 2)
    : [...new Set(formas.filter(esLinea('puerta-empate')).map(l => l.y1))];
  if (auto) {
    const d = p.autorreparable.distanciaEspaciador ?? 10;
    panel.cremallera = true;
    panel.espaciadores = [d, F - d, ...formas.filter(f => esLinea('puerta-espaciador-central')(f) || esLinea('puerta-espaciador-central-marca')(f)).map(f => (f as LineaAlzado).x1)];
  }
  return panel;
}

/** Araujo: cada tramo o bolsa es una lona aparte, colocada donde la pone el alzado. */
function panelesAraujo(p: Puerta, { formas }: GeometriaAlzado): PanelFrente[] {
  const a = p.araujo!, perfil = fichaDePuerta(p).perfiles[a.perfil], panos = formas.filter(esRect('puerta-pano'));
  return a.tramos.filter(t => t.frente > 0 && t.alto > 0).flatMap((t, i) => {
    const pano = panos[i];
    if (!pano || !perfil) return [];
    const y0 = pano.y + medidasTramoAraujo(t, perfil).arriba.referencia, H = t.alto, bolsa = t.tipo === 'bolsa', r = t.rotulacion;
    const suyas = formas.filter(f => f.tipo === 'rect' && f.y >= pano.y && f.y + f.alto <= pano.y + pano.alto);
    const entradas = [...(t.entradas ?? []).map(e => conEscrito(p, entrada(H - e.altura - e.ancho / 2, e.ancho, H - e.altura, TUBO), 'falta')),
      ...(a.forma === 'continua' && !bolsa ? p.entradas.map(e => entrada(H - e.altura - e.alto / 2, e.alto, H - e.altura, e.diametro || TUBO)).map(e => conEscrito(p, e, 'falta')) : [])];
    // Cada extremo va doblado y soldado en su marca, con la varilla o el tubo dentro.
    const m = medidasTramoAraujo(t, perfil), diametro = (e: typeof t.arriba) => e?.tipo === 'et' ? p.tuboEt?.diametro ?? TUBO : VARILLA.blanca * 10;
    const remate = (x: typeof t.arriba, e: EntradaFrente) => x?.tipo === 'et' ? conDato(e, p.tuboEt ? 'escrito' : 'falta') : e;
    entradas.push(remate(t.arriba, doblezArriba(m.arriba.marca - m.arriba.referencia, diametro(t.arriba))), remate(t.abajo, doblezAbajo(H, m.abajo.marca - m.abajo.referencia, diametro(t.abajo))));
    return [{ ...liso(t.frente, H), y0, entradas, cristales: cristalesDe(suyas, y0),
      rotulacion: r ? { x: t.frente - r.desdeDerecha - r.ancho, y: H - (r.centrada ? H / 2 : r.desdeBajo ?? 8), ancho: r.ancho } : null,
      ...(t.material || bolsa ? { material: t.material || p.materialSaco } : {}) }];
  });
}

/** `p` es la puerta que se pinta en el alzado, con sus E.T. ya puestas; `aumento` agranda los números. */
export function dibujoFrente(p: Puerta, g: GeometriaAlzado, resultado?: ResultadoPuerta, aumento = 1): DibujoFrente {
  const paneles = p.araujo ? panelesAraujo(p, g) : [p.tgm ? panelTgm(p, g) : panelCliente(p, g)], b = resultado?.bolsillo;
  if (b && paneles.length === 1) paneles[0].bolsillo = { x: b.x, y: g.H - b.y - b.alto, ancho: b.ancho, alto: b.alto };
  const acotado = acotarFrente(g.formas, paneles, {
    aumento,
    bolsilloCortado: p.modelo === 'PUERTAPLE' ? p.apilable.bolsillo : 0,
    // Puertas Luz acota ahí la soldadura del faldón; Araujo, para imprimir, mide las marcas desde el corte.
    soloDeCorte: c => Boolean(p.puertasluz) && c.linea === -16 || Boolean(p.araujo) && c.linea > 0 && c.linea > Math.max(...paneles.map(q => q.F)) && !paneles.some(q => Math.abs(c.valor - q.H) < 0.01),
  });
  return { ...acotado, paneles, F: Math.max(1, ...paneles.map(q => q.F)), H: p.araujo ? paneles.reduce((s, q) => s + q.H, 0) : g.H,
    fondo: Math.max(1, ...paneles.map(q => q.y0 + q.fondo)) };
}

/** Altura del bulto de una E.T. a `v` cm de su eje: arco pegado al tubo y recta hasta donde se juntan las lonas. */
export function relieveEntrada({ diametro, grueso, bulto }: Pick<EntradaFrente, 'diametro' | 'grueso' | 'bulto'>, v: number): number {
  if (grueso) {
    const canto = diametro / 20, caida = Math.min(1, Math.max(0, (Math.abs(v) - canto) / Math.max(0.1, bulto - canto)));
    return (grueso / 20 + GROSOR / 20) * (1 + Math.cos(Math.PI * caida)) / 2;
  }
  const r = diametro / 20 + GROSOR / 20, u = Math.abs(v), tangente = r * r / bulto;
  if (u >= bulto) return 0;
  if (u <= tangente || bulto <= r) return Math.sqrt(Math.max(0, r * r - u * u));
  return Math.sqrt(r * r - tangente * tangente) * (bulto - u) / (bulto - tangente);
}

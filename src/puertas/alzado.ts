import { alturasTubos, calcularPuerta, desfaseCintas, solapeEntradaEnrollable } from './calcular.ts';
import { esSoloSaco, puertaDelSaco } from './soloSaco.ts';
import { huecosSinEscuadrado, llevaEscuadrado } from './escuadrado.ts';
import { abajoRejillaTgm, aumentoArribaTgm, conTramoMaximo, envoltorioTgm, rayasSoldaduraEtTgm, SANDWICH_ENROLLE, tiraLateralTgm } from './tgm.ts';
import { alzadoAraujo } from './alzadoAraujo.ts';
import { alzadoBelts, alzadoPuertasLuz } from './alzadoBeltsLuz.ts';
import { alzadoSantaPau } from './alzadoSantaPau.ts';
import { colocarTextosPuerta } from './textosPlano.ts';
import { bajoDobleSaco, desnivelSuelo, envoltorioDobleSaco, pestanaDerecha, rotuloSaco, sacoIntegradoEnrollable, sacoPuerta, anchoSoldaduraSacoEnrollable } from './saco.ts';
import { anchoAnadidoSystemDock, medidaSystemDock, REGLAS_SYSTEM_DOCK, varillaSystemDock } from './systemDock.ts';
import { anchoCristalVentanal, NOTA_CACHOS_CRISTAL, NOTA_CACHOS_REJILLA, notaPlanoEnrollable, panoContinuoEnrollable, ventanalesEnrollable } from './ventanalesEnrollable.ts';
import { flechaEmpate } from './marcasEmpate.ts';
import { notaPlanoApilable, ventanalesApilable } from './ventanalesApilable.ts';
import type { Hueco, Puerta, Punto, ResultadoPuerta } from './tipos.ts';
import type { LienzoEnrollable } from './planoEnrollable.ts';

// El alzado de una puerta como dibujo puro, en cm y con la y hacia abajo (como el SVG): lo pinta la pantalla
// (AlzadoPuerta.tsx) y lo pasa al plano DWG src/puertas/plano.ts, así lo que se revisa en la web es lo que
// sale en el plano. El orden de las formas es el de pintado.

export interface RectAlzado { tipo: 'rect'; clase: string; x: number; y: number; ancho: number; alto: number; radio?: number }
export interface LineaAlzado { tipo: 'linea'; clase: string; x1: number; y1: number; x2: number; y2: number; trazos?: string }
export interface PoligonoAlzado { tipo: 'poligono'; clase: string; puntos: Punto[] }
export interface PolilineaAlzado { tipo: 'polilinea'; clase: string; puntos: Punto[] }
export interface TextoAlzado {
  tipo: 'texto';
  clase?: string;
  x: number;
  y: number;
  lineas: string[];
  ancla: 'start' | 'middle' | 'end';
  /** Solo los textos de taller lo llevan (los demás, la letra del CSS). */
  tamano?: number;
  /** Solo en pantalla: tope de letra para que la nota, ya en mm, no pise la de al lado. */
  tamanoMaximo?: number;
  /** Ancla vertical del texto CAD cuando se conserva su lienzo. */
  alineacionVertical?: 'hanging' | 'middle' | 'auto';
  /** Grados como en el SVG (−90: se lee de abajo arriba). */
  giro?: number;
  /** Texto de taller: va en su grupo, con su línea guía si está fuera de la puerta. */
  taller?: { guia: [number, number, number, number] | null };
}
/**
 * Una cota: de (x1, y1) a (x2, y2) es lo medido; `linea` es la x de la línea de cota si es vertical o su y si
 * es horizontal; `marcas`, medio largo de las rayitas de los extremos (0 si no lleva). `prefijo` (D, T) y
 * `sufijo` (« cm») solo se escriben; el número es `valor`.
 */
export interface CotaAlzado {
  tipo: 'cota';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  linea: number;
  valor: number;
  /** Rótulo de un detalle esquemático de oficina, que no es un patrón de corte. */
  rotulo?: string;
  prefijo?: string;
  sufijo?: string;
  marcas: number;
  /** Estilo real del plano: las cadenas pequeñas no dependen de la longitud medida. */
  estilo?: 'XERA 15' | 'XERAL' | 'XERAL 5' | 'XERAL 14';
  tamanoTexto?: number;
  /** `fijar` conserva en el DWG esta posición de texto fuera de una cota corta. */
  texto: { x: number; y: number; ancla: 'start' | 'middle' | 'end'; giro?: number; clase?: string; fijar?: boolean };
}
export type FormaAlzado = RectAlzado | LineaAlzado | PoligonoAlzado | PolilineaAlzado | TextoAlzado | CotaAlzado;

export interface GeometriaAlzado {
  /** Santa Pau conserva entidades CAD de oficina (bloques, arcos y tramas). */
  cad?: LienzoEnrollable;
  formas: FormaAlzado[];
  vista: { xMin: number; yMin: number; ancho: number; alto: number };
  /** La letra base del dibujo (cm), la que usa el CSS para los textos sin tamaño. */
  letraBase: number;
  /** Frente y alto con que se ha dibujado (400 si faltan). */
  F: number;
  H: number;
  /** ARAUJO: ampliar cada pieza para leer las cotas de varios tramos separados. */
  vistas?: Array<{ nombre: string; xMin: number; yMin: number; ancho: number; alto: number }>;
  grupos?: FormaAlzado[][];
}

export const numAlzado = (x: number) => x.toLocaleString('es-ES', { maximumFractionDigits: 2 });

/** Lo que se lee en una cota: «D 60», «172 cm», «7,5». */
export const textoCota = (c: CotaAlzado) => c.rotulo ?? `${c.prefijo ? `${c.prefijo} ` : ''}${numAlzado(c.valor)}${c.sufijo ?? ''}`;

export const esVertical = (c: Pick<CotaAlzado, 'x1' | 'x2' | 'y1' | 'y2'>) => Math.abs(c.x1 - c.x2) < 1e-9 && Math.abs(c.y1 - c.y2) > 1e-9;

/** Saco solo (Iván, 11/12/2026): la pieza desplegada que la puerta de relleno dibuja bajo su bajo, sin la puerta. */
function alzadoDelSaco(p: Puerta, letra: string): GeometriaAlzado {
  const relleno = puertaDelSaco(p);
  const g = geometriaAlzado(relleno, calcularPuerta(relleno), letra);
  const alturas = (f: FormaAlzado): number[] => f.tipo === 'rect' ? [f.y, f.y + f.alto] : f.tipo === 'linea' ? [f.y1, f.y2]
    : f.tipo === 'poligono' || f.tipo === 'polilinea' ? f.puntos.map(q => q[1]) : f.tipo === 'texto' ? [f.y] : [f.y1, f.y2];
  const formas = g.formas.filter(f => Math.min(...alturas(f)) > g.H + 5
    && !(f.tipo === 'texto' && /CACHOS|ESCUADRARLO/.test(f.lineas.join(' '))));
  const ys = formas.flatMap(alturas), yMin = Math.min(...ys) - 30, yMax = Math.max(...ys) + 30;
  return { ...g, formas, vista: { ...g.vista, yMin, alto: yMax - yMin } };
}

export function geometriaAlzado(p: Puerta, resultado: ResultadoPuerta, letra = 'A'): GeometriaAlzado {
  if (esSoloSaco(p)) return alzadoDelSaco(p, letra);
  if (p.santapau) return alzadoSantaPau(p,resultado,letra);
  if (p.belts) return alzadoBelts(p, resultado, letra);
  if (p.puertasluz) return alzadoPuertasLuz(p, resultado, letra);
  if (p.araujo) return alzadoAraujo(p, letra);
  if (p.modelo === 'SYSTEMDOCK') return alzadoSystemDock(p);
  const F = p.frente > 0 ? p.frente : 400;
  const H = p.alto > 0 ? p.alto : 400;
  const desnivel = desnivelSuelo(p), altoDerecho = H - desnivel;
  const enr = p.modelo === 'PUERTAENR';
  const sinSaco = enr && p.enrollable.sinSaco;
  const envoltorio = envoltorioTgm(p);
  // Rejilla TGM (AR2605499, plano de Jaime): la lona acaba sobre la E.T. sándwich y, debajo, cuelga el saco de PVC.
  const rejilla = enr ? abajoRejillaTgm(p) : null;
  const pie = H - (rejilla?.bajoLona ?? envoltorio?.bajoLona ?? 0);
  const bastilla = p.tgm?.laterales === 'bastilla' ? p.tgm.bastilla ?? 0 : 0;
  const pvcTgm = enr && p.tgm?.lona === 'pvc';
  const ple = p.modelo === 'PUERTAPLE';
  const auto = p.modelo === 'PUERTAUTO';
  const margen = llevaEscuadrado(p) ? 1 : 0;
  const formas: FormaAlzado[] = [];
  const rect = (clase: string, x: number, y: number, ancho: number, alto: number, radio?: number) =>
    formas.push({ tipo: 'rect', clase, x, y, ancho, alto, ...(radio ? { radio } : {}) });
  const linea = (clase: string, x1: number, y1: number, x2: number, y2: number, trazos?: string) =>
    formas.push({ tipo: 'linea', clase, x1, y1, x2, y2, ...(trazos ? { trazos } : {}) });
  const texto = (valor: string, x: number, y: number, ancla: TextoAlzado['ancla'], clase?: string) =>
    formas.push({ tipo: 'texto', x, y, lineas: [valor], ancla, ...(clase ? { clase } : {}) });
  const cota = (c: Omit<CotaAlzado, 'tipo' | 'texto'> & { texto: Omit<CotaAlzado['texto'], 'clase'> & { clase?: string | null } }) =>
    formas.push({ ...c, tipo: 'cota', texto: { ...c.texto, clase: c.texto.clase === null ? undefined : c.texto.clase ?? 'puerta-cota-texto' } } as CotaAlzado);
  const marca = (y: number, sentido = 1, desde = p.margenMarcas, hasta = F - p.margenMarcas) => {
    linea('puerta-rotulador', desde, y, hasta, y);
    const x = (desde + hasta) / 2;
    formas.push({ tipo: 'polilinea', clase: 'puerta-rotulador',
      puntos: [[x, y], [x, y + sentido], [x - 0.8, y + sentido], [x, y + sentido * 2.53205], [x + 0.8, y + sentido], [x, y + sentido]] });
  };
  const nota = (valor: string, x: number, y: number, tamano: number, guia?: [number, number, number, number]) =>
    formas.push({ tipo: 'texto', x, y, tamano, lineas: [valor], ancla: 'middle', taller: { guia: guia ?? null } });

  const tubos = ple ? alturasTubos(p) : p.entradas.map(t => t.altura);
  // Sin ventanal (puerta ciega), como si no hubiera T: un solo paño.
  const T = enr && p.enrollable.T > 0 && !panoContinuoEnrollable(p) ? p.enrollable.T : 0;
  const ventanales = enr && T > 0 ? ventanalesEnrollable(p) : [];
  const ventanalesPle = ple ? ventanalesApilable(p, tubos).ventanales : [];
  const ejesVentanal = [T];
  for (const v of ventanales) ejesVentanal.push(ejesVentanal.at(-1)! + v.D);
  const D = p.enrollable.D;
  // La autorreparable acota el saco con sus 2 de soldadura encima (14 con el de 120 de antes). La enrollable dibuja
  // también los 2 de soldar, pero acota lo libre bajo el paño (Iván, 24/10/2026).
  const soldaduraSaco = enr ? anchoSoldaduraSacoEnrollable(p) : 2;
  const sacoIntegrado = enr ? sacoIntegradoEnrollable(p) : null;
  const saco = sacoPuerta(p), hSaco = auto || enr ? saco.rematado + soldaduraSaco : saco.rematado, hCota = enr ? saco.rematado : hSaco;

  // Cadena derecha de pasos verticales (suma exactamente H; sin duplicar H).
  const hitosDerecha = ple
    ? [0, ...tubos, H]
    : enr
      ? [...new Set([0, ...tubos, ...(envoltorio ? [envoltorio.eje] : []), ...(rejilla ? p.tgm?.arriba === 'et' ? [rejilla.colgado] : [rejilla.colgado, rejilla.bajoLona] : []), ...(ventanales.length ? ejesVentanal.map(y => H - y) : []), H])]
          .filter(y => y >= 0 && y <= H)
          .sort((a, b) => a - b)
      // Autorreparable: la soldadura del saco y los empates, desde su rematado (antes 14 y +12 fijos, del rematado de 12).
      : [...new Set([0, hSaco, ...p.autorreparable.empates.map(e => e + saco.rematado), H])]
          .filter(y => y >= 0 && y <= H)
          .sort((a, b) => a - b);

  const tuboParteT = enr && T > 0 && tubos.some(y => y > H - T + 0.1 && y < H - 0.1);
  const xCadena = F + 34;
  const xCotaT = F + 64;
  const xAltoTotal = enr ? F + (tuboParteT ? 96 : 74) : -36;

  // Bandas de entrada de tubo con sus cotas de alto a la izquierda (sin duplicar ejes del ventanal)
  const bandasIzquierda: Array<{ y: number; alto: number }> = enr
    ? [
        // Iván, 19/11/2026: de los ejes del ventanal solo los de entre ventanales (la web los corta sola); el de
        // arriba y el de abajo, solo si su E.T. está en «Entradas de tubo», para que no parezcan puestas sin estarlo.
        ...ejesVentanal.slice(1, -1),
        ...tubos.map(altura => H - altura),
      ]
        .filter(y => !(p.enrollable.sinEtArriba && Math.abs(y - T) < .01)
          && !(p.enrollable.sinEtAbajo && Math.abs(y - ejesVentanal.at(-1)!) < .01))
        .filter((y, idx, arr) => y > 0 && y < H && arr.findIndex(v => Math.abs(v - y) < 0.5) === idx)
        .sort((a, b) => a - b)
        .map(y => ({ y, alto: p.tgm?.anchoEt ?? 7.5 }))
    : ple
      ? tubos.map((altura, i) => ({
          y: H - altura,
          alto: p.entradas[i]?.alto || (p.entradas[i]?.diametro === 42 ? 13.5 : 12),
        }))
      : [];

  // Pieza desplegada del saco debajo del alzado
  const doble = ple && p.apilable.doble;
  const bajoDoble = doble ? -bajoDobleSaco(p) : 0;
  const yDesplegado = Math.max(H,altoDerecho) + (doble ? bajoDoble + 52 : 48);
  const env = envoltorioDobleSaco(p), hCorteSaco = doble ? env.corte : saco.corte;
  const pestanaSaco = enr ? 6.5 : auto ? 0 : doble ? env.pestana : 10;
  const altoPestana = doble ? env.altoPestana : saco.altoPestana;
  const wSaco = doble ? Math.max(20, F - 6) : F;

  const textosTaller = colocarTextosPuerta({ ...p, frente: F, alto: H }, resultado)
    .filter(t => !sinSaco || (t.id !== 'saco' && t.id !== 'soldar-saco'));
  const xMin = Math.min(desnivel ? -116 : envoltorio ? -80 : -56, ...textosTaller.map(t => t.x - 8));
  const yMin = -62;
  const anchoVista = Math.max(F + (desnivel ? 150 : 110), ...textosTaller.map(t => t.x + t.ancho + 8)) - xMin;
  const altoVista = sinSaco || sacoIntegrado ? H + (p.enrollable.cierreBajo ?? 0) + 25 - yMin
    : yDesplegado + hCorteSaco + Math.abs(desnivel) + (enr ? 80 : 55) - yMin;
  const letraBase = Math.min(10.5, Math.max(7.5, Math.min(F / 24, H / 38)));

  // Contorno general de la puerta
  if (desnivel) formas.push({tipo:'poligono',clase:'puerta-lona',puntos:[[0,0],[F,0],[F,altoDerecho+bajoDoble],[0,H+bajoDoble]]});
  else rect('puerta-lona', -margen, 0, F + margen * 2, pie + bajoDoble);
  if (doble) {
    // Pestaña del saco interior integrado y línea de doblez en el bajo terminado.
    const dr = pestanaDerecha(p);
    rect('puerta-lona', dr ? F + margen : -10 - margen, H - saco.rematado, 10, saco.rematado);
    linea('puerta-cota', 0, H, F, H, '5 3');
  }
  const bastillaArriba = enr && p.tgm?.arriba === 'bastilla';
  const aumentoArriba = aumentoArribaTgm(p);
  const soldaduraEt = rayasSoldaduraEtTgm(p);
  if (bastilla > 0) {
    const fin = sinSaco ? pie + (p.enrollable.cierreBajo ?? 0) : sacoIntegrado ? H : H - saco.rematado;
    for (const x of [-bastilla, F]) rect('puerta-pano', x, -aumentoArriba, bastilla, fin + aumentoArriba);
    cota({ x1: -bastilla, y1: 0, x2: 0, y2: 0, linea: -17, valor: bastilla, estilo: 'XERAL 5', marcas: 2,
      texto: { x: -bastilla - 6, y: -18, ancla: 'end' } });
  }

  // Alvarellos en PVC: la raya donde llega el borde de la bastilla y, por debajo, lo que cuelga el fuelle.
  if (pvcTgm && conTramoMaximo(p)) {
    for (const x of [bastilla, F - bastilla]) linea('puerta-rotulador', x, 0, x, H);
    const cuelga = p.tgm?.faldilla ?? 0;
    if (cuelga > 0) {
      rect('puerta-saco', 0, H, F, cuelga);
      cota({ x1: F, y1: H, x2: F, y2: H + cuelga, linea: F + 16, valor: cuelga, estilo: 'XERAL 5', marcas: 3,
        texto: { x: F + 20, y: H + cuelga / 2 + 3, ancla: 'start' } });
    }
  }

  // Alvarellos: tiras de PVC en los laterales y, arriba, la E.T. sándwich del tubo de enrolle.
  const tira = tiraLateralTgm(p), etArriba = enr && p.tgm?.arriba === 'et';
  if (tira) for (const x of [tira, F - tira]) linea('puerta-cota', x, 0, x, H - (rejilla?.colgado ?? 0));

  // Cabecera según modelo
  if (etArriba) {
    const alto = SANDWICH_ENROLLE.terminado;
    rect('puerta-entrada-alzado', 0, 0, F, alto);
    linea('puerta-rotulador', p.margenMarcas, alto, F - p.margenMarcas, alto);
    nota(`E.T. SÁNDWICH Ø${p.tgm!.diametroEnrolle.toLocaleString('es-ES')}`, F / 2, alto / 2 + 2, 7);
  } else if (bastillaArriba) {
    rect('puerta-pano', 0, -aumentoArriba, F, aumentoArriba);
    linea('puerta-cota', 0, 0, F, 0);
    texto(conTramoMaximo(p) ? `E.T. Ø${p.tgm!.diametroEnrolle.toLocaleString('es-ES')}` : `BASTILLA NORMAL (${aumentoArriba.toLocaleString('es-ES')} cm)`, F / 2, -10, 'middle', 'puerta-texto-cabecera');
  } else if (enr || auto) {
    linea('puerta-varilla', 0, 0, F, 0);
    texto(p.tgm ? (p.tgm.varilla === 'blanca' ? 'VARILLA BLANCA (5,5 mm)' : 'VARILLA NEGRA (4,5 mm)') : 'VARILLA NEGRA (4,5)', F / 2, -10, 'middle', 'puerta-texto-cabecera');
  }
  if (ple) {
    rect('puerta-entrada-alzado', 0 - margen, 0, F + margen * 2, p.apilable.bolsillo);
    cota({ x1: F, y1: 0, x2: F, y2: p.apilable.bolsillo, linea: F + 16, valor: p.apilable.bolsillo,
      estilo: 'XERAL 5', marcas: 3, texto: { x: F + 20, y: p.apilable.bolsillo / 2, ancla: 'start' } });
  }

  // Autorreparable: entrada superior con salida de 5,5 cm, cremalleras y espaciador de 10 cm
  if (auto) {
    const distancia = p.autorreparable.distanciaEspaciador ?? 10;
    rect('puerta-entrada-alzado', -5.5, -3.5, F + 11, 21);
    linea('puerta-guia', 0, 0, 0, H);
    linea('puerta-guia', F, 0, F, H);
    linea('puerta-cota', distancia, 17.5, distancia, H - 14, '4 3');
    linea('puerta-cota', F - distancia, 17.5, F - distancia, H - 14, '4 3');
    cota({ x1: 0, y1: H * 0.62, x2: distancia, y2: H * 0.62, linea: H * 0.62, valor: distancia, marcas: 0, texto: { x: distancia / 2, y: H * 0.62 - 3, ancla: 'middle' } });
    cota({ x1: F - distancia, y1: H * 0.62, x2: F, y2: H * 0.62, linea: H * 0.62, valor: distancia, marcas: 0, texto: { x: F - distancia / 2, y: H * 0.62 - 3, ancla: 'middle' } });
    if (p.autorreparable.espaciadorCentral) {
      linea('puerta-espaciador-central', F / 2, 30, F / 2, H - 14);
      linea('puerta-espaciador-central-marca', F / 2 - 1.9, 30, F / 2 - 1.9, H - 14);
    }
    cota({ x1: -16, y1: -3.5, x2: -16, y2: 17.5, linea: -16, valor: 21, marcas: 4, texto: { x: -22, y: 8, ancla: 'end' } });
    cota({ x1: F, y1: 30, x2: F, y2: H, linea: F + 64, valor: H - 30, estilo: 'XERAL', marcas: 4,
      texto: { x: F + 68, y: (H + 30) / 2, ancla: 'start' } });
  }

  // Ventanal enrollable: cachos laterales acotados y cristal acotado con su ancho de corte
  for (const [i, v] of ventanales.entries()) {
    const { margen: m, D } = v, T = ejesVentanal[i], alto = Math.max(0, v.altoVisible);
    if (m > 0) {
      rect('puerta-cacho', 0, v.visibleDesde, m, alto);
      rect('puerta-cacho', Math.max(0, F - m), v.visibleDesde, m, alto);
    }
    rect('puerta-cristal', m, v.visibleDesde, Math.max(0, F - 2 * m), alto);
    if (m > 0) {
      cota({ x1: 0, y1: T - 8, x2: m, y2: T - 8, linea: T - 8, valor: m, estilo: 'XERAL', marcas: 0, texto: { x: m / 2, y: T - 10, ancla: 'middle' } });
      cota({ x1: F - m, y1: T - 8, x2: F, y2: T - 8, linea: T - 8, valor: m, estilo: 'XERAL', marcas: 0, texto: { x: F - m / 2, y: T - 10, ancla: 'middle' } });
    }
    // El cristal se acota con su ancho de corte (hueco + 4).
    if (F - 2 * m > 12) {
      const y = T + Math.min(18.5, D / 2);
      cota({ x1: m === 0 ? 0 : m - 2, y1: y, x2: m === 0 ? F : F - m + 2, y2: y, linea: y, valor: anchoCristalVentanal(F, m), marcas: 4, texto: { x: F / 2, y: y - 3, ancla: 'middle' } });
    }
  }

  for (const v of ventanalesPle) {
    const y = H - v.visibleHasta, { margen: m, altoVisible } = v;
    rect('puerta-cacho', 0, y, m, altoVisible);
    rect('puerta-cacho', F - m, y, m, altoVisible);
    rect('puerta-cristal', m, y, F - 2 * m, altoVisible);
    const centro = y + altoVisible / 2;
    for (const [x1, x2] of [[0, m], [m, F - m], [F - m, F]]) {
      cota({ x1, y1: centro, x2, y2: centro, linea: centro, valor: x2 - x1, marcas: 0,
        texto: { x: (x1 + x2) / 2, y: centro - 3, ancla: 'middle' } });
    }
  }

  // Ventanas individuales en apilable y autorreparable
  if (!enr || p.enrollable.ventanasPequenas) {
    const filas = new Map<number, typeof p.ventanas>();
    for (const v of p.ventanas) {
      const fila = filas.get(v.y) ?? [];
      fila.push(v); filas.set(v.y, fila);
    }
    for (const fila of filas.values()) {
      fila.sort((a, b) => a.x - b.x);
      const vy = H - fila[0].y - fila[0].alto, yCota = vy + fila[0].alto / 2;
      const hitos = [0, ...fila.flatMap(v => [v.x, v.x + v.ancho]), F];
      hitos.slice(1).forEach((x, i) => {
        if (x <= hitos[i]) return;
        cota({ x1: hitos[i], y1: yCota, x2: x, y2: yCota, linea: yCota, valor: x - hitos[i], estilo: 'XERAL 5', marcas: 0,
          texto: { x: (x + hitos[i]) / 2, y: yCota - 3, ancla: 'middle' } });
      });
      for (const v of fila) {
      const vy = H - v.y - v.alto;
      rect('puerta-cristal', v.x, vy, v.ancho, v.alto, v.radio);
      cota({ x1: v.x + 12, y1: vy, x2: v.x + 12, y2: vy + v.alto, linea: v.x + 12, valor: v.alto, estilo: 'XERAL 5', marcas: 0, texto: { x: v.x + 15, y: vy + v.alto / 2 + 8, ancla: 'start' } });
      }
    }
  }

  // Bandas de entrada de tubo (enrollable y apilable) y sus cotas de alto a la izquierda
  const ejesSobreVentanal = new Set(ventanalesPle.map(v => H - tubos[v.tramo]));
  for (const b of bandasIzquierda) {
    rect('puerta-entrada-alzado', 0 - margen, b.y - b.alto / 2, F + margen * 2, b.alto);
    linea('puerta-tubo', 0, b.y, F, b.y);
    cota({ x1: -12, y1: b.y - b.alto / 2, x2: -12, y2: b.y + b.alto / 2, linea: -12, valor: b.alto, estilo: enr ? 'XERAL 5' : 'XERAL', marcas: 4, texto: { x: -18, y: b.y + 3, ancla: 'end' } });
    if (soldaduraEt) {
      for (const y of [b.y - b.alto / 2 + soldaduraEt, b.y + b.alto / 2 - soldaduraEt]) {
        if (sinSaco || Math.abs(y - (H - hSaco)) > .001) linea('puerta-rotulador', p.margenMarcas, y, F - p.margenMarcas, y);
      }
    } else if (!pvcTgm || !resultado.uniones.some(u => u.tubo && Math.abs(H - b.y - u.altura) < .01)) {
      const sentido = etArriba || ejesSobreVentanal.has(b.y) ? 1 : -1;
      marca(b.y - sentido * (p.tgm && enr ? solapeEntradaEnrollable(p) : b.alto) / 2, sentido);
    }
  }
  if (bastillaArriba) linea('puerta-rotulador', p.margenMarcas, aumentoArriba, F - p.margenMarcas, aumentoArriba);
  else if (!etArriba) marca(auto ? 30 : ple ? p.apilable.bolsillo / 2 : 3.5);
  const inicioMarcaSaco = formas.length;
  if (sacoIntegrado) {
    // El doblez del saco unido es la puerta rematada: raya rosa, sin rotulador (Iván, 25/11/2026).
    linea('puerta-referencia', 0, H, F, H);
    marca(H - sacoIntegrado.soldarHasta, -1);
  } else if (!sinSaco) marca(H - (doble ? saco.rematado + 2 : hSaco), -1);
  else {
    const cierre = p.enrollable.cierreBajo ?? 0;
    if (cierre > 0) rect('puerta-pano', 0, pie, F, cierre);
    if (envoltorio && envoltorio.terminado > 0) {
      const costura = H - envoltorio.terminado;
      rect('puerta-saco', 3, costura - envoltorio.soldadura, F - 6, envoltorio.terminado + envoltorio.soldadura);
      linea('puerta-tubo', 0, H - envoltorio.eje, F, H - envoltorio.eje);
      for (const [y1, y2, x] of [[costura, H, -16], [costura - envoltorio.soldadura, costura, -48]]) {
        cota({ x1: 3, y1, x2: 3, y2, linea: x, valor: y2 - y1, estilo: 'XERAL 5', marcas: 2,
          texto: { x: x - 7, y: (y1 + y2) / 2 + 2, ancla: 'end' } });
      }
      nota('SACO ENVOLVENTE', F / 2, Math.max(H, pie + cierre) + 12, 5);
    }
    if (rejilla) {
      const { terminado } = rejilla, ySandwich = H - rejilla.colgado - terminado;
      rect('puerta-entrada-alzado', 0, ySandwich, F, terminado);
      linea('puerta-tubo', 0, ySandwich + terminado / 2, F, ySandwich + terminado / 2);
      nota('E.T. SÁNDWICH', F / 2, ySandwich + terminado / 2 - 2, 5);
      // Lo que cuelga ya va acotado en la cadena de la derecha.
      if (rejilla.colgado > 0) rect('puerta-saco', 0, H - rejilla.colgado, F, rejilla.colgado);
    }
    if (p.enrollable.marcaCierre !== undefined) {
      const y = pie + cierre - p.enrollable.marcaCierre;
      linea('puerta-rotulador', p.margenMarcas, y, F - p.margenMarcas, y);
    }
  }
  if (desnivel) for (const f of formas.slice(inicioMarcaSaco)) {
    if (f.tipo==='linea') { f.y1-=desnivel*f.x1/F; f.y2-=desnivel*f.x2/F; }
    if (f.tipo==='polilinea') f.puntos=f.puntos.map(([x,y])=>[x,y-desnivel*x/F]);
  }

  // La tira entre ventanales lleva los mismos mininúmeros que el corte y el plano.
  // Una pareja coincidente se escribe una sola vez en pantalla.
  if (ventanales.length > 1 || ventanalesPle.length) {
    const escritas = new Set<string>();
    for (const pieza of resultado.piezas) {
      if (!pieza.origenAlzado) continue;
      const [ox, oy] = pieza.origenAlzado;
      for (const u of pieza.unionesCorte ?? []) {
        const x = ox + u.x, y = H - oy - u.y, valor = `${letra.toLowerCase()}${u.numero}`;
        const clave = `${valor}:${x.toFixed(4)}:${y.toFixed(4)}`;
        if (escritas.has(clave)) continue;
        escritas.add(clave);
        formas.push({ tipo: 'texto', clase: 'puerta-texto-rotulador', x, y, lineas: [valor], ancla: 'middle', tamano: 1 });
      }
    }
  }

  // Huecos de cutter en las entradas
  if (!auto) {
    p.entradas.forEach((e, i) => {
      const yEje = H - (ple ? tubos[i] ?? e.altura : e.altura);
      if (enr && (p.enrollable.sinEtArriba && Math.abs(yEje - T) < .01
        || p.enrollable.sinEtAbajo && Math.abs(yEje - ejesVentanal.at(-1)!) < .01)) return;
      const altoE = enr && !p.tgm ? 7.5 : e.alto || (e.diametro === 42 ? 13.5 : 12);
      // Cada hueco en coordenadas de la puerta. Los extremos están en la E.T. (que en apilables de más de 6 m
      // sobresale 1 cm); las cintas ya se miden desde el borde de la puerta (AR2605391), salvo que la E.T. sea
      // del largo del frente, como en el AR2605036, donde se dibujaban con el mismo cm de menos.
      const corrimiento = ple && F > 600 ? 1 : 0;
      const enPuerta = (h: Hueco) => llevaEscuadrado(p) ? huecosSinEscuadrado({ ...e, huecos: [h] }, F)[0].x
        : h.x <= 1.01 || h.x + h.ancho >= e.largo - 1.01
          ? h.x - corrimiento : h.x - corrimiento + desfaseCintas(e, F);
      for (const h of e.huecos) rect('puerta-hueco-alzado', enPuerta(h), yEje + altoE / 2 - h.y - h.alto, h.ancho, h.alto, h.radio);
      // Cadena completa de las cintas: extremos a 6, huecos y separaciones, como AR2605036.
      if (ple && e.huecos.length > 2 && i === p.entradas.findIndex(t => t.huecos.length > 2)) {
        const hs = [...e.huecos].map(h => ({ ...h, x: enPuerta(h) })).sort((a, b) => a.x - b.x);
        const hitos = [0, hs[0].x + hs[0].ancho, ...hs.slice(1, -1).flatMap(h => [h.x, h.x + h.ancho]), hs.at(-1)!.x, F];
        const y = yEje - 15;
        hitos.slice(1).forEach((x, j) => {
          const desde = hitos[j];
          if (x <= desde) return;
          cota({ x1: desde, y1: yEje, x2: x, y2: yEje, linea: y, valor: x - desde, estilo: 'XERAL 5', marcas: 2,
            texto: { x: (desde + x) / 2, y: y - 3, ancla: 'middle' } });
        });
      }
    });
  }

  // Saco en el bajo de la puerta terminada y su cota
  if (!sinSaco) {
    if (desnivel) formas.push({tipo:'poligono',clase:'puerta-saco',puntos:[[0,H-hSaco],[F,altoDerecho-hSaco],[F,altoDerecho],[0,H]]});
    else if (!sacoIntegrado) rect('puerta-saco', 0, H - hSaco, F, hSaco);
    cota({ x1: F + 12, y1: altoDerecho - hCota, x2: F + 12, y2: altoDerecho, linea: F + 12, valor: hCota, marcas: 4, texto: { x: F + 18, y: altoDerecho - hCota / 2 + 3, ancla: 'start' } });
  }

  // Bolsillo opcional: solo dos esquinas en L
  if (resultado.bolsillo) {
    const b = resultado.bolsillo;
    const arriba = H - b.y - b.alto;
    rect('puerta-bolsillo', b.x, arriba, b.ancho, b.alto);
    formas.push({ tipo: 'polilinea', clase: 'puerta-bolsillo-marca', puntos: [[b.x, arriba + 3], [b.x, arriba], [b.x + 3, arriba]] });
    formas.push({ tipo: 'polilinea', clase: 'puerta-bolsillo-marca', puntos: [[b.x + b.ancho - 3, arriba], [b.x + b.ancho, arriba], [b.x + b.ancho, arriba + 3]] });
  }

  // Líneas de empate
  for (const u of resultado.uniones) {
    if (auto) {
      linea('puerta-empate-autorreparable', 0, H - u.altura - u.solape / 2, F, H - u.altura - u.solape / 2);
      linea('puerta-empate-autorreparable', 0, H - u.altura + u.solape / 2, F, H - u.altura + u.solape / 2);
    } else linea('puerta-empate', 0, H - u.altura, F, H - u.altura);
    if (!u.tubo) nota(`EMPATE ${numAlzado(u.solape)}cm`, 40, H - u.altura - 4, 5);
    if (u.tubo) {
      marca(H - u.altura - u.solape / 2);
      if (!pvcTgm) marca(H - u.altura + u.solape / 2, -1);
    } else {
      const y = H - u.altura - u.solape / 2;
      linea('puerta-rotulador', p.margenMarcas, y, F - p.margenMarcas, y);
      for (const [x1, y1, x2, y2] of flechaEmpate(F / 2, y, 1)) linea('puerta-rotulador', x1, y1, x2, y2);
    }
  }

  // Textos de taller colocados en huecos libres
  for (const t of textosTaller) {
    const cx = t.x + t.ancho / 2;
    if (t.id === 'cortes-et') {
      const destinos = p.entradas.map((e, i) => ({ e, y: H - tubos[i] }))
        .filter(e => e.e.huecos.length > 2 && e.y > t.y + t.alto).sort((a, b) => a.y - b.y);
      const destino = destinos[0];
      if (destino) for (const h of destino.e.huecos) linea('puerta-linea-guia', cx, t.y + t.alto + 2, h.x + h.ancho / 2, destino.y - 8);
    }
    if (t.id.startsWith('refuerzo-')) linea('puerta-linea-guia', cx, t.y + t.alto, t.id === 'refuerzo-10' ? 10 : F - 10, H - hSaco);
    formas.push({
      tipo: 'texto', x: t.giro ? t.ancla[0] : cx, y: t.giro ? t.ancla[1] : t.y + t.tamano, lineas: t.lineas, ancla: 'middle', tamano: t.tamano, giro: t.giro,
      taller: { guia: t.guia ? [t.x < 0 ? t.x + t.ancho : cx, t.y + t.alto / 2, t.ancla[0], t.ancla[1]] : null },
    });
  }

  // Cota superior del frente
  cota({ x1: 0, y1: 0, x2: F, y2: 0, linea: -34, valor: p.frente || F, estilo: auto ? 'XERAL' : 'XERA 15', sufijo: ' cm', marcas: 6, texto: { x: F / 2, y: -41, ancla: 'middle', clase: null } });

  // Cadena derecha de pasos verticales
  hitosDerecha.slice(1).forEach((y, i) => {
    const desde = i===0 ? desnivel : hitosDerecha[i];
    const tramo = y - desde;
    const esD = enr && T > 0 && Math.abs(desde - (H - T - D)) < 0.05 && Math.abs(y - (H - T)) < 0.05;
    const esT = enr && T > 0 && !tuboParteT && Math.abs(desde - (H - T)) < 0.05 && Math.abs(y - H) < 0.05;
    cota({
      x1: F, y1: H - desde, x2: F, y2: H - y, linea: xCadena, valor: tramo, marcas: 5,
      estilo: ple && y === H ? 'XERA 15' : 'XERAL',
      ...(esD ? { prefijo: 'D' } : esT ? { prefijo: 'T' } : {}),
      texto: { x: xCadena + 7, y: H - (y + desde) / 2 + 3, ancla: 'start' },
    });
  });

  // Cota T explícita cuando un tubo superior divide T
  if (tuboParteT) cota({ x1: F, y1: 0, x2: F, y2: T, linea: xCotaT, valor: T, prefijo: 'T', marcas: 5, texto: { x: xCotaT + 7, y: T / 2 + 3, ancla: 'start' } });

  // Total a la izquierda en apilables y autorreparables; en enrollables a la derecha, como los originales.
  const xTotal = desnivel ? -92 : xAltoTotal;
  cota({ x1: enr ? F : 0, y1: 0, x2: enr ? F : 0, y2: H, linea: xTotal, valor: p.alto || H, estilo: ple ? 'XERA 15' : 'XERAL', sufijo: ' cm', marcas: 6, texto: { x: xTotal + (enr ? 14 : -8), y: H / 2, ancla: 'middle', giro: -90, clase: null } });
  if (ple) cota({ x1: F, y1: p.apilable.cabecera, x2: F, y2: altoDerecho, linea: F + 74, valor: altoDerecho - p.apilable.cabecera, estilo: 'XERA 15', marcas: 4,
    texto: { x: F + 80, y: (altoDerecho + p.apilable.cabecera) / 2, ancla: 'start' } });
  if (desnivel) {
    const hitos = [0,...tubos,H];
    hitos.slice(1).forEach((y,i)=>cota({x1:0,y1:H-hitos[i],x2:0,y2:H-y,linea:-60,valor:y-hitos[i],marcas:4,estilo:'XERAL',texto:{x:-65,y:H-(y+hitos[i])/2,ancla:'end'}}));
    cota({x1:F,y1:0,x2:F,y2:altoDerecho,linea:F+115,valor:altoDerecho,sufijo:' cm',marcas:5,estilo:'XERA 15',texto:{x:F+125,y:altoDerecho/2,ancla:'middle',giro:-90}});
  }

  const notaPlano = enr ? notaPlanoEnrollable(p) : ventanalesPle.length ? notaPlanoApilable(p) : '';
  const dibujarNotaPlano = (y: number) => {
    if (!notaPlano) return;
    formas.push({ tipo: 'texto', x: F / 2, y, tamano: 7.5, ancla: 'middle',
      lineas: notaPlano === NOTA_CACHOS_CRISTAL ? ['LOS CACHOS DE LOS LATERALES DEL CRISTAL', 'VAN 1CM MÁS GRANDE PARA DESPUÉS ESCUADRARLO']
        : notaPlano === NOTA_CACHOS_REJILLA ? ['LOS CACHOS DE LOS LATERALES DE LA REJILLA', 'VAN 1CM MÁS GRANDE PARA DESPUÉS ESCUADRARLO'] : [notaPlano], taller: { guia: null } });
  };

  // Pieza desplegada del saco con su pestaña debajo del alzado
  const inicioDesplegado = formas.length;
  const y0 = yDesplegado, y1 = yDesplegado + hCorteSaco;
  if (sinSaco || sacoIntegrado) {
    if (sacoIntegrado) dibujarNotaPlano(H + 13);
    return { formas, vista: { xMin, yMin, ancho: anchoVista, alto: altoVista }, letraBase, F, H };
  }
  formas.push({
    tipo: 'poligono', clase: 'puerta-saco-pieza',
    puntos: pestanaSaco > 0
      ? [[0, y0], [wSaco + margen, y0], [wSaco + margen, y1], [0, y1], [0, y0 + altoPestana], [-pestanaSaco - margen, y0 + altoPestana], [-pestanaSaco - margen, y0]]
      : [[0 - margen, y0], [wSaco + margen, y0], [wSaco + margen, y1], [0 - margen, y1]],
  });
  linea('puerta-cota', 0, y0 + hCorteSaco / 2, wSaco, y0 + hCorteSaco / 2, '5 3');
  if (pestanaSaco > 0) {
    cota({ x1: -pestanaSaco, y1: y0, x2: 0, y2: y0, linea: y0 - 6, valor: pestanaSaco, estilo: 'XERAL', marcas: 0, texto: { x: -pestanaSaco / 2, y: y0 - 9, ancla: 'middle' } });
  }
  cota({ x1: wSaco, y1: y0, x2: wSaco, y2: y1, linea: wSaco + 12, valor: hCorteSaco, marcas: 4, texto: { x: wSaco + 18, y: y0 + hCorteSaco / 2 + 3, ancla: 'start' } });
  const altoVelcro = auto ? 4 : 8;
  if (!doble) {
    nota(enr ? 'COSER VELCRO REVÉS DE 3 BRAVO' : ple ? 'COSER VELCRO REVÉS DE 5 BRAVO' : 'VELCRO BRAVO REVÉS DE 3',
      wSaco / 2, y0 - 16, altoVelcro, [wSaco * 0.2, y0 - 12, 0, y0]);
  }
  nota(rotuloSaco(p), wSaco / 2, y0 + 11, 10);
  cota({ x1: 0, y1: y1 - 8, x2: wSaco, y2: y1 - 8, linea: y1 - 8, valor: wSaco, estilo: 'XERAL 5', marcas: 0,
    texto: { x: wSaco / 2, y: y1 - 10, ancla: 'middle' } });
  if (enr) cota({ x1: 0, y1, x2: 4.5, y2: y1, linea: y1 + 12, valor: 4.5, estilo: 'XERAL', marcas: 2,
    texto: { x: -10, y: y1 + 16, ancla: 'end' } });
  if (ple && !doble) cota({ x1: 0, y1, x2: 3, y2: y1, linea: y1 + 9, valor: 3, estilo: 'XERAL 5', marcas: 2,
    texto: { x: -6, y: y1 + 13, ancla: 'end' } });
  if (doble) {
    nota('CENTRAR EL SACO AL ANCHO DE LA PUERTA', wSaco / 2, y1 + 18, 8);
  } else {
    nota(enr ? 'COSER VELCRO DERECHO DE 3 SUAVE' : ple ? 'COSER VELCRO DERECHO DE 5 SUAVE' : 'VELCRO SUAVE REVÉS DE 3',
      wSaco / 2, y1 + 25, altoVelcro, [wSaco * 0.2, y1 + 20, 4.5, y1]);
  }
  dibujarNotaPlano(y1 + 46);
  if (auto) nota('CREMALLERA SOLDADA HASTA MITAD DE SACO', F / 2, y1 + 47, Math.min(10, F / 32));

  const derecha = pestanaDerecha(p);
  if (derecha && !doble) {
    // Pestaña a la derecha: la pieza desplegada dada la vuelta; las letras no se espejan.
    const x = (v: number) => wSaco - v;
    const ancla = (a: TextoAlzado['ancla']) => a === 'start' ? 'end' : a === 'end' ? 'start' : a;
    for (const f of formas.slice(inicioDesplegado)) {
      if (f.tipo === 'poligono' || f.tipo === 'polilinea') f.puntos = f.puntos.map(([u, v]) => [x(u), v]);
      else if (f.tipo === 'linea') { f.x1 = x(f.x1); f.x2 = x(f.x2); }
      else if (f.tipo === 'texto') {
        f.x = x(f.x); f.ancla = ancla(f.ancla);
        const g = f.taller?.guia; if (g) { g[0] = x(g[0]); g[2] = x(g[2]); }
      } else if (f.tipo === 'cota') {
        if (esVertical(f)) { f.x1 = x(f.x1); f.x2 = x(f.x2); f.linea = x(f.linea); }
        else [f.x1, f.x2] = [x(f.x2), x(f.x1)];
        f.texto.x = x(f.texto.x); f.texto.ancla = ancla(f.texto.ancla);
      } else if (f.tipo === 'rect') f.x = x(f.x + f.ancho);
    }
  }

  if (desnivel) {
    const mover = (x:number,y:number) => y + Math.max(0,desnivel) - desnivel*x/F;
    for (const f of formas.slice(inicioDesplegado)) {
      if (f.tipo==='poligono' && f.clase==='puerta-saco-pieza') {
        const saco = resultado.alternativasSaco?.entero[0] ?? resultado.piezas.find(x=>x.clase==='saco');
        if(saco) f.puntos=saco.contorno.map(([x,y])=>[x-(derecha?0:pestanaSaco),yDesplegado+saco.alto-y]);
      } else if (f.tipo==='poligono'||f.tipo==='polilinea') f.puntos=f.puntos.map(([x,y])=>[x,mover(x,y)]);
      else if (f.tipo==='linea') { f.y1=mover(f.x1,f.y1); f.y2=mover(f.x2,f.y2); }
      else if (f.tipo==='texto') {
        f.y=mover(f.x,f.y);
        const g=f.taller?.guia; if(g) {g[1]=mover(g[0],g[1]);g[3]=mover(g[2],g[3]);}
      } else if (f.tipo==='cota' && f.x1===f.x2) {
        f.y1=mover(f.x1,f.y1); f.y2=mover(f.x2,f.y2); f.texto.y=mover(f.x1,f.texto.y);
      }
    }
    // Sin el texto «LARGO DIAGONAL … · CABEZAS VERTICALES»: sobraba (Iván, 23/10/2026, AR2605035).
  }

  return { formas, vista: { xMin, yMin, ancho: anchoVista, alto: altoVista }, letraBase, F, H };
}

/** SYSTEM DOCK: la lona terminada, su corte (+1 de largo, +6,6 o +7 de ancho según la varilla), las varillas y la medida, cuántas y la OF. */
function alzadoSystemDock(p: Puerta): GeometriaAlzado {
  const F = p.frente > 0 ? p.frente : 1040, H = p.alto > 0 ? p.alto : 55;
  const varilla = varillaSystemDock(p), rotulo = varilla.rotulo.toUpperCase();
  const w = F + REGLAS_SYSTEM_DOCK.largo, h = H + anchoAnadidoSystemDock(p), dx = REGLAS_SYSTEM_DOCK.largo / 2, dy = varilla.porLado;
  const letraBase = Math.min(14, Math.max(8, w / 70));
  const formas: FormaAlzado[] = [
    { tipo: 'rect', clase: 'puerta-lona', x: dx, y: dy, ancho: F, alto: H },
    ...([[0, 0, w, 0], [w, 0, w, h], [w, h, 0, h], [0, h, 0, 0]] as const).map(([x1, y1, x2, y2]) =>
      ({ tipo: 'linea' as const, clase: 'puerta-cota', x1, y1, x2, y2, trazos: '5 3' })),
    { tipo: 'linea', clase: 'puerta-varilla', x1: dx, y1: dy, x2: dx + F, y2: dy },
    { tipo: 'linea', clase: 'puerta-varilla', x1: dx, y1: dy + H, x2: dx + F, y2: dy + H },
    { tipo: 'texto', x: w / 2, y: -8, lineas: [rotulo], ancla: 'middle' },
    { tipo: 'texto', x: w / 2, y: h + letraBase * 1.6, lineas: [rotulo], ancla: 'middle' },
    { tipo: 'texto', x: -6, y: h / 2, lineas: ['AL CORTE'], ancla: 'middle', giro: -90 },
    { tipo: 'texto', x: w + 6, y: h / 2, lineas: ['AL CORTE'], ancla: 'middle', giro: -90 },
    { tipo: 'texto', x: w / 2, y: h / 2 + letraBase / 3, ancla: 'middle',
      lineas: [[medidaSystemDock({ frente: F, alto: H }), ...(p.cantidad > 1 ? [`X${p.cantidad}`] : []), p.of.trim() || 'SIN OF'].join('   ·   ')] },
    { tipo: 'cota', x1: dx, y1: 0, x2: dx + F, y2: 0, linea: -26, valor: F, marcas: 4, texto: { x: w / 2, y: -30, ancla: 'middle' } },
    { tipo: 'cota', x1: w, y1: dy, x2: w, y2: dy + H, linea: w + 20, valor: H, marcas: 4, texto: { x: w + 26, y: h / 2 + 3, ancla: 'start' } },
  ];
  return { formas, vista: { xMin: -40, yMin: -50, ancho: w + 110, alto: h + 80 }, letraBase, F, H };
}

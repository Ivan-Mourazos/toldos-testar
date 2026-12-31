import { AIRE_SOBRE_AVISOS_CM, COLOR_OPCIONES } from './opcionesRestos.ts';
import { separacionCorte } from '../domain/corteLona/presentacion.js';
import { CRISTAL, rayasCristal } from '../domain/corteLona/estiloImpresion.js';
import { anchoArial, textoSeguro } from '../domain/corteLona/texto.js';
import { awningLetter } from '../domain/awningCompleteness.js';
import { esCortina } from './cortina.ts';
import { calcularPuerta, calcularPuertaDerivada, solapeEntradaEnrollable } from './calcular.ts';
import { abajoRejillaTgm, aumentoArribaTgm, conTramoMaximo, corteFaldillaTgm, derivarPuertaTgm, envoltorioTgm, marcaArribaTgm, rayasSoldaduraEtTgm, rotuloCierreTgm, SANDWICH_ENROLLE, soldaduraEtTgm, tiraLateralTgm } from './tgm.ts';
import { anchoSoldaduraSacoEnrollable, rotuloSaco, sacoIntegradoEnrollable, sacoPuerta, sacoSoldadoEnEtTgm, sacoUtil, soldaduraSacoEnrollable } from './saco.ts';
import { anclarCotas } from './cotasPuertas.ts';
import { anchoCristalVentanal, notaPlanoEnrollable, panoContinuoEnrollable, rejillaEnteraEnrollable, semianchoEtVentanal, tramosRejilla, ventanalesEnrollable } from './ventanalesEnrollable.ts';
import { dibujarVentanasPlano } from './ventanasPlano.ts';
import { flechaEmpate } from './marcasEmpate.ts';
import { SEPARACION_EXTRA_FILAS, TITULO_MATERIAL_MM } from './corte.ts';
import { cajaRestos, corteEnPlano, cotasRestos, entidadesDePieza, textosFuera } from './corteEnPlano.ts';
import { textoMlPuerta } from './metrosPorOf.ts';
import type { CortePuertas, EntidadesPuertas, PedidoPuertas, Puerta, Punto } from './tipos.ts';
import { usaCotasCliente } from './clientes.ts';
import { esSoloSaco, materialVisible } from './soloSaco.ts';

// Con las medidas del cliente (General) no sabemos el tubo: el plano no lo cita (Iván, 25/11/2026).
const tuboConocido = (p: Puerta) => !usaCotasCliente(p);
export { sumarLienzo } from './lienzo.ts';

// Referencia: AR2605134 de Iván, 22/10/2026 (mano3). Dibujo en cm, con el origen en la
// esquina superior izquierda terminada; la presentación y el cajetín web siguen en mm.
type Zona = { x0: number; y0: number; x1: number; y1: number };
interface Texto { capa: string; x: number; y: number; h: number; valor: string; giro?: number; centrado?: boolean; ancla?: number; ancho?: number }
export interface LienzoEnrollable {
  lineas: Array<{ capa: string; x1: number; y1: number; x2: number; y2: number; color?: number }>;
  polilineas: Array<{ capa: string; puntos: Punto[]; cerrada: boolean; curvas?: number[]; color?: number }>;
  textos: Texto[];
  /** `alineada`: paralela a sus dos puntos, con la línea a `desvio` (a la izquierda de 1 → 2), como el saco inclinado. */
  /** `alPunto`: mide entre puntos sueltos (las marcas del abrigo) y no se lleva al borde más cercano. */
  cotas: Array<{ alPunto?: boolean; capa: string; estilo: string; x1: number; y1: number; x2: number; y2: number; giro: number; d: number; valor: number; rotulo?: string;
    alineada?: boolean; desvio?: number; posicionTexto?: Punto; textoHorizontal?: boolean; alturaTexto?: number }>;
  inserciones: Array<{ capa: string; nombre: string; x: number; y: number; giro?: number; sx?: number }>;
  sombreados: Array<{ capa: string; puntos: Punto[]; solido: boolean; patron?: 'ANSI31' | 'ANGLE'; color?: number }>;
  arcos: Array<{ capa: string; x: number; y: number; r: number; desde: number; hasta: number }>;
  circulos: Array<{ capa: string; x: number; y: number; r: number }>;
}
type Lienzo = LienzoEnrollable;
const vacio = (): Lienzo => ({ lineas: [], polilineas: [], textos: [], cotas: [], inserciones: [], sombreados: [], arcos: [], circulos: [] });
const linea = (l: Lienzo, capa: string, x1: number, y1: number, x2: number, y2: number) => l.lineas.push({ capa, x1, y1, x2, y2 });
const texto = (l: Lienzo, valor: string, x: number, y: number, h: number, opciones: Partial<Texto> = {}) =>
  l.textos.push({ capa: 'texto', valor: opciones.capa === 'ROTULADOR' ? valor : textoSeguro(valor), x, y, h, ...opciones });
const rectangulo = (l: Lienzo, capa: string, x: number, y: number, w: number, h: number, color?: number) => {
  const puntos: Punto[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  l.polilineas.push({ capa, puntos, cerrada: true, ...(color == null ? {} : { color }) });
  return puntos;
};
const contorno = (l: Lienzo, capa: string, puntos: Punto[]) => puntos.forEach((p, i) => {
  const q = puntos[(i + 1) % puntos.length];
  linea(l, capa, p[0], p[1], q[0], q[1]);
});
const cota = (l: Lienzo, x1: number, y1: number, x2: number, y2: number, d: number, estilo = 'XERAL', posicionTexto?: Punto) =>
  l.cotas.push({ capa: 'cotas', estilo, x1, y1, x2, y2, d, giro: x1 === x2 ? 90 : 0,
    valor: Math.hypot(x2 - x1, y2 - y1), ...(posicionTexto ? { posicionTexto } : {}) });
const numeroEs = (x: number) => x.toLocaleString('es-ES');
const flecha = (l: Lienzo, x: number, y: number, giro = 0, sx = 1) =>
  l.inserciones.push({ capa: 'ROTULADOR', nombre: 'FLECHA2', x, y, giro, sx });

/** Copia geométrica del bloque FLECHA2 de Iván; el que traía la plantilla era más grande. */
export const bloqueFlechaEnrollable = { nombre: 'FLECHA2', capa: 'ROTULADOR',
  puntos: [[0, 0], [0, -.01], [.008, -.01], [0, -.0253205080756884], [-.008, -.01], [0, -.01]] };

function identificar(l: Lienzo, p: Puerta, codigo: string, x: number, y: number, ancho: number, alto: number,
  { giro = 0, cantidad = false, reves = false, of = false }: { giro?: number; cantidad?: boolean; reves?: boolean; of?: boolean } = {}) {
  // Iván, 22/10/2026: la cantidad, REVÉS y la OF van una vez, en el primer paño; los demás, solo su código.
  // «Si coge, se pone la OF también». La letra se limita al hueco libre, sin invadir las E.T.
  // Iván, 06/11/2026: los A1, A2… siempre lo más grandes que quepan en su hueco (antes, un cuarto del hueco).
  const base = [...(cantidad && p.cantidad > 1 ? [`X${p.cantidad}`] : []), codigo, ...(reves ? ['REVÉS'] : [])];
  const altoDe = (n: number) => 1.5 * (n - 1) + 1.2;
  const h = Math.min(20, ancho / 9, alto / altoDe(base.length));
  if (h < 3) return;
  const conOf = of && p.of.trim() && alto >= h * altoDe(base.length + 1) && anchoArial(p.of.trim(), h) <= ancho * .88;
  const rotulos = [...base, ...(conOf ? [p.of.trim()] : [])];
  rotulos.forEach((v, i) => {
    const d = ((rotulos.length - 1) / 2 - i) * h * 1.5;
    texto(l, v, x + (giro ? -d : 0), y + (giro ? 0 : d), h, { centrado: true, giro });
  });
}

function huecoRotulo(abajo: number, arriba: number, obstaculos: number[], margen = 8): [number, number] {
  const cortes = obstaculos.filter(y => y > abajo && y < arriba).sort((a, b) => a - b);
  const hitos = [abajo, ...cortes, arriba];
  return hitos.slice(1).map((y, i): [number, number] => [hitos[i] + margen, y - margen])
    .reduce((a, b) => b[1] - b[0] > a[1] - a[0] ? b : a);
}

/** Borde de arriba de la E.T. sándwich del tubo de enrolle, dibujada aparte sobre la lona y su cota de frente. */
const ALTO_ET_ARRIBA = 38 + SANDWICH_ENROLLE.corte;

export function dibujarAlzadoEnrollable(puerta: Puerta, letra: string, identificarSaco = false): { lienzo: Lienzo; zona: Zona } {
  const derivada = puerta.tgm ? derivarPuertaTgm(puerta) : null;
  const p = derivada ?? puerta;
  const l = vacio(), F = p.frente, H = p.alto, T = panoContinuoEnrollable(p) ? 0 : p.enrollable.T;
  const r = derivada ? calcularPuertaDerivada(p) : calcularPuerta(p);
  const saco = sacoPuerta(p), hs = saco.corte, hp = saco.altoPestana;
  const soldaduraSaco = anchoSoldaduraSacoEnrollable(p), soldaduraEt = rayasSoldaduraEtTgm(p);
  const sacoEnEt = sacoSoldadoEnEtTgm(p);
  const sacoIntegrado = sacoIntegradoEnrollable(p);
  const aumentoArriba = aumentoArribaTgm(p), mitadVentanal = semianchoEtVentanal(p);
  const { sinSaco, marcaCierre } = p.enrollable;
  const envoltorio = envoltorioTgm(p);
  const bastilla = p.tgm?.laterales === 'bastilla' ? p.tgm.bastilla ?? 0 : 0;
  // Rejilla TGM (AR2605499, plano de Jaime): la lona acaba encima del bajo y el tubo va en la E.T. sándwich de PVC.
  const rejilla = abajoRejillaTgm(p), etArriba = p.tgm?.arriba === 'et';
  // Alvarellos en PVC (AR2604410 y AR2606014): las E.T. van en la propia lona, con ventana y, a veces, fuelle.
  const pvcAlvarellos = conTramoMaximo(p) && p.tgm?.lona === 'pvc', faldilla = pvcAlvarellos ? p.tgm?.faldilla ?? 0 : 0;
  const bajo = rejilla ? rejilla.bajoLona : sinSaco ? envoltorio?.bajoLona ?? 0 : saco.rematado;
  const corteBajo = sacoIntegrado ? -H + sacoIntegrado.bordeCorte : rejilla ? -H + rejilla.bajoLona : -H + (envoltorio?.bajoLona ?? 0) - (p.enrollable.cierreBajo ?? 0);
  const ventanales = T > 0 ? ventanalesEnrollable(p) : [];
  const ejes: number[] = ventanales.length ? [T] : [];
  for (const v of ventanales) ejes.push(ejes.at(-1)! + v.D);
  // Iván, 19/11/2026: el eje de arriba y el de abajo del ventanal se dibujan solo si su E.T. está metida.
  const bandas = [...new Set([...ejes.slice(1, -1), ...p.entradas.map(e => H - e.altura)])].filter(y => y > 0 && y < H).sort((a, b) => a - b);
  // Los contornos son los paños cortados: 3,5 sobre la cabecera y, abajo, en el rematado del saco (13 con el de 120);
  // el saco sube 2 más para soldar (Iván, 24/10/2026, AR2605220).
  const paños: Array<[number, number]> = ventanales.length
    ? [[-T - (p.enrollable.sinEtArriba ? 0 : mitadVentanal), aumentoArriba],
      [sacoIntegrado || p.tgm && sinSaco ? corteBajo : -H + bajo, -ejes.at(-1)! + (p.enrollable.sinEtAbajo ? 0 : mitadVentanal)]]
    : [[sacoIntegrado ? corteBajo : -H + bajo, aumentoArriba]];
  for (const [abajo, arriba] of paños) contorno(l, 'DISCO1', [[0, abajo], [F, abajo], [F, arriba], [0, arriba]]);
  // Cada paño que se corta lleva su código, de arriba abajo como en el corte: con empates, A1, A2, A3… (Iván, 06/11/2026).
  const piezasPano = r.piezas.filter(x => x.clase === 'pano' && x.origenAlzado).sort((a, b) => b.origenAlzado![1] - a.origenAlzado![1]);
  const zonas: Array<[number, number]> = piezasPano.length ? piezasPano.map(x => [-H + x.origenAlzado![1], -H + x.origenAlzado![1] + x.alto]) : paños;
  // El primer paño de Alvarellos puede ser una tira: su código va entre la raya y el empate, sin que lo cruce ninguna.
  const tiraArriba = etArriba && zonas[0][1] - zonas[0][0] < 45;
  zonas.forEach(([abajo, arriba], i) => {
    const enTira = tiraArriba && i === 0;
    const [a, b] = huecoRotulo(abajo, arriba, [...bandas.map(y => -y),
      ...p.enrollable.ventanasPequenas ? p.ventanas.flatMap(v => [-H + v.y - 3, -H + v.y + v.alto + 3]) : [],
      // Dentro del cristal no se escribe el código del paño.
      ...pvcAlvarellos ? p.ventanas.flatMap(v => Array.from({ length: Math.ceil(v.alto / 10) }, (_, k) => -H + v.y + k * 10)) : [],
      ...pvcAlvarellos ? [aumentoArriba - marcaArribaTgm(p) + 12, corteBajo + (marcaCierre ?? 0) - 12] : [],
      ...enTira ? [aumentoArriba - marcaArribaTgm(p), abajo + 2] : []], enTira ? .7 : etArriba && arriba - abajo < 45 ? 3 : 18);
    // Un paño estrecho lleva solo su código: así se lee, y el rótulo del empate le deja el sitio.
    const estrecho = etArriba && b - a < 30;
    identificar(l, p, `${letra}${i + 1}`, F / 2, (a + b) / 2, F, b - a, { cantidad: i === 0 && !estrecho, reves: i === (tiraArriba ? 1 : 0), of: i === 0 && !estrecho });
  });
  linea(l, 'referencias', 0, 0, F, 0);
  linea(l, 'ROTULADOR', 0, aumentoArriba - marcaArribaTgm(p), F, aumentoArriba - marcaArribaTgm(p));
  // Iván, 06/11/2026: los textos de una línea, centrados en la puerta, como el de soldar el saco.
  // Iván, 19/11/2026: en TGM la varilla de arriba la elige el técnico (blanca 5,5 o negra 4,5).
  const varilla = p.tgm?.varilla === 'blanca' ? 'BLANCA' : 'NEGRA';
  const bastillaArriba = p.tgm?.arriba === 'bastilla';
  // Alvarellos (AR2603208 y AR2604895): el tubo de enrolle va en una E.T. sándwich de PVC y la rejilla empieza más abajo.
  const tira = tiraLateralTgm(p);
  const pvc = p.tgm ? `PVC ${(p.tgm.lona === 'pvc' ? p.material : p.tgm.materialEt).replace(/\D/g, '')} ${p.color.trim()}` : '';
  const ajustado = (valor: string, maximo: number, hueco: number) => Math.min(maximo, hueco / anchoArial(valor, 1));
  if (etArriba) {
    for (const x of [0, F]) linea(l, 'referencias', x, 0, x, aumentoArriba);
    const nota = `E.T. Ø${numeroEs(p.tgm!.diametroEnrolle)} EN PVC TIPO SÁNDWICH CORTADA DE ${numeroEs(SANDWICH_ENROLLE.corte)} CM EN ${pvc}`;
    texto(l, nota, F / 2, 9, ajustado(nota, 6, F * .95), { centrado: true });
  } else if (pvcAlvarellos) texto(l, `E.T. Ø${numeroEs(p.tgm!.diametroEnrolle)} MM`, F / 2, aumentoArriba / 2, 6, { centrado: true });
  else texto(l, bastillaArriba ? `BASTILLA NORMAL (${numeroEs(aumentoArriba)} CM)`
    : varilla === 'BLANCA' ? 'VARILLA BLANCA (5,5)' : 'VARILLA NEGRA (4,5)', F / 2, 13.5486 - 3.5, 7, { centrado: true });
  if (p.enrollable.ventanasPequenas) dibujarVentanasPlano(l, p, letra, identificarSaco);
  // Mosquitera (AR2605828): la rejilla y los cachos van enteros de arriba abajo; se dibujan una sola vez.
  const rejillaEntera = rejillaEnteraEnrollable(p, ventanales);
  for (const [i, v] of ventanales.entries()) {
    const t = ejes[i], m = v.margen;
    const ultimo = rejillaEntera ? ventanales.at(-1)! : v;
    const alto = rejillaEntera ? ultimo.corteHasta - v.corteDesde : v.altoCorte;
    const desdeCristal = m === 0 ? 0 - bastilla : m - 2;
    const anchoCristal = anchoCristalVentanal(F, m) + (m === 0 ? 2 * bastilla : 0);
    // El cristal y los cachos son su corte completo: solapan 2 arriba y 2 abajo.
    if (!rejillaEntera || i === 0) {
      if (m > 0) rectangulo(l, 'DISCO1', -1 - bastilla, -ultimo.corteHasta, m + 1 + bastilla, alto);
      if (m > 0) rectangulo(l, 'DISCO1', F - m, -ultimo.corteHasta, m + 1 + bastilla, alto);
      // La rejilla, en los tramos que caben en el rollo (empate de 2 cm donde se acaban los 3 m, como en calcular).
      if (!rejillaEntera) rectangulo(l, 'DISCO1', desdeCristal, -v.corteHasta, anchoCristal, alto, CRISTAL.color);
      else for (const t of tramosRejilla(p.alto - ultimo.corteHasta, p.alto - v.corteDesde, anchoCristal, p.rolloCristal).tramos)
        rectangulo(l, 'DISCO1', desdeCristal, t.desde - p.alto, anchoCristal, t.hasta - t.desde, CRISTAL.color);
    }
    if (m > 0) {
      // El número no cabe entre las dos rayas y pisaba el borde: por fuera de la puerta o, con dos cifras, por dentro,
      // porque fuera llega a la cadena de cotas de la derecha (AR2604725).
      const medio = anchoArial(numeroEs(m), 10) / 2 + 2.2, aparte = m < 10 ? -bastilla - medio : m + medio;
      cota(l, 0, -t - 12.57, m, -t - 12.57, -t + 11.67, 'XERAL', [aparte, -t + 11.67]);
      cota(l, F - m, -t - 5.89, F, -t - 5.89, -t + 13.22, 'XERAL', [F - aparte, -t + 13.22]);
    }
    // Conserva las coordenadas de cota de Portanova.
    cota(l, desdeCristal, -t - 26.48, m === 0 ? F + bastilla : F - m + 2, -t - 26.48, -t - 18.56);
  }
  // AR2605065: la tira intermedia va de 0 a F; los cachos sobresalen 1 cm por cada lado.
  // Sus cuatro bordes y los mininúmeros del despiece se ven también en el alzado del plano.
  for (const eje of ejes.slice(1, -1)) {
    contorno(l, 'DISCO1', [[0, -eje - 3.75], [F, -eje - 3.75], [F, -eje + 3.75], [0, -eje + 3.75]]);
  }
  // Cada eje por su papel, no por su orden: con una E.T. encima del ventanal (AR2604725, AR2605220) el primero
  // ya no es el eje de arriba del ventanal. Ese marca hacia arriba y el siguiente eje del ventanal, hacia abajo.
  const esEje = (b: number, k: number) => ejes.length > k && Math.abs(ejes[k] - b) < .01;
  // Sin E.T. la cota señala el borde del paño: no hay eje, banda, raya ni flecha de esa E.T.
  const sinEtArriba = ventanales.length > 0 && Boolean(p.enrollable.sinEtArriba);
  const sinEtAbajo = ventanales.length > 0 && Boolean(p.enrollable.sinEtAbajo);
  const sinEt = (eje: number, haciaAbajo: boolean) => {
    texto(l, 'SIN E.T.: SOLAPAR 2 CM SOBRE EL CRISTAL', F / 2, -eje + (haciaAbajo ? 8 : -12), 6, { centrado: true });
  };
  if (sinEtArriba) sinEt(T, true);
  if (sinEtAbajo) sinEt(ejes.at(-1)!, false);
  const mitadEt = solapeEntradaEnrollable(p) / 2;
  bandas.forEach((b, i) => {
    if (sinEtArriba && esEje(b, 0) || sinEtAbajo && esEje(b, ejes.length - 1)) return;
    const superior = ventanales.length > 0 && esEje(b, 0);
    const segundo = ventanales.length > 0 ? esEje(b, 1) : i === 1;
    const empateEt = p.tgm?.lona === 'pvc' && r.uniones.some(u => u.tubo !== undefined && Math.abs(H - b - u.altura) < .01);
    // Iván, 26/11/2026: si la raya del saco cae encima de la de abajo de la E.T., la de la E.T. pasa arriba con la
    // flecha hacia abajo, para no confundirlas.
    const sacoMonta = !sinSaco && -H + bajo + soldaduraSaco >= -b - mitadEt - .001;
    const rayaArriba = superior || empateEt || sacoMonta || etArriba;
    const yMarca = -b + (rayaArriba ? mitadEt : -mitadEt);
    linea(l, etArriba ? 'vent-pre-noimpr' : 'ejes', 0, -b, F, -b);
    if (etArriba) linea(l, 'ejes', 0, -b - mitadEt, F, -b - mitadEt);
    if (soldaduraEt) {
      for (const y of [-b - mitadEt, -b + mitadEt]) linea(l, 'referencias', 0, y, F, y);
      for (const y of [-b - mitadEt + soldaduraEt, -b + mitadEt - soldaduraEt]) {
        if (!(sacoEnEt && Math.abs(y - (-H + bajo + soldaduraSaco)) < .001))
          linea(l, 'ROTULADOR', 0, y, F, y);
      }
    } else {
      linea(l, 'ROTULADOR', 0, yMarca, F, yMarca);
      flecha(l, F / 2, yMarca, rayaArriba ? 0 : 180, segundo ? -1 : 1);
      if (!empateEt && !sacoMonta && !etArriba && !ejes.some(e => Math.abs(e - b) < .01)) linea(l, 'borrar', 0, -b + mitadEt, F, -b + mitadEt);
    }
    cota(l, 0, -b - mitadEt, 0, -b + mitadEt, etArriba ? -9.15 : -9.15 + i, 'XERAL 5');
    if (etArriba) {
      const nota = `E.T. Ø${numeroEs(p.tgm!.diametroTubo)} EN ${pvc} POR REVÉS CORTADA DE ${numeroEs(p.tgm!.anchoEt)} CM`;
      texto(l, nota, F / 2, -b + mitadEt + 6.5, ajustado(nota, 6, F * .8), { centrado: true });
    } else if (pvcAlvarellos) texto(l, `E.T. Ø${numeroEs(p.tgm!.diametroTubo)} MM ELECT. 3`, F * .3, -b + mitadEt / 2, 5, { centrado: true });
    else if (!p.tgm) texto(l, '3 CM (HUECOS)', F / 2, -b + (superior ? 14.7311 : segundo ? -7.59 : 14.187) - 3.5, 7, { centrado: true });
    else texto(l, `ET${tuboConocido(p) ? ` Ø${p.tgm.diametroTubo} MM` : ''} (CORTADA DE ${numeroEs(p.tgm.anchoEt)} CM)`, F / 2, -b + 14.187 - 3.5, 7, { centrado: true });
  });
  if (!sinSaco) linea(l, 'ROTULADOR', 0, -H + bajo + soldaduraSaco, F, -H + bajo + soldaduraSaco);
  // Iván, 25/11/2026: con el saco unido, el doblez es la puerta rematada y va en rosa, sin rotulador.
  linea(l, 'referencias', 0, -H, F, -H);
  if (sinSaco) {
    if (corteBajo < -H + bajo) {
      linea(l, 'referencias', 0, -H + bajo, 0, corteBajo);
      linea(l, 'referencias', 0, corteBajo, F, corteBajo);
      linea(l, 'referencias', F, corteBajo, F, -H + bajo);
    }
    if (marcaCierre !== undefined) {
      const alturaCierre = corteBajo + marcaCierre;
      // Mostrar la raya del propio paño si el cálculo la ha podido colocar.
      for (const pieza of piezasPano) {
        const [x, y] = pieza.origenAlzado!;
        const marca = pieza.marcas.find(([x1, y1, x2, y2]) => y1 === y2 && x2 - x1 > pieza.ancho / 2
          && Math.abs(y - H + y1 - alturaCierre) < .001);
        if (!marca) continue;
        linea(l, 'ROTULADOR', x + marca[0], alturaCierre, x + marca[2], alturaCierre);
        break;
      }
    }
  } else {
    linea(l, 'referencias', 0, -H, 0, -H + bajo + soldaduraSaco);
    linea(l, 'referencias', F, -H, F, -H + bajo);
    texto(l, soldaduraSacoEnrollable(p), F / 2, -H + 1.6012 + Math.min(7, F / 28) / 2, Math.min(7, F / 28), { centrado: true });
  }
  // Iván, 06/11/2026 (AR2605429): «AL CORTE» centrado en el paño de arriba (hasta el ventanal o la primera E.T.), como en
  // las apilables; sin ventanal salía pegado arriba. «PISAR LAS E.T.», centrado en el alto de la puerta.
  const techo = Math.min(H, ...(T > 0 ? [T] : []), ...p.entradas.map(e => H - e.altura).filter(y => y > 0 && y < H));
  if (bastilla > 0) {
    const pie = sinSaco || sacoIntegrado ? corteBajo : -H + bajo;
    for (const x of [-bastilla, F]) rectangulo(l, 'referencias', x, pie, bastilla, aumentoArriba - pie);
    cota(l, -bastilla, aumentoArriba, 0, aumentoArriba, pvcAlvarellos ? aumentoArriba + 7 : 12, 'XERAL 5');
    if (pvcAlvarellos) for (const x of [bastilla, F - bastilla]) linea(l, 'ROTULADOR', x, -H, x, 0);
  }
  if (envoltorio && envoltorio.terminado > 0) {
    const y = -H + envoltorio.terminado + envoltorio.soldadura;
    rectangulo(l, 'referencias', 3, -H, F - 6, y + H);
    linea(l, 'ejes', 0, -H + envoltorio.eje, F, -H + envoltorio.eje);
    cota(l, 3, -H, 3, -H + envoltorio.terminado, -16, 'XERAL 5');
    cota(l, 3, -H + envoltorio.terminado, 3, y, -32, 'XERAL 5');
    texto(l, 'SACO ENVOLVENTE', F / 2, Math.min(-H, corteBajo) - 12, 5, { centrado: true });
  }
  const altoSinColgar = H - (etArriba ? rejilla?.colgado ?? 0 : 0);
  if (tira) for (const x of [tira, F - tira]) linea(l, 'ejes', x, 0, x, -altoSinColgar);
  // En TGM la bastilla se rotula como Jaime: «B.N. (10)».
  const rotuloLateral = tira > 0 ? `TIRA AL CORTE (${numeroEs(tira)}) EN ${pvc}` : bastilla > 0 ? (p.tgm ? `B.N. (${numeroEs(bastilla)})` : `BASTILLA DE ${numeroEs(bastilla)} CM`) : 'AL CORTE';
  const hLateral = tira > 0 ? ajustado(rotuloLateral, 6, altoSinColgar * .9) : 7, yLateral = tira > 0 ? -altoSinColgar / 2 : -techo / 2;
  texto(l, rotuloLateral, tira > 0 ? -17 : -bastilla - 6.04, yLateral, hLateral, { giro: 90, centrado: true });
  // En TGM, la bastilla de la derecha va a la altura de la primera E.T., para no pisar el texto de la cota del primer
  // tramo. «AL CORTE» queda pegado al paño y no la pisa: centrado en el paño de arriba, como el de la izquierda
  // (Iván, 26/11/2026: a la altura de la E.T. salía muy abajo).
  const rotuloDerechoEnEt = p.tgm && bandas.length && bastilla > 0;
  if (pvcAlvarellos) {
    // Dentro del tramo más largo y apartado del centro, donde va el número de su cota.
    const ejesTubo = [0, ...bandas, H], tramo = ejesTubo.slice(1).map((y, i) => [ejesTubo[i], y]).reduce((m, t) => t[1] - t[0] > m[1] - m[0] ? t : m);
    texto(l, rotuloLateral, F + bastilla + 5.46, -tramo[0] - 17, 6, { giro: 90, centrado: true });
  } else if (tira) {
    // A la derecha, corto y dentro del tramo más largo: así no lo cruza ninguna línea de cota.
    const cortes = [0, ...bandas, altoSinColgar], tramo = cortes.slice(1).map((y, i) => [cortes[i], y]).reduce((m, t) => t[1] - t[0] > m[1] - m[0] ? t : m);
    const corto = `TIRA AL CORTE (${numeroEs(tira)})`;
    texto(l, corto, F + 5.46, -(tramo[0] + tramo[1]) / 2, ajustado(corto, 6, (tramo[1] - tramo[0]) * .85), { giro: 90, centrado: true });
  } else texto(l, rotuloLateral, F + bastilla + 5.46, rotuloDerechoEnEt ? -bandas[0] : yLateral, hLateral, { giro: 90, centrado: true });
  if (!p.tgm) texto(l, 'DE ESTE LADO PISAR LAS E.T. 1 CM', F + 58, -H / 2, 10, { giro: 90, centrado: true });
  const rotulo = rotuloCierreTgm(p);
  if (pvcAlvarellos) texto(l, `E.T. Ø${numeroEs(p.tgm!.diametroTubo)} MM`, F * .3, -H + (corteBajo + (marcaCierre ?? 0) + H) / 2, 5, { centrado: true });
  else if (!rejilla && !sacoEnEt) {
    linea(l, 'texto', F + 12.17, -H - 5.32, F - .79, rotulo && marcaCierre !== undefined ? corteBajo + marcaCierre : -H + 7.90);
    // La nota de la raya, que faltaba (Iván, 24/10/2026, AR2605220), como en las apilables.
    texto(l, rotulo?.[0] ?? 'CERRAR E.T', F + 38, -H - 11, rotulo ? 5 : 7, { centrado: true });
    texto(l, rotulo?.[1] ?? '2 CM MÁXIMO', F + 38, -H - 21, 7, { centrado: true });
  }
  // La E.T. sándwich y el saco de PVC, dibujados aparte bajo la puerta con sus cotas, como Jaime.
  let bajoPiezas = Math.min(-H, corteBajo);
  const caja = (y: number, alto: number, rotuloDentro: string, conAncho = true) => {
    rectangulo(l, 'referencias', 0, y - alto, F, alto);
    texto(l, rotuloDentro, F / 2, y - alto / 2, Math.min(7.5, alto / 3, F * .9 / anchoArial(rotuloDentro, 1)), { centrado: true });
    cota(l, F, y - alto, F, y, F + 9.79, 'XERAL 5');
    if (conAncho) cota(l, 0, y - alto, F, y - alto, y - alto - 9.49, 'XERAL 5');
  };
  if (faldilla) {
    // Lo que cuelga, en su sitio, y el fuelle desplegado aparte.
    for (const x of [0, F]) linea(l, 'referencias', x, -H, x, -H - faldilla);
    linea(l, 'referencias', 0, -H - faldilla, F, -H - faldilla);
    const corte = corteFaldillaTgm(faldilla, p.tgm!.diametroTubo), y = Math.min(bajoPiezas, -H - faldilla) - 26;
    const nota = `FALDILLA TIPO FUELLE CORTADA DE ${numeroEs(corte)} CM EN ${pvc}`;
    texto(l, nota, F / 2, y + 8, ajustado(nota, 6, F * .95), { centrado: true });
    caja(y, corte, 'FALDILLA TIPO FUELLE');
    bajoPiezas = y - corte - 28;
  }
  if (rejilla && p.tgm) {
    if (etArriba) for (const x of [0, F]) linea(l, 'referencias', x, corteBajo, x, -altoSinColgar);
    const color = p.color.trim(), gramaje = p.tgm.materialEt.replace(/\D/g, '');
    if (rejilla.colgado > 0) {
      linea(l, 'referencias', 0, -H + rejilla.colgado, F, -H + rejilla.colgado);
      if (!etArriba) cota(l, F, -H, F, -H + rejilla.colgado, F + 9.79, 'XERAL 5');
    }
    if (etArriba) caja(ALTO_ET_ARRIBA, SANDWICH_ENROLLE.corte, `E.T. Ø${numeroEs(p.tgm.diametroEnrolle)} TIPO SÁNDWICH`, false);
    const nota = `E.T.${tuboConocido(p) ? ` Ø${p.tgm.diametroTubo}` : ''} EN PVC TIPO SÁNDWICH CORTADA DE ${numeroEs(rejilla.corteSandwich)} CM EN PVC ${gramaje} ${color}`;
    const yTira = -H - 30;
    texto(l, nota, F / 2, yTira + 8, Math.min(6, F * .95 / anchoArial(nota, 1)), { centrado: true });
    caja(yTira, rejilla.corteSandwich, `E.T.${tuboConocido(p) ? ` Ø${p.tgm.diametroTubo}` : ''} EN PVC ${color}`);
    bajoPiezas = yTira - rejilla.corteSandwich - 28;
    if (rejilla.corteSaco) {
      const ySaco = bajoPiezas - 10;
      const nota = etArriba ? `FALDILLA TIPO FUELLE CORTADA DE ${numeroEs(rejilla.corteSaco)} CM EN ${pvc}` : 'SOLDAR SACO EN E.T.';
      texto(l, nota, F / 2, ySaco + 8, etArriba ? ajustado(nota, 6, F * .95) : Math.min(7, F / 25), { centrado: true });
      caja(ySaco, rejilla.corteSaco, etArriba ? 'FALDILLA TIPO FUELLE' : `SACO ${gramaje} GR ${color}`);
      bajoPiezas = ySaco - rejilla.corteSaco - 28;
    }
  }
  cota(l, 0, 0, F, 0, pvcAlvarellos ? aumentoArriba + 20 : 23.01, 'XERA 15');
  // Las cotas del ventanal (T, D) van siempre, aunque falte su E.T.
  const hitos = [0, ...bandas, ...ejes.filter(y => y > 0 && y < H && !bandas.some(b => Math.abs(b - y) < .01)), ...(envoltorio && envoltorio.eje > 0 ? [H - envoltorio.eje] : []), ...(altoSinColgar < H ? [altoSinColgar] : []), H].sort((a, b) => a - b);
  hitos.slice(1).forEach((h, i) => cota(l, F, -hitos[i], F, -h, F + 21.93));
  // Con faldilla, el alto pedido y, por fuera, el alto con lo que cuelga.
  if (altoSinColgar < H) cota(l, F, 0, F, -altoSinColgar, F + 37.91);
  cota(l, F, 0, F, -H, F + (altoSinColgar < H ? 53.89 : 37.91));
  if (faldilla) {
    cota(l, F, -H, F, -H - faldilla, F + 21.93);
    cota(l, F, 0, F, -H - faldilla, F + 53.89);
  }
  const ys = -H - 47.6767;
  if (!sinSaco) cota(l, F, -H, F, -H + bajo, F + 9.79, 'XERAL 5');
  if (!sinSaco && !sacoIntegrado) {
    // El saco del pedido bajo la puerta, como en las apilables (Iván, 26/10/2026: «no salía el texto de saco de 80»).
    texto(l, `SACO DE ${sacoUtil(p) ?? 100}`, F / 2, -H - 14, Math.min(10, F / 25), { centrado: true });

    // Saco desplegado, con escalón y los dos velcros en su capa original. Con el de 120: corte 26, pestaña y velcros
    // de 11 a 2 de cada lado; con otro saco, sus medidas (Iván, 23/10/2026).
    contorno(l, 'referencias', [[0, ys], [F, ys], [F, ys - hs], [0, ys - hs], [0, ys - soldaduraSaco - hp], [-6.5, ys - soldaduraSaco - hp], [-6.5, ys - soldaduraSaco], [0, ys - soldaduraSaco]]);
    for (const y of [ys - soldaduraSaco, ys - hs / 2, ys - hs + soldaduraSaco]) linea(l, 'vent-pre-noimpr', 0, y, F, y);
    const bravo = rectangulo(l, 'referencia-1', -6.5, ys - soldaduraSaco - hp, 3, hp);
    const suave = rectangulo(l, 'referencia-1', 1.5, ys - hs + soldaduraSaco, 3, hp);
    l.sombreados.push({ capa: 'referencia-1', puntos: bravo, solido: true }, { capa: 'referencia-1', puntos: suave, solido: false });
    cota(l, 0, ys - hs, F, ys - hs, ys - hs + 9.49, 'XERAL 5');
    cota(l, 0, ys - hs, 0, ys, -32.47);
    cota(l, -6.5, ys - soldaduraSaco, 0, ys - soldaduraSaco, ys + 7.82);
    cota(l, 0, ys - hs + soldaduraSaco, 4.5, ys - hs + soldaduraSaco, ys - hs - 17.25, 'XERAL', [-12, ys - hs - 17.25]);
    // Con varias puertas, el saco dice de cuál es, con su letra (Iván, 24/10/2026), en su sitio: a la izquierda de la cota.
    const rotulo = identificarSaco ? `${rotuloSaco(p)} · ${letra}` : rotuloSaco(p), centrado = p.sacoDiagonalesAmarillas;
    texto(l, rotulo, centrado ? F / 2 : F / 2 - 71.5081, ys - hs / 2 + 1.1207,
      centrado ? Math.min(10, F * .9 / anchoArial(rotulo, 1)) : identificarSaco ? Math.min(10, (F / 2 + 71.5081 - 3) / anchoArial(rotulo, 1)) : 10,
      centrado ? { centrado: true } : {});
    // Iván, 22/10/2026: los textos de los velcros, más pequeños, simétricos respecto al saco y con la raya
    // llegando a cada velcro (el bravo en la pestaña y el suave en el saco), no sueltos en el aire.
    const hVelcro = 5, xVelcro = 20, dVelcro = 23;
    for (const [valor, y, velcro] of [
      ['COSER VELCRO REVÉS DE 3 BRAVO', ys - hs / 2 + dVelcro, [-5, ys - soldaduraSaco]],
      ['COSER VELCRO DERECHO DE 3 SUAVE', ys - hs / 2 - dVelcro, [3, ys - hs + soldaduraSaco]],
    ] as const) {
      texto(l, valor, xVelcro, y, hVelcro, { ancla: 4 });
      linea(l, 'texto', xVelcro - 1.5, y, velcro[0], velcro[1]);
    }
  }
  const hNota = Math.min(7.5, (F + 20) / 28);
  const lineas: string[] = [];
  const yNota = rejilla || faldilla ? bajoPiezas : sinSaco || sacoIntegrado ? Math.min(-H, corteBajo) - 30 : ys - hs - 48;
  if (p.tgm) {
    // Las notas de Jaime, una por línea y a la izquierda (Iván, 19/11/2026: no son las de Portanova).
    if (!bastillaArriba && !etArriba) lineas.push(`- COSER VARILLA ${varilla} EN LAS ESQUINAS`);
    if (soldaduraEtTgm(p)) lineas.push(`- SOLDAR ${numeroEs(soldaduraEtTgm(p))} CM ARRIBA Y ABAJO DE CADA E.T.`);
    else if (!usaCotasCliente(p)) lineas.push(etArriba ? '- COSER E.T. EN LAS ESQUINAS 15 CM' : '- COSER E.T. EN LAS ESQUINAS');
    // Iván, 26/11/2026: las indicaciones del formulario, debajo de las notas fijas, en el ancho del dibujo.
    for (const parrafo of (p.notaPlano ?? '').split(/\r?\n/).map(s => s.trim()).filter(Boolean)) {
      let actual = '';
      for (const palabra of parrafo.split(/\s+/)) {
        if (actual && anchoArial(`${actual} ${palabra}`, hNota) > Math.max(F, 200)) { lineas.push(actual); actual = palabra; }
        else actual += (actual ? ' ' : '') + palabra;
      }
      lineas.push(actual);
    }
    lineas.forEach((v, i) => texto(l, v, 0, yNota - i * hNota * 1.4, hNota));
  } else {
    // Iván confirmó que el recorte de esta nota en su ventana era un descuido: debe leerse entera.
    const palabras = notaPlanoEnrollable(p).split(/\s+/).filter(Boolean); let actual = '';
    for (const palabra of palabras) {
      if (anchoArial(`${actual} ${palabra}`, hNota) > F + 100 && actual) { lineas.push(actual); actual = palabra; }
      else actual += (actual ? ' ' : '') + palabra;
    }
    if (actual) lineas.push(actual);
    lineas.forEach((v, i) => texto(l, v, F / 2, yNota - i * hNota * 1.4, hNota, { centrado: true }));
  }

  // Los empates y bolsillos configurados conservan sus marcas; nunca crean una pieza nueva.
  // Un empate en una E.T. se dibuja como la E.T., igual que en las apilables (Iván, 06/11/2026, AR2605429).
  for (const u of r.uniones.filter(u => !u.tubo)) {
    linea(l, 'referencias', 0, -H + u.altura, F, -H + u.altura);
    const y = -H + u.altura + u.solape / 2;
    linea(l, 'ROTULADOR', 0, y, F, y);
    for (const [x1, y1, x2, y2] of flechaEmpate(F / 2, y, -1)) linea(l, 'ROTULADOR', x1, y1, x2, y2);
    texto(l, `EMPATE ${u.solape.toLocaleString('es-ES')} CM`, etArriba ? F * .8 : F / 2, -H + u.altura + (tiraArriba ? -4.5 : etArriba ? 6 : 8), 5, { centrado: true });
  }
  if (r.bolsillo) {
    const b = r.bolsillo;
    rectangulo(l, 'referencias', b.x, -H + b.y, b.ancho, b.alto);
    // Una nota corta con su raya para que se vea que lleva bolsillo (Iván, 23/10/2026), justo bajo el bajo.
    texto(l, 'BOLSILLO', b.x + b.ancho / 2, -H - 8, 5, { centrado: true });
    linea(l, 'texto', b.x + b.ancho / 2, -H - 5.5, b.x + b.ancho / 2, -H + b.y);
    // La distancia al borde más cercano y el ancho, encima del bolsillo (Iván, 26/10/2026, AR2605035: las puso a mano).
    const alto = -H + b.y + b.alto, izquierda = b.x <= F - b.x - b.ancho;
    if (izquierda) cota(l, 0, alto, b.x, alto, alto + 5); else cota(l, b.x + b.ancho, alto, F, alto, alto + 5);
    cota(l, b.x, alto, b.x + b.ancho, alto, alto + 5);
  }
  for (const pieza of r.piezas.filter(p => p.origenAlzado)) {
    const [x, y] = pieza.origenAlzado!;
    for (const m of pieza.unionesCorte ?? []) texto(l, `${letra.toLowerCase()}${m.numero}`, x + m.x, -H + y + m.y, 1,
      { capa: 'ROTULADOR', centrado: true, giro: m.giro ?? 0 });
  }
  const sacos = r.piezas.filter(p => p.clase === 'saco');
  let sx = -6.5;
  for (const pieza of sacos) {
    for (const m of pieza.unionesCorte ?? []) texto(l, `${letra.toLowerCase()}${m.numero}`, sx + m.x, ys - hs + m.y, 1,
      { capa: 'ROTULADOR', centrado: true, giro: m.giro ?? 0 });
    sx += pieza.ancho - 2;
  }
  const fondo = rejilla || faldilla ? yNota - 12 : sinSaco ? Math.min(-H, corteBajo) - 42 : ys - hs - 60;
  return { lienzo: l, zona: { x0: -65, x1: F + (altoSinColgar < H || faldilla ? 86 : 70), y0: fondo - (lineas.length - 1) * hNota * 1.4, y1: etArriba ? ALTO_ET_ARRIBA + 8 : pvcAlvarellos ? aumentoArriba + 34 : 40 } };
}


// Cotas del corte más grandes, para que se lean al imprimir sin pisar las piezas (Iván, 22/10/2026).
const CORTE_COTAS = 'XERA 20';

/**
 * El corte del plano es el del DXF de corte (Iván, 24/10/2026, flujo del DWG: lo que se toque en ZWCAD es lo que se corta): el rollo
 * con todo lo suyo (rayas, marcas, flechas, mininúmeros y textos) y cada saco o cristal suelto, una vez, con lo que el DXF de corte
 * tiene dentro de esa pieza. Las cotas y los rótulos de material de las muestras son del plano.
 */
function sumar(l: Lienzo, e: EntidadesPuertas, dx = 0, dy = 0) {
  l.lineas.push(...e.lineas.map(a => ({ ...a, x1: a.x1 + dx, x2: a.x2 + dx, y1: a.y1 + dy, y2: a.y2 + dy })));
  l.arcos.push(...e.arcos.map(a => ({ ...a, x: a.x + dx, y: a.y + dy })));
  l.circulos.push(...e.circulos.map(a => ({ ...a, x: a.x + dx, y: a.y + dy })));
  l.textos.push(...e.textos.map(a => ({ ...a, x: a.x + dx, y: a.y + dy })));
}
export function dibujarCorte(cortes: CortePuertas[], _pedido: PedidoPuertas): { lienzo: Lienzo; zona: Zona } {
  const l = vacio(); let techo = 0, anchoMax = 250;
  const muestras = new Map<string, { c: CortePuertas; t: CortePuertas['colocadas'][number] }>();
  // Los sacos de stock que rellenan la lona sobrante no son piezas de la puerta: se ven solo dentro de su rollo.
  for (const c of cortes) for (const t of c.colocadas) {
    const clave = `${c.opcion}:${t.pieza.id}`;
    if (['saco', 'cristal'].includes(t.pieza.clase) && !t.pieza.id.startsWith('stock-') && !muestras.has(clave)) muestras.set(clave, { c, t });
  }
  // El saco encima del transparente, como en la referencia, sin repetir las copias físicas. Con varias puertas, los
  // sacos y los cristales en la misma fila, hacia la derecha (Iván, 23/10/2026, AR2605035).
  const filas: Array<Array<{ c: CortePuertas; t: CortePuertas['colocadas'][number] }>> = [];
  // Por orden de puerta, A, B, C… (Iván, 28/10/2026, AR2605035: salía la D primero).
  const opciones: Array<CortePuertas['opcion']> = ['principal', 'saco-entero', 'saco-partido'];
  const puerta = (m: { t: CortePuertas['colocadas'][number] }) => _pedido.elementos.findIndex(e => m.t.pieza.id.startsWith(`${e.id}:`));
  for (const m of [...muestras.values()].sort((a, b) => (a.t.pieza.clase === 'saco' ? -1 : 1) - (b.t.pieza.clase === 'saco' ? -1 : 1) || opciones.indexOf(a.c.opcion) - opciones.indexOf(b.c.opcion) || puerta(a) - puerta(b))) {
    const fila = filas.at(-1);
    // Cada alternativa del saco, en su fila con su título (Iván, 06/11/2026: se pisaban los títulos).
    if (fila?.[0].t.pieza.clase === m.t.pieza.clase && fila[0].c.opcion === m.c.opcion) fila.push(m); else filas.push([m]);
  }
  // Iván, 06/11/2026: las filas de muestras, una al lado de otra si caben en el largo del corte de la lona.
  const limite = Math.max(0, ...cortes.filter(c => c.colocadas.some(t => !['saco', 'cristal'].includes(t.pieza.clase))).map(c => c.largo / 10));
  let banda: { x: number; techo: number; fondo: number } | null = null;
  for (const fila of filas) {
    const altoTitulo = TITULO_MATERIAL_MM / 10;
    // Saco en dos: las dos mitades de cada puerta juntas, una encima de otra, como en las apilables (Iván, 06/11/2026).
    const enDos = fila[0].c.opcion === 'saco-partido';
    const juntaConAnterior = (i: number) => enDos && i > 0 && puerta(fila[i]) === puerta(fila[i - 1]);
    const columnas: Array<typeof fila> = [];
    fila.forEach((m, i) => { if (juntaConAnterior(i)) columnas.at(-1)!.push(m); else columnas.push([m]); });
    const anchoFila = Math.max(columnas.reduce((s, g) => s + Math.max(...g.map(m => m.t.pieza.ancho)) + 80, 0) - 80,
      [...new Set(fila.map(m => m.c))].flatMap(textosFuera).reduce((s, a) => s + anchoArial(`${a.valor}    `, altoTitulo), 0));
    if (!banda || banda.x + anchoFila > limite) banda = { x: 0, techo, fondo: techo };
    const t0 = banda.techo, x0 = banda.x;
    let fondo = t0, xo = 0;
    for (const [k, g] of columnas.entries()) {
    let arriba = t0;
    for (const [j, { c, t }] of g.entries()) {
      const p = t.pieza, y = arriba - p.alto, xMuestra = -.8974 + x0 + xo;
      // El cristal, en azul, como en el plano a mano de AR2605134 (el color no va a la máquina: solo cuenta la capa).
      const pieza = entidadesDePieza(c, t, { cerrarOrillo: true, union: { arriba: j > 0, abajo: j < g.length - 1 } });
      if (p.clase === 'cristal') pieza.lineas = rayasCristal(pieza.lineas);
      sumar(l, pieza, xMuestra, y);
      // Encima de la fila, grandes (Iván, 24/10/2026: hasta 20 cm), los textos del DXF de corte que no son de ninguna pieza: el título
      // «MATERIAL · CORTE» y REVÉS, uno detrás de otro. Son los mismos que van a la máquina.
      if (!k && !j) {
        const fuera = [...new Set(fila.map(m => m.c))].flatMap(textosFuera);
        // Del mismo tamaño que el título de la lona, aunque la fila sea corta (Iván, 26/10/2026).
        const alto = TITULO_MATERIAL_MM / 10;
        let x = xMuestra;
        const santaPau=_pedido.elementos.every(e=>e.input.santapau);
        if(santaPau&&fuera.length){
          const anchoFila=fila.reduce((s,m)=>s+m.t.pieza.ancho,0)+80*(fila.length-1);
          const valor=fuera.map(a=>a.valor).join(' · ');
          l.textos.push({capa:'texto',valor,x:xMuestra+anchoFila/2,y:t0+25,h:Math.min(alto,(anchoFila-12)/anchoArial(valor,1)),ancla:5});
        }
        for (const a of santaPau?[]:fuera) {
          l.textos.push({ capa: a.capa, valor: a.valor, x, y: t0 + (p.clase === 'saco' ? 11.6223 : 5.5194), h: alto, ...(a.literal ? { literal: true } : {}) });
          x += anchoArial(`${a.valor}    `, alto);
        }
      }
      // Las mitades juntas se acotan como un saco: el largo debajo de la última y el alto de las dos.
      if (j === g.length - 1) cota(l, xMuestra, y, xMuestra + Math.max(...g.map(m => m.t.pieza.ancho)), y, y - (p.clase === 'saco' ? 24.8365 : 22.7381), CORTE_COTAS);
      if (!xo && j === g.length - 1) cota(l, xMuestra, y, xMuestra, t0, -35.1317, CORTE_COTAS);
      fondo = Math.min(fondo, y); arriba = y;
    }
    xo += Math.max(...g.map(m => m.t.pieza.ancho)) + 80;
    anchoMax = Math.max(anchoMax, x0 + xo - 80);
    }
    // Separaciones de presentación medidas en AR2605134; no afectan al corte ni a sus piezas.
    banda.fondo = Math.min(banda.fondo, fondo); banda.x += anchoFila + 160;
    anchoMax = Math.max(anchoMax, x0 + anchoFila);
    techo = banda.fondo - (fila[0].t.pieza.clase === 'saco' ? 82.0735 : 92.3202) - SEPARACION_EXTRA_FILAS;
  }
  for (const c of cortes.filter(c => c.colocadas.some(t => !['saco', 'cristal'].includes(t.pieza.clase)))) {
    const alto = c.anchoRollo / 10;
    const avisos = c.entidades.textos.filter(t => t.color === COLOR_OPCIONES);
    const yc = techo - Math.max(alto, ...avisos.map(t => (t.y + t.h) / 10)) - (avisos.length ? AIRE_SOBRE_AVISOS_CM : 0);
    for (const t of avisos) anchoMax = Math.max(anchoMax, anchoArial(t.valor, t.h) / 10);
    // Todo lo del DXF de corte en su sitio: rayas, marcas, flechas, mininúmeros, textos y los sacos de stock con los suyos.
    sumar(l, corteEnPlano(c, yc));
    // Se acota el ancho que ocupan las piezas, hasta el último corte, y no el del rollo (Iván, 23/10/2026, AR2605220:
    // 278,8 de un rollo de 300). Con una referencia en ese borde aunque no haya pieza en la esquina.
    const ocupado = Math.max(0, ...c.colocadas.filter(t => !t.aparte).map(t => t.y / 10 + (t.girada ? t.pieza.ancho : t.pieza.alto)));
    const borde = yc + Math.min(alto, ocupado);
    linea(l, 'cotas', 0, borde, Math.min(12, c.largo / 10), borde);
    cota(l, 0, yc, c.largo / 10, yc, yc - 25.8375, CORTE_COTAS);
    cota(l, 0, yc, 0, borde, -35.1317, CORTE_COTAS);
    const restos = cajaRestos(c, yc);
    if (restos) { const r = cotasRestos(restos, 25.8375, 35.1317, CORTE_COTAS); l.cotas.push(...r.cotas); anchoMax = Math.max(anchoMax, r.hasta); }
    anchoMax = Math.max(anchoMax, (c.extensionDibujo ?? c.largo) / 10);
    // Sitio para el título del DXF de corte («MATERIAL · CORTE»), que va encima del rollo.
    techo = yc - 100 - SEPARACION_EXTRA_FILAS;
  }
  return { lienzo: l, zona: { x0: -70, y0: techo + 45, x1: anchoMax + 30, y1: 55 } };
}

export function lienzoAMetros(l: Lienzo, ox: number, oy: number) {
  const m = (p: Punto): Punto => [ox + p[0] / 100, oy + p[1] / 100];
  return {
    ...l,
    lineas: l.lineas.map(a => ({ ...a, x1: ox + a.x1 / 100, x2: ox + a.x2 / 100, y1: oy + a.y1 / 100, y2: oy + a.y2 / 100 })),
    polilineas: l.polilineas.map(a => ({ ...a, puntos: a.puntos.map(m) })),
    textos: l.textos.map(a => ({ ...a, x: ox + a.x / 100, y: oy + a.y / 100, h: a.h / 100, ...(a.ancho == null ? {} : { ancho: a.ancho / 100 }) })),
    cotas: anclarCotas(l).map(a => ({ ...a, x1: ox + a.x1 / 100, x2: ox + a.x2 / 100, y1: oy + a.y1 / 100, y2: oy + a.y2 / 100, d: (a.giro ? ox : oy) + a.d / 100, ...(a.alineada ? { desvio: a.desvio! / 100 } : {}), ...(a.posicionTexto ? { posicionTexto: m(a.posicionTexto) } : {}) })),
    inserciones: l.inserciones.map(a => ({ ...a, x: ox + a.x / 100, y: oy + a.y / 100 })),
    sombreados: l.sombreados.map(a => ({ ...a, puntos: a.puntos.map(m) })),
    arcos: l.arcos.map(a => ({ ...a, x: ox + a.x / 100, y: oy + a.y / 100, r: a.r / 100 })),
    circulos: l.circulos.map(a => ({ ...a, x: ox + a.x / 100, y: oy + a.y / 100, r: a.r / 100 })),
  };
}

/**
 * Origen del corte en el modelo (m): a la derecha de las puertas, alineado arriba con ellas y con los recuadros pegados,
 * como en todos los planos, para que al abrir el DWG esté todo ordenado (Iván, 23/10/2026).
 */
export function origenCorte(puertas: Zona, corte: Zona): [number, number] {
  const separacion = separacionCorte(puertas, { x0: corte.x0 / 100, x1: corte.x1 / 100, y0: corte.y0 / 100, y1: corte.y1 / 100 });
  return [puertas.x1 + separacion - corte.x0 / 100, puertas.y1 - corte.y1 / 100];
}
/** Cm de modelo entre puertas: cada presentación encuadra la suya sin asomar la vecina. */
export const ENTRE_PUERTAS = 300;

/**
 * Una presentación por puerta, «PUERTA A»…, con su OF y su material en el cajetín (Iván, 23/10/2026). Con el corte, junto
 * al material, los ML de la lona que le tocan a su OF, repartidos por superficie, en puertas y cortinas.
 */
export function hojasPuertas(pedido: PedidoPuertas, zonas: Zona[], cortes?: CortePuertas[]) {
  return pedido.elementos.map((e, i) => {
    const ml = cortes ? textoMlPuerta(cortes, e) : '';
    return {
      nombre: `${e.input.modelo==='SACOARENA'||esSoloSaco(e.input)?'SACO':esCortina(e.input)?'LONA':'PUERTA'} ${awningLetter(i)}`, zona: zonas[i],
      cajetin: { OF: e.input.of, MATERIAL: textoSeguro(materialVisible(e.input)) + (ml ? ` · ${ml}` : ''),
        HOJA: `${i + 1}/${pedido.elementos.length}` },
    };
  });
}


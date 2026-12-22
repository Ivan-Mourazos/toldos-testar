import type { Punto } from './tipos.ts';

export type Zona = { x0: number; y0: number; x1: number; y1: number };
export type VentanaCorte = { z: Zona; centro: Punto; ancho: number; alto: number; giro: 0 | 90; escala: number; congelar?: string[] };

const ancho = (z: Zona) => z.x1 - z.x0;
const alto = (z: Zona) => z.y1 - z.y0;
const suma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const ENTRE_VENTANAS = 4;
const MARGEN = 2;

export const escalaEnZona = (z: Zona, area: Zona) => Math.min(ancho(area) / ancho(z), alto(area) / alto(z));

/** Encuadra cada zona entera. Todas las ventanas del corte comparten escala. */
export function repartirVentanasCorte(zonas: Zona[], area: Zona, giro: 0 | 90, alinear: 'izquierda' | 'centro' | 'derecha' = 'centro') {
  const anchos = zonas.map(giro ? alto : ancho), altos = zonas.map(giro ? ancho : alto);
  const huecos = ENTRE_VENTANAS * (zonas.length - 1);
  const w = ancho(area) - 2 * MARGEN, h = alto(area) - 2 * MARGEN;
  const enFila = Math.min((w - huecos) / suma(anchos), h / Math.max(...altos));
  const enColumna = Math.min(w / Math.max(...anchos), (h - huecos) / suma(altos));
  const horizontal = enFila > enColumna, escala = Math.max(enFila, enColumna);
  const ocupado = (horizontal ? suma(anchos) : Math.max(...anchos)) * escala + (horizontal ? huecos : 0);
  const izquierda = alinear === 'izquierda' ? area.x0 : alinear === 'derecha' ? area.x1 - ocupado : (area.x0 + area.x1 - ocupado) / 2;
  let x = izquierda, y = area.y1;
  const ventanas = zonas.map((z, i): VentanaCorte => {
    const ancho = anchos[i] * escala, alto = altos[i] * escala;
    const xv = horizontal || alinear === 'izquierda' ? x : alinear === 'derecha' ? area.x1 - ancho : (area.x0 + area.x1 - ancho) / 2;
    const centro: Punto = [xv + ancho / 2, y - alto / 2];
    if (horizontal) x += ancho + ENTRE_VENTANAS;
    else y -= alto + ENTRE_VENTANAS;
    return { z, centro, ancho, alto, escala, giro };
  });
  return { escala, ventanas };
}


/** Las filas del corte, de arriba abajo, en una, dos y tres columnas seguidas, con el alto lo más igualado posible. */
export function columnasDeFilas(filas: Zona[]): Zona[][] {
  const caja = (zs: Zona[]): Zona => ({ x0: Math.min(...zs.map(z => z.x0)), x1: Math.max(...zs.map(z => z.x1)),
    y0: Math.min(...zs.map(z => z.y0)), y1: Math.max(...zs.map(z => z.y1)) });
  const masAlta = (zs: Zona[]) => Math.max(...zs.map(alto));
  const mejor = (opciones: Zona[][]) => opciones.reduce((m, o) => (masAlta(o) < masAlta(m) ? o : m));
  const enDos = (zs: Zona[]) => zs.slice(1).map((_, i) => [caja(zs.slice(0, i + 1)), caja(zs.slice(i + 1))]);
  if (!filas.length) return [];
  const columnas = [[caja(filas)]];
  if (filas.length > 1) columnas.push(mejor(enDos(filas)));
  if (filas.length > 2) columnas.push(mejor(filas.slice(2).flatMap((_, i) =>
    enDos(filas.slice(i + 1)).map(resto => [caja(filas.slice(0, i + 1)), ...resto]))));
  return columnas;
}

/** Una fila del corte en el modelo (cm): su alto, con rótulo y cotas, y lo que ocupan sus piezas a lo largo. */
export type FilaCorte = { y0: number; y1: number; piezas: Array<[number, number]>; evitar?: number[];
  /** Muestras (sacos, cristal): se pueden recolocar en otro ancho, así que no deciden por dónde se parte la lona. */
  muestras?: boolean };

/** Hueco entre ventanas, en mm de papel. */
const HUECO_HISTORICO = 4;
/** Lo que se repite del final del tramo anterior, en cm, para que se vea que sigue. */
const SOLAPE = 10;
/** Medio texto de una cota del largo, en cm, con algo de aire. */
const ANCHO_TEXTO_COTA = 45;

/** Donde se puede partir sin cortar ninguna pieza de ninguna fila. */
function cortesLibres(filas: FilaCorte[]): number[] {
  const bordes = [...new Set(filas.flatMap(f => f.piezas.flat()))].sort((a, b) => a - b);
  return bordes.filter(x => filas.every(f => f.piezas.every(([a, b]) => !(a < x - 0.5 && x + 0.5 < b))));
}

/** Si al partir cae el texto de una cota (`evitar`, su centro), el tramo acaba antes y el siguiente lo enseña entero. */
function finHistorico(filas: FilaCorte[], c: number): number {
  const cerca = filas.flatMap(f => f.evitar ?? []).filter(e => Math.abs(e - c) < ANCHO_TEXTO_COTA);
  return Math.min(c, ...cerca.map(e => e - ANCHO_TEXTO_COTA));
}

// La distribución histórica de las muestras se conserva para el DWG editable.
function ocupacionHistorica(zona: Zona, filas: FilaCorte[], ventana: Zona) {
  const libres = cortesLibres(filas), anchoV = ventana.x1 - ventana.x0, altoV = ventana.y1 - ventana.y0;
  const opciones = [1, 2, 3, 4].map(k => {
    const cortes: number[] = [];
    for (let j = 1; j < k; j++) {
      const objetivo = zona.x0 + (zona.x1 - zona.x0) * j / k, previo = cortes.at(-1) ?? zona.x0;
      const c = libres.filter(x => x > previo + 50 && x < zona.x1 - 50)
        .sort((a, b) => Math.abs(a - objetivo) - Math.abs(b - objetivo))[0];
      if (c == null) return undefined;
      cortes.push(c);
    }
    const anchoInicial = (cortes.length ? finHistorico(filas, cortes[0]) : zona.x1) - zona.x0;
    let ancho = anchoInicial, alto = zona.y1 - zona.y0;
    for (const [j, x] of cortes.entries()) {
      const siguen = filas.filter(f => f.piezas.some(p => p[1] > x + 0.5));
      if (!siguen.length) return undefined;
      const izquierda = Math.min(x - SOLAPE, finHistorico(filas, x));
      const derecha = cortes[j + 1] == null ? zona.x1 : finHistorico(filas, cortes[j + 1]);
      ancho = Math.max(ancho, derecha - izquierda);
      alto += Math.max(...siguen.map(f => f.y1)) - Math.min(...siguen.map(f => f.y0));
    }
    const escala = Math.min(anchoV / ancho, (altoV - HUECO_HISTORICO * (k - 1)) / alto);
    return { anchoInicial, escala, filas: k };
  }).filter(o => o != null);
  const una = opciones[0];
  const mejor = opciones.reduce((m, o) => (o.escala > m.escala ? o : m), una);
  return mejor.escala > una.escala * 1.15 ? mejor : una;
}

/** Recupera el ancho y la orientación de texto del modelo que ya lee el flujo DWG. */
export function modeloCortePortanova<C extends { zona: Zona; filas: FilaCorte[] }>(dibujar: (ancho?: number) => C,
  zonasPuertas: Zona[], lado: { corte: Zona; dibujo: Zona }, arriba: { corte: Zona; dibujo: Zona }, largo: number, sinGiro: boolean) {
  const dibujos = new Map<number | undefined, C>();
  const dibujo = (ancho?: number) => {
    let c = dibujos.get(ancho);
    if (!c) { c = dibujar(ancho); dibujos.set(ancho, c); }
    return c;
  };
  const modeloEn = (ventana: Zona) => {
    let c = dibujo(), e = ocupacionHistorica(c.zona, c.filas, ventana);
    const ancho = e.filas > 1 ? e.anchoInicial - 40 : largo > 0 ? (() => {
      const prueba = dibujo(Math.max(250, largo / 3)), q = ocupacionHistorica(prueba.zona, prueba.filas, ventana);
      return q.filas > 1 ? q.anchoInicial - 40 : 0;
    })() : 0;
    if (ancho > 0) { c = dibujo(Math.max(250, ancho)); e = ocupacionHistorica(c.zona, c.filas, ventana); }
    const lona = c.filas.filter(f => !f.muestras);
    if (lona.length < c.filas.length) for (const borde of cortesLibres(lona)) {
      if (borde - 50 < 250 || borde >= c.zona.x1 - 50) continue;
      const prueba = dibujo(borde - 50), q = ocupacionHistorica(prueba.zona, prueba.filas, ventana);
      if (q.escala > 1.02 * e.escala) { c = prueba; e = q; }
    }
    const derecha = escalaEnZona(c.zona, ventana);
    const girada = Math.min((ventana.x1 - ventana.x0) / (c.zona.y1 - c.zona.y0), (ventana.y1 - ventana.y0) / (c.zona.x1 - c.zona.x0));
    return { corte: c, escala: e.filas > 1 ? e.escala : Math.max(derecha, girada),
      invertirTextos: !sinGiro && e.filas === 1 && girada > 1.02 * derecha };
  };
  const L = modeloEn(lado.corte), A = modeloEn(arriba.corte);
  return zonasPuertas.every(z => escalaEnZona(z, arriba.dibujo) > 1.25 * escalaEnZona(z, lado.dibujo))
    && A.escala >= .55 * L.escala ? A : L;
}

import { anchoArial } from '../domain/corteLona/texto.js';
import { alturasTubos } from './calcular.ts';
import { REGLAS_PUERTAS_LUZ } from './puertasluz.ts';
import { rotuloSaco } from './saco.ts';
import { panoContinuoEnrollable, ventanalesEnrollable } from './ventanalesEnrollable.ts';
import type { CotaAlzado, FormaAlzado, GeometriaAlzado } from './alzado.ts';
import type { Puerta, ResultadoPuerta } from './tipos.ts';

/** Textos y cotas lo más grandes que quepan (Iván, 04/12/2026, AR2605862): las cotas suben un estilo (5 → 10 → 15). */
const LETRA_NOTA = 8;
const LETRA_CABECERA = 9;
const LETRA_LADO = 9;
const ESTILO_MAYOR: Record<string, CotaAlzado['estilo']> = { 'XERAL 5': 'XERAL', XERAL: 'XERA 15' };
const mayor = (e: CotaAlzado['estilo']) => (e && ESTILO_MAYOR[e]) || e;
/** El mayor tramo vertical libre de la puerta, entre E.T., ventanas y remates; ahí van el título y «AL CORTE». */
function huecosLibres(H: number, ocupados: Array<[number, number]>): Array<[number, number]> {
  let huecos: Array<[number, number]> = [[0, H]];
  for (const [a, b] of ocupados) {
    huecos = huecos.flatMap(([y0, y1]): Array<[number, number]> => (b <= y0 || a >= y1 ? [[y0, y1]]
      : ([[y0, Math.min(y1, a)], [Math.max(y0, b), y1]] as Array<[number, number]>).filter(([u, v]) => v - u > 2)));
  }
  return huecos;
}
function huecoMayor(H: number, ocupados: Array<[number, number]>): [number, number] {
  return huecosLibres(H, ocupados).sort((u, v) => (v[1] - v[0]) - (u[1] - u[0]))[0] ?? [0, H];
}
/** Título «A1 · REVÉS · OF» en una línea (así va al DWG), centrado en el hueco y lo más grande que quepa. */
function titulo(formas: FormaAlzado[], F: number, [y0, y1]: [number, number], lineas: string[]) {
  const tam = Math.max(7, Math.min(16, (y1 - y0) * 0.6, (F * 0.85) / anchoArial(lineas.join(' · '), 1)));
  formas.push({ tipo: 'texto', x: F / 2, y: (y0 + y1) / 2 + tam * 0.35, lineas, ancla: 'middle', tamano: tam });
}
/** Cadena de la derecha: los tramos cortos con letra de 10 para que el número quepa entre sus rayas. */
const estiloCadena = (tramo: number): CotaAlzado['estilo'] => (tramo < 30 ? 'XERAL 5' : 'XERAL');
/** «AL CORTE» a los dos lados en la misma línea (Iván, 04/12/2026): en el tramo más largo que, por fuera de la lona,
 * esté libre de las E.T. y su cota de alto (con los límites de arriba y abajo de `ocupados`, y hacia abajo) y entre
 * dos rayas de la cadena de la derecha (`hitos`, alturas desde abajo). */
function alCorteLados(formas: FormaAlzado[], F: number, H: number, p: Puerta, tubos: number[], anchoEt: number,
  ocupados: Array<[number, number]>, hitos: number[]) {
  const libres = huecosLibres(H, [ocupados[0], ocupados.at(-1)!, ...p.entradas.map((e, i): [number, number] => {
    const y = H - (tubos[i] ?? e.altura), a = (e.alto || anchoEt) / 2;
    return [y - a - 1, y + a + 1];
  })]);
  const tramos = hitos.slice(1).map((v, i): [number, number] => [H - v, H - hitos[i]]);
  const [y0, y1] = libres.flatMap(([a, b]) => tramos.map(([c, d]): [number, number] => [Math.max(a, c), Math.min(b, d)]))
    .sort((u, v) => (v[1] - v[0]) - (u[1] - u[0]))[0] ?? [0, H];
  const tam = Math.max(5, Math.min(LETRA_LADO, (y1 - y0 - 6) / anchoArial('AL CORTE', 1)));
  for (const x of [-6, F + 6]) formas.push({ tipo: 'texto', x, y: (y0 + y1) / 2, lineas: ['AL CORTE'], ancla: 'middle', giro: -90, tamano: tam });
}
/** Dos notas en la misma línea, una a cada lado, sin pisarse. */
const letraDosNotas = (a: string, b: string, ancho: number) => Math.min(LETRA_NOTA, (ancho * 0.9) / (anchoArial(a, 1) + anchoArial(b, 1)));
/** Flecha que lleva una nota a su raya o borde (Iván, 22/12/2026): fina y rellena, distinta de la FLECHA2 que se pinta
 * en la lona. Solo va en el dibujo: en el plano sale con las cotas y nunca en el corte. El último punto es la punta. */
export const CLASE_INDICACION = 'puerta-indicacion';
/** Velcro de cierre de las E.T.: en el plano, relleno y con el color del velcro de Portanova. Se dibuja de 5, como la
 * oficina, para que se vea impreso; la medida buena es la de su nota (3). */
export const CLASE_VELCRO = 'puerta-velcro';
const ANCHO_VELCRO = 5;
function indicacion(formas: FormaAlzado[], ...puntos: Array<[number, number]>) {
  const [[ax, ay], [bx, by]] = puntos.slice(-2);
  const d = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / d, uy = (by - ay) / d;
  const largo = Math.min(4.5, d * 0.7), base: [number, number] = [bx - ux * largo, by - uy * largo];
  const camino = [...puntos.slice(0, -1), base];
  camino.slice(1).forEach(([x2, y2], i) => formas.push({ tipo: 'linea', clase: CLASE_INDICACION, x1: camino[i][0], y1: camino[i][1], x2, y2 }));
  formas.push({ tipo: 'poligono', clase: CLASE_INDICACION, puntos: [
    [base[0] - uy * largo * 0.24, base[1] + ux * largo * 0.24], [base[0] + uy * largo * 0.24, base[1] - ux * largo * 0.24], [bx, by]] });
}
/** Nota centrada encima de una raya, con la flecha saliendo de su derecha y bajando a la raya. */
function notaSobreRaya(formas: FormaAlzado[], valor: string, centro: number, y: number, ancho: number, tamano: number, yRaya: number) {
  const salida = 9, tam = Math.min(tamano, (ancho - 2 * salida - 8) / anchoArial(valor, 1)), fin = centro + anchoArial(valor, tam) / 2;
  formas.push({ tipo: 'texto', x: centro, y, lineas: [valor], ancla: 'middle', tamano: tam });
  indicacion(formas, [fin + 2, y - tam / 2], [fin + salida, y - tam / 2], [fin + salida, yRaya]);
}
/** Bajo el paño: el hueco entre su borde y las notas deja sitio a las flechas. */
const BAJO_NOTAS = 16;
const DEJAR_PESTANA = 'DEJAR 3 CM MÁS PARA CERRAR DESPUÉS E.T';
/** Sin E.T. en el bajo, los 3 cm son del saco (Iván, 22/12/2026). */
const DEJAR_PESTANA_SACO = 'DEJAR 3 CM MÁS PARA CERRAR EL SACO';
const CERRAR_ET = 'CERRAR E.T · 2 CM MÁXIMO';
/** Las dos notas del bajo, una a cada lado: la pestaña de 3 cm (borde `pie`) y la E.T., que se cierra por su extremo
 * derecho (`et`, de arriba abajo), como en los planos de la oficina. Sin E.T. no hay nada que cerrar (Iván, 22/12/2026). */
function notasDelBajo(formas: FormaAlzado[], F: number, y: number, x0: number, x1: number, pie: number | null, et: [number, number] | null) {
  const tamano = letraDosNotas(DEJAR_PESTANA, CERRAR_ET, x1 - x0), techo = y - tamano - 1.2;
  formas.push({ tipo: 'texto', x: x0, y, lineas: [et ? DEJAR_PESTANA : DEJAR_PESTANA_SACO], ancla: 'start', tamano });
  if (pie !== null) indicacion(formas, [-1.5, techo], [-1.5, pie]);
  if (!et) return;
  formas.push({ tipo: 'texto', x: x1 - anchoArial(CERRAR_ET, tamano), y, lineas: [CERRAR_ET], ancla: 'start', tamano });
  indicacion(formas, [F - 6, techo], [F - 6, et[1] - (et[1] - et[0]) / 4]);
}
function cotaH(x1: number, x2: number, y: number, linea: number, estiloBase: CotaAlzado['estilo'] = 'XERAL', sufijo?: string): CotaAlzado {
  const valor = Math.abs(x2 - x1);
  const estilo = mayor(estiloBase);
  return {
    tipo: 'cota', x1, y1: y, x2, y2: y, linea, valor, sufijo, estilo, marcas: 4,
    texto: { x: (x1 + x2) / 2, y: linea - 3, ancla: 'middle', clase: 'puerta-cota-texto' },
  };
}
function cotaV(x: number, y1: number, y2: number, linea: number, estiloBase: CotaAlzado['estilo'] = 'XERAL', sufijo?: string): CotaAlzado {
  const valor = Math.abs(y2 - y1);
  const estilo = mayor(estiloBase);
  const izq = linea < x;
  return {
    tipo: 'cota', x1: x, y1, x2: x, y2, linea, valor, sufijo, estilo, marcas: 4,
    texto: { x: linea + (izq ? -8 : 8), y: (y1 + y2) / 2, ancla: izq ? 'end' : 'start', giro: -90, clase: 'puerta-cota-texto' },
  };
}

/** Rayas como en Portanova (Iván, 03/12/2026, AR2605862): rosa solo en los bordes de arriba y abajo y en los sacos
 * sueltos; con pestaña de 3 cm, su contorno a la izquierda del bajo. */
function bordesComoPortanova(formas: FormaAlzado[], F: number, H: number, altoPestana: number) {
  formas.push({ tipo: 'linea', clase: 'puerta-referencia', x1: 0, y1: 0, x2: F, y2: 0 });
  formas.push({ tipo: 'linea', clase: 'puerta-referencia', x1: altoPestana ? -3 : 0, y1: H, x2: F, y2: H });
  if (altoPestana) formas.push({ tipo: 'polilinea', clase: 'puerta-referencia', puntos: [[0, H - altoPestana], [-3, H - altoPestana], [-3, H]] });
}
/** Cada E.T. como en Portanova: el borde en «borrar», el eje del tubo, la soldadura en rojo y la flecha FLECHA2 hacia
 * el eje (Iván, 03/12/2026). */
function etComoPortanova(formas: FormaAlzado[], F: number, y: number, altoE: number, margen: number) {
  const ym = y + altoE / 2;
  formas.push({ tipo: 'linea', clase: 'puerta-borrar', x1: 0, y1: y - altoE / 2, x2: F, y2: y - altoE / 2 });
  formas.push({ tipo: 'linea', clase: 'puerta-eje', x1: 0, y1: y, x2: F, y2: y });
  formas.push({ tipo: 'linea', clase: 'puerta-marca', x1: margen, y1: ym, x2: F - margen, y2: ym });
  formas.push({ tipo: 'linea', clase: 'puerta-marca', x1: F / 2, y1: ym, x2: F / 2, y2: ym - 1 });
  formas.push({ tipo: 'poligono', clase: 'puerta-marca', puntos: [[F / 2 + .8, ym - 1], [F / 2, ym - 2.53], [F / 2 - .8, ym - 1]] });
}

/** Cotas de ventanas y recortes de las E.T. como en los planos de Portanova (`ventanasPlano.ts` y `planoTaller.ts`):
 * por cada fila de ventanas, la cadena de posiciones de lado a lado y el alto de las de los extremos; en la primera
 * E.T. con recortes, la cadena de los recortes (los interiores iguales comparten la cota). */
function cotasVentanasYRecortes(formas: FormaAlzado[], p: Puerta, F: number, H: number, tubos: number[], ple: boolean, anchoEt: number) {
  formas.push(...cotasVentanasLuz(p, F, H, ple));
  cotasRecortes(formas, p, F, H, tubos, anchoEt);
}
/** Cotas de las ventanas sueltas. La pantalla las cambia por las suyas, así que las busca con esta misma función. */
export function cotasVentanasLuz(p: Puerta, F: number, H: number, ple: boolean): CotaAlzado[] {
  const formas: CotaAlzado[] = [];
  for (const y of new Set(p.ventanas.map(v => v.y))) {
    const fila = p.ventanas.filter(v => v.y === y).sort((a, b) => a.x - b.x);
    const ym = H - y - fila[0].alto / 2;
    const xs = [0, ...fila.flatMap(v => [v.x, v.x + v.ancho]), F];
    xs.slice(1).forEach((x, i) => { if (x > xs[i]) formas.push(cotaH(xs[i], x, ym, ym, 'XERAL 5')); });
    for (const [i, v] of fila.entries()) {
      const extremo = i === fila.length - 1 || (ple && i === 0);
      const x = v.x + (i ? v.ancho - 12 : 12);
      if (extremo || v.alto !== fila[0].alto) formas.push(cotaV(x, H - v.y - v.alto, H - v.y, x, 'XERAL 5'));
    }
  }
  if (!ple) {
    const ys = [0, ...new Set(p.ventanas.map(v => v.y))].sort((a, b) => a - b);
    ys.slice(1).forEach((y, i) => { if (y > ys[i]) formas.push(cotaV(-26, H - y, H - ys[i], -26, 'XERAL 5')); });
  }
  return formas;
}
function cotasRecortes(formas: FormaAlzado[], p: Puerta, F: number, H: number, tubos: number[], anchoEt: number) {
  // Aquí los recortes van por dentro de la E.T. (no tocan los bordes como en Portanova): la cadena va del borde al
  // principio del primero, su ancho, al siguiente… y al borde. Cada recorte con su cota
  // (Iván, 04/12/2026, AR2605862: faltaba el tramo hasta el principio del primero y el ancho de los demás).
  const i = p.entradas.findIndex(e => e.huecos.length > 0);
  if (i < 0) return;
  const e = p.entradas[i];
  const altoE = e.alto || anchoEt;
  const y = H - (tubos[i] ?? e.altura) - altoE / 2;
  const hs = [...e.huecos].sort((a, b) => a.x - b.x);
  const tramos: [number, number][] = [];
  let x0 = 0;
  for (const h of hs) {
    tramos.push([x0, h.x], [h.x, h.x + h.ancho]);
    x0 = h.x + h.ancho;
  }
  tramos.push([x0, F]);
  for (const [a, b] of tramos) if (b - a > 0.01) formas.push({ ...cotaH(a, b, y, y - 6), estilo: 'XERAL 5' });
}

/** Alzado en cm (y hacia abajo, compatible con SVG y con escribirPlanoAraujo para DWG/DXF) de Belts Vigo. */
export function alzadoBelts(p: Puerta, r: ResultadoPuerta, letra = 'A'): GeometriaAlzado {
  const F = p.frente > 0 ? p.frente : 300;
  const H = p.alto > 0 ? p.alto : 400;
  const b = p.belts!;
  const ple = p.modelo === 'PUERTAPLE';
  const enr = p.modelo === 'PUERTAENR';
  const formas: FormaAlzado[] = [];
  const letraBase = Math.min(10, Math.max(7, Math.min(F / 28, H / 42)));

  // Contorno del cuerpo
  formas.push({ tipo: 'rect', clase: 'puerta-lona', x: 0, y: 0, ancho: F, alto: H });
  bordesComoPortanova(formas, F, H, b.bajoEt > 0 && b.pestana3 ? b.bajoEt : 0);
  // Pestaña 3 cm y E.T. inferior integrada
  if (b.bajoEt > 0) {
    formas.push({ tipo: 'linea', clase: 'puerta-marca', x1: b.pestana3 ? -3 : 0, y1: H - b.bajoEt, x2: F, y2: H - b.bajoEt });
    formas.push({ tipo: 'texto', x: F / 2, y: H - b.bajoEt / 2 + 2, lineas: [b.etiquetaEtInferior || 'E.T. INFERIOR'], ancla: 'middle', tamano: Math.min(LETRA_NOTA, b.bajoEt * 0.55) });
    if (b.pestana3) notasDelBajo(formas, F, H + BAJO_NOTAS, -3, F + 2, H, [H - b.bajoEt, H]);
  }

  // Cabecera
  if (enr) {
    if (b.cabecera === 'varilla') {
      formas.push({ tipo: 'linea', clase: 'puerta-marca', x1: p.margenMarcas, y1: 3.5, x2: F - p.margenMarcas, y2: 3.5 });
      formas.push({ tipo: 'texto', x: F / 2, y: -8, lineas: ['VARILLA NEGRA (4,5)'], ancla: 'middle', tamano: LETRA_CABECERA });
    } else {
      formas.push({ tipo: 'texto', x: F / 2, y: -8, lineas: ['AL CORTE'], ancla: 'middle', tamano: LETRA_CABECERA });
    }
  } else {
    formas.push({ tipo: 'linea', clase: 'puerta-borrar', x1: 0, y1: p.apilable.bolsillo, x2: F, y2: p.apilable.bolsillo });
    formas.push({ tipo: 'linea', clase: 'puerta-marca', x1: p.margenMarcas, y1: p.apilable.bolsillo / 2, x2: F - p.margenMarcas, y2: p.apilable.bolsillo / 2 });
    formas.push({ tipo: 'texto', x: F / 2, y: -8, lineas: [b.etiquetaEt || 'E.T Ø40 mm'], ancla: 'middle', tamano: LETRA_CABECERA });
  }

  // Laterales AL CORTE y notas de Belts. Con cierre de velcro, que va a la derecha, las E.T. se pisan por la izquierda
  // (planos de AR2604762 y AR2604618); sin él, por la derecha (AR2505965, AR2602598…).
  const velcro = Boolean(enr && b.cierreVelcro), pisarIzquierda = Boolean(enr && b.pisarEt1cm && velcro);
  if (enr && b.pisarEt1cm) {
    formas.push({ tipo: 'texto', x: pisarIzquierda ? -48 : F + 90, y: H / 2, lineas: ['DE ESTE LADO PISAR LAS E.T. 1 CM'], ancla: 'middle', giro: -90, tamano: LETRA_CABECERA });
  }

  // Entradas de tubo
  const tubos = ple ? alturasTubos(p) : p.entradas.map(e => e.altura);
  const tocaVentana = (y: number, altoE: number) => p.ventanas.some(v => {
    const vy0 = H - v.y - v.alto, vy1 = H - v.y;
    return y + altoE / 2 + 15 >= vy0 && y - altoE / 2 - 4 <= vy1;
  });
  // Los cristales del ventanal no están en `ventanas`: con dos E.T. seguidas de ventanal, la nota caía dentro del cristal y
  // al arreglar el solape acababa lejos, con una guía cruzando el dibujo (AR2505965).
  const cristales = enr && !panoContinuoEnrollable(p) && p.enrollable.T > 0 ? ventanalesEnrollable(p) : [];
  const enCristal = (y0: number, y1: number) => {
    let desde = p.enrollable.T;
    return cristales.some(v => {
      const c0 = desde + b.anchoEt / 2, c1 = c0 + Math.max(4, v.D - b.anchoEt);
      desde += v.D;
      return y1 > c0 - 1 && y0 < c1 + 1;
    });
  };
  // La nota del velcro, a la derecha; si no cabe junto a la de la E.T., un renglón más abajo (en pantalla va en mm y ocupa más).
  const NOTA_VELCRO = 'CIERRE VELCRO (3)', finVelcro = F - 12, etiquetaEt = b.etiquetaEt || `E.T ${b.anchoEt} CM`;
  const bajaVelcro = F / 2 + anchoArial(etiquetaEt, LETRA_NOTA) * 0.65 > finVelcro - anchoArial(NOTA_VELCRO, 7) * 1.6 ? 10 : 0;
  let entradaConNota = -1;
  for (const [i, e] of p.entradas.entries()) {
    const eje = tubos[i] ?? e.altura;
    const altoE = e.alto || b.anchoEt;
    const y = H - eje;
    etComoPortanova(formas, F, y, altoE, p.margenMarcas);
    if (!tocaVentana(y, altoE) && !e.huecos.length && !enCristal(y + altoE / 2 + 10 - LETRA_NOTA, y + altoE / 2 + 10)) {
      formas.push({ tipo: 'texto', x: F / 2, y: y + altoE / 2 + 10, lineas: [b.etiquetaEt || `E.T ${altoE} CM`], ancla: 'middle', tamano: LETRA_NOTA });
      const yNota = y + altoE / 2 + 10 + bajaVelcro;
      if (velcro && entradaConNota < 0 && !tocaVentana(y, altoE + 2 * bajaVelcro) && !enCristal(yNota - 7, yNota)) {
        formas.push({ tipo: 'texto', x: finVelcro, y: yNota, lineas: [NOTA_VELCRO], ancla: 'end', tamano: 7 });
        indicacion(formas, [finVelcro + 2, yNota - 3], [F - ANCHO_VELCRO / 2, yNota - 3], [F - ANCHO_VELCRO / 2, y + altoE / 2]);
        entradaConNota = i;
      }
    }
    if (velcro) formas.push({ tipo: 'rect', clase: CLASE_VELCRO, x: F - ANCHO_VELCRO, y: y - altoE / 2, ancho: ANCHO_VELCRO, alto: altoE });
    formas.push(cotaV(0, y - altoE / 2, y + altoE / 2, -16, 'XERAL 5'));
    for (const h of e.huecos) {
      formas.push({ tipo: 'rect', clase: 'puerta-ventana puerta-entrada-tubo', x: h.x, y: y - altoE / 2 + h.y, ancho: h.ancho, alto: h.alto, radio: h.radio });
    }
  }

  // Ventanales (si enrollable con ventanal)
  if (enr && !panoContinuoEnrollable(p) && p.enrollable.T > 0) {
    const vs = ventanalesEnrollable(p);
    let yT = p.enrollable.T;
    for (const v of vs) {
      const altoVis = Math.max(4, v.D - b.anchoEt);
      const yIni = yT + b.anchoEt / 2;
      formas.push({ tipo: 'rect', clase: 'puerta-cristal', x: v.margen, y: yIni, ancho: Math.max(4, F - 2 * v.margen), alto: altoVis });
      formas.push(cotaH(v.margen - 2, F - v.margen + 2, yIni + altoVis / 2, yIni + altoVis / 2, 'XERAL 5'));
      yT += v.D;
    }
  }

  // Ventanas individuales
  for (const v of p.ventanas) {
    const vy = H - v.y - v.alto;
    formas.push({ tipo: 'rect', clase: 'puerta-ventana', x: v.x, y: vy, ancho: v.ancho, alto: v.alto, radio: v.radio });
    formas.push({ tipo: 'rect', clase: 'puerta-cristal', x: v.x - 2, y: vy - 2, ancho: v.ancho + 4, alto: v.alto + 4, radio: v.radioCristal });
    formas.push(cotaH(v.x, v.x + v.ancho, vy + v.alto / 2, vy + v.alto / 2, 'XERAL 5'));
    formas.push(cotaV(v.x + 10, vy, vy + v.alto, v.x + 10, 'XERAL 5'));
  }

  // Identificación de paños (REVÉS, OF, cantidad, A1/A2…)
  const ofTxt = p.of.trim() || 'SIN OF';
  const ocupados: Array<[number, number]> = [
    [-Infinity, ple ? p.apilable.bolsillo + 3 : 8],
    ...p.entradas.map((e, i): [number, number] => {
      const y = H - (tubos[i] ?? e.altura), a = (e.alto || b.anchoEt) / 2;
      return [y - a - 3, y + a + 14 + (i === entradaConNota ? bajaVelcro : 0)];
    }),
    [H - Math.max(b.bajoEt, 0) - 12, Infinity],
  ];
  const ventanas = p.ventanas.map((v): [number, number] => [H - v.y - v.alto - 4, H - v.y + 4]);
  const hueco = huecoMayor(H, [...ocupados, ...ventanas]);
  titulo(formas, F, hueco, [`${letra}1`, ...(p.cantidad > 1 ? [`X${p.cantidad}`] : []), 'REVÉS', ofTxt]);

  // Cotas principales: frente, cadena derecha y alto total
  formas.push(cotaH(0, F, 0, -26, 'XERA 15'));
  const hitos = [...new Set([0, ...tubos.filter(y => y > 0 && y < H), H])].sort((a, c) => a - c);
  hitos.slice(1).forEach((y, i) => {
    formas.push(cotaV(F, H - y, H - hitos[i], F + 38, estiloCadena(y - hitos[i])));
  });
  formas.push(cotaV(F, 0, H, F + 66, 'XERA 15'));
  // Laterales AL CORTE en el hueco libre, lejos de las cotas de las E.T. (Iván, 04/12/2026).
  alCorteLados(formas, F, H, p, tubos, b.anchoEt, ocupados, hitos);

  // Saco exterior desplegado rectangular sin pestaña
  const ySaco = H + 28;
  formas.push({ tipo: 'rect', clase: 'puerta-referencia', x: 0, y: ySaco, ancho: F, alto: b.altoSaco });
  formas.push({ tipo: 'texto', x: F / 2, y: ySaco + b.altoSaco / 2 + 3, lineas: [rotuloSaco(p)], ancla: 'middle', tamano: Math.min(12, b.altoSaco * 0.4) });
  formas.push(cotaH(0, F, ySaco + b.altoSaco, ySaco + b.altoSaco + 14, 'XERAL 5'));
  formas.push(cotaV(0, ySaco, ySaco + b.altoSaco, -18, 'XERAL 5'));

  const xMin = pisarIzquierda ? -66 : -55;
  const xMax = F + (enr && b.pisarEt1cm && !pisarIzquierda ? 110 : 88);
  const yMin = -48;
  const yMax = ySaco + b.altoSaco + 32;
  return { formas, vista: { xMin, yMin, ancho: xMax - xMin, alto: yMax - yMin }, letraBase, F, H };
}

/** Alzado en cm (y hacia abajo, compatible con SVG y con escribirPlanoAraujo para DWG/DXF) de Puertas Luz. */
export function alzadoPuertasLuz(p: Puerta, _r: ResultadoPuerta, letra = 'A'): GeometriaAlzado {
  const F = p.frente > 0 ? p.frente : 300;
  const H = p.alto > 0 ? p.alto : 400;
  const pl = p.puertasluz!;
  const formas: FormaAlzado[] = [];
  const letraBase = Math.min(10, Math.max(7, Math.min(F / 28, H / 42)));
  const ofTxt = p.of.trim() || 'SIN OF';

  if (pl.variante === 'transparente') {
    const margen = pl.margenLateral ?? 6;
    const tramos = pl.tramosTransparentes ?? [92, 88, 59.5];
    const hCuerpo = Math.max(40, H - pl.altoFaldon);
    formas.push({ tipo: 'rect', clase: 'puerta-lona', x: 0, y: 0, ancho: F, alto: hCuerpo });
    formas.push({ tipo: 'rect', clase: 'puerta-referencia', x: 0, y: hCuerpo, ancho: F, alto: pl.altoFaldon });
    formas.push({ tipo: 'texto', x: F / 2, y: -8, lineas: ['VARILLA NEGRA (4,5)'], ancla: 'middle', tamano: LETRA_CABECERA });
    formas.push({ tipo: 'texto', x: -9, y: hCuerpo * 0.3, lineas: ['AL CORTE'], ancla: 'middle', giro: -90, tamano: LETRA_LADO });
    formas.push({ tipo: 'texto', x: F + 9, y: hCuerpo * 0.3, lineas: ['AL CORTE'], ancla: 'middle', giro: -90, tamano: LETRA_LADO });
    const tSaco = Math.min(LETRA_NOTA, pl.altoFaldon * 0.55);
    formas.push({ tipo: 'texto', x: F / 2, y: hCuerpo + pl.altoFaldon / 2 + tSaco * 0.35, lineas: [`SACO DE ${Math.round(pl.altoFaldon * 10)}`], ancla: 'middle', tamano: tSaco });

    const sumaTramos = tramos.reduce((s, v) => s + v, 0) || 1;
    let yCursor = 8;
    const utilH = Math.max(20, hCuerpo - 16);
    for (const [i, hT] of tramos.entries()) {
      const hVis = (hT / sumaTramos) * utilH;
      formas.push({ tipo: 'rect', clase: 'puerta-cristal', x: margen, y: yCursor, ancho: Math.max(4, F - 2 * margen), alto: Math.max(8, hVis - 6) });
      formas.push({ tipo: 'texto', x: F / 2, y: yCursor + hVis / 2, lineas: [i === 0 ? `${ofTxt} · TRANSP. 1` : `TRANSP. ${i + 1}`], ancla: 'middle', tamano: Math.min(12, F / 20) });
      formas.push(cotaH(margen - 2, F - margen + 2, yCursor + hVis - 10, yCursor + hVis - 10, 'XERAL 5'));
      if (i < tramos.length - 1) {
        const yEt = yCursor + hVis - 3;
        formas.push({ tipo: 'linea', clase: 'puerta-marca', x1: 0, y1: yEt, x2: F, y2: yEt });
        formas.push({ tipo: 'texto', x: F / 2, y: yEt + 2, lineas: ['3 CM (HUECOS)'], ancla: 'middle', tamano: 7 });
      }
      yCursor += hVis;
    }
    formas.push(cotaH(0, F, 0, -24, 'XERA 15'));
    formas.push(cotaV(F, 0, hCuerpo, F + 24, 'XERAL'));
    formas.push(cotaV(F, hCuerpo, H, F + 24, 'XERAL'));
    formas.push(cotaV(F, 0, H, F + 50, 'XERA 15'));
  } else {
    const ple = pl.variante === 'apilable';
    // Tubo en el faldón (Iván, 03/12/2026, AR2605862; planos de AR2602927, AR2600508, AR2600374): el paño baja
    // `bajoEt` bajo el faldón y la E.T. Ø40 va en la franja, soldada con el saco. Sin tubo (AR2501810, AR2503726)
    // el paño acaba en el bajo y la franja es solo el saco.
    const bajoEt = pl.bajoEt > 0 ? pl.bajoEt : 0;
    const yFranja = H - pl.altoFaldon;
    // Sin tubo, como Portanova y el cálculo: el saco se suelda 2 cm. En la apilable la marca va a la altura del faldón
    // y el paño baja 2 cm de ella (Iván, 04/12/2026, AR2605862); la enrollable corta en el faldón con la marca 2 más arriba.
    const soldadura = REGLAS_PUERTAS_LUZ.soldaduraSaco;
    const yMarca = bajoEt || ple ? yFranja : yFranja - soldadura;
    const yCorte = bajoEt ? H + bajoEt : ple ? yFranja + soldadura : yFranja;
    // Plantilla PUERTAS LUZ (Iván, 04/12/2026, AR2605862): el borde de arriba del paño está medio bolsillo por encima
    // de la raya rosa del alto (y = 0), que es lo que se corta; las cotas del alto salen de la raya rosa.
    const sobreAlto = ple ? p.apilable.bolsillo / 2 : 0;
    formas.push({ tipo: 'rect', clase: 'puerta-lona', x: 0, y: -sobreAlto, ancho: F, alto: yCorte + sobreAlto });
    // Las rayas que cruzan la pestaña siguen hasta su borde
    // (Iván, 04/12/2026: «se ven cortadas en la pestaña de la izquierda»).
    // Sin tubo en el faldón la pestaña de 3 cm es del saco, no del paño (Iván, 04/12/2026).
    const xPestana = pl.pestana3 ? -REGLAS_PUERTAS_LUZ.pestanaAncho : 0;
    bordesComoPortanova(formas, F, yCorte, pl.pestana3 && bajoEt ? Math.max(4, yCorte - yMarca) : 0);
    formas.push({ tipo: 'linea', clase: 'puerta-marca', x1: xPestana, y1: yMarca, x2: F, y2: yMarca });
    notaSobreRaya(formas, 'SOLDAR SACO 2CM', F / 2, yMarca - 4, F, LETRA_NOTA, yMarca);
    formas.push(cotaV(xPestana, yMarca, yCorte, -16, 'XERAL 5'));
    if (bajoEt) {
      formas.push({ tipo: 'linea', clase: 'puerta-eje', x1: xPestana, y1: H, x2: F, y2: H });
      const tEt = Math.min(LETRA_NOTA, (pl.altoFaldon + bajoEt) * 0.4);
      formas.push({ tipo: 'texto', x: F / 2, y: yFranja + (pl.altoFaldon + bajoEt) / 2 + tEt * 0.35, lineas: ['E.T. Ø40'], ancla: 'middle', tamano: tEt });
    } else {
      // El saco como queda puesto (Iván, 04/12/2026): cuelga de la marca de soldar con el alto del faldón, en rosa,
      // y lleva a la izquierda la pestaña de 3 cm, que ocupa todo su alto.
      formas.push({ tipo: 'rect', clase: 'puerta-referencia', x: xPestana, y: yMarca, ancho: F - xPestana, alto: pl.altoFaldon });
      if (xPestana) formas.push({ tipo: 'linea', clase: 'puerta-referencia', x1: 0, y1: yMarca, x2: 0, y2: yMarca + pl.altoFaldon });
      const tSaco = Math.min(LETRA_NOTA, (yMarca + pl.altoFaldon - yCorte) * 0.55);
      formas.push({ tipo: 'texto', x: F / 2, y: (yCorte + yMarca + pl.altoFaldon) / 2 + tSaco * 0.35, lineas: [`SACO DE ${Math.round(pl.altoFaldon * 10)}`], ancla: 'middle', tamano: tSaco });
    }
    // Sin tubo no hay E.T. en el bajo: la pestaña es la del saco y la nota de cerrar no sale.
    notasDelBajo(formas, F, Math.max(yCorte, H) + BAJO_NOTAS, -4, F + 4,
      xPestana ? (bajoEt ? yCorte : yMarca + pl.altoFaldon) : null, bajoEt ? [yMarca, yCorte] : null);

    if (ple) {
      formas.push({ tipo: 'linea', clase: 'puerta-marca', x1: p.margenMarcas, y1: sobreAlto, x2: F - p.margenMarcas, y2: sobreAlto });
      formas.push({ tipo: 'texto', x: F / 2, y: -sobreAlto - 8, lineas: ['E.T Ø40 mm'], ancla: 'middle', tamano: LETRA_CABECERA });
    } else {
      formas.push({ tipo: 'linea', clase: 'puerta-marca', x1: p.margenMarcas, y1: pl.cabecera === 'bd' ? 4.5 : 3.5, x2: F - p.margenMarcas, y2: pl.cabecera === 'bd' ? 4.5 : 3.5 });
      formas.push({ tipo: 'texto', x: F / 2, y: -8, lineas: [pl.cabecera === 'bd' ? 'BD (4.5)' : 'VARILLA NEGRA (4,5)'], ancla: 'middle', tamano: LETRA_CABECERA });
    }

    const tubos = ple ? alturasTubos(p) : p.entradas.map(e => e.altura);
    const tocaVentana = (y: number, altoE: number) => p.ventanas.some(v => {
      const vy0 = H - v.y - v.alto, vy1 = H - v.y;
      return y + altoE / 2 + 15 >= vy0 && y - altoE / 2 - 4 <= vy1;
    });
    let rotulosEt = 0;
    for (const [i, e] of p.entradas.entries()) {
      const eje = tubos[i] ?? e.altura;
      const altoE = e.alto || pl.anchoEt;
      const y = H - eje;
      etComoPortanova(formas, F, y, altoE, p.margenMarcas);
      if (!tocaVentana(y, altoE) && !e.huecos.length && rotulosEt < 2) {
        formas.push({ tipo: 'texto', x: F / 2, y: y + altoE / 2 + 10, lineas: [ple ? 'E.T Ø40 mm' : '3 CM (HUECOS)'], ancla: 'middle', tamano: LETRA_NOTA });
        rotulosEt++;
      }
      formas.push(cotaV(0, y - altoE / 2, y + altoE / 2, -16, 'XERAL 5'));
      for (const h of e.huecos) {
        formas.push({ tipo: 'rect', clase: 'puerta-ventana puerta-entrada-tubo', x: h.x, y: y - altoE / 2 + h.y, ancho: h.ancho, alto: h.alto, radio: h.radio });
      }
    }

    for (const v of p.ventanas) {
      const vy = H - v.y - v.alto;
      formas.push({ tipo: 'rect', clase: 'puerta-ventana', x: v.x, y: vy, ancho: v.ancho, alto: v.alto, radio: v.radio });
      formas.push({ tipo: 'rect', clase: 'puerta-cristal', x: v.x - 2, y: vy - 2, ancho: v.ancho + 4, alto: v.alto + 4, radio: v.radioCristal });
    }
    // Cotas de ventanas y recortes como en Portanova (Iván, 04/12/2026, AR2605862: faltaban).
    cotasVentanasYRecortes(formas, p, F, H, tubos, ple, pl.anchoEt);

    const ocupados: Array<[number, number]> = [
      [-Infinity, ple ? sobreAlto + 4 : 8],
      ...p.entradas.map((e, i): [number, number] => {
        const y = H - (tubos[i] ?? e.altura), a = (e.alto || pl.anchoEt) / 2;
        return [y - a - 3, y + a + 14];
      }),
        [yMarca - 12, Infinity],
    ];
    const ventanas = p.ventanas.map((v): [number, number] => [H - v.y - v.alto - 4, H - v.y + 4]);
  const hueco = huecoMayor(H, [...ocupados, ...ventanas]);
    titulo(formas, F, hueco, [`${letra}1`, ...(p.cantidad > 1 ? [`X${p.cantidad}`] : []), 'REVÉS', ofTxt]);

    formas.push(cotaH(0, F, -sobreAlto, -sobreAlto - 24, 'XERA 15'));
    const hitos = [...new Set([0, pl.altoFaldon, ...tubos.filter(y => y > pl.altoFaldon && y < H), H])].sort((a, c) => a - c);
    hitos.slice(1).forEach((y, i) => formas.push(cotaV(F, H - y, H - hitos[i], F + 38, estiloCadena(y - hitos[i]))));
    formas.push(cotaV(F, 0, H, F + 66, 'XERA 15'));
    // Los lados van al corte, como en Belts y la transparente (Iván, 04/12/2026, AR2605862); en el hueco libre,
    // lejos de las cotas de las E.T., y los dos en la misma línea.
    alCorteLados(formas, F, H, p, tubos, pl.anchoEt, ocupados, hitos);
  }

  // Lo que el paño apilable sube sobre la raya rosa del alto, para que quepa en la vista.
  const arribaVista = pl.variante === 'apilable' ? p.apilable.bolsillo / 2 : 0;
  // Faldón exterior desplegado
  // Sin tubo en el faldón, el saco lleva la pestaña de 3 cm: frente + 3, como en el cálculo (Iván, 04/12/2026).
  const pestanaEnSaco = pl.pestana3 && pl.variante !== 'transparente' && !(pl.bajoEt > 0);
  const wFaldon = F + pl.extraAnchoFaldon + (pestanaEnSaco ? REGLAS_PUERTAS_LUZ.pestanaAncho : 0);
  const hFaldon = 2 * pl.altoFaldon;
  const yFaldon = H + (pl.variante === 'transparente' ? 0 : Math.max(0, pl.bajoEt)) + 28;
  formas.push({ tipo: 'rect', clase: 'puerta-referencia', x: 0, y: yFaldon, ancho: wFaldon, alto: hFaldon });
  formas.push({ tipo: 'texto', x: wFaldon / 2, y: yFaldon + hFaldon / 2 + 3, lineas: [rotuloSaco(p)], ancla: 'middle', tamano: Math.min(12, hFaldon * 0.38) });
  formas.push(cotaH(0, wFaldon, yFaldon + hFaldon, yFaldon + hFaldon + 14, 'XERAL 5'));
  formas.push(cotaV(0, yFaldon, yFaldon + hFaldon, -18, 'XERAL 5'));

  // Saco interior para arena (22 cm)
  let yFondo = yFaldon + hFaldon + 26;
  if (pl.sacoArena) {
    const wArena = Math.max(20, F - pl.descuentoSacoArena);
    const hArena = REGLAS_PUERTAS_LUZ.altoSacoArena;
    const yArena = yFondo + 14;
    const solTxt = pl.soldaduraSacoArena.toLocaleString('es-ES', { maximumFractionDigits: 1 });
    formas.push({ tipo: 'rect', clase: 'puerta-referencia', x: 0, y: yArena, ancho: wArena, alto: hArena });
    // Rayas de rotulador a 1,5 cm del borde, como en la pieza del corte (Iván, 04/12/2026).
    const mR = REGLAS_PUERTAS_LUZ.margenRayasSacoArena;
    formas.push({ tipo: 'linea', clase: 'puerta-marca', x1: mR, y1: yArena + pl.soldaduraSacoArena, x2: wArena - mR, y2: yArena + pl.soldaduraSacoArena });
    formas.push({ tipo: 'linea', clase: 'puerta-marca', x1: REGLAS_PUERTAS_LUZ.pisarSacoArena, y1: yArena + mR, x2: REGLAS_PUERTAS_LUZ.pisarSacoArena, y2: yArena + hArena - mR });
    notaSobreRaya(formas, `SOLDAR ${solTxt}CM PARA CERRAR EL CILINDRO`, wArena / 2, yArena - 5, wArena, 7, yArena + pl.soldaduraSacoArena);
    formas.push({ tipo: 'texto', x: wArena / 2, y: yArena + hArena / 2 + 3, lineas: [(pl.materialSacoArena || `${p.material} ${p.color}`).replace(/^LAC\s*900\s*/i, 'SACO 900 GR ')], ancla: 'middle', tamano: Math.min(9, hArena * 0.4) });
    // En las puertas estrechas las dos notas se pisaban y «PISAR 3CM» acababa lejos del saco (AR2604660).
    const relleno = 'SACO PARA CLIENTE RELLENE DE ARENA', pisar = 'PISAR 3CM', yPie = yArena + hArena;
    const tArena = Math.min(7, (wArena - 13) / (anchoArial(relleno, 1) + anchoArial(pisar, 1)));
    const xRelleno = Math.max(wArena / 2, 11 + anchoArial(pisar, tArena) + anchoArial(relleno, tArena) / 2);
    formas.push({ tipo: 'texto', x: xRelleno, y: yPie + 10, lineas: [relleno], ancla: 'middle', tamano: tArena });
    formas.push({ tipo: 'texto', x: 3, y: yPie + 10, lineas: [pisar], ancla: 'start', tamano: tArena });
    indicacion(formas, [14, yPie + 10 - tArena - 1.2], [REGLAS_PUERTAS_LUZ.pisarSacoArena, yPie - 7]);
    formas.push(cotaH(0, wArena, yArena + hArena, yArena + hArena + 26, 'XERAL 5'));
    formas.push(cotaV(0, yArena, yArena + hArena, -18, 'XERAL 5'));
    yFondo = yArena + hArena + 38;
  }

  return {
    formas,
    vista: { xMin: -52, yMin: -44 - arribaVista, ancho: Math.max(F, wFaldon) + 144, alto: yFondo + 52 + arribaVista },
    letraBase, F, H,
  };
}

import { normalizeFaldon, medidasTerminado, aumentoRemate, rayaRemate, cotasLateral } from './faldonConfiguration.js';

// Lados del polígono terminado en orden antihorario desde abajo-izquierda: abajo, derecha, arriba, izquierda.
const LADOS = ['abajo', 'derecha', 'arriba', 'izquierda'];
export const ANCHO_FLEJE_CM = 19;
const RETIRADA_FLEJE_TUBO_CM = 13;
const BN_PARED_FUERA_DE_FLEJE = 4;

/** Qué borde de la ficha es cada lado del dibujo. */
export function bordeDeLado(f, lado) {
  if (f.tipo === 'FRONTAL' || lado === 'abajo' || lado === 'arriba') return lado;
  const paredIzq = f.mano !== 'MFD';
  return (lado === 'izquierda') === paredIzq ? 'pared' : 'delante';
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const norm = (v) => { const n = Math.hypot(v[0], v[1]); return [v[0] / n, v[1] / n]; };
// Normal exterior de un lado recorrido en sentido antihorario.
const exterior = (a, b) => { const d = norm(sub(b, a)); return [d[1], -d[0]]; };
const desplazar = ([a, b], d) => { const n = exterior(a, b); return [[a[0] + n[0] * d, a[1] + n[1] * d], [b[0] + n[0] * d, b[1] + n[1] * d]]; };
function cruce([a, b], [c, d]) {
  const r = sub(b, a), s = sub(d, c), den = r[0] * s[1] - r[1] * s[0];
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  return [a[0] + t * r[0], a[1] + t * r[1]];
}

function encuentroLateral(f) {
  const { alcance, desnivel, eje, carga } = cotasLateral(f);
  const remate = f.remates.pared;
  // La separación se mide desde la referencia de pared a la altura del tubo.
  const desplazamiento = remate.tipo === 'ET_FLEJE' && (remate.flejeHasta ?? Infinity) >= f.alturaAtras - 17
    ? remate.desplazamientoFleje : 0;
  const s = f.separacion - desplazamiento;
  const estandar = f.encuentroTubo === 'ESTANDAR' && f.separacion != null && s + 7 < alcance;
  if (!estandar) return { desnivel, frente: carga, pared: eje };
  const horizontal = alcance - s, vertical = eje - carga - 3;
  // Tangente superior a un tubo de R4 que pasa 3 cm por encima del tornillo de carga.
  const m = (horizontal * vertical + 4 * Math.sqrt(horizontal ** 2 + vertical ** 2 - 16)) / (horizontal ** 2 - 16);
  return { desnivel, frente: carga + 3, pared: carga + 3 + m * alcance, eje, s };
}

function segmentosParedFleje({ remate, margenEt, xPared, yBajo, yAlto, sentido, bordeBajo, bordeAlto, recorte }) {
  const limitar = (y) => Math.max(yBajo, Math.min(yAlto, y));
  const desde = limitar(yBajo + (remate.flejeDesde ?? 0));
  const hasta = limitar(remate.flejeHasta == null ? yAlto : yBajo + remate.flejeHasta);
  const limites = [...new Set([yBajo, desde, hasta, yAlto])].sort((a, b) => a - b);
  const puntos = [], marcas = [];
  for (let i = 0; i + 1 < limites.length; i++) {
    const [a, b] = [limites[i], limites[i + 1]];
    const tieneFleje = a >= desde && b <= hasta;
    const margen = tieneFleje ? margenEt : BN_PARED_FUERA_DE_FLEJE;
    const x = xPared + sentido * (margen + (tieneFleje ? remate.desplazamientoFleje : 0));
    const recta = [[x, 0], [x, 1]];
    const primero = i === 0 ? cruce(recta, bordeBajo) : [x, a];
    const ultimo = b === yAlto && !recorte ? cruce(recta, bordeAlto) : [x, b];
    puntos.push(primero, ultimo);
    const xMarca = x - sentido * 2 * margen;
    marcas.push({ distancia: 2 * margen, x1: xMarca, x2: xMarca, y1: a, y2: b });
  }
  return { puntos, marcas };
}

export function geometriaFaldon(raw, { esPvc }) {
  const f = normalizeFaldon(raw), m = medidasTerminado(f);
  const tope = Math.max(m.izq, m.der);
  const lateral = f.tipo === 'LATERAL' ? encuentroLateral(f) : null;
  const espejo = f.mano === 'MFD';
  const orientar = ([x, y]) => [espejo ? m.ancho - x : x, y];
  const baseLateral = lateral && [[0, lateral.desnivel], [m.ancho, 0], [m.ancho, lateral.frente], [0, lateral.pared]];
  const prolongacion = (borde) => f.remates[borde]?.tipo === 'UNION_FRONTAL' ? f.remates[borde].prolongacion : 0;
  const pIzq = prolongacion('izquierda'), pDer = prolongacion('derecha');
  const base = baseLateral
    ? (espejo ? [baseLateral[1], baseLateral[0], baseLateral[3], baseLateral[2]].map(orientar) : baseLateral)
    : [[-pIzq, tope - m.izq], [m.ancho + pDer, tope - m.der], [m.ancho + pDer, tope], [-pIzq, tope]];
  const aumentos = Object.fromEntries(LADOS.map((l) => [l, aumentoRemate(f.remates[bordeDeLado(f, l)], esPvc)]));
  const lados = LADOS.map((l, i) => [base[i], base[(i + 1) % 4]]);
  // La unión del lateral prolonga el corte desde el eje delantero. Las cotas de obra
  // y los márgenes de ventana se siguen midiendo desde ese eje.
  const bordesCorte = LADOS.map((lado, i) => {
    const extra = bordeDeLado(f, lado) === 'delante' ? prolongacion('delante') : 0;
    return desplazar(lados[i], aumentos[lado] + extra);
  });
  const esquinas = LADOS.map((_, i) => cruce(bordesCorte[(i + 3) % 4], bordesCorte[i]));
  let corteSinMover = esquinas, centroTubo, arco, saltoArco, xPunta, yBase, paredFleje;
  if (lateral?.s != null) {
    const { s, eje } = lateral;
    centroTubo = orientar([s, eje]);
    const [x, y] = orientar([s - 3, eje - 7]);
    arco = { x, y, r: 10, desde: espejo ? 180 : 270, hasta: espejo ? 270 : 360 };
    [xPunta] = orientar([s + 7, eje]);
    yBase = eje - 17;
    const punta = cruce(bordesCorte[2], [[xPunta, 0], [xPunta, 1]]);
    const tangencias = [[xPunta, y], [x, yBase]];
    const pared = [esquinas[espejo ? 2 : 3][0], yBase];
    corteSinMover = espejo
      ? [...esquinas.slice(0, 2), pared, ...tangencias.toReversed(), punta, esquinas[3]]
      : [...esquinas.slice(0, 3), punta, ...tangencias, pared];
    saltoArco = espejo ? 3 : 4;
  }
  const ladoPared = espejo ? 'derecha' : 'izquierda';
  const rematePared = f.remates.pared;
  if (lateral && rematePared.tipo === 'ET_FLEJE'
    && (rematePared.flejeDesde != null || rematePared.flejeHasta != null || rematePared.desplazamientoFleje !== 0)) {
    paredFleje = segmentosParedFleje({ remate: rematePared, margenEt: aumentos[ladoPared],
      xPared: espejo ? m.ancho : 0, yBajo: lateral.desnivel, yAlto: yBase ?? lateral.pared, sentido: espejo ? 1 : -1,
      bordeBajo: bordesCorte[0], bordeAlto: bordesCorte[2], recorte: Boolean(arco) });
    const [primero, ...tramos] = paredFleje.puntos;
    if (primero) {
      if (espejo) {
        corteSinMover = [corteSinMover[0], primero, ...tramos, ...corteSinMover.slice(3)];
        if (arco) saltoArco += tramos.length - 1;
      } else {
        corteSinMover = [primero, ...corteSinMover.slice(1, -1), ...tramos.toReversed()];
      }
    }
  }
  const x0 = Math.min(...corteSinMover.map((p) => p[0])), y0 = Math.min(...corteSinMover.map((p) => p[1]));
  const mover = (p) => [p[0] - x0, p[1] - y0];
  const terminado = base.map(mover), corte = corteSinMover.map(mover);
  // La ventana y la puerta se miden desde el frente pedido, antes de prolongar la unión.
  const referenciaIzq = terminado[0][0] + pIzq, referenciaDer = terminado[1][0] - pDer;
  const tubo = centroTubo ? { x: centroTubo[0] - x0, y: centroTubo[1] - y0, r: 4 } : null;
  if (arco) { arco.x -= x0; arco.y -= y0; }
  const rayas = [];
  LADOS.forEach((l, i) => {
    const borde = bordeDeLado(f, l);
    if (borde === 'pared' && paredFleje?.puntos.length) {
      rayas.push(...paredFleje.marcas.map((r) => ({ borde: l, distancia: r.distancia,
        x1: r.x1 - x0, x2: r.x2 - x0, y1: r.y1 - y0, y2: r.y2 - y0 })));
      return;
    }
    for (const desdeCorte of rayaRemate(f.remates[borde], esPvc)) {
      // Raya paralela al lado terminado, hacia dentro, a (desdeCorte − aumento) del terminado; de esquina a esquina del terminado.
      const [a, b] = desplazar([terminado[i], terminado[(i + 1) % 4]], -(desdeCorte - aumentos[l]));
      const previo = [terminado[(i + 3) % 4], terminado[i]], siguiente = [terminado[(i + 1) % 4], terminado[(i + 2) % 4]];
      let p1 = cruce([a, b], previo), p2 = cruce([a, b], siguiente);
      if (arco && l === 'arriba') {
        const x = xPunta - x0;
        const extremo = cruce([a, b], [[x, 0], [x, 1]]);
        if (espejo) p1 = extremo; else p2 = extremo;
      }
      if (arco && borde === 'pared') {
        const y = yBase - y0;
        const extremo = cruce([a, b], [[0, y], [1, y]]);
        if (espejo) p2 = extremo; else p1 = extremo;
      }
      rayas.push({ borde: l, distancia: desdeCorte, x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] });
    }
  });
  let ventana = null, cristal = null;
  if (f.ventana) {
    const v = f.ventana, xa = referenciaIzq + v.izquierda, xb = referenciaDer - v.derecha;
    const ya = Math.max(terminado[0][1], terminado[1][1]) + v.abajo, yb = ya + v.alto;
    ventana = [[xa, ya], [xb, ya], [xb, yb], [xa, yb]];
    cristal = { ancho: xb - xa + 4, alto: v.alto + 4 };
  }
  let puerta = null;
  if (f.puerta) {
    const xa = referenciaIzq + f.puerta.desdeIzquierda, xb = xa + f.puerta.ancho, ya = Math.max(terminado[0][1], terminado[1][1]);
    puerta = [{ x1: xa, y1: ya, x2: xa, y2: ya + f.puerta.alto }, { x1: xb, y1: ya, x2: xb, y2: ya + f.puerta.alto }];
  }
  const xs = corte.map((p) => p[0]), ys = corte.map((p) => p[1]);
  const flejes = LADOS.flatMap((lado, i) => {
    const borde = bordeDeLado(f, lado), remate = f.remates[borde];
    if (remate.tipo !== 'ET_FLEJE') return [];
    const largoBorde = Math.hypot(...sub(...lados[i]));
    const largo = borde === 'pared' ? (remate.flejeHasta ?? (arco ? f.alturaAtras - RETIRADA_FLEJE_TUBO_CM : largoBorde)) - (remate.flejeDesde ?? 0) : largoBorde;
    return largo > 0 ? [{ borde, largo, ancho: ANCHO_FLEJE_CM }] : [];
  });
  const tiras = LADOS.flatMap((lado, i) => {
    const borde = bordeDeLado(f, lado), remate = f.remates[borde];
    if (remate.tipo !== 'BN_TIRA') return [];
    const largoBorde = borde === 'pared' && yBase != null ? yBase - lateral.desnivel : Math.hypot(...sub(...lados[i]));
    const largo = remate.largoTira ?? largoBorde, ancho = remate.anchoTira;
    const extremo = Math.min(remate.extremoOllaos, largo / 2);
    const entreExtremos = largo - 2 * extremo;
    const intervalos = Math.ceil(entreExtremos / remate.pasoOllaos);
    const ollaos = Number.isFinite(intervalos) && intervalos >= 0 && intervalos < 10000
      ? Array.from({ length: intervalos + 1 }, (_, j) => extremo + (intervalos ? j * entreExtremos / intervalos : 0)) : [];
    return [{ nombre: remate.tiraConOreja ? 'TIRA OREJA' : 'TIRA LLAOS', largo, ancho, doblez: ancho / 2,
      filaOllaos: ancho / 4, ollaos }];
  });
  return { terminado, corte, caja: { ancho: Math.max(...xs), alto: Math.max(...ys) }, rayas, ventana, cristal, puerta, aumentos,
    arco, saltoArco, tubo, referenciaIzq, referenciaDer, flejes, tiras };
}

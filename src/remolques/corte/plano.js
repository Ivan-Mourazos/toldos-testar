// Plano de revisión de remolques: en metros y sobre la presentación A4 de la oficina (la misma de
// toldos, con su cajetín). Arriba, el dibujo de confección de cada lona alta: paño delantero, trasero y
// contorno, cada uno con la línea de corte, la rosa de terminado, los ollaos y marcas, y sus cotas (verde lo
// terminado, ocre lo de corte), como en los DWG de los pedidos (AR2605120). Debajo, el corte del rollo.
import { cruz, medidasRefuerzo, piezaBaqueton } from './baqueton.js';
import { dibujoGanado } from '../ganado/dibujo.ts';
import { MODELOS_GANADO } from '../calc/ganado.ts';
import { bajo, BASE_NORMAL } from '../calc/bastilla.ts';
import { aguasArquilladas, caidaCorteAguas, DOBLEZ_BASTILLA, esquinasChaflan, marcaOrejaPuentes, piezasLona } from './lonaAlta.js';
import { escribirDxfPlano, separacionCorte } from '../../domain/corteLona/presentacion.js';
import { anchoArial } from '../../domain/corteLona/texto.js';
import { AZUL_VENTANA } from '../../domain/corteLona/estiloImpresion.js';
import { presentarGanadoA4 } from './presentacionGanado.js';
import { colocarLetra } from './rotulosPlano.js';
import {
  AVISO_VELCRO_PUERTA, cierrePuertaLateral, DOBLEZ_SOLAPA_PUERTA, medidasSolapasPuerta,
  SOLAPAS_PUERTA_VELCRO, textoVelcroPuerta,
} from '../calc/puerta-lateral.ts';
import { ROLLO_NORMAL_MM, rolloMm } from '../rollo.ts';

const ORIGEN_M = 100;   // como en toldos: lejos del origen del CAD
const r1 = (v) => Math.round(v * 10) / 10;
const coma = (v) => r1(v).toString().replace('.', ',');
const PERFILES = { 'TIPO 01': 'RECTO', 'TIPO 02': 'RECTO CON AGUAS', 'TIPO 03': 'ARQUILLADO CON AGUAS', 'TIPO 04': 'CHAFLÁN', 'TIPO 05': 'ARQUILLADO' };

function lienzo() {
  const g = { lineas: [], polilineas: [], textos: [], arcos: [], circulos: [], cotas: [] };
  const linea = (capa, x1, y1, x2, y2) => g.lineas.push({ capa, x1, y1, x2, y2 });
  const texto = (valor, x, y, h = 8, giro = 0, capa = 'texto') => g.textos.push({ capa, x, y, h, valor: String(valor).toUpperCase(), giro, centrado: true });
  // Cota de verdad (se puede seleccionar y modificar en el CAD), con los estilos de cota de la oficina: XERAL
  // para las medidas grandes y XERAL 5 para las pequeñas (o las cortas, donde no cabe el texto grande). La
  // línea de cota, a `lado` cm de lo acotado.
  const cota = (capa, x1, y1, x2, y2, _valor, lado, h = 8) => {
    const vertical = Math.abs(x1 - x2) < 1e-6;
    const largo = Math.abs(vertical ? y2 - y1 : x2 - x1);
    g.cotas.push({ capa, estilo: h >= 7 && largo >= 25 ? 'XERAL' : 'XERAL 5', x1, y1, x2, y2, giro: vertical ? 90 : 0, d: (vertical ? x1 : y1) + lado });
  };
  return { g, linea, texto, cota };
}

// Pinta una pieza (mm, local) en el plano (cm): corte, ollaos y rotulador. `t` pasa de mm locales a cm del plano.
function pintar(L, p, t) {
  for (const [a, b, c, d] of p.lineas) { const [x1, y1] = t(a, b), [x2, y2] = t(c, d); L.linea('DISCO1', x1, y1, x2, y2); }
  for (const [a, b, c, d] of [...p.rot, ...(p.puerta?.marcas ?? [])]) { const [x1, y1] = t(a, b), [x2, y2] = t(c, d); L.linea('ROTULADOR', x1, y1, x2, y2); }
  // La raya de la cremallera, entera en el plano (en el corte va recortada: el arranque y una T).
  for (const [a, b, c, d] of p.cremallera ?? []) { const [x1, y1] = t(a, b), [x2, y2] = t(c, d); L.linea('ROTULADOR', x1, y1, x2, y2); }
  for (const [a, b] of p.ollaos) { const [x, y] = t(a, b); L.g.circulos.push({ capa: 'ROTULADOR', x, y, r: 0.25 }); }
  // Arcos del corte (esquinas del arquillado): `t` no gira, así que los ángulos se quedan como están.
  for (const a of p.arcos) { const [x, y] = t(a.x, a.y); L.g.arcos.push({ capa: 'DISCO1', x, y, r: a.r / 10, desde: a.desde, hasta: a.hasta }); }
}

function dibujarPuerta(L, puerta, transformar, girada, carril) {
  if (!puerta) return;
  const [a, b, c, d] = puerta.hueco.map(p => transformar(...p));
  const esquina = transformar(...puerta.esquina);
  const cercana = puerta.desde === 'delante' ? a : d;
  const cota = ([x1, y1], [x2, y2], giro, d, valor) =>
    L.g.cotas.push({ capa: 'cotas', estilo: 'XERAL 5', x1, y1, x2, y2, giro, d, valor });
  L.g.polilineas.push({ capa: 'referencia-1', puntos: [a, b, c, d], cerrada: true });
  const rotulo = puerta.cierre === 'velcro' ? 'PUERTA LATERAL CON VELCRO' : 'PUERTA LATERAL';
  const cierre = cierrePuertaLateral(puerta);
  if (girada) {
    const lado = puerta.lado === 'derecho' ? 1 : -1;
    cota(a, d, 90, carril, puerta.ancho);
    cota(esquina, cercana, 90, carril, puerta.distancia);
    const y = (a[1] + d[1]) / 2;
    cota(a, b, 0, y, puerta.alto);
    const x = (b[0] + c[0]) / 2;
    if (puerta.cierre !== 'velcro') {
      L.texto(rotulo, x + lado * 8, y, 4, 90);
      L.texto(cierre, x + lado * 14, y, 4, 90);
    } else {
      // Junto a la puerta, las notas del velcro y las solapas, en líneas cortas, y el velcro bravo dibujado: delante en
      // la puerta y detrás en la lona, del ancho del velcro, a lo alto de la puerta y pegado a la jamba (Iván,
      // 09/12/2026: «el velcro debería ir dibujado»).
      const haciaDentro = Math.sign(d[1] - a[1]) || 1;
      const anchoVelcro = Number.isFinite(puerta.anchoVelcro) && puerta.anchoVelcro > 0 ? puerta.anchoVelcro : 5;
      const dentro = haciaDentro;
      // Debajo de la puerta, una línea por fila, alineadas a la izquierda (ancladas por su punto de la izquierda):
      // primero cada solapa en dos líneas, empezando en su franja de velcro y con una flecha a ella (Iván, 10/12/2026:
      // «con flechas señalando dónde, para que quede profesional»); la de detrás va primero, así la flecha de la de
      // delante no cruza ningún texto. Debajo, el resto de las notas, desde la jamba de delante.
      // Medidas de las cajas (Iván, 10/12/2026: «los cuadrados con los textos no están bien, hay sitio»): el ancho de la
      // letra impresa es ~1,3 veces la estimación; margen por dentro; las cajas separadas entre sí y de la puerta (las
      // flechas, más largas); las notas generales, apartadas del borde de la lona.
      const ANCHO_REAL = 1.3, MARGEN = 2.5, ENTRE_FILAS = 5.5, APARTE = 2;
      const fila = (k) => x + lado * (16 + ENTRE_FILAS * k);
      const linea = (nota, k, desde) => L.g.textos.push({ capa: 'texto', x: fila(k), y: desde, h: 4, valor: String(nota).toUpperCase(), giro: 90, centrado: false, ancla: 4 });
      const [notaVelcro, ...resto] = notasVelcroPuerta(puerta);
      const generales = [rotulo, notaVelcro, ...resto.filter((n) => !/· (delante|detrás):/i.test(n))];
      let k = 0;
      for (const { numero, extremo, coser, pegar } of [...SOLAPAS_PUERTA_VELCRO].sort((s1) => (/detr/i.test(s1.extremo) ? -1 : 1))) {
        const [p, q] = /delante/i.test(extremo) ? [a, b] : [d, c];
        const textos = [`SOLAPA ${numero} · ${extremo}`, `COSER A LA ${coser}, PEGAR EN LA ${pegar}`];
        const inicio = p[1] + haciaDentro * APARTE;
        textos.forEach((t, j) => linea(t, k + j, inicio + haciaDentro * MARGEN));
        // En su cajita, y la flecha sale del borde de la caja (Iván, 10/12/2026: «con su cajita, queda más pro»).
        const largoCaja = Math.max(...textos.map((t) => anchoTexto(t.toUpperCase(), 4))) * ANCHO_REAL + 2 * MARGEN;
        const [xa, xb] = [fila(k) - lado * 4, fila(k + 1) + lado * 4], [ya, yb] = [inicio, inicio + haciaDentro * largoCaja];
        L.g.polilineas.push({ capa: 'cotas', cerrada: true, puntos: [[xa, ya], [xb, ya], [xb, yb], [xa, yb]] });
        const yFranja = p[1] + dentro * anchoVelcro / 2;
        flechaPlano(L, [xa, yFranja], [q[0] + lado * 0.3, yFranja]);
        k += 3;
      }
      generales.forEach((nota, j) => linea(nota, k + j, a[1] + haciaDentro * (APARTE + MARGEN)));
      for (const [p, q, sentido] of [[a, b, dentro], [d, c, dentro]]) {
        const y1 = p[1] + sentido * anchoVelcro;
        L.g.polilineas.push({ capa: 'referencia-1', puntos: [[p[0], p[1]], [q[0], q[1]], [q[0], y1], [p[0], y1]], cerrada: true });
        // Rayado a 45°, cada 2 cm, para que se vea también impreso en blanco y negro.
        const [x0, x1] = [Math.min(p[0], q[0]), Math.max(p[0], q[0])], [ya, yb] = [Math.min(p[1], y1), Math.max(p[1], y1)];
        for (let s = x0 - (yb - ya); s < x1; s += 2) {
          const xa = Math.max(s, x0), xb = Math.min(s + (yb - ya), x1);
          if (xb > xa) L.linea('referencia-1', xa, ya + (xa - s), xb, ya + (xb - s));
        }
        L.texto('BRAVO', (x0 + x1) / 2, (ya + yb) / 2, 3, 0);
      }
    }
  } else {
    cota(a, d, 0, carril, puerta.ancho);
    cota(esquina, cercana, 0, carril, puerta.distancia);
    cota(a, b, 90, (a[0] + d[0]) / 2, puerta.alto);
    const x = (b[0] + c[0]) / 2;
    L.texto(rotulo, x, b[1] + 8, 4);
    if (puerta.cierre !== 'velcro') L.texto(cierre, x, b[1] + 14, 4);
  }
}

// Una flecha de indicación (línea y punta), de un texto a lo que señala; en la capa de cotas.
function flechaPlano(L, [x1, y1], [x2, y2]) {
  const largo = Math.hypot(x2 - x1, y2 - y1);
  if (largo < 1e-6) return;
  const [ux, uy] = [(x2 - x1) / largo, (y2 - y1) / largo], [nx, ny] = [-uy, ux];
  const punta = 3.5, ancho = 1.2;
  L.linea('cotas', x1, y1, x2 - ux * punta, y2 - uy * punta);
  L.g.polilineas.push({ capa: 'cotas', cerrada: true, puntos: [[x2, y2],
    [x2 - ux * punta + nx * ancho, y2 - uy * punta + ny * ancho], [x2 - ux * punta - nx * ancho, y2 - uy * punta - ny * ancho]] });
}

// Las notas del velcro y de las solapas, en líneas cortas para ponerlas junto a la puerta.
function notasVelcroPuerta(puerta) {
  const { largo, ancho } = medidasSolapasPuerta(puerta);
  const velcro = textoVelcroPuerta(puerta);
  return [
    velcro ? velcro.toUpperCase() : AVISO_VELCRO_PUERTA.toUpperCase(),
    ...SOLAPAS_PUERTA_VELCRO.map(({ numero, extremo, coser, pegar }) => `SOLAPA ${numero} · ${extremo}: COSER A LA ${coser}, PEGAR EN LA ${pegar}`),
    'BRAVO AL DERECHO · SUAVE AL REVÉS DE LAS SOLAPAS',
    `DOS SOLAPAS DE ${coma(largo)} × ${coma(ancho)} · DOBLAR ${coma(DOBLEZ_SOLAPA_PUERTA)} ALREDEDOR`,
  ];
}

function notasVelcroPlano(L, puerta, x, y) {
  if (puerta?.cierre !== 'velcro') return;
  const { largo, ancho } = medidasSolapasPuerta(puerta);
  const velcro = textoVelcroPuerta(puerta);
  L.texto(`DOS SOLAPAS TERMINADAS DE ${coma(largo)} × ${coma(ancho)} CM · DOBLAR ${coma(DOBLEZ_SOLAPA_PUERTA)} CM ALREDEDOR`, x, y, 5);
  SOLAPAS_PUERTA_VELCRO.forEach(({ numero, extremo, coser, pegar }, k) =>
    L.texto(`SOLAPA PUERTA ${numero} · ${extremo} · COSER A LA ${coser} Y PEGAR EN LA ${pegar} · BRAVO AL DERECHO EN LA ${pegar}`,
      x, y + (k + 1) * 8, 5));
  L.texto(velcro ? `${velcro} · SUAVE AL REVÉS EN LAS DOS SOLAPAS` : `SUAVE AL REVÉS EN LAS DOS SOLAPAS · ${AVISO_VELCRO_PUERTA}`,
    x, y + 24, 5);
}

// Un gancho corazón (como el bloque «GANCHO CORAZON (alzado)» de la plantilla): la placa sobre la raya y la nariz
// hacia `lado` (+1 o −1), a lo ancho del plano; con `vertical`, la nariz va hacia arriba o abajo (contorno).
const H_NOTA = 5;
// Los textos de confección (bastillas, enfundar, B.ENF.), más grandes que las notas: en la hoja de taller el dibujo
// sale reducido y tienen que leerse (Iván, 10/12/2026).
const H_CONF = 8;
// Lo que ocupa la nota de la bastilla pegada por fuera de su borde: las cotas de ese lado van más allá.
const TEXTO_BORDE = 10;
// En dos renglones si caben a lo largo de su raya; si no, en tres, para que no se salgan de la pieza.
const notaCs = (largo) => (anchoArial('GANCHOS CORAZÓN POR DERECHO', H_NOTA) <= largo
  ? 'C.S. POR REVÉS +\nGANCHOS CORAZÓN POR DERECHO' : 'C.S. POR REVÉS +\nGANCHOS CORAZÓN\nPOR DERECHO');
// Del renglón de fuera al centro de la nota: con tres renglones, medio renglón más.
const apartarNota = (nota, aparte) => aparte + (nota.split('\n').length - 2) * H_NOTA * 0.85;
const NOTA_BENF = 'GANCHOS CORAZÓN\nPOR DERECHO EN B.ENF.';
// Ancho aproximado de un texto en Arial (el renglón más largo), para apartarlo de lo que tiene al lado.
const anchoTexto = (texto, h) => Math.max(...texto.split('\n').map((l) => l.length)) * h * 0.62;
function gancho(L, x, y, lado, vertical = false) {
  const pts = [[-1.2, 0], [1.2, 0], [0.8, 0.6], [0.35, 0.6], [0.35, 1.6], [-0.35, 1.6], [-0.35, 0.6], [-0.8, 0.6]];
  const t = ([a, b]) => (vertical ? [x + a, y + lado * b] : [x + lado * b, y + a]);
  L.g.polilineas.push({ capa: 'referencias', puntos: pts.map(t), cerrada: true });
}

// Rosa de terminado de una cabeza: 1 cm por dentro en los lados y arriba, abajo según la bastilla (AR2605120).
function rosaCabeza(L, f, x0, w, h, t, base) {
  const r = f.r, ag = f.aguas, i = 10;
  if (f.tipo === 'TIPO 05') {
    // Hombros en arco de verdad, como se dibujan a mano (no en tramos rectos): mismo centro que el corte.
    const tramo = (pts) => L.g.polilineas.push({ capa: 'referencias', puntos: pts.map(([a, b]) => t(a, b)), cerrada: false });
    tramo([[x0 + i, h - r], [x0 + i, base], [x0 + w - i, base], [x0 + w - i, h - r]]);
    tramo([[x0 + r, h - i], [x0 + w - r, h - i]]);
    for (const [cx, desde, hasta] of [[x0 + w - r, 0, 90], [x0 + r, 90, 180]]) {
      const [x, y] = t(cx, h - r);
      L.g.arcos.push({ capa: 'referencias', x, y, r: (r - i) / 10, desde, hasta });
    }
    return;
  }
  if (f.tipo === 'TIPO 03') {
    // Arquillado con aguas: 1 cm por dentro del corte, con los arcos de verdad (radio − 1 cm, mismo centro) y
    // las pendientes paralelas. Si un radio es de 1 cm o menos, por dentro queda en esquina viva.
    const g = aguasArquilladas(f, w, h), sen = Math.sin(g.theta), cos = Math.cos(g.theta), grados = (g.theta * 180) / Math.PI;
    const tramo = (pts) => L.g.polilineas.push({ capa: 'referencias', puntos: pts.map(([a, b]) => t(a, b)), cerrada: false });
    const arco = (cx, cy, radio, desde, hasta) => { const [x, y] = t(cx, cy); L.g.arcos.push({ capa: 'referencias', x, y, r: radio / 10, desde, hasta }); };
    // Hombro: hasta dónde llega el lado y dónde empieza la pendiente (dx desde el lado).
    const [ladoY, pend] = g.rh > i
      ? [g.cyH, [g.rh - (g.rh - i) * sen, g.cyH + (g.rh - i) * cos]]
      : [g.lateral + i * Math.tan(g.theta) - i / cos, [i, g.lateral + i * Math.tan(g.theta) - i / cos]];
    const cima = g.rc > i ? [g.a - (g.rc - i) * sen, g.cyC + (g.rc - i) * cos] : [g.a, h - i / cos];
    tramo([[x0 + i, ladoY], [x0 + i, base], [x0 + w - i, base], [x0 + w - i, ladoY]]);
    tramo([[x0 + pend[0], pend[1]], [x0 + cima[0], cima[1]]]);
    tramo([[x0 + w - cima[0], cima[1]], [x0 + w - pend[0], pend[1]]]);
    if (g.rh > i) { arco(x0 + g.rh, g.cyH, g.rh - i, 90 + grados, 180); arco(x0 + w - g.rh, g.cyH, g.rh - i, 0, 90 - grados); }
    if (g.rc > i) arco(x0 + g.a, g.cyC, g.rc - i, 90 - grados, 90 + grados);
    return;
  }
  if (f.tipo === 'TIPO 04') {
    // Con chaflán: 1 cm por dentro del corte, el chaflán paralelo y los arcos con el mismo centro (radio − 1 cm);
    // con una arista viva o de radio de 1 cm o menos, la esquina por dentro queda viva.
    const e = esquinasChaflan(f, w, h), sen = Math.sin(e.anguloPendiente), cos = Math.cos(e.anguloPendiente);
    const kAbajo = i * Math.tan(e.giroAbajo / 2), kArriba = i * Math.tan(e.giroArriba / 2), grados = e.anguloPendiente * 180 / Math.PI;
    const tramo = (pts) => L.g.polilineas.push({ capa: 'referencias', puntos: pts.map(([a, b]) => t(a, b)), cerrada: false });
    const arco = (cx, cy, radio, desde, hasta) => { const [x, y] = t(cx, cy); L.g.arcos.push({ capa: 'referencias', x, y, r: radio / 10, desde, hasta }); };
    // Lado izquierdo, en x desde el lado; el derecho se refleja.
    const ladoY = e.radioAbajo > i ? e.abajo.cy : h - e.caida - kAbajo;
    const ini = e.radioAbajo > i ? [e.abajo.cx - (e.radioAbajo - i) * sen, e.abajo.cy + (e.radioAbajo - i) * cos] : [i, ladoY];
    const fin = e.radioArriba > i ? [e.arriba.cx - (e.radioArriba - i) * sen, e.arriba.cy + (e.radioArriba - i) * cos] : [e.entrada + kArriba, h - i];
    const techo = e.radioArriba > i ? e.arriba.cx : e.entrada + kArriba;
    tramo([[x0 + i, ladoY], [x0 + i, base], [x0 + w - i, base], [x0 + w - i, ladoY]]);
    tramo([[x0 + ini[0], ini[1]], [x0 + fin[0], fin[1]]]);
    tramo([[x0 + w - ini[0], ini[1]], [x0 + w - fin[0], fin[1]]]);
    tramo([[x0 + techo, h - i], [x0 + w - techo, h - i]]);
    if (e.radioAbajo > i) { arco(x0 + e.abajo.cx, e.abajo.cy, e.radioAbajo - i, 90 + grados, 180); arco(x0 + w - e.abajo.cx, e.abajo.cy, e.radioAbajo - i, 0, 90 - grados); }
    if (e.radioArriba > i) { arco(x0 + e.arriba.cx, e.arriba.cy, e.radioArriba - i, 90, 90 + grados); arco(x0 + w - e.arriba.cx, e.arriba.cy, e.radioArriba - i, 90 - grados, 90); }
    return;
  }
  // Recto con aguas: las pendientes de dentro van paralelas a las del corte, a 1 cm medido en perpendicular, como
  // en el arquillado (TIPO 03). Bajar la esquina 1 cm en vertical la dejaba ~2 mm más separada (AR2605358, Iván).
  // Las aguas son las del terminado (AR2605769): la pendiente sale de su ancho y la esquina queda `ag` bajo el pico.
  const m = caidaCorteAguas(ag, w) / (w / 2), sec = Math.hypot(1, m);
  const pts = f.tipo === 'TIPO 02'
    ? [[x0 + i, base], [x0 + i, h - ag - i * sec], [x0 + w / 2, h - i * sec], [x0 + w - i, h - ag - i * sec], [x0 + w - i, base]]
    : [[x0 + i, base], [x0 + i, h - i], [x0 + w - i, h - i], [x0 + w - i, base]];
  L.g.polilineas.push({ capa: 'referencias', puntos: pts.map(([a, b]) => t(a, b)), cerrada: true });
}

// Separación entre filas de una escalera de cotas: la letra de XERAL 5 mide 5 cm; a 4 cm los números se pisaban
// en el DWG (Iván, 09/11/2026: «sin pisar»).
const PASO_ESCALERA = 6.5;

// Escalera horizontal (cotas con línea base): todas desde x = xb (borde de la lona hecha) hasta cada ollao, a
// la altura y; cada cota un escalón (PASO_ESCALERA) más arriba o, con `abajo`, por debajo de la pieza.
// Líneas de referencia cortas (REFERENCIA_ESCALERA) y una cruz en cada ollao medido: se ve dónde mide cada número
// sin rayas que crucen el dibujo, también impreso en blanco y negro (Iván, 09/12/2026).
const REFERENCIA_ESCALERA = 4;
const marcaOllao = (L, x, y) => {
  L.linea('cotas', x - 1.2, y, x + 1.2, y);
  L.linea('cotas', x, y - 1.2, x, y + 1.2);
};
// Una cota de la escalera, del borde (x1, y1) al ollao (x2, y2), con su número donde no pise nada (22/12/2026): el
// primer ollao va a 2,5 cm y el número no cabe entre las dos rayas, así que se escribe pasado el ollao, en su misma
// fila; y si cae sobre una raya que cruza la escalera (`evitar`: la del empate), a un lado de ella.
function cotaOllao(L, q, evitar = []) {
  const v = q.giro === 90, [s0, s1] = v ? [q.y1, q.y2] : [q.x1, q.x2];
  const sentido = Math.sign(s1 - s0) || 1, largo = Math.abs(s1 - s0), medio = anchoArial(coma(q.valor), 5) / 2;
  const pisa = (s) => evitar.some((e) => Math.abs(e - s) < medio + 1);
  const cabe = 2 * medio + 4 < largo, centro = (s0 + s1) / 2;
  const fuera = s1 + sentido * (medio + 2);
  let s = cabe ? centro : fuera, partida = false;
  if (pisa(s)) {
    const dentro = evitar.flatMap((e) => [e - medio - 1.5, e + medio + 1.5]).filter((x) => !pisa(x) && Math.abs(x - centro) + medio + 5 < largo / 2);
    if (cabe && dentro.length) { s = dentro.sort((a, b) => Math.abs(a - centro) - Math.abs(b - centro))[0]; partida = true; }
    else { s = fuera; while (pisa(s)) s += sentido; }
  }
  const aparte = cabe && s === centro ? {} : { posicionTexto: v ? [q.d, s] : [s, q.d], ...(partida ? { huecoTexto: true } : {}) };
  L.g.cotas.push({ capa: 'cotas', estilo: 'XERAL 5', fija: REFERENCIA_ESCALERA, ...q, ...aparte });
}
// `extra`: con la escalera por debajo, cuánto más abajo empieza (para dejar sitio a la nota de la bastilla del borde).
function escaleraH(L, xb, y, posiciones, abajo = false, extra = 0) {
  [...posiciones].sort((a, b) => a - b).forEach((p, k) => {
    cotaOllao(L, { x1: xb, y1: y, x2: xb + p, y2: y, giro: 0, d: abajo ? y - 10.5 - extra - PASO_ESCALERA * k : y + 6 + PASO_ESCALERA * k, valor: p });
    marcaOllao(L, xb + p, y);
  });
}
// Las cotas de los ollaos de las cabezas, siempre por debajo de la pieza (Iván, 21/10/2026: hacia arriba tapaban
// el rótulo y la ventana en AR2604800, «casi podrías poner así las cotas siempre»); las del ancho bajan con ellas
// (`bajan` cm) y el rótulo queda libre desde la línea de los ollaos.
export function escaleraCabeza(n) {
  return { abajo: true, bajan: 6 + PASO_ESCALERA * Math.max(n - 1, 0) + 2, textoDesde: BASE_NORMAL + 1 };
}
// Dentro de la cabeza si cabe por debajo de `libre` (cm desde la base: la ventana o la letra) dejando sitio a la
// letra; si no (o con cremalleras, que cruzarían su nota y su cota), por debajo de la pieza (Iván, 09/12/2026: «meter esas cotas dentro de la pieza cuando se pueda»: el
// dibujo ocupa menos y en la hoja de taller sale más grande).
function escaleraCabezaDonde(n, libre, puede, extra) {
  const alto = 10.5 + extra + PASO_ESCALERA * Math.max(n - 1, 0) + 4;
  return puede && n > 0 && alto <= libre ? { abajo: false, bajan: 0, textoDesde: alto, dentro: true } : { ...escaleraCabeza(n), textoDesde: BASE_NORMAL + 1 + extra, dentro: false };
}
// Escalera vertical (laterales del contorno): línea base en y = yb (arriba), ollaos en x; hacia la derecha.
// `inicio`: dónde va el primer escalón (por fuera de la pieza); sin él, a 6 cm de los ollaos, como siempre.
// `evitar`: las rayas que la cruzan (el empate), para no escribir los números encima.
function escaleraV(L, yb, x, posiciones, sentido = 1, inicio = x + sentido * 6, evitar = []) {
  [...posiciones].sort((a, b) => a - b).forEach((p, k) => {
    cotaOllao(L, { x1: x, y1: yb, x2: x, y2: yb - p, giro: 90, d: inicio + sentido * PASO_ESCALERA * k, valor: p }, evitar);
    marcaOllao(L, x, yb - p);
  });
}

// Sin ollaos (Iván, 01/12/2026): la bastilla no los pide y el título lo dice.
const sinOllaos = (i) => i.modoOllaos === 'SIN OLLAOS';
const bastillaNormal = (i) => (sinOllaos(i) ? 'B.N. (3)' : 'B.N. (3) + OLLAOS');
const rotuloSinOllaos = (i) => (sinOllaos(i) ? ' · SIN OLLAOS' : '');

// `letras`: las de las unidades de este elemento; varias iguales van en un solo dibujo (A1 · B1), como los baquetones.
// Separación entre piezas al dibujarlas en fila antes de colocarlas como la caja abierta: de sobra para que las
// cotas y escaleras de una pieza no se confundan con las de la siguiente.
const SEPARACION_FILA = 400;
// Hueco entre cada cabeza y el contorno en la caja abierta: ahí va el texto de la unión.
const HUECO_UNION = 50;

// La lona alta como la caja abierta (Iván, 09/12/2026): el contorno en horizontal (delante a la izquierda, como
// en el render), la cabeza delantera a su izquierda con la parte de abajo hacia delante y la trasera a su
// derecha con la parte de abajo hacia atrás; entre cada cabeza y el contorno, cómo se remata la unión. Cada pieza
// se dibuja como siempre (en fila) y luego se gira y se coloca; los textos quedan en horizontal.
function confeccionLona(L, el, X, Y, letras = ['']) {
  const P = piezasLona(el);
  if (P.soldado) return confeccionLonaSoldada(L, el, P, X, Y, letras);
  const S = lienzo();
  const f = confeccionLonaEnFila(S, el, 0, 0, letras, [SEPARACION_FILA, SEPARACION_FILA]);
  const { W, H, Wt, Ht, A, B, xTra, xCon } = f.piezas;
  const [g0, g1] = f.globales;
  const pieza = (x) => (x < W + SEPARACION_FILA / 2 ? 'del' : x < xTra + Wt + SEPARACION_FILA / 2 ? 'tra' : 'con');
  // Giro de cada pieza (sobre su esquina de abajo a la izquierda) y dónde queda; `sx`: dónde empieza en la fila.
  // Horario: (x, y) → (y, −x). Antihorario: (x, y) → (−y, x).
  const xC = H + HUECO_UNION, yMedio = B / 2;
  const colocar = {
    del: { sx: 0, horario: true, dx: 0, dy: yMedio + W / 2 },
    con: { sx: xCon, horario: true, dx: xC, dy: B },
    tra: { sx: xTra, horario: false, dx: xC + A + HUECO_UNION + Ht, dy: yMedio - Wt / 2 },
  };
  const punto = (c, x, y) => {
    const u = x - c.sx;
    return c.horario ? [y + c.dx, -u + c.dy] : [-y + c.dx, u + c.dy];
  };
  const T = lienzo();
  const de = (x) => colocar[pieza(x)];
  // Hasta dónde llega el contorno (con sus cotas) por cada lado: el texto de la unión va en el hueco que queda libre.
  const xsCon = [];
  const anotar = (c, ...xs) => { if (c === colocar.con) xsCon.push(...xs); };
  for (const l of S.g.lineas) { const c = de((l.x1 + l.x2) / 2); const [x1, y1] = punto(c, l.x1, l.y1), [x2, y2] = punto(c, l.x2, l.y2); anotar(c, x1, x2); T.g.lineas.push({ ...l, x1, y1, x2, y2 }); }
  for (const p of S.g.polilineas) {
    const c = de(p.puntos.reduce((s, q) => s + q[0], 0) / p.puntos.length);
    const puntos = p.puntos.map(([x, y, ...resto]) => [...punto(c, x, y), ...resto]);
    anotar(c, ...puntos.map((q) => q[0]));
    T.g.polilineas.push({ ...p, puntos });
  }
  const giroAngulo = (c, a) => (((a + (c.horario ? -90 : 90)) % 360) + 360) % 360;
  for (const a of S.g.arcos) { const c = de(a.x); const [x, y] = punto(c, a.x, a.y); T.g.arcos.push({ ...a, x, y, desde: giroAngulo(c, a.desde), hasta: giroAngulo(c, a.hasta) }); }
  for (const k of S.g.circulos) { const c = de(k.x); const [x, y] = punto(c, k.x, k.y); T.g.circulos.push({ ...k, x, y }); }
  S.g.textos.forEach((t, k) => {
    if (k >= g0 && k < g1) return;
    const c = de(t.x); const [x, y] = punto(c, t.x, t.y);
    // Cada texto sigue a su raya o borde, girado con la pieza y leyéndose siempre (0° o 90°); el rótulo de la pieza
    // (A1, A2…), en horizontal.
    const giro = t.h >= 14 ? 0 : ((t.giro || 0) + 90) % 180;
    // Un texto vertical ocupa su alto a lo ancho; uno horizontal, lo que mide (la letra impresa, ~1,3 la estimación).
    const medio = giro === 90 ? t.h / 2 : (anchoTexto(t.valor, t.h) * 1.3) / 2;
    anotar(c, x - medio, x + medio);
    T.g.textos.push({ ...t, x, y, giro });
  });
  for (const q of S.g.cotas) {
    const vertical = q.giro === 90;
    const c = de(vertical ? q.d : (q.x1 + q.x2) / 2);
    const [x1, y1] = punto(c, q.x1, q.y1), [x2, y2] = punto(c, q.x2, q.y2);
    // La línea de cota gira con la pieza: una horizontal (a la altura d) pasa a vertical y al revés.
    const [dX, dY] = vertical ? punto(c, q.d, 0) : punto(c, c.sx, q.d);
    // Con el número de la cota, que va por fuera de su línea.
    if (!vertical) anotar(c, x1, x2, dX - 8, dX + 8);
    T.g.cotas.push({ ...q, x1, y1, x2, y2, giro: vertical ? 0 : 90, d: vertical ? dY : dX, ...(q.posicionTexto ? { posicionTexto: punto(c, ...q.posicionTexto) } : {}) });
  }
  if (el.input.bastillaEnfundar && !P.c.ganchosCs?.length) bastillaEnfundarPlano(T, xC, A, B, xsCon, rolloMm(el.input.material) / 10);
  // La letra de cada pieza (A1, A2 · B2…), donde no pise cotas, notas ni rayas; más pequeña solo si no cabe.
  for (const t of T.g.textos.filter((t) => t.h >= 14)) Object.assign(t, colocarLetra(T.g, t));
  // La unión de cada cabeza con el contorno. La bastilla de enfundar no va aquí, sino en el contorno, que es quien la
  // lleva: en el hueco, con la cota del contorno por medio, parecía del paño (Iván, 22/12/2026).
  // En el centro del hueco libre entre la cabeza y lo que sobresale del contorno (sus cotas) (Iván, 10/12/2026:
  // «los de enfundar ponlos bien entre piezas»).
  const conIzq = Math.min(xC, ...xsCon.filter((x) => x > xC - HUECO_UNION));
  const conDer = Math.max(xC + A, ...xsCon.filter((x) => x < xC + A + HUECO_UNION));
  if (!el.input.bastillaEnfundar) {
    T.texto('ENFUNDAR 1 CM', (xC - HUECO_UNION + conIzq) / 2, yMedio, H_CONF, 90);
    T.texto('ENFUNDAR 1 CM', (conDer + xC + A + HUECO_UNION) / 2, yMedio, H_CONF, 90);
  }
  // Hacia dónde mira cada punta.
  const caja = medirLienzo(T.g);
  T.texto('◄ DELANTE', H / 2, caja.y0 - 10, 8);
  T.texto('DETRÁS ►', xC + A + HUECO_UNION + Ht / 2, caja.y0 - 10, 8);
  // Todo junto, desde (X, Y), con el título y las notas generales encima, centrados.
  const fin = medirLienzo(T.g);
  const mx = X - fin.x0, my = Y - fin.y0;
  const mover = (G) => {
    for (const l of G.lineas) L.g.lineas.push({ ...l, x1: l.x1 + mx, y1: l.y1 + my, x2: l.x2 + mx, y2: l.y2 + my });
    for (const p of G.polilineas) L.g.polilineas.push({ ...p, puntos: p.puntos.map(([x, y, ...r]) => [x + mx, y + my, ...r]) });
    for (const a of G.arcos) L.g.arcos.push({ ...a, x: a.x + mx, y: a.y + my });
    for (const k of G.circulos) L.g.circulos.push({ ...k, x: k.x + mx, y: k.y + my });
    for (const t of G.textos) L.g.textos.push({ ...t, x: t.x + mx, y: t.y + my });
    for (const q of G.cotas) L.g.cotas.push({ ...q, x1: q.x1 + mx, y1: q.y1 + my, x2: q.x2 + mx, y2: q.y2 + my, d: q.d + (q.giro === 90 ? mx : my), ...(q.posicionTexto ? { posicionTexto: [q.posicionTexto[0] + mx, q.posicionTexto[1] + my] } : {}) });
  };
  mover(T.g);
  const ancho = fin.x1 - fin.x0, alto = fin.y1 - fin.y0;
  const globales = S.g.textos.slice(g0, g1);
  const yTitulo0 = Math.min(...globales.map((t) => t.y));
  // El título y las notas generales, encima pero fuera de la hoja (Iván, 10/12/2026: «el título sobra para el PDF»): en
  // el modelo, para reconocer cada remolque en ZWCAD; la ventana de su presentación no los enseña.
  for (const t of globales) L.g.textos.push({ ...t, x: X + ancho / 2, y: Y + alto + 25 + (t.y - yTitulo0), fueraDeHoja: true });
  return { ancho, alto };
}

// La bastilla de enfundar de cada punta del contorno: por dentro, junto a la raya de su doblez y con una flecha a la
// bastilla (con ganchos corazón ya va dentro, con el nombre de la punta). Si detrás cae sobre el empate o su nota, por
// fuera y pegada al contorno, pasadas sus cotas.
function bastillaEnfundarPlano(L, xC, A, B, xsCon, rollo) {
  const nota = 'B.ENF. (5)', y = B / 2, yFlecha = y - anchoArial(nota, H_CONF) / 2 - 5;
  const sobreEmpate = A > rollo && B > rollo && A < rollo + 22;
  const borde = Math.max(xC + A, ...xsCon.filter((x) => x < xC + A + HUECO_UNION));
  for (const [x, punta] of [[xC + 17, xC + 5], [sobreEmpate ? borde + 7 : xC + A - 17, xC + A - 5]]) {
    L.texto(nota, x, y, H_CONF, 90);
    flechaPlano(L, [x, yFlecha], [punta, yFlecha]);
  }
}

// El nombre de la hoja de un elemento: sus letras (A, B…) o, con uno solo, el tipo; y su OF.
function nombreHoja(tipo, el, letras) {
  const l = (letras?.get(el) ?? []).filter(Boolean);
  return `${l.length ? l.join('-') : tipo} ${el.of}`;
}

// Hasta dónde llega lo dibujado en un lienzo (textos por su punto; cotas con su línea).
function medirLienzo(G) {
  const xs = [], ys = [];
  for (const l of G.lineas) { xs.push(l.x1, l.x2); ys.push(l.y1, l.y2); }
  for (const p of G.polilineas) for (const [x, y] of p.puntos) { xs.push(x); ys.push(y); }
  for (const a of G.arcos) { xs.push(a.x - a.r, a.x + a.r); ys.push(a.y - a.r, a.y + a.r); }
  for (const t of G.textos) {
    // Lo que ocupa el texto (centrado o desde su punto), tumbado o de pie.
    const w = anchoTexto(String(t.valor), t.h), alto = t.h * String(t.valor).split('\n').length;
    const [a, b] = t.giro === 90 ? [alto, w] : [w, alto];
    if (t.centrado) { xs.push(t.x - a / 2, t.x + a / 2); ys.push(t.y - b / 2, t.y + b / 2); } else { xs.push(t.x, t.x + a); ys.push(t.y, t.y + b); }
  }
  for (const q of G.cotas) { xs.push(q.x1, q.x2); ys.push(q.y1, q.y2); if (q.giro === 90) xs.push(q.d); else ys.push(q.d); }
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

// La cremallera de una cabeza: el rótulo junto a cada raya, por dentro del paño, su largo y a cuánto va del borde.
function cremalleraPlano(L, p, x0, Y, ancho) {
  for (const [a, b, , d] of p.cremallera ?? []) {
    const x = x0 + a / 10, izquierda = a / 10 < ancho / 2;
    L.texto('CREMALLERA', x + (izquierda ? 6 : -6), Y + (b + d) / 20, H_NOTA, 90);
    L.cota('cotas', x, Y + b / 10, x, Y + d / 10, r1((d - b) / 10), izquierda ? 14 : -14, 5);
    if (izquierda) L.cota('cotas', x0, Y + d / 10, x, Y + d / 10, r1(a / 10), 8, 5);
    else L.cota('cotas', x, Y + d / 10, x0 + ancho, Y + d / 10, r1(ancho - a / 10), 8, 5);
  }
}

// En cabezas estrechas, separar la bastilla del ollao y reservar las dos líneas antes de acotar.
function notaBajo(L, borde, x, y, ancho) {
  const especial = borde.doble || borde.n14;
  const lineas = especial && anchoArial(borde.rotulo, H_CONF) > ancho - 4
    ? borde.rotulo.split(/ (?=\+)/) : [borde.rotulo];
  lineas.forEach((texto, k) => {
    const h = especial ? Math.min(H_CONF, (ancho - 4) / anchoArial(texto, 1)) : H_CONF;
    L.texto(texto, x, y - 6 - k * TEXTO_BORDE, h);
  });
  return lineas.length * TEXTO_BORDE;
}

// La lona alta con sus tres piezas en fila (delantero, trasero y contorno). `separacion`: entre delantero y
// trasero y entre trasero y contorno.
function confeccionLonaEnFila(L, el, X, Y, letras = [''], separacion = [60, 80]) {
  const i = el.input, r = el.result, P = piezasLona(el);
  const borde = bajo(i);
  const { base, marca, extra, rotulo } = borde;
  const especial = borde.doble || borde.n14;
  const del = r.panoDelantero, tra = r.panoTrasero, con = r.panoContorno, hecha = r.lonaHecha;
  // Ht: el trasero puede ser más corto (trasera a la línea por arriba, AR2605158).
  // B: lo que ocupa el contorno a lo ancho (en trapecio, lo de detrás más la holgura de cada lado).
  const W = del.ancho, H = del.alto, Wt = tra.ancho, Ht = tra.alto, A = con.ancho, B = P.c.geo.H / 10, o = P.oreja / 10;
  const rollo = rolloMm(i.material) / 10, empatado = A > rollo && B > rollo;
  const enPlano = (x0, y0) => (u, v) => [x0 + u / 10, y0 + v / 10];
  const xDel = X, xTra = X + W + separacion[0], xCon = xTra + Wt + separacion[1];
  const altoNota = u => especial ? Math.min(H_CONF, (Math.min(u, A * 10 - u) / 5 - 4) / anchoArial(rotulo, 1)) : H_CONF;
  const conLetra = letras.filter(Boolean);
  const titulo = `${conLetra.length ? `${conLetra.join(', ')} · ` : ''}LONA ALTA ${i.largo} × ${i.ancho} × ${i.altoDelante}${i.altoAtras && i.altoAtras !== i.altoDelante ? `/${i.altoAtras}` : ''}${letras.length > 1 ? ` × ${letras.length}` : ''} · ${PERFILES[i.tipoPerfil] ?? i.tipoPerfil} · OF ${el.of}${rotuloSinOllaos(i)}`;
  const g0 = L.g.textos.length;
  L.texto(titulo, (X + xCon + B) / 2, Y + Math.max(H, A) + 40, 12);
  // Las notas del velcro van junto a la puerta (dibujarPuerta), no con el título.
  const globales = [g0, L.g.textos.length];

  // El rótulo de cada pieza, con todas las unidades: «A2 · B2».
  const R = (n) => letras.map((l) => `${l || 'A'}${n}`).join(' · ');

  // Las orejas de una cabeza (si cierra con goma, ganchos…): su línea de referencia, su ancho terminado abajo y
  // su alto de corte al lado.
  // `desde` (mm): con recorte, dónde empieza la oreja (AR2605589); se acota el recorte y la oreja desde él.
  const orejas = (x0, ancho, oreja, alto, bajan, marcaDesdeHecha, desde = 0) => {
    if (!oreja) return;
    for (const xo of [30, ancho * 10 - 30]) { const [a, b] = enPlano(x0, Y)(xo, desde + base * 10), [c, d] = enPlano(x0, Y)(xo, alto); L.g.polilineas.push({ capa: 'referencias', puntos: [[a, b], [c, d]], cerrada: false }); }
    if (marcaDesdeHecha != null) {
      // NORTE: desde el borde exterior hasta la hecha y desde esta hasta la marca (10 + 10).
      const margen = oreja + 1;
      L.cota('cotas', x0, Y, x0 + margen, Y, margen, -12 - bajan);
      L.cota('cotas', x0 + margen, Y, x0 + margen + marcaDesdeHecha, Y, marcaDesdeHecha, -24 - bajan);
      L.cota('cotas', x0 + ancho - margen, Y, x0 + ancho, Y, margen, -12 - bajan);
      L.cota('cotas', x0 + ancho - margen - marcaDesdeHecha, Y, x0 + ancho - margen, Y, marcaDesdeHecha, -24 - bajan);
    } else {
      L.cota('cotas', x0 + 3, Y, x0 + oreja + 1, Y, oreja - 2, -12 - bajan);
      L.cota('cotas', x0 + ancho - oreja - 1, Y, x0 + ancho - 3, Y, oreja - 2, -12 - bajan);
    }
    // Las cotas de la oreja se imprimen: van a la hoja de taller (Iván, 09/12/2026).
    if (desde > 0) L.cota('cotas', x0 + ancho, Y, x0 + ancho, Y + desde / 10, r1(desde / 10), 12);
    L.cota('cotas', x0 + ancho, Y + desde / 10, x0 + ancho, Y + alto / 10, r1((alto - desde) / 10), 12);
  };

  // Correas (AR2504631): cada cinta de 2,5 cm cosida en el paño, sin llegar a la oreja, y saliendo 2,5 cm por
  // fuera; su borde de abajo, acotado sobre la lona hecha. En rosa (referencia-1), como las hebillas del ganado.
  const correas = (x0, ancho, oreja, alturas, lado) => {
    if (!alturas?.length) return;
    const rect = (xa, xb, y) => L.g.polilineas.push({ capa: 'referencia-1', puntos: [[xa, y], [xb, y], [xb, y + 2.5], [xa, y + 2.5]], cerrada: true });
    for (const a of alturas) {
      const y = Y + a / 10;
      rect(x0 - 2.5, x0 + oreja + 12, y);
      rect(x0 + ancho - oreja - 12, x0 + ancho + 2.5, y);
    }
    [...alturas].sort((a, b) => a - b).forEach((a, k) => L.cota('cotas', x0 + ancho, Y + base, x0 + ancho, Y + a / 10, r1(a / 10 - base), lado + 6.5 * k, 5));
    L.texto('CORREAS EN ESQUINA', x0 + ancho / 2, Y + Math.max(...alturas) / 10 + 8, 5);
  };

  // Ganchos corazón en un paño (plantilla de Hijos de Pedro López): la raya C.S. entera, los ganchos sobre ella y
  // las notas de confección: arriba enfundar 1 cm, abajo la bastilla elegida y la de 3 en las orejas.
  const ganchosCabeza = (x0, p, ancho, alto, oreja) => {
    if (!p.ganchosCs) return;
    const t = enPlano(x0, Y);
    for (const [a, b, c, d] of p.ganchosCs) {
      const [x1, y1] = t(a, b), [x2, y2] = t(c, d);
      L.linea('ROTULADOR', x1, y1, x2, y2);
      for (const y of p.ganchos) gancho(L, x1, Y + y / 10, a < p.w / 2 ? -1 : 1);
      // La nota junto a cada raya, por dentro del paño (los ganchos miran hacia fuera) y a lo largo de ella.
      const nota = notaCs(Math.abs(y2 - y1));
      L.texto(nota, x1 + (a < p.w / 2 ? 1 : -1) * apartarNota(nota, 8), (y1 + y2) / 2, H_NOTA, 90);
    }
    const yAlto = Y + p.ganchosCs[0][3] / 10;
    L.texto('ENFUNDAR 1 CM', x0 + ancho / 2, Y + alto - 12, H_CONF);
    if (!especial) L.texto(rotulo, x0 + ancho / 2, Y + 11, H_CONF);
    // Entre la raya de su bastilla y la lona hecha, en el centro de la oreja que queda.
    for (const xo of [x0 + (4 + oreja) / 2, x0 + ancho - (4 + oreja) / 2]) L.texto('BN (3)', xo, (Y + yAlto) / 2, 4, 90);
  };

  // Paño delantero (con orejas si recoge delante).
  const oD = P.orejaDelante / 10;
  const desdeCabeza = L.g.lineas.length;
  pintar(L, P.d.p, enPlano(xDel, Y));
  cremalleraPlano(L, P.d.p, xDel, Y, W);
  ganchosCabeza(xDel, P.d.p, W, H, oD);
  rosaCabeza(L, P.f, P.orejaDelante, P.anchoPerfil, H * 10, enPlano(xDel, Y), base * 10);
  // La ventana (por su medida exacta: la raya más alta de la cabeza puede ser otra marca, el pico de las aguas, y la
  // cota se alargaba hasta ella; Iván, 09/12/2026).
  const ventanaD = P.ventana ? (() => {
    const rot = P.d.p.rot.map(([a, b, c, d]) => [a / 10, b / 10, c / 10, d / 10]);
    const [va, vh] = [P.ventana[0] / 10, P.ventana[1] / 10];
    const lados = rot.filter(([a, b, c, d]) => Math.abs(b - d) < 0.01 && Math.abs(Math.abs(c - a) - va) < 0.05);
    const xs = lados.length ? lados.flatMap(([a, , c]) => [a, c]) : rot.flatMap(([a, , c]) => [a, c]).filter((x) => x > 1 && x < W - 1);
    const vy1 = lados.length ? Math.max(...lados.map(([, b]) => b)) : Math.max(...rot.flatMap(([, b, , d]) => [b, d]).filter((y) => y < H - 2));
    return { vx0: Math.min(...xs), vx1: Math.max(...xs), vy0: vy1 - vh, vy1 };
  })() : null;
  // Con ventana, la escalera por debajo de ella (la letra va al lado); sin ella, dejando sitio a la letra encima.
  const eD = escaleraCabezaDonde(P.ollaos.delante.length, ventanaD ? ventanaD.vy0 - 3 : H - 22, !P.d.p.ganchosCs && !P.d.p.correas?.length && !P.d.p.cremallera?.length, extra);
  // La bastilla, justo por fuera de su borde (Iván, 10/12/2026: «en su sitio, justo en el borde por fuera»); lo que va
  // por debajo de la cabeza (escalera, orejas, anchos) baja lo que ocupa. Con ganchos, la normal la pone ganchosCabeza.
  const notaD = P.d.p.ganchosCs && !especial ? 0 : notaBajo(L, borde, xDel + W / 2, Y, W);
  const bajaD = eD.bajan + notaD;
  orejas(xDel, W, oD, P.d.altoOreja, bajaD);
  correas(xDel, W, oD, P.d.p.correas, 20);
  L.cota('cotas', xDel + oD + 1, Y, xDel + W - oD - 1, Y, hecha.ancho, -12 - bajaD);
  L.cota('vent-pre-noimpr', xDel, Y, xDel + W, Y, W, -26 - bajaD);
  L.cota('cotas', xDel, Y + base, xDel, Y + H - 1, null, -12);
  L.cota('vent-pre-noimpr', xDel, Y, xDel, Y + H, H, -26);
  escaleraH(L, xDel + oD + 1, Y + marca, P.ollaos.delante, eD.abajo, notaD + extra);
  if (ventanaD) {
    // Medidas de la ventana por dentro del recuadro.
    const { vx0, vx1, vy0, vy1 } = ventanaD;
    // En el dibujo, en azul como las demás ventanas; en el corte sigue en rojo, que es donde se marca con rotulador.
    const enVentana = (x, y) => x > xDel + vx0 - 0.01 && x < xDel + vx1 + 0.01 && y > Y + vy0 - 0.01 && y < Y + vy1 + 0.01;
    for (const l of L.g.lineas.slice(desdeCabeza)) if (l.capa === 'ROTULADOR' && enVentana(l.x1, l.y1) && enVentana(l.x2, l.y2)) l.color = AZUL_VENTANA;
    L.cota('cotas', xDel + vx0, Y + vy1 - 8, xDel + vx1, Y + vy1 - 8, P.ventana[0] / 10, 0, 4);
    // El alto, junto al lado izquierdo por fuera: por dentro, en una ventana baja, el texto se salía (AR2604800).
    L.cota('cotas', xDel + vx0, Y + vy0, xDel + vx0, Y + vy1, P.ventana[1] / 10, -4, 4);
    // La letra, debajo de la ventana si cabe: a su izquierda pisaba la cota del alto de la ventana (AR2604412).
    if (vy0 - eD.textoDesde >= 20) L.texto(R(2), xDel + (vx0 + vx1) / 2, Y + (eD.textoDesde + vy0) / 2 - 3, 14);
    else L.texto(R(2), xDel + vx0 / 2 + 0.5, Y + (vy0 + vy1) / 2, 14);
  } else L.texto(R(2), xDel + W / 2, Y + (eD.textoDesde + H) / 2 - 3, 14);

  if (i.tipoPerfil === 'TIPO 04' && i.modoChaflan === 'plano-aguas') {
    const e = esquinasChaflan(P.f, P.anchoPerfil, H * 10);
    const xPlano = xDel + oD + e.arriba.cx / 10;
    const plano = (P.anchoPerfil - 2 * e.arriba.cx) / 10;
    L.cota('cotas', xPlano, Y + H - 1, xPlano + plano, Y + H - 1, r1(plano), 12, 5);
    L.cota('cotas', xDel + W, Y + H - 1 - i.aguas, xDel + W, Y + H - 1, i.aguas, 12, 5);
  }

  // Paño trasero (con orejas si recoge con goma).
  pintar(L, P.t.p, enPlano(xTra, Y));
  cremalleraPlano(L, P.t.p, xTra, Y, Wt);
  ganchosCabeza(xTra, P.t.p, Wt, Ht, o);
  rosaCabeza(L, P.f, P.oreja, P.anchoPerfilTra, Ht * 10, enPlano(xTra, Y), base * 10);
  const eT = escaleraCabezaDonde(P.ollaos.atras.length, Ht - 22, !P.t.p.ganchosCs && !P.t.p.correas?.length && !P.t.p.cremallera?.length, extra);
  const notaT = P.t.p.ganchosCs && !especial ? 0 : notaBajo(L, borde, xTra + Wt / 2, Y, Wt);
  const bajaT = eT.bajan + notaT;
  orejas(xTra, Wt, o, P.t.altoOreja, bajaT, P.puentes ? marcaOrejaPuentes(el.paramsSnapshot, i.recogeAtras) : undefined, P.t.orejaDesde);
  correas(xTra, Wt, o, P.t.p.correas, 20);
  L.cota('cotas', xTra + o + 1, Y, xTra + Wt - o - 1, Y, hecha.anchoAtras ?? hecha.ancho, -12 - bajaT);
  L.cota('vent-pre-noimpr', xTra, Y, xTra + Wt, Y, Wt, -26 - bajaT);
  if (Ht !== H) {
    // Trasero de otro alto (p. ej. a la línea por arriba): su alto terminado y de corte, como en el delantero.
    L.cota('cotas', xTra, Y + base, xTra, Y + Ht - 1, null, -12);
    L.cota('vent-pre-noimpr', xTra, Y, xTra, Y + Ht, Ht, -26);
  }
  L.texto(R(3), xTra + Wt / 2, Y + (eT.textoDesde + Ht) / 2 - 3, 14);
  escaleraH(L, xTra + o + 1, Y + marca, P.ollaos.atras, eT.abajo, notaT + extra);

  // Paño contorno, a lo ancho: x = a lo largo del contorno, y = a lo largo de la lona (atrás arriba).
  const tc = (u, v) => [xCon + v / 10, Y + u / 10];
  // La escalera de los ollaos de los laterales va dentro del contorno si cabe (ver más abajo): lo que ocupa, para
  // apartar de ella el texto del empate.
  const hondoEscalera = extra + 6 + PASO_ESCALERA * Math.max(P.ollaos.laterales.length - 1, 0) + 4;
  const escaleraDentro = hondoEscalera <= B / 3 && !P.c.ganchosCs?.length;
  pintar(L, P.c, tc);
  const puertaDerecha = P.c.puerta?.lado === 'derecho';
  // Sus cotas pegadas al lateral, pasada la nota de la bastilla y antes de las del largo: líneas cortas (Iván, 10/12/2026:
  // «las cotas de las puertas laterales siguen grandes»).
  dibujarPuerta(L, P.c.puerta, tc, true, puertaDerecha ? xCon - TEXTO_BORDE - 8 : xCon + B + TEXTO_BORDE + 8);
  // Terminado: 3,5 cm por dentro en los laterales (inclinados si va en trapecio) y, en las puntas, donde empieza
  // y acaba la lona hecha (1 cm en una lona normal; 6 con bastilla de enfundar, como en AR2603438; con los
  // puentes de HPL, 3,5 delante y 1 antes del rebaje). Ahí empieza la escalera de los ollaos.
  const g = P.c.geo, uD = g.uDelante, uA = g.uAtras;
  L.g.polilineas.push({ capa: 'referencias', puntos: [[uD, g.yb(uD) + base * 10], [uD, g.yt(uD) - base * 10], [uA, g.yt(uA) - base * 10], [uA, g.yb(uA) + base * 10]].map(([u, v]) => tc(u, v)), cerrada: true });
  L.texto(R(1), xCon + B / 2, Y + A / 2 - 4, 14);
  // Ganchos corazón en el contorno: las rayas de cada punta enteras, sus ganchos y la nota junto a cada raya, por
  // dentro de la pieza (0210217). Y el derecho de la lona, bajo la letra, como en la plantilla.
  if (P.c.ganchosCs?.length) {
    const conBastilla = Boolean(i.bastillaEnfundar);
    for (const z of P.c.ganchosCs) {
      const atras = z.u > A * 5;
      const [x1, y1] = tc(z.u, z.desde), [x2, y2] = tc(z.u, z.hasta);
      L.linea('ROTULADOR', x1, y1, x2, y2);
      for (const v of z.ganchos) { const [x, y] = tc(z.u, v); gancho(L, x, y, atras ? 1 : -1, true); }
      const nota = atras && conBastilla ? NOTA_BENF : notaCs(Math.abs(x2 - x1));
      // Por dentro de la pieza, del lado contrario a los ganchos y centrada en su raya (con ganchos, la escalera de los
      // ollaos va siempre por fuera del lateral).
      L.texto(nota, (x1 + x2) / 2, y1 + (atras ? -1 : 1) * apartarNota(nota, 9), H_NOTA);
    }
    // Las puntas y el derecho, en el centro; las puntas, apartadas de la línea del empate de la tira, que va por el medio.
    L.texto('DERECHO', xCon + B / 2, Y + A / 2 - 17, 8);
    for (const [u, lado, signo] of [[0, 'DELANTE', 1], [A * 10, 'ATRÁS', -1]]) {
      const rotulo = conBastilla ? `${lado} · B.ENF. (5)` : lado, junto = empatado && u > 0;
      const h = junto ? H_CONF - 1 : H_CONF;
      L.texto(rotulo, xCon + B / 2 + (junto ? anchoArial(rotulo, h) / 2 + 4 : 35), Y + u / 10 + signo * 17, h);
    }
    // La bastilla de los laterales, por fuera de cada lado (dentro van los ollaos y su escalera).
    const uM = A * 5;
    L.texto(rotulo, xCon + g.yb(uM) / 10 - 6, Y + A / 2, altoNota(uM), 90);
    L.texto(rotulo, xCon + g.yt(uM) / 10 + 6, Y + A / 2, altoNota(uM), 90);
  }
  // Sin ganchos, la bastilla de los laterales también se dice, por fuera de cada lado (Iván, 09/12/2026).
  // Por fuera de las cotas del largo (a 12 y 26 del lado izquierdo) y a un cuarto del largo, lejos de sus números.
  // Con puerta lateral, en el cuarto más lejos de ella (sus cotas van por fuera del lateral).
  if (!P.c.ganchosCs?.length) {
    const marcasPuerta = P.c.puerta?.marcas ?? [];
    const uPuerta = marcasPuerta.length ? marcasPuerta.reduce((s, [a, , c]) => s + a + c, 0) / (2 * marcasPuerta.length) : A * 10;
    // Sin puerta, en el centro del largo (Iván, 10/12/2026: «las de B.N. en la lona de contorno no están centradas»).
    const uQ = !marcasPuerta.length ? A * 5 : uPuerta < A * 5 ? A * 7.5 : A * 2.5;
    L.texto(rotulo, xCon + g.yb(uQ) / 10 - 6, Y + uQ / 10, altoNota(uQ), 90);
    L.texto(rotulo, xCon + g.yt(uQ) / 10 + 6, Y + uQ / 10, altoNota(uQ), 90);
  }
  // Hebillas de las correas, en los dos laterales de cada punta que recoge con correas: a la altura de la cinta
  // del paño, de la punta hacia dentro, y acotadas sobre la lona hecha (AR2504631: 15 y 52,5).
  for (const [lado, u0, signo] of [[A * 10, A * 10, -1], [0, 0, 1]]) {
    const alturas = (P.c.hebillas ?? []).filter(([u]) => u === lado).map(([, v]) => v);
    if (!alturas.length) continue;
    for (const v of alturas) {
      for (const [va, vb] of [[g.yb(u0) + v, g.yb(u0) + v + 25], [g.yt(u0) - v - 25, g.yt(u0) - v]]) {
        const pts = [[u0, va], [u0 + signo * 86, va], [u0 + signo * 86, vb], [u0, vb]].map(([u, vv]) => tc(u, vv));
        L.g.polilineas.push({ capa: 'referencia-1', puntos: pts, cerrada: true });
      }
    }
    const yy = Y + u0 / 10;
    [...alturas].sort((a, b) => a - b).forEach((v, k) => L.cota('cotas', xCon + g.yb(u0) / 10 + base, yy, xCon + g.yb(u0) / 10 + v / 10, yy, r1(v / 10 - base), signo * -(24 + 6.5 * k), 5));
    // Con bastilla de enfundar, por dentro de su «B.ENF. (5)» (a 17 de la punta), que lo pisaba (AR2606053).
    L.texto('HEBILLAS EN ESQUINAS', xCon + B / 2, yy + signo * (i.bastillaEnfundar ? 27 : 14), 5);
  }
  // Anchos del contorno: delante y, si va en trapecio, también detrás.
  const xb = (u) => xCon + g.yb(u) / 10, xt = (u) => xCon + g.yt(u) / 10;
  L.cota('cotas', xb(0) + base, Y, xt(0) - base, Y, r.contornoAjustado - 2 * base, -12);
  L.cota('vent-pre-noimpr', xb(0), Y, xt(0), Y, con.alto, -26);
  if (g.Bt !== g.B) {
    L.cota('cotas', xb(A * 10) + base, Y + A, xt(A * 10) - base, Y + A, r1(g.Bt / 10 - 2 * base), 20);
    L.cota('vent-pre-noimpr', xb(A * 10), Y + A, xt(A * 10), Y + A, g.Bt / 10, 34);
  }
  // Por fuera de la nota de la bastilla del lateral, que va pegada al borde.
  // Con la puerta en este lateral, más allá de sus cotas.
  const conPuertaAqui = P.c.puerta && puertaDerecha ? 12 : 0;
  L.cota('cotas', xCon, Y + uD / 10, xCon, Y + uA / 10, hecha.largo, -12 - TEXTO_BORDE - conPuertaAqui);
  L.cota('vent-pre-noimpr', xCon, Y, xCon, Y + A, A, -26 - TEXTO_BORDE - conPuertaAqui);
  // Contorno que no cabe en el rollo: dónde va el empate (2 cm) y, si la tira puede ir empatada en dos, su centro,
  // en trazos. Con la tira entera en el corte no hay empate en medio (AR2606092).
  if (empatado) {
    const yE = Y + rollo - 2, yE2 = Y + rollo, xM = xCon + B / 2;
    for (const yy of [yE, yE2]) L.g.polilineas.push({ capa: 'ejes', puntos: [[xb((yy - Y) * 10), yy], [xt((yy - Y) * 10), yy]], cerrada: false });
    if (!el.tiraEntera) L.g.polilineas.push({ capa: 'ejes', puntos: [[xM - 1, yE], [xM - 1, Y + A]], cerrada: false }, { capa: 'ejes', puntos: [[xM + 1, yE], [xM + 1, Y + A]], cerrada: false });
    L.texto(`EMPATE 2 CM · TIRA DE ${coma(A - rollo + 2)} ${el.tiraEntera ? 'ENTERA' : 'EN DOS O ENTERA'} (${R(4)})`,
      xCon + (!escaleraDentro ? B / 2 : puertaDerecha ? (B - hondoEscalera) / 2 : (B + hondoEscalera) / 2), yE - 7, 6, 0, 'cotas');
  }
  // Laterales: línea base arriba (atrás, donde empieza la lona hecha), escalera hacia dentro del paño.
  // Dentro del contorno si cabe (hasta un tercio de su ancho y sin ganchos en las puntas); si no, por fuera del lateral,
  // pasadas sus cotas y la nota de la bastilla, para que no se mezclen con el dibujo.
  if (escaleraDentro) {
    escaleraV(L, Y + uA / 10, puertaDerecha ? xt(uA) - marca : xb(uA) + marca, P.ollaos.laterales, puertaDerecha ? -1 : 1, undefined,
      empatado ? [Y + rollo - 2, Y + rollo] : []);
  } else {
    escaleraV(L, Y + uA / 10, puertaDerecha ? xt(uA) - marca : xb(uA) + marca, P.ollaos.laterales, puertaDerecha ? 1 : -1,
      puertaDerecha ? xt(uA) + 18 : xb(uA) - 52);
  }
  if (i.bastillaEnfundar) {
    // Bastilla de enfundar: el doblez entero, de lado a lado a 10 cm de cada punta, como en AR2603438 (en el
    // corte solo van sus extremos). Sin marcas de hombro, no hay cota de la oreja.
    for (const u of [DOBLEZ_BASTILLA, A * 10 - DOBLEZ_BASTILLA]) { const [x1, y1] = tc(u, g.yb(u) + base * 10), [x2, y2] = tc(u, g.yt(u) - base * 10); L.linea('ROTULADOR', x1, y1, x2, y2); }
    L.cota('vent-pre-noimpr', xCon + B, Y + A - DOBLEZ_BASTILLA / 10, xCon + B, Y + A, DOBLEZ_BASTILLA / 10, 12, 6);
  } else if (P.puentes) {
    // Rebaje de los puentes de HPL: sus lados desde cada borde y su fondo, detrás.
    const lado = P.rebajeLado / 10, fondo = g.reb / 10;
    L.cota('vent-pre-noimpr', xb(A * 10), Y + A, xb(A * 10) + lado, Y + A, r1(lado), 8, 6);
    L.cota('vent-pre-noimpr', xt(A * 10) - lado, Y + A, xt(A * 10), Y + A, r1(lado), 8, 6);
    L.cota('vent-pre-noimpr', xb(A * 10) + lado, Y + A - fondo, xb(A * 10) + lado, Y + A, fondo, 6, 6);
  } else {
    // Hasta dónde llega la oreja de cada cabeza (las marcas del hombro): cota desde cada borde del corte, en la
    // punta de detrás (arriba) y en la de delante (abajo), solo si esa cabeza cierra con orejas.
    for (const [mm, u, lado] of [[P.marcasAtras, A * 10, 8], [P.marcasHombro, 0, -8]]) {
      if (mm == null) continue;
      const mh = mm / 10, yy = Y + u / 10;
      L.cota('cotas', xb(u), yy, xb(u) + mh, yy, r1(mh), lado, 6);
      L.cota('cotas', xt(u) - mh, yy, xt(u), yy, r1(mh), lado, 6);
    }
    // Trasera a la línea por arriba: lo que el trasero se queda corto por abajo, desde cada borde del contorno, detrás
    // (AR2605158: 4 cm; Iván, 21/10/2026).
    if (P.bajaTrasera > 0 && P.marcasAtras != null) {
      const b = P.bajaTrasera / 10, yy = Y + A;
      L.cota('cotas', xb(A * 10), yy, xb(A * 10) + b, yy, r1(b), 16, 6);
      L.cota('cotas', xt(A * 10) - b, yy, xt(A * 10), yy, r1(b), 16, 6);
    }
  }
  // El recorte delantero se acota desde ambos bordes, también si es fijo y no hay marcas de hombro.
  if (P.bajaDelantera > 0) {
    const b = P.bajaDelantera / 10;
    L.cota('cotas', xb(0), Y, xb(0) + b, Y, r1(b), -16, 6);
    L.cota('cotas', xt(0) - b, Y, xt(0), Y, r1(b), -16, 6);
  }
  return {
    ancho: xCon + B - X + (P.c.puerta && !puertaDerecha ? 25 : 0),
    alto: Math.max(H, A) + (r.puertaLateral?.cierre === 'velcro' ? 12 : 0),
    piezas: { W, H, Wt, Ht, A, B, xDel, xTra, xCon },
    globales,
  };
}

// Aguas hacia delante y atrás: cinco paños y ninguna partición en los laterales.
function confeccionLonaSoldada(L, el, P, X, Y, letras) {
  const g = el.result.contornoSoldado.desarrollo;
  const techo = P.soldado.techo, laterales = P.soldado.laterales;
  const borde = bajo(el.input);
  const especial = borde.doble || borde.n14;
  const reserva = 45 + (especial ? 3 * TEXTO_BORDE + PASO_ESCALERA * P.ollaos.laterales.length : 4 * P.ollaos.laterales.length);
  const fila = reserva + Math.max(...laterales.map(p => p.h / 10)) + 85
    + (especial ? PASO_ESCALERA * Math.max(P.ollaos.delante.length, P.ollaos.atras.length) : 0);
  const xDel = X + techo.w / 10 + 60, xTra = xDel + P.d.p.w / 10 + 60;
  const alto = fila + Math.max(techo.h, P.d.p.h, P.t.p.h) / 10;
  const ancho = Math.max(xTra + P.t.p.w / 10 - X, (laterales[0].w + laterales[1].w) / 10 + 60);
  const pintarPano = (p, x, y, nombre, n, nominal) => {
    const t = (a, b) => [x + a / 10, y + b / 10];
    pintar(L, p, t);
    const nota = especial && n !== 1 ? notaBajo(L, borde, x + p.w / 20, y, p.w / 10) : 0;
    dibujarPuerta(L, p.puerta, t, false, y - nota - 5);
    const reservaBajo = nota + (nota && p.puerta ? TEXTO_BORDE : 0);
    for (const [a, b, valor, giro] of p.numeros) {
      const [px, py] = t(a, b);
      L.g.textos.push({ capa: 'ROTULADOR', x: px, y: py, h: 1, valor, giro, centrado: true });
    }
    L.texto(`${letras.map(l => `${l || 'A'}${n}`).join(' · ')} · ${nombre}`, x + p.w / 20, y + p.h / 20, 7);
    const posiciones = n >= 4 ? P.ollaos.laterales : n === 2 ? P.ollaos.delante : n === 3 ? P.ollaos.atras : [];
    L.cota('vent-pre-noimpr', x, y, x + p.w / 10, y, r1(p.w / 10), -25 - reservaBajo - (especial ? PASO_ESCALERA : 4) * posiciones.length);
    L.cota('vent-pre-noimpr', x + p.w / 10, y, x + p.w / 10, y + p.h / 10, r1(p.h / 10), 18);
    if (nominal) L.g.polilineas.push({ capa: 'referencias', puntos: nominal.map(([a, b]) => [x + a, y + b]), cerrada: true });
    else rosaCabeza(L, P.f, n === 2 ? P.orejaDelante : P.oreja, n === 2 ? P.anchoPerfil : P.anchoPerfilTra, p.h, t, borde.base * 10);
    if (n >= 4) {
      if (P.bajaDelantera > 0) {
        // El segundo lateral está reflejado: la punta de delante queda al otro lado.
        const xDelante = n === 4 ? x : x + p.w / 10, b = P.bajaDelantera / 10;
        L.cota('vent-pre-noimpr', xDelante, y, xDelante, y + b, r1(b), n === 4 ? -12 : 12, 6);
      }
      const xb = x + g.lateral.desdeDelante + el.result.lonaHecha.largo;
      [...posiciones].sort((a, b) => a - b).forEach((pos, k) => L.g.cotas.push({
        capa: 'cotas', estilo: 'XERAL 5', x1: xb, y1: y + borde.marca, x2: xb - pos, y2: y + borde.marca,
        giro: 0, d: y - reservaBajo - 10.5 - PASO_ESCALERA * k, valor: pos,
      }));
    } else if (n === 2 || n === 3) escaleraH(L, x + (n === 2 ? P.orejaDelante : P.oreja) / 10 + 1, y + borde.marca, posiciones, true, nota + borde.extra);
  };
  laterales.forEach((p, k) => pintarPano(p, X + k * (p.w / 10 + 60), Y + reserva, 'LATERAL ENTERO', k + 4, g.lateral.nominalEnCorte));
  const m = g.margenSoldadura, d = g.techo.desdeDelante, s = g.techo.largoNominal, w = g.techo.anchoNominal;
  pintarPano(techo, X, Y + fila, 'TECHO', 1, [[d, m], [d + s, m], [d + s, m + w], [d, m + w]]);
  pintarPano(P.d.p, xDel, Y + fila, 'DELANTERO', 2);
  pintarPano(P.t.p, xTra, Y + fila, 'TRASERO', 3);
  L.texto(`EL TECHO MONTA ENCIMA DEL LATERAL HASTA LA MARCA ROJA · SOLAPE ${coma(g.solape)} CM`, X + ancho / 2, Y + alto + 18, 7);
  L.texto(`LONA ALTA · AGUAS HACIA DELANTE Y ATRÁS · OF ${el.of}${rotuloSinOllaos(el.input)}`, X + ancho / 2, Y + alto + 40, 10);
  notasVelcroPlano(L, el.result.puertaLateral, X + ancho / 2, Y + alto + 55);
  return { ancho: ancho + 35, alto: alto + 50 };
}

// Dibujo de confección de un baquetón (Iván, 20/10/2026; como AR2605071), en cm, igual que va en el corte:
// delante a la izquierda y detrás a la derecha. Línea de corte en cruz, rosa de terminado (el remolque hecho
// con sus cuatro solapas de baquetón), el remolque en trazos, ollaos, cotas verdes de terminado (baquetón |
// hecho | baquetón) y ocres de corte (paño y esquinas), y los ollaos con línea base en escalera.
function confeccionBaqueton(L, el, params, X, Y, letras, refuerzos) {
  const i = el.input, r = el.result, pz = piezaBaqueton(el, params);
  const t = (u, v) => [X + u / 10, Y + v / 10];
  const W = pz.L / 10, H = pz.A / 10, b = i.baqueton;
  // Varias unidades iguales, un solo dibujo con todas sus piezas (A1 · B1), como a mano (AR2605071).
  const conLetra = letras.filter(Boolean);
  const titulo = `${conLetra.length ? `${conLetra.join(', ')} · ` : ''}BAQUETÓN ${i.largo} × ${i.ancho} × ${b}${letras.length > 1 ? ` × ${letras.length}` : ''} · OF ${el.of}${rotuloSinOllaos(i)}`;
  L.texto(titulo, X + W / 2, Y + H + 36 + TEXTO_BORDE, 9);
  // Fuera de su hoja, como el de las lonas (Iván, 10/12/2026: «el título sobra para el PDF»).
  L.g.textos[L.g.textos.length - 1].fueraDeHoja = true;

  // Corte y ollaos, como en el DXF de corte.
  for (const [[a, c], [d, e]] of cruz(pz.L, pz.A, pz.eI, pz.eR, pz.eb)) { const [x1, y1] = t(a, c), [x2, y2] = t(d, e); L.linea('DISCO1', x1, y1, x2, y2); }
  for (const [u, v] of pz.ollaos) { const [x, y] = t(u, v); L.g.circulos.push({ capa: 'ROTULADOR', x, y, r: 0.25 }); }

  // Remolque hecho: empieza a 1 cm de la esquina de delante y de la de abajo (piezaBaqueton).
  const x0 = X + (pz.eI + 10) / 10, y0 = Y + (pz.eb + 10) / 10;
  const x1 = x0 + r.remolqueHecho.largo, y1 = y0 + r.remolqueHecho.ancho;
  // Delante y detrás pueden bajar más que los laterales (Hijos de Pedro López: 10 más detrás).
  const bd = r.baquetonDelantero ?? b, bt = r.baquetonTrasero ?? b;
  L.g.polilineas.push({ capa: 'referencias', cerrada: true, puntos: [
    [x0, y0 - b], [x1, y0 - b], [x1, y0], [x1 + bt, y0], [x1 + bt, y1], [x1, y1], [x1, y1 + b], [x0, y1 + b], [x0, y1], [x0 - bd, y1], [x0 - bd, y0], [x0, y0],
  ] });
  // El remolque de verdad, en trazos (no se imprime), centrado en el hecho.
  const [rx, ry] = [(x0 + x1 - i.largo) / 2, (y0 + y1 - i.ancho) / 2];
  L.g.polilineas.push({ capa: 'vent-pre-noimpr', cerrada: true, puntos: [[rx, ry], [rx + i.largo, ry], [rx + i.largo, ry + i.ancho], [rx, ry + i.ancho]] });
  // Y sus medidas por dentro, las del baquetón rematado (taller, 21/10/2026; como a mano en AR2605071).
  L.cota('vent-pre-noimpr', rx, ry + i.ancho, rx + i.largo, ry + i.ancho, i.largo, -14, 6);
  L.cota('vent-pre-noimpr', rx, ry, rx, ry + i.ancho, i.ancho, Math.round(i.largo * 0.3), 6);
  L.texto(letras.map((l) => `${l || 'A'}1`).join(' · '), (x0 + x1) / 2, (y0 + y1) / 2 + 4, 14);
  if (refuerzos) {
    // Cada refuerzo donde va (AR2604224): la L en trazos en la esquina del terminado, entrando sus brazos en
    // el hecho y el resto en las solapas; el hueco, en la esquina de fuera, donde no hay solapa.
    const { lado, brazo } = medidasRefuerzo(pz);
    const [n, bz] = [(lado - brazo) / 10, brazo / 10];
    for (const [xc, yc, sx, sy] of [[x0, y0, -1, -1], [x1, y0, 1, -1], [x0, y1, -1, 1], [x1, y1, 1, 1]]) {
      const puntos = [[0, -n], [bz, -n], [bz, bz], [-n, bz], [-n, 0], [0, 0]].map(([u, v]) => [xc - sx * u, yc - sy * v]);
      L.g.polilineas.push({ capa: 'vent-pre-noimpr', cerrada: true, puntos });
    }
    L.texto('REFUERZOS EN ESQUINAS, SIN MARCAR', (x0 + x1) / 2, (y0 + y1) / 2 - 12, 6);
  }
  // Cada esquina se cierra al coser (Iván, 10/12/2026), salvo las de la parte que baja más que los laterales: ahí
  // la solapa queda abierta (Hijos de Pedro López, detrás). En el hecho, pegado a su esquina y apartado de los
  // refuerzos, que entran en él.
  const CERRAR = 'CERRAR\nESQUINA';
  const margen = refuerzos ? medidasRefuerzo(pz).brazo / 10 + 3 : 4;
  const hE = Math.max(4, Math.min(H_CONF, (r.remolqueHecho.largo / 2 - 2 * margen) / 4.4, (r.remolqueHecho.ancho / 2 - 2 * margen) / 2.8));
  const [wE, aE] = [anchoTexto(CERRAR, hE), 2.7 * hE];
  for (const [xc, sx, cierra] of [[x0, 1, bd <= b], [x1, -1, bt <= b]]) {
    if (!cierra) continue;
    for (const [yc, sy] of [[y0, 1], [y1, -1]]) L.texto(CERRAR, xc + sx * (margen + wE / 2), yc + sy * (margen + aE / 2), hE);
  }
  // La bastilla de cada borde, justo por fuera de él, como en las lonas.
  L.texto(bastillaNormal(i), (x0 + x1) / 2, Y - 6, H_CONF);
  L.texto(bastillaNormal(i), (x0 + x1) / 2, Y + H + 6, H_CONF);
  L.texto(bastillaNormal(i), X - 6, (y0 + y1) / 2, H_CONF, 90);
  L.texto(bastillaNormal(i), X + W + 6, (y0 + y1) / 2, H_CONF, 90);

  // Terminado: arriba baquetón | hecho | baquetón; a la izquierda, lo mismo en alto.
  // Por encima de la nota de la bastilla de arriba.
  const arriba = Y + H + 10 + TEXTO_BORDE - (y1 + b);
  L.cota('cotas', x0 - bd, y1 + b, x0, y1 + b, bd, arriba, 6);
  L.cota('cotas', x0, y1 + b, x1, y1 + b, r.remolqueHecho.largo, arriba);
  L.cota('cotas', x1, y1 + b, x1 + bt, y1 + b, bt, arriba, 6);
  // Corte: esquinas y paño abajo; esquinas y paño a la derecha.
  L.cota('vent-pre-noimpr', X, Y, X + pz.eI / 10, Y, pz.eI / 10, -12, 6);
  L.cota('vent-pre-noimpr', X + W - pz.eR / 10, Y, X + W, Y, pz.eR / 10, -12, 6);
  L.cota('vent-pre-noimpr', X, Y, X + W, Y, W, -26);
  L.cota('vent-pre-noimpr', X + W, Y, X + W, Y + pz.eb / 10, pz.eb / 10, 12, 6);
  L.cota('vent-pre-noimpr', X + W, Y + H - pz.eb / 10, X + W, Y + H, pz.eb / 10, 12, 6);
  L.cota('vent-pre-noimpr', X + W, Y, X + W, Y + H, H, 26);

  // Ollaos con línea base en escalera, en el mismo sitio que en el corte: laterales desde el final del hecho
  // (atrás, a la derecha) hacia delante, por debajo; delante desde abajo, a la izquierda; detrás, a la
  // derecha, solo si no es igual que delante.
  const marcas = (eje, n) => (eje && eje.n > n.length ? Array.from({ length: eje.n }, (_, k) => Math.round((n[0] + eje.dist * k) * 10) / 10) : n);
  const repartidos = i.modoOllaos === 'REPARTIDOS';
  const lat = repartidos ? marcas(r.ollaos.largo, r.reparto.laterales) : r.reparto.laterales;
  const del = repartidos ? marcas(r.ollaos.ancho, r.reparto.delante) : r.reparto.delante;
  const atr = repartidos ? marcas(r.ollaos.anchoAtras ?? r.ollaos.ancho, r.reparto.atras) : r.reparto.atras;
  const yo = Y + 4, xd = X + 4, xa = X + W - 4;
  [...lat].sort((a, c) => a - c).forEach((p, k) => {
    cotaOllao(L, { x1, y1: yo, x2: x1 - p, y2: yo, giro: 0, d: Y - 40 - PASO_ESCALERA * k, valor: p });
    marcaOllao(L, x1 - p, yo);
  });
  [...del].sort((a, c) => a - c).forEach((p, k) => {
    cotaOllao(L, { x1: xd, y1: y0, x2: xd, y2: y0 + p, giro: 90, d: X - 30 - PASO_ESCALERA * k, valor: p });
    marcaOllao(L, xd, y0 + p);
  });
  if (atr.join() !== del.join()) {
    [...atr].sort((a, c) => a - c).forEach((p, k) => {
      cotaOllao(L, { x1: xa, y1: y0, x2: xa, y2: y0 + p, giro: 90, d: X + W + 40 + PASO_ESCALERA * k, valor: p });
      marcaOllao(L, xa, y0 + p);
    });
  }
  // El alto terminado, por fuera de la escalera de delante: si quedaba entre la pieza y la escalera, las líneas
  // de los ollaos lo cruzaban (Iván, 09/11/2026: «sin pisar las cotas de ancho y largo»).
  const izquierda = -(x0 - b - X) - 30 - PASO_ESCALERA * del.length - 4;
  L.cota('cotas', x0 - b, y0 - b, x0 - b, y0, b, izquierda, 6);
  L.cota('cotas', x0 - b, y0, x0 - b, y1, r.remolqueHecho.ancho, izquierda);
  L.cota('cotas', x0 - b, y1, x0 - b, y1 + b, b, izquierda, 6);
  // Baquetón que no cabe en el rollo: empate de 2 cm, el paño entero desde delante (como en el corte).
  if (pz.L > rolloMm(el.input.material) && pz.A > rolloMm(el.input.material)) {
    const rollo = rolloMm(el.input.material) / 10;
    for (const xx of [X + rollo - 2, X + rollo]) L.g.polilineas.push({ capa: 'ejes', puntos: [[xx, Y], [xx, Y + H]], cerrada: false });
    L.texto('EMPATE 2 CM', X + rollo - 1, Y + H + 8, 6, 0, 'cotas');
  }
  const abajo = 40 + PASO_ESCALERA * Math.max(lat.length - 1, 0) + 10;
  return { ancho: W + 40 + (atr.join() !== del.join() ? PASO_ESCALERA * atr.length : 0) + 30 + PASO_ESCALERA * del.length + 12, alto: H, abajo };
}

// La ventana de la cabeza en el dibujo de ganado: el único rectángulo cerrado de rotulador, en una polilínea o en cuatro
// rayas seguidas (Cal). Va en azul, como las demás; en el corte sigue en rojo.
function ventanaGanado({ lineas, polilineas }) {
  const junto = (a, b) => Math.hypot(a.x2 - b.x1, a.y2 - b.y1) < 0.01, rot = lineas.filter((l) => l.capa === 'ROTULADOR');
  const i = rot.findIndex((l, k) => k + 3 < rot.length && [0, 1, 2].every((n) => junto(rot[k + n], rot[k + n + 1])) && junto(rot[k + 3], l));
  return new Set([...(i < 0 ? [] : rot.slice(i, i + 4)), ...polilineas.filter((p) => p.capa === 'ROTULADOR' && p.cerrada && p.puntos.length === 4)]);
}

// Dibujo de confección de un remolque de ganado (cm): el de su plantilla tal cual (piezas, notas y cotas), con
// los ollaos de su modelo (ganado/dibujo.ts).
function confeccionGanado(L, el, X, Y) {
  const i = el.input, d = dibujoGanado(i.ganado, i.medidasCal, false, true);
  const cantidad = Math.max(1, Math.round(i.cantidad || 1));
  const nombre = MODELOS_GANADO[i.ganado]?.nombre ?? 'REMOLQUE DE GANADO';
  L.texto(`REMOLQUE DE GANADO · ${nombre}${cantidad > 1 ? ` · X${cantidad}` : ''} · OF ${el.of}`, X + d.ancho / 2, Y + d.alto + 30, 9);
  const t = (x, y) => [X + x, Y + y];
  const ventana = ventanaGanado(d), azul = (e) => (ventana.has(e) ? { color: AZUL_VENTANA } : {});
  for (const l of d.lineas) { const [x1, y1] = t(l.x1, l.y1), [x2, y2] = t(l.x2, l.y2); L.g.lineas.push({ capa: l.capa, x1, y1, x2, y2, ...azul(l) }); }
  for (const p of d.polilineas) L.g.polilineas.push({ capa: p.capa, ...azul(p), cerrada: p.cerrada, puntos: p.puntos.map(([x, y]) => t(x, y)), ...(p.curvas ? { curvas: p.curvas } : {}) });
  for (const a of d.arcos) { const [x, y] = t(a.x, a.y); L.g.arcos.push({ capa: a.capa, x, y, r: a.r, desde: a.desde, hasta: a.hasta }); }
  for (const c of d.circulos) { const [x, y] = t(c.x, c.y); L.g.circulos.push({ capa: c.capa, x, y, r: c.r }); }
  for (const tx of d.textos) { const [x, y] = t(tx.x, tx.y); L.g.textos.push({ capa: 'texto', x, y, h: tx.h, valor: tx.valor, giro: tx.giro, centrado: true }); }
  for (const c of d.cotas) {
    const [x1, y1] = t(c.x1, c.y1), [x2, y2] = t(c.x2, c.y2);
    const estilo = c.valor >= 25 ? 'XERAL' : 'XERAL 5';
    // Con dos decimales (105,15), escrito tal cual: la cota de la web redondea a uno.
    // Las de Cal salen calculadas con todos los decimales (297,66281…): como mucho dos, como en sus notas.
    const rotulo = Math.round(c.valor * 10) !== c.valor * 10 ? String(Math.round(c.valor * 100) / 100).replace('.', ',') : undefined;
    const comun = { capa: 'cotas', estilo, x1, y1, x2, y2, valor: c.valor, ...(rotulo ? { rotulo } : {}) };
    if (c.alineada) L.g.cotas.push({ ...comun, alineada: true, desvio: c.desvio });
    else L.g.cotas.push({ ...comun, giro: c.giro, d: c.d + (c.giro === 90 ? X : Y) });
  }
  return { ancho: d.ancho, alto: d.alto + 40 };
}

// pedido: el de la web; lonas, baquetones y ganados: los elementos que se cortan; cortes: uno por lona (color),
// con sus entidades del corte (mm), su material resumido y su largo de rollo. Siempre un plano por pedido (Iván,
// 20/10/2026).
export function escribirPlanoRemolques({ pedido, lonas, baquetones = [], ganados = [], params = {}, refuerzos = false, letras, cortes }) {
  const L = lienzo();
  const gruposGanado = [], gruposCorte = [];
  const capturar = g => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.length]));
  let y = 0, ancho = 0;
  // Los remolques de ganado, cada uno en su fila con el dibujo de su plantilla.
  for (const el of ganados) {
    const desde = capturar(L.g);
    const d = confeccionGanado(L, el, 0, y);
    gruposGanado.push({ cal: el.input.ganado === 'CAL_MEDIDAS' && !el.input.medidasCal?.recogidas, desde, hasta: capturar(L.g), nombre: `GANADO · OF ${el.of}` });
    ancho = Math.max(ancho, d.ancho);
    y += d.alto + 120;
  }
  // Lo que ocupa cada elemento, para darle su hoja (un remolque por hoja; Iván, 09/12/2026).
  const hojasElementos = [];
  const orden = [...lonas, ...baquetones];
  const zonaDe = (desde, nombre, el) => {
    const G = Object.fromEntries(Object.keys(desde).map((k) => [k, L.g[k].slice(desde[k]).filter((e) => !e.fueraDeHoja)]));
    const z = medirLienzo(G);
    hojasElementos.push({ orden: orden.indexOf(el), nombre, z: { x0: z.x0 - 8, y0: z.y0 - 8, x1: z.x1 + 8, y1: z.y1 + 8 } });
  };
  // Los baquetones abajo, en una fila uno al lado de otro, con sitio para sus escaleras de ollaos por debajo.
  if (baquetones.length) {
    let x = 30 + 4 * 6, alto = 0;
    for (const el of baquetones) {
      const desde = capturar(L.g);
      const d = confeccionBaqueton(L, el, params, x, y + 60, letras?.get(el) ?? [''], typeof refuerzos === 'function' ? refuerzos(el) : refuerzos);
      zonaDe(desde, nombreHoja('BAQUETÓN', el, letras), el);
      x += d.ancho + 80;
      alto = Math.max(alto, d.alto);
    }
    ancho = Math.max(ancho, x - 80);
    y += 60 + alto + 120;
  }
  // Encima, cada lona alta en su fila: varias unidades iguales, un solo dibujo.
  for (const el of [...lonas].reverse()) {
    const desde = capturar(L.g);
    const d = confeccionLona(L, el, 0, y, letras?.get(el) ?? ['']);
    zonaDe(desde, nombreHoja('LONA', el, letras), el);
    ancho = Math.max(ancho, d.ancho);
    y += d.alto + 120;
  }
  const zonaDibujo = { x0: -45, y0: -45, x1: ancho + 20, y1: y - 40 };
  // Los cortes debajo, a escala (mm → cm), lejos del dibujo: uno por lona, uno encima de otro como en el DXF de
  // corte (el primero arriba; Iván, 29/10/2026), cada uno con su material y sus cotas.
  const C = { lineas: [], polilineas: [], textos: [], arcos: [], circulos: [], cotas: [] };
  const cm = (v) => v / 10, FILA = 400;
  let yc = -900 + FILA, ycAbajo = -900;
  cortes.forEach(({ entidades: corte, largo: largoRollo, anchoRollo = ROLLO_NORMAL_MM, apartes = [], material }, k) => {
    const desde = ganados.length ? capturar(C) : null;
    // Un rollo más ancho que el de siempre necesita más sitio entre filas.
    yc -= FILA + (k ? cm(Math.max(0, anchoRollo - ROLLO_NORMAL_MM)) : 0);
    ycAbajo = yc;
    for (const l of corte.lineas) C.lineas.push({ capa: l.capa, x1: cm(l.x1), y1: yc + cm(l.y1), x2: cm(l.x2), y2: yc + cm(l.y2) });
    for (const t of corte.textos) C.textos.push({ ...t, valor: String(t.valor), x: cm(t.x), y: yc + cm(t.y), h: cm(t.h), centrado: Boolean(t.centrado) });
    for (const c of corte.circulos) C.circulos.push({ capa: c.capa, x: cm(c.x), y: yc + cm(c.y), r: 0.25 });
    for (const a of corte.arcos) C.arcos.push({ capa: a.capa, x: cm(a.x), y: yc + cm(a.y), r: cm(a.r), desde: a.desde, hasta: a.hasta });
    // Cotas del corte (Iván, 20/10/2026): el largo total por debajo y el alto que ocupa a la izquierda.
    const alto = Math.max(...corte.lineas.map((l) => cm(Math.max(l.y1, l.y2))));
    C.cotas.push(
      { capa: 'cotas', estilo: 'XERAL', x1: 0, y1: yc, x2: cm(largoRollo), y2: yc, giro: 0, d: yc - 25, valor: cm(largoRollo) },
      { capa: 'cotas', estilo: 'XERAL', x1: 0, y1: yc, x2: 0, y2: yc + alto, giro: 90, d: -25, valor: alto },
    );
    // Lo que va aparte para cortar de restos (la tira entera; Iván, 22/10/2026: «se pone individual con las cotas»).
    for (const a of apartes) {
      const [x1, x2, y2] = [cm(a.x), cm(a.x + a.w), yc + cm(a.h)];
      C.cotas.push(
        { capa: 'cotas', estilo: 'XERAL', x1, y1: yc, x2, y2: yc, giro: 0, d: yc - 25, valor: cm(a.w) },
        { capa: 'cotas', estilo: cm(a.h) < 25 ? 'XERAL 5' : 'XERAL', x1: x2, y1: yc, x2, y2, giro: 90, d: x2 + 15, valor: cm(a.h) },
      );
    }
    if (desde) gruposCorte.push({ desde, hasta: capturar(C), corte: true, nombre: `CORTE ${k + 1} · ${material}` });
  });
  // La zona del corte cuenta también lo que ocupan los textos (el material de arriba no va centrado).
  const anchoTexto = (t) => String(t.valor).length * t.h * 0.62;
  const pts = [...C.lineas.flatMap((l) => [[l.x1, l.y1], [l.x2, l.y2]]),
    ...C.textos.flatMap((t) => (t.centrado ? [[t.x - anchoTexto(t) / 2, t.y - t.h], [t.x + anchoTexto(t) / 2, t.y + t.h]] : [[t.x, t.y], [t.x + anchoTexto(t), t.y + t.h]])),
    // Las cotas, con el sitio de su texto.
    [-25 - 12, ycAbajo - 25 - 12]];
  const zonaCorte = { x0: Math.min(...pts.map((p) => p[0])) - 10, y0: Math.min(...pts.map((p) => p[1])) - 10, x1: Math.max(...pts.map((p) => p[0])) + 10, y1: Math.max(...pts.map((p) => p[1])) + 10 };
  // A metros, a 100 m del origen.
  const m = (v) => ORIGEN_M + v / 100;
  // El corte, a la derecha del dibujo y alineado arriba, con los recuadros pegados: al abrir el DWG está todo ordenado.
  const enM = (z) => ({ x0: z.x0 / 100, x1: z.x1 / 100, y0: z.y0 / 100, y1: z.y1 / 100 });
  const [dx, dy] = [zonaDibujo.x1 + separacionCorte(enM(zonaDibujo), enM(zonaCorte)) * 100 - zonaCorte.x0, zonaDibujo.y1 - zonaCorte.y1];
  const aM = (G, ox = 0, oy = 0) => ({
    lineas: G.lineas.map((l) => ({ ...l, x1: m(l.x1 + ox), y1: m(l.y1 + oy), x2: m(l.x2 + ox), y2: m(l.y2 + oy) })),
    polilineas: G.polilineas.map((p) => ({ ...p, puntos: p.puntos.map(([a, b]) => [m(a + ox), m(b + oy)]) })),
    textos: G.textos.map((t) => ({ ...t, x: m(t.x + ox), y: m(t.y + oy), h: t.h / 100 })),
    arcos: G.arcos.map((a) => ({ ...a, x: m(a.x + ox), y: m(a.y + oy), r: a.r / 100 })),
    circulos: G.circulos.map((c) => ({ ...c, x: m(c.x + ox), y: m(c.y + oy), r: c.r / 100 })),
    // Las alineadas llevan su línea a `desvio` de lo acotado, en metros (las del ganado).
    cotas: (G.cotas ?? []).map((c) => ({ ...c, ...(c.fija ? { fija: c.fija / 100 } : {}), ...(c.posicionTexto ? { posicionTexto: [m(c.posicionTexto[0] + ox), m(c.posicionTexto[1] + oy)] } : {}), x1: m(c.x1 + ox), y1: m(c.y1 + oy), x2: m(c.x2 + ox), y2: m(c.y2 + oy),
      ...(c.alineada ? { desvio: c.desvio / 100 } : { d: m(c.d + (c.giro ? ox : oy)) }) })),
  });
  const zona = (z, ox = 0, oy = 0) => ({ x0: m(z.x0 + ox), y0: m(z.y0 + oy), x1: m(z.x1 + ox), y1: m(z.y1 + oy) });
  const plano = { ...aM(L.g), corte: aM(C, dx, dy), zonas: { toldos: zona(zonaDibujo), corte: zona(zonaCorte, dx, dy) }, corteDerecho: true };
  // La presentación, solo para el dibujo y a toda la hoja, sin el corte ni el cajetín (Iván, 09/12/2026): es lo
  // que irá a la hoja de taller. El corte sigue en el modelo, en su recuadro, para la máquina.
  // Un remolque por hoja: cada lona y cada baquetón en su presentación, encuadrado a lo que ocupa.
  if (!ganados.length && hojasElementos.length) {
    // Un poco menos que la hoja entera: el visor de la web toma una ventana de 250 × 180 o más por el marco.
    const A4 = { x0: 12, x1: 285, y0: 16, y1: 195 };
    const ventana = (zc) => {
      const z = zona(zc), zw = z.x1 - z.x0, zh = z.y1 - z.y0, s = Math.min((A4.x1 - A4.x0) / zw, (A4.y1 - A4.y0) / zh);
      return { 2: { z, centro: [(A4.x0 + A4.x1) / 2, (A4.y0 + A4.y1) / 2], ancho: zw * s, alto: zh * s } };
    };
    plano.hojas = [...hojasElementos].sort((a, b) => a.orden - b.orden).map((h) => ({ nombre: h.nombre, zona: zona(h.z), ventanas: ventana(h.z) }));
    plano.presentacion = { ventanas: plano.hojas[0].ventanas, textos: [], lineas: [] };
    plano.soloVentanasDeclaradas = true;
    plano.sinCajetin = true;
  }
  const s = pedido.summary ?? {};
  const fecha = (s.orderDate ?? '').split('-').reverse().map((x, k) => (k === 2 ? x.slice(2) : x)).join('/');
  const metros = (mm) => `${(mm / 1000).toLocaleString('es-ES', { maximumFractionDigits: 2 })} M`;
  const rollos = `ROLLO DE ${[...new Set(cortes.map((c) => (c.anchoRollo ?? ROLLO_NORMAL_MM) / 10))].join(' Y ')}`;
  const material = [...new Set(cortes.map((c) => c.material))].join(' / ');
  const cabecera = {
    pedido: pedido.orderCode, of: [...new Set([...ganados, ...lonas, ...baquetones].map((e) => e.of))].join(' / '), cliente: s.customer ?? '', tecnico: s.technician ?? '', revisor: s.reviewer ?? '',
    fecha, pagina: '1/1', material, subtitulo: 'MEDIDAS EN CM · LONA REMOLQUE',
    tituloCorte: cortes.length === 1
      ? `CORTE · ${material} · ${rollos} · ${metros(cortes[0].largo)}`
      : cortes.some((c) => c.opcion) && new Set(cortes.map((c) => c.material)).size === 1
        ? `CORTE · ${material} · ${rollos} · DOS OPCIONES: ${cortes.map((c) => metros(c.largo)).join(' / ')}`
        : `CORTE · ${cortes.length} ${cortes.some((c) => c.opcion) ? 'CORTES' : 'LONAS'} · ${rollos} · ${cortes.map((c) => metros(c.largo)).join(' + ')}`,
  };
  if (ganados.length) {
    const grupos = [...gruposGanado, ...gruposCorte].map(g => {
      const entidades = g.corte ? plano.corte : plano;
      return { ...g, entidades: Object.fromEntries(Object.keys(g.desde).map(k => [k, entidades[k].slice(g.desde[k], g.hasta[k])])) };
    });
    presentarGanadoA4(plano, cabecera, grupos);
  }
  return escribirDxfPlano(plano, cabecera).dxf;
}

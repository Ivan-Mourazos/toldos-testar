// Corte de lona alta: contorno, paño delantero y paño trasero de cada lona, en mm, con las reglas sacadas
// de los cortes a mano de 2026 que tienen los datos de la web (docs/dxf-corte-remolques.md):
// - Las piezas miden lo que da la web (panoContorno, panoDelantero, panoTrasero).
// - Cabezas con la forma del perfil: TIPO 01 recto, TIPO 02 con pico (los hombros bajan `aguas`), TIPO 03
//   con aguas y arcos en hombros y cumbrera (aguasArquilladas), TIPO 05 con esquinas redondeadas de radio =
//   radio de la web + 1.
// - Trasero que recoge con goma (o cualquier recogida más ancha que «NO»): el perfil del delantero más una
//   oreja a cada lado (recto: hasta 5 cm del borde de arriba; arquillado: hasta donde acaba la curva; con
//   aguas: el hombro − 6).
// - Ollaos a 1 cm del terminado, la lona hecha centrada en cada paño; en las orejas, dos más (4,5 y 11,5).
// - Marcas de rotulador: centro de cada cabeza; en el contorno, el centro y los hombros en los dos extremos.
// - Ventana: rectángulo de rotulador en el delantero, centrado, con las esquinas de arriba a 5 cm en
//   vertical del terminado de lo que tienen encima; y su tapa (ventana + 3 cm), una por ventana, donde mejor quepa.
// - Contorno girado si no cabe a lo ancho del rollo; si no cabe de ninguna forma, con empate (ver abajo).
// - Todas las piezas, colocadas de la forma que menos rollo gaste.
// - Remolque distinto detrás: contorno en trapecio (lo que da la web delante y detrás) y trasero con el
//   perfil del ancho de detrás.
// - Puentes de Hijos de Pedro López detrás (cortes a mano AR2604800, AR2605078): rebaje de 9 cm en el techo
//   del contorno, detrás, y orejas sin ollaos en el trasero (ver `contorno` y `cabeza`).
// - Puentes ESVA detrás (NORTE): igual, con el rebaje de su demasía configurada (190 en 44 de 52 cortes reales).
// Fuera de esta versión (se cortan a mano): TIPO 04 y los demás puentes.

import { bajo, BASE_NORMAL } from '../calc/bastilla.ts';
import { findRecogida } from '../calc/params.ts';
import { alturasCorreas, esCorreas } from '../calc/correas.ts';
import { recorteDelantero, aguasLongitudinales } from '../calc/lona.ts';
import { errorChaflanConAguas, esquinaChaflan } from '../geometry/chaflan.ts';
import { anchoArial } from '../../domain/corteLona/texto.js';
import { buscarColocacion, PRESUPUESTO_TETRIS } from '../../domain/corteLona/colocacionTetris.ts';
import {
  AVISO_VELCRO_PUERTA, cierrePuertaLateral, DOBLEZ_SOLAPA_PUERTA, medidasSolapasPuerta,
  SOLAPAS_PUERTA_VELCRO, textoVelcroPuerta,
} from '../calc/puerta-lateral.ts';
import { ROLLO_NORMAL_MM, rolloMm } from '../rollo.ts';

const R_OLLAO = 2.5;
// Lo que una cabeza puede bajar más que el remolque con la oreja hasta abajo; con más, recorte (mm).
const MAX_OREJA_HASTA_ABAJO = 200;
// La rosa de terminado de las cabezas va 1 cm por dentro del corte de arriba (plano.js); la ventana, 5 cm por debajo.
const TERMINADO_ARRIBA = 10, VENTANA_AL_TERMINADO = 50;
const fmtCm = (mm) => (mm / 10).toLocaleString('es-ES', { maximumFractionDigits: 3 });
const r1 = (v) => Math.round(v * 10) / 10;
const completas = (eje, guardadas) => (eje && eje.n > guardadas.length ? Array.from({ length: eje.n }, (_, i) => r1(guardadas[0] + eje.dist * i)) : guardadas);
// Los puentes con corte detrás. ESVA: 190 mm de rebaje en 44 de los 52 cortes de NORTE (30/10/2026).
const PUENTES_CON_CORTE = /PUENTES (HIJOS DE PEDRO LOPEZ|ESVA)/;
// Lo que el techo del contorno queda más corto que los lados, detrás: la demasía configurada de esa recogida.
export const rebajePuentes = (el) => findRecogida(el.paramsSnapshot, el.input.recogeAtras).lateralSoloDelante * 10;
// Marcas de las orejas de los puentes, en cm desde la lona hecha hacia dentro. Lo que diga la recogida; si no
// lo dice, ESVA lleva siempre 10 y 10 (Iván, 02/11/2026; seis DXF de NORTE) y los de HPL siguen como siempre.
export function marcaOrejaPuentes(params, recogida) {
  const configurada = params?.recogidas?.find((r) => r.nombre === recogida)?.marcaOrejaDesdeHecha;
  if (configurada != null) return configurada;
  return /PUENTES ESVA/.test(recogida ?? '') ? 10 : undefined;
}
// Holgura a cada lado del contorno en trapecio: las piezas de al lado no se pegan del todo, para que la máquina
// no corte a menos de 1 cm de una raya ya cortada (Iván, 20/10/2026; a mano, de 8 a 12 mm).
const HOLGURA_TRAPECIO = 10;

export function soportada(el) {
  const i = el.input, r = el.result, rollo = rolloMm(i.material);
  if (i.puertaLateral && !r.puertaLateral) return 'completa el lado y las medidas de la puerta lateral';
  if (aguasLongitudinales(i)) {
    if (!r.contornoSoldado) return 'faltan medidas del contorno con soldaduras';
    if (/PUENTES/.test(`${i.recogeDelante} ${i.recogeAtras}`)) return 'recogida con puentes en contorno soldado';
    if ([r.contornoSoldado.techo, r.contornoSoldado.lateral].some(p => p.ancho * 10 > rollo && p.alto * 10 > rollo)) return 'alguna pieza del contorno soldado no cabe en el rollo';
    return null;
  }
  if (!['TIPO 01', 'TIPO 02', 'TIPO 03', 'TIPO 04', 'TIPO 05'].includes(i.tipoPerfil)) return `perfil ${i.tipoPerfil || 'sin elegir'}`;
  if (i.tipoPerfil === 'TIPO 04') {
    if (i.modoChaflan === 'plano-aguas') {
      const error = errorChaflanConAguas(i);
      if (error) return error.mensaje;
    } else if (!((i.chaflan ?? 0) > 0)) return 'chaflán sin medida';
  }
  if (/PUENTES/.test(i.recogeDelante ?? '') || (/PUENTES/.test(i.recogeAtras ?? '') && !PUENTES_CON_CORTE.test(i.recogeAtras))) return 'recogida con puentes';
  if (!r.panoContorno) return 'sin contorno calculado';
  const c = r.panoContorno;
  // El contorno en trapecio que no cabe en el rollo se empata como el rectangular (trapecioConEmpate).
  // El rebaje tiene que caber en la tira: si no, caería en el empate.
  if (PUENTES_CON_CORTE.test(i.recogeAtras ?? '') && Math.max(c.alto, c.altoAtras ?? 0) * 10 > rollo && c.ancho * 10 > rollo
    && c.ancho * 10 - rollo + EMPATE <= rebajePuentes(el) + EMPATE) return 'el rebaje de los puentes cae en el empate';
  return null;
}

export function notasPuertaCorte(el) {
  const puerta = el.result.puertaLateral;
  if (!puerta) return [];
  if (puerta.cierre === 'velcro') {
    const { largo, ancho } = medidasSolapasPuerta(puerta);
    const extra = DOBLEZ_SOLAPA_PUERTA * 2;
    return [
      `${el.of}: Puerta lateral con velcro: jambas marcadas y dos solapas de ${fmtCm((largo + extra) * 10)} × ${fmtCm((ancho + extra) * 10)} cm de corte.`,
      ...(textoVelcroPuerta(puerta) ? [] : [`${el.of}: ${AVISO_VELCRO_PUERTA}`]),
    ];
  }
  return [
    puerta.cierre ? `${el.of}: Puerta lateral: ${cierrePuertaLateral(puerta)}.` : `${el.of}: Puerta lateral: falta el cierre, revisar.`,
    `${el.of}: Puerta lateral: revisar en taller si lleva solapa y ollaos arriba.`,
  ];
}

// Pieza en coordenadas propias (mm): base en y = 0, ancho w, alto h.
function pieza(w, h) { return { w, h, lineas: [], arcos: [], ollaos: [], rot: [], numeros: [] }; }
// Número de unión de un empate (Iván, 20/10/2026): el mismo en las dos piezas que se sueldan, en ROTULADOR,
// de 1 cm, dentro de los 2 cm del empate para que quede tapado al soldar. `giro` 90 si el borde es vertical.
const numero = (p, x, y, n, giro = 0) => p.numeros.push([x, y, String(n), giro]);
// Rótulo de pieza cuando el corte lleva varios remolques (Iván, 20/10/2026): letra del remolque y número de
// pieza (A1, A2…), en ROTULADOR de 1 cm cerca de la esquina de abajo a la izquierda, como a mano (AR2603340).
// Va en la esquina, a 1,5 cm de los dos bordes, y además en grande en el centro de la pieza (como la OF).
// En rotulador solo cuando el corte lleva más de un remolque (sin letras no hay rótulo), para que en el taller no
// se confundan los paños (Iván, 22/10/2026), y siempre donde quede tapado: la esquina cae en el dobladillo de la base.
// `sitio`: otro punto (x, y) de la esquina de abajo del texto, para piezas sin ese dobladillo.
// `marcar`: solo cuando hay paños que se pueden confundir (dos lonas altas o más): con un remolque solo, o una
// lona alta y un baquetón, «ya se saben» y no se marca (Iván, 22/10/2026). En el centro, en grande, va siempre.
const rotular = (p, texto, sitio = [15, 15], marcar = true) => {
  if (texto) { if (marcar) p.numeros.push([...sitio, texto, 0, 'esquina']); p.etiqueta = texto; }
  return p;
};
const seg = (p, x1, y1, x2, y2) => p.lineas.push([x1, y1, x2, y2]);
const marca = (p, x1, y1, x2, y2) => p.rot.push([x1, y1, x2, y2]);
const perimetro = (puntos) => puntos.map((p, k) => [...p, ...puntos[(k + 1) % puntos.length]]);

function cortarSolapasPuerta(puerta, letra, primera) {
  const { largo, ancho } = medidasSolapasPuerta(puerta);
  const extra = DOBLEZ_SOLAPA_PUERTA * 2;
  const especificacion = textoVelcroPuerta(puerta) ?? 'Velcro';
  return SOLAPAS_PUERTA_VELCRO.map(({ numero, extremo, coser, pegar }) => {
    const p = pieza((largo + extra) * 10, (ancho + extra) * 10);
    const nombre = letra && `${letra}${primera + numero - 1}`;
    const id = `SOLAPA PUERTA ${numero}${nombre ? ` (${nombre})` : ''}`;
    p.lineas = perimetro([[0, 0], [p.w, 0], [p.w, p.h], [0, p.h]]);
    p.deRestos = `${id} ${fmtCm(p.w)} × ${fmtCm(p.h)}`;
    const notas = [
      `${id} · ${extremo} · coser a la ${coser}`,
      `${especificacion} · suave al revés en la solapa`,
      `Bravo al derecho en la ${pegar} · doblar ${fmtCm(DOBLEZ_SOLAPA_PUERTA * 10)} cm alrededor`,
    ];
    p.textos = notas.map((valor, k) => ({
      valor, x: p.w / 2, y: p.h * (3 - k) / 4,
      h: Math.min(25, p.h / 6, p.w * 0.9 / anchoArial(valor.toUpperCase(), 1)),
    }));
    return p;
  });
}

function forma(i, demasiaLonaHecha = 1) {
  const tipo = aguasLongitudinales(i) ? 'TIPO 01' : i.tipoPerfil;
  const r = tipo === 'TIPO 05' ? ((i.radioEsquina ?? 0) + 1) * 10 : 0;
  const aguas = ['TIPO 02', 'TIPO 03'].includes(tipo) ? (i.aguas ?? 0) * 10 : 0;
  // Arquillado con aguas (TIPO 03): hombros de radio el de la web + 1 cm, como el arquillado (85 con 7,5, 92 con
  // 8,2, 111 con 10,1 en los cortes a mano); la cumbrera, con el radio de la web tal cual (75 con 7,5, AR2604390).
  const rHombro = tipo === 'TIPO 03' && (i.radioHombro ?? 0) > 0 ? (i.radioHombro + 1) * 10 : 0;
  const rCumbrera = tipo === 'TIPO 03' ? Math.max(i.radioCumbrera ?? 0, 0) * 10 : 0;
  // Con chaflán (TIPO 04; Iván, 21/10/2026: «el chaflán es en el hombro», como el resto): la cara entre
  // vértices virtuales de la web y, si una arista lleva radio, ese radio + 1 cm, como el arquillado. Contrastado
  // con los cortes a mano de Euro Remolque (AR2604263 y otros 9: chaflán 14, radios 7 y 7,5 → arcos de 80 y 85).
  const masUno = (v) => ((v ?? 0) > 0 ? (v + 1) * 10 : 0);
  // Plano superior y aguas (Iván, 11/11/2026): el remolque exacto, desplazado medio centímetro, es el
  // terminado; el paño suma su centímetro. Se guardan las medidas del remolque y el desplazamiento.
  const planoAguas = tipo === 'TIPO 04' && i.modoChaflan === 'plano-aguas';
  const chaflan = tipo === 'TIPO 04' ? { modoChaflan: i.modoChaflan, plano: (i.anchoPlanoSuperior ?? 0) * 10, aguas: (i.aguas ?? 0) * 10, cara: (i.chaflan ?? 0) * 10,
    rAbajo: planoAguas ? (i.radioChaflanAbajo ?? 0) * 10 : masUno(i.radioChaflanAbajo),
    rArriba: planoAguas ? (i.radioChaflanArriba ?? 0) * 10 : masUno(i.radioChaflanArriba),
    desfase: planoAguas ? ((i.demasiaLonaHecha ?? demasiaLonaHecha) / 2) * 10 : 0 } : null;
  return { tipo, r, aguas, rHombro, rCumbrera, chaflan };
}

/**
 * Esquinas del chaflán en una cabeza de ancho `w` y alto `h` (mm), con la cuenta de la web (geometry/chaflan.ts):
 * `pata` lo que baja por el lado y entra por arriba; los arcos, tangentes al lado, al chaflán y al techo.
 */
export function esquinasChaflan(f, w, h) {
  // Plano superior y aguas: el corte es el remolque exacto desplazado el terminado (medio cm) más el
  // centímetro del paño, con la misma pendiente y los radios del remolque crecidos lo mismo.
  const e = esquinaChaflan({ ancho: w, alto: h, chaflan: f.chaflan.cara,
    modoChaflan: f.chaflan.modoChaflan, anchoPlanoSuperior: f.chaflan.plano, aguas: f.chaflan.aguas,
    radioAbajo: f.chaflan.rAbajo, radioArriba: f.chaflan.rArriba,
    // Los radios marcados son los de la lona terminada: en el corte, + 1 cm como siempre.
    desfaseChaflan: f.chaflan.modoChaflan === 'plano-aguas' ? f.chaflan.desfase + 10 : 0, radiosEnDesfase: f.chaflan.desfase });
  if (!e) throw Error('Las medidas y radios del chaflán no caben en la cabeza de corte.');
  const cos = Math.cos(e.anguloPendiente), sen = Math.sin(e.anguloPendiente);
  const hombro = h - e.caida - e.tangenteAbajo;
  const abajo = { cx: e.radioAbajo, cy: hombro };
  const arriba = { cx: e.entrada + e.tangenteArriba, cy: h - e.radioArriba };
  const desde = [e.tangenteAbajo * cos, h - e.caida + e.tangenteAbajo * sen];
  const hasta = [e.entrada - e.tangenteArriba * cos, h - e.tangenteArriba * sen];
  const alto = (dx) => {
    if (e.radioAbajo > 0 && dx < desde[0]) return abajo.cy + Math.sqrt(Math.max(e.radioAbajo ** 2 - (dx - abajo.cx) ** 2, 0));
    if (dx < hasta[0]) return h - e.caida + dx * Math.tan(e.anguloPendiente);
    if (e.radioArriba > 0 && dx < arriba.cx) return arriba.cy + Math.sqrt(Math.max(e.radioArriba ** 2 - (dx - arriba.cx) ** 2, 0));
    return h;
  };
  return { ...e, hombro, abajo, arriba, desde, hasta, alto };
}

/**
 * Arquillado con aguas (TIPO 03), como lo dibuja la web (geometry/perfil.ts) y como sale en los cortes a mano
 * (AR2604412, AR2604501, AR2604602, AR2604390): la pendiente va del hombro virtual (el lado a h − aguas) al pico
 * del centro, con un arco tangente en cada hombro y, si hay radio, otro en la cumbrera. `dx` es la distancia
 * al lado más cercano; todo en mm sobre la base de la cabeza. Las aguas son las del terminado, como en el recto
 * (caidaCorteAguas): con las justas en el corte, el terminado perdía 1-2 mm de aguas y no casaba con el contorno.
 */
export function aguasArquilladas(f, w, h) {
  const aguas = caidaCorteAguas(f.aguas, w);
  const a = w / 2, theta = Math.atan2(aguas, a), lateral = h - aguas, tan = Math.tan(theta);
  const tanHombro = Math.tan((Math.PI / 2 - theta) / 2);
  const rh = Math.min(f.rHombro, lateral / tanHombro);
  const t = rh * tanHombro;                                   // del hombro virtual a cada tangencia
  const cyH = lateral - t;                                    // fin del lado recto y centro del arco del hombro
  const txH = t * Math.cos(theta), tyH = lateral + t * Math.sin(theta); // tangencia con la pendiente
  const rc = Math.min(f.rCumbrera, (a - txH) / Math.sin(theta || 1e-9));
  const cyC = h - rc / Math.cos(theta), txC = a - rc * Math.sin(theta); // centro y tangencia de la cumbrera
  const alto = (dx) => {
    if (rh > 0 && dx < txH) return cyH + Math.sqrt(Math.max(rh * rh - (rh - dx) ** 2, 0));
    if (rc > 0 && dx > txC) return cyC + Math.sqrt(Math.max(rc * rc - (a - dx) ** 2, 0));
    return lateral + dx * tan;
  };
  return { a, theta, lateral, rh, cyH, txH, tyH, rc, cyC, txC, alto };
}

// Correas (AR2504631, Iván 13/11/2026): la raya, justo por debajo de cada cinta, para saber dónde coserla. La
// lona hecha empieza después de la bastilla; en la oreja la raya va de 3 a 5 cm de su borde y en el contorno,
// para la hebilla, de 1 a 3 cm de la punta.
const bajoMm = (i) => {
  const { base, marca } = bajo(i);
  return { base: base * 10, borde: marca * 10 };
};
export const rayasCorreas = (altoOreja, base = BASE_NORMAL * 10) => alturasCorreas((altoOreja - base) / 10).map((a) => base + a * 10);

// Con aguas, recto o arquillado (AR2605769, Iván, 26/11/2026; como a mano en AR2505086): las aguas son las del terminado, 1 cm
// por dentro de cada lado del perfil de corte de ancho `w` (mm). El corte va paralelo, así que en su mitad
// baja algo más: aguas × w / (w − 2 cm). Antes bajaba `aguas` justas y el terminado se quedaba en 12,8 de 13.
export const caidaCorteAguas = (aguas, w) => (aguas * w) / (w - 20);

// Cabeza: perfil de ancho `w` (sin orejas) y alto `h`, con orejas de `oreja` mm a cada lado. `puentes`: las
// orejas son de los puentes de Hijos de Pedro López (sin ollaos, con sus marcas). `correas`: orejas sin ollaos y
// una raya bajo cada cinta.
// Ganchos corazón (plantilla de Hijos de Pedro López, «RECOGE CON GANCHOS CORAZÓN.dwg», 0210217 y 0214565; Iván,
// 30/11/2026): cualquier recogida que se llame así, también la propia de un cliente.
export const esGanchosCorazon = (nombre) => /GANCHOS CORAZ[OÓ]N/i.test(nombre ?? '');
// En el paño, la raya de la cinta (C.S.) a 7 cm por dentro de la lona hecha; los ganchos sobre ella, del primero al
// último a 5 cm de sus puntas, repartidos a unos 25 cm (25,85 en 0214565).
const CS_DESDE_HECHA = 70, GANCHO_A_PUNTA = 50, PASO_GANCHOS = 250;
// En el contorno, la raya de delante a 17 cm por dentro de la lona hecha (0210217); la de detrás, en el doblez de
// la bastilla de enfundar.
export const CS_CONTORNO_DELANTE = 170;
export function posicionesGanchos(desde, hasta) {
  const a = desde + GANCHO_A_PUNTA, b = hasta - GANCHO_A_PUNTA;
  if (b <= a) return [r1((desde + hasta) / 2)];
  const n = Math.max(2, Math.round((b - a) / PASO_GANCHOS) + 1);
  return Array.from({ length: n }, (_, k) => r1(a + ((b - a) * k) / (n - 1)));
}
// Los del contorno, a mitad de camino entre los del paño: el cordón va en zig-zag (17,7 y 43,5… en 0214565).
export const ganchosIntermedios = (ys) => ys.slice(1).map((y, k) => r1((ys[k] + y) / 2));

// `orejaDesde` (mm): el paño baja más que el remolque y lleva el recorte; abajo, solo el perfil, y la oreja
// empieza a esa altura, donde acaban los laterales (AR2605589; Iván, 09/12/2026).
function cabeza({ base, borde }, f, w, h, oreja, ollaos, hecha, ventana, cremallera = false, puentes = false, marcaDesdeHecha, correas = false, ganchos = false, sinOllaos = false, orejaDesde = 0) {
  const W = w + 2 * oreja, p = pieza(W, h);
  const ag = f.tipo === 'TIPO 03' ? aguasArquilladas(f, w, h) : null;
  const ch = f.tipo === 'TIPO 04' ? esquinasChaflan(f, w, h) : null;
  // Hasta dónde llega el lado recto: el arquillado y el arquillado con aguas, hasta donde empieza la curva; el
  // chaflán, hasta donde empieza (o su arco).
  const hombro = f.tipo === 'TIPO 05' ? h - f.r : ag ? ag.cyH : ch ? ch.hombro : f.tipo === 'TIPO 02' ? h - caidaCorteAguas(f.aguas, w) : h;
  // Alto de la oreja (Iván, 20/10/2026): en el recto, a 5 cm del borde de arriba; con hombro en curva, hasta
  // donde acaba la curva. Con aguas (sin curva), el hombro − 6 cm, como en los cortes a mano (AR2604843, AR2604959).
  // Con los puentes de HPL, en el recto, a 6 cm (AR2605103: 535 con un paño de 595).
  // El chaflán, como las aguas: con arco, hasta el arco; con la arista viva, el hombro − 6 cm.
  const curva = f.tipo === 'TIPO 05' || (ag && ag.rh > 0) || (ch && ch.radioAbajo > 0);
  // En el recto con aguas, la oreja sigue a `aguas` + 6 cm del pico (53,5 con 72,5 y 13 en AR2505086 a mano).
  const altoOreja = curva ? hombro : f.tipo === 'TIPO 02' ? h - f.aguas - 60 : ag || ch ? hombro - 60 : h - (puentes ? 60 : 50);
  const x0 = oreja, x1 = oreja + w;
  const y0 = oreja && orejaDesde > 0 && orejaDesde < altoOreja ? orejaDesde : 0;
  if (y0) seg(p, x0, 0, x1, 0);
  else seg(p, 0, 0, W, 0);
  // Lados: oreja (si hay) y lado del perfil hasta el hombro; con recorte, el perfil abajo y el escalón a la oreja.
  for (const [borde, perfil] of [[W, x1], [0, x0]]) {
    if (oreja) {
      if (y0) { seg(p, perfil, 0, perfil, y0); seg(p, perfil, y0, borde, y0); }
      seg(p, borde, y0, borde, altoOreja); seg(p, borde, altoOreja, perfil, altoOreja); seg(p, perfil, altoOreja, perfil, hombro);
    } else seg(p, perfil, 0, perfil, hombro);
  }
  if (f.tipo === 'TIPO 01') seg(p, x0, h, x1, h);
  if (f.tipo === 'TIPO 02') { seg(p, x0, hombro, x0 + w / 2, h); seg(p, x0 + w / 2, h, x1, hombro); }
  if (f.tipo === 'TIPO 05') {
    seg(p, x0 + f.r, h, x1 - f.r, h);
    p.arcos.push({ x: x1 - f.r, y: h - f.r, r: f.r, desde: 0, hasta: 90 }, { x: x0 + f.r, y: h - f.r, r: f.r, desde: 90, hasta: 180 });
  }
  if (ch) {
    // Chaflán recto en cada hombro, con su arco contra el lado y contra el techo si lleva radio; el derecho, reflejado.
    const grados = ch.anguloPendiente * 180 / Math.PI;
    for (const [lado, m, abajo, arriba] of [[x0, 1, [90 + grados, 180], [90, 90 + grados]], [x1, -1, [0, 90 - grados], [90 - grados, 90]]]) {
      seg(p, lado + m * ch.desde[0], ch.desde[1], lado + m * ch.hasta[0], ch.hasta[1]);
      if (ch.radioAbajo > 0) p.arcos.push({ x: lado + m * ch.abajo.cx, y: ch.abajo.cy, r: ch.radioAbajo, desde: abajo[0], hasta: abajo[1] });
      if (ch.radioArriba > 0) p.arcos.push({ x: lado + m * ch.arriba.cx, y: ch.arriba.cy, r: ch.radioArriba, desde: arriba[0], hasta: arriba[1] });
    }
    seg(p, x0 + ch.arriba.cx, h, x1 - ch.arriba.cx, h);
  }
  if (ag) {
    // Pendientes de la tangencia del hombro a la de la cumbrera (o al pico); arcos en hombros y cumbrera.
    const grados = (ag.theta * 180) / Math.PI;
    const [cx, cy] = ag.rc > 0 ? [ag.txC, ag.alto(ag.txC)] : [ag.a, h];
    seg(p, x0 + ag.txH, ag.tyH, x0 + cx, cy);
    seg(p, x1 - cx, cy, x1 - ag.txH, ag.tyH);
    if (ag.rh > 0) p.arcos.push({ x: x0 + ag.rh, y: ag.cyH, r: ag.rh, desde: 90 + grados, hasta: 180 }, { x: x1 - ag.rh, y: ag.cyH, r: ag.rh, desde: 0, hasta: 90 - grados });
    if (ag.rc > 0) p.arcos.push({ x: x0 + ag.a, y: ag.cyC, r: ag.rc, desde: 90 - grados, hasta: 90 + grados });
  }
  // Ollaos sobre la lona hecha, centrada en el perfil; en las orejas, dos más (si el remolque lleva ollaos).
  const off = x0 + (w - hecha * 10) / 2;
  for (const pos of ollaos) p.ollaos.push([off + pos * 10, borde]);
  if (oreja && !puentes && !correas && !ganchos && !sinOllaos) for (const d of [45, 115]) if (d < oreja) p.ollaos.push([d, y0 + borde], [W - d, y0 + borde]);
  if (oreja && ganchos) {
    // Ganchos corazón: la oreja, sin ollaos; la raya C.S. de la lona hecha hasta lo alto de
    // la oreja, entera en el plano (`p.ganchosCs`) y en el corte sus dos puntas, como la cremallera.
    const xs = [off + CS_DESDE_HECHA, off + hecha * 10 - CS_DESDE_HECHA];
    p.ganchosCs = xs.map((x) => [x, base, x, altoOreja]);
    p.ganchos = posicionesGanchos(base, altoOreja);
    for (const x of xs) { marca(p, x, base, x, base + 25); marca(p, x, altoOreja - 25, x, altoOreja); }
  }
  if (oreja && correas) {
    // En el plano se dibuja cada cinta entera (`p.correas`: la altura de su borde de abajo).
    p.correas = rayasCorreas(altoOreja, base);
    for (const y of p.correas) { marca(p, 30, y, 50, y); marca(p, W - 30, y, W - 50, y); }
  }
  // Puentes de HPL: las orejas sin ollaos y, a 1 cm por dentro de cada lado del perfil, una marca de 2 cm
  // desde el terminado de abajo y otra bajo el alto de la oreja (AR2605078).
  // NORTE: 10 cm hacia dentro desde la hecha (Iván, 02/11/2026; seis DXF contrastados).
  // La recogida propia lo indica; sin ese dato se conserva el corte histórico de HPL.
  const distanciaMarca = marcaDesdeHecha == null ? 10 : (w - hecha * 10) / 2 + marcaDesdeHecha * 10;
  if (oreja && puentes) for (const x of [x0 + distanciaMarca, x1 - distanciaMarca]) { marca(p, x, base, x, base + 20); marca(p, x, altoOreja - 20, x, altoOreja); }
  // Lo que tiene encima cada punto del perfil: el borde de arriba, la pendiente de las aguas o la curva del arquillado.
  const encima = (x) => {
    if (ag) return ag.alto(Math.max(Math.min(x - x0, x1 - x), 0));
    if (ch) return ch.alto(Math.max(Math.min(x - x0, x1 - x), 0));
    if (f.tipo === 'TIPO 02') return hombro + (h - hombro) * (1 - Math.abs(x - (x0 + w / 2)) / (w / 2));
    if (f.tipo === 'TIPO 05') {
      const dx = Math.max(x0 + f.r - x, x - (x1 - f.r), 0);
      return dx > 0 ? h - f.r + Math.sqrt(Math.max(f.r * f.r - dx * dx, 0)) : h;
    }
    return h;
  };
  // Marca del centro arriba, desde la línea rosa: 1 cm por debajo del corte de verdad, que con radio en la cumbrera
  // queda más abajo que el pico teórico (Iván, 28/12/2026).
  const cima = encima(x0 + w / 2);
  marca(p, x0 + w / 2, cima - 10, x0 + w / 2, cima - 25);
  // La pieza ocupa en el rollo hasta su pico de verdad: por el teórico quedaba un hueco (2,4 mm en AR2605192) hasta la raya
  // de la pieza de al lado (Iván, 29/12/2026). A la décima, como las rayas que comparten dos piezas.
  if (ag) p.h = Math.round(cima * 10) / 10;
  // Cabeza que recoge con cremallera (Iván, 20/10/2026; AR2604990, AR2603438): una raya a 5 cm de cada lado
  // del perfil, desde el terminado de abajo hasta 4,5 cm por debajo de lo que tiene encima. En el plano va
  // entera (`p.cremallera`); en el corte se recorta: el arranque de abajo y una T arriba.
  if (cremallera) {
    p.cremallera = [];
    for (const x of [x0 + 50, x1 - 50]) {
      const arriba = encima(x) - 45;
      p.cremallera.push([x, base, x, arriba]);
      marca(p, x, base, x, base + 25);
      marca(p, x, arriba - 25, x, arriba);
      marca(p, x - 10, arriba, x + 10, arriba);
    }
  }
  if (ventana) {
    // Las esquinas de arriba de la ventana, a 5 cm en vertical del remolque terminado, que va 1 cm por dentro del
    // corte de arriba: a 6 del corte (Iván, 28/10/2026; antes, 4 del corte).
    const [va, vh] = ventana, xa = x0 + (w - va) / 2;
    const arriba = Math.min(encima(xa), encima(xa + va)) - VENTANA_AL_TERMINADO - TERMINADO_ARRIBA;
    p.rot.push(...perimetro([[xa, arriba - vh], [xa + va, arriba - vh], [xa + va, arriba], [xa, arriba]]));
  }
  return { p, altoOreja, hombro, orejaDesde: y0 };
}

// AR2502410: dos arranques de 20 mm en el pie, dos en el dintel mirando
// hacia el hueco y dos travesaños de 20 mm centrados en las jambas.
function marcarPuerta(pieza, puerta, punto, ladoEmpate) {
  if (!puerta) return;
  const { inicio, fin, alto, distancia, desde, cierre } = puerta;
  const u0 = inicio * 10, u1 = fin * 10, h = alto * 10;
  const hueco = [punto(u0, 0), punto(u0, h), punto(u1, h), punto(u1, 0)];
  const marcas = [];
  const raya = (u, v, uu, vv) => marcas.push([...punto(u, v), ...punto(uu, vv)]);
  for (const u of [u0, u1]) {
    // Santaballa AR2602777: para coser las solapas, se marcan las jambas
    // enteras y su remate, como en la cremallera lateral de Yagüe.
    if (cierre === 'velcro' || cierre === 'cremallera6' || cierre === 'cremallera9') raya(u, 0, u, h);
    else {
      raya(u, 0, u, 20);
      raya(u, h, u, h - 20);
    }
    raya(u - 10, h, u + 10, h);
  }
  const jamba = desde === 'delante' ? u0 : u1;
  pieza.puerta = {
    ...puerta, marcas, ladoEmpate, hueco,
    esquina: punto(jamba + (desde === 'delante' ? -1 : 1) * distancia * 10, 0),
  };
}

// Contorno: u a lo largo de la lona (de delante a detrás), v a lo largo del contorno. Con el remolque distinto
// detrás va en trapecio: delante mide `alto` y detrás `altoAtras`, con los lados inclinados por igual y una
// holgura a cada lado. `rebajeLado` (puentes de HPL): detrás, el techo queda REBAJE_PUENTES más corto que los
// lados, que miden `rebajeLado` desde cada borde. `p.geo` guarda la forma para el plano.
// `marcasHombro` y `marcasAtras`: la altura de las marcas del hombro de la punta de delante y de la de detrás (la
// oreja de cada cabeza), o `null` si esa cabeza no cierra con orejas (solo la marca del centro).
// `hebillas`: delante y detrás, la altura (mm desde cada borde del contorno) de la raya de cada hebilla, si esa
// cabeza recoge con correas.
function contorno(el, marcasHombro, rebajeLado = 0, marcasAtras = marcasHombro, hebillas = {}, ganchos = {}) {
  const r = el.result, i = el.input;
  const { base, borde } = bajoMm(i);
  const A = r.panoContorno.ancho * 10, B = r.panoContorno.alto * 10, Bt = (r.panoContorno.altoAtras ?? r.panoContorno.alto) * 10;
  const m = Bt !== B ? HOLGURA_TRAPECIO : 0, H = Math.max(B, Bt) + 2 * m, p = pieza(A, H);
  // Bordes de abajo y de arriba a lo largo de la lona.
  const yb = (u) => (H - B - ((Bt - B) * u) / A) / 2, yt = (u) => H - yb(u);
  const reb = rebajeLado ? rebajePuentes(el) : 0;
  seg(p, 0, yb(0), A, yb(A)); seg(p, A, yt(A), 0, yt(0)); seg(p, 0, yt(0), 0, yb(0));
  if (reb) {
    const y1 = yb(A) + rebajeLado, y2 = yt(A) - rebajeLado;
    seg(p, A, yb(A), A, y1); seg(p, A, y1, A - reb, y1); seg(p, A - reb, y1, A - reb, y2); seg(p, A - reb, y2, A, y2); seg(p, A, y2, A, yt(A));
  } else seg(p, A, yb(A), A, yt(A));
  const lat = i.modoOllaos === 'REPARTIDOS' ? completas(r.ollaos.largo, r.reparto.laterales) : r.reparto.laterales;
  // Laterales de atrás a delante; atrás en u = A (junto a las cabezas en el corte). La lona hecha, centrada; con
  // el rebaje, acaba 1 cm antes que el techo y empieza 3,5 cm detrás de la punta de delante (AR2604800, AR2605078).
  const uAtras = reb ? A - reb - 10 : A - (A - r.lonaHecha.largo * 10) / 2, uDelante = uAtras - r.lonaHecha.largo * 10;
  p.geo = { A, B, Bt, H, yb, yt, reb, rebajeLado, uAtras, uDelante };
  const esDerecho = r.puertaLateral?.lado === 'derecho';
  marcarPuerta(p, r.puertaLateral, (s, h) => {
    const u = uDelante + s;
    return [u, esDerecho ? yb(u) + base + h : yt(u) - base - h];
  }, esDerecho ? 0 : 1);
  for (const pos of lat) { const u = uAtras - pos * 10; p.ollaos.push([u, yb(u) + borde], [u, yt(u) - borde]); }
  // Hebillas de las correas: en cada punta que recoja con correas, una raya de 1 a 3 cm de la punta en los dos
  // laterales, a la altura de la cinta del paño (AR2504631: 18,5 y 56 cm del borde).
  p.hebillas = [];
  for (const [alturas, u, de] of [[hebillas.delante, 10, 30], [hebillas.atras, A - 10, A - 30]]) {
    for (const v of alturas ?? []) {
      marca(p, u, yb(u) + v, de, yb(de) + v); marca(p, u, yt(u) - v, de, yt(de) - v);
      p.hebillas.push([u === 10 ? 0 : A, v]);
    }
  }
  // Ganchos corazón: en cada punta que recoge con ellos, una raya en los dos laterales, de la lona hecha
  // a lo alto de la oreja de su paño, con los ganchos a mitad de camino entre los del paño. Detrás va en el
  // doblez de la bastilla; delante, a 17 cm por dentro de la lona hecha (0210217). En el corte, sus dos puntas.
  p.ganchosCs = [];
  for (const [g, u] of [[ganchos.delante, uDelante + CS_CONTORNO_DELANTE], [ganchos.atras, A - DOBLEZ_BASTILLA]]) {
    if (!g) continue;
    for (const [y0, s] of [[yb(u), 1], [yt(u), -1]]) {
      p.ganchosCs.push({ u, desde: y0 + s * base, hasta: y0 + s * g.alto, ganchos: g.ys.map((y) => y0 + s * y) });
      // Detrás con bastilla, el arranque ya lo marca el doblez.
      if (!(g === ganchos.atras && i.bastillaEnfundar)) marca(p, u, y0 + s * base, u, y0 + s * (base + 25));
      marca(p, u, y0 + s * (g.alto - 25), u, y0 + s * g.alto);
    }
  }
  const centro = H / 2;
  if (i.bastillaEnfundar) {
    // Bastilla de enfundar (PAMILAKAN; Iván, 20/10/2026, y sus cortes a mano AR2604990, AR2603438…): delante y
    // detrás se dobla a 10 cm de la punta. En el corte se marcan los dos extremos del doblez junto a los
    // bordes (2,5 cm desde el terminado) y el centro a 6–7,5 cm de la punta; sin marcas de hombro.
    for (const u of [DOBLEZ_BASTILLA, A - DOBLEZ_BASTILLA]) { marca(p, u, yb(u) + base, u, yb(u) + base + 25); marca(p, u, yt(u) - base, u, yt(u) - base - 25); }
    marca(p, 60, centro, 75, centro); marca(p, A - 60, centro, A - 75, centro);
    return p;
  }
  if (reb) {
    // Puentes de HPL (AR2604800, AR2605078): delante, solo el centro; detrás, el centro en el techo y, a 20 cm
    // de la punta de los lados, una raya junto a cada borde y otra junto a cada lado del rebaje.
    marca(p, 10, centro, 25, centro); marca(p, A - reb - 10, centro, A - reb - 25, centro);
    const u = A - 200, y1 = yb(A) + rebajeLado, y2 = yt(A) - rebajeLado;
    marca(p, u, yb(u) + base, u, yb(u) + base + 20); marca(p, u, y1 - 20, u, y1); marca(p, u, y2, u, y2 + 20); marca(p, u, yt(u) - base - 20, u, yt(u) - base);
    return p;
  }
  // En cada punta, el centro y, si esa cabeza cierra con orejas, los dos hombros (`null`: no cierra).
  for (const [u, de, mh] of [[10, 25, marcasHombro], [A - 10, A - 25, marcasAtras]]) {
    for (const v of mh == null ? [centro] : [centro, yb(u) + mh, yt(u) - mh]) marca(p, u, v, de, v);
  }
  return p;
}
export const DOBLEZ_BASTILLA = 100;

// Contorno que no cabe en el rollo por ningún lado (AR2605079): la pieza grande lleva el rollo entero a lo
// ancho (sus 2500 del largo, o 3000 en uno de 300, desde delante) y el resto del largo sale en una tira con 2 cm de empate, siempre
// arriba, en la parte de atrás del remolque (Iván, 20/10/2026). Como la tira es tan larga como el contorno,
// se empata también en el otro sentido: dos tiras de (contorno + 2 cm) / 2 («esa tira hacerla empatada en
// el otro sentido y meterlo ya en el corte»).
const EMPATE = 20;
// Uniones numeradas desde `n`: n, la pieza grande con la primera media tira; n + 1, con la segunda; n + 2, las
// dos medias tiras entre sí. Las tres piezas van en el mismo sentido (x a lo ancho del contorno, v; y a lo largo
// de la lona, u, hacia atrás): para soldarlas basta con moverlas. Antes las tiras iban en espejo y, para soldarlas
// sin darles la vuelta, su b1 caía donde la grande tiene el b2 (Iván, AR2605192, 22/10/2026).
export function contornoConEmpate(c, n = 1, pre = '', rollo = ROLLO_NORMAL_MM) {
  if (enTrapecio(c)) return trapecioConEmpate(c, n, pre, false, rollo);
  const A = c.w, B = c.h; // u: a lo largo de la lona, delante en 0 y atrás en A; v: a lo ancho del contorno
  const s = A - rollo + EMPATE, mitad = (B + EMPATE) / 2, desde = A - s; // la tira va de u = desde a u = A
  const grande = pieza(B, rollo); // x = v (contorno), y = u (de 0 al ancho del rollo, desde delante)
  seg(grande, 0, 0, B, 0); seg(grande, B, 0, B, rollo); seg(grande, B, rollo, 0, rollo); seg(grande, 0, rollo, 0, 0);
  // Cada media tira: x = v (desde 0 la primera y desde (B − 2 cm) / 2 la segunda), y = u − desde.
  const tiras = [pieza(mitad, s), pieza(mitad, s)];
  const dv = [0, (B - EMPATE) / 2];
  const { reb = 0, rebajeLado: lado = 0 } = c.geo ?? {};
  for (const t of tiras) seg(t, 0, 0, mitad, 0);
  if (reb) {
    // El rebaje de los puentes: cada media tira lleva su lado entero y el techo se queda `reb` más corto.
    const [a, b] = tiras, y = s - reb;
    seg(a, mitad, 0, mitad, y); seg(a, mitad, y, lado, y); seg(a, lado, y, lado, s); seg(a, lado, s, 0, s); seg(a, 0, s, 0, 0);
    seg(b, mitad, 0, mitad, s); seg(b, mitad, s, mitad - lado, s); seg(b, mitad - lado, s, mitad - lado, y); seg(b, mitad - lado, y, 0, y); seg(b, 0, y, 0, 0);
  } else for (const t of tiras) { seg(t, mitad, 0, mitad, s); seg(t, mitad, s, 0, s); seg(t, 0, s, 0, 0); }
  for (const [u, v] of c.ollaos) {
    if (u <= rollo - 10) grande.ollaos.push([v, u]);
    else if (v < B / 2) tiras[0].ollaos.push([v, u - desde]);
    else tiras[1].ollaos.push([v - dv[1], u - desde]);
  }
  // Las marcas de atrás caen en las tiras; la del centro coincide con su unión y no hace falta.
  for (const [u1, v1, u2, v2] of c.rot) {
    if (u1 <= rollo) marca(grande, v1, u1, v2, u2);
    else if (v1 < B / 2) marca(tiras[0], v1, u1 - desde, v2, u2 - desde);
    else if (v1 > B / 2) marca(tiras[1], v1 - dv[1], u1 - desde, v2 - dv[1], u2 - desde);
  }
  repartirMarcasPuerta(c, grande, tiras[c.puerta?.ladoEmpate], desde, rollo, dv[c.puerta?.ladoEmpate]);
  // La grande se une a las tiras por arriba (y = ancho del rollo) y ellas a la grande por abajo (y = 0, que es u = desde);
  // las tiras, entre sí por su lado corto. Cada número, el mismo en las dos piezas: a 1 cm del borde (en medio de
  // los 2 cm de empate) y a 1 cm de la punta (Iván, 22/10/2026: «no a 4 cm, ponlas a 1 cm»).
  const m = EMPATE / 2, punta = 10;
  const u = (k) => `${pre}${n + k}`;
  numero(grande, punta, rollo - m, u(0)); numero(grande, B - punta, rollo - m, u(1));
  numero(tiras[0], punta, m, u(0)); numero(tiras[0], mitad - m, s / 2, u(2), 90);
  numero(tiras[1], mitad - punta, m, u(1)); numero(tiras[1], m, s / 2, u(2), 90);
  return { grande, tiras };
}

// La otra opción del contorno que no cabe (Iván, 22/10/2026: «un corte con la tira puesta en el corte y otro con la
// tira entera»): la tira de una pieza, tan larga como el contorno, unida a la grande por un solo empate con el mismo
// número en las dos puntas. Las dos piezas en el mismo sentido que en contornoConEmpate.
export function contornoConTiraEntera(c, n = 1, pre = '', rollo = ROLLO_NORMAL_MM) {
  if (enTrapecio(c)) return trapecioConEmpate(c, n, pre, true, rollo);
  const A = c.w, B = c.h;
  const s = A - rollo + EMPATE, desde = A - s;
  const grande = pieza(B, rollo);
  seg(grande, 0, 0, B, 0); seg(grande, B, 0, B, rollo); seg(grande, B, rollo, 0, rollo); seg(grande, 0, rollo, 0, 0);
  const tira = pieza(B, s); // x = v, y = u − desde
  const { reb = 0, rebajeLado: lado = 0 } = c.geo ?? {};
  seg(tira, 0, 0, B, 0); seg(tira, B, 0, B, s); seg(tira, 0, s, 0, 0);
  if (reb) { const y = s - reb; seg(tira, B, s, B - lado, s); seg(tira, B - lado, s, B - lado, y); seg(tira, B - lado, y, lado, y); seg(tira, lado, y, lado, s); seg(tira, lado, s, 0, s); }
  else seg(tira, B, s, 0, s);
  for (const [u, v] of c.ollaos) {
    if (u <= rollo - 10) grande.ollaos.push([v, u]);
    else tira.ollaos.push([v, u - desde]);
  }
  for (const [u1, v1, u2, v2] of c.rot) {
    if (u1 <= rollo) marca(grande, v1, u1, v2, u2);
    else marca(tira, v1, u1 - desde, v2, u2 - desde);
  }
  repartirMarcasPuerta(c, grande, tira, desde, rollo);
  const m = EMPATE / 2, punta = 10, union = `${pre}${n}`;
  numero(grande, punta, rollo - m, union); numero(grande, B - punta, rollo - m, union);
  numero(tira, punta, m, union); numero(tira, B - punta, m, union);
  return { grande, tira };
}

// Contorno en trapecio (remolque distinto detrás) que no cabe en el rollo por ningún lado (Iván, 23/11/2026,
// AR2605695: «¿cómo que no se puede hacer?»): las mismas piezas y uniones que el rectangular, pero recortando el
// trapecio, con sus lados inclinados (y el rebaje de los puentes, si lo lleva), por las rayas del empate.
const enTrapecio = (c) => c.geo && c.geo.B !== c.geo.Bt;

// Segmento [u1, v1, u2, v2] recortado al rectángulo u0..u1, v0..v1 (Liang-Barsky), o null si queda fuera.
function recortarSeg([x1, y1, x2, y2], u0, u1, v0, v1) {
  const dx = x2 - x1, dy = y2 - y1;
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, x1 - u0], [dx, u1 - x1], [-dy, y1 - v0], [dy, v1 - y1]]) {
    if (Math.abs(p) < 1e-9) { if (q < -1e-6) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; t0 = Math.max(t0, r); } else { if (r < t0) return null; t1 = Math.min(t1, r); }
  }
  if ((t1 - t0) * Math.hypot(dx, dy) < 0.01) return null;
  return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy];
}

// El paño grande conserva las marcas hasta su borde, el ancho del rollo. En la
// tira se continúa a partir de ese borde, por fuera de los 20 mm de unión.
function repartirMarcasPuerta(c, grande, tira, desde, rollo, dv = 0) {
  for (const l of c.puerta?.marcas ?? []) {
    const a = recortarSeg(l, 0, rollo, -Infinity, Infinity);
    if (a) marca(grande, a[1], a[0], a[3], a[2]);
    if (Math.max(l[0], l[2]) <= rollo) continue;
    const b = recortarSeg(l, rollo, c.w, -Infinity, Infinity);
    if (b) marca(tira, b[1] - dv, b[0] - desde, b[3] - dv, b[2] - desde);
  }
}

// Trozo del contorno entre u0..u1 y v0..v1, en las coordenadas de las piezas del empate (x = v − v0, y = u − u0),
// con los cortes nuevos `cierres` ([u1, v1, u2, v2] en coordenadas del contorno).
function trozoContorno(c, u0, u1, v0, v1, cierres) {
  const p = pieza(v1 - v0, u1 - u0);
  for (const l of [...c.lineas, ...cierres]) {
    const s = recortarSeg(l, u0, u1, v0, v1);
    if (s) seg(p, s[1] - v0, s[0] - u0, s[3] - v0, s[2] - u0);
  }
  return p;
}

function trapecioConEmpate(c, n, pre, entera, rollo) {
  const g = c.geo, A = c.w, H = c.h, s = A - rollo + EMPATE, desde = A - s, fin = A - (g.reb ?? 0);
  const m = EMPATE / 2, punta = 10, uu = rollo - m, u = (k) => `${pre}${n + k}`;
  const grande = trozoContorno(c, 0, rollo, 0, H, [[rollo, g.yb(rollo), rollo, g.yt(rollo)]]);
  numero(grande, g.yb(uu) + punta, uu, u(0)); numero(grande, g.yt(uu) - punta, uu, u(entera ? 0 : 1));
  if (entera) {
    const tira = trozoContorno(c, desde, A, 0, H, [[desde, g.yb(desde), desde, g.yt(desde)]]);
    for (const [pu, pv] of c.ollaos) (pu <= rollo - 10 ? grande : tira).ollaos.push(pu <= rollo - 10 ? [pv, pu] : [pv, pu - desde]);
    for (const [u1, v1, u2, v2] of c.rot) {
      if (u1 <= rollo) marca(grande, v1, u1, v2, u2); else marca(tira, v1, u1 - desde, v2, u2 - desde);
    }
    repartirMarcasPuerta(c, grande, tira, desde, rollo);
    numero(tira, g.yb(uu) + punta, uu - desde, u(0)); numero(tira, g.yt(uu) - punta, uu - desde, u(0));
    return { grande, tira };
  }
  // Empatada en dos a lo largo del centro: cada media tira, con 1 cm del empate pasado del centro.
  const mitad = H / 2 + m, dv = H / 2 - m;
  const tiras = [
    trozoContorno(c, desde, A, 0, mitad, [[desde, g.yb(desde), desde, mitad], [desde, mitad, fin, mitad]]),
    trozoContorno(c, desde, A, dv, H, [[desde, dv, desde, g.yt(desde)], [desde, dv, fin, dv]]),
  ];
  for (const [pu, pv] of c.ollaos) {
    if (pu <= rollo - 10) grande.ollaos.push([pv, pu]);
    else if (pv < H / 2) tiras[0].ollaos.push([pv, pu - desde]);
    else tiras[1].ollaos.push([pv - dv, pu - desde]);
  }
  for (const [u1, v1, u2, v2] of c.rot) {
    if (u1 <= rollo) marca(grande, v1, u1, v2, u2);
    else if (v1 < H / 2) marca(tiras[0], v1, u1 - desde, v2, u2 - desde);
    else if (v1 > H / 2) marca(tiras[1], v1 - dv, u1 - desde, v2 - dv, u2 - desde);
  }
  repartirMarcasPuerta(c, grande, tiras[c.puerta?.ladoEmpate], desde, rollo, c.puerta?.ladoEmpate ? dv : 0);
  numero(tiras[0], g.yb(uu) + punta, uu - desde, u(0)); numero(tiras[0], mitad - m, s / 2, u(2), 90);
  numero(tiras[1], g.yt(uu) - punta - dv, uu - desde, u(1)); numero(tiras[1], m, s / 2, u(2), 90);
  return { grande, tiras };
}

// Coloca una pieza: `giro` 0 (tal cual), -90 (la base pasa a la izquierda, como en AR2605120) o -180 (boca
// abajo: solo la pieza encajada en el rebaje de un contorno girado, Iván 02/11/2026, AR2605321).
function colocar(p, x, y, giro) {
  const media = giro === -180;
  const t = media ? (u, v) => [x + p.w - u, y + p.h - v] : giro ? (u, v) => [x + v, y + p.w - u] : (u, v) => [x + u, y + v];
  const grados = media ? 180 : giro ? 90 : 0;
  const lineas = p.lineas.map(([a, b, c, d]) => [...t(a, b), ...t(c, d)]);
  const rot = [...p.rot, ...(p.puerta?.marcas ?? [])].map(([a, b, c, d]) => [...t(a, b), ...t(c, d)]);
  const ollaos = p.ollaos.map(([a, b]) => t(a, b));
  const arcos = p.arcos.map((a) => { const [cx, cy] = t(a.x, a.y); return { x: cx, y: cy, r: a.r, desde: (a.desde - grados + 360) % 360, hasta: (a.hasta - grados + 360) % 360 || 360 }; });
  const numeros = (p.numeros ?? []).map(([a, b, n, g, tipo]) => {
    // El rótulo de esquina se ancla por su esquina de abajo a la izquierda; girada la pieza, esa esquina es otra.
    const [nx, ny] = tipo === 'esquina' && media ? t(a + 10, b + 10) : tipo === 'esquina' && giro ? t(a + 10, b) : t(a, b);
    return { capa: 'ROTULADOR', x: nx, y: ny, h: 10, valor: n, giro: (g + 360 - grados) % 360, centrado: tipo !== 'esquina', literal: tipo !== 'esquina' };
  });
  // Textos grandes en un sitio fijo de la pieza (la OF en el cuerpo del remolque de ganado).
  const textos = (p.textos ?? []).map((tx) => { const [x1, y1] = t(tx.x, tx.y); return { capa: 'texto', x: x1, y: y1, h: tx.h, valor: tx.valor, centrado: true, ...(grados ? { giro: 360 - grados } : {}) }; });
  const tumbada = giro && !media;
  return { lineas, rot, ollaos, arcos, numeros, textos, ancho: tumbada ? p.h : p.w, alto: tumbada ? p.w : p.h };
}

// Colocación (Iván, 20/10/2026: «se debe aprovechar el paño lo máximo posible»): todas las piezas de la lona
// (contornos, cabezas, tiras) por huecos libres (MaxRects) a lo largo del rollo, girándolas si caben, y se
// prueban muchas ordenaciones; gana la que gasta menos rollo. Cada pieza ocupa su rectángulo; las que se tocan
// comparten el corte. Las tapas de ventana entran después solo en huecos que no alarguen el corte.
function rng(semilla) {
  let a = semilla >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function partir(libres, r) {
  const out = [];
  for (const l of libres) {
    if (r.x >= l.x + l.w - 0.01 || r.x + r.w <= l.x + 0.01 || r.y >= l.y + l.h - 0.01 || r.y + r.h <= l.y + 0.01) { out.push(l); continue; }
    if (r.x > l.x) out.push({ x: l.x, y: l.y, w: r.x - l.x, h: l.h });
    if (r.x + r.w < l.x + l.w) out.push({ x: r.x + r.w, y: l.y, w: l.x + l.w - r.x - r.w, h: l.h });
    if (r.y > l.y) out.push({ x: l.x, y: l.y, w: l.w, h: r.y - l.y });
    if (r.y + r.h < l.y + l.h) out.push({ x: l.x, y: r.y + r.h, w: l.w, h: l.y + l.h - r.y - r.h });
  }
  const dentro = (a, b) => b.x <= a.x && b.y <= a.y && b.x + b.w >= a.x + a.w && b.y + b.h >= a.y + a.h;
  return out.filter((a, i) => a.w > 1 && a.h > 1 && !out.some((b, j) => j !== i && dentro(a, b) && (!dentro(b, a) || j < i)));
}

// `giros[k]`: 0 o -90 para obligar esa orientación a la pieza k (si cabe), o null para elegir la mejor.
function maxrects(piezas, orden, giros, rollo) {
  let libres = [{ x: 0, y: 0, w: 1e9, h: rollo }];
  const sitios = new Array(piezas.length);
  for (const k of orden) {
    const p = piezas[k];
    let mejor = null;
    const cabe = (g) => (g ? p.w : p.h) <= rollo + 0.01;
    const permitidos = p.girosPermitidos ?? [0, -90];
    const opciones = giros[k] != null && permitidos.includes(giros[k]) && cabe(giros[k]) ? [giros[k]] : permitidos;
    for (const giro of opciones) {
      const w = giro ? p.h : p.w, h = giro ? p.w : p.h;
      if (h > rollo + 0.01) continue;
      for (const l of libres) {
        if (w > l.w + 0.01 || h > l.h + 0.01) continue;
        const derecha = l.x + w;
        if (!mejor || derecha < mejor.derecha - 0.01 || (Math.abs(derecha - mejor.derecha) <= 0.01 && l.y < mejor.y)) mejor = { x: l.x, y: l.y, w, h, giro, derecha };
      }
    }
    if (!mejor) return null;
    sitios[k] = mejor;
    libres = partir(libres, mejor);
  }
  return { sitios, largo: Math.max(...sitios.map((s) => s.x + s.w)), libres };
}

export function colocarTodo(piezas, intentos = 400, probarRebajes = true, rollo = ROLLO_NORMAL_MM) {
  const idx = piezas.map((_, k) => k);
  const area = (k) => piezas[k].w * piezas[k].h;
  const mayor = (k) => Math.max(piezas[k].w, piezas[k].h), menor = (k) => Math.min(piezas[k].w, piezas[k].h);
  const base = [[...idx].sort((a, b) => area(b) - area(a)), [...idx].sort((a, b) => mayor(b) - mayor(a)), [...idx].sort((a, b) => menor(b) - menor(a))];
  // Cada intento: una ordenación y unas orientaciones (todas libres, todas de pie, todas tumbadas o al azar).
  const intentosAProbar = [];
  for (const o of base) for (const g of [null, 0, -90]) intentosAProbar.push([o, piezas.map(() => g)]);
  const azar = rng(20261020);
  for (let i = 0; i < intentos; i++) {
    const o = [...base[i % base.length]];
    for (let j = o.length - 1; j > 0; j--) if (azar() < 0.35) { const k = Math.floor(azar() * (j + 1)); [o[j], o[k]] = [o[k], o[j]]; }
    const giros = piezas.map(() => { const a = azar(); return a < 0.4 ? null : a < 0.7 ? 0 : -90; });
    intentosAProbar.push([o, giros]);
  }
  let mejor = null;
  for (const [o, giros] of intentosAProbar) {
    const r = maxrects(piezas, o, giros, rollo);
    if (r && (!mejor || r.largo < mejor.largo - 0.01)) mejor = r;
  }
  if (!mejor) return null;
  // Encima, el colocador «Tetris» de puertas y toldos (Iván, 23/10/2026: «el tetris hay que aplicarlo a todo»): parte
  // de la mejor colocación por huecos y solo la cambia si gasta menos largo o deja menos ancho ocupado.
  const busqueda = piezas.map((p, k) => ({ id: String(k), formas: (p.girosPermitidos ?? [0, -90]).map(giro => ({ w: giro ? p.h : p.w, h: giro ? p.w : p.h, girada: giro !== 0 }))
    .filter((f) => f.h <= rollo + 0.01) }));
  const inicial = mejor.sitios.map((s, k) => ({ id: String(k), x: s.x, y: s.y, w: s.w, h: s.h, girada: s.giro !== 0 }));
  const sitios = new Array(piezas.length);
  for (const r of buscarColocacion(busqueda, rollo, inicial, { restantes: PRESUPUESTO_TETRIS })) {
    sitios[Number(r.id)] = { x: r.x, y: r.y, w: r.w, h: r.h, giro: r.girada ? -90 : 0, derecha: r.x + r.w };
  }
  const libres = sitios.reduce((l, s) => partir(l, s), [{ x: 0, y: 0, w: 1e9, h: rollo }]);
  const rectangular = { sitios, largo: Math.max(...sitios.map((s) => s.x + s.w)), libres };
  return probarRebajes ? colocarEnRebajes(piezas, rectangular, intentos, rollo) : rectangular;
}

// El Tetris común coloca rectángulos. Para aprovechar el hueco de los puentes se le ofrece también
// el conjunto contorno + pieza encajada como una envolvente; después se recuperan sus dos posiciones.
// El fondo comparte la misma línea de corte y junto a las pestañas quedan al menos 10 mm, como en
// el contorno en trapecio. Solo se acepta un ahorro estricto: a igual largo se conserva el corte anterior.
function colocarEnRebajes(piezas, inicial, intentos, rollo) {
  let mejor = inicial;
  for (let c = 0; c < piezas.length; c++) {
    const contorno = piezas[c], g = contorno.geo;
    if (!g?.reb || g.B !== g.Bt || g.H !== contorno.h || g.A !== contorno.w
      || !(contorno.girosPermitidos ?? [0, -90]).includes(0)) continue;
    const hueco = contorno.h - 2 * (g.rebajeLado + HOLGURA_TRAPECIO);
    for (let k = 0; k < piezas.length; k++) {
      if (k === c || piezas[k].geo) continue;
      const p = piezas[k];
      for (const giro of p.girosPermitidos ?? [0, -90]) {
        const w = giro ? p.h : p.w, h = giro ? p.w : p.h;
        if (h > hueco + 0.01) continue;
        const x = contorno.w - g.reb, y = (contorno.h - h) / 2;
        // El conjunto también se puede girar entero (Iván, 02/11/2026, AR2605321: 239,7 en vez de 249,5), si el
        // contorno y la pieza admiten giro: la pieza sin girar pasa a -90 y la tumbada queda boca abajo (-180).
        const admite = (q, a) => (q.girosPermitidos ?? [0, -90]).includes(a);
        const rotable = admite(contorno, -90) && admite(p, -90);
        const grupo = { w: Math.max(contorno.w, x + w), h: contorno.h, girosPermitidos: rotable ? [0, -90] : [0] };
        if (Math.min(grupo.w, rotable ? grupo.h : Infinity) >= mejor.largo - 0.01) continue;
        const indices = piezas.map((_, i) => i).filter(i => i !== c && i !== k);
        const prueba = colocarTodo([grupo, ...indices.map(i => piezas[i])], intentos, false, rollo);
        if (!prueba || prueba.largo >= mejor.largo - 0.01) continue;
        const origen = prueba.sitios[0], sitios = new Array(piezas.length);
        if (origen.giro) {
          // Giro -90 de `colocar`: (u, v) → (X + v, Y + ancho − u). El contorno y la pieza giran con el conjunto.
          const X = origen.x, Y = origen.y, gw = grupo.w;
          sitios[c] = { x: X, y: Y + gw - contorno.w, w: contorno.h, h: contorno.w, giro: -90, derecha: X + contorno.h };
          sitios[k] = giro
            ? { x: X + y, y: Y + gw - x - p.h, w: p.w, h: p.h, giro: -180, derecha: X + y + p.w }
            : { x: X + y, y: Y + gw - x - p.w, w: p.h, h: p.w, giro: -90, derecha: X + y + p.h };
        } else {
          sitios[c] = { x: origen.x, y: origen.y, w: contorno.w, h: contorno.h, giro: 0, derecha: origen.x + contorno.w };
          sitios[k] = { x: origen.x + x, y: origen.y + y, w, h, giro, derecha: origen.x + x + w };
        }
        indices.forEach((i, n) => { sitios[i] = prueba.sitios[n + 1]; });
        // Los huecos libres conservan reservada toda la envolvente: las tapas nunca pisan el conjunto.
        mejor = { sitios, largo: prueba.largo, libres: prueba.libres };
      }
    }
  }
  return mejor;
}

// `letras`: Map elemento → letra de cada unidad (solo si el corte lleva más de un remolque). `extras`: otras
// piezas de la misma lona para colocarlas a la vez por huecos (los baquetones, baqueton.js piezasBaqueton).
// `marcar`: si el nombre de cada pieza va también en rotulador (ver rotular). `tira`: con un contorno que no cabe
// en el rollo, la tira de atrás «empatada» en dos (la opción 1), «entera» (la opción 2, en un hueco o aparte; Iván,
// 22/10/2026) o «dentro» (entera y colocada con las demás piezas, para ver si cabe sin alargar el corte). Devuelve
// también si algún contorno lleva tira (`conTira`) y las piezas que van aparte para cortar de restos (`apartes`).
export function cortarLonasAltas(elementos, x0 = 0, letras = null, extras = [], marcar = true, tira = 'empatada',
  rollo = rolloMm(elementos[0]?.input.material)) {
  const out = { lineas: [], rot: [], ollaos: [], arcos: [], textos: [], avisos: [], conTira: false, altoTira: 0, apartes: [], ocupadas: [] };
  const piezas = [], tapas = [], tirasEnteras = [];
  let union = 1; // número de la siguiente unión de empate (sin letras)
  for (const el of elementos) {
    const longitudinal = aguasLongitudinales(el.input);
    if (longitudinal && soportada(el)) throw Error(soportada(el));
    const i = el.input;
    const puerta = el.result.puertaLateral;
    const { d, t, ventana, marcasHombro, marcasAtras, rebajeLado, puentes, hebillas, ganchos } = cabezasLona(el);
    if (ventana) out.avisos.push(`${el.of}: ventana marcada con rotulador y su tapa de ${ventana[0] / 10 + 3} × ${ventana[1] / 10 + 3}; revisar la altura de la ventana.`);
    out.avisos.push(...notasPuertaCorte(el));
    if (puentes) out.avisos.push(`${el.of}: ${i.recogeAtras}: rebaje de ${rebajePuentes(el) / 10} cm detrás en el contorno y orejas sin ollaos; revisarlo.`);
    for (let u = 0; u < (i.cantidad || 1); u++) {
      const L = letras?.get(el)?.[u] ?? '';
      const soldado = longitudinal ? piezasContornoSoldado(el, L ? 1 : union, L.toLowerCase()) : null;
      if (soldado && !L) union += 2;
      const c = soldado ? structuredClone(soldado.techo) : contorno(el, marcasHombro, rebajeLado, marcasAtras, hebillas, ganchos);
      const conEmpate = c.h > rollo && c.w > rollo;
      if (conEmpate) { out.conTira = true; out.altoTira = Math.max(out.altoTira, c.w - rollo + EMPATE); }
      const entera = conEmpate && tira !== 'empatada' ? contornoConTiraEntera(c, L ? 1 : union, L.toLowerCase(), rollo) : null;
      const emp = conEmpate && !entera ? contornoConEmpate(c, L ? 1 : union, L.toLowerCase(), rollo) : null;
      if (emp && !L) union += 3;
      if (entera && !L) union += 1;
      const grande = rotular(entera ? entera.grande : emp ? emp.grande : c, L && `${L}1`, undefined, marcar);
      grande.contornoDe = el.of;
      piezas.push(grande, rotular(structuredClone(d.p), L && `${L}2`, undefined, marcar), rotular(structuredClone(t.p), L && `${L}3`, undefined, marcar));
      if (soldado) soldado.laterales.forEach((p, k) => piezas.push(rotular(structuredClone(p), L && `${L}${k + 4}`, undefined, marcar)));
      if (emp) {
        // Las medias tiras no tienen dobladillo: su nombre va en medio de su borde de empate, a 0,5 cm, dentro de los
        // 2 cm que tapa la soldadura y lejos de los números de unión de las puntas. Empatadas son una sola pieza: B4-1 y
        // B4-2, no B4 y B5, que liaban en el taller (Iván, 22/10/2026).
        const enEmpate = [emp.tiras[0].w / 2, 5];
        piezas.push(rotular(emp.tiras[0], L && `${L}4-1`, enEmpate, marcar), rotular(emp.tiras[1], L && `${L}4-2`, enEmpate, marcar));
        out.avisos.push(`${el.of}: el contorno no cabe en el rollo: empate de 2 cm a lo largo y tira de ${(c.w - rollo + EMPATE) / 10} cm empatada en dos.`);
      }
      if (entera) {
        const t = rotular(entera.tira, L && `${L}4`, [entera.tira.w / 2, 5], marcar);
        // «dentro»: la tira entera es una pieza más del corte, colocada con las demás.
        if (tira === 'dentro') piezas.push(t);
        else {
          t.deRestos = `TIRA ENTERA ${L ? `${L}4 ` : ''}${entera.tira.w / 10} × ${entera.tira.h / 10} CM`;
          tirasEnteras.push(t);
        }
        out.avisos.push(`${el.of}: el contorno no cabe en el rollo: empate de 2 cm a lo largo y tira entera de ${entera.tira.w / 10} × ${entera.tira.h / 10} cm.`);
      }
      // Tapa de la ventana: la ventana + 3 cm, una por ventana (Iván, 20/10/2026). Es la pieza siguiente (B4, o B5 si
      // hay tira empatada) y lleva «VENTANA» debajo de su nombre, o «VENT» si no cabe (Iván, 22/10/2026).
      const primeraTapa = soldado ? 6 : emp || entera ? 5 : 4;
      if (ventana) {
        const tapa = pieza(ventana[0] + 30, ventana[1] + 30);
        tapa.lineas = perimetro([[0, 0], [tapa.w, 0], [tapa.w, tapa.h], [0, tapa.h]]);
        const nombre = L && `${L}${primeraTapa}`;
        tapa.deRestos = `TAPA DE VENTANA ${ventana[0] / 10 + 3} × ${ventana[1] / 10 + 3}${L ? ` (${nombre})` : ''}`;
        tapa.subtitulo = anchoArial('VENTANA', 100) <= Math.min(tapa.w, tapa.h) * 0.9 ? 'VENTANA' : 'VENT';
        // Sin el nombre en rotulador: en la tapa no hace falta (Iván, 29/10/2026, AR2605291); en grande, sí.
        tapas.push(rotular(tapa, nombre, undefined, false));
      }
      if (puerta?.cierre === 'velcro') {
        tapas.push(...cortarSolapasPuerta(puerta, L, primeraTapa + Number(Boolean(ventana))));
      }
    }
  }
  piezas.push(...extras);
  let pack = colocarTodo(piezas, undefined, undefined, rollo);
  if (!pack) { out.avisos.push('Alguna pieza no cabe en el rollo: hacer esta lona a mano.'); return { ...out, largo: x0 }; }
  // Las tapas, colocadas con las demás piezas si así no se alarga el corte: el Tetris las encaja mejor que los
  // huecos que sobran después (AR2605132, Iván 23/10/2026).
  const conTapas = tapas.length ? colocarTodo([...piezas, ...tapas], undefined, undefined, rollo) : null;
  const sitiosTapas = conTapas && conTapas.largo <= pack.largo + 0.01 ? conTapas.sitios.slice(piezas.length) : null;
  if (sitiosTapas) pack = { ...conTapas, sitios: conTapas.sitios.slice(0, piezas.length) };
  // Tapas: solo en huecos que no alarguen el corte; si no, se cortan de restos (AR2605023).
  let libres = pack.libres;
  const puestas = [], tapasAparte = [];
  tapas.forEach((tapa, n) => {
    if (sitiosTapas) { puestas.push([tapa, sitiosTapas[n]]); return; }
    let sitio = null;
    for (const giro of [0, -90]) {
      const w = giro ? tapa.h : tapa.w, h = giro ? tapa.w : tapa.h;
      const l = libres.find((q) => w <= q.w + 0.01 && h <= q.h + 0.01 && q.x + w <= pack.largo + 0.01);
      if (l && !sitio) sitio = { x: l.x, y: l.y, w, h, giro };
    }
    if (sitio) { libres = partir(libres, sitio); puestas.push([tapa, sitio]); return; }
    // Si no, dibujada aparte como la tira entera, para cortarla (Iván, 29/10/2026: «no vale solo poner las medidas»).
    tapasAparte.push(tapa);
  });
  // La tira entera (y la tapa que no cabe): en un hueco que no alargue el corte o, si no cabe, aparte a la derecha
  // para cortar de restos, con sus medidas (como el trozo separado de toldos). Las tiras de varios remolques, apiladas
  // sin hueco en un solo resto (Iván, 30/12/2026, AR2606153), mientras quepan a lo ancho del rollo.
  const apiladas = [], tapasSueltas = [];
  let xAparte = pack.largo + 1500;
  for (const t of [...tirasEnteras, ...tapasAparte]) {
    let sitio = null;
    for (const giro of [0, -90]) {
      const w = giro ? t.h : t.w, h = giro ? t.w : t.h;
      const l = h <= rollo && libres.find((q) => w <= q.w + 0.01 && h <= q.h + 0.01 && q.x + w <= pack.largo + 0.01);
      if (l && !sitio) sitio = { x: l.x, y: l.y, w, h, giro };
    }
    if (sitio) { libres = partir(libres, sitio); puestas.push([t, sitio]); continue; }
    if (tirasEnteras.includes(t)) {
      const pila = apiladas.find((r) => r.h + t.h <= rollo + 0.01);
      if (pila) { pila.tiras.push(t); pila.h += t.h; } else apiladas.push({ tiras: [t], h: t.h });
    } else tapasSueltas.push(t);
  }
  const aparte = (w, h, nombre, tapa) => {
    out.apartes.push({ x: x0 + xAparte, y: 0, w, h, nombre, ...(tapa ? { tapa: true } : {}) });
    out.textos.push(
      { capa: 'texto', x: x0 + xAparte + w / 2, y: Math.max(h, 600) + 500, h: 150, valor: 'CORTAR DE RESTOS', centrado: true },
      { capa: 'texto', x: x0 + xAparte + w / 2, y: Math.max(h, 600) + 300, h: 100, valor: 'SI NO HAY RESTO, CORTAR DEL ROLLO', centrado: true },
      { capa: 'texto', x: x0 + xAparte + w / 2, y: Math.max(h, 600) + 120, h: 80, valor: nombre, centrado: true },
    );
    out.avisos.push(`${nombre}: no cabe sin alargar el corte; va aparte para cortar de restos.`);
    xAparte += w + 1500;
  };
  for (const { tiras, h } of apiladas) {
    // La más larga abajo. Los nombres grandes, repartidos a lo largo: en el centro se pisarían unos a otros.
    tiras.sort((a, b) => b.w - a.w);
    let y = 0;
    tiras.forEach((t, k) => {
      puestas.push([t, { x: xAparte, y, w: t.w, h: t.h, giro: 0, nombreEn: (k + 1) / (tiras.length + 1) }]);
      y += t.h;
    });
    aparte(tiras[0].w, h, tiras.length === 1 ? tiras[0].deRestos
      : `TIRAS ENTERAS ${tiras.map((t) => t.etiqueta).join(' + ')} ${tiras[0].w / 10} × ${r1(h / 10)} CM`);
  }
  for (const t of tapasSueltas) {
    const giro = t.w > rollo ? 0 : -90, w = giro ? t.h : t.w, h = giro ? t.w : t.h;
    puestas.push([t, { x: xAparte, y: 0, w, h, giro }]);
    aparte(w, h, t.deRestos, true);
  }
  for (const [p, sitio] of [...piezas.map((p, k) => [p, pack.sitios[k]]), ...puestas]) {
    // Reserva la envolvente completa, también de los juegos de ganado y de las piezas encajadas en rebajes.
    // Las tapas y tiras de restos quedan fuera del largo consumido y no dan sitio para sacos de stock.
    if (sitio.x + sitio.w <= pack.largo + 0.01) out.ocupadas.push({ x: x0 + sitio.x, y: sitio.y, ancho: sitio.w, hueco: sitio.h });
    const pc = colocar(p, x0 + sitio.x, sitio.y, sitio.giro);
    for (const k of ['lineas', 'rot', 'ollaos', 'arcos']) out[k].push(...pc[k]);
    out.textos.push(...pc.numeros, ...pc.textos);
    // En grande en el centro: el rótulo de la pieza (si hay varios remolques) y, en el contorno, la OF.
    const grandes = [p.etiqueta, p.subtitulo, p.contornoDe].filter(Boolean);
    grandes.forEach((v, n) => out.textos.push({ capa: 'texto', x: x0 + sitio.x + pc.ancho * (sitio.nombreEn ?? 0.5), y: sitio.y + pc.alto / 2 + 90 * (grandes.length - 1) - 180 * n, h: 100, valor: v, centrado: true }));
    // Un aviso para el taller debajo (los refuerzos de un baquetón), ajustado al ancho de la pieza.
    if (p.textoCentro) out.textos.push({ capa: 'texto', x: x0 + sitio.x + pc.ancho / 2, y: sitio.y + pc.alto / 2 - 300, h: Math.min(100, (pc.ancho - 200) / 20), valor: p.textoCentro, centrado: true });
  }
  return { ...out, largo: x0 + pack.largo };
}

// Delantero y trasero de una lona alta (en mm, sin colocar) y lo que necesita su contorno.
function cabezasLona(el) {
  const i = el.input, r = el.result, f = forma(i, el.paramsSnapshot?.demasiaLonaHecha);
  const hecha = r.lonaHecha, del = r.panoDelantero, tra = r.panoTrasero;
  const puentes = PUENTES_CON_CORTE.test(i.recogeAtras ?? '');
  // El perfil de cada cabeza: la lona hecha + 2 (el remolque + 3, lo que da la web sin recoger), con el ancho de
  // delante o el de detrás (más ancho detrás en Hijos de Pedro López: 1345 con 1330 delante en AR2605078). Lo que
  // el paño tenga de más son orejas, delante o detrás (goma, ganchos, velcro, puentes…).
  const anchoPerfil = (hecha.ancho + 2) * 10;
  const anchoPerfilTra = ((hecha.anchoAtras ?? hecha.ancho) + 2) * 10;
  const orejaDelante = Math.max((del.ancho * 10 - anchoPerfil) / 2, 0);
  const oreja = Math.max((tra.ancho * 10 - anchoPerfilTra) / 2, 0);
  const ollaosDel = i.modoOllaos === 'REPARTIDOS' ? completas(r.ollaos.ancho, r.reparto.delante) : r.reparto.delante;
  const ollaosAtr = i.modoOllaos === 'REPARTIDOS' ? completas(r.ollaos.anchoAtras ?? r.ollaos.ancho, r.reparto.atras) : r.reparto.atras;
  const ventana = i.ventana && i.ventanaAncho > 0 && i.ventanaAlto > 0 ? [i.ventanaAncho * 10, i.ventanaAlto * 10] : null;
  // «Sin ollaos» es en todo el remolque: tampoco los dos de cada oreja.
  const sinOllaos = i.modoOllaos === 'SIN OLLAOS';
  const correasDel = esCorreas(i.recogeDelante) && orejaDelante > 0, correasAtr = esCorreas(i.recogeAtras) && oreja > 0;
  const ganchosDel = esGanchosCorazon(i.recogeDelante) && orejaDelante > 0, ganchosAtr = esGanchosCorazon(i.recogeAtras) && oreja > 0;
  const bajaDelantera = recorteDelantero(i) * 10;
  // Se recupera el alto completo de delante: las dos cabezas pueden ir recortadas por separado.
  // Negativa si el trasero es más largo que el remolque (AR2605589: 17 cm más abajo; Iván, 09/12/2026): su oreja
  // cae en el contorno lo que el trasero baja de más, más arriba desde su borde.
  const bajaTrasera = i.traseraPorArriba ? (del.alto + bajaDelantera / 10 - tra.alto) * 10 : 0;
  // Trasero más largo que el remolque: hasta 20 cm, la oreja baja hasta abajo; con más, recorte y la oreja desde
  // donde acaban los laterales (Iván, 09/12/2026).
  const recorteOrejaAtras = Math.round(-bajaTrasera) > MAX_OREJA_HASTA_ABAJO ? -bajaTrasera : 0;
  const d = cabeza(bajoMm(i), f, anchoPerfil, del.alto * 10, orejaDelante, ollaosDel, hecha.ancho, ventana, /CREMALLERA/.test(i.recogeDelante ?? ''), false, undefined, correasDel, ganchosDel, sinOllaos);
  const t = cabeza(bajoMm(i), f, anchoPerfilTra, tra.alto * 10, oreja, ollaosAtr, hecha.anchoAtras ?? hecha.ancho, null, /CREMALLERA/.test(i.recogeAtras ?? ''), puentes && oreja > 0,
    puentes && oreja > 0 ? marcaOrejaPuentes(el.paramsSnapshot, i.recogeAtras) : undefined, correasAtr, ganchosAtr, sinOllaos, recorteOrejaAtras);
  // Marcas del hombro en cada punta del contorno, solo si esa cabeza cierra con orejas (Iván, 21/10/2026: «solo
  // se hacen si el paño cierra con oreja o similar»; si no, solo la del centro, como a mano en AR2605088 con
  // cremallera), a la altura de su oreja: delante la del delantero y detrás la del trasero (AR2605158: 81,5 con
  // la trasera 4 cm más corta, no 85,5). También en el recto (AR2605129).
  // Con la trasera a la línea por arriba el trasero acaba más arriba que el contorno, que llega hasta el fondo: su
  // oreja cae en el contorno lo que se queda corto más arriba (AR2605158: 81,5 + 4 = 85,5; Iván, 21/10/2026).
  const marcasHombro = orejaDelante > 0 ? d.altoOreja + bajaDelantera : null;
  const marcasAtras = oreja > 0 && t.altoOreja + bajaTrasera > 0 ? t.altoOreja + bajaTrasera : null;
  // Lados del rebaje de los puentes, desde cada borde del contorno: iguales que las orejas del trasero (Iván,
  // 21/10/2026; 535 y 535 en AR2605103). En AR2605078 y AR2604800 a mano no coincidieron y salieron mal.
  const rebajeLado = puentes ? t.altoOreja : 0;
  // Hebillas en el contorno, a la altura de las cintas de cada paño (con la trasera a la línea por arriba, lo que
  // el trasero se queda corto por abajo, como las marcas del hombro).
  const hebillas = { delante: d.p.correas?.map((y) => y + bajaDelantera) ?? null, atras: t.p.correas?.map((y) => y + bajaTrasera).filter((y) => y > 0) ?? null };
  // Ganchos corazón en el contorno: hasta lo alto de la oreja de cada paño y a mitad de camino entre sus ganchos.
  const enContorno = (p, baja) => (p.ganchos ? { alto: p.ganchosCs[0][3] + baja, ys: ganchosIntermedios(p.ganchos).map((y) => y + baja) } : null);
  const ganchos = { delante: enContorno(d.p, bajaDelantera), atras: enContorno(t.p, bajaTrasera) };
  return { f, d, t, oreja, orejaDelante, anchoPerfil, anchoPerfilTra, ventana, ollaosDel, ollaosAtr, marcasHombro, marcasAtras, bajaTrasera, bajaDelantera, rebajeLado, puentes, hebillas, ganchos };
}

// Las tres piezas de una lona alta (en mm, sin colocar) y sus datos, para el dibujo de confección del plano.
export function piezasLona(el) {
  const i = el.input, r = el.result;
  const { marcasHombro, marcasAtras, rebajeLado, ollaosDel, ollaosAtr, hebillas, ganchos, ...resto } = cabezasLona(el);
  const lat = i.modoOllaos === 'REPARTIDOS' ? completas(r.ollaos.largo, r.reparto.laterales) : r.reparto.laterales;
  const soldado = aguasLongitudinales(i) ? piezasContornoSoldado(el) : null;
  const c = soldado ? soldado.techo : contorno(el, marcasHombro, rebajeLado, marcasAtras, hebillas, ganchos);
  return { ...resto, c, ...(soldado ? { soldado } : {}), ollaos: { delante: ollaosDel, atras: ollaosAtr, laterales: lat }, marcasHombro, marcasAtras, rebajeLado };
}

// Dos laterales enteros y un techo. El techo monta encima; el límite del solape se rotula en los laterales.
function piezasContornoSoldado(el, n = 1, pre = '') {
  const { base, borde } = bajoMm(el.input);
  const g = el.result.contornoSoldado?.desarrollo;
  if (!g) throw Error('Faltan las medidas del contorno con soldaduras.');
  const poligono = (puntos, w, h) => {
    const p = pieza(w * 10, h * 10);
    puntos.forEach(([x, y], k) => {
      const [a, b] = puntos[(k + 1) % puntos.length];
      seg(p, x * 10, y * 10, a * 10, b * 10);
    });
    return p;
  };
  const techo = poligono(g.techo.corte, g.techo.largoCorte, g.techo.anchoCorte);
  const lateral = poligono(g.lateral.corte, g.lateral.anchoCorte, g.lateral.altoCorte);
  // Iván, 06/11/2026: el techo monta encima del lateral, para que el agua escurra por fuera de la unión. La raya
  // roja va en el lateral, a 2 cm de cada borde inclinado (hasta donde llega el techo), con 1,5 cm libres al
  // principio y al final; el techo no lleva raya.
  const [, , derecha, pico, izquierda] = g.lateral.corte.map(([x, y]) => [x * 10, y * 10]);
  for (const [a, b] of [[izquierda, pico], [pico, derecha]]) {
    const dx = b[0] - a[0], dy = b[1] - a[1], largo = Math.hypot(dx, dy), ux = dx / largo, uy = dy / largo;
    const nx = uy * g.solape * 10, ny = -ux * g.solape * 10;
    // Va por el derecho: no una raya entera, sino tres trozos de 2 cm (al principio, en el centro y al final),
    // como las marcas de los puentes (Iván, 06/11/2026).
    const en = (t) => [a[0] + nx + ux * t, a[1] + ny + uy * t];
    for (const t of [15, largo / 2 - 10, largo - 35]) marca(lateral, ...en(t), ...en(t + 20));
  }
  const r = el.result;
  const posiciones = el.input.modoOllaos === 'REPARTIDOS' ? completas(r.ollaos.largo, r.reparto.laterales) : r.reparto.laterales;
  for (const pos of posiciones) lateral.ollaos.push([(g.lateral.desdeDelante + r.lonaHecha.largo - pos) * 10, borde]);
  const laterales = [lateral, structuredClone(lateral)];
  const { marcasHombro, marcasAtras, hebillas } = cabezasLona(el);
  // Hebillas de las correas: en el lateral entero, de 1 a 3 cm de la punta que recoge con correas.
  for (const p of laterales) {
    for (const v of hebillas.delante ?? []) marca(p, 10, v, 30, v);
    for (const v of hebillas.atras ?? []) marca(p, p.w - 10, v, p.w - 30, v);
  }
  if (el.input.bastillaEnfundar) {
    marca(techo, 60, techo.h / 2, 75, techo.h / 2);
    marca(techo, techo.w - 60, techo.h / 2, techo.w - 75, techo.h / 2);
    for (const p of laterales) for (const x of [DOBLEZ_BASTILLA, p.w - DOBLEZ_BASTILLA]) marca(p, x, base, x, base + 25);
  } else {
    marca(techo, 10, techo.h / 2, 25, techo.h / 2);
    marca(techo, techo.w - 10, techo.h / 2, techo.w - 25, techo.h / 2);
    for (const p of laterales) {
      if (marcasHombro != null) marca(p, 10, marcasHombro, 25, marcasHombro);
      if (marcasAtras != null) marca(p, p.w - 10, marcasAtras, p.w - 25, marcasAtras);
    }
  }
  // Como en los empates habituales: números de 1 cm, repetidos en las dos piezas,
  // dentro del solape. En el lateral siguen la pendiente, sin partir el paño.
  const punta = 10, margen = g.solape * 10 / 2;
  laterales.forEach((p, k) => {
    const union = `${pre}${n + k}`, y = k ? techo.h - margen : margen;
    numero(techo, punta, y, union); numero(techo, techo.w - punta, y, union);
    const pico = g.lateral.corte[3].map(v => v * 10);
    for (const extremo of [g.lateral.corte[4], g.lateral.corte[2]]) {
      const [x0, y0] = extremo.map(v => v * 10);
      const dx = pico[0] - x0, dy = pico[1] - y0, largo = Math.hypot(dx, dy);
      const ux = dx / largo, uy = dy / largo, signo = Math.sign(dx);
      numero(p, x0 + punta * ux + margen * uy * signo, y0 + punta * uy - margen * ux * signo,
        union, Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI * signo);
    }
  });
  // El lateral del otro lado es el reflejo del primero: con recogidas distintas delante y detrás, su demasía
  // y sus ollaos van en el extremo contrario (revisión de Claude, 06/11/2026).
  const espejo = (p) => {
    const W = p.w, x = (v) => W - v;
    return { ...p,
      lineas: p.lineas.map(([a, b, c, d]) => [x(a), b, x(c), d]),
      rot: p.rot.map(([a, b, c, d]) => [x(a), b, x(c), d]),
      ollaos: p.ollaos.map(([a, ...resto]) => [x(a), ...resto]),
      numeros: p.numeros.map(([a, b, v, g = 0, ...resto]) => [x(a), b, v, -g, ...resto]),
      arcos: p.arcos };
  };
  laterales[1] = espejo(laterales[1]);
  const puerta = r.puertaLateral;
  const puertaDerecha = puerta?.lado === 'derecho';
  const panoPuerta = laterales[puertaDerecha ? 0 : 1];
  marcarPuerta(panoPuerta, puerta, (s, h) => {
    const u = g.lateral.desdeDelante * 10 + s;
    return [puertaDerecha ? u : panoPuerta.w - u, g.lateral.desdeAbajo * 10 + h];
  });
  return { techo, laterales };
}

export { R_OLLAO };

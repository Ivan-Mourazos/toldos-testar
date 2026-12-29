import { AJUSTES_POR_DEFECTO } from './despiece.js';
import { anchoArial } from './texto.js';
import { bordeOndulado, HOLGURA_ONDA_MM } from './bambalina.js';
import { dibujoPiezaEmbudo } from './embudo.js';
import { rayaAbajoDeResto } from './rayaRestos.js';
import { rotuloSaco } from './rotuloSaco.js';
import { unirRectas } from './unirRectas.js';

// La tira lleva B.N(2) en cada punta (tiraExtraLargoCm): las ondas, enteras, entre los dos. Si las bastillas de las
// puntas se han cambiado, la pieza trae las suyas en `margenOnda` (despiece.js).
/** Por debajo de este alto, los rótulos de un paño de toldo van en la franja que deja libre la raya de rotulador. */
const PANO_BAJO_MM = 700;
const MARGEN_ONDA = (AJUSTES_POR_DEFECTO.tiraExtraLargoCm / 2) * 10;

/** Líneas de corte (DISCO1), del rotulador y textos de las piezas ya colocadas. `deRestos`: el corte entero puede salir
 * de un resto (el cristal), así que la raya del orillo va, suelta (rayaRestos.js). */
export function dibujo(colocadas, anchoRolloMm, { of, tela, deRestos = false }) {
  const horizontales = []; const verticales = []; const oblicuas = [];
  const arcos = [], propios = [];
  for (const p of colocadas) {
    if (p.geometria) {
      const d = dibujoPiezaEmbudo(p);
      // Tampoco las piezas con contorno propio (cristal, embudos) llevan raya recta sobre el orillo (Iván, 16/12/2026).
      const enOrillo = (l) => !p.aparte && Math.abs(l.y1 - l.y2) < 0.01
        && (Math.abs(l.y1) < 0.01 || Math.abs(l.y1 - anchoRolloMm) < 0.01);
      // De restos, la de abajo va suelta, medio centímetro dentro de cada lado (rayaRestos.js).
      const abajo = (l) => p.aparte && p.y < 0.01 && Math.abs(l.y1) < 0.01 && Math.abs(l.y2) < 0.01;
      for (const l of d.lineas) {
        const suelta = abajo(l) || (deRestos && enOrillo(l));
        if (!suelta && enOrillo(l)) continue;
        const r = suelta ? rayaAbajoDeResto(l.x1, l.x2, l.y1, l.capa) : l;
        if (r) oblicuas.push(r);
      }
      arcos.push(...d.arcos); propios.push(...d.textos);
      continue;
    }
    const [x0, y0, x1, y1] = [p.x, p.y, p.x + p.ancho, p.y + p.hueco];
    // La raya de abajo de una pieza de restos apoyada en el borde del resto: suelta, sin tocar las de los lados ni
    // unirse con la de la pieza de al lado (Iván, 17/12/2026). Las demás horizontales se unen como siempre.
    const abajo = (y, a, b) => {
      if (!(p.aparte && y < 0.01)) { horizontales.push([y, a, b]); return; }
      const r = rayaAbajoDeResto(a, b, y);
      if (r) oblicuas.push(r);
    };
    if (p.oblicua) {
      const { altoIzq, altoDer } = p.oblicua;
      if (p.girada) {
        // Girada 90° de verdad, como las marcas (unionesPropias): el lado recto a la derecha. Transpuesta saldría en
        // espejo, con la cara cambiada (Iván, 27/10/2026, la D de AR2604205).
        verticales.push([x1, y0, y1]);
        if (y0 > 0 || p.aparte) abajo(y0, x1 - altoIzq, x1);
        if (y1 < anchoRolloMm || p.aparte) horizontales.push([y1, x1 - altoDer, x1]);
        oblicuas.push({ capa: 'DISCO1', x1: x1 - altoIzq, y1: y0, x2: x1 - altoDer, y2: y1 });
      } else {
        if (y0 > 0 || p.aparte) abajo(y0, x0, x1);
        verticales.push([x0, y0, y0 + altoIzq], [x1, y0, y0 + altoDer]);
        oblicuas.push({ capa: 'DISCO1', x1: x0, y1: y0 + altoIzq, x2: x1, y2: y0 + altoDer });
      }
      continue;
    }
    if (p.onda) {
      // Bambalina con onda (bambalina.js): el borde de abajo, con su forma y con la cuchilla, aunque vaya en el orillo;
      // las ondas enteras entre los B.N(2) de las puntas. Girada, el de abajo queda a la derecha.
      const onda = bordeOndulado(p.onda, p.largo, p.margenOnda ?? MARGEN_ONDA).map(([u, v]) => [u, v + HOLGURA_ONDA_MM]);
      // Volteada (colocacion.js), media vuelta: la onda queda arriba; girada, a la izquierda.
      const vuelta = ([u, v]) => (p.volteada ? [p.largo - u, p.alto - v] : [u, v]);
      const enRollo = (punto) => { const [u, v] = vuelta(punto); return p.girada ? [x0 + p.alto - v, y0 + u] : [x0 + u, y0 + v]; };
      for (let k = 0; k < onda.length - 1; k++) {
        const [[a, b], [c, d]] = [enRollo(onda[k]), enRollo(onda[k + 1])];
        oblicuas.push({ capa: 'CUTTER', x1: a, y1: b, x2: c, y2: d });
      }
      // Los lados, del arranque de la onda en las puntas hasta arriba; y arriba.
      const nivel = onda[0][1];
      if (p.girada) {
        const [a, b] = p.volteada ? [x0 + nivel, x1] : [x0, x1 - nivel];
        if (y0 > 0 || p.aparte) abajo(y0, a, b);
        if (y1 < anchoRolloMm || p.aparte) horizontales.push([y1, a, b]);
        verticales.push([p.volteada ? x1 : x0, y0, y1]);
      } else {
        const [a, b] = p.volteada ? [y0, y1 - nivel] : [y0 + nivel, y1];
        verticales.push([x0, a, b], [x1, a, b]);
        if (p.volteada) { if (y0 > 0 || p.aparte) abajo(y0, x0, x1); }
        else if (y1 < anchoRolloMm || p.aparte) horizontales.push([y1, x0, x1]);
      }
      continue;
    }
    // Los orillos del rollo no se cortan; las piezas «aparte» (para cortar de un resto) sí, por los
    // cuatro lados, porque no se apoyan en el orillo (la de abajo, suelta: `abajo`).
    if (y0 > 0 || p.aparte) abajo(y0, x0, x1);
    if (y1 < anchoRolloMm || p.aparte) horizontales.push([y1, x0, x1]);
    if (deRestos && !p.aparte) for (const y of [y0, y1]) if (y <= 0 || y >= anchoRolloMm) {
      const r = rayaAbajoDeResto(x0, x1, y);
      if (r) oblicuas.push(r);
    }
    verticales.push([x0, y0, y1], [x1, y0, y1]);
  }
  const lineas = [
    ...unir(horizontales).map(([y, a, b]) => ({ capa: 'DISCO1', x1: a, y1: y, x2: b, y2: y })),
    ...unir(verticales).map(([x, a, b]) => ({ capa: 'DISCO1', x1: x, y1: a, x2: x, y2: b })),
    ...oblicuas
  ];
  const textos = [...propios];
  // Cuántos paños con empate tiene cada toldo (A1, A2…), para saber con quién se une cada uno.
  const panos = new Map();
  for (const p of colocadas) {
    const m = /^([A-Z]+)(\d+)$/.exec(p.nombre);
    if (m) panos.set(m[1], Math.max(panos.get(m[1]) ?? 0, Number(m[2])));
  }
  // Cortina (Iván, 23/10/2026, AR2605193 a mano): cada pieza solo con su nombre; REVÉS una vez, en la primera del
  // material, y la OF en la primera de cada cortina, como en las puertas. Primera: al principio del rollo, arriba,
  // y antes un paño que la bamba, que es estrecha (en el corte a mano van en el A1).
  const esBamba = (p) => p.nombre.includes('BAMBA');
  const deCortina = colocadas.filter((p) => p.rotuloCortina && !p.soloNombre)
    .sort((a, b) => esBamba(a) - esBamba(b) || a.x - b.x || (b.y + b.hueco) - (a.y + a.hueco));
  const primeraDe = new Map();
  for (const p of deCortina) if (!primeraDe.has(p.letra)) primeraDe.set(p.letra, p);
  const conOf = new Set(primeraDe.values());
  for (const p of colocadas) {
    const [x0, y0] = [p.x, p.y];
    if (p.geometria) continue;
    // Las piezas con sus uniones ya puestas (las de la cortina) no siguen la cadena de paños de fachada.
    textos.push(...(p.uniones ? unionesPropias(p) : numerosDeUnion(p, panos)));
    // Marca a `d` del borde de arriba (d > 0) o de abajo (d < 0) de la pieza, metida `m` en los
    // laterales. Girada, el borde de arriba de la pieza queda a la izquierda (como AR2405992).
    const marca = (d, m) => {
      const deAbajo = d > 0 ? p.alto - d : -d, v = p.volteada ? p.alto - deAbajo : deAbajo;
      lineas.push(p.girada
        ? { capa: 'ROTULADOR', x1: x0 + p.alto - v, y1: y0 + m, x2: x0 + p.alto - v, y2: y0 + p.largo - m }
        : { capa: 'ROTULADOR', x1: x0 + m, y1: y0 + v, x2: x0 + p.largo - m, y2: y0 + v });
    };
    const ajustes = { ...AJUSTES_POR_DEFECTO, ...p.ajustes };
    for (const m of p.marcas) {
      // Cortina: cada raya dice su borde, su distancia al corte y lo que entra desde los laterales.
      if (typeof m === 'object') marca(m.lado === 'arriba' ? m.mm : -m.mm, m.retiroMm);
      if (m === 'arriba') marca(ajustes.varillaArribaMm, 15);
      if (m === 'abajo') marca(-ajustes.varillaArribaMm, 15);
      if (m === 'tira') marca(ajustes.varillaTiraMm, 20);
    }
    if (p.sinRotulo) continue;
    // Los sacos de stock llevan la OF de stock, SACO, su medida y STOCK (como AR2602119).
    if (p.saco) { textos.push(...rotuloSaco({ x: x0, y: y0, ancho: p.ancho, hueco: p.hueco }, p.of, p.medida)); continue; }
    if (p.onda) {
      // Tira con onda: nombre y OF en fila a lo largo, en la franja que queda entre lo más alto de la onda y el borde
      // de arriba, sin pisar la onda.
      const fondo = HOLGURA_ONDA_MM + Math.max(...bordeOndulado(p.onda, p.largo, p.margenOnda ?? MARGEN_ONDA).map(([, v]) => v));
      // Y sin pisar la raya de la varilla: en la parte más ancha de las dos que deja.
      const raya = p.marcas.includes('tira') ? p.alto - ajustes.varillaTiraMm : p.alto;
      const [f0, f1] = raya - fondo >= p.alto - raya ? [fondo, raya] : [raya, p.alto];
      const franja = Math.max(1, f1 - f0), lineasTexto = [p.nombre, ...(p.of ? [p.of] : [])];
      const h = Math.min(300, franja * 0.6, ...lineasTexto.map((v) => (p.largo / lineasTexto.length) * 0.8 / anchoArial(v, 1)));
      const v = p.volteada ? p.alto - (f0 + f1) / 2 : (f0 + f1) / 2;
      lineasTexto.forEach((valor, i) => {
        const u = (p.largo * (i + 0.5)) / lineasTexto.length;
        textos.push(p.girada
          ? { capa: 'texto', x: x0 + p.alto - v, y: y0 + u, h, valor: valor.toUpperCase(), giro: 90, centrado: true }
          : { capa: 'texto', x: x0 + u, y: y0 + v, h, valor: valor.toUpperCase(), centrado: true });
      });
      continue;
    }
    // Textos centrados en la pieza y en mayúsculas (Iván, 19/10/2026); a lo largo de la pieza,
    // girados 90° si la pieza está girada. Con REVÉS, nombre y REVÉS quedan a los dos lados del centro.
    // Cortina: todos los rótulos hasta 25 cm, también en la bamba (Iván, 27/10/2026: más grandes que los 15 de AR2605193).
    // En la oblicua cuenta su ancho estrecho: con los textos en su centro, lo que cabe sin salirse por la punta estrecha.
    // Cortina: los rótulos van en la franja más ancha que dejan las rayas de rotulador, sin pisarlas (Iván, 22/12/2026,
    // con E.T. abajo «REVÉS» caía encima de la raya). `v`: desde el borde de abajo de la pieza.
    // Los paños bajos de toldo, igual: en uno alto la raya queda lejos de los rótulos (AR2606087). La bamba de toldo, en
    // toda la pieza, aunque pise el rotulador, sin llegar a las líneas de corte (Iván, 23/10/2026: «pueden ir más grandes»).
    const rayas = p.marcas.flatMap((m) => typeof m === 'object' ? [m.lado === 'arriba' ? p.alto - m.mm : m.mm]
      : m === 'arriba' ? [p.alto - ajustes.varillaArribaMm] : m === 'abajo' ? [ajustes.varillaArribaMm] : m === 'tira' ? [p.alto - ajustes.varillaTiraMm] : []);
    const cortes = !p.oblicua && (p.rotuloCortina || (p.alto < PANO_BAJO_MM && !esBamba(p))) ? [0, ...rayas.filter((v) => v > 0 && v < p.alto), p.alto].sort((a, b) => a - b)
      : [0, p.alto];
    const [v0, v1] = cortes.slice(1).map((v, i) => [cortes[i], v]).reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
    const conRaya = v1 - v0 < p.alto;
    const libre = !conRaya ? { ancho: p.ancho, hueco: p.hueco, x: x0 + p.ancho / 2, y: y0 + p.hueco / 2 }
      : p.girada ? { ancho: v1 - v0, hueco: p.hueco, x: x0 + p.alto - (v0 + v1) / 2, y: y0 + p.hueco / 2 }
      : { ancho: p.ancho, hueco: v1 - v0, x: x0 + p.ancho / 2, y: y0 + (v0 + v1) / 2 };
    const menor = p.oblicua
      ? Math.max(1, 2 * Math.min(p.oblicua.altoIzq, p.oblicua.altoDer) - (p.oblicua.altoIzq + p.oblicua.altoDer) / 2)
      : Math.min(libre.ancho, libre.hueco);
    let alto = p.rotuloCortina ? Math.min(250, menor * 0.7) : Math.min(300, menor / 4);
    const [cx, cy] = p.oblicua
      ? (p.girada ? [x0 + p.ancho - (p.oblicua.altoIzq + p.oblicua.altoDer) / 4, y0 + p.hueco / 2] : [x0 + p.ancho / 2, y0 + (p.oblicua.altoIzq + p.oblicua.altoDer) / 4])
      : [libre.x, libre.y];
    const lineasTexto = p.rotuloCortina ? [p.rotulo ?? p.nombre, ...(conOf.has(p) && p.of ? [p.of] : []), ...(p === deCortina[0] ? ['REVÉS'] : [])]
      : [p.nombre, ...(p.of ? [p.of] : []), ...(p.nombre.includes('BAMBA') || p.sinReves ? [] : ['REVÉS'])];
    // Cortina y solapas: a lo largo del lado largo de la pieza tal como queda en el rollo, vaya girada o no (los
    // laterales de la ventana son más altos que anchos; Iván, 27/10/2026: A3 y A4 salían montados).
    const vertical = p.rotuloCortina && !p.oblicua ? p.hueco > p.ancho : p.girada;
    const espacioTexto = vertical ? libre.hueco : libre.ancho;
    const altoLibre = menor * (conRaya ? 0.8 : 0.9) / ((lineasTexto.length - 1) * 1.6 + 1);
    alto = Math.min(alto, altoLibre,
      ...lineasTexto.map((v) => espacioTexto * 0.9 / anchoArial(v, 1)));
    // Piezas largas y bajas (las bandas de la cortina, las bambas): nombre, OF y REVÉS en fila, repartidos a lo largo,
    // para que vayan más grandes (Iván, 22/10/2026, como en las puertas apilables). En las de toldo, en fila siempre
    // que así salgan más grandes que uno encima de otro (Iván, 23/10/2026: «la OF la pones de lado si ves que tal»).
    // Cortina y solapas (Iván, 27/10/2026: más grandes): en fila o uno debajo de otro, como salgan más grandes.
    const n = lineasTexto.length, largo = vertical ? libre.hueco : libre.ancho, corto = p.oblicua ? menor : vertical ? libre.ancho : libre.hueco;
    const enFila = Math.min(p.rotuloCortina ? 250 : 300, corto * 0.7, ...lineasTexto.map((v) => (largo / n) * 0.8 / anchoArial(v, 1)));
    if (n > 1 && ((p.enFila && !p.rotuloCortina) || p.oblicua || enFila > alto * 1.05)) {
      const h = p.enFila && !p.rotuloCortina ? Math.min(enFila, corto * 0.4) : enFila;
      lineasTexto.forEach((valor, i) => {
        const u = (largo * (i + 0.5)) / n;
        textos.push(vertical
          ? { capa: 'texto', x: cx, y: y0 + u, h, valor: valor.toUpperCase(), giro: 90, centrado: true }
          : { capa: 'texto', x: x0 + u, y: cy, h, valor: valor.toUpperCase(), centrado: true });
      });
      continue;
    }
    lineasTexto.forEach((valor, i) => {
      const d = (i - (lineasTexto.length - 1) / 2) * alto * 1.6;   // separación desde el centro
      textos.push(vertical
        ? { capa: 'texto', x: cx + d, y: cy, h: alto, valor: valor.toUpperCase(), giro: 90, centrado: true }
        : { capa: 'texto', x: cx, y: cy - d, h: alto, valor: valor.toUpperCase(), centrado: true });
    });
  }
  // Encima del corte, centrados y tan grandes como quepan en su largo, de 10 a 20 cm: el material y, justo debajo de
  // él, la OF (Iván, 27/10/2026).
  const largoCorte = Math.max(0, ...colocadas.filter((p) => !p.aparte).map((p) => p.x + p.ancho));
  let y = anchoRolloMm + 60;
  for (const valor of [of ? `OF ${of}` : '', tela].filter(Boolean)) {
    const h = Math.max(100, Math.min(200, (largoCorte * 0.95) / anchoArial(valor, 1)));
    textos.push({ capa: 'texto', x: largoCorte / 2, y: y + h / 2, h, valor, centrado: true });
    y += h + 40;
  }
  return { lineas, textos, arcos };
}

// Números de unión de los empates, como en remolques (Iván, 20/10/2026): el mismo en los dos paños que se
// sueldan (a1 entre A1 y A2, a2 entre A2 y A3…), en ROTULADOR de 1 cm, a 1 cm del borde (dentro de los 2 cm
// de empate, para que quede tapado al soldar) y a 1 cm de cada punta (Iván, 22/10/2026: «no a 4 cm, ponlas a 1 cm»). Con empate horizontal los paños se
// unen por arriba y por abajo (A1 abajo, en la bamba); con empate vertical, por los lados.
const MEDIO_EMPATE = 10, PUNTA = 10;
function numerosDeUnion(p, panos) {
  const m = /^([A-Z]+)(\d+)$/.exec(p.nombre);
  if (!m || (panos.get(m[1]) ?? 0) < 2) return [];
  const [letra, i, total] = [m[1], Number(m[2]), panos.get(m[1])];
  const vertical = p.marcas.includes('arriba') && p.marcas.includes('abajo');
  // Del sistema de la pieza (u a lo largo, v a lo alto) al rollo; girada, lo de arriba queda a la izquierda.
  const sitio = (u, v) => (p.girada ? [p.x + p.alto - v, p.y + u] : [p.x + u, p.y + v]);
  const numero = (u, v, k, aLoLargo) => {
    const [x, y] = sitio(u, v);
    return { capa: 'ROTULADOR', x, y, h: 10, valor: `${letra.toLowerCase()}${k}`, giro: aLoLargo === !p.girada ? 0 : 90, centrado: true, literal: true };
  };
  const out = [];
  // Unión con el paño anterior (k = i - 1) y con el siguiente (k = i).
  for (const [k, conAnterior] of [[i - 1, true], [i, false]]) {
    if (k < 1 || k >= total) continue;
    if (vertical) {
      const u = conAnterior ? MEDIO_EMPATE : p.largo - MEDIO_EMPATE;
      out.push(numero(u, PUNTA, k, false), numero(u, p.alto - PUNTA, k, false));
    } else {
      const v = conAnterior ? MEDIO_EMPATE : p.alto - MEDIO_EMPATE;
      out.push(numero(PUNTA, v, k, true), numero(p.largo - PUNTA, v, k, true));
    }
  }
  return out;
}

/** Uniones dadas por la pieza: `u` a lo largo y `v` a lo alto desde abajo, en mm, como el resto de marcas. */
function unionesPropias(p) {
  return p.uniones.map(({ valor, u, v }) => {
    const [x, y] = p.girada ? [p.x + p.alto - v, p.y + u] : [p.x + u, p.y + v];
    return { capa: 'ROTULADOR', x, y, h: 10, valor, giro: p.girada ? 90 : 0, centrado: true, literal: true };
  });
}

const unir = (segs) => unirRectas(segs.map(([c, a, b]) => ['', c, a, b])).map(([, c, a, b]) => [c, a, b]);

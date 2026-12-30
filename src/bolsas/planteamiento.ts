import { anchoArial, textoSeguro } from '../domain/corteLona/texto.js';
import type { LienzoEnrollable } from '../puertas/planoEnrollable.ts';
import type { Punto } from '../puertas/tipos.ts';
import { piezasBolsa } from './piezas.ts';
import type { Patron, PiezaBolsa, Referencia } from './tipos.ts';

/** El planteamiento enseña la bolsa de pie, como mejor se entienda ella y su confección (Iván, 30/12/2026), y aparte sus
 * piezas sueltas y derechas: no hereda los giros del corte. Todo en cm; `T` es la altura de la letra. */
type Lienzo = LienzoEnrollable;
export type Zona = { x0: number; y0: number; x1: number; y1: number };
export type Redonda = Extract<Referencia, { diametro: number }>;

export const vacio = (): Lienzo => ({ lineas: [], polilineas: [], textos: [], cotas: [], inserciones: [], sombreados: [], arcos: [], circulos: [] });
export const linea = (l: Lienzo, capa: string, x1: number, y1: number, x2: number, y2: number) => l.lineas.push({ capa, x1, y1, x2, y2 });
export const trazo = (l: Lienzo, capa: string, puntos: Punto[], cerrada = false) => l.polilineas.push({ capa, puntos, cerrada });
export const numero = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1, useGrouping: false });

/** Todas las letras y cotas de una vista, del mismo tamaño: `T`, en cm del dibujo. */
export function herramientas(l: Lienzo, T: number) {
  const texto = (valor: string, x: number, y: number, o: { h?: number; centrado?: boolean; giro?: number; capa?: string } = {}) =>
    l.textos.push({ capa: o.capa ?? 'texto', valor: textoSeguro(valor), x, y, h: o.h ?? T, ...(o.centrado ? { centrado: true } : {}), ...(o.giro ? { giro: o.giro } : {}) });
  const cota = (x1: number, y1: number, x2: number, y2: number, d: number, hacia: 1 | -1 = 1) => {
    const vertical = x1 === x2, largo = vertical ? Math.abs(y2 - y1) : Math.abs(x2 - x1);
    // Si el número no cabe entre las flechas, va fuera, a continuación de la cota.
    const cabe = anchoArial(numero(largo), T) + T < largo;
    const fuera: Punto = vertical ? [d, (hacia > 0 ? Math.max(y1, y2) : Math.min(y1, y2)) + hacia * T * 1.7] : [Math.max(x1, x2) + T * 1.7, d];
    // `alPunto`: mide entre los puntos dados; las marcas de dentro de una pieza no se llevan a su borde.
    l.cotas.push({ capa: 'cotas', estilo: 'XERAL', x1, y1, x2, y2, d, giro: vertical ? 90 : 0, valor: largo, alturaTexto: T / 100, alPunto: true, ...(cabe ? {} : { posicionTexto: fuera }) });
  };
  /** Rótulo con su flecha hasta lo que nombra. */
  const llamada = (valor: string, x: number, y: number, hasta: Punto, lado: 'izquierda' | 'derecha' = 'derecha') => {
    const ancho = anchoArial(textoSeguro(valor), T), desde: Punto = [lado === 'derecha' ? x - T * .4 : x + ancho + T * .4, y + T / 2];
    texto(valor, x, y);
    const giro = Math.atan2(hasta[1] - desde[1], hasta[0] - desde[0]), punta = T * .8;
    const ala = (s: number): Punto => [hasta[0] - punta * Math.cos(giro + s * .3), hasta[1] - punta * Math.sin(giro + s * .3)];
    linea(l, 'texto', ...desde, ...hasta);
    trazo(l, 'texto', [ala(1), hasta, ala(-1)]);
  };
  return { texto, cota, llamada };
}

/** La pieza tal como va a la máquina (en mm), en cm y con su esquina en (x, y). */
export function piezaDerecha(l: Lienzo, { entidades: e }: PiezaBolsa, x: number, y: number) {
  l.lineas.push(...e.lineas.map(a => ({ ...a, x1: x + a.x1 / 10, y1: y + a.y1 / 10, x2: x + a.x2 / 10, y2: y + a.y2 / 10 })));
  l.arcos.push(...e.arcos.map(a => ({ ...a, x: x + a.x / 10, y: y + a.y / 10, r: a.r / 10 })));
  l.circulos.push(...e.circulos.map(a => ({ ...a, x: x + a.x / 10, y: y + a.y / 10, r: a.r / 10 })));
}

/** Dobladillo de la cordura arriba, para el cordón, y lo que entra en la costura de la boca. En cm; igual en todos los
 * diámetros de las plantillas de la oficina (BOLSAS CON CORDURA). */
const DOBLADILLO_CORDURA = 4;
const COSTURA_CORDURA = 1;
/** Las CAC de estos diámetros llevan una segunda raya, a 4 cm, y la cordura se ve desde ella (40,2 en la Ø50, como la acota la oficina). */
const COSTURA_ANCHA = 4, CON_COSTURA_ANCHA = [20, 35, 40, 45, 50];
const costuras = (r: Redonda) => r.modelo === 'CAC' && CON_COSTURA_ANCHA.includes(r.diametro) ? [COSTURA_CORDURA, COSTURA_ANCHA] : [COSTURA_CORDURA];
/** Lo que se pisa el cuerpo al cerrarlo, y lo que sube por encima del alto. */
const SOLAPE_CUERPO = 3;
const REFLECTANTE = 5;
/** Alto al que se juntan las dos patas del asa por encima de la boca, en cm: «ASAS» en las fichas de la oficina, y donde se
 * cruzan las marcas del cuerpo si se alargan. De ahí arriba, la cinta que sobra hace el lazo. */
const ASAS: Record<number, number> = { 20: 25, 25: 30, 30: 30, 35: 35, 40: 40, 45: 45, 50: 50 };
/** Cuánto se achatan la boca y el fondo al ver la bolsa un poco desde arriba. */
const ACHATE = .16;
export const ANCHO_CINTA = 4.6;

/** Medidas de confección que salen de las rayas de la propia pieza: así no pueden decir otra cosa que el corte. */
function medidasCuerpo(cuerpo: PiezaBolsa, alto: number) {
  const marcas = cuerpo.entidades.lineas.filter(l => l.capa === 'ROTULADOR'), h = cuerpo.h / 10;
  const anchas = marcas.filter(l => l.y1 === l.y2 && Math.abs(l.x2 - l.x1) > cuerpo.w / 2).map(l => l.y1 / 10).sort((a, b) => a - b);
  const base = h - SOLAPE_CUERPO - alto;
  const cintas = marcas.filter(l => Math.abs(l.y2 - l.y1) > 40).map(l => ({ x1: l.x1 / 10, x2: l.x2 / 10, y1: l.y1 / 10, y2: l.y2 / 10 })).sort((a, b) => a.x1 - b.x1);
  return { base, boca: base + alto, bajo: anchas[0], reflectante: anchas[1], cordura: anchas[2], cintas };
}

export interface Vista { lienzo: Lienzo; zona: Zona }
const partes = (r: Redonda, patron: Patron) => {
  const { piezas, herrajes } = piezasBolsa(r, patron);
  return { cuerpo: piezas[0], discos: piezas.filter(p => p.forma === 'disco'), cordura: piezas.at(-1)!, herrajes, m: medidasCuerpo(piezas[0], r.alto) };
};

/** La bolsa terminada, de pie, vista por el lado de una de sus dos asas. */
export function vistaBolsa(r: Redonda, patron: Patron, T: number): Vista {
  const l = vacio(), { cordura, herrajes, m } = partes(r, patron), { texto, cota, llamada } = herramientas(l, T), R = r.diametro / 2, H = r.alto;
  /** Punto de la pared: `s`, cm de lona desde el centro del frente; `h`, alto sobre el fondo. */
  const pared = (s: number, h: number): Punto => [R * Math.sin(s / R), h - ACHATE * R * Math.cos(s / R)];
  const vuelta = Math.PI * R, asa = ASAS[r.diametro], junta = H + asa;
  // La pata izquierda del asa: sigue la marca del cuerpo, con la cinta hacia dentro, y encima de la boca va recta a la junta.
  const [pata, otra] = m.cintas, centro = (pata.x1 + otra.x1) / 2;
  const s = (h: number, dentro: number) => pata.x1 + (pata.x2 - pata.x1) * (h + m.base - pata.y1) / (pata.y2 - pata.y1) - centro + dentro;
  const canto = (dentro: number): Punto[] => Array.from({ length: 13 }, (_, i) => pared(s(H * i / 12, dentro), H * i / 12));
  const fuera = canto(0), finFuera: Punto = [-ANCHO_CINTA / 2, junta];
  // Los cantos de dentro de las dos patas se encuentran en el eje, antes de la junta; en las bolsas altas, aún en la pared.
  const largos: Punto[] = [...canto(ANCHO_CINTA), [ANCHO_CINTA / 2, junta]], k = largos.findIndex(([x]) => x >= 0);
  const dentro = largos.slice(0, k), [xd, yd] = dentro.at(-1)!, [xs, ys] = largos[k], cruce: Punto = [0, yd + (ys - yd) * -xd / (xs - xd)];
  const espejo = (ps: Punto[]): Punto[] => ps.map(([x, y]) => [-x, y]);
  for (const ps of [[...fuera, finFuera], [...dentro, cruce]]) { trazo(l, 'corte', ps); trazo(l, 'corte', espejo(ps)); }
  // Por debajo de la junta la cinta va doble y cosida en cruz; por encima, el lazo con lo que queda del tramo del asa.
  const recta = Math.hypot(finFuera[0] - fuera.at(-1)![0], finFuera[1] - fuera.at(-1)![1]), lazo = Math.max(ANCHO_CINTA, herrajes.cintas[0].tramos![1] / 2 - recta);
  const c = ANCHO_CINTA / 2, arriba = junta + lazo;
  for (const x of [-c, c]) { linea(l, 'corte', x, junta, x, arriba - c); }
  l.arcos.push({ capa: 'corte', x: 0, y: arriba - c, r: c, desde: 0, hasta: 180 });
  for (const [x1, y1, x2, y2] of [[-c, junta, c, junta], [-c, junta - 2 * c, c, junta - 2 * c], [-c, junta - 2 * c, c, junta], [-c, junta, c, junta - 2 * c]]) linea(l, 'ejes', x1, y1, x2, y2);

  /** Lo que pasa por detrás del asa se interrumpe en ella. */
  const tapado = ([x, y]: Punto) => {
    const en = (ps: Punto[]) => { const i = ps.findIndex((p, k) => k > 0 && p[1] >= y); if (i < 0) return null; const [a, b] = [ps[i - 1], ps[i]]; return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); };
    const e = en([...fuera, finFuera]), d = en([...dentro, cruce]) ?? 0;
    return y > junta ? Math.abs(x) < c && y < arriba : e != null && Math.abs(x) > Math.abs(d) - 1e-6 && Math.abs(x) < Math.abs(e);
  };
  const visible = (capa: string, ps: Punto[]) => {
    let tramo: Punto[] = [];
    const cerrar = () => { if (tramo.length > 1) trazo(l, capa, tramo); tramo = []; };
    for (const p of ps) { if (tapado(p)) cerrar(); else tramo.push(p); }
    cerrar();
  };
  const arco = (h: number, s0 = -vuelta / 2, s1 = vuelta / 2): Punto[] => Array.from({ length: 241 }, (_, i) => pared(s0 + (s1 - s0) * i / 240, h));
  linea(l, 'corte', -R, 0, -R, H); linea(l, 'corte', R, 0, R, H);
  trazo(l, 'corte', arco(0)); visible('corte', arco(H));
  // La boca, donde va el aro, se ve entera por detrás de la cordura.
  visible('ejes', arco(H, vuelta / 2, vuelta * 1.5));
  const reflectante = m.reflectante - m.base;
  visible('referencias', arco(reflectante)); visible('referencias', arco(reflectante + REFLECTANTE));
  // La cordura, terminada: sale de la boca y se abre hacia arriba.
  const [r0, r1] = cordura.entidades.arcos.map(a => a.r / 10).sort((a, b) => a - b);
  const abajo = r0 + costuras(r).at(-1)!, arribaCordura = r1 - DOBLADILLO_CORDURA, altoCordura = arribaCordura - abajo, Rc = R * arribaCordura / abajo, yc = H + altoCordura;
  linea(l, 'referencias', -R, H, -Rc, yc); linea(l, 'referencias', R, H, Rc, yc);
  visible('referencias', Array.from({ length: 481 }, (_, i): Punto => [Rc * Math.cos(i * Math.PI / 240), yc + ACHATE * Rc * Math.sin(i * Math.PI / 240)]));

  cota(-R, 0, -R, H, -Rc - 5 * T);
  cota(-R, 0, -R, reflectante, -Rc - 2 * T);
  cota(-R, H, -R, junta, -Rc - 5 * T);
  cota(-R, 0, R, 0, -ACHATE * R - 2 * T);
  const xt = Rc + 2.5 * T;
  // Los rótulos, de arriba abajo, con aire para que no se toquen aunque la bolsa sea baja.
  const rotulos: Array<[string, Punto, number]> = [
    ['ASA', [c, junta + lazo * .5], junta + lazo * .5],
    ['CORDURA', [R + (Rc - R) * .7, H + altoCordura * .7], H + altoCordura * .7],
    [`ARO %%C${r.diametro}`, [R, H], H + T],
    ['CINTA DE SOLDAR', espejo(fuera)[9], H * .7],
    ['REFLECTANTE', [R, reflectante + REFLECTANTE / 2], reflectante + REFLECTANTE / 2],
    [`TABLERO ${herrajes.tablero.replace('Ø', '%%C')}`, [R, 0], 0],
  ];
  let techo = Infinity;
  for (const [valor, hasta, alto] of rotulos) { const y = Math.min(alto, techo) - T / 2; llamada(valor, xt, y, hasta); techo = y + T / 2 - 2 * T; }
  texto('2 ASAS, UNA A CADA LADO', 0, -ACHATE * R - 4.5 * T, { centrado: true });
  const ancho = Math.max(...rotulos.map(([v]) => anchoArial(v.replace('%%C', 'O'), T)));
  return { lienzo: l, zona: { x0: Math.min(-Rc - 6.5 * T, -anchoArial('2 ASAS, UNA A CADA LADO', T) / 2 - T), x1: xt + ancho + T, y0: Math.min(-ACHATE * R - 5.5 * T, techo), y1: arriba + T } };
}

/** El cuerpo, la cordura y los fondos, tal como se cortan, con lo terminado en rosa. */
export function vistaPiezas(r: Redonda, patron: Patron, T: number): Vista & { origenCuerpo: Punto } {
  const l = vacio(), { cuerpo, discos, cordura, m } = partes(r, patron), { texto, cota, llamada } = herramientas(l, T), w = cuerpo.w / 10, h = cuerpo.h / 10, wc = cordura.w / 10, hc = cordura.h / 10;
  const wd = discos.reduce((n, p) => n + p.w / 10, 0) + (discos.length - 1) * 3 * T, eje = Math.max(w + 2 * T, wc, wd) / 2, ox = eje - w / 2;
  piezaDerecha(l, cuerpo, ox, 0);
  linea(l, 'referencias', ox + SOLAPE_CUERPO, m.base, ox + w, m.base); linea(l, 'referencias', ox + SOLAPE_CUERPO, m.boca, ox + w, m.boca);
  linea(l, 'referencias', ox + SOLAPE_CUERPO, m.base, ox + SOLAPE_CUERPO, m.boca);
  // La costura en cruz que sujeta cada pata del asa: la oficina solo la pone en las reforzadas.
  if (patron === 'reforzado') for (const [i, c] of m.cintas.entries()) {
    const s = i % 2 ? -1 : 1, [x, y] = [ox + c.x2, c.y2], q = ANCHO_CINTA;
    trazo(l, 'ejes', [[x, y], [x + s * q, y], [x + s * q, y - q], [x, y - q]], true);
    linea(l, 'ejes', x, y, x + s * q, y - q); linea(l, 'ejes', x + s * q, y, x, y - q);
  }
  cota(ox, h, ox + w, h, h + 1.8 * T);
  cota(ox, 0, ox, h, ox - 5 * T);
  cota(ox, 0, ox, m.base, ox - 2 * T, -1); cota(ox, m.base, ox, m.boca, ox - 2 * T);
  cota(ox + w, m.base, ox + w, m.reflectante, ox + w + 2 * T);
  cota(ox + w, m.boca, ox + w, h, ox + w + 2 * T);
  texto('CUERPO', ox + w / 2, h + 4 * T, { centrado: true, h: 1.2 * T });
  /** Baja la letra lo justo para caber; si quedara ilegible, no se pone. */
  const rotular = (valor: string, y: number, ancho: number, alto: number) => {
    const letra = Math.min(T, ancho / anchoArial(valor, 1), alto);
    if (letra >= .7 * T) texto(valor, ox + w / 2, y, { centrado: true, h: letra });
  };
  rotular('B.N. (10 CM)', m.bajo / 2, w * .8, m.bajo * .6);
  // Entre la raya de la cordura y lo alto de las asas, y también solo en las reforzadas (AR2601451 y AR2603802, de 2026).
  if (patron === 'reforzado') rotular('CINTA DE SOLDAR POR EL REVÉS', (m.cordura + m.cintas[0].y2) / 2, w * .85, (m.cordura - m.cintas[0].y2) * .75);
  // En el hueco entre las dos asas, encima de su raya; las bolsas muy bajas no lo tienen, y la vista de pie ya la nombra.
  const yr = m.reflectante + REFLECTANTE * .6, enMarca = (c: typeof m.cintas[0]) => c.x1 + (c.x2 - c.x1) * (yr - c.y1) / (c.y2 - c.y1);
  if (yr + T < m.cintas[0].y2 - ANCHO_CINTA) rotular('REFLECTANTE', yr, (enMarca(m.cintas[2]) - enMarca(m.cintas[1])) * .85, REFLECTANTE * .7);
  const pisar = `PISAR ${SOLAPE_CUERPO} CM`, xp = ox - 1.5 * T - anchoArial(pisar, T);
  llamada(pisar, xp, h + 2 * T, [ox + SOLAPE_CUERPO / 2, h], 'izquierda');

  const yc = -7 * T - hc, xc = eje - wc / 2;
  piezaDerecha(l, cordura, xc, yc);
  const [dentro, fuera] = cordura.entidades.arcos.map(a => ({ x: xc + a.x / 10, y: yc + a.y / 10, r: a.r / 10, desde: a.desde })).sort((a, b) => a.r - b.r);
  const t0 = { ...dentro, r: dentro.r + COSTURA_CORDURA }, t1 = { ...fuera, r: fuera.r - DOBLADILLO_CORDURA };
  // Terminada es simétrica, y lo que sobra a la izquierda se pisa al cerrarla. La de Ø45 lleva sus propios ángulos en la plantilla.
  const [g0, g1] = r.diametro === 45 ? [78.016, 101.65] : [dentro.desde, 180 - dentro.desde];
  for (const t of [...costuras(r).map(c => ({ ...dentro, r: dentro.r + c })), t1]) l.arcos.push({ capa: 'referencias', x: t.x, y: t.y, r: t.r, desde: g0, hasta: g1 });
  const borde = (t: typeof t0, g: number): Punto => [t.x + t.r * Math.cos(g * Math.PI / 180), t.y + t.r * Math.sin(g * Math.PI / 180)];
  linea(l, 'referencias', ...borde(t0, g1), ...borde(t1, g1));
  if (g0 !== dentro.desde) linea(l, 'referencias', ...borde(t0, g0), ...borde(t1, g0));
  cota(xc, yc, xc + wc, yc, yc - 2 * T);
  // En el eje se leen el dobladillo de arriba, el alto terminado y la costura de abajo.
  const xe = xc + wc + 2 * T, techo = fuera.y + fuera.r;
  cota(xc + wc, yc, xc + wc, yc + hc, xe);
  texto('CORDURA', dentro.x, (t0.y + t0.r + t1.y + t1.r) / 2, { centrado: true, h: Math.min(1.2 * T, (t1.r - t0.r) * .4, wc * .32 / anchoArial('CORDURA', 1)) });
  const dobladillo = `DOBLADILLO ${DOBLADILLO_CORDURA} CM`;
  llamada(dobladillo, dentro.x + 2 * T, techo + 1.5 * T, [dentro.x, techo - DOBLADILLO_CORDURA / 2]);

  let xd = eje - wd / 2, fondo = yc;
  const altoDiscos = Math.max(...discos.map(p => p.h / 10)), yd = yc - 5 * T - altoDiscos;
  for (const p of discos) {
    const o = p.w / 10, renglones = p.clave === 'fondo' ? ['FONDO'] : ['FONDO', 'INTERIOR'];
    piezaDerecha(l, p, xd, yd);
    if (p.clave === 'fondo') l.circulos.push({ capa: 'referencias', x: xd + o / 2, y: yd + o / 2, r: r.diametro / 2 });
    cota(xd, yd, xd + o, yd, yd - 2 * T);
    const letra = Math.min(1.2 * T, ...renglones.map(v => o * .8 / anchoArial(v, 1)));
    // En un disco pequeño el nombre no se leería dentro: va encima.
    if (letra < .7 * T) texto(renglones.join(' '), xd + o / 2, yd + o + T, { centrado: true });
    else renglones.forEach((v, i) => texto(v, xd + o / 2, yd + o / 2 + ((renglones.length - 1) / 2 - i) * 1.5 * letra, { centrado: true, h: letra }));
    xd += o + 3 * T; fondo = yd;
  }
  const x0 = Math.min(ox - 6.5 * T, xp - T, xc - T), x1 = Math.max(ox + w + 3.5 * T, xe + 1.5 * T, dentro.x + 3 * T + anchoArial(dobladillo, T));
  return { lienzo: l, origenCuerpo: [ox, 0], zona: { x0, x1, y0: fondo - 3 * T, y1: h + 5.5 * T } };
}

/** Las cintas de las asas, con sus tramos: pared, asa y pared. */
export function vistaCintas(r: Redonda, patron: Patron, T: number): Vista {
  const l = vacio(), { herrajes } = partes(r, patron), { texto, cota } = herramientas(l, T), { cantidad, medida, tramos } = herrajes.cintas[0], largo = medida!;
  trazo(l, 'corte', [[0, 0], [largo, 0], [largo, ANCHO_CINTA], [0, ANCHO_CINTA]], true);
  let x = 0;
  for (const [i, t] of tramos!.entries()) {
    if (i) linea(l, 'ROTULADOR', x, 0, x, ANCHO_CINTA);
    cota(x, 0, x + t, 0, -1.8 * T); x += t;
  }
  texto(`${cantidad} CINTAS NEGRAS DE SOLDAR DE ${numero(largo)} CM`, 0, ANCHO_CINTA + T);
  return { lienzo: l, zona: { x0: -T, x1: largo + T, y0: -2.8 * T, y1: ANCHO_CINTA + 2.6 * T } };
}

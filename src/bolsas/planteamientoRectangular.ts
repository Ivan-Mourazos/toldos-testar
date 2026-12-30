import { anchoArial } from '../domain/corteLona/texto.js';
import type { Punto } from '../puertas/tipos.ts';
import { vistaBolsaCuatroAsas, vistaCintasCuatroAsas, vistaPiezasCuatroAsas } from './planteamientoCuatroAsas.ts';
import { piezasBolsa } from './piezas.ts';
import { ANCHO_CINTA, herramientas, linea, numero, piezaDerecha, trazo, vacio, type Vista } from './planteamiento.ts';
import type { PiezaBolsa, Referencia } from './tipos.ts';

export type Rectangular = Extract<Referencia, { largo: number }>;

/** Lo que se dobla en cada boca, «BN(5)», y lo que entra en cada costura, «ENFUNDAR COSIDO(1.5)», en las fichas de la oficina. */
const BOCA = 5;
const COSTURA = 1.5;
/** Lo que queda de los 40 cm de cordura al dibujarla puesta. No se acota: la oficina tampoco lo hace. */
const CORDURA_VISTA = 35;
/** Cuánto se ve del fondo de la bolsa, y con qué giro, al dibujarla un poco de lado. */
const FONDO = .5, GIRO_FONDO = 35;
/** «ASAS: 37 CM A PUNTA DE ANILLA», desde la boca. Solo lo dicen las fichas de estas dos; en las demás la anilla se dibuja donde llevan las rayas. */
const PUNTA_ANILLA: Record<string, number> = { '60X40H60': 37, '65X40H60': 37 };

function partes(r: Rectangular) {
  const { piezas, herrajes } = piezasBolsa(r, 'normal'), [cuerpo, funda, cordura] = piezas;
  return { cuerpo, funda, cordura, herrajes, m: medidas(cuerpo, r) };
}

/** De las rayas de la pieza: dónde van las asas, para que no puedan decir otra cosa que el corte. En cm. */
function medidas(cuerpo: PiezaBolsa, r: Rectangular) {
  const marcas = cuerpo.entidades.lineas.filter(l => l.capa === 'ROTULADOR').map(l => ({ x1: l.x1 / 10, y1: l.y1 / 10, x2: l.x2 / 10, y2: l.y2 / 10 }));
  const eje = cuerpo.h / 20, pliegue = BOCA + r.alto;
  // La cinta larga cruza el fondo recta y sube por los dos costados cerrándose hacia el eje.
  const fondo = marcas.find(l => l.y1 === l.y2 && l.y1 > eje && Math.min(l.x1, l.x2) < cuerpo.w / 20 && Math.max(l.x1, l.x2) > cuerpo.w / 20)!;
  const sube = marcas.find(l => l.y1 !== l.y2 && Math.max(l.x1, l.x2) <= Math.min(fondo.x1, fondo.x2) + .1 && Math.abs(l.x2 - l.x1) > 10 && l.y1 > eje)!;
  const separa = fondo.y1 - eje, cierre = Math.abs((sube.y2 - sube.y1) / (sube.x2 - sube.x1));
  // Las escuadras de las asas de mano, y no las flechas: su otra raya sale del mismo punto. La del costado largo es la más cercana al eje.
  const escuadras = marcas.filter(l => l.y1 === l.y2 && l.x1 < pliegue && Math.abs(Math.abs(l.x2 - l.x1) - 2) < .1 && l.y1 > eje
    && marcas.some(v => v.x1 === v.x2 && v.x1 === l.x1 && (v.y1 === l.y1 || v.y2 === l.y1)))
    .map(l => ({ x: Math.min(l.x1, l.x2), y: l.y1 })).sort((a, b) => a.y - b.y);
  const largo = escuadras[0], corto = escuadras.at(-1)!;
  return { eje, separa, cierre, alLargo: { alto: r.alto - (largo.x - BOCA), medio: largo.y - eje }, alAncho: { alto: r.alto - (corto.x - BOCA), medio: cuerpo.h / 10 - COSTURA - corto.y } };
}

/** La bolsa terminada, de pie, por su costado largo y un poco de lado. */
export function vistaBolsaRectangular(r: Rectangular, T: number): Vista {
  if (r.modelo === 'BR4') return vistaBolsaCuatroAsas(r, T);
  const l = vacio(), { m } = partes(r), { texto, cota, llamada } = herramientas(l, T), W = r.largo / 2, H = r.alto;
  const g = GIRO_FONDO * Math.PI / 180, dx = r.ancho * FONDO * Math.cos(g), dy = r.ancho * FONDO * Math.sin(g);
  trazo(l, 'corte', [[-W, 0], [W, 0], [W, H], [-W, H]], true);
  trazo(l, 'corte', [[W, 0], [W + dx, dy], [W + dx, H + dy], [W, H]]);
  const yc = H + CORDURA_VISTA;
  // La boca, vista a través de la cordura.
  trazo(l, 'ejes', [[-W, H], [-W + dx, H + dy], [W + dx, H + dy]]);
  linea(l, 'referencias', -W, H, -W, yc); linea(l, 'referencias', W, H, W, yc); linea(l, 'referencias', W + dx, H + dy, W + dx, yc + dy);
  // El asa del frente: la cinta va por fuera de su raya y las dos patas se juntan en la anilla. La otra, igual, detrás.
  const RADIO = 3.5, asa = PUNTA_ANILLA[`${r.largo}X${r.ancho}H${r.alto}`], punta = asa ? H + asa - RADIO : m.separa / m.cierre;
  const x = (h: number, fuera: number) => Math.max(0, m.separa * (1 - h / punta)) + fuera, techo = punta + RADIO, enPunta = punta - 1;
  for (const s of [-1, 1]) {
    trazo(l, 'corte', [[s * x(0, 0), 0], [s * x(enPunta, 0), enPunta]]);
    trazo(l, 'corte', [[s * x(0, ANCHO_CINTA), 0], [s * x(enPunta, ANCHO_CINTA), enPunta], [s * RADIO, punta]]);
  }
  for (const radio of [RADIO, RADIO - .8]) l.circulos.push({ capa: 'corte', x: 0, y: punta, r: radio });
  // El borde de arriba de la cordura, interrumpido donde pasa el asa.
  const cruce = x(yc, ANCHO_CINTA);
  if (yc < punta) { linea(l, 'referencias', -W, yc, -cruce, yc); linea(l, 'referencias', cruce, yc, W, yc); } else linea(l, 'referencias', -W, yc, W, yc);
  linea(l, 'referencias', W, yc, W + dx, yc + dy);
  // Por detrás, el borde también se corta en el asa si pasa a esa altura.
  const detras = yc + dy; linea(l, 'referencias', -W, yc, -W + dx, detras);
  const paso = detras < techo ? Math.max(RADIO, x(detras, ANCHO_CINTA)) : 0;
  if (paso && -W + dx < -paso) { linea(l, 'referencias', -W + dx, detras, -paso, detras); linea(l, 'referencias', paso, detras, W + dx, detras); }
  else linea(l, 'referencias', Math.max(-W + dx, paso), detras, W + dx, detras);
  // Las asas de mano, donde las marcan las escuadras.
  const a = m.alLargo, b = m.alAncho, lado = (u: number, h: number): Punto => [W + dx * (.5 + u / r.ancho), h + dy * (.5 + u / r.ancho)];
  trazo(l, 'ejes', [[-a.medio, a.alto], [a.medio, a.alto], [a.medio, a.alto - ANCHO_CINTA], [-a.medio, a.alto - ANCHO_CINTA]], true);
  trazo(l, 'ejes', [lado(-b.medio, b.alto), lado(b.medio, b.alto), lado(b.medio, b.alto - ANCHO_CINTA), lado(-b.medio, b.alto - ANCHO_CINTA)], true);

  cota(-W, 0, -W, H, -W - 2.5 * T);
  if (asa) cota(-W, H, -W, H + asa, -W - 2.5 * T);
  cota(-W, 0, W, 0, -2.5 * T);
  // El ancho va en escorzo: una cota mediría lo dibujado, así que se escribe.
  texto(`ANCHO ${numero(r.ancho)}`, W + dx / 2 + .8 * T, dy / 2 - 1.3 * T);
  const xt = W + dx + 2.5 * T;
  const rotulos: Array<[string, Punto, number]> = [
    ['ANILLA', [RADIO, punta], punta + T],
    ['CORDURA', [W + dx, H + dy + CORDURA_VISTA * .55], H + dy + CORDURA_VISTA * .55],
    ['ASA AL ANCHO', lado(b.medio * .8, b.alto - ANCHO_CINTA / 2), b.alto + dy],
    ['ASA AL LARGO', [a.medio, a.alto - ANCHO_CINTA / 2], a.alto - ANCHO_CINTA],
    ['CINTA LARGA', [x(H * .35, ANCHO_CINTA), H * .35], H * .4],
  ];
  let tope = Infinity;
  for (const [valor, hasta, alto] of rotulos) { const y = Math.min(alto, tope) - T / 2; llamada(valor, xt, y, hasta); tope = y + T / 2 - 2 * T; }
  const x0 = -W - 4 * T, x1 = xt + Math.max(...rotulos.map(([v]) => anchoArial(v, T))) + T;
  ['LA CINTA LARGA PASA POR DEBAJO', 'Y HACE LAS DOS ASAS'].forEach((v, i) => texto(v, (x0 + x1) / 2, -(5 + 1.6 * i) * T, { centrado: true }));
  return { lienzo: l, zona: { x0, x1, y0: Math.min(-7.6 * T, tope), y1: Math.max(techo, detras) + 1.5 * T } };
}

/** El cuerpo, la funda del tablero y la cordura, tal como se cortan, con lo terminado en rosa. */
export function vistaPiezasRectangular(r: Rectangular, T: number): Vista & { origenCuerpo: Punto } {
  if (r.modelo === 'BR4') return vistaPiezasCuatroAsas(r, T);
  const l = vacio(), { cuerpo, funda, cordura, m } = partes(r), { texto, cota } = herramientas(l, T);
  const [w, h, wf, hf, wc, hc] = [cuerpo.w, cuerpo.h, funda.w, funda.h, cordura.w, cordura.h].map(n => n / 10), eje = Math.max(w, wc) / 2, ox = eje - w / 2;
  piezaDerecha(l, cuerpo, ox, 0);
  const [p0, p1] = [ox + BOCA + r.alto, ox + w - BOCA - r.alto], [b0, b1] = [m.eje - r.largo / 2, m.eje + r.largo / 2];
  // Terminado: los dos costados, con su boca y sus costuras, y el fondo en medio.
  for (const [x0, x1] of [[ox + BOCA, p0], [p1, ox + w - BOCA]]) trazo(l, 'referencias', [[x0, COSTURA], [x1, COSTURA], [x1, h - COSTURA], [x0, h - COSTURA]], true);
  linea(l, 'referencias', p0, b0, p1, b0); linea(l, 'referencias', p0, b1, p1, b1);
  const muesca = [...new Set(cuerpo.entidades.lineas.filter(a => a.capa === 'DISCO1' && a.x1 === a.x2 && a.x1 > 0 && a.x1 < cuerpo.w).map(a => a.x1 / 10))].sort((a, b) => a - b);
  const hondo = Math.min(...cuerpo.entidades.lineas.filter(a => a.capa === 'DISCO1' && a.y1 === a.y2 && a.y1 > 0).map(a => a.y1 / 10));
  cota(ox, h, ox + w, h, h + 4.4 * T);
  cota(ox, h, ox + muesca[0], h, h + 2 * T); cota(ox + muesca[0], h, ox + muesca[1], h, h + 2 * T); cota(ox + muesca[1], h, ox + w, h, h + 2 * T);
  cota(ox + BOCA, 0, p0, 0, -2 * T); cota(p0, 0, p1, 0, -2 * T); cota(p1, 0, ox + w - BOCA, 0, -2 * T);
  cota(ox, 0, ox, h, ox - 2 * T);
  cota(ox + w, 0, ox + w, hondo, ox + w + 2 * T);
  texto('CUERPO', ox + w / 2, h + 6.6 * T, { centrado: true, h: 1.2 * T });
  const dentro = (valor: string, x: number, y: number, ancho: number, alto = Infinity) => {
    const letra = Math.min(1.2 * T, ancho * .85 / anchoArial(valor, 1), alto * .7);
    if (letra >= .7 * T) texto(valor, x, y, { centrado: true, h: letra });
  };
  dentro('FONDO', ox + w / 2, m.eje, p1 - p0, 2 * m.separa);

  const yf = -6 * T - hf;
  piezaDerecha(l, funda, ox, yf);
  cota(ox, yf, ox + wf, yf, yf - 2 * T); cota(ox + wf, yf, ox + wf, yf + hf, ox + wf + 2 * T);
  dentro('FUNDA', ox + wf / 2, yf + hf / 2 + T, wf * 1.1); dentro('DM', ox + wf / 2, yf + hf / 2 - T, wf);

  const yc = yf - 5 * T - hc, xc = eje - wc / 2;
  piezaDerecha(l, cordura, xc, yc);
  cota(xc, yc, xc + wc, yc, yc - 2 * T); cota(xc, yc, xc, yc + hc, xc - 2 * T);
  dentro('CORDURA', eje, yc + hc / 2, wc);
  return { lienzo: l, origenCuerpo: [ox, 0], zona: { x0: Math.min(ox, xc) - 3 * T, x1: Math.max(ox + w + 3.5 * T, xc + wc + T), y0: yc - 3 * T, y1: h + 8 * T } };
}

/** La cinta larga y, debajo, las de las asas de mano. */
export function vistaCintasRectangular(r: Rectangular, T: number): Vista {
  if (r.modelo === 'BR4') return vistaCintasCuatroAsas(r, T);
  const l = vacio(), { herrajes } = partes(r), { texto, cota } = herramientas(l, T), [larga, ...cortas] = herrajes.cintas;
  const cinta = (x: number, y: number, medida: number) => trazo(l, 'corte', [[x, y], [x + medida, y], [x + medida, y + ANCHO_CINTA], [x, y + ANCHO_CINTA]], true);
  // Sin medida confirmada se dibuja, pero no se acota.
  const largo = larga.medida ?? 400;
  cinta(0, 0, largo);
  if (larga.medida !== null) cota(0, 0, largo, 0, -1.8 * T);
  texto(larga.medida === null ? '1 CINTA LARGA: MEDIDA SIN CONFIRMAR' : `1 CINTA LARGA DE ${numero(larga.medida)} CM`, 0, ANCHO_CINTA + T);
  let x = 0; const y = -3.2 * T - ANCHO_CINTA;
  for (const [i, c] of cortas.entries()) {
    const valor = `${c.cantidad} DE ${numero(c.medida!)} CM, ${i ? 'AL ANCHO' : 'AL LARGO'}`;
    cinta(x, y, c.medida!); texto(valor, x + c.medida! + T, y + ANCHO_CINTA / 2 - T / 2);
    x += c.medida! + anchoArial(valor, T) + 4 * T;
  }
  return { lienzo: l, zona: { x0: -T, x1: Math.max(largo, x - 3 * T) + T, y0: y - T, y1: ANCHO_CINTA + 2.6 * T } };
}

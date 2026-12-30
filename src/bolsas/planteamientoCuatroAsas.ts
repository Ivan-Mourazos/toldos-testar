import { anchoArial } from '../domain/corteLona/texto.js';
import type { Punto } from '../puertas/tipos.ts';
import { piezasBolsa } from './piezas.ts';
import { herramientas, linea, numero, piezaDerecha, trazo, vacio, type Vista } from './planteamiento.ts';
import type { Rectangular } from './planteamientoRectangular.ts';

/** En las BR4 se marca un canto de la cinta centrada. La distancia al eje da la mitad del ancho. */
function partes(r: Rectangular) {
  const { piezas: [banda, frente, otro, cordura], herrajes } = piezasBolsa(r, 'normal');
  const marca = banda.entidades.lineas.find(a => a.capa === 'ROTULADOR' && Math.abs(a.x2 - a.x1) > banda.w / 2)!;
  const media = (marca.y1 - banda.h / 2) / 10;
  return { banda, frente, otro, cordura, herrajes, media, boca: marca.x1 / 10 };
}

// Las fichas y los dos pedidos rotulan «ASAS: 30 CM». El perfil cerrado del pedido no está a esa escala.
const ASA = 30;
const DOBLADILLO = 4, COSTURA = 1;

export function notasCuatroAsas(r: Rectangular) {
  const { frente, boca } = partes(r);
  const solape = (frente.w / 10 - r.largo) / 2;
  return [`4 ASAS DE ${ASA} CM`, `BOCAS: B.N. (${numero(boca)})`, `FRENTES: SOLDADURA · SOLAPE ${numero(solape)} CM`];
}

/** De pie, abierta para ver las cuatro asas. */
export function vistaBolsaCuatroAsas(r: Rectangular, T: number): Vista {
  const l = vacio(), { texto, cota, llamada } = herramientas(l, T), { media, cordura } = partes(r);
  const W = r.largo, H = r.alto, A = r.ancho;
  const giro = 35 * Math.PI / 180, dx = A * .65 * Math.cos(giro), dy = A * .65 * Math.sin(giro);
  // Como en el resto de las bolsas, la cordura pierde 4 cm de dobladillo y 1 de costura.
  const yc = H + cordura.h / 10 - DOBLADILLO - COSTURA;
  trazo(l, 'corte', [[0, H], [0, 0], [W, 0], [W + dx, dy], [W + dx, H + dy]]);
  linea(l, 'corte', W, 0, W, H);
  for (const [x, y] of [[0, H], [W, H], [W + dx, H + dy]]) linea(l, 'referencias', x, y, x, y + yc - H);

  // Cada cara lleva la cinta en el centro. Los cantos de atrás se ven desde la boca.
  const cara = (x: number, y: number, ax: number, ay: number, largo: number, delante: boolean) => {
    const punto = (s: number, h: number): Punto => [x + ax * (.5 + s / largo), y + ay * (.5 + s / largo) + h];
    for (const signo of [-1, 1]) {
      const borde = signo * media, extremo = signo * largo / 2;
      // En la cara de atrás, la cinta del frente y la del costado tapan parte de la boca.
      if (!delante && ax === W) {
        const centro = signo < 0 ? W / 2 : W + dx / 2, radio = signo < 0 ? media : media * dx / A;
        linea(l, 'ejes', ...punto(extremo, H), centro + signo * radio, y + H);
        linea(l, 'ejes', centro - signo * radio, y + H, ...punto(borde, H));
      } else linea(l, delante ? 'corte' : 'ejes', ...punto(extremo, H), ...punto(borde, H));
      linea(l, 'referencias', ...punto(extremo, yc), ...punto(borde, yc));
      linea(l, 'corte', ...punto(borde, delante ? 0 : H), ...punto(borde, H + ASA - media));
    }
    const vuelta: Punto[] = Array.from({ length: 17 }, (_, i) => {
      const a = i * Math.PI / 16;
      return punto(media * Math.cos(a), H + ASA - media + media * Math.sin(a));
    });
    trazo(l, 'corte', vuelta);
  };
  cara(0, 0, W, 0, W, true);
  cara(W, 0, dx, dy, A, true);
  cara(dx, dy, W, 0, W, false);
  cara(0, 0, dx, dy, A, false);

  cota(0, 0, 0, H, -2.5 * T);
  cota(0, 0, W, 0, -2.5 * T);
  texto(`ANCHO ${numero(A)}`, W + dx / 2, dy / 2 - 1.5 * T);
  const xt = W + dx + 2.5 * T;
  llamada('CORDURA', xt, yc + dy - T, [W + dx, yc + dy - 2 * T]);
  llamada('CINTA LARGA', xt, H * .75 + dy, [W + dx * (.5 + media / A), H * .75 + dy / 2]);
  llamada('CINTA CORTA', xt, H * .35 + dy, [W / 2 + media, H * .35]);
  return { lienzo: l, zona: { x0: -4 * T, x1: xt + anchoArial('CINTA LARGA', T) + T, y0: -4 * T, y1: H + ASA + dy + 2 * T } };
}

/** Banda desplegada, frentes con la boca arriba y cordura. Cada pieza conserva sus propias marcas. */
export function vistaPiezasCuatroAsas(r: Rectangular, T: number): Vista & { origenCuerpo: Punto } {
  const l = vacio(), { texto, cota } = herramientas(l, T), { banda, frente, otro, cordura, boca } = partes(r);
  const w = banda.w / 10, h = banda.h / 10, eje = w / 2, pliegue = boca + r.alto;
  piezaDerecha(l, banda, 0, 0);
  for (const x of [boca, pliegue, w - pliegue, w - boca]) linea(l, 'referencias', x, 0, x, h);
  cota(0, h, w, h, h + 2 * T);
  cota(0, 0, 0, h, -2 * T);
  cota(boca, 0, pliegue, 0, -2 * T);
  cota(pliegue, 0, w - pliegue, 0, -2 * T);
  cota(w - pliegue, 0, w - boca, 0, -2 * T);
  texto('COSTADOS Y FONDO', eje, h + 4.5 * T, { centrado: true, h: 1.2 * T });

  const wf = frente.w / 10, hf = frente.h / 10, margen = (wf - r.largo) / 2, yf = -9 * T - hf;
  for (const [i, p] of [frente, otro].entries()) {
    const x = eje + (i ? 2 * T : -wf - 2 * T), x0 = x + margen, x1 = x + wf - margen;
    piezaDerecha(l, p, x, yf);
    const y0 = yf + hf - boca - r.alto, y1 = yf + hf - boca;
    trazo(l, 'referencias', [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true);
    cota(x, yf, x + wf, yf, yf - 2 * T);
    const lado = i ? x + wf : x;
    cota(lado, yf, lado, yf + hf, lado + (i ? 2 : -2) * T);
    texto('FRENTE', x + wf / 2, yf + hf + 2 * T, { centrado: true, h: 1.2 * T });
  }

  const wc = cordura.w / 10, hc = cordura.h / 10, xc = eje - wc / 2, yc = yf - 6 * T - hc;
  piezaDerecha(l, cordura, xc, yc);
  const inicio = xc + wc - 2 * (r.largo + r.ancho);
  trazo(l, 'referencias', [[xc + wc, yc + COSTURA], [inicio, yc + COSTURA], [inicio, yc + hc - DOBLADILLO], [xc + wc, yc + hc - DOBLADILLO]]);
  cota(xc, yc, xc + wc, yc, yc - 2 * T);
  cota(xc, yc, xc, yc + hc, xc - 2 * T);
  texto('CORDURA', eje, yc + hc / 2, { centrado: true, h: 1.2 * T });
  const mitad = Math.max(w / 2, wc / 2, wf + 2 * T);
  return { lienzo: l, origenCuerpo: [0, 0], zona: { x0: eje - mitad - 4 * T, x1: eje + mitad + 4 * T, y0: yc - 4 * T, y1: h + 6 * T } };
}

/** La cinta larga recorre la banda y la corta cruza los dos frentes. */
export function vistaCintasCuatroAsas(r: Rectangular, T: number): Vista {
  const l = vacio(), { texto, cota } = herramientas(l, T), { herrajes, media } = partes(r);
  const h = 2 * media, paso = h + 4.6 * T;
  for (const [i, { cantidad, medida, tramos }] of herrajes.cintas.entries()) {
    const y = -i * paso, largo = medida!;
    trazo(l, 'corte', [[0, y], [largo, y], [largo, y + h], [0, y + h]], true);
    let x = 0;
    for (const tramo of tramos!) {
      if (x) linea(l, 'ROTULADOR', x, y, x, y + h);
      cota(x, y, x + tramo, y, y - 1.8 * T);
      x += tramo;
    }
    texto(`${cantidad} CINTA ${i ? 'CORTA' : 'LARGA'} DE ${numero(largo)} CM`, 0, y + h + .7 * T);
  }
  return { lienzo: l, zona: { x0: -T, x1: herrajes.cintas[0].medida! + T, y0: -paso - 2.5 * T, y1: h + 2.2 * T } };
}

import { escribirDxfPlano } from '../domain/corteLona/presentacion.js';
import { awningLetter } from '../domain/awningCompleteness.js';
import { anchoArial, textoSeguro } from '../domain/corteLona/texto.js';
import { lienzoAMetros, origenCorte, sumarLienzo } from '../puertas/planoEnrollable.ts';
import { herrajesBolsa } from './herrajes.ts';
import { trasladar } from './individual.ts';
import { girada, type CortePedido, type LineaBolsas, type RolloBolsas } from './pedido.ts';
import { numero, vacio, vistaBolsa, vistaCintas, vistaPiezas, type Vista, type Zona } from './planteamiento.ts';
import { vistaBolsaRectangular, vistaCintasRectangular, vistaPiezasRectangular } from './planteamientoRectangular.ts';
import { nombreReferencia } from './referencia.ts';
import type { PiezaPuesta } from './rollo.ts';
import type { PiezaBolsa } from './tipos.ts';

export interface CabeceraBolsas { pedido: string; cliente: string; tecnico: string; revisor: string; fecha: string }
/** `letra`: la del pedido, cuando no se dibujan todas sus bolsas. */
export type LineaPlano = LineaBolsas & { of: string; letra?: string };
/** Con una sola bolsa no hacen falta letras. */
export const letrasBolsas = (lineas: LineaPlano[]) => lineas.length > 1 || lineas[0]?.letra ? lineas.map((l, i) => l.letra ?? awningLetter(i)) : null;

/** Sitio de cada vista en la A4, en mm de papel: x0, y0, x1, y1. La bolsa manda; el cajetín queda libre abajo a la derecha. */
const SITIO = { bolsa: [12, 42, 98, 170], cintas: [12, 12, 184, 37], piezas: [101, 41, 201, 198], corte: [206, 41, 286, 191] } as const;
type Sitio = readonly [number, number, number, number];
/** Letra de las vistas en papel, en mm. */
const LETRA = 2.5;
/** Cm de modelo entre las vistas del dibujo: una ventana no enseña la de al lado. */
const ENTRE_VISTAS = 60;

export const tituloBolsa = ({ referencia, patron, cantidad }: LineaBolsas) =>
  `${'largo' in referencia ? `${referencia.modelo} ${[referencia.largo, referencia.ancho, referencia.alto].map(numero).join(' × ')}` : nombreReferencia(referencia)}${patron === 'reforzado' && !('largo' in referencia) ? ' REFORZADA' : ''} · ${cantidad} ${cantidad === 1 ? 'UNIDAD' : 'UNIDADES'}`;
const NOMBRES: Record<PiezaBolsa['clave'], [string, string]> = {
  cuerpo: ['CUERPO', 'CUERPOS'], funda: ['FUNDA', 'FUNDAS'], banda: ['COSTADOS Y FONDO', 'COSTADOS Y FONDO'], frente: ['FRENTE', 'FRENTES'],
  fondo: ['FONDO', 'FONDOS'], 'fondo-interior': ['FONDO INTERIOR', 'FONDOS INTERIORES'], cordura: ['CORDURA', 'CORDURAS'],
};
/** Lo que lleva el rollo, en renglones que caben a lo ancho de su sitio. */
function recuento({ puestas }: RolloBolsas): string[] {
  const n = new Map<PiezaBolsa['clave'], number>();
  for (const { pieza } of puestas) n.set(pieza.clave, (n.get(pieza.clave) ?? 0) + 1);
  return (Object.keys(NOMBRES) as PiezaBolsa['clave'][]).filter(k => n.has(k)).map(k => `${n.get(k)} ${NOMBRES[k][n.get(k) === 1 ? 0 : 1]}`)
    .reduce<string[]>((rs, v) => { const ultimo = rs.at(-1); return ultimo && ultimo.length + v.length < 30 ? [...rs.slice(0, -1), `${ultimo} + ${v}`] : [...rs, v]; }, []);
}

/** Dónde cabe la letra de la bolsa en una pieza del rollo, en cm: el centro y el alto del hueco libre de rayas. */
export function sitioLetra(p: PiezaPuesta): { x: number; y: number; hueco: number } {
  const { pieza } = p;
  let [x, y, hueco] = [pieza.w / 2, pieza.h / 2, Math.min(pieza.w, pieza.h) * .5];
  if (pieza.forma === 'curva') { const [a, b] = pieza.entidades.arcos; x = a.x; y = a.y + (a.r + b.r) / 2; hueco = Math.abs(a.r - b.r) * .7; }
  // Entre las dos asas, del bajo a la reflectante.
  if (pieza.forma === 'rectangulo' && pieza.clave === 'cuerpo') {
    const [bajo, reflectante] = pieza.entidades.lineas.filter(l => l.capa === 'ROTULADOR' && l.y1 === l.y2 && Math.abs(l.x2 - l.x1) > pieza.w / 2).map(l => l.y1).sort((a, b) => a - b);
    y = (bajo + reflectante) / 2; hueco = (reflectante - bajo) * .75;
  }
  // En las BR4 el centro lleva la flecha que señala el lado de la cinta.
  if (pieza.clave === 'banda') { y = pieza.h / 4; hueco = pieza.h * .38; }
  if (pieza.clave === 'frente') { x = pieza.w / 4; hueco = pieza.w * .35; }
  if (pieza.forma === 'cruz') hueco = 200;
  const [t] = trasladar(girada({ lineas: [], arcos: [], circulos: [], textos: [{ capa: 'texto', x, y, h: 1, valor: '' }] }, p), p.x, p.y).textos;
  return { x: t.x / 10, y: t.y / 10, hueco: hueco / 10 };
}

/** El mismo corte que va a la máquina (mm → cm), con lo que lleva y el largo y el ancho que ocupa cada rollo. */
function vistaCorte({ rollos }: CortePedido, letras: string[] | null, T: number): Vista {
  const l = vacio(), rotulos = rollos.map(r => [textoSeguro(r.titulo), ...recuento(r)]);
  const ancho = Math.max(...rollos.map(r => r.largo / 10), ...rotulos.flat().map(v => anchoArial(v, T)));
  let techo = 0, fondo = 0;
  for (const [i, r] of rollos.entries()) {
    if (i) techo -= (4 + 1.6 * rotulos[i].length) * T;
    const largo = r.largo / 10, ocupado = Math.max(...r.puestas.map(p => p.y + p.h)) / 10, y = techo - ocupado, e = r.entidades;
    l.lineas.push(...e.lineas.map(a => ({ ...a, x1: a.x1 / 10, y1: y + a.y1 / 10, x2: a.x2 / 10, y2: y + a.y2 / 10 })));
    l.arcos.push(...e.arcos.map(a => ({ ...a, x: a.x / 10, y: y + a.y / 10, r: a.r / 10 })));
    l.circulos.push(...e.circulos.map(a => ({ ...a, x: a.x / 10, y: y + a.y / 10, r: a.r / 10 })));
    // El orillo no se corta, pero sin él las piezas de abajo se ven abiertas. En «cotas», que nunca va a la máquina ni avisa.
    l.lineas.push({ capa: 'cotas', x1: 0, y1: y, x2: largo, y2: y });
    l.textos.push(...rotulos[i].map((valor, k) => ({ capa: 'texto', valor, x: 0, y: techo + (.8 + 1.6 * (rotulos[i].length - 1 - k)) * T, h: T })));
    // Con varias bolsas, cada pieza lleva la letra de la suya, la misma que encabeza su hoja.
    if (letras) r.puestas.forEach((p, k) => { const s = sitioLetra(p); l.textos.push({ capa: 'texto', valor: letras[r.deLinea[k]], x: s.x, y: y + s.y, h: Math.min(T, s.hueco), centrado: true }); });
    const cota = (x1: number, y1: number, x2: number, y2: number, d: number, valor: number) =>
      l.cotas.push({ capa: 'cotas', estilo: 'XERAL', x1, y1, x2, y2, d, giro: x1 === x2 ? 90 : 0, valor, alturaTexto: T / 100, alPunto: true });
    cota(0, y, largo, y, y - 1.6 * T, largo); cota(0, y, 0, y + ocupado, -1.6 * T, ocupado);
    fondo = y - 2.6 * T; techo = y;
  }
  return { lienzo: l, zona: { x0: -2.6 * T, x1: ancho + T, y0: fondo, y1: (.8 + 1.6 * rotulos[0].length) * T } };
}

type VistaAjustada = Vista & { escala: number };
/** Busca la letra que en papel mide `LETRA` con la vista lo más grande posible en su sitio. */
function ajustar(dibujar: (T: number) => Vista, [x0, y0, x1, y1]: Sitio): VistaAjustada {
  const escala = ({ zona: z }: Vista) => Math.min((x1 - x0) / (z.x1 - z.x0), (y1 - y0) / (z.y1 - z.y0));
  let T = 1, v = dibujar(T);
  for (let i = 0; i < 40; i++) { T = (T + LETRA / escala(v)) / 2; v = dibujar(T); }
  return { ...v, escala: escala(v) };
}
function vistasBolsa({ referencia: r, patron }: LineaBolsas) {
  const [bolsa, piezas, cintas] = 'largo' in r
    ? [(T: number) => vistaBolsaRectangular(r, T), (T: number) => vistaPiezasRectangular(r, T), (T: number) => vistaCintasRectangular(r, T)]
    : [(T: number) => vistaBolsa(r, patron, T), (T: number) => vistaPiezas(r, patron, T), (T: number) => vistaCintas(r, patron, T)];
  return { bolsa: ajustar(bolsa, SITIO.bolsa), piezas: ajustar(piezas, SITIO.piezas), cintas: ajustar(cintas, SITIO.cintas) };
}

const enMetros = (z: Zona, ox: number, oy: number): Zona => ({ x0: ox + z.x0 / 100, x1: ox + z.x1 / 100, y0: oy + z.y0 / 100, y1: oy + z.y1 / 100 });
function ventana({ escala: s }: VistaAjustada, z: Zona, [x0, y0, x1, y1]: Sitio, arriba = false) {
  const escala = s * 100, ancho = (z.x1 - z.x0) * escala, alto = (z.y1 - z.y0) * escala;
  return { z, giro: 0, escala, ancho, alto, centro: arriba ? [x0 + ancho / 2, y1 - alto / 2] : [(x0 + x1) / 2, (y0 + y1) / 2] };
}

/** El plano de un pedido: una hoja A4 por bolsa, con la bolsa de pie, sus piezas, el corte del pedido y el cajetín. */
export function escribirPlanoBolsas(lineas: LineaPlano[], corte: CortePedido, cabecera: CabeceraBolsas): string {
  if (!lineas.length) throw new Error('El pedido no tiene bolsas.');
  // Las letras del corte van por el orden de las líneas: con otro, dirían la bolsa de al lado.
  const clave = (v: LineaBolsas) => `${nombreReferencia(v.referencia)} ${v.patron} ${v.cantidad} ${v.color}`;
  if (lineas.map(clave).join() !== corte.lineas.map(clave).join()) throw new Error('El corte no es el de estas bolsas.');
  const l = vacio(), letras = letrasBolsas(lineas);
  // En el modelo, una bolsa debajo de otra: la bolsa, a su derecha las piezas y debajo las cintas.
  let techo = 0;
  const hojas = lineas.map(linea => {
    const v = vistasBolsa(linea), arriba = Math.max(v.bolsa.zona.y1, v.piezas.zona.y1), y = techo - arriba;
    const dx = v.bolsa.zona.x1 - v.piezas.zona.x0 + ENTRE_VISTAS, ex = v.bolsa.zona.x0 - v.cintas.zona.x0;
    const ey = Math.min(v.bolsa.zona.y0, v.piezas.zona.y0) - v.cintas.zona.y1 - ENTRE_VISTAS;
    sumarLienzo(l, v.bolsa.lienzo, 0, y); sumarLienzo(l, v.piezas.lienzo, dx, y); sumarLienzo(l, v.cintas.lienzo, ex, y + ey);
    techo = y + ey + v.cintas.zona.y0 - 2 * ENTRE_VISTAS;
    const zona = (z: Zona, x: number, yy: number) => enMetros(z, 100 + x / 100, 100 + yy / 100);
    return { linea, v, zb: zona(v.bolsa.zona, 0, y), zp: zona(v.piezas.zona, dx, y), zt: zona(v.cintas.zona, ex, y + ey) };
  });
  const union = (zs: Zona[]): Zona => ({ x0: Math.min(...zs.map(z => z.x0)), x1: Math.max(...zs.map(z => z.x1)), y0: Math.min(...zs.map(z => z.y0)), y1: Math.max(...zs.map(z => z.y1)) });
  const toldos = union(hojas.flatMap(h => [h.zb, h.zp, h.zt]));
  const c = ajustar(T => vistaCorte(corte, letras, T), SITIO.corte), [ox, oy] = origenCorte(toldos, c.zona), zc = enMetros(c.zona, ox, oy);
  const colores = [...new Set(lineas.map(v => v.color.trim().toUpperCase()))].join(' / ');
  return escribirDxfPlano({ ...lienzoAMetros(l, 100, 100), corte: lienzoAMetros(c.lienzo, ox, oy), zonas: { toldos, corte: zc }, soloVentanasDeclaradas: true,
    presentacion: { textos: [], lineas: [[[203.5, 38], [203.5, 199.9]]] },
    hojas: hojas.map(({ linea, v, zb, zp, zt }, i) => {
      const titulo = `${letras ? `${letras[i]} · ` : ''}${tituloBolsa(linea)}`;
      return { nombre: `${letras ? `${letras[i]} ` : ''}${nombreReferencia(linea.referencia)}`, zona: union([zb, zp, zt]), cajetin: { OF: linea.of, HOJA: `${i + 1}/${lineas.length}` },
        ventanas: { 2: ventana(v.bolsa, zb, SITIO.bolsa), 3: ventana(c, zc, SITIO.corte, true), 4: ventana(v.piezas, zp, SITIO.piezas), 5: ventana(v.cintas, zt, SITIO.cintas, true) },
        textos: [{ valor: titulo, x: 12, y: 198, h: Math.min(4.5, 86 / anchoArial(titulo, 1)), ancho: 88 }, { valor: herrajesBolsa(linea).join('\n'), x: 12, y: 190, h: 2.8, ancho: 88 },
          { valor: 'CORTE DEL PEDIDO', x: 206, y: 198, h: 3, ancho: 80 }] };
    }) },
  { pedido: cabecera.pedido, of: lineas[0].of, cliente: textoSeguro(cabecera.cliente), tecnico: textoSeguro(cabecera.tecnico), revisor: textoSeguro(cabecera.revisor),
    fecha: cabecera.fecha.split('-').reverse().map((v, i) => i === 2 ? v.slice(2) : v).join('/'), pagina: '1/1',
    material: textoSeguro(`PVC 900 GR ${colores} + CORDURA`), subtitulo: 'BOLSA DE ELEVACIÓN' }).dxf;
}

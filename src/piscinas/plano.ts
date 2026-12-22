import { ALTO_CAJETIN, SITIO_CAJETIN } from '../domain/corteLona/cajetin.js';
import { escribirDxfPlano, margenRecuadro } from '../domain/corteLona/presentacion.js';
import { textoSeguro } from '../domain/corteLona/texto.js';
import { corteEnPlano } from '../puertas/corteEnPlano.ts';
import { sumarLienzo } from '../puertas/lienzo.ts';
import { colorOpcionesDxf, tieneOpciones } from '../puertas/opcionesRestos.ts';
import { bloqueFlechaEnrollable, lienzoAMetros, type LienzoEnrollable } from '../puertas/planoEnrollable.ts';
import type { CortePuertas } from '../puertas/tipos.ts';
import { dibujarAlzadoPiscina } from './alzado.ts';
import { generarCortePiscinas, type CortePiscinas } from './corte.ts';
import { dibujarEmpates } from './empates.ts';
import type { PedidoPiscinas } from './tipos.ts';

export interface Zona { x0: number; y0: number; x1: number; y1: number }
type Lienzo = LienzoEnrollable;
const vacio = (): Lienzo => ({ lineas: [], polilineas: [], textos: [], cotas: [], inserciones: [], sombreados: [], arcos: [], circulos: [] });
const mover = (z: Zona, dx: number, dy: number): Zona => ({ x0: z.x0 + dx, x1: z.x1 + dx, y0: z.y0 + dy, y1: z.y1 + dy });
const juntar = (zs: Zona[]): Zona => ({ x0: Math.min(...zs.map(z => z.x0)), y0: Math.min(...zs.map(z => z.y0)),
  x1: Math.max(...zs.map(z => z.x1)), y1: Math.max(...zs.map(z => z.y1)) });
const ml = (mm: number) => `${(mm / 1000).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ML`;

/** Cm entre dibujos vecinos del modelo: ninguna ventana enseña el de al lado. */
const ENTRE_DIBUJOS = 300;
const ALTO_ROTULO = 20;

/** El corte de una lona, tal cual va a la máquina, con sus cotas; el rollo empieza en (0, 0). */
export function dibujarCortePiscina(c: CortePuertas): { lienzo: Lienzo; zona: Zona } {
  const l = vacio(), largo = c.largo / 10, alto = c.anchoRollo / 10;
  // Un rollo largo sale más pequeño en la hoja: sus cotas crecen con él.
  const T = Math.max(ALTO_ROTULO, largo / 80);
  const e = corteEnPlano(c, 0);
  l.lineas.push(...e.lineas); l.arcos.push(...e.arcos); l.circulos.push(...e.circulos); l.textos.push(...e.textos);
  // El rollo, para que se vea dónde está el orillo aunque la máquina no lo corte.
  l.polilineas.push({ capa: 'borrar', cerrada: true, puntos: [[0, 0], [largo, 0], [largo, alto], [0, alto]] });
  const cota = (x1: number, y1: number, x2: number, y2: number, d: number) => l.cotas.push({ capa: 'cotas', estilo: 'XERA 20',
    x1, y1, x2, y2, d, alturaTexto: T / 100, giro: x1 === x2 ? 90 : 0, valor: Math.hypot(x2 - x1, y2 - y1) });
  const tramos = c.colocadas.map(t => [t.x / 10, t.x / 10 + t.pieza.ancho]).sort((a, b) => a[0] - b[0]);
  // Uno detrás de otro, el largo de cada paño; encajados en oblicuo, solo el total.
  const seguidos = tramos.length > 1 && tramos.every((t, i) => !i || t[0] >= tramos[i - 1][1] - .1);
  if (seguidos) for (const [a, b] of tramos) cota(a, 0, b, 0, -1.5 * T);
  // Un paño tan pequeño que su nombre no se lee dentro lo lleva debajo del rollo, con una raya hasta él.
  const pequenos = c.colocadas.filter(t => (e.textos.find(x => x.valor === t.pieza.nombre)?.h ?? 0) < T / 2);
  for (const { pieza, x, y } of pequenos) {
    const cx = x / 10 + pieza.contorno.reduce((s, p) => s + p[0], 0) / pieza.contorno.length;
    const cy = y / 10 + pieza.contorno.reduce((s, p) => s + p[1], 0) / pieza.contorno.length;
    l.lineas.push({ capa: 'referencia-1', x1: cx, y1: cy, x2: cx, y2: -T / 2 });
    l.textos.push({ capa: 'referencia-1', valor: pieza.nombre, x: cx, y: -1.2 * T, h: T, centrado: true });
  }
  const abajo = (seguidos ? -3.5 : -1.5) * T - (pequenos.length ? 1.5 * T : 0);
  cota(0, 0, largo, 0, abajo);
  cota(0, 0, 0, alto, -1.5 * T);
  const techo = Math.max(alto, ...l.textos.map(t => t.y + t.h));
  return { lienzo: l, zona: { x0: -3 * T, y0: abajo - 1.5 * T, x1: largo + T, y1: techo + T / 2 } };
}

const HOJA: Zona = { x0: 10, y0: 11, x1: 287.1, y1: 199.9 };
const CAJETIN = { x: SITIO_CAJETIN[0] - 3, y: SITIO_CAJETIN[1] + ALTO_CAJETIN + 3 };
const TITULO = 5, AIRE = 4;
const escala = (z: Zona, r: Zona) => Math.min((r.x1 - r.x0) / (z.x1 - z.x0), (r.y1 - r.y0) / (z.y1 - z.y0));

/**
 * El sitio en el A4 de cada vista: el dibujo a la izquierda, los empates a su derecha y el corte debajo, a todo el ancho
 * sobre el cajetín o a su izquierda. Se prueban las divisiones y gana la que enseña todo más grande; el dibujo pesa doble.
 */
export function repartirHojaPiscina(dibujo: Zona, empates: Zona | null, corte: Zona | null): { dibujo: Zona; empates: Zona | null; corte: Zona | null } {
  let mejor: { nota: number; r: { dibujo: Zona; empates: Zona | null; corte: Zona | null } } | null = null;
  for (const lado of [false, true]) for (let alto = corte ? 22 : 0; alto <= (corte ? 110 : 0); alto += 1) {
    const base = lado || !corte ? HOJA.y0 : CAJETIN.y;
    const rc = corte ? { x0: HOJA.x0, x1: lado ? CAJETIN.x : HOJA.x1, y0: base, y1: base + alto } : null;
    const suelo = Math.max(rc ? rc.y1 + TITULO + AIRE : HOJA.y0, lado || !corte ? CAJETIN.y : 0);
    for (let x = empates ? .3 : 1; x <= (empates ? .8 : 1); x += .02) {
      const corteX = HOJA.x0 + (HOJA.x1 - HOJA.x0) * x;
      const rd = { ...HOJA, y0: suelo, x1: empates ? corteX - AIRE / 2 : HOJA.x1 };
      const re = empates ? { ...HOJA, y0: suelo, x0: corteX + AIRE / 2, y1: HOJA.y1 - TITULO } : null;
      const nota = 2 * Math.log(escala(dibujo, rd)) + (re ? Math.log(escala(empates!, re)) : 0) + (rc ? Math.log(escala(corte!, rc)) : 0);
      if (!mejor || nota > mejor.nota + 1e-9) mejor = { nota, r: { dibujo: rd, empates: re, corte: rc } };
    }
  }
  return mejor!.r;
}

/** La vista a la mayor escala que cabe en su sitio: centrada, o arriba a la izquierda si lleva título encima. */
function ventana(z: Zona, r: Zona, conTitulo: boolean) {
  const s = escala(z, r), ancho = (z.x1 - z.x0) * s, alto = (z.y1 - z.y0) * s;
  return { z, ancho, alto, centro: conTitulo ? [r.x0 + ancho / 2, r.y1 - alto / 2] : [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2] };
}

/** El plano DWG de las piscinas: una hoja por lona con su dibujo, cómo se empatan los paños y el corte. */
export function escribirPlanoPiscinas({ pedido, cabecera, calculado }: {
  pedido: PedidoPiscinas;
  cabecera: { cliente: string; tecnico: string; revisor: string; fecha: string };
  /** El corte ya calculado con este mismo pedido, para no repetirlo. */
  calculado?: CortePiscinas;
}): string {
  const { lonas } = calculado ?? generarCortePiscinas(pedido);
  const dibujos = vacio(), empates = vacio(), cortes = vacio();
  let xd = 0, xe = 0, yc = 0;
  const partes = lonas.map(({ id, letra, calculo, cortes: suyos }) => {
    const ficha = pedido.elementos.find(e => e.id === id)!.input;
    const d = dibujarAlzadoPiscina(ficha, calculo, letra, lonas.length > 1);
    const dibujo = mover(d.zona, xd - d.zona.x0, -d.zona.y1);
    sumarLienzo(dibujos, d.lienzo, xd - d.zona.x0, -d.zona.y1);
    xd = dibujo.x1 + ENTRE_DIBUJOS;

    // Con dos opciones de corte, cada una con su vista de empates: los paños no son los mismos.
    const vistas = suyos.flatMap((c, i) => {
      const elegido = suyos.length > 1 ? calculo.repartos[i] : calculo.reparto;
      const v = dibujarEmpates(ficha, { ...calculo, reparto: elegido }, letra);
      if (!v) return [];
      const zona = { ...v.zona };
      if (tieneOpciones(c)) {
        v.lienzo.textos.push({ capa: 'texto', valor: `OPCIÓN ${i + 1}`, x: 0, y: zona.y1 + 1.5 * ALTO_ROTULO, h: 2 * ALTO_ROTULO });
        zona.y1 += 4 * ALTO_ROTULO;
      }
      sumarLienzo(empates, v.lienzo, xe - zona.x0, -zona.y1);
      const puesta = mover(zona, xe - zona.x0, -zona.y1);
      xe = puesta.x1 + 4 * ALTO_ROTULO;
      return [puesta];
    });
    if (vistas.length) xe += ENTRE_DIBUJOS;

    const rollos = suyos.map(c => {
      const v = dibujarCortePiscina(c), puesta = mover(v.zona, -v.zona.x0, yc - v.zona.y1);
      sumarLienzo(cortes, v.lienzo, -v.zona.x0, yc - v.zona.y1);
      yc = puesta.y0 - ALTO_ROTULO;
      return puesta;
    });
    if (rollos.length) yc -= ENTRE_DIBUJOS;
    return { ficha, letra, dibujo, empates: vistas.length ? juntar(vistas) : null, corte: rollos.length ? juntar(rollos) : null, largo: suyos[0]?.largo };
  });

  // De izquierda a derecha y alineados arriba: dibujo, empates y corte, cada uno en su recuadro. Los empates quedan fuera
  // del recuadro CORTE para que no lleguen a la máquina.
  const m = (z: Zona, x: number): Zona => ({ x0: x + z.x0 / 100, x1: x + z.x1 / 100, y0: 100 + z.y0 / 100, y1: 100 + z.y1 / 100 });
  const grupo = (cual: 'empates' | 'corte') => partes.flatMap(p => p[cual] ?? []);
  const zd = juntar(partes.map(p => p.dibujo)), ze = grupo('empates').length ? juntar(grupo('empates')) : null, zc = grupo('corte').length ? juntar(grupo('corte')) : { x0: 0, y0: -100, x1: 100, y1: 0 };
  // El recuadro del dibujo da el alto a los demás: baja hasta donde llegue el más alto.
  const dibujoM = m({ ...zd, y0: Math.min(zd.y0, ze?.y0 ?? 0) }, 100);
  const hueco = 2 * margenRecuadro(dibujoM, m(zc, 0))[0];
  const xEmpates = dibujoM.x1 + hueco, empatesM = ze && m(ze, xEmpates);
  const xCorte = empatesM ? empatesM.x1 + hueco : xEmpates, corteM = m(zc, xCorte);

  const hojas = partes.map((p, i) => {
    const sitio = repartirHojaPiscina(p.dibujo, p.empates, p.corte);
    const vistas = { 2: ventana(m(p.dibujo, 100), sitio.dibujo, false),
      ...(p.corte && sitio.corte ? { 3: ventana(m(p.corte, xCorte), sitio.corte, true) } : {}),
      ...(p.empates && sitio.empates ? { 4: ventana(m(p.empates, xEmpates), sitio.empates, true) } : {}) };
    const titulo = (valor: string, r: Zona) => ({ valor, x: r.x0, y: r.y1 + 1, h: 2.5, ancho: 0, ancla: 7 });
    return { nombre: `LONA ${p.letra}`, zona: m(p.dibujo, 100), ventanas: vistas,
      textos: [...(sitio.corte ? [titulo('CORTE', sitio.corte)] : []), ...(sitio.empates ? [titulo('CÓMO SE EMPATAN LOS PAÑOS', sitio.empates)] : [])],
      cajetin: { OF: p.ficha.of, HOJA: `${i + 1}/${partes.length}`,
        MATERIAL: textoSeguro(p.ficha.lona.nombre) + (p.largo ? ` · ${ml(p.largo)}` : '') } };
  });

  const enMetros = lienzoAMetros(dibujos, 100, 100);
  if (empatesM) {
    const e = lienzoAMetros(empates, xEmpates, 100);
    for (const k of Object.keys(e) as (keyof typeof e)[]) (enMetros[k] as unknown[]).push(...e[k]);
  }
  const unicos = (xs: string[]) => [...new Set(xs.filter(Boolean))].join(' / ');
  return colorOpcionesDxf(escribirDxfPlano({
    ...enMetros, corte: lienzoAMetros(cortes, xCorte, 100), corteDerecho: true,
    zonas: { toldos: dibujoM, corte: corteM, corteReal: corteM },
    recuadros: [['DIBUJO', dibujoM], ...(empatesM ? [['EMPATES', empatesM]] : []), ['CORTE', corteM]],
    hojas, presentacion: { ventanas: {}, textos: [] }, soloVentanasDeclaradas: true,
    bloques: [bloqueFlechaEnrollable], coloresModelo: { ejes: 23, borrar: 40, curv: 3 },
  }, {
    pedido: pedido.orderCode, of: unicos(partes.map(p => p.ficha.of)), cliente: textoSeguro(cabecera.cliente),
    tecnico: textoSeguro(cabecera.tecnico), revisor: textoSeguro(cabecera.revisor),
    fecha: cabecera.fecha.split('-').reverse().map((v, i) => i === 2 ? v.slice(2) : v).join('/'), pagina: '1/1',
    material: textoSeguro(unicos(partes.map(p => p.ficha.lona.nombre))), subtitulo: 'MEDIDAS EN CM · LONA DE PISCINA',
  }).dxf);
}

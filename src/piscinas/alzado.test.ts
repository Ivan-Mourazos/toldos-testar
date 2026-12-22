import { describe, expect, it } from 'vitest';
import { anchoArial } from '../domain/corteLona/texto.js';
import { geometriaCota } from '../domain/corteLona/presentacion.js';
import type { LienzoEnrollable } from '../puertas/planoEnrollable.ts';
import { dibujarAlzadoPiscina } from './alzado.ts';
import { calcularPiscina, contornoRejilla } from './calcular.ts';
import * as casos from './casos.ts';
import { ranurasDesague } from './desagues.ts';
import { caja, distancia, superficie } from './geometria.ts';
import { notaFabricacion } from './nota.ts';
import type { FichaPiscina, Punto, RejillaPiscina } from './tipos.ts';

const CAPAS_VALIDAS = new Set(['DISCO1', 'ejes', 'curv', 'ROTULADOR', 'CUTTER', 'referencia-1', 'cotas', 'texto']);

type Segmento = [Punto, Punto];
type Obb = [Punto, Punto, Punto, Punto];

/** Caja real (4 esquinas con su giro) de un texto en cm usando anchoArial × altura. */
function cajaTexto(t: { x: number; y: number; h: number; valor: string; giro?: number; centrado?: boolean; ancla?: number }): Obb {
  const w = anchoArial(t.valor, t.h), h = t.h;
  const ancla = t.ancla ?? (t.centrado ? 5 : 7);
  let x0 = 0, x1 = w, y0 = 0, y1 = h;
  if (ancla === 5) { x0 = -w / 2; x1 = w / 2; y0 = -h / 2; y1 = h / 2; }
  else if (ancla === 1) { x0 = 0; x1 = w; y0 = -h; y1 = 0; }
  else if (ancla === 4) { x0 = 0; x1 = w; y0 = -h / 2; y1 = h / 2; }
  const a = ((t.giro ?? 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const poner = (lx: number, ly: number): Punto => [t.x + lx * c - ly * s, t.y + lx * s + ly * c];
  return [poner(x0, y0), poner(x1, y0), poner(x1, y1), poner(x0, y1)];
}

/** Geometría exacta de una cota (en cm) delegando en geometriaCota de presentacion.js. */
function geoCotaEnCm(c: LienzoEnrollable['cotas'][number]) {
  const enM = {
    ...c,
    x1: c.x1 / 100, y1: c.y1 / 100, x2: c.x2 / 100, y2: c.y2 / 100,
    d: c.d / 100,
    ...(c.alineada ? { desvio: (c.desvio ?? 0) / 100 } : {}),
    ...(c.posicionTexto ? { posicionTexto: [c.posicionTexto[0] / 100, c.posicionTexto[1] / 100] } : {}),
  };
  const g = geometriaCota(enM);
  const aCm = (p: number[]): Punto => [p[0] * 100, p[1] * 100];
  const h = g.e.texto * 100;
  const obb = cajaTexto({ x: g.tx * 100, y: g.ty * 100, h, valor: g.texto, giro: g.giro, centrado: true });
  const segmentos: Segmento[] = [...g.referencias, ...g.bases].map(([a, b]) => [aCm(a), aCm(b)]);
  return { texto: g.texto, obb, segmentos };
}

/** Separación exacta entre dos polígonos convexos (SAT). */
function poligonosSePisan(a: Punto[], b: Punto[]): boolean {
  const ejes = (p: Punto[]) => p.map((q, i) => {
    const r = p[(i + 1) % p.length];
    return [-(r[1] - q[1]), r[0] - q[0]] as Punto;
  });
  for (const [ex, ey] of [...ejes(a), ...ejes(b)]) {
    const pa = a.map(([x, y]) => x * ex + y * ey);
    const pb = b.map(([x, y]) => x * ex + y * ey);
    if (Math.max(...pa) <= Math.min(...pb) + 1e-6 || Math.max(...pb) <= Math.min(...pa) + 1e-6) return false;
  }
  return true;
}

function dentroConvexo(p: Punto, poly: Punto[]): boolean {
  let pos = false, neg = false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    if (cr > 1e-6) pos = true;
    else if (cr < -1e-6) neg = true;
    if (pos && neg) return false;
  }
  return true;
}

function segmentosSeCruzan(a: Punto, b: Punto, c: Punto, d: Punto): boolean {
  const cruz = (p: Punto, q: Punto, r: Punto) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const enCaja = (p: Punto, q: Punto, r: Punto) =>
    r[0] >= Math.min(p[0], q[0]) - 1e-6 && r[0] <= Math.max(p[0], q[0]) + 1e-6
    && r[1] >= Math.min(p[1], q[1]) - 1e-6 && r[1] <= Math.max(p[1], q[1]) + 1e-6;
  const d1 = cruz(c, d, a), d2 = cruz(c, d, b), d3 = cruz(a, b, c), d4 = cruz(a, b, d);
  if (((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6))
    && ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6))) return true;
  if (Math.abs(d1) <= 1e-6 && enCaja(c, d, a)) return true;
  if (Math.abs(d2) <= 1e-6 && enCaja(c, d, b)) return true;
  if (Math.abs(d3) <= 1e-6 && enCaja(a, b, c)) return true;
  if (Math.abs(d4) <= 1e-6 && enCaja(a, b, d)) return true;
  return false;
}

function segmentoPisaPoligono(s: Segmento, poly: Punto[]): boolean {
  if (dentroConvexo(s[0], poly) || dentroConvexo(s[1], poly)) return true;
  for (let i = 0; i < poly.length; i++) {
    if (segmentosSeCruzan(s[0], s[1], poly[i], poly[(i + 1) % poly.length])) return true;
  }
  return false;
}

function segmentosPolilinea(p: LienzoEnrollable['polilineas'][number]): Segmento[] {
  const res: Segmento[] = [];
  const lim = p.cerrada ? p.puntos.length : p.puntos.length - 1;
  for (let i = 0; i < lim; i++) res.push([p.puntos[i], p.puntos[(i + 1) % p.puntos.length]]);
  return res;
}

/** Comprueba la regla principal: ningún texto pisa a otro texto, a una cota, a la rejilla ni a una línea de contorno. */
function comprobarSinPisados(lienzo: LienzoEnrollable, contexto: string) {
  const cajasTextos = lienzo.textos.map(t => ({ etiqueta: `texto "${t.valor}"`, obb: cajaTexto(t) }));
  const cotasGeo = lienzo.cotas.map((c, i) => ({ etiqueta: `cota #${i} (${c.valor.toFixed(1)})`, ...geoCotaEnCm(c) }));
  const todosTextos = [...cajasTextos, ...cotasGeo.map(c => ({ etiqueta: c.etiqueta, obb: c.obb }))];

  for (let i = 0; i < todosTextos.length; i++) {
    for (let j = i + 1; j < todosTextos.length; j++) {
      expect(
        poligonosSePisan(todosTextos[i].obb, todosTextos[j].obb),
        `${contexto}: ${todosTextos[i].etiqueta} pisa a ${todosTextos[j].etiqueta}`,
      ).toBe(false);
    }
  }

  // Ningún texto (ni de texto ni de cota) pisa las líneas de ninguna cota.
  for (const t of todosTextos) {
    for (const c of cotasGeo) {
      for (const seg of c.segmentos) {
        expect(
          segmentoPisaPoligono(seg, t.obb),
          `${contexto}: ${t.etiqueta} pisa una línea de ${c.etiqueta}`,
        ).toBe(false);
      }
    }
  }

  // Ningún texto pisa la rejilla (ni su interior ni sus bordes).
  const rejillas = lienzo.polilineas.filter(p => p.capa === 'ROTULADOR');
  for (const t of todosTextos) {
    for (const r of rejillas) {
      expect(
        poligonosSePisan(t.obb, r.puntos),
        `${contexto}: ${t.etiqueta} pisa la rejilla`,
      ).toBe(false);
    }
  }

  // Ningún texto pisa ninguna línea de contorno ni diagonal ni cinta.
  const lineasContorno: Array<{ nombre: string; seg: Segmento }> = [
    ...lienzo.lineas.map(l => ({ nombre: `linea(${l.capa})`, seg: [[l.x1, l.y1], [l.x2, l.y2]] as Segmento })),
    ...lienzo.polilineas.flatMap(p => segmentosPolilinea(p).map(seg => ({ nombre: `poli(${p.capa})`, seg }))),
  ];
  for (const t of todosTextos) {
    for (const { nombre, seg } of lineasContorno) {
      expect(
        segmentoPisaPoligono(seg, t.obb),
        `${contexto}: ${t.etiqueta} pisa ${nombre}`,
      ).toBe(false);
    }
  }
}

/** Comprueba que todo cae dentro de zona y que zona no tiene más de 2 T de aire por lado. */
function comprobarZona(lienzo: LienzoEnrollable, zona: { x0: number; y0: number; x1: number; y1: number }, contexto: string) {
  const hecha = lienzo.polilineas.find(p => p.capa === 'DISCO1')!.puntos;
  const ch = caja(hecha);
  const T = Math.max(12, Math.max(ch.x1 - ch.x0, ch.y1 - ch.y0) / 55);
  const puntos: Punto[] = [];
  for (const l of lienzo.lineas) puntos.push([l.x1, l.y1], [l.x2, l.y2]);
  for (const p of lienzo.polilineas) puntos.push(...p.puntos);
  for (const c of lienzo.circulos) puntos.push([c.x - c.r, c.y - c.r], [c.x + c.r, c.y + c.r]);
  for (const t of lienzo.textos) puntos.push(...cajaTexto(t));
  for (const c of lienzo.cotas) {
    const g = geoCotaEnCm(c);
    puntos.push([c.x1, c.y1], [c.x2, c.y2], ...g.obb);
    for (const [a, b] of g.segmentos) puntos.push(a, b);
  }
  const real = caja(puntos);
  expect(real.x0, `${contexto}: x0 fuera de zona`).toBeGreaterThanOrEqual(zona.x0 - 1e-4);
  expect(real.y0, `${contexto}: y0 fuera de zona`).toBeGreaterThanOrEqual(zona.y0 - 1e-4);
  expect(real.x1, `${contexto}: x1 fuera de zona`).toBeLessThanOrEqual(zona.x1 + 1e-4);
  expect(real.y1, `${contexto}: y1 fuera de zona`).toBeLessThanOrEqual(zona.y1 + 1e-4);

  expect(real.x0 - zona.x0, `${contexto}: demasiado aire izquierda`).toBeLessThanOrEqual(2 * T + 1e-4);
  expect(real.y0 - zona.y0, `${contexto}: demasiado aire abajo`).toBeLessThanOrEqual(2 * T + 1e-4);
  expect(zona.x1 - real.x1, `${contexto}: demasiado aire derecha`).toBeLessThanOrEqual(2 * T + 1e-4);
  expect(zona.y1 - real.y1, `${contexto}: demasiado aire arriba`).toBeLessThanOrEqual(2 * T + 1e-4);
}

function puntoEnPoligono([x, y]: Punto, poly: Punto[]): boolean {
  let dentro = false;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length];
    if ((y1 > y) !== (y2 > y) && x < x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)) dentro = !dentro;
  }
  return dentro;
}

function comprobarCapasYCotas(lienzo: LienzoEnrollable, contexto: string) {
  for (const l of lienzo.lineas) expect(CAPAS_VALIDAS.has(l.capa), `${contexto}: capa ${l.capa}`).toBe(true);
  for (const p of lienzo.polilineas) expect(CAPAS_VALIDAS.has(p.capa), `${contexto}: capa ${p.capa}`).toBe(true);
  for (const t of lienzo.textos) expect(CAPAS_VALIDAS.has(t.capa), `${contexto}: capa ${t.capa}`).toBe(true);
  for (const c of lienzo.circulos) expect(CAPAS_VALIDAS.has(c.capa), `${contexto}: capa ${c.capa}`).toBe(true);
  for (const c of lienzo.cotas) {
    expect(c.capa, `${contexto}: capa cota`).toBe('cotas');
    expect(c.estilo, `${contexto}: estilo cota`).toBe('XERA 20');
    expect(c.rotulo, `${contexto}: cota sin rótulo a mano`).toBeUndefined();
    expect(c.valor, `${contexto}: valor cota igual a distancia`).toBeCloseTo(distancia([c.x1, c.y1], [c.x2, c.y2]), 4);
    expect(c.alturaTexto, `${contexto}: alturaTexto en metros`).toBeGreaterThan(0.1);
    expect(c.alturaTexto, `${contexto}: alturaTexto en metros (< 1m)`).toBeLessThan(1);
  }
}

/** Rejilla válida que cabe dentro de cada caso de prueba. */
function rejillaPara(nombre: string, material: RejillaPiscina['material'] = 'PANPISCINA'): RejillaPiscina {
  if (nombre === 'AR2605269') return { ancho: 30, largo: 767, lado: 0, distancia: 218, material };
  if (nombre === 'AR2605710') return { ancho: 30, largo: 400, lado: 0, distancia: 150, material };
  if (nombre === 'AR2605207') return { ancho: 30, largo: 500, lado: 1, distancia: 120, material };
  return { ancho: 30, largo: 600, lado: 0, distancia: 200, material };
}

const goma: FichaPiscina['amarre'] = { tipo: 'goma', distancia: 50, diametro: 8, metros: 32, ganchos: 40 };

describe('dibujarAlzadoPiscina', () => {
  it('devuelve lienzo vacío sin fallar si calculo.hecha está vacío', () => {
    const mala: FichaPiscina = { ...casos.AR2605269, forma: { tipo: 'rectangulo', largo: 0, ancho: 0 } };
    const calculo = calcularPiscina(mala);
    expect(calculo.hecha).toEqual([]);
    const { lienzo } = dibujarAlzadoPiscina(mala, calculo, 'A');
    expect(lienzo.lineas).toEqual([]);
    expect(lienzo.polilineas).toEqual([]);
    expect(lienzo.textos).toEqual([]);
    expect(lienzo.cotas).toEqual([]);
    expect(lienzo.circulos).toEqual([]);
  });

  it('AR2605269: contornos, capas, 40 círculos, carracas, refuerzo, cotas 867 y 467, DERECHO y nota', () => {
    const ficha: FichaPiscina = { ...casos.AR2605269, ladoCasa: 0 };
    const calculo = calcularPiscina(ficha);
    const { lienzo, zona } = dibujarAlzadoPiscina(ficha, calculo, 'A', true);

    comprobarCapasYCotas(lienzo, 'AR2605269');
    comprobarSinPisados(lienzo, 'AR2605269');
    comprobarZona(lienzo, zona, 'AR2605269');

    // Contorno DISCO1 cerrado con superficie conservada (sin espejo).
    const hechas = lienzo.polilineas.filter(p => p.capa === 'DISCO1');
    expect(hechas).toHaveLength(1);
    expect(hechas[0].cerrada).toBe(true);
    expect(superficie(hechas[0].puntos)).toBeCloseTo(superficie(calculo.hecha), 2);

    // Refuerzo en curv y su cota de 35.
    expect(lienzo.polilineas.filter(p => p.capa === 'curv')).toHaveLength(1);
    expect(lienzo.cotas.some(c => Math.abs(c.valor - 35) < 0.05)).toBe(true);

    // 40 círculos de 0,3 en ROTULADOR (36 intermedias + 4 esquinas).
    expect(lienzo.circulos).toHaveLength(40);
    for (const c of lienzo.circulos) {
      expect(c.capa).toBe('ROTULADOR');
      expect(c.r).toBeCloseTo(0.3, 6);
    }

    // 40 cintas + 4 carracas de 5×9 en referencia-1.
    expect(lienzo.polilineas.filter(p => p.capa === 'referencia-1')).toHaveLength(44);

    // Cada medida del rectángulo una sola vez, como en el plano de la oficina.
    for (const lado of [867, 467]) expect(lienzo.cotas.filter(c => Math.abs(c.valor - lado) < 0.05)).toHaveLength(1);

    // Textos obligatorios: LONA A, DERECHO, LADO CASA y nota de fabricación.
    const textos = lienzo.textos.map(t => t.valor);
    expect(textos).toContain('LONA A');
    expect(textos).toContain('DERECHO');
    expect(textos).toContain('LADO CASA');
    const T = Math.max(12, 867 / 55);
    expect(lienzo.textos.find(t => t.valor === 'DERECHO')!.h).toBeCloseTo(1.8 * T, 4);
    const notaUnida = textos.join(' ');
    for (const linea of notaFabricacion(ficha, calculo)) {
      expect(notaUnida).toContain(linea.split(' ')[0]);
    }
  });

  it('mordaza en esquinas no añade rectángulos de carraca, y sin identificar no pone LONA A', () => {
    const ficha: FichaPiscina = {
      ...casos.AR2605269,
      amarre: { ...(casos.AR2605269.amarre as Extract<FichaPiscina['amarre'], { tipo: 'mordaza' }>), esquinas: 'mordaza' },
    };
    const calculo = calcularPiscina(ficha);
    const { lienzo, zona } = dibujarAlzadoPiscina(ficha, calculo, 'A', false);
    comprobarCapasYCotas(lienzo, 'esquinas-mordaza');
    comprobarSinPisados(lienzo, 'esquinas-mordaza');
    comprobarZona(lienzo, zona, 'esquinas-mordaza');
    expect(lienzo.circulos).toHaveLength(40);
    expect(lienzo.polilineas.filter(p => p.capa === 'referencia-1')).toHaveLength(40);
    expect(lienzo.textos.some(t => t.valor.startsWith('LONA '))).toBe(false);
    expect(lienzo.polilineas.filter(p => p.capa === 'ejes')).toHaveLength(0);
  });

  it('rectángulo más alto que ancho se gira apaisado sin espejo y sin pisados', () => {
    const ficha: FichaPiscina = { ...casos.AR2605269, forma: { tipo: 'rectangulo', largo: 467, ancho: 867 }, ladoCasa: 1 };
    const calculo = calcularPiscina(ficha);
    const { lienzo, zona } = dibujarAlzadoPiscina(ficha, calculo, 'C', true);
    const hecha = lienzo.polilineas.find(p => p.capa === 'DISCO1')!.puntos;
    const c = caja(hecha);
    expect(c.x1 - c.x0).toBeGreaterThanOrEqual(c.y1 - c.y0);
    expect(superficie(hecha)).toBeCloseTo(superficie(calculo.hecha), 2);
    comprobarCapasYCotas(lienzo, 'rect-vertical');
    comprobarSinPisados(lienzo, 'rect-vertical');
    comprobarZona(lienzo, zona, 'rect-vertical');
  });

  it('rejilla 767 × 30 en AR2605269: contorno ROTULADOR, ranuras CUTTER con bulge 1, rótulo con material y cotas', () => {
    for (const [material, etiqueta] of [
      ['PANPISCINA', '3ª AZUL'],
      ['SEDOCRAZ15P300', 'SEDOCROM AZUL'],
      ['cliente', 'LA TRAE EL CLIENTE'],
    ] as const) {
      const ficha: FichaPiscina = { ...casos.AR2605269, rejilla: rejillaPara('AR2605269', material) };
      const calculo = calcularPiscina(ficha);
      const esperadas = ranurasDesague(ficha, calculo, calculo.reparto);
      const { lienzo, zona } = dibujarAlzadoPiscina(ficha, calculo, 'A');

      comprobarCapasYCotas(lienzo, `rejilla-${material}`);
      comprobarSinPisados(lienzo, `rejilla-${material}`);
      comprobarZona(lienzo, zona, `rejilla-${material}`);

      expect(lienzo.polilineas.filter(p => p.capa === 'ROTULADOR')).toHaveLength(1);
      const ranuras = lienzo.polilineas.filter(p => p.capa === 'CUTTER');
      expect(ranuras.length).toBeLessThanOrEqual(76);
      expect(ranuras).toHaveLength(esperadas.length);
      for (const r of ranuras) {
        expect(r.cerrada).toBe(true);
        expect(r.curvas).toEqual([0, 1, 0, 1]);
      }

      const todoTexto = lienzo.textos.map(t => t.valor).join(' ');
      expect(todoTexto).toContain('REJILLA 767 × 30');
      expect(todoTexto).toContain(etiqueta);

      // Cotas de largo (767), ancho (30) y distancia (218).
      expect(lienzo.cotas.some(c => Math.abs(c.valor - 767) < 0.05)).toBe(true);
      expect(lienzo.cotas.some(c => Math.abs(c.valor - 30) < 0.05)).toBe(true);
      expect(lienzo.cotas.some(c => Math.abs(c.valor - 218) < 0.05)).toBe(true);
    }
  });

  it('AR2605710: seis lados, letras A..F, tres diagonales desde A y orientación apaisada sin espejo', () => {
    const calculo = calcularPiscina(casos.AR2605710);
    const { lienzo, zona } = dibujarAlzadoPiscina(casos.AR2605710, calculo, 'B', true);

    comprobarCapasYCotas(lienzo, 'AR2605710');
    comprobarSinPisados(lienzo, 'AR2605710');
    comprobarZona(lienzo, zona, 'AR2605710');

    // Orientación apaisada sin espejo.
    const hecha = lienzo.polilineas.find(p => p.capa === 'DISCO1')!.puntos;
    const c = caja(hecha);
    expect(c.x1 - c.x0).toBeGreaterThanOrEqual(c.y1 - c.y0);
    expect(superficie(hecha)).toBeCloseTo(superficie(calculo.hecha), 2);

    // Seis lados acotados; los lados inclinados llevan alineada y desvio.
    for (const lado of calculo.lados) {
      const cotaLado = lienzo.cotas.find(q => Math.abs(q.valor - lado) < 0.1);
      expect(cotaLado).toBeDefined();
      const horizontal = Math.abs(cotaLado!.y1 - cotaLado!.y2) < 1e-4;
      const vertical = Math.abs(cotaLado!.x1 - cotaLado!.x2) < 1e-4;
      if (!horizontal && !vertical) {
        expect(cotaLado!.alineada).toBe(true);
        expect(typeof cotaLado!.desvio).toBe('number');
      }
    }
    // Letras A..F por fuera del contorno.
    for (const letra of ['A', 'B', 'C', 'D', 'E', 'F']) {
      const t = lienzo.textos.find(q => q.valor === letra);
      expect(t).toBeDefined();
      expect(puntoEnPoligono([t!.x, t!.y], hecha)).toBe(false);
    }
    // Tres diagonales desde A como líneas finas en cotas y con su cota.
    const diagLineas = lienzo.lineas.filter(l => l.capa === 'cotas');
    expect(diagLineas).toHaveLength(3);
    for (const d of [718.21, 1167.91, 1286.01]) {
      expect(lienzo.cotas.some(q => Math.abs(q.valor - d) < 0.2)).toBe(true);
    }

    // LADO CASA en lado inclinado de polígono: paralelo al lado y sin pisar nada.
    const conCasa: FichaPiscina = { ...casos.AR2605710, ladoCasa: 2 };
    const resCasa = dibujarAlzadoPiscina(conCasa, calcularPiscina(conCasa), 'B');
    expect(resCasa.lienzo.textos.some(t => t.valor === 'LADO CASA')).toBe(true);
    comprobarCapasYCotas(resCasa.lienzo, 'AR2605710-casa');
    comprobarSinPisados(resCasa.lienzo, 'AR2605710-casa');
    comprobarZona(resCasa.lienzo, resCasa.zona, 'AR2605710-casa');
  });

  it('con goma no dibuja círculos ni cintas', () => {
    const ficha: FichaPiscina = { ...casos.AR2605269, amarre: goma };
    const calculo = calcularPiscina(ficha);
    const { lienzo, zona } = dibujarAlzadoPiscina(ficha, calculo, 'A');

    comprobarCapasYCotas(lienzo, 'goma');
    comprobarSinPisados(lienzo, 'goma');
    comprobarZona(lienzo, zona, 'goma');

    expect(lienzo.circulos).toHaveLength(0);
    expect(lienzo.polilineas.filter(p => p.capa === 'referencia-1')).toHaveLength(0);
  });

  it.each(Object.entries(casos))('%s: sin pisados ni aire de más en todas las variantes', (nombre, base) => {
    const rej = rejillaPara(nombre);
    const variantes: Array<[string, FichaPiscina, boolean]> = [
      ['base', base, false],
      ['con rejilla', { ...base, rejilla: rej }, false],
      ['con hueco', { ...base, medidasSon: 'hueco', aumento: 25 }, false],
      ['con refuerzo 40', { ...base, refuerzo: 40 }, false],
      ['con goma', { ...base, amarre: goma }, false],
      ['completo', { ...base, medidasSon: 'hueco', aumento: 25, refuerzo: 35, rejilla: rej, ladoCasa: 0, notas: 'ENTREGAR CON FUNDA DE INVIERNO Y REVISAR TENSIÓN DE CINTAS ANTES DE EMBALAR' }, true],
    ];

    for (const [etiqueta, ficha, identificar] of variantes) {
      const calculo = calcularPiscina(ficha);
      expect(calculo.hecha.length, `${nombre} (${etiqueta}): hecha válida`).toBeGreaterThanOrEqual(4);
      if (ficha.rejilla) {
        expect(contornoRejilla(calculo.hecha, ficha.rejilla), `${nombre} (${etiqueta}): rejilla válida`).not.toBeNull();
      }
      const { lienzo, zona } = dibujarAlzadoPiscina(ficha, calculo, 'A', identificar);
      const ctx = `${nombre} · ${etiqueta}`;
      comprobarCapasYCotas(lienzo, ctx);
      comprobarSinPisados(lienzo, ctx);
      comprobarZona(lienzo, zona, ctx);

      if (ficha.medidasSon === 'hueco') {
        expect(lienzo.polilineas.filter(p => p.capa === 'ejes'), `${ctx}: hueco en ejes`).toHaveLength(1);
        expect(lienzo.textos.some(t => t.valor === 'HUECO DEL VASO'), `${ctx}: rótulo hueco`).toBe(true);
      }
      if (ficha.refuerzo) {
        expect(lienzo.polilineas.filter(p => p.capa === 'curv'), `${ctx}: refuerzo en curv`).toHaveLength(1);
        expect(lienzo.cotas.some(c => Math.abs(c.valor - ficha.refuerzo) < 0.05), `${ctx}: cota refuerzo`).toBe(true);
      }
      if (ficha.rejilla) {
        expect(lienzo.cotas.some(c => Math.abs(c.valor - ficha.rejilla!.largo) < 0.05), `${ctx}: cota largo rejilla`).toBe(true);
        expect(lienzo.cotas.some(c => Math.abs(c.valor - ficha.rejilla!.ancho) < 0.05), `${ctx}: cota ancho rejilla`).toBe(true);
        expect(lienzo.cotas.some(c => Math.abs(c.valor - ficha.rejilla!.distancia) < 0.05), `${ctx}: cota distancia rejilla`).toBe(true);
      }
      const hecha = lienzo.polilineas.find(p => p.capa === 'DISCO1')!.puntos;
      const derecho = lienzo.textos.find(t => t.valor === 'DERECHO')!;
      expect(cajaTexto(derecho).every(v => puntoEnPoligono(v, hecha)), `${ctx}: DERECHO dentro de la lona`).toBe(true);
      if (identificar) {
        expect(lienzo.textos.some(t => t.valor === 'LONA A'), `${ctx}: LONA A`).toBe(true);
      }
    }
  });
});

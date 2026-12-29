import type { CotaAlzado, FormaAlzado } from '../../../puertas/alzado.ts';
import { textoCotaMm } from '../alzadoEnMm';
import { medidaPuerta } from '../medidasPuertas';
import type { CajaFrente, EntradaFrente, PanelFrente } from './piezasFrente';

// Acotación del dibujo realista. Los pasos de alturas salen del alzado; lo que hay dentro de la puerta (ventanas,
// recortes, espaciadores…) se acota desde las mismas piezas que se pintan. Todo en cm, con la y hacia abajo.

/** Qué hay debajo del número: manda en su color para que se lea. */
export type Superficie = 'fondo' | 'lona' | 'saco' | 'cristal';
export interface CotaFrente {
  texto: string; valor: number;
  /** Extremos de la línea de cota y rayas auxiliares, del punto medido a la línea. */
  linea: [number, number, number, number]; auxiliares: Array<[number, number, number, number]>;
  x: number; y: number; ancla: 'start' | 'middle' | 'end'; giro: boolean;
  /** Cuerpo de letra. */
  letra: number;
  sobre: Superficie; panel: number;
}
/** El tubo de cada E.T., escrito a su lado. `x` es su centro. */
export interface RotuloFrente { texto: string; x: number; y: number; letra: number; sobre: Superficie; panel: number }
export interface Acotado { cotas: CotaFrente[]; rotulos: RotuloFrente[]; vista: { xMin: number; yMin: number; ancho: number; alto: number }; letra: number }

const cerca = (a: number, b: number, t = 0.01) => Math.abs(a - b) < t;
/** Ancho aproximado de un número en Arial, para un cuerpo de letra de 1. */
export const anchoTexto = (t: string) => [...t].reduce((s, c) => s + (c === ' ' || c === ',' ? 0.28 : c === 'm' ? 0.83 : 0.56), 0);

/** Con una décima de milímetro sobra: lo calculado a veces trae más decimales. */
const medidaVista = (cm: number) => medidaPuerta(Math.round(cm * 100) / 100);

interface Vertical { y1: number; y2: number; lado: 'izquierda' | 'derecha'; x: number; texto: string; valor: number; panel: number }

/** Las alturas que da el alzado, puestas fuera de la puerta. No pasan las que solo sirven para cortar. */
function alturasDelAlzado(formas: FormaAlzado[], paneles: PanelFrente[], bolsilloCortado: number, soloDeCorte: (c: CotaAlzado) => boolean): Vertical[] {
  const salida: Vertical[] = [];
  for (const c of formas) {
    if (c.tipo !== 'cota' || c.x1 !== c.x2 || soloDeCorte(c)) continue;
    const y1 = Math.min(c.y1, c.y2), y2 = Math.max(c.y1, c.y2);
    const i = paneles.findIndex(q => y1 > q.y0 - 0.01 && y2 < q.y0 + q.fondo + 0.01), q = paneles[i];
    if (!q || c.x1 < -20 || c.x1 > q.F + 12.01) continue;
    const a = y1 - q.y0, b = y2 - q.y0, dentro = c.linea > 0 && c.linea < q.F;
    // Las E.T. y el bolsillo de arriba se acotan aparte, terminados.
    if (q.entradas.some(e => cerca(a, e.y) && cerca(b, e.y + e.alto)) || cerca(a, 0) && cerca(b, bolsilloCortado)) continue;
    // De las de dentro solo interesa la que llega al bajo: a qué altura empieza la ventana.
    if (dentro && !(cerca(b, q.H) && q.cristales.some(v => cerca(a, v.visto.y + v.visto.alto)))) continue;
    const entera = cerca(a, 0) && cerca(b, q.H, Math.abs(q.desnivel) + 0.01);
    const texto = textoCotaMm(c).replace(/ mm$/, '') + (entera ? ' mm' : ''), lado = !dentro && c.linea > 0 ? 'derecha' : 'izquierda';
    if (!salida.some(v => v.panel === i && v.lado === lado && cerca(v.y1, y1) && cerca(v.y2, y2)))
      salida.push({ y1, y2, lado, x: lado === 'derecha' ? q.F : 0, texto, valor: c.valor, panel: i });
  }
  return salida;
}

const distintas = <T,>(xs: T[], clave: (x: T) => string) => xs.filter((x, i) => xs.findIndex(o => clave(o) === clave(x)) === i);

/** Lo que mide de alto cada componente: una E.T. de cada medida y lo que cuelga abajo. */
function alturasDePiezas(paneles: PanelFrente[], ya: Vertical[]): Vertical[] {
  return paneles.flatMap((q, panel) => {
    const poner = (y: number, alto: number): Vertical => ({ y1: q.y0 + y, y2: q.y0 + y + alto, lado: 'izquierda', x: 0, texto: medidaVista(alto), valor: alto, panel });
    const entradas = distintas([...q.entradas].sort((a, b) => b.y - a.y), e => e.alto.toFixed(2)).map(e => poner(e.y, e.alto));
    // El alzado ya acota el saco de casi todas; a veces, sin los 2 cm que lleva soldados.
    const s = q.saco, visto = s && ya.some(v => v.panel === panel && cerca(v.y2 - q.y0, s.y + s.alto, 0.05 + Math.abs(q.desnivel)) && cerca(v.valor, s.alto, 2.01));
    // Lo que el saco cuelga por debajo de la E.T. del bajo, que es hasta donde se mide la puerta.
    const vuelo = s && !visto && s.y < q.H ? s.y + s.alto - q.H : 0;
    return [...entradas, ...(s && !visto ? [poner(s.y, s.alto)] : []), ...(vuelo > 0.05 ? [poner(q.H, vuelo)] : [])];
  });
}

interface Tramo { x1: number; x2: number; abajo?: boolean }

export function acotarFrente(formas: FormaAlzado[], paneles: PanelFrente[], { bolsilloCortado = 0, soloDeCorte = () => false, aumento = 1 }: { bolsilloCortado?: number; soloDeCorte?: (c: CotaAlzado) => boolean; aumento?: number } = {}): Acotado {
  const F = Math.max(1, ...paneles.map(q => q.F)), arriba = Math.min(...paneles.map(q => q.y0)), fondo = Math.max(1, ...paneles.map(q => q.y0 + q.fondo));
  const letra = Math.max(F * 1.24, (fondo - arriba) * 1.13) * 0.0185 * aumento, cotas: CotaFrente[] = [];
  const cristalEn = (q: PanelFrente, x: number, y: number) => q.cristales.some(({ visto: v }) => x > v.x && x < v.x + v.ancho && y > v.y && y < v.y + v.alto);
  const poner = (c: Omit<CotaFrente, 'letra' | 'sobre'> & { letra?: number }) => {
    const q = paneles[c.panel], cx = c.ancla === 'middle' ? c.x : c.x + (c.ancla === 'start' ? 1 : -1) * anchoTexto(c.texto) * letra / 2, y = c.y - letra * 0.35 - q.y0;
    const s = q.saco, saco = s && cx > 0 && cx < q.F && y > s.y && y < s.y + s.alto, lona = cx > 0 && cx < q.F && y > 0 && y < q.lona;
    cotas.push({ letra, ...c, sobre: saco ? s.deLona ? 'lona' : 'saco' : !lona ? 'fondo' : cristalEn(q, cx, y) ? 'cristal' : 'lona' });
  };

  // --- Fuera: cada altura en el primer nivel donde no se monta con otra, de la más corta a la más larga.
  const delAlzado = alturasDelAlzado(formas, paneles, bolsilloCortado, soloDeCorte), verticales = [...delAlzado, ...alturasDePiezas(paneles, delAlzado)];
  const saliente = Math.max(0, ...paneles.flatMap(q => q.entradas.map(e => -(e.x ?? 0))));
  let xMin = -saliente, xMax = F + saliente;
  for (const lado of ['izquierda', 'derecha'] as const) {
    const s = lado === 'derecha' ? 1 : -1, niveles: Vertical[][] = [];
    for (const v of verticales.filter(w => w.lado === lado).sort((a, b) => (a.y2 - a.y1) - (b.y2 - b.y1) || a.y1 - b.y1)) {
      const libre = niveles.find(n => n.every(o => v.y2 <= o.y1 + 0.01 || v.y1 >= o.y2 - 0.01));
      if (libre) libre.push(v); else niveles.push([v]);
    }
    let x = (s > 0 ? F : 0) + s * (saliente + letra * 1.5);
    for (const nivel of niveles) {
      nivel.sort((a, b) => a.y1 - b.y1);
      const giro = nivel.length === 1 && / mm$/.test(nivel[0].texto);
      const centros = separar(nivel.map(v => (v.y1 + v.y2) / 2), letra * 1.05);
      nivel.forEach((v, i) => poner({ texto: v.texto, valor: v.valor, panel: v.panel, linea: [x, v.y1, x, v.y2],
        auxiliares: [v.y1, v.y2].map(y => [v.x + s * letra * 0.3, y, x, y]), giro, ancla: giro ? 'middle' : s > 0 ? 'start' : 'end',
        x: giro ? x + (s > 0 ? letra * 1.15 : -letra * 0.45) : x + s * letra * 0.55, y: centros[i] + (giro ? 0 : letra * 0.35) }));
      const ancho = giro ? letra * 1.3 : letra * (0.55 + Math.max(...nivel.map(v => anchoTexto(v.texto))));
      if (s > 0) xMax = Math.max(xMax, x + ancho); else xMin = Math.min(xMin, x - ancho);
      x += s * (ancho + letra * 0.8);
    }
  }

  // --- Dentro: cadenas de lado a lado. Lo que no cabe en su tramo se escribe por debajo de la línea.
  const cadena = (panel: number, y: number, tramos: Tramo[], medidos?: number) => {
    const q = paneles[panel], filas = new Map<boolean, Array<{ t: Tramo; texto: string; x: number; ancho: number }>>();
    for (const t of tramos) {
      if (t.x2 - t.x1 < 0.05) continue;
      const texto = medidaVista(t.x2 - t.x1), ancho = anchoTexto(texto) * letra, bajo = t.abajo ?? false;
      const x = Math.max(ancho / 2 + letra * 0.2, Math.min(q.F - ancho / 2 - letra * 0.2, (t.x1 + t.x2) / 2));
      filas.set(bajo, [...filas.get(bajo) ?? [], { t, texto, x, ancho }]);
    }
    for (const [bajo, fila] of filas) {
      // Dos vecinos que se tocan se apartan un poco; si no basta, solo ellos bajan de cuerpo.
      fila.sort((a, b) => a.x - b.x);
      const centro = fila.map(o => o.x), junto = (k: number) => (fila[k].ancho + fila[k + 1].ancho) / 2 + letra * 0.25;
      const tope = (k: number, x: number) => Math.max(fila[k].ancho / 2 + letra * 0.2, Math.min(q.F - fila[k].ancho / 2 - letra * 0.2, Math.max(centro[k] - letra * 0.8, Math.min(centro[k] + letra * 0.8, x))));
      for (let vuelta = 0; vuelta < 30; vuelta++) for (let k = 0; k + 1 < fila.length; k++) {
        const falta = junto(k) - (fila[k + 1].x - fila[k].x);
        if (falta > 0.001) { fila[k].x = tope(k, fila[k].x - falta / 2); fila[k + 1].x = tope(k + 1, fila[k + 1].x + falta / 2); }
      }
      const cuerpo = fila.map((_, n) => Math.max(0.6, Math.min(1, ...[n - 1, n].filter(k => k >= 0 && k + 1 < fila.length).map(k => (fila[k + 1].x - fila[k].x) / junto(k) + 0.001))));
      for (const [n, { t, texto, x }] of fila.entries()) poner({ texto, valor: t.x2 - t.x1, panel, letra: letra * cuerpo[n], linea: [t.x1, q.y0 + y, t.x2, q.y0 + y],
        auxiliares: medidos === undefined ? [] : [t.x1, t.x2].map(u => [u, q.y0 + medidos, u, q.y0 + y]), giro: false, ancla: 'middle',
        x, y: q.y0 + y + (bajo ? letra * (0.35 + 0.72 * cuerpo[n]) : -letra * 0.32) });
    }
  };
  const alto = (panel: number, c: CajaFrente, x: number, yTexto = c.y + c.alto / 2) => {
    const y0 = paneles[panel].y0;
    poner({ texto: medidaVista(c.alto), valor: c.alto, panel, linea: [x, y0 + c.y, x, y0 + c.y + c.alto], auxiliares: [], giro: false, ancla: 'start', x: x + letra * 0.45, y: y0 + yTexto + letra * 0.35 });
  };
  const seguidos = (F: number, cajas: Array<{ x: number; ancho: number }>, abajo = false): Tramo[] => {
    const orden = [...cajas].sort((a, b) => a.x - b.x), t: Tramo[] = [];
    let x = 0;
    for (const c of orden) { t.push({ x1: x, x2: c.x }, { x1: c.x, x2: c.x + c.ancho, abajo }); x = c.x + c.ancho; }
    return [...t, { x1: x, x2: F }];
  };

  paneles.forEach((q, i) => {
    // El frente, encima de cada lona.
    const yFrente = q.y0 + Math.min(0, ...q.entradas.map(e => e.y)) - letra * 1.3;
    poner({ texto: `${medidaVista(q.F)} mm`, valor: q.F, panel: i, linea: [0, yFrente, q.F, yFrente], auxiliares: [0, q.F].map(x => [x, q.y0 - letra * 0.3, x, yFrente]), giro: false, ancla: 'middle', x: q.F / 2, y: yFrente - letra * 0.4 });

    // Ventanas y ventanales: cada fila con sus separaciones y su alto, por lo que se ve.
    const vistos = q.cristales.map(c => c.visto), filas = distintas(vistos, v => `${v.y.toFixed(1)}/${v.alto.toFixed(1)}`).map(v => vistos.filter(o => cerca(o.y, v.y, 0.1) && cerca(o.alto, v.alto, 0.1)));
    for (const fila of filas) {
      const v = [...fila].sort((a, b) => a.x - b.x)[0];
      // En las bajas, el ancho va en la mitad de arriba y el alto en la de abajo.
      const y = v.y + Math.min(v.alto / 2, Math.max(letra * 1.35, v.alto * 0.4));
      cadena(i, y, seguidos(q.F, fila));
      alto(i, v, v.x + Math.min(v.ancho * 0.16, letra * 1.8), (y + v.y + v.alto) / 2);
    }

    // Recortes: una E.T. de cada patrón, la más baja, acotada donde haya más sitio libre. Las que solo repiten
    // recortes de otra ya acotada (las muescas de las puntas) no se vuelven a medir.
    const conRecortes = q.entradas.map(e => ({ e, suyos: huecosDe(q, e) })).filter(o => o.suyos.length).sort((a, b) => b.suyos.length - a.suyos.length || b.e.y - a.e.y);
    const acotados = new Set<string>(), ocupado: number[][] = [];
    for (const { e, suyos } of conRecortes) {
      const claves = suyos.map(h => [h.x, h.ancho, h.y - e.y, h.alto].map(n => n.toFixed(1)).join());
      if (claves.every(c => acotados.has(c))) continue;
      claves.forEach(c => acotados.add(c));
      const estorbos = [...vistos.map(v => [v.y, v.y + v.alto]), ...q.entradas.filter(o => o !== e).map(o => [o.y, o.y + o.alto]), ...ocupado, [(q.saco?.y ?? q.lona) - Math.max(0, q.desnivel), Infinity], [-Infinity, 0]];
      const fin = e.y + e.alto, sitioAbajo = Math.min(...estorbos.filter(([a]) => a >= fin - 0.01).map(([a]) => a)) - fin, sitioArriba = e.y - Math.max(...estorbos.filter(([, b]) => b <= e.y + 0.01).map(([, b]) => b));
      const bajo = Math.min(...suyos.map(h => h.y + h.alto)), alta = Math.max(...suyos.map(h => h.y));
      const y = sitioAbajo >= sitioArriba || sitioAbajo > letra * 2.6 ? fin + letra * 1.35 : e.y - letra * 1.25;
      cadena(i, y, seguidos(q.F, suyos, true), y > fin ? bajo : alta);
      ocupado.push([y - letra * 1.1, y + letra * 1.1]);
      // Su alto, en el primero que no toca el borde; si solo hay muescas, en la de la izquierda.
      const h = suyos.find(o => o.x > 0.01 && o.x + o.ancho < q.F - 0.01) ?? suyos[0];
      alto(i, h, h.x + h.ancho + letra * 0.5);
    }

    // Espaciadores de la autorreparable, justo encima del saco.
    if (q.espaciadores.length) {
      const xs = [0, ...distintas([...q.espaciadores].sort((a, b) => a - b), x => x.toFixed(1)), q.F];
      const juntos = xs.filter((x, k) => !k || x - xs[k - 1] > 3); // la doble raya del central cuenta una vez
      cadena(i, (q.saco?.y ?? q.lona) - letra * 1.3, juntos.slice(1).map((x, k) => ({ x1: juntos[k], x2: x })));
    }
    // Lo que la cabecera de la autorreparable sale por cada lado.
    for (const e of q.entradas) if ((e.x ?? 0) < 0) {
      const y = q.y0 + e.y + e.alto + letra * 0.6, texto = medidaVista(-e.x!);
      poner({ texto, valor: -e.x!, panel: i, linea: [e.x!, y, 0, y], auxiliares: [], giro: false, ancla: 'end', x: -letra * 0.3, y: y + letra * 1.05 });
    }
    // Tira o dobladillo de los lados y refuerzos: el número por dentro, al lado de la medida.
    const alLado = (y: number, ancho: number) => {
      const texto = medidaVista(ancho);
      for (const der of [false, true]) poner({ texto, valor: ancho, panel: i, linea: der ? [q.F - ancho, q.y0 + y, q.F, q.y0 + y] : [0, q.y0 + y, ancho, q.y0 + y], auxiliares: [],
        giro: false, ancla: der ? 'end' : 'start', x: der ? q.F - ancho - letra * 0.45 : ancho + letra * 0.45, y: q.y0 + y + letra * 0.35 });
    };
    const orden = [...q.entradas].sort((a, b) => a.y - b.y), libre = mayorHueco([...orden.map((e): [number, number] => [e.y, e.y + e.alto]), ...vistos.map((v): [number, number] => [v.y, v.y + v.alto])], q.saco?.y ?? q.lona);
    if (q.tira || q.dobladillo) alLado(libre, q.tira || q.dobladillo);
    if (q.refuerzo) for (const e of orden.slice(-1)) alLado(e.y + e.alto + letra * 0.9, q.refuerzo);

    if (q.bolsillo) {
      const b = q.bolsillo;
      cadena(i, b.y - letra * 0.5, seguidos(q.F, [b]));
      alto(i, b, b.x + letra * 0.8);
    }
    if (q.rotulacion) {
      const { x, y, ancho } = q.rotulacion;
      cadena(i, y, [{ x1: x, x2: x + ancho }]);
      // Lo que dista del borde es corto: su número va fuera, a la altura de la línea.
      const resto = q.F - x - ancho, texto = medidaVista(resto);
      if (resto > 0.05) poner({ texto, valor: resto, panel: i, linea: [x + ancho, q.y0 + y, q.F, q.y0 + y], auxiliares: [], giro: false, ancla: 'start', x: q.F + letra * 0.5, y: q.y0 + y + letra * 0.35 });
      xMax = Math.max(xMax, q.F + letra * (0.5 + anchoTexto(texto)));
      alto(i, { x, y, ancho: 0, alto: q.H - y }, x - letra * 2.2);
    }
  });

  const rotulos = paneles.flatMap((q, i) => rotulosDeTubos(q, i, cotas.filter(c => c.panel === i), letra));
  const aire = letra * 1.1, yMin = Math.min(...cotas.map(c => c.y - c.letra)) - aire;
  return { cotas, rotulos, letra, vista: { xMin: xMin - aire, yMin, ancho: xMax - xMin + 2 * aire, alto: fondo + letra * 1.6 - yMin } };
}

/** Lo que se escribe junto a la E.T. */
const rotuloTubo = ({ diametro, grueso, dato }: Pick<EntradaFrente, 'diametro' | 'grueso' | 'dato'>) =>
  `E.T. ${grueso ? `${diametro}×${grueso}` : `Ø${diametro.toLocaleString('es-ES')}`} mm${dato === 'deducido' ? ' · por confirmar' : ''}`;

type Zona = [x0: number, y0: number, x1: number, y1: number];
const pisa = (a: Zona, b: Zona) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
/** Lo que ocupa un número. */
export function zonaCota(c: CotaFrente): Zona {
  const w = anchoTexto(c.texto) * c.letra, h = c.letra * 0.75;
  if (c.giro) return [c.x - h, c.y - w / 2, c.x, c.y + w / 2];
  const x = c.ancla === 'middle' ? c.x - w / 2 : c.ancla === 'start' ? c.x : c.x - w;
  return [x, c.y - h, x + w, c.y];
}
export const zonaRotulo = (r: RotuloFrente): Zona => {
  const w = anchoRotulo(r.texto) * r.letra;
  return [r.x - w / 2, r.y - r.letra * 0.75, r.x + w / 2, r.y];
};
const anchoRotulo = (t: string) => [...t].reduce((s, c) => s + (' .·'.includes(c) ? 0.28 : c === 'm' ? 0.89 : c === 'Ø' ? 0.78 : /[ET]/.test(c) ? 0.65 : 0.58), 0);

/** Como en los planos: centrado y debajo de su E.T. Si ahí hay una cota o un cristal, encima de ella. */
function rotulosDeTubos(q: PanelFrente, panel: number, cotas: CotaFrente[], letraCotas: number): RotuloFrente[] {
  const m = letraCotas * 0.2, y0 = q.y0;
  const caja = (c: CajaFrente): Zona => [c.x, c.y + y0, c.x + c.ancho, c.y + c.alto + y0];
  const medidas: Zona[] = cotas.flatMap(c => [zonaCota(c), ...[c.linea, ...c.auxiliares].map(([a, b, d, e]): Zona => [Math.min(a, d) - m, Math.min(b, e) - m, Math.max(a, d) + m, Math.max(b, e) + m])]);
  if (q.rotulacion) medidas.push([q.rotulacion.x, y0 + q.rotulacion.y - letraCotas * 2.2, q.rotulacion.x + q.rotulacion.ancho, y0 + q.rotulacion.y + letraCotas * 2.2]);
  if (q.bolsillo) medidas.push(caja(q.bolsillo));
  const recortes = q.huecos.map(caja), bandas = q.entradas.map((e): Zona => [e.x ?? 0, y0 + e.y, (e.x ?? 0) + (e.ancho ?? q.F), y0 + e.y + e.alto]);
  const saco: Zona[] = q.saco ? [[0, y0 + q.saco.y - Math.max(0, q.desnivel), q.F, Infinity]] : [];
  const puestos: RotuloFrente[] = [];
  const poner = (texto: string, desde: number, hasta: number, alturasCon: (letra: number) => Array<{ y: number; estorban: Zona[] }>, sobre: Superficie) => {
    const probar = (letra: number) => {
      const w = anchoRotulo(texto) * letra, sitios = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9].map(k => Math.max(desde + w / 2 + letra * 0.5, Math.min(hasta - w / 2 - letra * 0.5, desde + (hasta - desde) * k)));
      const alturas = alturasCon(letra);
      // Antes centrado encima de la E.T. que debajo pero a un lado, junto a los números de una cadena.
      const opciones = [alturas.slice(0, 2), alturas.slice(2)].flatMap(grupo => sitios.flatMap(x => grupo.map(({ y, estorban }) => ({ r: { texto, x, y, letra, sobre, panel }, estorban }))));
      return opciones.find(({ r, estorban }) => ![...medidas, ...estorban, ...puestos.map(zonaRotulo)].some(z => pisa(zonaRotulo(r), z)));
    };
    // Si no cabe a su tamaño, algo más pequeño.
    const libre = probar(letraCotas * 0.88) ?? probar(letraCotas * 0.7);
    if (libre) puestos.push(libre.r);
  };
  for (const e of q.entradas) {
    if (!e.dato || e.dato === 'falta') continue;
    const fuera = [...bandas, ...recortes, ...saco, ...q.cristales.map(c => caja(c.visto)), [-Infinity, -Infinity, Infinity, y0] as Zona, [-Infinity, y0 + q.lona, Infinity, Infinity] as Zona];
    // Sin sitio debajo, encima de la propia E.T.; por arriba parecería de la E.T. anterior y es lo último.
    poner(rotuloTubo(e), e.x ?? 0, (e.x ?? 0) + (e.ancho ?? q.F), letra => [{ y: y0 + e.y + e.alto + letra * 1.05, estorban: fuera }, { y: y0 + e.y + e.alto / 2 + letra * 0.36, estorban: recortes },
      { y: y0 + e.y - letra * 0.35, estorban: fuera }], 'lona');
  }
  const bajo = q.tuboBajo;
  if (bajo) poner(rotuloTubo(bajo), 0, q.F, letra => [{ y: y0 + bajo.y + letra * 0.36, estorban: [] }, { y: y0 + (q.saco?.y ?? q.lona) - letra * 0.35, estorban: bandas }], q.saco ? 'saco' : 'lona');
  return puestos;
}

export const huecosDe = (q: PanelFrente, e: EntradaFrente) => q.huecos.filter(h => h.y < e.y + e.alto && h.y + h.alto > e.y);

/** Reparte centros ya ordenados para que ninguno quede a menos de `minimo` del siguiente, moviéndolos lo justo. */
export function separar(centros: number[], minimo: number): number[] {
  const y = [...centros];
  for (let vuelta = 0; vuelta < 40; vuelta++) for (let i = 1; i < y.length; i++) {
    const falta = minimo - (y[i] - y[i - 1]);
    if (falta > 0.001) { y[i - 1] -= falta / 2; y[i] += falta / 2; }
  }
  return y;
}

/** Centro del mayor tramo libre de la lona, de arriba abajo. */
function mayorHueco(ocupado: Array<[number, number]>, fin: number): number {
  let y = 0, mejor = [0, 0];
  for (const [a, b] of [...ocupado, [fin, fin] as [number, number]].sort((u, v) => u[0] - v[0])) {
    if (a - y > mejor[1] - mejor[0]) mejor = [y, a];
    y = Math.max(y, b);
  }
  return (mejor[0] + mejor[1]) / 2;
}

/** Tinta clara u oscura para escribir encima de un color. Con la luz del dibujo, la lona se ve algo más clara que su color. */
export function tintaSobre(color: string): 'clara' | 'oscura' {
  const lineal = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lineal[0] + 0.7152 * lineal[1] + 0.0722 * lineal[2] > 0.2 ? 'oscura' : 'clara';
}

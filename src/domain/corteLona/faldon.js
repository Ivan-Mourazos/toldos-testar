import { geometriaFaldon } from '../faldonGeometria.js';
import { cristalFaldon } from '../faldonRules.js';
import { anchosCristal } from './cristal.js';
import { anchoArial } from './texto.js';

export const NOMBRE_CRISTAL_FALDON = 'TRANSPARENTE 650 MI';
const SEPARACION_MM = 500;

function segmento(capa, [x1, y1], [x2, y2]) {
  return { capa, x1: x1 * 10, y1: y1 * 10, x2: x2 * 10, y2: y2 * 10 };
}

function contorno(capa, puntos, salto) {
  return puntos.flatMap((punto, i) => i === salto ? [] : [segmento(capa, punto, puntos[(i + 1) % puntos.length])]);
}

function pieza(nombre, caja, lineas, etiquetas, centro) {
  const largo = caja.ancho * 10, alto = caja.alto * 10;
  const h = Math.min(35, alto / 12, ...etiquetas.map((valor) => largo * 0.72 / anchoArial(valor, 1)));
  const textos = etiquetas.map((valor, i) => ({
    capa: 'texto', x: centro[0] * 10, y: centro[1] * 10 + ((etiquetas.length - 1) / 2 - i) * h * 1.7,
    h, valor, centrado: true
  }));
  return { nombre, largo, alto, marcas: [], sinReves: true, geometria: { lineas, arcos: [], textos } };
}

export function piezasFaldon({ faldon, letra = 'A', esPvc = false, flejePvc = esPvc, tela }) {
  const g = geometriaFaldon(faldon, { esPvc });
  const capa = esPvc ? 'DISCO1' : 'ROTULADOR';
  const lineas = contorno(capa, g.corte, g.saltoArco);
  for (const l of [...g.rayas, ...(g.puerta ?? [])]) {
    lineas.push(segmento('ROTULADOR', [l.x1, l.y1], [l.x2, l.y2]));
  }
  if (g.ventana) lineas.push(...contorno('ROTULADOR', g.ventana));
  const centro = g.terminado.reduce(([x, y], [a, b]) => [x + a / 4, y + b / 4], [0, 0]);
  const piezas = [pieza(letra, g.caja, lineas, [letra, tela].filter(Boolean), centro)];
  const enMm = ({ x, y, r, ...curva }) => ({ ...curva, x: x * 10, y: y * 10, r: r * 10 });
  if (g.arco) piezas[0].geometria.arcos.push(enMm({ ...g.arco, capa }));
  if (g.tubo) piezas[0].geometria.circulos = [enMm({ ...g.tubo, capa: 'ROTULADOR' })];
  for (const tira of g.tiras) {
    const { largo, ancho, doblez, filaOllaos, ollaos } = tira;
    const nombre = `${letra} ${tira.nombre}`;
    const lineasTira = contorno(capa, [[0, 0], [largo, 0], [largo, ancho], [0, ancho]]);
    lineasTira.push(segmento('ROTULADOR', [0, doblez], [largo, doblez]));
    const parte = pieza(nombre, { ancho: largo, alto: ancho }, lineasTira, [nombre], [largo / 2, 0.77 * ancho]);
    parte.geometria.circulos = ollaos.map(x => enMm({ capa: 'ROTULADOR', x, y: filaOllaos, r: 0.25 }));
    piezas.push({ ...parte, tira: true });
  }
  if (g.cristal) {
    const { ancho, alto } = g.cristal;
    const rollo = cristalFaldon(faldon.ventana.rolloCristal).ancho;
    anchosCristal(ancho, alto, rollo).forEach((tramo, i, tramos) => {
      const nombre = tramos.length > 1 ? `${letra} CRISTAL ${i + 1}` : `${letra} CRISTAL`;
      // Cuando el ancho del paño va a través del rollo, el alto ocupa su largo.
      const [x, y] = alto <= rollo ? [tramo, alto] : [alto, tramo];
      const corte = contorno('DISCO1', [[0, 0], [x, 0], [x, y], [0, y]]);
      piezas.push({ ...pieza(nombre, { ancho: x, alto: y }, corte,
        [tramos.length > 1 ? nombre : letra, NOMBRE_CRISTAL_FALDON], [x / 2, y / 2]), cristal: true });
    });
  }
  if (flejePvc) {
    for (const f of g.flejes) {
      const { largo, ancho } = f;
      const nombre = `${letra} FLEJE ${f.borde.toUpperCase()}`;
      const corte = contorno('DISCO1', [[0, 0], [largo, 0], [largo, ancho], [0, ancho]]);
      piezas.push(pieza(nombre, { ancho: largo, alto: ancho }, corte, [nombre], [largo / 2, ancho / 2]));
    }
  }
  return piezas;
}

export function dibujoFaldones(toldos) {
  const lineas = [], textos = [], arcos = [], circulos = [];
  let x = 0, alto = 0;
  const piezas = toldos.map((t) => {
    const partes = piezasFaldon(t);
    const seleccion = partes.filter(p => Boolean(p.cristal) === Boolean(t.soloCristal));
    for (let i = 0; i < t.unidades; i++) {
      for (const p of seleccion) {
        lineas.push(...p.geometria.lineas.map((l) => ({ ...l, x1: l.x1 + x, x2: l.x2 + x })));
        textos.push(...p.geometria.textos.map((r) => ({ ...r, x: r.x + x })));
        arcos.push(...p.geometria.arcos.map((a) => ({ ...a, x: a.x + x })));
        circulos.push(...(p.geometria.circulos ?? []).map((c) => ({ ...c, x: c.x + x })));
        x += p.largo + SEPARACION_MM;
        alto = Math.max(alto, p.alto);
      }
    }
    return { letra: t.letra, of: t.of, unidades: t.unidades, piezas: seleccion };
  });
  return { lineas, textos, arcos, circulos, piezas, largo: Math.max(0, x - SEPARACION_MM), alto };
}

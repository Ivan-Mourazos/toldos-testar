import { awningLetter } from '../domain/awningCompleteness.js';
import { estirarAlBorde } from '../domain/corteLona/estirarAlBorde.js';
import { anchoArial } from '../domain/corteLona/texto.js';
import { archivoCortePuertas, fusionarCortesPuertas, RENGLON_TITULO_MM, TITULO_MATERIAL_MM } from '../puertas/corte.ts';
import { recortar } from '../puertas/corteEnPlano.ts';
import { rotularOpciones } from '../puertas/opcionesRestos.ts';
import type { CortePuertas, EntidadesPuertas } from '../puertas/tipos.ts';
import { RADIO_MARCA } from './amarres.ts';
import { calcularPiscina, contornoRejilla } from './calcular.ts';
import { ANCHO_RANURA, LARGO_RANURA, ranurasDesague } from './desagues.ts';
import { ALTO_NUMERO, numerosEmpate } from './empates.ts';
import { caja, girar } from './geometria.ts';
import type { AvisoPiscina, CalculoPiscina, FichaPiscina, PanoPiscina, PedidoPiscinas, Punto, RepartoPanos } from './tipos.ts';

export interface CortePiscinas {
  lonas: { id: string; letra: string; of: string; lona: FichaPiscina['lona']; calculo: CalculoPiscina; cortes: CortePuertas[] }[];
  cortes: CortePuertas[];
  avisos: AvisoPiscina[];
  sinOf: string[];
  archivo: { nombre: string; dxf: string; entidades: EntidadesPuertas } | null;
}

type Linea = EntidadesPuertas['lineas'][number];
const mm = ([x, y]: Punto): Punto => [10 * x, 10 * y];
const lados = (p: Punto[]) => p.map((a, i): [Punto, Punto] => [a, p[(i + 1) % p.length]]);
const linea = (capa: string, [x1, y1]: Punto, [x2, y2]: Punto): Linea => ({ capa, x1, y1, x2, y2 });

function alRollo(pano: PanoPiscina) {
  const [a, b] = pano.enLona, [c, d] = pano.enRollo;
  const giro = (Math.atan2(d[1] - c[1], d[0] - c[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])) * 180 / Math.PI;
  function poner([x, y]: Punto): Punto {
    const [[u, v]] = girar([[x - a[0], y - a[1]]], giro);
    return mm([c[0] + u, c[1] + v]);
  }
  return { giro, poner };
}

function contiene(forma: Punto[], [x, y]: Punto) {
  let dentro = false;
  for (const [[a, b], [c, d]] of lados(forma)) {
    const dx = c - a, dy = d - b;
    const t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(x - a - t * dx, y - b - t * dy) < 1e-7) return true;
    if ((b > y) !== (d > y) && x < a + dx * (y - b) / dy) dentro = !dentro;
  }
  return dentro;
}

// Un lado puede salir del paño y volver a entrar. Se comprueba cada tramo entre cruces.
function tramos([x, y]: Punto, [u, v]: Punto, forma: Punto[], excluir: Punto[] = []) {
  const dx = u - x, dy = v - y, cortes = [0, 1];
  for (const [[a, b], [c, d]] of [...lados(forma), ...lados(excluir)]) {
    const ex = c - a, ey = d - b, det = dx * ey - dy * ex;
    if (Math.abs(det) < 1e-10) continue;
    const t = ((a - x) * ey - (b - y) * ex) / det;
    const s = ((a - x) * dy - (b - y) * dx) / det;
    if (t > 0 && t < 1 && s >= -1e-9 && s <= 1 + 1e-9) cortes.push(t);
  }
  cortes.sort((a, b) => a - b);
  const punto = (t: number): Punto => [x + t * dx, y + t * dy];
  const salida: [Punto, Punto][] = [];
  for (let i = 1; i < cortes.length; i++) {
    const a = cortes[i - 1], b = cortes[i], medio = punto((a + b) / 2);
    if (b - a > 1e-10 && contiene(forma, medio) && !contiene(excluir, medio)) salida.push([punto(a), punto(b)]);
  }
  return salida;
}

// Se prueba primero el centro de la franja libre y después alturas a ambos lados.
function nombrePano(valor: string, forma: Punto[], rejilla: Punto[]) {
  const { x0, x1, y0, y1 } = caja(forma), ancho = anchoArial(valor, 1);
  let mejor = { capa: 'texto', valor, centrado: true, x: 0, y: 0, h: 0 };
  for (const evitar of [rejilla, []]) {
    const bordes = [...lados(forma), ...lados(evitar)];
    for (let i = 0; i < 21; i++) {
      const y = (y0 + y1) / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (y1 - y0) / 22;
      for (const [[a], [b]] of tramos([x0, y], [x1, y], forma, evitar)) {
        const x = (a + b) / 2;
        let h = Math.min(300, .95 * (b - a) / ancho, 1.9 * Math.min(y - y0, y1 - y));
        while (h > mejor.h && h > 1e-6) {
          const w = h * ancho / 2;
          const zona = { x0: x - w, x1: x + w, y0: y - h / 2, y1: y + h / 2 };
          if (!bordes.some(([p, q]) => recortar([...p, ...q], zona, 0))) {
            mejor = { ...mejor, x, y, h };
            if (h === 300) return mejor;
            break;
          }
          h *= .9;
        }
      }
    }
    if (mejor.h) break;
  }
  return mejor;
}

// Se proyectan los bordes de la misma recta sobre el primero, aunque vayan en sentidos opuestos.
function unirInclinadas(lineas: Linea[]) {
  const salida: Linea[] = [];
  const pendientes = lineas.filter(l => {
    if (l.capa === 'DISCO1' && l.x1 !== l.x2 && l.y1 !== l.y2) return true;
    salida.push(l);
    return false;
  });
  while (pendientes.length) {
    const { x1, y1, x2, y2 } = pendientes.pop()!;
    const largo = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / largo, dy = (y2 - y1) / largo;
    const cerca = (x: number, y: number) => Math.abs((x - x1) * dy - (y - y1) * dx) < .001;
    const t = (x: number, y: number) => (x - x1) * dx + (y - y1) * dy;
    const punto = (s: number): Punto => [x1 + s * dx, y1 + s * dy];
    const intervalos = [[0, largo]];
    for (let i = pendientes.length - 1; i >= 0; i--) {
      const l = pendientes[i];
      if (!cerca(l.x1, l.y1) || !cerca(l.x2, l.y2)) continue;
      const a = t(l.x1, l.y1), b = t(l.x2, l.y2);
      intervalos.push([Math.min(a, b), Math.max(a, b)]);
      pendientes.splice(i, 1);
    }
    intervalos.sort(([a], [b]) => a - b);
    let [a, b] = intervalos[0];
    for (const [c, d] of intervalos.slice(1)) {
      if (c <= b + .001) b = Math.max(b, d);
      else {
        salida.push(linea('DISCO1', punto(a), punto(b)));
        [a, b] = [c, d];
      }
    }
    salida.push(linea('DISCO1', punto(a), punto(b)));
  }
  return salida;
}

function ranura(e: EntidadesPuertas, [x, y]: Punto, giro: number) {
  const r = ANCHO_RANURA * 5, l = LARGO_RANURA * 5 - r;
  const poner = (a: number, b: number): Punto => {
    const [[u, v]] = girar([[a, b]], giro);
    return [x + u, y + v];
  };
  for (const signo of [1, -1]) {
    e.lineas.push(linea('CUTTER', poner(-signo * l, -signo * r), poner(signo * l, -signo * r)));
    const [cx, cy] = poner(signo * l, 0), desde = (giro - signo * 90 + 720) % 360;
    e.arcos.push({ capa: 'CUTTER', x: cx, y: cy, r, desde, hasta: (desde + 180) % 360 });
  }
}

function cortar(id: string, letra: string, ficha: FichaPiscina, calculo: CalculoPiscina, reparto: RepartoPanos): CortePuertas {
  const { nombre: material, rollo } = ficha.lona, anchoRollo = rollo * 10, largo = reparto.largoRollo * 10;
  const e: EntidadesPuertas = { lineas: [], circulos: [], arcos: [], textos: [] };
  const amarres = [...calculo.esquinas, ...calculo.intermedias.flat()];
  const rejilla = (ficha.rejilla && contornoRejilla(calculo.hecha, ficha.rejilla)) ?? [];
  const ranuras = ranurasDesague(ficha, calculo, reparto);
  const colocadas: CortePuertas['colocadas'] = [];
  for (const pano of reparto.panos) {
    const { poner, giro } = alRollo(pano), nombre = letra + pano.nombre;
    const { x0, y0, x1, y1 } = caja(pano.enRollo);
    colocadas.push({ x: x0 * 10, y: y0 * 10, girada: false, pieza: {
      id: id + ':pano-' + pano.nombre, nombre, clase: 'pano', material, rollo, of: ficha.of, cantidad: 1,
      ancho: x1 - x0, alto: y1 - y0, contorno: pano.enRollo.map(([x, y]) => [x - x0, y - y0]),
      radio: 0, marcas: [], textos: [], huecos: [],
    } });
    const forma = pano.enRollo.map(mm);
    for (const [a, b] of lados(forma)) e.lineas.push(linea('DISCO1', a, b));
    for (const p of amarres) if (contiene(pano.enLona, p)) {
      const [x, y] = poner(p);
      e.circulos.push({ capa: 'ROTULADOR', x, y, r: RADIO_MARCA * 10 });
    }
    for (const [a, b] of lados(rejilla)) {
      for (const [p, q] of tramos(a, b, pano.enLona)) e.lineas.push(linea('ROTULADOR', poner(p), poner(q)));
    }
    for (const r of ranuras) if (contiene(pano.enLona, r.centro)) ranura(e, poner(r.centro), giro + r.giro);
    e.textos.push(nombrePano(nombre, forma, rejilla.map(poner)));
  }
  for (const { numero, enRollo } of numerosEmpate(calculo, reparto, rollo)) {
    for (const { punto, giro } of enRollo) {
      const [x, y] = mm(punto);
      e.textos.push({ capa: 'ROTULADOR', valor: String(numero), x, y, giro, h: ALTO_NUMERO * 10, centrado: true });
    }
  }
  const base = Math.min(anchoRollo, Math.max(...colocadas.map(t => t.y + t.pieza.alto * 10))) + 120;
  e.textos.push({ capa: 'texto', valor: material, x: 0, y: base + RENGLON_TITULO_MM, h: TITULO_MATERIAL_MM },
    { capa: 'texto', valor: 'CORTAR POR EL DERECHO', x: 0, y: base, h: TITULO_MATERIAL_MM });
  fusionarCortesPuertas(e, anchoRollo);
  e.lineas = unirInclinadas(e.lineas);
  for (const l of e.lineas) if (l.capa === 'DISCO1') {
    l.x1 = Math.min(largo, Math.max(0, l.x1));
    l.x2 = Math.min(largo, Math.max(0, l.x2));
    l.y1 = Math.min(anchoRollo, Math.max(0, l.y1));
    l.y2 = Math.min(anchoRollo, Math.max(0, l.y2));
  }
  estirarAlBorde(e, anchoRollo);
  return { material, anchoRollo, largo, opcion: 'principal', entidades: e, colocadas };
}

export function generarCortePiscinas(pedido: PedidoPiscinas): CortePiscinas {
  const lonas = pedido.elementos.map(({ id, input }, i) => {
    const letra = awningLetter(i), calculo = calcularPiscina(input);
    // Si el elegido ya no sale con estas medidas o esta lona, vuelven a ir los propuestos (como en calcularPiscina).
    const elegido = calculo.repartos.filter(r => r.id === input.reparto);
    const repartos = elegido.length ? elegido : calculo.repartos;
    const cortes = repartos.map(r => cortar(id, letra, input, calculo, r));
    if (cortes.length === 2) rotularOpciones(cortes[0], cortes[1],
      ['OPCIÓN 1 · MENOS LONA', 'OPCIÓN 2 · ' + repartos[1].nombre.toUpperCase()]);
    return { id, letra, of: input.of, lona: input.lona, calculo, cortes };
  });
  const cortes = lonas.flatMap(l => l.cortes);
  const avisos = lonas.flatMap(({ letra, calculo }) => calculo.avisos.map(a => ({ ...a, texto: 'Lona ' + letra + ': ' + a.texto })));
  const sinOf = pedido.elementos.filter(e => ['', 'SIN OF'].includes(e.input.of.trim().toUpperCase())).map(e => e.id);
  const completo = pedido.orderCode.trim() && cortes.length && lonas.every(l => l.cortes.length)
    && !sinOf.length && !avisos.some(a => a.nivel === 'error');
  return { lonas, cortes, avisos, sinOf, archivo: completo ? archivoCortePuertas(pedido.orderCode, cortes) : null };
}

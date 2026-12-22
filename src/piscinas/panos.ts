import { caja, girar, largosLados, superficie } from './geometria.ts';
import type { PanoPiscina, Punto, RepartoPanos } from './tipos.ts';

export const SOLAPE = 2;
const EPS = 1e-6;
/** Con pocos paños se prueban todos los órdenes; con muchos, en cada paso siguen solo los mejores. */
const PANOS_EXACTO = 7, MEJORES = 60;

export const numeroPanos = (ancho: number, rollo: number) => Math.max(1, Math.ceil((ancho - SOLAPE) / (rollo - SOLAPE) - EPS));

/** Se queda con la parte de la forma por encima (signo 1) o por debajo (signo −1) de una altura. */
function recortar(puntos: Punto[], altura: number, signo: 1 | -1): Punto[] {
  const fuera: Punto[] = [];
  puntos.forEach((a, i) => {
    const b = puntos[(i + 1) % puntos.length];
    const da = (a[1] - altura) * signo, db = (b[1] - altura) * signo;
    if (da >= -EPS) fuera.push(a);
    if ((da > EPS && db < -EPS) || (da < -EPS && db > EPS)) {
      const t = da / (da - db);
      fuera.push([a[0] + (b[0] - a[0]) * t, altura]);
    }
  });
  return fuera.filter((p, i) => {
    const q = fuera[(i + 1) % fuera.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4;
  });
}

/** Un corte que cruza la forma más de una vez dejaría el paño en trozos sueltos. */
function parteEnTrozos(puntos: Punto[], altura: number) {
  const lados = puntos.map(p => p[1] - altura).filter(d => Math.abs(d) > EPS).map(d => d > 0);
  return lados.filter((l, i) => l !== lados[(i + 1) % lados.length]).length > 2;
}

/** Bandas a lo largo de x, desde abajo; la última se queda con el ancho que falta. */
function bandas(contorno: Punto[], rollo: number): Punto[][] | null {
  const { y0, y1 } = caja(contorno), avance = rollo - SOLAPE;
  const panos: Punto[][] = [];
  for (let k = 0; k < numeroPanos(y1 - y0, rollo); k++) {
    const abajo = y0 + k * avance, arriba = abajo + rollo;
    if ((k > 0 && parteEnTrozos(contorno, abajo)) || (arriba < y1 - EPS && parteEnTrozos(contorno, arriba))) return null;
    panos.push(recortar(recortar(contorno, abajo, 1), arriba, -1));
  }
  return panos;
}

type Variante = { pano: number; puntos: Punto[]; largo: number };

/** Las posturas de un paño en el rollo: giros, nunca en espejo, porque la lona tiene derecho y revés. */
function variantes(panos: Punto[][], rollo: number): Variante[] {
  return panos.flatMap((puntos, pano) => {
    const c = caja(puntos), cabeDeTraves = c.x1 - c.x0 <= rollo + EPS && c.y1 - c.y0 < c.x1 - c.x0;
    return (cabeDeTraves ? [0, 180, 90, 270] : [0, 180]).flatMap(giro => {
      const g = girar(puntos, giro), b = caja(g), alto = b.y1 - b.y0;
      // Un paño más estrecho que el rollo se arrima a uno u otro orillo.
      return (alto < rollo - 1 ? [0, rollo - alto] : [0]).map(sube => ({
        pano, largo: b.x1 - b.x0, puntos: g.map(([x, y]): Punto => [x - b.x0, y - b.y0 + sube]),
      }));
    });
  });
}

/** Tramo que ocupa la forma a lo largo del rollo, a una altura dada. */
function tramo(puntos: Punto[], y: number) {
  let desde = Infinity, hasta = -Infinity;
  puntos.forEach(([x1, y1], i) => {
    const [x2, y2] = puntos[(i + 1) % puntos.length];
    if ((y1 - y) * (y2 - y) > 0 || y1 === y2) return;
    const x = x1 + (x2 - x1) * (y - y1) / (y2 - y1);
    desde = Math.min(desde, x);
    hasta = Math.max(hasta, x);
  });
  return { desde, hasta };
}

/** Lo mínimo que hay que correr `b` para que quede detrás de `a` sin pisarlo. */
function separacion(a: Punto[], b: Punto[]) {
  const ca = caja(a), cb = caja(b), abajo = Math.max(ca.y0, cb.y0), arriba = Math.min(ca.y1, cb.y1);
  let mayor = 0;
  for (const [, y] of [...a, ...b]) for (const yy of [y - 1e-5, y + 1e-5]) {
    if (yy <= abajo || yy >= arriba) continue;
    mayor = Math.max(mayor, tramo(a, yy).hasta - tramo(b, yy).desde);
  }
  return mayor;
}

/** Orden y postura de los paños que menos rollo gastan, encajando los extremos oblicuos unos con otros. */
function colocarEnRollo(panos: Punto[][], rollo: number) {
  const vs = variantes(panos, rollo);
  const entre = vs.map(a => vs.map(b => a.pano === b.pano ? 0 : separacion(a.puntos, b.puntos)));
  type Estado = { puestos: { v: number; x: number }[]; largo: number };
  // Para cada grupo de paños ya puestos y cuál va el último, solo interesa la forma más corta.
  let estados = new Map<string, Estado>();
  vs.forEach((v, i) => estados.set(`${1 << v.pano}:${i}`, { puestos: [{ v: i, x: 0 }], largo: v.largo }));
  for (let k = 1; k < panos.length; k++) {
    const siguientes = new Map<string, Estado>();
    for (const [clave, e] of estados) {
      const grupo = Number(clave.split(':')[0]);
      vs.forEach((v, i) => {
        if (grupo & (1 << v.pano)) return;
        const x = Math.max(...e.puestos.map(p => p.x + entre[p.v][i]));
        const largo = Math.max(e.largo, x + v.largo), nueva = `${grupo | (1 << v.pano)}:${i}`;
        const antes = siguientes.get(nueva);
        if (!antes || largo < antes.largo - EPS) siguientes.set(nueva, { puestos: [...e.puestos, { v: i, x }], largo });
      });
    }
    estados = panos.length <= PANOS_EXACTO ? siguientes
      : new Map([...siguientes].sort((a, b) => a[1].largo - b[1].largo).slice(0, MEJORES));
  }
  const mejor = [...estados.values()].reduce((a, b) => b.largo < a.largo - EPS ? b : a);
  const enRollo: Punto[][] = [];
  for (const { v, x } of mejor.puestos) enRollo[vs[v].pano] = vs[v].puntos.map(([px, py]) => [px + x, py]);
  return { enRollo, largo: mejor.largo };
}

function repartir(corte: Punto[], rollo: number, angulo: number, id: RepartoPanos['id'], nombre: string): RepartoPanos | null {
  const franjas = bandas(girar(corte, -angulo), rollo);
  if (!franjas) return null;
  const { enRollo, largo } = colocarEnRollo(franjas, rollo);
  const panos = franjas.map((p, i): PanoPiscina => ({ nombre: String(i + 1), enLona: girar(p, angulo), enRollo: enRollo[i] }));
  return { id, nombre, angulo, panos, largoRollo: largo };
}

const menor = (a: RepartoPanos | null, b: RepartoPanos | null) => !a || (b && b.largoRollo < a.largoRollo - EPS) ? b : a;

/** Primero el que menos lona gasta (Iván, 22/12/2026) y, si no es el habitual, el habitual detrás. Vacío si ninguno deja los paños enteros. */
export function repartosPanos(corte: Punto[], rollo: number, esRectangulo: boolean): RepartoPanos[] {
  if (corte.length < 3 || !(rollo > SOLAPE)) return [];
  let habitual: RepartoPanos | null, otro: RepartoPanos | null = null;
  if (esRectangulo) {
    const [largo, ancho] = largosLados(corte), corto = largo >= ancho ? 90 : 0;
    habitual = repartir(corte, rollo, corto, 'corto', 'Paños al lado corto');
    otro = repartir(corte, rollo, 90 - corto, 'largo', 'Paños al lado largo');
  } else {
    const angulos = corte.flatMap(([x, y], i) => {
      const [x2, y2] = corte[(i + 1) % corte.length], a = Math.atan2(y2 - y, x2 - x) * 180 / Math.PI;
      return [a, a + 90];
    }).map(a => Math.round((((a % 180) + 180) % 180) * 1e4) / 1e4);
    habitual = [...new Set(angulos)].reduce<RepartoPanos | null>(
      (m, a) => menor(m, repartir(corte, rollo, a, 'lado', 'Paños paralelos a un lado')), null);
    const paso = (habitual?.panos.length ?? 0) > PANOS_EXACTO ? 5 : 1;
    for (let a = 0; a < 180; a += paso) {
      // Ni encajando sin huecos se mejora lo que ya hay: no hace falta colocarlo.
      const mejor = Math.min(habitual?.largoRollo ?? Infinity, otro?.largoRollo ?? Infinity);
      const franjas = bandas(girar(corte, -a), rollo);
      if (!franjas || franjas.reduce((s, f) => s + superficie(f), 0) / rollo >= mejor) continue;
      otro = menor(otro, repartir(corte, rollo, a, 'libre', 'Paños girados'));
    }
  }
  if (!habitual) return otro ? [otro] : [];
  return otro && otro.largoRollo < habitual.largoRollo - EPS ? [otro, habitual] : [habitual];
}

import type { PiezaBolsa } from './tipos.ts';
import { Choques, siluetas, type Giro, type Pareja, type Silueta } from './siluetas.ts';

/** Entre un disco o una cordura curva y lo que tenga al lado. El hueco más justo de la oficina, en cuatro pedidos medidos, es de 10,4 a 12,8 mm. */
export const SEPARACION_CURVAS = 10;
/** Lo que se admite que una pieza sola pase del rollo: la cordura de Ø45 reforzada mide 1605 y se come ese medio centímetro (Iván, 30/12/2026). */
export const SOBRA = 6;
/** Las siluetas redondean las curvas unas centésimas: con esto la separación de verdad no baja de la que se pide. */
const REDONDEO = .1;
export interface PiezaPuesta { pieza: PiezaBolsa; x: number; y: number; giro: Giro; w: number; h: number }
interface Puesta { s: Silueta; x: number; y: number }
interface Turno { tipo: number; postura: number | null }

/** Alturas a las que se prueba un disco o una curva, además de las de las piezas ya puestas. */
const PASO = 20;
const PASO_FINO = 5;
/** Repartos que se prueban. Se cuentan repartos, no tiempo: el resultado no depende del ordenador. */
const INTENTOS = 2000;
/** Con muchas piezas cada reparto cuesta más: se prueban menos. */
const INTENTOS_PIEZAS = 60000;

/** Lo que se admite empeorar al principio de la búsqueda, en tanto por uno del largo. */
const MARGEN = .02;

/** Azar repetible: el mismo pedido da siempre el mismo corte. */
function sorteo(semilla: number) {
  let s = semilla >>> 0;
  return (n: number) => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) % n;
  };
}

/** Los tramos ocupados de la altura que se mira. Se reutilizan: esto se llama millones de veces por pedido. */
const desde: number[] = [], hasta: number[] = [];

/** El primer sitio libre, desde el principio del rollo, para una silueta a una altura. `parejas`: la silueta con cada una de las puestas. */
function primerHueco(s: Silueta, y: number, puestas: Puesta[], parejas: Pareja[], choques: Choques, tope: number): number {
  let n = 0;
  for (let i = 0; i < puestas.length; i++) {
    const p = puestas[i], tramos = choques.entre(parejas[i], y - p.y);
    for (let k = 0; k < tramos.length; k++) {
      const b = p.x + tramos[k][1];
      if (b > 0) { desde[n] = p.x + tramos[k][0]; hasta[n++] = b; }
    }
  }
  // Se avanza mientras algún tramo tape el sitio. Sin ordenarlos: con dos o tres vueltas basta, y ordenar costaba más.
  let x = 0;
  for (let avanza = true; avanza;) {
    avanza = false;
    for (let i = 0; i < n; i++) if (desde[i] < x && hasta[i] > x) {
      x = hasta[i]; avanza = true;
      if (x + s.w > tope) return Infinity;
    }
  }
  return Math.round(x * 100) / 100;
}

function poner(turnos: Turno[], posturas: Silueta[][], rollo: number, choques: Choques, tope: number, paso: number, hechas: Puesta[] = []): { puestas: Puesta[]; largo: number } | null {
  const puestas = [...hechas];
  let largo = Math.max(0, ...hechas.map(p => p.x + p.s.w));
  for (const { tipo, postura } of turnos.slice(hechas.length)) {
    let mejor: Puesta | null = null, fin = tope;
    for (const s of postura === null ? posturas[tipo] : [posturas[tipo][postura]]) {
      if (s.h > rollo + SOBRA) continue;
      // La que se pasa del rollo va sola a lo ancho, desde el borde.
      const alturas = new Set([0, Math.max(0, rollo - s.h)]), recta = s.trozos[0].recto, aire = recta ? 0 : SEPARACION_CURVAS + 2 * REDONDEO;
      const anotar = (y: number) => { if (y >= 0 && y <= rollo - s.h) alturas.add(y); };
      for (const p of puestas) {
        // Dos curvas se encajan a cualquier altura: de eso se ocupa la rejilla.
        if (!recta && !p.s.trozos[0].recto) continue;
        const junto = p.s.trozos[0].recto ? aire : SEPARACION_CURVAS + 2 * REDONDEO;
        anotar(p.y + p.s.h + junto); anotar(p.y - s.h - junto);
        if (recta) { anotar(p.y); anotar(p.y + p.s.h - s.h); }
      }
      if (!recta) for (let y = paso; y < rollo - s.h; y += paso) alturas.add(y);
      const parejas = puestas.map(p => choques.pareja(s, p.s));
      for (const y of [...alturas].sort((a, b) => a - b)) {
        const x = primerHueco(s, y, puestas, parejas, choques, fin);
        if (x + s.w < fin - .01) { fin = x + s.w; mejor = { s, x, y }; }
      }
    }
    if (!mejor) return null;
    puestas.push(mejor);
    largo = Math.max(largo, mejor.x + mejor.s.w);
  }
  return { puestas, largo };
}

/** Coloca las piezas de una tela en su rollo gastando el menor largo. Las rectas comparten raya de corte; los discos y la
 * cordura curva se encajan entre sí. Parte de las grandes y prueba cambios de orden y de giro, quedándose con lo que mejora. */
export function colocarEnRollo(piezas: PiezaBolsa[], rollo: number, intentos = Math.min(INTENTOS, Math.ceil(INTENTOS_PIEZAS / piezas.length))): { puestas: PiezaPuesta[]; largo: number } {
  if (!piezas.length) return { puestas: [], largo: 0 };
  const clave = (p: PiezaBolsa) => `${p.forma} ${p.w} ${p.h}`;
  const tipos = [...new Map(piezas.map(p => [clave(p), p])).values()];
  const posturas = tipos.map(siluetas), choques = new Choques(SEPARACION_CURVAS + REDONDEO), azar = sorteo(piezas.length);
  tipos.forEach((p, i) => { if (posturas[i].every(s => s.h > rollo + SOBRA)) throw new Error(`Una pieza de ${p.w} × ${p.h} mm no cabe en un rollo de ${rollo} mm`); });
  const deTipo = piezas.map(p => tipos.findIndex(t => clave(t) === clave(p)));
  // Los discos, al final: entran en los huecos que dejan los cuerpos.
  const peso = (t: number) => (tipos[t].forma === 'disco' ? 0 : 1e9) + tipos[t].w * tipos[t].h;
  const orden = [...deTipo].sort((a, b) => peso(b) - peso(a) || a - b);
  const salidas: Turno[][] = [orden.map(tipo => ({ tipo, postura: null }))];
  for (const tumbada of [0, 1]) salidas.push(orden.map(tipo => {
    const cabe = posturas[tipo][tumbada];
    return { tipo, postura: cabe && cabe.h <= rollo + SOBRA ? tumbada : null };
  }));
  type Reparto = { turnos: Turno[]; puestas: Puesta[]; largo: number; coste: number };
  const probar = (turnos: Turno[], actual: Reparto | null, tope: number): Reparto | null => {
    // Hasta el primer cambio, el reparto sale igual: no se repite.
    const cambio = actual ? turnos.findIndex((q, i) => q.tipo !== actual.turnos[i].tipo || q.postura !== actual.turnos[i].postura) : 0;
    if (cambio < 0) return actual;
    const r = poner(turnos, posturas, rollo, choques, tope, PASO, actual?.puestas.slice(0, cambio));
    // A igual largo, mejor cuanto más recogidas al principio del rollo: deja sitio para la siguiente mejora.
    return r && { turnos, ...r, coste: r.largo + r.puestas.reduce((t, p) => t + p.x + p.s.w, 0) / piezas.length / 100 };
  };
  let mejor: Reparto | null = null;
  for (const s of salidas) { const r = probar(s, null, Infinity); if (r && (!mejor || r.coste < mejor.coste)) mejor = r; }
  const inicial = mejor!;
  // Dos búsquedas: una que solo baja y otra que al principio admite empeorar.
  for (const margenInicial of [0, MARGEN]) {
    let actual = inicial;
    for (let i = 0; i < intentos; i++) {
      const t = actual.turnos.map(q => ({ ...q })), a = azar(t.length), b = azar(t.length);
      switch (azar(4)) {
        case 0: [t[a], t[b]] = [t[b], t[a]]; break;
        case 1: t.splice(b, 0, ...t.splice(a, 1)); break;
        case 2: t[a].postura = [null, ...posturas[t[a].tipo].keys()][azar(posturas[t[a].tipo].length + 1)]; break;
        default: { // Una tanda entera de piezas iguales, en la misma postura.
          const { tipo } = t[a], postura = azar(posturas[tipo].length), cuantas = 1 + azar(6);
          t.filter(q => q.tipo === tipo).slice(0, cuantas).forEach(q => { q.postura = postura; });
        }
      }
      // Al principio se admite empeorar un poco, para salir de un reparto sin salida; al final, nada.
      const margen = mejor!.largo * margenInicial * (1 - i / intentos) ** 2 * azar(1000) / 1000;
      const r = probar(t, actual, actual.largo + margen + rollo / 100);
      if (!r || r.coste > actual.coste + margen) continue;
      actual = r;
      if (r.coste < mejor!.coste) mejor = r;
    }
  }
  const { turnos } = mejor!;
  const gruesa = mejor!, fina = poner(turnos, posturas, rollo, choques, Infinity, PASO_FINO)!;
  const final = fina.largo < gruesa.largo ? fina : gruesa;
  const libres = piezas.map((p, i) => ({ p, tipo: deTipo[i] }));
  const puestas = final.puestas.map(({ s, x, y }, i): PiezaPuesta => {
    const [{ p }] = libres.splice(libres.findIndex(l => l.tipo === turnos[i].tipo), 1);
    return { pieza: p, x, y, giro: s.giro, w: s.w, h: s.h };
  });
  return { puestas, largo: final.largo };
}

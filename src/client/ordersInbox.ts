import type { CoordinaStatus, PedidoBandeja } from './types';
import type { ResumenBorrador } from '../borradores/tipos.ts';
import { productoDeModelos } from '../puertas/producto.ts';
import { TERMINADO_SIN_GENERAR, authorNames, coordinaGroup, isPendingGeneration, normalizeOf } from '../reviewRules.js';
import { generarToldosPermitido } from '../toldosEditable.js';

// Bandeja de Pedidos (diseño 24/09/2026, apartado 4): pendientes de generar (todo lo
// guardado y no generado, venga del estado que venga) e historial (generados).
//
// Las dos listas salen de fuentes distintas: los pendientes, del año actual y el
// anterior (un pedido de diciembre puede seguir pendiente en enero) y sin mirar el año
// del Historial; el historial, del año elegido en su propio campo.

// Años de los que se leen los pendientes: el actual y el anterior.
export function pendingYears(now = new Date()) {
  const year = now.getFullYear();
  return [year, year - 1];
}

// Toldos y remolques en la misma bandeja (fase 5): cada fila dice de qué es y un filtro deja ver
// solo unos. Un número es de toldos o de remolques; aun así la clave lleva el tipo para no confundirlos.
export type FiltroProducto = 'todos' | 'toldos' | 'remolques' | 'puertas' | 'cortinas' | 'systemdock' | 'piscinas' | 'bolsas';
export type Producto = Exclude<FiltroProducto, 'todos'>;
export const filtrosProducto = [
  { key: 'todos', label: 'Todos' },
  { key: 'toldos', label: 'Toldos' },
  { key: 'remolques', label: 'Remolques' },
  { key: 'puertas', label: 'Puertas' },
  { key: 'cortinas', label: 'Cortinas' },
  { key: 'systemdock', label: 'System Dock' },
  { key: 'piscinas', label: 'Piscinas' },
  { key: 'bolsas', label: 'Bolsas' },
] as const;

export function productoDe(review: { kind?: string } & { summary?: { models?: string[] } }): Producto {
  if (review.kind === 'puertas') return productoDeModelos(review.summary?.models ?? []);
  if (review.kind === 'piscinas' || review.kind === 'bolsas') return review.kind;
  return review.kind === 'remolques' ? review.kind : 'toldos';
}

export function claveBandeja(review: Pick<PedidoBandeja, 'kind' | 'orderCode'> & { summary?: { models?: string[] } }) {
  return `${productoDe(review)}:${review.orderCode}`;
}

// Junta las listas de varios años por número de pedido (si la carpeta no depende del
// año, las dos lecturas traen los mismos pedidos) y deja solo los pendientes de generar,
// del más reciente al más antiguo.
export function mergePendingReviews<T extends PedidoBandeja>(lists: T[][]) {
  return mergeReviews(lists).filter((review) => isPendingGeneration(review.status));
}

/**
 * La prioridad del pedido en CoordinaOT, para el borde de su fila (Iván, 11/11/2026: «que aparezca
 * el color de la prioridad en el borde»). Es del pedido, así que basta con la más alta de sus OF.
 * Sin dato de CoordinaOT, null: el borde queda sin color.
 */
export function prioridadDe(review: PedidoBandeja, status: CoordinaStatus | null): 1 | 2 | 3 | null {
  if (!status?.disponible) return null;
  const valores = (review.summary.awningList || []).map((item) => status.ofs?.[normalizeOf(item.of)]?.prioridad).filter((p): p is 1 | 2 | 3 => p === 1 || p === 2 || p === 3);
  return valores.length ? (Math.max(...valores) as 1 | 2 | 3) : null;
}

/** Todos los pedidos de varios años, uno por número (el más reciente) y de nuevo a viejo: los del buscador. */
export function mergeReviews<T extends PedidoBandeja>(lists: T[][]) {
  const byCode = new Map<string, T>();
  for (const review of lists.flat()) {
    const key = claveBandeja(review);
    const current = byCode.get(key);
    if (!current || (review.updatedAt || '') > (current.updatedAt || '')) byCode.set(key, review);
  }
  return [...byCode.values()].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

function normalize(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function matches(review: PedidoBandeja, query: string) {
  const term = normalize(query.trim());
  if (!term) return true;
  // En remolques, el número también como se escribió (AR.26.04286) y el perfil como modelo.
  const typed = 'numeroPedido' in review ? review.numeroPedido : '';
  const haystack = [review.orderCode, typed, review.summary.customer, ...(review.summary.ofs || []), ...(review.summary.models || [])].join(' ');
  return normalize(haystack).includes(term);
}

export function inboxSections<T extends PedidoBandeja>(
  { pending: pendingSource, history: historySource }: { pending: T[]; history: T[] },
  { me, scope, query, producto = 'todos' }: { me: string; scope: 'mine' | 'all'; query: string; producto?: FiltroProducto }
) {
  const ofProduct = (review: T) => producto === 'todos' || productoDe(review) === producto;
  const pendingAllList = pendingSource.filter((review) => isPendingGeneration(review.status) && ofProduct(review));
  // Con «ANA / LUIS» (lo cogió Luis en CoordinaOT) es de quien lo lleva ahora.
  const pendingMineList = pendingAllList.filter((review) => authorNames(review.summary.technician).at(-1) === me);
  const pending = (scope === 'mine' ? pendingMineList : pendingAllList).filter((review) => matches(review, query));
  // Toldos y remolques llegan en dos listas seguidas: sin reordenar, los días de remolques que no tienen
  // toldos (p. ej. el de hoy) quedaban al final del historial (Iván, 21/10/2026).
  const history = historySource.filter((review) => (review.status === 'PRODUCED' || review.status === TERMINADO_SIN_GENERAR) && ofProduct(review) && matches(review, query))
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  return { pending, history, pendingMine: pendingMineList.length, pendingAll: pendingAllList.length };
}

// Borradores (diseño 01/10/2026): todos ven todos, con el mismo filtro de tipo y la misma búsqueda
// que los pedidos; «Míos» son los que guardé yo. No son pendientes: no cuentan en ningún número.
export function borradoresVisibles(
  borradores: ResumenBorrador[],
  { me, scope, query, producto = 'todos' }: { me: string; scope: 'mine' | 'all'; query: string; producto?: FiltroProducto }
) {
  const term = normalize(query.trim());
  return borradores
    .filter((borrador) => producto === 'todos' || borrador.kind === producto)
    .filter((borrador) => scope === 'all' || borrador.savedBy === me)
    .filter((borrador) => !term || normalize([borrador.orderCode, borrador.numeroPedido, borrador.summary.customer, ...borrador.summary.models].join(' ')).includes(term))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

// Cuándo se guardó un borrador: día, mes y hora («01/10, 09:30»).
export function fechaBorrador(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  // A mano: en es-ES el día suelto sale sin cero («1/10») y aquí se quieren dos cifras.
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${dos(date.getDate())}/${dos(date.getMonth() + 1)}, ${dos(date.getHours())}:${dos(date.getMinutes())}`;
}

// Bloques de la bandeja según CoordinaOT (diseño 29/09/2026): el grupo sale de cómo
// están sus OF allí, no del estado guardado aquí. Sin respuesta, todo por revisar.
export const pendingGroupOrder = [
  { key: 'por_revisar', label: 'Por revisar', tone: 'review' },
  { key: 'devuelto', label: 'Devueltos', tone: 'returned' },
  { key: 'aprobado', label: 'Aprobados · falta generar', tone: 'approved' }
] as const;

export function reviewAwnings(review: PedidoBandeja) {
  return (review.summary.awningList || []).filter(item => !review.ofsEntregaActual || review.ofsEntregaActual.includes(normalizeOf(item.of)))
    .map((item) => ({ letter: item.letter, of: item.of }));
}

export function pendingGroups<T extends PedidoBandeja>(pending: T[], status: CoordinaStatus | null) {
  return pendingGroupOrder
    .map((group) => ({ ...group, reviews: pending.filter((review) => {
      const elementos = reviewAwnings(review);
      const estado = generarToldosPermitido(elementos, status) === null ? 'aprobado' : coordinaGroup(elementos, status);
      return estado === group.key;
    }) }))
    .filter((group) => group.reviews.length > 0);
}

// Fecha con dos cifras en día y mes, como en el resto de la web: 24/09/2026.
export function formatListDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// Historial (Iván, 11/11/2026: «casi prefiero una pestaña nueva» y «la gente lo busca en vez de
// bajar»): los generados del año van por meses de calendario. Se pintan los `meses` más
// recientes que tengan pedidos (un año pasado empieza por su último mes) y al pie «Ver <mes>»
// trae el siguiente. Filtrando se ve todo el año. Los que no tienen fecha salen al final.
const NOMBRES_MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const claveMes = (valor?: string) => {
  const d = new Date(valor || '');
  return Number.isNaN(d.getTime()) ? null : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
export const nombreMes = (clave: string) => {
  const [anio, mes] = clave.split('-').map(Number);
  const nombre = NOMBRES_MES[mes - 1];
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${anio}`;
};

export function recortarPorMeses<T extends { updatedAt?: string; status?: string }>(history: T[], meses: number, buscando: boolean) {
  const claves = [...new Set(history.map((p) => claveMes(p.updatedAt)).filter((c): c is string => c !== null))].sort().reverse();
  if (buscando || claves.length <= meses) return { visibles: history, ocultos: 0, siguiente: null as string | null };
  const enVista = new Set(claves.slice(0, meses));
  const visibles = history.filter((p) => { const c = claveMes(p.updatedAt); return c !== null && enVista.has(c); });
  return { visibles, ocultos: history.length - visibles.length, siguiente: nombreMes(claves[meses]) };
}

/** Los generados de un año agrupados por mes, del más reciente al más antiguo; dentro, por días. */
export function groupByMonth<T extends PedidoBandeja>(reviews: T[]) {
  const grupos: { key: string; label: string; reviews: T[] }[] = [];
  for (const review of reviews) {
    const key = claveMes(review.updatedAt) ?? 'sin-fecha';
    let grupo = grupos.find((g) => g.key === key);
    if (!grupo) { grupo = { key, label: key === 'sin-fecha' ? 'Sin fecha' : nombreMes(key), reviews: [] }; grupos.push(grupo); }
    grupo.reviews.push(review);
  }
  return grupos;
}

/** Pedidos: lo que se ha generado hoy (día local), para ver que salió lo que se acaba de pasar. */
export function generadosDeHoy<T extends { updatedAt?: string; status?: string }>(history: T[], ahora = new Date()) {
  return history.filter((p) => {
    const d = new Date(p.updatedAt || '');
    return p.status !== TERMINADO_SIN_GENERAR && !Number.isNaN(d.getTime()) && d.toDateString() === ahora.toDateString();
  });
}

// Historial por días, como CoordinaOT: «Jueves 24/09/26 · 15 pedidos» (Iván, 28/09/2026).
export function groupByDay<T extends PedidoBandeja>(reviews: T[]) {
  const groups: { key: string; label: string; reviews: T[] }[] = [];
  for (const review of reviews) {
    const date = new Date(review.updatedAt);
    // Día local, no UTC: un pedido guardado de noche no salta al día siguiente.
    const key = Number.isNaN(date.getTime()) ? 'sin-fecha' : `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    let group = groups.find((item) => item.key === key);
    if (!group) {
      const weekday = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('es-ES', { weekday: 'long' });
      const day = Number.isNaN(date.getTime()) ? 'Sin fecha' : date.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit' });
      group = { key, label: weekday ? `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${day}` : day, reviews: [] };
      groups.push(group);
    }
    group.reviews.push(review);
  }
  return groups;
}

// Etiquetas de toldos de una fila (Iván, 01/10/2026: «no caben si hay varios toldos»).
// Hasta `limit` toldos se enseña una etiqueta por toldo; con más, los toldos vecinos que
// tienen el mismo estado se juntan en una sola («A–C»), y el detalle va en el título.
const numeroDeLetra = (letra: string) => [...letra].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
const letrasSeguidas = (anterior: string, siguiente: string) => numeroDeLetra(anterior) + 1 === numeroDeLetra(siguiente);

export function collapseAwnings<T extends { letter: string }>(items: T[], keyOf: (item: T) => string, limit = 6, comprobarLetras = false) {
  const groups: { label: string; items: T[] }[] = [];
  const crowded = items.length > limit;
  for (const item of items) {
    const last = groups[groups.length - 1];
    const previo = last?.items.at(-1);
    if (crowded && last && keyOf(last.items[0]) === keyOf(item)
      && (!comprobarLetras || (previo && letrasSeguidas(previo.letter, item.letter)))) last.items.push(item);
    else groups.push({ label: item.letter, items: [item] });
    const group = groups[groups.length - 1];
    if (group.items.length > 1) group.label = `${group.items[0].letter}–${item.letter}`;
  }
  return groups;
}

/**
 * Ancho de las columnas Cliente y Elementos según lo que hay en la lista (Iván, 30/12/2026: «se podría adaptar el
 * espacio del cliente según el largo necesario para los elementos»): el cliente mide lo que su nombre más largo y
 * los elementos lo que la fila que más lleva. Es el mismo para todas las filas, para que las columnas no bailen.
 * Se calcula por letras, sin medir la pantalla; el CSS decide qué cede cuando no cabe todo.
 */
export function anchosBandeja(filas: { cliente: string; fichas: { label: string; aviso: boolean }[] }[]) {
  const cliente = Math.max(0, ...filas.map(f => f.cliente.length * 6.7));
  const elementos = Math.max(0, ...filas.map(f => f.fichas.reduce((suma, ficha) => suma + 41 + ficha.label.length * 7.5 + (ficha.aviso ? 17 : 0), 0)));
  return { cliente: Math.round(Math.min(420, Math.max(150, cliente))), elementos: Math.round(Math.max(200, elementos)) };
}

// Nota de devolución de CoordinaOT por toldo. CoordinaOT la guarda por OF, y varios toldos pueden
// compartir OF (AR2604890: 18 cortinas en la 0232762). Iván, 21/10/2026: salía en todos y no debe;
// va una vez, en el primer toldo de la OF, con las letras de los que la comparten.
export function notasDevolucion(items: { letter: string; of?: string | null }[], status: CoordinaStatus | null, comprobarLetras = false) {
  const notas: Record<string, { nota: string; letras: string }> = {};
  if (!status?.disponible) return notas;
  const porOf = new Map<string, number[]>();
  items.forEach((item, i) => {
    const of = normalizeOf(item.of);
    if (of) porOf.set(of, [...porOf.get(of) ?? [], i]);
  });
  for (const [of, indices] of porOf) {
    const estado = status.ofs?.[of];
    // CoordinaOT manda la nota también mientras el autor la corrige (en curso,
    // 27/11/2026): justo cuando viene aquí a corregir. Sin nota no hay nada que enseñar.
    if (!estado?.nota) continue;
    const seguidos = indices.every((n, k) => k === 0 || n === indices[k - 1] + 1
      && (!comprobarLetras || letrasSeguidas(items[indices[k - 1]].letter, items[n].letter)));
    const letras = indices.length === 1 ? '' : seguidos && indices.length > 2
      ? `${items[indices[0]].letter}–${items[indices.at(-1)!].letter}`
      : indices.map((n) => items[n].letter).join(', ');
    notas[items[indices[0]].letter] = { nota: estado.nota, letras };
  }
  return notas;
}

// Al desplegar un pedido con muchos elementos, sus OF van en columnas (Iván, 02/10/2026: «es una
// tontería ocupar tanto si apenas salen datos»). Con pocos, una fila por OF, como siempre.
export function detalleEnColumnas(elementos: number) {
  return elementos > 3;
}

// Etiquetas de modelos de una fila (Iván, 01/10/2026: «no caben si el pedido lleva varios»).
// Una por modelo distinto; con más de `max` se enseñan los `shown` primeros y el resto
// queda para una etiqueta «+N» cuyo título los lista todos.
export function limitModels(models: string[] | undefined, max = 4, shown = 3) {
  const distinct = Array.from(new Set(models || []));
  if (distinct.length <= max) return { visible: distinct, hidden: [] as string[] };
  return { visible: distinct.slice(0, shown), hidden: distinct.slice(shown) };
}

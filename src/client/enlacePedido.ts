// Abrir la web con un pedido ya cargado (Iván, 07/10/2026): CoordinaOT enlaza aquí con
// `?pedido=AR2604351` desde la ficha del pedido, y la web lo busca sola como si se hubiera
// escrito en «Buscar pedido».
//
// Y con `?revisar=AR2604351` (Iván, 19/10/2026): cuando el pedido ya se mandó a revisión,
// el botón de CoordinaOT pasa a «Revisar» y abre Pedidos con ese pedido ya abierto.

import { isPendingGeneration } from '../reviewRules.js';

// Dos letras y siete cifras hoy (AR2604351); se deja algo de holgura por si cambia la serie.
const NUMERO_PEDIDO = /^[A-Z]{1,3}\d{5,9}$/;

function numeroDe(busqueda: string, clave: string): string | null {
  const crudo = new URLSearchParams(busqueda).get(clave);
  if (!crudo) return null;
  const numero = crudo.replace(/[.\s-]/g, '').toUpperCase();
  return NUMERO_PEDIDO.test(numero) ? numero : null;
}

/** El número de pedido que trae la dirección, sin puntos ni espacios, o null si no trae
 *  ninguno que lo parezca. Sin puntos porque así se nombran los archivos que se generan. */
export function pedidoDeEnlace(busqueda: string): string | null {
  return numeroDe(busqueda, 'pedido');
}

/** El pedido que hay que abrir en Pedidos para revisarlo, con el mismo formato. */
export function revisionDeEnlace(busqueda: string): string | null {
  return numeroDe(busqueda, 'revisar');
}

/** La misma dirección sin el pedido: se deja así en la barra para que recargar la página
 *  no vuelva a buscarlo (ni a preguntar si se sustituye lo que haya en el formulario). */
export function sinPedidoEnEnlace(href: string): string {
  const url = new URL(href);
  url.searchParams.delete('pedido');
  url.searchParams.delete('revisar');
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Lo que manda CoordinaOT a una pestaña ya abierta, y la respuesta para que sepa que se ha recibido. */
export const MENSAJE_ABRIR_PEDIDO = 'coordina:abrir-pedido';
export const MENSAJE_PEDIDO_RECIBIDO = 'planteamientos:pedido-recibido';

export type PedidoDeCoordina = { numero: string; modo: 'pedido' | 'revisar' };

/** Solo CoordinaOT puede pedir que se abra un pedido; en pruebas, la máquina local. */
export function origenDeCoordina(origen: string): boolean {
  try {
    const { protocol, hostname, port } = new URL(origen);
    if (protocol !== 'http:' && protocol !== 'https:') return false;
    if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
    return hostname === 'coordina' || hostname === 'coordina.toldosgomez.local'
      || (hostname === '192.168.0.90' && port === '4300');
  } catch {
    return false;
  }
}

/** El pedido que trae un mensaje, ya comprobado con las mismas reglas que la dirección. */
export function pedidoDeMensaje(datos: unknown): PedidoDeCoordina | null {
  if (typeof datos !== 'object' || datos === null) return null;
  const { tipo, url } = datos as { tipo?: unknown; url?: unknown };
  if (tipo !== MENSAJE_ABRIR_PEDIDO || typeof url !== 'string') return null;
  let busqueda: string;
  try {
    busqueda = new URL(url).search;
  } catch {
    return null;
  }
  const revisar = revisionDeEnlace(busqueda);
  if (revisar) return { numero: revisar, modo: 'revisar' };
  const numero = pedidoDeEnlace(busqueda);
  return numero ? { numero, modo: 'pedido' } : null;
}

export type PedidoGuardado = { orderCode: string; producto: 'toldos' | 'remolques' | 'puertas' | 'bolsas' | 'piscinas'; datos: unknown };

/**
 * El pedido guardado con ese número, preguntando a la vez en cada producto: así «Revisar» no espera a que lleguen las
 * listas enteras de Pedidos. Si estuviera en dos productos, el mismo que saldría en la bandeja: antes el pendiente y,
 * si no, el más reciente. null si no está (o no se ha podido leer): entonces se busca en las listas, como antes.
 */
export async function pedidoGuardado(
  numero: string,
  pedir: (url: string) => Promise<Response> = (url) => fetch(url, { cache: 'no-store' }),
  { piscinas = false }: { piscinas?: boolean } = {},
): Promise<PedidoGuardado | null> {
  const codigo = encodeURIComponent(numero);
  const sitios = [
    ['toldos', 'reviews'], ['remolques', 'remolques/pedidos'], ['puertas', 'puertas/pedidos'], ['bolsas', 'bolsas/pedidos'],
    ...(piscinas ? [['piscinas', 'piscinas/pedidos'] as const] : []),
  ] as const;
  const leidos = await Promise.all(sitios.map(async ([producto, ruta]) => {
    try {
      const respuesta = await pedir(`/api/${ruta}/${codigo}`);
      if (!respuesta.ok) return null;
      const datos = await respuesta.json() as { orderCode?: string; status?: string; updatedAt?: string };
      if (datos.orderCode?.replace(/[.\s-]/g, '').toUpperCase() !== numero) return null;
      return { orderCode: datos.orderCode, producto, datos, pendiente: isPendingGeneration(datos.status ?? ''), updatedAt: datos.updatedAt ?? '' };
    } catch {
      return null;
    }
  }));
  const [mejor] = leidos.filter((leido) => leido !== null)
    .sort((a, b) => Number(b.pendiente) - Number(a.pendiente) || b.updatedAt.localeCompare(a.updatedAt));
  return mejor ? { orderCode: mejor.orderCode, producto: mejor.producto, datos: mejor.datos } : null;
}

/**
 * Adónde lleva `?pedido=` (Iván, 21/10/2026): CoordinaOT enseña «Plantear» aunque el pedido ya esté guardado
 * aquí, y entonces se cargaba en Nuevo pedido al revisar y se quedaba allí. Si ya está en Pedidos (toldos,
 * remolques o puertas), se abre allí; si no, se plantea como siempre.
 */
export async function destinoDeEnlace(
  numero: string,
  pedir: (url: string) => Promise<Response> = (url) => fetch(url),
  { piscinas = false }: { piscinas?: boolean } = {},
): Promise<'revisar' | 'plantear'> {
  const codigo = encodeURIComponent(numero);
  const urls = [
    `/api/reviews/${codigo}`,
    `/api/remolques/pedidos/${codigo}`,
    `/api/puertas/pedidos/${codigo}`,
    ...(piscinas ? [`/api/piscinas/pedidos/${codigo}`] : []),
    `/api/bolsas/pedidos/${codigo}`,
  ];
  for (const url of urls) {
    try {
      if ((await pedir(url)).ok) return 'revisar';
    } catch { /* Sin respuesta: se sigue como hasta ahora. */ }
  }
  return 'plantear';
}

/** `?herramienta=cmt` abre «Planos a corte» y `?herramienta=modelos`, «Estado de los modelos». */
export function herramientaDeEnlace(busqueda: string): 'cmt' | 'modelos' | null {
  const herramienta = new URLSearchParams(busqueda).get('herramienta');
  return herramienta === 'cmt' || herramienta === 'modelos' ? herramienta : null;
}

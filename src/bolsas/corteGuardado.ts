import { Worker } from 'node:worker_threads';
import { cortePedido, type CortePedido, type LineaBolsas } from './pedido.ts';

// Buscar el reparto que menos lona gasta tarda de 4 a 12 segundos en un pedido grande. Se hace una vez por pedido, en un hilo
// aparte para no parar la web, y se guarda: el mismo pedido da siempre el mismo corte.

const MAXIMO = 40;
const hechos = new Map<string, CortePedido>();
const enMarcha = new Map<string, { espera: Promise<void>; interesados: number; parar: () => void }>();

export const claveCorte = (lineas: LineaBolsas[]) => JSON.stringify(lineas.map(({ referencia, patron, cantidad, color }) => [referencia, patron, cantidad, color]));

function guardar(clave: string, corte: CortePedido) {
  hechos.delete(clave); hechos.set(clave, corte);
  if (hechos.size > MAXIMO) hechos.delete(hechos.keys().next().value!);
  return corte;
}

/** El corte del pedido. Si no está hecho, lo calcula aquí mismo: quien pueda esperar, que llame antes a `prepararCorte`. */
export function corteBolsas(lineas: LineaBolsas[]): CortePedido {
  const clave = claveCorte(lineas);
  return guardar(clave, hechos.get(clave) ?? cortePedido(lineas));
}

/** Deja hecho el corte sin parar la web. Si todos los que lo esperaban se van (`signal`), se deja de calcular. */
export async function prepararCorte(lineas: LineaBolsas[], signal?: AbortSignal): Promise<void> {
  const clave = claveCorte(lineas);
  if (!lineas.length || hechos.has(clave) || signal?.aborted) return;
  let tarea = enMarcha.get(clave);
  if (!tarea) {
    const hilo = new Worker(new URL('./hiloCorte.ts', import.meta.url), { workerData: lineas.map(({ referencia, patron, cantidad, color }) => ({ referencia, patron, cantidad, color })) });
    const espera = new Promise<void>((listo, fallo) => {
      hilo.once('message', (corte: CortePedido) => { guardar(clave, corte); listo(); });
      hilo.once('error', fallo);
      hilo.once('exit', () => listo());
    }).finally(() => { if (enMarcha.get(clave)?.espera === espera) enMarcha.delete(clave); });
    tarea = { espera, interesados: 0, parar: () => { enMarcha.delete(clave); void hilo.terminate(); } };
    enMarcha.set(clave, tarea);
  }
  const mia = tarea;
  mia.interesados++;
  const irse = () => { if (--mia.interesados === 0) mia.parar(); };
  signal?.addEventListener('abort', irse, { once: true });
  try { await mia.espera; } finally { signal?.removeEventListener('abort', irse); }
}

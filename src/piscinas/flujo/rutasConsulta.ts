import { loadRpsFabrics } from '../../rpsCatalog.js';
import { filasPedidoRps } from '../../remolques/rps/pedido-rps.ts';
import type { AppExpressMinima } from '../../puertas/flujo/rutasPedidos.ts';
import { LONAS_SEMILLA, lonasPiscina } from '../lonas.ts';
import { leerPedidoPiscinas } from '../pedido.ts';
import { piscinasDesdeRps } from '../rps.ts';
import type { EntradaVistaPiscinas, RespuestaLonasPiscina, RespuestaPedidoRpsPiscinas } from './tipos.ts';
import { vistaPiscinas } from './vista.ts';

/** Las lonas de RPS y, si no responde, las de siempre: sin lona no se puede ni ver el plano. */
export async function lonasDisponibles(leer: () => Promise<{ code: string; description: string }[]> = loadRpsFabrics): Promise<RespuestaLonasPiscina> {
  try {
    const lonas = lonasPiscina(await leer());
    if (lonas.length) return { lonas };
  } catch (error) {
    console.error('Lonas de piscina: RPS no responde, se usa la lista de reserva.', error instanceof Error ? error.message : error);
  }
  return { lonas: LONAS_SEMILLA };
}

export async function pedidoRpsPiscinas(numero: string, leer: typeof filasPedidoRps = filasPedidoRps): Promise<RespuestaPedidoRpsPiscinas> {
  const leido = await leer(numero);
  if (!leido) return { pedido: null };
  const lineas = leido.filas.map(f => ({ articulo: f.CodArticle ?? '', cantidad: Number(f.Quantity ?? 1), descripcion: f.Description ?? '',
    comentario: f.Comment ?? '', of: f.CodManufacturingOrder ?? '' }));
  return { pedido: { numero: leido.numero, fecha: leido.fecha ?? '', cliente: leido.cliente, ...piscinasDesdeRps(lineas) } };
}

const texto = (valor: unknown) => typeof valor === 'string' ? valor.trim().slice(0, 200) : '';

export function leerEntradaVista(cuerpo: unknown): EntradaVistaPiscinas {
  const { pedido, cabecera, tecnico } = (cuerpo ?? {}) as Record<string, unknown>;
  const c = (cabecera ?? {}) as Record<string, unknown>, fecha = texto(c.fecha);
  return { pedido: leerPedidoPiscinas(pedido), tecnico: texto(tecnico),
    cabecera: { cliente: texto(c.cliente), fecha: /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : new Date().toLocaleDateString('sv-SE') } };
}

/** Las consultas de la ficha. Solo leen: RPS con SELECT y el plano en memoria. */
export function registrarConsultasPiscinas(app: AppExpressMinima, { leerPedido = filasPedidoRps, leerLonas = loadRpsFabrics }: {
  leerPedido?: typeof filasPedidoRps; leerLonas?: () => Promise<{ code: string; description: string }[]>;
} = {}) {
  app.get('/api/piscinas/rps-pedido', async (req, res) => {
    try {
      const { numero } = (req as { query?: { numero?: unknown } }).query ?? {};
      res.set('Cache-Control', 'no-store').json(await pedidoRpsPiscinas(texto(numero), leerPedido));
    } catch (error) {
      console.error('No se pudo consultar RPS para piscinas', error instanceof Error ? error.message : error);
      res.status(503).json({ error: 'No se ha podido leer el pedido de RPS. Prueba otra vez o rellena la ficha a mano.' });
    }
  });

  app.get('/api/piscinas/lonas', async (_req, res) => { res.set('Cache-Control', 'no-store').json(await lonasDisponibles(leerLonas)); });

  app.post('/api/piscinas/vista', async (req, res) => {
    let entrada: EntradaVistaPiscinas;
    try { entrada = leerEntradaVista(req.body); } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'La ficha no se puede leer.' });
      return;
    }
    try { res.set('Cache-Control', 'no-store').json(vistaPiscinas(entrada)); } catch (error) {
      console.error('No se pudo dibujar la vista de piscinas', error);
      res.status(422).json({ error: 'Con estas medidas no se puede dibujar el plano. Revísalas.' });
    }
  });
}

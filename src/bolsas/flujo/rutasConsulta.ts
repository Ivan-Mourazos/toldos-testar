import type { AppExpressMinima } from '../../flujoPedidos/rutasPedidos.ts';
import { filasPedidoRps } from '../../remolques/rps/pedido-rps.ts';
import { loadRpsFabrics } from '../../rpsCatalog.js';
import { lineasBolsas } from '../calculo.ts';
import { prepararCorte } from '../corteGuardado.ts';
import { leerPedidoBolsas } from '../ficha.ts';
import { LONAS_SEMILLA, lonasBolsa } from '../lonas.ts';
import { bolsasDesdeRps } from '../rps.ts';
import type { EntradaVistaBolsas, RespuestaLonasBolsa, RespuestaPedidoRpsBolsas } from './tipos.ts';
import { vistaBolsas } from './vista.ts';

/** Las lonas de RPS y, si no responde, las de siempre: sin lona no se puede ni ver el plano. */
async function lonasDisponibles(leer: () => Promise<{ code: string; description: string }[]>): Promise<RespuestaLonasBolsa> {
  try {
    const lonas = lonasBolsa(await leer());
    if (lonas.length) return { lonas };
  } catch (error) {
    console.error('Lonas de bolsas: RPS no responde, se usa la lista de reserva.', error instanceof Error ? error.message : error);
  }
  return { lonas: LONAS_SEMILLA };
}

async function pedidoRpsBolsas(numero: string, leer: typeof filasPedidoRps): Promise<RespuestaPedidoRpsBolsas> {
  const leido = await leer(numero);
  if (!leido) return { pedido: null };
  const lineas = leido.filas.map(f => ({ articulo: f.CodArticle ?? '', cantidad: Number(f.Quantity ?? 1), descripcion: f.Description ?? '',
    comentario: f.Comment ?? '', of: f.CodManufacturingOrder ?? '' }));
  return { pedido: { numero: leido.numero, fecha: leido.fecha ?? '', cliente: leido.cliente, ...bolsasDesdeRps(lineas, leido.cliente?.nombre ?? '') } };
}

const texto = (valor: unknown) => typeof valor === 'string' ? valor.trim().slice(0, 200) : '';

function leerEntradaVista(cuerpo: unknown): EntradaVistaBolsas {
  const { pedido, cabecera, tecnico } = (cuerpo ?? {}) as Record<string, unknown>;
  const c = (cabecera ?? {}) as Record<string, unknown>, fecha = texto(c.fecha);
  return { pedido: leerPedidoBolsas(pedido), tecnico: texto(tecnico),
    cabecera: { cliente: texto(c.cliente), fecha: /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : new Date().toLocaleDateString('sv-SE') } };
}

/** Las consultas de la pantalla. Solo leen: RPS con SELECT y el plano en memoria. */
export function registrarConsultasBolsas(app: AppExpressMinima, { leerPedido = filasPedidoRps, leerLonas = loadRpsFabrics }: {
  leerPedido?: typeof filasPedidoRps; leerLonas?: () => Promise<{ code: string; description: string }[]>;
} = {}) {
  app.get('/api/bolsas/rps-pedido', async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store').json(await pedidoRpsBolsas(texto(req.query.numero), leerPedido));
    } catch (error) {
      console.error('No se pudo consultar RPS para bolsas', error instanceof Error ? error.message : error);
      res.status(503).json({ error: 'No se ha podido leer el pedido de RPS. Prueba otra vez o añade las bolsas a mano.' });
    }
  });

  app.get('/api/bolsas/lonas', async (_req, res) => { res.set('Cache-Control', 'no-store').json(await lonasDisponibles(leerLonas)); });

  app.post('/api/bolsas/vista', async (req, res) => {
    let entrada: EntradaVistaBolsas;
    try { entrada = leerEntradaVista(req.body); } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'El pedido no se puede leer.' });
      return;
    }
    // Si la pantalla cambia el pedido mientras se calcula, corta esta petición y pide otra: este corte ya no hace falta.
    const seFue = new AbortController(), salida = res as unknown as { on(evento: 'close', f: () => void): void; writableEnded: boolean };
    salida.on('close', () => { if (!salida.writableEnded) seFue.abort(); });
    try {
      await prepararCorte(lineasBolsas(entrada.pedido).lineas, seFue.signal);
      if (seFue.signal.aborted) return;
      res.set('Cache-Control', 'no-store').json(vistaBolsas(entrada));
    } catch (error) {
      console.error('No se pudo dibujar la vista de bolsas', error);
      res.status(422).json({ error: 'No se ha podido dibujar el corte de este pedido. Revisa las bolsas y vuelve a probar.' });
    }
  });
}

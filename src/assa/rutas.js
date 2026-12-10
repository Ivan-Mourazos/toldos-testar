import { crearServicioLotes, CARPETA_PRUEBAS_ASSA } from './archivos.js';
import { referenciasConocidas } from './lineasManuales.js';

export function registrarRutasAssa(app, { oda, servicio = crearServicioLotes({ oda,
  ...(process.env.COMBURSA_PRUEBAS_RED === '1' ? { carpeta: CARPETA_PRUEBAS_ASSA } : {}) }) } = {}) {
  // Del navegador solo llegan opciones y las líneas metidas a mano, que se validan; no registra el lote en CoordinaOT.
  app.get('/api/assa/referencias', (_req, res) => { res.json(referenciasConocidas()); });
  for (const [ruta, metodo] of [['vista', 'vista'], ['borrador', 'abrir'], ['confirmar', 'confirmar'], ['enviar', 'mandar']]) {
    app.post(`/api/assa/lote/${ruta}`, async (req, res, next) => {
      try { res.setHeader('Cache-Control', 'no-store'); res.json(await servicio[metodo](req.body ?? {})); }
      catch (error) { next(error); }
    });
  }
}

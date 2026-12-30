const estados = { INVALID_INPUT: 400, FORBIDDEN: 403, NOT_FOUND: 404, VERSION_CONFLICT: 409, ILEGIBLE: 503 };

export function registrarRutasEstadoModelos(app, store) {
  const ruta = '/api/estado-modelos';
  app.get(ruta, async (_req, res) => {
    res.set('Cache-Control', 'no-store').json(await store.getSnapshot());
  });
  app.post(ruta, async (req, res) => {
    const nueva = await store.crear(req.body);
    res.status(201).json(nueva);
  });
  app.put(ruta + '/:id', async (req, res) => {
    res.json(await store.cambiar(req.params.id, req.body));
  });
  app.use(ruta, (error, _req, res, next) => {
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'No se pudieron leer los datos enviados.' });
    const status = estados[error.code];
    if (!status) return next(error);
    res.status(status).json({ error: error.message, current: error.current });
  });
}

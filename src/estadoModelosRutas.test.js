import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { registrarRutasEstadoModelos } from './estadoModelosRutas.js';
import { createEstadoModelosStore } from './estadoModelosStore.js';

it('sirve la lista sin caché, crea, modifica y explica los errores', async () => {
  await fs.mkdir('tmp', { recursive: true });
  const dir = await fs.mkdtemp(path.resolve('tmp/rutas-estado-'));
  const file = path.join(dir, 'datos.json');
  const app = express();
  app.use(express.json());
  registrarRutasEstadoModelos(app, createEstadoModelosStore({ file, technicians: ['ANA', 'IVÁN'], base: [], logger: { warn: vi.fn() } }));
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const url = 'http://127.0.0.1:' + server.address().port + '/api/estado-modelos';
    async function enviar(status, body, id) {
      const res = await fetch(id ? url + '/' + id : url, { method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      expect(res.status).toBe(status);
      const datos = await res.json();
      if (status >= 400) expect(datos.error).toBeTruthy();
      return datos;
    }
    const duda = { usuario: 'ANA', modelo: 'toldos:IRIS', pregunta: '¿Cómo?' };
    const { id } = await enviar(201, duda);
    const cambio = { usuario: 'ANA', accion: 'responder', texto: 'Así', version: 1 };
    const actual = await enviar(200, cambio, id);
    expect(actual).toMatchObject({ estado: 'contestada', version: 2 });
    const res = await fetch(url);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ pendientes: [actual] });
    expect((await enviar(409, cambio, id)).current).toEqual(actual);
    await enviar(403, { ...cambio, accion: 'aprobar', version: 2 }, id);
    await enviar(404, cambio, 'otro');
    await enviar(400, {});
    await fs.writeFile(file, '{');
    await enviar(503, duda);
    expect(await (await fetch(url)).json()).toEqual({ pendientes: [], ilegible: true });
  } finally {
    await new Promise(resolve => server.close(resolve));
    await fs.rm(dir, { recursive: true, force: true });
  }
});

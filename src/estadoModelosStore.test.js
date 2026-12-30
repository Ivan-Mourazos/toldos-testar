import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createEstadoModelosStore } from './estadoModelosStore.js';

const duda = { modelo: 'toldos:IRIS', pregunta: '¿Cómo?', usuario: 'ANA' };
const base = [{ id: 'a', tipo: 'duda', modelo: duda.modelo, pregunta: duda.pregunta },
  { id: 'b', tipo: 'falta', modelo: duda.modelo, pregunta: 'Falta algo' }];
const respuesta = { accion: 'responder', usuario: 'ana', version: 0, texto: ' Sí ' };
const revision = { usuario: 'IVÁN', version: 1, accion: 'aprobar' };
const fecha = '2026-12-30T12:00:00.000Z';
let dir, file, store;
const abrir = (lista = base) => createEstadoModelosStore({ file, technicians: ['ANA', 'IVÁN'], base: lista,
  ahora: () => fecha, nuevoId: () => '1', logger: { warn: vi.fn() } });

beforeEach(async () => {
  await fs.mkdir('tmp', { recursive: true });
  dir = await fs.mkdtemp(path.resolve('tmp/estado-modelos-'));
  file = path.join(dir, 'datos.json');
  store = abrir();
});
afterEach(() => fs.rm(dir, { recursive: true, force: true }));

it('lee sin crear, guarda solo cambios y conserva respuestas aunque desaparezca la pregunta', async () => {
  expect((await store.getSnapshot()).pendientes).toHaveLength(2);
  expect(await fs.readdir(dir)).toEqual([]);
  const actual = await store.cambiar('a', respuesta);
  expect(actual.respuesta).toEqual({ texto: 'Sí', por: 'ANA', fecha });
  expect(await fs.readFile(file, 'utf8')).not.toContain('pregunta');
  const nueva = await abrir([]).crear({ ...duda, pregunta: ' ¿Otra? ' });
  expect(nueva).toMatchObject({ id: 'web-1', pregunta: '¿Otra?', version: 1, creada: { por: 'ANA', fecha } });
  expect((await abrir([]).getSnapshot()).pendientes).toEqual([nueva]);
  expect((await abrir().getSnapshot()).pendientes[0]).toEqual(actual);
  const cerrado = abrir([{ ...base[0], cerrada: { fecha, como: 'Hecho' } }]);
  await expect(cerrado.cambiar('a', { ...revision, accion: 'reabrir' })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
});

it('evita repetir identificadores y permite devolver sin aprobar antes', async () => {
  const primera = await store.crear(duda);
  const segunda = await store.crear(duda);
  expect(segunda.id).toMatch(/^web-/);
  expect(segunda.id).not.toBe(primera.id);
  await store.cambiar(primera.id, { ...respuesta, version: 1 });
  const abierta = await store.cambiar(primera.id, { ...revision, version: 2, accion: 'devolver', nota: ' Aclarar ' });
  expect(abierta).toEqual({ ...primera, version: 3, nota: 'Aclarar' });
  expect((await abrir().getSnapshot()).pendientes.slice(-2)).toEqual([abierta, segunda]);
});

it('una falta se puede cerrar una vez y volver a abrir', async () => {
  await store.cambiar('b', { ...revision, accion: 'cerrar', version: 0 });
  await expect(store.cambiar('b', { ...revision, accion: 'cerrar' })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  expect(await store.cambiar('b', { ...revision, accion: 'reabrir' })).toEqual({ ...base[1], version: 2, estado: 'abierta' });
});

it('serializa las respuestas simultáneas y permite corregir la primera', async () => {
  const [primera, segunda] = await Promise.allSettled([store.cambiar('a', respuesta), store.cambiar('a', respuesta)]);
  expect(segunda.reason).toMatchObject({ code: 'VERSION_CONFLICT', current: primera.value });
  expect(await store.cambiar('a', { ...respuesta, version: 1, texto: 'No' })).toMatchObject({ version: 2, respuesta: { texto: 'No' } });
});

it('aprueba, devuelve con nota, cierra y reabre sin perder el historial', async () => {
  await store.cambiar('a', respuesta);
  expect((await store.cambiar('a', revision)).estado).toBe('aprobada');
  await expect(store.cambiar('a', { ...respuesta, version: 2 })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  const devuelta = await store.cambiar('a', { ...revision, accion: 'devolver', version: 2, nota: ' Revisar ' });
  expect(devuelta).toEqual({ ...base[0], estado: 'abierta', version: 3, nota: 'Revisar' });
  const lineas = (await fs.readFile(path.join(dir, 'datos-history.jsonl'), 'utf8')).trim().split('\n').map(l => JSON.parse(l));
  expect(lineas[1]).toMatchObject({ usuario: 'IVÁN', accion: 'aprobar', fecha, pendiente: { respuesta: { texto: 'Sí' } } });
  expect(lineas[2].pendiente).toEqual(devuelta);
  expect((await store.cambiar('a', { ...revision, accion: 'cerrar', version: 3 })).cerrada).toEqual({ por: 'IVÁN', fecha });
  expect(await store.cambiar('a', { ...revision, accion: 'reabrir', version: 4 })).not.toHaveProperty('cerrada');
});

it.each(['aprobar', 'devolver', 'cerrar', 'reabrir'])('reserva %s al revisor', async accion => {
  await expect(store.cambiar('a', { ...respuesta, accion })).rejects.toMatchObject({ code: 'FORBIDDEN' });
});

it('rechaza entradas y transiciones inválidas sin escribir', async () => {
  for (const cambio of [{ modelo: 'otro' }, { usuario: 'otro' }, { pregunta: ' ' }]) {
    await expect(store.crear({ ...duda, ...cambio })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  }
  for (const cambio of [{ texto: ' ' }, { texto: 'x'.repeat(1001) }, { version: '0' },
    { accion: 'otra' }, ...['aprobar', 'devolver', 'reabrir'].map(accion => ({ accion, usuario: 'IVÁN' }))]) {
    await expect(store.cambiar('a', { ...respuesta, ...cambio })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  }
  await expect(store.cambiar('b', respuesta)).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  expect(await fs.readdir(dir)).toEqual([]);
});

it.each(['{', '{}', '{"formato":1,"pendientes":[{}]}'])('protege el fichero ilegible %s', async contenido => {
  await fs.writeFile(file, contenido);
  expect(await store.getSnapshot()).toMatchObject({ ilegible: true, pendientes: base });
  await expect(store.crear(duda)).rejects.toMatchObject({ code: 'ILEGIBLE' });
  await expect(store.cambiar('a', respuesta)).rejects.toMatchObject({ code: 'ILEGIBLE' });
  expect(await fs.readFile(file, 'utf8')).toBe(contenido);
});

import { registrarArchivosEscritos } from '../cadPaginas/cambiosManuales.ts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pedidoVariasTelas } from '../domain/corteLona/fixtures/variasTelas.js';
import { generarCorteLona } from '../domain/corteLona/index.js';
import { archivoCorte } from '../domain/corteLona/opcionesArchivo.js';
import { corteDelPlano } from './corteDwg.js';
import { crearAlmacenConfirmaciones } from './confirmaciones.js';
import { aprobacionDeTodas, crearFlujoDwg, huellaDatos, planosDe, type FicheroPlano } from './flujo.ts';

// Varios planos por pedido (toldos de varias telas, 25/10/2026): se abren, se confirman, se guardan y se mandan juntos.

let raiz: string;
let flujo: ReturnType<typeof crearFlujoDwg>;
let editable: ReturnType<typeof crearFlujoDwg>;
let produccion: boolean;
let planoBloqueado: string;
const pedido = { ...pedidoVariasTelas(), orderCode: 'AR2600096' };
// generarCorteLona es JS: sus tipos inferidos no llevan las opciones ni los planos de cristal (`incluidoEn`).
const resultado = (generarCorteLona as (o: unknown, opciones: unknown) => unknown)(pedido, { ofStockSacos: '0230811' }) as {
  plano: Array<{ dxf: string; incluidoEn?: string } | null>; cortes: Parameters<typeof archivoCorte>[0] };
const nombres = ['AR2600096 (AZUL5010-2500) (plano).dxf', 'AR2600096 (BLANCA9016-2500) (plano).dxf'];
const lineas = (t: string) => (t.match(/\nLINE\r?\n/g) ?? []).length;

beforeEach(async () => {
  await fs.mkdir(path.resolve('tmp'), { recursive: true });
  raiz = await fs.mkdtemp(path.resolve('tmp/flujo-dwg-'));
  produccion = true;
  planoBloqueado = '';
  flujo = crearFlujoDwg({
    ajustes: async () => ({ productionEnabled: true, corteBorradoresDirectory: path.join(raiz, 'borradores'),
      corteBorradoresRed: String.raw`\\toldosgomez.local\DFS_POL\oftecnica\BORRADORES CORTE`, corteLonaPlanoDirectory: path.join(raiz, '{YYYY}') }),
    leer: async (ruta) => fs.readFile(ruta, 'utf8'),
    escribir: async (f) => { await fs.mkdir(path.dirname(f.savedPath), { recursive: true }); await fs.writeFile(f.savedPath, f.contenido); },
    confirmaciones: crearAlmacenConfirmaciones({ carpeta: async () => path.join(raiz, 'confirmados') }),
  });
  editable = crearFlujoDwg({
    editable: true,
    toldos: true,
    ajustes: async () => ({ productionEnabled: produccion, corteBorradoresDirectory: path.join(raiz, 'borradores'),
      corteBorradoresRed: String.raw`\\toldosgomez.local\DFS_POL\oftecnica\BORRADORES CORTE`, corteLonaPlanoDirectory: path.join(raiz, '{YYYY}') }),
    leer: ruta => fs.readFile(ruta, 'utf8'),
    escribir: async f => {
      if (f.filename === planoBloqueado) throw Object.assign(new Error('Plano bloqueado'), { code: 'EACCES' });
      await fs.mkdir(path.dirname(f.savedPath), { recursive: true }); await fs.writeFile(f.savedPath, f.contenido);
    },
    confirmaciones: crearAlmacenConfirmaciones({ carpeta: async () => path.join(raiz, 'confirmados') }),
  });
});
afterEach(async () => { await fs.rm(raiz, { recursive: true, force: true }); });

const preparar = async (carpeta: string) => ({ avisos: [] as string[], ficheros: resultado.plano.filter((p) => p && !p.incluidoEn)
  .map((p, i): FicheroPlano => ({ filename: nombres[i], savedPath: path.join(carpeta, nombres[i]), contenido: Buffer.from(p!.dxf, 'utf8') })) });

// Estos recorridos escriben y restauran varios planos: con seis trabajadores en Windows pueden superar 5 s.
describe('toldos: aceptación al pasar a revisión, sin Confirmar corte', { timeout: 15_000 }, () => {
  it.each(['regenerar', 'guardar'] as const)('%s: si falla el segundo plano restaura el primero y conserva los borradores', async accion => {
    await editable.borrador({ orderCode: pedido.orderCode, preparar });
    const carpeta = path.join(raiz, '2026', 'TOLDOS');
    await fs.mkdir(carpeta, { recursive: true });
    for (const nombre of nombres) await fs.writeFile(path.join(carpeta, nombre), `Anterior: ${nombre}`);
    const borradores = await Promise.all(nombres.map(n => fs.readFile(path.join(raiz, 'borradores', n))));
    // Los anteriores los escribió la web para este pedido: se pueden sustituir.
    const propios = nombres.map(n => path.join(carpeta, n));
    const preparado = accion === 'regenerar'
      ? await editable.prepararRegeneracion({ orderCode: pedido.orderCode, technician: 'ANA', usuario: 'IVÁN', preparar, propios })
      : await editable.alGuardar({ orderCode: pedido.orderCode, technician: 'ANA', confirmOverwrite: true, mantener: true, propios });
    if (!preparado || 'respuesta' in preparado) throw new Error('Debe preparar la escritura');
    planoBloqueado = nombres[1];
    await expect(preparado.escribir()).rejects.toMatchObject({ statusCode: 500, message: expect.stringContaining(nombres[1]) });
    for (const [i, nombre] of nombres.entries()) {
      expect(await fs.readFile(path.join(carpeta, nombre), 'utf8')).toBe(`Anterior: ${nombre}`);
      expect(await fs.readFile(path.join(raiz, 'borradores', nombre))).toEqual(borradores[i]);
    }
  });

  it('en simulación mantener o aceptar no mueve ni borra el borrador existente', async () => {
    await editable.borrador({ orderCode: pedido.orderCode, preparar });
    const ruta = path.join(raiz, 'borradores', nombres[0]);
    const antes = await fs.readFile(ruta);
    produccion = false;
    const guardado = await editable.alGuardar({ orderCode: pedido.orderCode, technician: 'ANA', confirmOverwrite: true, mantener: true });
    if (!guardado || 'respuesta' in guardado) throw new Error('debe poder guardar en simulación');
    await guardado.escribir(); await guardado.limpiar();
    expect(guardado.corteConfirmado.plano).toBe(ruta);
    expect(await fs.readFile(ruta)).toEqual(antes);
    await expect(fs.stat(path.join(raiz, '2026'))).rejects.toMatchObject({ code: 'ENOENT' });
  });
  it('con varios planos ajenos, el aviso los nombra a todos en plural', async () => {
    const carpeta = path.join(raiz, '2026', 'TOLDOS');
    await fs.mkdir(carpeta, { recursive: true });
    const dos = [nombres[0], `otro ${nombres[0]}`];
    for (const n of dos) await fs.writeFile(path.join(carpeta, n), 'plano de otro técnico');
    await expect(editable.prepararRegeneracion({ orderCode: pedido.orderCode, technician: 'ANA', usuario: 'IVÁN',
      preparar: async () => ({ ficheros: dos.map(filename => ({ filename, savedPath: path.join(carpeta, filename), contenido: Buffer.from('nuevo') })), avisos: [] }) }))
      .rejects.toThrow(`Ya existen los planos ${dos.join(' · ')} en la carpeta del año y pueden ser de otro técnico. No se sustituirán: si sobran, muévelos o renómbralos y guarda otra vez.`);
  });
  it('restaura los retoques previos si falla el guardado después de publicar el corte nuevo', async () => {
    const carpeta = path.join(raiz, '2026', 'TOLDOS');
    await fs.mkdir(carpeta, { recursive: true });
    const ruta = path.join(carpeta, nombres[0]);
    await fs.writeFile(ruta, 'retoques previos de ZWCAD');
    await expect(editable.prepararRegeneracion({ orderCode: pedido.orderCode, technician: 'ANA', usuario: 'IVÁN', preparar }))
      .rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('puede ser de otro técnico. No se sustituirá') });
    const nuevo = await editable.prepararRegeneracion({ orderCode: pedido.orderCode, technician: 'ANA', usuario: 'IVÁN', preparar, propios: [ruta] });
    expect(await fs.readFile(ruta, 'utf8')).toBe('retoques previos de ZWCAD');
    await nuevo.escribir();
    expect(await fs.readFile(ruta, 'utf8')).not.toBe('retoques previos de ZWCAD');
    await nuevo.deshacer();
    expect(await fs.readFile(ruta, 'utf8')).toBe('retoques previos de ZWCAD');
  });
  it('prepara la regeneración sin tocar disco ni pedir aceptar cambios ajenos; puede deshacerse si falla guardar', async () => {
    await editable.borrador({ orderCode: pedido.orderCode, preparar });
    const antes = await fs.readFile(path.join(raiz, 'borradores', nombres[0]));
    const nuevo = await editable.prepararRegeneracion({ orderCode: pedido.orderCode, technician: 'ANA', usuario: 'IVÁN', datos: 'nuevos', preparar });
    expect(await fs.readFile(path.join(raiz, 'borradores', nombres[0]))).toEqual(antes);
    expect(nuevo.corteConfirmado.huella).not.toBe('');
    expect(nuevo.corteConfirmado.por).toBe('IVÁN');
    await expect(fs.stat(nuevo.corteConfirmado.plano)).rejects.toMatchObject({ code: 'ENOENT' });
    await nuevo.escribir();
    expect((await editable.aceptarActual(nuevo.corteConfirmado, undefined, 'IVÁN'))).toHaveProperty('dwg');
    await nuevo.deshacer();
    await expect(fs.stat(nuevo.corteConfirmado.plano)).rejects.toMatchObject({ code: 'ENOENT' });
    expect(await fs.readFile(path.join(raiz, 'borradores', nombres[0]))).toEqual(antes);
  });
  it('abre el borrador aunque los datos actuales ya no permitan recalcularlo', async () => {
    await editable.borrador({ orderCode: pedido.orderCode, preparar });
    const abierto = await editable.borrador({ orderCode: pedido.orderCode,
      preparar: async () => { throw new Error('No debe recalcular al abrir'); } });
    expect(abierto.cuerpo).toMatchObject({ existente: true, ficheros: nombres.map(filename => ({ filename })) });
  });
  it('pregunta la primera vez, aceptar guarda la huella, sin cambios sigue y otro cambio vuelve a preguntar', async () => {
    await editable.borrador({ orderCode: pedido.orderCode, preparar, datos: 'antes' });
    const pregunta = await editable.alGuardar({ orderCode: pedido.orderCode, technician: 'IVÁN', confirmOverwrite: true, datos: 'ahora' });
    if (!pregunta || !('respuesta' in pregunta)) throw new Error('debe preguntar');
    const { huella } = pregunta.respuesta.cuerpo as { huella: string };
    expect(pregunta.respuesta.cuerpo).toMatchObject({ cambioCorte: true });
    const guardado = await editable.alGuardar({ orderCode: pedido.orderCode, technician: 'ANA', usuario: 'IVÁN', confirmOverwrite: true, datos: 'ahora', aceptarHuella: huella });
    if (!guardado || 'respuesta' in guardado) throw new Error('debe guardar');
    expect(guardado.corteConfirmado).toMatchObject({ huella, por: 'IVÁN', datos: 'ahora' });
    await guardado.escribir(); await guardado.limpiar();
    expect(await editable.aceptarActual(guardado.corteConfirmado, undefined, 'ANA')).toHaveProperty('dwg');
    expect(await editable.alGuardar({ orderCode: pedido.orderCode, technician: 'ANA', confirmOverwrite: true,
      revisado: guardado.corteConfirmado, pendienteAceptacion: true })).toHaveProperty('respuesta');
    const aceptadoSinRegenerar = await editable.alGuardar({ orderCode: pedido.orderCode, technician: 'ANA', confirmOverwrite: true,
      revisado: guardado.corteConfirmado, pendienteAceptacion: true, aceptarHuella: huella });
    expect(aceptadoSinRegenerar).toMatchObject({ corteConfirmado: { huella, por: 'ANA' } });
    expect(await editable.aceptarActual({ ...guardado.corteConfirmado, huella: 'otra' }, undefined, 'ANA')).toHaveProperty('respuesta');
    expect(await editable.aceptarActual({ ...guardado.corteConfirmado, huella: 'otra' }, huella, 'ANA')).toMatchObject({ corteConfirmado: { huella, por: 'ANA' } });
    // Una aceptación vieja no autoriza una huella distinta, aunque llegue por otra petición.
    expect(await editable.aceptarActual({ ...guardado.corteConfirmado, huella: 'otra' }, 'vieja', 'ANA')).toHaveProperty('respuesta');
  });
  it('un objeto en una capa que no va a la máquina se avisa al aceptar, al guardar y al mandar, sin parar el corte', async () => {
    await editable.borrador({ orderCode: pedido.orderCode, preparar });
    const ruta = path.join(raiz, 'borradores', nombres[1]);
    // Una raya de corte pasada a la capa 0 en ZWCAD, por despiste.
    const dxf = (await fs.readFile(ruta, 'utf8')).replace(/\r\n/g, '\n');
    const registros = dxf.split(/\n(?= {2}0\n)/), enLaCero = (i: number) => registros.map((r, j) => (j === i ? r.replace('\n  8\nDISCO1\n', '\n  8\n0\n') : r)).join('\n');
    const raya = registros.findIndex((r, i) => r.startsWith('  0\nLINE\n') && r.includes('\n  8\nDISCO1\n') && corteDelPlano(enLaCero(i)).avisos.length);
    await fs.writeFile(ruta, enLaCero(raya));
    const avisos = [expect.stringMatching(/BLANCA9016.*1 objeto que no va a la máquina por su capa: «0» \(1\)/)];
    const orden = { orderCode: pedido.orderCode, technician: 'ANA', confirmOverwrite: true };
    const pregunta = await editable.alGuardar(orden);
    if (!pregunta || !('respuesta' in pregunta)) throw new Error('debe preguntar');
    expect(pregunta.respuesta.cuerpo).toMatchObject({ cambioCorte: true, avisos });
    const guardado = await editable.alGuardar({ ...orden, aceptarHuella: (pregunta.respuesta.cuerpo as { huella: string }).huella });
    if (!guardado || 'respuesta' in guardado) throw new Error('debe guardar');
    await guardado.escribir();
    expect(await guardado.limpiar()).toEqual(avisos);
    expect(await editable.antesDeMandar(guardado.corteConfirmado, undefined, 'ANA')).toMatchObject({ nota: '', avisos });
  });
  it('mantener deja guardar aunque cambiaron los datos y conserva la aceptación pendiente', async () => {
    await editable.borrador({ orderCode: pedido.orderCode, preparar, datos: 'antes' });
    const guardado = await editable.alGuardar({ orderCode: pedido.orderCode, technician: 'IVÁN', confirmOverwrite: true, datos: 'ahora', mantener: true });
    if (!guardado || 'respuesta' in guardado) throw new Error('debe guardar sin regenerar');
    expect(guardado.corteConfirmado.huella).toBe('');
    await guardado.escribir();
    expect(await editable.aceptarActual(guardado.corteConfirmado, undefined, 'IVÁN', true)).toHaveProperty('respuesta');
  });
});

it('abre los dos planos, los confirma juntos, los pasa a la carpeta del año y el corte lleva las dos telas', async () => {
  const abierto = await flujo.borrador({ orderCode: 'AR2600096', preparar });
  expect(abierto.cuerpo).toMatchObject({ existente: false, filename: nombres[0], ficheros: nombres.map((filename) => ({ filename })) });
  const confirmado = await flujo.confirmar('AR2600096', 'IVÁN');
  expect(confirmado.cuerpo).toMatchObject({ confirmado: { filename: nombres[0], ficheros: nombres } });
  const guardado = await flujo.alGuardar({ orderCode: 'AR2600096', technician: 'IVÁN', confirmOverwrite: false });
  if (!guardado || 'respuesta' in guardado) throw new Error('debería poder guardarse');
  await guardado.escribir();
  expect(await guardado.limpiar()).toEqual([]);
  expect(planosDe(guardado.corteConfirmado).map((p) => p.plano)).toEqual(nombres.map((n) => path.join(raiz, '2026', n)));
  expect(await fs.readdir(path.join(raiz, 'borradores'))).toEqual([]);
  const dwg = await flujo.corteDelDwg(guardado.corteConfirmado);
  expect(dwg.huella).toBe(guardado.corteConfirmado.huella);
  expect(dwg.planos).toHaveLength(2);
  expect(lineas(dwg.dxf)).toBe(lineas(archivoCorte(resultado.cortes, 'AR2600096')!.dxf));
});

it('si cambia uno de los dos borradores, hay que volver a confirmar; al generar de nuevo quita el que ya no sale', async () => {
  await flujo.borrador({ orderCode: 'AR2600096', preparar });
  await flujo.confirmar('AR2600096', 'IVÁN');
  const segundo = path.join(raiz, 'borradores', nombres[1]);
  // Una raya de corte más, como si se dibujara en ZWCAD (fuera de los recuadros: tampoco vale).
  const dxf = (await fs.readFile(segundo, 'utf8')).replace(/\r\n/g, '\n');
  expect(dxf).toContain('\nENTITIES\n');
  await fs.writeFile(segundo, dxf.replace('\nENTITIES\n', '\nENTITIES\n  0\nLINE\n  8\nDISCO1\n 10\n0\n 20\n0\n 11\n1\n 21\n0\n'));
  await expect(flujo.alGuardar({ orderCode: 'AR2600096', technician: 'IVÁN', confirmOverwrite: false })).rejects.toMatchObject({ statusCode: 409 });
  const solo = async (carpeta: string) => ({ avisos: [], ficheros: (await preparar(carpeta)).ficheros.slice(0, 1) });
  expect((await flujo.borrador({ orderCode: 'AR2600096', preparar: solo, regenerar: true })).cuerpo).toMatchObject({ sustituido: true, filename: nombres[0] });
  expect(await fs.readdir(path.join(raiz, 'borradores'))).toEqual([nombres[0]]);
});

// Iván, 26/10/2026: la pantalla pone los botones según el paso del corte.
it('el estado dice si hay borrador, si está confirmado y si se tocó después de confirmar', async () => {
  expect(await flujo.estado('AR2600096')).toMatchObject({ activo: true, borrador: false, confirmado: null });
  await flujo.borrador({ orderCode: 'AR2600096', preparar });
  expect(await flujo.estado('AR2600096')).toMatchObject({ borrador: true, confirmado: null, cambiadoTrasConfirmar: false });
  await flujo.confirmar('AR2600096', 'IVÁN');
  expect(await flujo.estado('AR2600096')).toMatchObject({ borrador: true, confirmado: { por: 'IVÁN' }, cambiadoTrasConfirmar: false });
  // Guardado en ZWCAD dos minutos después de confirmar.
  const fichero = path.join(raiz, 'borradores', nombres[0]), luego = new Date(Date.now() + 120_000);
  await fs.utimes(fichero, luego, luego);
  expect(await flujo.estado('AR2600096')).toMatchObject({ cambiadoTrasConfirmar: true });
});

// Iván, 26/10/2026: «faltan los botones de abrir corte en las revisiones». El enlace sale del mismo montaje que los borradores.
it('en la revisión, «Abrir corte» da el enlace de cada DWG revisado en la carpeta del año', async () => {
  const oftecnica = path.join(raiz, 'oftecnica');
  const conRed = crearFlujoDwg({
    ajustes: async () => ({ productionEnabled: true, corteBorradoresDirectory: path.join(oftecnica, 'BORRADORES CORTE'),
      corteBorradoresRed: String.raw`\\toldosgomez.local\DFS_POL\oftecnica\BORRADORES CORTE`, corteLonaPlanoDirectory: path.join(oftecnica, '{YYYY}') }),
    leer: async (ruta) => fs.readFile(ruta, 'utf8'),
    escribir: async (f) => { await fs.mkdir(path.dirname(f.savedPath), { recursive: true }); await fs.writeFile(f.savedPath, f.contenido); },
    confirmaciones: crearAlmacenConfirmaciones({ carpeta: async () => path.join(raiz, 'confirmados') }),
  });
  await conRed.borrador({ orderCode: 'AR2600096', preparar });
  await conRed.confirmar('AR2600096', 'IVÁN');
  const guardado = await conRed.alGuardar({ orderCode: 'AR2600096', technician: 'IVÁN', confirmOverwrite: false });
  if (!guardado || 'respuesta' in guardado) throw new Error('debería poder guardarse');
  await guardado.escribir();
  const { ficheros } = await conRed.enlacesRevisado(guardado.corteConfirmado);
  const anio = path.basename(path.dirname(guardado.corteConfirmado.plano));
  expect(ficheros.map((f) => f.ruta)).toEqual(nombres.map((n) => [String.raw`\\toldosgomez.local\DFS_POL\oftecnica`, anio, n].join('\\')));
  expect(ficheros[0].url).toMatch(/^tgm-pedidos:\/\/open\?kind=cad&path=/);
  await fs.rm(guardado.corteConfirmado.plano);
  await expect(conRed.enlacesRevisado(guardado.corteConfirmado)).rejects.toMatchObject({ statusCode: 409 });
});

// Corregir un pedido desde otro PC: la pantalla no sabe con qué datos se abrió el corte, el servidor sí.
it('no deja guardar si los datos del pedido ya no son los del borrador, aunque el DWG siga confirmado', async () => {
  await flujo.borrador({ orderCode: 'AR2600096', preparar, datos: 'ancho-300' });
  await flujo.confirmar('AR2600096', 'IVÁN');
  await expect(flujo.alGuardar({ orderCode: 'AR2600096', technician: 'IVÁN', confirmOverwrite: false, datos: 'ancho-320' }))
    .rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('Generar de nuevo') });
  await flujo.borrador({ orderCode: 'AR2600096', preparar, datos: 'ancho-320', regenerar: true });
  await flujo.confirmar('AR2600096', 'IVÁN');
  const guardado = await flujo.alGuardar({ orderCode: 'AR2600096', technician: 'IVÁN', confirmOverwrite: false, datos: 'ancho-320' });
  if (!guardado || 'respuesta' in guardado) throw new Error('debería poder guardarse');
  expect(guardado.corteConfirmado.datos).toBe('ancho-320');
});

it('el borrador que ya había conserva sus datos: abrirlo con otros no lo da por bueno', async () => {
  await flujo.borrador({ orderCode: 'AR2600096', preparar, datos: 'ancho-300' });
  await flujo.borrador({ orderCode: 'AR2600096', preparar, datos: 'ancho-320' });
  await flujo.confirmar('AR2600096', 'IVÁN');
  await expect(flujo.alGuardar({ orderCode: 'AR2600096', technician: 'IVÁN', confirmOverwrite: false, datos: 'ancho-320' })).rejects.toMatchObject({ statusCode: 409 });
});

it('al corregir, el DWG revisado lleva los datos con que se revisó, no los de la pantalla', async () => {
  await flujo.borrador({ orderCode: 'AR2600096', preparar, datos: 'ancho-300' });
  await flujo.confirmar('AR2600096', 'IVÁN');
  const guardado = await flujo.alGuardar({ orderCode: 'AR2600096', technician: 'IVÁN', confirmOverwrite: false, datos: 'ancho-300' });
  if (!guardado || 'respuesta' in guardado) throw new Error('debería poder guardarse');
  await guardado.escribir();
  await guardado.limpiar();
  const { corteConfirmado } = guardado;
  await flujo.borrador({ orderCode: 'AR2600096', preparar, datos: 'ancho-320', revisado: planosDe(corteConfirmado).map((p) => p.plano), datosRevisado: corteConfirmado.datos });
  await flujo.confirmar('AR2600096', 'IVÁN');
  await expect(flujo.alGuardar({ orderCode: 'AR2600096', technician: 'IVÁN', confirmOverwrite: true, datos: 'ancho-320' })).rejects.toMatchObject({ statusCode: 409 });
  expect(await flujo.alGuardar({ orderCode: 'AR2600096', technician: 'IVÁN', confirmOverwrite: true, datos: 'ancho-300' })).toHaveProperty('corteConfirmado');
});

it('un pedido anterior a este aviso, sin datos apuntados, se guarda como siempre', async () => {
  await flujo.borrador({ orderCode: 'AR2600096', preparar });
  await flujo.confirmar('AR2600096', 'IVÁN');
  expect(await flujo.alGuardar({ orderCode: 'AR2600096', technician: 'IVÁN', confirmOverwrite: false, datos: 'ancho-320' })).toHaveProperty('corteConfirmado');
});

it('la huella de los datos no depende del orden de los campos', () => {
  expect(huellaDatos({ b: 1, a: [{ d: 2, c: undefined }] })).toBe(huellaDatos({ a: [{ d: 2 }], b: 1 }));
  expect(huellaDatos({ a: 1 })).not.toBe(huellaDatos({ a: 2 }));
});

describe('aprobación después del último cambio', () => {
  const aprobada = (actualizado: string) => ({ estado: 'aprobada', actualizado });
  it('con varias OF vale la más antigua: aprobar una sola no cubre a la otra', () => {
    const estado = { ofs: { A: aprobada('2026-10-30T10:00:00Z'), B: aprobada('2026-10-30T12:00:00Z') } };
    expect(aprobacionDeTodas(estado, ['A', 'B'])).toBe('2026-10-30T10:00:00Z');
  });
  it('si alguna OF no está aprobada, no hay aprobación de todas', () => {
    expect(aprobacionDeTodas({ ofs: { A: aprobada('2026-10-30T12:00:00Z'), B: { estado: 'en_revision', actualizado: '2026-10-30T13:00:00Z' } } }, ['A', 'B'])).toBeNull();
    expect(aprobacionDeTodas({ ofs: {} }, [])).toBeNull();
  });
});

it('distingue el plano ausente, su carpeta caída y un plano cambiado sin leer CAD', async () => {
  const carpeta = path.join(raiz, '2026');
  const plano = path.join(carpeta, nombres[0]);
  const confirmado = { plano, filename: nombres[0], huella: '', por: 'ANA', fecha: new Date().toISOString() };
  expect((await editable.estadoRevisado(confirmado)).planoRevisado).toBe('inaccesible');
  await fs.mkdir(carpeta);
  expect((await editable.estadoRevisado(confirmado)).planoRevisado).toBe('falta');
  await fs.writeFile(plano, 'plano');
  const archivosEscritos = await registrarArchivosEscritos([confirmado]);
  expect((await editable.estadoRevisado({ ...confirmado, archivosEscritos })).planoRevisado).toBe('ok');
  await fs.writeFile(plano, 'nuevo');
  expect((await editable.estadoRevisado({ ...confirmado, archivosEscritos })).planoRevisado).toBe('cambiado');
});

it('solo manda un corte cambiado con permiso ligado a la huella leída, sin pedir motivo', async () => {
  const guardado = await editable.prepararRegeneracion({ orderCode: pedido.orderCode, technician: 'ANA', usuario: 'IVÁN', preparar });
  await guardado.escribir();
  const conOtraHuella = { ...guardado.corteConfirmado, huella: 'aprobada' };
  const preguntar = await editable.antesDeMandar(conOtraHuella, undefined, 'ANA');
  if (!('respuesta' in preguntar)) throw new Error('Debe preguntar');
  const { huella } = preguntar.respuesta.cuerpo as { huella: string };
  expect(preguntar.respuesta.cuerpo).toMatchObject({ cambioCorte: true, mandarIgual: true });
  expect(await editable.antesDeMandar(conOtraHuella, { huella: 'anterior' }, 'ANA')).toHaveProperty('respuesta');
  expect(await editable.antesDeMandar(conOtraHuella, { huella }, 'ANA'))
    .toMatchObject({ nota: expect.stringContaining('decidió mandarlo igual'), excepcion: { huella, usuario: 'ANA', fecha: expect.any(String) } });
  expect(await editable.antesDeMandar(conOtraHuella, undefined, 'ANA', new Date(Date.now() + 10_000).toISOString()))
    .toMatchObject({ nota: expect.stringContaining('aprobado de nuevo') });
});

it('avisa cuando cambian los bytes pero sigue igual la huella del corte', async () => {
  const guardado = await editable.prepararRegeneracion({ orderCode: pedido.orderCode, technician: 'ANA', usuario: 'IVÁN', preparar });
  await guardado.escribir();
  const confirmado = { ...guardado.corteConfirmado, archivosEscritos: await registrarArchivosEscritos(planosDe(guardado.corteConfirmado)) };
  await fs.appendFile(confirmado.plano, '\r\n');
  expect(await editable.antesDeMandar(confirmado, undefined, 'ANA')).toMatchObject({
    dwg: { huella: confirmado.huella }, avisos: [expect.stringContaining('Genera de nuevo el PDF')],
  });
});

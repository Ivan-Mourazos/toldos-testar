import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import pdfLib from 'pdf-lib';
import { nuevaPuerta } from '../puertas/calcular.ts';
import { crearPlanoPuertas } from '../puertas/flujo/archivos.ts';
import { crearServicioPedidosPuertas } from '../puertas/flujo/servicio.ts';
import { crearAlmacenPedidos, crearAlmacenPedidosRemolques } from '../remolques/flujo/almacen.ts';
import { crearServicioPedidosRemolques } from '../remolques/flujo/servicio.ts';
import { crearCorteRemolques } from '../remolques/corte/archivos.js';
import fixture from '../remolques/corte/__fixtures__/AR2605132.json';
import habitual from '../puertas/__fixtures__/AR2605134.json';
import { base, pedidoDe } from '../puertas/__fixtures__/ejemplos.ts';
import type { PedidoRemolques } from '../remolques/flujo/tipos.ts';
import type { PedidoPuertasGuardado } from '../puertas/flujo/tipos.ts';
import type { Puerta } from '../puertas/tipos.ts';
import { crearAlmacenConfirmaciones } from './confirmaciones.js';
import { corteDelPlano } from './corteDwg.js';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const raices: string[] = [];
let pruebaEnCurso: Promise<void> | undefined;

async function comprobarBytes(ruta: string, anteriores: Buffer, iguales = true) {
  expect((await fs.readFile(ruta)).equals(anteriores), ruta).toBe(iguales);
}

function esperarAntesDeLimpiar<Args extends unknown[]>(prueba: (...args: Args) => Promise<void>) {
  return (...args: Args) => {
    pruebaEnCurso = prueba(...args);
    return pruebaEnCurso;
  };
}

afterEach(async () => {
  // Al vencer el plazo, Vitest empieza la limpieza aunque la prueba siga ejecutándose.
  // Esperamos también en ese caso para que terminen las escrituras antes de borrar sus archivos.
  await pruebaEnCurso?.catch(() => undefined);
  pruebaEnCurso = undefined;
  vi.restoreAllMocks();
  for (const raiz of raices.splice(0)) await fs.rm(raiz, { recursive: true, force: true });
});

async function preparar(tipo: 'puertas' | 'remolques', conPdf = false, directo = false) {
  await fs.mkdir(path.resolve('tmp'), { recursive: true });
  const raiz = await fs.mkdtemp(path.resolve('tmp/pedidos-editables-'));
  raices.push(raiz);
  let produccion = true, estado = 'aprobada', fallaGuardado = false, disponible = true, conBorradores = true;
  let falloPlano: NodeJS.ErrnoException | null = null;
  let intentosPlano = 0;
  const ajustes = async () => ({ productionEnabled: produccion, corteLonaPlanoDirectory: path.join(raiz, 'planos'),
    corteBorradoresDirectory: conBorradores ? path.join(raiz, 'borradores') : '', corteBorradoresRed: conBorradores ? String.raw`\\toldosgomez.local\DFS_POL\oftecnica\borradores` : '',
    corteLonaBotDirectory: path.join(raiz, 'bot'), corteLonaDxfDirectory: path.join(raiz, 'dxfs'),
    ...(directo ? { corteDirectoEnabled: true, corteMaquinaDxfDirectory: path.join(raiz, 'maquina/{YYYY}/DXF'), corteMaquinaCmtDirectory: path.join(raiz, 'maquina/{YYYY}') } : {}),
    remolquesPlanteamientosDirectory: path.join(raiz, 'pdf'), remolquesOficinaTecnicaDirectory: path.join(raiz, 'oficina/{YYYY}') });
  await fs.mkdir(path.join(raiz, 'pdf'), { recursive: true });
  await fs.mkdir(path.join(raiz, 'oficina'), { recursive: true });
  const comunes = { ajustes, tecnicos: ['IVÁN', 'DAVID', 'ANA'],
    coordina: { statusOf: async (ofs: string[]) => ({ disponible, ofs: disponible ? Object.fromEntries(ofs.map(of => [of, { estado, revisor: 'DAVID' }])) : {} }) },
    confirmaciones: crearAlmacenConfirmaciones({ carpeta: async () => path.join(raiz, 'confirmaciones') }) };
  const remolque = structuredClone(fixture) as PedidoRemolques;
  const puerta = { schemaVersion: 1 as const, kind: 'puertas' as const, orderCode: 'AR2605134', cabecera: { cliente: 'PRUEBA', fecha: '2026-11-05' },
    elementos: [{ id: 'A', input: { ...nuevaPuerta('PUERTAENR'), frente: habitual.frente, alto: habitual.alto, of: habitual.of,
      cantidad: habitual.cantidad, color: habitual.color, rollo: 300, rolloCristal: 140, rolloSaco: 300,
      enrollable: { T: habitual.T, D: habitual.D, margen: habitual.margen, empates: [] },
      entradas: habitual.alturasTubos.map(altura => ({ altura, diametro: 30 as const, largo: habitual.frente, alto: 8, huecos: [] })),
      confirmada: true, ventanasConfirmadas: true } }] };
  const almacen = tipo === 'puertas'
    ? crearAlmacenPedidos<PedidoPuertasGuardado>({ carpeta: async () => path.join(raiz, 'pedidos'), tipo: 'puertas', nombre: 'puertas', sinCarpeta: 'Sin carpeta' })
    : crearAlmacenPedidosRemolques({ carpeta: async () => path.join(raiz, 'pedidos') });
  const guardarReal = almacen.guardar.bind(almacen);
  // La prueba provoca un fallo después de escribir el plano para comprobar la restauración.
  almacen.guardar = async (pedido: never) => { if (fallaGuardado) throw new Error('Fallo al guardar'); return guardarReal(pedido); };
  const plano = crearPlanoPuertas({ ajustes, oda: { disponible: false, convertir: async c => c } });
  const escribirPlano = plano.escribir.bind(plano);
  plano.escribir = async fichero => {
    intentosPlano++;
    if (falloPlano) throw falloPlano;
    await escribirPlano(fichero);
  };
  const servicio = tipo === 'puertas'
    ? crearServicioPedidosPuertas({ ...comunes, almacen: almacen as ReturnType<typeof crearAlmacenPedidos<PedidoPuertasGuardado>>, otroProducto: async () => null,
      ...(conPdf ? { presentacionesPdf: async () => { const pdf = await pdfLib.PDFDocument.create(); pdf.addPage(); return pdf.save(); } } : {}),
      plano })
    : crearServicioPedidosRemolques({ ...comunes, almacen: almacen as ReturnType<typeof crearAlmacenPedidosRemolques>, esPedidoDeToldos: async () => false,
      parametros: async () => remolque.params, hacerPdf: async () => { const pdf = await pdfLib.PDFDocument.create(); pdf.addPage(); return pdf.save(); },
      corte: crearCorteRemolques({ ajustes, oda: { disponible: false } }) });
  const codigo = tipo === 'puertas' ? puerta.orderCode : remolque.orderCode;
  const cuerpo = (cambio = false, extra = {}) => ({ savedBy: 'ANA', confirmarEntradaEntrega: true, ...(tipo === 'puertas'
    ? { pedido: { ...puerta, elementos: puerta.elementos.map(e => ({ ...e, input: { ...e.input, frente: cambio ? 210 : habitual.frente } })) } }
    : { elementos: remolque.elementos.map(e => ({ ...e, input: { ...e.input, largo: e.input.largo + (cambio ? 10 : 0) } })), params: remolque.params }), ...extra });
  const obtener = () => servicio.obtener(codigo);
  return { servicio, almacen, cuerpo, obtener, codigo, raiz, produccion: (v: boolean) => { produccion = v; }, estado: (v: string) => { estado = v; }, fallar: () => { fallaGuardado = true; }, desconectar: () => { disponible = false; }, sinBorradores: () => { conBorradores = false; },
    fallarPlano: (error: NodeJS.ErrnoException | null) => { falloPlano = error; intentosPlano = 0; }, intentosPlano: () => intentosPlano };
}

it.each(['EPERM', 'EACCES', 'EBUSY'])('al regenerar con %s explica el fallo y conserva el pedido y el plano', esperarAntesDeLimpiar(async code => {
  const t = await preparar('puertas');
  await t.servicio.guardar(t.cuerpo());
  const antes = await t.obtener();
  const bytes = await fs.readFile(antes.corteConfirmado!.plano);
  t.fallarPlano(Object.assign(new Error('Fallo de escritura'), { code }));
  await expect(t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar' }))).rejects.toMatchObject({
    statusCode: 500, message: expect.stringContaining(antes.corteConfirmado!.filename),
  });
  expect(await t.obtener()).toEqual(antes);
  await comprobarBytes(antes.corteConfirmado!.plano, bytes);
  expect(t.intentosPlano()).toBe(1);
  t.fallarPlano(null);
  expect((await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar' }))).status).toBe(200);
}));

it('si falla publicar y restaurar el plano, el error del pedido indica dónde está conservado el anterior', esperarAntesDeLimpiar(async () => {
  const t = await preparar('puertas');
  await t.servicio.guardar(t.cuerpo());
  const antes = await t.obtener();
  const ruta = antes.corteConfirmado!.plano;
  const bytes = await fs.readFile(ruta);
  const renombrar = fs.rename.bind(fs);
  vi.spyOn(fs, 'rename').mockImplementation(async (origen, destino) => {
    if (destino === ruta) throw Object.assign(new Error('Destino bloqueado'), { code: 'EACCES' });
    return renombrar(origen, destino);
  });
  await expect(t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar' }))).rejects.toMatchObject({
    statusCode: 500, message: expect.stringContaining(`.bak${path.extname(ruta).slice(1)}`),
  });
  expect(await t.obtener()).toEqual(antes);
  const carpeta = path.dirname(ruta);
  const copias = (await fs.readdir(carpeta)).filter(n => n.endsWith(`.bak${path.extname(ruta).slice(1)}`));
  expect(copias).toHaveLength(1);
  await comprobarBytes(path.join(carpeta, copias[0]), bytes);
}));

it('regenera dos apilables al quitar una fila de ventanas de la segunda puerta', esperarAntesDeLimpiar(async () => {
  const t = await preparar('puertas');
  const puerta = base('PUERTAPLE', 580, 512);
  puerta.apilable = { pie: 45, pasos: [58, 55, 58, 55, 58, 55, 58], cabecera: 70, bolsillo: 24, saco: 80, doble: false, empates: [5] };
  puerta.entradas = [45, 103, 158, 216, 271, 329, 384, 442].map(altura => ({ altura, largo: 580, alto: 12, diametro: 30, huecos: [] }));
  puerta.ventanas = [113, 171].flatMap(y => [54, 224, 394].map(x => ({ x, y, ancho: 132, alto: 35, radio: 2, radioCristal: 4 })));
  const pedido = { ...pedidoDe(t.codigo, puerta, { ...structuredClone(puerta), of: '0233874' }), cabecera: { cliente: 'Portanova', fecha: '2026-11-10' } };
  expect((await t.servicio.guardar({ pedido, savedBy: 'ANA' })).status).toBe(200);
  const antes = await t.obtener();
  const original = await fs.readFile(antes.corteConfirmado!.plano);
  pedido.elementos[1].input.ventanas.splice(3);
  expect((await t.servicio.guardar({ pedido, savedBy: 'ANA' })).cuerpo).toMatchObject({ needsRegenerateConfirmation: true });
  await comprobarBytes(antes.corteConfirmado!.plano, original);
  expect((await t.servicio.guardar({ pedido, savedBy: 'ANA', decisionCorte: 'regenerar' })).status).toBe(200);
  const corregido = await t.obtener();
  expect(corregido.elementos.map(e => (e.input as Puerta).ventanas.length)).toEqual([6, 3]);
  await comprobarBytes(corregido.corteConfirmado!.plano, original, false);
}));

// Integración con archivos y PDF reales: el límite no mide rendimiento del servicio.
describe.each(['puertas', 'remolques'] as const)('%s: reglas comunes del pedido editable', { timeout: 15_000 }, tipo => {
  it.each([false, true])('si SMB rechaza sustituir el plano, lo sustituye sin dejar copias; fallo al guardar pedido: %s', esperarAntesDeLimpiar(async fallaPedido => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    const antes = await t.obtener();
    const ruta = antes.corteConfirmado!.plano;
    const bytes = await fs.readFile(ruta);
    const renombrar = fs.rename.bind(fs);
    vi.spyOn(fs, 'rename').mockImplementation(async (origen, destino) => {
      if (destino === ruta && String(origen).startsWith(`${ruta}.tmp-`) && await fs.stat(ruta).then(() => true, () => false)) {
        throw Object.assign(new Error('SMB rechaza reemplazar el DWG'), { code: 'EACCES' });
      }
      return renombrar(origen, destino);
    });
    const guardar = () => t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar' }));
    if (fallaPedido) {
      t.fallar();
      await expect(guardar()).rejects.toThrow('Fallo al guardar');
      expect(await t.obtener()).toEqual(antes);
      await comprobarBytes(ruta, bytes);
    } else {
      expect((await guardar()).status).toBe(200);
      await comprobarBytes(ruta, bytes, false);
      expect((await t.obtener()).corteConfirmado!.datos).not.toBe(antes.corteConfirmado!.datos);
    }
    // Iván, 10/11/2026: sin carpeta «_anteriores» ni copias; el anterior se borra al terminar.
    expect((await fs.readdir(path.dirname(ruta))).filter(n => n.includes('.anterior-'))).toEqual([]);
  }));

  it('primera entrega y corrección sin sufijo en el año; segunda con sufijo y planteamientos siempre numerados', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo, true);
    expect((await t.servicio.borradorCorte(t.cuerpo())).status).toBe(200);
    expect(await t.servicio.estadoCorte(t.codigo)).toMatchObject({ borrador: true });
    expect((await t.servicio.confirmarCorte({ orderCode: t.codigo, savedBy: 'ANA' })).status).toBe(200);
    expect((await t.servicio.guardar(t.cuerpo())).status).toBe(200);
    const generar = (numero: number, modo: 'nuevo' | 'sustituir') => t.servicio.generar(t.codigo, {
      savedBy: 'IVÁN', confirmOverwrite: true, confirmarEntrega: true, destinoEntrega: { numero, modo },
    });
    const comprobar = async (numero: number) => {
      const pedido = await t.obtener();
      expect(pedido.entregaActual).toBe(numero);
      const anual = numero === 10 ? t.codigo : `${t.codigo}-${numero}`;
      expect(pedido.corteConfirmado!.filename).toBe(`${anual}.dxf`);
      expect(pedido.production!.files.filter(f => f.type === 'pdf').map(f => f.savedPath)).toEqual([
        path.join(t.raiz, 'pdf', `${t.codigo}-${numero}.pdf`),
        path.join(t.raiz, 'oficina/2026', `${anual}.pdf`),
      ]);
      return Promise.all(pedido.production!.files.map(async f => ({ ruta: f.savedPath, bytes: await fs.readFile(f.savedPath) })));
    };
    expect((await generar(10, 'nuevo')).status).toBe(200);
    const originales = await comprobar(10);
    const entrada = t.cuerpo();
    if ('pedido' in entrada && entrada.pedido) {
      const nuevo = structuredClone(entrada.pedido.elementos[0]);
      nuevo.id = 'nueva'; nuevo.input.of = '0999998'; entrada.pedido.elementos.push(nuevo);
    } else if ('elementos' in entrada && entrada.elementos) {
      const nuevo = structuredClone(entrada.elementos[0]);
      nuevo.version = 'nueva'; nuevo.input.cabecera.version = 'nueva'; nuevo.input.cabecera.ordenFabricacion = '0999998'; entrada.elementos.push(nuevo);
    }
    expect((await t.servicio.guardar({ ...entrada, decisionCorte: 'regenerar' })).status).toBe(200);
    expect((await generar(11, 'nuevo')).status).toBe(200);
    const segunda = await comprobar(11);
    for (const f of originales) await comprobarBytes(f.ruta, f.bytes);
    expect((await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar' }))).status).toBe(200);
    expect((await generar(10, 'sustituir')).status).toBe(200);
    await comprobar(10);
    for (const f of segunda) await comprobarBytes(f.ruta, f.bytes);
  }));
  it('guardar un generado sin cambiar sus datos no abre una entrega vacía ni toca archivos', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    await t.servicio.generar(t.codigo, { savedBy: 'IVÁN', confirmOverwrite: true });
    const antes = await t.obtener();
    const bytes = await fs.readFile(antes.corteConfirmado!.plano);
    expect((await t.servicio.guardar(t.cuerpo())).cuerpo).toMatchObject({ unchanged: true });
    expect(await t.obtener()).toEqual(antes);
    await comprobarBytes(antes.corteConfirmado!.plano, bytes);
  }));
  it('las dos copias del PDF llevan el pedido completo con su entrega y permiten recuperarlo', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo, true);
    await t.servicio.guardar(t.cuerpo());
    expect((await t.servicio.generar(t.codigo, { savedBy: 'IVÁN', confirmOverwrite: true })).status).toBe(200);
    const pedido = await t.obtener();
    const archivos = pedido.production!.files.filter(f => f.type === 'pdf');
    expect(archivos).toHaveLength(2);
    await comprobarBytes(archivos[0].savedPath, await fs.readFile(archivos[1].savedPath));
    for (const f of archivos) {
      const tarea = getDocument({ data: new Uint8Array(await fs.readFile(f.savedPath)) });
      const doc = await tarea.promise;
      try {
        const adjuntos = await doc.getAttachments();
        const entradas = (adjuntos instanceof Map ? [...adjuntos.entries()] : Object.entries(adjuntos ?? {})) as Array<[string, { filename: string; content?: Uint8Array }]>;
        const encontrado = entradas.find(([, a]) => a.filename.endsWith(`.${tipo}.json`));
        expect(encontrado).toBeTruthy();
        const contenido = encontrado![1].content ?? await doc.getAttachmentContent(encontrado![0]);
        if (!contenido) throw new Error('El adjunto no contiene los datos del pedido');
        const datos = JSON.parse(Buffer.from(contenido).toString('utf8'));
        expect(datos.orderCode).toBe(t.codigo);
        expect(datos.entregas[0]).toMatchObject({ numero: 10, autor: 'IVÁN' });
        expect(datos.elementos).toHaveLength(pedido.elementos.length);
      } finally { await tarea.destroy(); }
    }
  }), 20000);
  it('genera OF nuevas en -11 y confirma sustituir -10 al corregir', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    expect((await t.servicio.generar(t.codigo, { savedBy: 'IVÁN', confirmOverwrite: true })).status).toBe(200);
    const primera = await t.obtener();
    expect(primera.entregas).toMatchObject([{ numero: 10, autor: 'IVÁN' }]);
    const originales = await Promise.all([primera.corteConfirmado!.plano, ...primera.production!.files.map(f => f.savedPath)].map(async ruta => ({ ruta, bytes: await fs.readFile(ruta) })));
    const cuerpo = t.cuerpo();
    if ('pedido' in cuerpo && cuerpo.pedido) {
      const e = structuredClone(cuerpo.pedido.elementos[0]);
      e.id = 'nueva'; e.input.of = '0239998';
      cuerpo.pedido.elementos.push(e);
    } else if ('elementos' in cuerpo && cuerpo.elementos) {
      const e = structuredClone(cuerpo.elementos[0]);
      e.version = 'entrega-nueva'; e.input.cabecera.ordenFabricacion = '0239998';
      cuerpo.elementos.push(e);
    }
    expect((await t.servicio.guardar(cuerpo)).status).toBe(200);
    const pendiente = await t.obtener();
    expect(pendiente).toMatchObject({ entregaActual: 11, status: 'PENDING_REVIEW' });
    expect(pendiente.corteConfirmado!.filename).toContain('-11');
    expect((await t.servicio.generar(t.codigo, { savedBy: 'IVÁN', confirmOverwrite: true })).status).toBe(200);
    const segunda = await t.obtener();
    expect(segunda.entregas).toHaveLength(2);
    expect(segunda.entregas![1].ofs).toEqual(['0239998']);
    for (const f of originales) await comprobarBytes(f.ruta, f.bytes);
    const archivosSegunda = await Promise.all(segunda.entregas![1].archivos.filter(f => f.savedPath).map(async f => ({ ruta: f.savedPath!, bytes: await fs.readFile(f.savedPath!) })));
    const correccion = t.cuerpo(true, { decisionCorte: 'regenerar' });
    expect((await t.servicio.guardar(correccion)).status).toBe(200);
    const aviso = await t.servicio.generar(t.codigo, { savedBy: 'IVÁN', confirmOverwrite: true });
    expect(aviso).toMatchObject({ status: 409, cuerpo: { needsEntregaConfirmation: true, entrega: 10 } });
    expect((await t.obtener()).status).toBe('PENDING_REVIEW');
    expect((await t.servicio.generar(t.codigo, { savedBy: 'IVÁN', confirmOverwrite: true, confirmarEntrega: true })).status).toBe(200);
    expect((await t.obtener()).entregas).toHaveLength(2);
    expect((await t.obtener()).entregas![0].revisiones).toHaveLength(1);
    for (const f of archivosSegunda) await comprobarBytes(f.ruta, f.bytes);
  }), 30000);
  it('separa una corrección y una OF nueva en dos generaciones con sus propios cortes', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo, true);
    await t.servicio.guardar(t.cuerpo());
    await t.servicio.generar(t.codigo, { savedBy: 'IVÁN', confirmOverwrite: true });
    const mixto = t.cuerpo(true, { decisionCorte: 'regenerar' });
    if ('pedido' in mixto && mixto.pedido) {
      const e = structuredClone(mixto.pedido.elementos[0]); e.id = 'nueva'; e.input.of = '0239998'; mixto.pedido.elementos.push(e);
    } else if ('elementos' in mixto && mixto.elementos) {
      const e = structuredClone(mixto.elementos[0]); e.version = 'nueva'; e.input.cabecera.ordenFabricacion = '0239998'; mixto.elementos.push(e);
    }
    expect((await t.servicio.guardar(mixto)).status).toBe(200);
    expect((await t.obtener()).entregaActual).toBe(10);
    expect((await t.servicio.generar(t.codigo, { savedBy: 'IVÁN', confirmOverwrite: true, confirmarEntrega: true })).status).toBe(200);
    expect(await t.obtener()).toMatchObject({ status: 'PENDING_REVIEW', entregaActual: 11, entregaPorPreparar: true });
    const primero = await t.obtener();
    const archivos = await Promise.all(primero.production!.files.map(async f => ({ ruta: f.savedPath, bytes: await fs.readFile(f.savedPath) })));
    expect((await t.servicio.generar(t.codigo, {})).cuerpo).toMatchObject({ needsPrepararEntrega: true });
    expect((await t.servicio.guardar({ ...mixto, destinoEntrega: { numero: 11, modo: 'nuevo' }, confirmarEntrega: true })).status).toBe(200);
    expect((await t.servicio.generar(t.codigo, { savedBy: 'IVÁN', confirmOverwrite: true })).status).toBe(200);
    expect(await t.obtener()).toMatchObject({ status: 'PRODUCED', entregaActual: 11, entregas: [{ numero: 10 }, { numero: 11, ofs: ['0239998'] }] });
    for (const f of archivos) await comprobarBytes(f.ruta, f.bytes);
  }), 30000);
  it.each(['generar', 'bot'] as const)('con la marca activa, %s exige decidir antes de escribir y usar el corte queda registrado', esperarAntesDeLimpiar(async accion => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'mantener' }));
    await fs.mkdir(path.join(t.raiz, 'bot'), { recursive: true });
    const bytes = await fs.readFile((await t.obtener()).corteConfirmado!.plano);
    const salir = (extra = {}) => accion === 'generar'
      ? t.servicio.generar(t.codigo, { savedBy: 'IVÁN', confirmOverwrite: true, ...extra })
      : t.servicio.enviarCorte(t.codigo, { usuario: 'IVÁN', destino: 'bot', confirmBot: true, ...extra });
    const pregunta = await salir();
    expect(pregunta).toMatchObject({ status: 409, cuerpo: { corteNoRegenerado: true, error: expect.stringContaining('El corte no está regenerado') } });
    expect(await fs.readdir(path.join(t.raiz, 'bot'))).toEqual([]);
    expect((await t.obtener()).corteNoRegenerado).toBe(true);
    const token = (pregunta.cuerpo as { tokenCorte: string }).tokenCorte;
    expect(typeof token).toBe('string');
    expect((await salir({ aceptarCorteNoRegenerado: 'otra-version' })).status).toBe(409);
    expect((await salir({ aceptarCorteNoRegenerado: token })).status).toBe(200);
    const pedido = await t.obtener();
    expect(pedido.corteNoRegenerado).toBe(false);
    expect(pedido.corteConfirmado).toMatchObject({ por: 'IVÁN', aceptadoSinRegenerar: { por: 'IVÁN' } });
    await comprobarBytes(pedido.corteConfirmado!.plano, bytes);
    if (accion === 'generar' || tipo === 'puertas') expect(pedido.status).toBe('PRODUCED');
  }), 20000);

  it('sin carpeta de borradores, regenerar conserva la ficha del corte y su enlace', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    t.sinBorradores();
    expect((await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar' }))).status).toBe(200);
    expect((await t.obtener()).corteConfirmado?.huella).toBeTruthy();
    expect(await t.servicio.estadoCorte(t.codigo)).toMatchObject({ revisado: true });
  }));

  it('regenerar después de simular no vuelve a preguntar si se sustituye el plano', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    t.produccion(false);
    await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar' }));
    t.produccion(true);
    expect((await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar' }))).status).toBe(200);
    expect((await t.obtener()).corteConfirmado?.huella).toBeTruthy();
  }));
  it('otro técnico guarda sin sustituir ni convertirse en revisor; mantiene autor y apunta updatedBy', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    expect((await t.servicio.guardar(t.cuerpo())).status).toBe(200);
    expect((await t.servicio.guardar(t.cuerpo(false, { savedBy: 'IVÁN' }))).status).toBe(200);
    expect(await t.obtener()).toMatchObject({ createdBy: 'ANA', updatedBy: 'IVÁN', summary: { technician: 'ANA', reviewer: 'DAVID' } });
  }));

  it('CoordinaOT caído permite guardar; quien guarda nunca se convierte en revisor', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    t.desconectar();
    expect((await t.servicio.guardar(t.cuerpo(false, { savedBy: 'IVÁN' }))).status).toBe(200);
    expect(await t.obtener()).toMatchObject({ updatedBy: 'IVÁN', summary: { technician: 'ANA', reviewer: '' } });
    await expect(t.servicio.generar(t.codigo, {})).rejects.toMatchObject({ statusCode: 503 });
  }));

  it('mantener conserva la marca en sucesivos guardados hasta aceptar expresamente el corte', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'mantener' }));
    expect((await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'mantener' }))).status).toBe(200);
    expect((await t.obtener()).corteNoRegenerado).toBe(true);
    const pregunta = (await t.servicio.guardar(t.cuerpo(true))).cuerpo as { huella: string };
    expect(pregunta).toMatchObject({ cambioCorte: true });
    expect((await t.obtener()).corteNoRegenerado).toBe(true);
    await t.servicio.guardar(t.cuerpo(true, { aceptarHuellaCorte: pregunta.huella }));
    expect((await t.obtener()).corteNoRegenerado).toBe(false);
  }));

  it('un plano ajeno en la carpeta del año nunca se sustituye, aunque se confirme o se regenere', esperarAntesDeLimpiar(async () => {
    // Iván, 19/11/2026 (AR2605499): la web pisó el DWG que había dibujado Jaime.
    const t = await preparar(tipo);
    const ruta = path.join(t.raiz, 'planos', `${t.codigo}.dxf`);
    await fs.mkdir(path.dirname(ruta), { recursive: true });
    await fs.writeFile(ruta, 'Plano manual ajeno');
    for (const extra of [{}, { confirmPlanoOverwrite: true }, { confirmPlanoOverwrite: true, decisionCorte: 'regenerar' }]) {
      await expect(t.servicio.guardar(t.cuerpo(false, extra))).rejects.toMatchObject({
        statusCode: 409, message: expect.stringContaining('puede ser de otro técnico. No se sustituirá') });
      expect(await fs.readFile(ruta, 'utf8')).toBe('Plano manual ajeno');
      await expect(t.obtener()).rejects.toMatchObject({ statusCode: 404 });
    }
    await fs.rm(ruta);
    expect((await t.servicio.guardar(t.cuerpo())).status).toBe(200);
    expect(await fs.readFile(ruta, 'utf8')).not.toBe('Plano manual ajeno');
  }));

  it('el plano que ya escribió la web para el pedido sí se sustituye al regenerar', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    const plano = (await t.obtener()).corteConfirmado!.plano;
    await fs.writeFile(plano, 'Retocado en ZWCAD');
    if (tipo === 'remolques') {
      const pregunta = await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar' }));
      expect(pregunta).toMatchObject({ status: 409, cuerpo: { needsManualDwgConfirmation: true } });
      expect(await fs.readFile(plano, 'utf8')).toBe('Retocado en ZWCAD');
    }
    expect((await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar', confirmarPerderCambiosDwg: true }))).status).toBe(200);
    expect(await fs.readFile(plano, 'utf8')).not.toBe('Retocado en ZWCAD');
  }));

  it('si falla el primer guardado retira el plano nuevo y no deja un pedido a medias', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    t.fallar();
    await expect(t.servicio.guardar(t.cuerpo())).rejects.toThrow('Fallo al guardar');
    expect(await fs.readdir(path.join(t.raiz, 'planos')).catch(() => [])).toEqual([]);
    await expect(t.obtener()).rejects.toMatchObject({ statusCode: 404 });
  }));

  it('pregunta antes de cambiar un corte y mantener conserva bytes y marca el pedido', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    const original = (await t.obtener()).corteConfirmado!;
    const bytes = await fs.readFile(original.plano);
    expect((await t.servicio.guardar(t.cuerpo(true))).cuerpo).toMatchObject({ needsRegenerateConfirmation: true });
    await comprobarBytes(original.plano, bytes);
    expect((await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'mantener' }))).status).toBe(200);
    expect(await t.obtener()).toMatchObject({ corteNoRegenerado: true, corteConfirmado: { huella: original.huella } });
    await comprobarBytes(original.plano, bytes);
    expect((await t.servicio.listar(2026)).reviews[0]).toMatchObject({ corteNoRegenerado: true });
    const pregunta = (await t.servicio.generar(t.codigo, { savedBy: 'IVÁN' })).cuerpo as { tokenCorte: string };
    expect(pregunta).toMatchObject({ corteNoRegenerado: true });
    expect((await t.servicio.generar(t.codigo, { savedBy: 'IVÁN', aceptarCorteNoRegenerado: pregunta.tokenCorte })).status).toBe(200);
    expect(await t.obtener()).toMatchObject({ corteNoRegenerado: false, corteConfirmado: { huella: original.huella } });
  }), 20000);

  it('regenera, guarda y acepta de una vez; si falla el guardado restaura el plano', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    expect((await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar' }))).status).toBe(200);
    const pedido = await t.obtener();
    expect(pedido.corteNoRegenerado).toBe(false);
    expect((await t.servicio.guardar(t.cuerpo(true))).status).toBe(200);
    const bytes = await fs.readFile(pedido.corteConfirmado!.plano);
    t.fallar();
    await expect(t.servicio.guardar(t.cuerpo(false, { decisionCorte: 'regenerar' }))).rejects.toThrow('Fallo al guardar');
    await comprobarBytes(pedido.corteConfirmado!.plano, bytes);
  }), 20000);

  it('en simulación regenerar guarda la decisión sin modificar el plano anterior', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    const ruta = (await t.obtener()).corteConfirmado!.plano, bytes = await fs.readFile(ruta);
    t.produccion(false);
    expect((await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar' }))).status).toBe(200);
    expect(await t.obtener()).toMatchObject({ corteSimulado: true, corteNoRegenerado: false });
    expect((await t.obtener()).corteConfirmado).toBeUndefined();
    await comprobarBytes(ruta, bytes);
    t.produccion(true);
    await expect(t.servicio.generar(t.codigo, { savedBy: 'IVÁN' })).rejects.toMatchObject({ statusCode: 409, message: 'El corte es de simulación. Vuelve a generarlo para guardar el plano antes de generar los archivos.' });
  }));

  it('un DWG cambiado pregunta, aceptar guarda su huella y sin cambios sigue', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    const ruta = (await t.obtener()).corteConfirmado!.plano;
    const dxf = (await fs.readFile(ruta, 'utf8')).replace(/\r\n/g, '\n');
    const { recuadro } = corteDelPlano(dxf);
    const fin = dxf.indexOf('  0\nENDSEC\n', dxf.indexOf('\nENTITIES\n'));
    const x = (recuadro.x0 + recuadro.x1) / 2, y = (recuadro.y0 + recuadro.y1) / 2;
    await fs.writeFile(ruta, `${dxf.slice(0, fin)}  0\nLINE\n  8\nDISCO1\n 10\n${x}\n 20\n${y}\n 11\n${x + 1}\n 21\n${y}\n${dxf.slice(fin)}`);
    const pregunta = (await t.servicio.guardar(t.cuerpo())).cuerpo as { cambioCorte: boolean; huella: string };
    expect(pregunta.cambioCorte).toBe(true);
    expect((await t.servicio.guardar(t.cuerpo(false, { aceptarHuellaCorte: pregunta.huella }))).status).toBe(200);
    expect((await t.obtener()).corteConfirmado!.huella).toBe(pregunta.huella);
    expect((await t.servicio.guardar(t.cuerpo())).status).toBe(200);
  }));

  it('abre el plano guardado aunque los nuevos datos estén incompletos', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    const bytes = await fs.readFile((await t.obtener()).corteConfirmado!.plano);
    const abierto = await t.servicio.borradorCorte({ orderCode: t.codigo, savedBy: 'IVÁN' });
    expect(abierto).toMatchObject({ status: 200, cuerpo: { existente: true } });
    await comprobarBytes((await t.obtener()).corteConfirmado!.plano, bytes);
  }));

  it('también pregunta al cambiar la cabecera, que forma parte del plano', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    const entrada = t.cuerpo();
    if ('pedido' in entrada) entrada.pedido.cabecera.cliente = 'Otro cliente';
    if ('elementos' in entrada) for (const e of entrada.elementos) e.input.cabecera.cliente = 'Otro cliente';
    expect((await t.servicio.guardar(entrada)).cuerpo).toMatchObject({ needsRegenerateConfirmation: true });
  }));

  it('si falla guardar tras aceptar un borrador, conserva el borrador y retira la copia', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.borradorCorte(t.cuerpo());
    const pregunta = (await t.servicio.guardar(t.cuerpo())).cuerpo as { huella: string };
    expect(pregunta).toMatchObject({ cambioCorte: true });
    t.fallar();
    await expect(t.servicio.guardar(t.cuerpo(false, { aceptarHuellaCorte: pregunta.huella }))).rejects.toThrow('Fallo al guardar');
    expect((await fs.readdir(path.join(t.raiz, 'borradores'))).length).toBe(1);
    expect(await fs.readdir(path.join(t.raiz, 'planos')).catch(() => [])).toEqual([]);
  }));

  it('generar admite pasadas, rechaza una OF en revisión y conserva el corte', esperarAntesDeLimpiar(async () => {
    const t = await preparar(tipo);
    await t.servicio.guardar(t.cuerpo());
    t.estado('en_revision');
    await expect(t.servicio.generar(t.codigo, { savedBy: 'IVÁN' })).rejects.toMatchObject({ statusCode: 409 });
    t.estado('pasada');
    expect((await t.servicio.generar(t.codigo, { savedBy: 'IVÁN', confirmOverwrite: true })).status).toBe(200);
    expect(await t.obtener()).toMatchObject({ status: 'PRODUCED', reviewedBy: 'DAVID', production: { createdBy: 'IVÁN' } });
    expect((await t.servicio.guardar(t.cuerpo(true))).cuerpo).toMatchObject({ needsRegenerateConfirmation: true });
    expect((await t.servicio.guardar(t.cuerpo(true, { decisionCorte: 'regenerar' }))).status).toBe(200);
    expect((await t.obtener()).entregaActual).toBe(10);
  }));
});

it.each(['EBUSY', 'ETXTBSY'])('con %s dice que el plano está abierto: en la carpeta de red de Linux el bloqueo de ZWCAD llega así', async code => {
  const { motivoPlano } = await import('./flujo.ts');
  expect(motivoPlano(Object.assign(new Error('ocupado'), { code }), 'AR2605535 (plano).dwg')).toMatch(/AR2605535 \(plano\)\.dwg está abierto\. Ciérralo y vuelve a guardar\./);
});

describe('un remolque ya pasado a producción se corrige sin volver a revisión (AR2606102 y AR2606153, 29/12/2026)', () => {
  async function pasado() {
    const t = await preparar('remolques', false, true);
    await fs.mkdir(path.join(t.raiz, 'maquina'), { recursive: true });
    const servicio = t.servicio as ReturnType<typeof crearServicioPedidosRemolques>;
    expect((await servicio.guardar(t.cuerpo())).status).toBe(200);
    expect((await servicio.produccion(t.codigo, { savedBy: 'IVÁN', confirmBot: true, confirmPlanoOverwrite: true })).status).toBe(200);
    expect((await t.obtener()).status).toBe('PRODUCED');
    return { ...t, servicio };
  }
  const pdf = { savedBy: 'IVÁN', soloPdf: true, destinoEntrega: { numero: 10, modo: 'sustituir' }, confirmarEntrega: true, confirmOverwrite: true };

  it.each([false, true])('editado y regenerado, rehace el PDF y manda a la máquina el corte nuevo (sin número de entrega: %s)', esperarAntesDeLimpiar(async (antiguo: boolean) => {
    const { servicio, cuerpo, obtener, codigo, almacen } = await pasado();
    // Los generados de antes de las entregas no guardan el número de la suya.
    if (antiguo) await almacen.guardar({ ...await obtener(), entregaActual: undefined } as never);
    const primero = (await obtener()).enviosCorte!.at(-1)!.archivos[0].dxfBase64;
    expect((await servicio.guardar(cuerpo(true, { decisionCorte: 'regenerar' }), { registro: true })).status).toBe(200);
    expect(await servicio.generar(codigo, pdf)).toMatchObject({ status: 200 });
    expect((await obtener()).status).toBe('PRODUCED');
    expect(await servicio.enviarCorte(codigo, { usuario: 'IVÁN', destino: 'maquina', confirmBot: true, confirmOverwrite: true })).toMatchObject({ status: 200 });
    const envio = (await obtener()).enviosCorte!.at(-1)!;
    expect(envio.archivos[0].dxfBase64).not.toBe(primero);
    expect(envio.nota ?? '').not.toContain('DXF original');
  }));

  it('regenerar un elemento de una entrega anterior rehace el corte de esa entrega, no el de la última', esperarAntesDeLimpiar(async () => {
    const { servicio, cuerpo, obtener, codigo } = await pasado();
    const conOtra = (cambio: boolean, extra = {}) => {
      const c = cuerpo(cambio, extra) as { elementos: PedidoRemolques['elementos'] };
      const nueva = structuredClone((cuerpo() as typeof c).elementos[0]);
      nueva.version = 'nueva'; nueva.input.cabecera.ordenFabricacion = '0239998';
      return { ...c, elementos: [...c.elementos, nueva] };
    };
    expect((await servicio.guardar(conOtra(false, { decisionCorte: 'regenerar' }), { registro: true })).status).toBe(200);
    expect((await servicio.generar(codigo, { savedBy: 'IVÁN', confirmOverwrite: true })).status).toBe(200);
    const segunda = await obtener();
    expect(segunda).toMatchObject({ status: 'PRODUCED', entregaActual: 11 });
    const planoSegunda = await fs.readFile(segunda.corteConfirmado!.plano);
    const planoPrimera = await fs.readFile((segunda.entregas![0].corteConfirmado as { plano: string }).plano);

    expect((await servicio.guardar(conOtra(true, { decisionCorte: 'regenerar' }), { registro: true })).status).toBe(200);
    const corregida = await obtener();
    expect(corregida).toMatchObject({ status: 'PENDING_REVIEW', entregaActual: 10, corteNoRegenerado: false });
    await comprobarBytes(corregida.corteConfirmado!.plano, planoPrimera, false);
    await comprobarBytes(segunda.corteConfirmado!.plano, planoSegunda);
  }), 30000);

  it('editado sin regenerar, deja usar el corte que hay en el PDF', esperarAntesDeLimpiar(async () => {
    const { servicio, cuerpo, obtener, codigo } = await pasado();
    const bytes = await fs.readFile((await obtener()).corteConfirmado!.plano);
    expect((await servicio.guardar(cuerpo(true), { registro: true })).status).toBe(200);
    expect((await obtener()).corteNoRegenerado).toBe(true);
    const aviso = await servicio.generar(codigo, pdf);
    expect(aviso).toMatchObject({ status: 409, cuerpo: { corteNoRegenerado: true, tokenCorte: expect.any(String) } });
    expect(await servicio.generar(codigo, { ...pdf, aceptarCorteNoRegenerado: (aviso.cuerpo as { tokenCorte: string }).tokenCorte })).toMatchObject({ status: 200 });
    await comprobarBytes((await obtener()).corteConfirmado!.plano, bytes);
  }));
});

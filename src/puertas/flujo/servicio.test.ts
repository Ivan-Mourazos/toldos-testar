import pdfLib from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import habitual from '../__fixtures__/AR2605134.json';
import { nuevaPuerta } from '../calcular.ts';
import { REGLAS_SYSTEM_DOCK } from '../systemDock.ts';
import { productoDeElementos } from '../producto.ts';
import { crearAlmacenPedidos } from '../../remolques/flujo/almacen.ts';
import type { PedidoPuertas, Puerta } from '../tipos.ts';
import { pedidoParaEditar } from './pedido.ts';
import { crearServicioPedidosPuertas, type PlanoPuertas } from './servicio.ts';
import { crearPlanoPuertas } from './archivos.ts';
import { crearAlmacenConfirmaciones } from '../../flujoDwg/confirmaciones.js';
import { corteDelPlano } from '../../flujoDwg/corteDwg.js';
import { ofsEntrega } from '../../entregas.js';
import { TIPO_PEDIDO_PUERTAS, type PedidoPuertasGuardado } from './tipos.ts';

// AR2605134 (el caso más común): tres enrollables iguales configuradas desde el PDF del pedido.
function puertaHabitual(): Puerta {
  const f = habitual;
  return { ...nuevaPuerta('PUERTAENR'), frente: f.frente, alto: f.alto, of: f.of, cantidad: f.cantidad, color: f.color,
    rollo: 300, rolloCristal: 140, rolloSaco: 300, confirmada: true, ventanasConfirmadas: true,
    enrollable: { T: f.T, D: f.D, margen: f.margen, empates: [] },
    entradas: f.alturasTubos.map((altura) => ({ altura, diametro: 30 as const, largo: f.frente, alto: 8, huecos: [] })) };
}
const pedidoPantalla = (cambios: Partial<Puerta> = {}): PedidoPuertas & { cabecera: unknown } => ({
  schemaVersion: 1, kind: 'puertas', orderCode: 'AR.26.05134',
  cabecera: { cliente: 'PORTANOVA', fecha: '2026-10-21' },
  elementos: [{ id: 'puerta-1', input: { ...puertaHabitual(), ...cambios } }],
});

let raiz: string;
let activa: boolean;
let aprobada: boolean;
let otro: string | null;
let escritos: string[];
let borradores: boolean;
let servicio: ReturnType<typeof crearServicioPedidosPuertas>;
beforeEach(async () => {
  await fs.mkdir(path.resolve('tmp'), { recursive: true });
  raiz = await fs.mkdtemp(path.resolve('tmp/puertas-flujo-'));
  activa = true;
  aprobada = true;
  otro = null;
  escritos = [];
  borradores = true;
  const almacen = crearAlmacenPedidos<PedidoPuertasGuardado>({ carpeta: async () => path.join(raiz, 'pedidos/puertas'),
    tipo: TIPO_PEDIDO_PUERTAS, nombre: 'puertas', sinCarpeta: 'Sin carpeta' });
  const plano: PlanoPuertas = {
    async preparar(pedido, revisor, carpetaBorradores) {
      return { fichero: { type: 'plano-puertas', filename: `${pedido.orderCode}.dwg`, savedPath: path.join(carpetaBorradores ?? path.join(raiz, 'planos'), `${pedido.orderCode}.dwg`),
        contenido: Buffer.from(`PLANO ${pedido.orderCode} REVISOR ${revisor}`) }, avisos: [] };
    },
    async escribir(fichero) {
      await fs.mkdir(path.dirname(fichero.savedPath), { recursive: true });
      await fs.writeFile(fichero.savedPath, fichero.contenido);
      escritos.push(fichero.filename);
    },
  };
  servicio = crearServicioPedidosPuertas({
    almacen, plano, tecnicos: ['IVÁN', 'DAVID'], otroProducto: async () => otro,
    ajustes: async () => ({ productionEnabled: activa, corteDirectoEnabled: true, corteMaquinaDxfDirectory: path.join(raiz, 'maquina/{YYYY}/DXF'), corteMaquinaCmtDirectory: path.join(raiz, 'maquina/{YYYY}'),
      corteLonaPlanoDirectory: path.join(raiz, 'planos'), corteLonaDxfDirectory: path.join(raiz, '{YYYY}/DXFs'),
      corteBorradoresDirectory: borradores ? path.join(raiz, 'borradores') : '', corteBorradoresRed: borradores ? String.raw`\\toldosgomez.local\DFS_POL\oftecnica\BORRADORES CORTE` : '' }),
    coordina: { statusOf: async (ofs) => ({ disponible: true, ofs: Object.fromEntries(ofs.map((of) => [of, aprobada ? { estado: 'aprobada', revisor: 'DAVID' } : { estado: 'en_revision' }])) }) },
    ahora: () => new Date('2026-10-22T08:00:00Z'),
  });
});
afterEach(async () => { await fs.rm(raiz, { recursive: true, force: true }); });

describe('guardar para revisión', () => {
  it('guarda con el autor, el cliente y la fecha, lo lista en su año y escribe el plano para revisar', async () => {
    const { status, cuerpo } = await servicio.guardar({ pedido: pedidoPantalla(), savedBy: 'IVÁN' });
    expect(status).toBe(200);
    expect(cuerpo).toMatchObject({ ok: true, review: { orderCode: 'AR2605134', kind: 'puertas', status: 'PENDING_REVIEW',
      summary: { customer: 'PORTANOVA', orderDate: '2026-10-21', technician: 'IVÁN', ofs: ['0233175'], models: ['Enrollable'], awnings: 1 } },
      plano: { files: [{ filename: 'AR2605134.dwg' }] } });
    expect((cuerpo as { review: object }).review).not.toHaveProperty('elementos');
    expect(escritos).toEqual(['AR2605134.dwg']);
    const { reviews } = await servicio.listar(2026);
    expect(reviews.map((r) => r.orderCode)).toEqual(['AR2605134']);
    expect(reviews[0].summary.awningList).toEqual([{ letter: 'A', model: 'Enrollable', of: '0233175', state: 'ok', notes: [] }]);
    expect((await servicio.listar(2025)).reviews).toEqual([]);
    expect((await servicio.obtener('AR2605134')).elementos[0].input.frente).toBe(212);
  });

  it('no guarda sin «Soy», sin OF, con comprobaciones pendientes ni si el número es de otro producto', async () => {
    await expect(servicio.guardar({ pedido: pedidoPantalla(), savedBy: '' })).rejects.toThrow(/Soy/);
    await expect(servicio.guardar({ pedido: pedidoPantalla({ of: '' }), savedBy: 'IVÁN' })).rejects.toMatchObject({ statusCode: 409, message: expect.stringMatching(/OF de la puerta A/) });
    await expect(servicio.guardar({ pedido: pedidoPantalla({ confirmada: false }), savedBy: 'IVÁN' })).rejects.toThrow(/Confirmado con el dibujo/);
    await expect(servicio.guardar({ pedido: { kind: 'puertas' }, savedBy: 'IVÁN' })).rejects.toMatchObject({ statusCode: 400 });
    otro = 'remolques';
    await expect(servicio.guardar({ pedido: pedidoPantalla(), savedBy: 'IVÁN' })).rejects.toMatchObject({ statusCode: 409, message: expect.stringMatching(/remolques/) });
    expect(escritos).toEqual([]);
  });

  // Fase 2: guardar cambios es normal; se conserva la protección de los planos ajenos y de PRODUCED.
  it('actualiza el guardado y corrige un generado en su entrega; el plano hecho a mano no se sustituye sin confirmar', async () => {
    expect((await servicio.guardar({ pedido: pedidoPantalla(), savedBy: 'IVÁN' })).status).toBe(200);
    expect((await servicio.guardar({ pedido: pedidoPantalla(), savedBy: 'IVÁN' })).status).toBe(200);
    const segunda = await servicio.guardar({ pedido: pedidoPantalla({ frente: 210 }), savedBy: 'DAVID', confirmOverwrite: true });
    // El plano ya estaba: se avisa y no se sustituye al volver a guardar.
    expect(segunda.cuerpo).toMatchObject({ overwritten: true, plano: { files: [], existentes: ['AR2605134.dwg'] } });
    // El autor sigue siendo quien lo guardó primero.
    expect((await servicio.obtener('AR2605134')).summary.technician).toBe('IVÁN');
    expect((await servicio.planoRevision('AR2605134', {})).status).toBe(409);
    expect((await servicio.planoRevision('AR2605134', { confirmOverwrite: true })).status).toBe(200);
    expect((await servicio.generar('AR2605134', { confirmOverwrite: true })).status).toBe(200);
    const entrada = { pedido: pedidoPantalla({ frente: 215 }), savedBy: 'IVÁN', confirmOverwrite: true, confirmarEntradaEntrega: true };
    expect((await servicio.guardar(entrada)).status).toBe(200);
    expect((await servicio.obtener('AR2605134')).entregaActual).toBe(10);
  });

  it('en simulación guarda el pedido pero no escribe el plano', async () => {
    activa = false;
    const { cuerpo } = await servicio.guardar({ pedido: pedidoPantalla(), savedBy: 'IVÁN' });
    expect(cuerpo).toMatchObject({ ok: true, plano: { files: [], avisos: ['Modo simulación: no se ha escrito el plano.'] } });
    expect(escritos).toEqual([]);
  });
});

describe('generar archivos', () => {
  it('solo con CoordinaOT aprobado: escribe el plano definitivo con el revisor y pasa a generado', async () => {
    await servicio.guardar({ pedido: pedidoPantalla(), savedBy: 'IVÁN' });
    aprobada = false;
    await expect(servicio.generar('AR2605134', {})).rejects.toMatchObject({ statusCode: 409 });
    aprobada = true;
    expect((await servicio.generar('AR2605134', {})).cuerpo).toMatchObject({ needsConfirmation: true, existing: ['AR2605134.dwg'] });
    const { status, cuerpo } = await servicio.generar('AR2605134', { confirmOverwrite: true });
    expect(status).toBe(200);
    expect(cuerpo).toMatchObject({ review: { status: 'PRODUCED', reviewedBy: 'DAVID' }, saved: [{ type: 'plano-puertas', filename: 'AR2605134.dwg' }] });
    expect(await fs.readFile(path.join(raiz, 'planos/AR2605134.dwg'), 'utf8')).toBe('PLANO AR2605134 REVISOR DAVID');
    expect((await servicio.generar('AR2605134', {})).cuerpo).toMatchObject({ unchanged: true });
  });

  it('con la generación apagada no hace nada', async () => {
    await servicio.guardar({ pedido: pedidoPantalla(), savedBy: 'IVÁN' });
    activa = false;
    await expect(servicio.generar('AR2605134', { confirmOverwrite: true })).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe('corte', () => {
  it('enseña el corte y descarga un solo DXF con el número del pedido', async () => {
    await servicio.guardar({ pedido: pedidoPantalla(), savedBy: 'IVÁN' });
    const vista = await servicio.corte('AR2605134');
    expect(vista.sinOf).toEqual([]);
    expect(vista.cortes.length).toBeGreaterThan(0);
    const dxf = await servicio.descargarCorte('AR2605134');
    expect(dxf.filename).toBe('AR2605134-10.dxf');
    expect(Buffer.from(dxf.contents).toString('latin1')).toContain('AC1018');
  });

  it('un compañero manda el corte con la aprobación de CoordinaOT y queda apuntado', async () => {
    await servicio.guardar({ pedido: pedidoPantalla(), savedBy: 'IVÁN' });
    aprobada = false;
    await expect(servicio.enviarCorte('AR2605134', { usuario: 'DAVID', destino: 'dxfs' })).rejects.toMatchObject({ statusCode: 409 });
    aprobada = true;
    expect((await servicio.enviarCorte('AR2605134', { usuario: 'DAVID', destino: 'dxfs' })).status).toBe(200);
    const pedido = await servicio.obtener('AR2605134');
    expect(pedido.enviosCorte?.map((e) => e.archivos.map((a) => a.filename))).toEqual([['AR2605134.dxf']]);
    expect(pedido.enviosCorte?.[0].usuario).toBe('DAVID');
    // La carpeta de la máquina no la crea la web.
    await expect(servicio.enviarCorte('AR2605134', { usuario: 'IVÁN', destino: 'maquina', corteActual: true, confirmarMaquina: true })).rejects.toThrow(/carpeta de la máquina/);
  });
});

it('«Corregir» vuelve a la pantalla con lo guardado (número tal cual, cliente y puertas)', async () => {
  await servicio.guardar({ pedido: pedidoPantalla(), savedBy: 'IVÁN' });
  const editable = pedidoParaEditar(await servicio.obtener('AR2605134'));
  expect(editable).toMatchObject({ kind: 'puertas', orderCode: 'AR.26.05134', cabecera: { cliente: 'PORTANOVA', fecha: '2026-10-21' } });
  expect(editable.elementos[0].input).toEqual(puertaHabitual());
});

// Flujo del DWG, fase 1 (plan del 24/10/2026): el borrador del plano en su carpeta y el enlace para abrirlo en ZWCAD.
describe('borrador del corte', () => {
  const red = String.raw`\\toldosgomez.local\DFS_POL\oftecnica\BORRADORES CORTE\AR2605134.dwg`;
  it('escribe el plano en la carpeta de borradores y da el enlace tgm-pedidos con su ruta de red', async () => {
    const { status, cuerpo } = await servicio.borradorCorte({ pedido: pedidoPantalla(), savedBy: 'IVÁN' });
    expect(status).toBe(200);
    expect(cuerpo).toMatchObject({ ok: true, existente: false, filename: 'AR2605134.dwg', ruta: red,
      url: `tgm-pedidos://open?kind=cad&path=${encodeURIComponent(red)}` });
    expect(await fs.readFile(path.join(raiz, 'borradores', 'AR2605134.dwg'), 'utf8')).toBe('PLANO AR2605134 REVISOR ');
  });
  it('si ya hay un borrador no lo pisa: lo abre, salvo que se pida generarlo de nuevo', async () => {
    await servicio.borradorCorte({ pedido: pedidoPantalla(), savedBy: 'IVÁN' });
    await fs.writeFile(path.join(raiz, 'borradores', 'AR2605134.dwg'), 'CAMBIADO EN ZWCAD');
    expect((await servicio.borradorCorte({ pedido: pedidoPantalla(), savedBy: 'IVÁN' })).cuerpo).toMatchObject({ existente: true, ruta: red });
    expect(await fs.readFile(path.join(raiz, 'borradores', 'AR2605134.dwg'), 'utf8')).toBe('CAMBIADO EN ZWCAD');
    expect((await servicio.borradorCorte({ pedido: pedidoPantalla(), savedBy: 'IVÁN', regenerar: true })).cuerpo).toMatchObject({ existente: false, sustituido: true });
    expect(await fs.readFile(path.join(raiz, 'borradores', 'AR2605134.dwg'), 'utf8')).toBe('PLANO AR2605134 REVISOR ');
  });
  it('no escribe nada sin «Soy», en simulación, sin las carpetas o con comprobaciones pendientes', async () => {
    await expect(servicio.borradorCorte({ pedido: pedidoPantalla(), savedBy: '' })).rejects.toMatchObject({ message: expect.stringContaining('Soy') });
    activa = false;
    await expect(servicio.borradorCorte({ pedido: pedidoPantalla(), savedBy: 'IVÁN' })).rejects.toMatchObject({ message: expect.stringContaining('simulación') });
    activa = true;
    borradores = false;
    await expect(servicio.borradorCorte({ pedido: pedidoPantalla(), savedBy: 'IVÁN' })).rejects.toMatchObject({ message: expect.stringContaining('borradores') });
    borradores = true;
    await expect(servicio.borradorCorte({ pedido: pedidoPantalla({ alto: 0 }), savedBy: 'IVÁN' })).rejects.toMatchObject({ message: expect.stringContaining('corrige lo siguiente') });
    expect(escritos).toEqual([]);
  });
});

// Flujo del DWG, fase 2 (plan del 24/10/2026): confirmar el corte del borrador y guardarlo para revisión desde él.
describe('corte confirmado desde el borrador', () => {
  let flujo: ReturnType<typeof crearServicioPedidosPuertas>;
  let paginas: string[] = [], pdfFalla = false;
  const borrador = () => path.join(raiz, 'borradores', 'AR2605134.dxf');
  const enAnio = () => path.join(raiz, 'planos', 'AR2605134.dxf');
  beforeEach(async () => {
    paginas = [];
    pdfFalla = false;
    await fs.mkdir(path.join(raiz, 'maquina/2026/DXF'), { recursive: true });
    const almacen = crearAlmacenPedidos<PedidoPuertasGuardado>({ carpeta: async () => path.join(raiz, 'pedidos/puertas'),
      tipo: TIPO_PEDIDO_PUERTAS, nombre: 'puertas', sinCarpeta: 'Sin carpeta' });
    const ajustes = async () => ({ productionEnabled: true, corteLonaPlanoDirectory: path.join(raiz, 'planos'), corteLonaDxfDirectory: path.join(raiz, '{YYYY}/DXFs'),
      corteDirectoEnabled: true, corteMaquinaDxfDirectory: path.join(raiz, 'maquina/{YYYY}/DXF'), corteMaquinaCmtDirectory: path.join(raiz, 'maquina/{YYYY}'), remolquesPlanteamientosDirectory: path.join(raiz, 'planteamientos/{YYYY}'),
      corteBorradoresDirectory: path.join(raiz, 'borradores'), corteBorradoresRed: String.raw`\\toldosgomez.local\DFS_POL\oftecnica\borradores` });
    flujo = crearServicioPedidosPuertas({
      almacen, tecnicos: ['IVÁN', 'DAVID'], otroProducto: async () => null, ajustes,
      // Sin ODA el plano va en DXF: se lee tal cual.
      plano: crearPlanoPuertas({ ajustes, oda: { disponible: false, convertir: async (c) => c } }),
      confirmaciones: crearAlmacenConfirmaciones({ carpeta: async () => path.join(raiz, 'confirmados') }),
      // El PDF de las presentaciones: aquí, la página que se imprimiría.
      presentacionesPdf: async (html) => { if (pdfFalla) throw new Error('Chromium no está'); paginas.push(html); const pdf = await pdfLib.PDFDocument.create(); pdf.addPage(); return pdf.save(); },
      coordina: { statusOf: async (ofs) => ({ disponible: true, ofs: Object.fromEntries(ofs.map((of) => [of, { estado: 'aprobada', revisor: 'DAVID' }])) }) },
      ahora: () => new Date('2026-10-24T08:00:00Z'),
    });
  });
  const abrir = () => flujo.borradorCorte({ pedido: pedidoPantalla(), savedBy: 'IVÁN' });
  const confirmar = () => flujo.confirmarCorte({ orderCode: 'AR2605134', savedBy: 'IVÁN' });
  const guardar = (extra = {}) => flujo.guardar({ pedido: pedidoPantalla(), savedBy: 'IVÁN', ...extra });
  /** Una línea de corte más en el borrador, dentro (o fuera) del recuadro CORTE, como si se dibujara en ZWCAD. */
  async function dibujarEnBorrador(fuera: boolean, fichero = borrador()) {
    const dxf = (await fs.readFile(fichero, 'utf8')).replace(/\r\n/g, '\n');
    const { recuadro } = corteDelPlano(dxf);
    const x = fuera ? recuadro.x1 + 50 : (recuadro.x0 + recuadro.x1) / 2, y = (recuadro.y0 + recuadro.y1) / 2;
    const fin = dxf.indexOf('  0\nENDSEC\n', dxf.indexOf('\nENTITIES\n'));
    await fs.writeFile(fichero, `${dxf.slice(0, fin)}  0\nLINE\n  8\nDISCO1\n 10\n${x}\n 20\n${y}\n 11\n${x + 0.5}\n 21\n${y}\n${dxf.slice(fin)}`);
  }

  // Fase 2 editable: la web acepta lo que acaba de calcular; un borrador ajeno requiere aceptar su huella.
  it('genera y guarda sin Confirmar corte; un borrador sin aceptar pregunta por su huella', async () => {
    await abrir();
    expect((await guardar()).cuerpo).toMatchObject({ cambioCorte: true });
  });

  it('confirmado, guarda para revisión: el borrador pasa a la carpeta del año y el pedido apunta quién lo confirmó', async () => {
    await abrir();
    const confirmado = await confirmar();
    expect(confirmado).toMatchObject({ status: 200, cuerpo: { ok: true, confirmado: { por: 'IVÁN', filename: 'AR2605134.dxf' } } });
    const contenido = await fs.readFile(borrador(), 'utf8');
    const { status, cuerpo } = await guardar();
    expect(status).toBe(200);
    expect(cuerpo).toMatchObject({ plano: { files: [{ filename: 'AR2605134.dxf', savedPath: enAnio() }], avisos: [] } });
    expect(await fs.readFile(enAnio(), 'utf8')).toBe(contenido);
    await expect(fs.stat(borrador())).rejects.toMatchObject({ code: 'ENOENT' });
    expect((await flujo.obtener('AR2605134')).corteConfirmado).toMatchObject({ por: 'IVÁN', plano: enAnio(),
      huella: (confirmado.cuerpo as { confirmado: { huella: string } }).confirmado.huella });
  });

  it('corregir sin cambios conserva el DWG; con otras medidas pregunta si regenerarlo', async () => {
    await abrir();
    await confirmar();
    await guardar();
    const comoEstaba = pedidoParaEditar(await flujo.obtener('AR2605134'));
    expect((await flujo.borradorCorte({ pedido: comoEstaba, savedBy: 'IVÁN' })).cuerpo).toMatchObject({ existente: true });
    expect((await guardar({ pedido: comoEstaba, confirmOverwrite: true })).status).toBe(200);
    const cambiado = pedidoPantalla({ frente: pedidoPantalla().elementos[0].input.frente + 100 });
    expect((await flujo.borradorCorte({ pedido: cambiado, savedBy: 'IVÁN' })).cuerpo).toMatchObject({ existente: true });
    expect((await guardar({ pedido: cambiado })).cuerpo).toMatchObject({ needsRegenerateConfirmation: true });
    expect((await guardar({ pedido: cambiado, decisionCorte: 'regenerar' })).status).toBe(200);
  });

  it('si el borrador cambia después de aceptarlo, pregunta por la huella', async () => {
    await abrir();
    await confirmar();
    await dibujarEnBorrador(false);
    expect((await guardar()).cuerpo).toMatchObject({ cambioCorte: true });
    expect((await confirmar()).status).toBe(200);
    expect((await guardar()).status).toBe(200);
  });

  it('no confirma un corte con líneas fuera de los recuadros', async () => {
    await abrir();
    await dibujarEnBorrador(true);
    expect(await confirmar()).toMatchObject({ status: 409, cuerpo: { fuera: 1, error: expect.stringContaining('fuera de los recuadros') } });
  });

  it('no sustituye un plano ajeno de la carpeta del año, aunque se confirme', async () => {
    await fs.mkdir(path.dirname(enAnio()), { recursive: true });
    await fs.writeFile(enAnio(), 'HECHO A MANO');
    await abrir();
    await confirmar();
    for (const extra of [{}, { confirmPlanoOverwrite: true }]) {
      await expect(guardar(extra)).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('AR2605134.dxf') });
      expect(await fs.readFile(enAnio(), 'utf8')).toBe('HECHO A MANO');
    }
  });

  it('con el corte confirmado, generar no rehace el plano y «Guardar plano» no lo pisa', async () => {
    await abrir();
    await confirmar();
    await guardar();
    await dibujarEnBorrador(false, enAnio());
    const retocado = await fs.readFile(enAnio(), 'utf8');
    await expect(flujo.planoRevision('AR2605134', { confirmOverwrite: true })).rejects.toMatchObject({ statusCode: 409 });
    expect(await flujo.guardarPlano('AR2605134', {})).toMatchObject({ status: 200, cuerpo: { mensaje: 'Plano revisado conservado en su carpeta.' } });
    const pregunta = (await flujo.generar('AR2605134', {})).cuerpo as { huella: string };
    const { status, cuerpo } = await flujo.generar('AR2605134', { aceptarHuellaCorte: pregunta.huella });
    expect(status).toBe(200);
    expect(cuerpo).toMatchObject({ saved: expect.arrayContaining([{ type: 'plano-puertas', filename: 'AR2605134.dxf', savedPath: enAnio() }, expect.objectContaining({ type: 'pdf', filename: 'AR2605134-10.pdf' })]) });
    expect(await fs.readFile(enAnio(), 'utf8')).toBe(retocado);
  });

  it('al corregir, «Abrir corte» sigue desde el DWG revisado', async () => {
    await abrir();
    await confirmar();
    await guardar();
    const revisado = await fs.readFile(enAnio(), 'utf8');
    expect((await abrir()).cuerpo).toMatchObject({ existente: true });
    expect(await fs.readFile(enAnio(), 'utf8')).toBe(revisado);
    await expect(fs.stat(borrador())).rejects.toMatchObject({ code: 'ENOENT' });
  });

  // Fase 3: el DXF de corte sale del DWG revisado, tal como está al mandarlo.
  it('el corte que sale es el del DWG, sin recuadros ni cotas, y si cambió después de revisarlo se pregunta', async () => {
    await abrir();
    await confirmar();
    await guardar();
    const enviar = (extra = {}) => flujo.enviarCorte('AR2605134', { usuario: 'IVÁN', destino: 'dxfs', confirmOverwrite: true, ...extra });
    expect((await enviar()).status).toBe(200);
    const dxf = await fs.readFile(path.join(raiz, '2026/DXFs/AR2605134.dxf'), 'latin1');
    const capas = new Set([...dxf.matchAll(/\r?\n {2}8\r?\n([^\r\n]+)/g)].map((m) => m[1]));
    expect(dxf).toContain('AC1018');
    expect(capas.has('DISCO1')).toBe(true);
    expect(['RECUADROS', 'cotas', 'referencias'].some((c) => capas.has(c))).toBe(false);
    expect(dxf).not.toContain('DIMENSION');
    // Alguien cambia el corte en ZWCAD después de confirmarlo y revisarlo.
    await dibujarEnBorrador(false, enAnio());
    expect(await enviar()).toMatchObject({ status: 409, cuerpo: { cambioCorte: true } });
    const conCambios = await enviar({ aceptarCambioCorte: true });
    expect(conCambios.status).toBe(200);
    expect((conCambios.cuerpo as { envio: { nota?: string } }).envio.nota).toContain('cambiado');
    const nuevo = await fs.readFile(path.join(raiz, '2026/DXFs/AR2605134.dxf'), 'latin1');
    const lineas = (t: string) => (t.match(/\nLINE\r?\n/g) ?? []).length;
    expect(lineas(nuevo)).toBe(lineas(dxf) + 1);
  });

  // Fase 4: al mandar a la máquina, las presentaciones del DWG revisado en PDF, en planteamientos como AR…-10.pdf.
  const aMaquina = (extra = {}) => flujo.enviarCorte('AR2605134', { usuario: 'IVÁN', destino: 'maquina', corteActual: true, confirmarMaquina: true, confirmOverwrite: true, ...extra });
  const pdf = (n: number) => path.join(raiz, 'planteamientos/2026', `AR2605134-${n}.pdf`);
  it('un PDF ajeno de la entrega exige decidir antes de mandarlo a la máquina', async () => {
    await abrir(); await confirmar(); await guardar();
    await fs.mkdir(path.dirname(pdf(10)), { recursive: true });
    await fs.writeFile(pdf(10), 'PDF AJENO');
    expect(await aMaquina()).toMatchObject({ status: 409, cuerpo: { needsConfirmation: true, motivo: 'pdf', existing: ['AR2605134-10.pdf'] } });
    expect(await fs.readFile(pdf(10), 'utf8')).toBe('PDF AJENO');
    expect((await flujo.obtener('AR2605134')).enviosCorte).toHaveLength(0);
    expect((await aMaquina({ pdfModo: 'sustituir' })).status).toBe(200);
  });
  it('System Dock conserva el borrador existente, confirma, guarda y envía el corte y las presentaciones con el servicio de puertas', async () => {
    const pedido = { ...pedidoPantalla(), elementos: [{ id: 'lona-1', input: {
      ...nuevaPuerta('SYSTEMDOCK'), frente: 1040, alto: 55, cantidad: 3, of: '0232270',
      material: REGLAS_SYSTEM_DOCK.material, color: REGLAS_SYSTEM_DOCK.color, rollo: REGLAS_SYSTEM_DOCK.rollo,
      confirmada: true, ventanasConfirmadas: true,
    } }] };
    expect((await flujo.borradorCorte({ pedido, savedBy: 'IVÁN' })).status).toBe(200);
    const contenido = await fs.readFile(borrador(), 'utf8');
    expect((await flujo.borradorCorte({ pedido, savedBy: 'IVÁN' })).cuerpo).toMatchObject({ existente: true });
    expect(await fs.readFile(borrador(), 'utf8')).toBe(contenido);
    await confirmar();
    expect((await flujo.guardar({ pedido, savedBy: 'IVÁN' })).status).toBe(200);
    const guardado = await flujo.obtener('AR2605134');
    expect(guardado.kind).toBe('puertas');
    expect(productoDeElementos(pedidoParaEditar(guardado).elementos)).toBe('systemdock');
    expect(await fs.readFile(enAnio(), 'utf8')).toBe(contenido);
    expect((await aMaquina()).status).toBe(200);
    expect((await fs.readFile(pdf(10))).subarray(0, 4).toString()).toBe('%PDF');
    expect(await fs.readdir(path.join(raiz, 'maquina/2026/DXF'))).toEqual(['AR2605134.dxf']);
    expect((await flujo.obtener('AR2605134')).status).toBe('PRODUCED');
  });
  it('al mandar a la máquina guarda las presentaciones en AR…-10.pdf, con el revisor; rehecho, lo sustituye sin preguntar', async () => {
    await abrir(); await confirmar(); await guardar();
    const { status, cuerpo } = await aMaquina();
    expect(status).toBe(200);
    expect(cuerpo).toMatchObject({ presentaciones: { filename: 'AR2605134-10.pdf' } });
    expect((await fs.readFile(pdf(10))).subarray(0, 4).toString()).toBe('%PDF');
    // Una hoja por presentación, con el revisor de CoordinaOT en el cajetín.
    expect(paginas[0]).toContain('aria-label="PUERTA A"');
    expect(paginas[0]).toContain('DAVID');
    expect((await flujo.obtener('AR2605134')).presentacionesPdf).toMatchObject({ numero: 10, ruta: pdf(10) });
    expect((await aMaquina()).status).toBe(200);
    expect((await fs.readFile(pdf(10))).subarray(0, 4).toString()).toBe('%PDF');
    // Guardar el DXF en DXFs no hace PDF.
    await flujo.enviarCorte('AR2605134', { usuario: 'IVÁN', destino: 'dxfs', confirmOverwrite: true });
    expect(paginas).toHaveLength(2);
  });
  it('si ya hay un AR…-10.pdf que no hizo la web, pregunta: otra parte del pedido (-11) o sustituirlo', async () => {
    await abrir(); await confirmar(); await guardar();
    const rutaPedido = path.join(raiz, 'pedidos/puertas/AR2605134.json');
    const antiguo = JSON.parse(await fs.readFile(rutaPedido, 'utf8'));
    delete antiguo.entregaActual; delete antiguo.entregas;
    await fs.writeFile(rutaPedido, JSON.stringify(antiguo));
    await fs.mkdir(path.dirname(pdf(10)), { recursive: true });
    await fs.writeFile(pdf(10), 'DE LOS TOLDOS CORTINA');
    expect(await aMaquina()).toMatchObject({ status: 409, cuerpo: { pdfExiste: true, existente: 'AR2605134-10.pdf', siguiente: 'AR2605134-11.pdf' } });
    expect(paginas).toHaveLength(0);
    expect((await aMaquina({ pdfModo: 'siguiente' })).cuerpo).toMatchObject({ presentaciones: { filename: 'AR2605134-11.pdf' } });
    expect(await fs.readFile(pdf(10), 'utf8')).toBe('DE LOS TOLDOS CORTINA');
    // Ya es suyo el -11: la siguiente vez lo sustituye sin preguntar.
    expect((await aMaquina()).cuerpo).toMatchObject({ presentaciones: { filename: 'AR2605134-11.pdf' } });
  });
  // Iván, 26/10/2026: «si al mandar corte a bot ya crea el PDF, ¿para qué sirve después generar archivos?».
  it('con el corte del DWG confirmado, mandarlo a la máquina deja el pedido generado, con el plano revisado', async () => {
    await abrir(); await confirmar(); await guardar();
    expect((await flujo.obtener('AR2605134')).status).not.toBe('PRODUCED');
    expect((await aMaquina()).status).toBe(200);
    const pedido = await flujo.obtener('AR2605134');
    expect(pedido.status).toBe('PRODUCED');
    expect(pedido.production?.files).toEqual(expect.arrayContaining([expect.objectContaining({ type: 'plano-puertas', filename: pedido.corteConfirmado!.filename }), expect.objectContaining({ type: 'pdf', filename: 'AR2605134-10.pdf' })]));
  });
  // Iván, 26/10/2026: «deberíamos poder generar solo el PDF o mandar de nuevo solo el corte».
  it('volver a mandar solo el corte no toca el PDF; «Rehacer el PDF» lo rehace sin mandar nada a la máquina', async () => {
    await abrir(); await confirmar(); await guardar();
    await aMaquina();
    expect(paginas).toHaveLength(1);
    const otraVez = await aMaquina({ sinPdf: true });
    expect(otraVez.status).toBe(200);
    expect(otraVez.cuerpo).not.toHaveProperty('presentaciones');
    expect(paginas).toHaveLength(1);
    const envios = (await flujo.obtener('AR2605134')).enviosCorte?.length ?? 0;
    const rehecho = await flujo.rehacerPdf('AR2605134', { usuario: 'IVÁN' });
    expect(rehecho).toMatchObject({ status: 200, cuerpo: { presentaciones: { filename: 'AR2605134-10.pdf' } } });
    expect((await fs.readFile(pdf(10))).subarray(0, 4).toString()).toBe('%PDF');
    expect((await flujo.obtener('AR2605134')).enviosCorte?.length ?? 0).toBe(envios);
  });
  it('«Rehacer el PDF» pide quién eres y el corte del DWG confirmado', async () => {
    await abrir(); await confirmar(); await guardar();
    await expect(flujo.rehacerPdf('AR2605134', { usuario: '' })).rejects.toThrow(/Soy/);
  });
  it('si el PDF falla, el corte ya está en la máquina: se avisa', async () => {
    await abrir(); await confirmar(); await guardar();
    pdfFalla = true;
    const { status, cuerpo } = await aMaquina();
    expect(status).toBe(200);
    expect(cuerpo).toMatchObject({ avisos: [expect.stringContaining('ya está en la máquina')] });
    expect(await fs.readdir(path.join(raiz, 'maquina/2026/DXF'))).toEqual(['AR2605134.dxf']);
  });

  // AR2605256 (Iván, 23/11/2026): generado antes de las entregas, con los mismos datos y un corte nuevo en la web.
  // «Regenerar corte» al corregir no puede responder «sin cambios»: sustituye el plano y lo que sale es lo nuevo.
  it('regenerar un pedido generado sin cambiar datos sustituye el plano antiguo por el corte de ahora', async () => {
    await abrir(); await confirmar(); await guardar();
    await aMaquina();
    const generado = await flujo.obtener('AR2605134');
    expect(generado.status).toBe('PRODUCED');
    await dibujarEnBorrador(false, enAnio());
    const viejo = corteDelPlano((await fs.readFile(enAnio(), 'utf8')).replace(/\r\n/g, '\n')).huella;
    const comoEstaba = pedidoParaEditar(generado);
    expect((await guardar({ pedido: comoEstaba })).cuerpo).toMatchObject({ unchanged: true });
    const regenerar = { pedido: comoEstaba, decisionCorte: 'regenerar', confirmOverwrite: true };
    expect((await guardar(regenerar)).cuerpo).toMatchObject({ needsEntradaEntregaConfirmation: true });
    const { status, cuerpo } = await guardar({ ...regenerar, confirmarEntradaEntrega: true });
    expect(status).toBe(200);
    expect(cuerpo).not.toHaveProperty('unchanged');
    const corregido = await flujo.obtener('AR2605134');
    expect(corregido).toMatchObject({ status: 'PENDING_REVIEW', entregaActual: generado.entregas?.at(-1)?.numero ?? 10 });
    const nuevo = corteDelPlano((await fs.readFile(enAnio(), 'utf8')).replace(/\r\n/g, '\n')).huella;
    expect(nuevo).not.toBe(viejo);
    expect(corregido.corteConfirmado?.huella).toBe(nuevo);
    expect(ofsEntrega(corregido)).toEqual(['0233175']);
    // Guardarlo otra vez en revisión (lo que hizo Iván) no lo deja sin OF que generar: «Generar archivos» sigue abierto.
    expect((await guardar({ pedido: pedidoParaEditar(corregido), confirmarEntradaEntrega: true, confirmOverwrite: true })).status).toBe(200);
    const otraVez = await flujo.obtener('AR2605134');
    expect(otraVez.status).toBe('PENDING_REVIEW');
    expect(ofsEntrega(otraVez)).toEqual(['0233175']);
    // Como quedó el 5256 en el servidor: en revisión, con su entrega 10 y sin las OF apuntadas. Guardar las recupera.
    const fichero = path.join(raiz, 'pedidos/puertas', 'AR2605134.json');
    const perdido = JSON.parse(await fs.readFile(fichero, 'utf8'));
    delete perdido.ofsSeleccionadas;
    delete perdido.destinoEntrega;
    await fs.writeFile(fichero, JSON.stringify(perdido));
    expect(ofsEntrega(await flujo.obtener('AR2605134'))).toEqual([]);
    expect((await guardar({ pedido: pedidoParaEditar(otraVez), confirmarEntradaEntrega: true, confirmOverwrite: true })).status).toBe(200);
    expect(ofsEntrega(await flujo.obtener('AR2605134'))).toEqual(['0233175']);
    expect(await aMaquina()).toMatchObject({ status: 200 });
    expect((await flujo.obtener('AR2605134')).status).toBe('PRODUCED');
  });
});

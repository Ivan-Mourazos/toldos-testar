import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { enviarCorte } from './corteEnvios.js';
import { prepararArchivosCorte } from './corteLonaArchivos.js';
import { generarCorteLona } from './domain/corteLona/index.js';
import { crearEstadoCorteLona } from './corteLonaEstado.js';
import { pedidoVariasTelas } from './domain/corteLona/fixtures/variasTelas.js';

let raiz, entrada, guardar, preparar;
beforeEach(async () => {
  await fs.mkdir(path.resolve('tmp'), { recursive: true });
  raiz = await fs.mkdtemp(path.resolve('tmp/envios-corte-'));
  guardar = vi.fn();
  preparar = vi.fn(async () => [{ filename: 'AR2604784.dxf', contents: Buffer.from('corte nuevo') }]);
  entrada = {
    pedido: { orderCode: 'AR2604784' }, order: { orderCode: 'AR2604784', technician: 'IVÁN' }, usuario: 'IVÁN',
    settings: { productionEnabled: true, corteDirectoEnabled: true, corteMaquinaDxfDirectory: path.join(raiz, 'maquina/{YYYY}/DXF'), corteMaquinaCmtDirectory: path.join(raiz, 'maquina/{YYYY}'), corteLonaDxfDirectory: path.join(raiz, '{YYYY}/DXFs') },
    destino: 'dxfs', corteActual: true, confirmarMaquina: false, confirmOverwrite: false,
    elementos: [{ letter: 'A', of: '0232568' }],
    coordina: { statusOf: vi.fn(async () => ({ disponible: true, ofs: { '0232568': { estado: 'aprobada' } } })) },
    comprobarCorte: vi.fn(), preparar, guardarRegistro: guardar, ahora: () => new Date('2026-10-21T09:00:00Z'),
    convertir: () => ({ cmt: Buffer.from('CMT de prueba'), dudas: [] }),
  };
});
afterEach(async () => { vi.restoreAllMocks(); await fs.rm(raiz, { recursive: true, force: true }); });

describe('Envío común del corte, independiente de generar archivos', () => {
  it.each(['toldos-testar-review', 'puertas', 'remolques'])('a la máquina nunca va con sufijo; el año solo lo pone desde la segunda entrega, en %s (Iván, 09/11/2026)', async kind => {
    const inicio = kind === 'toldos-testar-review' ? 1 : 10;
    await fs.mkdir(path.join(raiz, 'maquina/2026/DXF'), { recursive: true });
    for (const numero of [inicio, inicio + 1, inicio]) {
      const pedido = { ...entrada.pedido, kind, entregaActual: numero };
      const nombreEntrega = `${pedido.orderCode}-${numero}.dxf`;
      const nombreAnual = numero === inicio ? `${pedido.orderCode}.dxf` : nombreEntrega;
      const preparar = async () => [{ filename: nombreEntrega, contents: Buffer.from(String(numero)) }];
      for (const destino of ['dxfs', 'maquina']) {
        const r = await enviarCorte({ ...entrada, pedido, preparar, destino, confirmarMaquina: true, confirmOverwrite: true });
        expect(r.cuerpo.envio.archivos[0].filename).toBe(destino === 'maquina' ? `${pedido.orderCode}.dxf` : nombreAnual);
      }
    }
    expect(await fs.readFile(path.join(raiz, '2026/DXFs/AR2604784.dxf'), 'utf8')).toBe(String(inicio));
    expect(await fs.readFile(path.join(raiz, `2026/DXFs/AR2604784-${inicio + 1}.dxf`), 'utf8')).toBe(String(inicio + 1));
  });
  it.each(['maquina', 'dxfs'])('envía un solo DXF con las dos opciones de varias telas a %s (el técnico de la máquina elige)', async destino => {
    const order = { ...pedidoVariasTelas(), technician: 'IVÁN' };
    const corteLona = crearEstadoCorteLona(order, { resultado: generarCorteLona(order, { ofStockSacos: '0230811' }), ofStockSacos: '0230811' });
    const preparar = async () => (await prepararArchivosCorte({ order, corteLona, settings: entrada.settings, tipo: 'corte' })).files;
    if (destino === 'maquina') await fs.mkdir(path.join(raiz, 'maquina/2026/DXF'), { recursive: true });
    const res = await enviarCorte({ ...entrada, order, destino, confirmarMaquina: true, preparar });
    expect(res.status).toBe(200);
    expect(res.cuerpo.envio.archivos.map(a => a.filename)).toEqual(destino === 'maquina' ? [`${order.orderCode}.dxf`, `${order.orderCode}.cmt`] : [`${order.orderCode}.dxf`]);
    const previstos = await preparar();
    expect(await fs.readFile(res.cuerpo.envio.archivos[0].savedPath)).toEqual(previstos[0].contents);
  });
  // AR2605588 (17/11/2026): por DFS no se replicaba lo publicado desde un .tmp con enlace duro.
  it('escribe el DXF directamente con su nombre, sin temporales ni enlaces (como a mano)', async () => {
    const enlace = vi.spyOn(fs, 'link');
    const abrir = vi.spyOn(fs, 'open');
    const res = await enviarCorte(entrada);
    expect(res.status).toBe(200);
    expect(await fs.readFile(path.join(raiz, '2026/DXFs/AR2604784.dxf'), 'utf8')).toBe('corte nuevo');
    expect(enlace).not.toHaveBeenCalled();
    expect(abrir.mock.calls.map(([p]) => path.basename(p))).toEqual(['AR2604784.dxf']);
    expect(await fs.readdir(path.join(raiz, '2026/DXFs'))).toEqual(['AR2604784.dxf']);
  });
  it('al sustituir también escribe directamente con su nombre', async () => {
    await enviarCorte(entrada);
    const escribir = vi.spyOn(fs, 'writeFile');
    expect((await enviarCorte({ ...entrada, confirmOverwrite: true })).status).toBe(200);
    expect(escribir.mock.calls.map(([p]) => path.basename(p))).toEqual(['AR2604784.dxf']);
    expect(await fs.readdir(path.join(raiz, '2026/DXFs'))).toEqual(['AR2604784.dxf']);
  });
  it('si la escritura se corta, no deja el fichero a medias', async () => {
    const abrir = fs.open.bind(fs);
    vi.spyOn(fs, 'open').mockImplementation(async (...a) => {
      const f = await abrir(...a);
      return { writeFile: async (c) => { await f.writeFile(c.subarray(0, 3)); throw new Error('red caída'); }, close: () => f.close() };
    });
    await expect(enviarCorte(entrada)).rejects.toThrow(/red caída/);
    expect(await fs.readdir(path.join(raiz, '2026/DXFs'))).toEqual([]);
    expect(guardar).not.toHaveBeenCalled();
  });
  it('crea DXFs y registra cuándo, quién, destino y archivos en el pedido', async () => {
    const res = await enviarCorte(entrada);
    expect(res.status).toBe(200);
    expect(await fs.readFile(path.join(raiz, '2026/DXFs/AR2604784.dxf'), 'utf8')).toBe('corte nuevo');
    expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ enviosCorte: [expect.objectContaining({
      fecha: '2026-10-21T09:00:00.000Z', usuario: 'IVÁN', destino: 'dxfs', carpeta: path.join(raiz, '2026/DXFs'),
    })] }));
    expect(entrada.coordina.statusOf).toHaveBeenCalledWith(['0232568'], { fresh: true });
  });
  it('sin la carpeta de la máquina no crea nada e informa de cuál falta', async () => {
    await expect(enviarCorte({ ...entrada, destino: 'maquina', corteActual: true, confirmarMaquina: true })).rejects.toThrow(/carpeta de la máquina «maquina»/);
    expect(await fs.readdir(raiz)).toEqual([]);
    expect(guardar).not.toHaveBeenCalled();
  });
  it.each(['bot', '', undefined])('un destino que no existe (%s, p. ej. de una página abierta con la web anterior) no manda nada', async destino => {
    await expect(enviarCorte({ ...entrada, destino, confirmarMaquina: true })).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining('recárgala') });
    expect(preparar).not.toHaveBeenCalled();
    expect(await fs.readdir(raiz)).toEqual([]);
  });
  it('exige confirmar que se va a cortar antes de enviar a la máquina', async () => {
    const res = await enviarCorte({ ...entrada, destino: 'maquina' });
    expect(res).toMatchObject({ status: 409, cuerpo: { needsMaquinaConfirmation: true } });
    expect(preparar).not.toHaveBeenCalled();
  });
  it('avisa al repetir y registra el número de envío y la entrega sin alterar el anterior', async () => {
    const anterior = { id: 'primero', numero: 1, entrega: 2, destino: 'maquina', archivos: [] };
    const pedido = { ...entrada.pedido, entregaActual: 2, enviosCorte: [anterior] };
    const aviso = await enviarCorte({ ...entrada, pedido, destino: 'maquina' });
    expect(aviso).toMatchObject({ status: 409, cuerpo: { needsMaquinaConfirmation: true, error: 'Este corte ya se mandó a la máquina. ¿Seguro que quieres mandarlo otra vez?' } });
    await fs.mkdir(path.join(raiz, 'maquina/2026/DXF'), { recursive: true });
    const resultado = await enviarCorte({ ...entrada, pedido, destino: 'maquina', corteActual: true, confirmarMaquina: true });
    expect(resultado).toMatchObject({ status: 200, cuerpo: { envio: { numero: 2, entrega: 2 } } });
    expect(guardar.mock.calls[0][0].enviosCorte[0]).toEqual(anterior);
    expect(pedido.enviosCorte).toHaveLength(1);
  });
  it.each(['maquina', 'dxfs'])('pregunta antes de sustituir en %s y conserva el historial al confirmar', async (destino) => {
    const carpeta = path.join(raiz, destino === 'maquina' ? 'maquina/2026/DXF' : '2026/DXFs');
    await fs.mkdir(carpeta, { recursive: true });
    await fs.writeFile(path.join(carpeta, 'AR2604784.dxf'), 'anterior');
    const datos = { ...entrada, destino, confirmarMaquina: true, pedido: { ...entrada.pedido, enviosCorte: [{ fecha: 'anterior' }] } };
    expect(await enviarCorte(datos)).toMatchObject({ status: 409, cuerpo: { needsConfirmation: true, existing: ['AR2604784.dxf'] } });
    expect(await fs.readFile(path.join(carpeta, 'AR2604784.dxf'), 'utf8')).toBe('anterior');
    expect(guardar).not.toHaveBeenCalled();
    expect((await enviarCorte({ ...datos, confirmOverwrite: true })).status).toBe(200);
    expect(guardar.mock.calls[0][0].enviosCorte).toHaveLength(2);
  });
  it.each([false, null])('sin aprobación comprobada (%s) no escribe nada', async (disponible) => {
    entrada.coordina.statusOf.mockResolvedValue({ disponible: disponible !== null, ofs: { '0232568': { estado: 'pendiente' } } });
    await expect(enviarCorte(entrada)).rejects.toThrow();
    expect(preparar).not.toHaveBeenCalled();
    expect(await fs.readdir(raiz)).toEqual([]);
  });
  it('sin OF, con corte viejo, sin «Soy» o en simulación no escribe ni registra', async () => {
    await expect(enviarCorte({ ...entrada, elementos: [{ letter: 'A', of: '' }] })).rejects.toThrow(/OF/);
    await expect(enviarCorte({ ...entrada, comprobarCorte: () => { throw new Error('El corte está viejo'); } })).rejects.toThrow(/viejo/);
    await expect(enviarCorte({ ...entrada, usuario: '' })).rejects.toThrow(/Soy/);
    await expect(enviarCorte({ ...entrada, settings: { productionEnabled: false } })).rejects.toThrow(/simulación/);
    expect(guardar).not.toHaveBeenCalled();
    expect(await fs.readdir(raiz)).toEqual([]);
  });
  it.each(['aprobada', 'pasada'])('un compañero envía con la OF %s; el autor de CoordinaOT no limita las acciones', async estado => {
    const coordina = { statusOf: vi.fn(async () => ({ disponible: true, ofs: { '0232568': { estado, autor: 'ana' } } })) };
    expect((await enviarCorte({ ...entrada, usuario: 'JAIME', coordina })).status).toBe(200);
    expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ enviosCorte: [expect.objectContaining({ usuario: 'JAIME' })] }));
  });
  it('avisa si el DXF salió pero falló el registro, para evitar repetirlo por error', async () => {
    guardar.mockRejectedValue(new Error('sin permiso'));
    await expect(enviarCorte(entrada)).rejects.toThrow(/ya se ha escrito.*registr/i);
  });
  it('conserva y valida la nueva plantilla de DXFs', async () => {
    const { defaultWorkflowSettings, normalizeWorkflowSettings } = await import('./workflow.js');
    const semilla = { corteLonaDxfDirectory: entrada.settings.corteLonaDxfDirectory };
    expect(normalizeWorkflowSettings({}, defaultWorkflowSettings(semilla))).toMatchObject(semilla);
    expect(() => normalizeWorkflowSettings({ corteLonaDxfDirectory: 'relativa/{YYYY}' })).toThrow(/absoluta/);
    expect(() => normalizeWorkflowSettings({ corteLonaDxfDirectory: path.join(raiz, '{OTRO}') })).toThrow(/plantilla/);
    expect(() => normalizeWorkflowSettings({ corteLonaDxfDirectory: raiz })).toThrow(/YYYY/);
  });
  it('si falla el segundo archivo, registra el que ya salió y avisa antes de repetir', async () => {
    preparar.mockResolvedValue([{ filename: 'primero.dxf', contents: Buffer.from('uno') }, { filename: 'segundo.dxf', contents: Buffer.from('dos') }]);
    const abrir = fs.open.bind(fs);
    vi.spyOn(fs, 'open').mockImplementation(async (p, ...r) => { if (String(p).endsWith('segundo.dxf')) throw new Error('carpeta caída'); return abrir(p, ...r); });
    await expect(enviarCorte(entrada)).rejects.toThrow(/se registró parte del corte.*Avisa a informática antes de repetirlo/i);
    expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ enviosCorte: [expect.objectContaining({ parcial: true, archivos: [expect.objectContaining({ filename: 'primero.dxf' })] })] }));
  });
});

it('preparar un envío a la máquina no escribe ni registra hasta ejecutar', async () => {
  await fs.mkdir(path.join(raiz, 'maquina'), { recursive: true });
  const plan = await enviarCorte({ ...entrada, destino: 'maquina', corteActual: true, confirmarMaquina: true, prepararSolo: true });
  expect(plan.status).toBe(200);
  expect(await fs.readdir(path.join(raiz, 'maquina'))).toEqual([]);
  expect(guardar).not.toHaveBeenCalled();
  await plan.ejecutar();
  expect(await fs.readFile(path.join(raiz, 'maquina/2026/DXF/AR2604784.dxf'), 'utf8')).toBe('corte nuevo');
  expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ enviosCorte: [expect.objectContaining({ destino: 'maquina', carpeta: expect.stringContaining(path.join(raiz, 'maquina/2026/DXF')) })] }));
});

it('al registrar conserva la aceptación del corte y los datos guardados tras preparar el PDF', async () => {
  const corteConfirmado = { plano: 'revisado.dwg', aceptadoSinRegenerar: { por: 'IVÁN' } };
  const actual = { ...entrada.pedido, corteNoRegenerado: true, production: { files: ['pedido.pdf'] }, enviosCorte: [{ id: 'anterior' }] };
  const plan = await enviarCorte({ ...entrada, prepararSolo: true,
    pedido: { ...entrada.pedido, corteNoRegenerado: false, corteConfirmado }, obtenerActual: async () => actual });
  await plan.ejecutar();
  expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ corteNoRegenerado: false, corteConfirmado,
    production: actual.production, enviosCorte: [actual.enviosCorte[0], expect.objectContaining({ destino: 'dxfs' })] }));
});

// AR2605535 (16/11/2026): el DXF llegó a la máquina con 0 bytes.
describe('nunca sale un corte vacío o a medias', () => {
  it('un DXF vacío no se escribe', async () => {
    preparar.mockResolvedValue([{ filename: 'AR2604784.dxf', contents: Buffer.alloc(0) }]);
    await expect(enviarCorte(entrada)).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('vacío') });
    expect(await fs.readdir(raiz).catch(() => [])).toEqual([]);
    expect(guardar).not.toHaveBeenCalled();
  });
  it('si en la carpeta queda con otro tamaño, falla y no registra el envío', async () => {
    const stat = fs.stat.bind(fs);
    vi.spyOn(fs, 'stat').mockImplementation(async (p, ...r) => p.endsWith('AR2604784.dxf') && !String(p).includes('.corte-')
      ? stat(p, ...r).then(s => ({ ...s, size: 0, isDirectory: () => s.isDirectory() })) : stat(p, ...r));
    await expect(enviarCorte(entrada)).rejects.toThrow(/0 bytes/);
    expect(guardar).not.toHaveBeenCalled();
  });
});

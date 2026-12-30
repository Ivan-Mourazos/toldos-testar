import { afterEach, beforeEach, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { crearFlujoDwg } from './flujo.ts';
import { pedidoVariasTelas } from '../domain/corteLona/fixtures/variasTelas.js';
import { generarCorteLona } from '../domain/corteLona/index.js';
import { registrarArchivosEscritos } from '../cadPaginas/cambiosManuales.ts';
import { crearCarpetaPlanos } from '../cmtPlanosCarpeta.js';

const codigo = 'AR2600096', filename = codigo + ' (plano).dxf';
const resultado = (generarCorteLona as (o: unknown, opciones: unknown) => { plano: Array<{ dxf: string } | null> })(pedidoVariasTelas(), { ofStockSacos: '0230811' });
const dxf = resultado.plano.find(p => p?.dxf)?.dxf ?? '';
let raiz: string;
beforeEach(async () => {
  await fs.mkdir('tmp', { recursive: true });
  raiz = await fs.mkdtemp(path.resolve('tmp/recuperar-toldos-'));
});
afterEach(() => fs.rm(raiz, { recursive: true, force: true }));
const prepararFlujo = (toldos = true) => crearFlujoDwg({
  editable: true, toldos, ajustes: async () => ({ productionEnabled: true, corteLonaPlanoDirectory: path.join(raiz, '{YYYY}'),
    corteBorradoresDirectory: path.join(raiz, 'borradores') }),
  leer: ruta => fs.readFile(ruta, 'utf8'),
  escribir: async ({ savedPath, contenido }) => {
    await fs.mkdir(path.dirname(savedPath), { recursive: true });
    await fs.writeFile(savedPath, contenido);
  }
});
const preparar = async (carpeta: string) => ({ avisos: [],
  ficheros: [{ filename, savedPath: path.join(carpeta, filename), contenido: Buffer.from(dxf) }] });
const regenerar = (flujo: ReturnType<typeof prepararFlujo>) => flujo.prepararRegeneracion({ orderCode: codigo, technician: 'ANA', usuario: 'ANA', preparar });

it('solo los toldos nuevos van a TOLDOS y no pisan un plano hecho por otro técnico', async () => {
  const flujo = prepararFlujo();
  expect((await regenerar(flujo)).corteConfirmado.plano).toBe(path.join(raiz, '2026', 'TOLDOS', filename));
  expect((await regenerar(prepararFlujo(false))).corteConfirmado.plano).toBe(path.join(raiz, '2026', filename));
  const ajeno = path.join(raiz, '2026', 'TOLDOS', filename);
  await fs.mkdir(path.dirname(ajeno), { recursive: true });
  await fs.writeFile(ajeno, 'Plano de otro técnico');
  await expect(regenerar(flujo)).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('puede ser de otro técnico. No se sustituirá') });
});

it('mantiene la ruta histórica y las copias de cada guardado fuera de Planos a corte', async () => {
  const antiguo = await regenerar(prepararFlujo(false));
  await antiguo.escribir();
  const flujo = prepararFlujo();
  for (let i = 0; i < 2; i++) {
    const nuevo = await flujo.prepararRegeneracion({ orderCode: codigo, technician: 'ANA', usuario: 'ANA', preparar, revisado: antiguo.corteConfirmado });
    expect(nuevo.corteConfirmado.plano).toBe(antiguo.corteConfirmado.plano);
    await nuevo.escribir();
  }
  expect((await fs.readdir(path.join(raiz, '2026', '.anteriores'))).length).toBeGreaterThanOrEqual(2);
  const lista = await crearCarpetaPlanos({ plantilla: path.join(raiz, '{YYYY}'), ahora: () => new Date('2026-12-03') }).listar();
  expect(lista.planos.map((p: { nombre: string }) => p.nombre)).toEqual([filename]);
});

it('encuentra varios candidatos y recupera solo el elegido copiando sus bytes', async () => {
  const flujo = prepararFlujo();
  const registro = await regenerar(flujo);
  await registro.escribir();
  const confirmado = { ...registro.corteConfirmado, archivosEscritos: await registrarArchivosEscritos([registro.corteConfirmado]) };
  const plantilla = path.join(raiz, '2026', codigo + '.dwg');
  const movido = path.join(raiz, '2026', codigo + ' Guardar como.dxf');
  const incompatible = path.join(raiz, '2026', codigo + ' Guardar como.dwg');
  await fs.writeFile(plantilla, 'Plantilla sin corte');
  await fs.writeFile(incompatible, dxf);
  await fs.rename(confirmado.plano, movido);
  const buscar = () => flujo.buscarCandidatos(codigo, 'ANA', confirmado, filename);
  const candidatos = await buscar();
  expect(candidatos).toMatchObject({ candidatos: expect.arrayContaining([
    expect.objectContaining({ nombre: path.basename(plantilla), valido: false }),
    expect.objectContaining({ nombre: path.basename(incompatible), valido: true, usable: false, motivo: expect.stringContaining('guárdalo como DXF') }),
    expect.objectContaining({ nombre: path.basename(movido), valido: true, usable: true, coincide: true }),
  ]), ultimaCopia: expect.objectContaining({ usable: true }) });
  const elegido = candidatos.candidatos.find(c => c.nombre === path.basename(movido))!;
  const nuevo = await flujo.usarCandidato(codigo, 'ANA', confirmado, filename, elegido.id, elegido.sha256!, 'IVÁN', async () => {});
  expect(nuevo).toMatchObject({ corteConfirmado: { huella: confirmado.huella, por: 'IVÁN', plano: confirmado.plano, archivosEscritos: [{ sha256: elegido.sha256 }] } });
  expect(await fs.readFile(movido)).toEqual(await fs.readFile(confirmado.plano));
});

it('rechaza un candidato que cambió después de la vista previa', async () => {
  const flujo = prepararFlujo();
  const { corteConfirmado } = await regenerar(flujo);
  const ruta = path.join(raiz, '2026', codigo + ' edición.dxf');
  await fs.mkdir(path.dirname(ruta), { recursive: true });
  await fs.writeFile(ruta, dxf);
  const { candidatos: [elegido] } = await flujo.buscarCandidatos(codigo, 'ANA', corteConfirmado, filename);
  await fs.appendFile(ruta, '\r\n');
  await expect(flujo.usarCandidato(codigo, 'ANA', corteConfirmado, filename, elegido.id, elegido.sha256!, 'IVÁN', async () => {}))
    .rejects.toMatchObject({ statusCode: 409 });
});

it('recupera un solo plano cuando el otro falta y conserva la huella aprobada', async () => {
  const flujo = prepararFlujo();
  const anterior = await regenerar(flujo);
  await anterior.escribir();
  const primero = anterior.corteConfirmado;
  const segundo = { filename: codigo + ' (otra tela) (plano).dxf', plano: path.join(path.dirname(primero.plano), codigo + ' (otra tela) (plano).dxf') };
  const registro = { ...primero, huella: 'aprobada', planos: [primero, segundo] };
  await fs.unlink(primero.plano);
  const { ultimaCopia } = await flujo.buscarCandidatos(codigo, 'ANA', registro, filename);
  const guardado = await flujo.usarCandidato(codigo, 'ANA', registro, filename, ultimaCopia!.id, ultimaCopia!.sha256!, 'IVÁN', async () => {});
  expect(guardado).toMatchObject({ faltanPlanos: true, corteConfirmado: { huellaAprobada: 'aprobada', planos: [primero, segundo] } });
  await expect(fs.stat(segundo.plano)).rejects.toMatchObject({ code: 'ENOENT' });
  await expect(flujo.corteDelDwg(guardado.corteConfirmado)).rejects.toMatchObject({ statusCode: 409 });
});

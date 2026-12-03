import { mkdir, open, readFile, readdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { carpetaCorte } from '../corteLonaArchivos.js';

export function carpetasPlanosToldos(plantilla: string, orderCode: string, technician: string) {
  const configurada = carpetaCorte(plantilla, { orderCode, technician });
  const yaEsToldos = path.basename(configurada).toUpperCase() === 'TOLDOS';
  const anio = yaEsToldos ? path.dirname(configurada) : configurada;
  return { anio, toldos: yaEsToldos ? configurada : path.join(anio, 'TOLDOS'), anteriores: path.join(anio, '.anteriores') };
}

export const sha256Plano = (contenido: Uint8Array | string) => createHash('sha256').update(contenido).digest('hex');

/** Lee el original para poder conservarlo o deshacer la escritura si falla el guardado. */
export async function leerPlanoAnterior(ruta: string) {
  try { return await readFile(ruta); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export async function guardarCopiaPlano(carpeta: string, filename: string, contenido: Uint8Array, fecha: string) {
  const { name, ext } = path.parse(filename);
  const sello = fecha.slice(0, 19).replace('T', ' ').replaceAll(':', '');
  await mkdir(carpeta, { recursive: true });
  for (let numero = 1; ; numero++) {
    const ruta = path.join(carpeta, name + ' ' + sello + (numero === 1 ? '' : ' -' + numero) + ext);
    const fichero = await open(ruta, 'wx').catch(error => {
      if (error.code === 'EEXIST') return null;
      throw error;
    });
    if (!fichero) continue;
    try {
      await fichero.writeFile(contenido);
      await fichero.close();
    } catch (error) {
      await fichero.close().catch(() => {});
      await rm(ruta, { force: true });
      throw error;
    }
    return;
  }
}

export async function listarPlanosDirectos(carpeta: string, coincide: (nombre: string) => boolean) {
  try {
    const entradas = await readdir(carpeta, { withFileTypes: true });
    return entradas.filter(e => e.isFile() && /\.(dwg|dxf)$/i.test(e.name) && coincide(e.name))
      .map(e => ({ nombre: e.name, carpeta, ruta: path.join(carpeta, e.name) }));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

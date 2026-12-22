import fs from 'node:fs/promises';
import path from 'node:path';
import { buildOfWorkbook } from '../../domain/reservationWorkbook.js';
import { resolveDirectoryTemplate, writeFileAtomic } from '../../workflow.js';
import type { PedidoPiscinas } from '../tipos.ts';
import { reservaPiscinas } from './reserva.ts';

export const PASO_RESERVA = 'Reserva en RPS';
const num = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });
const existe = (ruta: string) => fs.stat(ruta).then(() => true, (error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return false; throw error; });

/**
 * El paso de producción que reserva los materiales: un XLS por OF en la carpeta que importa RPS, como en toldos. Apagado
 * (ENABLE_PISCINAS_RESERVA) no toca la carpeta y lo dice. Va el último: si otro paso falla y se repite, RPS no debe
 * encontrarse la misma reserva dos veces.
 */
export function pasoReserva(pedido: Pick<PedidoPiscinas, 'orderCode' | 'elementos'>, { activa, carpeta, confirmOverwrite = false }: {
  activa: boolean; carpeta: string; confirmOverwrite?: boolean;
}) {
  return { nombre: activa ? PASO_RESERVA : 'Reserva simulada', preparar: async () => {
    if (!activa) return { status: 200, cuerpo: { ok: true, avisos: ['Reserva en simulación: no se ha escrito en RPS. Reserva los materiales a mano.'] } };
    const { ofs, aMano } = reservaPiscinas(pedido);
    const avisos = aMano.map(m => `Resérvalo a mano en RPS: ${num(m.cantidad)} ${m.unidad} de ${m.nombre}, OF ${m.of}.`);
    if (!carpeta.trim()) throw new Error('Falta la carpeta de subida de material en Configuración: no se ha reservado nada.');

    const destino = resolveDirectoryTemplate(carpeta, pedido.orderCode);
    const ficheros = await Promise.all(ofs.map(async bloque => {
      const of = bloque.of.replace(/[^a-z0-9_-]+/gi, '');
      if (!of) throw new Error('Hay una OF sin número válido.');
      return { filename: `${of}.xls`, savedPath: path.join(destino, `${of}.xls`), contenido: await buildOfWorkbook(bloque) };
    }));
    const existing: string[] = [];
    for (const f of ficheros) if (await existe(f.savedPath)) existing.push(f.filename);
    if (existing.length && !confirmOverwrite) {
      return { status: 409, cuerpo: { needsConfirmation: true, existing, error: 'La reserva ya está en la carpeta de RPS. Comprueba si se puede sustituir.' } };
    }
    return { status: 200, cuerpo: { ok: true, avisos }, ejecutar: async () => {
      for (const f of ficheros) await writeFileAtomic(f.savedPath, f.contenido);
      return { status: 200, cuerpo: { ok: true, avisos } };
    } };
  } };
}

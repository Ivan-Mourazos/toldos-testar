import type { Pendiente, PendienteBase } from './tipos.ts';

type CambioGuardado = Pick<Pendiente, 'id' | 'estado' | 'version' | 'respuesta' | 'nota' | 'cerrada'>;
type DudaWeb = Pendiente & { creada: NonNullable<Pendiente['creada']> };

export function juntarPendientes(base: PendienteBase[], guardadas: (CambioGuardado | DudaWeb)[]): Pendiente[] {
  const porId = new Map(guardadas.map(p => [p.id, p]));
  const lista = base.map((p): Pendiente => {
    const cambio = porId.get(p.id);
    porId.delete(p.id);
    const resultado: Pendiente = {
      ...p,
      estado: p.cerrada ? 'cerrada' : cambio?.estado ?? 'abierta',
      version: cambio?.version ?? 0
    };
    if (cambio?.respuesta) resultado.respuesta = cambio.respuesta;
    if (cambio?.nota) resultado.nota = cambio.nota;
    if (!p.cerrada && cambio?.cerrada) resultado.cerrada = cambio.cerrada;
    return resultado;
  });
  const nuevas = [...porId.values()].filter((p): p is DudaWeb => 'creada' in p);
  return lista.concat(nuevas.sort((a, b) => a.creada.fecha.localeCompare(b.creada.fecha)));
}

import { fabricOnlyModelNames, fullAwningModelNames } from '../domain/modelBehavior.js';
import { fichasClientesPuertas } from '../puertas/clientes.ts';

export interface ModeloConEstado {
  /** `producto:código`, el mismo que usan los pendientes. */
  id: string;
  producto: string;
  /** Vacío en los toldos: su nombre lo pone `controlLabel`. */
  nombre?: string;
  /** Todavía no está en la web. */
  enEstudio?: boolean;
}

export const idToldo = (modelo: string) => `toldos:${modelo}`;
export const idPuertas = (cliente: string) => `puertas:${cliente}`;

/** Todo lo que se puede elegir en la web, más lo que está en estudio. Un modelo nuevo de toldo o de puertas entra solo. */
export const MODELOS_CON_ESTADO: ModeloConEstado[] = [
  ...(fullAwningModelNames as string[]).map((m) => ({ id: idToldo(m), producto: 'Toldos' })),
  ...(fabricOnlyModelNames as string[]).map((m) => ({ id: idToldo(m), producto: m === 'EMBUDO' ? 'Estándar' : 'Solo tela' })),
  ...fichasClientesPuertas.map((f) => ({ id: idPuertas(f.id), producto: 'Puertas', nombre: f.nombre })),
  { id: 'cortinas:CORTINARIEL', producto: 'Cortinas', nombre: 'Lona cortina con riel' },
  { id: 'cortinas:CORTINASINRIEL', producto: 'Cortinas', nombre: 'Lona cortina sin riel' },
  { id: 'remolques:lona', producto: 'Remolques', nombre: 'Remolque' },
  { id: 'remolques:baqueton', producto: 'Remolques', nombre: 'Baquetón' },
  { id: 'remolques:ganado', producto: 'Remolques', nombre: 'Remolque de ganado' },
  { id: 'piscinas:lona-piscina', producto: 'Piscinas', nombre: 'Lona Piscina' },
  { id: 'estandar:combursa', producto: 'Estándar', nombre: 'Combursa' },
  { id: 'estandar:bolsas', producto: 'Estándar', nombre: 'Bolsas de elevación' },
  { id: 'estandar:systemdock', producto: 'Estándar', nombre: 'System Dock' },
  // Lo que vale para todos los productos que se cortan.
  { id: 'corte:maquina', producto: 'Corte', nombre: 'Máquina de corte' },
  { id: 'estudio:carpas', producto: 'En estudio', nombre: 'Carpas', enEstudio: true }
];

const ids = new Set(MODELOS_CON_ESTADO.map((m) => m.id));
export const existeModelo = (id: unknown): id is string => typeof id === 'string' && ids.has(id);

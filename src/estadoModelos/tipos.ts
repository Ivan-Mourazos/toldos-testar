// Estado de los modelos: lo que falta en cada uno y sus respuestas (docs/superpowers/specs/2026-12-30-estado-modelos-design.md).

/** `duda`: hay que contestarla. `falta`: la web todavía no lo hace. */
export type TipoPendiente = 'duda' | 'falta';
export type EstadoPendiente = 'abierta' | 'contestada' | 'aprobada' | 'cerrada';
export type AccionPendiente = 'responder' | 'aprobar' | 'devolver' | 'cerrar' | 'reabrir';

/** Lo que va en `pendientes.json`, en el repositorio. */
export interface PendienteBase {
  /** Fijo para siempre: con él se junta con lo que guarda el servidor. */
  id: string;
  /** Uno de los `id` de `modelos.ts`. */
  modelo: string;
  tipo: TipoPendiente;
  pregunta: string;
  /** Qué hace la web mientras tanto. */
  mientras?: string;
  /** Ya está aplicado en la web: se cierra sola al desplegar. */
  cerrada?: { fecha: string; como: string };
}

export interface RespuestaPendiente {
  texto: string;
  /** Quién la apuntó («Soy»). */
  por: string;
  fecha: string;
}

export interface Pendiente extends Omit<PendienteBase, 'cerrada'> {
  estado: EstadoPendiente;
  /** 0 si nadie la ha tocado en el servidor. Sube con cada cambio. */
  version: number;
  respuesta?: RespuestaPendiente;
  /** Lo que escribe Iván al volver a preguntar. */
  nota?: string;
  /** Solo en las que se apuntan desde la web. */
  creada?: { por: string; fecha: string };
  cerrada?: { fecha: string; por?: string; como?: string };
}

export interface EstadoModelos {
  pendientes: Pendiente[];
  /** El fichero del servidor está roto: se enseña lo del repositorio y no se deja guardar. */
  ilegible?: boolean;
}

/** Cuerpo de `POST /api/estado-modelos`. */
export interface NuevaDuda { modelo: string; pregunta: string; usuario: string }
/** Cuerpo de `PUT /api/estado-modelos/:id`. */
export interface CambioPendiente {
  accion: AccionPendiente;
  version: number;
  usuario: string;
  /** Obligatorio al responder. */
  texto?: string;
  nota?: string;
}

export const LARGO_MAXIMO = 1000;
/** Quien da por buenas las respuestas. «Soy» no es una contraseña: ordena el trabajo, no lo protege. */
export const REVISOR = 'IVÁN';

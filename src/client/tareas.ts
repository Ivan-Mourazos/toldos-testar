/**
 * Lo que la web está haciendo ahora mismo (generar un PDF, guardar, mandar un corte…). Iván, 30/12/2026: «no se
 * indica nada y no sabes si lo hizo o no». Va fuera de React para que cualquier función pueda avisar sin
 * pasarle nada: lo pinta NotificationCenter arriba, en el mismo sitio donde luego sale el resultado.
 */
export interface Tarea {
  id: number;
  /** Qué se está haciendo: «Generando el PDF». */
  titulo: string;
  /** Sobre qué: el pedido o el archivo. */
  detalle?: string;
  desde: number;
}

let tareas: readonly Tarea[] = [];
let siguiente = 1;
const oyentes = new Set<() => void>();

function cambiar(nuevas: readonly Tarea[]) {
  tareas = nuevas;
  for (const avisar of oyentes) avisar();
}

export const tareasEnCurso = {
  leer: () => tareas,
  suscribir(oyente: () => void) {
    oyentes.add(oyente);
    return () => { oyentes.delete(oyente); };
  },
};

/** Devuelve la función que la da por terminada; llamarla dos veces no hace nada. */
export function empezarTarea(titulo: string, detalle?: string): () => void {
  const id = siguiente++;
  cambiar([...tareas, { id, titulo, detalle: detalle?.trim() || undefined, desde: Date.now() }]);
  return () => { if (tareas.some(t => t.id === id)) cambiar(tareas.filter(t => t.id !== id)); };
}

/** Enseña la tarea mientras dura `accion`, salga bien o mal. Las preguntas al usuario van fuera. */
export async function conTarea<T>(titulo: string, detalle: string | undefined, accion: () => Promise<T>): Promise<T> {
  const terminar = empezarTarea(titulo, detalle);
  try { return await accion(); }
  finally { terminar(); }
}

/**
 * Recuerda los últimos resultados de una tarea cara. La clave tiene que salir del contenido (una huella de lo que
 * entra), nunca de un nombre o una fecha: así un dato cambiado es siempre otra clave y no hay nada que caducar.
 * Dos peticiones iguales a la vez comparten la misma tarea, y un fallo no se recuerda.
 * @template T
 * @param {number} maximo
 * @returns {(clave: string, hacer: () => Promise<T>) => Promise<T>}
 */
export function recordarResultados(maximo) {
  /** @type {Map<string, Promise<T>>} */
  const guardados = new Map();
  return (clave, hacer) => {
    const anterior = guardados.get(clave);
    if (anterior) {
      // Al final: el que se usa es el último en salir.
      guardados.delete(clave);
      guardados.set(clave, anterior);
      return anterior;
    }
    const tarea = Promise.resolve().then(hacer);
    guardados.set(clave, tarea);
    tarea.catch(() => { if (guardados.get(clave) === tarea) guardados.delete(clave); });
    while (guardados.size > maximo) guardados.delete(guardados.keys().next().value ?? '');
    return tarea;
  };
}

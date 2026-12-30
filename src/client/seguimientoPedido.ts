// Saber si alguien ha tocado el pedido desde que se cargó (Iván, 30/12/2026: entrar en un pedido desde CoordinaOT, o elegir
// un modelo, y salir sin cambiar nada lo dejaba «a medias»). Lo que se rellena solo tras cargar (RPS, fichas, valores por
// defecto) no cuenta: la referencia se toma en el primer gesto de la persona, justo antes de que cambie algo.
export interface SeguimientoPedido {
  /** El contenido que hay ahora en pantalla; se llama tras cada pintado. */
  alPintar: (contenido: unknown) => void;
  /** Se acaba de cargar un pedido o de elegir un modelo: hasta que alguien lo toque, está sin tocar. */
  alCargar: () => void;
  /** Un gesto de la persona en el editor. Tocar sin cambiar nada sigue siendo «sin tocar». */
  alInteractuar: () => void;
  /** Lo que hay es trabajo de alguien, aunque no se toque más (lo recuperado del navegador o con «Deshacer»). */
  marcarTocado: () => void;
  sinTocar: () => boolean;
  /** true hasta el primer gesto. No compara nada: vale para mirarlo en cada cambio. */
  recienCargado: () => boolean;
}

export function crearSeguimiento(): SeguimientoPedido {
  let contenido: unknown = null;
  let recienCargado = false;
  let referencia: string | null = null;
  return {
    alPintar: (actual) => { contenido = actual; },
    alCargar: () => { recienCargado = true; referencia = null; },
    alInteractuar: () => {
      if (!recienCargado) return;
      recienCargado = false;
      referencia = JSON.stringify(contenido);
    },
    marcarTocado: () => { recienCargado = false; referencia = null; },
    sinTocar: () => recienCargado || (referencia !== null && referencia === JSON.stringify(contenido)),
    recienCargado: () => recienCargado,
  };
}

/** Lo que App necesita de cada pantalla de pedido para limpiarla desde la portada. */
export interface ControlPedido {
  hayDatos: () => boolean;
  /** Nadie ha cambiado nada desde que se cargó, o lo que hay es lo último guardado. */
  sinTocar: () => boolean;
  alInteractuar: () => void;
  /** Vacía la pantalla sin preguntar y devuelve cómo dejarla como estaba. */
  limpiar: () => () => void;
}

/** «1 pendiente», «3 pendientes» o «nada pendiente»: lo que falta en el resumen de una puerta. */
export const textoPendientes = (n: number) => n === 0 ? 'nada pendiente' : `${n} ${n === 1 ? 'pendiente' : 'pendientes'}`;

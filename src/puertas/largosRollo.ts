import type { CortePuertas, PedidoPuertas } from './tipos.ts';

// Largo que trae el rollo de cada lona (Iván, 22/12/2026, AR2605997: 104 m de corte y rollos de 30 m). Es opcional:
// sin poner nada, el corte no tiene límite. En metros, por material y ancho de rollo.

export const LARGO_ROLLO_MAXIMO_M = 500;
export type LargosRollo = NonNullable<PedidoPuertas['largosRollo']>;

export const claveRollo = (material: string, anchoRolloMm: number) => `${material.trim().toUpperCase()}|${Math.round(anchoRolloMm)}`;

const metrosValidos = (m: unknown): m is number => typeof m === 'number' && Number.isFinite(m) && m > 0 && m <= LARGO_ROLLO_MAXIMO_M;

export const largosRolloValidos = (x: unknown): x is LargosRollo => Boolean(x) && typeof x === 'object' && !Array.isArray(x)
  && Object.keys(x as object).length <= 50 && Object.entries(x as object).every(([clave, m]) => clave.length <= 250 && metrosValidos(m));

/** El límite de esa lona en mm, o `undefined` si no tiene. */
export function largoRolloMm(largos: PedidoPuertas['largosRollo'], material: string, anchoRolloMm: number): number | undefined {
  const m = largos?.[claveRollo(material, anchoRolloMm)];
  return metrosValidos(m) ? m * 1000 : undefined;
}

/** Pone o quita (con `null`) el largo de una lona. Sin ninguno devuelve `undefined`, como un pedido de siempre. */
export function ponerLargoRollo(largos: PedidoPuertas['largosRollo'], clave: string, metros: number | null): PedidoPuertas['largosRollo'] {
  const resto = Object.fromEntries(Object.entries(largos ?? {}).filter(([k]) => k !== clave));
  if (metrosValidos(metros)) resto[clave] = metros;
  return Object.keys(resto).length ? resto : undefined;
}

/** Las lonas a las que se les puede poner el largo del rollo, una vez cada una. Los sacos y cristales de muestra y las
 * tandas de System Dock no: se dibujan una vez y no enseñan los metros seguidos. */
export function lonasConLargo(cortes: CortePuertas[]): Array<{ clave: string; material: string; anchoRollo: number }> {
  const lonas = new Map<string, { clave: string; material: string; anchoRollo: number }>();
  for (const { material, anchoRollo, opcion, largoConsumo, colocadas } of cortes) {
    if (opcion !== 'principal' || largoConsumo !== undefined) continue;
    if (!colocadas.some(({ pieza }) => pieza.clase !== 'saco' && pieza.clase !== 'cristal')) continue;
    const clave = claveRollo(material, anchoRollo);
    if (!lonas.has(clave)) lonas.set(clave, { clave, material, anchoRollo });
  }
  return [...lonas.values()];
}

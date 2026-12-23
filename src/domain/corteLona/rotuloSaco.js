import { anchoArial } from './texto.js';

/**
 * Rótulo de un saco de stock: OF de stock, SACO, medida y STOCK (como AR2602119), con aire hasta el contorno y entre
 * renglones (Iván, 23/12/2026). Tumbado va en dos renglones de dos: con cuatro apilados, o tocaban las líneas o la
 * letra quedaba ilegible. De pie, los cuatro uno debajo de otro.
 */
export function rotuloSaco({ x, y, ancho, hueco }, of, medida) {
  const valores = [of, 'SACO', medida, 'STOCK'], columnas = ancho >= 1.8 * hueco ? 2 : 1, filas = valores.length / columnas;
  const paso = columnas === 2 ? 1.9 : 1.6;
  const h = Math.min(150, Math.min(ancho, hueco) / (columnas === 2 ? 4 : 8), hueco * .74 / ((filas - 1) * paso + 1),
    ...valores.map(v => ancho / columnas * .78 / anchoArial(v, 1)));
  return valores.map((valor, i) => ({ capa: 'texto', x: x + ancho * (i % columnas + .5) / columnas,
    y: y + hueco / 2 + ((filas - 1) / 2 - Math.floor(i / columnas)) * h * paso, h, valor, centrado: true }));
}

import type { FichaPiscina, FormaPiscina } from './tipos.ts';

// Pedidos reales de 2026 para las pruebas. Medidas de la lona hecha, leídas de su DWG.

const ficha = (forma: FormaPiscina, cambios: Partial<FichaPiscina> = {}): FichaPiscina => ({
  of: '', lona: { codigo: '', nombre: 'RECOVER AZUL/NEGRO', rollo: 250 }, medidasSon: 'hecha', aumento: 25, forma, ladoCasa: null,
  amarre: { tipo: 'mordaza', rosca: 'M8', inox: false, largoCinta: 60, distancia: 70, esquinas: 'carraca', porLado: [],
    cintasTensado: 1, carracas35: { cantidad: 0, largo: 0 }, reutilizaAnclajes: false },
  rejilla: null, refuerzo: 0, reparto: null, notas: '', ...cambios,
});
const rectangulo = (largo: number, ancho: number, cambios?: Partial<FichaPiscina>) => ficha({ tipo: 'rectangulo', largo, ancho }, cambios);

export const AR2605269 = rectangulo(867, 467, { refuerzo: 35 });
export const AR2603912 = rectangulo(957, 457);
export const AR2604000 = rectangulo(1050, 550);
export const AR2604665 = rectangulo(898, 459);
export const AR2605434 = rectangulo(1288, 726);

/** Hexágono. */
export const AR2605710 = ficha({ tipo: 'poligono', lados: [497.64, 481.79, 469.1, 511.98, 681.32, 677.8],
  diagonales: [{ desde: 0, hasta: 2, medida: 718.21 }, { desde: 0, hasta: 3, medida: 1167.91 }, { desde: 0, hasta: 4, medida: 1286.01 }] });

/** Escalonado, con A en la esquina que entra hacia dentro. */
export const AR2605207 = ficha({ tipo: 'poligono', lados: [274, 945, 452, 1066.5, 178, 121.5],
  diagonales: [{ desde: 0, hasta: 2, medida: 983.92 }, { desde: 0, hasta: 3, medida: 961.62 }, { desde: 0, hasta: 4, medida: 215.51 }] });

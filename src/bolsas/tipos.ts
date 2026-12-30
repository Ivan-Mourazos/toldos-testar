import type { EntidadesPuertas } from '../puertas/tipos.ts';

/** Reforzado: el de EROM y Acciona. Las BR2 y BR4 no distinguen patrón. */
export type Patron = 'normal' | 'reforzado';
/** Medidas del artículo, en cm. */
export type Referencia =
  | { modelo: 'BR2' | 'BR4'; largo: number; ancho: number; alto: number }
  | { modelo: 'CAC' | 'BN'; diametro: number; alto: number };

export interface PiezaBolsa {
  clave: 'cuerpo' | 'funda' | 'banda' | 'frente' | 'fondo' | 'fondo-interior' | 'cordura';
  tela: 'pvc' | 'cordura';
  forma: 'cruz' | 'rectangulo' | 'disco' | 'curva';
  /** Caja de la pieza, en mm, con el origen en su esquina inferior izquierda. */
  w: number;
  h: number;
  entidades: EntidadesPuertas;
}
/** Lo que no sale de la máquina de corte, en cm, tal como se escribe en la hoja. */
export interface Herrajes {
  tablero: string;
  aro?: string;
  anillas?: number;
  /** Bolsillo transparente de las reforzadas. */
  bolsillo?: string;
  cintas: { cantidad: number; medida: number | null; tramos?: [number, number, number] }[];
}
export interface Bolsa { piezas: PiezaBolsa[]; herrajes: Herrajes; avisos: string[] }

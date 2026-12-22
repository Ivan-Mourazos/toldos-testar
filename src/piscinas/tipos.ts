// Lona piscina (docs/superpowers/specs/2026-12-21-lona-piscina-design.md). Todas las medidas en cm.

export type Punto = [number, number];

export interface LonaPiscina {
  /** Artículo de RPS; vacío mientras no se elige. */
  codigo: string;
  nombre: string;
  /** Ancho del rollo. */
  rollo: number;
}

/** Medida entre dos esquinas que no son vecinas, por su número (A = 0, B = 1…). */
export interface Diagonal { desde: number; hasta: number; medida: number }

export type FormaPiscina =
  | { tipo: 'rectangulo'; largo: number; ancho: number }
  /** Lados AB, BC… y el último, que vuelve a A. Hacen falta las diagonales desde A; las demás se comprueban. */
  | { tipo: 'poligono'; lados: number[]; diagonales: Diagonal[] };

/** Dónde va cada mordaza de un lado, en cm desde una de sus esquinas de la lona hecha (en AB, inicio = A y fin = B). */
export interface MordazasAMedida { desde: 'inicio' | 'fin'; medidas: number[] }

export interface AmarreMordaza {
  tipo: 'mordaza';
  rosca: 'M8' | 'M10';
  inox: boolean;
  largoCinta: number;
  distancia: number;
  esquinas: 'carraca' | 'mordaza';
  /** Intermedias escritas a mano en cada lado; null o sin valor = las calculadas. */
  porLado: (number | null)[];
  /** Con anclajes ya puestos: las medidas de cada lado, como en la hoja. Un lado a null o sin medidas se reparte por igual. */
  aMedida?: (MordazasAMedida | null)[];
  cintasTensado: number;
  carracas35: { cantidad: number; largo: number };
  reutilizaAnclajes: boolean;
}
export interface AmarreGoma { tipo: 'goma'; distancia: number; diametro: number; metros: number; ganchos: number }

export interface RejillaPiscina {
  ancho: number;
  largo: number;
  /** Lado al que va paralela (AB = 0) y distancia a ese lado. */
  lado: number;
  distancia: number;
  material: 'PANPISCINA' | 'SEDOCRAZ15P300' | 'cliente';
}

export interface FichaPiscina {
  of: string;
  lona: LonaPiscina;
  medidasSon: 'hueco' | 'hecha';
  /** Por lado; solo cuenta con medidas del hueco. */
  aumento: number;
  forma: FormaPiscina;
  ladoCasa: number | null;
  amarre: AmarreMordaza | AmarreGoma;
  rejilla: RejillaPiscina | null;
  refuerzo: 0 | 35 | 40;
  /** Reparto de paños elegido; null = el propuesto. */
  reparto: string | null;
  notas: string;
  /** Cantidades de la reserva corregidas a mano, por artículo de RPS. Sin la clave vale la calculada. */
  materialesAMano?: Record<string, number>;
}

export interface PedidoPiscinas {
  schemaVersion: 1;
  kind: 'piscinas';
  orderCode: string;
  elementos: { id: string; input: FichaPiscina }[];
}

export interface AvisoPiscina { codigo: string; nivel: 'error' | 'aviso'; texto: string }

/** Un paño: su contorno sobre la lona y dónde se corta en el rollo (x a lo largo, y a lo ancho). */
export interface PanoPiscina { nombre: string; enLona: Punto[]; enRollo: Punto[] }

export interface RepartoPanos {
  id: 'corto' | 'largo' | 'lado' | 'libre';
  nombre: string;
  /** Dirección de los paños sobre la lona, en grados. */
  angulo: number;
  panos: PanoPiscina[];
  /** Largo de rollo gastado. */
  largoRollo: number;
}

export interface CalculoPiscina {
  /** Contorno del vaso; null con «lona hecha». */
  hueco: Punto[] | null;
  hecha: Punto[];
  corte: Punto[];
  refuerzo: Punto[] | null;
  /** Largos de los lados de la lona hecha. */
  lados: number[];
  perimetro: number;
  /** Vacíos con goma. */
  esquinas: Punto[];
  /** Intermedias de cada lado, en orden desde su primera esquina. */
  intermedias: Punto[][];
  repartos: RepartoPanos[];
  /** El elegido o, si no hay, el propuesto. null si no se pudo calcular. */
  reparto: RepartoPanos | null;
  avisos: AvisoPiscina[];
}

export interface MaterialPiscina { codigo: string; nombre: string; cantidad: number; unidad: 'm' | 'ud' }

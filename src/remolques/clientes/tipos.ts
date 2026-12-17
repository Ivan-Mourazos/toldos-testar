import type { RepartoLados } from "../calc/ollaos.ts";
import type { ClienteBaqueton, Recogida, TipoPerfil } from "../calc/params.ts";
import type { TipoPlanteamiento } from "../store/types.ts";

// Fichas de cliente de remolques (fase 3, diseño 01/10/2026): lo habitual de cada cliente real,
// con uno o varios códigos de RPS. Salvo el nombre y los códigos, todo es opcional: lo que no se
// rellena no se toca al aplicar la ficha.

/** Los siete extras del baquetón y sus observaciones, como estaban en Parámetros. */
export type ExtrasBaqueton = Omit<ClienteBaqueton, "nombre">;

export interface PerfilFicha {
  tipoPerfil: TipoPerfil;
  aguas?: number;
  radioCumbrera?: number;
  radioHombro?: number;
  radioEsquina?: number;
  chaflan?: number;
  radioChaflanAbajo?: number;
  radioChaflanArriba?: number;
}

export interface VentanaFicha {
  lleva: boolean;
  ancho?: number;
  alto?: number;
}

/**
 * Una medida habitual: el largo × ancho del remolque (lo que se teclea) y las posiciones de los
 * ollaos medidas sobre la lona hecha: laterales de atrás a delante; cabezas de izquierda a derecha.
 * Se usan tal cual si coincide su lona hecha; las demás se proponen adaptadas por lado.
 */
export interface MedidaHabitual {
  tipo: TipoPlanteamiento;
  largo: number;
  ancho: number;
  /** Medidas hechas sobre las que se tomaron estos ollaos. */
  hecha?: { largo: number; ancho: number; anchoAtras?: number };
  /** Sin referencia acreditada: no se aplica la referencia general ni se inventan posiciones. */
  hechaDudosa?: string;
  ollaos: RepartoLados;
}

export interface FichaCliente {
  id: string;
  /** La versión de esta ficha (sube cada vez que se guarda): 409 si otro puesto la guardó antes. */
  version?: number;
  /** El nombre que se ve. */
  nombre: string;
  /** Códigos de cliente de RPS; un código solo puede estar en una ficha. */
  codigosRps: string[];
  /** Se guarda y se ve; no se aplica (el tipo de cada elemento lo da su línea de RPS). */
  trabajo?: TipoPlanteamiento;
  perfil?: PerfilFicha;
  recogeDelante?: string;
  recogeAtras?: string;
  /** La recogida que solo usa este cliente (p. ej. los puentes de Hijos de Pedro López). */
  recogidaPropia?: Recogida;
  bastillaEnfundar?: boolean;
  ventana?: VentanaFicha;
  rotulacion?: boolean;
  /** La bobina, con el mismo texto que el campo «Material» del formulario. */
  material?: string;
  /** Goma perimetral (17/12/2026): código de RPS o "SIN". Solo qué goma, nunca los metros. */
  goma?: string;
  /** Cuántos cm es más ancho el remolque detrás: pone el ancho de detrás («Detrás distinto»). */
  sesgoDetras?: number;
  /** Demasía actual de sus lonas altas; vacío = la general. Se copia al importar el pedido. */
  demasiaLonaHecha?: number;
  /** Cremallera del 9: sale como observación en las lonas. */
  cremallera?: boolean;
  /** Caballos Cal: pieza de refuerzo en la diagonal MFD; opcional por pedido. */
  refuerzoMfdCal?: boolean;
  /** Sus ollaos van siempre repartidos (su plantilla dice «OLLAOS REPARTIDOS»), salvo una medida habitual exacta. */
  ollaosRepartidos?: boolean;
  /** Su pedido da el alto sin las aguas (p. ej. «Arquillo p.8»): al poner las aguas se suman al alto. */
  altoSinAguas?: boolean;
  /** Su alto con barra son las aguas, no delante/detrás: «113/124» = 124 de alto con 11 de aguas (Ayala). */
  altoBarraAguas?: boolean;
  extrasBaqueton?: ExtrasBaqueton;
  /** Observaciones fijas, una por línea: salen siempre en sus planteamientos. */
  observaciones?: string[];
  medidas?: MedidaHabitual[];
}

/** Todas las fichas, cada una con su versión. */
export interface SnapshotFichas {
  fichas: FichaCliente[];
  /** El servidor avisa si el fichero de fichas está roto. */
  ilegible?: boolean;
}

/** Qué campos de un elemento puso la ficha (marca «del cliente»); cada uno se quita al cambiarlo. */
export interface MarcaDelCliente {
  ficha: string;
  campos: string[];
}

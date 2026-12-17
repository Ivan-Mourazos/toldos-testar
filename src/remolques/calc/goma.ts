import type { BaquetonInput } from "./baqueton.ts";
import type { GanadoInput } from "./ganado.ts";
import type { LonaInput } from "./lona.ts";

// Goma perimetral (Iván, 17/12/2026): el cordón elástico que pasa por los ollaos del borde y baja a
// los ganchos del cajón. Metros = perímetro del borde de abajo + 1 m, al medio metro de arriba.
// Diseño: docs/superpowers/specs/2026-12-17-remolques-goma-perimetral-design.md

/** La goma elegida en un elemento. Ausente en la entrada: pedido de antes del 17/12/2026. */
export interface GomaElegida {
  /** Código de RPS, `SIN_GOMA` para «Sin goma» o "" mientras no se elige. */
  codigo: string;
  /** Metros escritos a mano; ausente, los calculados. */
  metrosManual?: number;
}

/** Una goma de la lista (RPS o copia de reserva). */
export interface Goma {
  codigo: string;
  /** En mayúsculas, como en RPS: «BLANCO», «NEGRO»… */
  color: string;
  /** En mm. */
  grosor: number;
}

export const SIN_GOMA = "SIN";

/** Lo que añade el taller al perímetro, en cm. */
export const SOBRANTE_GOMA = 100;

type Entrada = LonaInput | BaquetonInput | GanadoInput;

const DESCRIPCION_GOMA = /^GOMA ELASTICA\s*:\s*([A-ZÁÉÍÓÚÑ]+)\s*:\s*(\d+)\s*MM\s*$/;

/** Cordón redondo en metros: «GOMA ELASTICA :COLOR :NMM». Fuera las planas, la cortada con nudo y las de unidades. */
export function esGomaPerimetral(descripcion: string, unidad: string): boolean {
  return unidad.trim().toUpperCase() === "METROS" && DESCRIPCION_GOMA.test(descripcion.trim().toUpperCase());
}

/** Color y grosor de un artículo de goma de RPS; null si la descripción no es la de un cordón. */
export function gomaDesdeArticulo(codigo: string, descripcion: string): Goma | null {
  const m = descripcion.trim().toUpperCase().match(DESCRIPCION_GOMA);
  return m ? { codigo: codigo.trim(), color: m[1], grosor: Number(m[2]) } : null;
}

/** «Blanco · 6 mm», para el desplegable. */
export function nombreGoma(goma: Goma): string {
  return `${goma.color.charAt(0)}${goma.color.slice(1).toLowerCase()} · ${goma.grosor.toLocaleString("es-ES")} mm`;
}

/** Las de RPS el 17/12/2026 (consulta de solo lectura), por si RPS no responde. */
export const GOMAS_SEED: Goma[] = [
  { codigo: "GOMAELAMAR8MM", color: "AMARILLO", grosor: 8 },
  { codigo: "GOMAELBLAN5MM", color: "BLANCO", grosor: 5 },
  { codigo: "GOMAELBLAN6MM", color: "BLANCO", grosor: 6 },
  { codigo: "GOMAELBLAN7MM", color: "BLANCO", grosor: 7 },
  { codigo: "GOMAELBLAN8MM", color: "BLANCO", grosor: 8 },
  { codigo: "GOMAELBLAN9MM", color: "BLANCO", grosor: 9 },
  { codigo: "GOMAELKAKI6MM", color: "KAKI", grosor: 6 },
  { codigo: "GOMAELNEGRO6MM", color: "NEGRO", grosor: 6 },
  { codigo: "GOMAELNEGR8MM", color: "NEGRO", grosor: 8 },
  { codigo: "GOMAELNEGR10MM", color: "NEGRO", grosor: 10 },
];

/** Ordenadas por color y grosor, como en la copia de reserva. */
export function ordenarGomas(gomas: Goma[]): Goma[] {
  return [...gomas].sort((a, b) => a.color.localeCompare(b.color, "es") || a.grosor - b.grosor);
}

const positivo = (n: number | undefined | null): n is number => Number.isFinite(n) && Number(n) > 0;

/** Perímetro del borde de abajo, en cm; null si faltan medidas o no se calcula (Cal por medidas). */
export function perimetroGoma(input: Entrada): number | null {
  if (!positivo(input.largo) || !positivo(input.ancho)) return null;
  if ("ganado" in input) return input.ganado === "CAL_MEDIDAS" ? null : 2 * (input.largo + input.ancho);
  if ("baqueton" in input) return 2 * (input.largo + input.ancho);
  const anchoAtras = positivo(input.anchoAtras) ? input.anchoAtras : input.ancho;
  return 2 * input.largo + input.ancho + anchoAtras;
}

/** Al medio metro de arriba: 13,38 → 13,5; 13,5 → 13,5. */
export function redondearMedioMetro(metros: number): number {
  return Math.ceil(metros * 2 - 1e-9) / 2;
}

/** Perímetro + 1 m, en metros y redondeado; null si no hay perímetro. */
export function metrosGomaCalculados(input: Entrada): number | null {
  const perimetro = perimetroGoma(input);
  return perimetro == null ? null : redondearMedioMetro((perimetro + SOBRANTE_GOMA) / 100);
}

/** Metros por remolque que se mandan: los escritos a mano o los calculados. Null sin goma o sin elegir. */
export function metrosGoma(input: Entrada): number | null {
  const goma = input.goma;
  if (!goma || !goma.codigo || goma.codigo === SIN_GOMA) return null;
  return positivo(goma.metrosManual) ? goma.metrosManual : metrosGomaCalculados(input);
}

const fmt = (n: number) => n.toLocaleString("es-ES");

/** Lo que dice la hoja de taller en «GOMA»; null en los pedidos de antes (no sale la fila). */
export function textoGomaHoja(input: Entrada, gomas: Goma[]): string | null {
  const goma = input.goma;
  if (!goma) return null;
  if (goma.codigo === SIN_GOMA) return "SIN GOMA";
  if (!goma.codigo) return "—";
  const elegida = gomas.find((g) => g.codigo === goma.codigo);
  const nombre = elegida ? `${elegida.color} ${fmt(elegida.grosor)} MM` : goma.codigo;
  const metros = metrosGoma(input);
  if (metros == null) return `${nombre} · —`;
  const cantidad = positivo(input.cantidad) ? input.cantidad : 1;
  return cantidad > 1
    ? `${nombre} · ${fmt(metros)} M POR REMOLQUE · ${fmt(metros * cantidad)} M EN TOTAL`
    : `${nombre} · ${fmt(metros)} M`;
}

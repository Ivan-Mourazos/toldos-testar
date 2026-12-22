// Aritmética pura de calendario en hora local (ISO yyyy-mm-dd).
// Nunca se usa `new Date(iso)` a secas porque interpreta la cadena como UTC y puede desplazar el día.

export const DIAS_SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;

export const DIAS_SEMANA_LARGOS = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
  'domingo',
] as const;

export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

export const MESES_CORTOS = MESES.map((m) => m.slice(0, 3)) as readonly string[];

const PATRON_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MARGEN_VENTANA = 8;
const HUECO_POPOVER = 4;

export interface CeldaCalendario {
  iso: string;
  delMes: boolean;
}

export interface CajaAnclaje {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
}

export interface PosicionPopover {
  left: number;
  top?: number;
  bottom?: number;
  haciaArriba: boolean;
}

function partes(isoDia: string): { a: number; m: number; d: number } {
  const [a, m, d] = isoDia.split('-').map(Number);
  return { a, m, d };
}

export function iso(a: number, m: number, d: number): string {
  return `${String(a).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function diasDelMes(a: number, m: number): number {
  return new Date(a, m, 0).getDate();
}

export function esIsoValida(isoDia: string): boolean {
  const m = PATRON_ISO.exec(isoDia);
  if (!m) return false;
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  if (ano < 1000 || mes < 1 || mes > 12) return false;
  return dia >= 1 && dia <= diasDelMes(ano, mes);
}

export function hoyIso(ahora = new Date()): string {
  return iso(ahora.getFullYear(), ahora.getMonth() + 1, ahora.getDate());
}

export function anoDe(isoDia: string): number {
  return partes(isoDia).a;
}

export function mesDe(isoDia: string): number {
  return partes(isoDia).m;
}

export function diaDe(isoDia: string): number {
  return partes(isoDia).d;
}

export function primeroDe(a: number, m: number): string {
  return iso(a, m, 1);
}

export function primerDiaDelMes(isoDia: string): string {
  const { a, m } = partes(isoDia);
  return iso(a, m, 1);
}

export function sumarDias(isoDia: string, n: number): string {
  const { a, m, d } = partes(isoDia);
  const fecha = new Date(a, m - 1, d + n);
  return iso(fecha.getFullYear(), fecha.getMonth() + 1, fecha.getDate());
}

/** Mueve `n` meses acotando el día al último del mes destino (31 ene + 1 mes → 28/29 feb). */
export function sumarMeses(isoDia: string, n: number): string {
  const { a, m, d } = partes(isoDia);
  const total = a * 12 + (m - 1) + n;
  const aNuevo = Math.floor(total / 12);
  const mNuevo = (((total % 12) + 12) % 12) + 1;
  return iso(aNuevo, mNuevo, Math.min(d, diasDelMes(aNuevo, mNuevo)));
}

/** Día de la semana con lunes = 0 y domingo = 6. */
export function diaSemanaLunes(isoDia: string): number {
  const { a, m, d } = partes(isoDia);
  return (new Date(a, m - 1, d).getDay() + 6) % 7;
}

export function inicioSemana(isoDia: string): string {
  return sumarDias(isoDia, -diaSemanaLunes(isoDia));
}

export function finSemana(isoDia: string): string {
  return sumarDias(isoDia, 6 - diaSemanaLunes(isoDia));
}

/** Siempre 6 filas de lunes a domingo para que el desplegable no cambie de alto al pasar de mes. */
export function semanasDelMes(isoDia: string): CeldaCalendario[][] {
  const primero = primerDiaDelMes(isoDia);
  const mesActual = mesDe(primero);
  const arranque = inicioSemana(primero);

  const semanas: CeldaCalendario[][] = [];
  for (let s = 0; s < 6; s++) {
    const fila: CeldaCalendario[] = [];
    for (let d = 0; d < 7; d++) {
      const dia = sumarDias(arranque, s * 7 + d);
      fila.push({ iso: dia, delMes: mesDe(dia) === mesActual });
    }
    semanas.push(fila);
  }
  return semanas;
}

/** «Diciembre de 2026», para la cabecera del calendario. */
export function nombreMes(isoDia: string): string {
  const { a, m } = partes(isoDia);
  const nombre = MESES[m - 1];
  return `${nombre[0].toUpperCase()}${nombre.slice(1)} de ${a}`;
}

/** Convierte ISO a dd/mm/aaaa para mostrar en la casilla de texto. */
export function formatearFechaMostrar(isoDia: string): string {
  if (!esIsoValida(isoDia)) return '';
  const { a, m, d } = partes(isoDia);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${String(a).padStart(4, '0')}`;
}

/** Nombre accesible completo de cada casilla del calendario («martes, 22 de diciembre de 2026»). */
export function etiquetaAccesibleDia(isoDia: string): string {
  const { a, m, d } = partes(isoDia);
  const diaSemana = DIAS_SEMANA_LARGOS[diaSemanaLunes(isoDia)];
  return `${diaSemana}, ${d} de ${MESES[m - 1]} de ${a}`;
}

function construirSiValida(a: number, m: number, d: number): string | null {
  if (a < 1000 || a > 9999 || m < 1 || m > 12) return null;
  if (d < 1 || d > diasDelMes(a, m)) return null;
  return iso(a, m, d);
}

/**
 * Lee una fecha escrita a mano y devuelve ISO `yyyy-mm-dd`, `''` si está vacía o `null` si es inválida.
 * Acepta `22/12/2026`, `22-12-26`, `221226`, `22122026`, `22/12` (año actual) y también ISO pegado `2026-12-22`.
 */
export function leerFechaEscrita(texto: string, referenciaIso = hoyIso()): string | null {
  const limpio = texto.trim();
  if (!limpio) return '';

  const soloDigitos = /^\d+$/.test(limpio);
  if (soloDigitos) {
    if (limpio.length === 6) {
      const d = Number(limpio.slice(0, 2));
      const m = Number(limpio.slice(2, 4));
      const a = 2000 + Number(limpio.slice(4, 6));
      return construirSiValida(a, m, d);
    }
    if (limpio.length === 8) {
      const d = Number(limpio.slice(0, 2));
      const m = Number(limpio.slice(2, 4));
      const a = Number(limpio.slice(4, 8));
      return construirSiValida(a, m, d);
    }
    return null;
  }

  const isoPegado = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(limpio);
  if (isoPegado) {
    return construirSiValida(Number(isoPegado[1]), Number(isoPegado[2]), Number(isoPegado[3]));
  }

  const conSeparador = /^(\d{1,2})[-/.\s](\d{1,2})(?:[-/.\s](\d{2}|\d{4}))?$/.exec(limpio);
  if (!conSeparador) return null;

  const d = Number(conSeparador[1]);
  const m = Number(conSeparador[2]);
  const anoTexto = conSeparador[3];
  const a = anoTexto === undefined
    ? anoDe(referenciaIso)
    : anoTexto.length === 2
      ? 2000 + Number(anoTexto)
      : Number(anoTexto);

  return construirSiValida(a, m, d);
}

/** Movimiento de teclado dentro de la rejilla de días. */
export function moverDiaPorTecla(isoActual: string, tecla: string): string | null {
  switch (tecla) {
    case 'ArrowLeft': return sumarDias(isoActual, -1);
    case 'ArrowRight': return sumarDias(isoActual, 1);
    case 'ArrowUp': return sumarDias(isoActual, -7);
    case 'ArrowDown': return sumarDias(isoActual, 7);
    case 'PageUp': return sumarMeses(isoActual, -1);
    case 'PageDown': return sumarMeses(isoActual, 1);
    case 'Home': return inicioSemana(isoActual);
    case 'End': return finSemana(isoActual);
    default: return null;
  }
}

/** Calcula coordenadas fijas del popover respecto al control: abre hacia arriba si abajo no cabe. */
export function calcularPosicionPopover(
  rect: CajaAnclaje,
  ventana: { ancho: number; alto: number },
  dimensiones: { ancho: number; alto: number },
): PosicionPopover {
  const topeIzquierda = Math.max(MARGEN_VENTANA, ventana.ancho - dimensiones.ancho - MARGEN_VENTANA);
  const left = Math.min(Math.max(MARGEN_VENTANA, rect.left), topeIzquierda);

  const espacioAbajo = ventana.alto - rect.bottom - HUECO_POPOVER - MARGEN_VENTANA;
  const espacioArriba = rect.top - HUECO_POPOVER - MARGEN_VENTANA;
  const cabeAbajo = espacioAbajo >= dimensiones.alto;
  const haciaArriba = !cabeAbajo && espacioArriba > espacioAbajo;

  if (haciaArriba) {
    return {
      left,
      bottom: Math.max(MARGEN_VENTANA, ventana.alto - rect.top + HUECO_POPOVER),
      haciaArriba: true,
    };
  }
  return {
    left,
    top: Math.max(MARGEN_VENTANA, rect.bottom + HUECO_POPOVER),
    haciaArriba: false,
  };
}

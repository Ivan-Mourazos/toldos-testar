import type { LonaPiscinaDisponible } from './flujo/tipos.ts';

/** Las que hay en los pedidos de 2024-2026 (docs/modelos/piscinas-casos.md), para cuando RPS no responde. */
export const LONAS_SEMILLA: LonaPiscinaDisponible[] = [
  { codigo: 'COVEVECRP300', nombre: 'BICOLOR VERDE/CREMA', rollo: 300 },
  { codigo: 'COVERVECRP250', nombre: 'COVER VERDE/CREMA', rollo: 250 },
  { codigo: 'NS86PAZ/NEP250', nombre: 'NS86 AZUL/NEGRO', rollo: 250 },
  { codigo: 'POOLAZ/NEP250', nombre: 'POOL AZUL/NEGRO', rollo: 250 },
  { codigo: 'POOLAZ/NEP300', nombre: 'POOL AZUL/NEGRO', rollo: 300 },
  { codigo: 'RECOVEAZCLP220', nombre: 'RECOVER AZUL CLARO', rollo: 220 },
  { codigo: 'RECOVEAZCLP250', nombre: 'RECOVER AZUL CLARO', rollo: 250 },
  { codigo: 'RECOVEAZCLP300', nombre: 'RECOVER AZUL CLARO', rollo: 300 },
];

const ANCHO = /:\s*(\d{3})\s*AN\b/i;
/** Lonas de cobertor que se han usado en piscinas (docs/modelos/piscinas-casos.md). */
const DE_PISCINA = /\bPISCINA\b|\bRECOVER\b|\bCOVER\b|\bPOOL\b/i;

/** «LONA RECOVER 1L 620 :AZUL CLARO :250 AN» → «RECOVER AZUL CLARO», como se escribe en los planos. */
function nombreCorto(descripcion: string) {
  const [gama = '', color = ''] = descripcion.split(':').map(parte => parte.trim());
  const limpia = gama.replace(/^LONA\b/i, '').replace(/\(?\bPISCINA\b\)?/i, '').replace(/\b\d\s*[LC]\b/i, '')
    .replace(/\b\d{3}(?:-\d{3})?\s*(?:G\/M²|GR?)?(?=\s|$)/i, '').replace(/\s+/g, ' ').trim();
  return `${limpia} ${color}`.trim().toUpperCase();
}

/** Las lonas de RPS que valen para una piscina, por nombre y ancho. Sin un ancho claro no se ofrecen: el corte sale de él. */
export function lonasPiscina(articulos: { code: string; description: string }[]): LonaPiscinaDisponible[] {
  return articulos.flatMap(({ code, description }) => {
    const ancho = ANCHO.exec(description);
    if (!/^LONA\b/i.test(description.trim()) || !DE_PISCINA.test(description) || !ancho) return [];
    return [{ codigo: code.trim(), nombre: nombreCorto(description), rollo: Number(ancho[1]) }];
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') || a.rollo - b.rollo);
}

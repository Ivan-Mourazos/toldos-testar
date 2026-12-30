import type { LonaBolsa } from './ficha.ts';

/** «Azul» a secas también es esta (Iván, 30/12/2026, Q-BOL11). */
export const AZUL_EUROPA: LonaBolsa = { codigo: 'LAC900AZEUP300', nombre: 'AZUL EUROPA 941' };
export const AZUL_5002: LonaBolsa = { codigo: 'PANAMAAZ02P300', nombre: 'PANAMA AZUL RAL5002' };
export const CORDURA = { codigo: 'CORDUR33NEGRP160', nombre: 'LONA CORDURA 300-330 GR NEGRO' };
/** Si RPS no responde. */
export const LONAS_SEMILLA: LonaBolsa[] = [AZUL_EUROPA, AZUL_5002];

/** Las de 900 g en rollo de 3 m, sin las de segunda calidad ni las ignífugas. */
export function lonasBolsa(catalogo: { code: string; description: string }[]): LonaBolsa[] {
  return catalogo.flatMap(({ code, description }) => {
    const gama = /^(LAC900|PANAMA)\w+P300$/.exec(code)?.[1], color = description.split(':')[1]?.replace(/\s+/g, ' ').trim();
    return gama && color ? [{ codigo: code, nombre: gama === 'PANAMA' ? `PANAMA ${color}` : color }] : [];
  });
}

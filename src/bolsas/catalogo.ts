import type { Referencia } from './tipos.ts';

/** Las bolsas de la biblioteca (178 cortes con sus dos patrones, 30/12/2026): por modelo y base, los altos que se conocen, en cm. */
const ALTOS: Record<Referencia['modelo'], Record<string, readonly number[]>> = {
  CAC: { 25: [30, 35, 40, 45, 50], 30: [30, 45, 50, 60], 35: [40, 45, 50, 60, 65, 70], 40: [60, 65, 70, 75, 80], 45: [45, 50, 60, 65, 70, 80],
    50: [50, 60, 65, 70, 80, 85, 90, 100] },
  BN: Object.fromEntries([20, 25, 30, 35, 40].map(d => [d, [100, 120, 140, 160, 180, 200]])),
  BR2: { '40X40': [45], '45X35': [45], '45X40': [45, 50], '50X30': [45, 50], '50X35': [45, 50], '50X40': [45, 50], '55X30': [45, 50], '55X35': [45, 50],
    '55X40': [45, 50], '60X30': [55, 60], '60X35': [55, 60], '60X40': [55, 60], '65X35': [55, 60], '65X40': [55, 60], '70X35': [55, 60], '70X40': [55, 60],
    '75X40': [55, 60] },
  BR4: { '50X25': [40, 45, 50], '55X27.5': [40, 45, 50, 55], '60X30': [40, 45, 50, 55, 60], '65X32.5': [40, 45, 50, 55, 60, 65] },
};
/** Altos que se han vendido de cada redonda. Entre ellos la regla de su diámetro vale; fuera, no hay con qué contrastarla. */
const VENDIDOS = { CAC: [25, 100], BN: [100, 200] } as const;

const base = (r: Referencia) => 'largo' in r ? `${r.largo}X${r.ancho}` : String(r.diametro);
export const enBiblioteca = (r: Referencia) => ALTOS[r.modelo][base(r)]?.includes(r.alto) ?? false;
/** Una redonda con un alto que no está en la biblioteca, pero sí entre los que se venden. */
export const altoDeRegla = (r: Referencia) => !('largo' in r) && r.alto >= VENDIDOS[r.modelo][0] && r.alto <= VENDIDOS[r.modelo][1];

export const CATALOGO: Referencia[] = (Object.keys(ALTOS) as Referencia['modelo'][]).flatMap(modelo => Object.entries(ALTOS[modelo]).flatMap(([b, altos]) => altos.map((alto): Referencia => {
  const [largo, ancho] = b.split('X').map(Number);
  return modelo === 'CAC' || modelo === 'BN' ? { modelo, diametro: largo, alto } : { modelo, largo, ancho, alto };
})));

export const MODELOS: Referencia['modelo'][] = ['CAC', 'BN', 'BR2', 'BR4'];
/** Lo que se puede elegir de un modelo: su biblioteca y, en las CAC, también los altos intermedios que se venden. */
export function medidasDe(modelo: Referencia['modelo']): Referencia[] {
  if (modelo !== 'CAC') return CATALOGO.filter(r => r.modelo === modelo);
  const [desde, hasta] = VENDIDOS.CAC;
  return Object.keys(ALTOS.CAC).flatMap(d => Array.from({ length: (hasta - desde) / 5 + 1 }, (_, i): Referencia => ({ modelo, diametro: +d, alto: desde + 5 * i })));
}

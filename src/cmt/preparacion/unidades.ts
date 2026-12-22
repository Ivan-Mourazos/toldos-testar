import type { Caja } from './tipos.ts';
/** Lado mayor admitido cuando la escala se deduce. Estudio Task 0: en 1.782 cortes a mano, mediana 8,6 m, P99 64 m y
 *  máximo 232,7 m. Para un plano en cm o en mm escalado ×1000, que da kilómetros. La vista previa enseña siempre las
 *  medidas en mm. */
const LARGO_MAXIMO_MM = 250_000;
/** Con la escala segura (dibujado en mm a tamaño real, o en metros declarados) caben los lotes de Combursa, que llevan
 *  muchos rollos juntos: 26 de los 66 revisados pasaban de 250 m y el mayor medía 612 m (22/12/2026). */
const LARGO_MAXIMO_SEGURO_MM = 1_000_000;
/** Entre 250 y 1.000 unidades, si no dice metros, no se adivina: metros de más o un corte de menos de 1 m en mm. */
const LADO_DWG_EN_MM = 1000;
export function decidirEscala(origen: 'dwg' | 'dxf', insunits: number | undefined, caja: Caja): { factor: number; motivo: string; maximo: number } | { error: string } {
  const lado = Math.max(caja.x1 - caja.x0, caja.y1 - caja.y0);
  let factor: number, motivo: string;
  // Un DWG de 1.000 unidades o más no puede estar en metros (sería un corte de 1 km): está dibujado en mm (AR2605410).
  if (origen === 'dwg' && lado >= LADO_DWG_EN_MM) { factor = 1; motivo = 'El plano DWG está dibujado en mm: se corta tal cual'; }
  else if (origen === 'dwg') { factor = 1000; motivo = 'Plano DWG en metros: se pasa a mm (×1000)'; }
  else if (insunits === 6) { factor = 1000; motivo = 'El DXF está en metros: se pasa a mm (×1000)'; }
  else if (insunits === 5) { factor = 10; motivo = 'El DXF está en centímetros: se pasa a mm (×10)'; }
  // $INSUNITS = 4 no es fiable: 58 de 68 DWG de la oficina dicen mm y están dibujados en metros (estudio Task 0).
  else if (insunits !== undefined && insunits !== 0 && insunits !== 4) return { error: `El DXF tiene unas unidades que no se usan en la oficina (código ${insunits}): guárdalo en metros o en mm desde ZWCAD` };
  else if (lado < 100) { factor = 1000; motivo = 'Por su tamaño, el DXF está en metros: se pasa a mm (×1000)'; }
  else { factor = 1; motivo = 'El DXF ya está en mm'; }
  const mm = lado * factor;
  // Los 197 DWG revisados que dicen metros ($INSUNITS = 6) lo están; los que dicen mm, no siempre.
  const maximo = factor === 1 || insunits === 6 ? LARGO_MAXIMO_SEGURO_MM : LARGO_MAXIMO_MM;
  if (!Number.isFinite(mm) || mm < 10 || mm > maximo) return { error: `Con esa escala el corte mediría ${Math.round(mm).toLocaleString('es-ES')} mm: revisa las unidades del plano en ZWCAD` };
  return { factor, motivo, maximo };
}

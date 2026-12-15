import { construirEscena } from '../../remolques/escena/index.ts';
import type { ElementoEscena } from '../../remolques/escena/tipos.ts';
import { paginaHoja, type PaginaHojaDatos } from '../../remolques/hoja/pagina.ts';
import type { DatosHojaPedido } from '../../remolques/hoja/tipos.ts';
import { cierreDetalle } from '../remolques/render/camaras';
import { VISTAS_DETALLE, VISTAS_HOJA, type CapturaVista, type Capturador, type VistaHoja } from '../remolques/render/captura';
import { aPixeles, distribucionHoja, NOTA_VISTA_MM } from './medidas';

export interface HojaPreparada {
  pagina: PaginaHojaDatos;
  /** null si el elemento no tiene forma que dibujar (la hoja lo dice). Los detalles de recogida solo
   *  están en las caras que recogen de la hoja con dibujo de confección. */
  vistas: Partial<Record<VistaHoja, CapturaVista>> | null;
}

/** Las vistas que llevan texto al pie (la recogida de esa cara) y dejan su franja libre. Con el dibujo de
 *  confección no: la recogida va en el título de su detalle (Iván, 15/12/2026). */
const conNota = (pagina: PaginaHojaDatos, vista: VistaHoja) =>
  pagina.notasVistas != null && !pagina.dibujoCad && (vista === 'delante' || vista === 'detras');

/** Los textos y las vistas de cada elemento, antes de pintar nada en la página. */
export function prepararHoja(datos: DatosHojaPedido, capturador: Capturador): HojaPreparada[] {
  const total = datos.elementos.length;
  return datos.elementos.map((elemento, indice) => {
    const pagina = paginaHoja(elemento, indice, total, datos.params, datos.revisadoPor ?? '', datos.metrosCorte?.[elemento.version] ?? '',
      datos.dibujosCad?.[elemento.version] ?? null);
    const escena = construirEscena({ tipo: elemento.tipo, input: elemento.input, res: elemento.result } as ElementoEscena, datos.params);
    if (!escena) return { pagina, vistas: null };
    const { medida, conDetalles } = distribucionHoja(pagina);
    const vistas: Partial<Record<VistaHoja, CapturaVista>> = {};
    for (const vista of VISTAS_HOJA) {
      const { ancho, alto } = medida(vista);
      const reserva = conNota(pagina, vista) ? aPixeles(NOTA_VISTA_MM) : 0;
      vistas[vista] = capturador.capturar(escena, vista, aPixeles(ancho), aPixeles(alto), reserva);
    }
    if (conDetalles) {
      for (const vista of VISTAS_DETALLE) {
        const cara = vista === 'detalle-delante' ? 'delante' : 'detras';
        if (pagina.recogidas?.[cara] == null || !cierreDetalle(escena.cierres, cara)) continue;
        const { ancho, alto } = medida(vista);
        vistas[vista] = capturador.capturar(escena, vista, aPixeles(ancho), aPixeles(alto));
      }
    }
    return { pagina, vistas };
  });
}

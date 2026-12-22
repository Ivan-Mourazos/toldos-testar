import { presentacionesDxf, svgPrimitivas } from '../../flujoDwg/planoDxf.js';
import { generarCortePiscinas } from '../corte.ts';
import { materialesPiscina } from '../materiales.ts';
import { escribirPlanoPiscinas } from '../plano.ts';
import type { EntradaVistaPiscinas, RespuestaVistaPiscinas } from './tipos.ts';

/** Lo que enseña la pantalla mientras se rellena la ficha: la hoja es la del DWG que se va a guardar, no otro dibujo. */
export function vistaPiscinas({ pedido, cabecera, tecnico }: EntradaVistaPiscinas): RespuestaVistaPiscinas {
  const calculado = generarCortePiscinas(pedido);
  // Una lona sin medidas no tiene hoja, pero no quita la de las demás ni les cambia la letra.
  const dibujables = calculado.lonas.filter(l => l.calculo.hecha.length);
  const hojas = !dibujables.length ? [] : presentacionesDxf(escribirPlanoPiscinas({
    pedido, calculado: { ...calculado, lonas: dibujables }, cabecera: { cliente: cabecera.cliente, fecha: cabecera.fecha, tecnico, revisor: '' },
  }));
  return {
    hojas: dibujables.flatMap(({ id, letra }) => {
      const hoja = hojas.find(h => h.nombre === `LONA ${letra}`);
      return hoja ? [{ id, svg: svgPrimitivas(hoja.primitivas, { trazo: .2 }) }] : [];
    }),
    lonas: calculado.lonas.map(({ id, letra, calculo }) => ({
      id, letra, avisos: calculo.avisos,
      repartos: calculo.repartos.map(r => ({ id: r.id, nombre: r.nombre, ml: Math.round(r.largoRollo) / 100, panos: r.panos.length })),
      // Sin medidas no hay perímetro ni puntos de amarre: una lista a medias engañaría.
      materiales: calculo.hecha.length ? materialesPiscina(pedido.elementos.find(e => e.id === id)!.input, calculo) : [],
      intermedias: calculo.intermedias.map(l => l.length), lados: calculo.lados,
    })),
  };
}

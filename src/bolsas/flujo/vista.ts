import { presentacionesDxf, svgPrimitivas } from '../../flujoDwg/planoDxf.js';
import { calcularBolsas } from '../calculo.ts';
import type { RolloBolsas } from '../pedido.ts';
import { letrasBolsas, sitioLetra } from '../plano.ts';
import { productoBolsas } from './producto.ts';
import type { EntradaVistaBolsas, RespuestaVistaBolsas, VistaRollo } from './tipos.ts';

const n = (v: number) => String(Math.round(v * 100) / 100);

/** El rollo tal como va a la máquina, en cm y con el eje Y del SVG. */
function vistaRollo(r: RolloBolsas, nombres: string[] | null): VistaRollo {
  const alto = r.ancho / 10, X = (x: number) => n(x / 10), Y = (y: number) => n(alto - y / 10), e = r.entidades;
  const corte: string[] = [], marcas: string[] = [], en = (capa: string) => capa === 'ROTULADOR' ? marcas : corte;
  for (const l of e.lineas) en(l.capa).push(`M${X(l.x1)} ${Y(l.y1)}L${X(l.x2)} ${Y(l.y2)}`);
  for (const a of e.arcos) {
    const [x, y] = [a.desde, a.hasta].map(g => g * Math.PI / 180).map(g => [a.x + a.r * Math.cos(g), a.y + a.r * Math.sin(g)]);
    en(a.capa).push(`M${X(x[0])} ${Y(x[1])}A${n(a.r / 10)} ${n(a.r / 10)} 0 ${(a.hasta - a.desde + 360) % 360 > 180 ? 1 : 0} 0 ${X(y[0])} ${Y(y[1])}`);
  }
  for (const c of e.circulos) { const R = n(c.r / 10); en(c.capa).push(`M${X(c.x - c.r)} ${Y(c.y)}A${R} ${R} 0 1 0 ${X(c.x + c.r)} ${Y(c.y)}A${R} ${R} 0 1 0 ${X(c.x - c.r)} ${Y(c.y)}`); }
  return { titulo: r.titulo, ancho: r.ancho / 1000, largo: r.largo / 1000, corte: corte.join(''), marcas: marcas.join(''),
    letras: nombres ? r.puestas.map((p, i) => { const s = sitioLetra(p); return { letra: nombres[r.deLinea[i]], x: s.x, y: alto - s.y, alto: s.hueco }; }) : [] };
}

/** Lo que enseña la pantalla: las hojas son las del DWG que se va a guardar, no otro dibujo. Las letras son las del pedido. */
export function vistaBolsas({ pedido, cabecera, tecnico }: EntradaVistaBolsas): RespuestaVistaBolsas {
  const calculado = calcularBolsas(pedido);
  if (!calculado.corte) return { hojas: [], avisos: calculado.avisos, rollos: [] };
  const hojas = presentacionesDxf(productoBolsas.escribirPlano({ pedido, calculado, cabecera: { cliente: cabecera.cliente, fecha: cabecera.fecha, tecnico, revisor: '' } }));
  return { hojas: calculado.ids.map((id, i) => ({ id, svg: svgPrimitivas(hojas[i].primitivas, { trazo: .2 }) })),
    avisos: calculado.avisos, rollos: calculado.cortes.map(r => vistaRollo(r, letrasBolsas(calculado.lineas))) };
}

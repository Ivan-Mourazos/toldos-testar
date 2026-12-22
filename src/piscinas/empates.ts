import type { LienzoEnrollable } from '../puertas/planoEnrollable.ts';
import { contornoRejilla } from './calcular.ts';
import { caja, girar } from './geometria.ts';
import { SOLAPE } from './panos.ts';
import type { CalculoPiscina, FichaPiscina, Punto, RepartoPanos } from './tipos.ts';

/** Capa amarilla con la que Jaime pinta los rollos encima de la piscina (AR.26.05710). */
export const CAPA_ROLLOS = 'borrar';
const ALTO_NOMBRE = 30;
/** Los números los pinta la máquina en la lona; no hace falta que se lean en papel (Iván, 22/12/2026). */
export const ALTO_NUMERO = 1;

/** Alturas a las que una vertical cruza la forma. */
function cruces(forma: Punto[], x: number) {
  return forma.flatMap(([x1, y1], i) => {
    const [x2, y2] = forma[(i + 1) % forma.length];
    return (x1 > x) === (x2 > x) ? [] : [y1 + (y2 - y1) * (x - x1) / (x2 - x1)];
  });
}

/** El giro que pone los rollos de pie, el primero a la izquierda. */
const giroDePie = (reparto: RepartoPanos) => -90 - reparto.angulo;

export interface NumeroEmpate {
  numero: number;
  /** Sobre la lona entera. */
  enLona: Punto;
  /** El mismo punto en los dos paños que se sueldan, ya colocados en el rollo. */
  enRollo: { pano: string; punto: Punto; giro: number }[];
}

/** Un número por empate, dentro del solape: se pinta en los dos paños y al soldarlos tiene que coincidir. */
export function numerosEmpate(calculo: Pick<CalculoPiscina, 'corte'>, reparto: RepartoPanos, rollo: number): NumeroEmpate[] {
  const giro = giroDePie(reparto), corte = girar(calculo.corte, giro), { x0 } = caja(corte);
  return reparto.panos.slice(1).map((siguiente, i) => {
    const borde = x0 + (i + 1) * (rollo - SOLAPE), x = borde + SOLAPE / 2;
    // Por debajo del contorno en todo el ancho del número, también si el borde va inclinado.
    const arriba = Math.min(...[x - ALTO_NUMERO / 2, x + ALTO_NUMERO / 2].map(v => Math.max(...cruces(corte, v))));
    const [enLona] = girar([[x, arriba - ALTO_NUMERO]], -giro);
    return { numero: i + 1, enLona, enRollo: [reparto.panos[i], siguiente].map(pano => {
      const [a, b] = pano.enLona, [c, d] = pano.enRollo;
      const vuelta = (Math.atan2(d[1] - c[1], d[0] - c[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])) * 180 / Math.PI;
      const [[x, y]] = girar([[enLona[0] - a[0], enLona[1] - a[1]]], vuelta);
      return { pano: pano.nombre, punto: [x + c[0], y + c[1]] as Punto, giro: (((vuelta - giro) % 360) + 360) % 360 };
    }) };
  });
}

/**
 * Cómo se empatan los paños: el corte girado con los rollos de pie, uno al lado del otro, cada paño con su nombre y
 * cada empate con el número que pinta la máquina. En cm, con el origen abajo a la izquierda.
 */
export function dibujarEmpates(ficha: FichaPiscina, calculo: CalculoPiscina, letra: string): { lienzo: LienzoEnrollable; zona: { x0: number; y0: number; x1: number; y1: number } } | null {
  const { reparto } = calculo, { rollo } = ficha.lona;
  if (!reparto) return null;
  const giro = giroDePie(reparto);
  const base = caja(girar(calculo.corte, giro));
  const poner = (puntos: Punto[]) => girar(puntos, giro).map(([x, y]): Punto => [x - base.x0, y - base.y0]);
  const corte = poner(calculo.corte), alto = base.y1 - base.y0;
  const lienzo: LienzoEnrollable = { lineas: [], polilineas: [], textos: [], cotas: [], inserciones: [], sombreados: [], arcos: [], circulos: [] };

  reparto.panos.forEach((pano, i) => {
    const x = i * (rollo - SOLAPE);
    lienzo.polilineas.push({ capa: CAPA_ROLLOS, puntos: [[x, 0], [x + rollo, 0], [x + rollo, alto], [x, alto]], cerrada: true });
    const c = caja(poner(pano.enLona)), centro = (c.x0 + c.x1) / 2;
    const [abajo, arriba] = [Math.min(...cruces(corte, centro)), Math.max(...cruces(corte, centro))];
    // En una tira donde no cabe, el nombre va al lado, sobre el sobrante del rollo.
    const cabe = c.x1 - c.x0 >= 2.5 * ALTO_NOMBRE;
    lienzo.textos.push({ capa: 'texto', valor: letra + pano.nombre, x: cabe ? centro : c.x1 + 1.5 * ALTO_NOMBRE, y: (abajo + arriba) / 2, h: ALTO_NOMBRE, centrado: true });
  });
  for (const { numero, enLona } of numerosEmpate(calculo, reparto, rollo)) {
    const [[x, y]] = poner([enLona]);
    lienzo.textos.push({ capa: 'ROTULADOR', valor: String(numero), x, y, h: ALTO_NUMERO, centrado: true });
  }
  lienzo.polilineas.push({ capa: 'DISCO1', puntos: corte, cerrada: true });
  const rejilla = ficha.rejilla && contornoRejilla(calculo.hecha, ficha.rejilla);
  if (rejilla) lienzo.polilineas.push({ capa: 'ROTULADOR', puntos: poner(rejilla), cerrada: true });

  const ancho = (reparto.panos.length - 1) * (rollo - SOLAPE) + rollo;
  return { lienzo, zona: { x0: 0, y0: 0, x1: ancho, y1: alto } };
}

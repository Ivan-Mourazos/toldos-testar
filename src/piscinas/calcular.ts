import { cabeEnLado, ladoAMedida, puntosAmarre } from './amarres.ts';
import { caja, contornoForma, desplazar, girar, largosLados, letraEsquina, superficie } from './geometria.ts';
import { repartosPanos } from './panos.ts';
import type { AvisoPiscina, CalculoPiscina, FichaPiscina, Punto } from './tipos.ts';

/** Bastilla que se añade por lado al contorno de corte (63 de 74 dibujos de 2024-2026). */
export const BASTILLA = 4.5;

/** Las cuatro esquinas de la rejilla, centrada a lo largo de su lado. */
export function contornoRejilla(hecha: Punto[], rejilla: NonNullable<FichaPiscina['rejilla']>): Punto[] | null {
  const a = hecha[rejilla.lado], b = hecha[(rejilla.lado + 1) % hecha.length];
  if (!a || !b) return null;
  const giro = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
  const x = (Math.hypot(b[0] - a[0], b[1] - a[1]) - rejilla.largo) / 2, y = rejilla.distancia;
  return girar([[x, y], [x + rejilla.largo, y], [x + rejilla.largo, y + rejilla.ancho], [x, y + rejilla.ancho]], giro)
    .map(([px, py]) => [px + a[0], py + a[1]]);
}

function dentro([x, y]: Punto, forma: Punto[]) {
  let si = false;
  forma.forEach(([x1, y1], i) => {
    const [x2, y2] = forma[(i + 1) % forma.length];
    if ((y1 > y) !== (y2 > y) && x < x1 + (x2 - x1) * (y - y1) / (y2 - y1)) si = !si;
  });
  return si;
}

/** Dos mordazas más juntas que esto son casi seguro una medida repetida o mal escrita. */
const SEPARACION_MINIMA = 10;

export function calcularPiscina(ficha: FichaPiscina): CalculoPiscina {
  const { puntos, avisos } = contornoForma(ficha.forma);
  const nada: CalculoPiscina = { hueco: null, hecha: [], corte: [], refuerzo: null, lados: [], perimetro: 0,
    esquinas: [], intermedias: [], repartos: [], reparto: null, avisos };
  if (!puntos.length) return nada;
  const falla = (codigo: string, nivel: AvisoPiscina['nivel'], texto: string) => { avisos.push({ codigo, nivel, texto }); };

  const conHueco = ficha.medidasSon === 'hueco';
  const hecha = conHueco ? desplazar(puntos, ficha.aumento) : puntos;
  const corte = desplazar(hecha, BASTILLA);
  const lados = largosLados(hecha);
  const { esquinas, intermedias } = ficha.amarre.tipo === 'mordaza'
    ? puntosAmarre(hecha, ficha.amarre) : { esquinas: [], intermedias: [] };

  if (ficha.amarre.tipo === 'mordaza') {
    const { amarre } = ficha, { distancia, porLado } = amarre;
    const cm = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });
    lados.forEach((lado, i) => {
      const escrito = ladoAMedida(amarre, i);
      if (escrito) {
        const nombre = `${letraEsquina(i)}${letraEsquina((i + 1) % lados.length)}`;
        const fuera = escrito.medidas.filter(m => !cabeEnLado(m, lado));
        if (fuera.length) falla('mordaza-fuera', 'error', `En el lado ${nombre}, que mide ${cm(lado)} cm, no cabe una mordaza a ${fuera.map(cm).join(' ni a ')}. Revisa la medida.`);
        const junta = escrito.medidas.findIndex((m, k) => k > 0 && m - escrito.medidas[k - 1] < SEPARACION_MINIMA);
        if (junta > 0) falla('mordazas-juntas', 'aviso', `En el lado ${nombre} hay dos mordazas casi juntas: a ${cm(escrito.medidas[junta - 1])} y a ${cm(escrito.medidas[junta])}. Comprueba que no sobre una.`);
        return;
      }
      if (lado >= 2 * distancia || porLado[i] != null) return;
      const n = intermedias[i].length;
      falla('lado-corto', 'aviso', `El lado ${letraEsquina(i)}${letraEsquina((i + 1) % lados.length)} es corto y lleva ${n === 1 ? '1 mordaza' : `${n} mordazas`} entre esquinas. Si quieres otro número, escríbelo en ese lado.`);
    });
  }

  let refuerzo: Punto[] | null = null;
  if (ficha.refuerzo) {
    const linea = desplazar(hecha, -ficha.refuerzo);
    // Si la lona es muy estrecha, los refuerzos de dos lados opuestos se pisan y la línea sale del revés.
    const { x0, y0, x1, y1 } = caja(hecha);
    if (superficie(linea) > 0 && Math.min(x1 - x0, y1 - y0) > 2 * ficha.refuerzo) refuerzo = linea;
    else falla('refuerzo', 'error', `El refuerzo de ${ficha.refuerzo} no cabe en esta lona. Quítalo o revisa las medidas.`);
  }

  if (ficha.rejilla) {
    const r = ficha.rejilla;
    if (!(r.largo > 0 && r.ancho > 0)) falla('rejilla-medidas', 'error', 'Escribe el largo y el ancho de la rejilla.');
    else if (!contornoRejilla(hecha, r)?.every(p => dentro(p, hecha))) {
      falla('rejilla-fuera', 'error', 'La rejilla se sale de la lona. Revisa su largo, su lado y la distancia.');
    }
  }

  let repartos: CalculoPiscina['repartos'] = [];
  if (!(ficha.lona.rollo > 0)) falla('lona', 'error', 'Elige la lona para repartir los paños.');
  else {
    repartos = repartosPanos(corte, ficha.lona.rollo, ficha.forma.tipo === 'rectangulo');
    if (!repartos.length) falla('panos', 'error', 'Con esta forma los paños quedarían en trozos sueltos. Dibújala a mano en ZWCAD.');
  }

  return {
    hueco: conHueco ? puntos : null, hecha, corte, refuerzo, lados, perimetro: lados.reduce((s, l) => s + l, 0),
    esquinas, intermedias, repartos, reparto: repartos.find(r => r.id === ficha.reparto) ?? repartos[0] ?? null, avisos,
  };
}

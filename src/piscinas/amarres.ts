import { desplazar, largosLados } from './geometria.ts';
import type { AmarreMordaza, MordazasAMedida, Punto } from './tipos.ts';

/** Las mordazas se marcan a 2 cm del borde hecho (dibujos de la oficina, 2024-2026). */
export const DISTANCIA_AL_BORDE = 2;
/** Radio del círculo que pinta la máquina donde va cada mordaza. */
export const RADIO_MARCA = 0.3;

export const intermediasPorLado = (lado: number, distancia: number) =>
  lado > 0 && distancia > 0 ? Math.max(0, Math.ceil(lado / distancia - 1e-9) - 1) : 0;

/** Las medidas escritas de un lado, de menor a mayor; null si se reparte por igual. */
export function ladoAMedida(amarre: Pick<AmarreMordaza, 'aMedida'>, lado: number): MordazasAMedida | null {
  const escrito = amarre.aMedida?.[lado];
  return escrito?.medidas.length ? { ...escrito, medidas: [...escrito.medidas].sort((a, b) => a - b) } : null;
}

/** Entre las dos marcas de esquina: fuera de ahí no hay sitio para una mordaza. */
export const cabeEnLado = (medida: number, lado: number) => medida > DISTANCIA_AL_BORDE && medida < lado - DISTANCIA_AL_BORDE;

/** Un punto en cada esquina y las intermedias a su medida o a partes iguales entre ellas. El número escrito a mano manda. */
export function puntosAmarre(hecha: Punto[], amarre: Pick<AmarreMordaza, 'distancia' | 'porLado' | 'aMedida'>) {
  const esquinas = desplazar(hecha, -DISTANCIA_AL_BORDE);
  const intermedias = largosLados(hecha).map((lado, i) => {
    const escrito = ladoAMedida(amarre, i);
    if (escrito) {
      const [a, b] = [hecha[i], hecha[(i + 1) % hecha.length]];
      const u: Punto = [(b[0] - a[0]) / lado, (b[1] - a[1]) / lado];
      return escrito.medidas.filter(m => cabeEnLado(m, lado)).map(m => escrito.desde === 'inicio' ? m : lado - m).sort((p, q) => p - q)
        // El contorno va al revés de las agujas del reloj: hacia dentro es a la izquierda.
        .map((d): Punto => [a[0] + u[0] * d - u[1] * DISTANCIA_AL_BORDE, a[1] + u[1] * d + u[0] * DISTANCIA_AL_BORDE]);
    }
    const n = amarre.porLado[i] ?? intermediasPorLado(lado, amarre.distancia);
    const [x1, y1] = esquinas[i], [x2, y2] = esquinas[(i + 1) % esquinas.length];
    return Array.from({ length: n }, (_, k): Punto => {
      const t = (k + 1) / (n + 1);
      return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
    });
  });
  return { esquinas, intermedias };
}

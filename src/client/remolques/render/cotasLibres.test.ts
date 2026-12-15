import { describe, expect, it } from 'vitest';
import type { CotaEscena, Vec3 } from '../../../remolques/escena/tipos.ts';
import { escenaDePrueba } from './casos-prueba';
import { cotasLibres } from './cotasLibres';

// 300 × 200 × 100, hecha 301 × 201: x > 0 es el lado derecho y z = 301 la punta de delante.
const textos = (cotas: CotaEscena[]) => cotas.map((c) => c.texto).sort();
const xDe = (c: CotaEscena) => c.desde[0];

describe('cotas al girar la 3/4 con el ratón', () => {
  const escena = escenaDePrueba();
  const de34 = escena.cotas.filter((c) => c.vistas.includes('tres-cuartos'));

  it('desde delante a la derecha, las mismas que la 3/4 fija', () => {
    expect(cotasLibres(escena, [1, 0.6, 1.25])).toEqual(de34);
  });

  it('desde delante a la izquierda, el largo pasa al lado izquierdo y el alto a la arista de la derecha', () => {
    const cotas = cotasLibres(escena, [-1, 0.6, 1.25]);
    expect(textos(cotas)).toEqual(textos(de34));
    const largo = cotas.find((c) => c.desde[2] !== c.hasta[2])!;
    expect(xDe(largo)).toBeLessThan(0);
    const alto = cotas.find((c) => c.desde[1] !== c.hasta[1])!;
    expect(xDe(alto)).toBeGreaterThan(0);
  });

  it('desde detrás a la derecha, el ancho y el alto de detrás, este en la arista de la izquierda', () => {
    const cotas = cotasLibres(escena, [1, 0.6, -1.25]);
    expect(cotas.every((c) => c.desde[2] === 0 || c.desde[2] !== c.hasta[2])).toBe(true);
    const alto = cotas.find((c) => c.desde[1] !== c.hasta[1])!;
    expect(alto.desde[2]).toBe(0);
    expect(xDe(alto)).toBeLessThan(0);
    expect(cotas).toHaveLength(3);
  });

  it('de frente a una punta, todas las cotas de esa vista', () => {
    const delante = escena.cotas.filter((c) => c.vistas.includes('delante'));
    expect(cotasLibres(escena, [0.1, 0.3, 1])).toEqual(delante);
    const detras = escena.cotas.filter((c) => c.vistas.includes('detras'));
    expect(cotasLibres(escena, [-0.1, 0.3, -1])).toEqual(detras);
  });

  it('de lado, todas las del lateral, en el lado que se ve', () => {
    const lateral = escena.cotas.filter((c) => c.vistas.includes('lateral'));
    expect(cotasLibres(escena, [1, 0.3, 0.1])).toEqual(lateral);
    const izquierda = cotasLibres(escena, [-1, 0.3, 0.1]);
    expect(textos(izquierda)).toEqual(textos(lateral));
    expect(izquierda.every((c) => xDe(c) < 0)).toBe(true);
  });

  it('casi desde arriba, las de la vista de arriba', () => {
    const arriba = escena.cotas.filter((c) => c.vistas.includes('arriba'));
    expect(cotasLibres(escena, [0.2, 1, 0.3])).toEqual(arriba);
  });

  it('las de la puerta lateral solo se ven desde su lado', () => {
    const conPuerta = escenaDePrueba({ puertaLateral: { lado: 'izquierdo', desde: 'delante', distancia: 4, ancho: 90, alto: 40 } });
    const deLaPuerta = (mirada: Vec3) => cotasLibres(conPuerta, mirada).filter((c) => c.soloEnSuLado);
    expect(deLaPuerta([1, 0.3, 0])).toHaveLength(0);
    const izquierda = deLaPuerta([-1, 0.3, 0]);
    expect(textos(izquierda)).toEqual(['4', '40', '90']);
    expect(izquierda.every((c) => xDe(c) < 0)).toBe(true);
  });
});

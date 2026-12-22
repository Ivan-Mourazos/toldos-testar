import { describe, expect, it } from 'vitest';
import { leerPedidoPiscinas, nuevaPiscina } from './pedido.ts';
import type { AmarreMordaza, FichaPiscina } from './tipos.ts';

const amarre: AmarreMordaza = {
  tipo: 'mordaza', rosca: 'M8', inox: false, largoCinta: 60, distancia: 70,
  esquinas: 'carraca', porLado: [], cintasTensado: 1,
  carracas35: { cantidad: 0, largo: 0 }, reutilizaAnclajes: false,
};
const ficha: FichaPiscina = {
  of: '', lona: { codigo: '', nombre: '', rollo: 0 }, medidasSon: 'hueco', aumento: 25,
  forma: { tipo: 'rectangulo', largo: 0, ancho: 0 }, ladoCasa: null, amarre,
  rejilla: null, refuerzo: 0, reparto: null, notas: '',
};
const pedido = {
  schemaVersion: 1, kind: 'piscinas', orderCode: 'AR.26.05269', elementos: [{ id: 'a', input: ficha }],
};

describe('pedido de piscinas', () => {
  it('crea fichas nuevas con sus propios valores iniciales', () => {
    const primera = nuevaPiscina();
    expect(primera).toEqual(ficha);
    primera.lona.rollo = 220;
    expect(nuevaPiscina()).toEqual(ficha);
  });

  it('conserva las fichas a medio rellenar', () => {
    expect(leerPedidoPiscinas(pedido)).toEqual(pedido);
  });

  it('copia solo los campos conocidos, también en las listas y objetos interiores', () => {
    const poligono = {
      ...ficha, ladoCasa: 0, reparto: 'libre', notas: 'Confirmar medidas',
      forma: { tipo: 'poligono', lados: [600, 300, 600, 0], diagonales: [{ desde: 0, hasta: 2, medida: 0 }] },
      amarre: { ...amarre, porLado: [0, null, 2] },
      rejilla: { ancho: 30, largo: 0, lado: 0, distancia: 10, material: 'cliente' },
    };
    const entrada = {
      ...pedido, sobra: true, elementos: [{
        id: 'a', sobra: true, input: {
          ...poligono, sobra: true, lona: { ...ficha.lona, sobra: true },
          forma: { ...poligono.forma, sobra: true, diagonales: [{ ...poligono.forma.diagonales[0], sobra: true }] },
          amarre: { ...poligono.amarre, carracas35: { ...amarre.carracas35, sobra: true } },
          rejilla: { ...poligono.rejilla, sobra: true },
        },
      }],
    };
    const leido = leerPedidoPiscinas(entrada);
    expect(leido).toEqual({ ...pedido, elementos: [{ id: 'a', input: poligono }] });
    entrada.elementos[0].input.forma.lados[0] = 0;
    expect(leido.elementos[0].input.forma).toEqual({ ...poligono.forma, lados: [600, 300, 600, 0] });
  });

  it('lee un amarre con goma', () => {
    const goma = { ...ficha, amarre: { tipo: 'goma', distancia: 35.5, diametro: 8, metros: 0, ganchos: 0 } };
    const entrada = { ...pedido, elementos: [{ id: 'a', input: goma }] };
    expect(leerPedidoPiscinas(entrada)).toEqual(entrada);
  });

  it.each([
    ['largo', { forma: { tipo: 'rectangulo', largo: -1, ancho: 0 } }],
    ['aumento', { aumento: Infinity }],
    ['ancho de rollo', { lona: { ...ficha.lona, rollo: NaN } }],
    ['rosca', { amarre: { ...amarre, rosca: 'M12' } }],
    ['inox', { amarre: { ...amarre, inox: 'no' } }],
    ['mordazas por lado', { amarre: { ...amarre, porLado: [null, 1.5] } }],
    ['lados', { forma: { tipo: 'poligono', lados: '600', diagonales: [] } }],
    ['lados', { forma: { tipo: 'poligono', lados: Array<number>(1), diagonales: [] } }],
    ['medida de la diagonal', { forma: { tipo: 'poligono', lados: [], diagonales: [{ desde: 0, hasta: 2, medida: '10' }] } }],
    ['material de la rejilla', { rejilla: { ancho: 30, largo: 0, lado: 0, distancia: 0, material: 'otra' } }],
    ['refuerzo', { refuerzo: 45 }],
    ['reparto', { reparto: 'otro' }],
  ])('señala la lona B si falla %s', (campo, cambio) => {
    expect(() => leerPedidoPiscinas({
      ...pedido, elementos: [...pedido.elementos, { id: 'b', input: { ...ficha, ...cambio } }],
    })).toThrow(new RegExp(`^Lona B: .* ${campo}`));
  });

  it('conserva las cantidades corregidas a mano y rechaza las que no son una cantidad', () => {
    const con = (materialesAMano: unknown) => leerPedidoPiscinas({ ...pedido, elementos: [{ id: 'a', input: { ...ficha, materialesAMano } }] });
    expect(con({ CINTASNEGR25MM: 32.5 }).elementos[0].input.materialesAMano).toEqual({ CINTASNEGR25MM: 32.5 });
    expect(leerPedidoPiscinas(pedido).elementos[0].input).not.toHaveProperty('materialesAMano');
    for (const mala of [{ X: -1 }, { X: '3' }, [], null]) expect(() => con(mala)).toThrow(/^Lona A: .*cantidades de la reserva/);
  });

  it('rechaza pedidos sin estructura válida y fichas con identificadores repetidos', () => {
    expect(() => leerPedidoPiscinas({ ...pedido, schemaVersion: 2 })).toThrow(/pedido de piscinas/);
    expect(() => leerPedidoPiscinas({ ...pedido, elementos: [...pedido.elementos, ...pedido.elementos] }))
      .toThrow(/^Lona B: .*identificador/);
  });
});

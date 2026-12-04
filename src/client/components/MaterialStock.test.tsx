import { describe, expect, it } from 'vitest';
import { lonasEditables, resultadoMaterialStock } from './MaterialStock';

describe('Material para el stock', () => {
  it('pone los metros con coma para corregirlos', () => {
    expect(lonasEditables([{ codigo: 'LV1', descripcion: 'PVC', ml: 10.26, ofs: ['0234549'], origen: 'corte' }]))
      .toEqual([{ codigo: 'LV1', descripcion: 'PVC', metros: '10,26', ofs: ['0234549'], origen: 'corte' }]);
  });

  it('dice si falta lona, si llega o si CoordinaOT no lo recibió', () => {
    expect(resultadoMaterialStock({ stockLona: { faltas: [{}] }, avisos: [] }))
      .toEqual({ tone: 'warning', title: 'Material actualizado', mensaje: 'Falta material: 1 lona. CoordinaOT lo enseñará al pasar el pedido.' });
    expect(resultadoMaterialStock({ stockLona: { faltas: [] }, avisos: [] }))
      .toEqual({ tone: 'success', title: 'Material actualizado', mensaje: 'Hay stock de todas las lonas.' });
    expect(resultadoMaterialStock({ stockLona: { faltas: [{}, {}] }, avisos: ['x', 'No se pudo avisar a CoordinaOT del stock de lona.'] }))
      .toEqual({ tone: 'warning', title: 'Material sin actualizar', mensaje: 'No se pudo avisar a CoordinaOT del stock de lona.' });
  });
});

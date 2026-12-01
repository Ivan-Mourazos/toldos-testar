import { describe, expect, it } from 'vitest';
import { apilableVentanal } from './__fixtures__/apilableVentanal.ts';
import { pedidoDe } from './__fixtures__/ejemplos.ts';
import { calcularPuerta } from './calcular.ts';
import { generarCortePuertas } from './corte.ts';

// AR2605828 y AR2602026 (Portanova): «lona mosquitera» es PVC con ventanas de rejilla en lugar de
// transparente; se hacen igual que el ventanal cambiando el material (Iván, 01/12/2026).
const TEXTO = 'CON ENTRADAS DE TUBO, FABRICADA EN LONA MOSQUITERA AZUL 5015';

describe('Ventanas de mosquitera', () => {
  it('no bloquea el pedido con mosquitera si el transparente es rejilla', () => {
    const p = { ...apilableVentanal(), observaciones: TEXTO, materialCristal: 'REJ. 3ª AZUL 5015' };
    const r = calcularPuerta(p);
    expect(r.avisos.map(a => a.codigo)).not.toContain('FUERA_FASE');
    expect(r.avisos.map(a => a.codigo)).not.toContain('MOSQUITERA');
    expect(r.piezas.filter(x => x.clase === 'cristal')).toMatchObject([{ ancho: 504, alto: 42.5, material: 'REJ. 3ª AZUL 5015' }]);
  });

  it('tampoco bloquea «mosquitera confeccionada en rejilla 3ª»', () => {
    const p = { ...apilableVentanal(), observaciones: 'Y MOSQUITERA CONFECCIONADA EN REJILLA 3º COLOR AZUL', materialCristal: 'REJ. 3ª AZUL 5015' };
    expect(calcularPuerta(p).avisos.map(a => a.codigo)).not.toContain('FUERA_FASE');
  });

  it('avisa sin bloquear si el transparente sigue siendo cristal', () => {
    const r = calcularPuerta({ ...apilableVentanal(), observaciones: TEXTO });
    expect(r.avisos.find(a => a.codigo === 'MOSQUITERA')).toMatchObject({ nivel: 'aviso' });
    expect(r.avisos.map(a => a.codigo)).not.toContain('FUERA_FASE');
  });

  it('sigue bloqueando la malla antivandálica y los recambios', () => {
    for (const observaciones of ['CON MALLA ANTI VANDALICA', 'RECAMBIO DE LONA']) {
      expect(calcularPuerta({ ...apilableVentanal(), observaciones }).avisos.map(a => a.codigo)).toContain('FUERA_FASE');
    }
  });

  it('rotula «REJILLA» la pieza de rejilla en el corte', () => {
    const p = { ...apilableVentanal(), observaciones: TEXTO, materialCristal: 'REJ. 3ª AZUL 5015' };
    const corte = generarCortePuertas(pedidoDe('MUESTRA', p)).cortes.find(c => c.material === 'REJ. 3ª AZUL 5015');
    expect(corte).toBeDefined();
    const textos = JSON.stringify(corte);
    expect(textos).toContain('REJILLA');
    expect(textos).not.toContain('CRISTAL');
  });
});

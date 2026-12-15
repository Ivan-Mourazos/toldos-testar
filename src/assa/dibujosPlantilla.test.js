import { expect, it } from 'vitest';
import { hojasPedidos } from './hojasLote.js';
import { codigoAssa } from './codigos.js';
import dibujos from './dibujosConfeccion.json' with { type: 'json' };
import catalogo from './catalogoModelos.json' with { type: 'json' };

it.each(['430172-0042', '430172-0043'])('lleva a la hoja de %s las cotas del paño y del canalón', codigo => {
  const { entidades, sinDibujo } = hojasPedidos([{ codigo, CodArticle: '0K' + codigo, CodOrder: 'P', cantidad: 1 }], 0);
  expect(sinDibujo).toEqual([]);
  expect(dibujos[codigo]).toMatchObject({ fuente: 'COMBURSA (CRAWFORD).dwg', fecha: '2026-12-15', cotas: 17 });
  expect(entidades.textos.some(t => codigoAssa(t.valor) === codigo && !t.valor.includes('UDS'))).toBe(true);
  expect(entidades.textos.filter(t => t.capa === 'cotas').length).toBeGreaterThanOrEqual(17);
  expect(entidades.arcos.length).toBeGreaterThan(0);
});

it('conserva los lotes y solo añade dibujos de confección identificados', () => {
  expect(Object.values(dibujos).filter(d => d.fuente.startsWith('LOTE'))).toHaveLength(113);
  const sin = Object.keys(catalogo.referencias).filter(c => Object.keys(catalogo.referencias[c].cuerpos).length && !dibujos[c]);
  expect(sin).toEqual(['430129-0039']);
  for (const d of Object.values(dibujos).filter(d => d.fuente.includes('CRAWFORD'))) {
    expect(d.capas).toContain('referencias');
    expect(d.capas.join()).not.toMatch(/noimpr|no imprimir|borrar|recuadros|disco/i);
    expect(d.entidades.textos.map(t => codigoAssa(t.valor)).filter(Boolean)).toEqual([d.codigo]);
    expect(d.entidades.lineas.some(p => p.deCota)).toBe(d.cotas > 0);
  }
});

it('mantiene cerca las cotas copiadas y conserva las curvas de las hojas', () => {
  for (const d of Object.values(dibujos).filter(d => d.fuente.includes('CRAWFORD'))) {
    expect(d.altoMm, d.codigo).toBeLessThan(4000);
    expect(d.largoMm, d.codigo).toBeLessThan(15000);
  }
  expect(hojasPedidos([{ codigo: '420150-0109', CodOrder: 'P' }], 0).entidades.lineas.filter(l => l.curva)).toHaveLength(8);
});

it('incluye los dos detalles laterales separados del cuerpo de la 0070', () => {
  const d = dibujos['430127-0070'];
  expect(d.origenMetros[0]).toBeLessThan(291.64);
  expect(d.origenMetros[0] + d.largoMm / 1000).toBeGreaterThan(296.63);
});

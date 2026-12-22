import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PaletsLote } from './PaletsLote';
import type { Lote } from './tipos';

const loteMultiPalet: Lote = {
  nombre: 'LOTE 07-11',
  fecha: '2026-11-07',
  lineas: [{
    IDOrderLine: 'linea-54',
    CodOrder: 'AR.26.05142',
    NumLine: 4,
    CodArticle: 'H0K410130-0175',
    descripcion: 'LATERAL 410130-0175',
    cantidad: 54,
    of_: '0233209',
    comentarioLinea: null,
    codigo: '410130-0175',
    estado: 'a-mano',
    motivos: ['Familia sin regla contrastada: preparación a mano.'],
    avisos: [],
    palet: 5,
  }],
  programas: [],
  cortador: [],
  avisos: [],
  paletsCompletos: true,
  paletsOficina: { 'linea-54': [5, 6] },
  totalUnidades: 54,
  aMano: 1,
  dwgDisponible: true,
  destino: 'tmp',
};

describe('PaletsLote', () => {
  it('abre la primera línea del pedido con palet 1 y muestra el AR en la tabla', () => {
    const pedido = 'AR.26.06013';
    const pintar = (lineas: Lote['lineas']) => renderToStaticMarkup(
      <PaletsLote lote={{ ...loteMultiPalet, pedido, lineas, paletsOficina: null }} ocupado={false}
        sueltas={{}} onPalet={() => {}} onSueltas={() => {}} onAnadirManual={() => {}} />);
    expect(pintar([])).toMatch(/name="palet"[^>]+value="1"/);
    const html = pintar([{ ...loteMultiPalet.lineas[0], CodOrder: pedido, NumLine: 1, manual: true }]);
    expect(html).toContain('AR.26.06013<small>Línea 1');
    expect(html).not.toMatch(/Sin RPS|del lote|Todo el lote/);
  });

  it('indica que los grupos con varios palets se cortan juntos y los bultos se reparten en expedición', () => {
    const html = renderToStaticMarkup(
      <PaletsLote lote={loteMultiPalet} ocupado={false} sueltas={{}} onPalet={() => {}} onSueltas={() => {}} />,
    );
    expect(html).toContain('Palets 5 y 6');
    expect(html).toContain('Corte conjunto · bultos en expedición');
    expect(html).not.toContain('reparto pendiente');
  });

  it('marca las líneas a mano como «Sin RPS» con su botón para quitarlas', () => {
    const lote = { ...loteMultiPalet, paletsOficina: null, lineas: [{ ...loteMultiPalet.lineas[0], IDOrderLine: 'manual-x',
      CodOrder: 'SIN RPS', NumLine: 'M1', manual: true }] };
    const html = renderToStaticMarkup(<PaletsLote lote={lote} ocupado={false} sueltas={{}} onPalet={() => {}}
      onSueltas={() => {}} onAnadirManual={() => {}} onQuitarManual={() => {}} />);
    expect(html).toContain('Sin RPS');
    expect(html).toContain('Línea M1');
    expect(html).toContain('Quitar');
    expect(html).toContain('Añadir línea a mano');
  });

  it('en un lote vacío ofrece meter las líneas a mano', () => {
    const html = renderToStaticMarkup(<PaletsLote lote={{ ...loteMultiPalet, lineas: [] }} ocupado={false} sueltas={{}}
      onPalet={() => {}} onSueltas={() => {}} onAnadirManual={() => {}} />);
    expect(html).toContain('Añadir línea a mano');
  });
});

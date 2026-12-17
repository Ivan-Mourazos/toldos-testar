import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PdfPreviewToolbar } from './PdfPreviewToolbar';

const props = { zoom: 'height' as const, pageNumber: 1, onZoom: () => {}, onZoomStep: () => {}, onPage: () => {} };
it('una sola hoja conserva el zoom y elimina la navegación que ocupa espacio', () => {
  const html = renderToStaticMarkup(<PdfPreviewToolbar {...props} pageCount={1} heading={<strong>Hoja de taller</strong>} actions={<button>Cerrar vista previa</button>} />);
  expect(html).toContain('aria-label="Zoom del PDF"');
  expect(html).toContain('Página entera');
  expect(html).toContain('Ajustar al ancho');
  expect(html).toContain('Cerrar vista previa');
  expect(html).not.toContain('Página 1 de 1');
  expect(html).not.toContain('Ir a página del PDF');
  expect(html).not.toContain('Página anterior');
});
it('con el PDF abierto ofrece imprimir junto a las acciones; sin abrir, no', () => {
  const ready = renderToStaticMarkup(<PdfPreviewToolbar {...props} pageCount={2} onPrint={() => {}} actions={<button>Cerrar vista previa</button>} />);
  expect(ready).toContain('Imprimir');
  expect(ready.indexOf('Imprimir')).toBeLessThan(ready.indexOf('Cerrar vista previa'));
  const busy = renderToStaticMarkup(<PdfPreviewToolbar {...props} pageCount={2} onPrint={() => {}} printing />);
  expect(busy).toContain('Preparando…');
  expect(busy).toMatch(/<button[^>]*disabled=""[^>]*>.*Preparando…/);
  expect(renderToStaticMarkup(<PdfPreviewToolbar {...props} pageCount={2} />)).not.toContain('Imprimir');
});
it('varias hojas comparten una barra de zoom y navegación con los nombres accesibles existentes', () => {
  const html = renderToStaticMarkup(<PdfPreviewToolbar {...props} pageCount={3} pageNumber={2} zoom={150} />);
  expect(html.match(/class="pdf-carousel-toolbar"/g)).toHaveLength(1);
  expect(html).toContain('Página 2 de 3');
  expect(html).toContain('150 %');
  expect(html).toContain('aria-label="Página anterior"');
  expect(html).toContain('aria-label="Página siguiente"');
  expect(html).toContain('aria-label="Ir a página del PDF"');
  expect(html).toContain('aria-current="page" aria-label="Página 2"');
});
it('con muchas hojas enseña la primera, la última y las de alrededor, y no tapa Imprimir', () => {
  const html = renderToStaticMarkup(<PdfPreviewToolbar {...props} pageCount={41} pageNumber={13} onPrint={() => {}} />);
  for (const page of [1, 11, 12, 13, 14, 15, 41]) expect(html).toContain(`aria-label="Página ${page}"`);
  for (const page of [2, 10, 16, 30, 40]) expect(html).not.toContain(`aria-label="Página ${page}"`);
  expect(html.match(/…<\/span>/g)).toHaveLength(2);
  expect(html).toContain('Imprimir');
});
it('al principio y al final del PDF no deja un salto de una sola hoja', () => {
  const start = renderToStaticMarkup(<PdfPreviewToolbar {...props} pageCount={41} pageNumber={1} />);
  for (const page of [1, 2, 3, 4, 5, 41]) expect(start).toContain(`aria-label="Página ${page}"`);
  expect(start.match(/…<\/span>/g)).toHaveLength(1);
  const near = renderToStaticMarkup(<PdfPreviewToolbar {...props} pageCount={41} pageNumber={4} />);
  expect(near).toContain('aria-label="Página 2"');
  expect(near.match(/…<\/span>/g)).toHaveLength(1);
  // Hasta 7 hojas caben todas; con 12 ya ocuparían la barra hasta Imprimir.
  const all = renderToStaticMarkup(<PdfPreviewToolbar {...props} pageCount={7} pageNumber={4} />);
  expect(all).toContain('aria-label="Página 7"');
  expect(all).not.toContain('…</span>');
  const twelve = renderToStaticMarkup(<PdfPreviewToolbar {...props} pageCount={12} pageNumber={6} />);
  expect(twelve.match(/…<\/span>/g)).toHaveLength(2);
});

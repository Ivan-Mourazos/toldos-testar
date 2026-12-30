import React from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus, Printer } from 'lucide-react';

export type PdfZoom = 'height' | 'fit' | number;

// Con muchas hojas, todos los números no caben y tapaban Imprimir (AR2605907, 41 hojas): se ven la
// primera, la última y cinco alrededor de la actual. Un salto de una sola hoja se enseña con su número.
const ALL_PAGES_UP_TO = 7;
export function visiblePages(pageNumber: number, pageCount: number): Array<number | 'gap'> {
  if (pageCount <= ALL_PAGES_UP_TO) return Array.from({ length: pageCount }, (_, index) => index + 1);
  const start = Math.max(1, Math.min(pageNumber - 2, pageCount - 4));
  const end = start + 4;
  const pages: Array<number | 'gap'> = [];
  if (start > 1) pages.push(1);
  if (start === 3) pages.push(2);
  else if (start > 3) pages.push('gap');
  for (let page = start; page <= end; page++) pages.push(page);
  if (end === pageCount - 2) pages.push(pageCount - 1);
  else if (end < pageCount - 2) pages.push('gap');
  if (end < pageCount) pages.push(pageCount);
  return pages;
}

export function PdfPreviewToolbar({ heading, actions, zoom, pageNumber, pageCount, onZoom, onZoomStep, onPage, onPrint, printing = false }: {
  heading?: React.ReactNode;
  actions?: React.ReactNode;
  zoom: PdfZoom;
  pageNumber: number;
  pageCount: number;
  onZoom: (zoom: PdfZoom) => void;
  onZoomStep: (direction: number) => void;
  onPage: (page: number) => void;
  /** Sin él no hay botón de imprimir (el PDF aún no está abierto). */
  onPrint?: () => void;
  printing?: boolean;
}) {
  return <div className="pdf-carousel-toolbar">
    {heading && <div className="pdf-carousel-heading">{heading}</div>}
    <div className="pdf-carousel-zoom" role="group" aria-label="Zoom del PDF">
      <button type="button" className="tecla-3d" onClick={() => onZoom('height')} aria-pressed={zoom === 'height'}>Página entera</button>
      <button type="button" className="tecla-3d" onClick={() => onZoom('fit')} aria-pressed={zoom === 'fit'}>Ajustar al ancho</button>
      <button type="button" onClick={() => onZoomStep(-1)} aria-label="Reducir zoom"><Minus aria-hidden="true" /></button>
      <button type="button" onClick={() => onZoomStep(1)} aria-label="Ampliar zoom"><Plus aria-hidden="true" /></button>
      <span className="pdf-carousel-zoom-value">{zoom === 'height' ? 'Entera' : zoom === 'fit' ? 'Ancho' : `${zoom} %`}</span>
    </div>
    {pageCount > 1 && <div className="pdf-carousel-pagination">
      <div className="pdf-carousel-footer">
        <button type="button" onClick={() => onPage(pageNumber - 1)} disabled={pageNumber <= 1} aria-label="Página anterior"><ChevronLeft aria-hidden="true" /></button>
        <strong>Página {pageNumber} de {pageCount}</strong>
        <button type="button" onClick={() => onPage(pageNumber + 1)} disabled={pageNumber >= pageCount} aria-label="Página siguiente"><ChevronRight aria-hidden="true" /></button>
      </div>
      <nav className="pdf-carousel-pages" aria-label="Ir a página del PDF">
        {visiblePages(pageNumber, pageCount).map((page, index) => page === 'gap'
          ? <span key={`gap-${index}`} className="pdf-carousel-gap" aria-hidden="true">…</span>
          : <button key={page} type="button" aria-current={pageNumber === page ? 'page' : undefined} aria-label={`Página ${page}`} onClick={() => onPage(page)}>{page}</button>)}
      </nav>
    </div>}
    {(actions || onPrint) && <div className="pdf-carousel-actions">
      {onPrint && <button type="button" className="ghost-button" onClick={onPrint} disabled={printing} aria-busy={printing}>
        <Printer aria-hidden="true" />{printing ? 'Preparando…' : 'Imprimir'}
      </button>}
      {actions}
    </div>}
  </div>;
}

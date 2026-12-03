import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, RefreshCw, X } from 'lucide-react';
import type { ReviewPackage, RuleParameters } from '../types';
import { PdfPreviewViewer } from './PdfPreviewViewer';
import { CadPaginas } from './CadPaginas';
import { toldosConCorte } from './CorteLona';

type PreviewState = {
  source: string;
  refreshKey: number;
  status: 'loading' | 'ready' | 'error';
  url: string;
  error: string;
};

// Con onClose se abre ya a pantalla completa y al salir se cierra del todo (pedido
// abierto, rediseño 24/09/2026: Iván no quería un diálogo intermedio).
export function ReviewPlanteamientoPreview({ review, parameters, onClose }: {
  review: ReviewPackage;
  parameters: RuleParameters;
  onClose?: () => void;
}) {
  const pdfIndex = review.production?.files?.findIndex((file) => file.type === 'pdf') ?? -1;
  if (review.status === 'PRODUCED' && pdfIndex >= 0) {
    return <GeneratedReviewPreview review={review} pdfIndex={pdfIndex} onClose={onClose} />;
  }
  return <CalculatedReviewPreview review={review} order={review.order} parameters={parameters} onClose={onClose} />;
}

function GeneratedReviewPreview({ review, pdfIndex, onClose }: { review: ReviewPackage; pdfIndex: number; onClose?: () => void }) {
  const [selectedIndex, setSelectedIndex] = useState(pdfIndex);
  const files = review.production!.files;
  const file = files[selectedIndex];
  const url = `/api/reviews/${encodeURIComponent(review.orderCode)}/generated-files/${selectedIndex}`;

  return (
    <PreviewShell
      title="Vista previa de archivos generados"
      refreshing={false}
      onClose={onClose}
    >
      {({ heading, actions }) => <>
      {file.type !== 'pdf' && <header>{heading}{actions}</header>}
      <div className="generated-preview-selector" role="group" aria-label="Archivo que se muestra">
        {files.map((candidate, index) => (
          <button
            key={`${candidate.type}-${candidate.of || ''}-${candidate.filename}`}
            type="button"
            aria-pressed={index === selectedIndex}
            className={index === selectedIndex ? 'is-active' : ''}
            onClick={() => setSelectedIndex(index)}
          >
            <span>{candidate.type === 'pdf' ? 'PDF' : 'RPS'}</span>
            <strong>{candidate.type === 'pdf' ? 'Planteamiento' : `OF ${candidate.of || candidate.filename}`}</strong>
          </button>
        ))}
      </div>
      {file.type === 'pdf'
        ? <PdfPreviewViewer key={url} url={url} ariaLabel={`Vista previa de ${file.filename}`} heading={heading} actions={actions} />
        : <ReservationPreview key={url} url={url} filename={file.filename} />}
      </>}
    </PreviewShell>
  );
}

function ReservationPreview({ url, filename }: { url: string; filename: string }) {
  const [state, setState] = useState<{
    status: 'loading' | 'ready' | 'error';
    rows: string[][];
    source: string;
  }>({ status: 'loading', rows: [], source: '' });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function loadReservation() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || 'No se pudo abrir la reserva.');
        }
        const content = new TextDecoder('windows-1252').decode(await response.arrayBuffer());
        if (!active) return;
        const rows = content.replace(/^\uFEFF/, '').split(/\r?\n/)
          .filter((line) => line.trim())
          .map((line) => line.split('\t'));
        setState({ status: 'ready', rows, source: response.headers.get('X-Toldos-File-Source') || '' });
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        console.error('No se pudo abrir la reserva procesada:', error);
        setState({ status: 'error', rows: [], source: '' });
      }
    }
    void loadReservation();
    return () => { active = false; controller.abort(); };
  }, [url]);

  return (
    <div className="reservation-preview" aria-label={`Vista previa de ${filename}`} aria-live="polite">
      {state.status === 'loading' && <div className="reservation-preview-state">Abriendo la reserva…</div>}
      {state.status === 'error' && <div className="reservation-preview-state is-error">No se pudo mostrar esta reserva.</div>}
      {state.status === 'ready' && (
        <div className="reservation-preview-sheet">
          <header>
            <div><span>Reserva RPS</span><strong>{filename}</strong></div>
            <small>{state.source === 'processed' ? 'Recuperada de Procesados' : 'Archivo de subida'}</small>
          </header>
          <div className="reservation-preview-table-scroll">
            <table>
              <thead><tr>{(state.rows[0] || []).map((cell, index) => <th key={`${cell}-${index}`}>{cell}</th>)}</tr></thead>
              <tbody>{state.rows.slice(1).map((row, rowIndex) => (
                <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function CalculatedReviewPreview({ review, order, parameters, onClose }: {
  review: ReviewPackage;
  order: ReviewPackage['order'];
  parameters: RuleParameters;
  onClose?: () => void;
}) {
  const conCad = Boolean(review.orderCode && (toldosConCorte(order).length > 0 || review.corteConfirmado));
  const [vista, setVista] = useState<'datos' | 'cad'>(conCad && review.corteConfirmado ? 'cad' : 'datos');
  const [refreshKey, setRefreshKey] = useState(0);
  const [preview, setPreview] = useState<PreviewState>({ source: '', refreshKey: -1, status: 'loading', url: '', error: '' });
  const requestBody = useMemo(() => JSON.stringify({
    order: order.parameters ? order : { ...order, parameters }
  }), [order, parameters]);
  const visiblePreview = preview.source === requestBody && preview.refreshKey === refreshKey
    ? preview
    : { source: requestBody, refreshKey, status: 'loading' as const, url: '', error: '' };

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = '';
    let active = true;

    async function generatePreview() {
      try {
        const response = await fetch('/api/planteamiento', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
          signal: controller.signal
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || 'No se pudo generar la vista previa.');
        }
        const blob = await response.blob();
        if (!active || controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setPreview({ source: requestBody, refreshKey, status: 'ready', url: objectUrl, error: '' });
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        setPreview({
          source: requestBody,
          refreshKey,
          status: 'error',
          url: '',
          error: error instanceof Error ? error.message : 'No se pudo generar la vista previa.'
        });
      }
    }

    void generatePreview();
    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [refreshKey, requestBody]);

  return (
    <PreviewShell
      title="Vista previa del planteamiento"
      refreshing={vista === 'datos' && visiblePreview.status === 'loading'}
      retry={vista === 'datos' && visiblePreview.status === 'error'}
      onRefresh={() => setRefreshKey((value) => value + 1)}
      onClose={onClose}
    >
      {({ heading, actions }) => {
        const selector = conCad ? (
          <div className="orders-scope tira-3d glass-chip" role="group" aria-label="Contenido de la vista previa">
            <button type="button" className={vista === 'datos' ? 'pestana-activa' : undefined} aria-pressed={vista === 'datos'} onClick={() => setVista('datos')}>Hojas de datos</button>
            <button type="button" className={vista === 'cad' ? 'pestana-activa' : undefined} aria-pressed={vista === 'cad'} onClick={() => setVista('cad')}>Dibujo CAD</button>
          </div>
        ) : null;
        const accionesConSelector = <>{selector}{actions}</>;
        if (vista === 'cad' && conCad) {
          return (
            <CadPaginas
              orderCode={review.orderCode}
              order={order}
              estado={review.corteLona ?? null}
              version={review.updatedAt}
              dwgGuardado={Boolean(review.corteConfirmado && !review.corteNoRegenerado)}
              noRegenerado={review.corteNoRegenerado}
              enModal
              heading={heading}
              actions={accionesConSelector}
            />
          );
        }
        return <>
          {visiblePreview.status !== 'ready' && <header>{heading}{accionesConSelector}</header>}
          {visiblePreview.status === 'loading' && <div className="review-preview-placeholder">Preparando la vista previa…</div>}
          {visiblePreview.status === 'error' && <div className="review-preview-placeholder is-error" role="alert">{visiblePreview.error}</div>}
          {visiblePreview.status === 'ready' && visiblePreview.url && <PdfPreviewViewer key={visiblePreview.url} url={visiblePreview.url} heading={heading} actions={accionesConSelector} />}
        </>;
      }}
    </PreviewShell>
  );
}

export function PreviewShell({ title, refreshing, retry = false, onRefresh, onClose, children }: {
  title: string;
  refreshing: boolean;
  retry?: boolean;
  onRefresh?: () => void;
  onClose?: () => void;
  children: (toolbar: { heading: React.ReactNode; actions: React.ReactNode }) => React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(Boolean(onClose));
  const collapse = () => (onClose ? onClose() : setExpanded(false));
  const dialogRef = useRef<HTMLDialogElement>(null);
  const expandRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Antes de pintar: abierto ya a pantalla completa, no se ve un instante en línea.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!expanded) {
      dialog.open = true;
      return;
    }
    const previousOverflow = document.body.style.overflow;
    const expandButton = expandRef.current;
    dialog.open = false;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      dialog.close();
      dialog.open = true;
      document.body.style.overflow = previousOverflow;
      expandButton?.focus({ preventScroll: true });
    };
  }, [expanded]);

  // La cabecera pasa al visor al terminar la carga: conserva el foco del diálogo.
  useLayoutEffect(() => {
    if (expanded && !refreshing && (document.activeElement === document.body || document.activeElement === dialogRef.current)) {
      closeRef.current?.focus();
    }
  }, [expanded, refreshing]);

  return (
    <dialog ref={dialogRef} className="review-inline-preview" data-fluido="" role={expanded ? 'dialog' : 'region'} aria-modal={expanded || undefined} aria-label={title} aria-busy={refreshing}
      onCancel={(event) => { event.preventDefault(); collapse(); }}>
      {children({ heading: <strong>{title}</strong>, actions: <div className="review-preview-actions">
        {/* Solo cuando falla: la vista previa ya se rehace sola al cambiar el pedido (Iván, 16/10/2026). */}
        {retry && onRefresh && <button className="ghost-button" type="button" disabled={refreshing} onClick={onRefresh}>
          <RefreshCw aria-hidden="true" />Reintentar
        </button>}
        <button ref={expandRef} className="ghost-button" type="button" hidden={expanded} onClick={() => setExpanded(true)}>
          <Maximize2 aria-hidden="true" />Pantalla completa
        </button>
        <button ref={closeRef} className="icon-button" type="button" hidden={!expanded} onClick={collapse} aria-label={onClose ? "Cerrar vista previa" : "Cerrar pantalla completa"}>
          <X aria-hidden="true" />
        </button>
        </div> })}
    </dialog>
  );
}

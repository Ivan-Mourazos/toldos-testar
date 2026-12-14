import React, { useLayoutEffect, useRef } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { enUnRenglon, useAltoAjustado } from '../hooks/useAltoAjustado';
import { useReadMode } from './ReadMode';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Cada línea en un área que crece a los renglones que ocupe, para leerla entera (remolques). */
  ajustarTexto?: boolean;
};

// En lectura (ReadModeContext, que dan la ficha del toldo y la cabecera del pedido) es una
// nota; al editar, una lista de líneas.
export function ObservationLines({ label, value, onChange, ajustarTexto = false }: Props) {
  const reading = useReadMode();
  const lines = observationLines(value);
  const listRef = useRef<HTMLDivElement>(null);
  // La línea que acaba de abrir Intro recibe el foco al pintarse, antes de la tecla siguiente:
  // con requestAnimationFrame, al escribir deprisa la primera letra caía en la línea anterior
  // («PRIMERAS» / «EGUNDA», revisión del 16/10/2026).
  const pendingFocus = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (pendingFocus.current === null) return;
    const target = listRef.current?.querySelector<HTMLElement>(`[data-observation-line="${pendingFocus.current}"]`);
    if (!target) return;
    pendingFocus.current = null;
    target.focus();
  });
  const isEmpty = lines.every((line) => !line.trim());

  // Ficha de lectura del toldo (rediseño 3 §1): nota amarilla si hay texto, línea gris si
  // no. Las observaciones de tela del pedido, en la cabecera, se leen igual (§3).
  if (reading) {
    return (
      <div className={`read-note${isEmpty ? '' : ' has-text'}`} data-group="notas">
        <span className="read-label">{label}</span>
        {isEmpty ? <p className="read-empty">Sin observaciones</p> : (
          <p>{lines.filter((line) => line.trim()).map((line, index) => <React.Fragment key={index}>{index > 0 && <br />}{line}</React.Fragment>)}</p>
        )}
      </div>
    );
  }

  function updateLine(index: number, nextValue: string) {
    const next = [...lines];
    next[index] = nextValue;
    onChange(next.join('\n'));
  }

  function addLine(afterIndex = lines.length - 1) {
    const next = [...lines];
    next.splice(afterIndex + 1, 0, '');
    pendingFocus.current = afterIndex + 1;
    onChange(next.join('\n'));
  }

  function removeLine(index: number) {
    if (lines.length === 1) {
      onChange('');
      return;
    }
    onChange(lines.filter((_, lineIndex) => lineIndex !== index).join('\n'));
  }

  return (
    <section className="observation-lines zona-interna" aria-label={label}>
      <header className="observation-lines-header">
        <span className="form-seccion-titulo">{label}</span>
        <button type="button" onClick={() => addLine()}>
          <Plus aria-hidden="true" />Añadir línea
        </button>
      </header>
      <div className="observation-lines-list" ref={listRef}>
        {lines.map((line, index) => (
          <div className="observation-line" key={index}>
            <span className="observation-line-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            {ajustarTexto ? (
              <LineaAjustada
                index={index} line={line} label={label}
                onChange={(next) => updateLine(index, next)} onEnter={() => addLine(index)}
              />
            ) : (
              <input
                type="text"
                data-observation-line={index}
                value={line}
                aria-label={`${label}, línea ${index + 1}`}
                placeholder="Escribe una observación"
                onChange={(event) => updateLine(index, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  event.preventDefault();
                  addLine(index);
                }}
              />
            )}
            <button
              type="button"
              className="observation-line-remove"
              aria-label={`Eliminar ${label.toLowerCase()}, línea ${index + 1}`}
              onClick={() => removeLine(index)}
              disabled={lines.length === 1 && !line}
            >
              <Trash2 aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

// La misma línea en un área de texto que crece: Intro sigue abriendo la línea siguiente, y lo
// pegado con saltos queda en esta.
function LineaAjustada({ index, line, label, onChange, onEnter }: {
  index: number; line: string; label: string; onChange: (value: string) => void; onEnter: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useAltoAjustado(ref, line);
  return (
    <textarea
      ref={ref}
      rows={1}
      className="observation-line-texto"
      data-observation-line={index}
      value={line}
      aria-label={`${label}, línea ${index + 1}`}
      placeholder="Escribe una observación"
      onChange={(event) => onChange(enUnRenglon(event.target.value))}
      onKeyDown={(event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        onEnter();
      }}
    />
  );
}

export function observationLines(value: string) {
  const normalized = String(value || '').replace(/\r\n?/g, '\n');
  return normalized.split('\n');
}

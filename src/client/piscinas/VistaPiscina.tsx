import React from 'react';
import type { AvisoPiscina } from '../../piscinas/tipos.ts';

export interface VistaPiscinaProps {
  letra: string;
  svg: string | null;
  avisos: AvisoPiscina[];
  cargando: boolean;
  error: string | null;
  onReintentar: () => void;
}

/** Los que la ficha ya enseña junto a su campo: encima de la hoja solo van los demás. */
const EN_LA_FICHA = new Set(['lona', 'medidas', 'lados', 'diagonal', 'diagonal-no-cuadra', 'no-cierra', 'se-cruza', 'refuerzo', 'rejilla-medidas', 'rejilla-fuera']);

/** Los errores van siempre antes que los avisos, manteniendo el orden de cada grupo. */
export function ordenarAvisosPiscina(avisos: AvisoPiscina[]): AvisoPiscina[] {
  const errores: AvisoPiscina[] = [];
  const notas: AvisoPiscina[] = [];
  for (const aviso of avisos) {
    if (aviso.nivel === 'error') errores.push(aviso);
    else notas.push(aviso);
  }
  return [...errores, ...notas];
}

export function urlSvgDatos(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function VistaPiscina({ letra, svg, avisos, cargando, error, onReintentar }: VistaPiscinaProps) {
  const ordenados = ordenarAvisosPiscina(avisos.filter(a => !EN_LA_FICHA.has(a.codigo)));

  return (
    <section
      className="piscina-vista panel panel-vidrio"
      aria-label={`Vista previa de la lona ${letra}`}
      aria-busy={cargando || undefined}
    >
      {ordenados.length > 0 && (
        <ul className="piscina-vista-avisos" aria-label="Comprobaciones de la lona">
          {ordenados.map((aviso, i) => (
            <li
              key={`${aviso.codigo}-${i}`}
              className={`piscina-aviso${aviso.nivel === 'error' ? ' es-error' : ''}`}
              role={aviso.nivel === 'error' ? 'alert' : 'status'}
            >
              {aviso.texto}
            </li>
          ))}
        </ul>
      )}

      {error && (
        <div className="piscina-vista-error" role="alert">
          <p>{error}</p>
          <button type="button" className="ghost-button" onClick={onReintentar}>
            Volver a intentar
          </button>
        </div>
      )}

      {svg ? (
        <div className={`piscina-vista-hoja hoja-3d${cargando ? ' is-cargando' : ''}`}>
          <img src={urlSvgDatos(svg)} alt={`Plano de la lona ${letra}`} />
        </div>
      ) : !error ? (
        <p className="piscina-vista-vacia">
          {cargando ? 'Preparando la vista previa…' : 'Escribe las medidas para ver el plano.'}
        </p>
      ) : null}
    </section>
  );
}

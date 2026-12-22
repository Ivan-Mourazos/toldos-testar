import React, { useId } from 'react';
import { caja, contornoForma, letraEsquina, superficie } from '../../piscinas/geometria.ts';
import type { AvisoPiscina, Diagonal, FormaPiscina, Punto } from '../../piscinas/tipos.ts';
import { SelectField } from '../components/SelectField';
import { InputDecimal } from '../remolques/InputDecimal';

export type FormaPoligono = Extract<FormaPiscina, { tipo: 'poligono' }>;

export interface CamposPoligonoProps {
  forma: FormaPoligono;
  ladoCasa: number | null;
  onChange: (forma: FormaPoligono) => void;
  avisos?: AvisoPiscina[];
  soloLectura?: boolean;
}

export const LADOS_MIN = 3;
export const LADOS_MAX = 12;

const OPCIONES_LADOS = Array.from({ length: LADOS_MAX - LADOS_MIN + 1 }, (_, i) => String(LADOS_MIN + i));

export function nombreLadoPoligono(indice: number, totalLados: number): string {
  return letraEsquina(indice) + letraEsquina((indice + 1) % totalLados);
}

export function nombreDiagonal(desde: number, hasta: number): string {
  return letraEsquina(desde) + letraEsquina(hasta);
}

export function poligonoPorDefecto(n = 4): FormaPoligono {
  const lados = Math.max(LADOS_MIN, Math.min(LADOS_MAX, Math.round(n)));
  return {
    tipo: 'poligono',
    lados: Array.from({ length: lados }, () => 0),
    diagonales: Array.from({ length: Math.max(0, lados - 3) }, (_, i) => ({ desde: 0, hasta: i + 2, medida: 0 })),
  };
}

function sonVecinas(a: number, b: number, n: number): boolean {
  const dif = Math.abs(a - b);
  return dif === 0 || dif === 1 || dif === n - 1;
}

export function esDiagonalBase(d: Pick<Diagonal, 'desde' | 'hasta'>, n: number): boolean {
  return (d.desde === 0 && d.hasta >= 2 && d.hasta <= n - 2)
    || (d.hasta === 0 && d.desde >= 2 && d.desde <= n - 2);
}

function mismoPar(a: Pick<Diagonal, 'desde' | 'hasta'>, b: Pick<Diagonal, 'desde' | 'hasta'>): boolean {
  return (a.desde === b.desde && a.hasta === b.hasta) || (a.desde === b.hasta && a.hasta === b.desde);
}

export function cambiarNumeroLados(forma: FormaPoligono, nuevoN: number): FormaPoligono {
  const n = Math.max(LADOS_MIN, Math.min(LADOS_MAX, Math.round(nuevoN)));
  const lados = Array.from({ length: n }, (_, i) => forma.lados[i] ?? 0);

  const base: Diagonal[] = [];
  for (let hasta = 2; hasta <= n - 2; hasta++) {
    const previa = forma.diagonales.find(d => mismoPar(d, { desde: 0, hasta }));
    base.push({ desde: 0, hasta, medida: previa?.medida ?? 0 });
  }

  const comprobacion: Diagonal[] = [];
  for (const d of forma.diagonales) {
    if (d.desde >= n || d.hasta >= n || sonVecinas(d.desde, d.hasta, n)) continue;
    if (esDiagonalBase(d, n)) continue;
    if (comprobacion.some(x => mismoPar(x, d))) continue;
    const [desde, hasta] = d.desde < d.hasta ? [d.desde, d.hasta] : [d.hasta, d.desde];
    comprobacion.push({ desde, hasta, medida: d.medida });
  }

  return { tipo: 'poligono', lados, diagonales: [...base, ...comprobacion] };
}

export function paresComprobacionDisponibles(
  n: number,
  actuales: Diagonal[],
  incluir?: Pick<Diagonal, 'desde' | 'hasta'>,
): Array<{ desde: number; hasta: number }> {
  const pares: Array<{ desde: number; hasta: number }> = [];
  for (let desde = 1; desde < n; desde++) {
    for (let hasta = desde + 2; hasta < n; hasta++) {
      if (sonVecinas(desde, hasta, n)) continue;
      const par = { desde, hasta };
      if (incluir && mismoPar(par, incluir)) {
        pares.push(par);
        continue;
      }
      if (!actuales.some(d => mismoPar(d, par))) pares.push(par);
    }
  }
  return pares;
}

/** Índices de esquinas que entran hacia dentro (ángulo interior > 180°). */
export function esquinasEntrantes(puntos: Punto[]): number[] {
  const n = puntos.length;
  if (n < 4) return [];
  const area = superficie(puntos);
  if (Math.abs(area) < 1e-6) return [];
  const signo = area > 0 ? 1 : -1;
  const entrantes: number[] = [];
  for (let i = 0; i < n; i++) {
    const prev = puntos[(i - 1 + n) % n];
    const curr = puntos[i];
    const next = puntos[(i + 1) % n];
    const cruz = (curr[0] - prev[0]) * (next[1] - curr[1]) - (curr[1] - prev[1]) * (next[0] - curr[0]);
    if (signo * cruz < -1e-4) entrantes.push(i);
  }
  return entrantes;
}

/** Devuelve las esquinas entrantes si hay más de una y falta una diagonal de comprobación con medida. */
export function faltaDiagonalComprobacion(forma: FormaPoligono, puntos: Punto[]): number[] {
  const entrantes = esquinasEntrantes(puntos);
  if (entrantes.length <= 1) return [];
  const n = forma.lados.length;
  const hayComprobacion = forma.diagonales.some(d => !esDiagonalBase(d, n) && d.medida > 0);
  return hayComprobacion ? [] : entrantes;
}

function normalizar([x, y]: Punto): Punto {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}

function CroquisPoligono({
  forma,
  puntos,
  ladoCasa,
  errorTexto,
}: {
  forma: FormaPoligono;
  puntos: Punto[];
  ladoCasa: number | null;
  errorTexto: string | null;
}) {
  if (!puntos.length) {
    return (
      <div className="piscina-croquis-vacio" role="status">
        <p>{errorTexto ?? 'Escribe los lados y diagonales para ver el croquis.'}</p>
      </div>
    );
  }

  const n = puntos.length;
  const sentido = superficie(puntos) >= 0 ? 1 : -1;
  const svgPuntos: Punto[] = puntos.map(([x, y]) => [x, -y]);
  const { x0, y0, x1, y1 } = caja(svgPuntos);
  const ancho = Math.max(1, x1 - x0);
  const alto = Math.max(1, y1 - y0);
  const dim = Math.max(ancho, alto);
  const margen = dim * 0.18;
  const radioVertice = dim * 0.014;
  const tamanoLetra = dim * 0.068;
  const desplazamientoLetra = dim * 0.09;

  // Bisectriz exterior en coordenadas matemáticas (antihorario → exterior a la derecha).
  const normales = puntos.map((p, i): Punto => {
    const q = puntos[(i + 1) % n];
    const [ux, uy] = normalizar([q[0] - p[0], q[1] - p[1]]);
    return [uy * sentido, -ux * sentido];
  });
  const etiquetas: Punto[] = svgPuntos.map(([sx, sy], i) => {
    const prev = normales[(i - 1 + n) % n];
    const next = normales[i];
    const suma: Punto = [prev[0] + next[0], prev[1] + next[1]];
    const [bx, by] = Math.hypot(suma[0], suma[1]) < 1e-6 ? next : normalizar(suma);
    return [sx + bx * desplazamientoLetra, sy - by * desplazamientoLetra];
  });

  const diagonalesBase = Array.from({ length: Math.max(0, n - 3) }, (_, i) => i + 2);
  const diagonalesExtra = forma.diagonales.filter(
    d => !esDiagonalBase(d, n) && d.medida > 0 && d.desde < n && d.hasta < n,
  );

  return (
    <svg
      className="piscina-croquis-svg"
      role="img"
      aria-label={`Croquis del polígono de ${n} lados`}
      viewBox={`${x0 - margen} ${y0 - margen} ${ancho + 2 * margen} ${alto + 2 * margen}`}
    >
      {diagonalesBase.map(hasta => (
        <line
          key={`base-${hasta}`}
          className="piscina-croquis-diagonal"
          x1={svgPuntos[0][0]}
          y1={svgPuntos[0][1]}
          x2={svgPuntos[hasta][0]}
          y2={svgPuntos[hasta][1]}
          vectorEffect="non-scaling-stroke"
        />
      ))}

      {diagonalesExtra.map(d => (
        <line
          key={`extra-${d.desde}-${d.hasta}`}
          className="piscina-croquis-comprobacion"
          x1={svgPuntos[d.desde][0]}
          y1={svgPuntos[d.desde][1]}
          x2={svgPuntos[d.hasta][0]}
          y2={svgPuntos[d.hasta][1]}
          vectorEffect="non-scaling-stroke"
        />
      ))}

      <polygon
        className="piscina-croquis-contorno"
        points={svgPuntos.map(([x, y]) => `${x},${y}`).join(' ')}
        vectorEffect="non-scaling-stroke"
      />

      {ladoCasa != null && ladoCasa >= 0 && ladoCasa < n && (
        <line
          className="piscina-croquis-casa"
          x1={svgPuntos[ladoCasa][0]}
          y1={svgPuntos[ladoCasa][1]}
          x2={svgPuntos[(ladoCasa + 1) % n][0]}
          y2={svgPuntos[(ladoCasa + 1) % n][1]}
          vectorEffect="non-scaling-stroke"
        />
      )}

      {svgPuntos.map(([x, y], i) => (
        <g key={`esquina-${i}`}>
          <circle className="piscina-croquis-vertice" cx={x} cy={y} r={radioVertice} />
          <text
            className="piscina-croquis-letra"
            x={etiquetas[i][0]}
            y={etiquetas[i][1]}
            fontSize={tamanoLetra}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {letraEsquina(i)}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function CamposPoligono({ forma, ladoCasa, onChange, avisos = [], soloLectura = false }: CamposPoligonoProps) {
  const baseId = useId();
  const n = Math.max(LADOS_MIN, forma.lados.length);
  const { puntos, avisos: avisosGeometria } = contornoForma(forma);
  const entrantesSinComprobacion = faltaDiagonalComprobacion(forma, puntos);

  // Avisos locales de geometría + avisos del servidor sin duplicar el mismo texto.
  const avisosPoligono: AvisoPiscina[] = [...avisosGeometria];
  for (const a of avisos) {
    if (['medidas', 'lados', 'diagonal', 'no-cierra', 'se-cruza', 'diagonal-no-cuadra'].includes(a.codigo)
      && !avisosPoligono.some(x => x.texto === a.texto)) {
      avisosPoligono.push(a);
    }
  }

  const diagonalesBase = Array.from({ length: Math.max(0, n - 3) }, (_, i) => {
    const hasta = i + 2;
    const encontrada = forma.diagonales.find(d => mismoPar(d, { desde: 0, hasta }));
    return { desde: 0, hasta, medida: encontrada?.medida ?? 0 };
  });

  const diagonalesExtra = forma.diagonales.filter(d => !esDiagonalBase(d, n));
  const paresDisponibles = paresComprobacionDisponibles(n, forma.diagonales);

  const emitirDiagonales = (base: Diagonal[], extra: Diagonal[]) => {
    onChange({ ...forma, diagonales: [...base, ...extra] });
  };

  const cambiarLado = (indice: number, valor: number | null) => {
    const lados = Array.from({ length: n }, (_, i) => (i === indice ? (valor ?? 0) : (forma.lados[i] ?? 0)));
    onChange({ ...forma, lados });
  };

  const cambiarDiagonalBase = (hasta: number, valor: number | null) => {
    const nuevaBase = diagonalesBase.map(d => (d.hasta === hasta ? { ...d, medida: valor ?? 0 } : d));
    emitirDiagonales(nuevaBase, diagonalesExtra);
  };

  const anadirComprobacion = () => {
    const primero = paresDisponibles[0];
    if (!primero) return;
    emitirDiagonales(diagonalesBase, [...diagonalesExtra, { desde: primero.desde, hasta: primero.hasta, medida: 0 }]);
  };

  const cambiarComprobacionPar = (idx: number, clave: string) => {
    const [desde, hasta] = clave.split('-').map(Number);
    if (!Number.isInteger(desde) || !Number.isInteger(hasta)) return;
    const nuevaExtra = diagonalesExtra.map((d, i) => (i === idx ? { ...d, desde, hasta } : d));
    emitirDiagonales(diagonalesBase, nuevaExtra);
  };

  const cambiarComprobacionMedida = (idx: number, valor: number | null) => {
    const nuevaExtra = diagonalesExtra.map((d, i) => (i === idx ? { ...d, medida: valor ?? 0 } : d));
    emitirDiagonales(diagonalesBase, nuevaExtra);
  };

  const quitarComprobacion = (idx: number) => {
    emitirDiagonales(diagonalesBase, diagonalesExtra.filter((_, i) => i !== idx));
  };

  const errorDeLado = (nombre: string) =>
    avisosPoligono.find(a => a.codigo === 'medidas' && a.texto.includes(`lado ${nombre}`));

  const avisoDeDiagonal = (nombre: string) =>
    avisosPoligono.find(a => (a.codigo === 'diagonal' || a.codigo === 'diagonal-no-cuadra') && a.texto.includes(`diagonal ${nombre}`));

  const primerError = avisosPoligono.find(a => a.nivel === 'error')?.texto ?? null;
  const avisosGenerales = avisosPoligono.filter(a => a.codigo === 'no-cierra' || a.codigo === 'se-cruza' || a.codigo === 'lados');
  const avisosDiagonalesMal = avisosPoligono.filter(a => a.codigo === 'diagonal-no-cuadra');

  return (
    <div className="piscina-poligono">
      <div className="piscina-poligono-cabecera">
        <SelectField
          label="Número de lados"
          value={String(n)}
          options={OPCIONES_LADOS}
          onChange={v => onChange(cambiarNumeroLados(forma, Number(v)))}
        />
      </div>

      <div className="piscina-poligono-cuerpo">
        <div className="piscina-poligono-tablas">
          <table className="piscina-tabla-medidas">
            <thead>
              <tr>
                <th scope="col">Lado</th>
                <th scope="col">Medida (cm)</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: n }, (_, i) => {
                const nombre = nombreLadoPoligono(i, n);
                const inputId = `${baseId}-lado-${i}`;
                const err = errorDeLado(nombre);
                const errId = `${inputId}-err`;
                return (
                  <tr key={nombre}>
                    <th scope="row">
                      <label htmlFor={inputId}>Lado {nombre}</label>
                    </th>
                    <td>
                      <InputDecimal
                        id={inputId}
                        value={forma.lados[i] || null}
                        aria-invalid={Boolean(err) || undefined}
                        aria-describedby={err ? errId : undefined}
                        onValor={valor => cambiarLado(i, valor)}
                      />
                      {err && <small id={errId} className="piscina-campo-error" role="alert">{err.texto}</small>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {diagonalesBase.length > 0 && (
            <table className="piscina-tabla-medidas">
              <thead>
                <tr>
                  <th scope="col">Diagonal desde A</th>
                  <th scope="col">Medida (cm)</th>
                </tr>
              </thead>
              <tbody>
                {diagonalesBase.map(d => {
                  const nombre = nombreDiagonal(d.desde, d.hasta);
                  const inputId = `${baseId}-diag-${d.hasta}`;
                  const aviso = avisoDeDiagonal(nombre);
                  const avisoId = `${inputId}-err`;
                  return (
                    <tr key={nombre}>
                      <th scope="row">
                        <label htmlFor={inputId}>Diagonal {nombre}</label>
                      </th>
                      <td>
                        <InputDecimal
                          id={inputId}
                          value={d.medida || null}
                          aria-invalid={Boolean(aviso) || undefined}
                          aria-describedby={aviso ? avisoId : undefined}
                          onValor={valor => cambiarDiagonalBase(d.hasta, valor)}
                        />
                        {aviso && (
                          <small
                            id={avisoId}
                            className={aviso.nivel === 'error' ? 'piscina-campo-error' : 'piscina-campo-aviso'}
                            role={aviso.nivel === 'error' ? 'alert' : 'status'}
                          >
                            {aviso.texto}
                          </small>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {diagonalesExtra.length > 0 && (
            <div className="piscina-comprobaciones">
              <h4>Diagonales de comprobación</h4>
              {diagonalesExtra.map((d, idx) => {
                const nombre = nombreDiagonal(d.desde, d.hasta);
                const inputId = `${baseId}-comp-${idx}`;
                const aviso = avisoDeDiagonal(nombre);
                const avisoId = `${inputId}-err`;
                const opcionesPar = paresComprobacionDisponibles(n, forma.diagonales, d);
                return (
                  <div className="piscina-comprobacion-fila" key={`${d.desde}-${d.hasta}-${idx}`}>
                    <SelectField
                      label={`Esquinas ${idx + 1}`}
                      value={`${d.desde}-${d.hasta}`}
                      options={opcionesPar.map(p => `${p.desde}-${p.hasta}`)}
                      optionLabel={clave => {
                        const [a, b] = clave.split('-').map(Number);
                        return nombreDiagonal(a, b);
                      }}
                      onChange={clave => cambiarComprobacionPar(idx, clave)}
                    />
                    <label className="form-campo" htmlFor={inputId}>
                      <span>Diagonal {nombre} (cm)</span>
                      <InputDecimal
                        id={inputId}
                        value={d.medida || null}
                        aria-invalid={Boolean(aviso) || undefined}
                        aria-describedby={aviso ? avisoId : undefined}
                        onValor={valor => cambiarComprobacionMedida(idx, valor)}
                      />
                    </label>
                    {!soloLectura && (
                      <button
                        type="button"
                        className="ghost-button"
                        aria-label={`Quitar diagonal ${nombre}`}
                        onClick={() => quitarComprobacion(idx)}
                      >
                        Quitar
                      </button>
                    )}
                    {aviso && (
                      <p id={avisoId} className="piscina-campo-aviso piscina-comprobacion-aviso" role="status">
                        {aviso.texto}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {!soloLectura && n >= 4 && (
            <button
              type="button"
              className="ghost-button"
              disabled={paresDisponibles.length === 0}
              onClick={anadirComprobacion}
            >
              Añadir diagonal de comprobación
            </button>
          )}
        </div>

        <div className="piscina-croquis">
          <CroquisPoligono forma={forma} puntos={puntos} ladoCasa={ladoCasa} errorTexto={primerError} />
        </div>
      </div>

      {entrantesSinComprobacion.length > 0 && (
        <p className="piscina-aviso" role="status">
          Hay más de una esquina hacia dentro ({entrantesSinComprobacion.map(letraEsquina).join(', ')}). Añade una diagonal de comprobación para asegurar la forma.
        </p>
      )}

      {avisosGenerales.map((aviso, i) => (
        <p key={`${aviso.codigo}-${i}`} className="piscina-aviso es-error" role="alert">
          {aviso.texto}
        </p>
      ))}

      {avisosDiagonalesMal.map((aviso, i) => {
        // Si ya se mostró en la fila de su diagonal, no hace falta repetirlo salvo si no coincidió ninguna fila.
        const yaEnFila = [...diagonalesBase, ...diagonalesExtra].some(d => aviso.texto.includes(`diagonal ${nombreDiagonal(d.desde, d.hasta)}`));
        if (yaEnFila) return null;
        return (
          <p key={`diag-mal-${i}`} className="piscina-aviso" role="status">
            {aviso.texto}
          </p>
        );
      })}
    </div>
  );
}

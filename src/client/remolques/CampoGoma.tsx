import React, { useId, useMemo } from 'react';
import { nombreGoma, SIN_GOMA, type Goma, type GomaElegida } from '../../remolques/calc/goma.ts';
import { CampoSelect, type Opcion } from './Campos';
import { InputDecimal } from './InputDecimal';

// Goma perimetral (diseño 17/12/2026): desplegable con «Sin goma» y las gomas de RPS, junto a los
// metros calculados (editables a mano con vuelta a la calculada) y el total cuando hay varias unidades.

export interface CampoGomaProps {
  value?: GomaElegida;
  gomas: readonly Goma[];
  metrosCalculados: number | null;
  cantidad?: number;
  error?: string;
  errorMetros?: string;
  delCliente?: boolean;
  onChange: (goma: GomaElegida) => void;
}

/** «Sin goma» primero y cada goma como «Blanco · 6 mm». */
export function opcionesGoma(gomas: readonly Goma[]): Opcion[] {
  return [
    { value: SIN_GOMA, label: 'Sin goma' },
    ...gomas.map((g) => ({ value: g.codigo, label: nombreGoma(g) })),
  ];
}

/** Al cambiar la goma: «Sin goma» quita los metros a mano; otra goma conserva los escritos a mano. */
export function elegirGoma(actual: GomaElegida | undefined, codigo: string): GomaElegida {
  if (!codigo || codigo === SIN_GOMA) return { codigo };
  return actual?.metrosManual !== undefined
    ? { codigo, metrosManual: actual.metrosManual }
    : { codigo };
}

/** Al teclear en metros: con cálculo, vaciar deja 0 para avisar sin saltar al calculado; sin cálculo, quita el campo. */
export function escribirMetrosGoma(
  actual: GomaElegida | undefined,
  metros: number | null,
  hayCalculados: boolean,
): GomaElegida {
  const codigo = actual?.codigo ?? '';
  if (metros == null) return hayCalculados ? { codigo, metrosManual: 0 } : { codigo };
  return { codigo, metrosManual: metros };
}

/** Quita el valor escrito a mano para volver a los metros calculados. */
export function volverAMetrosCalculados(actual: GomaElegida | undefined): GomaElegida {
  return { codigo: actual?.codigo ?? '' };
}

const fmtTotal = (n: number) => Number(n.toFixed(6)).toLocaleString('es-ES');

export function CampoGoma({
  value, gomas, metrosCalculados, cantidad = 1, error, errorMetros, delCliente, onChange,
}: CampoGomaProps) {
  const metrosLabelId = useId();
  const errorMetrosId = useId();
  const opciones = useMemo(() => opcionesGoma(gomas), [gomas]);

  const codigo = value?.codigo ?? '';
  const llevaGoma = Boolean(codigo && codigo !== SIN_GOMA);
  const esManual = llevaGoma && value?.metrosManual !== undefined;
  const valorMostrado = !llevaGoma
    ? undefined
    : esManual
      ? (value!.metrosManual! > 0 ? value!.metrosManual : undefined)
      : (metrosCalculados ?? undefined);
  const metrosEfectivos = !llevaGoma
    ? null
    : esManual
      ? (value!.metrosManual! > 0 ? value!.metrosManual! : null)
      : (metrosCalculados != null && metrosCalculados > 0 ? metrosCalculados : null);
  const totalTexto = metrosEfectivos != null && Number.isFinite(cantidad) && cantidad > 1
    ? `${fmtTotal(metrosEfectivos * cantidad)} m en total`
    : null;

  return (
    <div className="rem-fila rem-span-4">
      <CampoSelect
        name="goma"
        span={2}
        label="Goma"
        value={codigo}
        opciones={opciones}
        sinElegir="Elige la goma…"
        error={error}
        delCliente={delCliente}
        onChange={(nuevo) => onChange(elegirGoma(value, nuevo))}
      />
      <div className={`field rem-campo rem-span-2${errorMetros ? ' is-invalido' : ''}`}>
        <span id={metrosLabelId}>Metros</span>
        <InputDecimal
          name="gomaMetros"
          data-campo="gomaMetros"
          disabled={!llevaGoma}
          aria-labelledby={metrosLabelId}
          aria-invalid={Boolean(errorMetros)}
          aria-describedby={errorMetros ? errorMetrosId : undefined}
          value={valorMostrado}
          onValor={(metros) => onChange(escribirMetrosGoma(value, metros, metrosCalculados != null))}
        />
        <div className="rem-campo-detalle">
          {errorMetros && <small id={errorMetrosId} className="rem-error">{errorMetros}</small>}
          {esManual && (
            <small style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 8px', color: 'var(--text-muted)', fontSize: '11px', lineHeight: 1.35 }}>
              <span>a mano</span>
              {metrosCalculados != null && (
                <button
                  type="button"
                  className="rem-enlace"
                  onClick={() => onChange(volverAMetrosCalculados(value))}
                >
                  Volver a la calculada
                </button>
              )}
            </small>
          )}
          {totalTexto && (
            <small style={{ color: 'var(--text-muted)', fontSize: '11px', lineHeight: 1.35 }}>
              {totalTexto}
            </small>
          )}
        </div>
      </div>
    </div>
  );
}

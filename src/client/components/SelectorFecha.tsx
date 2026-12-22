import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  DIAS_SEMANA,
  DIAS_SEMANA_LARGOS,
  MESES,
  MESES_CORTOS,
  anoDe,
  calcularPosicionPopover,
  diaDe,
  esIsoValida,
  etiquetaAccesibleDia,
  formatearFechaMostrar,
  hoyIso,
  leerFechaEscrita,
  mesDe,
  moverDiaPorTecla,
  nombreMes,
  primerDiaDelMes,
  primeroDe,
  semanasDelMes,
  sumarMeses,
} from './calendario';
import '../coordina/selector-fecha.css';

export const MENSAJE_ERROR_FECHA = 'Escribe la fecha como 22/12/2026';
const ANCHO_POPOVER = 268;
const ALTO_ESTIMADO_POPOVER = 304;

export type ResolucionTextoFecha =
  | { estado: 'valido'; valor: string; texto: string; cambio: boolean }
  | { estado: 'invalido' };

/**
 * Decide qué pasa al validar lo escrito (al salir del campo o pulsar Intro).
 * Si el campo es `required` y se vacía, recupera el valor anterior sin avisar de error ni cambiar nada.
 */
export function resolverTextoFecha(
  texto: string,
  valorActual: string,
  required: boolean,
  referenciaIso = hoyIso(),
): ResolucionTextoFecha {
  const parseada = leerFechaEscrita(texto, referenciaIso);
  if (parseada === null) return { estado: 'invalido' };
  if (parseada === '') {
    if (required) {
      return {
        estado: 'valido',
        valor: valorActual,
        texto: formatearFechaMostrar(valorActual),
        cambio: false,
      };
    }
    return { estado: 'valido', valor: '', texto: '', cambio: valorActual !== '' };
  }
  return {
    estado: 'valido',
    valor: parseada,
    texto: formatearFechaMostrar(parseada),
    cambio: parseada !== valorActual,
  };
}

export interface PanelCalendarioProps {
  valor: string;
  hoy: string;
  mesVisible: string;
  diaFocado: string;
  vistaMeses: boolean;
  required: boolean;
  onCambiarMes: (nuevoMes: string) => void;
  onAlternarVistaMeses: () => void;
  onElegirMes: (mes: number) => void;
  onElegirDia: (isoDia: string) => void;
  onMoverFocoDia: (isoDia: string) => void;
  onElegirHoy: () => void;
  onBorrar: () => void;
}

/** Contenido interior del calendario: cabecera, rejilla de 6 semanas o 12 meses y pie. */
export function PanelCalendario({
  valor,
  hoy,
  mesVisible,
  diaFocado,
  vistaMeses,
  required,
  onCambiarMes,
  onAlternarVistaMeses,
  onElegirMes,
  onElegirDia,
  onMoverFocoDia,
  onElegirHoy,
  onBorrar,
}: PanelCalendarioProps) {
  const anoActual = anoDe(mesVisible);
  const mesActual = mesDe(mesVisible);
  const semanas = semanasDelMes(mesVisible);
  const visibles = semanas.flat();
  const diaTabulable = visibles.some((c) => c.iso === diaFocado)
    ? diaFocado
    : primerDiaDelMes(mesVisible);

  const alTeclaEnDia = (evento: React.KeyboardEvent<HTMLButtonElement>, isoCelda: string) => {
    const siguiente = moverDiaPorTecla(isoCelda, evento.key);
    if (siguiente) {
      evento.preventDefault();
      evento.stopPropagation();
      onMoverFocoDia(siguiente);
      return;
    }
    if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault();
      evento.stopPropagation();
      onElegirDia(isoCelda);
    }
  };

  return (
    <>
      <div className="selector-fecha-cabecera">
        <button
          type="button"
          className="selector-fecha-nav"
          aria-label={vistaMeses ? 'Año anterior' : 'Mes anterior'}
          onClick={() => onCambiarMes(sumarMeses(mesVisible, vistaMeses ? -12 : -1))}
        >
          <ChevronLeft size={15} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="selector-fecha-titulo"
          aria-expanded={vistaMeses}
          title="Saltar a otro mes o a otro año"
          onClick={onAlternarVistaMeses}
        >
          <span>{vistaMeses ? String(anoActual) : nombreMes(mesVisible)}</span>
          <span className="selector-fecha-titulo-flecha" aria-hidden="true">
            {vistaMeses ? '▴' : '▾'}
          </span>
        </button>

        <button
          type="button"
          className="selector-fecha-nav"
          aria-label={vistaMeses ? 'Año siguiente' : 'Mes siguiente'}
          onClick={() => onCambiarMes(sumarMeses(mesVisible, vistaMeses ? 12 : 1))}
        >
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>

      {vistaMeses ? (
        <div className="selector-fecha-meses" role="group" aria-label={`Meses de ${anoActual}`}>
          {MESES_CORTOS.map((corto, indice) => {
            const numeroMes = indice + 1;
            const activo = mesActual === numeroMes;
            return (
              <button
                key={corto}
                type="button"
                className={`selector-fecha-mes${activo ? ' es-elegido' : ''}`}
                aria-label={`${MESES[indice]} de ${anoActual}`}
                aria-pressed={activo}
                onClick={() => onElegirMes(numeroMes)}
              >
                {corto}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="selector-fecha-rejilla" role="grid" aria-label={nombreMes(mesVisible)}>
          <div className="selector-fecha-semana-cabecera" role="row">
            {DIAS_SEMANA.map((letra, indice) => (
              <span key={letra} role="columnheader" aria-label={DIAS_SEMANA_LARGOS[indice]}>
                {letra}
              </span>
            ))}
          </div>

          {semanas.map((semana) => (
            <div className="selector-fecha-semana" role="row" key={semana[0].iso}>
              {semana.map((celda) => {
                const esHoy = celda.iso === hoy;
                const esElegido = celda.iso === valor;
                const esTabulable = celda.iso === diaTabulable;
                const clases = [
                  'selector-fecha-dia',
                  !celda.delMes ? 'es-otro-mes' : '',
                  esHoy ? 'es-hoy' : '',
                  esElegido ? 'es-elegido' : '',
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <button
                    key={celda.iso}
                    type="button"
                    role="gridcell"
                    data-iso={celda.iso}
                    className={clases}
                    tabIndex={esTabulable ? 0 : -1}
                    aria-label={etiquetaAccesibleDia(celda.iso)}
                    aria-selected={esElegido}
                    aria-current={esHoy ? 'date' : undefined}
                    onClick={() => onElegirDia(celda.iso)}
                    onKeyDown={(evento) => alTeclaEnDia(evento, celda.iso)}
                  >
                    {diaDe(celda.iso)}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}

      <div className="selector-fecha-pie">
        <button type="button" className="selector-fecha-pie-boton" onClick={onElegirHoy}>
          Hoy
        </button>
        {!required && (
          <button
            type="button"
            className="selector-fecha-pie-boton selector-fecha-pie-borrar"
            onClick={onBorrar}
          >
            Borrar
          </button>
        )}
      </div>
    </>
  );
}

export function SelectorFecha({
  value,
  onChange,
  'aria-label': ariaLabel,
  id,
  disabled = false,
  required = false,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  'aria-label'?: string;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}) {
  const idGenerado = useId();
  const inputId = id ?? `${idGenerado}-entrada`;
  const popoverId = `${idGenerado}-calendario`;
  const errorId = `${idGenerado}-error`;

  const [texto, setTexto] = useState(() => formatearFechaMostrar(value));
  const [error, setError] = useState(false);
  const [valorAnterior, setValorAnterior] = useState(value);
  if (value !== valorAnterior) {
    setValorAnterior(value);
    setTexto(formatearFechaMostrar(value));
    setError(false);
  }

  const [abierto, setAbierto] = useState(false);
  const [vistaMeses, setVistaMeses] = useState(false);
  const abiertoVisible = abierto && !disabled;
  const [mesVisible, setMesVisible] = useState(() => primerDiaDelMes(esIsoValida(value) ? value : hoyIso()));
  const [diaFocado, setDiaFocado] = useState(() => (esIsoValida(value) ? value : hoyIso()));

  const controlRef = useRef<HTMLDivElement>(null);
  const botonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const enfocarDiaPendiente = useRef(false);
  const ignorarSiguienteClick = useRef(false);

  const cerrarCalendario = useCallback((devolverFoco: boolean) => {
    setAbierto(false);
    setVistaMeses(false);
    const panel = popoverRef.current;
    if (panel && typeof panel.hidePopover === 'function' && panel.matches(':popover-open')) {
      panel.hidePopover();
    }
    if (devolverFoco) {
      botonRef.current?.focus();
    }
  }, []);

  const reposicionar = useCallback(() => {
    const control = controlRef.current;
    const panel = popoverRef.current;
    if (!control || !panel || typeof window === 'undefined') return;

    const rect = control.getBoundingClientRect();
    const ancho = panel.offsetWidth || ANCHO_POPOVER;
    const alto = panel.offsetHeight || ALTO_ESTIMADO_POPOVER;
    const sitio = calcularPosicionPopover(
      { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width },
      { ancho: window.innerWidth, alto: window.innerHeight },
      { ancho, alto },
    );
    panel.style.left = `${sitio.left}px`;
    panel.style.right = 'auto';
    panel.style.top = sitio.top === undefined ? 'auto' : `${sitio.top}px`;
    panel.style.bottom = sitio.bottom === undefined ? 'auto' : `${sitio.bottom}px`;
    panel.dataset.arriba = sitio.haciaArriba ? 'true' : 'false';
  }, []);

  useLayoutEffect(() => {
    const panel = popoverRef.current;
    if (!panel) return;
    if (!abiertoVisible) {
      if (typeof panel.hidePopover === 'function' && panel.matches(':popover-open')) {
        panel.hidePopover();
      }
      return;
    }
    reposicionar();
    if (typeof panel.showPopover === 'function' && !panel.matches(':popover-open')) {
      panel.showPopover();
    }
    reposicionar();
    if (enfocarDiaPendiente.current && !vistaMeses) {
      enfocarDiaPendiente.current = false;
      panel.querySelector<HTMLButtonElement>(`button[data-iso="${diaFocado}"]`)?.focus();
    }
  }, [abiertoVisible, diaFocado, reposicionar, vistaMeses]);

  useEffect(() => {
    if (!abiertoVisible || vistaMeses || !enfocarDiaPendiente.current) return;
    enfocarDiaPendiente.current = false;
    popoverRef.current?.querySelector<HTMLButtonElement>(`button[data-iso="${diaFocado}"]`)?.focus();
  }, [abiertoVisible, diaFocado, mesVisible, vistaMeses]);

  useEffect(() => {
    if (!abiertoVisible) return undefined;
    const alMover = (evento?: Event) => {
      const destino = evento?.target;
      if (destino instanceof Node && popoverRef.current?.contains(destino)) return;
      const control = controlRef.current;
      if (!control) return;
      const rect = control.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        cerrarCalendario(false);
        return;
      }
      reposicionar();
    };
    window.addEventListener('resize', alMover);
    window.addEventListener('scroll', alMover, true);
    return () => {
      window.removeEventListener('resize', alMover);
      window.removeEventListener('scroll', alMover, true);
    };
  }, [abiertoVisible, cerrarCalendario, reposicionar]);

  const confirmarTexto = (sincrono = false): boolean => {
    const resultado = resolverTextoFecha(texto, value, required, hoyIso());
    if (resultado.estado === 'invalido') {
      setError(true);
      return false;
    }
    setTexto(resultado.texto);
    setError(false);
    if (resultado.cambio) {
      if (sincrono) {
        flushSync(() => onChange(resultado.valor));
      } else {
        onChange(resultado.valor);
      }
    }
    return true;
  };

  const abrirCalendario = (baseIso?: string) => {
    if (disabled) return;
    const hoy = hoyIso();
    const referencia = baseIso && esIsoValida(baseIso) ? baseIso : esIsoValida(value) ? value : hoy;
    setMesVisible(primerDiaDelMes(referencia));
    setDiaFocado(referencia);
    setVistaMeses(false);
    enfocarDiaPendiente.current = true;
    setAbierto(true);
  };

  const elegirDia = (isoDia: string) => {
    setTexto(formatearFechaMostrar(isoDia));
    setError(false);
    if (isoDia !== value) {
      onChange(isoDia);
    }
    cerrarCalendario(true);
  };

  const borrarFecha = () => {
    if (required) return;
    setTexto('');
    setError(false);
    if (value !== '') {
      onChange('');
    }
    cerrarCalendario(true);
  };

  const clasesRaiz = [
    'selector-fecha',
    error ? 'is-invalid' : '',
    disabled ? 'is-disabled' : '',
    abiertoVisible ? 'is-open' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={clasesRaiz}
      onKeyDown={(evento) => {
        if (evento.key === 'Escape' && abiertoVisible) {
          evento.preventDefault();
          evento.stopPropagation();
          cerrarCalendario(true);
        }
      }}
    >
      <div ref={controlRef} className="selector-fecha-control">
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          className="selector-fecha-entrada"
          placeholder="dd/mm/aaaa"
          value={texto}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-required={required || undefined}
          aria-invalid={error || undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(evento) => {
            setTexto(evento.target.value);
            if (error) setError(false);
          }}
          onBlur={() => {
            confirmarTexto(false);
          }}
          onKeyDown={(evento) => {
            if (evento.key === 'Enter') {
              const valida = confirmarTexto(true);
              if (!valida) {
                evento.preventDefault();
              } else if (abiertoVisible) {
                cerrarCalendario(false);
              }
            }
          }}
        />
        <button
          ref={botonRef}
          type="button"
          className="selector-fecha-boton"
          disabled={disabled}
          aria-label="Abrir calendario"
          aria-haspopup="dialog"
          aria-expanded={abiertoVisible}
          aria-controls={popoverId}
          onPointerDown={() => {
            if (abiertoVisible) {
              ignorarSiguienteClick.current = true;
            }
          }}
          onClick={() => {
            if (ignorarSiguienteClick.current) {
              ignorarSiguienteClick.current = false;
              cerrarCalendario(false);
              return;
            }
            if (abiertoVisible) {
              cerrarCalendario(false);
              return;
            }
            // Si había una fecha válida recién tecleada, abre ya en ese mes.
            const resuelta = resolverTextoFecha(texto, value, required, hoyIso());
            const base = resuelta.estado === 'valido' && resuelta.valor ? resuelta.valor : value;
            abrirCalendario(base);
          }}
        >
          <CalendarDays size={15} aria-hidden="true" />
        </button>
      </div>

      {error && (
        <span id={errorId} className="selector-fecha-error" role="alert">
          {MENSAJE_ERROR_FECHA}
        </span>
      )}

      <div
        ref={popoverRef}
        id={popoverId}
        popover="auto"
        role="dialog"
        aria-label={ariaLabel ? `Calendario de ${ariaLabel}` : 'Elegir fecha'}
        className="selector-fecha-popover"
        onToggle={(evento) => {
          if (evento.newState === 'closed') {
            ignorarSiguienteClick.current = false;
            setAbierto(false);
            setVistaMeses(false);
          }
        }}
        onClick={(evento) => {
          // Defensa extra si alguien envuelve el componente en un <label>.
          evento.stopPropagation();
        }}
        onKeyDown={(evento) => {
          if (evento.key === 'Escape') {
            evento.preventDefault();
            evento.stopPropagation();
            cerrarCalendario(true);
          }
        }}
      >
        {abiertoVisible && (
          <PanelCalendario
            valor={value}
            hoy={hoyIso()}
            mesVisible={mesVisible}
            diaFocado={diaFocado}
            vistaMeses={vistaMeses}
            required={required}
            onCambiarMes={(nuevoMes) => {
              setMesVisible(primerDiaDelMes(nuevoMes));
              setDiaFocado(nuevoMes);
            }}
            onAlternarVistaMeses={() => setVistaMeses((v) => !v)}
            onElegirMes={(numeroMes) => {
              const destino = primeroDe(anoDe(mesVisible), numeroMes);
              setMesVisible(destino);
              setDiaFocado(destino);
              setVistaMeses(false);
              enfocarDiaPendiente.current = true;
            }}
            onElegirDia={elegirDia}
            onMoverFocoDia={(siguiente) => {
              setDiaFocado(siguiente);
              const mesSiguiente = primerDiaDelMes(siguiente);
              if (mesSiguiente !== mesVisible) {
                setMesVisible(mesSiguiente);
              }
              enfocarDiaPendiente.current = true;
            }}
            onElegirHoy={() => elegirDia(hoyIso())}
            onBorrar={borrarFecha}
          />
        )}
      </div>
    </div>
  );
}

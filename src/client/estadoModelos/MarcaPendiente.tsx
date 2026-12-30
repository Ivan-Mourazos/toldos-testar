import React, { useContext, useEffect, useId, useRef, useState } from 'react';
import { useFloatingMenu } from '../hooks/useFloatingMenu';
import { EstadoModelosContexto } from './useEstadoModelos';
import { textoEstado, textoPendientes, vivasDe } from './lista';
import '../coordina/estado-modelos.css';

const MAXIMO = 3;
/** Cierra el recuadro que hubiera abierto: con el foco en una marca y el ratón en otra salían dos. */
let cerrarElAbierto: (() => void) | null = null;

/** «2 cosas pendientes» debajo del modelo. Al pasar el ratón o llegar con el teclado dice cuáles son; al
 *  pulsar abre «Estado de los modelos» en ese modelo (Iván, 30/12/2026). */
export function MarcaPendiente({ modelo, nombre, otraPestana = false }: { modelo?: string; nombre: string; otraPestana?: boolean }) {
  const { estado, abrir } = useContext(EstadoModelosContexto);
  const vivas = vivasDe(estado, modelo);
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null), recuadro = useRef<HTMLDivElement>(null);
  const espera = useRef<number | undefined>(undefined);
  const id = useId();
  const estilo = useFloatingMenu(abierto, boton, { maxHeight: 440, preferredWidth: 340 });

  // Capa superior del navegador: ni el panel ni el diálogo lo recortan.
  useEffect(() => {
    const caja = recuadro.current;
    if (!abierto || !caja) return undefined;
    caja.showPopover?.();
    const cerrar = () => setAbierto(false);
    cerrarElAbierto?.();
    cerrarElAbierto = cerrar;
    // Escape cierra solo el recuadro, no el diálogo ni la categoría que hay debajo.
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); } };
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('keydown', escape, true);
      if (cerrarElAbierto === cerrar) cerrarElAbierto = null;
      if (caja.isConnected) caja.hidePopover?.();
    };
  }, [abierto]);
  useEffect(() => () => window.clearTimeout(espera.current), []);

  if (!modelo || !vivas.length) return null;
  // La pausa deja llevar el ratón hasta el recuadro para leerlo sin que se cierre.
  const cambiar = (abrirlo: boolean, ms: number) => { window.clearTimeout(espera.current); espera.current = window.setTimeout(() => setAbierto(abrirlo), ms); };

  return <span className="marca-pendiente" onMouseEnter={() => cambiar(true, 120)} onMouseLeave={() => cambiar(false, 160)}>
    <button ref={boton} type="button" className="marca-pendiente-boton" aria-label={`${nombre}: ${textoPendientes(vivas.length)}`} aria-describedby={id}
      onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) cambiar(true, 0); }} onBlur={() => cambiar(false, 0)}
      onClick={() => { window.clearTimeout(espera.current); setAbierto(false); if (otraPestana) window.open(`/?herramienta=modelos&modelo=${encodeURIComponent(modelo)}`, '_blank', 'noopener'); else abrir(modelo); }}>
      {textoPendientes(vivas.length)}
    </button>
    <div ref={recuadro} id={id} role="tooltip" popover="manual" className="marca-pendiente-recuadro" style={estilo}>
      <ol>
        {vivas.slice(0, MAXIMO).map((p) => <li key={p.id}><span>{p.pregunta}</span>{textoEstado(p) && <small>{textoEstado(p)}</small>}</li>)}
      </ol>
      {vivas.length > MAXIMO && <p>Y {vivas.length - MAXIMO} más.</p>}
      <p className="marca-pendiente-donde">Pulsa para {vivas.some((p) => p.estado === 'abierta' && p.tipo === 'duda') ? 'contestarlas' : 'verlas'} en «Estado de los modelos»{otraPestana ? ' (se abre en otra pestaña)' : ''}.</p>
    </div>
  </span>;
}

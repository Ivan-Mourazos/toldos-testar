import React, { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, CircleAlert, CircleX, Info, TriangleAlert, X } from 'lucide-react';
import { tareasEnCurso, type Tarea } from '../tareas';

export type NotificationTone = 'success' | 'error' | 'warning' | 'info';
export type DialogTone = 'default' | 'warning' | 'danger';
/** 'alternative': el tercer botón, solo si se pidió con `alternativeLabel`. */
export type DialogResult = 'confirm' | 'alternative' | 'cancel' | 'dismiss';

export type NotifyOptions = {
  tone?: NotificationTone;
  title?: string;
  /** 0 = se queda hasta que se cierra. Sin decirlo, lo que se tarda en leerlo. */
  duration?: number;
  /** Archivos o avisos sueltos: uno por línea, en vez de todo seguido en una frase. */
  details?: string[];
  /** Un botón dentro del aviso («Deshacer»); al pulsarlo, el aviso se cierra. */
  accion?: { texto: string; alPulsar: () => void };
};

/** Una línea de la confirmación: el archivo y, debajo, qué es y dónde está. */
export type DetalleConfirmacion = { texto: string; nota?: string };

export type ConfirmOptions = {
  /** Deja espacio a decisiones con etiquetas largas, sin recortarlas. */
  amplio?: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /**
   * Una segunda salida además de confirmar (p. ej. «Sustituir» frente a «Añadir solo las que
   * faltan»); va entre cancelar y confirmar, en rojo porque suele ser la que borra.
   */
  alternativeLabel?: string;
  /** 'neutral' pinta la segunda salida como botón normal; por defecto 'danger' (rojo). */
  alternativeTone?: 'danger' | 'neutral';
  tone?: DialogTone;
  details?: (string | DetalleConfirmacion)[];
  confirmHref?: string;
};

export type Notify = (message: string, options?: NotifyOptions) => void;
export type AskForConfirmation = (options: ConfirmOptions) => Promise<DialogResult>;

type ToastItem = {
  id: number;
  message: string;
  tone: NotificationTone;
  title: string;
  duration: number;
  details?: string[];
  accion?: NotifyOptions['accion'];
};

type ActiveDialog = ConfirmOptions & { id: number };

const toastTitles: Record<NotificationTone, string> = {
  success: 'Hecho',
  error: 'No se ha podido hacer',
  warning: 'Atención',
  info: 'Aviso'
};

/** El tiempo de leerlo: corto si es un «guardado», más si hay que enterarse de algo. */
export function duracionAviso(tone: NotificationTone, message: string, details: string[] = []) {
  const letras = message.length + details.join('').length;
  const minimo = tone === 'error' ? 8000 : tone === 'warning' ? 7000 : 4500;
  return Math.min(16000, Math.max(minimo, 2500 + letras * 55));
}

/**
 * Un aviso sin título enseña lo que ha pasado, no un «Hecho» que no dice nada: su primera frase hace de título y el
 * resto queda debajo. Si la frase es demasiado larga para título, sale el genérico y el aviso entero.
 */
export function partirAviso(message: string, tone: NotificationTone): { title: string; message: string } {
  const texto = message.trim();
  const corte = /[.:…](?=\s|$)/.exec(texto);
  const primera = corte ? texto.slice(0, corte.index) : texto;
  if (primera.length < 12 || primera.length > 70) return { title: toastTitles[tone], message: texto };
  const resto = corte ? texto.slice(corte.index + 1).trim() : '';
  return { title: primera + (corte?.[0] === '…' ? '…' : ''), message: resto.charAt(0).toUpperCase() + resto.slice(1) };
}

/** A partir de aquí el aviso sale recortado, con «Ver todo». */
const LETRAS_AVISO = 170;
const LINEAS_AVISO = 3;
const SALIDA_MS = 140;

/** Mismo aviso: título, texto y lista. Dos pedidos a los que les falta lona son dos avisos. */
const claveAviso = (t: Pick<ToastItem, 'title' | 'message' | 'details'>) => [t.title, t.message, ...(t.details ?? [])].join('\n');

export function useNotifications() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);
  const nextId = useRef(1);
  const pendingDialog = useRef<((result: DialogResult) => void) | null>(null);

  const notify = useCallback<Notify>((message, options = {}) => {
    const tone = options.tone || 'info';
    const toast: ToastItem = {
      id: nextId.current++,
      tone,
      ...(options.title ? { title: options.title, message } : partirAviso(message, tone)),
      duration: options.duration ?? duracionAviso(tone, message, options.details),
      ...(options.details?.length ? { details: options.details } : {}),
      ...(options.accion ? { accion: options.accion } : {})
    };
    // El mismo aviso otra vez (se pulsa dos veces el botón) sustituye al que hay: no se apilan copias.
    setToasts((current) => [...current.filter(t => claveAviso(t) !== claveAviso(toast)), toast].slice(-4));
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const askForConfirmation = useCallback<AskForConfirmation>((options) => {
    if (pendingDialog.current) pendingDialog.current('dismiss');
    const activeDialog = { ...options, id: nextId.current++ };
    setDialog(activeDialog);
    return new Promise<DialogResult>((resolve) => {
      pendingDialog.current = resolve;
    });
  }, []);

  const resolveDialog = useCallback((result: DialogResult) => {
    const resolve = pendingDialog.current;
    pendingDialog.current = null;
    setDialog(null);
    resolve?.(result);
  }, []);

  useEffect(() => () => {
    pendingDialog.current?.('dismiss');
  }, []);

  return {
    toasts,
    dialog,
    notify,
    askForConfirmation,
    dismissToast,
    resolveDialog
  };
}

export function NotificationCenter({
  toasts,
  dialog,
  onDismissToast,
  onResolveDialog
}: {
  toasts: ToastItem[];
  dialog: ActiveDialog | null;
  onDismissToast: (id: number) => void;
  onResolveDialog: (result: DialogResult) => void;
}) {
  const tareas = useSyncExternalStore(tareasEnCurso.suscribir, tareasEnCurso.leer, tareasEnCurso.leer);
  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      <div className="notification-stack" aria-label="Notificaciones">
        {/* Lo que está en marcha, siempre lo primero: ahí mismo sale después el resultado. */}
        {tareas.map((tarea) => <TareaEnCurso key={tarea.id} tarea={tarea} />)}
        {/* Arriba, la más nueva primero. */}
        {[...toasts].reverse().map((toast) => (
          <NotificationToast key={toast.id} toast={toast} onDismiss={onDismissToast} />
        ))}
      </div>
      {dialog && <ConfirmationDialog key={dialog.id} dialog={dialog} onResolve={onResolveDialog} />}
    </>,
    document.body
  );
}

/** «Generando el PDF…» con su rueda; si se alarga, los segundos que lleva, para saber que sigue vivo. */
function TareaEnCurso({ tarea }: { tarea: Tarea }) {
  const [segundos, setSegundos] = useState(0);
  useEffect(() => {
    const reloj = window.setInterval(() => setSegundos(Math.floor((Date.now() - tarea.desde) / 1000)), 1000);
    return () => window.clearInterval(reloj);
  }, [tarea.desde]);
  return (
    <div className="app-notification notification-tarea" role="status">
      <span className="notification-icon"><span className="rueda-tarea" aria-hidden="true" /></span>
      <span className="notification-copy"><strong>{tarea.titulo}…</strong>{tarea.detalle && <span>{tarea.detalle}</span>}</span>
      <span className="tarea-segundos" aria-hidden="true">{segundos >= 4 ? `${segundos} s` : ''}</span>
      <span className="tarea-barra" aria-hidden="true" />
    </div>
  );
}

function NotificationToast({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const [entero, setEntero] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const remaining = useRef(toast.duration);
  const parado = paused || entero;

  useEffect(() => {
    if (remaining.current <= 0 || parado) return undefined;
    const startedAt = Date.now();
    const timer = window.setTimeout(() => setSaliendo(true), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(1, remaining.current - (Date.now() - startedAt));
    };
  }, [toast.id, parado]);

  useEffect(() => {
    if (!saliendo) return undefined;
    const timer = window.setTimeout(() => onDismiss(toast.id), SALIDA_MS);
    return () => window.clearTimeout(timer);
  }, [saliendo, toast.id, onDismiss]);

  const Icon = toast.tone === 'success'
    ? CheckCircle2
    : toast.tone === 'error'
      ? CircleX
      : toast.tone === 'warning'
        ? TriangleAlert
        : Info;
  const lineas = toast.details ?? [];
  const largo = toast.message.length > LETRAS_AVISO || lineas.length > LINEAS_AVISO || lineas.some(l => l.length > LETRAS_AVISO);

  return (
    <div
      className={`app-notification notification-${toast.tone}${toast.accion ? ' con-accion' : ''}${largo && !entero ? ' is-recortada' : ''}${saliendo ? ' is-saliendo' : ''}`}
      role={toast.tone === 'error' ? 'alert' : 'status'}
      aria-atomic="true"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}
    >
      <span className="notification-icon"><Icon aria-hidden="true" /></span>
      <div className="notification-copy">
        <strong>{toast.title}</strong>
        {toast.message && <span>{toast.message}</span>}
        {lineas.length > 0 && <ul>{lineas.map((linea, i) => <li key={i}>{linea}</li>)}</ul>}
        {largo && <button type="button" className="notification-mas" aria-expanded={entero} onClick={() => setEntero(v => !v)}>{entero ? 'Ver menos' : 'Ver todo'}</button>}
      </div>
      {toast.accion && <button type="button" className="notification-accion" disabled={saliendo} onClick={() => { setSaliendo(true); toast.accion?.alPulsar(); }}>{toast.accion.texto}</button>}
      <button type="button" className="notification-close" onClick={() => setSaliendo(true)} aria-label="Cerrar notificación"><X aria-hidden="true" /></button>
      {toast.duration > 0 && !entero && <span className="notification-timer" style={{ animationDuration: `${toast.duration}ms` }} aria-hidden="true" />}
    </div>
  );
}

// Vuelta del foco al cerrar una confirmación. El botón de origen a menudo se desactiva
// justo después (se guarda o se generan archivos) y entonces el navegador deja el foco en
// el <body>. Por eso, durante un rato, mientras el foco siga sin dueño se le devuelve en
// cuanto vuelva a poder recibirlo; una confirmación encadenada que se abra entretanto
// hereda ese destino. Si no llega a poder, va al título de la vista, nunca al <body>.
const FOCUS_RETURN_MS = 3000;
let pendingFocusTarget: HTMLElement | null = null;
let focusRetryTimer = 0;
// Último elemento con foco: si el botón que abre la confirmación se desactiva antes de
// abrirla («Guardar para revisión» → «Guardando…»), el foco ya está en el <body>.
let lastFocused: HTMLElement | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', (event) => {
    if (event.target instanceof HTMLElement && event.target !== document.body) lastFocused = event.target;
  });
}

function canTakeFocus(element: HTMLElement) {
  return element.isConnected && !element.matches(':disabled') && !element.closest('[inert]');
}

function focusHasNoOwner() {
  return !document.activeElement || document.activeElement === document.body;
}

function takePendingFocusTarget() {
  window.clearTimeout(focusRetryTimer);
  const target = pendingFocusTarget;
  pendingFocusTarget = null;
  return target;
}

function focusViewHeading() {
  const heading = document.querySelector<HTMLElement>('.topbar h2');
  if (!heading) return;
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  heading.focus({ preventScroll: true });
}

function returnFocus(target: HTMLElement | null) {
  takePendingFocusTarget();
  if (!target || target === document.body) return;
  if (canTakeFocus(target)) target.focus({ preventScroll: true });
  // El origen ya no existe (p. ej. el panel que se ha cerrado): solo si nadie más ha
  // recogido el foco (el panel lo devuelve a su botón).
  if (!target.isConnected) {
    if (focusHasNoOwner()) focusViewHeading();
    return;
  }
  pendingFocusTarget = target;
  const startedAt = performance.now();
  const watch = () => {
    if (pendingFocusTarget !== target) return;
    const owner = document.activeElement;
    // Otro elemento tiene el foco (el usuario siguió, u otro diálogo): se deja.
    if (owner && owner !== document.body && owner !== target) { pendingFocusTarget = null; return; }
    if (owner !== target && canTakeFocus(target)) target.focus({ preventScroll: true });
    if (performance.now() - startedAt > FOCUS_RETURN_MS) {
      pendingFocusTarget = null;
      if (focusHasNoOwner()) focusViewHeading();
      return;
    }
    focusRetryTimer = window.setTimeout(watch, 100);
  };
  focusRetryTimer = window.setTimeout(watch, 100);
}

function ConfirmationDialog({ dialog, onResolve }: { dialog: ActiveDialog; onResolve: (result: DialogResult) => void }) {
  const hostRef = useRef<HTMLDialogElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Mientras está abierto; el evento «close» nativo que llega después de desmontarlo no
  // debe resolver otra confirmación encadenada.
  const active = useRef(false);

  // Es un <dialog> modal nativo para quedar en la capa superior: así también se ve y se
  // usa encima de otro <dialog> modal abierto (el panel «Despiece y dibujo» pregunta antes
  // de descartar un despiece). El modal nativo ya deja inerte el resto de la página, así
  // que #root no se marca. El elemento al que vuelve el foco se toma ANTES de abrirlo
  // (showModal mueve el foco dentro) y se devuelve al cerrarlo.
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // Una confirmación encadenada (la anterior no pudo devolver el foco) hereda su destino.
    // Si el foco está sin dueño, el último que lo tuvo (el botón que se desactivó).
    const pending = takePendingFocusTarget();
    const previousFocus = focusHasNoOwner()
      ? pending || (lastFocused?.isConnected ? lastFocused : null)
      : document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Si ya hay otro modal que bloquea el desplazamiento (el panel), no se toca: al cerrar
    // se le devolvería un «hidden» que ya no le corresponde.
    const locksScroll = document.body.style.overflow !== 'hidden';
    const previousBodyOverflow = document.body.style.overflow;
    active.current = true;
    host.showModal();
    if (locksScroll) document.body.style.overflow = 'hidden';
    cancelRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        // Un Esc que ya atendió otro (el panel lo usa para abrir esta misma pregunta, y
        // este oyente se añade mientras ese evento aún sube) no la descarta.
        if (event.defaultPrevented) return;
        // Sin el comportamiento nativo (cancel/close): Chrome cierra el diálogo por su
        // cuenta tras varios cancel evitados, y aquí Esc ya es «descartar».
        event.preventDefault();
        onResolve('dismiss');
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), textarea, a[href]') || []);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      active.current = false;
      document.removeEventListener('keydown', handleKeyDown);
      if (host.open) host.close();
      if (locksScroll) document.body.style.overflow = previousBodyOverflow;
      returnFocus(previousFocus);
    };
  }, [onResolve]);

  const tone = dialog.tone || 'default';
  const Icon = tone === 'danger' ? CircleAlert : tone === 'warning' ? TriangleAlert : Info;

  // Esc lo resuelve el manejador de teclado de arriba; el cierre nativo se evita para que
  // el <dialog> se cierre solo al desmontarse. Si aun así se cerrara solo, cuenta como
  // descartar.
  return (
    <dialog
      ref={hostRef}
      className="confirmation-host"
      role="alertdialog"
      aria-labelledby={`confirmation-title-${dialog.id}`}
      aria-describedby={`confirmation-message-${dialog.id}`}
      onCancel={(event) => event.preventDefault()}
      onClose={() => { if (active.current) onResolve('dismiss'); }}
    >
    <div className="confirmation-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onResolve('dismiss'); }}>
      <section
        ref={dialogRef}
        className={`confirmation-dialog confirmation-${tone}${dialog.alternativeLabel ? ' is-tres-salidas' : ''}${dialog.amplio ? ' is-amplio' : ''}`}
      >
        <button type="button" className="confirmation-close boton-3d" onClick={() => onResolve('dismiss')} aria-label="Cerrar diálogo"><X aria-hidden="true" /></button>
        <div className="confirmation-heading">
          <span className="confirmation-icon"><Icon aria-hidden="true" /></span>
          <h2 id={`confirmation-title-${dialog.id}`}>{dialog.title}</h2>
        </div>
        <p id={`confirmation-message-${dialog.id}`}>{dialog.message}</p>
        {dialog.details && dialog.details.length > 0 && (
          <ul className="confirmation-details">
            {dialog.details.map((detalle, index) => typeof detalle === 'string'
              ? <li key={index}>{detalle}</li>
              : <li key={index}><span className="confirmation-archivo">{detalle.texto}</span>{detalle.nota && <small>{detalle.nota}</small>}</li>)}
          </ul>
        )}
        <div className="confirmation-actions">
          <button ref={cancelRef} className="ghost-button" type="button" onClick={() => onResolve('cancel')}>{dialog.cancelLabel || 'Cancelar'}</button>
          {dialog.alternativeLabel && (
            <button className={dialog.alternativeTone === 'neutral' ? 'ghost-button boton-3d' : 'danger-button boton-3d'} type="button"
              onClick={() => onResolve('alternative')}>{dialog.alternativeLabel}</button>
          )}
          <button className={tone === 'danger' ? 'danger-button boton-3d' : 'primary-button boton-3d'} type="button" onClick={() => {
            if (dialog.confirmHref) window.open(dialog.confirmHref, '_blank', 'noopener,noreferrer');
            onResolve('confirm');
          }}>{dialog.confirmLabel || 'Continuar'}</button>
        </div>
      </section>
    </div>
    </dialog>
  );
}

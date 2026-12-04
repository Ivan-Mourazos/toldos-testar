import React, { useEffect, useRef, useState } from 'react';
import type { PropuestaStockLona } from '../salidaPedido';
import type { Notify } from './NotificationCenter';
import { aprobarLonas, LonasEntrega, type LonaEditable } from './LonasEntrega';

/** La lista de lonas de la propuesta, con los metros como texto para poder corregirlos. */
export const lonasEditables = (lonas: PropuestaStockLona['lonas']): LonaEditable[] =>
  lonas.map(({ ml, ...lona }) => ({ ...lona, metros: String(ml).replace('.', ',') }));

/** Lo que dice el aviso al terminar: si falta lona, cuántas; si CoordinaOT no lo recibió, por qué. */
export function resultadoMaterialStock(cuerpo: { stockLona?: { faltas?: unknown[] }; avisos?: string[] }) {
  const faltas = cuerpo.stockLona?.faltas?.length ?? 0;
  const fallo = cuerpo.avisos?.find(aviso => /^No se pudo/.test(aviso));
  if (fallo) return { tone: 'warning' as const, title: 'Material sin actualizar', mensaje: fallo };
  return faltas
    ? { tone: 'warning' as const, title: 'Material actualizado', mensaje: `Falta material: ${faltas === 1 ? '1 lona' : `${faltas} lonas`}. CoordinaOT lo enseñará al pasar el pedido.` }
    : { tone: 'success' as const, title: 'Material actualizado', mensaje: 'Hay stock de todas las lonas.' };
}

/**
 * «Material para el stock» con el pedido ya pasado (Iván, 04/12/2026): se corrige la lona o los metros y se
 * vuelve a comprobar el stock; CoordinaOT se queda con esta lista para la entrega.
 */
export function MaterialStock({ ruta, codigo, usuario, notify, cerrar }: {
  ruta: string; codigo: string; usuario: string; notify: Notify; cerrar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [propuesta, setPropuesta] = useState<PropuestaStockLona | null>(null);
  const [lonas, setLonas] = useState<LonaEditable[]>([]);
  const [porElegir, setPorElegir] = useState<NonNullable<PropuestaStockLona['porElegir']>>([]);
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(false);
  const [enviando, setEnviando] = useState(false);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetch(ruta + '/stock-lona/propuesta', { cache: 'no-store', signal: controller.signal }).then(async r => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'No se pudo preparar la lista de lonas.');
      return d as PropuestaStockLona;
    }).then(d => {
      setPropuesta(d);
      setLonas(lonasEditables(d.lonas));
      setPorElegir(d.porElegir ?? []);
    }).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [ruta]);
  async function actualizar() {
    const aprobadas = aprobarLonas(lonas);
    if (!aprobadas) { setIntento(true); return; }
    setEnviando(true);
    setError('');
    try {
      const r = await fetch(ruta + '/stock-lona', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ savedBy: usuario, lonasAprobadas: aprobadas }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'No se pudo comprobar el stock de lona.');
      const { tone, title, mensaje } = resultadoMaterialStock(d);
      notify(mensaje, { tone, title });
      cerrar();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setEnviando(false); }
  }
  return <dialog ref={dialogo} className="destino-entrega bloque-3d" aria-labelledby="titulo-material-stock" onCancel={cerrar}>
    <h2 id="titulo-material-stock">Material para el stock · {codigo}</h2>
    <form onSubmit={e => { e.preventDefault(); void actualizar(); }}>
      <p className="material-stock-ayuda">Corrige la lona o los metros. Se vuelve a mirar el stock y CoordinaOT lo enseña
        al pasar el pedido. Si ya lo pasó, no sale correo.</p>
      {propuesta
        ? <LonasEntrega lonas={lonas} ofs={propuesta.ofs} cambiar={setLonas} enviado={intento} acrilicas={propuesta.acrilicas}
          enReservas={propuesta.enReservas} porElegir={porElegir} elegido={hecho => setPorElegir(actuales => actuales.filter(p => p !== hecho))} />
        : !error && <p role="status">Preparando la lista de lonas…</p>}
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" className="ghost-button boton-3d" onClick={cerrar}>Cancelar</button>
        <button type="submit" className="primary-button boton-3d" disabled={!propuesta || enviando} aria-busy={enviando}>
          {enviando ? 'Actualizando…' : 'Actualizar en CoordinaOT'}</button></footer>
    </form>
  </dialog>;
}

import { pdfDeLaEntrega } from '../archivosEntrega';
import React, { useEffect, useRef, useState } from 'react';
import type { DestinoEntrega as Destino } from '../../entregasTipos';
import type { ConfirmOptions } from './NotificationCenter';
import type { LonaAprobada, PropuestaStockLona } from '../salidaPedido';
import { aprobarLonas, LonasEntrega, type LonaEditable } from './LonasEntrega';

export interface CatalogoEntregas {
  siguiente: number;
  entregaCorte?: number;
  recomendado: Destino;
  /** Nombre del PDF de cada entrega en la carpeta del año, que se escribe a la vez que el de Planteamientos. */
  copiasAnuales?: Record<number, string>;
  pasos: { numero: number; modo: string; ofs: string[] }[];
  existentes: { numero: number; fecha?: string; ofs: string[]; modelos?: string[]; origen: string; pdfManualReciente?: boolean; archivos: { filename: string }[] }[];
}

export function OpcionesEntrega({ datos, destino, elegir }: { datos: CatalogoEntregas; destino: Destino; elegir: (d: Destino) => void }) {
  const correccion = datos.pasos[0]?.modo === 'sustituir' ? datos.pasos[0] : null;
  return <>
    <p>Planteamientos que ya hay en RPS y en la web para este pedido:</p>
    {datos.existentes.length ? <table><thead><tr><th>Número</th><th>Fecha</th><th>OF y modelos</th></tr></thead><tbody>
      {datos.existentes.map(e => <tr key={e.numero}><td>-{e.numero}</td><td>{e.fecha ? new Date(e.fecha).toLocaleString('es-ES') : 'Sin fecha'}</td>
        <td>{e.pdfManualReciente ? 'PDF guardado a mano hoy: ¿es este mismo pedido?' : e.origen === 'Excel antiguo' ? (datos.entregaCorte === undefined ? e.origen : 'PDF anterior sin datos del pedido') : [e.ofs.join(', '), e.modelos?.join(', ')].filter(Boolean).join(' · ') || 'Web · sin datos de OF'}</td></tr>)}
    </tbody></table> : <p>No hay planteamientos anteriores.</p>}
    {datos.pasos.length > 1 && <p className="aviso-flujo-editable">Hay varias entregas pendientes. Se generan en pasos separados: {datos.pasos.map(p => `-${p.numero} (OF ${p.ofs.join(', ')})`).join('; ')}. Después de este paso, el pedido seguirá pendiente.</p>}
    {correccion && <p>Corregir OF ya generadas conserva el mismo número: sustituye -{correccion.numero}. Solo las OF nuevas pueden abrir otra entrega.</p>}
    <fieldset><legend>Destino de los archivos</legend>
      <label><input type="radio" name="destino-entrega" disabled={Boolean(correccion)} checked={destino.modo === 'nuevo'} onChange={() => elegir({ numero: datos.siguiente, modo: 'nuevo' })} />Nuevo: -{datos.siguiente}</label>
      {datos.existentes.map(e => <label key={e.numero}><input type="radio" name="destino-entrega" disabled={Boolean(correccion && correccion.numero !== e.numero)} checked={destino.modo === 'sustituir' && destino.numero === e.numero} onChange={() => elegir({ numero: e.numero, modo: 'sustituir' })} />Sustituir -{e.numero}</label>)}
    </fieldset>
  </>;
}

/** Qué archivos se van a cambiar y qué son, y nada más: con «Solo PDF» no se habla de corte ni de reservas. */
export function preguntaSustituir(datos: CatalogoEntregas, codigo: string, numero: number, soloPdf: boolean): ConfirmOptions {
  const existente = datos.existentes.find(e => e.numero === numero);
  // Las reservas en RPS solo las lleva toldos, y solo al pasar a producción.
  const conReservas = !soloPdf && datos.entregaCorte !== undefined;
  const otroCorte = datos.entregaCorte && datos.entregaCorte !== numero;
  const message = existente?.pdfManualReciente
    ? 'Este PDF se guardó hoy a mano: comprueba que es de este pedido.' + (otroCorte
      ? ` El corte preparado es de la entrega ${datos.entregaCorte}: después tendrás que regenerarlo.` : '')
    : soloPdf ? 'Se cambian solo estos PDF. El plano y el corte no se tocan.'
      : conReservas ? 'Se cambian estos PDF y las reservas de RPS de sus OF.' : 'Se cambian estos PDF.';
  return { title: `¿Sustituir la entrega ${numero}?`, message, details: pdfDeLaEntrega(codigo, numero, existente?.archivos, datos.copiasAnuales?.[numero]),
    confirmLabel: 'Sí, sustituir', cancelLabel: 'Cancelar', tone: 'danger' };
}

export function ElegirDestinoEntrega({ ruta, rutaStock, codigo, preguntar, cancelar, generar, etiqueta = 'Generar archivos', soloPdf = false }: {
  etiqueta?: string;
  /** Solo se rehace el PDF: ni corte ni reservas. */
  soloPdf?: boolean;
  ruta: string; codigo: string; preguntar: import('./NotificationCenter').AskForConfirmation;
  rutaStock?: string;
  cancelar: () => void; generar: (d: Destino, lonas?: LonaAprobada[]) => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [datos, setDatos] = useState<CatalogoEntregas | null>(null);
  const [destino, setDestino] = useState<Destino | null>(null);
  const [error, setError] = useState('');
  const [errorStock, setErrorStock] = useState('');
  const [ofs, setOfs] = useState<string[]>([]);
  const [lonas, setLonas] = useState<LonaEditable[] | null>(null);
  const [acrilicas, setAcrilicas] = useState<PropuestaStockLona['acrilicas']>([]);
  const [enReservas, setEnReservas] = useState<PropuestaStockLona['enReservas']>([]);
  const [porElegir, setPorElegir] = useState<NonNullable<PropuestaStockLona['porElegir']>>([]);
  const [intento, setIntento] = useState(false);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  useEffect(() => {
    let vigente = true;
    fetch(ruta, { cache: 'no-store' }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error || 'No se pudieron consultar los planteamientos.'); return d as CatalogoEntregas; })
      .then(d => { if (vigente) { setDatos(d); setDestino({ numero: d.recomendado.numero, modo: d.recomendado.modo }); } })
      .catch(e => { if (vigente) setError(e.message); });
    return () => { vigente = false; };
  }, [ruta]);
  useEffect(() => {
    if (!rutaStock) return;
    const controller = new AbortController();
    fetch(rutaStock, { cache: 'no-store', signal: controller.signal }).then(async r => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'No se pudo preparar la propuesta de lonas.');
      return d as PropuestaStockLona;
    }).then(d => {
      if (controller.signal.aborted) return;
      setOfs(d.ofs);
      setAcrilicas(d.acrilicas ?? []);
      setEnReservas(d.enReservas ?? []);
      setPorElegir(d.porElegir ?? []);
      setLonas(d.lonas.map(({ ml, ...lona }) => ({ ...lona, metros: String(ml).replace('.', ',') })));
    }).catch(e => { if (!controller.signal.aborted) setErrorStock(e.message); });
    return () => controller.abort();
  }, [rutaStock]);
  async function confirmar() {
    if (!datos || !destino) return;
    const aprobadas = lonas ? aprobarLonas(lonas) : undefined;
    if (aprobadas === null) { setIntento(true); return; }
    if (rutaStock && !aprobadas) return;
    if (destino.modo === 'sustituir') {
      dialogo.current?.close();
      if (await preguntar(preguntaSustituir(datos, codigo, destino.numero, soloPdf)) !== 'confirm') { cancelar(); return; }
    }
    generar(destino, aprobadas);
  }
  return <dialog ref={dialogo} className="destino-entrega bloque-3d" aria-labelledby="titulo-destino-entrega" onCancel={cancelar}>
    <h2 id="titulo-destino-entrega">{etiqueta} · {codigo}</h2>
    <form onSubmit={e => { e.preventDefault(); void confirmar(); }}>
      {error ? <p role="alert">{error}</p> : datos && destino ? <OpcionesEntrega datos={datos} destino={destino} elegir={setDestino} /> : <p role="status">Consultando planteamientos…</p>}
      {rutaStock && (errorStock ? <p role="alert">{errorStock}</p> : lonas
        ? <LonasEntrega lonas={lonas} ofs={ofs} cambiar={setLonas} enviado={intento} acrilicas={acrilicas} enReservas={enReservas}
          porElegir={porElegir} elegido={hecho => setPorElegir(actuales => actuales.filter(p => p !== hecho))} />
        : <p role="status">Preparando la propuesta de lonas…</p>)}
      <footer><button type="button" className="ghost-button boton-3d" onClick={cancelar}>Cancelar</button><button type="submit" className="primary-button boton-3d" disabled={!destino || Boolean(error) || Boolean(rutaStock && !lonas)}>{etiqueta}</button></footer>
    </form>
  </dialog>;
}

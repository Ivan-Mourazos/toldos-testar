import React, { useState } from 'react';
import { Factory, PencilLine, RefreshCw } from 'lucide-react';
import { CORTE_NO_REGENERADO } from '../../toldosEditable.js';
import { avisoParaEditar, regenerarCortePedido } from '../toldosEditable';
import type { CoordinaStatus } from '../types';
import type { AskForConfirmation } from './NotificationCenter';
import '../coordina/flujo-editable.css';
import { entregasPedido, numeroEntrega, ofsEntrega } from '../../entregas.js';
import type { EntregaPedido } from '../../entregasTipos';
import type { DestinoEntrega } from '../../entregasTipos';
import { ElegirDestinoEntrega } from './DestinoEntrega';

/** El mismo orden y la misma barra para las tres familias de pedidos. */
export function AccionesPedido({ generado, ocupado, editandoPermitido, onEditar, elementos, coordina, preguntar, abrir,
  regenerar, generar, enviando, generarPermitido, motivoGenerar, envios, reutilizar, rutaDestinos, codigo, produccion, faltaPlano = false, etiquetaEditar = 'Corregir' }: {
  produccion?: React.ReactNode;
  generado: boolean; ocupado: boolean; editandoPermitido: boolean; onEditar: () => void; etiquetaEditar?: string;
  elementos: { of: string }[]; coordina: CoordinaStatus | null; preguntar: AskForConfirmation;
  abrir?: React.ReactNode; regenerar?: () => void; faltaPlano?: boolean; generar: (destino?: DestinoEntrega) => void; enviando?: boolean;
  rutaDestinos?: string; codigo?: string;
  generarPermitido: boolean; motivoGenerar: string; envios?: React.ReactNode; reutilizar?: React.ReactNode;
}) {
  const [consultando, setConsultando] = useState(false);
  const [eligiendo, setEligiendo] = useState(false);
  async function editar() {
    setConsultando(true);
    try {
      const aviso = await avisoParaEditar(elementos, coordina);
      if (aviso && await preguntar({ title: 'Editar un pedido aprobado', message: aviso,
        confirmLabel: 'Editar pedido', cancelLabel: 'Cancelar', tone: 'warning' }) !== 'confirm') return;
      onEditar();
    } finally { setConsultando(false); }
  }
  return <div className="review-reader-actions" aria-label="Acciones del pedido">
    {editandoPermitido && <button className="ghost-button boton-3d" type="button" disabled={ocupado || consultando} onClick={() => void editar()}>
      <PencilLine aria-hidden="true" />{etiquetaEditar}
    </button>}
    {abrir}
    {!generado && regenerar && <button className="ghost-button boton-3d" type="button" disabled={ocupado} onClick={() => void regenerarCortePedido(preguntar, regenerar, faltaPlano)}>
      <RefreshCw aria-hidden="true" />Regenerar corte
    </button>}
    {!produccion && !generado && <button className="primary-button boton-3d review-generate-button" type="button" disabled={ocupado || !generarPermitido} aria-busy={enviando}
      title={!generarPermitido ? motivoGenerar : undefined} onClick={() => rutaDestinos ? setEligiendo(true) : generar()}>
      <Factory aria-hidden="true" />{enviando ? 'Generando…' : 'Generar archivos'}
    </button>}
    {produccion}{envios}{generado && reutilizar}
    {eligiendo && rutaDestinos && <ElegirDestinoEntrega ruta={rutaDestinos} codigo={codigo ?? ''} preguntar={preguntar} cancelar={() => setEligiendo(false)} generar={d => { setEligiendo(false); generar(d); }} />}
    {!generado && !generarPermitido && motivoGenerar && <span className="review-generate-note">{motivoGenerar}</span>}
  </div>;
}

/** Marco de la ficha: cabecera, acciones y estado del corte iguales en todos los productos. */
export function CabeceraPedidoGuardado({ volver, titulo, datos, acciones, corteNoRegenerado, corteSimulado, pedido }: {
  volver: React.ReactNode; titulo: React.ReactNode; datos: string; acciones: React.ReactNode;
  corteNoRegenerado?: boolean; corteSimulado?: boolean;
  pedido?: { orderCode: string; status: string };
}) {
  return <>
    <header className="review-reader-header">{volver}<div className="review-reader-title"><h2>{titulo}</h2><small>{datos}</small></div>{acciones}</header>
    {(pedido || corteNoRegenerado || corteSimulado) && <EntregasPedido pedido={pedido} avisos={(corteNoRegenerado || corteSimulado) && <>
      {corteNoRegenerado && <span role="status" className="aviso-chip">{CORTE_NO_REGENERADO}</span>}
      {corteSimulado && <span role="status" className="aviso-chip">Corte calculado en simulación, sin plano escrito</span>}
    </>} />}
  </>;
}

/** La entrega en curso y los avisos del corte en una sola línea; el historial, plegado (Iván, 25/11/2026:
 *  eran tres bloques grandes encima de los datos de cada elemento). */
export function EntregasPedido({ pedido, avisos }: { pedido?: { orderCode: string; status: string }; avisos?: React.ReactNode }) {
  const entregas = (pedido ? entregasPedido(pedido) : []) as EntregaPedido[];
  const cerradoSinGenerar = !pedido || pedido.status === 'TERMINADO_SIN_GENERAR';
  if (cerradoSinGenerar && !entregas.length && !avisos) return null;
  const ofs = pedido && !cerradoSinGenerar && pedido.status !== 'PRODUCED' ? ofsEntrega(pedido) : null;
  return <section className="entregas-pedido" aria-label="Entregas del pedido">
    <div className="entregas-linea">
      {pedido && !cerradoSinGenerar && <span>
        <strong>{`Entrega ${numeroEntrega(pedido)}${pedido.status === 'PRODUCED' ? ' · Generada' : ' · En curso'}`}</strong>
        {ofs && (ofs.length ? ` · OF ${ofs.join(', ')}` : ' · sin OF nuevas o cambiadas')}
      </span>}
      {avisos}
    </div>
    {entregas.length > 0 && <details><summary>{entregas.length === 1 ? 'Historial: 1 entrega' : `Historial: ${entregas.length} entregas`}</summary><table><thead><tr><th>Entrega</th><th>OF generadas</th><th>Fecha y autor</th><th>Archivos</th></tr></thead><tbody>
      {entregas.map(e => <tr key={e.numero}><td>{e.numero}</td><td>{e.ofs.join(', ')}</td>
        <td>{new Date(e.fecha).toLocaleString('es-ES')} · {e.autor || 'Sin autor registrado'}
          {e.destino && <small className="entrega-archivo">{e.destino.modo === 'sustituir' ? 'Sustitución' : 'Entrega nueva'} · -{e.destino.numero}</small>}
          {Boolean(e.revisiones?.length) && <details><summary>{e.revisiones!.length} sustituciones anteriores</summary>{e.revisiones!.map((r, i) => <p key={i}>{new Date(r.fecha).toLocaleString('es-ES')} · {r.autor} · {r.destino?.modo === 'sustituir' ? 'Sustitución' : 'Generación'}</p>)}</details>}
        </td>
        <td>{e.archivos.filter((a, i, todos) => todos.findIndex(b => (b.archivedFilename || b.filename) === (a.archivedFilename || a.filename)) === i).map((a, i) => {
          const copias = e.archivos.filter(b => (b.archivedFilename || b.filename) === (a.archivedFilename || a.filename));
          return <span className="entrega-archivo" key={i} title={copias.map(f => f.savedPath).join('\n')}>
            {a.archivedFilename || a.filename}{copias.length > 1 ? ` · ${copias.length} copias` : ''}
          </span>;
        })}</td></tr>)}
    </tbody></table></details>}
  </section>;
}

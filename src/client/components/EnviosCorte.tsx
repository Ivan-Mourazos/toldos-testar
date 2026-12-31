import { controlLabel } from './controlLabels';
import React, { useEffect, useRef, useState } from 'react';
import type { EnvioCorte } from '../../corteEnviosTipos';
import { carpetaLegible } from './enviosCorteTexto';

/** El historial conserva el destino real y los nombres publicados. Los envíos de antes de 2027 pueden ser al bot. */
export function HistorialEnvios({ envios = [], motivo }: { envios?: EnvioCorte[]; motivo?: string }) {
  if (!envios.length && !motivo) return null;
  return <div className="corte-envios">
    {motivo && <p className="corte-ayuda">{motivo}</p>}
    {envios.length > 0 && <div className="corte-envios-historial" role="status"><strong>Envíos del corte</strong>
      <ul>{envios.map((e, i) => <li key={e.id}><span>{`Envío ${e.numero ?? i + 1} · Entrega ${e.entrega ?? 1} · `}{new Date(e.fecha).toLocaleString('es-ES')} · {controlLabel(e.usuario)} · {e.destino === 'bot' ? 'Bot' : e.destino === 'maquina' ? 'Máquina' : 'DXFs'}{e.parcial ? ' · Envío incompleto: revisarlo antes de repetir' : ''}{e.nota ? ` · ${e.nota}` : ''}</span><small title={e.carpeta}>{carpetaLegible(e.carpeta)} · {e.archivos.map(a => a.filename).join(' · ')}</small></li>)}</ul>
    </div>}
  </div>;
}

/** Lo que se manda desde la web; «Descargar» no pasa por el servidor de envíos. */
export type DestinoEnvio = 'maquina' | 'dxfs';
export type DestinoDxf = DestinoEnvio | 'descarga';
export const DESTINOS_DXF = [
  { valor: 'maquina', etiqueta: 'Máquina de corte (DXF y CMT)' },
  { valor: 'dxfs', etiqueta: 'Carpeta DXFs del año' },
  { valor: 'descarga', etiqueta: 'Descargar en mi PC' },
] as const;

export function SelectorDestinoDxf({ destino, elegir }: { destino: DestinoDxf; elegir: (d: DestinoDxf) => void }) {
  return <>
    <label htmlFor="destino-dxf">Destino del DXF</label>
    <select id="destino-dxf" value={destino} onChange={e => elegir(e.target.value as DestinoDxf)}>
      {DESTINOS_DXF.map(d => <option key={d.valor} value={d.valor}>{d.etiqueta}</option>)}
    </select>
  </>;
}

/** El destino se elige antes de pedir permiso para cortar. */
export function EnviosCorte({ descarga, enviar, cancelar, motivoPlano }: {
  motivoPlano?: string; descarga: string; enviar: (destino: DestinoEnvio) => void; cancelar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [destino, elegir] = useState<DestinoDxf>('maquina');
  useEffect(() => { dialogo.current?.showModal(); }, []);
  return <dialog ref={dialogo} className="destino-entrega destino-dxf bloque-3d" aria-labelledby="titulo-destino-dxf" onCancel={cancelar}>
    <h2 id="titulo-destino-dxf">DXF de corte</h2>
    <SelectorDestinoDxf destino={destino} elegir={elegir} />
    <footer><button type="button" className="ghost-button boton-3d" onClick={cancelar}>Cancelar</button>
      {destino === 'descarga' ? <a className="primary-button boton-3d" href={descarga} download onClick={cancelar}>Descargar en mi PC</a>
        : <button type="button" className="primary-button boton-3d" disabled={Boolean(motivoPlano)} title={motivoPlano || undefined} onClick={() => enviar(destino)}>{destino === 'maquina' ? 'Mandar corte a la máquina' : 'Guardar DXF'}</button>}
    </footer>
  </dialog>;
}

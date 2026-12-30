import { pedidoDeRuta } from '../salidaPedido';
import { conTarea } from '../tareas';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PdfPreviewViewer } from './PdfPreviewViewer';
import { PreviewShell } from './ReviewPlanteamientoPreview';
import type { Notify } from './NotificationCenter';

export function EstructuraToldos({ ruta, notify, children }: {
  ruta: string; notify: Notify; children: (acciones: ReactNode) => ReactNode;
}) {
  const [ocupado, setOcupado] = useState(false);
  const [url, setUrl] = useState('');
  const pendiente = useRef<AbortController | null>(null);
  useEffect(() => () => pendiente.current?.abort(), []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function preparar(guardar: boolean) {
    const control = new AbortController();
    pendiente.current = control;
    setOcupado(true);
    try {
      const respuesta = await conTarea(guardar ? 'Guardando el PDF de estructura' : 'Preparando el PDF de estructura', pedidoDeRuta(ruta),
        () => fetch(ruta, { method: guardar ? 'POST' : 'GET', signal: control.signal }));
      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}));
        throw new Error(datos.error || 'No se pudo preparar el PDF de estructura.');
      }
      if (guardar) {
        notify('PDF de estructura guardado.', { tone: 'success' });
      } else {
        const pdf = await respuesta.blob();
        if (!control.signal.aborted) setUrl(URL.createObjectURL(pdf));
      }
    } catch (error) {
      if (!control.signal.aborted) notify(error instanceof Error ? error.message : 'No se pudo preparar el PDF de estructura.', { tone: 'error' });
    } finally { if (!control.signal.aborted) setOcupado(false); }
  }

  return <>
    {children(<>
      <button className="menu-mas-item" type="button" role="menuitem" disabled={ocupado} onClick={() => void preparar(false)}>Ver / imprimir estructura</button>
    <button className="menu-mas-item" type="button" role="menuitem" disabled={ocupado} onClick={() => void preparar(true)}>Guardar PDF de estructura</button>
    </>)}
    {url && <PreviewShell title="PDF de estructura" refreshing={false} onClose={() => setUrl('')}>
      {({ heading, actions }) => <PdfPreviewViewer url={url} heading={heading} actions={actions} ariaLabel="Vista previa de la estructura" />}
    </PreviewShell>}
  </>;
}

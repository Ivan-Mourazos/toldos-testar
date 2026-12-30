import React, { useContext, useState } from 'react';
import { Factory, FileText, Package, PencilRuler, Scissors } from 'lucide-react';
import type { DestinoEntrega } from '../../entregasTipos';
import type { AskForConfirmation, Notify } from './NotificationCenter';
import { MenuMas } from './MenuMas';
import { ElegirDestinoEntrega } from './DestinoEntrega';
import { CorteMaquinaContexto } from './CorteMaquina';
import { EnviosCorte } from './EnviosCorte';
import { MaterialStock } from './MaterialStock';
import { ejecutarSalidaPedido, type LonaAprobada } from '../salidaPedido';

/** Las tres familias comparten acciones, confirmaciones y vuelta al listado. */
export function ProduccionPedido({ ruta, rutaPdf, rutaPlano, rutaCorte, tecnico, codigo, generado, permitido, motivo, motivoPlano, ocupado,
  usuario, notify, preguntar, onChanged, onVolver, guardado, mas }: {
  ruta: string; rutaPdf: string; rutaPlano: string; rutaCorte?: string; tecnico: string; codigo: string;
  generado: boolean; permitido: boolean; motivo: string; motivoPlano?: string; ocupado: boolean; usuario: string; notify: Notify; preguntar: AskForConfirmation;
  onChanged?: () => void; onVolver: () => void; guardado: { ruta: string; cuerpo: Record<string, unknown>; usuario: string }; mas?: React.ReactNode;
}) {
  const { settings } = useContext(CorteMaquinaContexto);
  const [trabajando, setTrabajando] = useState<'produccion' | 'pdf' | 'plano' | 'dxf' | null>(null);
  const [eleccion, elegir] = useState<'produccion' | 'pdf' | 'dxf' | 'material' | null>(null);
  async function ejecutar(accion: 'produccion' | 'pdf' | 'plano' | 'dxf', destinoEntrega?: DestinoEntrega, destino?: 'bot' | 'dxfs', tecnicoDestino?: string, lonasAprobadas?: LonaAprobada[]) {
    if (trabajando || ocupado) return;
    elegir(null);
    setTrabajando(accion);
    try {
      await ejecutarSalidaPedido({ ruta: accion === 'produccion' ? ruta + '/produccion' : accion === 'pdf' ? rutaPdf : accion === 'plano' ? rutaPlano : rutaCorte + '/enviar',
        usuario, preguntar, notify, guardado, maquina: settings?.corteDirectoEnabled, actualizado: onChanged, destinoEntrega, bot: accion === 'produccion' ? Boolean(rutaCorte) : destino === 'bot',
        // Al elegir «Sustituir» ya se ha confirmado la lista de archivos: no se pregunta otra vez por el mismo PDF.
        cuerpo: { soloPdf: accion === 'pdf', sinPdf: true, destino, tecnicoDestino, ...(accion === 'pdf' && destinoEntrega?.modo === 'sustituir' ? { confirmOverwrite: true } : {}) }, lonasAprobadas,
        terminado: () => { onChanged?.(); if (accion === 'produccion') onVolver(); } });
    } finally { setTrabajando(null); }
  }
  const bloqueado = ocupado || Boolean(trabajando);
  return <>
    {!generado && <button type="button" className="primary-button boton-3d review-generate-button" disabled={bloqueado || !permitido || Boolean(motivoPlano)} title={motivoPlano || motivo || undefined} aria-busy={trabajando === 'produccion'}
      onClick={() => elegir('produccion')}><Factory size={16} aria-hidden="true" />{trabajando === 'produccion' ? 'Preparando producción…' : 'Pasar a producción'}</button>}
    <MenuMas etiqueta="Hacer por separado">
      <button type="button" role="menuitem" className="menu-mas-item" disabled={bloqueado || !permitido || Boolean(motivoPlano)} title={motivoPlano || motivo || undefined} onClick={() => elegir('pdf')}><FileText size={16} aria-hidden="true" />Generar PDF</button>
      {rutaCorte && <button type="button" role="menuitem" className="menu-mas-item" disabled={bloqueado || !permitido} onClick={() => void ejecutar('plano')}><PencilRuler size={16} aria-hidden="true" />Guardar plano</button>}
      {rutaCorte && <button type="button" role="menuitem" className="menu-mas-item" disabled={bloqueado || Boolean(motivoPlano)} title={motivoPlano || undefined} onClick={() => elegir('dxf')}><Scissors size={16} aria-hidden="true" />DXF de corte</button>}
      {generado && <button type="button" role="menuitem" className="menu-mas-item" disabled={bloqueado} onClick={() => elegir('material')}><Package size={16} aria-hidden="true" />Material para el stock</button>}
      {mas}
    </MenuMas>
    {eleccion === 'material' && <MaterialStock ruta={ruta} codigo={codigo} usuario={usuario} notify={notify} cerrar={() => elegir(null)} />}
    {(eleccion === 'produccion' || eleccion === 'pdf') && <ElegirDestinoEntrega ruta={ruta + '/destinos-entrega'} codigo={codigo} preguntar={preguntar} cancelar={() => elegir(null)}
      rutaStock={eleccion === 'produccion' ? ruta + '/stock-lona/propuesta' : undefined}
      soloPdf={eleccion === 'pdf'} etiqueta={eleccion === 'produccion' ? 'Pasar a producción' : 'Generar PDF'} generar={(d, lonas) => void ejecutar(eleccion, d, undefined, undefined, lonas)} />}
    {eleccion === 'dxf' && rutaCorte && <EnviosCorte motivoPlano={motivoPlano} tecnicoPedido={tecnico} descarga={rutaCorte + '/descargar/dxf'} cancelar={() => elegir(null)} enviar={(d, t) => {
      if (!permitido) { notify(motivo, { tone: 'warning' }); return; }
      void ejecutar('dxf', undefined, d, t);
    }} />}
  </>;
}

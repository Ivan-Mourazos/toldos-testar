import { AccionesCorteMaquina } from '../components/CorteMaquina';
import { ProduccionPedido } from '../components/ProduccionPedido';
import { guardarToldosEditable } from '../toldosEditable';
import type { DestinoEntrega } from '../../entregasTipos';
import { pedidoEntrega } from '../../entregas.js';
import { solicitarGeneracion } from '../reintentarGeneracion';
import React, { useCallback, useEffect, useState } from 'react';
import { CopyPlus, ExternalLink, Factory, FileSearch, FileText, Scissors } from 'lucide-react';
import { formOptions } from '../../domain/modelBehavior.js';
import { elementosAprobacion, modeloElemento } from '../../remolques/flujo/pedido.ts';
import type { ElementoGuardado, PedidoRemolques } from '../../remolques/flujo/tipos.ts';
import { isPendingGeneration, normalizeOf, reviewerName, TERMINADO_SIN_GENERAR } from '../../reviewRules.js';
import type { AskForConfirmation, Notify } from '../components/NotificationCenter';
import { controlLabel } from '../components/controlLabels';
import { useCoordinaStatus } from '../hooks/useCoordinaStatus';
import type { CoordinaStatus } from '../types';
import { CorteRemolques, type VistaCorteRemolques } from './CorteRemolques';
import { CadPaginasPuertas } from '../puertas/CadPaginasPuertas';
import { estadoGenerarRemolques, ficherosPrevistos, opcionesCorteRemolques } from './generarPedido';
import { puedeEditarToldos } from '../generatePermission';
import { ConfirmarGestionRegistro, type GestionRegistro } from '../components/ConfirmarGestionRegistro';
import { MenuMas } from '../components/MenuMas';
import { mensajeGestionRegistro, solicitarGestionRegistro } from '../gestionRegistro';
import { LecturaPedidoRemolques } from './LecturaPedidoRemolques';
import { formatearNumeroEs } from './numeroEs';
import { DocumentosPedido } from '../components/DocumentosPedido';
import { PlanteamientoPedido } from '../components/PlanteamientoPedido';
import { HistorialEnvios } from '../components/EnviosCorte';
import { AccionesPedido, CabeceraPedidoGuardado } from '../components/AccionesPedido';
import { useCortePedidoEditable } from '../useCortePedidoEditable';
import { aprobadaOPasada } from '../../toldosEditable.js';
import { abrirCorteGuardado, preguntarCambioCorte, decidirCortePendiente, type CortePendiente } from '../toldosEditable';

// Un pedido de remolques abierto desde Pedidos (fase 5), con las acciones del de toldos: ver la
// hoja, «Corregir», «Generar archivos» (con todo aprobado o pasado en CoordinaOT) y, ya
// generado, abrir su PDF y «Reutilizar datos». Debajo de la lista de elementos, el pedido entero en
// solo lectura (LecturaPedidoRemolques), como el formulario de lectura de los toldos.

function fechaHora(valor: string) {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? valor : new Intl.DateTimeFormat('es-ES', { dateStyle: 'short', timeStyle: 'short' }).format(fecha);
}

const nombreElemento = (elemento: ElementoGuardado) => (elemento.tipo === 'lona' ? `Remolque · ${modeloElemento(elemento)}`
  : elemento.tipo === 'ganado' ? `Ganado · ${modeloElemento(elemento)}` : 'Baquetón');

/** Lo que no dicen las pestañas, en una línea encima de los datos del elemento (Iván, 25/11/2026:
 *  la lista de elementos de antes repetía las pestañas y ocupaba sitio). */
function DatosElemento({ elemento, coordina }: { elemento: ElementoGuardado; coordina: CoordinaStatus | null }) {
  const of = normalizeOf(elemento.input.cabecera.ordenFabricacion ?? '');
  const enCoordina = coordina?.disponible && of ? coordina.ofs?.[of] : undefined;
  const aprobadoPor = aprobadaOPasada(enCoordina?.estado) && enCoordina?.revisor
    ? reviewerName(enCoordina.revisor, formOptions.tecnicos as string[])
    : '';
  return <>
    <p className="rem-editor-datos">
      <strong>{nombreElemento(elemento)}</strong>
      <span>{`${formatearNumeroEs(elemento.input.largo)} × ${formatearNumeroEs(elemento.input.ancho)} cm`}</span>
      <span>{`OF ${of || '—'}`}</span>
      <span className="rem-pedido-material" title={elemento.input.material}>{elemento.input.material || 'Sin material'}</span>
      {aprobadoPor && <span className="orders-detail-approved">{`Aprobado por ${controlLabel(aprobadoPor)}`}</span>}
    </p>
    {(enCoordina?.estado === 'devuelta' || enCoordina?.nota) && (
      <p className="orders-detail-returned"><strong>Devuelta en CoordinaOT:</strong> {enCoordina.nota || 'sin nota'}</p>
    )}
  </>;
}

export function FichaPedidoRemolques({ pedido, cargando, coordina, currentUser, generando, onBack, onCorregir, onReutilizar, onGenerar, onEnviado, onGestion, onProduccionTerminada, notify, onConfirm, elementoInicial, textoVolver = '← Pedidos' }: {
  pedido: PedidoRemolques | null;
  cargando: boolean;
  coordina: CoordinaStatus | null;
  currentUser: string;
  generando: boolean;
  onProduccionTerminada?: () => void;
  onGestion?: (accion: GestionRegistro, texto: string) => void;
  onBack: () => void;
  onCorregir: () => void;
  onReutilizar: () => void;
  onGenerar: (destino?: DestinoEntrega) => void;
  /** Tras mandar o guardar el corte: volver a leer el pedido. */
  onEnviado?: () => void;
  notify: Notify;
  onConfirm: AskForConfirmation;
  /** El elemento que se abre primero en la lectura (por su versión); sin él, el primero. */
  elementoInicial?: string;
  /** El texto del botón de volver: «← Buscar remolques» si se abrió desde el buscador. */
  textoVolver?: string;
}) {
  const [gestion, setGestion] = useState<GestionRegistro | null>(null);
  const claveCorte = `${pedido?.orderCode}|${pedido?.updatedAt}`;
  const [vistaCorte, setVistaCorte] = useState<{ clave: string; datos: VistaCorteRemolques } | null>(null);
  const recibirVista = useCallback((datos: VistaCorteRemolques) => setVistaCorte({ clave: claveCorte, datos }), [claveCorte]);
  const opcionesCorte = pedido ? opcionesCorteRemolques(pedido, vistaCorte?.clave === claveCorte ? vistaCorte.datos : undefined)
    : { falta: 'Cargando el pedido…', aplica: false };
  const corte = useCortePedidoEditable({ tipo: 'remolques', pedido, cuerpo: { elementos: pedido?.elementos, params: pedido?.params, clienteRps: pedido?.clienteRps },
    ...opcionesCorte,
    usuario: currentUser, notify, preguntar: onConfirm, onChanged: onEnviado, gestionRegistro: true });
  const volver = <button type="button" className="ghost-button boton-3d reviews-back-button" onClick={onBack}>{textoVolver}</button>;
  if (cargando) {
    return <section className="review-reader">{volver}<div className="review-empty"><FileSearch aria-hidden="true" />Cargando el pedido…</div></section>;
  }
  if (!pedido) {
    return <section className="review-reader">{volver}<div className="review-empty"><FileSearch aria-hidden="true" />No se pudo abrir el pedido.</div></section>;
  }
  const generado = pedido.status === 'PRODUCED';
  const terminado = pedido.status === TERMINADO_SIN_GENERAR;
  const edicion = pedido.ediciones?.at(-1);
  const bloqueado = generando || corte.ocupado;
  const { allowed, note } = estadoGenerarRemolques(pedido, currentUser, coordina);
  // Cualquier técnico edita; el aviso de aprobación se muestra desde la barra común.
  const corregible = puedeEditarToldos(currentUser);
  const permisoCorte = estadoGenerarRemolques(Object.assign({}, pedidoEntrega(pedido), { status: 'PENDING_REVIEW' as const, entregas: [] }), currentUser, coordina);
  const ruta = `/api/remolques/pedidos/${encodeURIComponent(pedido.orderCode)}`;
  const datos = [
    pedido.summary.customer || 'Sin cliente',
    pedido.summary.orderDate && `pedido del ${pedido.summary.orderDate.split('-').reverse().join('/')}`,
    pedido.summary.technician && `autor ${controlLabel(pedido.summary.technician)}`,
    edicion && `Editado por ${controlLabel(edicion.usuario)} el ${new Date(edicion.fecha).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })}`,
    !edicion && pedido.updatedAt && `guardado ${fechaHora(pedido.updatedAt)}${pedido.updatedBy ? ` por ${controlLabel(pedido.updatedBy)}` : ''}`,
  ].filter(Boolean).join(' · ');

  return (
    <section className="review-reader rem-pedido-guardado" aria-label={`Pedido de remolques ${pedido.orderCode}`}>
      <CabeceraPedidoGuardado pedido={pedido} volver={volver} titulo={<>{pedido.orderCode}<span className="orders-kind-tag familia-tag is-remolques">Remolque</span></>}
        datos={datos} corteNoRegenerado={pedido.corteNoRegenerado} corteSimulado={pedido.corteSimulado}
        acciones={<AccionesPedido generado={generado || terminado} ocupado={bloqueado} enviando={generando} editandoPermitido={corregible} etiquetaEditar="Editar"
          onEditar={onCorregir} elementos={elementosAprobacion(pedido)} coordina={coordina} preguntar={onConfirm} abrir={terminado ? null : corte.abrir}
          regenerar={corregible && !terminado && corte.abrir ? () => void corte.regenerar() : undefined} codigo={pedido.orderCode} rutaDestinos={`${ruta}/destinos-entrega`} generar={onGenerar} generarPermitido={allowed} motivoGenerar={note}
          envios={onGestion && <>
            {(terminado || isPendingGeneration(pedido.status)) && <button type="button" className="ghost-button boton-3d"
              disabled={bloqueado || !corregible} onClick={() => setGestion(terminado ? 'reabrir' : 'terminar')}>
              {terminado ? 'Volver a pendiente' : 'Marcar como terminado'}
            </button>}
            <MenuMas>
              <button type="button" role="menuitem" className="menu-mas-item" disabled={bloqueado || !corregible}
                onClick={() => setGestion('papelera')}>Enviar a la papelera</button>
            </MenuMas>
          </>}
          produccion={!terminado && <ProduccionPedido ruta={ruta} rutaPdf={ruta + '/generar'} rutaPlano={ruta + '/guardar-plano'} rutaCorte={opcionesCorte.aplica ? ruta + '/corte' : undefined}
            tecnico={pedido.summary.technician || ''} codigo={pedido.orderCode} generado={generado} permitido={Boolean(currentUser.trim()) && (generado ? permisoCorte.allowed : allowed)} motivo={note}
            ocupado={generando || corte.ocupado} usuario={currentUser} notify={notify} preguntar={onConfirm} onChanged={onEnviado} onVolver={onProduccionTerminada ?? onBack}
            guardado={{ ruta: '/api/remolques/pedidos/guardar-registro', cuerpo: { elementos: pedido.elementos, params: pedido.params, clienteRps: pedido.clienteRps }, usuario: currentUser }}
            mas={generado ? <button type="button" role="menuitem" className="menu-mas-item" onClick={onReutilizar}><CopyPlus size={16} aria-hidden="true" />Reutilizar datos</button> : null} />} />} />

      {gestion && onGestion && <ConfirmarGestionRegistro accion={gestion} codigo={pedido.orderCode} onClose={() => setGestion(null)}
        onConfirmar={texto => { setGestion(null); onGestion(gestion, texto); }} />}
      {pedido.terminadoSinGenerar && <div className="review-production-block bloque-3d">
        <div className="review-production-summary"><span>
          <strong>Terminado sin generar</strong>
          <small>{fechaHora(pedido.terminadoSinGenerar.fecha)} · {controlLabel(pedido.terminadoSinGenerar.usuario)}</small>
          {pedido.terminadoSinGenerar.motivo && <p>{pedido.terminadoSinGenerar.motivo}</p>}
        </span></div>
      </div>}

      {generado && pedido.production && (
        <div className="review-production-block bloque-3d" role="status">
          <div className="review-production-summary">
            <Factory aria-hidden="true" />
            <span>
              <strong>{`Archivos generados${pedido.production.createdBy ? ` por ${controlLabel(pedido.production.createdBy)}` : ''}`}</strong>
              <small>{`${fechaHora(pedido.production.createdAt)}${pedido.reviewedBy ? ` · revisado por ${controlLabel(pedido.reviewedBy)}` : ''}`}</small>
            </span>
          </div>
          <div className="review-generated-files">
            <a className="review-generated-file chip-3d is-pdf" href={`${ruta}/archivo`} target="_blank" rel="noreferrer"
              title={pedido.production.files.map((fichero) => fichero.savedPath).join('\n')}>
              <span className="review-generated-file-icon"><FileText aria-hidden="true" /></span>
              <span><strong>{pedido.production.files[0]?.filename ?? 'Hoja de taller'}</strong><small>Hoja de taller PDF · planteamientos y oficina técnica</small></span>
              <ExternalLink aria-hidden="true" />
            </a>
            {pedido.production.corte?.files.map((fichero) => (
              <span className="review-generated-file chip-3d" key={fichero.savedPath} title={fichero.savedPath}>
                <span className="review-generated-file-icon"><Scissors aria-hidden="true" /></span>
                <span><strong>{fichero.filename}</strong><small>{`${fichero.type === 'corte-lona' ? 'Corte del bot' : 'Plano de revisión'} · ${fichero.material}`}</small></span>
              </span>
            ))}
          </div>
          {pedido.production.corte && pedido.production.corte.avisos.length > 0 && (
            <ul className="corte-avisos">{pedido.production.corte.avisos.map((aviso, i) => <li key={i}>{aviso}</li>)}</ul>
          )}
        </div>
      )}


      {/* key: otro pedido empieza otra vez por su primer elemento. */}
      <LecturaPedidoRemolques key={pedido.orderCode} pedido={pedido} versionInicial={elementoInicial}
        datosElemento={(version) => {
          const elemento = pedido.elementos.find((e) => e.version === version);
          return elemento ? <DatosElemento elemento={elemento} coordina={coordina} /> : null;
        }} />

      {/* Debajo de los datos (Iván, 20/10/2026). El corte es el plano del CAD, como en toldos y puertas (Iván, 25/11/2026);
          sin DWG, el corte que calcula la web. */}
      <DocumentosPedido planteamiento={<PlanteamientoPedido origen={`${ruta}/vista-previa`} version={pedido.updatedAt} />}
        corte={<CadPaginasPuertas
          producto="remolques"
          key={pedido.orderCode}
          orderCode={pedido.orderCode}
          version={pedido.updatedAt}
          noRegenerado={pedido.corteNoRegenerado}
          onActualizarCorte={corregible && !terminado && !generando ? () => corte.regenerar() : undefined}
          actualizando={corte.ocupado}
          fallback={<CorteRemolques ruta={ruta} version={pedido.updatedAt} generado notify={notify} onConfirm={onConfirm} onVista={recibirVista} />}
        />} />
      {!terminado && opcionesCorte.aplica && <AccionesCorteMaquina ruta={ruta + "/corte"} codigo={pedido.orderCode} onEnviado={onEnviado}
        guardado={{ ruta: '/api/remolques/pedidos/guardar-registro', cuerpo: { elementos: pedido.elementos, params: pedido.params, clienteRps: pedido.clienteRps }, usuario: currentUser }} />}
      <HistorialEnvios envios={pedido.enviosCorte} />
    </section>
  );
}

export function PedidoRemolquesDetalle({ orderCode, refreshKey, currentUser, onBack, onCorregir, onReutilizar, onChanged, onToast, onConfirm, elementoInicial, textoVolver, pedidoInicial, onProduccionTerminada }: {
  pedidoInicial?: PedidoRemolques;
  onProduccionTerminada?: () => void;
  orderCode: string;
  refreshKey: number;
  currentUser: string;
  /** El elemento que se abre elegido (por su versión): el de la fila pulsada en el buscador. */
  elementoInicial?: string;
  textoVolver?: string;
  onBack: () => void;
  onCorregir: (pedido: PedidoRemolques) => void;
  onReutilizar: (pedido: PedidoRemolques) => void;
  onChanged: () => void;
  onToast: Notify;
  onConfirm: AskForConfirmation;
}) {
  const [detalle, setDetalle] = useState<{ orderCode: string; pedido: PedidoRemolques | null } | null>(()=>pedidoInicial?.orderCode===orderCode?{orderCode,pedido:pedidoInicial}:null);
  const [generando, setGenerando] = useState(false);
  const cargando = detalle?.orderCode !== orderCode;
  const pedido = detalle && detalle.orderCode === orderCode ? detalle.pedido : null;
  // Las OF del pedido abierto en CoordinaOT; un pedido generado no necesita preguntar.
  const ofs = pedido ? elementosAprobacion(pedido).map((item) => item.of) : [];
  const { status: coordina } = useCoordinaStatus(ofs, Boolean(pedido));

  useEffect(() => {
    let cancelado = false;
    fetch(`/api/remolques/pedidos/${encodeURIComponent(orderCode)}`, { cache: 'no-store' })
      .then(async (respuesta) => {
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.error || 'No se pudo abrir el pedido.');
        return datos as PedidoRemolques;
      })
      .then((leido) => { if (!cancelado) setDetalle({ orderCode, pedido: leido }); })
      .catch((error) => {
        if (cancelado) return;
        setDetalle({ orderCode, pedido: null });
        onToast(error instanceof Error ? error.message : 'No se pudo abrir el pedido.', { tone: 'error' });
      });
    return () => { cancelado = true; };
  }, [orderCode, refreshKey, onToast]);

  async function gestionar(accion: GestionRegistro, texto: string) {
    if (!pedido || generando) return;
    setGenerando(true);
    try {
      const actualizado = await solicitarGestionRegistro<PedidoRemolques>(
        `/api/remolques/pedidos/${encodeURIComponent(orderCode)}`, accion, currentUser, texto);
      if (accion === 'papelera') onBack();
      else setDetalle({ orderCode, pedido: actualizado });
      onChanged();
      onToast(mensajeGestionRegistro[accion], { tone: 'success' });
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'No se pudo actualizar el pedido.', { tone: 'error' });
    } finally {
      setGenerando(false);
    }
  }

  async function generar(destinoEntrega?: DestinoEntrega) {
    if (!pedido || !estadoGenerarRemolques(pedido, currentUser, coordina).allowed) return;
    const codigo = pedido.orderCode;
    const inicial = destinoEntrega ? 'confirm' : await onConfirm({
      title: `Generar archivos de ${codigo}`,
      message: 'CoordinaOT ya lo ha aprobado. Se guardará la hoja de taller, con quién la revisó y los datos del pedido dentro, en las dos carpetas de remolques.',
      details: ficherosPrevistos(pedido),
      confirmLabel: 'Sí, generar archivos',
      cancelLabel: 'Ahora no',
      tone: 'warning',
    });
    if (inicial !== 'confirm') return;
    setGenerando(true);
    let confirmOverwrite = destinoEntrega?.modo === 'sustituir';
    let aceptarHuellaCorte: string | undefined;
    let aceptarCorteNoRegenerado: string | undefined;
    try {
      for (;;) {
        const { respuesta, datos } = await solicitarGeneracion(`/api/remolques/pedidos/${encodeURIComponent(codigo)}/generar`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ destinoEntrega, confirmarEntrega: Boolean(destinoEntrega), confirmOverwrite, aceptarHuellaCorte, aceptarCorteNoRegenerado, savedBy: currentUser }),
        }, async (respuesta) => ({ respuesta, datos: await respuesta.json() as CortePendiente & { needsPrepararEntrega?: boolean; error?: string; cambioCorte?: boolean; huella?: string; needsConfirmation?: boolean; existing?: string[]; unchanged?: boolean; nombre?: string; avisos?: string[] } }),
        () => onToast('Reintentando…', { tone: 'info' }));
        if (respuesta.status === 409 && datos.needsPrepararEntrega) {
          const preparado = await guardarToldosEditable({ ...{ elementos: pedido.elementos.map(e => ({ version: e.version, tipo: e.tipo, input: e.input })), params: pedido.params, clienteRps: pedido.clienteRps }, destinoEntrega, confirmarEntrega: true, confirmarEntradaEntrega: true, savedBy: currentUser, confirmOverwrite: true, confirmPlanoOverwrite: true, decisionCorte: 'regenerar' }, onConfirm, async () => {}, '/api/remolques/pedidos');
          if (!preparado) return;
          continue;
        }
        if (respuesta.status === 409 && datos.corteNoRegenerado) {
          const permiso = await decidirCortePendiente(datos, onConfirm, { ruta: '/api/remolques/pedidos', cuerpo: { elementos: pedido.elementos, params: pedido.params, clienteRps: pedido.clienteRps }, usuario: currentUser }, onChanged);
          if (permiso === null) return;
          aceptarCorteNoRegenerado = permiso || undefined;
          continue;
        }
        if (respuesta.status === 409 && datos.cambioCorte) {
          if (!await preguntarCambioCorte(onConfirm, () => abrirCorteGuardado(`/api/remolques/pedidos/${encodeURIComponent(codigo)}/corte-dwg`), datos.avisos)) return;
          aceptarHuellaCorte = datos.huella;
          continue;
        }
        if (respuesta.status === 409 && datos.needsConfirmation && !confirmOverwrite) {
          const eleccion = await onConfirm({
            title: 'Sustituir archivos existentes',
            message: 'La hoja de taller de este pedido ya está en las carpetas. Comprueba la lista antes de sustituirla.',
            details: datos.existing,
            confirmLabel: 'Sustituir archivos',
            cancelLabel: 'Conservar archivos',
            tone: 'danger',
          });
          if (eleccion !== 'confirm') return;
          confirmOverwrite = true;
          continue;
        }
        if (!respuesta.ok) throw new Error(datos.error || 'No se pudieron generar los archivos.');
        // Se releen pendientes, historial y contador: el pedido pasa a «Generados».
        onChanged();
        onBack();
        if (datos.unchanged) {
          onToast('Este pedido ya estaba generado.', { tone: 'info', title: 'Sin cambios' });
          return;
        }
        onToast(`Guardada la hoja de taller ${datos.nombre ?? ''} en planteamientos y en oficina técnica.`, { tone: 'success', title: 'Archivos generados' });
        return;
      }
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'No se pudieron generar los archivos.', { tone: 'error' });
    } finally {
      setGenerando(false);
    }
  }

  return (
    <FichaPedidoRemolques
      pedido={pedido}
      cargando={cargando}
      coordina={coordina}
      currentUser={currentUser}
      generando={generando}
      onBack={onBack}
      onCorregir={() => { if (pedido) onCorregir(pedido); }}
      onReutilizar={() => { if (pedido) onReutilizar(pedido); }}
      onGenerar={d => void generar(d)}
      onEnviado={onChanged}
      onGestion={(accion, texto) => void gestionar(accion, texto)}
      notify={onToast}
      onConfirm={onConfirm}
      elementoInicial={elementoInicial}
      textoVolver={textoVolver}
      onProduccionTerminada={onProduccionTerminada}
    />
  );
}

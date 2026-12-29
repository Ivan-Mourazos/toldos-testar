import { EstructuraToldos } from './EstructuraToldos';
import { BuscarPlanoToldos } from './BuscarPlanoToldos';
import { AccionesCorteMaquina } from './CorteMaquina';
import { ProduccionPedido } from './ProduccionPedido';
import { ejecutarSalidaPedido } from '../salidaPedido';
import type { DestinoEntrega } from '../../entregasTipos';
import React, { useEffect, useMemo, useState } from 'react';
import { isPendingGeneration, TERMINADO_SIN_GENERAR } from '../../reviewRules.js';
import { MenuMas } from './MenuMas';
import { ConfirmarGestionRegistro, type GestionRegistro } from './ConfirmarGestionRegistro';
import { ClipboardCheck, CopyPlus, Download, ExternalLink, Factory, FileSearch, FileSpreadsheet, FileText } from 'lucide-react';
import type { Calculation, CoordinaStatus, ReviewPackage, RuleParameters } from '../types';
import type { EstadoCorte } from '../corteLona';
import { OrderView } from '../views/OrderView';
import { toldosConCorte } from './CorteLona';
import { CadPaginas } from './CadPaginas';
import { DocumentosPedido } from './DocumentosPedido';
import { BotonesFlujoCorte, motivoPlanoRevisado, PlanoCorteToldos, useFlujoCorteDwg } from '../flujoCorteDwg';
import { PlanteamientoPedido } from './PlanteamientoPedido';
import { controlLabel } from './controlLabels';
import { generateState, puedeEditarToldos } from '../generatePermission';
import { AccionesPedido, CabeceraPedidoGuardado } from './AccionesPedido';
import { HistorialEnvios } from './EnviosCorte';
import { ofsEntrega, pedidoEntrega } from '../../entregas.js';
import type { AskForConfirmation, Notify } from './NotificationCenter';

const noop = () => undefined;

// Pedido abierto (rediseño 24/09/2026): ya no se aprueba ni se devuelve desde aquí (lo
// hace CoordinaOT). Un solo desplazamiento: ver el PDF, corregir, generar archivos y enviar
// el corte con sus botones propios, con aprobación comprobada.
export function ReviewOrderDetail({
  review,
  parameters,
  loading,
  currentUser,
  coordinaStatus,
  disabled,
  generating,
  onBack,
  onEdit,
  onReuse,
  onGenerate,
  notify = noop,
  onConfirm = async () => 'cancel',
  onGuardarCorte,
  onGestion,
  onChanged
}: {
  review: ReviewPackage | null;
  parameters: RuleParameters;
  loading: boolean;
  currentUser: string;
  coordinaStatus: CoordinaStatus | null;
  disabled: boolean;
  generating: boolean;
  onBack: () => void;
  onEdit: () => void;
  onReuse: () => void;
  onGenerate: (destino?: DestinoEntrega) => void;
  notify?: Notify;
  onConfirm?: AskForConfirmation;
  onGuardarCorte?: (estado: EstadoCorte | null) => Promise<void> | void;
  onChanged?: () => void;
  onGestion?: (accion: GestionRegistro, texto: string) => void;
}) {
  const availableModels = useMemo(
    () => Array.from(new Set(review?.order.awnings.map((awning) => awning.model).filter(Boolean) || [])),
    [review]
  );
  // Cada toldo necesita un id propio para repartir los avisos: en pedidos con el id
  // vacío o repetido, cada fila de «Qué revisar» se llevaba los avisos de todos.
  const order = useMemo(() => review ? withUniqueAwningIds(review.order) : null, [review]);
  const reviewParameters = review?.order.parameters || parameters;
  // Un solo cálculo para «Qué revisar» y para el estado de cada toldo en el índice de
  // los bloques: si no, el índice daba ✓ a un toldo con errores de cálculo.
  const [diagnostics, setDiagnostics] = useState<Calculation['diagnostics'] | null>(null);
  // Lo que le falta al corte de lona para poder mandarlo (null: al día); lo dice el bloque del corte (CorteLona).
  const [faltaCorte, setFaltaCorte] = useState<string | null>('Comprobando el corte…');

  // Confirmar la regeneración guarda el corte directamente; no queda una versión local pendiente.
  const [generandoCorte, setGenerandoCorte] = useState(false);
  const [reservando, setReservando] = useState(false);
  const estadoCorte = review?.corteLona ?? null;
  const terminado = review?.status === TERMINADO_SIN_GENERAR;
  const [busqueda, setBusqueda] = useState<string | null>(null);
  const [gestion, setGestion] = useState<GestionRegistro | null>(null);
  const autorDelCorte = Boolean(review && order && isPendingGeneration(review.status) && onGuardarCorte && currentUser);
  const conFlujoCorte = autorDelCorte && Boolean(review && toldosConCorte(review.order).length > 0)
    && !review?.corteConfirmado;
  const flujoCorte = useFlujoCorteDwg({ base: '/api/corte-lona/borrador', codigo: review?.orderCode ?? '',
    entrada: JSON.stringify({ order: review?.order ?? null, corteLona: estadoCorte }),
    cuerpo: () => ({ order: review?.order, corteLona: estadoCorte }), aplica: conFlujoCorte, falta: faltaCorte, usuario: currentUser,
    notify, askForConfirmation: onConfirm, activo: conFlujoCorte || Boolean(review?.corteConfirmado), editable: true });

  const estadoPlano = flujoCorte.estado?.planoRevisado;
  const motivoPlano = motivoPlanoRevisado(estadoPlano, review?.orderCode);
  useEffect(() => {
    if (motivoPlano) notify(motivoPlano, { tone: 'warning' });
  }, [motivoPlano, notify]);

  useEffect(() => {
    if (!order) return undefined;
    const controller = new AbortController();
    fetch('/api/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...order, parameters: reviewParameters }),
      signal: controller.signal
    })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => setDiagnostics(data?.diagnostics || []))
      .catch(() => { /* cancelado o sin conexión: el resumen sale sin avisos */ });
    return () => controller.abort();
  }, [order, reviewParameters]);

  const backButton = <button type="button" className="ghost-button boton-3d reviews-back-button" onClick={onBack}>← Pedidos</button>;

  if (loading) {
    return <section className="review-reader">{backButton}<div className="review-empty"><FileSearch aria-hidden="true" />Cargando el pedido y su vista previa…</div></section>;
  }

  if (!review || !order) {
    return <section className="review-reader">{backButton}<div className="review-empty"><FileSearch aria-hidden="true" />Selecciona un pedido para revisarlo.</div></section>;
  }

  // Corregir un generado prepara otra entrega; los archivos de la anterior siguen siendo históricos.
  const isProduced = review.status === 'PRODUCED';
  const produced = isProduced && Boolean(review.production);
  // CoordinaOT solo decide si todas las OF permiten generar; no importa el autor.
  const { allowed: canGenerate, note: generateNote } = generateState(review, currentUser, coordinaStatus);
  // Cualquier usuario de oficina puede corregir; CoordinaOT solo condiciona la salida.
  const editable = puedeEditarToldos(currentUser);
  const edicion = review.ediciones?.at(-1);
  const cortePermitido = generateState(Object.assign({}, pedidoEntrega(review), { status: 'PENDING_REVIEW' as const, entregas: [] }), currentUser, coordinaStatus);
  const puedeEnviar = Boolean(currentUser.trim());
  const conCorteLona = toldosConCorte(review.order).length > 0;
  const pdfIndex = review.production?.files?.findIndex(file => file.type === 'pdf') ?? -1;
  const pdfGenerado = isProduced && pdfIndex >= 0;

  const pendiente = isPendingGeneration(review.status);
  const accionesRegistro = onGestion && <MenuMas>
    <button type="button" role="menuitem" className="menu-mas-item" disabled={disabled || !currentUser}
      onClick={() => setGestion('papelera')}>Enviar a la papelera</button>
  </MenuMas>;

  // En un terminado no se consulta CoordinaOT desde aquí: la aprobación la comprueba el servidor al reservar.
  const reservaPermitida = puedeEnviar && (terminado || (isProduced ? cortePermitido.allowed : canGenerate));
  const reservasAparte = Object.entries(review.reservasAparte ?? {});

  async function reservarMaterial() {
    if (!review || reservando) return;
    const ofs = ofsEntrega(review);
    if (await onConfirm({ title: 'Reservar material en RPS', message: `Se mandará a RPS la reserva de ${ofs.length === 1 ? 'la OF' : 'las OF'} ${ofs.join(', ')}. No genera el PDF ni manda el corte.`,
      confirmLabel: 'Reservar material', cancelLabel: 'Cancelar' }) !== 'confirm') return;
    setReservando(true);
    try {
      await ejecutarSalidaPedido({ ruta: `/api/reviews/${encodeURIComponent(review.orderCode)}/reserva`, usuario: currentUser,
        preguntar: onConfirm, notify, terminado: () => onChanged?.() });
    } finally { setReservando(false); }
  }
  const itemReserva = <button type="button" role="menuitem" className="menu-mas-item" disabled={disabled || generandoCorte || reservando || !reservaPermitida}
    title={reservaPermitida ? undefined : (isProduced ? cortePermitido.note : generateNote) || undefined}
    onClick={() => void reservarMaterial()}><ClipboardCheck size={16} aria-hidden="true" />Reservar material en RPS</button>;

  async function regenerarCorte() {
    setGenerandoCorte(true);
    try { await onGuardarCorte?.(estadoCorte); await flujoCorte.refrescar(); }
    finally { setGenerandoCorte(false); }
  }

  return (
    <section className="review-reader" aria-label={`Datos de revisión de ${review.orderCode}`}>
      <CabeceraPedidoGuardado pedido={review} volver={backButton} titulo={review.orderCode} datos={[
            review.summary.customer || 'Sin cliente',
            review.order.orderDate && `pedido del ${review.order.orderDate.split('-').reverse().join('/')}`,
            review.order.technician && `autor ${controlLabel(review.order.technician)}`,
            edicion && `Editado por ${controlLabel(edicion.usuario)} el ${new Date(edicion.fecha).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })}`,
            review.updatedAt && (!edicion || edicion.fecha !== review.updatedAt)
              && `guardado ${formatDateTime(review.updatedAt)}${review.updatedBy ? ` por ${controlLabel(review.updatedBy)}` : ''}`
          ].filter(Boolean).join(' · ')} corteNoRegenerado={review.corteNoRegenerado} corteSimulado={review.corteSimulado}
        acciones={<AccionesPedido generado={isProduced || terminado} ocupado={disabled || generandoCorte} enviando={generating} editandoPermitido={editable} etiquetaEditar="Editar"
          onEditar={onEdit} elementos={order.awnings.map(a => ({ of: String(a.of || '') }))} coordina={coordinaStatus} preguntar={onConfirm}
          abrir={conFlujoCorte ? <BotonesFlujoCorte flujo={flujoCorte} ocupado={disabled || generandoCorte} /> : null}
          faltaPlano={estadoPlano === 'falta'}
          regenerar={autorDelCorte && conCorteLona ? () => void regenerarCorte() : undefined}
          codigo={review.orderCode} rutaDestinos={`/api/reviews/${encodeURIComponent(review.orderCode)}/destinos-entrega`} generar={onGenerate} generarPermitido={canGenerate} motivoGenerar={generateNote}
          envios={<>
            {onGestion && (pendiente || terminado) && <button type="button" className="ghost-button boton-3d"
              disabled={disabled || generandoCorte || !currentUser} onClick={() => setGestion(terminado ? 'reabrir' : 'terminar')}>
              {terminado ? 'Volver a pendiente' : 'Marcar como terminado'}
            </button>}
            {accionesRegistro}
          </>}
          produccion={<EstructuraToldos key={review.orderCode} ruta={'/api/reviews/' + encodeURIComponent(review.orderCode) + '/estructura'} notify={notify}>
            {estructura => terminado
              ? <MenuMas etiqueta="Hacer por separado">{itemReserva}{estructura}</MenuMas>
              : <ProduccionPedido ruta={`/api/reviews/${encodeURIComponent(review.orderCode)}`} rutaPdf={`/api/reviews/${encodeURIComponent(review.orderCode)}/generate-files`}
                rutaPlano={`/api/reviews/${encodeURIComponent(review.orderCode)}/plano`} rutaCorte={conCorteLona ? `/api/reviews/${encodeURIComponent(review.orderCode)}/corte-lona` : undefined}
                tecnico={order.technician || ''} codigo={review.orderCode} generado={isProduced} permitido={puedeEnviar && (isProduced ? cortePermitido.allowed : canGenerate)} motivo={generateNote} motivoPlano={motivoPlano}
                ocupado={disabled || generandoCorte} usuario={currentUser} notify={notify} preguntar={onConfirm} onChanged={onChanged} onVolver={onBack}
                guardado={{ ruta: '/api/reviews', cuerpo: { order: review.order, corteLona: review.corteLona }, usuario: currentUser }}
                mas={<>{itemReserva}{estructura}{produced && <button type="button" role="menuitem" className="menu-mas-item" disabled={disabled} onClick={onReuse}><CopyPlus size={16} aria-hidden="true" />Reutilizar datos</button>}</>} />}
          </EstructuraToldos>} />} />

      {Boolean(flujoCorte.estado?.planosRevisados?.length) && <PlanoCorteToldos planos={flujoCorte.estado?.planosRevisados ?? []} notify={notify}
        buscar={terminado ? undefined : plano => setBusqueda(plano.filename)} />}
      {busqueda && <BuscarPlanoToldos key={review.orderCode + busqueda} ruta={'/api/reviews/' + encodeURIComponent(review.orderCode) + '/planos-candidatos'}
        filename={busqueda} usuario={currentUser} notify={notify} cerrar={() => setBusqueda(null)}
        actualizado={() => { void flujoCorte.refrescar(); onChanged?.(); }} />}
      {edicion?.nota.startsWith('Plano ') && <p className="motivo-cierre-toldos">{edicion.nota}</p>}

      {gestion && onGestion && <ConfirmarGestionRegistro accion={gestion} codigo={review.orderCode} onClose={() => setGestion(null)}
        onConfirmar={texto => { setGestion(null); onGestion(gestion, texto); }} />}
      {review.terminadoSinGenerar && <div className="review-production-block bloque-3d">
        <div className="review-production-summary"><span>
          <strong>Terminado sin generar</strong>
          <small>{formatDateTime(review.terminadoSinGenerar.fecha)} · {controlLabel(review.terminadoSinGenerar.usuario)}</small>
          {review.terminadoSinGenerar.motivo && <p className="motivo-cierre-toldos">{review.terminadoSinGenerar.motivo}</p>}
        </span></div>
      </div>}
      {reservasAparte.length > 0 && <div className="review-production-block bloque-3d">
        <div className="review-production-summary"><ClipboardCheck aria-hidden="true" /><span>
          <strong>Material reservado en RPS</strong>
          {reservasAparte.map(([of, r]) => <small key={of}>OF {of} · {formatDateTime(r.fecha)} · {controlLabel(r.usuario)}</small>)}
        </span></div>
      </div>}
      {produced && review.production && (
        <div className="review-production-block bloque-3d" role="status">
          <div className="review-production-summary">
            <Factory aria-hidden="true" />
            <span>
              <strong>Archivos generados{review.production.createdBy ? ` por ${controlLabel(review.production.createdBy)}` : ''}</strong>
              <small>{formatDateTime(review.production.createdAt)} · abre el PDF o descarga cada reserva directamente.</small>
            </span>
          </div>
          <div className="review-generated-files">
            {(review.production.files ?? []).map((file, index) => (
              <GeneratedFileLink key={`${file.type}-${file.of || ''}-${file.filename}`} review={review} file={file} index={index} />
            ))}
          </div>
        </div>
      )}


      {/* Sin fieldset desactivado: dejaría sin usar el índice y las flechas de los bloques.
          Cada tarjeta y la cabecera se desactivan por su cuenta en modo lectura. */}
      <div className="review-readonly-order" role="group" aria-label="Formulario del pedido en solo lectura">
        <OrderView
          availableModelNames={availableModels}
          orderCode={review.order.orderCode}
          customer={review.order.customer}
          orderDate={review.order.orderDate}
          fabric={review.order.fabric}
          sameFabric={review.order.sameFabric}
          notes={review.order.notes}
          remate={review.order.remate}
          remateColor={review.order.remateColor}
          awnings={order.awnings}
          calculation={null}
          diagnostics={diagnostics}
          calculationState="idle"
          parameters={reviewParameters}
          setOrderCode={noop}
          setCustomer={noop}
          setOrderDate={noop}
          setFabric={noop}
          setSameFabric={noop}
          setNotes={noop}
          setRemate={noop}
          setRemateColor={noop}
          addAwning={noop}
          duplicateAwning={noop}
          removeAwning={noop}
          updateAwning={noop}
          onAutofill={noop}
          autofillLoading={false}
          autofill={null}
          readOnly
        />
      </div>

      <DocumentosPedido planteamiento={<PlanteamientoPedido
        origen={pdfGenerado ? `/api/reviews/${encodeURIComponent(review.orderCode)}/generated-files/${pdfIndex}` : '/api/planteamiento'}
        cuerpo={pdfGenerado ? undefined : JSON.stringify({ order: { ...(terminado ? review.order : pedidoEntrega(review).order), parameters: reviewParameters } })}
        version={review.updatedAt} />}
        corte={<CadPaginas key={review.orderCode} orderCode={review.orderCode} order={pedidoEntrega(review).order} estado={estadoCorte} version={review.updatedAt}
        dwgGuardado={Boolean(review.corteConfirmado && !review.corteNoRegenerado)}
        noRegenerado={review.corteNoRegenerado}
        generarArriba={autorDelCorte}
        regenerable={autorDelCorte}
        onListo={setFaltaCorte}
        onActualizarCorte={autorDelCorte && !disabled ? regenerarCorte : undefined}
        actualizando={generandoCorte} />} />
      {!terminado && conCorteLona && <AccionesCorteMaquina ruta={`/api/reviews/${encodeURIComponent(review.orderCode)}/corte-lona`} codigo={review.orderCode} onEnviado={onChanged}
        guardado={{ ruta: '/api/reviews', cuerpo: { order: review.order, corteLona: review.corteLona }, usuario: currentUser }} />}
      <HistorialEnvios envios={review.enviosCorte} />
      {review.planosCorte && <div className="corte-ayuda">{review.planosCorte.files.map(f => <p key={f.savedPath}>Plano: {f.savedPath} · {formatDateTime(f.writtenAt)}</p>)}{review.planosCorte.avisos.map((a, i) => <p key={i}>{a}</p>)}</div>}
    </section>
  );
}

function withUniqueAwningIds(order: ReviewPackage['order']): ReviewPackage['order'] {
  const seen = new Set<string>();
  const awnings = order.awnings.map((awning, index) => {
    const id = awning.id && !seen.has(awning.id) ? awning.id : `toldo-${index + 1}`;
    seen.add(id);
    return id === awning.id ? awning : { ...awning, id };
  });
  return awnings.every((awning, index) => awning === order.awnings[index]) ? order : { ...order, awnings };
}

function GeneratedFileLink({ review, file, index }: {
  review: ReviewPackage;
  file: NonNullable<ReviewPackage['production']>['files'][number];
  index: number;
}) {
  if (file.type === 'corte-lona') return <span className="review-generated-file chip-3d"><span><strong>{file.filename}</strong><small>DXF del corte · {file.savedPath}</small></span></span>;
  const isPdf = file.type === 'pdf';
  const href = `/api/reviews/${encodeURIComponent(review.orderCode)}/generated-files/${index}`;
  return (
    <a
      className={`review-generated-file chip-3d ${isPdf ? 'is-pdf' : 'is-rps'}`}
      href={href}
      target={isPdf ? '_blank' : undefined}
      rel={isPdf ? 'noreferrer' : undefined}
      download={isPdf ? undefined : file.filename}
      title={file.savedPath}
    >
      <span className="review-generated-file-icon">{isPdf ? <FileText aria-hidden="true" /> : <FileSpreadsheet aria-hidden="true" />}</span>
      <span><strong>{file.filename}</strong><small>{isPdf ? 'Planteamiento PDF' : `Reserva de material${file.of ? ` · OF ${file.of}` : ''}`}</small></span>
      {isPdf ? <ExternalLink aria-hidden="true" /> : <Download aria-hidden="true" />}
    </a>
  );
}

function formatDateTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'short', timeStyle: 'short'
  }).format(date);
}

import { CopyPlus, Factory, FileSearch, FileText, type LucideIcon } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { awningLetter } from '../../domain/awningCompleteness.js';
import { formOptions } from '../../domain/modelBehavior.js';
import { pedidoEntrega } from '../../entregas.js';
import type { DestinoEntrega } from '../../entregasTipos';
import { elementosAprobacion } from '../../flujoPedidos/pedido.ts';
import type { PedidoFlujo } from '../../flujoPedidos/producto.ts';
import { isPendingGeneration, normalizeOf, reviewerName, TERMINADO_SIN_GENERAR } from '../../reviewRules.js';
import { aprobadaOPasada } from '../../toldosEditable.js';
import { AccionesPedido, CabeceraPedidoGuardado } from '../components/AccionesPedido';
import { ConfirmarGestionRegistro, type GestionRegistro } from '../components/ConfirmarGestionRegistro';
import { controlLabel } from '../components/controlLabels';
import { AccionesCorteMaquina } from '../components/CorteMaquina';
import { DocumentosPedido } from '../components/DocumentosPedido';
import { HistorialEnvios } from '../components/EnviosCorte';
import { MenuMas } from '../components/MenuMas';
import type { AskForConfirmation, Notify } from '../components/NotificationCenter';
import { ProduccionPedido } from '../components/ProduccionPedido';
import { puedeEditarToldos } from '../generatePermission';
import { mensajeGestionRegistro, solicitarGestionRegistro } from '../gestionRegistro';
import { useCoordinaStatus } from '../hooks/useCoordinaStatus';
import { CadPaginasPuertas } from '../puertas/CadPaginasPuertas';
import { estadoGenerarPuertas } from '../puertas/generarPuertas';
import {
  abrirCorteGuardado,
  decidirCortePendiente,
  guardarToldosEditable,
  preguntarCambioCorte,
  type CortePendiente,
} from '../toldosEditable';
import type { CoordinaStatus } from '../types';
import { useCortePedidoEditable } from '../useCortePedidoEditable';
import { conTarea } from '../tareas';

// La ficha de un pedido guardado, igual en Piscinas y en Bolsas: estado, permisos, archivos, plano y envíos a la máquina.

type PedidoDetalle = PedidoFlujo<'piscinas' | 'bolsas'>;
/** Lo que distingue a un producto en esta ficha. */
export interface ReglasDetalle<G extends PedidoDetalle> {
  tipo: G['kind'];
  nombres: { one: string; many: string; none: string; femenino: boolean };
  etiqueta: string;
  icono: LucideIcon;
  /** El nombre de la lista de elementos para quien no la ve. */
  listaElementos: string;
  falta(pedido: G): string | null;
  /** Lo que se lee de un elemento entre su letra y su aprobación, con su OF. */
  fila(input: G['elementos'][number]['input']): React.ReactNode;
  planteamiento(pedido: G): React.ReactNode;
}
export interface DetalleProductoProps<G> {
  pedidoInicial?: G;
  orderCode: string;
  refreshKey: number;
  currentUser: string;
  onBack: () => void;
  onCorregir: (pedido: G) => void;
  onReutilizar: (pedido: G) => void;
  onChanged: () => void;
  onToast: Notify;
  onConfirm: AskForConfirmation;
}

function fechaHora(valor: string) {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime())
    ? valor
    : new Intl.DateTimeFormat('es-ES', { dateStyle: 'short', timeStyle: 'short' }).format(fecha);
}

function FilaElemento({ letra, of, coordina, children }: { letra: string; of: string; coordina: CoordinaStatus | null; children: React.ReactNode }) {
  const enCoordina = coordina?.disponible && of ? coordina.ofs?.[of] : undefined;
  const aprobadoPor = aprobadaOPasada(enCoordina?.estado) && enCoordina?.revisor
    ? reviewerName(enCoordina.revisor, formOptions.tecnicos as string[])
    : '';
  return (
    <li className="rem-pedido-elemento bloque-3d">
      <strong className="rem-pedido-letra">{letra}</strong>
      {children}
      {aprobadoPor && <span className="orders-detail-approved">{`Aprobado por ${controlLabel(aprobadoPor)}`}</span>}
      {(enCoordina?.estado === 'devuelta' || enCoordina?.nota) && (
        <span className="orders-detail-returned">
          <strong>Devuelta en CoordinaOT:</strong> {enCoordina.nota || 'sin nota'}
        </span>
      )}
    </li>
  );
}

export function PedidoProductoDetalle<G extends PedidoDetalle>({
  producto,
  orderCode,
  refreshKey,
  currentUser,
  onBack,
  onCorregir,
  onReutilizar,
  onChanged,
  onToast,
  onConfirm,
  pedidoInicial,
}: DetalleProductoProps<G> & {
  /** Fijo durante toda la vida de la ficha. */
  producto: ReglasDetalle<G>;
}) {
  const { tipo, nombres } = producto, base = `/api/${tipo}/pedidos`, Icono = producto.icono;
  const [detalle, setDetalle] = useState<{ orderCode: string; pedido: G | null } | null>(
    () => (pedidoInicial?.orderCode === orderCode ? { orderCode, pedido: pedidoInicial } : null),
  );
  const [generando, setGenerando] = useState(false);
  const [gestion, setGestion] = useState<GestionRegistro | null>(null);
  const [gestionando, setGestionando] = useState(false);

  const cargando = detalle?.orderCode !== orderCode;
  const pedido = detalle && detalle.orderCode === orderCode ? detalle.pedido : null;
  const terminado = pedido?.status === TERMINADO_SIN_GENERAR;
  const ofs = pedido ? elementosAprobacion(pedido).map(item => item.of) : [];
  const { status: coordina } = useCoordinaStatus(ofs, Boolean(pedido && !terminado));
  const ruta = `${base}/${encodeURIComponent(orderCode)}`;
  const corte = useCortePedidoEditable({
    tipo,
    pedido,
    cuerpo: { pedido },
    falta: pedido ? producto.falta(pedido) : 'Cargando el pedido…',
    usuario: currentUser,
    notify: onToast,
    preguntar: onConfirm,
    onChanged,
  });

  useEffect(() => {
    let cancelado = false;
    fetch(ruta, { cache: 'no-store' })
      .then(async respuesta => {
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.error || 'No se pudo abrir el pedido.');
        return datos as G;
      })
      .then(leido => { if (!cancelado) setDetalle({ orderCode, pedido: leido }); })
      .catch(error => {
        if (cancelado) return;
        setDetalle({ orderCode, pedido: null });
        onToast(error instanceof Error ? error.message : 'No se pudo abrir el pedido.', { tone: 'error' });
      });
    return () => { cancelado = true; };
  }, [ruta, orderCode, refreshKey, onToast]);

  async function generar(destinoEntrega?: DestinoEntrega) {
    if (!pedido || !estadoGenerarPuertas(pedido, currentUser, coordina, nombres).allowed) return;
    const inicial = destinoEntrega ? 'confirm' : await onConfirm({
      title: `¿Generar los archivos de ${pedido.orderCode}?`,
      message: 'Se guardará el plano definitivo en la carpeta de planos, con el revisor en el cajetín.',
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
        const respuesta = await conTarea('Generando los archivos', pedido.orderCode, () => fetch(`${ruta}/generar`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            destinoEntrega,
            confirmarEntrega: Boolean(destinoEntrega),
            confirmOverwrite,
            aceptarHuellaCorte,
            aceptarCorteNoRegenerado,
            savedBy: currentUser,
          }),
        }));
        const datos = await respuesta.json().catch(() => ({})) as CortePendiente & {
          needsPrepararEntrega?: boolean;
          error?: string;
          cambioCorte?: boolean;
          huella?: string;
          needsConfirmation?: boolean;
          existing?: string[];
          unchanged?: boolean;
          saved?: Array<{ filename: string }>;
          avisos?: string[];
        };
        if (respuesta.status === 409 && datos.needsPrepararEntrega) {
          const preparado = await guardarToldosEditable(
            { pedido, destinoEntrega, confirmarEntrega: true, confirmarEntradaEntrega: true, savedBy: currentUser, confirmOverwrite: true, confirmPlanoOverwrite: true, decisionCorte: 'regenerar' },
            onConfirm,
            async () => {},
            base,
          );
          if (!preparado) return;
          continue;
        }
        if (respuesta.status === 409 && datos.corteNoRegenerado) {
          const permiso = await decidirCortePendiente(
            datos,
            onConfirm,
            { ruta: base, cuerpo: { pedido }, usuario: currentUser },
            onChanged,
          );
          if (permiso === null) return;
          aceptarCorteNoRegenerado = permiso || undefined;
          continue;
        }
        if (respuesta.status === 409 && datos.cambioCorte) {
          if (!await preguntarCambioCorte(onConfirm, () => abrirCorteGuardado(`${ruta}/corte-dwg`), datos.avisos)) return;
          aceptarHuellaCorte = datos.huella;
          continue;
        }
        if (respuesta.status === 409 && datos.needsConfirmation && !confirmOverwrite) {
          const esPdf = datos.existing?.some(nombre => nombre.toLowerCase().endsWith('.pdf'));
          const eleccion = await onConfirm({
            title: esPdf ? '¿Sustituir el PDF?' : '¿Sustituir el plano de revisión?',
            message: esPdf
              ? 'Esta entrega ya tiene PDF.'
              : 'Se cambia por el definitivo, con el revisor en el cajetín. Si está retocado a mano, se pierden los retoques.',
            details: datos.existing,
            confirmLabel: esPdf ? 'Sustituir PDF' : 'Sustituir plano',
            cancelLabel: 'Conservar el actual',
            tone: 'danger',
          });
          if (eleccion !== 'confirm') return;
          confirmOverwrite = true;
          continue;
        }
        if (!respuesta.ok) throw new Error(datos.error || 'No se pudieron generar los archivos.');
        onChanged();
        onBack();
        if (datos.unchanged) {
          onToast('Este pedido ya estaba generado.', { tone: 'info', title: 'Sin cambios' });
          return;
        }
        onToast((datos.saved ?? []).map((f) => f.filename).join(' · ') || pedido.orderCode, { tone: 'success', title: 'Archivos generados', ...(datos.avisos?.length ? { details: datos.avisos } : {}) });
        return;
      }
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'No se pudieron generar los archivos.', { tone: 'error' });
    } finally {
      setGenerando(false);
    }
  }

  async function gestionarRegistro(accion: GestionRegistro, texto: string) {
    if (!pedido || gestionando) return;
    setGestionando(true);
    try {
      const review = await solicitarGestionRegistro<G | undefined>(ruta, accion, currentUser, texto);
      if (accion === 'papelera') {
        setDetalle(null);
        onChanged();
        onBack();
      } else {
        setDetalle({ orderCode, pedido: review ?? pedido });
        onChanged();
      }
      onToast(mensajeGestionRegistro[accion], { tone: 'success' });
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'No se pudo actualizar el pedido.', { tone: 'error' });
    } finally {
      setGestionando(false);
    }
  }

  const volver = <button type="button" className="ghost-button boton-3d reviews-back-button" onClick={onBack}>← Pedidos</button>;
  if (cargando) return <section className="review-reader">{volver}<div className="review-empty"><FileSearch aria-hidden="true" />Cargando el pedido…</div></section>;
  if (!pedido) return <section className="review-reader">{volver}<div className="review-empty"><FileSearch aria-hidden="true" />No se pudo abrir el pedido.</div></section>;

  const generado = pedido.status === 'PRODUCED';
  const pendiente = isPendingGeneration(pedido.status);
  const { allowed, note } = estadoGenerarPuertas(pedido, currentUser, coordina, nombres);
  const editable = puedeEditarToldos(currentUser);
  const edicion = pedido.ediciones?.at(-1);
  const permisoCorte = estadoGenerarPuertas(
    Object.assign({}, pedidoEntrega(pedido), { status: 'PENDING_REVIEW' as const, entregas: [] }),
    currentUser,
    coordina,
    nombres,
  );
  const ocupadoAcciones = generando || corte.ocupado || gestionando;
  const datos = [
    pedido.summary.customer || 'Sin cliente',
    pedido.summary.orderDate && `pedido del ${pedido.summary.orderDate.split('-').reverse().join('/')}`,
    pedido.summary.technician && `autor ${controlLabel(pedido.summary.technician)}`,
    edicion && `Editado por ${controlLabel(edicion.usuario)} el ${new Date(edicion.fecha).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })}`,
    pedido.updatedAt && (!edicion || edicion.fecha !== pedido.updatedAt)
      && `guardado ${fechaHora(pedido.updatedAt)}${pedido.updatedBy ? ` por ${controlLabel(pedido.updatedBy)}` : ''}`,
  ].filter(Boolean).join(' · ');

  return (
    <section className="review-reader rem-pedido-guardado" aria-label={`Pedido de ${tipo} ${pedido.orderCode}`}>
      <CabeceraPedidoGuardado
        pedido={pedido}
        volver={volver}
        titulo={<>{pedido.orderCode}<span className={`orders-kind-tag familia-tag is-${tipo}`}>{producto.etiqueta}</span></>}
        datos={datos}
        corteNoRegenerado={pedido.corteNoRegenerado}
        corteSimulado={pedido.corteSimulado}
        acciones={
          <AccionesPedido
            generado={generado || terminado}
            ocupado={ocupadoAcciones}
            enviando={generando}
            editandoPermitido={editable}
            etiquetaEditar="Editar"
            onEditar={() => onCorregir(pedido)}
            elementos={elementosAprobacion(pedido)}
            coordina={coordina}
            preguntar={onConfirm}
            abrir={!terminado ? corte.abrir : null}
            regenerar={!terminado && !generado && currentUser && corte.abrir ? () => void corte.regenerar() : undefined}
            codigo={pedido.orderCode}
            rutaDestinos={`${ruta}/destinos-entrega`}
            generar={d => void generar(d)}
            generarPermitido={allowed}
            motivoGenerar={note}
            envios={
              <>
                {(pendiente || terminado) && (
                  <button
                    type="button"
                    className="ghost-button boton-3d"
                    disabled={ocupadoAcciones || !currentUser}
                    onClick={() => setGestion(terminado ? 'reabrir' : 'terminar')}
                  >
                    {terminado ? 'Volver a pendiente' : 'Marcar como terminado'}
                  </button>
                )}
                <MenuMas>
                  <button
                    type="button"
                    role="menuitem"
                    className="menu-mas-item"
                    disabled={ocupadoAcciones || !currentUser}
                    onClick={() => setGestion('papelera')}
                  >
                    Enviar a la papelera
                  </button>
                </MenuMas>
              </>
            }
            produccion={!terminado && (
              <ProduccionPedido
                ruta={ruta}
                rutaPdf={`${ruta}/pdf`}
                rutaPlano={`${ruta}/guardar-plano`}
                rutaCorte={`${ruta}/corte`}
                tecnico={pedido.summary.technician || ''}
                codigo={pedido.orderCode}
                generado={generado}
                permitido={Boolean(currentUser.trim()) && (generado ? permisoCorte.allowed : allowed)}
                motivo={note}
                ocupado={ocupadoAcciones}
                usuario={currentUser}
                notify={onToast}
                preguntar={onConfirm}
                onChanged={onChanged}
                onVolver={onBack}
                guardado={{ ruta: base, cuerpo: { pedido }, usuario: currentUser }}
                mas={generado ? (
                  <button type="button" role="menuitem" className="menu-mas-item" onClick={() => onReutilizar(pedido)}>
                    <CopyPlus size={16} aria-hidden="true" />Reutilizar datos
                  </button>
                ) : null}
              />
            )}
          />
        }
      />

      {gestion && (
        <ConfirmarGestionRegistro
          accion={gestion}
          codigo={pedido.orderCode}
          onClose={() => setGestion(null)}
          onConfirmar={texto => {
            const accion = gestion;
            setGestion(null);
            void gestionarRegistro(accion, texto);
          }}
        />
      )}

      {pedido.terminadoSinGenerar && (
        <div className="review-production-block bloque-3d" role="status">
          <div className="review-production-summary">
            <span>
              <strong>Terminado sin generar</strong>
              <small>{`${fechaHora(pedido.terminadoSinGenerar.fecha)} · ${controlLabel(pedido.terminadoSinGenerar.usuario)}`}</small>
              {pedido.terminadoSinGenerar.motivo && <p className="motivo-cierre-toldos">{pedido.terminadoSinGenerar.motivo}</p>}
            </span>
          </div>
        </div>
      )}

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
            {pedido.production.files
              .filter((f, i, todos) => f.type !== 'pdf' || todos.findIndex(a => a.type === 'pdf') === i)
              .map(fichero => (
                <span className="review-generated-file chip-3d" key={fichero.savedPath} title={fichero.savedPath}>
                  <span className="review-generated-file-icon">
                    {fichero.type === 'pdf' ? <FileText aria-hidden="true" /> : <Icono aria-hidden="true" />}
                  </span>
                  <span>
                    <strong>{fichero.filename}</strong>
                    <small>{fichero.type === 'pdf' ? 'Presentaciones PDF · planteamientos y carpeta anual' : 'Plano · oficina técnica'}</small>
                  </span>
                </span>
              ))}
          </div>
        </div>
      )}

      <ul className="rem-pedido-elementos" aria-label={producto.listaElementos}>
        {pedido.elementos.map((elemento, indice) => (
          <FilaElemento key={elemento.id} letra={awningLetter(indice)} of={normalizeOf(elemento.input.of ?? '')} coordina={coordina}>
            {producto.fila(elemento.input)}
          </FilaElemento>
        ))}
      </ul>

      <DocumentosPedido
        planteamiento={producto.planteamiento(pedido)}
        corte={
          <CadPaginasPuertas
            producto={tipo}
            key={pedido.orderCode}
            orderCode={pedido.orderCode}
            version={pedido.updatedAt}
            noRegenerado={pedido.corteNoRegenerado}
            onActualizarCorte={!terminado && !generando && Boolean(currentUser) ? () => corte.regenerar() : undefined}
            actualizando={corte.ocupado}
          />
        }
      />

      {!terminado && <AccionesCorteMaquina ruta={`${ruta}/corte`} codigo={pedido.orderCode} onEnviado={onChanged}
        guardado={{ ruta: base, cuerpo: { pedido }, usuario: currentUser }} />}
      <HistorialEnvios envios={pedido.enviosCorte} />
    </section>
  );
}

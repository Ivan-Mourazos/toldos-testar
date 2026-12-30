import { TERMINADO_SIN_GENERAR } from '../../reviewRules.js';
import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowUp, Check, ChevronDown, CircleAlert, FilePen, FileSearch, FolderOpen, Search, Trash2 } from 'lucide-react';
import type { CoordinaStatus, PedidoBandeja } from '../types';
import {
  anchosBandeja, recortarPorMeses, groupByMonth, generadosDeHoy, prioridadDe, borradoresVisibles, claveBandeja, collapseAwnings, detalleEnColumnas, fechaBorrador, filtrosProducto, formatListDate, groupByDay, inboxSections, limitModels, notasDevolucion, pendingGroups, productoDe,
  type FiltroProducto, type Producto,
} from '../ordersInbox';
import { controlLabel } from './controlLabels';
import { Desplegable } from './Desplegable';
import { SelectField } from './SelectField';
import type { ResumenBorrador } from '../../borradores/tipos.ts';
import { formOptions } from '../../domain/modelBehavior.js';
import { authorNames } from '../../reviewRules.js';
import { aprobadaOPasada, CORTE_NO_REGENERADO } from '../../toldosEditable.js';
import { COORDINA_NOT_CONFIGURED_MOTIVO, normalizeOf, reviewerName } from '../../reviewRules.js';

// Del año en curso hacia atrás hasta 2020; el elegido siempre está en la lista.
function aniosHistorial(year: number) {
  const actual = new Date().getFullYear();
  const anios = Array.from({ length: actual - 2019 }, (_, index) => actual - index);
  if (!anios.includes(year)) anios.push(year);
  return anios.sort((a, b) => b - a).map(String);
}

type AwningItem = NonNullable<PedidoBandeja['summary']['awningList']>[number];

// Iván, 28/09/2026: listas como las de CoordinaOT. Bloques por estado con su rótulo
// (punto de color, nombre y cuántos), columnas juntas y filas densas; toda la fila se
// pulsa y se despliega dentro, con cada toldo y lo que le pasa. Los toldos se ven ya en la
// fila (A ✓, D aviso) para saber qué hay que revisar sin abrir nada.
export function OrdersInbox({ modo = 'pedidos', onIrHistorial, pending, history, currentUser, pendingLoading, historyLoading, year, onYear, onOpen, coordinaStatus, borradores = [], onSeguirBorrador = () => undefined, onDescartarBorrador = () => undefined, onBuscarRemolques, puertas = true, piscinas = false }: {
  /** «pedidos»: borradores, pendientes y lo generado hoy; «historial»: los generados del año por meses. */
  modo?: 'pedidos' | 'historial';
  onIrHistorial?: () => void;
  pending: PedidoBandeja[];
  history: PedidoBandeja[];
  currentUser: string;
  pendingLoading: boolean;
  historyLoading: boolean;
  year: number;
  onYear: (year: number) => void;
  onOpen: (review: PedidoBandeja) => void;
  coordinaStatus: CoordinaStatus | null;
  /** Borradores del servidor (diseño 01/10/2026): van encima de «Por revisar» y no cuentan. */
  borradores?: ResumenBorrador[];
  onSeguirBorrador?: (borrador: ResumenBorrador) => void;
  onDescartarBorrador?: (borrador: ResumenBorrador) => void;
  /** Abre el buscador de remolques (diseño 02/10/2026); sin él no sale el botón. */
  onBuscarRemolques?: () => void;
  /** false: puertas en pausa en el servidor, sin filtro de puertas. */
  puertas?: boolean;
  /** true: piscinas activas en el servidor, con filtro de piscinas. */
  piscinas?: boolean;
}) {
  // Iván, 28/09/2026: al entrar se ve todo, porque lo que toca revisar es de otros.
  const [scope, setScope] = useState<'mine' | 'all'>('all');
  const [query, setQuery] = useState('');
  // Toldos y remolques en la misma lista (fase 5), con un filtro para ver solo unos.
  const [producto, setProducto] = useState<FiltroProducto>('todos');
  const [openCode, setOpenCode] = useState<string | null>(null);
  const sections = inboxSections({ pending, history }, { me: currentUser, scope, query, producto });
  const historialModo = modo === 'historial';
  // Historial: el mes más reciente y más a petición. Los meses van con su año: al elegir otro
  // año se vuelve a empezar por su último mes.
  const [mesesDe, setMesesDe] = useState({ year, meses: 1 });
  const meses = mesesDe.year === year ? mesesDe.meses : 1;
  const historial = recortarPorMeses(sections.history, meses, query.trim() !== '');
  const hoy = generadosDeHoy(sections.history);
  const groups = pendingGroups(sections.pending, coordinaStatus);
  const drafts = borradoresVisibles(borradores, { me: currentUser, scope, query, producto });

  const enLista = historialModo ? historial.visibles : [...sections.pending, ...hoy];
  const anchos = anchosBandeja([...enLista.map((review) => ({
    cliente: review.summary.customer || '',
    fichas: fichasDe(review, coordinaStatus).map((ficha) => ({ label: ficha.label, aviso: ficha.items[0].state !== 'ok' })),
  })), ...(historialModo ? [] : drafts.map((borrador) => ({ cliente: borrador.summary.customer || '', fichas: [] })))]);

  const columns = (withDate: boolean) => (
    <div className={withDate ? 'orders-columns' : 'orders-columns is-history'} aria-hidden="true">
      <span />
      <span>Pedido</span><span>Cliente</span><span>Modelos</span><span>Autor</span>{withDate && <span>Fecha</span>}<span>Elementos</span>
    </div>
  );
  // En el historial ya se agrupa por días: la fecha de cada fila sobra, como en CoordinaOT.
  const block = (reviews: PedidoBandeja[], withDate = true, tone?: string) => (
    <div className={withDate ? 'orders-block' : 'orders-block is-history'}>
      <ul className="orders-list">
        {reviews.map((review) => (
          <OrderRow
            key={claveBandeja(review)}
            review={review}
            mine={authorNames(review.summary.technician).at(-1) === currentUser}
            open={openCode === claveBandeja(review)}
            onToggle={() => setOpenCode((current) => (current === claveBandeja(review) ? null : claveBandeja(review)))}
            onOpen={() => onOpen(review)}
            withDate={withDate}
            coordinaStatus={coordinaStatus}
            tone={tone}
          />
        ))}
      </ul>
    </div>
  );

  return (
    <section className="orders-inbox" aria-label="Pedidos" style={{ '--ancho-cliente': `${anchos.cliente}px`, '--ancho-elementos': `${anchos.elementos}px` } as React.CSSProperties}>
      {/* Como CoordinaOT: sin panel de fondo; buscador y filtros en una barra encima de la lista. */}
      <header className={`orders-inbox-bar orders-filters${historialModo ? ' orders-history-filters' : ''}`}>
        {/* El buscador va en la cabecera (11/11/2026); aquí solo queda para filtrar un año del Historial. */}
        {historialModo && <label className="orders-search"><Search aria-hidden="true" /><input type="search" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filtrar el año: pedido, cliente, OF o modelo…" aria-label="Filtrar el historial" /></label>}
        {!historialModo && <>
        <span className="orders-filter-label">Pendientes de</span>
        <div className="orders-scope tira-3d glass-chip" role="group" aria-label="Qué pedidos pendientes">
          <button type="button" className={scope === 'all' ? 'pestana-activa' : undefined} aria-pressed={scope === 'all'} onClick={() => setScope('all')}>Todo el equipo {sections.pendingAll}</button>
          <button type="button" className={scope === 'mine' ? 'pestana-activa' : undefined} aria-pressed={scope === 'mine'} onClick={() => setScope('mine')}>Míos {sections.pendingMine}</button>
        </div>
        </>}
        <span className="orders-filter-label">Pedidos de</span>
        <div className="orders-scope tira-3d glass-chip" role="group" aria-label="Qué tipo de pedidos">
          {filtrosProducto.filter((filtro) => (puertas || (filtro.key !== 'puertas' && filtro.key !== 'cortinas' && filtro.key !== 'systemdock')) && (piscinas || filtro.key !== 'piscinas')).map((filtro) => (
            <button key={filtro.key} type="button" className={producto === filtro.key ? 'pestana-activa' : undefined} aria-pressed={producto === filtro.key} onClick={() => setProducto(filtro.key)}>{filtro.label}</button>
          ))}
        </div>
        {/* Junto al filtro de tipo (Iván, 02/10/2026); con «Toldos» no tiene sentido y no sale. */}
        {onBuscarRemolques && (producto === 'todos' || producto === 'remolques') && (
          <button type="button" className="ghost-button boton-3d orders-buscar-remolques" onClick={onBuscarRemolques}>
            <Search aria-hidden="true" />Buscar remolques
          </button>
        )}
      </header>
      {coordinaStatus && !coordinaStatus.disponible && (
        <p className="orders-coordina-down" role="status"><AlertTriangle aria-hidden="true" />{coordinaStatus.motivo === COORDINA_NOT_CONFIGURED_MOTIVO ? 'No se puede consultar CoordinaOT: la conexión no está configurada en el servidor.' : 'No se puede consultar CoordinaOT; los pedidos se muestran como por revisar.'}</p>
      )}
      {!historialModo && (drafts.length > 0 || (!pendingLoading && groups.length > 0)) && columns(true)}
      {!historialModo && drafts.length > 0 && (
        <section className="orders-group" aria-label={`Borradores: ${drafts.length}`}>
          <h3 className="orders-group-title tone-draft"><span className="orders-dot" aria-hidden="true" />Borradores<span className="orders-count">{drafts.length}</span></h3>
          <div className="orders-block">
            <ul className="orders-list">
              {drafts.map((borrador) => {
                const clave = `borrador:${borrador.orderCode}`;
                return (
                  <DraftRow
                    key={clave}
                    borrador={borrador}
                    mine={borrador.savedBy === currentUser}
                    open={openCode === clave}
                    onToggle={() => setOpenCode((current) => (current === clave ? null : clave))}
                    onSeguir={() => onSeguirBorrador(borrador)}
                    onDescartar={() => onDescartarBorrador(borrador)}
                  />
                );
              })}
            </ul>
          </div>
        </section>
      )}
      {historialModo ? null : pendingLoading ? <p className="review-empty">Cargando pedidos…</p>
        : groups.length === 0 ? <p className="review-empty"><FileSearch aria-hidden="true" />{scope === 'mine' ? 'No tienes pedidos pendientes.' : 'No hay pedidos pendientes.'}</p>
          : groups.map((group) => (
            <section key={group.key} className="orders-group" aria-label={`${group.label}: ${group.reviews.length}`}>
              <h3 className={`orders-group-title tone-${group.tone}`}><span className="orders-dot" aria-hidden="true" />{group.label}<span className="orders-count">{group.reviews.length}</span></h3>
              {block(group.reviews, true, group.tone)}
            </section>
          ))}
      {historialModo ? <>
        <header className="orders-inbox-bar">
          <h2>Terminados</h2>
          <div className="review-year">
            <SelectField label="Año" value={String(year)} options={aniosHistorial(year)}
              onChange={(value) => { if (Number(value) !== year) onYear(Number(value)); }} />
          </div>
          <span className="orders-count">{sections.history.length}</span>
        </header>
        {historyLoading ? <p className="review-empty">Cargando historial…</p>
          : sections.history.length === 0 ? <p className="review-empty">{query.trim() ? 'Ningún pedido coincide en el historial de ' + year + '.' : 'No hay pedidos terminados en ' + year + '.'}</p>
            : <>{columns(false)}{groupByMonth(historial.visibles).map((mes) => (
              <section key={mes.key} className="orders-month" aria-label={`${mes.label}: ${mes.reviews.length} pedidos`}>
                <h3 className="orders-group-title orders-month-title tone-history"><span className="orders-dot" aria-hidden="true" />{mes.label}<span className="orders-count">{mes.reviews.length}</span></h3>
                {groupByDay(mes.reviews).map((day) => (
                  <section key={day.key} className="orders-group" aria-label={`${day.label}: ${day.reviews.length} pedidos`}>
                    <h4 className="orders-day-title">{day.label}<span>· {day.reviews.length} {day.reviews.length === 1 ? 'pedido' : 'pedidos'}</span></h4>
                    {block(day.reviews, false, 'history')}
                  </section>
                ))}
              </section>
            ))}
            {historial.siguiente && (
              <div className="orders-mas">
                <button type="button" className="ghost-button boton-3d" onClick={() => setMesesDe({ year, meses: meses + 1 })}>Ver {historial.siguiente}</button>
                <span>{historial.ocultos === 1 ? 'Queda 1 pedido anterior' : `Quedan ${historial.ocultos} pedidos anteriores`} de {year}.</span>
              </div>
            )}</>}
      </> : <>
        {/* Pedidos (11/11/2026): de lo generado, solo lo de hoy, para ver que salió lo que se acaba de pasar. */}
        <header className="orders-inbox-bar">
          <h2>Generados hoy</h2>
          <span className="orders-count">{hoy.length}</span>
          {onIrHistorial && <button type="button" className="ghost-button boton-3d orders-ver-historial" onClick={onIrHistorial}>Ver historial</button>}
        </header>
        {historyLoading ? <p className="review-empty">Cargando…</p>
          : hoy.length === 0 ? <p className="review-empty">Hoy aún no se ha generado ningún pedido.</p>
            : <>{columns(false)}<section className="orders-group" aria-label={`Generados hoy: ${hoy.length}`}>{block(hoy, false, 'history')}</section></>}
      </>}
      <VolverArriba />
    </section>
  );
}

// Aparece al bajar por la lista (Iván, 11/11/2026: «ni botón de volver arriba ni nada»).
function VolverArriba() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const mirar = () => setVisible(window.scrollY > 600);
    mirar();
    window.addEventListener('scroll', mirar, { passive: true });
    return () => window.removeEventListener('scroll', mirar);
  }, []);
  if (!visible) return null;
  return (
    <button type="button" className="orders-arriba glass-chip boton-3d" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Volver arriba" title="Volver arriba">
      <ArrowUp aria-hidden="true" />
    </button>
  );
}

function OrderRow({ review, mine, open, onToggle, onOpen, withDate, coordinaStatus, tone }: {
  review: PedidoBandeja;
  mine: boolean;
  open: boolean;
  onToggle: () => void;
  onOpen: () => void;
  withDate: boolean;
  coordinaStatus: CoordinaStatus | null;
  tone?: string;
}) {
  const detailId = `orders-detail-${productoDe(review)}-${review.orderCode}`;
  const awnings = review.summary.awningList;
  const toldos = productoDe(review) === 'toldos';
  const notas = awnings?.length ? notasDevolucion(awnings, coordinaStatus, toldos) : {};
  const author = review.summary.technician ? controlLabel(review.summary.technician) : '—';
  const filaRef = useAjustarAlDesplegar(open);
  // Lo generado ya no tiene prioridad que atender: su borde queda sin color.
  const prioridad = review.status === 'PRODUCED' || review.status === TERMINADO_SIN_GENERAR ? null : prioridadDe(review, coordinaStatus);
  return (
    <li ref={filaRef} className={`orders-row ${open ? 'bloque-3d-hundido is-open' : 'bloque-3d'}${tone ? ` tone-${tone}` : ''}${prioridad ? ` prioridad-${prioridad}` : ''}`}
      title={prioridad ? `Prioridad en CoordinaOT: ${PRIORIDAD_TEXTO[prioridad]}` : undefined}>
      <div className="orders-row-head">
      <button
        type="button"
        className="orders-row-toggle"
        aria-expanded={open}
        aria-controls={detailId}
        aria-label={`${open ? 'Plegar' : 'Desplegar'} ${review.orderCode}`}
        onClick={onToggle}
      />
      <div className="orders-row-cells">
        <ChevronDown className="orders-chevron" aria-hidden="true" />
        <CodigoPedido codigo={review.orderCode} titulo="Abrir el pedido" onAbrir={onOpen} />
        <span className="orders-customer">{review.summary.customer || 'Sin cliente'}{'terminadoSinGenerar' in review && review.terminadoSinGenerar
          ? <small className="corte-lista" title={review.terminadoSinGenerar.motivo}>Terminado sin generar{review.terminadoSinGenerar.motivo && ` · ${review.terminadoSinGenerar.motivo}`}</small>
          : 'corteNoRegenerado' in review && review.corteNoRegenerado
          ? <small className="corte-lista is-viejo">{CORTE_NO_REGENERADO}</small>
          : 'corteLonaEstado' in review && review.corteLonaEstado && <small className={`corte-lista is-${review.corteLonaEstado}`}>Corte: {review.corteLonaEstado === 'hecho' ? 'hecho' : review.corteLonaEstado === 'viejo' ? 'viejo' : 'falta'}</small>}</span>
        <ModelTags models={review.summary.models} producto={productoDe(review)} />
        <span className="orders-author">{author}{mine && <em className="orders-me">Tú</em>}</span>
        {withDate && <span className="orders-date">{formatListDate(review.updatedAt)}</span>}
        <span className="orders-awnings">
          {awnings?.length
            ? fichasDe(review, coordinaStatus).map((group, indice) => <AwningChip key={indice} item={group.items[0]} group={group} coordinaStatus={coordinaStatus} toldos={toldos} />)
            : <span className="orders-models">{review.summary.awnings} {review.summary.awnings === 1 ? 'elemento' : 'elementos'}</span>}
        </span>
      </div>
      </div>
      <Desplegable abierto={open}>
        <div className="orders-detail" id={detailId}>
          {awnings?.length ? (
            <ul className={detalleEnColumnas(awnings.length) ? 'orders-detail-list is-columns' : 'orders-detail-list'}>
              {awnings.map((item, indice) => {
                const returned = coordinaStatus?.disponible ? coordinaStatus.ofs?.[normalizeOf(item.of)] : undefined;
                // La nota de devolución, si CoordinaOT la tiene devuelta: una vez por OF (ver notasDevolucion).
                const devolucion = notas[item.letter];
                // Quién aprobó en CoordinaOT; es el que quedará de revisor al generar.
                const approvedBy = aprobadaOPasada(returned?.estado) && returned?.revisor ? reviewerName(returned.revisor, formOptions.tecnicos as string[]) : '';
                return (
                <li key={indice} className={`is-${item.state}`}>
                  <AwningChip item={item} coordinaStatus={coordinaStatus} toldos={toldos} />
                  <strong>{controlLabel(item.model)}</strong>
                  <span>OF {item.of || '—'}</span>
                  {/* Solo si hay avisos (Iván, 02/10/2026: «Sin avisos» repetido en cada OF sobraba). */}
                  {item.notes.length > 0 && <span className="orders-detail-notes">{item.notes.join(' · ')}</span>}
                  {approvedBy && <span className="orders-detail-approved">Aprobado por {controlLabel(approvedBy)}</span>}
                  {devolucion && <span className="orders-detail-returned"><strong>Devuelta en CoordinaOT{devolucion.letras ? ` (toldos ${devolucion.letras}, misma OF)` : ''}:</strong> {devolucion.nota}</span>}
                </li>
                );
              })}
            </ul>
          ) : <p className="orders-detail-empty">{(review.summary.models || []).map(controlLabel).join(' + ')} · {review.summary.awnings} elementos</p>}
          <div className="orders-detail-actions">
            {'terminadoSinGenerar' in review && review.terminadoSinGenerar?.motivo && <p className="orders-detail-note motivo-cierre-toldos">{review.terminadoSinGenerar.motivo}</p>}
            {review.reviewNote && <p className="orders-detail-note"><strong>Nota de revisión:</strong> {review.reviewNote}</p>}
            <button type="button" className="primary-button boton-3d" onClick={onOpen}><FolderOpen aria-hidden="true" />Abrir el pedido</button>
          </div>
        </div>
      </Desplegable>
    </li>
  );
}

// Un borrador (diseño 01/10/2026): las mismas columnas que un pedido, con la etiqueta «Borrador»
// delante; al desplegarlo, «Descartar borrador» y «Seguir con el borrador».
function DraftRow({ borrador, mine, open, onToggle, onSeguir, onDescartar }: {
  borrador: ResumenBorrador;
  mine: boolean;
  open: boolean;
  onToggle: () => void;
  onSeguir: () => void;
  onDescartar: () => void;
}) {
  const detailId = `orders-detail-borrador-${borrador.orderCode}`;
  const author = borrador.savedBy ? controlLabel(borrador.savedBy) : '—';
  const elementos = borrador.summary.elementos;
  const filaRef = useAjustarAlDesplegar(open);
  return (
    <li ref={filaRef} className={`orders-row is-draft ${open ? 'bloque-3d-hundido is-open' : 'bloque-3d'} tone-draft`}>
      <div className="orders-row-head">
      <button
        type="button"
        className="orders-row-toggle"
        aria-expanded={open}
        aria-controls={detailId}
        aria-label={`${open ? 'Plegar' : 'Desplegar'} el borrador ${borrador.orderCode}`}
        onClick={onToggle}
      />
      <div className="orders-row-cells">
        <ChevronDown className="orders-chevron" aria-hidden="true" />
        <CodigoPedido codigo={borrador.orderCode} titulo="Seguir con el borrador" onAbrir={onSeguir} />
        <span className="orders-customer">{borrador.summary.customer || 'Sin cliente'}</span>
        <ModelTags models={borrador.summary.models} producto={borrador.kind} borrador />
        <span className="orders-author">{author}{mine && <em className="orders-me">Tú</em>}</span>
        <span className="orders-date">{fechaBorrador(borrador.updatedAt)}</span>
        <span className="orders-awnings"><span className="orders-models">{elementos} {elementos === 1 ? 'elemento' : 'elementos'}</span></span>
      </div>
      </div>
      <Desplegable abierto={open}>
        <div className="orders-detail" id={detailId}>
          <p className="orders-detail-empty">Guardado por {author} el {fechaBorrador(borrador.updatedAt)}. Es un borrador: no está en revisión hasta que se guarde para revisión.</p>
          <div className="orders-detail-actions">
            <button type="button" className="ghost-button" onClick={onDescartar}><Trash2 aria-hidden="true" />Descartar borrador</button>
            <button type="button" className="primary-button boton-3d" onClick={onSeguir}><FilePen aria-hidden="true" />Seguir con el borrador</button>
          </div>
        </div>
      </Desplegable>
    </li>
  );
}

// Como en CoordinaOT (PedidoCodigo.tsx): en la lista solo el número abre el pedido; el resto de
// la fila la despliega. Va por encima del botón que cubre la fila.
function CodigoPedido({ codigo, titulo, onAbrir }: { codigo: string; titulo: string; onAbrir: () => void }) {
  return (
    <button
      type="button"
      className="orders-code"
      title={titulo}
      onClick={(event) => {
        event.stopPropagation();
        onAbrir();
      }}
    >
      {codigo}
    </button>
  );
}

// Al desplegar una fila, la página se mueve lo justo para que se vea entera con todas sus OF;
// si ya se ve, no se mueve.
function useAjustarAlDesplegar(open: boolean) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!open || !ref.current) return;
    const fila = ref.current;
    const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let vigente = true;
    const id = requestAnimationFrame(() => {
      const ajustar = () => { if (vigente) fila.scrollIntoView({ block: 'nearest', behavior: quieto ? 'auto' : 'smooth' }); };
      const apertura = fila.querySelector('.desplegable')?.getAnimations()[0];
      // Medir con la fila ya abierta: al empezar la animación el detalle aún mide cero.
      if (apertura && !quieto) void apertura.finished.then(ajustar, () => undefined);
      else ajustar();
    });
    return () => { vigente = false; cancelAnimationFrame(id); };
  }, [open]);
  return ref;
}

const PRIORIDAD_TEXTO = { 1: 'poca', 2: 'normal', 3: 'prioritario' } as const;

const ETIQUETA_PRODUCTO = { toldos: 'Toldo', remolques: 'Remolque', puertas: 'Puerta', cortinas: 'Cortina', systemdock: 'System Dock', piscinas: 'Piscina', bolsas: 'Bolsa' } as const;

function ModelTags({ models, producto, borrador = false }: { models?: string[]; producto: Producto; borrador?: boolean }) {
  // Una sola línea (Iván, 01/10/2026: «prefiero abreviaturas o un + que filas más grandes»): el
  // primer modelo y «+N» con todos al pasar el ratón; un nombre largo se corta con «…».
  const { visible, hidden } = limitModels(models, 1, 1);
  const tinte = producto === 'toldos' ? '' : ` is-${producto}`;
  // Todos los modelos también en el título de la línea entera, por si «+N» queda cortado.
  const todos = Array.from(new Set(models ?? [])).map(controlLabel).join('\n') || undefined;
  return (
    <span className="orders-model-tags" title={todos}>
      {borrador && <span className="orders-borrador-tag">Borrador</span>}
      <span className={`orders-kind-tag familia-tag is-${producto}`}>{ETIQUETA_PRODUCTO[producto]}</span>
      {visible.map((model) => <span key={model} className={`orders-model-tag familia-tag is-nombre${tinte}`} title={controlLabel(model)}>{controlLabel(model)}</span>)}
      {hidden.length > 0 && <span className={`orders-model-tag familia-tag${tinte}`} title={Array.from(new Set(models)).map(controlLabel).join('\n')}>+{hidden.length}</span>}
    </span>
  );
}

function coordinaOf(item: AwningItem, coordinaStatus: CoordinaStatus | null, _toldos = false) {
  const estado = coordinaStatus?.disponible ? coordinaStatus.ofs?.[normalizeOf(item.of)]?.estado : undefined;
  return estado === 'pasada' ? 'aprobada' : estado;
}

/** Las fichas de la fila: una por elemento, o por tramo de vecinos iguales si hay muchos. */
function fichasDe(review: PedidoBandeja, coordinaStatus: CoordinaStatus | null) {
  const toldos = productoDe(review) === 'toldos';
  return collapseAwnings(review.summary.awningList ?? [], (item) => `${item.state}|${coordinaOf(item, coordinaStatus, toldos) ?? ''}`, 6, toldos);
}

function AwningChip({ item, group, coordinaStatus, toldos = false }: { item: AwningItem; group?: { label: string; items: AwningItem[] }; coordinaStatus: CoordinaStatus | null; toldos?: boolean }) {
  const label = item.state === 'ok' ? 'correcto' : item.state === 'warn' ? 'con aviso' : 'con errores';
  const coordina = coordinaOf(item, coordinaStatus, toldos);
  // Un solo signo claro por toldo: si el cálculo está bien y CoordinaOT tiene marca, solo se
  // enseña la de CoordinaOT (evita «✓ ✓» o «✓ ↩», que parecen contradecirse). Con aviso o
  // error se mantiene el icono del cálculo y se añade la marca de CoordinaOT.
  const showCalcIcon = !(item.state === 'ok' && coordina);
  return (
    <span className={`orders-chip is-${item.state}${item.state === 'ok' ? ' pildora-plantear' : item.state === 'warn' ? ' pildora-aviso' : ''}`} title={group && group.items.length > 1 ? group.items.map((one) => `${one.letter} · ${controlLabel(one.model)} · OF ${one.of || '—'}`).join('\n') + `\n${label} · CoordinaOT: ${coordina ?? 'sin datos'}` : `${item.letter} · ${controlLabel(item.model)} · ${label} · CoordinaOT: ${coordina ?? 'sin datos'}`}>
      {group?.label ?? item.letter}
      {showCalcIcon && (item.state === 'ok' ? <Check aria-hidden="true" /> : item.state === 'warn' ? <AlertTriangle aria-hidden="true" /> : <CircleAlert aria-hidden="true" />)}
      {coordina === 'aprobada' && <span className="orders-chip-coordina is-approved" role="img" aria-label="aprobada en CoordinaOT">✓</span>}
      {coordina === 'devuelta' && <span className="orders-chip-coordina is-returned" role="img" aria-label="devuelta en CoordinaOT">↩</span>}
      {coordina && coordina !== 'aprobada' && coordina !== 'devuelta' && <span className="orders-chip-coordina is-waiting" role="img" aria-label="en revisión en CoordinaOT">•</span>}
    </span>
  );
}

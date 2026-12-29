import React, { useEffect, useState } from 'react';
import { CopyPlus, Factory, FileSearch, FileText, Waves } from 'lucide-react';
import { awningLetter } from '../../domain/awningCompleteness.js';
import { formOptions } from '../../domain/modelBehavior.js';
import { roundFabricMeters } from '../../domain/reservationFabrics.js';
import { pedidoEntrega } from '../../entregas.js';
import type { DestinoEntrega } from '../../entregasTipos';
import { elementosAprobacion } from '../../flujoPedidos/pedido.ts';
import { ladoAMedida } from '../../piscinas/amarres.ts';
import { calcularPiscina } from '../../piscinas/calcular.ts';
import type { PedidoPiscinasGuardado } from '../../piscinas/flujo/tipos.ts';
import { materialesPiscina } from '../../piscinas/materiales.ts';
import type { FichaPiscina, RejillaPiscina } from '../../piscinas/tipos.ts';
import { isPendingGeneration, normalizeOf, reviewerName, TERMINADO_SIN_GENERAR } from '../../reviewRules.js';
import { aprobadaOPasada } from '../../toldosEditable.js';
import { AccionesPedido, CabeceraPedidoGuardado } from '../components/AccionesPedido';
import { ConfirmarGestionRegistro, type GestionRegistro } from '../components/ConfirmarGestionRegistro';
import { controlLabel } from '../components/controlLabels';
import { AccionesCorteMaquina } from '../components/CorteMaquina';
import { CabeceraDocumento, DocumentosPedido } from '../components/DocumentosPedido';
import { HistorialEnvios } from '../components/EnviosCorte';
import { MenuMas } from '../components/MenuMas';
import type { AskForConfirmation, Notify } from '../components/NotificationCenter';
import { ProduccionPedido } from '../components/ProduccionPedido';
import { puedeEditarToldos } from '../generatePermission';
import { mensajeGestionRegistro, solicitarGestionRegistro } from '../gestionRegistro';
import { useContenidoFluido } from '../hooks/useContenidoFluido';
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
import { nombreDiagonal, nombreLadoPoligono } from './CamposPoligono';
import { faltaParaAbrirPiscinas, RUTA_PISCINAS } from './PiscinasView';

const NOMBRES_PISCINAS = { one: 'lona', many: 'lonas', none: 'El pedido no tiene lonas.', femenino: true };

const MATERIAL_REJILLA_ETIQUETA: Record<RejillaPiscina['material'], string> = {
  PANPISCINA: 'Paño de stock de 35',
  SEDOCRAZ15P300: 'Sedocrom 3ª azul',
  cliente: 'La trae el cliente',
};

const num = (valor: number) => valor.toLocaleString('es-ES', { maximumFractionDigits: 2 });

function fechaHora(valor: string) {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime())
    ? valor
    : new Intl.DateTimeFormat('es-ES', { dateStyle: 'short', timeStyle: 'short' }).format(fecha);
}

function resumenMedidas(ficha: FichaPiscina): string {
  if (ficha.forma.tipo === 'rectangulo') {
    return `${num(ficha.forma.largo)} × ${num(ficha.forma.ancho)} cm`;
  }
  return `Polígono · ${ficha.forma.lados.length} lados`;
}

function FilaLonaPiscina({ letra, ficha, coordina }: { letra: string; ficha: FichaPiscina; coordina: CoordinaStatus | null }) {
  const of = normalizeOf(ficha.of ?? '');
  const enCoordina = coordina?.disponible && of ? coordina.ofs?.[of] : undefined;
  const aprobadoPor = aprobadaOPasada(enCoordina?.estado) && enCoordina?.revisor
    ? reviewerName(enCoordina.revisor, formOptions.tecnicos as string[])
    : '';
  return (
    <li className="rem-pedido-elemento bloque-3d">
      <strong className="rem-pedido-letra">{letra}</strong>
      <span>{ficha.medidasSon === 'hueco' ? `Lona piscina · hueco (+${num(ficha.aumento)} cm)` : 'Lona piscina · hecha'}</span>
      <span>{resumenMedidas(ficha)}</span>
      <span>{`OF ${of || '—'}`}</span>
      <span className="rem-pedido-material" title={ficha.lona.nombre || undefined}>
        {ficha.lona.nombre ? `${ficha.lona.nombre} · ${num(ficha.lona.rollo)} cm` : 'Sin lona'}
      </span>
      {aprobadoPor && <span className="orders-detail-approved">{`Aprobado por ${controlLabel(aprobadoPor)}`}</span>}
      {(enCoordina?.estado === 'devuelta' || enCoordina?.nota) && (
        <span className="orders-detail-returned">
          <strong>Devuelta en CoordinaOT:</strong> {enCoordina.nota || 'sin nota'}
        </span>
      )}
    </li>
  );
}

function FichaLecturaPiscina({ ficha }: { ficha: FichaPiscina }) {
  const calculo = calcularPiscina(ficha);
  const materiales = materialesPiscina(ficha, calculo);
  const nLados = ficha.forma.tipo === 'rectangulo' ? 4 : ficha.forma.lados.length;
  const repartoNombre = ficha.reparto
    ? (calculo.repartos.find(r => r.id === ficha.reparto)?.nombre ?? ficha.reparto)
    : calculo.repartos.length > 1
      ? 'Las dos opciones'
      : calculo.repartos[0]?.nombre ?? 'Automático';

  return (
    <div className="piscina-lectura">
      <div className="piscina-lectura-bloque">
        <h4>Lona y medidas</h4>
        <dl className="piscina-lectura-pares">
          <div><dt>OF</dt><dd>{ficha.of.trim() || '—'}</dd></div>
          <div><dt>Lona</dt><dd>{ficha.lona.nombre ? `${ficha.lona.nombre} (${ficha.lona.codigo || 'sin código'} · ${num(ficha.lona.rollo)} cm)` : '—'}</dd></div>
          <div><dt>Las medidas son</dt><dd>{ficha.medidasSon === 'hueco' ? `Hueco (+${num(ficha.aumento)} cm por lado)` : 'Lona hecha'}</dd></div>
          <div>
            <dt>Forma</dt>
            <dd>
              {ficha.forma.tipo === 'rectangulo'
                ? `Rectángulo · ${num(ficha.forma.largo)} × ${num(ficha.forma.ancho)} cm`
                : `Polígono de ${ficha.forma.lados.length} lados`}
            </dd>
          </div>
          {ficha.forma.tipo === 'poligono' && (
            <div className="piscina-lectura-ancho">
              <dt>Lados (cm)</dt>
              <dd>{ficha.forma.lados.map((l, i) => `${nombreLadoPoligono(i, nLados)} ${num(l)}`).join(' · ')}</dd>
            </div>
          )}
          {ficha.forma.tipo === 'poligono' && ficha.forma.diagonales.length > 0 && (
            <div className="piscina-lectura-ancho">
              <dt>Diagonales (cm)</dt>
              <dd>{ficha.forma.diagonales.map(d => `${nombreDiagonal(d.desde, d.hasta)} ${num(d.medida)}`).join(' · ')}</dd>
            </div>
          )}
          <div><dt>Lado casa</dt><dd>{ficha.ladoCasa == null ? 'Sin indicar' : nombreLadoPoligono(ficha.ladoCasa, nLados)}</dd></div>
          <div><dt>Reparto de paños</dt><dd>{repartoNombre}</dd></div>
        </dl>
      </div>

      <div className="piscina-lectura-bloque">
        <h4>Amarre</h4>
        {ficha.amarre.tipo === 'mordaza' ? (
          <dl className="piscina-lectura-pares">
            <div><dt>Tipo</dt><dd>Mordaza</dd></div>
            <div><dt>Rosca</dt><dd>{ficha.amarre.rosca}</dd></div>
            <div><dt>Inox</dt><dd>{ficha.amarre.inox ? 'Sí' : 'No'}</dd></div>
            <div><dt>Largo de cinta</dt><dd>{num(ficha.amarre.largoCinta)} cm</dd></div>
            <div><dt>Distancia entre mordazas</dt><dd>{num(ficha.amarre.distancia)} cm</dd></div>
            <div><dt>Esquinas</dt><dd>{ficha.amarre.esquinas === 'carraca' ? 'Carraca de 25' : 'Mordaza en diagonal'}</dd></div>
            <div><dt>Cintas de tensado</dt><dd>{num(ficha.amarre.cintasTensado)}</dd></div>
            <div><dt>Reutiliza anclajes</dt><dd>{ficha.amarre.reutilizaAnclajes ? 'Sí' : 'No'}</dd></div>
            {ficha.amarre.carracas35.cantidad > 0 && (
              <div><dt>Carracas de 35</dt><dd>{`${num(ficha.amarre.carracas35.cantidad)} × ${num(ficha.amarre.carracas35.largo)} cm`}</dd></div>
            )}
            <div className="piscina-lectura-ancho">
              <dt>Mordazas por lado</dt>
              <dd>
                {Array.from({ length: nLados }, (_, i) => {
                  const lado = nombreLadoPoligono(i, nLados);
                  const medida = ficha.amarre.tipo === 'mordaza' ? ladoAMedida(ficha.amarre, i) : null;
                  if (medida) return `${lado}: ${num(medida.medidas.length)} a medida desde ${lado[medida.desde === 'inicio' ? 0 : 1]} (${medida.medidas.map(num).join(' - ')})`;
                  const manual = ficha.amarre.tipo === 'mordaza' ? ficha.amarre.porLado[i] : null;
                  const total = manual ?? calculo.intermedias[i]?.length;
                  return `${lado}: ${total != null ? num(total) : '—'}${manual != null ? ' (a mano)' : ''}`;
                }).join(' · ')}
              </dd>
            </div>
          </dl>
        ) : (
          <dl className="piscina-lectura-pares">
            <div><dt>Tipo</dt><dd>Goma</dd></div>
            <div><dt>Distancia entre ollaos</dt><dd>{num(ficha.amarre.distancia)} cm</dd></div>
            <div><dt>Diámetro</dt><dd>{num(ficha.amarre.diametro)} mm</dd></div>
            <div><dt>Metros de goma</dt><dd>{num(ficha.amarre.metros)} m</dd></div>
            <div><dt>Ganchos</dt><dd>{num(ficha.amarre.ganchos)}</dd></div>
          </dl>
        )}
      </div>

      <div className="piscina-lectura-bloque">
        <h4>Extras y notas</h4>
        <dl className="piscina-lectura-pares">
          <div>
            <dt>Rejilla</dt>
            <dd>
              {ficha.rejilla
                ? `${num(ficha.rejilla.ancho)} × ${num(ficha.rejilla.largo)} cm · lado ${nombreLadoPoligono(ficha.rejilla.lado, nLados)} a ${num(ficha.rejilla.distancia)} cm · ${MATERIAL_REJILLA_ETIQUETA[ficha.rejilla.material]}`
                : 'No'}
            </dd>
          </div>
          <div><dt>Refuerzo</dt><dd>{ficha.refuerzo ? `${ficha.refuerzo} cm` : 'No'}</dd></div>
          {ficha.notas.trim() && (
            <div className="piscina-lectura-ancho">
              <dt>Notas</dt>
              <dd className="piscina-lectura-notas">{ficha.notas.trim()}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="piscina-lectura-bloque">
        <h4>Materiales</h4>
        {materiales.length > 0 ? (
          <div className="piscina-materiales">
            <table>
              <thead>
                <tr>
                  <th scope="col">Material</th>
                  <th scope="col">Artículo</th>
                  <th scope="col">Cantidad</th>
                </tr>
              </thead>
              <tbody>
                {materiales.map(m => {
                  const escrita = m.codigo ? ficha.materialesAMano?.[m.codigo] : undefined;
                  const cantidad = escrita ?? m.cantidad;
                  const enRps = m.codigo && m.codigo === ficha.lona.codigo ? roundFabricMeters(cantidad) : cantidad;
                  return (
                    <tr key={m.codigo || m.nombre} data-corregido={escrita !== undefined || undefined}>
                      <th scope="row">
                        {m.nombre}
                        {!m.codigo && <small>Resérvalo a mano en RPS.</small>}
                        {escrita === 0 && <small>No se reserva.</small>}
                        {escrita !== undefined && escrita > 0 && <small>Cantidad corregida a mano.</small>}
                        {enRps !== cantidad && <small>En RPS se reservan {num(enRps)} m.</small>}
                      </th>
                      <td>{m.codigo}</td>
                      <td>{`${num(cantidad)} ${m.unidad}`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="piscina-ayuda">Sin materiales calculados.</p>
        )}
      </div>
    </div>
  );
}

function PlanteamientoPiscinas({ pedido }: { pedido: PedidoPiscinasGuardado }) {
  const [indice, setIndice] = useState(0);
  const segura = Math.min(indice, Math.max(0, pedido.elementos.length - 1));
  const elegida = pedido.elementos[segura];
  const fluido = useContenidoFluido(String(segura));

  return (
    <section className="corte-lona panel bloque-3d piscina-planteamiento" aria-label="Planteamiento">
      <CabeceraDocumento titulo="Planteamiento" icono={<Waves aria-hidden="true" />} />
      {pedido.elementos.length > 1 && (
        <div className="tira-3d puerta-planteamiento-pestanas" role="tablist" aria-label="Lonas del planteamiento">
          {pedido.elementos.map(({ id, input }, i) => (
            <button
              type="button"
              role="tab"
              key={id}
              aria-selected={i === segura}
              className={`pestana ${i === segura ? 'pestana-activa' : ''}`}
              onClick={() => setIndice(i)}
            >
              {`LONA ${awningLetter(i)}${input.of.trim() ? ` · ${input.of.trim()}` : ''}`}
            </button>
          ))}
        </div>
      )}
      <div ref={fluido}>
        {elegida && <FichaLecturaPiscina key={elegida.id} ficha={elegida.input} />}
      </div>
    </section>
  );
}

export function PedidoPiscinasDetalle({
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
}: {
  pedidoInicial?: PedidoPiscinasGuardado;
  orderCode: string;
  refreshKey: number;
  currentUser: string;
  onBack: () => void;
  onCorregir: (pedido: PedidoPiscinasGuardado) => void;
  onReutilizar: (pedido: PedidoPiscinasGuardado) => void;
  onChanged: () => void;
  onToast: Notify;
  onConfirm: AskForConfirmation;
}) {
  const [detalle, setDetalle] = useState<{ orderCode: string; pedido: PedidoPiscinasGuardado | null } | null>(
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
  const ruta = `${RUTA_PISCINAS}/pedidos/${encodeURIComponent(orderCode)}`;
  const corte = useCortePedidoEditable({
    tipo: 'piscinas',
    pedido,
    cuerpo: { pedido },
    falta: pedido ? faltaParaAbrirPiscinas(pedido) : 'Cargando el pedido…',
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
        return datos as PedidoPiscinasGuardado;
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
    if (!pedido || !estadoGenerarPuertas(pedido, currentUser, coordina, NOMBRES_PISCINAS).allowed) return;
    const inicial = destinoEntrega ? 'confirm' : await onConfirm({
      title: `Generar archivos de ${pedido.orderCode}`,
      message: 'CoordinaOT ya lo ha aprobado. Se guardará el plano definitivo, con quién lo revisó en el cajetín, en la carpeta de planos.',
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
        const respuesta = await fetch(`${ruta}/generar`, {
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
        });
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
            `${RUTA_PISCINAS}/pedidos`,
          );
          if (!preparado) return;
          continue;
        }
        if (respuesta.status === 409 && datos.corteNoRegenerado) {
          const permiso = await decidirCortePendiente(
            datos,
            onConfirm,
            { ruta: `${RUTA_PISCINAS}/pedidos`, cuerpo: { pedido }, usuario: currentUser },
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
            title: esPdf ? 'Sustituir el PDF de la entrega' : 'Sustituir el plano de revisión',
            message: esPdf
              ? 'Ya existe un PDF de esta entrega. Comprueba si se puede sustituir.'
              : 'El plano de revisión de este pedido ya está en su carpeta. Se sustituye por el definitivo, con el revisor en el cajetín. Si lo has retocado a mano, se perderán los cambios.',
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
        onToast(
          `Guardado el plano ${datos.saved?.map(f => f.filename).join(' · ') ?? ''}.${datos.avisos?.length ? ` ${datos.avisos.join(' ')}` : ''}`,
          { tone: 'success', title: 'Archivos generados' },
        );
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
      const review = await solicitarGestionRegistro<PedidoPiscinasGuardado | undefined>(ruta, accion, currentUser, texto);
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
  const { allowed, note } = estadoGenerarPuertas(pedido, currentUser, coordina, NOMBRES_PISCINAS);
  const editable = puedeEditarToldos(currentUser);
  const edicion = pedido.ediciones?.at(-1);
  const permisoCorte = estadoGenerarPuertas(
    Object.assign({}, pedidoEntrega(pedido), { status: 'PENDING_REVIEW' as const, entregas: [] }),
    currentUser,
    coordina,
    NOMBRES_PISCINAS,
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
    <section className="review-reader rem-pedido-guardado" aria-label={`Pedido de piscinas ${pedido.orderCode}`}>
      <CabeceraPedidoGuardado
        pedido={pedido}
        volver={volver}
        titulo={<>{pedido.orderCode}<span className="orders-kind-tag familia-tag is-piscinas">Lona Piscina</span></>}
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
                guardado={{ ruta: `${RUTA_PISCINAS}/pedidos`, cuerpo: { pedido }, usuario: currentUser }}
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
                    {fichero.type === 'pdf' ? <FileText aria-hidden="true" /> : <Waves aria-hidden="true" />}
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

      <ul className="rem-pedido-elementos" aria-label="Lonas del pedido">
        {pedido.elementos.map((elemento, indice) => (
          <FilaLonaPiscina key={elemento.id} letra={awningLetter(indice)} ficha={elemento.input} coordina={coordina} />
        ))}
      </ul>

      <DocumentosPedido
        planteamiento={<PlanteamientoPiscinas pedido={pedido} />}
        corte={
          <CadPaginasPuertas
            producto="piscinas"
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
        guardado={{ ruta: `${RUTA_PISCINAS}/pedidos`, cuerpo: { pedido }, usuario: currentUser }} />}
      <HistorialEnvios envios={pedido.enviosCorte} />
    </section>
  );
}

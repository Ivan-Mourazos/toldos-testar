import { conTarea } from '../tareas';
import type { DestinoEntrega } from '../../entregasTipos';
import { codigoEntrega, ofsEntrega } from '../../entregas.js';
import { AVISO_REINTENTO, solicitarGeneracion } from '../reintentarGeneracion';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useContenidoFluido } from '../hooks/useContenidoFluido';
import { transicionPedido } from '../transicionPedido';
import type { PedidoBandeja, ReviewPackage, RuleParameters } from '../types';
import type { EstadoCorte } from '../corteLona';
import type { PedidoRemolques } from '../../remolques/flujo/tipos.ts';
import type { PedidoPuertasGuardado } from '../../puertas/flujo/tipos.ts';
import type { PedidoBolsasGuardado } from '../../bolsas/flujo/tipos.ts';
import type { PedidoPiscinasGuardado } from '../../piscinas/flujo/tipos.ts';
import { PedidoPuertasDetalle } from '../puertas/PedidoPuertasDetalle';
import { PedidoBolsasDetalle } from '../bolsas/PedidoBolsasDetalle';
import { PedidoPiscinasDetalle } from '../piscinas/PedidoPiscinasDetalle';
import type { AskForConfirmation, Notify } from '../components/NotificationCenter';
import { mensajeGestionRegistro, solicitarGestionRegistro } from '../gestionRegistro';
import type { GestionRegistro } from '../components/ConfirmarGestionRegistro';
import { TERMINADO_SIN_GENERAR } from '../../reviewRules.js';
import { ReviewOrderDetail } from '../components/ReviewOrderDetail';
import { OrdersInbox } from '../components/OrdersInbox';
import { useCoordinaStatus } from '../hooks/useCoordinaStatus';
import { generateState } from '../generatePermission';
import { abrirCorteToldos, guardarToldosEditable, preguntarCambioCorte, decidirCortePendiente } from '../toldosEditable';
import { leerPedidosDelAnio } from '../hooks/listaPedidos';
import { pedidoGuardado } from '../enlacePedido';
import { productoDe } from '../ordersInbox';
import { PedidoRemolquesDetalle } from '../remolques/PedidoRemolquesDetalle';
import { BuscadorRemolques } from '../remolques/BuscadorRemolques';
import { estadoBuscadorInicial, type EstadoBuscador } from '../remolques/busquedaRemolques';
import type { Borrador, ResumenBorrador } from '../../borradores/tipos.ts';
import { descartarBorrador, seguirBorradorDeLista } from '../borradores';
import { useBorradores } from '../hooks/useBorradores';
import { controlLabel } from '../components/controlLabels';

// Pedidos: la bandeja y el pedido abierto. Los pendientes llegan de App (año actual y
// anterior, los mismos que cuenta «Pedidos · N»); aquí solo se lee el Historial del año
// elegido, que no filtra los pendientes.
export function ReviewsView({ modo = 'pedidos', todos = [], onIrHistorial, refreshKey, puertas = true, piscinas = false, parameters, currentUser, pending, pendingLoading, onChanged, onOpen, onReuse, onEditRemolques, onReuseRemolques, onEditPuertas, onReusePuertas, onEditPiscinas, onReusePiscinas, onEditBolsas, onReuseBolsas, onSeguirBorrador, onToast, onConfirm, abrirAlCargar = null, onAbiertoAlCargar }: {
  /** «pedidos»: lo pendiente y lo generado hoy; «historial»: los generados del año (Iván, 11/11/2026). */
  modo?: 'pedidos' | 'historial';
  /** Todos los pedidos del año actual y el anterior (los del buscador de la cabecera). */
  todos?: PedidoBandeja[];
  onIrHistorial?: () => void;
  refreshKey: number;
  /** false: puertas en pausa en el servidor, sin filtro de puertas. */
  puertas?: boolean;
  /** true: piscinas activas en el servidor, con filtro y lectura de piscinas. */
  piscinas?: boolean;
  parameters: RuleParameters;
  currentUser: string;
  pending: PedidoBandeja[];
  pendingLoading: boolean;
  onChanged: () => void;
  onOpen: (review: ReviewPackage) => void | Promise<void>;
  onReuse: (review: ReviewPackage) => void | Promise<void>;
  onEditRemolques: (pedido: PedidoRemolques) => void;
  onReuseRemolques: (pedido: PedidoRemolques) => void;
  onEditPuertas: (pedido: PedidoPuertasGuardado) => void;
  onReusePuertas: (pedido: PedidoPuertasGuardado) => void;
  onEditPiscinas?: (pedido: PedidoPiscinasGuardado) => void;
  onReusePiscinas?: (pedido: PedidoPiscinasGuardado) => void;
  onEditBolsas?: (pedido: PedidoBolsasGuardado) => void;
  onReuseBolsas?: (pedido: PedidoBolsasGuardado) => void;
  /** «Seguir con el borrador»: lo abre App en Toldos o en Remolques. */
  onSeguirBorrador: (borrador: Borrador) => void | Promise<void>;
  onToast: Notify;
  onConfirm: AskForConfirmation;
  /** Pedido que pide abrir CoordinaOT (`?revisar=`), sin puntos. Se abre en cuanto la bandeja
   *  lo tiene, y se avisa a App para que no se repita al volver a esta pestaña. */
  /** `datos`: el pedido ya leído (tras «Guardar»): se pinta su ficha a la primera, sin pasar por la lista. */
  abrirAlCargar?: string | { orderCode: string; producto?: string; datos?: unknown } | null;
  onAbiertoAlCargar?: () => void;
}) {
  const [year, setYear] = useState(new Date().getFullYear());
  const [history, setHistory] = useState<PedidoBandeja[]>([]);
  // Tras «Guardar» llega el pedido ya leído: la ficha sale en el primer pintado (Iván, 26/11/2026: «debería quedar
  // en la misma pantalla y de manera fluida hacer la transición»).
  const [inicial] = useState(() => typeof abrirAlCargar === 'object' && abrirAlCargar?.datos
    ? { orderCode: abrirAlCargar.orderCode, producto: abrirAlCargar.producto ?? 'toldos', datos: abrirAlCargar.datos } : null);
  const de = (producto: 'toldos' | 'remolques' | 'puertas' | 'piscinas' | 'bolsas') => inicial && (inicial.producto === producto
    || (producto === 'puertas' && (inicial.producto === 'systemdock' || inicial.producto === 'cortinas'))) ? inicial : null;
  const [selectedCode, setSelectedCode] = useState(() => de('toldos')?.orderCode ?? '');
  // El pedido de remolques abierto (fase 5); el de toldos sigue en selectedCode.
  const [selectedRemolques, setSelectedRemolques] = useState(() => de('remolques')?.orderCode ?? '');
  // El de puertas (fase 2, 22/10/2026).
  const [selectedPuertas, setSelectedPuertas] = useState(() => de('puertas')?.orderCode ?? '');
  // El de piscinas.
  const [selectedPiscinas, setSelectedPiscinas] = useState(() => de('piscinas')?.orderCode ?? '');
  const [selectedBolsas, setSelectedBolsas] = useState(() => de('bolsas')?.orderCode ?? '');
  const [puertasLeido,setPuertasLeido] = useState<PedidoPuertasGuardado | undefined>(() => de('puertas')?.datos as PedidoPuertasGuardado | undefined);
  const [piscinasLeido,setPiscinasLeido] = useState<PedidoPiscinasGuardado | undefined>(() => de('piscinas')?.datos as PedidoPiscinasGuardado | undefined);
  const [bolsasLeido,setBolsasLeido] = useState<PedidoBolsasGuardado | undefined>(() => de('bolsas')?.datos as PedidoBolsasGuardado | undefined);
  const [remolquesLeido,setRemolquesLeido] = useState<PedidoRemolques | undefined>(() => de('remolques')?.datos as PedidoRemolques | undefined);
  const contenidoFluido=useContenidoFluido<HTMLElement>(`${selectedCode}/${selectedRemolques}/${selectedPuertas}/${selectedPiscinas}/${selectedBolsas}`);
  const solicitudApertura=useRef(0);
  const origenApertura=useRef<{boton:HTMLElement|null;scroll:number}>({boton:null,scroll:0});
  useEffect(()=>()=>{solicitudApertura.current++;},[]);

  function volverALista() {
    solicitudApertura.current++;
    void transicionPedido(()=>{
      setSelectedCode('');setSelectedRemolques('');setSelectedPuertas('');setSelectedPiscinas('');setSelectedBolsas('');
    }).then(()=>{
      window.scrollTo({top:origenApertura.current.scroll,behavior:'instant'});
      if(origenApertura.current.boton?.isConnected) origenApertura.current.boton.focus({preventScroll:true});
      else contenidoFluido.current?.querySelector<HTMLElement>('button,input')?.focus({preventScroll:true});
    });
  }
  // El buscador de remolques (diseño 02/10/2026): si está abierto, y sus filtros y resultado, que
  // siguen ahí al abrir un pedido desde él y volver. `elementoRemolques` es el elemento buscado.
  const [buscadorAbierto, setBuscadorAbierto] = useState(false);
  const [estadoBuscador, setEstadoBuscador] = useState<EstadoBuscador>(estadoBuscadorInicial);
  const [elementoRemolques, setElementoRemolques] = useState<string | undefined>(undefined);
  const [detail, setDetail] = useState<{ orderCode: string; review: ReviewPackage | null } | null>(() => {
    const t = de('toldos');
    return t ? { orderCode: t.orderCode, review: t.datos as ReviewPackage } : null;
  });
  const [historyLoading, setHistoryLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [generating, setGenerating] = useState(false);
  const listRequestId = useRef(0);
  const pendingOfs = pending.flatMap((review) => (review.summary.awningList || []).map((item) => item.of));
  const { borradores } = useBorradores(refreshKey, onToast);
  const { status: coordinaStatus } = useCoordinaStatus(pendingOfs, selectedCode === '' && selectedRemolques === '' && selectedPuertas === '' && selectedPiscinas === '' && selectedBolsas === '' && !buscadorAbierto);

  useEffect(() => {
    const requestId = ++listRequestId.current;
    let cancelled = false;
    leerPedidosDelAnio(year, undefined, { piscinas })
      .then(({ pedidos, avisoRemolques }) => {
        if (cancelled || requestId !== listRequestId.current) return;
        setHistory(pedidos);
        setHistoryLoading(false);
        if (avisoRemolques) onToast(avisoRemolques, { tone: 'error' });
      })
      .catch((error) => {
        if (cancelled || requestId !== listRequestId.current) return;
        setHistoryLoading(false);
        onToast(error instanceof Error ? error.message : 'No se pudo cargar el historial.', { tone: 'error' });
      });
    return () => { cancelled = true; };
  }, [year, refreshKey, onToast, piscinas]);

  // Cada producto abre su ficha.
  const abrirCodigo=useCallback(async (orderCode:string, producto:string, leido?:unknown) => {
    const solicitud=++solicitudApertura.current;
    origenApertura.current={boton:document.activeElement instanceof HTMLElement?document.activeElement:null,scroll:window.scrollY};
    try {
      const ruta=producto==='remolques'?'remolques/pedidos':producto==='puertas'||producto==='systemdock'||producto==='cortinas'?'puertas/pedidos':producto==='piscinas'||producto==='bolsas'?`${producto}/pedidos`:'reviews';
      let datos=leido;
      if(!datos){
        const respuesta=await fetch(`/api/${ruta}/${encodeURIComponent(orderCode)}`,{cache:'no-store'});
        datos=await respuesta.json();
        if(!respuesta.ok)throw new Error((datos as {error?:string}).error||'No se pudo abrir el pedido.');
      }
      if(solicitud!==solicitudApertura.current)return;
      await transicionPedido(()=>{
        if(producto==='remolques'){setRemolquesLeido(datos as PedidoRemolques);setSelectedRemolques(orderCode);}
        else if(producto==='puertas'||producto==='systemdock'||producto==='cortinas'){setPuertasLeido(datos as PedidoPuertasGuardado);setSelectedPuertas(orderCode);}
        else if(producto==='piscinas'){setPiscinasLeido(datos as PedidoPiscinasGuardado);setSelectedPiscinas(orderCode);}
        else if(producto==='bolsas'){setBolsasLeido(datos as PedidoBolsasGuardado);setSelectedBolsas(orderCode);}
        else {setDetail({orderCode,review:datos as ReviewPackage});setSelectedCode(orderCode);}
      });
      contenidoFluido.current?.querySelector<HTMLElement>('.reviews-back-button')?.focus({preventScroll:true});
    } catch(error) {
      if(solicitud===solicitudApertura.current)onToast(error instanceof Error?error.message:'No se pudo abrir el pedido.',{tone:'error'});
    }
  },[onToast,contenidoFluido]);
  const abrir=useCallback((review:PedidoBandeja)=>abrirCodigo(review.orderCode,productoDe(review)),[abrirCodigo]);

  const atendidoAlCargar = useRef<string | null>(null);
  const vivo = useRef(false);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  // El número que no se encontró preguntando por él: se mira en las listas cuando estén.
  const [buscarEnListas, setBuscarEnListas] = useState<string | null>(null);
  // EL PEDIDO QUE MANDA COORDINAOT. Se pregunta por él directamente, sin esperar a las listas de
  // Pedidos. Si no contesta, se espera a que estén las dos: si no está en pendientes puede estar
  // en el Historial (ya generado). Si no está en ninguna, se dice: lo normal es que aún no se
  // haya guardado para revisión desde aquí.
  useEffect(() => {
    // Sin pedido pedido se olvida el último: buscar otra vez el mismo debe abrirlo de nuevo.
    if (!abrirAlCargar) { atendidoAlCargar.current = null; return; }
    const codigo = typeof abrirAlCargar === 'string' ? abrirAlCargar : abrirAlCargar.orderCode;
    if (atendidoAlCargar.current === codigo) return;
    if (typeof abrirAlCargar !== 'string') {
      atendidoAlCargar.current = codigo;
      // Ya abierto en el primer pintado con los datos que traía.
      if (inicial && inicial.orderCode === codigo) { queueMicrotask(() => onAbiertoAlCargar?.()); return; }
      const producto = abrirAlCargar.producto ?? 'toldos';
      queueMicrotask(() => { onAbiertoAlCargar?.(); void abrirCodigo(codigo, producto); });
      return;
    }
    if (buscarEnListas !== codigo) {
      atendidoAlCargar.current = codigo;
      queueMicrotask(async () => {
        const solicitud = solicitudApertura.current;
        const guardado = await pedidoGuardado(codigo, undefined, { piscinas });
        // Ya no es lo que se espera: se cambió de pantalla o llegó otro pedido.
        if (!vivo.current || atendidoAlCargar.current !== codigo) return;
        if (!guardado) {
          atendidoAlCargar.current = null;
          setBuscarEnListas(codigo);
          return;
        }
        onAbiertoAlCargar?.();
        // Si mientras tanto se abrió otro a mano, se queda el que se eligió.
        if (solicitud === solicitudApertura.current) void abrirCodigo(guardado.orderCode, guardado.producto, guardado.datos);
      });
      return;
    }
    if (pendingLoading || historyLoading) return;
    atendidoAlCargar.current = codigo;
    const sinPuntos = (codigo: string) => codigo.replace(/[.\s-]/g, '').toUpperCase();
    // También en todos: lo que se busca en la cabecera puede ser un generado del año anterior.
    const encontrado = [...pending, ...history, ...todos].find((p) => sinPuntos(p.orderCode) === abrirAlCargar);
    queueMicrotask(() => {
      setBuscarEnListas(null);
      onAbiertoAlCargar?.();
      if (!encontrado) {
        onToast(`${abrirAlCargar} no está guardado aquí. Empiézalo en «Nuevo pedido».`, { tone: 'warning', title: 'No encuentro el pedido' });
        return;
      }
      abrir(encontrado);
    });
  }, [abrirAlCargar, inicial, pendingLoading, historyLoading, pending, history, todos, onAbiertoAlCargar, onToast, abrir, abrirCodigo, buscarEnListas, piscinas]);

  const detailIsCurrent = detail?.orderCode === selectedCode;
  const selectedReview = detailIsCurrent ? detail.review : null;
  // Segunda consulta a CoordinaOT: la de las OF del pedido abierto (la de la bandeja solo
  // corre en la lista). Un pedido ya generado no necesita preguntar.
  const detailOfs = selectedReview ? (selectedReview.order.awnings || []).map((awning) => String(awning.of || '')) : [];
  const { status: detailCoordina } = useCoordinaStatus(detailOfs, Boolean(selectedReview && selectedReview.status !== TERMINADO_SIN_GENERAR));
  const detailLoading = Boolean(selectedCode && !detailIsCurrent);

  useEffect(() => {
    if (!selectedCode) return;
    let cancelled = false;
    fetchReviewDetails(selectedCode)
      .then((review) => {
        if (cancelled) return;
        setDetail({ orderCode: selectedCode, review });
      })
      .catch((error) => {
        if (cancelled) return;
        setDetail({ orderCode: selectedCode, review: null });
        onToast(error instanceof Error ? error.message : 'No se pudieron cargar los datos del pedido.', { tone: 'error' });
      });
    return () => { cancelled = true; };
  }, [selectedCode, refreshKey, onToast]);

  async function gestionarRegistro(accion: GestionRegistro, texto: string) {
    if (!selectedCode || working) return;
    setWorking(true);
    try {
      const review = await solicitarGestionRegistro<ReviewPackage>(`/api/reviews/${encodeURIComponent(selectedCode)}`, accion, currentUser, texto);
      if (accion === 'papelera') {
        setDetail(null);
        volverALista();
      } else {
        setDetail({ orderCode: selectedCode, review });
      }
      onChanged();
      onToast(mensajeGestionRegistro[accion], { tone: 'success' });
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'No se pudo actualizar el pedido.', { tone: 'error' });
    } finally {
      setWorking(false);
    }
  }

  async function openSelected() {
    if (!selectedCode) return;
    setWorking(true);
    try {
      const review = selectedReview || await fetchReviewDetails(selectedCode);
      await onOpen(review);
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'No se pudo abrir el pedido.', { tone: 'error' });
    } finally {
      setWorking(false);
    }
  }

  // El autor genera en el detalle el corte que falta o está viejo (Iván, 21/10/2026): se vuelve a guardar el
  // pedido tal cual, con el corte nuevo y su plano, sin pasar por «Corregir».
  async function guardarCorte(review: ReviewPackage, corteLona: EstadoCorte | null): Promise<void> {
    setWorking(true);
    try {
      const cuerpo = { order: review.order, corteLona, confirmOverwrite: true, decisionCorte: 'regenerar', savedBy: currentUser };
      const data = await guardarToldosEditable(cuerpo, onConfirm, () => abrirCorteToldos(review.orderCode, cuerpo));
      if (!data) return;
      onToast(`${review.orderCode}. Revísalo antes de seguir.`, { tone: 'success', title: 'Corte regenerado' });
      onChanged();
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'No se pudo guardar el corte.', { tone: 'error' });
    } finally {
      setWorking(false);
    }
  }

  async function reuseSelected() {
    if (!selectedCode) return;
    setWorking(true);
    try {
      const review = selectedReview || await fetchReviewDetails(selectedCode);
      await onReuse(review);
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'No se pudieron reutilizar los datos del pedido.', { tone: 'error' });
    } finally {
      setWorking(false);
    }
  }

  // «Seguir con el borrador»: se lee entero (la lista no trae el contenido) y lo abre App.
  const seguirBorrador = (resumen: ResumenBorrador) =>
    seguirBorradorDeLista({ numero: resumen.orderCode, notify: onToast, alFaltar: onChanged, abrir: onSeguirBorrador });

  // «Descartar borrador»: cualquiera puede, preguntando antes.
  async function descartar(resumen: ResumenBorrador) {
    const choice = await onConfirm({
      title: `¿Descartar el borrador de ${resumen.orderCode}?`,
      message: `Lo guardó ${controlLabel(resumen.savedBy)}. No se puede deshacer.`,
      confirmLabel: 'Descartar borrador',
      cancelLabel: 'Conservar borrador',
      tone: 'danger'
    });
    if (choice !== 'confirm') return;
    try {
      await descartarBorrador(resumen.orderCode);
      onToast(resumen.orderCode, { tone: 'success', title: 'Borrador descartado' });
      onChanged();
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'No se pudo descartar el borrador.', { tone: 'error' });
    }
  }

  async function generateSelected(destinoEntrega?: DestinoEntrega) {
    if (!selectedReview || !generateState(selectedReview, currentUser, detailCoordina).allowed) return;
    const targetCode = selectedReview.orderCode;
    const initialChoice = destinoEntrega ? 'confirm' : await onConfirm({
      title: `¿Generar los archivos de ${targetCode}?`,
      message: 'Se guardan el PDF en Planteamientos y una reserva de material en RPS por cada OF.',
      details: [`${selectedReview.entregaActual ? codigoEntrega(selectedReview) : `${targetCode}-1`}.pdf`, ...ofsEntrega(selectedReview).map((of: string) => `${of}.xls`)],
      confirmLabel: 'Sí, generar archivos',
      cancelLabel: 'Ahora no',
      tone: 'warning'
    });
    if (initialChoice !== 'confirm') return;

    setGenerating(true);
    let includeNonAcrylicFabrics: boolean | null = null;
    let confirmOverwrite = destinoEntrega?.modo === 'sustituir';
    let aceptarHuellaCorte: string | undefined;
    let aceptarCorteNoRegenerado: string | undefined;
    try {
      while (true) {
        const { response, data } = await conTarea('Generando los archivos', targetCode, () => solicitarGeneracion(`/api/reviews/${encodeURIComponent(targetCode)}/generate-files`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            destinoEntrega, confirmarEntrega: Boolean(destinoEntrega),
            includeNonAcrylicFabrics,
            confirmOverwrite,
            aceptarHuellaCorte,
            aceptarCorteNoRegenerado,
            savedBy: currentUser
          })
        }, async (response) => ({ response, data: await response.json() }),
        () => onToast(AVISO_REINTENTO, { tone: 'info' })));

        if (response.status === 409 && data.needsPrepararEntrega) {
          const preparado = await guardarToldosEditable({ ...{ order: selectedReview.order, corteLona: selectedReview.corteLona }, destinoEntrega, confirmarEntrega: true, confirmarEntradaEntrega: true, savedBy: currentUser, confirmOverwrite: true, confirmPlanoOverwrite: true, decisionCorte: 'regenerar' }, onConfirm, async () => {}, '/api/reviews');
          if (!preparado) return;
          continue;
        }
        if (response.status === 409 && data.corteNoRegenerado) {
          const permiso = await decidirCortePendiente(data, onConfirm, { ruta: '/api/reviews',
            cuerpo: { order: selectedReview.order, corteLona: selectedReview.corteLona }, usuario: currentUser }, onChanged);
          if (permiso === null) return;
          aceptarCorteNoRegenerado = permiso || undefined;
          continue;
        }

        if (response.status === 409 && data.cambioCorte) {
          if (!await preguntarCambioCorte(onConfirm, () => abrirCorteToldos(targetCode), data.avisos)) return;
          aceptarHuellaCorte = data.huella;
          continue;
        }

        if (response.status === 409 && data.needsFabricConfirmation) {
          const fabrics = (data.fabrics || []).map((fabric: { code: string; description: string; ofs?: string[] }) =>
            `${fabric.code} · ${fabric.description}${fabric.ofs?.length ? ` (OF ${fabric.ofs.join(', ')})` : ''}`
          );
          const choice = await onConfirm({
            title: fabrics.length > 1 ? '¿Reservar también estas telas?' : '¿Reservar también esta tela?',
            message: fabrics.length > 1 ? 'No son acrílicas.' : 'No es acrílica.',
            details: fabrics,
            confirmLabel: 'Sí, reservar',
            cancelLabel: 'No reservar',
            tone: 'warning'
          });
          if (choice === 'dismiss') return;
          includeNonAcrylicFabrics = choice === 'confirm';
          continue;
        }

        if (response.status === 409 && data.needsConfirmation) {
          const choice = await onConfirm({
            title: '¿Sustituir estos archivos?',
            message: 'Ya están en su carpeta.',
            details: data.existing,
            confirmLabel: 'Sí, sustituir',
            cancelLabel: 'Conservar los actuales',
            tone: 'danger'
          });
          if (choice !== 'confirm') return;
          confirmOverwrite = true;
          continue;
        }

        if (!response.ok) throw new Error(data.error || 'No se pudieron generar los archivos.');
        setSelectedCode('');
        setDetail(null);
        // Se releen pendientes (App), historial y contador: el pedido pasa al Historial.
        onChanged();
        if (data.unchanged) {
          // Otro puesto lo generó mientras estaba abierto: no se ha escrito nada nuevo.
          onToast('Este pedido ya estaba generado.', { tone: 'info', title: 'Sin cambios' });
          return;
        }
        const rpsCount = (data.saved || []).filter((file: { type: string }) => file.type === 'rps').length;
        onToast(`${codigoEntrega(selectedReview)}.pdf${rpsCount ? ` y ${rpsCount} ${rpsCount === 1 ? 'reserva' : 'reservas'} de RPS` : ''}.`, {
          tone: 'success',
          title: 'Archivos generados'
        });
        for (const aviso of (data.avisos as string[] | undefined) ?? []) onToast(aviso, { tone: 'warning' });
        return;
      }
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'No se pudieron generar los archivos.', { tone: 'error' });
    } finally {
      setGenerating(false);
    }
  }

  return (
    <section className="reviews-layout" ref={contenidoFluido}>
      {selectedBolsas
        ? (
          <PedidoBolsasDetalle
            pedidoInicial={bolsasLeido}
            orderCode={selectedBolsas}
            refreshKey={refreshKey}
            currentUser={currentUser}
            onBack={volverALista}
            onCorregir={pedido => onEditBolsas?.(pedido)}
            onReutilizar={pedido => onReuseBolsas?.(pedido)}
            onChanged={onChanged}
            onToast={onToast}
            onConfirm={onConfirm}
          />
        )
        : selectedPiscinas
        ? (
          <PedidoPiscinasDetalle
            pedidoInicial={piscinasLeido}
            orderCode={selectedPiscinas}
            refreshKey={refreshKey}
            currentUser={currentUser}
            onBack={volverALista}
            onCorregir={pedido => onEditPiscinas?.(pedido)}
            onReutilizar={pedido => onReusePiscinas?.(pedido)}
            onChanged={onChanged}
            onToast={onToast}
            onConfirm={onConfirm}
          />
        )
        : selectedPuertas
        ? (
          <PedidoPuertasDetalle
            pedidoInicial={puertasLeido}
            orderCode={selectedPuertas}
            refreshKey={refreshKey}
            currentUser={currentUser}
            onBack={volverALista}
            onCorregir={onEditPuertas}
            onReutilizar={onReusePuertas}
            onChanged={onChanged}
            onToast={onToast}
            onConfirm={onConfirm}
          />
        )
        : selectedRemolques
        ? (
          <PedidoRemolquesDetalle
            pedidoInicial={remolquesLeido}
            orderCode={selectedRemolques}
            refreshKey={refreshKey}
            currentUser={currentUser}
            elementoInicial={elementoRemolques}
            textoVolver={buscadorAbierto ? '← Buscar remolques' : undefined}
            onBack={() => { volverALista(); setElementoRemolques(undefined); }}
            onProduccionTerminada={() => { setBuscadorAbierto(false); setElementoRemolques(undefined); volverALista(); }}
            onCorregir={onEditRemolques}
            onReutilizar={onReuseRemolques}
            onChanged={onChanged}
            onToast={onToast}
            onConfirm={onConfirm}
          />
        )
        : buscadorAbierto
        ? (
          <BuscadorRemolques
            estado={estadoBuscador}
            onEstado={setEstadoBuscador}
            onVolver={() => setBuscadorAbierto(false)}
            onAbrir={(orderCode, version) => { setElementoRemolques(version); void abrirCodigo(orderCode,'remolques'); }}
            onToast={onToast}
          />
        )
        : selectedCode === ''
        ? null
        : (
          <ReviewOrderDetail
            review={selectedReview}
            parameters={parameters}
            loading={detailLoading}
            currentUser={currentUser}
            coordinaStatus={detailCoordina}
            disabled={working || generating}
            generating={generating}
            onBack={volverALista}
            onEdit={() => void openSelected()}
            onReuse={() => void reuseSelected()}
            onGenerate={d => void generateSelected(d)}
            onGestion={(accion, texto) => void gestionarRegistro(accion, texto)}
            notify={onToast}
            onConfirm={onConfirm}
            onGuardarCorte={(estado) => selectedReview ? guardarCorte(selectedReview, estado) : undefined}
            onChanged={onChanged}
          />
        )}
      <div hidden={Boolean(selectedCode||selectedRemolques||selectedPuertas||selectedPiscinas||selectedBolsas||buscadorAbierto)}>
        <OrdersInbox modo={modo} onIrHistorial={onIrHistorial} puertas={puertas} piscinas={piscinas} pending={pending} history={history} currentUser={currentUser}
          pendingLoading={pendingLoading} historyLoading={historyLoading} year={year}
          onYear={value=>{setHistoryLoading(true);setYear(value);}} onOpen={abrir} coordinaStatus={coordinaStatus}
          borradores={borradores} onSeguirBorrador={borrador=>void seguirBorrador(borrador)}
          onDescartarBorrador={borrador=>void descartar(borrador)} onBuscarRemolques={()=>setBuscadorAbierto(true)}/>
      </div>
    </section>
  );
}

async function fetchReviewDetails(orderCode: string) {
  const reviewResponse = await fetch(`/api/reviews/${encodeURIComponent(orderCode)}`);
  const reviewData = await reviewResponse.json();
  if (!reviewResponse.ok) throw new Error(reviewData.error || 'No se pudo abrir el pedido.');
  return reviewData as ReviewPackage;
}

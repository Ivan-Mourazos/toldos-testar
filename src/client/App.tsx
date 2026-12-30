import { conTarea } from './tareas';
import { CorteMaquinaContexto } from './components/CorteMaquina';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { debePreguntarAlCorregir } from './correccionPedido';
import { useContenidoFluido } from './hooks/useContenidoFluido';
import {
  Eye,
  FolderOpen,
  Save,
  UserRound,
  X, Undo2, Moon, Sun, ArrowLeft, History } from 'lucide-react';
// Letra de CoordinaOT (Geist y Geist Mono) servida desde el proyecto; Didact Gothic es la
// sustituta de Century Gothic para «ACOPLA» en la cabecera (ver coordina/piezas.css).
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import '@fontsource/didact-gothic/latin-400.css';
// Todos los estilos entran por estilos.css: lo de siempre va en `@layer legacy` y la capa
// de CoordinaOT (coordina/) sin capa, así que esta gana siempre (ver coordina/README.md).
import './estilos.css';
import type { ActiveTab, Catalog, DraftState, OrderAutofill, ReviewPackage, WorkflowReadiness, WorkflowSettings } from './types';
import { formularioDeOtroDia, leerUltimoCambio, useDraft } from './hooks/useDraft';
import { useCalculation } from './hooks/useCalculation';
import { TabButton } from './components/TabButton';
import { OrderActions } from './components/OrderActions';
import { OrderSearch } from './components/OrderSearch';
import { PedidosSinTerminar } from './components/PedidosSinTerminar';
import type { PedidoSinTerminar } from './pedidosSinTerminar';
import type { ControlPedido } from './seguimientoPedido';
import { CargandoPedido } from './components/CargandoPedido';
import { normalizarNumeroPedidoRps } from '../remolques/rps/numero-pedido.ts';
import type { PedidoRps } from '../remolques/rps/types.ts';
import { avisoSinCalculo, incompleteAwningLines } from './incompleteAwnings';
import { PdfPreviewViewer } from './components/PdfPreviewViewer';
import { controlLabel } from './components/controlLabels';
import { OrderView } from './views/OrderView';
import { CmtView } from './views/CmtView';
import { EstadoModelosView } from './estadoModelos/EstadoModelosView';
import { EstadoModelosContexto, useEstadoModelos } from './estadoModelos/useEstadoModelos';
import { CorteLona, toldosConCorte } from './components/CorteLona';
import { CadPaginas } from './components/CadPaginas';
import { pedidoValido, useFlujoCorteDwg } from './flujoCorteDwg';
import { MenuOpcionesPedido } from './components/MenuOpcionesPedido';
import { transicionPedido } from './transicionPedido';
import { AVISO_SIN_CAMBIOS, abrirCorteToldos, guardarToldosEditable } from './toldosEditable';
import { autoriaToldos, avisoAprobacionToldos } from '../toldosEditable.js';
import { useCoordinaStatus } from './hooks/useCoordinaStatus';
import './coordina/flujo-editable.css';
import { ParametersView, type VistaRemolques } from './views/ParametersView';
import { useParameters, type SaveDraftResult } from './hooks/useParameters';
import { ParametersSaveBar } from './components/ParametersSaveBar';
import { ParametersHistory } from './components/ParametersHistory';
import { formOptions } from '../domain/modelBehavior.js';
import { ReviewsView } from './views/ReviewsView';
import { SettingsView } from './views/SettingsView';
import { NotificationCenter, useNotifications } from './components/NotificationCenter';
import { todayIso } from './constants';
import { readCurrentUser, saveCurrentUser } from './currentUser';
import { MENSAJE_PEDIDO_RECIBIDO, destinoDeEnlace, origenDeCoordina, pedidoDeEnlace, pedidoDeMensaje, revisionDeEnlace, sinPedidoEnEnlace, type PedidoDeCoordina, herramientaDeEnlace } from './enlacePedido';
import { WhoAreYouDialog } from './components/WhoAreYouDialog';
import { EstadoBotContexto, SemaforoBot, useEstadoBot } from './components/SemaforoBot';
import { BuscadorCabecera } from './components/BuscadorCabecera';
import { personaDe, tintaSobre } from './personas';
import { usePendingReviews } from './hooks/usePendingReviews';
import { buscarBorradorAlObtener, contenidoBorradorToldos, guardarBorradorPreguntando, listarBorradores, seguirBorradorDeLista } from './borradores';
import type { PedidoRemolques } from '../remolques/flujo/tipos.ts';
import type { Borrador, BorradorRemolques, ResumenBorrador } from '../borradores/tipos.ts';
import type { ModoCarga } from './remolques/guardarPedido';
import type { PedidoPuertasGuardado } from '../puertas/flujo/tipos.ts';
import type { PedidoBolsasGuardado } from '../bolsas/flujo/tipos.ts';
import type { PedidoPiscinasGuardado } from '../piscinas/flujo/tipos.ts';
import { mirarFueraDeToldos, type ModoCargaPuertas, type PuertasRps } from './puertas/guardarPuertas';
import { RemolquesView, type ControlRemolques } from './remolques/RemolquesView';
import { PuertasView } from './puertas/PuertasView';
import { BolsasView, type PedidoRpsBolsas } from './bolsas/BolsasView';
import { PiscinasView, type ModoCargaPiscinas, type PiscinasRps } from './piscinas/PiscinasView';
import { esPedidoMixto, productoDeElementos } from '../puertas/producto.ts';
import { RemolquesParametersView } from './remolques/RemolquesParametersView';
import { useRemolquesParameters } from './remolques/useRemolquesParameters';
import { ClientesRemolquesView } from './remolques/ClientesRemolquesView';
import { useFichasClientes } from './remolques/useFichasClientes';
import { SelectorProducto, guardarProducto, leerProducto, type Producto, type ResumenPedido } from './remolques/SelectorProducto';
import { InicioProductos } from './components/InicioProductos';
import type { ModeloInicio } from './modelosInicio';

export default function App() {
  const draft = useDraft();
  // Un pedido de otro día en el formulario al abrir la web (Iván, 22/10/2026: «entro, le doy a toldo y ya me salen
  // datos» que no eran suyos): se pregunta si seguir con él. El aviso se va al cargar otro pedido o al contestar.
  const [formularioAntiguo, setFormularioAntiguo] = useState(() => {
    const ultimo = leerUltimoCambio();
    return formularioDeOtroDia(draft, ultimo, todayIso()) ? { orderCode: draft.orderCode, customer: draft.customer, ultimo } : null;
  });
  const ruleSettings = useParameters();
  const remolquesSettings = useRemolquesParameters();
  const fichasClientes = useFichasClientes();
  // Parámetros › Remolques: la hoja general o la de clientes (fase 3); null = la de un modelo de toldo.
  const [remolquesVista, setRemolquesVista] = useState<VistaRemolques | null>(null);
  const showRemolquesParameters = remolquesVista !== null;
  // Las fichas de cliente se guardan cada una con su botón: la barra común es solo de los parámetros.
  const enFichasClientes = remolquesVista === 'clientes';
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogoFallido, setCatalogoFallido] = useState(false);
  // Puertas en pausa en el servidor (ENABLE_PUERTAS, 22/10/2026): sin pestaña, sin buscarlas en RPS ni en Pedidos.
  const puertasActivas = catalog?.features.puertasEnabled === true;
  // Piscinas en pausa en el servidor (ENABLE_PISCINAS): sin tarjeta, sin filtro ni peticiones a /api/piscinas.
  const piscinasActivas = catalog?.features.piscinasEnabled === true;
  // Con `?revisar=` (CoordinaOT, pedido ya mandado a revisión) se entra directamente en Pedidos,
  // y la bandeja abre ese pedido en cuanto lo tiene (ver `abrirAlCargar` en ReviewsView).
  const [revisarAlCargar, setRevisarAlCargar] = useState<string | { orderCode: string; producto?: string; datos?: unknown } | null>(() => revisionDeEnlace(window.location.search));
  // El pedido de CoordinaOT que se está cargando, para el aviso «Cargando…» (Iván, 10/11/2026: parecía trabado).
  const [cargandoCoordina, setCargandoCoordina] = useState<string | null>(() => revisionDeEnlace(window.location.search));
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => (revisarAlCargar ? 'reviews' : herramientaDeEnlace(window.location.search) ?? 'order'));
  // Estado de los modelos: se lee al ver el selector o la página; desde la marca de un modelo se abre en ese.
  const estadoModelos = useEstadoModelos(activeTab === 'order' || activeTab === 'modelos');
  const [modeloEstado, setModeloEstado] = useState(() => new URLSearchParams(window.location.search).get('modelo') ?? '');
  // Toldos o Remolques en Nuevo pedido (diseño 30/09/2026, fase 2a). Remolques se monta la primera
  // vez que se elige y se queda montado (oculto) para no perder el pedido a medias al cambiar
  // de producto o de pestaña; los toldos ya viven en `draft`, que es de esta pantalla.
  const [producto, setProducto] = useState<Producto>(() => leerProducto());
  const [remolquesMontado, setRemolquesMontado] = useState(producto === 'remolques');
  const [puertasMontado, setPuertasMontado] = useState(producto === 'puertas');
  const [systemDockMontado, setSystemDockMontado] = useState(producto === 'systemdock');
  const [cortinasMontado, setCortinasMontado] = useState(producto === 'cortinas');
  const [piscinasMontado, setPiscinasMontado] = useState(producto === 'piscinas');
  const [bolsasMontado, setBolsasMontado] = useState(producto === 'bolsas');
  const [resumenSystemDock, setResumenSystemDock] = useState<ResumenPedido>({ numero: '', elementos: 0 });
  const [resumenCortinas, setResumenCortinas] = useState<ResumenPedido>({ numero: '', elementos: 0 });
  const [resumenPiscinas, setResumenPiscinas] = useState<ResumenPedido>({ numero: '', elementos: 0 });
  const [resumenBolsas, setResumenBolsas] = useState<ResumenPedido>({ numero: '', elementos: 0 });
  const [modeloInicio, setModeloInicio] = useState<{ id:number; valor:ModeloInicio }|null>(null);
  const [resumenPuertas, setResumenPuertas] = useState<ResumenPedido>({ numero: '', elementos: 0 });
  const [resumenRemolques, setResumenRemolques] = useState<ResumenPedido>({ numero: '', elementos: 0 });
  const [accionesPedido, setAccionesPedido] = useState<HTMLDivElement | null>(null);
  // Si la web se abre con un pedido en la dirección, el buscador ya lo trae escrito (ver el
  // efecto de `pedidoDeEnlace` más abajo, que es quien lo busca).
  const [numeroBusqueda, setNumeroBusqueda] = useState<string | null>(() => pedidoDeEnlace(window.location.search));
  const [entradaEmbudos, setEntradaEmbudos] = useState(false);
  const soloEmbudos = draft.awnings.length > 0 && draft.awnings.every(a => a.model === 'EMBUDO');
  const [editorPedidoAbierto, setEditorPedidoAbierto] = useState(false);
  const identificadorSolicitud = useRef(0);
  // Cada pantalla de pedido deja aquí cómo mirarla y limpiarla desde fuera; los toldos, que viven en `draft`, también.
  const controlRemolques = useRef<ControlRemolques | null>(null);
  const controlPuertas = useRef<ControlPedido | null>(null);
  const controlCortinas = useRef<ControlPedido | null>(null);
  const controlSystemDock = useRef<ControlPedido | null>(null);
  const controlPiscinas = useRef<ControlPedido | null>(null);
  const controlBolsas = useRef<ControlPedido | null>(null);
  const controlToldos = useRef<ControlPedido | null>(null);
  function controlDe(cual: Producto): ControlPedido | null {
    return { toldos: controlToldos, remolques: controlRemolques, puertas: controlPuertas, cortinas: controlCortinas,
      systemdock: controlSystemDock, piscinas: controlPiscinas, bolsas: controlBolsas }[cual].current;
  }
  function chooseProducto(next: Producto) {
    setEntradaEmbudos(false);
    setEditorPedidoAbierto(true);
    setNumeroBusqueda(null);
    setProducto(next);
    guardarProducto(next);
    if (next === 'remolques') setRemolquesMontado(true);
    if (next === 'puertas') setPuertasMontado(true);
    if (next === 'cortinas') setCortinasMontado(true);
    if (next === 'systemdock') setSystemDockMontado(true);
    if (next === 'piscinas') setPiscinasMontado(true);
    if (next === 'bolsas') setBolsasMontado(true);
  }
  async function empezarModelo(valor: ModeloInicio) {
    if(valor.producto==='toldos') {
      if((draft.orderCode||draft.customer||draft.fabric||draft.notes||draft.awnings.length) && !draft.sinTocar() && await askForConfirmation({
        title:'¿Empezar otro pedido?', message:'Se perderá el que tienes a medias.',
        confirmLabel:'Empezar pedido',cancelLabel:'Conservar formulario',tone:'warning',
      })!=='confirm') return;
      draft.resetDraft();
      draft.addAwning(valor.workType,valor.modelo);
      draft.alCargar();
      ruleSettings.restoreParameters();
      setCorrigiendo(null);setAutofill(null);setReturnNote(null);setFormularioAntiguo(null);
    } else setModeloInicio({id:++identificadorSolicitud.current,valor});
    chooseProducto(valor.producto);
    setEntradaEmbudos(valor.producto === 'toldos' && valor.modelo === 'EMBUDO');
  }
  const [working, setWorking] = useState<'review' | 'preview' | 'draft' | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewTab, setPreviewTab] = useState<'datos' | 'cad'>('datos');
  const previewButtonRef = useRef<HTMLButtonElement>(null);
  const previewDialogRef = useRef<HTMLDivElement>(null);
  const [workflowSettings, setWorkflowSettings] = useState<WorkflowSettings | null>(null);
  const [workflowReadiness, setWorkflowReadiness] = useState<WorkflowReadiness | null>(null);
  const [reviewRefresh, setReviewRefresh] = useState(0);
  const [autofillLoading, setAutofillLoading] = useState(false);
  // Contador de «Obtener datos»: abrir un borrador o guardar uno sube el número y la respuesta de RPS
  // que llegue después (de una petición anterior) se ignora, para que no pise el formulario.
  const autofillSeq = useRef(0);
  // Número del pedido en pantalla, para comprobar tras un await que sigue siendo el mismo.
  const orderCodeRef = useRef('');
  // Número del pedido ya guardado que se está corrigiendo (Pedidos › Corregir); null si no hay.
  const [corrigiendo, setCorrigiendo] = useState<string | null>(null);
  const [autofill, setAutofill] = useState<OrderAutofill | null>(null);
  const [pedidoSolicitado, setPedidoSolicitado] = useState<{ numero: string; id: number; pedidoRps?: PedidoRps } | null>(null);
  // Un pedido de remolques guardado que Pedidos manda abrir en Remolques («Corregir» o
  // «Reutilizar datos», fase 5); `id` distingue una petición de la siguiente.
  const [pedidoGuardadoSolicitado, setPedidoGuardadoSolicitado] = useState<{ id: number; pedido: PedidoRemolques; modo: ModoCarga } | null>(null);
  const [pedidoPuertasSolicitado, setPedidoPuertasSolicitado] = useState<{ id: number; pedido: PedidoPuertasGuardado; modo: ModoCargaPuertas } | null>(null);
  const [pedidoPuertasRps, setPedidoPuertasRps] = useState<{ id: number; numero: string; rps: PuertasRps } | null>(null);
  const [pedidoPiscinasSolicitado, setPedidoPiscinasSolicitado] = useState<{ id: number; pedido: PedidoPiscinasGuardado; modo: ModoCargaPiscinas } | null>(null);
  const [pedidoPiscinasRps, setPedidoPiscinasRps] = useState<{ id: number; numero: string; rps: PiscinasRps } | null>(null);
  const [pedidoBolsasSolicitado, setPedidoBolsasSolicitado] = useState<{ id: number; pedido: PedidoBolsasGuardado; modo: ModoCargaPiscinas } | null>(null);
  const [pedidoBolsasRps, setPedidoBolsasRps] = useState<{ id: number; numero: string; rps: PedidoRpsBolsas } | null>(null);
  // Un borrador de remolques que se manda abrir en Remolques (Pedidos o «Obtener datos» de Toldos);
  // la pantalla de remolques pregunta si tiene datos (`preguntar`).
  const [borradorRemolquesSolicitado, setBorradorRemolquesSolicitado] = useState<{ id: number; borrador: BorradorRemolques; preguntar: boolean } | null>(null);
  // «Limpiar» de Remolques: cada pulsación sube el contador y la pantalla de remolques, que es
  // quien tiene el pedido, pregunta y limpia.
  const [limpiarRemolques, setLimpiarRemolques] = useState(0);
  // Nota del revisor al devolver un pedido: se ve en Pedido mientras se corrige.
  const [returnNote, setReturnNote] = useState<{ by: string; at: string; note: string } | null>(null);
  // OF del pedido según RPS, junto al pedido al que pertenecen. Solo valen si ese
  // pedido es el que está en pantalla: así una revisión abierta o un formulario
  // vaciado no se comparan con las OF del pedido anterior. null = no se conocen y
  // no se avisa de nada.
  const [orderOfs, setOrderOfs] = useState<{ orderCode: string; ofs: string[] } | null>(null);
  // Quién usa este navegador (diseño 24/09/2026, apartado 2): pone el autor/revisor
  // del pedido al guardar sin preguntarlo.
  const [currentUser, setCurrentUser] = useState(() => readCurrentUser());
  // Círculo del chip de usuario: iniciales y color de la persona, como en CoordinaOT.
  const currentAvatar = personaDe(currentUser);
  const [choosingUser, setChoosingUser] = useState(false);
  // Modo oscuro (Iván, 28/09/2026): se recuerda en este navegador.
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try { return window.localStorage.getItem('toldos-tema') === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    // La barra del navegador, del --bg de CoordinaOT de cada modo (como la cabecera).
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#1a1b1f' : '#d6dbe2');
    try { window.localStorage.setItem('toldos-tema', theme); } catch { /* sin almacenamiento: dura hasta recargar */ }
  }, [theme]);
  function chooseUser(name: string) { saveCurrentUser(name); setCurrentUser(name); setChoosingUser(false); }
  const { toasts, dialog, notify, askForConfirmation, dismissToast, resolveDialog } = useNotifications();
  // Pendientes de generar (año actual y anterior): alimentan la bandeja y el contador
  // «Pedidos · N» desde que carga la página, y se releen al guardar o generar.
  const pendingReviews = usePendingReviews(reviewRefresh, notify, catalog || catalogoFallido ? piscinasActivas : null);
  const estadoDelBot = useEstadoBot();
  const pendingCount = pendingReviews.reviews.length;
  const [borradoresBuscador, setBorradoresBuscador] = useState<ResumenBorrador[]>([]);

  const { calculation, calculationState, calculationError, recalcular } = useCalculation({
    activeTab,
    orderCode: draft.orderCode,
    customer: draft.customer,
    orderDate: draft.orderDate,
    technician: draft.technician,
    reviewer: draft.reviewer,
    fabric: draft.fabric,
    sameFabric: draft.sameFabric,
    remate: draft.remate,
    remateColor: draft.remateColor,
    structureColor: draft.structureColor,
    rotTela: draft.rotTela,
    rotBamba: draft.rotBamba,
    awnings: draft.awnings,
    parameters: ruleSettings.parameters
  });

  // La búsqueda de un pedido espera al catálogo, que dice si hay puertas: abierta la web con el pedido en
  // la dirección («Plantear» de CoordinaOT), la primera búsqueda salía antes y abría las puertas enrollables
  // en Toldos, como «Enrollable» (Iván, 27/10/2026).
  const catalogoCargado = useRef<Promise<Catalog | null> | null>(null);
  useEffect(() => {
    catalogoCargado.current = fetch('/api/catalog')
      .then((response) => {
        if (!response.ok) throw new Error('Catálogo no disponible');
        return response.json();
      })
      .then((datos: Catalog) => {
        setCatalog(datos);
        // Si este navegador se quedó en Puertas o Piscinas y están en pausa, vuelve a Toldos.
        const guardado = leerProducto();
        if ((!datos.features?.puertasEnabled && ['puertas', 'systemdock', 'cortinas'].includes(guardado))
          || (!datos.features?.piscinasEnabled && guardado === 'piscinas')) {
          setProducto('toldos');
          guardarProducto('toldos');
        }
        return datos;
      })
      .catch(() => {
        notify('No se pudo cargar el catálogo.', { tone: 'error' });
        setCatalogoFallido(true);
        return null;
      });
  }, [notify]);

  useEffect(() => {
    fetch('/api/workflow/settings')
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        return data;
      })
      .then((data) => {
        setWorkflowSettings(data.settings);
        setWorkflowReadiness(data.readiness);
      })
      .catch(() => notify('No se pudo cargar la configuración de carpetas.', { tone: 'error' }));
  }, [notify]);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    if (!previewUrl) return;
    const focusFrame = requestAnimationFrame(() => previewDialogRef.current?.querySelector<HTMLElement>('.pdf-carousel')?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setPreviewUrl('');
      requestAnimationFrame(() => previewButtonRef.current?.focus());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(focusFrame);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [previewUrl]);

  async function trailerPedidoOf(orderCode: string): Promise<PedidoRps | null> {
    try {
      const response = await fetch(`/api/remolques/rps-pedido?numero=${encodeURIComponent(orderCode)}`);
      if (!response.ok) return null;
      const data = await response.json() as { pedido: PedidoRps | null };
      return data.pedido;
    } catch {
      return null;
    }
  }

  async function puertasPedidoOf(orderCode: string): Promise<PuertasRps | null> {
    try {
      const response = await fetch(`/api/puertas/rps-pedido?numero=${encodeURIComponent(orderCode)}`);
      if (!response.ok) return null;
      return (await response.json() as { pedido: PuertasRps | null }).pedido;
    } catch {
      return null;
    }
  }

  async function piscinasPedidoOf(orderCode: string): Promise<PiscinasRps | null> {
    try {
      const response = await fetch(`/api/piscinas/rps-pedido?numero=${encodeURIComponent(orderCode)}`);
      if (!response.ok) return null;
      return (await response.json() as { pedido: PiscinasRps | null }).pedido;
    } catch {
      return null;
    }
  }

  async function bolsasPedidoOf(orderCode: string): Promise<PedidoRpsBolsas | null> {
    try {
      const response = await fetch(`/api/bolsas/rps-pedido?numero=${encodeURIComponent(orderCode)}`);
      if (!response.ok) return null;
      return (await response.json() as { pedido: PedidoRpsBolsas | null }).pedido;
    } catch {
      return null;
    }
  }

  function openInTrailers(numero: string, pedidoRps: PedidoRps) {
    chooseProducto('remolques');
    setPedidoSolicitado({ numero, id: ++identificadorSolicitud.current, pedidoRps });
  }

  // Tras «Guardar», el pedido se abre como si se entrara de nuevo: su ficha con «Editar», sin el formulario
  // (Iván, 26/11/2026: «cuando guardas desaparezca el botón de guardar y aparezca la vista como si entrara de nuevo»).
  // El formulario sigue en pantalla hasta tener el pedido; luego, de una vez y con la transición de lista y ficha,
  // se vacía el formulario y sale la ficha ya rellena (sin pasar por la lista).
  async function verPedidoGuardado(orderCode: string, productoPedido: string, limpiar: () => void, datos?: unknown) {
    let leido = datos;
    if (!leido) {
      const ruta = productoPedido === 'remolques' ? 'remolques/pedidos' : productoPedido === 'toldos' ? 'reviews' : productoPedido === 'piscinas' || productoPedido === 'bolsas' ? `${productoPedido}/pedidos` : 'puertas/pedidos';
      try {
        const respuesta = await fetch(`/api/${ruta}/${encodeURIComponent(orderCode)}`, { cache: 'no-store' });
        if (respuesta.ok) leido = await respuesta.json();
      } catch { /* sin datos: Pedidos lo lee al abrir */ }
    }
    await transicionPedido(() => {
      limpiar();
      setReviewRefresh((value) => value + 1);
      setRevisarAlCargar({ orderCode, producto: productoPedido, datos: leido });
      setActiveTab('reviews');
    });
  }

  // La pregunta de si sustituir lo que haya en Remolques la hace la propia pantalla, que es quien lo sabe.
  function abrirPedidoRemolques(pedido: PedidoRemolques, modo: ModoCarga) {
    chooseProducto('remolques');
    setActiveTab('order');
    setPedidoGuardadoSolicitado({ id: ++identificadorSolicitud.current, pedido, modo });
  }

  function abrirPedidoPuertas(pedido: PedidoPuertasGuardado, modo: ModoCargaPuertas) {
    chooseProducto(productoDeElementos(pedido.elementos));
    setActiveTab('order');
    setPedidoPuertasSolicitado({ id: ++identificadorSolicitud.current, pedido, modo });
  }

  function abrirPedidoPiscinas(pedido: PedidoPiscinasGuardado, modo: ModoCargaPiscinas) {
    chooseProducto('piscinas');
    setActiveTab('order');
    setPedidoPiscinasSolicitado({ id: ++identificadorSolicitud.current, pedido, modo });
  }

  function abrirPedidoBolsas(pedido: PedidoBolsasGuardado, modo: ModoCargaPiscinas) {
    chooseProducto('bolsas');
    setActiveTab('order');
    setPedidoBolsasSolicitado({ id: ++identificadorSolicitud.current, pedido, modo });
  }

  // Abrir un borrador del servidor (diseño 01/10/2026): «Seguir con el borrador» de Pedidos o «Abrir
  // borrador» al obtener un pedido. Los de remolques los abre su pantalla; los de toldos, el formulario,
  // con los parámetros actuales (un borrador es siempre de un pedido nuevo).
  async function abrirBorrador(borrador: Borrador, { preguntar = true }: { preguntar?: boolean } = {}) {
    if (borrador.kind === 'remolques') {
      chooseProducto('remolques');
      setActiveTab('order');
      setBorradorRemolquesSolicitado({ id: ++identificadorSolicitud.current, borrador, preguntar });
      return;
    }
    const hasDraftData = Boolean(
      draft.orderCode || draft.customer || draft.fabric || draft.notes
      || draft.awnings.some((awning) => awning.model || awning.of || awning.width || awning.projection)
    );
    if (preguntar && hasDraftData && !draft.sinTocar()) {
      const choice = await askForConfirmation({
        title: `¿Seguir con el borrador de ${borrador.orderCode}?`,
        message: 'Se perderá lo que tienes ahora en Nuevo pedido.',
        confirmLabel: 'Seguir con el borrador',
        cancelLabel: 'Conservar formulario',
        tone: 'warning'
      });
      if (choice !== 'confirm') return;
    }
    autofillSeq.current += 1;
    setAutofillLoading(false);
    draft.loadOrder(borrador.contenido.order as unknown as DraftState, { borrador: true });
    setAutofill(null);
    setReturnNote(null);
    setCorrigiendo(null);
    ruleSettings.restoreParameters();
    chooseProducto('toldos');
    setActiveTab('order');
    notify('Cuando esté listo, pulsa «Guardar».', { tone: 'info', title: `Borrador de ${borrador.orderCode} abierto` });
  }

  // Un borrador abierto desde Pedidos solo para mirarlo no se queda en Nuevo pedido al irse a otra pestaña: si nadie lo
  // ha tocado, se vacía el formulario y el borrador sigue en Pedidos (Iván, 26/10/2026).
  function irAPestana(tab: ActiveTab) {
    if (tab !== 'order' && draft.borradorSinTocar()) {
      draft.resetDraft();
      setAutofill(null);
    }
    setActiveTab(tab);
  }

  const buscandoBorrador = useRef(false);
  async function autofillOrder(numero = draft.orderCode) {
    const orderCode = numero.trim();
    if (!orderCode) {
      notify('Indica primero el número de pedido.', { tone: 'warning' });
      return;
    }
    // Un doble clic no abre dos preguntas ni lanza dos consultas.
    if (buscandoBorrador.current || autofillLoading) return;
    buscandoBorrador.current = true;
    const seq = ++autofillSeq.current;
    setAutofillLoading(true);
    try {
      // Si este número tiene borrador (diseño 01/10/2026), se pregunta antes de ir a RPS.
      const conBorrador = await buscarBorradorAlObtener(orderCode, producto === 'remolques' ? 'remolques' : 'toldos', askForConfirmation);
      if (seq !== autofillSeq.current) return;
      if (conBorrador.accion === 'cancelar') return;
      if (conBorrador.accion === 'abrir') {
        // Aquí mismo sin volver a preguntar salvo que el formulario tenga datos; si es de remolques,
        // su pantalla pregunta si tiene datos.
        const formularioConDatos = Boolean(draft.customer || draft.fabric || draft.notes || draft.awnings.length > 0);
        await abrirBorrador(conBorrador.borrador, { preguntar: conBorrador.borrador.kind !== 'toldos' || formularioConDatos });
        return;
      }
      const leerRps = () => fetch(`/api/orders/${encodeURIComponent(orderCode)}/autofill`);
      // Al venir de CoordinaOT ya se ve «Cargando el pedido…»: no se enseñan dos a la vez.
      const response = await (cargandoCoordina ? leerRps() : conTarea('Buscando el pedido en RPS', orderCode, leerRps));
      const data = await response.json();
      if (seq !== autofillSeq.current) return;
      if (!response.ok) throw new Error(data.error || 'No se pudieron obtener los datos del pedido.');
      const result = data as OrderAutofill;
      // Del catálogo ya cargado, no de este pintado: esta función puede venir del primero (el enlace).
      const features = (await catalogoCargado.current)?.features;
      const conPuertas = features?.puertasEnabled === true;
      const conPiscinas = features?.piscinasEnabled === true;
      if (seq !== autofillSeq.current) return;
      // Un pedido sin ningún toldo puede ser de remolques: se pregunta a la ruta de RPS de
      // remolques (la que decide qué es una línea de remolque). Los pedidos con toldos no
      // pasan por aquí y, si la consulta falla, todo sigue como antes.
      if (mirarFueraDeToldos(result.order.awnings.map((awning) => awning.model), conPuertas)) {
        const trailers = await trailerPedidoOf(orderCode);
        if (seq !== autofillSeq.current) return;
        if (trailers && trailers.lineas.length > 0) {
          const enRemolques = controlRemolques.current?.sinTocar() ? '' : controlRemolques.current?.numeroPedido() ?? '';
          if (enRemolques.trim() && normalizarNumeroPedidoRps(enRemolques) !== normalizarNumeroPedidoRps(orderCode)) {
            const choice = await askForConfirmation({
              title: `¿Abrir ${orderCode} en Remolques?`,
              message: 'Se perderá el pedido que tienes abierto en Remolques. El de Toldos se queda como está.',
              confirmLabel: 'Abrir pedido', cancelLabel: 'Conservar formulario', tone: 'warning'
            });
            if (choice !== 'confirm' || seq !== autofillSeq.current) return;
          }
          openInTrailers(orderCode, trailers);
          return;
        }
        // Ni toldos ni remolques: puede ser de puertas (artículos PUERTAENR, PUERTAPLE, PUERTAUTO).
        const puertas = conPuertas ? await puertasPedidoOf(orderCode) : null;
        if (seq !== autofillSeq.current) return;
        if (puertas && (puertas.puertas.length || puertas.avisos.length)) {
          if (esPedidoMixto(puertas.puertas.map(input => ({ input })))) {
            notify('Lleva puertas y System Dock juntos. Escríbelo a mano, cada cosa en su pantalla.', { tone: 'warning', title: 'No se ha traído el pedido' });
            return;
          }
          chooseProducto(productoDeElementos(puertas.puertas.map(input => ({ input }))));
          setPedidoPuertasRps({ id: ++identificadorSolicitud.current, numero: orderCode, rps: puertas });
          return;
        }
        // Ni toldos, ni remolques ni puertas: puede ser de piscinas (PISCINARECOVER / PISCINARECORD).
        const piscinas = conPiscinas ? await piscinasPedidoOf(orderCode) : null;
        if (seq !== autofillSeq.current) return;
        if (piscinas && (piscinas.lonas.length || piscinas.avisos.length)) {
          chooseProducto('piscinas');
          setPedidoPiscinasRps({ id: ++identificadorSolicitud.current, numero: orderCode, rps: piscinas });
          return;
        }
        const bolsas = await bolsasPedidoOf(orderCode);
        if (seq !== autofillSeq.current) return;
        if (bolsas?.bolsas.length) {
          chooseProducto('bolsas');
          setPedidoBolsasRps({ id: ++identificadorSolicitud.current, numero: orderCode, rps: bolsas });
          return;
        }
      }
      // Solo se confirma la sustitución del formulario que corresponde al pedido encontrado.
      const hasFormData = Boolean(draft.customer || draft.fabric || draft.notes || draft.awnings.length > 0);
      if (hasFormData && !draft.sinTocar()) {
        const choice = await askForConfirmation({
          title: `¿Traer ${orderCode} de RPS?`,
          message: 'Se cambia lo que tienes escrito por lo de RPS. Después puedes editarlo todo.',
          confirmLabel: 'Obtener y rellenar',
          cancelLabel: 'Conservar formulario',
          tone: 'warning'
        });
        if (choice !== 'confirm' || seq !== autofillSeq.current) return;
      }
      chooseProducto('toldos');
      const currentResult = { ...result, order: { ...result.order, orderDate: todayIso() } };
      draft.loadOrder({ ...currentResult.order, fabricProposals: currentResult.fabricProposals ?? [], confirmedFabricProposals: [] });
      setAutofill(currentResult);
      setCorrigiendo(null);
      const elements = result.order.awnings.length;
      notify(
        // Lo que falta lo dice cada tarjeta en vivo; aquí no se cuentan pendientes (Iván, 02/10/2026).
        'Lo que falte lo marca cada tarjeta.',
        { tone: 'success', title: `${elements} ${elements === 1 ? 'toldo traído' : 'toldos traídos'} de RPS` }
      );
    } catch (error) {
      if (seq !== autofillSeq.current) return;
      notify(error instanceof Error ? error.message : 'No se pudieron obtener los datos del pedido.', { tone: 'error' });
    } finally {
      buscandoBorrador.current = false;
      if (seq === autofillSeq.current) setAutofillLoading(false);
    }
  }

  function irAlPedido({ numero, modo }: PedidoDeCoordina) {
    // Desde el clic hasta tenerlo cargado: en Pedidos lo quita `onAbiertoAlCargar`; al plantear, el final de la búsqueda.
    setCargandoCoordina(numero);
    const abrirEnPedidos = () => {
      setNumeroBusqueda(null);
      setRevisarAlCargar(numero);
      setActiveTab('reviews');
    };
    if (modo === 'revisar') {
      abrirEnPedidos();
      return;
    }
    void Promise.resolve(catalogoCargado.current)
      .then((cat) => destinoDeEnlace(numero, undefined, { piscinas: cat?.features.piscinasEnabled === true }))
      .then((destino) => {
        if (destino === 'revisar') abrirEnPedidos();
        else return autofillOrder(numero).finally(() => setCargandoCoordina(null));
      }).catch(() => setCargandoCoordina(null));
  }

  // La web abierta con un pedido en la dirección (`?pedido=AR2604351`, el botón «Plantear» de
  // CoordinaOT): se busca solo, por el mismo camino que «Buscar pedido», así que pregunta por
  // el borrador y manda a Remolques si toca. Una vez por carga, y el número se quita de la
  // barra para que recargar no lo repita.
  const enlaceAtendido = useRef(false);
  useEffect(() => {
    if (enlaceAtendido.current) return;
    enlaceAtendido.current = true;
    const numero = pedidoDeEnlace(window.location.search);
    if (numero || revisionDeEnlace(window.location.search)) window.history.replaceState(null, '', sinPedidoEnEnlace(window.location.href));
    if (!numero) return;
    // Si ya está guardado en Pedidos, se abre allí, como con «Revisar», sin cargarlo en Nuevo pedido.
    // Si no, se busca: fuera del efecto, porque la búsqueda cambia estado nada más empezar («Buscando…»).
    queueMicrotask(() => irAlPedido({ numero, modo: 'pedido' }));
    // Solo al cargar: `autofillOrder` cambia en cada pintado y no debe relanzar la búsqueda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // El botón de CoordinaOT con esta pestaña ya abierta (Iván, 02/11/2026): llega el pedido sin
  // recargar y, si hay un pedido a medias, se pregunta qué hacer con él.
  const [pedidoPendiente, setPedidoPendiente] = useState<{ id: number; pedido: PedidoDeCoordina } | null>(null);
  const pedidoAtendido = useRef<number | null>(null);

  // Una a la vez: un segundo clic con la pregunta abierta no abre otra.
  const atendiendoCoordina = useRef(false);
  async function liberarYAbrir(pedido: PedidoDeCoordina) {
    if (atendiendoCoordina.current) return;
    atendiendoCoordina.current = true;
    try {
      const remolques = controlRemolques.current;
      const toldosConDatos = Boolean(
        draft.orderCode || draft.customer || draft.fabric
        || draft.awnings.some((awning) => awning.model || awning.of || awning.width || awning.projection),
      );
      const delante = [
        ...(toldosConDatos ? [{
          numero: draft.orderCode.trim(),
          sinTocar: draft.sinTocar(),
          guardar: saveDraftToServer,
          limpiar: vaciarFormularioToldos,
        }] : []),
        ...(remolques?.hayDatos() ? [{ numero: remolques.numeroPedido().trim(), sinTocar: remolques.sinTocar(), guardar: remolques.guardarBorrador, limpiar: () => { remolques.limpiar(); } }] : []),
      ];
      const mismoPedido = (numero: string) => numero.replace(/[.\s-]/g, '').toUpperCase() === pedido.numero;
      for (const trabajo of delante) {
        if (pedido.modo === 'pedido' && mismoPedido(trabajo.numero)) return;
        if (trabajo.sinTocar) {
          trabajo.limpiar();
          continue;
        }
        const respuesta = await askForConfirmation({
          title: `¿Abrir ${pedido.numero}?`,
          message: `Tienes ${trabajo.numero ? `el pedido ${trabajo.numero}` : 'un pedido sin número'} a medias.`,
          confirmLabel: 'Guardar borrador y abrir',
          alternativeLabel: 'Limpiar y abrir',
          cancelLabel: 'Cancelar',
          tone: 'warning',
        });
        if (respuesta === 'confirm') {
          if (!await trabajo.guardar()) return;
        } else if (respuesta === 'alternative') {
          trabajo.limpiar();
        } else return;
      }
      vaciarSinTocar(['puertas', 'cortinas', 'systemdock', 'piscinas', 'bolsas']);
      setPedidoPendiente({ id: ++identificadorSolicitud.current, pedido });
    } finally {
      atendiendoCoordina.current = false;
    }
  }

  const liberarYAbrirActual = useRef(liberarYAbrir);
  useEffect(() => {
    liberarYAbrirActual.current = liberarYAbrir;
  });
  useEffect(() => {
    const alRecibir = (evento: MessageEvent) => {
      if (!origenDeCoordina(evento.origin)) return;
      const pedido = pedidoDeMensaje(evento.data);
      if (!pedido) return;
      (evento.source as Window | null)?.postMessage({ tipo: MENSAJE_PEDIDO_RECIBIDO }, evento.origin);
      void liberarYAbrirActual.current(pedido);
    };
    window.addEventListener('message', alRecibir);
    return () => window.removeEventListener('message', alRecibir);
  }, []);

  // En un pintado aparte: abrir tiene que ver el formulario ya vacío, no el de antes de limpiarlo.
  useEffect(() => {
    if (!pedidoPendiente || pedidoAtendido.current === pedidoPendiente.id) return;
    pedidoAtendido.current = pedidoPendiente.id;
    irAlPedido(pedidoPendiente.pedido);
    // `irAlPedido` cambia en cada pintado y no debe relanzarlo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidoPendiente]);

  function updateOrderCode(value: string) {
    draft.setOrderCode(value);
    if (autofill && value !== autofill.order.orderCode) setAutofill(null);
  }

  // Se consulta cada vez que cambia el pedido, venga de teclearlo, del autorrelleno o
  // de abrir una revisión, con una pausa para no preguntar a cada tecla. Cualquier
  // fallo deja el estado en desconocido y en silencio: se puede plantear un pedido
  // sin RPS y eso no cambia.
  const currentOrderCode = draft.orderCode.trim();
  useLayoutEffect(() => { orderCodeRef.current = currentOrderCode; }, [currentOrderCode]);
  const enCorreccion = corrigiendo !== null && corrigiendo === currentOrderCode;
  const { status: aprobacionEdicion } = useCoordinaStatus(draft.awnings.map(a => String(a.of || '')), enCorreccion);
  const avisoAprobado = enCorreccion ? avisoAprobacionToldos(draft.awnings, aprobacionEdicion) : '';
  useEffect(() => {
    // Con el pedido vacío no se pregunta: la lista guardada deja de coincidir con él y
    // `knownOfs` queda en null sin tocar el estado.
    if (!currentOrderCode) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/orders/${encodeURIComponent(currentOrderCode)}/ofs`);
        const data = response.ok ? await response.json() as { ofs?: string[] } : null;
        if (!cancelled) setOrderOfs(Array.isArray(data?.ofs) ? { orderCode: currentOrderCode, ofs: data.ofs } : null);
      } catch {
        if (!cancelled) setOrderOfs(null);
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [currentOrderCode]);
  const knownOfs = orderOfs && orderOfs.orderCode === currentOrderCode ? orderOfs.ofs : null;

  async function editReview(review: ReviewPackage) {
    const hasDraftData = Boolean(
      draft.orderCode || draft.customer || draft.fabric || draft.notes
      || draft.awnings.some((awning) => awning.model || awning.of || awning.width || awning.projection)
    );
    if (debePreguntarAlCorregir(draft.orderCode, review.orderCode, hasDraftData && draft.hayCambiosSinGuardar())) {
      const choice = await askForConfirmation({
      title: `¿Editar ${review.orderCode}?`,
        message: 'Se perderá lo que tienes ahora en Nuevo pedido.',
        confirmLabel: 'Abrir para editar',
        cancelLabel: 'Conservar formulario',
        tone: 'warning'
      });
      if (choice !== 'confirm') return;
    }
    draft.loadOrder({ ...review.order, corteLona: review.corteLona }, { guardado: true });
    setAutofill(null);
    setCorrigiendo(review.orderCode);
    setReturnNote(review.status === 'CHANGES_REQUESTED' && review.reviewNote
      ? { by: review.reviewedBy, at: review.reviewedAt || '', note: review.reviewNote }
      : null);
    if (review.order.parameters) ruleSettings.loadParameters(review.order.parameters, review.order.parametersVersion ?? null);
    chooseProducto('toldos');
    setActiveTab('order');
    notify(`Cambia lo que necesites y pulsa «Guardar».`, { tone: 'info', title: `Editando ${review.orderCode}` });
  }

  async function reuseReview(review: ReviewPackage) {
    const choice = await askForConfirmation({
      title: `¿Reutilizar los datos de ${review.orderCode}?`,
      message: 'Se perderá lo que tienes en el formulario. Trae también el número y las OF: cámbialos si es un pedido nuevo.',
      confirmLabel: 'Reutilizar datos',
      cancelLabel: 'Conservar formulario',
      tone: 'warning'
    });
    if (choice !== 'confirm') return;
    draft.reuseOrder(review.order);
    // Es un pedido nuevo: el autor lo pone quien lo guarde, no el del histórico reutilizado.
    draft.setTechnician('');
    draft.setReviewer('');
    setAutofill(null);
    setCorrigiendo(null);
    chooseProducto('toldos');
    setActiveTab('order');
    notify('Cambia el número y las OF si es un pedido nuevo.', { tone: 'success', title: `Datos de ${review.orderCode} cargados` });
  }

  function currentOrderPayload() {
    const authorship = autoriaToldos(draft, currentUser, aprobacionEdicion, formOptions.tecnicos);
    return {
      orderCode: draft.orderCode,
      customer: draft.customer,
      orderDate: draft.orderDate,
      technician: authorship.technician,
      reviewer: authorship.reviewer,
      fabric: draft.fabric,
      sameFabric: draft.sameFabric,
      remate: draft.remate,
      remateColor: draft.remateColor,
      structureColor: draft.structureColor,
      rotTela: draft.rotTela,
      rotBamba: draft.rotBamba,
      notes: draft.notes,
      awnings: draft.awnings,
      fabricProposals: draft.fabricProposals,
      confirmedFabricProposals: draft.confirmedFabricProposals,
      parameters: ruleSettings.parameters,
      parametersVersion: ruleSettings.parametersVersion
    };
  }

  async function discardParameterDraft() {
    const choice = await askForConfirmation({
      title: '¿Descartar los cambios?',
      message: 'Se pierden los parámetros que no has guardado.',
      confirmLabel: 'Descartar',
      cancelLabel: 'Seguir editando',
      tone: 'warning'
    });
    if (choice === 'confirm') {
      remolquesSettings.discardDraft();
    }
  }

  function notifyParameterSave(result: SaveDraftResult) {
    if (result.status === 'saved') notify('Los parámetros nuevos ya se usan en todos los puestos.', { tone: 'success', title: 'Parámetros guardados' });
    else if (result.status === 'conflict') notify('Lo tuyo sigue aquí. Revísalo y vuelve a guardar.', { tone: 'warning', title: 'Otro puesto ha cambiado los parámetros' });
    else notify(result.message || 'No se pudieron guardar los parámetros.', { tone: 'error' });
  }

  function avisarSinCalculo(paraQue: string) {
    const aviso = avisoSinCalculo(draft.awnings, { fabric: draft.fabric, sameFabric: draft.sameFabric }, { estado: calculationState, error: calculationError }, paraQue);
    notify(aviso.message, { tone: 'warning', title: aviso.title });
    if (calculationState === 'error') recalcular();
  }

  /** El formulario de toldos vacío, sin preguntar: lo guardado ya está en Pedidos. */
  function vaciarFormularioToldos() {
    setReturnNote(null);
    setCorrigiendo(null);
    draft.resetDraft();
    setAutofill(null);
    ruleSettings.restoreParameters();
  }

  useEffect(() => {
    controlToldos.current = {
      hayDatos: () => Boolean(draft.orderCode.trim() || draft.customer.trim() || draft.fabric || draft.notes || draft.awnings.length),
      sinTocar: draft.sinTocar,
      alInteractuar: draft.alInteractuar,
      limpiar: () => {
        const antes = { contenido: draft.contenido, corrigiendo, returnNote, autofill, formularioAntiguo,
          parametros: ruleSettings.parameters, version: ruleSettings.parametersVersion };
        vaciarFormularioToldos();
        setFormularioAntiguo(null);
        return () => {
          draft.restaurar(antes.contenido);
          setCorrigiendo(antes.corrigiendo);
          setReturnNote(antes.returnNote);
          setAutofill(antes.autofill);
          setFormularioAntiguo(antes.formularioAntiguo);
          // Un pedido en corrección se calcula con los parámetros con que se guardó.
          if (antes.corrigiendo) ruleSettings.loadParameters(antes.parametros, antes.version);
        };
      },
    };
  });

  /** Lo que se abrió y nadie tocó no se queda a medias: se vacía sin preguntar, porque se vuelve a traer igual. */
  function vaciarSinTocar(cuales: Producto[] = ['toldos', 'remolques', 'puertas', 'cortinas', 'systemdock', 'piscinas', 'bolsas']) {
    for (const cual of cuales) {
      const control = controlDe(cual);
      if (control?.hayDatos() && control.sinTocar()) control.limpiar();
    }
  }

  function volverAlInicio() {
    vaciarSinTocar();
    setNumeroBusqueda('');
    setEditorPedidoAbierto(false);
  }

  /** La × de «Sin terminar»: limpia sin preguntar y deja unos segundos para volver atrás. */
  function limpiarDesdeInicio(pedido: PedidoSinTerminar) {
    const deshacer = controlDe(pedido.producto)?.limpiar();
    if (!deshacer) return;
    notify(`${pedido.titulo} · ${pedido.nombre}`, {
      tone: 'success', title: 'Pedido limpiado', duration: 8000,
      accion: {
        texto: 'Deshacer',
        alPulsar: () => {
          if (controlDe(pedido.producto)?.hayDatos()) {
            notify(`Ya has empezado otro pedido de ${pedido.nombre}. El anterior no se puede recuperar.`, { tone: 'warning', title: 'No se ha deshecho' });
            return;
          }
          deshacer();
        },
      },
    });
  }

  function alTocarEditor() {
    if (activeTab === 'order' && editorPedidoAbierto) controlDe(producto)?.alInteractuar();
  }

  async function guardarToldos() {
    if (!currentUser) {
      setChoosingUser(true);
      return;
    }
    if (!currentOrderCode) {
      notify('Indica el número de pedido para guardar.', { tone: 'warning' });
      return;
    }
    setWorking('review');
    try {
      const order = { ...currentOrderPayload(), reviewer: draft.reviewer };
      const response = await conTarea('Guardando el pedido', currentOrderCode, () => fetch(`/api/reviews/${encodeURIComponent(currentOrderCode)}/guardar-registro`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order, usuario: currentUser, siExiste: !enCorreccion })
      }));
      if (response.status === 204) {
        await saveForReview(false, true);
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No se pudo guardar el pedido.');
      const review: ReviewPackage = data.review;
      // El formulario se vacía y el pedido se abre en su ficha, con «Editar» (Iván, 26/11/2026).
      notify(data.nuevaEntrega ? `${review.orderCode}. Falta generar las OF nuevas.` : review.orderCode,
        { tone: 'success', title: 'Pedido guardado' });
      await verPedidoGuardado(review.orderCode, 'toldos', vaciarFormularioToldos, review);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo guardar el pedido.', { tone: 'error' });
    } finally {
      setWorking(null);
    }
  }

  async function saveForReview(regenerar = false, soloNuevo = false) {
    const incomplete = incompleteAwningLines(draft.awnings, { fabric: draft.fabric, sameFabric: draft.sameFabric });
    // Sin ningún toldo calculado no se manda a revisar (Iván, 01/10/2026): saldría en «Por
    // revisar» sin despiece ni reserva. Para dejar un pedido a medias, el borrador.
    if (!calculation || calculation.ofs.length === 0) {
      avisarSinCalculo('antes de guardar el pedido');
      return;
    }
    if (incomplete.length) {
      const choice = await askForConfirmation({
        title: 'Faltan datos en algunos toldos',
        message: 'Puedes guardarlo así y completarlo antes de pasarlo a producción.',
        confirmLabel: 'Guardar igualmente',
        cancelLabel: 'Seguir completando',
        tone: 'warning',
        details: incomplete
      });
      if (choice !== 'confirm') return;
    }
    if (!draft.orderCode.trim()) {
      notify('Indica el número de pedido para guardar.', { tone: 'warning' });
      return;
    }
    setWorking('review');
    try {
      const cuerpo = { order: currentOrderPayload(), corteLona: draft.corteLona, savedBy: currentUser, confirmOverwrite: enCorreccion || regenerar, soloNuevo,
        ...(regenerar ? { decisionCorte: 'regenerar' } : {}) };
      const data = await guardarToldosEditable(cuerpo, askForConfirmation, () => abrirCorteToldos(draft.orderCode, cuerpo));
      if (!data) return;
      if (data.unchanged) {
        notify(AVISO_SIN_CAMBIOS, { tone: 'info', title: 'Sin cambios' });
        return;
      }
      setReviewRefresh((value) => value + 1);
      if (regenerar) {
        draft.loadOrder({ ...data.review.order, corteLona: data.review.corteLona }, { guardado: true });
        setCorrigiendo(data.review.orderCode);
        await corteToldos.refrescar();
        notify(`${data.review.orderCode}. Revísalo antes de seguir.`, { tone: 'success', title: 'Corte regenerado' });
        return;
      }
      const planos: string[] = data.planosCorte?.files?.map((f: { filename?: string; savedPath: string }) => f.filename || f.savedPath.split(/[\\/]/).pop()) || [];
      const avisosPlano: string[] = data.planosCorte?.avisos ?? [];
      notify(`${data.review.orderCode} está en Pedidos${planos.length ? `, con el plano ${planos.join(' · ')}` : ''}.`,
        { tone: 'success', title: 'Pedido guardado', ...(avisosPlano.length ? { details: avisosPlano } : {}) });
      await verPedidoGuardado(data.review.orderCode, 'toldos', vaciarFormularioToldos, data.review);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo guardar el pedido.', { tone: 'error' });
    } finally {
      setWorking(null);
    }
  }

  // «Guardar borrador» (diseño 01/10/2026): el pedido a medias, aunque no tenga toldos ni esté
  // calculado, queda en el servidor para seguirlo desde cualquier puesto. Pide número y «Soy».
  async function saveDraftToServer(): Promise<boolean> {
    const orderCode = draft.orderCode.trim();
    if (!orderCode) {
      notify('Indica el número de pedido para guardar el borrador.', { tone: 'warning', title: 'Falta el número' });
      return false;
    }
    if (!currentUser) {
      setChoosingUser(true);
      notify('Elige quién eres en «Soy» antes de guardar el borrador.', { tone: 'warning' });
      return false;
    }
    autofillSeq.current += 1;
    setAutofillLoading(false);
    setWorking('draft');
    try {
      const result = await guardarBorradorPreguntando({
        numero: orderCode,
        cuerpo: { kind: 'toldos', savedBy: currentUser, contenido: contenidoBorradorToldos(draft) },
        confirmar: askForConfirmation
      });
      if (!result.ok) {
        if (result.mensaje) notify(result.mensaje, { tone: 'error' });
        return false;
      }
      setReviewRefresh((value) => value + 1);
      // Si mientras tanto el técnico ha cambiado de pedido, el formulario no se toca.
      if (orderCodeRef.current === orderCode) {
        setReturnNote(null);
        setCorrigiendo(null);
        draft.resetDraft();
        setAutofill(null);
        ruleSettings.restoreParameters();
      }
      notify(result.borrador.orderCode, { tone: 'success', title: 'Borrador guardado' });
      return true;
    } finally {
      setWorking(null);
    }
  }

  async function openPlanteamientoPreview() {
    if (!calculation || calculation.ofs.length === 0) {
      avisarSinCalculo('para ver el planteamiento');
      return;
    }
    setWorking('preview');
    try {
      const response = await conTarea('Preparando la vista previa', currentOrderCode, () => fetch('/api/planteamiento', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order: currentOrderPayload() })
      }));
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        notify(data.error || 'No se pudo generar la vista previa.', { tone: 'error' });
        return;
      }
      const blob = await response.blob();
      setPreviewTab('datos');
      setPreviewUrl(URL.createObjectURL(blob));
    } catch {
      notify('No se pudo generar la vista previa.', { tone: 'error' });
    } finally {
      setWorking(null);
    }
  }

  function closePreview() {
    setPreviewUrl('');
    requestAnimationFrame(() => previewButtonRef.current?.focus());
  }

  async function clearForm() {
    const hasData = Boolean(
      draft.orderCode || draft.customer || draft.fabric
      || draft.awnings.some((awning) => awning.model || awning.of || awning.width || awning.projection)
    );
    if (hasData && !draft.sinTocar()) {
      const choice = await askForConfirmation({
        title: '¿Limpiar el formulario?',
        message: 'Se borra lo que has escrito. Lo guardado no cambia.',
        confirmLabel: 'Limpiar formulario',
        cancelLabel: 'Volver al pedido',
        tone: 'danger'
      });
      if (choice !== 'confirm') return;
    }
    draft.resetDraft();
    ruleSettings.restoreParameters();
    setAutofill(null);
    setReturnNote(null);
    setCorrigiendo(null);
    setActiveTab('order');
    notify('Listo para un pedido nuevo.', { tone: 'success', title: 'Formulario limpio' });
  }

  const abrirEstado = (modelo = '') => { setModeloEstado(modelo); irAPestana('modelos'); };
  const contextoEstado = { estado: estadoModelos.estado, abrir: abrirEstado };
  const resumenes: Partial<Record<Producto, ResumenPedido>> = {
    toldos: { numero: draft.orderCode, elementos: draft.awnings.length, cliente: draft.customer },
    remolques: resumenRemolques,
    ...(puertasActivas ? { puertas: resumenPuertas, cortinas: resumenCortinas, systemdock: resumenSystemDock } : {}),
    ...(piscinasActivas ? { piscinas: resumenPiscinas } : {}),
    bolsas: resumenBolsas,
  };
  const contenidoFluido = useContenidoFluido(`${activeTab}/${producto}/${editorPedidoAbierto}`);
  const viewTitle = activeTab === 'order'
    ? 'Nuevo pedido'
    : activeTab === 'parameters'
      ? (remolquesVista === 'clientes' ? 'Clientes de remolques' : showRemolquesParameters ? 'Parámetros de remolques' : 'Parámetros de modelos')
      : activeTab === 'reviews'
        ? 'Pedidos'
        : activeTab === 'historial'
          ? 'Historial'
          : activeTab === 'cmt' ? 'Planos a corte' : activeTab === 'modelos' ? 'Estado de los modelos' : 'Configuración de carpetas';

  // El flujo del corte de lona con el DWG, en «Más opciones».
  const [faltaCorteLona, setFaltaCorteLona] = useState<string | null>('Genera el corte de lona');
  const pedidoToldos = currentOrderPayload();
  const toldosConCorteEditor = toldosConCorte(pedidoToldos);
  const corteToldos = useFlujoCorteDwg({ base: '/api/corte-lona/borrador', codigo: draft.orderCode,
    entrada: JSON.stringify({ order: pedidoToldos, corteLona: draft.corteLona ?? null }),
    cuerpo: () => ({ order: pedidoToldos, corteLona: draft.corteLona, avisarCorteDesactualizado: true }), aplica: toldosConCorteEditor.length > 0,
    alRegenerarCorte: draft.setCorteLona,
    falta: faltaCorteLona, usuario: currentUser, notify, askForConfirmation,
    activo: activeTab === 'order' && editorPedidoAbierto && producto === 'toldos', editable: true });
  const motivoAbrirCorte = !pedidoValido(currentOrderCode) ? 'Escribe un número de pedido válido.'
    : !corteToldos.hayPlano && corteToldos.paso.paso === 'sin-flujo' ? 'No hay corte de lona disponible.'
      : !corteToldos.hayPlano && corteToldos.paso.paso === 'incompleto' ? corteToldos.paso.motivo : undefined;
  const motivoRegenerar = !toldosConCorteEditor.length ? 'No hay corte de lona disponible.'
    : !pedidoValido(currentOrderCode) ? 'Escribe un número de pedido válido.'
      : toldosConCorteEditor.some(({ t }) => !t.of?.trim()) ? 'Falta la OF de algún toldo.' : undefined;

  return (
    <CorteMaquinaContexto.Provider value={{ settings: workflowSettings, usuario: currentUser, preguntar: askForConfirmation, notify }}>
    <EstadoBotContexto.Provider value={workflowSettings?.corteDirectoEnabled ? null : estadoDelBot}>
    <EstadoModelosContexto.Provider value={contextoEstado}>
    <main className={`app-shell${activeTab === 'order' ? ' is-new-order' : ''}`}>
      <CargandoPedido numero={cargandoCoordina} />
      <header className="cabecera glass-header">
        <div className="cabecera-logo">
          <img src="/acopla-marca.png?v=2" alt="" width="104" height="26" />
          {/* Letras a trazo fino; las A llevan de travesaño una bambalina festoneada, como un toldo. */}
          <h1 aria-label="ACOPLA">
            <svg viewBox="0 0 102 20" width="80" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M0.8 18 6.5 2 12.2 18" />
              <path d="M2.6 11.4H10.4V12a1.95 1.95 0 0 1-3.9 0a1.95 1.95 0 0 1-3.9 0Z" fill="#eea925" stroke="none" />
              <path d="M31.66 4.34A8 8 0 1 0 31.66 15.66" />
              <circle cx="46" cy="10" r="8" />
              <path d="M60.8 18V2h4.7a4.5 4.5 0 0 1 0 9h-4.7" />
              <path d="M76 2v16h8" />
              <path d="M89.8 18 95.5 2 101.2 18" />
              <path d="M91.6 11.4H99.4V12a1.95 1.95 0 0 1-3.9 0a1.95 1.95 0 0 1-3.9 0Z" fill="#eea925" stroke="none" />
            </svg>
          </h1>
        </div>
        <nav className="cabecera-pestanas" aria-label="Vistas">
          <div className="cabecera-grupo">
            <TabButton active={activeTab === 'order'} disabled={working === 'review'} label="Nuevo pedido" onClick={() => irAPestana('order')} />
            <TabButton active={activeTab === 'reviews'} disabled={working === 'review'} label="Pedidos" count={pendingCount} onClick={() => irAPestana('reviews')} />
            <TabButton active={activeTab === 'historial'} disabled={working === 'review'} label="Historial" onClick={() => irAPestana('historial')} />
            <TabButton active={activeTab === 'cmt'} disabled={working === 'review'} label="Planos a corte" onClick={() => irAPestana('cmt')} />
          </div>
          <div className="cabecera-grupo">
            <TabButton active={activeTab === 'parameters'} disabled={working === 'review'} label="Parámetros" onClick={() => irAPestana('parameters')} />
            <TabButton active={activeTab === 'settings'} disabled={working === 'review'} label="Configuración" onClick={() => irAPestana('settings')} />
          </div>
        </nav>
        <div className="cabecera-derecha">
          <BuscadorCabecera pedidos={pendingReviews.todos} borradores={borradoresBuscador} cargando={pendingReviews.loading}
            // Si fallan, el buscador sigue con los pedidos: el aviso ya lo da Pedidos al abrir su lista.
            onEntrar={() => { listarBorradores().then((d) => setBorradoresBuscador(d.borradores), () => undefined); }}
            onElegirBorrador={(borrador) => void seguirBorradorDeLista({ numero: borrador.orderCode, notify,
              alFaltar: () => setReviewRefresh((n) => n + 1), abrir: (entero) => abrirBorrador(entero) })}
            onElegir={(pedido) => {
            // El mismo camino que un pedido que manda CoordinaOT: Pedidos lo abre en cuanto lo tiene.
            irAPestana('reviews');
            setRevisarAlCargar(pedido.orderCode.replace(/[.\s-]/g, '').toUpperCase());
          }} />
          <SemaforoBot bot={workflowSettings?.corteDirectoEnabled ? null : estadoDelBot} />
          <button type="button" className="cabecera-modo glass-chip" onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))} aria-label={theme === 'dark' ? 'Pasar a modo claro' : 'Pasar a modo oscuro'} title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}>
            {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          </button>
          <button type="button" className="cabecera-usuario glass-chip" onClick={() => setChoosingUser(true)} aria-label="Cambiar quién soy">
            {/* El avatar con las iniciales, como el chip de usuario de CoordinaOT. */}
            <span className="cabecera-avatar" aria-hidden="true" style={currentAvatar.color ? { background: currentAvatar.color, color: tintaSobre(currentAvatar.color) } : undefined}>
              {currentUser ? currentAvatar.iniciales : <UserRound />}
            </span>
            <span className="cabecera-usuario-nombre">Soy: {currentUser ? controlLabel(currentUser) : '—'}</span>
          </button>
        </div>
      </header>

      {/* Cualquier gesto en el editor, antes de que cambie nada: ver seguimientoPedido.ts. */}
      <section className="app-workspace" onPointerDownCapture={alTocarEditor} onKeyDownCapture={alTocarEditor} onInputCapture={alTocarEditor}>
        <header className="topbar" hidden={activeTab === 'order' && !editorPedidoAbierto}>
          <div className="workspace-heading">
            {activeTab !== 'order' && <h2>{viewTitle}</h2>}
            {activeTab === 'order' && <button type="button" className="ghost-button order-entry-back" data-cambio-fluido disabled={Boolean(working) || autofillLoading} onClick={volverAlInicio}><ArrowLeft aria-hidden="true" />Buscar otro pedido</button>}
            {activeTab === 'order' && <SelectorProducto embudos={producto === 'toldos' && (entradaEmbudos || soloEmbudos)} puertas={puertasActivas} piscinas={piscinasActivas} producto={producto} onChange={chooseProducto} pedidos={resumenes} />}
            {/* La versión de los parámetros, en una línea junto al título (Iván, 25/09/2026). */}
            {activeTab === 'parameters' && (enFichasClientes
              ? null
              : showRemolquesParameters
                ? <ParametersHistory key="remolques" version={remolquesSettings.saved.version} endpoint="/api/remolques/parametros/history" labels={{ lona: 'Lona y contorno', ollaos: 'Ollaos', recogidas: 'Recogidas', baqueton: 'Baquetón', clientesBaqueton: 'Clientes con baquetón' }} onLoadVersion={remolquesSettings.loadVersion} />
                : <ParametersHistory key="toldos" />)}
          </div>
          <div className="order-actions-host" ref={setAccionesPedido} hidden={activeTab !== 'order' || !editorPedidoAbierto}>
          {activeTab === 'order' && producto === 'toldos' && (
            <OrderActions>
              <button ref={previewButtonRef} className="ghost-button" type="button" disabled={Boolean(working) || calculationState === 'validating' || draft.awnings.length === 0} aria-busy={working === 'preview'} onClick={openPlanteamientoPreview}>
                <Eye aria-hidden="true" />
                {working === 'preview' ? 'Preparando…' : 'Vista previa'}
              </button>
              <MenuOpcionesPedido corte={corteToldos} ocupado={Boolean(working) || corteToldos.ocupado}
                motivoBorrador={enCorreccion ? 'El pedido ya existe. Usa «Guardar».' : autofillLoading ? 'Espera a que se cargue el pedido.'
                  : !currentOrderCode ? 'Escribe el número de pedido.' : undefined}
                motivoRegenerar={motivoRegenerar}
                guardarBorrador={saveDraftToServer} regenerar={() => saveForReview(true)} limpiar={clearForm} />
              <button className="ghost-button" type="button" disabled={Boolean(working) || corteToldos.ocupado || draft.awnings.length === 0 || Boolean(motivoAbrirCorte)}
                title={motivoAbrirCorte} aria-busy={corteToldos.ocupado} onClick={() => void corteToldos.abrir()}>
                <FolderOpen aria-hidden="true" />{corteToldos.ocupado ? 'Abriendo…' : 'Abrir corte'}
              </button>
              <button className="primary-button" type="button" disabled={Boolean(working) || corteToldos.ocupado || draft.awnings.length === 0
                || (!enCorreccion && calculationState === 'validating')}
                aria-busy={working === 'review'} onClick={() => void guardarToldos()}>
                <Save aria-hidden="true" />
                {working === 'review' ? 'Guardando…' : 'Guardar'}
              </button>
            </OrderActions>
          )}
          </div>
        </header>

        <div className="workspace-content" ref={contenidoFluido}>
          {activeTab === 'order' && !editorPedidoAbierto && <section className="order-entry" aria-label="Inicio del pedido">
            <OrderSearch number={numeroBusqueda ?? ''} onChange={setNumeroBusqueda} loading={autofillLoading} onSearch={() => void autofillOrder(numeroBusqueda ?? '')} />
            <PedidosSinTerminar pedidos={resumenes} embudos={soloEmbudos} disabled={autofillLoading} onSeguir={chooseProducto} onLimpiar={limpiarDesdeInicio} />
            {/* Todas las tarjetas a la vez: sin el catálogo no se sabe cuáles hay. */}
            {(catalog || catalogoFallido) && <InicioProductos disponibles={catalog?.models.map(m=>m.code)??[]} puertas={puertasActivas} piscinas={piscinasActivas} disabled={autofillLoading} producto={producto} onChange={chooseProducto} onModelo={m=>void empezarModelo(m)} />}
          </section>}
          {activeTab === 'order' && editorPedidoAbierto && producto === 'toldos' && formularioAntiguo && draft.orderCode === formularioAntiguo.orderCode && !corrigiendo && (
            <div className="review-state-note order-return-note formulario-antiguo" role="status">
              <History aria-hidden="true" />
              <span>
                <strong>En el formulario hay un pedido de otro día: {[formularioAntiguo.orderCode, formularioAntiguo.customer].filter(Boolean).join(' · ') || 'sin número'}{formularioAntiguo.ultimo ? ` (último cambio ${new Date(formularioAntiguo.ultimo).toLocaleDateString('es-ES')})` : ''}.</strong>
                Si no es tuyo o ya no lo necesitas, empieza de cero.
              </span>
              <span className="formulario-antiguo-acciones">
                <button type="button" className="ghost-button" onClick={() => setFormularioAntiguo(null)}>Seguir con él</button>
                <button type="button" className="primary-button" onClick={() => {
                  draft.resetDraft();
                  ruleSettings.restoreParameters();
                  setAutofill(null);
                  setReturnNote(null);
                  setCorrigiendo(null);
                  setFormularioAntiguo(null);
                }}>Empezar de cero</button>
              </span>
            </div>
          )}
          {activeTab === 'order' && editorPedidoAbierto && producto === 'toldos' && avisoAprobado && (
            <div className="review-state-note order-return-note aviso-flujo-editable" role="status">{avisoAprobado}</div>
          )}
          {activeTab === 'order' && editorPedidoAbierto && producto === 'toldos' && returnNote && (
            <div className="review-state-note is-returned order-return-note" role="status">
              <Undo2 aria-hidden="true" />
              <span>
                <strong>Devuelto por {controlLabel(returnNote.by) || 'el revisor'}{returnNote.at ? ` · ${new Date(returnNote.at).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}` : ''}</strong>
                {returnNote.note}
              </span>
            </div>
          )}
          {activeTab === 'order' && editorPedidoAbierto && producto === 'toldos' && (
            <fieldset className="order-form-fieldset" disabled={working === 'review'} aria-busy={working === 'review'}>
              <OrderView
                modoEmbudos={entradaEmbudos || soloEmbudos}
                availableModelNames={catalog?.models.map((model) => model.code) ?? []}
                orderCode={draft.orderCode}
                customer={draft.customer}
                orderDate={draft.orderDate}
                fabric={draft.fabric}
                sameFabric={draft.sameFabric}
                notes={draft.notes}
                remate={draft.remate}
                remateColor={draft.remateColor}
                awnings={draft.awnings}
                calculation={calculation}
                calculationState={calculationState}
                parameters={ruleSettings.parameters}
                setOrderCode={updateOrderCode}
                setCustomer={draft.setCustomer}
                setOrderDate={draft.setOrderDate}
                setFabric={draft.setFabric}
                setSameFabric={draft.setSameFabric}
                setNotes={draft.setNotes}
                setRemate={draft.setRemate}
                setRemateColor={draft.setRemateColor}
                addAwning={draft.addAwning}
                duplicateAwning={draft.duplicateAwning}
                removeAwning={draft.removeAwning}
                updateAwning={draft.updateAwning}
                onAutofill={() => void autofillOrder()}
                autofillLoading={autofillLoading}
                autofill={autofill}
                knownOfs={knownOfs}
                getPanelOrder={currentOrderPayload}
                onConfirm={askForConfirmation}
                onNotify={notify}
              />
              <CorteLona order={currentOrderPayload()} estado={draft.corteLona} onGenerated={draft.setCorteLona}
                onListo={setFaltaCorteLona} />
            </fieldset>
          )}

          {puertasActivas && puertasMontado && <div hidden={activeTab !== 'order' || !editorPedidoAbierto || producto !== 'puertas'}>
            <PuertasView controlRef={controlPuertas} activo={activeTab === 'order' && editorPedidoAbierto && producto === 'puertas'} onResumenChange={setResumenPuertas}
              modeloInicialSolicitado={modeloInicio?.valor.producto==='puertas'?{id:modeloInicio.id,modelo:modeloInicio.valor.modelo,cliente:modeloInicio.valor.cliente,tipo:modeloInicio.valor.tipo}:null}
              usuario={currentUser} notify={notify} askForConfirmation={askForConfirmation}
              accionesDestino={accionesPedido} accionesVisibles={activeTab === 'order' && editorPedidoAbierto && producto === 'puertas'}
              pedidoGuardadoSolicitado={pedidoPuertasSolicitado} pedidoRpsSolicitado={pedidoPuertasRps} onGuardado={() => setReviewRefresh((value) => value + 1)}
              onVerGuardado={(codigo, limpiar) => void verPedidoGuardado(codigo, 'puertas', limpiar)} />
          </div>}
          {puertasActivas && systemDockMontado && <div hidden={activeTab !== 'order' || !editorPedidoAbierto || producto !== 'systemdock'}>
            <PuertasView controlRef={controlSystemDock} producto="systemdock" activo={activeTab === 'order' && editorPedidoAbierto && producto === 'systemdock'} onResumenChange={setResumenSystemDock}
              usuario={currentUser} notify={notify} askForConfirmation={askForConfirmation}
              accionesDestino={accionesPedido} accionesVisibles={activeTab === 'order' && editorPedidoAbierto && producto === 'systemdock'}
              pedidoGuardadoSolicitado={pedidoPuertasSolicitado} pedidoRpsSolicitado={pedidoPuertasRps} onGuardado={() => setReviewRefresh((value) => value + 1)}
              onVerGuardado={(codigo, limpiar) => void verPedidoGuardado(codigo, 'puertas', limpiar)} />
          </div>}
          {puertasActivas && cortinasMontado && <div hidden={activeTab !== 'order' || !editorPedidoAbierto || producto !== 'cortinas'}>
            <PuertasView controlRef={controlCortinas} producto="cortinas" activo={activeTab === 'order' && editorPedidoAbierto && producto === 'cortinas'} onResumenChange={setResumenCortinas}
              modeloInicialSolicitado={modeloInicio?.valor.producto==='cortinas'?{id:modeloInicio.id,modelo:modeloInicio.valor.modelo}:null}
              usuario={currentUser} notify={notify} askForConfirmation={askForConfirmation}
              accionesDestino={accionesPedido} accionesVisibles={activeTab === 'order' && editorPedidoAbierto && producto === 'cortinas'}
              pedidoGuardadoSolicitado={pedidoPuertasSolicitado} pedidoRpsSolicitado={pedidoPuertasRps} onGuardado={() => setReviewRefresh((value) => value + 1)}
              onVerGuardado={(codigo, limpiar) => void verPedidoGuardado(codigo, 'puertas', limpiar)} />
          </div>}
          {piscinasActivas && piscinasMontado && <div hidden={activeTab !== 'order' || !editorPedidoAbierto || producto !== 'piscinas'}>
            <PiscinasView
              controlRef={controlPiscinas}
              activo={activeTab === 'order' && editorPedidoAbierto && producto === 'piscinas'}
              onResumenChange={setResumenPiscinas}
              modeloInicialSolicitado={modeloInicio?.valor.producto === 'piscinas' ? { id: modeloInicio.id } : null}
              usuario={currentUser}
              notify={notify}
              askForConfirmation={askForConfirmation}
              accionesDestino={accionesPedido}
              accionesVisibles={activeTab === 'order' && editorPedidoAbierto && producto === 'piscinas'}
              pedidoGuardadoSolicitado={pedidoPiscinasSolicitado}
              pedidoRpsSolicitado={pedidoPiscinasRps}
              onGuardado={() => setReviewRefresh((value) => value + 1)}
              onVerGuardado={(codigo, limpiar) => void verPedidoGuardado(codigo, 'piscinas', limpiar)}
            />
          </div>}
          {bolsasMontado && <div hidden={activeTab !== 'order' || !editorPedidoAbierto || producto !== 'bolsas'}>
            <BolsasView
              controlRef={controlBolsas}
              activo={activeTab === 'order' && editorPedidoAbierto && producto === 'bolsas'}
              onResumenChange={setResumenBolsas}
              modeloInicialSolicitado={modeloInicio?.valor.producto === 'bolsas' ? { id: modeloInicio.id } : null}
              usuario={currentUser}
              notify={notify}
              askForConfirmation={askForConfirmation}
              accionesDestino={accionesPedido}
              accionesVisibles={activeTab === 'order' && editorPedidoAbierto && producto === 'bolsas'}
              pedidoGuardadoSolicitado={pedidoBolsasSolicitado}
              pedidoRpsSolicitado={pedidoBolsasRps}
              onGuardado={() => setReviewRefresh((value) => value + 1)}
              onVerGuardado={(codigo, limpiar) => void verPedidoGuardado(codigo, 'bolsas', limpiar)}
            />
          </div>}
          {remolquesMontado && (
            <div className="remolques-pantalla" hidden={activeTab !== 'order' || !editorPedidoAbierto || producto !== 'remolques'}>
              <RemolquesView controlRef={controlRemolques} usuario={currentUser} notify={notify} askForConfirmation={askForConfirmation} pedidoSolicitado={pedidoSolicitado} limpiarSolicitado={limpiarRemolques}
                modeloInicialSolicitado={modeloInicio?.valor.producto==='remolques'?{id:modeloInicio.id,tipo:modeloInicio.valor.modelo}:null}
                accionesDestino={accionesPedido} accionesVisibles={activeTab === 'order' && editorPedidoAbierto && producto === 'remolques'} onResumenChange={setResumenRemolques}
                onLimpiar={() => setLimpiarRemolques((n) => n + 1)}
                pedidoGuardadoSolicitado={pedidoGuardadoSolicitado}
                borradorSolicitado={borradorRemolquesSolicitado}
                onAbrirBorradorToldos={(borrador) => void abrirBorrador(borrador)}
                onGuardado={() => setReviewRefresh((value) => value + 1)}
                onVerGuardado={(codigo, limpiar) => void verPedidoGuardado(codigo, 'remolques', limpiar)} />
            </div>
          )}

          {activeTab === 'parameters' && (
            <>
            {showRemolquesParameters && !enFichasClientes && <ParametersSaveBar
              dirty={remolquesSettings.dirty}
              saving={remolquesSettings.saving}
              technicians={formOptions.tecnicos}
              onDiscard={() => void discardParameterDraft()}
              onSave={remolquesSettings.saveDraft}
              onResult={notifyParameterSave}
            />}
            <ParametersView
              remolquesVista={remolquesVista}
              remolquesPendientes={{ generales: remolquesSettings.dirty, clientes: fichasClientes.pendientes.length > 0 }}
              onSelectRemolques={setRemolquesVista}
              remolquesClientes={<>
                {fichasClientes.error && <div role="alert" className="parameter-note">{fichasClientes.error} <button type="button" className="ghost-button" onClick={() => void fichasClientes.refresh()}>Reintentar</button></div>}
                {!fichasClientes.ready && !fichasClientes.error && <p role="status">Cargando fichas de cliente…</p>}
                <ClientesRemolquesView fichas={fichasClientes.fichas} guardadas={fichasClientes.guardadas} pendientes={fichasClientes.pendientes} motivos={fichasClientes.motivos} usuario={currentUser}
                  recogidasGenerales={remolquesSettings.saved.parameters.recogidas.map((r) => r.nombre)} disabled={!fichasClientes.ready || fichasClientes.saving} guardando={fichasClientes.saving}
                  acciones={{ onUpdate: fichasClientes.update, onGuardar: fichasClientes.guardar, onDescartar: fichasClientes.descartar, onMotivo: fichasClientes.setMotivo, onCrear: fichasClientes.crear, onQuitar: fichasClientes.quitar, onCargarVersion: fichasClientes.cargarVersion, notify, askForConfirmation }} />
              </>}
              remolques={<>
                {remolquesSettings.error && <div role="alert" className="parameter-note">{remolquesSettings.error} <button type="button" className="ghost-button" onClick={() => void remolquesSettings.refresh()}>Reintentar</button></div>}
                {!remolquesSettings.ready && !remolquesSettings.error && <p role="status">Cargando parámetros de remolques…</p>}
                <RemolquesParametersView parameters={remolquesSettings.parameters} disabled={!remolquesSettings.ready || remolquesSettings.saving} onUpdate={remolquesSettings.update} onReset={remolquesSettings.reset} />
              </>}
              parameters={ruleSettings.generalParameters}
              onUpdateArzua={ruleSettings.updateArzua}
              onUpdateGalicia={ruleSettings.updateGalicia}
              onResetArzua={ruleSettings.resetArzua}
              onResetGalicia={ruleSettings.resetGalicia}
              onUpdatePerlaBox={ruleSettings.updatePerlaBox}
              onResetPerlaBox={ruleSettings.resetPerlaBox}
              onUpdateCoralBox={ruleSettings.updateCoralBox}
              onResetCoralBox={ruleSettings.resetCoralBox}
              onUpdateCuarzoBox={ruleSettings.updateCuarzoBox}
              onResetCuarzoBox={ruleSettings.resetCuarzoBox}
              onUpdateCortina={ruleSettings.updateCortina}
              onResetCortina={ruleSettings.resetCortina}
              onUpdateSelena={ruleSettings.updateSelena}
              onResetSelena={ruleSettings.resetSelena}
              onUpdateCambioCortina={ruleSettings.updateCambioCortina}
              onResetCambioCortina={ruleSettings.resetCambioCortina}
              onUpdateXacobeo={ruleSettings.updateXacobeo}
              onResetXacobeo={ruleSettings.resetXacobeo}
              onUpdatePuntoRecto={ruleSettings.updatePuntoRecto}
              onResetPuntoRecto={ruleSettings.resetPuntoRecto}
              onUpdateMonoblock350={ruleSettings.updateMonoblock350}
              onResetMonoblock350={ruleSettings.resetMonoblock350}
              onUpdateMaxiscreem={ruleSettings.updateMaxiscreem}
              onResetMaxiscreem={ruleSettings.resetMaxiscreem}
              onUpdateElectra={ruleSettings.updateElectra}
              onResetElectra={ruleSettings.resetElectra}
              onUpdateAmbarBox={ruleSettings.updateAmbarBox}
              onResetAmbarBox={ruleSettings.resetAmbarBox}
              onUpdateAgataBox={ruleSettings.updateAgataBox}
              onResetAgataBox={ruleSettings.resetAgataBox}
              onUpdateFabricJobs={ruleSettings.updateFabricJobs}
              onResetFabricJobs={ruleSettings.resetFabricJobs}
              onUpdateDrawings={ruleSettings.updateDrawings}
            />
            </>
          )}

          {(activeTab === 'reviews' || activeTab === 'historial') && (
            <ReviewsView
              key={activeTab}
              modo={activeTab === 'historial' ? 'historial' : 'pedidos'}
              todos={pendingReviews.todos}
              onIrHistorial={() => irAPestana('historial')}
              puertas={puertasActivas}
              piscinas={piscinasActivas}
              refreshKey={reviewRefresh}
              parameters={ruleSettings.parameters}
              currentUser={currentUser}
              pending={pendingReviews.reviews}
              pendingLoading={pendingReviews.loading}
              onChanged={() => setReviewRefresh((value) => value + 1)}
              onOpen={editReview}
              onReuse={reuseReview}
              onEditRemolques={(pedido) => abrirPedidoRemolques(pedido, 'corregir')}
              onReuseRemolques={(pedido) => abrirPedidoRemolques(pedido, 'reutilizar')}
              onEditPuertas={(pedido) => abrirPedidoPuertas(pedido, 'corregir')}
              onReusePuertas={(pedido) => abrirPedidoPuertas(pedido, 'reutilizar')}
              onEditPiscinas={(pedido) => abrirPedidoPiscinas(pedido, 'corregir')}
              onReusePiscinas={(pedido) => abrirPedidoPiscinas(pedido, 'reutilizar')}
              onEditBolsas={(pedido) => abrirPedidoBolsas(pedido, 'corregir')}
              onReuseBolsas={(pedido) => abrirPedidoBolsas(pedido, 'reutilizar')}
              onSeguirBorrador={(borrador) => abrirBorrador(borrador)}
              onToast={notify}
              onConfirm={askForConfirmation}
              abrirAlCargar={revisarAlCargar}
              onAbiertoAlCargar={() => { setRevisarAlCargar(null); setCargandoCoordina(null); }}
            />
          )}
          <div hidden={activeTab !== 'cmt'}><CmtView /></div>
          {activeTab === 'modelos' && <EstadoModelosView key={modeloEstado} datos={estadoModelos} usuario={currentUser} modeloInicial={modeloEstado || undefined} />}
          {activeTab === 'settings' && (
            workflowSettings && workflowReadiness
              ? <SettingsView
                  settings={workflowSettings}
                  readiness={workflowReadiness}
                  onSaved={(settings, readiness) => { setWorkflowSettings(settings); setWorkflowReadiness(readiness); }}
                  onToast={notify}
                />
              : <section className="settings-panel panel panel-3d">Cargando configuración…</section>
          )}
        </div>
      </section>
      <NotificationCenter
        toasts={toasts}
        dialog={dialog}
        onDismissToast={dismissToast}
        onResolveDialog={resolveDialog}
      />
      {previewUrl && (() => {
        const conCad = Boolean(draft.orderCode.trim() && toldosConCorte(pedidoToldos).length > 0);
        const acciones = (
          <>
            {conCad && (
              <div className="orders-scope tira-3d glass-chip" role="group" aria-label="Contenido de la vista previa">
                <button type="button" className={previewTab === 'datos' ? 'pestana-activa' : undefined} aria-pressed={previewTab === 'datos'} onClick={() => setPreviewTab('datos')}>Hojas de datos</button>
                <button type="button" className={previewTab === 'cad' ? 'pestana-activa' : undefined} aria-pressed={previewTab === 'cad'} onClick={() => setPreviewTab('cad')}>Dibujo CAD</button>
              </div>
            )}
            <button className="icon-button" type="button" onClick={closePreview} aria-label="Cerrar vista previa"><X aria-hidden="true" /></button>
          </>
        );
        return (
          <div ref={previewDialogRef} className="pdf-preview-backdrop" role="dialog" aria-modal="true" aria-label="Vista previa del planteamiento">
            <div className="pdf-preview-window" data-fluido="">
              {/* Sin «Actualizar»: con la vista previa abierta el pedido no cambia (Iván, 16/10/2026). */}
              {previewTab === 'cad' && conCad ? (
                <CadPaginas
                  orderCode={draft.orderCode.trim()}
                  order={pedidoToldos}
                  estado={draft.corteLona ?? null}
                  onActualizarCorte={currentUser ? () => saveForReview(true) : undefined}
                  actualizando={working === 'review'}
                  enModal
                  heading={<strong>Vista previa del planteamiento</strong>}
                  actions={acciones}
                />
              ) : (
                <PdfPreviewViewer key={previewUrl} url={previewUrl} heading={<strong>Vista previa del planteamiento</strong>} actions={acciones} />
              )}
            </div>
          </div>
        );
      })()}
      {((!currentUser && activeTab !== 'cmt') || choosingUser) && (
        <WhoAreYouDialog onAbrirCmt={!currentUser ? () => { setChoosingUser(false); irAPestana('cmt'); } : undefined} current={currentUser} onChoose={chooseUser} onCancel={currentUser ? () => setChoosingUser(false) : undefined} />
      )}
    </main>
    </EstadoModelosContexto.Provider>
    </EstadoBotContexto.Provider>
    </CorteMaquinaContexto.Provider>
  );
}

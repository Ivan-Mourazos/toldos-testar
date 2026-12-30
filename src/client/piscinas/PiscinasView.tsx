import { conTarea } from '../tareas';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, FolderOpen, Save, X } from 'lucide-react';
import { calcularPiscina } from '../../piscinas/calcular.ts';
import type {
  CabeceraPiscinas,
  LonaPiscinaDisponible,
  PedidoPiscinasGuardado,
  RespuestaLonasPiscina,
  RespuestaPedidoRpsPiscinas,
  ResumenPedidoPiscinas,
} from '../../piscinas/flujo/tipos.ts';
import { nuevaPiscina } from '../../piscinas/pedido.ts';
import type { PedidoPiscinas } from '../../piscinas/tipos.ts';
import { avanzarConIntro } from '../avanzarConIntro';
import { MenuOpcionesPedido } from '../components/MenuOpcionesPedido';
import type { AskForConfirmation, Notify } from '../components/NotificationCenter';
import { OrderActions } from '../components/OrderActions';
import { SelectorFecha } from '../components/SelectorFecha';
import { todayIso } from '../constants';
import { debePreguntarAlCorregir } from '../correccionPedido';
import { useSeguimiento } from '../hooks/useSeguimiento';
import type { ControlPedido } from '../seguimientoPedido';
import { pedidoValido } from '../flujoCorteDwg';
import { apuntarFormularioGuardado, leerFormularioGuardado } from '../formularioGuardado';
import { CadPaginasPuertas } from '../puertas/CadPaginasPuertas';
import { guardarBorradorPuertas, leerBorradorPuertas } from '../puertas/borradoresPuertas';
import { useFlujoCorte } from '../puertas/flujoCorte';
import { guardarPuertas, guardarPuertasParaRevision } from '../puertas/guardarPuertas';
import type { ResumenPedido } from '../remolques/SelectorProducto';
import { EditorPiscinas, fichaTieneDatos } from './EditorPiscinas';

export type PedidoPantallaPiscinas = PedidoPiscinas & { cabecera: CabeceraPiscinas };
export type PiscinasRps = NonNullable<RespuestaPedidoRpsPiscinas['pedido']>;
export type ModoCargaPiscinas = 'corregir' | 'reutilizar';

interface BorradorPiscinas {
  orderCode: string;
  contenido: { pedido: PedidoPantallaPiscinas };
}

interface ResumenBorradorPiscinas {
  orderCode: string;
}

export const RUTA_PISCINAS = '/api/piscinas';

const codigoNormal = (valor: string) => valor.replace(/[.\s]/g, '').trim().toUpperCase();

export function pedidoPiscinasVacio(fecha = todayIso()): PedidoPantallaPiscinas {
  return {
    schemaVersion: 1,
    kind: 'piscinas',
    orderCode: '',
    cabecera: { cliente: '', fecha },
    elementos: [{ id: 'lona-1', input: nuevaPiscina() }],
  };
}

export function tieneDatosPiscinas(pedido: PedidoPantallaPiscinas): boolean {
  return Boolean(
    pedido.orderCode.trim()
    || pedido.cabecera.cliente.trim()
    || pedido.elementos.some(e => fichaTieneDatos(e.input)),
  );
}

export function tieneCambiosSinGuardarPiscinas(pedido: PedidoPantallaPiscinas, fotoGuardada: string | null): boolean {
  return tieneDatosPiscinas(pedido) && JSON.stringify(pedido) !== fotoGuardada;
}

/** «Editar» lo deja tal cual; «Reutilizar datos» prepara un pedido nuevo con la fecha de hoy. */
export function pedidoPiscinasDesdeGuardado(
  pedido: PedidoPiscinasGuardado,
  modo: ModoCargaPiscinas,
  hoy = todayIso(),
): PedidoPantallaPiscinas {
  return {
    schemaVersion: 1,
    kind: 'piscinas',
    orderCode: pedido.numeroPedido,
    cabecera: modo === 'corregir'
      ? structuredClone(pedido.cabecera)
      : { ...structuredClone(pedido.cabecera), fecha: hoy },
    elementos: structuredClone(pedido.elementos),
  };
}

/** Convierte el pedido de RPS a la pantalla; los textos de RPS quedan aparte como consulta y nunca van a «Notas». */
export function pedidoPiscinasDesdeRps(
  rps: PiscinasRps,
  numero: string,
  hoy = todayIso(),
): { pedido: PedidoPantallaPiscinas; textosPorId: Record<string, string> } {
  const fichas = rps.lonas.length ? rps.lonas : [nuevaPiscina()];
  const textosPorId: Record<string, string> = {};
  const elementos = fichas.map((input, i) => {
    const id = `lona-${i + 1}`;
    const texto = rps.textos?.[i]?.trim();
    if (texto) textosPorId[id] = texto;
    return { id, input: structuredClone(input) };
  });
  return {
    pedido: {
      schemaVersion: 1,
      kind: 'piscinas',
      orderCode: numero,
      cabecera: {
        cliente: rps.cliente?.nombre ?? '',
        fecha: rps.fecha || hoy,
        ...(rps.cliente ? { clienteRps: structuredClone(rps.cliente) } : {}),
      },
      elementos,
    },
    textosPorId,
  };
}

/** Lo que falta para poder abrir el corte, o null si todas las lonas están completas. */
export function faltaParaAbrirPiscinas(pedido: PedidoPiscinas): string | null {
  if (!pedidoValido(pedido.orderCode)) return 'Falta el número de pedido';
  if (pedido.elementos.some(e => !e.input.of.trim() || e.input.of.trim().toUpperCase() === 'SIN OF')) {
    return 'Falta la OF de alguna lona';
  }
  const errores = pedido.elementos.reduce(
    (total, e) => total + calcularPiscina(e.input).avisos.filter(a => a.nivel === 'error').length,
    0,
  );
  if (errores === 1) return 'Queda 1 comprobación por resolver';
  return errores > 1 ? `Quedan ${errores} comprobaciones por resolver` : null;
}

export interface PiscinasViewProps {
  /** Para limpiar esta pantalla desde la portada. */
  controlRef?: React.RefObject<ControlPedido | null>;
  activo: boolean;
  onResumenChange: (resumen: ResumenPedido) => void;
  usuario: string;
  notify: Notify;
  askForConfirmation: AskForConfirmation;
  accionesDestino?: HTMLElement | null;
  accionesVisibles?: boolean;
  pedidoGuardadoSolicitado?: { id: number; pedido: PedidoPiscinasGuardado; modo: ModoCargaPiscinas } | null;
  pedidoRpsSolicitado?: { id: number; numero: string; rps: PiscinasRps } | null;
  modeloInicialSolicitado?: { id: number } | null;
  onGuardado?: () => void;
  onVerGuardado?: (orderCode: string, limpiar: () => void) => void;
  lonasIniciales?: LonaPiscinaDisponible[];
}

export function PiscinasView({
  controlRef,
  activo,
  onResumenChange,
  usuario,
  notify,
  askForConfirmation,
  accionesDestino,
  accionesVisibles = true,
  pedidoGuardadoSolicitado,
  pedidoRpsSolicitado,
  modeloInicialSolicitado,
  onGuardado,
  onVerGuardado,
  lonasIniciales,
}: PiscinasViewProps) {
  const [pedido, setPedido] = useState<PedidoPantallaPiscinas>(() => pedidoPiscinasVacio());
  const [lonas, setLonas] = useState<LonaPiscinaDisponible[]>(() => lonasIniciales ?? []);
  const [textosRps, setTextosRps] = useState<Record<string, string>>({});
  const formularioGuardado = useRef(leerFormularioGuardado('piscinas'));
  const [fotoGuardada, setFotoGuardada] = useState<string | null>(() => leerFormularioGuardado('piscinas'));
  const seguimiento = useSeguimiento(pedido);
  /** Hay algo escrito que se perdería: un pedido recién abierto, o igual que el guardado, se vuelve a traer. */
  const hayTrabajo = useCallback(() => tieneCambiosSinGuardarPiscinas(pedido, formularioGuardado.current)
    && !seguimiento.sinTocar(), [pedido, seguimiento]);
  const [editandoCodigo, setEditandoCodigo] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [trayendo, setTrayendo] = useState(false);
  const [cadVersion, setCadVersion] = useState(0);
  const [vistaPreviaAbierta, setVistaPreviaAbierta] = useState(false);
  const vistaPreviaRef = useRef<HTMLButtonElement>(null);
  const vistaPreviaDialogRef = useRef<HTMLDivElement>(null);
  const fechaId = useId();

  const enEdicion = Boolean(editandoCodigo && codigoNormal(pedido.orderCode) === codigoNormal(editandoCodigo));
  const faltaCorte = faltaParaAbrirPiscinas(pedido);
  const flujo = useFlujoCorte({
    pedido,
    usuario,
    notify,
    askForConfirmation,
    activo,
    ruta: `${RUTA_PISCINAS}/borrador-corte`,
    falta: faltaCorte,
  });

  // Catálogo de lonas de piscina desde RPS.
  useEffect(() => {
    if (lonasIniciales) return;
    let cancelado = false;
    fetch(`${RUTA_PISCINAS}/lonas`)
      .then(async respuesta => {
        const datos = await respuesta.json().catch(() => ({})) as Partial<RespuestaLonasPiscina> & { error?: string };
        if (!respuesta.ok) throw new Error(datos.error || 'No se pudieron cargar las lonas de piscina.');
        return datos.lonas ?? [];
      })
      .then(lista => { if (!cancelado) setLonas(lista); })
      .catch(error => {
        if (!cancelado) notify(error instanceof Error ? error.message : 'No se pudieron cargar las lonas de piscina.', { tone: 'error' });
      });
    return () => { cancelado = true; };
  }, [lonasIniciales, notify]);

  // Aviso al salir o recargar si hay cambios sin guardar.
  const hayCambios = tieneCambiosSinGuardarPiscinas(pedido, fotoGuardada);
  useEffect(() => {
    if (!hayCambios) return;
    const alSalir = (evento: BeforeUnloadEvent) => {
      if (seguimiento.sinTocar()) return;
      evento.preventDefault();
      evento.returnValue = '';
    };
    window.addEventListener('beforeunload', alSalir);
    return () => window.removeEventListener('beforeunload', alSalir);
  }, [hayCambios, seguimiento]);

  useEffect(() => {
    if (!vistaPreviaAbierta) return;
    const frame = requestAnimationFrame(() => vistaPreviaDialogRef.current?.querySelector<HTMLElement>('.pdf-carousel, button')?.focus());
    const onKeyDown = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      evento.preventDefault();
      setVistaPreviaAbierta(false);
      requestAnimationFrame(() => vistaPreviaRef.current?.focus());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [vistaPreviaAbierta]);

  useEffect(() => {
    onResumenChange({ numero: pedido.orderCode, elementos: tieneDatosPiscinas(pedido) ? pedido.elementos.length : 0, cliente: pedido.cabecera.cliente });
  }, [pedido, onResumenChange]);

  const ultimoModelo = useRef<number | null>(null);
  useEffect(() => {
    if (!modeloInicialSolicitado || ultimoModelo.current === modeloInicialSolicitado.id) return;
    ultimoModelo.current = modeloInicialSolicitado.id;
    void (async () => {
      if (hayTrabajo() && await askForConfirmation({
        title: '¿Empezar otro pedido de Piscinas?',
        message: 'Se perderá el que tienes a medias.',
        confirmLabel: 'Empezar pedido',
        cancelLabel: 'Conservar formulario',
        tone: 'warning',
      }) !== 'confirm') return;
      setEditandoCodigo(null);
      setTextosRps({});
      const foto = apuntarFormularioGuardado('piscinas', null);
      formularioGuardado.current = foto;
      setFotoGuardada(foto);
      seguimiento.alCargar();
      setPedido(pedidoPiscinasVacio());
    })();
  }, [modeloInicialSolicitado, hayTrabajo, seguimiento, askForConfirmation]);

  const ultimoSolicitado = useRef<number | null>(null);
  useEffect(() => {
    if (!pedidoGuardadoSolicitado || ultimoSolicitado.current === pedidoGuardadoSolicitado.id) return;
    ultimoSolicitado.current = pedidoGuardadoSolicitado.id;
    const { pedido: guardado, modo } = pedidoGuardadoSolicitado;
    void (async () => {
      const preguntar = modo === 'reutilizar'
        ? hayTrabajo()
        : debePreguntarAlCorregir(
          pedido.orderCode,
          guardado.orderCode,
          hayTrabajo(),
        );
      if (preguntar && await askForConfirmation({
        title: `¿Abrir ${guardado.orderCode}?`,
        message: 'Se perderá lo que tienes ahora en Piscinas.',
        confirmLabel: 'Abrir pedido',
        cancelLabel: 'Conservar pantalla',
        tone: 'warning',
      }) !== 'confirm') return;
      const cargado = pedidoPiscinasDesdeGuardado(guardado, modo);
      const foto = apuntarFormularioGuardado('piscinas', modo === 'corregir' ? JSON.stringify(cargado) : null);
      formularioGuardado.current = foto;
      setFotoGuardada(foto);
      setEditandoCodigo(modo === 'corregir' ? guardado.orderCode : null);
      setTextosRps({});
      seguimiento.alCargar();
      setPedido(cargado);
      notify(
        modo === 'corregir' ? 'Cambia lo que necesites y pulsa «Guardar».' : 'Cambia el número y las OF si es un pedido nuevo.',
        { tone: 'info', title: modo === 'corregir' ? `Editando ${guardado.orderCode}` : `Datos de ${guardado.orderCode} cargados` },
      );
    })();
  }, [pedidoGuardadoSolicitado, pedido, hayTrabajo, seguimiento, askForConfirmation, notify]);

  const cargarDeRps = useCallback((rps: PiscinasRps, numero: string) => {
    const { pedido: cargado, textosPorId } = pedidoPiscinasDesdeRps(rps, numero);
    setEditandoCodigo(null);
    const foto = apuntarFormularioGuardado('piscinas', null);
    formularioGuardado.current = foto;
    setFotoGuardada(foto);
    seguimiento.alCargar();
    setPedido(cargado);
    setTextosRps(textosPorId);
    const n = rps.lonas.length;
    const resumen = n === 1 ? '1 lona traída de RPS' : `${n} lonas traídas de RPS`;
    notify(
      'Revisa las medidas con la hoja.',
      { tone: rps.avisos.length ? 'warning' : 'success', title: resumen, ...(rps.avisos.length ? { details: rps.avisos } : {}) },
    );
  }, [notify, seguimiento]);

  const ultimoRps = useRef<number | null>(null);
  useEffect(() => {
    if (!pedidoRpsSolicitado || ultimoRps.current === pedidoRpsSolicitado.id) return;
    ultimoRps.current = pedidoRpsSolicitado.id;
    const { numero, rps } = pedidoRpsSolicitado;
    void (async () => {
      if (hayTrabajo() && await askForConfirmation({
        title: `¿Abrir ${numero}?`,
        message: 'Se perderá lo que tienes ahora en Piscinas.',
        confirmLabel: 'Abrir pedido',
        cancelLabel: 'Conservar pantalla',
        tone: 'warning',
      }) !== 'confirm') return;
      cargarDeRps(rps, numero);
    })();
  }, [pedidoRpsSolicitado, hayTrabajo, askForConfirmation, cargarDeRps]);

  const actualizarCabecera = (cambios: Partial<CabeceraPiscinas>) =>
    setPedido(actual => ({ ...actual, cabecera: { ...actual.cabecera, ...cambios } }));

  async function traerDeRps() {
    const numero = pedido.orderCode.trim();
    if (!numero) return;
    setTrayendo(true);
    try {
      const borrador = await leerBorradorPuertas<BorradorPiscinas>(numero, undefined, `${RUTA_PISCINAS}/borradores`);
      if (borrador) {
        const eleccion = await askForConfirmation({
          title: `${borrador.orderCode} tiene un borrador`,
          message: 'Sigue con él o empieza con los datos de RPS.',
          confirmLabel: 'Abrir borrador',
          alternativeLabel: 'Traer de RPS',
          alternativeTone: 'neutral',
          cancelLabel: 'Cancelar',
          tone: 'warning',
        });
        if (eleccion === 'cancel' || eleccion === 'dismiss') return;
        if (eleccion === 'confirm') {
          setEditandoCodigo(null);
          setTextosRps({});
          seguimiento.alCargar();
          setPedido(borrador.contenido.pedido);
          notify(borrador.orderCode, { tone: 'info', title: 'Borrador abierto' });
          return;
        }
      }
      const respuesta = await conTarea('Buscando el pedido en RPS', numero, () => fetch(`${RUTA_PISCINAS}/rps-pedido?numero=${encodeURIComponent(numero)}`));
      const datos = await respuesta.json().catch(() => ({})) as { error?: string; pedido?: PiscinasRps | null };
      if (!respuesta.ok) throw new Error(datos.error || 'No se pudo consultar RPS.');
      if (!datos.pedido) {
        notify('Comprueba el número.', { tone: 'warning', title: 'Ese pedido no está en RPS' });
        return;
      }
      if (datos.pedido.lonas.length) {
        const sinLonasEscritas = !pedido.elementos.some(e => fichaTieneDatos(e.input));
        if (sinLonasEscritas || await askForConfirmation({
          title: `¿Traer ${numero} de RPS?`,
          message: 'Se perderán las lonas que tienes en pantalla.',
          confirmLabel: 'Traer pedido',
          cancelLabel: 'Conservar pantalla',
          tone: 'warning',
        }) === 'confirm') {
          cargarDeRps(datos.pedido, pedido.orderCode);
          return;
        }
      }
      actualizarCabecera({
        cliente: datos.pedido.cliente?.nombre ?? pedido.cabecera.cliente,
        fecha: datos.pedido.fecha || pedido.cabecera.fecha,
        ...(datos.pedido.cliente ? { clienteRps: structuredClone(datos.pedido.cliente) } : {}),
      });
      if (datos.pedido.avisos.length) {
        notify('', { tone: 'warning', title: 'Revisa esto del pedido', details: datos.pedido.avisos });
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo consultar RPS.', { tone: 'error' });
    } finally {
      setTrayendo(false);
    }
  }

  async function guardar(regenerar = false) {
    if (!usuario) { notify('Elige quién eres en «Soy» antes de guardar.', { tone: 'warning' }); return; }
    if (!pedido.orderCode.trim()) { notify('Indica el número de pedido para guardar.', { tone: 'warning' }); return; }
    setGuardando(true);
    try {
      const resultado = regenerar
        ? await guardarPuertasParaRevision<PedidoPantallaPiscinas, ResumenPedidoPiscinas>({
            pedido, usuario, preguntar: askForConfirmation, notify, regenerar: true, rutaBase: RUTA_PISCINAS,
          })
        : await guardarPuertas<PedidoPantallaPiscinas, ResumenPedidoPiscinas>({
            pedido, usuario, enEdicion, preguntar: askForConfirmation, notify, rutaBase: RUTA_PISCINAS,
          });
      if (resultado.ok) {
        onGuardado?.();
        void flujo.refrescar();
        setCadVersion(v => v + 1);
        const foto = apuntarFormularioGuardado('piscinas', JSON.stringify(pedido));
        formularioGuardado.current = foto;
        setFotoGuardada(foto);
        if (regenerar) {
          setEditandoCodigo(resultado.review?.orderCode ?? pedido.orderCode);
        } else {
          const limpiar = () => {
            setEditandoCodigo(null);
            setTextosRps({});
            const vacio = pedidoPiscinasVacio();
            const sinFoto = apuntarFormularioGuardado('piscinas', null);
            formularioGuardado.current = sinFoto;
            setFotoGuardada(sinFoto);
            setPedido(vacio);
          };
          if (onVerGuardado) onVerGuardado(resultado.review?.orderCode ?? pedido.orderCode, limpiar);
          else limpiar();
        }
      }
    } catch {
      notify('No se pudo guardar el pedido.', { tone: 'error' });
    } finally {
      setGuardando(false);
    }
  }

  async function guardarBorrador(): Promise<boolean> {
    const numero = pedido.orderCode.trim();
    if (!numero) { notify('Indica el número de pedido para guardar el borrador.', { tone: 'warning', title: 'Falta el número' }); return false; }
    if (!usuario) { notify('Elige quién eres en «Soy» antes de guardar el borrador.', { tone: 'warning' }); return false; }
    setGuardando(true);
    try {
      const resultado = await guardarBorradorPuertas<PedidoPantallaPiscinas, ResumenBorradorPiscinas>({
        numero,
        pedido,
        usuario,
        confirmar: askForConfirmation,
        rutaBase: `${RUTA_PISCINAS}/borradores`,
      });
      if (!resultado.ok) {
        if (resultado.mensaje) notify(resultado.mensaje, { tone: 'error' });
        return false;
      }
      onGuardado?.();
      setEditandoCodigo(null);
      setTextosRps({});
      const sinFoto = apuntarFormularioGuardado('piscinas', null);
      formularioGuardado.current = sinFoto;
      setFotoGuardada(sinFoto);
      setPedido(pedidoPiscinasVacio());
      notify(resultado.borrador.orderCode, { tone: 'success', title: 'Borrador guardado' });
      return true;
    } finally {
      setGuardando(false);
    }
  }

  function vaciar() {
    setEditandoCodigo(null);
    setTextosRps({});
    const sinFoto = apuntarFormularioGuardado('piscinas', null);
    formularioGuardado.current = sinFoto;
    setFotoGuardada(sinFoto);
    seguimiento.marcarTocado();
    setPedido(pedidoPiscinasVacio());
  }

  useEffect(() => {
    if (!controlRef) return undefined;
    controlRef.current = {
      hayDatos: () => tieneDatosPiscinas(pedido),
      sinTocar: () => !hayTrabajo(),
      alInteractuar: seguimiento.alInteractuar,
      limpiar: () => {
        vaciar();
        return () => {
          seguimiento.marcarTocado();
          setPedido(pedido);
          setTextosRps(textosRps);
          setEditandoCodigo(editandoCodigo);
        };
      },
    };
    return () => { controlRef.current = null; };
  });

  async function limpiar() {
    if (hayTrabajo() && await askForConfirmation({
      title: '¿Limpiar la pantalla?',
      message: 'Se borran las lonas y los datos que has escrito. Lo guardado no cambia.',
      confirmLabel: 'Limpiar',
      cancelLabel: 'Conservar',
      tone: 'warning',
    }) !== 'confirm') return;
    vaciar();
    notify('Listo para un pedido nuevo.', { tone: 'success', title: 'Pantalla limpia' });
  }

  const motivoBorrador = enEdicion
    ? 'El pedido ya existe. Usa «Guardar».'
    : trayendo
      ? 'Espera a que se cargue el pedido.'
      : !pedido.orderCode.trim()
        ? 'Escribe el número de pedido.'
        : undefined;
  const motivoAbrirCorte = !pedidoValido(pedido.orderCode)
    ? 'Escribe un número de pedido válido.'
    : !flujo.hayPlano && flujo.paso.paso === 'sin-flujo'
      ? 'No hay corte disponible.'
      : !flujo.hayPlano && flujo.paso.paso === 'incompleto'
        ? flujo.paso.motivo
        : undefined;
  const motivoRegenerar = faltaCorte ?? undefined;

  const acciones = (
    <OrderActions hidden={!accionesVisibles}>
      <button
        ref={vistaPreviaRef}
        className="ghost-button"
        type="button"
        disabled={guardando || flujo.ocupado || !pedidoValido(pedido.orderCode)}
        title={!pedidoValido(pedido.orderCode) ? 'Escribe un número de pedido válido.' : undefined}
        onClick={() => setVistaPreviaAbierta(true)}
      >
        <Eye aria-hidden="true" />Vista previa
      </button>
      <MenuOpcionesPedido
        corte={flujo}
        ocupado={guardando || flujo.ocupado}
        motivoBorrador={motivoBorrador}
        motivoRegenerar={motivoRegenerar}
        guardarBorrador={guardarBorrador}
        regenerar={() => guardar(true)}
        limpiar={limpiar}
      />
      <button aria-busy={flujo.ocupado}
        type="button"
        className="ghost-button"
        disabled={guardando || flujo.ocupado || Boolean(motivoAbrirCorte)}
        title={motivoAbrirCorte}
        onClick={() => void flujo.abrir()}
      >
        <FolderOpen aria-hidden="true" />{flujo.ocupado ? 'Abriendo…' : 'Abrir corte'}
      </button>
      <button
        type="button"
        className="primary-button"
        disabled={guardando || flujo.ocupado || !pedido.orderCode.trim()}
        aria-busy={guardando}
        title={!pedido.orderCode.trim() ? 'Escribe el número de pedido.' : undefined}
        onClick={() => void guardar()}
      >
        <Save aria-hidden="true" />{guardando ? 'Guardando…' : 'Guardar'}
      </button>
    </OrderActions>
  );

  const cerrarVistaPrevia = () => {
    setVistaPreviaAbierta(false);
    requestAnimationFrame(() => vistaPreviaRef.current?.focus());
  };

  return (
    <div className="piscina-pantalla" onKeyDown={avanzarConIntro}>
      {accionesDestino ? createPortal(acciones, accionesDestino) : acciones}
      <section className="puerta-cabecera order-header panel rem-cabecera">
        <div className="order-header-group order-header-general">
          <h3>Datos del pedido</h3>
          <div className="order-header-grid">
            <div className="puerta-pedido">
              <label className="field puerta-campo">
                <span>Número de pedido</span>
                <input
                  aria-label="Número de pedido de piscinas"
                  value={pedido.orderCode}
                  placeholder="AR2600000"
                  onChange={e => setPedido(actual => ({ ...actual, orderCode: e.target.value }))}
                />
              </label>
              <button aria-busy={trayendo}
                type="button"
                className="ghost-button"
                disabled={trayendo || !pedido.orderCode.trim()}
                onClick={() => void traerDeRps()}
              >
                {trayendo ? 'Consultando…' : 'Traer de RPS'}
              </button>
            </div>
            <label className="field puerta-campo">
              <span>Cliente</span>
              <input
                aria-label="Cliente de piscinas"
                value={pedido.cabecera.cliente}
                onChange={e => actualizarCabecera({ cliente: e.target.value, clienteRps: undefined })}
              />
            </label>
            <div className="field puerta-campo">
              <label htmlFor={fechaId}>Fecha</label>
              <SelectorFecha
                id={fechaId}
                aria-label="Fecha del pedido de piscinas"
                value={pedido.cabecera.fecha}
                onChange={fecha => actualizarCabecera({ fecha })}
              />
            </div>
          </div>
        </div>
      </section>

      <EditorPiscinas
        pedido={pedido}
        cabecera={pedido.cabecera}
        tecnico={usuario}
        lonas={lonas}
        textosRps={textosRps}
        onChange={siguiente => setPedido(actual => ({ ...actual, ...siguiente }))}
      />

      {vistaPreviaAbierta && (
        <div
          ref={vistaPreviaDialogRef}
          className="pdf-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Vista previa del planteamiento"
        >
          <div className="pdf-preview-window" data-fluido="">
            <CadPaginasPuertas
              producto="piscinas"
              orderCode={pedido.orderCode.trim()}
              version={String(cadVersion)}
              desactualizadoLocal={enEdicion && JSON.stringify(pedido) !== fotoGuardada}
              motivoLocal="Has cambiado datos del formulario después de generar el DWG."
              onActualizarCorte={usuario && !faltaCorte ? () => guardar(true) : undefined}
              actualizando={guardando}
              enModal
              heading={<strong>Vista previa del planteamiento</strong>}
              actions={
                <button className="icon-button" type="button" onClick={cerrarVistaPrevia} aria-label="Cerrar vista previa">
                  <X aria-hidden="true" />
                </button>
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}

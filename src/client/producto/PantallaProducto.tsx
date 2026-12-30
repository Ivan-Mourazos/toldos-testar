import { Eye, FolderOpen, Save, X } from 'lucide-react';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Cabecera } from '../../flujoPedidos/producto.ts';
import { avanzarConIntro } from '../avanzarConIntro';
import { MenuOpcionesPedido } from '../components/MenuOpcionesPedido';
import type { AskForConfirmation, Notify } from '../components/NotificationCenter';
import { OrderActions } from '../components/OrderActions';
import { SelectorFecha } from '../components/SelectorFecha';
import { debePreguntarAlCorregir } from '../correccionPedido';
import { pedidoValido } from '../flujoCorteDwg';
import { apuntarFormularioGuardado, leerFormularioGuardado } from '../formularioGuardado';
import { useSeguimiento } from '../hooks/useSeguimiento';
import { CadPaginasPuertas } from '../puertas/CadPaginasPuertas';
import { guardarBorradorPuertas, leerBorradorPuertas } from '../puertas/borradoresPuertas';
import { useFlujoCorte } from '../puertas/flujoCorte';
import { guardarPuertas, guardarPuertasParaRevision } from '../puertas/guardarPuertas';
import type { ResumenPedido } from '../remolques/SelectorProducto';
import type { ControlPedido } from '../seguimientoPedido';
import { conTarea } from '../tareas';

// La pantalla de un pedido (número, cliente, traer de RPS, borradores, corte y guardado), igual en Piscinas y en Bolsas.
// Cada producto pone sus reglas y su editor.

export type ModoCarga = 'corregir' | 'reutilizar';
export interface PedidoPantalla { orderCode: string; cabecera: Cabecera; elementos: { id: string; input: { of: string } }[] }
export interface PedidoRps { fecha: string; cliente: Cabecera['clienteRps'] | null; avisos: string[] }

const codigoNormal = (valor: string) => valor.replace(/[.\s]/g, '').trim().toUpperCase();

type ConElementos<P extends PedidoPantalla> = { elementosEscritos(pedido: P): boolean };
export function tieneDatos<P extends PedidoPantalla>(producto: ConElementos<P>, pedido: P): boolean {
  return Boolean(pedido.orderCode.trim() || pedido.cabecera.cliente.trim() || producto.elementosEscritos(pedido));
}
export function tieneCambiosSinGuardar<P extends PedidoPantalla>(producto: ConElementos<P>, pedido: P, fotoGuardada: string | null): boolean {
  return tieneDatos(producto, pedido) && JSON.stringify(pedido) !== fotoGuardada;
}

/** Lo que distingue a un producto en esta pantalla. `E`: lo que trae RPS solo para enseñarlo. */
export interface ReglasPantalla<P extends PedidoPantalla, G, R extends PedidoRps, E> {
  tipo: 'piscinas' | 'bolsas';
  /** Como sale en los mensajes: «Piscinas». */
  nombre: string;
  /** En plural y femenino: «lonas». */
  elementos: string;
  /** Qué hacer con lo recién traído de RPS. */
  alTraer: string;
  sinExtra: E;
  vacio(): P;
  /** Algún elemento escrito, que se perdería al traer otros. */
  elementosEscritos(pedido: P): boolean;
  desdeGuardado(pedido: G, modo: ModoCarga): P;
  desdeRps(rps: R, numero: string): { pedido: P; extra: E };
  traidos(rps: R): number;
  tituloTraidos(rps: R): string;
  /** Lo que falta para abrir el corte, o null. */
  falta(pedido: P): string | null;
}

export interface PantallaProductoProps<G, R> {
  /** Para limpiar esta pantalla desde la portada. */
  controlRef?: React.RefObject<ControlPedido | null>;
  activo: boolean;
  onResumenChange: (resumen: ResumenPedido) => void;
  usuario: string;
  notify: Notify;
  askForConfirmation: AskForConfirmation;
  accionesDestino?: HTMLElement | null;
  accionesVisibles?: boolean;
  pedidoGuardadoSolicitado?: { id: number; pedido: G; modo: ModoCarga } | null;
  pedidoRpsSolicitado?: { id: number; numero: string; rps: R } | null;
  modeloInicialSolicitado?: { id: number } | null;
  onGuardado?: () => void;
  onVerGuardado?: (orderCode: string, limpiar: () => void) => void;
}

export function PantallaProducto<P extends PedidoPantalla, G extends { orderCode: string }, R extends PedidoRps, E>({
  producto,
  children,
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
}: PantallaProductoProps<G, R> & {
  /** Fijo durante toda la vida de la pantalla. */
  producto: ReglasPantalla<P, G, R, E>;
  /** El editor de los elementos, debajo de los datos del pedido. */
  children: (pantalla: { pedido: P; extra: E; cambiar: (cambios: Partial<P>) => void }) => React.ReactNode;
}) {
  const ruta = `/api/${producto.tipo}`;
  const [pedido, setPedido] = useState<P>(() => producto.vacio());
  const [extra, setExtra] = useState<E>(producto.sinExtra);
  const formularioGuardado = useRef(leerFormularioGuardado(producto.tipo));
  const [fotoGuardada, setFotoGuardada] = useState<string | null>(() => leerFormularioGuardado(producto.tipo));
  const seguimiento = useSeguimiento(pedido);
  /** Hay algo escrito que se perdería: un pedido recién abierto, o igual que el guardado, se vuelve a traer. */
  const hayTrabajo = useCallback(() => tieneCambiosSinGuardar(producto, pedido, formularioGuardado.current)
    && !seguimiento.sinTocar(), [producto, pedido, seguimiento]);
  const [editandoCodigo, setEditandoCodigo] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [trayendo, setTrayendo] = useState(false);
  const [cadVersion, setCadVersion] = useState(0);
  const [vistaPreviaAbierta, setVistaPreviaAbierta] = useState(false);
  const vistaPreviaRef = useRef<HTMLButtonElement>(null);
  const vistaPreviaDialogRef = useRef<HTMLDivElement>(null);
  const fechaId = useId();

  const enEdicion = Boolean(editandoCodigo && codigoNormal(pedido.orderCode) === codigoNormal(editandoCodigo));
  const faltaCorte = producto.falta(pedido);
  const flujo = useFlujoCorte({
    pedido,
    usuario,
    notify,
    askForConfirmation,
    activo,
    ruta: `${ruta}/borrador-corte`,
    falta: faltaCorte,
  });

  // Aviso al salir o recargar si hay cambios sin guardar.
  const hayCambios = tieneCambiosSinGuardar(producto, pedido, fotoGuardada);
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
    onResumenChange({ numero: pedido.orderCode, elementos: tieneDatos(producto, pedido) ? pedido.elementos.length : 0, cliente: pedido.cabecera.cliente });
  }, [producto, pedido, onResumenChange]);

  const ultimoModelo = useRef<number | null>(null);
  useEffect(() => {
    if (!modeloInicialSolicitado || ultimoModelo.current === modeloInicialSolicitado.id) return;
    ultimoModelo.current = modeloInicialSolicitado.id;
    void (async () => {
      if (hayTrabajo() && await askForConfirmation({
        title: `¿Empezar otro pedido de ${producto.nombre}?`,
        message: 'Se perderá el que tienes a medias.',
        confirmLabel: 'Empezar pedido',
        cancelLabel: 'Conservar formulario',
        tone: 'warning',
      }) !== 'confirm') return;
      setEditandoCodigo(null);
      setExtra(producto.sinExtra);
      const foto = apuntarFormularioGuardado(producto.tipo, null);
      formularioGuardado.current = foto;
      setFotoGuardada(foto);
      seguimiento.alCargar();
      setPedido(producto.vacio());
    })();
  }, [producto, modeloInicialSolicitado, hayTrabajo, seguimiento, askForConfirmation]);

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
        message: `Se perderá lo que tienes ahora en ${producto.nombre}.`,
        confirmLabel: 'Abrir pedido',
        cancelLabel: 'Conservar pantalla',
        tone: 'warning',
      }) !== 'confirm') return;
      const cargado = producto.desdeGuardado(guardado, modo);
      const foto = apuntarFormularioGuardado(producto.tipo, modo === 'corregir' ? JSON.stringify(cargado) : null);
      formularioGuardado.current = foto;
      setFotoGuardada(foto);
      setEditandoCodigo(modo === 'corregir' ? guardado.orderCode : null);
      setExtra(producto.sinExtra);
      seguimiento.alCargar();
      setPedido(cargado);
      notify(
        modo === 'corregir' ? 'Cambia lo que necesites y pulsa «Guardar».' : 'Cambia el número y las OF si es un pedido nuevo.',
        { tone: 'info', title: modo === 'corregir' ? `Editando ${guardado.orderCode}` : `Datos de ${guardado.orderCode} cargados` },
      );
    })();
  }, [producto, pedidoGuardadoSolicitado, pedido, hayTrabajo, seguimiento, askForConfirmation, notify]);

  const cargarDeRps = useCallback((rps: R, numero: string) => {
    const { pedido: cargado, extra: delPedido } = producto.desdeRps(rps, numero);
    setEditandoCodigo(null);
    const foto = apuntarFormularioGuardado(producto.tipo, null);
    formularioGuardado.current = foto;
    setFotoGuardada(foto);
    seguimiento.alCargar();
    setPedido(cargado);
    setExtra(delPedido);
    notify(
      producto.alTraer,
      { tone: rps.avisos.length ? 'warning' : 'success', title: producto.tituloTraidos(rps), ...(rps.avisos.length ? { details: rps.avisos } : {}) },
    );
  }, [producto, notify, seguimiento]);

  const ultimoRps = useRef<number | null>(null);
  useEffect(() => {
    if (!pedidoRpsSolicitado || ultimoRps.current === pedidoRpsSolicitado.id) return;
    ultimoRps.current = pedidoRpsSolicitado.id;
    const { numero, rps } = pedidoRpsSolicitado;
    void (async () => {
      if (hayTrabajo() && await askForConfirmation({
        title: `¿Abrir ${numero}?`,
        message: `Se perderá lo que tienes ahora en ${producto.nombre}.`,
        confirmLabel: 'Abrir pedido',
        cancelLabel: 'Conservar pantalla',
        tone: 'warning',
      }) !== 'confirm') return;
      cargarDeRps(rps, numero);
    })();
  }, [producto, pedidoRpsSolicitado, hayTrabajo, askForConfirmation, cargarDeRps]);

  const actualizarCabecera = (cambios: Partial<Cabecera>) =>
    setPedido(actual => ({ ...actual, cabecera: { ...actual.cabecera, ...cambios } }));

  async function traerDeRps() {
    const numero = pedido.orderCode.trim();
    if (!numero) return;
    setTrayendo(true);
    try {
      const borrador = await leerBorradorPuertas<{ orderCode: string; contenido: { pedido: P } }>(numero, undefined, `${ruta}/borradores`);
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
          setExtra(producto.sinExtra);
          seguimiento.alCargar();
          setPedido(borrador.contenido.pedido);
          notify(borrador.orderCode, { tone: 'info', title: 'Borrador abierto' });
          return;
        }
      }
      const respuesta = await conTarea('Buscando el pedido en RPS', numero, () => fetch(`${ruta}/rps-pedido?numero=${encodeURIComponent(numero)}`));
      const datos = await respuesta.json().catch(() => ({})) as { error?: string; pedido?: R | null };
      if (!respuesta.ok) throw new Error(datos.error || 'No se pudo consultar RPS.');
      if (!datos.pedido) {
        notify('Comprueba el número.', { tone: 'warning', title: 'Ese pedido no está en RPS' });
        return;
      }
      if (producto.traidos(datos.pedido)) {
        const nadaEscrito = !producto.elementosEscritos(pedido);
        if (nadaEscrito || await askForConfirmation({
          title: `¿Traer ${numero} de RPS?`,
          message: `Se perderán las ${producto.elementos} que tienes en pantalla.`,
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
        ? await guardarPuertasParaRevision<P, { orderCode: string }>({
            pedido, usuario, preguntar: askForConfirmation, notify, regenerar: true, rutaBase: ruta,
          })
        : await guardarPuertas<P, { orderCode: string }>({
            pedido, usuario, enEdicion, preguntar: askForConfirmation, notify, rutaBase: ruta,
          });
      if (resultado.ok) {
        onGuardado?.();
        void flujo.refrescar();
        setCadVersion(v => v + 1);
        const foto = apuntarFormularioGuardado(producto.tipo, JSON.stringify(pedido));
        formularioGuardado.current = foto;
        setFotoGuardada(foto);
        if (regenerar) {
          setEditandoCodigo(resultado.review?.orderCode ?? pedido.orderCode);
        } else {
          const limpiar = () => {
            setEditandoCodigo(null);
            setExtra(producto.sinExtra);
            const vacio = producto.vacio();
            const sinFoto = apuntarFormularioGuardado(producto.tipo, null);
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
      const resultado = await guardarBorradorPuertas<P, { orderCode: string }>({
        numero,
        pedido,
        usuario,
        confirmar: askForConfirmation,
        rutaBase: `${ruta}/borradores`,
      });
      if (!resultado.ok) {
        if (resultado.mensaje) notify(resultado.mensaje, { tone: 'error' });
        return false;
      }
      onGuardado?.();
      setEditandoCodigo(null);
      setExtra(producto.sinExtra);
      const sinFoto = apuntarFormularioGuardado(producto.tipo, null);
      formularioGuardado.current = sinFoto;
      setFotoGuardada(sinFoto);
      setPedido(producto.vacio());
      notify(resultado.borrador.orderCode, { tone: 'success', title: 'Borrador guardado' });
      return true;
    } finally {
      setGuardando(false);
    }
  }

  function vaciar() {
    setEditandoCodigo(null);
    setExtra(producto.sinExtra);
    const sinFoto = apuntarFormularioGuardado(producto.tipo, null);
    formularioGuardado.current = sinFoto;
    setFotoGuardada(sinFoto);
    seguimiento.marcarTocado();
    setPedido(producto.vacio());
  }

  useEffect(() => {
    if (!controlRef) return undefined;
    controlRef.current = {
      hayDatos: () => tieneDatos(producto, pedido),
      sinTocar: () => !hayTrabajo(),
      alInteractuar: seguimiento.alInteractuar,
      limpiar: () => {
        vaciar();
        return () => {
          seguimiento.marcarTocado();
          setPedido(pedido);
          setExtra(extra);
          setEditandoCodigo(editandoCodigo);
        };
      },
    };
    return () => { controlRef.current = null; };
  });

  async function limpiar() {
    if (hayTrabajo() && await askForConfirmation({
      title: '¿Limpiar la pantalla?',
      message: `Se borran las ${producto.elementos} y los datos que has escrito. Lo guardado no cambia.`,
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
                  aria-label={`Número de pedido de ${producto.tipo}`}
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
                aria-label={`Cliente de ${producto.tipo}`}
                value={pedido.cabecera.cliente}
                onChange={e => actualizarCabecera({ cliente: e.target.value, clienteRps: undefined })}
              />
            </label>
            <div className="field puerta-campo">
              <label htmlFor={fechaId}>Fecha</label>
              <SelectorFecha
                id={fechaId}
                aria-label={`Fecha del pedido de ${producto.tipo}`}
                value={pedido.cabecera.fecha}
                onChange={fecha => actualizarCabecera({ fecha })}
              />
            </div>
          </div>
        </div>
      </section>

      {children({ pedido, extra, cambiar: cambios => setPedido(actual => ({ ...actual, ...cambios })) })}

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
              producto={producto.tipo}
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

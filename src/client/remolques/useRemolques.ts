import { conTarea } from '../tareas';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { calcLona, type LonaInput } from '../../remolques/calc/lona.ts';
import { calcBaqueton, type BaquetonInput } from '../../remolques/calc/baqueton.ts';
import type { Material } from '../../remolques/calc/materiales-seed.ts';
import { GOMAS_SEED, type Goma } from '../../remolques/calc/goma.ts';
import { DEFAULT_PARAMS, type CalcParams } from '../../remolques/calc/params.ts';
import type { TipoPlanteamiento } from '../../remolques/store/types.ts';
import { emptyLona, emptyBaqueton, emptyGanado } from '../../remolques/entradas-vacias.ts';
import { calcGanado, type GanadoInput } from '../../remolques/calc/ganado.ts';
import { FORMA_PEDIDO_RPS, normalizarNumeroPedidoRps } from '../../remolques/rps/numero-pedido.ts';
import type { PedidoRps } from '../../remolques/rps/types.ts';
import { erroresPlanteamiento } from '../../remolques/pedidos/validar-planteamiento.ts';
import {
  estadoInicial, reducirWorkspace, type AccionWorkspace, type EstadoWorkspace,
} from '../../remolques/workspace/estado.ts';
import { guardarBorradores, leerBorradores, limpiarBorradores } from '../../remolques/workspace/borradores-locales.ts';
import {
  lineasDesdePedidoRps, planificarImportacionRps, type ModoImportacionRps, type PlanImportacionRps,
} from '../../remolques/workspace/importar-rps.ts';
import { estadoLinea, siguienteVersion, type LineaPedido } from '../../remolques/workspace/lineas.ts';
import {
  erroresVisibles as calcularErroresVisibles,
  estadoRpsVisible as calcularEstadoRpsVisible,
  lineaActiva as calcularLineaActiva,
  medidasSuficientes as calcularMedidasSuficientes,
  origenRpsActivo as calcularOrigenRpsActivo,
  pedidoRpsVisible as calcularPedidoRpsVisible,
} from '../../remolques/workspace/selectores.ts';
import type { AskForConfirmation, Notify } from '../components/NotificationCenter';
import { todayIso } from '../constants';
import { describirLineaRps, rotuloElemento } from './rotulo';
import type { PedidoRemolques } from '../../remolques/flujo/tipos.ts';
import { contenidoBorradorRemolques, cuerpoGuardar, lineasDesdePedidoGuardado, type ModoCarga } from './guardarPedido';
import type { BorradorRemolques, BorradorToldos } from '../../borradores/tipos.ts';
import { buscarBorradorAlObtener, guardarBorradorPreguntando } from '../borradores';
import { faltaParaPdf } from './vistaPrevia';
import { REMOLQUES_PARAMETERS_SAVED } from './useRemolquesParameters';
import { aplicarFichaALineas } from '../../remolques/clientes/aplicar.ts';
import type { FichaCliente } from '../../remolques/clientes/tipos.ts';
import { fichaPorCodigo } from '../../remolques/clientes/reglas.ts';
import { cambiarTipoLinea, type TipoCambiable } from '../../remolques/workspace/cambiar-tipo.ts';
import { clienteDeLinea } from './guardarEnFicha';
import { decidirFicha, notaFicha, preguntaSugerencia } from './fichaAlObtener';
import { AVISO_FICHAS_ILEGIBLES, guardarDesdePedido, leerFichas, nombreClienteRps } from './fichasClientes';
import { AVISO_SIN_CAMBIOS, guardarToldosEditable } from '../toldosEditable';
import { abrirCorteDwg } from '../abrirCorte';
import { primeraLineaInicio } from '../modelosInicio';
import { debePreguntarAlCorregir } from '../correccionPedido';
import { useSeguimiento } from '../hooks/useSeguimiento';
import { apuntarFormularioGuardado, leerFormularioGuardado } from '../formularioGuardado';

/** Pausa sin cambios tras la que se escriben los borradores en el navegador. */
const PAUSA_GUARDADO_MS = 600;

// Fecha local, la misma que usa toldos: con `toISOString()` (UTC) entre las 00:00 y las 02:00 de
// verano la cabecera y los elementos nuevos saldrían con la fecha de ayer.
const hoy = todayIso;
const firmaFormulario = (estado: Pick<EstadoRemolques, 'numeroPedido' | 'cliente' | 'fecha' | 'lineas'>) =>
  JSON.stringify([estado.numeroPedido, estado.cliente, estado.fecha, estado.lineas.map(l => [l.tipo, l.version, l.input])]);

// ── Estado ──────────────────────────────────────────────────────────────────
// Por encima del reductor de `src/remolques/workspace/estado.ts` va lo que la cabecera de
// toldos tiene y la pantalla de remolques de antes no: la fecha del pedido, que baja a la
// cabecera de cada línea (como hace `CLIENTE_CAMBIADO` con el cliente). Al obtener el pedido
// de RPS, la fecha es la de RPS; el cliente lo resuelve el reductor (lo escrito a mano manda).
export interface EstadoRemolques extends EstadoWorkspace {
  fecha: string;
}
export type AccionRemolques =
  | AccionWorkspace
  | { tipo: 'FECHA_CAMBIADA'; valor: string }
  /** «Limpiar formulario»: vuelve al pedido vacío, con la fecha de hoy. */
  | { tipo: 'PEDIDO_LIMPIADO' }
  /** Un pedido guardado que se abre para «Corregir» o «Reutilizar» (fase 5): sustituye al abierto. */
  | { tipo: 'PEDIDO_CARGADO'; numeroPedido: string; cliente: string; fecha: string; lineas: LineaPedido[] };

const conFecha = (linea: LineaPedido, fecha: string): LineaPedido => ({
  ...linea,
  input: { ...linea.input, cabecera: { ...linea.input.cabecera, fecha } },
});

/** Abrir otro número de pedido invalida los parámetros guardados del que se estaba corrigiendo. */
export function esOtroPedido(actual: string, abierto: string): boolean {
  return normalizarNumeroPedidoRps(abierto) !== normalizarNumeroPedidoRps(actual);
}

/**
 * Tras guardar solo se limpia la pantalla si sigue siendo el mismo pedido y las mismas líneas que
 * cuando empezó el guardado: si no, lo que hay en pantalla es otra cosa y no se toca.
 */
export function pantallaSigueIgual(
  ahora: { numeroPedido: string; lineas: unknown },
  alEmpezar: { numeroPedido: string; lineas: unknown },
): boolean {
  return !esOtroPedido(alEmpezar.numeroPedido, ahora.numeroPedido) && ahora.lineas === alEmpezar.lineas;
}

export function reducirRemolques(estado: EstadoRemolques, accion: AccionRemolques): EstadoRemolques {
  if (accion.tipo === 'PEDIDO_LIMPIADO') return { ...estadoInicial(), fecha: hoy() };
  if (accion.tipo === 'PEDIDO_CARGADO') {
    return {
      ...estadoInicial(),
      numeroPedido: accion.numeroPedido,
      cliente: accion.cliente,
      fecha: accion.fecha,
      lineas: accion.lineas.map((linea) => conFecha(linea, accion.fecha)),
      versionActiva: accion.lineas[0]?.version ?? null,
    };
  }
  if (accion.tipo === 'FECHA_CAMBIADA') {
    return { ...estado, fecha: accion.valor, lineas: estado.lineas.map((linea) => conFecha(linea, accion.valor)) };
  }
  const siguiente = reducirWorkspace(estado, accion);
  let fecha = estado.fecha;
  let cliente = siguiente.cliente;
  if (accion.tipo === 'PEDIDO_CAMBIADO'
    && normalizarNumeroPedidoRps(accion.valor) !== normalizarNumeroPedidoRps(estado.numeroPedido)) {
    // Otro pedido es otro trabajo: su fecha llega de sus borradores o de RPS.
    fecha = hoy();
  } else if (accion.tipo === 'BORRADORES_RECUPERADOS') {
    fecha = siguiente.lineas[0]?.input.cabecera.fecha || fecha;
    // El cliente igual que la fecha: el reductor copiado solo recupera las líneas, y sin esto
    // el campo «Cliente» de la cabecera quedaría vacío (y los elementos nuevos, sin cliente).
    // Lo escrito a mano antes de que aterricen los borradores manda.
    if (!cliente.trim()) {
      cliente = siguiente.lineas.map((linea) => linea.input.cabecera.cliente.trim()).find(Boolean) ?? cliente;
    }
  } else if (accion.tipo === 'RPS_IMPORTADO' && siguiente !== estado) {
    // Crear los elementos desde RPS trae su fecha; añadir los que faltan deja la de la cabecera,
    // que es la que ya llevan los demás. Los elementos nuevos llevan la de la cabecera.
    if (accion.modo === 'sustituir') fecha = accion.lineas[0]?.input.cabecera.fecha || fecha;
    return {
      ...siguiente,
      fecha,
      lineas: siguiente.lineas.map((linea) => (estado.lineas.includes(linea) ? linea : conFecha(linea, fecha))),
    };
  }
  return { ...siguiente, fecha, cliente };
}

// ── Catálogos (equivalente de useCatalogos) ─────────────────────────────────
// Las rutas son las de toldos-testar: /api/remolques/materiales devuelve además de dónde
// salen las bobinas ('rps' o la semilla del código) y /api/remolques/parametros los
// parámetros de cálculo de remolques.
type OrigenMateriales = 'rps' | 'semilla';

async function pedirMateriales(): Promise<{ materiales: Material[]; origen: OrigenMateriales }> {
  const respuesta = await fetch('/api/remolques/materiales', { cache: 'no-store' });
  if (!respuesta.ok) throw new Error(String(respuesta.status));
  return respuesta.json();
}

export async function pedirGomas(
  fetcher: typeof fetch = fetch,
): Promise<{ gomas: Goma[]; origen: OrigenMateriales }> {
  try {
    const respuesta = await fetcher('/api/remolques/gomas', { cache: 'no-store' });
    if (!respuesta.ok) return { gomas: GOMAS_SEED, origen: 'semilla' };
    const datos = await respuesta.json() as { gomas?: Goma[]; origen?: OrigenMateriales };
    if (!Array.isArray(datos?.gomas) || datos.gomas.length === 0) {
      return { gomas: GOMAS_SEED, origen: 'semilla' };
    }
    return { gomas: datos.gomas, origen: datos.origen === 'rps' ? 'rps' : 'semilla' };
  } catch {
    return { gomas: GOMAS_SEED, origen: 'semilla' };
  }
}

/**
 * Si ya se han leído los parámetros comunes de remolques. Hasta la primera lectura buena la pantalla
 * solo tiene los del código (DEFAULT_PARAMS), y con ellos no se guarda ni se obtiene un pedido.
 */
export type EstadoParametros = 'cargando' | 'listos' | 'error';

/** Una lectura buena los da por leídos para siempre; un fallo solo cuenta si nunca se leyeron. */
export function siguienteEstadoParametros(actual: EstadoParametros, lectura: 'ok' | 'fallo'): EstadoParametros {
  if (lectura === 'ok') return 'listos';
  return actual === 'listos' ? 'listos' : 'error';
}

const MENSAJE_CARGANDO_PARAMETROS = 'Cargando los parámetros de remolques…';
const MENSAJE_SIN_PARAMETROS = 'No se pudieron leer los parámetros de remolques: no se puede guardar.';

/**
 * Por qué no se puede guardar ni obtener el pedido todavía (`motivo`, para el título de los botones)
 * y el aviso que va en la pantalla si la lectura ha fallado. Al corregir un pedido guardado se
 * calcula con sus propios parámetros, así que los comunes no hacen falta.
 */
export function bloqueoParametros(
  estado: EstadoParametros, conParamsGuardados: boolean,
): { motivo: string | null; aviso: string | null } {
  if (conParamsGuardados || estado === 'listos') return { motivo: null, aviso: null };
  if (estado === 'error') return { motivo: MENSAJE_SIN_PARAMETROS, aviso: MENSAJE_SIN_PARAMETROS };
  return { motivo: MENSAJE_CARGANDO_PARAMETROS, aviso: null };
}

function useCatalogos() {
  const [materiales, setMateriales] = useState<Material[]>([]);
  const [origenMateriales, setOrigenMateriales] = useState<OrigenMateriales | null>(null);
  const [gomas, setGomas] = useState<Goma[]>(GOMAS_SEED);
  const [origenGomas, setOrigenGomas] = useState<OrigenMateriales | null>(null);
  const [params, setParams] = useState<CalcParams>(DEFAULT_PARAMS);
  const [estadoParams, setEstadoParams] = useState<EstadoParametros>('cargando');
  const materialesRef = useRef<Material[]>([]);

  useEffect(() => {
    pedirMateriales().then((datos) => {
      materialesRef.current = datos.materiales;
      setMateriales(datos.materiales);
      setOrigenMateriales(datos.origen);
    }).catch(() => setMateriales([]));
  }, []);

  useEffect(() => {
    let activo = true;
    void pedirGomas().then((datos) => {
      if (!activo) return;
      setGomas(datos.gomas);
      setOrigenGomas(datos.origen);
    });
    return () => { activo = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      fetch('/api/remolques/parametros', { cache: 'no-store' }).then((r) => {
        if (!r.ok) throw new Error('No se pudieron leer los parámetros de remolques.');
        return r.json();
      }).then((next) => {
        if (!active) return;
        setParams(next);
        setEstadoParams((actual) => siguienteEstadoParametros(actual, 'ok'));
      }).catch(() => {
        // Quedan los últimos conocidos; si nunca se leyeron, la pantalla avisa y no deja guardar.
        if (active) setEstadoParams((actual) => siguienteEstadoParametros(actual, 'fallo'));
      });
    };
    refresh();
    window.addEventListener(REMOLQUES_PARAMETERS_SAVED, refresh);
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 5 * 60 * 1000);
    return () => {
      active = false;
      window.removeEventListener(REMOLQUES_PARAMETERS_SAVED, refresh);
      window.removeEventListener('focus', refresh);
      window.clearInterval(timer);
    };
  }, []);

  return { materiales, origenMateriales, gomas, origenGomas, params, estadoParams, materialesRef, setMateriales };
}

/**
 * Toda la lógica de la pantalla de remolques: estado, efectos, derivados y manejadores.
 * Es el equivalente de `useWorkspace` de Remolques-TGM: guardar para revisión y abrir un pedido
 * guardado van por la API de Pedidos (fase 5); no hay dibujo que capturar ni «completar pedido».
 * `RemolquesView` se limita a pintar lo que devuelve.
 */
export function useRemolques({ usuario, notify, askForConfirmation, onGuardado, onVerGuardado, onAbrirBorradorToldos }: {
  /** El «Soy» de la web: es quien figura como «Realizado por» en las líneas nuevas. */
  usuario: string;
  notify: Notify;
  askForConfirmation: AskForConfirmation;
  /** Tras guardar para revisión: Pedidos vuelve a leer sus listas. */
  onGuardado?: () => void;
  /** Tras «Guardar»: abre el pedido en su ficha, como si se entrara de nuevo (Iván, 26/11/2026). */
  onVerGuardado?: (orderCode: string, limpiar: () => void) => void;
  /** «Abrir borrador» al obtener un número cuyo borrador es de toldos: lo abre la aplicación en Toldos. */
  onAbrirBorradorToldos?: (borrador: BorradorToldos) => void;
}) {
  const [estado, despachar] = useReducer(
    reducirRemolques,
    undefined,
    (): EstadoRemolques => ({ ...estadoInicial(), fecha: hoy() }),
  );
  const {
    numeroPedido, cliente: clientePedido, fecha, lineas, versionActiva,
    validacionIntentada, camposTocados, rps, cargandoPedido, escribiendoNumero,
  } = estado;
  const {
    materiales, origenMateriales, gomas, origenGomas, params: paramsComunes, estadoParams, materialesRef, setMateriales,
  } = useCatalogos();
  // «Corregir» un pedido guardado calcula con los parámetros con que se guardó (fase 5); lo demás,
  // con los comunes. Se vuelve a los comunes al cambiar de pedido, al limpiar y al guardar. Van con
  // el borrador del navegador de ese pedido: recargar la página los recupera con sus líneas.
  const [paramsGuardados, setParamsGuardados] = useState<CalcParams | null>(null);
  const params = paramsGuardados ?? paramsComunes;
  const [guardando, setGuardando] = useState(false);
  const [guardandoBorrador, setGuardandoBorrador] = useState(false);
  const bloqueoParams = bloqueoParametros(estadoParams, paramsGuardados !== null);
  // Para los manejadores, que no cambian de identidad con cada lectura de los parámetros.
  const bloqueoParamsRef = useRef(bloqueoParams);
  useEffect(() => { bloqueoParamsRef.current = bloqueoParams; });
  // «Abrir en Remolques» puede llegar antes que los parámetros (la pantalla se monta en ese
  // momento): el pedido pedido espera aquí y se obtiene en cuanto llegan.
  const consultaEnEspera = useRef<{ numero: string; pedidoRps?: PedidoRps } | null>(null);
  const [respuestaRpsSolicitada, setRespuestaRpsSolicitada] = useState<{ pedido: PedidoRps } | null>(null);
  const respuestaRpsAtendida = useRef<typeof respuestaRpsSolicitada>(null);

  // Aviso y confirmación llegan de la aplicación. Se guardan en una ref para que los
  // manejadores de abajo no cambien de identidad cuando cambie la de estas funciones:
  // `importarPedidoRps` alimenta el efecto de la consulta a RPS, y si cambiara en cada
  // pintado el efecto abortaría la consulta en curso.
  const notificar = useRef({ notify, askForConfirmation });
  useEffect(() => { notificar.current = { notify, askForConfirmation }; });
  const avisar = useCallback((tono: 'info' | 'error' | 'exito', texto: string) => {
    notificar.current.notify(texto, { tone: tono === 'exito' ? 'success' : tono });
  }, []);
  const confirmar = useCallback(
    (opciones: Parameters<AskForConfirmation>[0]) => notificar.current.askForConfirmation(opciones),
    [],
  );
  const alGuardar = useRef(onGuardado);
  useEffect(() => { alGuardar.current = onGuardado; });
  const alVerGuardado = useRef(onVerGuardado);
  useEffect(() => { alVerGuardado.current = onVerGuardado; });
  const alAbrirBorradorToldos = useRef(onAbrirBorradorToldos);
  useEffect(() => { alAbrirBorradorToldos.current = onAbrirBorradorToldos; });

  // El estado de este momento para lo que corre tras esperar (la consulta a RPS, la pregunta):
  // decidir con el de cuando se lanzó podría crear elementos en un pedido que ya no es el abierto.
  const estadoRef = useRef(estado);
  const formularioGuardado = useRef(leerFormularioGuardado('remolques'));
  useEffect(() => { estadoRef.current = estado; });
  const seguimiento = useSeguimiento([estado.numeroPedido, estado.cliente, estado.fecha, estado.lineas]);
  /** Hay algo escrito que se perdería: un pedido recién abierto, o igual que el guardado, se vuelve a traer. */
  const hayTrabajo = useCallback(() => {
    const actual = estadoRef.current;
    return Boolean(actual.numeroPedido.trim() || actual.cliente.trim() || actual.lineas.length > 0)
      && !seguimiento.sinTocar() && firmaFormulario(actual) !== formularioGuardado.current;
  }, [seguimiento]);
  // La consulta a RPS en curso: solo hay una, y se aborta al cambiar o limpiar el pedido.
  const consultaEnCurso = useRef<AbortController | null>(null);
  const almacen = typeof window === 'undefined' ? null : window.localStorage;
  // Un pedido cuyos borradores ya se recuperaron; evita recuperarlos otra vez
  // por encima de lo que el usuario esté escribiendo.
  const recuperados = useRef<string>('');
  // Lo mismo, pero en estado: la persistencia no puede escribir hasta que la
  // recuperación de ese pedido haya aterrizado en el reducer. Con la ref no
  // valdría —cambia dentro del mismo commit— y el primer efecto correría con
  // `lineas` vacío, borrando la clave justo antes de recuperarla.
  const [pedidoRecuperado, setPedidoRecuperado] = useState<string>('');
  const avisoBorradores = useRef(false);
  // Lo que la escritura en cola va a escribir. La pausa abre tres agujeros por los que lo
  // tecleado no llegaría nunca al navegador —navegar a otra página, cambiar de pedido y
  // cerrar la pestaña—, así que se guarda aparte para poder volcarlo de inmediato.
  const pendienteRef = useRef<{
    numeroPedido: string;
    lineas: LineaPedido[];
    versionActiva: string | null;
    paramsGuardados: CalcParams | null;
    sinTocar: boolean;
  } | null>(null);
  const clavePedido = normalizarNumeroPedidoRps(numeroPedido);

  /**
   * Escribe ya lo que la pausa tenía en cola. Es idempotente: vacía
   * `pendienteRef` al escribir, así que llamarla dos veces no escribe dos veces.
   */
  const volcar = useCallback(() => {
    const pendiente = pendienteRef.current;
    if (!pendiente) return;
    pendienteRef.current = null;
    guardarBorradores(
      almacen, pendiente.numeroPedido, pendiente.lineas, pendiente.versionActiva,
      new Date().toISOString(), pendiente.paramsGuardados, pendiente.sinTocar,
    );
  }, [almacen]);

  useEffect(() => {
    // A medio escribir, «AR.26.9977» no es otro pedido: ni se leen sus borradores ni se escriben los suyos.
    if (escribiendoNumero || recuperados.current === clavePedido) return;
    recuperados.current = clavePedido;
    // Con el campo del número vacío no hay nada que recuperar, pero sí que reiniciar el
    // rastro: si no volviera a '', vaciar el campo y reescribir el mismo número saltaría la
    // recuperación y en cambio sí correría la persistencia, con cero líneas, retirando la
    // clave. El borrador entero desaparecería sin aviso.
    const guardado = clavePedido
      ? leerBorradores(almacen, numeroPedido)
      : { lineas: [], versionActiva: null };
    if (guardado.lineas.length > 0) {
      // Lo que quedó de otro día es trabajo, salvo que entonces solo se abriera para mirarlo.
      if (guardado.sinTocar) seguimiento.alCargar();
      else seguimiento.marcarTocado();
      despachar({ tipo: 'BORRADORES_RECUPERADOS', lineas: guardado.lineas });
      // Quien cerró la pestaña editando la cuarta línea vuelve a la cuarta, no a la
      // primera. Si ya hay una línea abierta manda esa.
      if (guardado.versionActiva && !versionActiva) {
        despachar({ tipo: 'LINEA_SELECCIONADA', version: guardado.versionActiva });
      }
    }
    setPedidoRecuperado(clavePedido);
    // Se estaba corrigiendo un pedido guardado: vuelve con sus parámetros, no con los comunes.
    const paramsRecuperados = guardado.lineas.length > 0 ? guardado.paramsGuardados ?? null : null;
    setParamsGuardados((actuales) => paramsRecuperados ?? actuales);
  }, [almacen, clavePedido, escribiendoNumero, numeroPedido, seguimiento, versionActiva]);

  // Sin guardado en base de datos no hay registros del pedido que esperar: al cambiar de
  // pedido el reductor pone `cargandoPedido`, y lo único que espera son los borradores, que
  // ya se han leído arriba. Se da por cargado de inmediato (con el estado sin cargar, «+
  // Remolque» y la importación automática de RPS se negarían para siempre).
  useEffect(() => {
    if (cargandoPedido) despachar({ tipo: 'REGISTROS_CARGADOS', registros: [] });
  }, [cargandoPedido]);

  useEffect(() => {
    // Cambiar de pedido vacía las líneas y cambia el número en la misma acción: la limpieza
    // de abajo mata el temporizador del pedido anterior y nadie lo reprograma, así que lo
    // que quedó en cola se escribe aquí. Solo si es otro pedido: con la misma clave es una
    // tecla más y la pausa tiene que cumplirse.
    const pendiente = pendienteRef.current;
    if (pendiente && normalizarNumeroPedidoRps(pendiente.numeroPedido) !== clavePedido) {
      volcar();
    }
    if (!clavePedido || escribiendoNumero || pedidoRecuperado !== clavePedido) return;
    // `lineas` cambia de identidad en cada tecla: serializarlo entero en cada pulsación
    // bloquea el hilo principal. Una pausa basta, porque lo que importa es que el trabajo
    // esté escrito antes de cerrar la pestaña, no en el mismo instante.
    // Solo se mira si ha habido algún gesto: comparar el pedido entero en cada tecla sería caro.
    const sinTocar = seguimiento.recienCargado();
    pendienteRef.current = { numeroPedido, lineas, versionActiva, paramsGuardados, sinTocar };
    const temporizador = window.setTimeout(() => {
      const guardado = guardarBorradores(
        almacen, numeroPedido, lineas, versionActiva, new Date().toISOString(), paramsGuardados, sinTocar,
      );
      pendienteRef.current = null;
      // Si el navegador no deja escribir —ni siquiera haciendo sitio— el trabajo solo vive
      // en memoria y hay que decirlo.
      if (!guardado && lineas.length > 0 && !avisoBorradores.current) {
        avisoBorradores.current = true;
        avisar('error', 'Este navegador no puede guardar el borrador. No cierres la pestaña sin guardar el pedido.');
      }
    }, PAUSA_GUARDADO_MS);
    return () => window.clearTimeout(temporizador);
  }, [almacen, avisar, clavePedido, escribiendoNumero, lineas, numeroPedido, paramsGuardados, pedidoRecuperado, seguimiento, versionActiva, volcar]);

  // Cambiar de pestaña de la web o de producto desmonta la pantalla y con ella el
  // temporizador: sin esto, lo tecleado en los últimos 600 ms se perdería.
  useEffect(() => () => volcar(), [volcar]);

  // React no ejecuta limpiezas al cerrar la pestaña. `pagehide` y no `beforeunload`: el
  // segundo no se dispara de forma fiable al descargar la página hacia la caché de retroceso.
  useEffect(() => {
    window.addEventListener('pagehide', volcar);
    return () => window.removeEventListener('pagehide', volcar);
  }, [volcar]);

  const activa = useMemo(() => calcularLineaActiva(estado), [estado]);
  const input = activa?.input ?? null;
  const tipo = activa?.tipo ?? 'lona';
  // Cuando la línea abierta es del otro tipo, el respaldo vacío solo sirve para que los
  // `useMemo` de abajo reciban un objeto de la forma correcta. Va memoizado para no rehacer
  // el cálculo entero en cada pintado por un objeto que nadie mira.
  const lona = useMemo(
    () => (activa?.tipo === 'lona' ? activa.input : emptyLona()) as LonaInput,
    [activa],
  );
  const baq = useMemo(
    () => (activa?.tipo === 'baqueton' ? activa.input : emptyBaqueton()) as BaquetonInput,
    [activa],
  );
  const gan = useMemo(
    () => (activa?.tipo === 'ganado' ? activa.input : emptyGanado()) as GanadoInput,
    [activa],
  );
  const resGan = useMemo(() => calcGanado(gan), [gan]);
  const resLona = useMemo(() => calcLona(lona, params), [lona, params]);
  const resBaq = useMemo(() => calcBaqueton(baq, params), [baq, params]);
  const erroresActuales = useMemo(
    () => (input ? erroresPlanteamiento(input, params.demasiaLonaHecha) : []),
    [input, params.demasiaLonaHecha],
  );
  const erroresVisibles = calcularErroresVisibles(erroresActuales, validacionIntentada, camposTocados);
  const medidasSuficientes = input ? calcularMedidasSuficientes(input) : false;
  const estadosLinea = useMemo(
    () => Object.fromEntries(lineas.map((linea) => [linea.version, estadoLinea(linea, params.demasiaLonaHecha)])),
    [lineas, params.demasiaLonaHecha],
  );

  /** Un campo abandonado ya puede enseñar su error, sin esperar a completar. */
  const marcarCampoTocado = useCallback(
    (campo: string) => despachar({ tipo: 'CAMPO_TOCADO', campo }),
    [],
  );

  const seleccionarLinea = useCallback((version: string) => {
    if (version === versionActiva) return;
    despachar({ tipo: 'LINEA_SELECCIONADA', version });
  }, [versionActiva]);

  const nuevaLinea = useCallback((nuevoTipo: TipoPlanteamiento) => {
    if (!numeroPedido.trim()) {
      avisar('info', 'Escribe primero el número de pedido.');
      return;
    }
    if (cargandoPedido) {
      avisar('info', 'Espera a que carguen las líneas del pedido.');
      return;
    }
    const plantilla = nuevoTipo === 'lona' ? emptyLona() : nuevoTipo === 'ganado' ? emptyGanado() : emptyBaqueton();
    const version = siguienteVersion(lineas);
    const linea: LineaPedido = {
      version,
      tipo: nuevoTipo,
      input: {
        ...plantilla,
        cabecera: {
          ...plantilla.cabecera,
          numeroPedido,
          cliente: clientePedido,
          version,
          fecha,
          realizadoPor: usuario || (input?.cabecera.realizadoPor ?? ''),
          revision: input?.cabecera.revision ?? '',
        },
      },
    };
    despachar({ tipo: 'LINEA_ANADIDA', linea });
    // Las líneas van ordenadas por versión y la nueva tiene la mayor: es la última.
    avisar('info', `${rotuloElemento(linea, lineas.length)} añadido. Completa sus datos.`);
  }, [avisar, cargandoPedido, clientePedido, fecha, input, lineas, numeroPedido, usuario]);

  const eliminarLinea = useCallback(async (version: string) => {
    const indice = lineas.findIndex((item) => item.version === version);
    if (indice < 0) return;
    const rotulo = rotuloElemento(lineas[indice], indice);
    const respuesta = await confirmar({
      title: `¿Eliminar ${rotulo}?`,
      message: 'Se borra con todo lo que has escrito en él. No se puede deshacer.',
      confirmLabel: 'Eliminar',
      cancelLabel: 'Cancelar',
      tone: 'danger',
    });
    if (respuesta !== 'confirm') return;
    despachar({ tipo: 'LINEA_ELIMINADA', version });
    avisar('exito', `${rotulo} eliminado del pedido`);
  }, [avisar, confirmar, lineas]);

  /**
   * Baquetón ↔ lona alta sin salir del pedido (Iván, 29/10/2026, AR2605299: «si me lo abre como baquetón no doy
   * cambiado a lona alta sin tener que salir»). Conserva lo común y vuelve a aplicar la ficha del cliente.
   */
  const cambiarTipo = useCallback(async (version: string, nuevo: TipoCambiable) => {
    const indice = lineas.findIndex((item) => item.version === version);
    const linea = lineas[indice];
    if (!linea || linea.tipo === nuevo || linea.tipo === 'ganado') return;
    const rotulo = rotuloElemento(linea, indice);
    const destino = nuevo === 'lona' ? 'lona alta' : 'baquetón';
    const respuesta = await confirmar({
      title: `¿Pasar ${rotulo} a ${destino}?`,
      message: 'Se conservan la OF, las medidas, el material y las observaciones. Los ollaos, el perfil y las recogidas hay que revisarlos.',
      confirmLabel: `Pasar a ${destino}`,
      cancelLabel: 'Cancelar',
    });
    if (respuesta !== 'confirm') return;
    let ficha: FichaCliente | null = null;
    const cliente = clienteDeLinea(linea, estadoRef.current.numeroPedido, rps.pedido);
    if (cliente?.codigo) {
      try {
        ficha = fichaPorCodigo((await leerFichas()).fichas, cliente.codigo);
      } catch {
        avisar('info', 'No se pudieron leer las fichas de cliente. El cambio se hace sin ellas.');
      }
    }
    despachar({ tipo: 'LINEA_ANADIDA', linea: cambiarTipoLinea(linea, nuevo, ficha, params) });
    avisar('exito', `${rotulo} pasa a ${destino}. Revisa lo que falta${ficha ? `; lleva la ficha de ${ficha.nombre}` : ''}.`);
  }, [avisar, confirmar, lineas, params, rps.pedido]);

  /** Las bobinas hacen falta para proponer la de RPS; si aún no han llegado, se piden ya. */
  const asegurarMateriales = useCallback(async () => {
    if (materialesRef.current.length > 0) return materialesRef.current;
    const catalogo = await pedirMateriales().then((datos) => datos.materiales).catch(() => [] as Material[]);
    if (catalogo.length > 0) {
      materialesRef.current = catalogo;
      setMateriales(catalogo);
    }
    return catalogo;
  }, [materialesRef, setMateriales]);

  /** Si el pedido ya tiene elementos: sustituirlos, añadir solo las que faltan o dejarlo. */
  const preguntarModoImportacion = useCallback(async (
    pedido: PedidoRps, plan: PlanImportacionRps, actuales: LineaPedido[],
  ): Promise<ModoImportacionRps | null> => {
    const rotuloDe = (linea: LineaPedido) => rotuloElemento(linea, actuales.indexOf(linea));
    const details = [
      ...plan.coincidencias.map(({ existente }, i) => `${describirLineaRps(pedido.lineas[i])}: ${existente ? `ya está como ${rotuloDe(existente)}` : 'no está en el pedido'}`),
      ...plan.ajenas.map((linea) => `${rotuloDe(linea)}: no corresponde a ninguna línea de RPS`),
    ];
    const sustituir = 'Si sustituyes, se pierde lo que has escrito o corregido a mano.';
    if (plan.faltan.length > 0) {
      const f = plan.faltan.length;
      const respuesta = await confirmar({
        title: f === 1 ? 'Falta una línea de RPS en el pedido' : `Faltan ${f} líneas de RPS en el pedido`,
        message: `Añádelas sin tocar lo que ya hay o cámbialo todo por lo de RPS. ${sustituir}`,
        details,
        confirmLabel: 'Añadir solo las que faltan',
        alternativeLabel: 'Sustituir todo por RPS',
        cancelLabel: 'Cancelar',
        tone: 'warning',
      });
      return respuesta === 'confirm' ? 'anadir' : respuesta === 'alternative' ? 'sustituir' : null;
    }
    const respuesta = await confirmar({
      title: '¿Cambiar el pedido por lo de RPS?',
      message: `${plan.ajenas.length > 0 ? 'Hay elementos que no están en RPS o con otros datos' : 'Los datos no coinciden con los de RPS'}. ${sustituir}`,
      details,
      confirmLabel: 'Sustituir todo por RPS',
      cancelLabel: 'Cancelar',
      tone: 'danger',
    });
    return respuesta === 'confirm' ? 'sustituir' : null;
  }, [confirmar]);

  /**
   * La ficha del cliente del pedido (fase 3). Por su código de RPS; si no está en ninguna y el nombre
   * se parece al de una, pregunta «¿Es de la ficha …?»: «Añadir el código y aplicar» guarda el código
   * en esa ficha (con el «Soy») y la aplica. Si no se pueden leer las fichas, se obtiene sin ellas.
   */
  const fichaDelPedido = useCallback(async (pedido: PedidoRps, sigueVigente: () => boolean): Promise<FichaCliente | null> => {
    // Si ya no es la consulta de esta pantalla, no se pregunta ni se guarda nada.
    if (!sigueVigente()) return null;
    let fichas: FichaCliente[];
    try {
      const leidas = await leerFichas();
      fichas = leidas.fichas;
      if (leidas.ilegible) avisar('info', AVISO_FICHAS_ILEGIBLES);
    } catch {
      avisar('info', 'No se pudieron leer las fichas de cliente. El pedido se trae sin ellas.');
      return null;
    }
    const { ficha, sugerida } = decidirFicha(fichas, pedido.cliente);
    if (ficha || !sugerida) return ficha;
    if (!sigueVigente()) return null;
    if (await confirmar(preguntaSugerencia(sugerida, pedido)) !== 'confirm') return null;
    if (!sigueVigente()) return null;
    if (!usuario) {
      avisar('info', `Ficha de ${sugerida.nombre} aplicada. Para guardar el código en ella, elige antes «Soy».`);
      return sugerida;
    }
    try {
      await guardarDesdePedido({
        numeroPedido: pedido.numero,
        cliente: { codigo: pedido.cliente.codigo, nombre: nombreClienteRps(pedido.cliente) },
        fichaId: sugerida.id,
        claves: [],
        updatedBy: usuario,
      });
      avisar('exito', `Código ${pedido.cliente.codigo} añadido a la ficha de ${sugerida.nombre}.`);
    } catch (error) {
      avisar('error', `${error instanceof Error ? error.message : 'No se pudo guardar el código en la ficha.'} La ficha se aplica solo a este pedido.`);
    }
    return sugerida;
  }, [avisar, confirmar, usuario]);

  /**
   * El pedido de RPS convertido en elementos, uno por línea y de una vez, como los toldos al
   * obtener el pedido (Iván, 30/09/2026: antes se aplicaba cada línea a mano sobre el elemento
   * abierto). En un pedido vacío se crean sin preguntar: no hay nada que perder. Si ya tiene
   * elementos, pregunta qué hacer con ellos.
   */
  const importarPedidoRps = useCallback(async (pedido: PedidoRps, controller?: AbortController) => {
    const vigente = () => !controller || (!controller.signal.aborted && consultaEnCurso.current === controller);
    const esteMismo = () => normalizarNumeroPedidoRps(estadoRef.current.numeroPedido)
      === normalizarNumeroPedidoRps(pedido.numero);
    if (!esteMismo() || estadoRef.current.cargandoPedido) return;
    if (pedido.lineas.length === 0) {
      avisar('info', 'RPS no trae lonas de remolque en este pedido. Añádelas a mano.');
      return;
    }
    const materiales = await asegurarMateriales();
    // Mientras llegaban las bobinas se pudo cambiar de pedido, cargar uno guardado o empezar a
    // escribir: `abort()` solo corta el fetch, así que se comprueba la consulta a mano.
    if (!vigente() || !esteMismo()) return;
    // La ficha del cliente: solo rellena lo vacío y marca lo que pone «del cliente». Puede preguntar,
    // así que después se vuelve a comprobar que la consulta sigue siendo la de esta pantalla.
    const ficha = await fichaDelPedido(pedido, () => vigente() && esteMismo());
    if (!vigente() || !esteMismo()) return;
    const deRps = aplicarFichaALineas(lineasDesdePedidoRps(pedido, {
      materiales,
      params,
      realizadoPor: usuario,
      importadoEn: new Date().toISOString(),
    }), ficha, params);
    const conFicha = notaFicha(ficha, deRps);
    const actuales = estadoRef.current.lineas;
    const revisar = pedido.lineas.filter((linea) => linea.requiereRevision).length;
    const notaRevisar = revisar === 0 ? '' : revisar === 1
      ? ' Hay una línea marcada para revisar.'
      : ` Hay ${revisar} líneas marcadas para revisar.`;
    if (actuales.length === 0) {
      seguimiento.alCargar();
      despachar({ tipo: 'RPS_IMPORTADO', lineas: deRps, modo: 'sustituir' });
      avisar(revisar ? 'info' : 'exito', `${deRps.length} ${deRps.length === 1 ? 'elemento traído' : 'elementos traídos'} de RPS. Completa lo que falta en cada pestaña.${notaRevisar}${conFicha}`);
      return;
    }
    const plan = planificarImportacionRps(actuales, deRps);
    if (plan.alDia) {
      avisar('info', 'No hay nada nuevo en RPS. El pedido ya tiene los mismos datos.');
      return;
    }
    const modo = await preguntarModoImportacion(pedido, plan, actuales);
    if (!modo || !vigente() || !esteMismo()) return;
    if (modo === 'sustituir') seguimiento.alCargar();
    despachar({ tipo: 'RPS_IMPORTADO', lineas: deRps, modo });
    if (modo === 'sustituir') {
      avisar('exito', `Pedido cambiado por lo de RPS.${notaRevisar}${conFicha}`);
    } else {
      const n = plan.faltan.length;
      avisar('exito', `${n} ${n === 1 ? 'línea añadida' : 'líneas añadidas'} de RPS. Lo que ya había sigue igual.${conFicha}`);
    }
  }, [asegurarMateriales, avisar, fichaDelPedido, params, preguntarModoImportacion, seguimiento, usuario]);

  const pedidoRpsVisible = calcularPedidoRpsVisible(numeroPedido, rps.pedido);
  const origenRpsActivo = calcularOrigenRpsActivo(numeroPedido, activa);
  const estadoRpsVisible = calcularEstadoRpsVisible(numeroPedido, rps.numeroConsultado, rps.estado);

  // La consulta usa siempre la última versión de `importarPedidoRps` sin depender de su
  // identidad, que cambia con los catálogos y el usuario.
  const importarRef = useRef(importarPedidoRps);
  useEffect(() => { importarRef.current = importarPedidoRps; });

  /**
   * Consulta RPS y, al llegar, crea los elementos. Solo se llama a petición («Obtener datos del
   * pedido», «Reintentar», «Abrir en Remolques»): teclear el número no consulta nada (Iván,
   * 01/10/2026).
   */
  const consultarRps = useCallback(async (numeroEscrito: string, pedidoLeido?: PedidoRps) => {
    const numero = normalizarNumeroPedidoRps(numeroEscrito);
    if (!FORMA_PEDIDO_RPS.test(numero)) return;
    consultaEnCurso.current?.abort();
    const controller = new AbortController();
    consultaEnCurso.current = controller;
    despachar({ tipo: 'RPS_CONSULTA_INICIADA', numero });
    try {
      let payload: { pedido?: PedidoRps | null; error?: string } = { pedido: pedidoLeido };
      if (!pedidoLeido) {
        const response = await conTarea('Buscando el pedido en RPS', numero, () => fetch(`/api/remolques/rps-pedido?numero=${encodeURIComponent(numero)}`, {
          signal: controller.signal,
          cache: 'no-store',
        }));
        payload = await response.json() as typeof payload;
        if (!response.ok) throw new Error(payload.error ?? 'No se pudo consultar RPS.');
      }
      if (!payload.pedido) {
        despachar({ tipo: 'RPS_NO_ENCONTRADO' });
        return;
      }
      despachar({ tipo: 'RPS_ENCONTRADO', pedido: payload.pedido });
      await importarRef.current(payload.pedido, controller);
    } catch (error: unknown) {
      if (controller.signal.aborted) return;
      despachar({
        tipo: 'RPS_ERROR',
        mensaje: error instanceof Error ? error.message : 'No se pudo consultar RPS.',
      });
    }
  }, []);

  const cambiarNumeroPedido = (valor: string) => {
    // Empezado sin número (desde la portada): escribirlo no es cambiar de pedido.
    if (lineas.length > 0 && (escribiendoNumero || !clavePedido)) {
      despachar({ tipo: 'NUMERO_ESCRITO', valor });
      return;
    }
    // Otro número es otro pedido: la consulta que siguiera en curso ya no le sirve, ni los
    // parámetros del pedido que se estaba corrigiendo.
    if (normalizarNumeroPedidoRps(valor) !== clavePedido) {
      consultaEnCurso.current?.abort();
      consultaEnEspera.current = null;
      setParamsGuardados(null);
    }
    despachar({ tipo: 'PEDIDO_CAMBIADO', valor });
  };
  /** Al salir del campo, el número ya es el del pedido: se guarda con él, junto a lo que tuviera a medias. */
  const terminarNumeroPedido = () => {
    if (!escribiendoNumero) return;
    despachar({ tipo: 'NUMERO_TERMINADO', borradores: clavePedido ? leerBorradores(almacen, numeroPedido).lineas : [] });
  };
  const cambiarClientePedido = (valor: string) => despachar({ tipo: 'CLIENTE_CAMBIADO', valor });
  const cambiarFechaPedido = (valor: string) => despachar({ tipo: 'FECHA_CAMBIADA', valor });

  const cambiarInput = (entrada: LonaInput | BaquetonInput | GanadoInput) =>
    despachar({ tipo: 'INPUT_CAMBIADO', input: entrada });

  /**
   * «Obtener datos del pedido» (y «Reintentar»): consulta RPS aunque ya se hubiera consultado y,
   * al llegar, crea los elementos; si el pedido ya tiene, pregunta antes.
   */
  const obtenerDatosPedido = useCallback((numero?: string, pedidoLeido?: PedidoRps) => {
    const pedido = numero ?? estadoRef.current.numeroPedido;
    // Los elementos de RPS se calculan con los parámetros: sin leerlos, no. Si aún están
    // llegando, se obtiene al llegar; si fallaron, se dice.
    const { motivo, aviso } = bloqueoParamsRef.current;
    if (motivo) {
      if (aviso) avisar('error', aviso);
      else consultaEnEspera.current = { numero: pedido, pedidoRps: pedidoLeido };
      return;
    }
    void consultarRps(pedido, pedidoLeido);
  }, [avisar, consultarRps]);

  useEffect(() => {
    if (!consultaEnEspera.current) return;
    // Si la lectura de parámetros falla con un pedido en espera, se dice y se suelta: si no,
    // saldría más tarde, por sorpresa, en la siguiente lectura buena.
    if (bloqueoParams.aviso) {
      consultaEnEspera.current = null;
      avisar('error', bloqueoParams.aviso);
      return;
    }
    if (bloqueoParams.motivo) return;
    const pedido = consultaEnEspera.current;
    consultaEnEspera.current = null;
    void consultarRps(pedido.numero, pedido.pedidoRps);
  }, [bloqueoParams.motivo, bloqueoParams.aviso, avisar, consultarRps]);

  /** El buscador abre el pedido; si ya leyó RPS, se aprovecha esa respuesta. */
  const abrirPedido = useCallback((numero: string, pedidoLeido?: PedidoRps) => {
    if (esOtroPedido(estadoRef.current.numeroPedido, numero)) {
      consultaEnCurso.current?.abort();
      setParamsGuardados(null);
    }
    seguimiento.alCargar();
    despachar({ tipo: 'PEDIDO_CAMBIADO', valor: numero });
    // La respuesta del buscador se importa tras actualizar el número en el estado.
    // Pasa por las mismas protecciones y espera los parámetros antes de crear elementos.
    if (pedidoLeido) setRespuestaRpsSolicitada({ pedido: pedidoLeido });
    else obtenerDatosPedido(numero);
  }, [obtenerDatosPedido, seguimiento]);

  useEffect(() => {
    if (!respuestaRpsSolicitada || respuestaRpsAtendida.current === respuestaRpsSolicitada) return;
    if (cargandoPedido) return;
    respuestaRpsAtendida.current = respuestaRpsSolicitada;
    if (esOtroPedido(numeroPedido, respuestaRpsSolicitada.pedido.numero)) return;
    obtenerDatosPedido(numeroPedido, respuestaRpsSolicitada.pedido);
  }, [cargandoPedido, numeroPedido, obtenerDatosPedido, respuestaRpsSolicitada]);

  /**
   * «Limpiar formulario»: pedido, cliente, fecha y elementos vuelven a vacío y se borra el
   * borrador del navegador de ese pedido. Con datos, pregunta antes (como en toldos). Primero se
   * vacía la cola de escritura: si no, el guardado pendiente lo volvería a escribir.
   */
  const hayDatos = useCallback(() => {
    const actual = estadoRef.current;
    return Boolean(actual.numeroPedido.trim() || actual.cliente.trim() || actual.lineas.length > 0);
  }, []);

  const limpiarFormulario = useCallback(async ({ preguntar = true }: { preguntar?: boolean } = {}) => {
    if (preguntar && hayTrabajo()) {
      const respuesta = await confirmar({
        title: '¿Limpiar el formulario?',
        message: 'Se borra lo que has escrito. Lo guardado en Pedidos no cambia.',
        confirmLabel: 'Limpiar formulario',
        cancelLabel: 'Volver al pedido',
        tone: 'danger',
      });
      if (respuesta !== 'confirm') return;
    }
    consultaEnCurso.current?.abort();
    consultaEnEspera.current = null;
    pendienteRef.current = null;
    limpiarBorradores(almacen, estadoRef.current.numeroPedido);
    setParamsGuardados(null);
    seguimiento.marcarTocado();
    despachar({ tipo: 'PEDIDO_LIMPIADO' });
    if (preguntar) avisar('exito', 'Formulario limpio. Listo para un pedido nuevo.');
  }, [almacen, avisar, confirmar, hayTrabajo, seguimiento]);

  /** Limpia sin preguntar, desde la portada, y devuelve cómo dejarlo como estaba. */
  const limpiarConVuelta = useCallback(() => {
    const { numeroPedido: numero, cliente, fecha: fechaPedido, lineas: suyas, versionActiva: activaAntes } = estadoRef.current;
    void limpiarFormulario({ preguntar: false });
    return () => {
      seguimiento.marcarTocado();
      setParamsGuardados(paramsGuardados);
      despachar({ tipo: 'PEDIDO_CARGADO', numeroPedido: numero, cliente, fecha: fechaPedido, lineas: suyas });
      if (activaAntes) despachar({ tipo: 'LINEA_SELECCIONADA', version: activaAntes });
    };
  }, [limpiarFormulario, paramsGuardados, seguimiento]);

  /**
   * «Guardar para revisión» (fase 5): solo con todos los elementos completos. Si el pedido ya está en
   * Pedidos, se aplican las decisiones comunes de mantener o regenerar el corte. Guardado, la pantalla queda para un pedido nuevo y se
   * borra el borrador del navegador de ese pedido, como en toldos.
   */
  const guardar = useCallback(async (regenerar = false) => {
    const actual = estadoRef.current;
    const estados = Object.fromEntries(actual.lineas.map((linea) => [linea.version, estadoLinea(linea, params.demasiaLonaHecha)]));
    const falta = faltaParaPdf(actual.lineas, estados);
    if (falta) {
      notificar.current.notify(falta, { tone: 'warning', title: 'Falta esto para guardar' });
      return;
    }
    // Nunca con los parámetros del código: hasta leer los comunes, no se guarda.
    if (bloqueoParamsRef.current.motivo) {
      notificar.current.notify(bloqueoParamsRef.current.motivo, { tone: 'warning', title: 'Sin parámetros' });
      return;
    }
    setGuardando(true);
    try {
        const cuerpo = cuerpoGuardar(actual.lineas, params, usuario, true);
        const datos = await guardarToldosEditable({ ...cuerpo, ...(regenerar ? { decisionCorte: 'regenerar', confirmOverwrite: true } : {}) }, confirmar,
          () => abrirCorteDwg({ ruta: '/api/remolques/borrador-corte', orderCode: actual.numeroPedido, cuerpo, usuario, preguntar: confirmar,
            notify: notificar.current.notify, editable: true }), '/api/remolques/pedidos/guardar-registro');
        if (!datos) return;
        if (datos.unchanged) {
          notificar.current.notify(AVISO_SIN_CAMBIOS, { tone: 'info', title: 'Sin cambios' });
          return;
        }
        alGuardar.current?.();
        if (regenerar) {
          formularioGuardado.current = apuntarFormularioGuardado('remolques', firmaFormulario(actual));
          notificar.current.notify(`${datos.review?.orderCode ?? actual.numeroPedido}. Revísalo antes de seguir.`, { tone: 'success', title: 'Corte regenerado' });
          return;
        }
        if (!pantallaSigueIgual(estadoRef.current, actual)) {
          // Mientras se guardaba se cambió o cargó otro pedido: la pantalla no se toca.
          notificar.current.notify(`${datos.review?.orderCode ?? actual.numeroPedido}. Lo que tienes ahora en pantalla sigue igual.`, { tone: 'success', title: 'Pedido guardado' });
          return;
        }
        limpiarBorradores(almacen, actual.numeroPedido);
        const limpiar = () => {
          consultaEnCurso.current?.abort();
          pendienteRef.current = null;
          setParamsGuardados(null);
          despachar({ tipo: 'PEDIDO_LIMPIADO' });
        };
        const codigo = datos.review?.orderCode ?? actual.numeroPedido;
        notificar.current.notify(`${codigo} está en Pedidos.`, { tone: 'success', title: 'Pedido guardado' });
        if (alVerGuardado.current) alVerGuardado.current(codigo, limpiar);
        else limpiar();
        return;
    } catch (error) {
      avisar('error', error instanceof Error ? error.message : 'No se pudo guardar el pedido.');
    } finally {
      setGuardando(false);
    }
  }, [almacen, avisar, confirmar, params, usuario]);

  /**
   * Abre en la pantalla un pedido guardado (desde Pedidos). «Corregir» lo trae tal cual y con sus
   * parámetros; «Reutilizar» lo trae como un pedido nuevo con los parámetros actuales. Lo guardado
   * manda: el borrador del navegador de ese pedido se borra para que no se mezcle con él.
   */
  const cargarPedidoGuardado = useCallback(async (pedido: PedidoRemolques, modo: ModoCarga) => {
    const actual = estadoRef.current;
    if (modo === 'reutilizar' || debePreguntarAlCorregir(actual.numeroPedido, pedido.numeroPedido, hayTrabajo())) {
      const respuesta = await confirmar(modo === 'corregir'
        ? {
            title: `¿Editar ${pedido.orderCode}?`,
            message: 'Se perderá lo que tienes en el formulario.',
            confirmLabel: 'Editar pedido',
            cancelLabel: 'Conservar formulario',
            tone: 'warning',
          }
        : {
            title: `¿Reutilizar los datos de ${pedido.orderCode}?`,
            message: 'Se perderá lo que tienes en el formulario. Trae también el número y las OF: cámbialos si es un pedido nuevo.',
            confirmLabel: 'Reutilizar datos',
            cancelLabel: 'Conservar formulario',
            tone: 'warning',
          });
      if (respuesta !== 'confirm') return;
    }
    consultaEnCurso.current?.abort();
    consultaEnEspera.current = null;
    // Lo tecleado en el pedido que había (si es otro) se escribe ya en su borrador, como al cambiar
    // de pedido; lo que quedara en cola del mismo pedido se descarta: manda lo guardado.
    const pendiente = pendienteRef.current;
    if (pendiente && normalizarNumeroPedidoRps(pendiente.numeroPedido) !== normalizarNumeroPedidoRps(pedido.numeroPedido)) {
      volcar();
    }
    pendienteRef.current = null;
    limpiarBorradores(almacen, pedido.numeroPedido);
    const fecha = modo === 'corregir' ? (pedido.summary.orderDate || hoy()) : hoy();
    const lineas = lineasDesdePedidoGuardado(pedido, modo, usuario, fecha).map(l => conFecha(l, fecha));
    formularioGuardado.current = apuntarFormularioGuardado('remolques', modo === 'corregir' ? firmaFormulario({ numeroPedido: pedido.numeroPedido, cliente: pedido.summary.customer, fecha, lineas }) : null);
    setParamsGuardados(modo === 'corregir' ? pedido.params : null);
    seguimiento.alCargar();
    despachar({
      tipo: 'PEDIDO_CARGADO',
      numeroPedido: pedido.numeroPedido,
      cliente: pedido.summary.customer,
      fecha,
      lineas,
    });
    avisar(modo === 'corregir' ? 'info' : 'exito', modo === 'corregir'
      ? `Editando ${pedido.orderCode}. Cambia lo que necesites y pulsa «Guardar».`
      : `Datos de ${pedido.orderCode} cargados. Cambia el número y las OF si es un pedido nuevo.`);
  }, [almacen, avisar, confirmar, hayTrabajo, seguimiento, usuario, volcar]);

  /**
   * «Guardar borrador» (diseño 01/10/2026): deja el pedido a medias en el servidor, aunque esté
   * incompleto. Con número y «Soy». Guardado, la pantalla queda para un pedido nuevo y se borra el
   * borrador del navegador de ese pedido, como tras «Guardar para revisión». No espera a los
   * parámetros comunes: el borrador lleva las líneas, no los resultados.
   */
  /** Devuelve si la pantalla ha quedado libre: guardado y limpio. */
  const guardarBorrador = useCallback(async (): Promise<boolean> => {
    const actual = estadoRef.current;
    if (!actual.numeroPedido.trim()) {
      notificar.current.notify('Indica el número de pedido para guardar el borrador.', { tone: 'warning', title: 'Falta el número' });
      return false;
    }
    if (!usuario) {
      notificar.current.notify('Elige quién eres en «Soy» antes de guardar el borrador.', { tone: 'warning' });
      return false;
    }
    setGuardandoBorrador(true);
    try {
      const resultado = await guardarBorradorPreguntando({
        numero: actual.numeroPedido,
        cuerpo: { kind: 'remolques', savedBy: usuario, contenido: contenidoBorradorRemolques(actual, paramsGuardados) },
        confirmar,
      });
      if (!resultado.ok) {
        if (resultado.mensaje) avisar('error', resultado.mensaje);
        return false;
      }
      alGuardar.current?.();
      if (!pantallaSigueIgual(estadoRef.current, actual)) {
        notificar.current.notify(`${resultado.borrador.orderCode}. Lo que tienes ahora en pantalla sigue igual.`, { tone: 'success', title: 'Borrador guardado' });
        return false;
      }
      consultaEnCurso.current?.abort();
      consultaEnEspera.current = null;
      pendienteRef.current = null;
      limpiarBorradores(almacen, actual.numeroPedido);
      setParamsGuardados(null);
      despachar({ tipo: 'PEDIDO_LIMPIADO' });
      notificar.current.notify(resultado.borrador.orderCode, { tone: 'success', title: 'Borrador guardado' });
      return true;
    } finally {
      setGuardandoBorrador(false);
    }
  }, [almacen, avisar, confirmar, paramsGuardados, usuario]);

  /**
   * Abre un borrador del servidor en la pantalla («Seguir con el borrador» o «Abrir borrador»). Si la
   * pantalla tiene datos y `preguntar`, pregunta antes. Manda lo del servidor: el borrador del
   * navegador de ese pedido se borra para que no se mezcle; lo de otro pedido en cola se escribe ya.
   */
  const cargarBorrador = useCallback(async (borrador: BorradorRemolques, { preguntar = true }: { preguntar?: boolean } = {}) => {
    if (preguntar && hayTrabajo()) {
      const respuesta = await confirmar({
        title: `¿Seguir con el borrador de ${borrador.orderCode}?`,
        message: 'Se perderá lo que tienes ahora en Remolques.',
        confirmLabel: 'Seguir con el borrador',
        cancelLabel: 'Conservar formulario',
        tone: 'warning',
      });
      if (respuesta !== 'confirm') return;
    }
    const { contenido } = borrador;
    consultaEnCurso.current?.abort();
    consultaEnEspera.current = null;
    const pendiente = pendienteRef.current;
    if (pendiente && normalizarNumeroPedidoRps(pendiente.numeroPedido) !== normalizarNumeroPedidoRps(contenido.numeroPedido)) {
      volcar();
    }
    pendienteRef.current = null;
    limpiarBorradores(almacen, contenido.numeroPedido);
    setParamsGuardados(contenido.paramsGuardados ?? null);
    seguimiento.alCargar();
    despachar({
      tipo: 'PEDIDO_CARGADO',
      numeroPedido: contenido.numeroPedido,
      cliente: contenido.cliente,
      fecha: contenido.fecha || hoy(),
      lineas: contenido.lineas,
    });
    avisar('info', `Borrador de ${borrador.orderCode} abierto. Cuando esté listo, pulsa «Guardar».`);
  }, [almacen, avisar, confirmar, hayTrabajo, seguimiento, volcar]);

  /**
   * El botón «Obtener datos del pedido» (y «Reintentar»): si el número tiene borrador, pregunta
   * «Abrir borrador» / «Empezar de cero»; si no, obtiene el pedido de RPS como siempre.
   */
  const buscandoBorrador = useRef(false);
  const obtenerDatosPulsado = useCallback(async () => {
    // Un doble clic no abre dos preguntas ni lanza dos consultas.
    if (buscandoBorrador.current) return;
    buscandoBorrador.current = true;
    try {
      const numero = estadoRef.current.numeroPedido;
      const respuesta = await buscarBorradorAlObtener(numero, 'remolques', confirmar);
      // Mientras se esperaba, la pantalla pasó a otro pedido: la respuesta ya no es de este.
      if (esOtroPedido(numero, estadoRef.current.numeroPedido)) return;
      if (respuesta.accion === 'cancelar') return;
      if (respuesta.accion === 'abrir') {
        // De remolques, aquí mismo; de toldos, lo abre la aplicación en Toldos. Si la pantalla ya tiene
        // líneas, se pregunta antes de sustituirlas (con solo el número escrito no hay nada que perder).
        const { borrador } = respuesta;
        if (borrador.kind === 'remolques') await cargarBorrador(borrador, { preguntar: estadoRef.current.lineas.length > 0 });
        else alAbrirBorradorToldos.current?.(borrador);
        return;
      }
      obtenerDatosPedido(numero);
    } finally {
      buscandoBorrador.current = false;
    }
  }, [cargarBorrador, confirmar, obtenerDatosPedido]);

  const empezarConTipo=useCallback(async(tipo:'lona'|'baqueton'|'ganado')=>{
    const actual=estadoRef.current;
    if(hayTrabajo()&&await confirmar({
      title:'¿Empezar otro pedido de Remolques?',message:'Se perderá el que tienes a medias.',
      confirmLabel:'Empezar pedido',cancelLabel:'Conservar formulario',tone:'warning',
    })!=='confirm')return;
    consultaEnCurso.current?.abort();consultaEnEspera.current=null;pendienteRef.current=null;
    limpiarBorradores(almacen,actual.numeroPedido);setParamsGuardados(null);
    const fecha=hoy();
    seguimiento.alCargar();
    despachar({tipo:'PEDIDO_CARGADO',numeroPedido:'',cliente:'',fecha,lineas:[primeraLineaInicio(tipo,fecha,usuario)]});
  },[almacen,confirmar,hayTrabajo,seguimiento,usuario]);

  return {
    estado,
    empezarConTipo,
    materiales,
    origenMateriales,
    gomas,
    origenGomas,
    params,
    guardando,
    guardandoBorrador,
    /** Se está corrigiendo un pedido guardado con sus parámetros (no los comunes). */
    conParamsGuardados: paramsGuardados !== null,
    /** Sin los parámetros comunes leídos: por qué no se guarda ni se obtiene el pedido, y el aviso. */
    bloqueoParams,
    // derivados
    lineaActiva: activa,
    estadosLinea,
    tipo,
    lona,
    baq,
    gan,
    input,
    resGan,
    resLona,
    resBaq,
    erroresVisibles,
    medidasSuficientes,
    pedidoRpsVisible,
    origenRpsActivo,
    estadoRpsVisible,
    // manejadores
    cambiarNumeroPedido,
    terminarNumeroPedido,
    cambiarClientePedido,
    cambiarFechaPedido,
    cambiarInput,
    seleccionarLinea,
    eliminarLinea,
    cambiarTipo,
    nuevaLinea,
    obtenerDatosPedido,
    abrirPedido,
    hayDatos,
    limpiarFormulario,
    limpiarConVuelta,
    hayTrabajo,
    alInteractuar: seguimiento.alInteractuar,
    guardar,
    cargarPedidoGuardado,
    guardarBorrador,
    cargarBorrador,
    obtenerDatosPulsado,
    marcarCampoTocado,
  };
}

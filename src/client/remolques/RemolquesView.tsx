import React from 'react';
import { useContenidoFluido } from '../hooks/useContenidoFluido';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, BookUser, FolderOpen, Save } from 'lucide-react';
import { MenuOpcionesPedido } from '../components/MenuOpcionesPedido';
import { OrderActions } from '../components/OrderActions';
import { OrderEmptyState } from '../components/OrderEmptyState';
import type { ResumenPedido } from './SelectorProducto';
import type { PedidoRps } from '../../remolques/rps/types.ts';
import type { PedidoRemolques } from '../../remolques/flujo/tipos.ts';
import type { BorradorRemolques, BorradorToldos } from '../../borradores/tipos.ts';
import type { AskForConfirmation, Notify } from '../components/NotificationCenter';
import { CabeceraPedido } from './CabeceraPedido';
import { DibujoElemento } from './DibujoElemento';
import { DibujoGanado } from './DibujoGanado';
import { FormularioBaqueton } from './FormularioBaqueton';
import { FormularioGanado } from './FormularioGanado';
import { FormularioLona } from './FormularioLona';
import { OrigenRpsElemento } from './OrigenRps';
import { PestanasElementos } from './PestanasElementos';
import { pantallaGanchos, ResultadosBaqueton, ResultadosGanado, ResultadosLona } from './Resultados';
import { rotuloElemento } from './rotulo';
import { VistaPreviaPdf } from './VistaPreviaPdf';
import { avisoCorteAMano } from './CorteRemolques';
import { entradaCorte, useVistaCorteRemolques, VistaPreviaCorte } from './VistaPreviaCorte';
import { useFlujoCorteDwg } from '../flujoCorteDwg';
import { CadPaginasPuertas } from '../puertas/CadPaginasPuertas';
import { faltaParaPdf } from './vistaPrevia';
import type { ModoCarga } from './guardarPedido';
import { useRemolques } from './useRemolques';
import { GuardarEnFicha } from './VentanaGuardarEnFicha';
import { clienteDeLinea } from './guardarEnFicha';
import { useGuardarEnFicha } from './useGuardarEnFicha';

// Nuevo pedido de remolques (fase 2a de la unificación): cabecera, importación de RPS,
// pestañas de elementos y, debajo, el editor del elemento activo: el formulario a la izquierda
// (con «Listo» / «Falta: …» debajo) y, a la derecha, el render 3D o el dibujo de siempre y los resultados.
/** Lo que App necesita de esta pantalla para cambiar de pedido sin perder lo que haya en ella. */
export type ControlRemolques = {
  hayDatos: () => boolean;
  numeroPedido: () => string;
  guardarBorrador: () => Promise<boolean>;
  limpiar: () => Promise<void>;
};

export function RemolquesView({ controlRef, usuario, notify, askForConfirmation, pedidoSolicitado, limpiarSolicitado = 0, pedidoGuardadoSolicitado, onGuardado, onVerGuardado, borradorSolicitado, onAbrirBorradorToldos, accionesDestino, accionesVisibles = true, onResumenChange, onLimpiar, modeloInicialSolicitado }: {
  modeloInicialSolicitado?:{id:number;tipo:'lona'|'baqueton'|'ganado'}|null;
  usuario: string;
  notify: Notify;
  askForConfirmation: AskForConfirmation;
  /** Pedido que Toldos manda abrir aquí («Abrir en Remolques»); `id` distingue una petición de la siguiente. */
  controlRef?: React.RefObject<ControlRemolques | null>;
  pedidoSolicitado?: { numero: string; id: number; pedidoRps?: PedidoRps } | null;
  /** Contador de pulsaciones de «Limpiar» (el botón está en la barra de la página): cada subida pide limpiar el formulario. */
  limpiarSolicitado?: number;
  /** Un pedido guardado que Pedidos manda abrir aquí («Corregir» o «Reutilizar datos», fase 5). */
  pedidoGuardadoSolicitado?: { id: number; pedido: PedidoRemolques; modo: ModoCarga } | null;
  /** Tras «Guardar para revisión»: Pedidos vuelve a leer sus listas. */
  onGuardado?: () => void;
  onVerGuardado?: (orderCode: string, limpiar: () => void) => void;
  /** Un borrador que la aplicación manda abrir aquí (Pedidos › «Seguir con el borrador», o desde Toldos). */
  borradorSolicitado?: { id: number; borrador: BorradorRemolques; preguntar: boolean } | null;
  /** «Abrir borrador» de un número cuyo borrador es de toldos. */
  onAbrirBorradorToldos?: (borrador: BorradorToldos) => void;
  accionesDestino?: HTMLElement | null;
  accionesVisibles?: boolean;
  onResumenChange?: (resumen: ResumenPedido) => void;
  onLimpiar?: () => void;
}) {
  const ws = useRemolques({ usuario, notify, askForConfirmation, onGuardado, onVerGuardado, onAbrirBorradorToldos });
  const { hayDatos, guardarBorrador, limpiarFormulario: limpiarPantalla } = ws;
  const numeroActual = ws.estado.numeroPedido;
  React.useEffect(() => {
    if (!controlRef) return undefined;
    controlRef.current = {
      hayDatos,
      numeroPedido: () => numeroActual,
      guardarBorrador,
      limpiar: () => limpiarPantalla({ preguntar: false }),
    };
    return () => { controlRef.current = null; };
  }, [controlRef, guardarBorrador, hayDatos, limpiarPantalla, numeroActual]);
  const ultimoModelo=React.useRef<number|null>(null);
  const { empezarConTipo }=ws;
  React.useEffect(()=>{
    if(!modeloInicialSolicitado||ultimoModelo.current===modeloInicialSolicitado.id)return;
    ultimoModelo.current=modeloInicialSolicitado.id;
    void empezarConTipo(modeloInicialSolicitado.tipo);
  },[modeloInicialSolicitado,empezarConTipo]);
  // Solo se atiende cada petición una vez: repetirla pisaría lo que se escriba después. Abrir
  // el pedido desde Toldos es pedirlo a propósito: crea sus elementos como «Obtener datos del
  // pedido» y, si ya tenía, pregunta.
  const ultimoPedidoSolicitado = React.useRef<number | null>(null);
  const { abrirPedido } = ws;
  React.useEffect(() => {
    if (!pedidoSolicitado || ultimoPedidoSolicitado.current === pedidoSolicitado.id) return;
    ultimoPedidoSolicitado.current = pedidoSolicitado.id;
    abrirPedido(pedidoSolicitado.numero, pedidoSolicitado.pedidoRps);
  }, [abrirPedido, pedidoSolicitado]);
  // Lo que ya valía al montarse no cuenta: solo las pulsaciones nuevas.
  const limpiezaAtendida = React.useRef(limpiarSolicitado);
  const { limpiarFormulario } = ws;
  React.useEffect(() => {
    if (limpiezaAtendida.current === limpiarSolicitado) return;
    limpiezaAtendida.current = limpiarSolicitado;
    void limpiarFormulario();
  }, [limpiarFormulario, limpiarSolicitado]);
  // Igual con los pedidos guardados que manda Pedidos: cada petición, una vez.
  const ultimoGuardadoSolicitado = React.useRef<number | null>(null);
  const { cargarPedidoGuardado } = ws;
  React.useEffect(() => {
    if (!pedidoGuardadoSolicitado || ultimoGuardadoSolicitado.current === pedidoGuardadoSolicitado.id) return;
    ultimoGuardadoSolicitado.current = pedidoGuardadoSolicitado.id;
    void cargarPedidoGuardado(pedidoGuardadoSolicitado.pedido, pedidoGuardadoSolicitado.modo);
  }, [cargarPedidoGuardado, pedidoGuardadoSolicitado]);
  // Y con los borradores: cada petición, una vez.
  const ultimoBorradorSolicitado = React.useRef<number | null>(null);
  const { cargarBorrador } = ws;
  React.useEffect(() => {
    if (!borradorSolicitado || ultimoBorradorSolicitado.current === borradorSolicitado.id) return;
    ultimoBorradorSolicitado.current = borradorSolicitado.id;
    void cargarBorrador(borradorSolicitado.borrador, { preguntar: borradorSolicitado.preguntar });
  }, [cargarBorrador, borradorSolicitado]);
  const {
    numeroPedido, cliente, fecha, lineas, versionActiva, cargandoPedido, rps,
  } = ws.estado;
  const { lineaActiva, estadosLinea, lona, baq, resLona, resBaq, params } = ws;
  const hayPedido = Boolean(numeroPedido.trim());
  const indiceActivo = lineaActiva ? lineas.indexOf(lineaActiva) : -1;
  const estadoActivo = lineaActiva ? estadosLinea[lineaActiva.version] : null;
  // La hoja de taller solo sale con todos los elementos completos (fase 4).
  const faltaPdf = faltaParaPdf(lineas, estadosLinea);
  // «Guardar en la ficha del cliente» (fase 3): solo con un cliente de RPS en el elemento o en pantalla.
  const fichaCliente = useGuardarEnFicha({ usuario, numeroPedido, pedidoRps: rps.pedido, params, notify });
  const clienteActivo = lineaActiva ? clienteDeLinea(lineaActiva, numeroPedido, rps.pedido) : null;
  // Solo comunica los datos del rótulo; el pedido y sus operaciones siguen en este editor.
  // El corte del pedido, calculado solo (pestaña «Corte» junto al dibujo), y su flujo con el DWG en la barra de arriba,
  // como en toldos y puertas: Vista previa · Más opciones · Abrir corte · Guardar (Iván, 25/11/2026).
  const faltaOfCorte = lineas.some(l => !l.input.cabecera.ordenFabricacion?.trim()
    || l.input.cabecera.ordenFabricacion.trim().toUpperCase() === 'SIN OF');
  const ofsPedido = lineas
    .map((l) => l.input.cabecera.ordenFabricacion?.trim() ?? '')
    .filter((of) => Boolean(of) && of.toUpperCase() !== 'SIN OF');
  const bloqueoCorte = faltaOfCorte ? 'Falta la OF de algún elemento' : ws.bloqueoParams.motivo ?? faltaPdf;
  const entrada = entradaCorte(lineas, params);
  const vistaCorte = useVistaCorteRemolques(lineas.length ? entrada : '', lineas.length ? bloqueoCorte : 'Añade un elemento');
  const flujo = useFlujoCorteDwg({ base: '/api/remolques/borrador-corte', codigo: numeroPedido, entrada,
    cuerpo: () => JSON.parse(entrada) as Record<string, unknown>, aplica: bloqueoCorte ? lineas.length > 0 : Boolean(vistaCorte.actual?.datos?.cortes.length),
    falta: bloqueoCorte, usuario, notify, askForConfirmation, activo: accionesVisibles && lineas.length > 0, editable: true });
  const regenerar = async () => {
    await ws.guardar(true);
    await flujo.refrescar();
  };
  const tieneCorte = flujo.hayPlano || Boolean(vistaCorte.actual?.datos?.cortes.length);
  const avisoAMano = bloqueoCorte ? null : avisoCorteAMano(vistaCorte.actual?.datos);
  const [derecha, setDerecha] = React.useState<'dibujo' | 'corte'>('dibujo');
  const elementoFluido=useContenidoFluido<HTMLElement>(String(versionActiva));
  const dibujoFluido=useContenidoFluido(derecha);
  React.useEffect(() => {
    onResumenChange?.({ numero: numeroPedido, elementos: lineas.length });
  }, [numeroPedido, lineas.length, onResumenChange]);
  const acciones = (
    <OrderActions hidden={!accionesVisibles}>
      {avisoAMano && <span className="flujo-corte-paso" role="status" title={avisoAMano}>{avisoAMano}</span>}
      <VistaPreviaPdf label="Vista previa" lineas={lineas} params={ws.conParamsGuardados ? params : undefined}
        bloqueo={faltaPdf} notify={notify}
        dibujoCad={hayPedido && tieneCorte ? (accionesModal) => <CadPaginasPuertas
          producto="remolques"
          orderCode={numeroPedido.trim()}
          onActualizarCorte={usuario && !bloqueoCorte ? regenerar : undefined}
          actualizando={ws.guardando}
          enModal
          heading={<strong>Vista previa del planteamiento</strong>}
          actions={accionesModal}
        /> : undefined} />
      <MenuOpcionesPedido corte={flujo} ocupado={ws.guardando || ws.guardandoBorrador || flujo.ocupado}
        motivoBorrador={ws.conParamsGuardados ? 'El pedido ya está en Pedidos. Usa «Guardar».' : !hayPedido ? 'Escribe el número de pedido.' : !usuario ? 'Elige quién eres en «Soy».' : undefined}
        motivoRegenerar={bloqueoCorte ?? (!tieneCorte ? 'Este pedido no tiene corte.' : undefined)}
        guardarBorrador={ws.guardarBorrador} regenerar={regenerar} limpiar={onLimpiar ?? ws.limpiarFormulario} />
      <button type="button" className="ghost-button" disabled={ws.guardando || flujo.ocupado || ['incompleto', 'sin-flujo'].includes(flujo.paso.paso)}
        title={flujo.paso.paso === 'incompleto' ? flujo.paso.motivo : flujo.paso.paso === 'sin-flujo' ? (lineas.length ? 'Este pedido no tiene lona que cortar.' : 'Añade un elemento.') : undefined}
        onClick={() => void flujo.abrir()}>
        <FolderOpen aria-hidden="true" />{flujo.ocupado ? 'Abriendo…' : 'Abrir corte'}
      </button>
      <button type="button" className="primary-button rem-guardar-boton"
        disabled={lineas.length === 0 || Boolean(faltaPdf) || ws.guardando || ws.guardandoBorrador || Boolean(ws.bloqueoParams.motivo)}
        aria-busy={ws.guardando} title={ws.bloqueoParams.motivo ?? faltaPdf ?? undefined}
        onClick={() => void ws.guardar()}>
        <Save aria-hidden="true" />{ws.guardando ? 'Guardando…' : 'Guardar'}
      </button>
    </OrderActions>
  );

  return (
    <>
      {accionesDestino ? createPortal(acciones, accionesDestino) : acciones}
      <section className="workbench">
        <CabeceraPedido
          numeroPedido={numeroPedido}
          cliente={cliente}
          fecha={fecha}
          cargando={cargandoPedido}
          onNumeroPedidoChange={ws.cambiarNumeroPedido}
          onClienteChange={ws.cambiarClientePedido}
          onFechaChange={ws.cambiarFechaPedido}
          estadoRps={ws.estadoRpsVisible}
          pedidoRps={ws.pedidoRpsVisible}
          errorRps={rps.error}
          lineas={lineas}
          onConsultarRps={() => void ws.obtenerDatosPulsado()}
          bloqueoConsulta={ws.bloqueoParams.motivo}
        />
        {ws.origenMateriales === 'semilla' && (
          <p className="rem-aviso-materiales" role="status">
            RPS no ha respondido con las bobinas: se usa la lista de lonas incluida en la aplicación.
          </p>
        )}
        {ws.bloqueoParams.aviso && (
          <p className="rem-aviso-materiales" role="alert">{ws.bloqueoParams.aviso}</p>
        )}
        {ws.conParamsGuardados && (
          <p className="rem-aviso-materiales rem-aviso-params" role="status">
            Se usan los parámetros guardados con el pedido.
          </p>
        )}
      </section>

      <PestanasElementos
        lineas={lineas}
        estadosLinea={estadosLinea}
        versionActiva={versionActiva}
        puedeAnadir={hayPedido && !cargandoPedido}
        onSeleccionar={ws.seleccionarLinea}
        onEliminar={(version) => void ws.eliminarLinea(version)}
        onNuevo={ws.nuevaLinea}
        vistas={<div className="tira-3d rem-vistas" role="group" aria-label="Ver junto al formulario">
          {(['dibujo', 'corte'] as const).map((v) => <button type="button" key={v} className={`pestana ${derecha === v ? 'pestana-activa' : ''}`}
            aria-pressed={derecha === v} onClick={() => setDerecha(v)}>{v === 'dibujo' ? 'Dibujo' : 'Corte del pedido'}</button>)}
        </div>}
        pie={lineas.length > 0 && faltaPdf
          ? <p className="rem-pdf-falta" role="status">Para la vista previa del PDF falta: {faltaPdf}</p>
          : null}
      />

      {lineaActiva ? (
        <section ref={elementoFluido} className="panel-vidrio rem-editor" aria-label={`Editor de ${rotuloElemento(lineaActiva, indiceActivo)}`}>
          <header className="rem-editor-cabecera">
            <div>
              <p className="rem-editor-etiqueta">Editando dentro de {numeroPedido}</p>
              <h2>{rotuloElemento(lineaActiva, indiceActivo)}</h2>
            </div>
            {(lineaActiva.tipo === 'lona' || lineaActiva.tipo === 'baqueton') && (
              <button type="button" className="ghost-button"
                title={lineaActiva.tipo === 'baqueton' ? 'Es lona alta (p. ej. «ARQUILLOS»): pasarlo sin salir del pedido' : 'Es baquetón (p. ej. «PLANA»): pasarlo sin salir del pedido'}
                onClick={() => void ws.cambiarTipo(lineaActiva.version, lineaActiva.tipo === 'baqueton' ? 'lona' : 'baqueton')}>
                <ArrowLeftRight aria-hidden="true" />
                {lineaActiva.tipo === 'baqueton' ? 'Pasar a lona alta' : 'Pasar a baquetón'}
              </button>
            )}
            {clienteActivo && (
              <button type="button" className="ghost-button rem-ficha-boton"
                disabled={!usuario || fichaCliente.ocupado} aria-busy={fichaCliente.ocupado}
                title={usuario ? `Guardar en la ficha de ${clienteActivo.alias || clienteActivo.nombre}` : 'Elige «Soy» para guardar en la ficha del cliente.'}
                onClick={() => void fichaCliente.abrir(lineaActiva)}>
                <BookUser aria-hidden="true" />
                Guardar en la ficha del cliente
              </button>
            )}
          </header>
          {ws.origenRpsActivo && <OrigenRpsElemento origen={ws.origenRpsActivo} />}
          {lineaActiva.delCliente && (
            <p className="rem-nota-ficha" role="note">
              Con la ficha de {lineaActiva.delCliente.ficha}: lo marcado «del cliente» viene de ella. Lo que cambies, manda.
            </p>
          )}
          <div className="rem-editor-cuerpo">
            <div className="rem-editor-izquierda">
              {lineaActiva.tipo === 'lona' ? (
                // key: los «Sí» pulsados a mano en el formulario son de cada elemento, no pasan al siguiente.
                <FormularioLona key={lineaActiva.version} input={lona} materiales={ws.materiales} params={params}
                  errores={ws.erroresVisibles} metrosTela={ws.medidasSuficientes ? resLona.metrosTela : 0}
                  ofsPedido={ofsPedido} delCliente={lineaActiva.delCliente?.campos}
                  onChange={ws.cambiarInput} onCampoTocado={ws.marcarCampoTocado}
                  onConfirm={askForConfirmation} />
              ) : lineaActiva.tipo === 'ganado' ? (
                <FormularioGanado input={ws.gan} materiales={ws.materiales} errores={ws.erroresVisibles}
                  metrosTela={ws.medidasSuficientes ? ws.resGan.metrosTela : 0} ofsPedido={ofsPedido}
                  onChange={ws.cambiarInput} onCampoTocado={ws.marcarCampoTocado} />
              ) : (
                <FormularioBaqueton input={baq} materiales={ws.materiales} params={params} errores={ws.erroresVisibles}
                  metrosTela={ws.medidasSuficientes ? resBaq.metrosTela : 0} ofsPedido={ofsPedido} refuerzosPorDefecto={/PAMILAKAN/i.test(cliente ?? '')}
                  delCliente={lineaActiva.delCliente?.campos}
                  onChange={ws.cambiarInput} onCampoTocado={ws.marcarCampoTocado} />
              )}
              {/* Todavía no se guarda nada: lo que importa es si el elemento está listo. */}
              <p className={`rem-editor-estado${estadoActivo?.lista ? ' is-ok' : ''}`} role="status">
                {estadoActivo?.lista ? 'Listo.' : `Falta: ${estadoActivo?.falta}`}
              </p>
            </div>
            {/* Los editores de «A medida» y «Según ganchos» viven aquí, fuera de los formularios, y el onBlur
                de éstos no los alcanza. Este manejador (focusout burbujea) marca el campo como tocado al salir
                de cualquier casilla, o del «Medido al revés»: la casilla trae su data-campo o, si no, el
                editor lo declara en data-campo-grupo. Sin esto el error de bloqueo nunca llegaría a verse. */}
            <div
              className="rem-editor-derecha"
              ref={dibujoFluido}
              onBlur={(evento) => {
                const destino = evento.target as HTMLElement;
                const campo = destino.dataset.campo
                  ?? destino.closest<HTMLElement>('[data-campo-grupo]')?.dataset.campoGrupo;
                if (campo) ws.marcarCampoTocado(campo);
              }}
            >
              {/* El render 3D (fase 2b) y, de respaldo, el dibujo de la web de remolques (DibujoElemento,
                  el mismo que el del pedido guardado abierto en Pedidos). */}
              {derecha === 'corte' ? <VistaPreviaCorte vista={vistaCorte} /> : <>
              {lineaActiva.tipo === 'ganado'
                ? <DibujoGanado modelo={ws.gan.ganado} medidas={ws.gan.medidasCal} cantidad={ws.gan.cantidad} />
                : <DibujoElemento params={params} elemento={lineaActiva.tipo === 'lona'
                  ? { tipo: 'lona', input: lona, res: resLona }
                  : { tipo: 'baqueton', input: baq, res: resBaq }} />}
              {/* Los resultados, en su caja con scroll bajo el dibujo: el dibujo no se va (Iván, 26/10/2026). */}
              <div className="rem-resultados-scroll">
              {ws.medidasSuficientes && lineaActiva.tipo === 'lona' ? (
                <ResultadosLona
                  res={resLona}
                  modoOllaos={lona.modoOllaos}
                  primerOllao={lona.primerOllao ?? params.primerOllao}
                  primerOllaoCabezas={lona.primerOllaoCabezas}
                  errorOllaos={ws.erroresVisibles.ollaosManuales}
                  onOllaosChange={(ollaosManuales) => ws.cambiarInput({ ...lona, ollaosManuales })}
                  ganchos={pantallaGanchos(lona, ws.erroresVisibles.ganchos,
                    (ganchos, ganchosAlReves) => ws.cambiarInput({ ...lona, ganchos, ganchosAlReves }))}
                />
              ) : ws.medidasSuficientes && lineaActiva.tipo === 'ganado' ? (
                <ResultadosGanado res={ws.resGan} cantidad={ws.gan.cantidad} />
              ) : ws.medidasSuficientes && lineaActiva.tipo === 'baqueton' ? (
                <ResultadosBaqueton
                  res={resBaq}
                  modoOllaos={baq.modoOllaos}
                  primerOllao={baq.primerOllao ?? params.primerOllao}
                  primerOllaoCabezas={baq.primerOllaoCabezas}
                  errorOllaos={ws.erroresVisibles.ollaosManuales}
                  onOllaosChange={(ollaosManuales) => ws.cambiarInput({ ...baq, ollaosManuales })}
                  ganchos={pantallaGanchos(baq, ws.erroresVisibles.ganchos,
                    (ganchos, ganchosAlReves) => ws.cambiarInput({ ...baq, ganchos, ganchosAlReves }))}
                />
              ) : (
                <p className="rem-vacio-resultado">
                  Completa las medidas necesarias para calcular los paños y el reparto de ollaos.
                </p>
              )}
              </div>
              </>}
            </div>
          </div>
        </section>
      ) : (
        <OrderEmptyState title={hayPedido ? 'Añade el primer elemento del pedido' : 'Abre un pedido para empezar'}>
            {hayPedido
              ? 'Usa «+ Remolque» o «+ Baquetón». Cada uno queda dentro de este pedido.'
              : 'Busca el pedido arriba para traer sus líneas, o escribe su número en Datos del pedido para empezar a mano.'}
        </OrderEmptyState>
      )}
      {fichaCliente.abierta && (
        <GuardarEnFicha abierta={fichaCliente.abierta} usuario={usuario} numeroPedido={numeroPedido}
          ocupado={fichaCliente.ocupado} onGuardar={(claves) => void fichaCliente.guardar(claves)} onCerrar={fichaCliente.cerrar} />
      )}
    </>
  );
}

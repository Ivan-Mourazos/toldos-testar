import { bajo, MAX_ACABADO } from '../../remolques/calc/bastilla.ts';
import { errorChaflanConAguas, esquinaChaflan } from "../../remolques/geometry/chaflan.ts";
import React, { useId, useRef, useState } from 'react';
import type { AskForConfirmation } from '../components/NotificationCenter';
import { aguasLongitudinales, CONTORNO_LONGITUDINAL_PENDIENTE, contornoAutomatico, solapeSoldadura, type LonaInput } from '../../remolques/calc/lona.ts';
import type { Material } from '../../remolques/calc/materiales-seed.ts';
import { GOMAS_SEED, metrosGomaCalculados, type Goma } from '../../remolques/calc/goma.ts';
import { ajusteContorno, DEFAULT_PARAMS, PERFILES, type CalcParams } from '../../remolques/calc/params.ts';
import { CampoMaterial, CampoNum, CampoSelect, CampoSiNo, CampoTexto, MarcaDelCliente, PasoFormulario } from './Campos';
import { CampoGoma } from './CampoGoma';
import {
  conMedidaDelante, hayValoresDetras, radiosOpcionales, sinDetras, sinRadios, tieneDetras, tieneRadios,
} from './medidasOpcionales';
import { ObservationLines } from '../components/ObservationLines';
import { avanzarConIntro } from '../avanzarConIntro';
import { MODOS_OLLAOS, opcionesConEtiqueta } from './opciones';
import { AvisoOllaosAdaptados } from './AvisoOllaosAdaptados';
import { InputDecimal } from './InputDecimal';
import { DialogoOllaos } from './Resultados';
import { conAguasDelPedido, sinAltoDelPedido } from '../../remolques/calc/alto-sin-aguas.ts';
import {
  AVISO_VELCRO_PUERTA, CIERRES_PUERTA_LATERAL, esCierrePuertaLateral, medidasSolapasPuerta,
  textoVelcroPuerta, VELCRO_PUERTA_POR_DEFECTO, type PuertaLateralInput,
} from '../../remolques/calc/puerta-lateral.ts';

// Formulario de la lona de remolque: los mismos campos, opciones, orden y avisos que el de la
// web de remolques (`FormularioLona.tsx`). Sin «Realizado por»: lo pone «Soy» al crear la línea.

const fmt = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 });

function Contorno({ name, label, escrito, valor, calculado, faltaDato, error, anchoDoble = false, onChange, onCalcular }: {
  name: string; label: string; escrito: boolean; valor: number; calculado: number | null; faltaDato: string | null;
  error?: string; anchoDoble?: boolean; onChange: (v: number) => void; onCalcular: () => void;
}) {
  const [editar, setEditar] = useState(false);
  const foco = useRef<'campo' | 'boton' | null>(null);
  const id = useId();
  const manual = editar || escrito;
  const accion = manual ? 'Volver al cálculo' : 'Escribir a mano';
  const difiere = escrito && calculado != null && fmt(calculado) !== fmt(valor);

  return (
    <div className={`${manual ? 'form-campo' : 'dato-calculado'} rem-contorno${anchoDoble ? ' rem-span-2' : ''}`}>
      <span id={id}>{label}</span>
      {manual ? (
        <InputDecimal
          ref={(campo) => {
            if (campo && foco.current === 'campo') {
              foco.current = null;
              campo.focus();
            }
          }}
          name={name}
          data-campo={name}
          aria-labelledby={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          value={escrito ? valor || undefined : undefined}
          onValor={(v) => onChange(v ?? 0)}
        />
      ) : <output aria-labelledby={id}>{valor > 0 ? fmt(valor) : '—'}</output>}
      <small>
        {manual ? `Escrito a mano${difiere ? `; la web calcula ${fmt(calculado)}` : ''}` : faltaDato ? `Introduce el ${faltaDato} para calcularlo`
          : valor > 0 ? <span className="rem-contorno-origen">Calculado por la web</span>
          : 'Completa las medidas para calcularlo'}
        {error && <span id={`${id}-error`} className="rem-error">{error}</span>}
        <button type="button" className="rem-enlace" aria-label={`${accion} · ${label}`}
          ref={(boton) => {
            if (boton && !manual && foco.current === 'boton') {
              foco.current = null;
              boton.focus();
            }
          }}
          onClick={() => {
            foco.current = manual ? 'boton' : 'campo';
            setEditar(!manual);
            if (manual) onCalcular();
          }}>
          {accion}
        </button>
      </small>
    </div>
  );
}

/** Cliente que pide el alto sin aguas (AR2605676): de dónde sale el alto, o que faltan las aguas. */
function AvisoAltoSinAguas({ input }: { input: LonaInput }) {
  const base = input.altoSinAguas!.delante;
  const aguas = input.aguas ?? 0;
  return aguas > 0
    ? <p className="rem-nota rem-span-4" role="status">Su pedido da el alto sin aguas: {fmt(base)} + {fmt(aguas)} de aguas = {fmt(base + aguas)}.</p>
    : <p className="field-hint-warn rem-span-4" role="status">Su pedido da el alto sin aguas ({fmt(base)}): escribe las aguas de su pedido (lo que va tras «p.», p. ej. «Arquillo p.8») y se suman al alto.</p>;
}
const ETIQUETAS_RADIO = {
  radioCumbrera: 'Radio cumbrera',
  radioHombro: 'Radio hombro',
  radioChaflanAbajo: 'Radio abajo',
  radioChaflanArriba: 'Radio arriba',
} as const;
const PERFILES_VISIBLES = PERFILES.map(({ value, label }) => ({ value, label }));
const CIERRES_PUERTA = [
  { value: '', label: 'Sin elegir' },
  ...Object.entries(CIERRES_PUERTA_LATERAL).map(([value, label]) => ({ value, label })),
];

function CamposPuertaLateral({ puerta, cambiar, errores }: {
  puerta?: PuertaLateralInput;
  cambiar: (v: PuertaLateralInput | undefined) => void;
  errores: Record<string, string>;
}) {
  const editar = <K extends keyof PuertaLateralInput,>(campo: K, valor: PuertaLateralInput[K]) =>
    cambiar({ ...puerta, [campo]: valor });
  const elegirCierre = (v: string) => {
    if (v === 'velcro') cambiar({ ...VELCRO_PUERTA_POR_DEFECTO, ...puerta, cierre: v });
    else editar('cierre', esCierrePuertaLateral(v) ? v : undefined);
  };
  const solapas = puerta?.cierre === 'velcro' ? medidasSolapasPuerta(puerta) : null;
  return (
    <div className="rem-rejilla rem-rejilla-4 rem-span-4">
      <CampoSiNo name="puertaLateral" label="Puerta lateral" value={Boolean(puerta)}
        onChange={(v) => cambiar(v ? puerta ?? {} : undefined)} />
      <div className="rem-span-4" hidden={!puerta}>
        {puerta && (
          <div className="rem-rejilla rem-rejilla-3" role="group" aria-label="Medidas y cierre de la puerta lateral">
            <CampoSelect name="puertaLateral.lado" label="Lado visto desde atrás" value={puerta.lado ?? ''}
              opciones={[{ value: 'derecho', label: 'Derecho (cuneta)' }, { value: 'izquierdo', label: 'Izquierdo' }]}
              sinElegir="Elige el lado" error={errores['puertaLateral.lado']}
              onChange={(v) => editar('lado', v === 'derecho' ? 'derecho' : 'izquierdo')} />
            <CampoSelect name="puertaLateral.desde" label="Medir desde" value={puerta.desde ?? ''}
              opciones={[{ value: 'delante', label: 'Delante' }, { value: 'detras', label: 'Detrás' }]}
              sinElegir="Elige la esquina" error={errores['puertaLateral.desde']}
              onChange={(v) => editar('desde', v === 'delante' ? 'delante' : 'detras')} />
            <CampoNum name="puertaLateral.distancia" label="Distancia desde la esquina (cm)" value={puerta.distancia ?? 0}
              error={errores['puertaLateral.distancia']} onChange={(v) => editar('distancia', v || undefined)} />
            <CampoNum name="puertaLateral.ancho" label="Ancho puerta (cm)" value={puerta.ancho ?? 0}
              error={errores['puertaLateral.ancho']} onChange={(v) => editar('ancho', v || undefined)} />
            <CampoNum name="puertaLateral.alto" label="Alto puerta (cm)" value={puerta.alto ?? 0}
              error={errores['puertaLateral.alto']} onChange={(v) => editar('alto', v || undefined)} />
            <CampoSelect name="puertaLateral.cierre" label="Cierre de la puerta" value={puerta.cierre ?? ''}
              opciones={CIERRES_PUERTA} error={errores['puertaLateral.cierre']}
              onChange={elegirCierre} />
            {solapas && <>
              <CampoNum name="puertaLateral.solapas.largo" label="Largo terminado de solapas (cm)" value={solapas.largo}
                error={errores['puertaLateral.solapas.largo']} onChange={(v) => editar('solapas', { ...puerta.solapas, largo: v })} />
              <CampoNum name="puertaLateral.solapas.ancho" label="Ancho terminado de solapas (cm)" value={solapas.ancho}
                error={errores['puertaLateral.solapas.ancho']} onChange={(v) => editar('solapas', { ...puerta.solapas, ancho: v })} />
              <CampoNum name="puertaLateral.anchoVelcro" label="Ancho del velcro (cm)" value={puerta.anchoVelcro ?? 0}
                onChange={(v) => editar('anchoVelcro', v)} />
              <CampoTexto name="puertaLateral.colorVelcro" label="Color del velcro" value={puerta.colorVelcro ?? ''}
                onChange={(v) => editar('colorVelcro', v)} />
              {!textoVelcroPuerta(puerta) && <p className="field-hint-warn rem-span-2" role="status">{AVISO_VELCRO_PUERTA}</p>}
            </>}
          </div>
        )}
      </div>
    </div>
  );
}

export function elegirBastilla(input: LonaInput, valor: string, params: CalcParams): LonaInput {
  if (valor !== 'doble') return { ...input, bastillaAbajo: 'normal', ollao: 'normal', ollaoAcabado: undefined };
  const doble: LonaInput = { ...input, bastillaAbajo: 'doble', ollao: 'grande' };
  if (input.bastillaAbajo === 'doble') return doble;
  // AR2606053: antes de existir la doble, sus 11 cm se metían a mano en el contorno (391,4 en vez de 380,4).
  // Al elegirla los suma la web: si lo escrito es justo eso, vuelve al cálculo para no contarlos dos veces.
  const yaSumada = (escrito: number | undefined, atras: boolean) => {
    const calculado = contornoAutomatico(input, params.demasiaLonaHecha, atras);
    return (escrito ?? 0) > 0 && calculado != null && Math.abs(escrito! - calculado - 2 * bajo(doble).extra) < 0.05;
  };
  return {
    ...doble,
    ...(yaSumada(input.contorno, false) ? { contorno: undefined, contornoScad: undefined } : {}),
    ...(yaSumada(input.contornoAtras, true) ? { contornoAtras: undefined } : {}),
  };
}

export function FormularioLona({ input, materiales, gomas = GOMAS_SEED, params, errores = {}, metrosTela = 0, ofsPedido, delCliente = [], onChange, onCampoTocado, onConfirm }: {
  input: LonaInput;
  materiales: Material[];
  gomas?: Goma[];
  /** Metros de tela que pide este elemento: el stock de la bobina avisa si no llegan. */
  metrosTela?: number;
  ofsPedido?: readonly string[];
  params?: CalcParams;
  errores?: Record<string, string>;
  onChange: (i: LonaInput) => void;
  onCampoTocado?: (campo: string) => void;
  /** Campos que puso la ficha del cliente (marca «del cliente»). */
  delCliente?: readonly string[];
  /** Para preguntar antes de borrar las medidas que esconde un «No»; sin él se borran sin preguntar. */
  onConfirm?: AskForConfirmation;
}) {
  const dc = (campo: string) => delCliente.includes(campo);
  const p = params ?? DEFAULT_PARAMS;
  const longitudinal = aguasLongitudinales(input);
  const porPlano = input.tipoPerfil === 'TIPO 04' && input.modoChaflan === 'plano-aguas';
  const errorPlano = porPlano ? errorChaflanConAguas(input) : null;
  // El chaflán del remolque: los radios marcados son los de la lona terminada (Iván, 11/11/2026),
  // y el remolque lleva medio centímetro menos (la mitad de la demasía).
  const medioDemasia = (input.demasiaLonaHecha ?? p.demasiaLonaHecha) / 2;
  const radioRemolque = (radio?: number) => ((radio ?? 0) > 0 ? Math.max(radio! - medioDemasia, 0) : 0);
  const esquina = porPlano && !errorPlano ? esquinaChaflan({
    ancho: input.ancho, alto: input.altoDelante, modoChaflan: 'plano-aguas',
    anchoPlanoSuperior: input.anchoPlanoSuperior, aguas: input.aguas,
    radioAbajo: radioRemolque(input.radioChaflanAbajo), radioArriba: radioRemolque(input.radioChaflanArriba),
  }) : null;
  const RECOGIDAS = opcionesConEtiqueta(p.recogidas.map((r) => r.nombre));
  const { extra } = bajo(input);
  const ajuste = ajusteContorno(p, input.tipoPerfil, {
    abajo: input.radioChaflanAbajo, arriba: input.radioChaflanArriba,
  }) + 2 * extra;
  // Escrito: el que teclea el técnico (o el SCAD de un pedido viejo). Si no hay, el campo lleva el que calcula la
  // web, que es el que se usa (Iván, 21/10/2026; calcLona hace lo mismo).
  const contornoLegacy = input.contorno == null && (input.contornoScad ?? 0) > 0;
  const contornoEscrito = (input.contorno ?? 0) > 0 || contornoLegacy;
  // Los «Sí» pulsados a mano sin nada escrito todavía; con medidas ya escritas el Sí sale solo.
  // El de los radios se recuerda con el perfil en el que se pulsó: otro perfil tiene otros radios.
  const [detrasPedido, setDetrasPedido] = useState(false);
  const [radiosPedidosEn, setRadiosPedidosEn] = useState<LonaInput['tipoPerfil']>('');
  const verDetras = tieneDetras(input) || detrasPedido;
  const camposRadio = radiosOpcionales(input.tipoPerfil);
  const verRadios = tieneRadios(input) || (radiosPedidosEn !== '' && radiosPedidosEn === input.tipoPerfil);
  // El contorno se desarrolla sobre la LONA HECHA (ancho + demasía), no sobre el remolque
  // pedido: validado contra la línea rosa del CAD de oficina técnica. El de detrás, igual con el
  // ancho y el alto de detrás (cero = igual que delante).
  const contornoExacto = contornoAutomatico(input, p.demasiaLonaHecha);
  // Al cambiar de bastilla el contorno puede volver al cálculo (elegirBastilla): el campo empieza de nuevo y no se queda abierto y vacío.
  const bastillaContorno = input.bastillaAbajo ?? 'normal';
  const contornoAtrasExacto = contornoAutomatico(input, p.demasiaLonaHecha, true);
  const contornoVisible = (input.contorno ?? 0) > 0
    ? input.contorno!
    : contornoLegacy ? Math.max((input.contornoScad ?? 0) + 2 * extra - ajuste, 0) : contornoExacto ?? 0;
  const contornoAtrasEscrito = (input.contornoAtras ?? 0) > 0;
  const contornoAtrasVisible = contornoAtrasEscrito ? input.contornoAtras! : contornoAtrasExacto ?? 0;
  const faltaDato = porPlano && errorPlano ? 'plano, las aguas y los radios' : input.tipoPerfil === 'TIPO 04' && !porPlano && !(input.chaflan ?? 0)
    ? 'chaflán'
    : input.tipoPerfil === 'TIPO 05' && !(input.radioEsquina ?? 0)
      ? 'radio'
      : null;
  const set = <K extends keyof LonaInput>(k: K, v: LonaInput[K]) => onChange({ ...input, [k]: v });
  const setCab = (k: keyof LonaInput['cabecera'], v: string) =>
    onChange({ ...input, cabecera: { ...input.cabecera, [k]: v } });
  // Pasar a No borra lo que se esconde, para que nada se calcule con un dato que no se ve; si
  // había algo escrito, antes se pregunta.
  const quitar = async (conValores: boolean, pregunta: { title: string; message: string }, borrar: () => void) => {
    if (conValores && onConfirm) {
      const eleccion = await onConfirm({ ...pregunta, confirmLabel: 'Quitar', cancelLabel: 'Mantener', tone: 'warning' });
      if (eleccion !== 'confirm') return;
    }
    borrar();
  };
  const cambiarDetras = (si: boolean) => {
    if (si) { setDetrasPedido(true); return; }
    void quitar(hayValoresDetras(input), {
      title: 'Quitar las medidas de detrás',
      message: 'Se borran el ancho, el alto y el contorno de detrás, y la lona se calcula igual delante que detrás.',
    }, () => { setDetrasPedido(false); onChange(sinDetras(input)); });
  };
  const cambiarRadios = (si: boolean) => {
    if (si) { setRadiosPedidosEn(input.tipoPerfil); return; }
    void quitar(tieneRadios(input), {
      title: 'Quitar los radios',
      message: 'Se borran los radios y las aristas quedan vivas.',
    }, () => { setRadiosPedidosEn(''); onChange(sinRadios(input)); });
  };
  return (
    // El onBlur de React es focusout, que sí burbujea: un solo manejador cubre todos los campos
    // leyendo el data-campo que ya llevan. Así los avisos salen al salir del campo, no al teclear.
    <div
      className="rem-form"
      onKeyDown={avanzarConIntro}
      onBlur={(evento) => {
        const destino = evento.target as HTMLElement;
        const campo = destino.dataset.campo ?? destino.closest<HTMLElement>('[data-campo-grupo]')?.dataset.campoGrupo;
        if (campo) onCampoTocado?.(campo);
      }}
    >
      {/* Reparto del ancho (Iván, 01/10/2026): los números cortos, de cuatro en fila; lo largo (el
          material, las recogidas con nombre largo, las observaciones) a su ancho y entero, sin «…».
          La O.F. y la cantidad juntas arriba: las dos vienen de la línea de RPS. */}
      <PasoFormulario titulo="Datos del remolque" columnas={4}>
        <CampoTexto name="ordenFabricacion" label="O.F." value={input.cabecera.ordenFabricacion ?? ''} onChange={(v) => setCab('ordenFabricacion', v)} />
        <CampoNum name="cantidad" error={errores.cantidad} label="Cantidad" value={input.cantidad} onChange={(v) => set('cantidad', v)} />
      </PasoFormulario>

      {/* Las medidas del remolque, lo primero tras la O.F. (Iván, 17/12/2026): de ellas salen el contorno,
          la tela y la goma. */}
      <PasoFormulario numero={1} titulo="Medidas · cm" columnas={4}>
        <div className="rem-fila rem-medidas-principales rem-span-4">
          <CampoNum name="largo" error={errores.largo} label="Largo" value={input.largo} onChange={(v) => set('largo', v)} />
          <CampoNum name="ancho" error={errores.ancho} label="Ancho" value={input.ancho}
            onChange={(v) => onChange(conMedidaDelante(input, 'ancho', v, verDetras))} />
          <CampoNum name="altoDelante" error={errores.altoDelante} label={longitudinal ? 'Alto centro' : input.delanteraPorArriba ? 'Alto laterales (hasta abajo)' : 'Alto delante'} value={input.altoDelante}
            onChange={(v) => onChange(conMedidaDelante(sinAltoDelPedido(input), 'altoDelante', v, verDetras))} />
          {!longitudinal && <Contorno key={bastillaContorno} name="contorno" label="Contorno" error={errores.contorno}
            escrito={contornoEscrito} valor={contornoVisible} calculado={contornoExacto} faltaDato={faltaDato}
            onChange={(v) => onChange({ ...input, contorno: v, contornoScad: undefined })}
            onCalcular={() => onChange({ ...input, contorno: undefined, contornoScad: undefined })} />}
        </div>
        {input.altoSinAguas && <AvisoAltoSinAguas input={input} />}
        {longitudinal && <p className="rem-nota rem-span-4">Delantero y trasero rectangulares. Con el mismo alto en ambos extremos: alto centro menos aguas.</p>}
        <div className="rem-fila rem-span-4">
          <CampoSiNo name="delanteraPorArriba" span={2} label="Delantera a la línea por arriba" value={input.delanteraPorArriba ?? false}
            onChange={(v) => onChange({ ...input, delanteraPorArriba: v || undefined, ...(v ? {} : { delanteraRecorte: undefined }) })} />
          {input.delanteraPorArriba && <>
            <CampoNum name="delanteraRecorte" span={2} label="Acortar delantero por abajo" error={errores.delanteraRecorte}
              value={input.delanteraRecorte ?? 0} onChange={(v) => set('delanteraRecorte', v)} />
            {/* AR2605589: se metió el alto del delantero (80) como alto y salió todo a 80, contorno incluido.
                El alto de arriba es el de los laterales; aquí, lo que se queda el delantero. */}
            <p className="rem-nota rem-span-4">
              {input.altoDelante > 0 && (input.delanteraRecorte ?? 0) > 0
                ? `Paño delantero de ${(input.altoDelante - (input.delanteraRecorte ?? 0)).toLocaleString('es-ES')} de alto; laterales y contorno de ${input.altoDelante.toLocaleString('es-ES')}, hasta abajo.`
                : 'Centímetros que le faltan por abajo al paño delantero. El contorno y los laterales llegan hasta abajo.'}
            </p>
          </>}
        </div>
        {/* Remolque más ancho (o más alto) detrás: sus medidas de detrás, con el contorno de esa
            punta, porque el paño contorno se corta en trapecio (CAD de Iván, 30/09/2026). */}
        <div className="rem-fila rem-span-4">
          <CampoSiNo name="detrasDistinto" span={2} label="Detrás distinto" value={verDetras} onChange={cambiarDetras} />
          {verDetras && (
            <>
              <CampoNum name="anchoAtras" delCliente={dc('anchoAtras')} label="Ancho detrás" value={input.anchoAtras ?? 0} onChange={(v) => set('anchoAtras', v)} />
              <CampoNum name="altoAtras" label="Alto detrás" value={input.altoAtras} onChange={(v) => onChange({ ...sinAltoDelPedido(input), altoAtras: v })} />
              {/* El alto de detrás solo del paño trasero, a la línea por arriba (AR2605158, Iván 20/10/2026):
                  el contorno no cambia y no hace falta su medida de detrás. */}
              <CampoSiNo name="traseraPorArriba" span={2} label="Trasera a la línea por arriba" value={input.traseraPorArriba ?? false}
                onChange={(v) => {
                  setDetrasPedido(true);
                  onChange({ ...input, traseraPorArriba: v || undefined, ...(v ? { contornoAtras: undefined } : {}) });
                }} />
              {!input.traseraPorArriba && !longitudinal && (
                <Contorno key={bastillaContorno} anchoDoble name="contornoAtras" label="Contorno detrás" error={errores.contornoAtras}
                  escrito={contornoAtrasEscrito} valor={contornoAtrasVisible} calculado={contornoAtrasExacto} faltaDato={faltaDato}
                  onChange={(v) => {
                    setDetrasPedido(true);
                    set('contornoAtras', v);
                  }}
                  onCalcular={() => {
                    setDetrasPedido(true);
                    set('contornoAtras', undefined);
                  }} />
              )}
              {/* AR2605589 (Iván, 09/12/2026): delantera y laterales a la línea con 80 y la trasera 17 más abajo:
                  alto 80, alto detrás 97 y a la línea por arriba. La nota dice qué sale. */}
              {input.traseraPorArriba && input.altoDelante > 0 && input.altoAtras > 0 && input.altoAtras !== input.altoDelante && (
                <p className="rem-nota rem-span-4">
                  {`Paño trasero de ${input.altoAtras.toLocaleString('es-ES')} de alto, ${Math.abs(input.altoAtras - input.altoDelante).toLocaleString('es-ES')} cm más ${input.altoAtras > input.altoDelante ? 'largo' : 'corto'} por abajo; delantero, laterales y contorno de ${input.altoDelante.toLocaleString('es-ES')}.`}
                </p>
              )}
            </>
          )}
        </div>
      </PasoFormulario>

      {/* La forma con lo que la define al lado del tipo (aguas, chaflán o radio) y, debajo, la bobina
          a todo lo ancho. */}
      <PasoFormulario numero={2} titulo="Forma del remolque" columnas={4}>
        <CampoSelect name="tipoPerfil" delCliente={dc('tipoPerfil')} label="Tipo" span={2} value={input.tipoPerfil} opciones={PERFILES_VISIBLES}
          sinElegir="Elige el perfil" error={errores.tipoPerfil}
          onChange={(v) => set('tipoPerfil', v as LonaInput['tipoPerfil'])} />
        {['TIPO 02', 'TIPO 03'].includes(input.tipoPerfil) && (
          <CampoNum name="aguas" delCliente={dc('aguas')} error={errores.aguas} label="Aguas" value={input.aguas ?? 0} onChange={(v) => onChange(conAguasDelPedido(input, v))} />
        )}
        {input.tipoPerfil === 'TIPO 02' && (
          <CampoSelect name="direccionAguas" label="Aguas hacia" span={2} error={errores.direccionAguas} value={input.direccionAguas ?? 'laterales'}
            opciones={[{ value: 'laterales', label: 'Los laterales' }, { value: 'delante-atras', label: 'Delante y atrás' }]}
            onChange={(v) => set('direccionAguas', v as LonaInput['direccionAguas'])} />
        )}
        {longitudinal && <>
          <CampoNum name="solapeSoldaduraLateral" label="Solape soldadura" error={errores.solapeSoldaduraLateral}
            value={solapeSoldadura(input)} onChange={(v) => set('solapeSoldaduraLateral', v)} />
          <p className="rem-nota rem-span-4" role="status">{CONTORNO_LONGITUDINAL_PENDIENTE} El techo monta encima del lateral: marca roja en los laterales, a {fmt(solapeSoldadura(input))} cm del borde.</p>
        </>}
        {input.tipoPerfil === 'TIPO 04' && (
          <CampoSelect name="modoChaflan" label="Cómo se mide" span={2} value={input.modoChaflan ?? 'cara'}
            opciones={[{ value: 'cara', label: 'Cara del chaflán' }, { value: 'plano-aguas', label: 'Plano superior y aguas' }]}
            onChange={(v) => set('modoChaflan', v as LonaInput['modoChaflan'])} />
        )}
        {porPlano && <>
          <CampoNum name="anchoPlanoSuperior" label="Plano superior" error={errores.anchoPlanoSuperior}
            value={input.anchoPlanoSuperior ?? 0} onChange={(v) => set('anchoPlanoSuperior', v)} />
          <CampoNum name="aguas" label="Aguas" error={errores.aguas}
            value={input.aguas ?? 0} onChange={(v) => onChange(conAguasDelPedido(input, v))} />
          <p className="rem-nota rem-span-4">Medidas del remolque. El plano se mide entre las curvas.
            {/* Iván, 11/11/2026: el remolque exacto desplazado medio centímetro; el plano entre curvas no cambia. */}
            {(input.anchoPlanoSuperior ?? 0) > 0 && <> Plano de lona hecha: {fmt(input.anchoPlanoSuperior!)} cm (el remolque con medio centímetro más por todo el contorno).</>}
            {esquina && <> Chaflán calculado entre vértices: {fmt(esquina.cara)} cm.</>}
            {porPlano && <> Los radios son los de la lona terminada.</>}
          </p>
        </>}
        {input.tipoPerfil === 'TIPO 04' && !porPlano && (
          <CampoNum name="chaflan" delCliente={dc('chaflan')} error={errores.chaflan} label="Chaflán · vértices"
            value={input.chaflan ?? 0} onChange={(v) => set('chaflan', v)} />
        )}
        {input.tipoPerfil === 'TIPO 05' && (
          <CampoNum name="radioEsquina" delCliente={dc('radioEsquina')} error={errores.radioEsquina} label="Radio esquina" value={input.radioEsquina ?? 0} onChange={(v) => set('radioEsquina', v)} />
        )}
        {/* Los radios del TIPO 03 y del TIPO 04 son opcionales (sin ellos, aristas vivas): van tras un
            Sí / No. El del TIPO 05 no, porque sin él no hay contorno. */}
        {camposRadio.length > 0 && (
          <CampoSiNo name="conRadios" label="Con radios" value={verRadios} onChange={cambiarRadios} />
        )}
        {camposRadio.length > 0 && verRadios && (
          <div className="rem-banda rem-span-4">
            {camposRadio.map((campo) => (
              <CampoNum key={campo} name={campo} delCliente={dc(campo)} label={ETIQUETAS_RADIO[campo]} error={errores[campo]} value={input[campo] ?? 0}
                onChange={(v) => set(campo, v)} />
            ))}
          </div>
        )}
        <CampoMaterial span={4} delCliente={dc('material')} value={input.material} opciones={materiales} error={errores.material}
          metrosTela={metrosTela} ofsPedido={ofsPedido} onChange={(v) => set('material', v)} />
        <CampoGoma value={input.goma} gomas={gomas} metrosCalculados={metrosGomaCalculados(input)} cantidad={input.cantidad}
          delCliente={dc('goma')} error={errores.goma} errorMetros={errores.gomaMetros}
          onChange={(v) => set('goma', v)} />
      </PasoFormulario>

      <PasoFormulario numero={3} titulo="Recogidas" columnas={4}>
        <CampoSelect name="recogeDelante" span={2} delCliente={dc('recogeDelante')} label="Delante" value={input.recogeDelante} opciones={RECOGIDAS}
          sinElegir="Elige la recogida" error={errores.recogeDelante}
          onChange={(v) => set('recogeDelante', v)} />
        <CampoSelect name="recogeAtras" span={2} delCliente={dc('recogeAtras')} label="Atrás" value={input.recogeAtras} opciones={RECOGIDAS}
          sinElegir="Elige la recogida" error={errores.recogeAtras}
          onChange={(v) => set('recogeAtras', v)} />
        <CampoSiNo name="bastillaEnfundar" span={2} delCliente={dc('bastillaEnfundar')} label="Bastilla enfundar" error={errores.bastillaEnfundar}
          value={input.bastillaEnfundar} onChange={(v) => set('bastillaEnfundar', v)} />
        <CampoSelect name="bastillaAbajo" span={2} label="Bastilla de abajo" value={input.bastillaAbajo ?? 'normal'}
          opciones={[{ value: 'normal', label: 'Normal (3)' }, { value: 'doble', label: 'Doble (4,5)' }]}
          onChange={v => onChange(elegirBastilla(input, v, p))} />
        {input.modoOllaos !== 'SIN OLLAOS' && <>
          <CampoSelect name="ollao" span={2} label="Ollao" value={input.ollao ?? 'normal'}
            opciones={[{ value: 'normal', label: 'Normal' }, { value: 'grande', label: 'Grande N14' }]}
            onChange={v => set('ollao', v === 'grande' ? 'grande' : 'normal')} />
          {input.ollao === 'grande' && <CampoTexto name="ollaoAcabado" span={2} label="Acabado del ollao (opcional)" placeholder="LP, NP…"
            value={input.ollaoAcabado ?? ''} onChange={v => set('ollaoAcabado', v.slice(0, MAX_ACABADO))} />}
        </>}
      </PasoFormulario>

      <PasoFormulario numero={4} titulo="Ajustes finales" columnas={4}>
        <AvisoOllaosAdaptados propuesta={input.ollaosAdaptados} modo={input.modoOllaos} />
        <div className="rem-banda rem-span-4">
          <CampoSelect name="modoOllaos" delCliente={dc('modoOllaos')} label="Distribución de ollaos" span={input.modoOllaos === 'REPARTIDOS' || input.modoOllaos === 'SIN OLLAOS' ? 4 : 2} value={input.modoOllaos} opciones={MODOS_OLLAOS}
            sinElegir="Elige el reparto" error={errores.modoOllaos}
            onChange={(v) => set('modoOllaos', v as LonaInput['modoOllaos'])} />
          {input.modoOllaos === 'REPARTIDOS' ? (
            <>
              {/* Cada lado con su primer ollao y su paso, como los marca el pedido (AR2605947). */}
              <CampoNum name="primerOllao" error={errores.primerOllao} label="Primer laterales" value={input.primerOllao ?? DEFAULT_PARAMS.primerOllao}
                onChange={(v) => onChange({ ...input, primerOllao: v, primerOllaoCabezas: input.primerOllaoCabezas ?? input.primerOllao ?? DEFAULT_PARAMS.primerOllao })} />
              <CampoNum name="pasoOllaos" error={errores.pasoOllaos} label="Paso laterales" value={input.pasoOllaos}
                onChange={(v) => onChange({ ...input, pasoOllaos: v, pasoOllaosCabezas: input.pasoOllaosCabezas ?? input.pasoOllaos })} />
              <CampoNum name="primerOllaoCabezas" error={errores.primerOllaoCabezas} label="Primer cabezas"
                value={input.primerOllaoCabezas ?? input.primerOllao ?? DEFAULT_PARAMS.primerOllao}
                onChange={(v) => set('primerOllaoCabezas', v)} />
              <CampoNum name="pasoOllaosCabezas" error={errores.pasoOllaosCabezas} label="Paso cabezas" value={input.pasoOllaosCabezas ?? input.pasoOllaos}
                onChange={(v) => set('pasoOllaosCabezas', v)} />
            </>
          ) : input.modoOllaos === 'SEGUN GANCHOS' ? (
            <>
              <CampoSiNo name="ollaosExtremos" label="Ollaos en los extremos" value={input.ollaosExtremos ?? true}
                onChange={(v) => set('ollaosExtremos', v)} />
              {(input.ollaosExtremos ?? true) && (
                <CampoNum name="primerOllao" error={errores.primerOllao} label="Extremo al borde"
                  value={input.primerOllao ?? DEFAULT_PARAMS.primerOllao} onChange={(v) => set('primerOllao', v)} />
              )}
            </>
          ) : input.modoOllaos === 'SEGUN SE INDICA' ? (
            <DialogoOllaos reparto={input.ollaosManuales} error={errores.ollaosManuales} onChange={(v) => set('ollaosManuales', v)} />
          ) : null}
        </div>
        {/* La ventana, sus dos medidas y la rotulación en una sola fila. */}
        <CampoSiNo name="ventana" delCliente={dc('ventana')} label="Ventana" error={errores.ventana}
          value={input.ventana} onChange={(v) => set('ventana', v)} />
        {input.ventana ? (
          <>
            <CampoNum name="ventanaAncho" delCliente={dc('ventanaAncho')} error={errores.ventanaAncho} label="Ancho ventana" value={input.ventanaAncho ?? 0}
              onChange={(v) => set('ventanaAncho', v)} />
            <CampoNum name="ventanaAlto" delCliente={dc('ventanaAlto')} error={errores.ventanaAlto} label="Alto ventana" value={input.ventanaAlto ?? 0}
              onChange={(v) => set('ventanaAlto', v)} />
          </>
        ) : <span className="rem-span-2" aria-hidden="true" />}
        {/* Después de la ventana y sus medidas, como en la web de remolques de antes (orden de tabulación). */}
        <CampoSiNo name="rotulacion" delCliente={dc('rotulacion')} label="Rotulación" error={errores.rotulacion}
          value={input.rotulacion} onChange={(v) => set('rotulacion', v)} />
        <CamposPuertaLateral puerta={input.puertaLateral} errores={errores} cambiar={(puerta) => set('puertaLateral', puerta)} />
        {/* Por líneas, como las observaciones de tela de los toldos (Iván, 30/09/2026); se guardan en un
            solo texto, una línea por renglón. Solo aquí: el dibujo ya no tiene su propia casilla. */}
        <div className="rem-span-4">
          <ObservationLines label="Observaciones" value={input.observaciones} onChange={(v) => set('observaciones', v)} ajustarTexto />
          {dc('observaciones') && <MarcaDelCliente />}
        </div>
      </PasoFormulario>
    </div>
  );
}

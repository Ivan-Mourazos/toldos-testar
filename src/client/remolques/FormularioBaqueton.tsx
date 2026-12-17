import React from 'react';
import type { BaquetonInput } from '../../remolques/calc/baqueton.ts';
import type { Material } from '../../remolques/calc/materiales-seed.ts';
import { GOMAS_SEED, metrosGomaCalculados, type Goma } from '../../remolques/calc/goma.ts';
import { DEFAULT_PARAMS, type CalcParams } from '../../remolques/calc/params.ts';
import { CampoMaterial, CampoNum, CampoSelect, CampoSiNo, CampoTexto, MarcaDelCliente, PasoFormulario } from './Campos';
import { CampoGoma } from './CampoGoma';
import { ObservationLines } from '../components/ObservationLines';
import { avanzarConIntro } from '../avanzarConIntro';
import { MODOS_OLLAOS, opcionesConEtiqueta } from './opciones';
import { AvisoOllaosAdaptados } from './AvisoOllaosAdaptados';
import { DialogoOllaos } from './Resultados';

// Formulario del baquetón: los mismos campos, opciones y avisos que el de la web de remolques
// (`FormularioBaqueton.tsx`). Sin «Realizado por»: lo pone «Soy» al crear la línea. El reparto del
// ancho es el de la lona (Iván, 01/10/2026): números cortos en fila y el material a todo lo ancho.

const MODOS_CAIDA = [
  { value: 'CLIENTE', label: 'Según cliente' },
  { value: 'LINEA', label: 'En línea con lateral' },
  { value: 'MEDIDA', label: 'Medida diferente' },
];

export function FormularioBaqueton({ input, materiales, gomas = GOMAS_SEED, params, errores = {}, metrosTela = 0, ofsPedido, delCliente = [], refuerzosPorDefecto = false, onChange, onCampoTocado }: {
  input: BaquetonInput;
  materiales: Material[];
  gomas?: Goma[];
  params?: CalcParams;
  errores?: Record<string, string>;
  /** Metros de tela que pide este elemento: el stock de la bobina avisa si no llegan. */
  metrosTela?: number;
  ofsPedido?: readonly string[];
  onChange: (i: BaquetonInput) => void;
  onCampoTocado?: (campo: string) => void;
  /** Campos que puso la ficha del cliente (marca «del cliente»). */
  delCliente?: readonly string[];
  /** Refuerzos de esquina si el baquetón no lo dice (PAMILAKAN: sí). */
  refuerzosPorDefecto?: boolean;
}) {
  const dc = (campo: string) => delCliente.includes(campo);
  const CLIENTES = opcionesConEtiqueta((params ?? DEFAULT_PARAMS).clientesBaqueton.map((c) => c.nombre));
  const set = <K extends keyof BaquetonInput>(k: K, v: BaquetonInput[K]) => onChange({ ...input, [k]: v });
  const setCab = (k: keyof BaquetonInput['cabecera'], v: string) =>
    onChange({ ...input, cabecera: { ...input.cabecera, [k]: v } });

  return (
    // Un solo manejador de blur para todos los campos (ver FormularioLona).
    <div
      className="rem-form"
      onKeyDown={avanzarConIntro}
      onBlur={(evento) => {
        const destino = evento.target as HTMLElement;
        const campo = destino.dataset.campo ?? destino.closest<HTMLElement>('[data-campo-grupo]')?.dataset.campoGrupo;
        if (campo) onCampoTocado?.(campo);
      }}
    >
      {/* La O.F. y la cantidad juntas, como en la lona: las dos vienen de la línea de RPS. */}
      <PasoFormulario titulo="Datos del baquetón" columnas={4}>
        <CampoTexto name="ordenFabricacion" label="O.F." value={input.cabecera.ordenFabricacion ?? ''} onChange={(v) => setCab('ordenFabricacion', v)} />
        <CampoNum name="cantidad" error={errores.cantidad} label="Cantidad" value={input.cantidad} onChange={(v) => set('cantidad', v)} />
      </PasoFormulario>

      <PasoFormulario numero={1} titulo="Medidas · cm" columnas={4}>
        <CampoNum name="largo" error={errores.largo} label="Largo" value={input.largo} onChange={(v) => set('largo', v)} />
        <CampoNum name="ancho" error={errores.ancho} label="Ancho" value={input.ancho} onChange={(v) => set('ancho', v)} />
        <CampoNum name="baqueton" error={errores.baqueton} label="Baquetón" value={input.baqueton} onChange={(v) => set('baqueton', v)} />
      </PasoFormulario>

      <PasoFormulario numero={2} titulo="Ajustes finales" columnas={4}>
        {/* Cada caída: el modo a lo ancho de su mitad y, si es una medida, la medida debajo a su ancho. */}
        {(['baquetonDelante', 'baquetonDetras'] as const).map((campo) => (
          <div key={campo} className="rem-par rem-span-2">
            <CampoSelect name={`${campo}Modo`} label={campo === 'baquetonDelante' ? 'Lona delante' : 'Lona detrás'} span={2}
              value={input[campo] === undefined ? 'CLIENTE' : input[campo] === null ? 'LINEA' : 'MEDIDA'}
              opciones={MODOS_CAIDA}
              onChange={(v) => set(campo, v === 'CLIENTE' ? undefined : v === 'LINEA' ? null : input.baqueton)} />
            {input[campo] != null ? (
              <CampoNum name={campo} label="Caída de lona · cm" value={input[campo]} error={errores[campo]}
                onChange={(v) => set(campo, v)} />
            ) : null}
          </div>
        ))}
        <CampoSelect name="clienteEspecifico" delCliente={dc('clienteEspecifico')} label="Cliente específico" span={2} value={input.clienteEspecifico} opciones={CLIENTES}
          onChange={(v) => set('clienteEspecifico', v)} />
        <span aria-hidden="true" />
        <CampoSiNo name="rotulacion" delCliente={dc('rotulacion')} label="Rotulación" error={errores.rotulacion}
          value={input.rotulacion} onChange={(v) => set('rotulacion', v)} />
        <CampoMaterial span={4} delCliente={dc('material')} value={input.material} opciones={materiales} error={errores.material}
          metrosTela={metrosTela} ofsPedido={ofsPedido} onChange={(v) => set('material', v)} />
        <CampoGoma value={input.goma} gomas={gomas} metrosCalculados={metrosGomaCalculados(input)} cantidad={input.cantidad}
          delCliente={dc('goma')} error={errores.goma} errorMetros={errores.gomaMetros}
          onChange={(v) => set('goma', v)} />
        <AvisoOllaosAdaptados propuesta={input.ollaosAdaptados} modo={input.modoOllaos} />
        <div className="rem-banda rem-span-4">
          <CampoSelect name="modoOllaos" delCliente={dc('modoOllaos')} label="Distribución de ollaos" span={input.modoOllaos === 'REPARTIDOS' || input.modoOllaos === 'SIN OLLAOS' ? 4 : 2} value={input.modoOllaos} opciones={MODOS_OLLAOS}
            sinElegir="Elige el reparto" error={errores.modoOllaos}
            onChange={(v) => set('modoOllaos', v as BaquetonInput['modoOllaos'])} />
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
        {/* Refuerzos de esquina: se marcan aquí y no se deducen de las observaciones (Iván, 05/11/2026: un
            «sin refuerzos» los ponía). Sin tocar, sí para PAMILAKAN. */}
        <div className="rem-span-2">
          <CampoSiNo name="refuerzosEsquinas" label="Refuerzos en esquinas" value={input.refuerzosEsquinas ?? refuerzosPorDefecto}
            onChange={(v) => set('refuerzosEsquinas', v)} />
        </div>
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

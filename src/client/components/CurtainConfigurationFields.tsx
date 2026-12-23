import React from 'react';
import type { Awning } from '../types';
import {
  curtainBottomAllowanceCm,
  curtainFabricAdjustments,
  curtainVelcroColors,
  curtainVelcroSides,
  curtainVelcroTypes,
  curtainWindowDrawingHeight,
  defaultCurtainVelcroHeight,
  normalizeCurtainConfiguration
} from '../../domain/curtainConfiguration.js';
import { curtainEtOptions } from '../../domain/curtainEtTube.js';
import { curtainEtLabels } from './controlLabels';
import { TextField } from './TextField';
import { NumberField } from './NumberField';
import { SegmentedField } from './SegmentedField';
import { SelectField } from './SelectField';
import { useReadMode } from './ReadMode';

const adjustmentLabel = (value: string) => ({
  NINGUNO: 'Sin ajuste', 'TUBO DE CARGA': 'Descontar 18 cm · tubo de carga',
  ET: 'Descontar 11 cm · ET', PERSONALIZADO: 'Personalizado'
}[value] || value);

type Props = {
  awning: Awning; update: (patch: Partial<Awning>) => void; missing: (field: string) => boolean; bodyAllowanceCm: number;
};

export function CurtainConfigurationFields(props: Props) {
  return curtainConfigurationFields({ ...props, reading: useReadMode() });
}

// Devuelve los campos para que el formulario pueda colocarlos en sus grupos comunes.
export function curtainConfigurationFields({ awning, update, missing, bodyAllowanceCm, reading }: Props & { reading: boolean }) {
  const config = normalizeCurtainConfiguration(awning);
  const allowance = curtainBottomAllowanceCm(awning);
  const floor = config.curtainWindowReference === 'SUELO';
  const windowHeight = curtainWindowDrawingHeight(awning);
  return <>
    <div className="curtain-option">
      <SegmentedField label="Laterales" missing={missing('curtainFinish')} value={awning.curtainFinish === 'TUBO' ? 'NORMAL' : awning.curtainFinish} options={['NORMAL', 'VELCRO']} onChange={(curtainFinish) => update({ curtainFinish: curtainFinish as Awning['curtainFinish'] })} />
    </div>
    <div className="curtain-option">
      <SegmentedField label="Abajo" value={config.curtainBottomFinish} options={['TUBO DE CARGA', 'ET']} onChange={(curtainBottomFinish) => update({ curtainBottomFinish: curtainBottomFinish as Awning['curtainBottomFinish'] })} />
    </div>
    {config.curtainBottomFinish === 'ET' && <>
      <SelectField label={curtainEtLabels.tube} value={config.curtainEtTube ?? 'Ø40'} options={curtainEtOptions}
        onChange={(value) => update({ curtainEtTube: value as Awning['curtainEtTube'] })} />
      {config.curtainEtTube === 'Otro' && <>
        <TextField label={curtainEtLabels.name} placeholder="60×40" value={awning.curtainEtName ?? ''} missing={missing('curtainEtName')}
          onChange={(curtainEtName) => update({ curtainEtName })} />
        <NumberField label={curtainEtLabels.increase} value={config.curtainEtIncreaseCm ?? null} escrito missing={missing('curtainEtIncreaseCm')}
          onChange={(curtainEtIncreaseCm) => update({ curtainEtIncreaseCm })} />
        <NumberField label={curtainEtLabels.mark} value={config.curtainEtMarkCm ?? null} escrito missing={missing('curtainEtMarkCm')}
          onChange={(curtainEtMarkCm) => update({ curtainEtMarkCm })} />
      </>}
    </>}
    {awning.curtainFinish === 'VELCRO' && <>
      <div className="curtain-option">
        <SegmentedField label="Cara del velcro" value={config.curtainVelcroType} options={[...curtainVelcroTypes]} onChange={(curtainVelcroType) => update({ curtainVelcroType: curtainVelcroType as Awning['curtainVelcroType'] })} />
      </div>
      <div className="curtain-option">
        <SegmentedField label="Lado del velcro" value={config.curtainVelcroSide} options={[...curtainVelcroSides]} onChange={(curtainVelcroSide) => update({ curtainVelcroSide: curtainVelcroSide as Awning['curtainVelcroSide'] })} />
      </div>
      <div className="curtain-option">
        <SegmentedField label="Color del velcro" value={config.curtainVelcroColor} options={[...curtainVelcroColors]} onChange={(curtainVelcroColor) => update({ curtainVelcroColor: curtainVelcroColor as Awning['curtainVelcroColor'] })} />
      </div>
      <NumberField label="Ancho velcro (cm)" value={config.curtainVelcroWidth} min={1} step={0.5} onChange={(curtainVelcroWidth) => update({ curtainVelcroWidth: curtainVelcroWidth ?? 5 })} />
      <NumberField label="Alto velcro (cm)" value={config.curtainVelcroHeight ?? (defaultCurtainVelcroHeight(awning) || null)} min={0} step={0.5} onChange={(curtainVelcroHeight) => update({ curtainVelcroHeight })} />
    </>}
    <div className="curtain-adjustment-row">
      <SelectField label="Ajuste de salida de tela" value={config.curtainFabricAdjustment} options={curtainFabricAdjustments} optionLabel={adjustmentLabel} onChange={(curtainFabricAdjustment) => update({ curtainFabricAdjustment: curtainFabricAdjustment as Awning['curtainFabricAdjustment'], curtainFabricAdjustmentCm: 0 })} />
      {config.curtainFabricAdjustment === 'PERSONALIZADO' && <NumberField label="Ajuste de salida (cm)" value={config.curtainFabricAdjustmentCm} step={0.5} missing={missing('curtainFabricAdjustmentCm')} onChange={(curtainFabricAdjustmentCm) => update({ curtainFabricAdjustmentCm })} />}
      {!reading && <p className="curtain-field-hint">Salida + {bodyAllowanceCm.toLocaleString('es-ES')} cm{allowance ? ` ${allowance > 0 ? '+' : '−'} ${Math.abs(allowance).toLocaleString('es-ES')} cm de ET` : ''}{Number(awning.valanceHeight) > 0 && !awning.valanceFabric ? ' + bamba + 5 cm' : ''}{config.curtainFabricAdjustment === 'PERSONALIZADO' ? '. Ajuste: positivo suma, negativo resta.' : '.'}</p>}
    </div>
    {awning.curtainHasWindow && <div className="curtain-window-measures" role="region" aria-label="Medidas de ventana">
      <div className="curtain-window-reference">
        <SegmentedField label="Medida a ventana desde" value={config.curtainWindowReference} options={['SUELO', 'TUBO DE CARGA']} onChange={(curtainWindowReference) => update({ curtainWindowReference: curtainWindowReference as Awning['curtainWindowReference'] })} />
      </div>
      <NumberField label="Esquina" missing={missing('curtainWindowCorner')} value={awning.curtainWindowCorner} min={0} onChange={(curtainWindowCorner) => update({ curtainWindowCorner })} />
      <NumberField label={floor ? 'Suelo-ventana' : 'Tubo-ventana'} missing={missing('curtainWindowFloorHeight')} value={awning.curtainWindowFloorHeight} min={floor ? 18.5 : 0} step={0.5} onChange={(curtainWindowFloorHeight) => update({ curtainWindowFloorHeight })} />
      <NumberField label="Altura ventana" missing={missing('curtainWindowHeight')} value={awning.curtainWindowHeight} min={0} onChange={(curtainWindowHeight) => update({ curtainWindowHeight })} />
      {!reading && awning.curtainWindowFloorHeight != null && <p className="curtain-field-hint">{windowHeight > 0 ? `En el dibujo: ${windowHeight.toLocaleString('es-ES')} cm${floor ? ' (medida − 18 cm)' : ''}.` : 'La distancia debe superar el descuento de suelo.'}</p>}
    </div>}
  </>;
}

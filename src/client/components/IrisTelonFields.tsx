import type { Awning } from '../types';
import { NumberField } from './NumberField';
import { SegmentedField } from './SegmentedField';
import { IrisWindowDiagram } from './IrisWindowDiagram';

export const irisCurtainOptions = ['LONA', 'LONA CON VENTANA', 'TODO CRISTAL'];

/**
 * Campos del telón del Iris: lona, lona con ventana de cristal estabilizado o todo cristal (Iván, 07/10 y
 * 22/10/2026). Lo usan el Iris y el Cambio Iris (17/12/2026); `windowAwning` es el toldo con el
 * que se dibuja la ventana (en el Cambio Iris, adaptado a un hueco de frente × caída del pedido).
 */
// Se llama como función, no como componente: AwningFormBody coloca cada campo por su etiqueta.
export function irisTelonFields({ awning, windowAwning = awning, allowWindowToTop = false, update, isMissing }: {
  awning: Awning;
  windowAwning?: Awning;
  allowWindowToTop?: boolean;
  update: (patch: Partial<Awning>) => void;
  isMissing: (field: string) => boolean;
}) {
  const value = awning.irisGlassCurtain ? irisCurtainOptions[2]
    : awning.curtainHasWindow === null ? '' : awning.curtainHasWindow ? irisCurtainOptions[1] : irisCurtainOptions[0];
  const toTop = allowWindowToTop && awning.curtainWindowToTop === true;
  const fromTube = awning.curtainWindowReference === 'TUBO DE CARGA';
  return <>
    <SegmentedField
      label="Telón" missing={isMissing('curtainHasWindow')}
      value={value}
      options={irisCurtainOptions}
      onChange={(option) => update(option === irisCurtainOptions[2]
        ? { irisGlassCurtain: true, curtainHasWindow: false, curtainWindowToTop: false }
        : { irisGlassCurtain: false, curtainHasWindow: option === irisCurtainOptions[1],
          ...(option === irisCurtainOptions[1] ? { curtainWindowHeight: Number(awning.curtainWindowHeight) > 0 ? awning.curtainWindowHeight : 140 } : { curtainWindowToTop: false }) })}
    />
    {awning.curtainHasWindow === true && !awning.irisGlassCurtain && <>
      <div className="curtain-window-measures" role="region" aria-label="Medidas de ventana">
        <SegmentedField label="Medida a ventana desde" value={fromTube ? 'TUBO DE CARGA' : 'SUELO'} options={['SUELO', 'TUBO DE CARGA']} onChange={(curtainWindowReference) => update({ curtainWindowReference: curtainWindowReference as Awning['curtainWindowReference'] })} />
        <NumberField label={fromTube ? 'Tubo-ventana' : 'Suelo-ventana'} missing={isMissing('curtainWindowFloorHeight')} value={awning.curtainWindowFloorHeight} min={fromTube ? 0.5 : 18.5} step={0.5} onChange={(curtainWindowFloorHeight) => update({ curtainWindowFloorHeight })} />
        {allowWindowToTop && <SegmentedField label="Ventana hasta arriba" value={toTop ? 'SÍ' : 'NO'} options={['NO', 'SÍ']} onChange={(option) => update({ curtainWindowToTop: option === 'SÍ' })} />}
        {!toTop && <NumberField label="Altura ventana" missing={isMissing('curtainWindowHeight')} value={awning.curtainWindowHeight} min={0.5} step={0.5} onChange={(curtainWindowHeight) => update({ curtainWindowHeight })} />}
      </div>
      <div data-form-group="estructura">
        <IrisWindowDiagram awning={windowAwning} />
      </div>
    </>}
  </>;
}

import React, { useId } from 'react';
import { avisoCentroACentro, bordesFaldon, normalizeFaldon, VENTANA_POR_DEFECTO } from '../../domain/faldonConfiguration.js';
import type { FaldonConfiguration, RemateFaldon } from '../types';
import { controlLabel, faldonLabels } from './controlLabels';
import { NumberField } from './NumberField';
import { ReadPair, useReadMode } from './ReadMode';
import { SelectField } from './SelectField';
import { SegmentedField } from './SegmentedField';
import '../coordina/faldones.css';

type Props = {
  value: FaldonConfiguration;
  onChange: (value: FaldonConfiguration) => void;
  onCopiarOtraMano?: (value: FaldonConfiguration) => void;
  isMissing: (field: string) => boolean;
  'data-form-group'?: 'medidas';
};

const laterales = ['separacion', 'medidaDesdePared', 'anchoFaldon', 'medidaCentroACentro', 'saliente',
  'alturaAtras', 'alturaDelante', 'alturaDesdeSueloAtras', 'alturaDesdeSueloDelante', 'bajoDesdeSuelo', 'diagonal', 'desnivelBajo'] as const;
const frontales = ['frente', 'alturaIzq', 'alturaDer'] as const;
const remateLabels: Record<string, string> = {
  ET: 'Entrada faldón', ET_BN: 'Entrada faldón y bastilla', ET_FLEJE: 'E.T. con fleje', BN_OLLAOS: 'Ojal en bastilla',
  BN_VELCRO: 'Velcro', BN_TIRA: 'Tira de llaos', BN_SOLAPA: 'Solapa', TIRA_CON_OREJA: 'Tira con oreja',
  BN: 'Bastilla', AL_CORTE: 'Al corte', UNION_FRONTAL: 'Unión con otro frontal'
};

export function FaldonConfigurationFields({ value, onChange, onCopiarOtraMano, isMissing }: Props) {
  const reading = useReadMode();
  const manoId = useId();
  const f = normalizeFaldon(value) as FaldonConfiguration;
  const lateral = f.tipo === 'LATERAL';
  const avisoMedida = avisoCentroACentro(f);
  const commit = (patch: Partial<FaldonConfiguration>) => onChange({ ...f, ...patch });
  const medida = (key: string, label: string, value: number | null | undefined, change: (n: number | null) => void, min: number | null = 0.1) => (
    <div key={label} data-faldon-campo={`faldon_${key}`}>
      <NumberField label={label} value={value ?? null} min={min ?? undefined} step={0.1} missing={isMissing(`faldon_${key}`)} onChange={change} />
    </div>
  );
  const casilla = (label: string, checked: boolean, change: (checked: boolean) => void) => reading
    ? <ReadPair label={label} value={checked ? 'Sí' : 'No'} />
    : <label className="faldon-casilla"><input type="checkbox" checked={checked} onChange={(e) => change(e.target.checked)} />{label}</label>;
  const remate = (borde: string, datos: RemateFaldon) => {
    const actual = f.remates![borde];
    commit({ remates: { ...f.remates, [borde]: datos.tipo === actual.tipo ? { ...actual, ...datos } : datos } });
  };
  return <div className="faldon-ficha">
    {lateral && <div className="faldon-mano">
      {reading ? <ReadPair label="Mano" value={f.mano} /> : <fieldset data-faldon-campo="faldon_mano" className="faldon-radio" aria-invalid={isMissing('faldon_mano') || undefined}>
        <legend>Mano</legend>
        {(['MFI', 'MFD'] as const).map((mano) => <label key={mano} className="faldon-casilla">
          <input type="radio" name={manoId} checked={f.mano === mano} onChange={() => commit({ mano })} />{mano}
        </label>)}
      </fieldset>}
      {!reading && f.mano && onCopiarOtraMano && <button className="faldon-copiar" type="button"
        onClick={() => onCopiarOtraMano({ ...f, mano: f.mano === 'MFI' ? 'MFD' : 'MFI' })}>Copiar a la otra mano</button>}
    </div>}
    {lateral ? <fieldset className="faldon-bloque">
      <legend>Cotas de obra</legend>
      <div className="faldon-encuentro">
        <SelectField label="Encuentro con el tubo" value={f.encuentroTubo ?? 'ESTANDAR'} options={['ESTANDAR', 'PEDIDO', 'MANUAL']}
          optionLabel={(tipo) => tipo === 'MANUAL' ? 'A mano' : tipo === 'PEDIDO' ? 'Con medidas del pedido' : 'Estándar'}
          onChange={(tipo) => commit({ encuentroTubo: tipo as FaldonConfiguration['encuentroTubo'] })} />
      </div>
      {f.encuentroTubo === 'PEDIDO' && <div className="faldon-medidas">
        {medida('anchoEncuentro', 'Encuentro desde la pared (cm)', f.anchoEncuentro, (anchoEncuentro) => commit({ anchoEncuentro }))}
        {medida('bajadaEncuentro', 'Bajada bajo el tubo (cm)', f.bajadaEncuentro, (bajadaEncuentro) => commit({ bajadaEncuentro }))}
      </div>}
      <div className="faldon-medidas">
        {laterales.map((key) => medida(key, faldonLabels[key], f[key], (n) => commit({ [key]: n }),
          key === 'desnivelBajo' ? null : ['saliente', 'separacion', 'bajoDesdeSuelo'].includes(key) ? 0 : 0.1))}
      </div>
      {avisoMedida && <p className="faldon-aviso" role="status">{avisoMedida}</p>}
    </fieldset> : <div className="faldon-medidas">
      {frontales.map((key) => medida(key, faldonLabels[key], f[key], (n) => commit({ [key]: n })))}
    </div>}
    <fieldset className="faldon-bloque">
      <legend>Ventana</legend>
      {casilla('Con ventana', Boolean(f.ventana), (con) => commit({ ventana: con ? { ...VENTANA_POR_DEFECTO, alto: null } : null }))}
      {f.ventana && <div className="faldon-medidas">
        <SelectField label="Rollo de cristal (cm)" value={String(f.ventana.rolloCristal ?? 140)} options={['137', '140']}
          onChange={(rollo) => commit({ ventana: { ...f.ventana!, rolloCristal: rollo === '137' ? 137 : 140 } })} />
        {medida('ventana', faldonLabels.ventana, f.ventana.alto, (alto) => commit({ ventana: { ...f.ventana!, alto } }))}
        {(['izquierda', 'derecha', 'abajo'] as const).map((borde) => medida('margen', `Margen ${borde} (cm)`, f.ventana![borde],
          (n) => commit({ ventana: { ...f.ventana!, [borde]: n } }), 0))}
      </div>}
    </fieldset>
    {!lateral && <fieldset className="faldon-bloque">
      <legend>Puerta</legend>
      {casilla('Con puerta', Boolean(f.puerta), (con) => commit({ puerta: con ? { ancho: null, desdeIzquierda: 0, alto: null } : null }))}
      {f.puerta && <div className="faldon-medidas">
        {medida('puerta', faldonLabels.puerta, f.puerta.ancho, (ancho) => commit({ puerta: { ...f.puerta!, ancho } }))}
        {medida('puertaPosicion', 'Desde la izquierda (cm)', f.puerta.desdeIzquierda,
          (desdeIzquierda) => commit({ puerta: { ...f.puerta!, desdeIzquierda } }), 0)}
        {medida('puertaAlto', 'Alto de la puerta (cm)', f.puerta.alto, (alto) => commit({ puerta: { ...f.puerta!, alto } }))}
      </div>}
    </fieldset>}
    <fieldset className="faldon-bloque">
      <legend>Remates</legend>
      {bordesFaldon(f).map((borde: string) => {
        const r = f.remates![borde];
        const conVelcro = r.tipo === 'BN_VELCRO' || r.tipo === 'BN_SOLAPA' || r.tipo === 'UNION_FRONTAL';
        const entrada = !lateral && borde === 'abajo' ? 'ET_BN' : 'ET';
        const opciones = [entrada, 'ET_FLEJE', 'BN_OLLAOS', 'BN_VELCRO', 'BN_TIRA', 'BN_SOLAPA', 'TIRA_CON_OREJA', 'BN', 'AL_CORTE'];
        const admiteUnion = lateral ? borde === 'delante' : borde === 'izquierda' || borde === 'derecha';
        if (admiteUnion) opciones.splice(1, 0, 'UNION_FRONTAL');
        const elegido = r.tiraConOreja && r.tipo === 'BN_TIRA' ? 'TIRA_CON_OREJA' : r.tipo;
        if (!opciones.includes(elegido)) opciones.unshift(elegido);
        return <div key={borde} className="faldon-remate">
          <div className="faldon-medidas">
            <SelectField label={`Remate ${borde}`} value={elegido} options={opciones}
              optionLabel={(tipo) => lateral && tipo === 'UNION_FRONTAL' ? 'Unión con el frontal' : remateLabels[tipo] ?? controlLabel(tipo)}
              onChange={(tipo) => remate(borde, tipo === 'TIRA_CON_OREJA' ? { tipo: 'BN_TIRA', tiraConOreja: true, colocacionTira: null }
                : { tipo: tipo as RemateFaldon['tipo'], tiraConOreja: false, colocacionTira: null })} />
            {!['ET', 'ET_FLEJE', 'AL_CORTE'].includes(r.tipo) && medida(`bastilla_${borde}`, `Bastilla ${borde} (cm)`, r.bastilla,
              (bastilla) => remate(borde, { tipo: r.tipo, bastilla }))}
            {r.tipo === 'UNION_FRONTAL' && medida(`prolongacion_${borde}`, `Prolongación ${borde} (cm)`, r.prolongacion,
              (prolongacion) => remate(borde, { tipo: r.tipo, prolongacion }), 0)}
            {(r.tipo === 'BN_OLLAOS' || r.tipo === 'BN_TIRA') && medida(`paso_${borde}`, `Paso de ollaos ${borde} (cm)`, r.pasoOllaos,
              (pasoOllaos) => remate(borde, { tipo: r.tipo, pasoOllaos }))}
          </div>
          {r.tipo === 'BN_TIRA' && <div className="faldon-medidas">
            {medida(`anchoTira_${borde}`, 'Ancho de corte de la tira (cm)', r.anchoTira,
              (anchoTira) => remate(borde, { tipo: r.tipo, anchoTira }))}
            {medida(`largoTira_${borde}`, 'Largo de la tira (cm, vacío como el borde)', r.largoTira,
              (largoTira) => remate(borde, { tipo: r.tipo, largoTira }))}
            {medida(`extremoOllaos_${borde}`, 'Ollaos desde los extremos (cm)', r.extremoOllaos,
              (extremoOllaos) => remate(borde, { tipo: r.tipo, extremoOllaos }), 0)}
            {medida(`colocacionTira_${borde}`, 'Colocación desde el borde terminado (cm)', r.colocacionTira,
              (colocacionTira) => remate(borde, { tipo: r.tipo, colocacionTira }), 0)}
            {medida(`doblezTira_${borde}`, 'Doblez de la tira (cm)', r.doblezTira,
              (doblezTira) => remate(borde, { tipo: r.tipo, doblezTira }))}
            {medida(`filaOllaosTira_${borde}`, 'Fila de ollaos desde el canto (cm)', r.filaOllaosTira,
              (filaOllaosTira) => remate(borde, { tipo: r.tipo, filaOllaosTira }))}
          </div>}
          {r.tipo === 'ET_FLEJE' && lateral && borde === 'pared' && <div className="faldon-medidas">
            {medida('flejeDesde', 'Fleje desde el bajo (cm)', r.flejeDesde, (flejeDesde) => remate(borde, { tipo: r.tipo, flejeDesde }), 0)}
            {medida('flejeHasta', 'Fleje hasta (cm desde el bajo)', r.flejeHasta, (flejeHasta) => remate(borde, { tipo: r.tipo, flejeHasta }), 0)}
            {medida('desplazamientoFleje', 'Desplazamiento de la referencia del fleje (cm)', r.desplazamientoFleje,
              (desplazamientoFleje) => remate(borde, { tipo: r.tipo, desplazamientoFleje }), 0)}
          </div>}
          {conVelcro && <div className="faldon-medidas">
            <SegmentedField label={`Velcro ${borde}`} value={r.velcro ?? 'SUAVE'} options={['BRAVO', 'SUAVE']}
              onChange={(velcro) => remate(borde, { tipo: r.tipo, velcro: velcro as RemateFaldon['velcro'] })} />
            <SegmentedField label={`Cara del velcro ${borde}`} value={r.velcroCara ?? 'REVÉS'} options={['DERECHO', 'REVÉS']}
              onChange={(velcroCara) => remate(borde, { tipo: r.tipo, velcroCara: velcroCara as RemateFaldon['velcroCara'] })} />
            <SegmentedField label={`Ancho del velcro ${borde} (cm)`} value={String(r.anchoVelcro ?? 5)} options={['3', '5']}
              onChange={(ancho) => remate(borde, { tipo: r.tipo, anchoVelcro: ancho === '3' ? 3 : 5 })} />
          </div>}
        </div>;
      })}
    </fieldset>
    <SegmentedField label="Cara del faldón" value={f.cara ?? 'DERECHO'} options={['DERECHO', 'REVÉS']}
      onChange={(cara) => commit({ cara: cara as FaldonConfiguration['cara'] })} />
  </div>;
}

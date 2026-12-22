import React, { useId, useState } from 'react';
import type { VistaLonaPiscina } from '../../piscinas/flujo/tipos.ts';
import type { MordazasAMedida } from '../../piscinas/tipos.ts';
import { SegmentedField } from '../components/SegmentedField';
import { formatearNumeroEs } from '../remolques/numeroEs';
import { nombreLadoPoligono } from './CamposPoligono';
import { escribirMedidas, leerMedidas } from './medidasMordaza';

const NADA: MordazasAMedida = { desde: 'inicio', medidas: [] };

function CampoMedidas({ medidas, onMedidas, ...resto }: { medidas: number[]; onMedidas: (medidas: number[]) => void }
  & Pick<React.ComponentProps<'input'>, 'id' | 'placeholder' | 'aria-describedby'>) {
  // Mientras se escribe manda el texto; al salir se enseña lo que se ha entendido.
  const [texto, setTexto] = useState<string | null>(null);
  return <input {...resto} type="text" autoComplete="off" value={texto ?? escribirMedidas(medidas)}
    onChange={e => { setTexto(e.target.value); onMedidas(leerMedidas(e.target.value)); }} onBlur={() => setTexto(null)}/>;
}

/** Las mordazas donde ya están los anclajes, con las medidas de la hoja (Iván, 22/12/2026: AR.26.06005). */
export function MordazasMedidas({ aMedida, totalLados, vista, onChange }: {
  aMedida: (MordazasAMedida | null)[]; totalLados: number; vista: VistaLonaPiscina | null;
  onChange: (lado: number, valor: MordazasAMedida) => void;
}) {
  const id = useId();
  return <>
    <p className="piscina-ayuda" id={`${id}-ayuda`}>En cm desde la esquina de la lona hecha, sin contar las de las esquinas. Un lado vacío se reparte por igual.</p>
    {Array.from({ length: totalLados }, (_, i) => {
      const nombre = nombreLadoPoligono(i, totalLados), valor = aMedida[i] ?? NADA;
      const largo = vista?.lados[i], repartidas = vista?.intermedias[i];
      return <div className="piscina-medidas-lado" key={nombre}>
        <label className="form-campo" htmlFor={`${id}-${i}`}>
          <span>{`Lado ${nombre}${largo ? ` · ${formatearNumeroEs(Math.round(largo * 10) / 10)} cm` : ''}${valor.medidas.length ? ` · ${valor.medidas.length === 1 ? '1 mordaza' : `${valor.medidas.length} mordazas`}` : ''}`}</span>
          <CampoMedidas id={`${id}-${i}`} aria-describedby={`${id}-ayuda`} medidas={valor.medidas}
            placeholder={repartidas != null ? `Por igual: ${repartidas}` : 'Por igual'} onMedidas={medidas => onChange(i, { ...valor, medidas })}/>
        </label>
        <SegmentedField label="Medir desde" value={valor.desde === 'inicio' ? nombre[0] : nombre[1]} options={[nombre[0], nombre[1]]}
          onChange={v => onChange(i, { ...valor, desde: v === nombre[0] ? 'inicio' : 'fin' })}/>
      </div>;
    })}
  </>;
}

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Awning } from '../types';
import { AwningFormBody } from './AwningFormBody';
import { NumberField } from './NumberField';
import { SegmentedField } from './SegmentedField';
import { SelectField } from './SelectField';
import { TextField } from './TextField';

function anchos(model: string, etiquetas: string[]) {
  const markup = renderToStaticMarkup(<AwningFormBody reading={false} awning={{ model } as Awning}>
    {etiquetas.map(label => <TextField key={label} label={label} value="" onChange={() => undefined} />)}
  </AwningFormBody>);
  return Object.fromEntries([...markup.matchAll(/data-field="([^"]+)"[^>]*style="grid-column:\d+ \/ span (\d+);/g)].map(match => [match[1], Number(match[2])]));
}

describe('anchos de las opciones del formulario', () => {
  it('Iris mantiene tela junto a rotulación y da sitio a las formas del cofre', () => {
    expect(anchos('IRIS', ['Tela', 'Rotulación tela', 'Tipo de guía', 'Fijación de la guía', 'Forma del cofre', 'Secur Wind Block', 'Telón', 'Lacado'])).toEqual({
      'Tipo de guía': 6, 'Fijación de la guía': 3, 'Forma del cofre': 6, 'Secur Wind Block': 2,
      Telón: 7, Lacado: 12, Tela: 6, 'Rotulación tela': 6,
    });
  });

  it('Electra deja media fila para ventana y media para las tres opciones de confección', () => {
    expect(anchos('ELECTRA', ['Variante', 'Tipo de soporte', 'Lacado', 'Ventana', 'Confección'])).toEqual({
      Variante: 4, 'Tipo de soporte': 5, Lacado: 3, Ventana: 6, Confección: 6,
    });
  });

  it('el lacado de los cofres comparte fila con el accionamiento', () => {
    expect(anchos('CORAL BOX', ['Lacado', 'Dispositivo', 'Sensor', 'Posición motor'])).toEqual({
      Lacado: 3, Dispositivo: 3, Sensor: 3, 'Posición motor': 3,
    });
  });

  it('Cortina conserva juntos los remates sin dejar Abajo solo', () => {
    expect(anchos('CORTINA', ['Soporte', 'Lacado', 'Ventana', 'Laterales', 'Abajo'])).toEqual({
      Soporte: 5, Lacado: 3, Ventana: 4, Laterales: 6, Abajo: 6,
    });
  });

  it('Antica comparte configuración, altura del soporte y lacado', () => {
    expect(anchos('ANTICA', ['Configuración Antica', 'Altura soporte-brazo (cm)', 'Lacado'])).toEqual({
      'Configuración Antica': 6, 'Altura soporte-brazo (cm)': 3, Lacado: 3,
    });
  });

  it('Cambio de cortina mantiene ajuste y remates juntos sin desplazar Arriba', () => {
    expect(anchos('CAMBIO CORTINA', ['Ventana', 'Arriba', 'Ajuste de salida de tela', 'Laterales', 'Abajo'])).toEqual({
      Ventana: 4, Arriba: 8, 'Ajuste de salida de tela': 4, Laterales: 3, Abajo: 5,
    });
    const personalizado = anchos('CAMBIO CORTINA', ['Ventana', 'Arriba', 'Ajuste de salida de tela', 'Ajuste de salida (cm)', 'Laterales', 'Abajo']);
    expect(personalizado.Ventana).toBe(4);
    expect(personalizado.Arriba).toBe(8);
    expect(personalizado.Abajo).toBe(9);
  });

  it('la referencia de ventana deja espacio a sus dos botones sin invadir las cotas', () => {
    expect(anchos('CORTINA', ['Medida a ventana desde', 'Esquina', 'Suelo-ventana', 'Altura ventana'])).toEqual({
      'Medida a ventana desde': 6, Esquina: 2, 'Suelo-ventana': 2, 'Altura ventana': 2,
    });
  });

  it('no estira campos cortos al final de fila (Galicia, Hera, Embudo, Solapas y Faldón)', () => {
    const noop = () => undefined;
    const medir = (model: string, children: React.ReactNode) => {
      const markup = renderToStaticMarkup(<AwningFormBody reading={false} awning={{ model } as Awning}>{children}</AwningFormBody>);
      return Object.fromEntries(
        [...markup.matchAll(/data-field="([^"]+)"[^>]*style="grid-column:(\d+) \/ span (\d+);grid-row:(\d+) \/ span 2"/g)]
          .map(m => [m[1], { col: Number(m[2]), span: Number(m[3]), row: Number(m[4]) }])
      );
    };
    const galicia = medir('GALICIA', <>
      <NumberField label="Bamba (cm)" value={0} onChange={noop} />
      <NumberField label="Ajuste de tela (cm)" value={0} onChange={noop} />
      <SegmentedField label="Rotulación tela" value="NO" options={['NO', 'SI']} onChange={noop} />
    </>);
    expect(galicia['Rotulación tela'].span).toBe(3);

    const hera = medir('HERA', <>
      <NumberField label="Ajuste de tela (cm)" value={0} onChange={noop} />
      <SegmentedField label="Empate indicado por cliente" value="HORIZONTAL" options={['NINGUNO', 'VERTICAL', 'HORIZONTAL']} onChange={noop} />
      <SegmentedField label="Cara hacia el interior (ventana)" value="DERECHO" options={['DERECHO', 'REVÉS']} onChange={noop} />
    </>);
    expect(hera['Cara hacia el interior (ventana)'].span).toBe(6);

    const embudo = medir('EMBUDO', <>
      <TextField label="OF" value="0230230" onChange={noop} />
      <SegmentedField label="Forma del embudo" value="CÓNICO" options={['CÓNICO', 'RECTO']} onChange={noop} />
      <NumberField label="Alto del embudo (cm)" value={145} onChange={noop} />
      <NumberField label="Contorno de arriba (cm)" value={180} onChange={noop} />
      <NumberField label="Contorno de abajo (cm)" value={110} onChange={noop} />
      <NumberField label="Cierre (cm)" value={6} onChange={noop} />
      <NumberField label="Cantidad" value={4} onChange={noop} />
      <SelectField label="Remate de arriba" value="BASTILLA" options={['REFUERZO 10', 'BASTILLA']} onChange={noop} />
      <NumberField label="Bastilla de arriba (cm)" value={4} onChange={noop} />
      <SelectField label="Remate de abajo" value="BASTILLA" options={['REFUERZO 10', 'BASTILLA']} onChange={noop} />
      <NumberField label="Bastilla de abajo (cm)" value={3} onChange={noop} />
      <SelectField label="Sujeción del embudo" value="MORDAZA" options={['MORDAZA']} onChange={noop} />
      <NumberField label="Ancho de cinta (mm)" value={45} onChange={noop} />
      <NumberField label="Largo de cinta larga (cm)" value={80} onChange={noop} />
      <NumberField label="Largo de cinta corta (cm)" value={40} onChange={noop} />
    </>);
    expect(embudo.Cantidad.span).toBe(3);
    expect(embudo['Remate de abajo'].row).toBe(embudo['Bastilla de abajo (cm)'].row);
    expect(embudo['Largo de cinta corta (cm)'].span).toBe(3);

    const solapas = medir('SOLAPAS', <>
      <SegmentedField label="Solapa A · cara velcro 2" value="SUAVE" options={['BRAVO', 'SUAVE']} onChange={noop} />
      <SegmentedField label="Solapa A · lado velcro 2" value="POR DERECHO" options={['POR REVÉS', 'POR DERECHO']} onChange={noop} />
      <SegmentedField label="Solapa A · color velcro 2" value="NEGRO" options={['BLANCO', 'NEGRO']} onChange={noop} />
      <NumberField label="Solapa A · ancho velcro 2 (cm)" value={3} onChange={noop} />
    </>);
    expect(solapas['Solapa A · ancho velcro 2 (cm)'].span).toBe(4);
    expect(solapas['Solapa A · ancho velcro 2 (cm)'].col).toBe(1);

    const faldon = medir('FALDON LATERAL', <TextField label="OF" value="0230240" onChange={noop} />);
    expect(faldon.OF.span).toBe(4);
  });
});

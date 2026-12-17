import React from 'react';
import { ReadPair, readNumber, useReadMode, withUnit } from './ReadMode';
import { readUnitOf } from '../readGroups';
import { InputDecimal } from '../remolques/InputDecimal';

export function NumberField({ label, value, min, max, step, onChange, missing = false, escrito = false, negativo = false }: { label: string; value: number | null; min?: number; max?: number; step?: number; onChange: (value: number | null) => void; missing?: boolean; /** Casilla de texto con coma decimal, sin flechas ni rueda del ratón. */ escrito?: boolean; /** Con `escrito`, admite un menos delante. */ negativo?: boolean }) {
  const reading = useReadMode();
  // En la ficha, la medida con coma decimal y su unidad («12,5 cm»); si la etiqueta ya la
  // dice («Bamba (cm)»), solo el número.
  if (reading) return <ReadPair label={label} value={withUnit(readNumber(value), readUnitOf(label))} />;
  if (escrito) {
    return (
      <label className={`form-campo${missing ? ' is-missing' : ''}`}>
        <span>{label}</span>
        <InputDecimal value={value} negativo={negativo} aria-invalid={missing || undefined} onValor={onChange} />
      </label>
    );
  }
  return (
    <label className={`form-campo${missing ? ' is-missing' : ''}`}>
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value === null ? '' : value}
        aria-invalid={missing || undefined}
        onChange={(event) => {
          const raw = event.target.value;
          onChange(raw === '' ? null : Number(raw));
        }}
      />
    </label>
  );
}

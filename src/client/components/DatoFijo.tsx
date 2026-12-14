import React, { useId } from 'react';
import { ReadPair, useReadMode } from './ReadMode';

export function DatoFijo({ label, value }: { label: string; value: string }) {
  const id = useId();
  const reading = useReadMode();
  if (reading) return <ReadPair label={label} value={value} />;
  return <div className="field dato-calculado">
    <span id={id}>{label}</span>
    <output aria-labelledby={id}>{value}</output>
  </div>;
}

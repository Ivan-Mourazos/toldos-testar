import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { NumberField } from './NumberField';

// «Ajuste de tela»: con la rueda y el campo de número se ponía raro; se escribe a mano, con
// coma decimal y en negativo para quitar tela (Iván, 17/12/2026).
describe('NumberField escrito a mano', () => {
  it('es una casilla de texto con coma decimal que enseña el negativo', () => {
    const html = renderToStaticMarkup(<NumberField label="Ajuste de tela (cm)" value={-3.1} escrito negativo onChange={() => undefined} />);
    expect(html).toContain('type="text"');
    expect(html).toContain('inputMode="decimal"');
    expect(html).toContain('value="-3,1"');
    expect(html).not.toContain('type="number"');
  });

  it('sin «escrito» sigue siendo el campo de número de siempre', () => {
    const html = renderToStaticMarkup(<NumberField label="Bamba (cm)" value={20} onChange={() => undefined} />);
    expect(html).toContain('type="number"');
  });
});

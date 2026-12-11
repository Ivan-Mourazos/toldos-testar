import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SegmentedField } from './SegmentedField';

const render = (options: string[], value: string) => renderToStaticMarkup(
  <SegmentedField label="Ventana" value={value} options={options} onChange={() => undefined} />,
);

describe('SegmentedField', () => {
  it.each([['NO', 'SI'], ['NO', 'SÍ']])('da ancho natural a %s · %s', (no, si) => {
    const html = render([no, si], si);
    expect(html).toContain('segmented-control is-si-no');
    expect(html).toMatch(/aria-pressed="false">No<.*aria-pressed="true">Sí</);
  });

  it('conserva el orden que recibe y distingue las demás parejas de opciones', () => {
    expect(render(['SÍ', 'NO'], 'NO')).toMatch(/aria-pressed="false">Sí<.*aria-pressed="true">No</);
    expect(render(['NORMALES', 'CRUZADOS'], 'NORMALES')).not.toContain('is-si-no');
  });
});

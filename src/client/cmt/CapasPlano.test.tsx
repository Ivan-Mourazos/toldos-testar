import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { CapaPlano } from '../../cmt/preparacion/capas';
import { CapasPlano, decisionesDeCapas } from './CapasPlano';

const capas: CapaPlano[] = [
  { capa: 'Ejes', color: 7, piezas: 2, herramienta: 'NO_CORTAR', origen: 'tabla' },
  { capa: 'CUTTER', color: 112, piezas: 1, herramienta: 'DISCO1', origen: 'plano' },
  { capa: 'Nueva', color: 3, piezas: 1, origen: 'nueva' },
];
const base = { EJES: 'NO_CORTAR', CUTTER: 'CUTTER' } as const;

it('muestra las capas conocidas en un desplegable cerrado con las etiquetas y el cambio local', () => {
  const html = renderToStaticMarkup(<CapasPlano capas={capas} base={base} valor={{}} onAplicar={() => {}} />);
  expect(html).toMatch(/<details[^>]*><summary>Capas del plano<\/summary>/);
  expect(html).toContain('Herramienta para Ejes');
  expect(html).toContain('2 elementos');
  expect(html).toContain('No cortar (solo en el plano)');
  expect(html).toContain('Disco 1');
  expect(html.match(/Solo en este plano/g)).toHaveLength(1);
  expect(html).not.toContain('Herramienta para Nueva');
  expect(html).toContain('Aplicar capas');
});

it('conserva otras decisiones de capa y retira el cambio local al volver a la herramienta inicial', () => {
  expect(decisionesDeCapas({ marco: 1, capas: { Cutter: 'DISCO1', Nueva: 'DISCO2' }, solapes: { grupo: 'CUTTER' } },
    { Ejes: 'texto', CUTTER: 'CUTTER' }, base))
    .toEqual({ marco: 1, capas: { Nueva: 'DISCO2', Ejes: 'texto' } });
});

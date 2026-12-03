import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { TablaCandidatos } from './BuscarPlanoToldos';

const candidatos = ['borrador', 'copia'].map(id => ({
  id, nombre: id + '.dwg', carpeta: 'TOLDOS', fecha: '2026-12-03', valido: true, coincide: false, usable: true, motivo: '', sha256: 'huella',
}));

it('agrupa la elección por archivo y solo marca el plano elegido', () => {
  const html = renderToStaticMarkup(<TablaCandidatos candidatos={candidatos} elegido="copia" guardando={false} elegir={() => {}} />);
  const radios = html.match(/<input[^>]+>/g) ?? [];
  expect(radios).toHaveLength(2);
  expect(radios.every(radio => radio.includes('type="radio"'))).toBe(true);
  const grupo = radios[0]?.match(/name="[^"]+"/)?.[0];
  expect(grupo).toBeTruthy();
  expect(radios[1]?.match(/name="[^"]+"/)?.[0]).toBe(grupo);
  expect(radios[0]).not.toContain('checked');
  expect(radios[1]).toContain('checked=""');
  expect(html).toContain('borrador.dwg</label>');
  expect(html).toContain('copia.dwg</label>');
});

it('bloquea el cambio de fila mientras se está copiando', () => {
  const html = renderToStaticMarkup(<TablaCandidatos candidatos={candidatos} elegido="copia" guardando elegir={() => {}} />);
  expect(html.match(/<input[^>]* disabled=""/g)).toHaveLength(2);
});

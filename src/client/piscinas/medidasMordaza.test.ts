import { expect, it } from 'vitest';
import { AR2605269 } from '../../piscinas/casos.ts';
import { actualizarMordazasAMedida, cambiarPosicionMordazas } from './FichaPiscina';
import { escribirMedidas, leerMedidas } from './medidasMordaza';

it.each([
  ['75 - 148 - 215', [75, 148, 215]], ['75-148-215', [75, 148, 215]], ['75,5 - 148', [75.5, 148]], ['75, 148, 215', [75, 148, 215]],
  ['75,148,215', [75, 148, 215]], ['75.5; 148/215', [75.5, 148, 215]], ['', []], [' - ', []], ['75 -', [75]],
])('lee «%s»', (texto, medidas) => expect(leerMedidas(texto)).toEqual(medidas));

it('las escribe como en la hoja y se vuelven a leer igual', () => {
  expect(escribirMedidas([75, 148.5, 1215])).toBe('75 - 148,5 - 1215');
  expect(leerMedidas(escribirMedidas([75, 148.5, 1215]))).toEqual([75, 148.5, 1215]);
});

it('pasar a «A medida», escribir un lado y volver a «Por igual» conserva lo escrito por si se vuelve', () => {
  const aMedida = cambiarPosicionMordazas(AR2605269, {}, true);
  expect(aMedida.ficha.amarre).toMatchObject({ aMedida: [null, null, null, null] });
  const escrita = actualizarMordazasAMedida(aMedida.ficha, 0, { desde: 'fin', medidas: [75, 148] });
  expect(escrita.amarre).toMatchObject({ aMedida: [{ desde: 'fin', medidas: [75, 148] }, null, null, null] });
  const igual = cambiarPosicionMordazas(escrita, aMedida.memoria, false);
  expect(igual.ficha.amarre).not.toHaveProperty('aMedida');
  expect(cambiarPosicionMordazas(igual.ficha, igual.memoria, true).ficha).toEqual(escrita);
});

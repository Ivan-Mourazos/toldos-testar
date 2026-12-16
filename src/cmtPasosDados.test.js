import { expect, it } from 'vitest';
import { pasoDado } from './cmtPasosDados.js';

// Avisos reales del barrido de los 300 planos más recientes (16/12/2026).
it.each([
  ['Plano DWG en metros: se pasa a mm (×1000)', 'Medidas pasadas de metros a mm'],
  ['Se han omitido 17 de espacio papel (no se cortan)', 'Apartados porque no se cortan: 17 elementos de la presentación'],
  ['Se han omitido 1 de espacio papel (no se cortan)', 'Apartados porque no se cortan: 1 elemento de la presentación'],
  ['Se han omitido 2 HATCH', 'Apartados porque no se cortan: 2 rellenos'],
  ['Se han omitido 2 HATCH, 1 IMAGE', 'Apartados porque no se cortan: 2 rellenos y 1 imagen'],
  ['Se han descompuesto 30 cotas', 'Descompuestos en trazos: 30 cotas'],
  ['Se han descompuesto 14 cotas y 1 bloques', 'Descompuestos en trazos: 14 cotas y 1 bloque'],
  ['Se han descompuesto 44 cotas y 162 bloques y 38 polilíneas', 'Descompuestos en trazos: 44 cotas, 162 bloques y 38 polilíneas'],
  ['Se han descompuesto 3 textos de varias líneas', 'Separados en renglones 3 textos de varias líneas'],
  ['Se han quitado 114.665,71 mm de trazos repetidos', 'Quitados 114.665,71 mm de trazos que iban dos veces por el mismo sitio'],
  ['Hay 12 elementos en la capa 0 que no son el marco: no se cortan', 'Apartados porque no se cortan: 12 elementos de la capa 0 que no son el marco'],
  ['El carácter ∅ se dibuja con la fuente de reserva l_10646.ttf', 'El símbolo ∅ se ha dibujado con otra fuente porque Arial no lo tiene'],
  ['La fuente txt no está disponible junto a Arial; se ha sustituido por Arial', 'Textos con la fuente txt dibujados con Arial: mira en la vista previa que se lean bien'],
  ['Se han omitido las rayas de subrayado, suprarrayado o tachado de los textos', 'Quitadas las rayas de subrayado o tachado de los textos'],
  ['Hay controles de párrafo sin contraste CAD: sangría o tabulador de párrafo', 'Un texto lleva sangría o tabulador de párrafo: mira en la vista previa que quede bien colocado'],
])('«%s» se cuenta como paso dado', (aviso, paso) => {
  expect(pasoDado(aviso)).toBe(paso);
});

it('un aviso que no conoce no lo cambia', () => {
  expect(pasoDado('Texto no admitido')).toBeNull();
});

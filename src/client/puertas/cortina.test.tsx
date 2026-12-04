import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { cortina5591A, cortina5863A } from '../../puertas/__fixtures__/cortinas.ts';
import { ConfigurarCortina, VistaCortina } from './Cortina';
import { datosBobinaCortina } from './bobinaCortina';
import { generarCortePuertas } from '../../puertas/corte.ts';
import { pedidoDe } from '../../puertas/__fixtures__/ejemplos.ts';
import { CorteResumen } from './VistaCortePuertas';

it('ficha del 05863 en cm con el resultado, la tabla de bordes y las ruedas', () => {
  const html = renderToStaticMarkup(<ConfigurarCortina p={cortina5863A()} cambiar={() => {}} derecha="alzado" />);
  expect(html).toContain('Lona terminada 363 × 321,5 · cortada 382 × 330,5 cm');
  expect(html).toContain('medidas en cm');
  for (const lado of ['Arriba', 'Abajo', 'Izquierda', 'Derecha']) expect(html).toContain(`>${lado}<`);
  expect(html).toContain('116; 232; 348');
  expect(html).not.toContain('(mm)');
});

it('vista del 05591 con 7 ollaos y 3 ruedas', () => {
  const html = renderToStaticMarkup(<VistaCortina puerta={cortina5591A()} />);
  expect((html.match(/class="cortina-ollao"/g) ?? []).length).toBe(7);
  expect((html.match(/class="cortina-rueda"/g) ?? []).length).toBe(3);
});

it('la bobina VIP-FR aporta el color y el ancho aunque su familia de catálogo solo diga Plástica', () => {
  expect(datosBobinaCortina('VIPFRNA04P250|||250|||LONA VIP-FR 2L M2 580GR :66658 NARANJA RAL 2004 :250AN|||PLASTICA (LONA)'))
    .toMatchObject({ material: 'VIP-FR 2L M2 580GR', color: 'NARANJA 2004', rollo: 250 });
});

it('el corte muestra el rollo ocupado en cm sin contar el espacio de los rótulos', () => {
  const lona = cortina5591A();
  const calculado = generarCortePuertas(pedidoDe('AR2605591', lona, lona));
  const datos = { ...calculado, cortesPlano: [{ vista: [], medidasMm: { ancho: 4243.92, alto: 2903.41 } }] };
  const html = renderToStaticMarkup(<CorteResumen enCm vista={{ actual: { entrada: '', datos }, anticuada: false, calcular: async () => {} }} />);
  expect(html).toContain('Ocupa 423 × 250 cm · rollo de 250 cm');
  expect(html).not.toContain('2903');
});

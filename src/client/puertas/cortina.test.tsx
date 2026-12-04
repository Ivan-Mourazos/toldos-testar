import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { cortina5591A, cortina5591B, cortina5863A, cortina5863B } from '../../puertas/__fixtures__/cortinas.ts';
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

it.each([['A', cortina5591A], ['B', cortina5591B]])('alzado del 05591 %s con los dos contornos, las cotas y las uniones', (_lado, crear) => {
  const html = renderToStaticMarkup(<VistaCortina puerta={crear()} />);
  for (const texto of ['B.N. + 3 RUEDAS SAHECO', 'B.D. + 7 OLLAOS N14 LP', '48,67 cm', '140 cm', '297 cm',
    '153,5 cm', '306 cm', 'SOLAPE 5 CM', 'EMPATE 2 CM']) expect(html).toContain(texto);
  expect(html).toContain('<rect class="cortina-cortada"');
  expect(html).toContain('<rect class="puerta-pano"');
});

it.each([['A', cortina5863A], ['B', cortina5863B]])('alzado del 05863 %s con la cadena de ruedas desde los extremos', (lado, crear) => {
  const lona = crear();
  const html = renderToStaticMarkup(<VistaCortina puerta={lona} />);
  expect([...html.matchAll(/class="puerta-cota-texto"[^>]*>(116|15)</g)].map(m => Number(m[1])))
    .toEqual(lado === 'A' ? [116, 116, 116, 15] : [15, 116, 116, 116]);
  expect(html).toContain('BASTILLA 10 + ATORNILLADA A PARED');
  expect(html).toContain('116, 232 Y 348 CM DEL LADO ATORNILLADO');
  expect(html).toContain('EMPATE 2 CM');
  expect(html).not.toContain('SOLAPE');
});

it('omite el empate si la caída cortada cabe en el rollo', () => {
  const html = renderToStaticMarkup(<VistaCortina puerta={{ ...cortina5863A(), rollo: 350 }} />);
  expect(html).not.toContain('EMPATE');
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

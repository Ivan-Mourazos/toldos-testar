import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { CorteResumen, type VistaCorte } from './VistaCortePuertas';

const vista: VistaCorte = { actual: { entrada: '', cargando: true }, anticuada: false, calcular: async () => {},
  lonas: [{ clave: 'AZUL|3000', material: 'Azul', anchoRollo: 3000 }] };

it('mantiene el largo al recalcular y omite el campo en solo lectura', () => {
  const html = renderToStaticMarkup(<CorteResumen vista={vista} largos={{ 'AZUL|3000': 30.5 }} cambiarLargo={() => {}} />);
  expect(html).toContain('calculando…');
  expect(html).toContain('Largo del rollo (m)');
  expect(html).toContain('Sin límite');
  expect(html).toContain('30,5');
  expect(html).not.toContain('Azul');
  expect(renderToStaticMarkup(<CorteResumen vista={vista} />)).not.toContain('<input');
});

it('dice qué pieza no cabe en el rollo', () => {
  const texto = 'LAC900: la pieza A1 mide 2,41 m y no cabe en un rollo de 2 m.';
  const datos = { resultados: [], cortes: [], sinOf: [], avisos: [{ codigo: 'LARGO_ROLLO', nivel: 'error' as const, texto }] };
  expect(renderToStaticMarkup(<CorteResumen vista={{ ...vista, actual: { entrada: '', datos } }} cambiarLargo={() => {}} />)).toContain(texto);
});

it('distingue las lonas mientras espera el cálculo', () => {
  const lonas = [...vista.lonas!, { clave: 'ROJO|2000', material: 'Rojo', anchoRollo: 2000 }];
  const html = renderToStaticMarkup(<CorteResumen vista={{ ...vista, actual: null, lonas }} cambiarLargo={() => {}} />);
  expect(html.match(/<input/g)).toHaveLength(2);
  expect(html).toContain('Azul');
  expect(html).toContain('Rojo');
});

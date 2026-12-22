import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { nuevaPuertaDeCliente } from '../../puertas/nuevaPuertaCliente.ts';
import { anchoArial } from '../../domain/corteLona/texto.js';
import { calcularPuerta } from '../../puertas/calcular.ts';
import { pedidoBelts3480, pedidoLuz0374, pedidoBelts4762, pedidoLuz2927, pedidoLuz4660 } from '../../puertas/__fixtures__/beltsLuz.ts';
import { modelosInicio } from '../modelosInicio';
import { AlzadoPuerta } from './AlzadoPuerta';
import { ConfigurarBelts } from './ConfigurarBelts';
import { ConfigurarPuertasLuz } from './ConfigurarPuertasLuz';

describe('Pantallas de Puertas · Belts Vigo y Puertas Luz (en mm)', () => {
  it('modelosInicio lista los tipos de Belts Vigo y Puertas Luz como clientes habilitados', () => {
    const belts = modelosInicio('puertas', [], '', 'belts')[0].modelos;
    expect(belts.map(m => m.nombre)).toEqual(['Apilable', 'Enrollable']);
    expect(belts.every(m => !m.proximamente)).toBe(true);

    const luz = modelosInicio('puertas', [], '', 'puertasluz')[0].modelos;
    expect(luz.map(m => m.nombre)).toEqual(['Apilable', 'Enrollable', 'Enrollable transparente']);
    expect(luz.every(m => !m.proximamente)).toBe(true);
  });

  it('ConfigurarBelts renderiza medidas en mm, pestañas, alzado por el revés y tabla de piezas', () => {
    const puerta = pedidoBelts4762().elementos[0].input;
    const html = renderToStaticMarkup(<ConfigurarBelts p={puerta} cambiar={() => undefined} derecha="alzado" letra="A" />);
    expect(html).toContain('Belts Vigo · medidas en mm');
    expect(html).toContain('value="2880"');
    expect(html).toContain('value="5210"');
    expect(html).toContain('Bajo y saco');
    expect(html).toContain('vista por el revés');
    expect(html).toContain('2910 × 5405');
  });

  it('ConfigurarPuertasLuz renderiza apilable y enrollable transparente en mm con sus piezas', () => {
    const apilable = pedidoLuz2927().elementos[0].input;
    const htmlAp = renderToStaticMarkup(<ConfigurarPuertasLuz p={apilable} cambiar={() => undefined} derecha="alzado" letra="A" />);
    expect(htmlAp).toContain('Puertas Luz · medidas en mm');
    expect(htmlAp).toContain('value="3590"');
    expect(htmlAp).toContain('value="4580"');
    expect(htmlAp).toContain('Faldón y arena');
    expect(htmlAp).toContain('Saco para arena');
    expect(htmlAp).toContain('3590 × 220');

    const transp = pedidoLuz4660().elementos[0].input;
    const htmlTr = renderToStaticMarkup(<ConfigurarPuertasLuz p={transp} cambiar={() => undefined} derecha="alzado" letra="A" />);
    expect(htmlTr).toContain('Tramos');
    expect(htmlTr).toContain('value="2070"');
    expect(htmlTr).toContain('1990 × 920');
  });

  it('nueva puerta vacía de ambos clientes avisa de los campos pendientes sin fallar', () => {
    const htmlB = renderToStaticMarkup(<ConfigurarBelts p={nuevaPuertaDeCliente('belts', 'enrollable')} cambiar={() => undefined} derecha="alzado" letra="A" />);
    const htmlL = renderToStaticMarkup(<ConfigurarPuertasLuz p={nuevaPuertaDeCliente('puertasluz', 'apilable')} cambiar={() => undefined} derecha="alzado" letra="A" />);
    expect(htmlB).toContain('pendientes');
    expect(htmlL).toContain('pendientes');
  });

  // En mm las notas ocupan más que en el plano y en las puertas estrechas se montaban (AR2604660, AR2604762).
  it.each([['Luz 2927', pedidoLuz2927], ['Luz 4660', pedidoLuz4660], ['Luz 0374', pedidoLuz0374], ['Belts 4762', pedidoBelts4762], ['Belts 3480', pedidoBelts3480]])(
    '%s: las notas de una misma línea no se pisan', (_n, pedido) => {
      const puerta = pedido().elementos[0].input;
      const html = renderToStaticMarkup(<AlzadoPuerta puerta={puerta} resultado={calcularPuerta(puerta)} />);
      const notas = [...html.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"([^>]*)>([^<]+)</g)]
        .filter(m => /DEJAR 30|CERRAR E|PISAR 30 mm|RELLENE|HUECOS|VELCRO/.test(m[4]) && !m[3].includes('rotate'))
        .map(m => {
          const letra = Number(/font-size:([\d.]+)px/.exec(m[3])![1]), ancho = anchoArial(m[4], letra * 0.716);
          const x = Number(m[1]) - (m[3].includes('"end"') ? ancho : m[3].includes('"middle"') ? ancho / 2 : 0);
          return { texto: m[4], x0: x, x1: x + ancho, y0: Number(m[2]) - letra * 0.716, y1: Number(m[2]) };
        });
      expect(notas.length).toBeGreaterThan(1);
      const pisadas = notas.flatMap((a, i) => notas.slice(i + 1)
        .filter(b => Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0) && Math.min(a.y1, b.y1) > Math.max(a.y0, b.y0)).map(b => [a.texto, b.texto]));
      expect(pisadas).toEqual([]);
    });
});

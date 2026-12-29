import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { nuevaPuertaDeCliente } from '../../puertas/nuevaPuertaCliente.ts';
import { enrolleTgm } from '../../puertas/tgm.ts';
import { numeroPuerta } from './medidasPuertas';
import { SimuladorEnrolle, SimuladorPuerta } from './SimuladorEnrolle';

const enrolle = (abajo: 'saco' | 'tubo' = 'saco') => {
  const p = nuevaPuertaDeCliente('tgm', 'enrollable');
  return enrolleTgm({ ...p, frente: 300, tgm: { ...p.tgm!, altoHueco: 400, abajo } })!;
};

describe('simulador de enrolle', () => {
  it('presenta el mínimo, el diámetro, un control nativo y una fila por tubo', () => {
    const html = renderToStaticMarkup(<SimuladorEnrolle enrolle={enrolle()} />);
    expect(html).toContain('Separación mínima');
    expect(html).toContain('Diámetro final');
    const { conErrores } = enrolle().colocacion;
    expect(html).toContain('Con los tubos 5 mm fuera de su sitio');
    expect(html).toContain(`<dd>${numeroPuerta(conErrores!.separacion)} mm</dd>`);
    expect(html.match(/<tr>/g)).toHaveLength(4);
    expect(html).toContain('type="range"');
    expect(html).toContain('Reproducir');
    expect(html).toContain('Ir al punto más justo');
    expect(html).toContain(`max="${enrolle().largo}"`);
  });

  it('permite editar las marcas pero deja fijo el tubo que va en el cierre', () => {
    const html = renderToStaticMarkup(<SimuladorEnrolle enrolle={enrolle('tubo')} manual cambiarManual={() => undefined} />);
    expect(html).toContain('Marca del tubo 1 (mm)');
    expect(html).toContain('Marca del tubo 2 (mm)');
    expect(html).not.toContain('Marca del tubo 3 (mm)');
  });

  it('deja ver el rollo con cada grosor y ofrece recalcular solo a los pedidos anteriores', () => {
    const e = enrolle();
    const html = renderToStaticMarkup(<SimuladorEnrolle enrolle={e} cambiarManual={() => undefined} />);
    for (const texto of ['1,2 mm (apretado)', '1,5 mm<', '1,8 mm (flojo)', '>Ajustadas<', '>Holgadas<']) expect(html.split(texto), texto).toHaveLength(2);
    // Al abrir enseña la entrada como se suelda, y aparte lo que queda en el supuesto peor.
    const { peor, casos } = e.colocacion;
    expect(html).toContain('aria-pressed="true">Como se suelda<');
    expect(html).toContain(`<dd>${numeroPuerta(casos[0].pareja!.separacion)} mm</dd>`);
    expect(html).toContain('En el peor supuesto');
    expect(html).toContain(`<dd>${numeroPuerta(peor!.pareja.separacion)} mm</dd>`);
    expect(html).not.toContain('Recalcular el reparto');
    expect(renderToStaticMarkup(<SimuladorEnrolle enrolle={e} recalcular={() => undefined} />)).toContain('Recalcular el reparto');
  });

  it('si en algún supuesto los tubos se montan, abre en ese', () => {
    const p = nuevaPuertaDeCliente('tgm', 'enrollable');
    // Las marcas y el tubo del AR2605784.
    const e = enrolleTgm({ ...p, frente: 393.2, tgm: { ...p.tgm!, altoHueco: 380, altoTotal: 382.8, abajo: 'tubo', diametroTubo: 50, nTubos: 4, tubosManual: [957.8, 1814.8, 2891.8, 3828] } })!;
    const { peor } = e.colocacion, html = renderToStaticMarkup(<SimuladorEnrolle enrolle={e} />);
    expect(peor!.pareja.separacion).toBeLessThan(0);
    expect(html.split(`<dd>${numeroPuerta(peor!.pareja.separacion)} mm</dd>`)).toHaveLength(3);
  });

  it.each(['portanova', 'belts', 'puertasluz', 'santapau'])('%s: con los tubos en la hoja sale el mismo simulador, sin proponer otros', cliente => {
    const p = { ...nuevaPuertaDeCliente(cliente, 'enrollable'), frente: 300, alto: 400, entradas: [60, 170, 290].map(altura => ({ altura, diametro: 42 as const, largo: 300, alto: 14.5, huecos: [] })) };
    const html = renderToStaticMarkup(<SimuladorPuerta p={p} />);
    expect(html).toContain('Tubo de enrolle (mm)');
    expect(html).toContain('Como se suelda');
    expect(html.match(/<tr>/g)).toHaveLength(4);
    for (const texto of ['Reparto igual', 'Colocar los tubos a mano', 'Recalcular']) expect(html).not.toContain(texto);
    expect(renderToStaticMarkup(<SimuladorPuerta p={{ ...p, entradas: [] }} />)).toContain('Escribe el frente');
  });
});

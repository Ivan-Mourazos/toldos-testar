import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { nuevaPuertaDeCliente } from '../../puertas/nuevaPuertaCliente.ts';
import { enrolleTgm } from '../../puertas/tgm.ts';
import { numeroPuerta } from './medidasPuertas';
import { SimuladorEnrolle } from './SimuladorEnrolle';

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
    for (const texto of ['0,8 mm (apretado)', '1 mm<', '1,2 mm (flojo)', '>Ajustadas<', '>Holgadas<']) expect(html.split(texto), texto).toHaveLength(2);
    // Al abrir enseña el supuesto que peor queda, con su misma separación.
    const { peor } = e.colocacion;
    expect(html).toContain(`aria-pressed="true">${peor!.holgada ? 'Holgadas' : 'Ajustadas'}<`);
    expect(html).toContain(`<dd>${numeroPuerta(peor!.pareja.separacion)} mm</dd>`);
    expect(html).not.toContain('Recalcular el reparto');
    expect(renderToStaticMarkup(<SimuladorEnrolle enrolle={e} recalcular={() => undefined} />)).toContain('Recalcular el reparto');
  });
});

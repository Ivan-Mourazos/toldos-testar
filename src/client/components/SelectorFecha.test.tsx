import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  MENSAJE_ERROR_FECHA,
  PanelCalendario,
  SelectorFecha,
  resolverTextoFecha,
} from './SelectorFecha';

const noop = () => undefined;

describe('SelectorFecha · contrato del campo', () => {
  it('muestra la fecha en dd/mm/aaaa en un campo de texto con botón de calendario y popover nativo', () => {
    const html = renderToStaticMarkup(
      <SelectorFecha
        id="fecha-pedido"
        aria-label="Fecha del pedido"
        value="2026-12-22"
        className="extra"
        onChange={noop}
      />,
    );
    expect(html).toContain('type="text"');
    expect(html).not.toContain('type="date"');
    expect(html).toContain('id="fecha-pedido"');
    expect(html).toContain('aria-label="Fecha del pedido"');
    expect(html).toContain('value="22/12/2026"');
    expect(html).toContain('class="selector-fecha extra"');
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Abrir calendario"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('popover="auto"');
  });

  it('cuando está vacío enseña el placeholder dd/mm/aaaa y propaga disabled y required', () => {
    const html = renderToStaticMarkup(
      <SelectorFecha value="" disabled required onChange={noop} />,
    );
    expect(html).toContain('placeholder="dd/mm/aaaa"');
    expect(html).toContain('value=""');
    expect(html).toContain('aria-required="true"');
    expect(html.match(/disabled=""/g)).toHaveLength(2);
  });
});

describe('SelectorFecha · validación de texto escrito', () => {
  const hoy = '2026-12-22';

  it('convierte fechas válidas a ISO y solo marca cambio si la fecha es distinta', () => {
    expect(resolverTextoFecha('22/12/2026', '2026-12-22', false, hoy)).toEqual({
      estado: 'valido',
      valor: '2026-12-22',
      texto: '22/12/2026',
      cambio: false,
    });
    expect(resolverTextoFecha('05-03-26', '2026-12-22', false, hoy)).toEqual({
      estado: 'valido',
      valor: '2026-03-05',
      texto: '05/03/2026',
      cambio: true,
    });
    expect(resolverTextoFecha('050326', '', false, hoy)).toEqual({
      estado: 'valido',
      valor: '2026-03-05',
      texto: '05/03/2026',
      cambio: true,
    });
    expect(resolverTextoFecha('5/3', '', false, hoy)).toEqual({
      estado: 'valido',
      valor: '2026-03-05',
      texto: '05/03/2026',
      cambio: true,
    });
  });

  it('si el texto es inválido no cambia el valor y prepara el mensaje de ayuda', () => {
    expect(resolverTextoFecha('31/02/2026', '2026-12-22', false, hoy)).toEqual({ estado: 'invalido' });
    expect(resolverTextoFecha('hola', '2026-12-22', true, hoy)).toEqual({ estado: 'invalido' });
    expect(MENSAJE_ERROR_FECHA).toBe('Escribe la fecha como 22/12/2026');
  });

  it('al vaciar: borra si no es required, y recupera el valor anterior si es required', () => {
    expect(resolverTextoFecha('', '2026-12-22', false, hoy)).toEqual({
      estado: 'valido',
      valor: '',
      texto: '',
      cambio: true,
    });
    expect(resolverTextoFecha('', '', false, hoy)).toEqual({
      estado: 'valido',
      valor: '',
      texto: '',
      cambio: false,
    });
    expect(resolverTextoFecha('   ', '2026-12-22', true, hoy)).toEqual({
      estado: 'valido',
      valor: '2026-12-22',
      texto: '22/12/2026',
      cambio: false,
    });
  });
});

describe('PanelCalendario · rejilla, accesibilidad y vista de 12 meses', () => {
  const base = {
    valor: '2026-12-15',
    hoy: '2026-12-22',
    mesVisible: '2026-12-01',
    diaFocado: '2026-12-15',
    vistaMeses: false,
    required: false,
    onCambiarMes: noop,
    onAlternarVistaMeses: noop,
    onElegirMes: noop,
    onElegirDia: noop,
    onMoverFocoDia: noop,
    onElegirHoy: noop,
    onBorrar: noop,
  };

  it('pinta 6 filas de lunes a domingo, 1 solo día tabulable, roles, hoy, elegido y todos los botones con type="button"', () => {
    const html = renderToStaticMarkup(<PanelCalendario {...base} />);

    expect(html).toContain('Diciembre de 2026');
    expect(html).toContain('aria-label="Mes anterior"');
    expect(html).toContain('aria-label="Mes siguiente"');
    expect(html).toContain('role="grid"');
    expect(html.match(/role="columnheader"/g)).toHaveLength(7);
    expect(html.match(/role="gridcell"/g)).toHaveLength(42);
    // Solo un día tabulable dentro de la rejilla.
    expect(html.match(/role="gridcell"[^>]*tabindex="0"/g)).toHaveLength(1);
    expect(html).toContain('data-iso="2026-12-15"');
    expect(html).toMatch(/data-iso="2026-12-15"[^>]*es-elegido[^>]*tabindex="0"[^>]*aria-label="martes, 15 de diciembre de 2026"[^>]*aria-selected="true"/);
    expect(html).toMatch(/data-iso="2026-12-22"[^>]*es-hoy[^>]*aria-label="martes, 22 de diciembre de 2026"[^>]*aria-selected="false"[^>]*aria-current="date"/);
    // Días de meses vecinos presentes y pulsables.
    expect(html).toContain('data-iso="2026-11-30"');
    expect(html).toContain('es-otro-mes');
    // Pie con Hoy y Borrar.
    expect(html).toContain('>Hoy<');
    expect(html).toContain('>Borrar<');
    // Ningún botón sin type="button".
    const botones = html.match(/<button\b[^>]*>/g) ?? [];
    expect(botones.length).toBeGreaterThan(45);
    for (const boton of botones) {
      expect(boton).toContain('type="button"');
    }
  });

  it('oculta «Borrar» cuando el campo es required', () => {
    const html = renderToStaticMarkup(<PanelCalendario {...base} required />);
    expect(html).toContain('>Hoy<');
    expect(html).not.toContain('>Borrar<');
  });

  it('en vista de meses enseña el año, los 12 meses y flechas de año anterior/siguiente', () => {
    const html = renderToStaticMarkup(<PanelCalendario {...base} vistaMeses />);
    expect(html).toContain('>2026<');
    expect(html).toContain('aria-label="Año anterior"');
    expect(html).toContain('aria-label="Año siguiente"');
    expect(html).toContain('aria-label="Meses de 2026"');
    expect(html.match(/<button[^>]*class="selector-fecha-mes[\s"]/g)).toHaveLength(12);
    expect(html).toContain('aria-label="diciembre de 2026" aria-pressed="true"');
    expect(html).not.toContain('role="grid"');
  });
});

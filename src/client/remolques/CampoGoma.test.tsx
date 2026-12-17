import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GOMAS_SEED, SIN_GOMA, metrosGoma, type Goma } from '../../remolques/calc/goma.ts';
import { emptyBaqueton, emptyGanado, emptyLona } from '../../remolques/entradas-vacias.ts';
import {
  CampoGoma,
  elegirGoma,
  escribirMetrosGoma,
  opcionesGoma,
  volverAMetrosCalculados,
} from './CampoGoma';
import { FormularioBaqueton } from './FormularioBaqueton';
import { FormularioGanado } from './FormularioGanado';
import { FormularioLona } from './FormularioLona';
import { pedirGomas } from './useRemolques';

const MATERIALES = [
  { nombre: 'LONA NS86 2L 630 g/m² :VERDE: 250 AN', codigoBobina: 'NS86VE26P250', stockArzua: 84.75 },
];

describe('CampoGoma · opciones y cambios de valor', () => {
  it('incluye «Sin goma» primero y cada goma con color y grosor', () => {
    const opciones = opcionesGoma(GOMAS_SEED);
    expect(opciones[0]).toEqual({ value: SIN_GOMA, label: 'Sin goma' });
    expect(opciones).toContainEqual({ value: 'GOMAELBLAN6MM', label: 'Blanco · 6 mm' });
    expect(opciones).toContainEqual({ value: 'GOMAELNEGR10MM', label: 'Negro · 10 mm' });
    expect(opciones).toHaveLength(GOMAS_SEED.length + 1);
  });

  it('al elegir goma desde undefined (pedido antiguo) crea el campo; elegir «Sin goma» quita metrosManual', () => {
    expect(elegirGoma(undefined, 'GOMAELBLAN6MM')).toEqual({ codigo: 'GOMAELBLAN6MM' });
    expect(elegirGoma({ codigo: 'GOMAELBLAN6MM', metrosManual: 16 }, 'GOMAELNEGRO6MM'))
      .toEqual({ codigo: 'GOMAELNEGRO6MM', metrosManual: 16 });
    expect(elegirGoma({ codigo: 'GOMAELBLAN6MM', metrosManual: 16 }, SIN_GOMA))
      .toEqual({ codigo: SIN_GOMA });
  });

  it('escribir metros a mano guarda metrosManual y «Volver a la calculada» lo quita', () => {
    const conManual = escribirMetrosGoma({ codigo: 'GOMAELBLAN6MM' }, 18.5, true);
    expect(conManual).toEqual({ codigo: 'GOMAELBLAN6MM', metrosManual: 18.5 });
    expect(volverAMetrosCalculados(conManual)).toEqual({ codigo: 'GOMAELBLAN6MM' });
    // Vaciar la casilla cuando hay cálculo deja metrosManual en 0 (para que la validación avise y no salte al calculado).
    expect(escribirMetrosGoma(conManual, null, true)).toEqual({ codigo: 'GOMAELBLAN6MM', metrosManual: 0 });
    // Sin cálculo (Cal por medidas), vaciar la casilla quita metrosManual.
    expect(escribirMetrosGoma(conManual, null, false)).toEqual({ codigo: 'GOMAELBLAN6MM' });
  });
});

describe('CampoGoma · presentación', () => {
  it('sin elegir o en pedido antiguo (undefined) muestra «Elige la goma…» y desactiva metros', () => {
    for (const value of [{ codigo: '' }, undefined] as const) {
      const html = renderToStaticMarkup(
        <CampoGoma value={value} gomas={GOMAS_SEED} metrosCalculados={13.5} onChange={() => {}} />,
      );
      expect(html).toContain('Elige la goma…');
      expect(html).toMatch(/<input[^>]*data-campo="gomaMetros"[^>]*disabled=""/);
      expect(html).not.toContain('13,5');
      expect(html).not.toContain('Volver a la calculada');
    }
  });

  it('con goma elegida enseña los metros calculados con coma y sin «a mano»', () => {
    const html = renderToStaticMarkup(
      <CampoGoma value={{ codigo: 'GOMAELBLAN6MM' }} gomas={GOMAS_SEED} metrosCalculados={13.5} onChange={() => {}} />,
    );
    expect(html).toContain('Blanco · 6 mm');
    expect(html).toMatch(/<input[^>]*data-campo="gomaMetros"[^>]*value="13,5"/);
    expect(html).not.toMatch(/<input[^>]*data-campo="gomaMetros"[^>]*disabled=""/);
    expect(html).not.toContain('a mano');
    expect(html).not.toContain('Volver a la calculada');
  });

  it('con metros a mano muestra su valor, «a mano» y el botón «Volver a la calculada»', () => {
    const html = renderToStaticMarkup(
      <CampoGoma
        value={{ codigo: 'GOMAELBLAN6MM', metrosManual: 16.5 }}
        gomas={GOMAS_SEED}
        metrosCalculados={13.5}
        onChange={() => {}}
      />,
    );
    expect(html).toMatch(/<input[^>]*data-campo="gomaMetros"[^>]*value="16,5"/);
    expect(html).toContain('a mano');
    expect(html).toContain('Volver a la calculada');
  });

  it('con «Sin goma» desactiva la casilla de metros y no enseña total', () => {
    const html = renderToStaticMarkup(
      <CampoGoma value={{ codigo: SIN_GOMA }} gomas={GOMAS_SEED} metrosCalculados={13.5} cantidad={2} onChange={() => {}} />,
    );
    expect(html).toContain('Sin goma');
    expect(html).toMatch(/<input[^>]*data-campo="gomaMetros"[^>]*disabled=""/);
    expect(html).not.toContain('en total');
  });

  it('sin cálculo (Cal por medidas) deja escribir a mano y no enseña «Volver a la calculada»', () => {
    const html = renderToStaticMarkup(
      <CampoGoma value={{ codigo: 'GOMAELNEGRO6MM', metrosManual: 12 }} gomas={GOMAS_SEED} metrosCalculados={null} onChange={() => {}} />,
    );
    expect(html).toMatch(/<input[^>]*data-campo="gomaMetros"[^>]*value="12"/);
    expect(html).not.toContain('Volver a la calculada');
  });

  it('enseña los errores en goma y gomaMetros', () => {
    const html = renderToStaticMarkup(
      <CampoGoma
        value={{ codigo: 'GOMAELBLAN6MM', metrosManual: 0 }}
        gomas={GOMAS_SEED}
        metrosCalculados={13.5}
        error="Elige la goma del contorno o marca “Sin goma”."
        errorMetros="Escribe los metros de goma o vuelve a los calculados."
        onChange={() => {}}
      />,
    );
    expect(html).toContain('Elige la goma del contorno o marca “Sin goma”.');
    expect(html).toContain('Escribe los metros de goma o vuelve a los calculados.');
    expect(html).toMatch(/data-campo="goma"[^>]*aria-invalid="true"/);
    expect(html).toMatch(/data-campo="gomaMetros"[^>]*aria-invalid="true"/);
  });

  it('con cantidad mayor que 1 enseña el total en metros (coincidente con metrosGoma)', () => {
    const entrada = { ...emptyLona(), largo: 412, ancho: 207, cantidad: 2, goma: { codigo: 'GOMAELBLAN6MM' } };
    expect(metrosGoma(entrada)).toBe(13.5);
    const html2 = renderToStaticMarkup(
      <CampoGoma value={entrada.goma} gomas={GOMAS_SEED} metrosCalculados={13.5} cantidad={2} onChange={() => {}} />,
    );
    expect(html2).toContain('27 m en total');

    const html3 = renderToStaticMarkup(
      <CampoGoma value={entrada.goma} gomas={GOMAS_SEED} metrosCalculados={13.5} cantidad={3} onChange={() => {}} />,
    );
    expect(html3).toContain('40,5 m en total');

    const html1 = renderToStaticMarkup(
      <CampoGoma value={entrada.goma} gomas={GOMAS_SEED} metrosCalculados={13.5} cantidad={1} onChange={() => {}} />,
    );
    expect(html1).not.toContain('en total');
  });
});

describe('CampoGoma en los tres formularios', () => {
  it('lona, baquetón y ganado muestran la goma con sus metros calculados', () => {
    const lona = renderToStaticMarkup(
      <FormularioLona
        input={{ ...emptyLona(), largo: 412, ancho: 207, cantidad: 2, goma: { codigo: 'GOMAELBLAN6MM' } }}
        materiales={MATERIALES}
        gomas={GOMAS_SEED}
        onChange={() => {}}
      />,
    );
    expect(lona).toContain('Blanco · 6 mm');
    expect(lona).toMatch(/data-campo="gomaMetros"[^>]*value="13,5"/);
    expect(lona).toContain('27 m en total');

    const baq = renderToStaticMarkup(
      <FormularioBaqueton
        input={{ ...emptyBaqueton(), largo: 300, ancho: 150, goma: { codigo: 'GOMAELNEGRO6MM' } }}
        materiales={MATERIALES}
        gomas={GOMAS_SEED}
        onChange={() => {}}
      />,
    );
    expect(baq).toContain('Negro · 6 mm');
    expect(baq).toMatch(/data-campo="gomaMetros"[^>]*value="10"/);

    const ganado = renderToStaticMarkup(
      <FormularioGanado
        input={{ ...emptyGanado('REMOLCAR_ECONOMICO'), goma: { codigo: 'GOMAELAMAR8MM' } }}
        materiales={MATERIALES}
        gomas={GOMAS_SEED}
        onChange={() => {}}
      />,
    );
    expect(ganado).toContain('Amarillo · 8 mm');
    expect(ganado).toMatch(/data-campo="gomaMetros"[^>]*value="10"/);

    const cal = renderToStaticMarkup(
      <FormularioGanado
        input={{ ...emptyGanado('CAL_MEDIDAS'), goma: { codigo: 'GOMAELBLAN8MM' } }}
        materiales={MATERIALES}
        gomas={GOMAS_SEED}
        onChange={() => {}}
      />,
    );
    expect(cal).toContain('Blanco · 8 mm');
    expect(cal).toMatch(/data-campo="gomaMetros"[^>]*value=""/);
  });
});

describe('pedirGomas · carga desde /api/remolques/gomas', () => {
  it('devuelve las gomas de RPS cuando la ruta responde bien', async () => {
    const deRps: Goma[] = [{ codigo: 'GOMAELBLAN6MM', color: 'BLANCO', grosor: 6 }];
    const res = await pedirGomas(async () => new Response(JSON.stringify({ gomas: deRps, origen: 'rps' }), { status: 200 }));
    expect(res).toEqual({ gomas: deRps, origen: 'rps' });
  });

  it('usa GOMAS_SEED si la ruta no existe o falla', async () => {
    const por404 = await pedirGomas(async () => new Response('Not Found', { status: 404 }));
    expect(por404).toEqual({ gomas: GOMAS_SEED, origen: 'semilla' });

    const porRed = await pedirGomas(async () => { throw new Error('sin red'); });
    expect(porRed).toEqual({ gomas: GOMAS_SEED, origen: 'semilla' });
  });
});

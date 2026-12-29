import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { emptyBaqueton, emptyLona } from '../../remolques/entradas-vacias.ts';
import { calcLona, type LonaInput } from '../../remolques/calc/lona.ts';
import { calcBaqueton, type BaquetonInput } from '../../remolques/calc/baqueton.ts';
import { DEFAULT_PARAMS } from '../../remolques/calc/params.ts';
import { erroresPlanteamiento } from '../../remolques/pedidos/validar-planteamiento.ts';
import { escenaLona } from '../../remolques/escena/lona.ts';
import { paginaHoja } from '../../remolques/hoja/pagina.ts';
import { piezasLona } from '../../remolques/corte/lonaAlta.js';
import { piezaBaqueton } from '../../remolques/corte/baqueton.js';
import { generarCorteRemolques } from '../../remolques/corte/index.js';
import { registrosDxf, valor } from '../../domain/corteLona/dxfTestHelpers.js';
import AR2605809 from '../../remolques/corte/__fixtures__/AR2605809.json' with { type: 'json' };
import AR2605071 from '../../remolques/corte/__fixtures__/AR2605071.json' with { type: 'json' };
import AR2605132 from '../../remolques/corte/__fixtures__/AR2605132.json' with { type: 'json' };
import { PaginaHoja } from '../hoja/PaginaHoja';
import { AvisoOllaosAdaptados } from './AvisoOllaosAdaptados';
import { FormularioBaqueton } from './FormularioBaqueton';
import { elegirBastilla, FormularioLona } from './FormularioLona';
import { ResultadosLona } from './Resultados';

// Iván, 01/12/2026: remolques sin ollaos. Las posiciones a mano que hubiera de antes se conservan, pero no cuentan.
const deAntes = { laterales: [2.5, 50], atras: [2.5, 50], delante: [2.5, 50] };
const lona: LonaInput = { ...emptyLona(), largo: 300, ancho: 200, altoDelante: 100, tipoPerfil: 'TIPO 01',
  recogeDelante: 'GOMA', recogeAtras: 'GOMA', modoOllaos: 'SIN OLLAOS', ollaosManuales: deAntes };
const baqueton: BaquetonInput = { ...emptyBaqueton(), largo: 300, ancho: 200, baqueton: 20, modoOllaos: 'SIN OLLAOS', ollaosManuales: deAntes };
const vacio = { laterales: [], atras: [], delante: [] };

describe('remolque sin ollaos', () => {
  it('no reparte ninguno y no pide ni pasos ni posiciones', () => {
    expect(calcLona(lona, DEFAULT_PARAMS).reparto).toEqual(vacio);
    expect(calcBaqueton(baqueton, DEFAULT_PARAMS).reparto).toEqual(vacio);
    for (const input of [lona, baqueton]) {
      expect(erroresPlanteamiento({ ...input, pasoOllaos: 0 }).filter((e) => /ollao|paso/i.test(e.campo))).toEqual([]);
    }
  });

  it('en pantalla se elige, lo dice y no pide posiciones', () => {
    for (const html of [
      renderToStaticMarkup(<FormularioLona input={lona} materiales={[]} onChange={() => {}} />),
      renderToStaticMarkup(<FormularioBaqueton input={baqueton} materiales={[]} onChange={() => {}} />),
    ]) {
      expect(html).toContain('Sin ollaos');
      expect(html).not.toContain('Introduce las posiciones');
      expect(html).not.toContain('Paso laterales');
    }
    const html = renderToStaticMarkup(<ResultadosLona res={calcLona(lona, DEFAULT_PARAMS)} modoOllaos="SIN OLLAOS" primerOllao={2.5} onOllaosChange={() => {}} />);
    expect(html).toContain('Este remolque va sin ollaos');
    expect(html).not.toContain('<table');
  });

  it('no avisa de los ollaos de la ficha que no se pudieron adaptar', () => {
    const propuesta = { origenes: [], hecha: { largo: 301, ancho: 201 }, sinAdaptar: 'Motivo' };
    expect(renderToStaticMarkup(<AvisoOllaosAdaptados propuesta={propuesta} modo="SIN OLLAOS" />)).toBe('');
  });

  it('el dibujo no lleva ollaos ni su goma, y la hoja lo dice sin tabla', () => {
    const result = calcLona(lona, DEFAULT_PARAMS);
    expect(escenaLona(lona, result, DEFAULT_PARAMS)).toMatchObject({ ollaos: [], ganchos: [], gomas: [] });
    const pagina = paginaHoja({ version: '10', tipo: 'lona', input: lona, result }, 0, 1, DEFAULT_PARAMS);
    const html = renderToStaticMarkup(<PaginaHoja pagina={pagina} vistas={null} />);
    expect(html).toContain('SIN OLLAOS');
    expect(html).not.toContain('<table');
  });

  it('el corte no marca ninguno, tampoco en las orejas', () => {
    const base = AR2605132.elementos[0];
    const params = base.paramsSnapshot as unknown as typeof DEFAULT_PARAMS;
    const input = { ...base.input, recogeDelante: 'GOMA', recogeAtras: 'GOMA', modoOllaos: 'SIN OLLAOS' } as unknown as LonaInput;
    const P = piezasLona({ ...base, input, result: calcLona(input, params), of: 'X' });
    expect(P.orejaDelante).toBeGreaterThan(0);
    expect([P.d.p.ollaos, P.t.p.ollaos, P.c.ollaos]).toEqual([[], [], []]);
    const b = AR2605071.elementos.find((e) => e.tipo === 'baqueton')!;
    const ib = { ...b.input, modoOllaos: 'SIN OLLAOS' } as unknown as BaquetonInput;
    expect(piezaBaqueton({ ...b, input: ib, result: calcBaqueton(ib, DEFAULT_PARAMS) }, DEFAULT_PARAMS).ollaos).toEqual([]);
  });

  it('el plano lo dice en el título y no manda poner ollaos en la bastilla', () => {
    const pedidos = [AR2605809, AR2605071].map((pedido) => ({ ...pedido, elementos: pedido.elementos.map((e) => {
      const input = { ...e.input, modoOllaos: 'SIN OLLAOS' };
      const params = e.paramsSnapshot as unknown as typeof DEFAULT_PARAMS;
      return { ...e, input, result: e.tipo === 'baqueton'
        ? calcBaqueton(input as unknown as BaquetonInput, params) : calcLona(input as unknown as LonaInput, params) };
    }) }));
    for (const [k, pedido] of pedidos.entries()) {
      const { archivo } = generarCorteRemolques(pedido as unknown as Parameters<typeof generarCorteRemolques>[0]);
      const textos = registrosDxf(archivo!.plano.dxf).filter((r) => r.tipo === 'MTEXT').map((r) => String(valor(r, 1)));
      expect(textos.some((t) => t.includes('SIN OLLAOS'))).toBe(true);
      expect(textos.some((t) => t.includes('+ OLLAOS'))).toBe(false);
      if (k === 0) expect(textos.some((t) => t.includes('B.N. (3)'))).toBe(true);
    }
  });
});

it('muestra el acabado solo con ollao grande y mantiene la bastilla sin ollaos', () => {
  const pintar = (grande: boolean, sin = false) => renderToStaticMarkup(<FormularioLona
    input={{ ...emptyLona(), modoOllaos: sin ? 'SIN OLLAOS' : 'REPARTIDOS', ollao: grande ? 'grande' : 'normal' }}
    materiales={[]} onChange={() => {}} />);
  expect(pintar(true)).toContain('Acabado del ollao');
  expect(pintar(false)).not.toContain('Acabado del ollao');
  expect(pintar(true, true)).toContain('Bastilla de abajo');
  expect(pintar(true, true)).not.toContain('Grande N14');
});

it('propone el N14 con la doble y limpia el acabado al volver a normal sin tocar enfundar', () => {
  const doble = elegirBastilla({ ...emptyLona(), bastillaEnfundar: true }, 'doble', DEFAULT_PARAMS);
  expect(doble).toMatchObject({ bastillaAbajo: 'doble', ollao: 'grande', bastillaEnfundar: true });
  const normal = elegirBastilla({ ...doble, ollaoAcabado: 'LP' }, 'normal', DEFAULT_PARAMS);
  expect(normal).toMatchObject({ bastillaAbajo: 'normal', ollao: 'normal', bastillaEnfundar: true });
  expect(normal.ollaoAcabado).toBeUndefined();
});

// AR2606053 (29/12/2026): con el contorno calculado de 380,4, Adrián escribió 391,4 para meter a mano los 11 cm
// de la bastilla doble. Al elegirla después, los 11 se sumaban otra vez y el paño salía de 409,4 en vez de 398,4.
describe('contorno escrito a mano y bastilla doble', () => {
  const pedido: LonaInput = { ...emptyLona(), largo: 307, ancho: 187, altoDelante: 102, tipoPerfil: 'TIPO 02', aguas: 6,
    recogeDelante: 'NO', recogeAtras: 'CORREAS', bastillaEnfundar: true, contorno: 391.4 };
  const corte = (i: LonaInput) => calcLona(i, DEFAULT_PARAMS).panoContorno;

  it('no cuenta dos veces los 11 cm que ya se habían metido a mano', () => {
    const doble = elegirBastilla(pedido, 'doble', DEFAULT_PARAMS);
    expect(doble.contorno).toBeUndefined();
    expect(corte(doble)?.alto).toBe(398.4);
    expect(corte(elegirBastilla(doble, 'normal', DEFAULT_PARAMS))?.alto).toBe(387.4);
  });

  it('hace lo mismo con el contorno de detrás', () => {
    const sesgado = { ...pedido, contorno: undefined, anchoAtras: 180 };
    const suelto = calcLona(sesgado, DEFAULT_PARAMS);
    const doble = elegirBastilla({ ...sesgado, contornoAtras: suelto.contornoAtrasIntroducido! + 11 }, 'doble', DEFAULT_PARAMS);
    expect(doble.contornoAtras).toBeUndefined();
    expect(corte(doble)?.altoAtras).toBeCloseTo(suelto.panoContorno!.altoAtras! + 11);
  });

  it('respeta cualquier otra medida escrita a mano, y reelegir la doble no la toca', () => {
    expect(elegirBastilla({ ...pedido, contorno: 385 }, 'doble', DEFAULT_PARAMS).contorno).toBe(385);
    expect(elegirBastilla({ ...pedido, bastillaAbajo: 'doble' }, 'doble', DEFAULT_PARAMS).contorno).toBe(391.4);
  });

  it('el campo dice lo que calcula la web cuando lo escrito no coincide', () => {
    const html = (i: LonaInput) => renderToStaticMarkup(<FormularioLona input={i} materiales={[]} onChange={() => {}} />);
    expect(html({ ...pedido, bastillaAbajo: 'doble' })).toContain('Escrito a mano; la web calcula 380,4');
    expect(html({ ...pedido, contorno: 380.4 })).not.toContain('la web calcula');
  });
});

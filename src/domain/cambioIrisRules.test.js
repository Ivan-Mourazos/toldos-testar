import { describe, expect, test } from 'vitest';
import { calculateCambioIris, cambioIrisOpeningAwning } from './cambioIrisRules.js';
import { calculateCambioTela } from './cambioTelaRules.js';
import { getIrisWindow } from './irisWindow.js';

const base = {
  id: 'ci', of: '0234837', model: 'CAMBIO IRIS', units: 1, width: 300, projection: 250,
  valanceHeight: 0, rotFabric: 'NO', curtainHasWindow: false, irisGlassCurtain: false, cambioIrisNewZip: true
};
const calc = (patch = {}, fabric = 'ACR NEGRO') =>
  calculateCambioIris({ order: { fabric, sameFabric: true }, awning: { ...base, ...patch } });
const ventana = { curtainHasWindow: true, curtainWindowHeight: 140, curtainWindowFloorHeight: 60, curtainWindowReference: 'SUELO' };
const code = (result, prefix) => result.materials.find((line) => line.code.startsWith(prefix));

describe('Cambio Iris', () => {
  test('la ventana se valida contra la caída del pedido', () => {
    expect(getIrisWindow(cambioIrisOpeningAwning({ ...base, ...ventana })).drop).toBe(250);
  });

  test('lona sola: la misma lona que un Cambio de tela, más varilla 2 × frente y cremallera 2 × caída de tela', () => {
    const result = calc();
    const cambioTela = calculateCambioTela({ order: { fabric: 'ACR NEGRO', sameFabric: true }, awning: { ...base, model: 'CAMBIO TELA' } });
    expect(result.calculation).toMatchObject({ valid: true, fabricDrop: 290, fabricMl: 8.7, glassPieces: 0 });
    expect(result.calculation.fabricMl).toBe(cambioTela.calculation.fabricMl);
    expect(code(result, 'VARILLAVAINARBLA').quantity).toBe(6);
    expect(code(result, 'ZIPXL').quantity).toBe(5.8);
    expect(code(result, 'CRISESTP')).toBeUndefined();
  });

  test('lona oscura lleva cremallera gris; lona clara, blanca', () => {
    expect(code(calc(), 'ZIPXL').code).toBe('ZIPXLGRIS');
    expect(code(calc({}, 'PRE602OBLANP267'), 'ZIPXL').code).toBe('ZIPXLBLAN');
  });

  test('sin cremallera nueva no reserva cremallera', () => {
    expect(code(calc({ cambioIrisNewZip: false }), 'ZIPXL')).toBeUndefined();
  });

  test('ventana de 140: una pieza de cristal del primer largo que cubre el frente y la lona descuenta la ventana', () => {
    const result = calc(ventana);
    expect(result.calculation).toMatchObject({ valid: true, glassSize: 350, glassPieces: 1, fabricMl: 4.5, irisWindowHeight: 140 });
    expect(code(result, 'CRISESTP140350C').quantity).toBe(1);
    expect(result.diagnostics.some((d) => d.level === 'warn' && /un mes/.test(d.message))).toBe(true);
  });

  test('hasta arriba calcula el alto, reserva dos cristales y prueba la lona en los dos sentidos', () => {
    const result = calc({ ...ventana, curtainWindowToTop: true, curtainWindowHeight: 240,
      curtainWindowFloorHeight: 70, curtainWindowReference: 'TUBO DE CARGA' });
    // 70 cm de lona abajo: tres paños de 70 gastan menos que la tela girada (3 ml).
    expect(result.calculation).toMatchObject({
      valid: true, fabricDrop: 290, irisWindowToTop: true, irisWindowHeight: 180, irisGlassHeight: 220,
      irisWindowFloorHeight: 70, glassPieces: 2, fabricMl: 2.1, fabricPanels: 3, fabricRotated: false
    });
    expect(code(result, 'CRISESTP140350C').quantity).toBe(2);
    expect(result.diagnostics.some((d) => d.level === 'warn' && /empate/.test(d.message))).toBe(true);
    expect(result.diagnostics.filter((d) => d.level === 'error')).toEqual([]);
  });

  // Iván, 17/12/2026 (Q-CI03, de principio y pendiente de confirmar): con el cristal hasta arriba se enrolla cristal.
  test('hasta arriba: lo sumado para enrolle y tubo es cristal y la lona es solo la franja de abajo', () => {
    const hastaArriba = { ...ventana, curtainWindowToTop: true, curtainWindowFloorHeight: 120, curtainWindowReference: 'TUBO DE CARGA' };
    const result = calc(hastaArriba);
    const lonaSola = calc({ projection: 120 - 40, cambioTelaExtraCm: 40 });
    expect(result.calculation).toMatchObject({ valid: true, irisWindowHeight: 130, irisGlassHeight: 170, glassPieces: 2 });
    expect(result.calculation.fabricMl).toBe(lonaSola.calculation.fabricMl);
    expect(code(result, 'CRISESTP140350C').quantity).toBe(2);
    expect(result.diagnostics).toContainEqual(expect.objectContaining({ level: 'warn', message: expect.stringContaining('170 cm de cristal') }));
    // Sin hasta arriba, lo sumado sigue siendo lona.
    expect(calc({ ...ventana, curtainWindowHeight: 130, curtainWindowFloorHeight: 60 }).calculation.irisGlassHeight).toBe(130);
  });

  test('con No se conserva el cálculo anterior y se exige lona por encima', () => {
    expect(calc({ ...ventana, curtainWindowToTop: false })).toEqual(calc(ventana));
    expect(calc({ ...ventana, curtainWindowToTop: false, curtainWindowHeight: 208 }).diagnostics)
      .toContainEqual(expect.objectContaining({ level: 'error', message: expect.stringContaining('con lona por encima') }));
  });

  test('ventana de más de 140: dos piezas y aviso de empate', () => {
    const result = calc({ ...ventana, curtainWindowHeight: 150 });
    expect(result.calculation.glassPieces).toBe(2);
    expect(result.diagnostics.some((d) => d.level === 'warn' && /empate/.test(d.message))).toBe(true);
  });

  test('todo cristal: sin lona, piezas por la caída de tela y la cremallera del color elegido', () => {
    const result = calc({ irisGlassCurtain: true, curtainHasWindow: false, cambioIrisZipColor: 'GRIS' }, '');
    expect(result.calculation).toMatchObject({ valid: true, fabricMl: 0, glassPieces: 3, fabricDescription: 'CRISTAL ESTABILIZADO' });
    expect(code(result, 'CRISESTP140350C').quantity).toBe(3);
    expect(code(result, 'ZIPXL').code).toBe('ZIPXLGRIS');
    expect(code(calc({ irisGlassCurtain: true, curtainHasWindow: false, cambioIrisZipColor: 'BLANCA' }, ''), 'ZIPXL').code).toBe('ZIPXLBLAN');
  });

  // Iván, 17/12/2026 (Q-CI01): con todo cristal no hay lona de la que sacar el color; se elige en la tarjeta.
  test('todo cristal con cremallera nueva y sin color: no válido; sin cremallera nueva no hace falta', () => {
    const sinColor = calc({ irisGlassCurtain: true, curtainHasWindow: false }, '');
    expect(sinColor.calculation.valid).toBe(false);
    expect(sinColor.diagnostics.some((d) => d.level === 'error' && /color de la cremallera/.test(d.message))).toBe(true);
    expect(calc({ irisGlassCurtain: true, curtainHasWindow: false, cambioIrisNewZip: false }, '').calculation.valid).toBe(true);
  });

  test('con lona el color de la cremallera sale de la lona aunque se haya elegido otro', () => {
    expect(code(calc({ cambioIrisZipColor: 'BLANCA' }), 'ZIPXL').code).toBe('ZIPXLGRIS');
  });

  test('varias unidades multiplican cristal, cremallera y varilla', () => {
    const result = calc({ ...ventana, units: 3 });
    expect(code(result, 'CRISESTP140350C').quantity).toBe(3);
    expect(code(result, 'ZIPXL').quantity).toBe(17.4);
    expect(code(result, 'VARILLAVAINARBLA').quantity).toBe(18);
  });

  test('frente de más de 450: no hay cristal y no es válido', () => {
    const result = calc({ ...ventana, width: 460 });
    expect(result.calculation.valid).toBe(false);
    expect(result.materials).toEqual([]);
    expect(result.diagnostics.some((d) => d.level === 'error' && /450/.test(d.message))).toBe(true);
  });

  test.each([
    ['sin telón elegido', { curtainHasWindow: null }],
    ['ventana sin alto', { ...ventana, curtainWindowHeight: 0 }],
    ['ventana sin posición', { ...ventana, curtainWindowFloorHeight: 0 }],
    ['ventana que no cabe', { ...ventana, curtainWindowHeight: 240 }],
    ['suma vacía', { cambioTelaExtraCm: '' }]
  ])('%s: no válido y sin reserva', (_name, patch) => {
    const result = calc(patch);
    expect(result.calculation.valid).toBe(false);
    expect(result.materials).toEqual([]);
  });

  test('lona sin tela: no válido', () => {
    expect(calc({}, '').calculation.valid).toBe(false);
  });
});

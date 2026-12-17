import { describe, expect, test } from 'vitest';
import { calculateOrder } from './rules.js';
import { normalizeOrder } from './validation.js';
import { ANTICA_TUBE_33_VARIANT, ANTICA_TUBE_42_VARIANT } from './anticaRules.js';

const base = {
  orderCode: 'AR26TEXTIL',
  fabric: 'ACR NEGRO',
  awnings: []
};

function calculate(model, overrides = {}) {
  return calculateOrder({
    ...base,
    awnings: [{
      id: model,
      of: '3300001',
      model,
      units: 1,
      width: 300,
      projection: 250,
      valanceHeight: 30,
      valanceCurve: 'RECTA',
      rotFabric: 'NO',
      rotValance: 'NO',
      ...overrides
    }]
  });
}

describe('trabajos solo de tela', () => {
  test.each([
    ['CAMBIO TELA', 325],
    ['CAMBIO CORTINA', 325],
    ['ENROLLABLE', 275]
  ])('%s aplica su regla de caída y no genera estructura', (model, expectedDrop) => {
    const result = calculate(model);
    expect(result.ofs[0].calculation.fabricDrop).toBe(expectedDrop);
    expect(result.ofs[0].calculation.structureLength).toBe(0);
    expect(result.ofs[0].despiece).toBeNull();
  });

  test('BAMBALINA usa frente y alto; no necesita salida', () => {
    const result = calculate('BAMBALINA', { projection: 0, valanceHeight: 30 });
    expect(result.ofs).toHaveLength(1);
    expect(result.ofs[0].calculation.fabricDrop).toBe(35);
    expect(result.ofs[0].despiece).toBeNull();
  });

  // Iván, 25/09/2026: en un cambio de tela el pedido trae la medida de la tela vieja,
  // tal cual; la caída es esa medida más lo que se sume en la tarjeta.
  test.each(['TUBO 30X10 CON BAMBA', 'TUBO 50X30 CONTRAPESO', 'SOPORTE FIJO 3 AGUJEROS', ANTICA_TUBE_33_VARIANT, ANTICA_TUBE_42_VARIANT])(
    'CAMBIO ANTICA %s corta la medida de la tela tal cual',
    (anticaVariant) => {
      const result = calculate('CAMBIO ANTICA', { width: 273.5, projection: 180, valanceHeight: 25, anticaVariant });
      expect(result.ofs[0].calculation).toMatchObject({
        valid: true, fabricWidth: 273.5, fabricDrop: 180, fabricJobDropAllowanceCm: 0, valanceFabricMl: 0
      });
      expect(result.ofs[0].despiece).toBeNull();
    }
  );

  test('CAMBIO ANTICA suma a la caída lo que se ponga en la tarjeta', () => {
    const result = calculate('CAMBIO ANTICA', {
      width: 273.5, projection: 180, valanceHeight: 0, anticaVariant: 'TUBO 30X10 CON BAMBA', cambioAnticaExtraCm: 12.5
    });
    expect(result.ofs[0].calculation).toMatchObject({ fabricDrop: 192.5, fabricJobDropAllowanceCm: 12.5 });
  });

  test('CAMBIO ANTICA ya no aplica los aumentos antiguos, ni con reglas modificadas', () => {
    const result = calculate('CAMBIO ANTICA', {
      width: 273.5, projection: 180, valanceHeight: 0, anticaVariant: ANTICA_TUBE_42_VARIANT,
      anticaMeasurementMode: 'BASE', reglasModificadas: true, fabricJobDropAllowanceCm: 65
    });
    expect(result.ofs[0].calculation.fabricDrop).toBe(180);
  });

  test('CAMBIO ANTICA con bamba en otra tela corta el cuerpo tal cual y la bamba aparte', () => {
    const result = calculate('CAMBIO ANTICA', {
      anticaVariant: 'TUBO 30X10 CON BAMBA', valanceFabric: 'ACR GRANATE'
    });
    expect(result.ofs[0].calculation).toMatchObject({
      fabricDrop: 250,
      valanceFabricCode: 'ACRILI2101P120',
      valanceDrop: 35
    });
    expect(result.ofs[0].materials).toHaveLength(2);
  });

  test('CAMBIO ANTICA 50x30 SIN BAMBA rechaza una bamba heredada', () => {
    const result = calculate('CAMBIO ANTICA', {
      anticaVariant: 'TUBO 50X30 SIN BAMBA', valanceHeight: 25
    });

    expect(result.ofs[0].calculation.valid).toBe(false);
    expect(result.ofs[0].materials).toEqual([]);
    expect(result.diagnostics.some((item) => item.message.includes('no admite bambalina'))).toBe(true);
  });

  test('reserva la bamba por separado cuando lleva otra tela', () => {
    const result = calculate('CAMBIO TELA', { valanceFabric: 'ACR GRANATE' });
    expect(result.ofs[0].calculation).toMatchObject({
      fabricDrop: 290,
      mainFabricMl: 8.7,
      valanceFabricCode: 'ACRILI2101P120',
      valanceFabricMl: 1.05,
      fabricMl: 8.7,
      totalFabricMl: 9.75
    });
    expect(result.ofs[0].materials).toEqual([
      { code: 'ACRILI2170P120', quantity: 8.7, description: 'ACR NEGRO' },
      { code: 'ACRILI2101P120', quantity: 1.05, description: 'ACR GRANATE · BAMBA' }
    ]);
  });

  test('AR2603991 calcula cada cambio como una unidad y separa cuerpo y bambalina', () => {
    const widths = [509.5, 585, 399, 587.5, 381.5];
    const results = widths.map((width, index) => calculateOrder({
      ...base,
      fabric: 'ACRRESNEGROP120',
      awnings: [{
        ...base.awnings[0], id: `ar2603991-${index}`, of: '0231299', model: 'CAMBIO TELA',
        units: 1, width, projection: 300, valanceHeight: 25, valanceFabric: 'ACRILI2170P120',
        cambioTelaExtraCm: 40 // Margen del pedido histórico AR2603991.
      }]
    }).ofs[0]);

    expect(results.map(({ calculation }) => ({
      panels: calculation.mainFabricPanels,
      mainMl: calculation.mainFabricMl,
      valancePanels: calculation.valanceFabricPanels,
      valanceMl: calculation.valanceFabricMl
    }))).toEqual([
      { panels: 5, mainMl: 17, valancePanels: 5, valanceMl: 1.5 },
      { panels: 6, mainMl: 20.4, valancePanels: 6, valanceMl: 1.8 },
      { panels: 4, mainMl: 13.6, valancePanels: 4, valanceMl: 1.2 },
      { panels: 6, mainMl: 20.4, valancePanels: 6, valanceMl: 1.8 },
      { panels: 4, mainMl: 13.6, valancePanels: 4, valanceMl: 1.2 }
    ]);
    expect(results.reduce((total, item) => total + item.calculation.mainFabricMl, 0)).toBe(85);
    expect(results.reduce((total, item) => total + item.calculation.valanceFabricMl, 0)).toBe(7.5);
  });

  test('los parámetros y la excepción individual controlan el margen', () => {
    const standard = calculateOrder({
      ...base,
      parameters: { fabricJobs: { dropAllowanceByModel: { ENROLLABLE: 30 } } },
      awnings: [{ id: 'roller', of: '3300001', model: 'ENROLLABLE', units: 1, width: 300, projection: 250 }]
    });
    expect(standard.ofs[0].calculation.fabricDrop).toBe(280);

    const modified = calculate('ENROLLABLE', {
      valanceHeight: 0,
      reglasModificadas: true,
      fabricJobWidthAdjustmentCm: -2,
      fabricJobDropAllowanceCm: 35
    });
    expect(modified.ofs[0].calculation).toMatchObject({ fabricWidth: 298, fabricDrop: 285 });
    expect(modified.diagnostics[0].level).toBe('warn');
  });

  test('CAMBIO CORTINA con ventana exige tres cotas; la salida es la del toldo', () => {
    const incomplete = calculate('CAMBIO CORTINA', {
      curtainHasWindow: true,
      curtainFinish: 'NORMAL'
    });
    expect(incomplete.ofs[0].materials).toEqual([]);
    expect(incomplete.diagnostics[0].message).toContain('falta esquina, suelo-ventana y altura ventana');

    const complete = calculate('CAMBIO CORTINA', {
      curtainHasWindow: true,
      curtainFinish: 'NORMAL',
      curtainWindowExit: 240,
      curtainWindowCorner: 35,
      curtainWindowFloorHeight: 95,
      curtainWindowHeight: 120
    });
    expect(complete.ofs[0].materials).toHaveLength(1);
    expect(complete.ofs[0].calculation.valid).toBe(true);
  });

  test('CAMBIO CORTINA exige elegir ventana y confección', () => {
    const result = calculate('CAMBIO CORTINA');

    expect(result.ofs[0].materials).toEqual([]);
    expect(result.ofs[0].calculation.valid).toBe(false);
    expect(result.diagnostics[0].message).toContain('falta ventana y laterales');
  });

  test('CAMBIO CORTINA sin bamba no descuenta ni suma el remate de 5 (Iván, 22/09/2026)', () => {
    const result = calculate('CAMBIO CORTINA', {
      projection: 330,
      valanceHeight: 0,
      curtainHasWindow: false,
      curtainFinish: 'NORMAL'
    });

    expect(result.ofs[0].calculation).toMatchObject({
      valid: true,
      fabricDrop: 370,
      curtainFabricDeductionCm: 0
    });
  });

  test('CAMBIO CORTINA 238,5 × 270 sin bamba: caída 310 con tres paños', () => {
    const result = calculate('CAMBIO CORTINA', {
      width: 238.5,
      projection: 270,
      valanceHeight: 0,
      curtainHasWindow: false,
      curtainFinish: 'NORMAL'
    });

    expect(result.ofs[0].calculation).toMatchObject({
      valid: true,
      fabricDrop: 310,
      fabricPanels: 3,
      fabricMl: 9.3
    });
  });

  test('CAMBIO CORTINA suma margen sin descontar; conserva un descuento antiguo con candado', () => {
    const awning = { projection: 250, valanceHeight: 20, curtainHasWindow: false, curtainFinish: 'NORMAL' };
    const standard = calculate('CAMBIO CORTINA', awning);
    const deducted = calculate('CAMBIO CORTINA', { ...awning, reglasModificadas: true, curtainFabricDeductionCm: 18 });

    expect(standard.ofs[0].calculation).toMatchObject({ valid: true, fabricDrop: 315, curtainFabricDeductionCm: 0 });
    expect(standard.diagnostics).toEqual([]);
    expect(deducted.ofs[0].calculation).toMatchObject({ valid: true, fabricDrop: 297, curtainFabricDeductionCm: 18 });
    // El descuento antiguo se normaliza como ajuste personalizado y ya no depende del candado.
    const normalized = deducted.ofs[0].calculation;
    expect(normalized.exception).toEqual({ reasons: [], changes: [] });
    expect(deducted.diagnostics).toEqual([]);
  });

  test('CAMBIO CORTINA guarda cómo va arriba: varilla por defecto o remachado', () => {
    const order = (awning) => normalizeOrder({ ...base, awnings: [{ id: 'a', of: '1', model: 'CAMBIO CORTINA', ...awning }] });

    expect(order({}).awnings[0].curtainTopFinish).toBe('VARILLA');
    expect(order({ curtainTopFinish: 'remachado' }).awnings[0].curtainTopFinish).toBe('REMACHADO');
    expect(normalizeOrder({ ...base, awnings: [{ id: 'b', of: '2', model: 'CORTINA', curtainTopFinish: 'REMACHADO' }] })
      .awnings[0].curtainTopFinish).toBe('');
  });

  test('CAMBIO CORTINA permite anular el descuento como excepción individual', () => {
    const result = calculate('CAMBIO CORTINA', {
      projection: 250,
      valanceHeight: 20,
      curtainHasWindow: false,
      curtainFinish: 'NORMAL',
      reglasModificadas: true,
      curtainFabricDeductionCm: 0
    });

    expect(result.diagnostics).toEqual([]);
    expect(result.ofs[0].calculation).toMatchObject({
      valid: true,
      fabricDrop: 315,
      fabricMl: 9.45,
      curtainFabricDeductionCm: 0
    });
  });

  test('el margen de CAMBIO CORTINA es editable y su antiguo descuento global no se aplica', () => {
    const result = calculateOrder({
      ...base,
      parameters: {
        cambioCortina: { fabricDropAllowanceCm: 50, bottomDeductionCm: 10 }
      },
      awnings: [{
        id: 'custom-curtain', of: '3300001', model: 'CAMBIO CORTINA', units: 1,
        width: 300, projection: 250, valanceHeight: 20,
        curtainHasWindow: false, curtainFinish: 'NORMAL'
      }]
    });

    expect(result.ofs[0].calculation).toMatchObject({ fabricDrop: 320, curtainFabricDeductionCm: 0 });
  });

  test.each([
    ['ENROLLABLE', 'CAMBIO ENROLLABLE'],
    ['BAMBALINA', 'SUPLEMENTO']
  ])('cambiar el dibujo de %s no altera cálculo, metros ni materiales', (model, fabricDiagramOverride) => {
    const overrides = model === 'BAMBALINA' ? { projection: 0, valanceCurve: 'NORMAL' } : { valanceHeight: 0 };
    const automatic = calculate(model, overrides).ofs[0];
    const selected = calculate(model, { ...overrides, fabricDiagramOverride }).ofs[0];

    expect(selected.calculation).toEqual(automatic.calculation);
    expect(selected.materials).toEqual(automatic.materials);
  });
});

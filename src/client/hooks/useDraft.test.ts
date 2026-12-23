import { describe, expect, test, vi } from 'vitest';
import { buildReusableDraft, defaultDraft, formularioDeOtroDia, leerUltimoCambio, sanitizeAwning, migrateLegacyDraft, readStoredDraft, switchAwningModel, writeStoredDraft } from './useDraft';
import { createAwning, storageKey } from '../constants';
import { modelNames } from '../../domain/modelBehavior.js';

describe('formulario de otro día (Iván, 22/10/2026: «entro, le doy a toldo y ya me salen datos»)', () => {
  test('la fecha del último cambio solo se apunta cuando el formulario cambia de verdad', () => {
    const almacen = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => almacen.get(key) ?? null, setItem: (key: string, value: string) => almacen.set(key, value), removeItem: (key: string) => almacen.delete(key) });
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-02T10:00:00'));
    const draft = { ...defaultDraft(), orderCode: 'AR2604441', customer: "O'TABERNEIRO" };
    writeStoredDraft(draft);
    expect(leerUltimoCambio()).toBe(new Date('2026-10-02T10:00:00').toISOString());
    // Al abrir la web se vuelve a escribir, igual o normalizado: la fecha no cambia.
    vi.setSystemTime(new Date('2026-10-22T09:00:00'));
    writeStoredDraft(draft);
    writeStoredDraft({ ...draft, notes: '' }, { alAbrir: true });
    expect(leerUltimoCambio()).toBe(new Date('2026-10-02T10:00:00').toISOString());
    expect(formularioDeOtroDia(draft, leerUltimoCambio(), '2026-10-22')).toBe(true);
    // Hoy, vacío o sin fecha conocida.
    expect(formularioDeOtroDia(draft, new Date('2026-10-22T08:00:00').toISOString(), '2026-10-22')).toBe(false);
    expect(formularioDeOtroDia(defaultDraft(), leerUltimoCambio(), '2026-10-22')).toBe(false);
    expect(formularioDeOtroDia(draft, null, '2026-10-22')).toBe(true);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});

describe('sanitizeAwning (migración v3/v4 -> v5)', () => {
  test('elimina los 4 campos de override y el valance obsoleto', () => {
    const legacy = {
      id: 'a1', of: '230999', model: 'ARZUA PRO', units: 1, width: 400, projection: 250,
      valance: 20,
      calculationModelOverride: 'ARZUA PRO',
      supportSystemOverride: 'ARZUA PRO',
      minimumLineOverride: '350',
      overrideReason: 'linea minima forzada a 350 (caso real AR2603298-1)'
    };
    const sanitized = sanitizeAwning(legacy);
    expect(sanitized).not.toHaveProperty('valance');
    expect(sanitized).not.toHaveProperty('calculationModelOverride');
    expect(sanitized).not.toHaveProperty('supportSystemOverride');
    expect(sanitized).not.toHaveProperty('minimumLineOverride');
    expect(sanitized).not.toHaveProperty('overrideReason');
    expect(sanitized.reglasModificadas).toBe(false);
  });

  test('remapea machineSide DERECHA/IZQUIERDA (nombres viejos) a los códigos actuales', () => {
    expect(sanitizeAwning({ machineSide: 'DERECHA' }).machineSide).toBe('M.F.DER');
    expect(sanitizeAwning({ machineSide: 'IZQUIERDA' }).machineSide).toBe('M.F IZQ');
  });

  test('un sensor que ya no existe en la lista actual (p.ej. "VIENTO") se resetea en vez de quedar fantasma', () => {
    const sanitized = sanitizeAwning({ sensor: 'VIENTO' });
    expect(sanitized.sensor).toBe('');
  });

  test('una altura de manivela que ya no existe en la lista (p.ej. 165) se resetea a null', () => {
    const sanitized = sanitizeAwning({ crankHeight: 165 });
    expect(sanitized.crankHeight).toBeNull();
  });

  test('una altura de manivela vigente se conserva', () => {
    const sanitized = sanitizeAwning({ crankHeight: 170 });
    expect(sanitized.crankHeight).toBe(170);
  });

  test('un tipo de pared o colocación que ya no existe se resetea', () => {
    expect(sanitizeAwning({ wallType: 'PARED FANTASMA' }).wallType).toBe('');
    expect(sanitizeAwning({ placement: 'COLOCACION VIEJA' }).placement).toBe('');
  });

  test('un tubo de carga fuera de las opciones del modelo se resetea', () => {
    const sanitized = sanitizeAwning({ model: 'ARZUA PRO', tubeLoad: 'TUBO DE CARGA EVO 70' });
    expect(sanitized.tubeLoad).toBe('');
  });

  test('valores vigentes se conservan sin tocar', () => {
    const sanitized = sanitizeAwning({
      model: 'ARZUA PRO', tubeLoad: 'TUBO DE CARGA UNIVERS 280',
      sensor: 'SIN SENSOR', wallType: 'DIRECTA A PARED', placement: 'FRONTAL', machineSide: 'M.F.DER'
    });
    expect(sanitized.tubeLoad).toBe('TUBO DE CARGA UNIVERS 280');
    expect(sanitized.sensor).toBe('SIN SENSOR');
    expect(sanitized.wallType).toBe('DIRECTA A PARED');
    expect(sanitized.placement).toBe('FRONTAL');
    expect(sanitized.machineSide).toBe('M.F.DER');
  });

  test('conserva solo dibujos de confección compatibles con el modelo', () => {
    expect(sanitizeAwning({ model: 'ARZUA PRO', fabricDiagramOverride: 'toldo con velcro' }).fabricDiagramOverride)
      .toBe('TOLDO-VELCRO');
    expect(sanitizeAwning({ model: 'ENROLLABLE', fabricDiagramOverride: 'CAMBIO ENROLLABLE' }).fabricDiagramOverride)
      .toBe('CAMBIO ENROLLABLE');
    expect(sanitizeAwning({ model: 'BAMBALINA', fabricDiagramOverride: 'SUPLEMENTO' }).fabricDiagramOverride)
      .toBe('SUPLEMENTO');
    expect(sanitizeAwning({ model: 'CORTINA', fabricDiagramOverride: 'TOLDO-VELCRO' }).fabricDiagramOverride)
      .toBe('');
  });

  test('infiere bamba en borradores antiguos solo cuando tienen altura', () => {
    expect(sanitizeAwning({ valanceHeight: 25 }).hasValance).toBe(true);
    expect(sanitizeAwning({ valanceHeight: null }).hasValance).toBeNull();
  });

  test('una bamba marcada como no elimina una altura antigua', () => {
    const sanitized = sanitizeAwning({ hasValance: false, valanceHeight: 25 });
    expect(sanitized.hasValance).toBe(false);
    expect(sanitized.valanceHeight).toBe(0);
  });

  test('un Perla Box con bamba y remate vacío usa COMO TELA por defecto', () => {
    expect(sanitizeAwning({ model: 'PERLA BOX', valanceHeight: 25, remate: '' })).toMatchObject({
      remate: 'COMO TELA',
      remateColor: ''
    });
  });

  test('sin bamba no conserva un remate antiguo', () => {
    expect(sanitizeAwning({ model: 'PERLA BOX', valanceHeight: 0, remate: 'OTRO', remateColor: 'RAL 3005' })).toMatchObject({
      remate: '',
      remateColor: ''
    });
  });

  // Configurador nuevo de la Antica (16/12/2026): al abrir en el formulario, la configuración
  // antigua pasa a la nueva con lo que se deduce; el modo de medida ya no se usa.
  test('un Cambio Antica Ø42 antiguo pasa al configurador nuevo al abrirlo', () => {
    expect(sanitizeAwning({
      model: 'CAMBIO ANTICA', anticaVariant: 'ENTRADA TUBO Ø42 MM'
    })).toMatchObject({ anticaVariant: '', anticaMeasurementMode: '', anticaLoadTube: 'REDONDO', anticaTubeDiameterMm: 42 });
  });

  test('conserva y normaliza los campos HERA al reutilizar una revisión', () => {
    expect(sanitizeAwning({
      model: 'HERA56', device: 'MOTOR', height: 245, heraJoin: 'horizontal'
    })).toMatchObject({
      model: 'HERA', submodel: 'HERA 56 MOTOR', height: 245, heraJoin: 'HORIZONTAL'
    });
  });

  test('descarta altura y empate HERA en otros modelos', () => {
    expect(sanitizeAwning({
      model: 'ARZUA PRO', height: 245, heraJoin: 'VERTICAL'
    })).toMatchObject({ height: null, heraJoin: '' });
  });

  test('conserva el modo vertical solo cuando se seleccionó explícitamente en un modelo PRT', () => {
    expect(sanitizeAwning({
      model: 'AMBAR BOX', dropArmMode: 'VERTICAL_170', dropArmVerticalAllowanceCm: 55
    })).toMatchObject({ dropArmMode: 'VERTICAL_170', dropArmVerticalAllowanceCm: 55 });

    expect(sanitizeAwning({
      model: 'ARZUA PRO', dropArmMode: 'VERTICAL_170', dropArmVerticalAllowanceCm: 55
    })).toMatchObject({ dropArmMode: 'STANDARD', dropArmVerticalAllowanceCm: null });
  });

  test('no infiere vertical desde una excepción histórica con multiplicador 2', () => {
    expect(sanitizeAwning({
      model: 'AMBAR BOX', reglasModificadas: true,
      ambarFabricDropMultiplier: 2, ambarFabricDropAllowanceCm: 55
    })).toMatchObject({
      dropArmMode: 'STANDARD',
      ambarFabricDropMultiplier: 2,
      ambarFabricDropAllowanceCm: 55
    });
  });
});

describe('defaultDraft', () => {
  test('arranca sin decisiones de tela, remate ni rotulación', () => {
    expect(defaultDraft()).toMatchObject({
      sameFabric: true,
      fabric: '',
      remate: '',
      rotTela: '',
      rotBamba: '',
      awnings: []
    });
  });
});

describe('buildReusableDraft', () => {
  test('guardar y cargar un borrador conserva las notas en su nivel', () => {
    const almacen = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => almacen.get(key) ?? null, setItem: (key: string, value: string) => almacen.set(key, value) });
    try {
      const draft = { ...defaultDraft(), notes: 'General', awnings: [{ ...createAwning(), fabricNotes: 'Solo A' }] };
      writeStoredDraft(draft);
      expect(almacen.has(storageKey)).toBe(true);
      const restored = readStoredDraft();
      expect(restored.notes).toBe('General');
      expect(restored.awnings[0].fabricNotes).toBe('Solo A');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test('restaura la foto completa del pedido histórico y sanea los toldos', () => {
    const source = {
      ...defaultDraft(),
      orderCode: 'AR2601234',
      customer: 'Cliente habitual',
      orderDate: '2026-01-15',
      technician: 'Ana',
      fabric: 'ACR ADMIRAL',
      awnings: [{
        ...createAwning(),
        id: 'toldo-historico',
        of: '260001',
        model: 'ARZUA PRO',
        width: 400,
        projection: 250,
        structureNotes: 'Conservar esta configuración',
        fabricNotes: 'Aplicar a toda la tela'
      }]
    };

    const reusable = buildReusableDraft(source);

    expect(reusable).toMatchObject({
      orderCode: 'AR2601234',
      customer: 'Cliente habitual',
      orderDate: '2026-01-15',
      technician: 'Ana',
      fabric: 'ACR ADMIRAL',
      notes: ''
    });
    expect(reusable.awnings[0]).toMatchObject({
      id: 'toldo-historico',
      of: '260001',
      model: 'ARZUA PRO',
      width: 400,
      projection: 250,
      structureNotes: 'Conservar esta configuración',
      fabricNotes: 'Aplicar a toda la tela'
    });
  });

  test('cada toldo lleva un id propio aunque el pedido guardado los tenga repetidos o vacíos', () => {
    const toldo = { ...createAwning(), of: '0232325', model: 'ELECTRA', width: 450, projection: 250 };
    const reusable = buildReusableDraft({ ...defaultDraft(), awnings: [{ ...toldo, id: 'x' }, { ...toldo, id: 'x' }, { ...toldo, id: '' }] });

    const ids = reusable.awnings.map((awning) => awning.id);
    expect(ids[0]).toBe('x');
    expect(new Set(ids).size).toBe(3);
    expect(ids.every(Boolean)).toBe(true);
  });
});

describe('migrateLegacyDraft (borrador v3/v4 completo -> DraftState v5)', () => {
  test('devuelve null si no hay borrador guardado', () => {
    expect(migrateLegacyDraft(null)).toBeNull();
  });

  test('caso real: AR2603298-1 con línea mínima forzada migra sin errores y sin los campos de override', () => {
    const legacyDraft = {
      orderCode: 'AR2603298-1', customer: 'CLIENTE LEGACY', technician: 'IVÁN',
      fabric: 'ACR ADMIRAL', structureColor: 'BLANCO', notes: '',
      awnings: [{
        id: 'legacy-1', of: '999888', model: 'ARZUA PRO', units: 1, width: 400, projection: 250,
        device: 'MOTOR', tubeLoad: 'TUBO DE CARGA EVO 80', wallType: 'DIRECTA A PARED',
        calculationModelOverride: 'ARZUA PRO', supportSystemOverride: 'ARZUA PRO',
        minimumLineOverride: '350', overrideReason: 'linea minima forzada a 350'
      }]
    };

    const migrated = migrateLegacyDraft(legacyDraft);

    expect(migrated).not.toBeNull();
    expect(migrated!.orderCode).toBe('AR2603298-1');
    expect(migrated!.awnings).toHaveLength(1);
    const awning = migrated!.awnings[0] as unknown as Record<string, unknown>;
    expect(awning).not.toHaveProperty('calculationModelOverride');
    expect(awning).not.toHaveProperty('overrideReason');
    expect(awning.reglasModificadas).toBe(false);
    expect(awning.of).toBe('999888');
  });

  test('un borrador vacío permanece sin elementos', () => {
    const migrated = migrateLegacyDraft({ orderCode: 'AR-VACIO', awnings: [] });
    expect(migrated!.awnings).toEqual([]);
  });

  test('conserva order.notes al migrar', () => {
    const migrated = migrateLegacyDraft({ orderCode: 'AR-NOTES', notes: 'Observación del pedido', awnings: [{ of: '1' }] });
    expect(migrated!.notes).toBe('Observación del pedido');
  });

  test('mantiene intactas las notas antiguas y no añade las de los toldos', () => {
    const notes = ' General antigua \nYa mezclada\nYa mezclada';
    const awnings = [{ ...createAwning(), fabricNotes: 'Ya mezclada\nSolo del toldo' }];
    const migrated = migrateLegacyDraft({ orderCode: 'AR-ANTIGUO', notes, awnings });
    expect(migrated?.notes).toBe(notes);
    expect(migrated?.awnings[0].fabricNotes).toBe('Ya mezclada\nSolo del toldo');
    const revision = buildReusableDraft({ ...defaultDraft(), notes, awnings });
    expect(revision.notes).toBe(notes);
    expect(revision.awnings[0].fabricNotes).toBe('Ya mezclada\nSolo del toldo');
  });

  test('migra curva y tela de bamba globales al toldo correspondiente', () => {
    const migrated = migrateLegacyDraft({
      curvaBamba: 'RECTA', bambaDistinta: true, telaBamba: 'PVC 580',
      awnings: [{ of: '1', valanceHeight: 25 }]
    });
    expect(migrated!.awnings[0]).toMatchObject({ valanceCurve: 'RECTA', valanceFabric: 'PVC 580' });
  });
});

describe('switchAwningModel', () => {
  // Iván, 02/10/2026: cambiar el modelo desde la tarjeta (un cambio de tela que es un cambio de
  // cortina) deja el elemento en su puesto, con su OF, medidas y tela, y los campos del nuevo.
  test('al cambiar el modelo de una tarjeta conserva puesto, OF, medidas y tela', () => {
    const antes = { ...switchAwningModel(createAwning('FABRIC_ONLY'), 'CAMBIO TELA'), of: '0231780', units: 2, width: 300, projection: 250, fabric: 'ACR ADMIRAL', fabricNotes: 'Tela del cliente' };
    const despues = switchAwningModel(antes, 'CAMBIO CORTINA');
    expect(despues).toMatchObject({ id: antes.id, model: 'CAMBIO CORTINA', workType: 'FABRIC_ONLY', of: '0231780', units: 2, width: 300, projection: 250, fabric: 'ACR ADMIRAL', fabricNotes: 'Tela del cliente', curtainTopFinish: 'VARILLA', cambioTelaExtraCm: null });
  });

  test.each(modelNames)('%s no preselecciona ningún valor del formulario', (model) => {
    const result = switchAwningModel(createAwning(), model);

    expect(result).toMatchObject({
      units: 1,
      placement: '',
      armCount: null,
      tubeLoad: '',
      device: '',
      wallType: '',
      sensor: '',
      machineSide: '',
      crankHeight: null,
      height: null,
      heraJoin: '',
      supportSystem: '',
      motorPower: '',
      hasValance: model === 'BAMBALINA' ? true : null,
      valanceCurve: '',
      valanceFabric: '',
      curtainHasWindow: null,
      curtainFinish: '',
      curtainSupport: model === 'CORTINA' ? 'UNIVERSAL 3 AGUJEROS' : ''
    });
  });

  test('al cambiar a Galicia conserva datos y permite forzar 3 brazos', () => {
    const source = {
      ...createAwning(), of: '0230335', units: 2, width: 596,
      projection: 300, hasValance: true, valanceHeight: 15, placement: 'TECHO'
    };
    const result = switchAwningModel(source, 'GALICIA', 3);

    expect(result).toMatchObject({
      of: '0230335', units: 2, width: 596, projection: 300,
      hasValance: true, valanceHeight: 15, placement: 'TECHO', armCount: 3
    });
  });

  test('conserva el modo vertical al pasar entre Ámbar y Punto Recto sin arrastrar excepciones ocultas', () => {
    const ambar = {
      ...createAwning(), model: 'AMBAR BOX',
      dropArmMode: 'VERTICAL_170' as const, dropArmVerticalAllowanceCm: 55
    };
    const point = switchAwningModel(ambar, 'PUNTO RECTO');

    expect(point).toMatchObject({ dropArmMode: 'VERTICAL_170', dropArmVerticalAllowanceCm: null });
    expect(switchAwningModel(point, 'ARZUA PRO')).toMatchObject({
      dropArmMode: 'STANDARD', dropArmVerticalAllowanceCm: null
    });
  });

  test('al cambiar de modelo conserva el dibujo compatible y limpia el incompatible', () => {
    const general = { ...createAwning(), model: 'ARZUA PRO', fabricDiagramOverride: 'TOLDO-VELCRO' as const };
    expect(switchAwningModel(general, 'GALICIA').fabricDiagramOverride).toBe('TOLDO-VELCRO');
    expect(switchAwningModel(general, 'ENROLLABLE').fabricDiagramOverride).toBe('');
  });

  test('al elegir Perla con bamba precarga COMO TELA, pero sin bamba no muestra remate', () => {
    const withValance = switchAwningModel({ ...createAwning(), valanceHeight: 25, hasValance: true }, 'PERLA BOX');
    const withoutValance = switchAwningModel(createAwning(), 'PERLA BOX');
    expect(withValance.remate).toBe('COMO TELA');
    expect(withoutValance.remate).toBe('');
  });

  test('al pasar un Antica completo redondo a Cambio Antica interpreta las medidas como base', () => {
    const source = {
      ...createAwning(), model: 'ANTICA', anticaVariant: 'ENTRADA TUBO Ø42 MM' as const,
      width: 284, projection: 90, anticaSupportHeight: 79.4
    };

    expect(switchAwningModel(source, 'CAMBIO ANTICA')).toMatchObject({
      anticaVariant: 'ENTRADA TUBO Ø42 MM', anticaMeasurementMode: 'BASE', anticaSupportHeight: null
    });
  });
});

test('guarda y recupera hasta arriba solamente en Cambio Iris con ventana', () => {
  const almacen = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => almacen.get(key) ?? null, setItem: (key: string, value: string) => almacen.set(key, value) });
  try {
    const awning = { ...createAwning(), model: 'CAMBIO IRIS', curtainHasWindow: true, curtainWindowToTop: true };
    const draft = { ...defaultDraft(), awnings: [awning] };
    writeStoredDraft(draft);
    expect(JSON.parse(almacen.get(storageKey)!).awnings[0].curtainWindowToTop).toBe(true);
    expect(readStoredDraft().awnings[0].curtainWindowToTop).toBe(true);
    almacen.set(storageKey, JSON.stringify({ ...draft, awnings: [{ ...awning, curtainWindowToTop: undefined }] }));
    expect(readStoredDraft().awnings[0].curtainWindowToTop).toBe(false);
    expect(sanitizeAwning({ ...awning, curtainHasWindow: false }).curtainWindowToTop).toBe(false);
    expect(switchAwningModel(awning, 'IRIS').curtainWindowToTop).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});

describe('ventana de cristal en IRIS', () => {
  test('conserva la ventana al reabrir un borrador IRIS', () => {
    const withWindow = sanitizeAwning({ ...createAwning(), model: 'IRIS', curtainHasWindow: true, curtainFinish: 'VELCRO' });
    const withoutWindow = sanitizeAwning({ ...createAwning(), model: 'IRIS', curtainHasWindow: false });

    expect(withWindow.curtainHasWindow).toBe(true);
    expect(withoutWindow.curtainHasWindow).toBe(false);
    // IRIS solo decide si lleva cristal: la confección es cosa de las cortinas.
    expect(withWindow.curtainFinish).toBe('');
  });

  test('conserva la ventana al cambiar entre cortina e IRIS', () => {
    const cortina = { ...createAwning(), model: 'CORTINA', curtainHasWindow: true };

    expect(switchAwningModel(cortina, 'IRIS').curtainHasWindow).toBe(true);
    expect(switchAwningModel(cortina, 'IRIS').curtainFinish).toBe('');
  });
});

describe('dibujo del taller elegido en la tarjeta (02/10/2026)', () => {
  test('se conserva al leer el borrador y se quita al cambiar de modelo', () => {
    const awning = { ...createAwning('FABRIC_ONLY'), model: 'ENROLLABLE', workshopDrawingId: 'plano' };
    expect(sanitizeAwning(awning).workshopDrawingId).toBe('plano');
    expect(sanitizeAwning({ ...awning, workshopDrawingId: 5 }).workshopDrawingId).toBe('');
    expect(switchAwningModel(awning, 'BAMBALINA').workshopDrawingId).toBe('');
  });
});
describe('Cortina · acabados y ajuste independientes', () => {
  test('persiste velcro con ET, referencia a tubo y ajuste con signo', () => {
    const awning = sanitizeAwning({ ...createAwning(), model: 'CORTINA', curtainFinish: 'VELCRO', curtainBottomFinish: 'ET', curtainWindowReference: 'TUBO DE CARGA', curtainFabricAdjustment: 'PERSONALIZADO', curtainFabricAdjustmentCm: -23 });
    expect(sanitizeAwning(awning as unknown as Record<string, unknown>)).toMatchObject({ curtainFinish: 'VELCRO', curtainBottomFinish: 'ET', curtainWindowReference: 'TUBO DE CARGA', curtainFabricAdjustment: 'PERSONALIZADO', curtainFabricAdjustmentCm: -23 });
    expect(switchAwningModel(awning, 'CAMBIO CORTINA')).toMatchObject({ curtainFinish: 'VELCRO', curtainBottomFinish: 'ET', curtainWindowReference: 'TUBO DE CARGA', curtainFabricAdjustmentCm: -23 });
    // El Iris también permite medir desde tubo; conserva la referencia, sin heredar los acabados.
    expect(switchAwningModel(awning, 'IRIS')).toMatchObject({ curtainFinish: '', curtainBottomFinish: '', curtainWindowReference: 'TUBO DE CARGA', curtainFabricAdjustment: '', curtainFabricAdjustmentCm: null });
  });
  test('interpreta Tubo antiguo como ET inferior con laterales normales', () => {
    expect(sanitizeAwning({ model: 'CORTINA', curtainFinish: 'TUBO' })).toMatchObject({ curtainFinish: 'NORMAL', curtainBottomFinish: 'ET', curtainFabricAdjustment: 'NINGUNO' });
  });
});

test('conserva el tubo manual al reabrir y cambiar de cortina', () => {
  const tube = { curtainBottomFinish: 'ET', curtainEtTube: 'Otro', curtainEtName: '60×40', curtainEtIncreaseCm: 16, curtainEtMarkCm: 27 };
  const draft = sanitizeAwning({ ...createAwning(), model: 'CORTINA', ...tube });
  const cambio = switchAwningModel(sanitizeAwning(JSON.parse(JSON.stringify(draft))), 'CAMBIO CORTINA');
  expect(cambio).toMatchObject(tube);
  expect(switchAwningModel(cambio, 'CORTINA')).toMatchObject(tube);
});

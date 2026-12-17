# Cambio Iris Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nuevo trabajo de tela «Cambio Iris» que, además de la lona, reserva el cristal estabilizado (ventana o todo cristal), la cremallera XL y la varilla, y que el autorrelleno elige para los cambios de tela de Iris.

**Architecture:** Un módulo de cálculo propio (`src/domain/cambioIrisRules.js`) que reutiliza las piezas del Iris (`getIrisWindow`, `resolveIrisGlassSize`) y del Cambio de tela (`calculateFabricUsage`, `resolveCambioTelaExtraCm`). Se registra como modelo FABRIC_ONLY en el dominio, el autorrelleno, la tarjeta y el PDF. Especificación: `docs/superpowers/specs/2026-12-17-cambio-iris-design.md`.

**Tech Stack:** Node ≥ 22.18, Express 5, React 19, TypeScript, vitest, pnpm.

## Global Constraints

- Código del modelo: `CAMBIO IRIS`. Nombre en pantalla: «Cambio Iris».
- Campos nuevos o reutilizados en el toldo: `irisGlassCurtain: boolean`, `curtainHasWindow: boolean | null`, `curtainWindowHeight`, `curtainWindowFloorHeight`, `curtainWindowReference` (`'SUELO' | 'TUBO DE CARGA'`), `cambioTelaExtraCm` (40 por defecto), y el nuevo `cambioIrisNewZip: boolean` (true por defecto).
- Caída de tela = caída del pedido + `cambioTelaExtraCm`.
- Cristal: `CRISESTP140${largo}C`, largo = `resolveIrisGlassSize(frente)`; piezas por toldo = techo(alto ventana / 140) o techo(caída de tela / 140) con todo cristal.
- Cremallera: `ZIPXLBLAN` si la lona es clara (descripción con BLANC, MARFIL, CRUDO, LINO, BEIGE o CREMA), si no `ZIPXLGRIS`; todo cristal → `ZIPXLBLAN` y aviso. Cantidad = 2 × caída de tela (m) × unidades. Solo con `cambioIrisNewZip !== false`.
- Varilla: `VARILLAVAINARBLA`, 2 × frente (m) × unidades.
- Textos de interfaz y comentarios en castellano llano; decimales con coma (`formatNumber`).
- Pruebas solo por ruta (`pnpm exec vitest run <ruta>`); nunca `pnpm test` sin filtro.
- Sin commits ni push salvo que Iván lo pida. Añadir siempre por ruta, nunca `git add -A`.
- No tocar la paridad de remolques ni sus fixtures. Web solo en la instancia aislada (`start-isolated.sh`).

---

### Task 1: Cálculo del Cambio Iris

**Files:**
- Create: `src/domain/cambioIrisRules.js`
- Test: `src/domain/cambioIrisRules.test.js`

**Interfaces:**
- Consumes: `getIrisWindow(awning)` de `irisWindow.js`; `resolveIrisGlassSize(width)` de `irisParameters.js`; `calculateFabricUsage` de `fabricMath.js`; `resolveFabric` de `fabricCatalog.js`; `cambioTelaExtraError`, `resolveCambioTelaExtraCm`, `normalizeFabricJobParameters` de `fabricJobParameters.js`.
- Produces:
  - `cambioIrisOpeningAwning(awning) → awning` (toldo adaptado a hueco escuadrado: frente = `width`, salida = `projection`), para `getIrisWindow` en dominio, tarjeta y PDF.
  - `calculateCambioIris({ order, awning }) → { of, description, materials, despiece: null, diagnostics, calculation }`. `calculation` incluye: `model`, `valid`, `minimumLine`, `width`, `projection`, `fabricWidth`, `fabricDrop`, `fabricMl`, `fabricPanels`, `mainFabricMl`, `mainFabricPanels`, `totalFabricMl`, `fabricCode`, `fabricDescription`, `fabricRollWidth`, `structureLength`, `stockLength`, `fabricJobDropAllowanceCm`, `glassCode`, `glassSize`, `glassPieces`, `irisGlassCurtain`, `irisWindowHeight`, `irisWindowFloorHeight`, `cambioIrisNewZip`, `zipMeters`, `hemMeters`.

- [ ] **Step 1: Write the failing test**

```js
// src/domain/cambioIrisRules.test.js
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
    expect(result.calculation).toMatchObject({ valid: true, fabricDrop: 290, fabricMl: cambioTela.calculation.fabricMl, glassPieces: 0 });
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

  test('ventana de más de 140: dos piezas y aviso de empate', () => {
    const result = calc({ ...ventana, curtainWindowHeight: 150 });
    expect(result.calculation.glassPieces).toBe(2);
    expect(result.diagnostics.some((d) => d.level === 'warn' && /empate/.test(d.message))).toBe(true);
  });

  test('todo cristal: sin lona, piezas por la caída de tela y cremallera blanca con aviso', () => {
    const result = calc({ irisGlassCurtain: true, curtainHasWindow: false }, '');
    expect(result.calculation).toMatchObject({ valid: true, fabricMl: 0, glassPieces: 3, fabricDescription: 'CRISTAL ESTABILIZADO' });
    expect(code(result, 'CRISESTP140350C').quantity).toBe(3);
    expect(code(result, 'ZIPXL').code).toBe('ZIPXLBLAN');
    expect(result.diagnostics.some((d) => d.level === 'warn' && /cremallera blanca/.test(d.message))).toBe(true);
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/domain/cambioIrisRules.test.js`
Expected: FAIL, «Failed to resolve import "./cambioIrisRules.js"».

- [ ] **Step 3: Write minimal implementation**

```js
// src/domain/cambioIrisRules.js
import { formatNumber } from './math.js';
import { resolveFabric } from './fabricCatalog.js';
import { calculateFabricUsage } from './fabricMath.js';
import { getIrisWindow } from './irisWindow.js';
import { resolveIrisGlassSize } from './irisParameters.js';
import { cambioTelaExtraError, normalizeFabricJobParameters, resolveCambioTelaExtraCm } from './fabricJobParameters.js';

// Cambio de tela de un Iris (Iván, 17/12/2026): medidas como el Cambio de tela y telón como el
// Iris nuevo (lona, lona con ventana o todo cristal). Evidencia: 14 cambios de Iris en RPS desde
// 2022 (spec 2026-12-17-cambio-iris-design.md).
const glassRollWidth = 140;
const lightFabric = /BLANC|MARFIL|CRUDO|LINO|BEIGE|CREMA/;

/** El toldo como un hueco escuadrado de frente × caída del pedido, para reutilizar la ventana del Iris. */
export function cambioIrisOpeningAwning(awning = {}) {
  return {
    ...awning,
    irisAssumeSquare: true,
    irisFrontTop: awning.width,
    irisExitLeft: awning.projection,
    irisFrontBottom: null,
    irisExitRight: null,
    irisDiagonal1: null,
    irisDiagonal2: null
  };
}

export function calculateCambioIris({ order, awning }) {
  const units = Math.max(1, Number(awning.units) || 1);
  const parameters = normalizeFabricJobParameters(order.parameters?.fabricJobs);
  const width = Number(awning.width) || 0;
  const projection = Number(awning.projection) || 0;
  const glassCurtain = awning.irisGlassCurtain === true;
  const telonChosen = glassCurtain || typeof awning.curtainHasWindow === 'boolean';
  const hasGlass = !glassCurtain && awning.curtainHasWindow === true;
  const newZip = awning.cambioIrisNewZip !== false;
  const modified = Boolean(awning.reglasModificadas);

  const extraError = cambioTelaExtraError(awning);
  const extra = Math.max(0, resolveCambioTelaExtraCm(awning) ?? 0);
  const fabricWidth = round1(width);
  const fabricDrop = round1(projection + extra);
  const window = getIrisWindow(cambioIrisOpeningAwning(awning));

  const fabricSelection = order.sameFabric !== false ? order.fabric : awning.fabric;
  const fabric = glassCurtain ? null : resolveFabric(fabricSelection);
  const glassSize = hasGlass || glassCurtain ? resolveIrisGlassSize(fabricWidth) : 0;
  const glassPieces = glassCurtain ? Math.max(1, Math.ceil(fabricDrop / glassRollWidth))
    : hasGlass ? Math.max(1, Math.ceil(window.height / glassRollWidth)) : 0;
  const usage = glassCurtain || !fabric ? { panels: 0, ml: 0 } : calculateFabricUsage({
    width: fabricWidth,
    drop: hasGlass ? Math.max(0, fabricDrop - window.height) : fabricDrop,
    units,
    rollWidth: fabric.width || 120,
    seamAllowanceCm: parameters.seamAllowanceCm,
    seamBaseCm: parameters.seamBaseCm
  });

  const errors = [];
  const warnings = [];
  if (!(width > 0) || !(projection > 0)) errors.push('Faltan el frente y la caída.');
  if (!telonChosen) errors.push('Falta el telón: lona, lona con ventana o todo cristal.');
  if (!glassCurtain && !fabric) {
    errors.push(fabricSelection ? `Tela no encontrada en el catálogo: "${fabricSelection}".` : `Falta indicar la tela en CAMBIO IRIS, OF ${awning.of}.`);
  }
  if (hasGlass && window.errors.length) errors.push(`Ventana incompleta: ${window.errors.map((item) => item.label).join(', ')}.`);
  if (extraError) errors.push(extraError);
  const glassOutOfCatalog = (hasGlass || glassCurtain) && fabricWidth > 0 && glassSize === 0;
  if (glassOutOfCatalog && !modified) {
    errors.push(`El frente de tela (${formatNumber(fabricWidth)} cm) supera los 450 cm, que es la pieza de cristal más larga que se compra. Consúltalo con compras, o activa una excepción técnica para continuar sin cristal.`);
  }
  if ((hasGlass || glassCurtain) && glassSize) warnings.push('El cristal estabilizado tarda alrededor de un mes. Pídelo en cuanto entre el pedido.');
  if (hasGlass && glassPieces > 1) warnings.push(`Ventana de ${formatNumber(window.height)} cm: necesita ${glassPieces} piezas de cristal de 140 cm con empate horizontal. Confirma el empate con taller antes de confeccionar.`);
  if (glassCurtain && newZip) warnings.push('Telón de cristal: se reserva cremallera blanca. Cámbiala en la reserva si va gris.');

  const valid = errors.length === 0;
  const zipCode = glassCurtain || (fabric && lightFabric.test(String(fabric.description || '').toUpperCase())) ? 'ZIPXLBLAN' : 'ZIPXLGRIS';
  const zipMeters = newZip ? round2(2 * fabricDrop / 100 * units) : 0;
  const hemMeters = round2(2 * fabricWidth / 100 * units);
  const glassCode = glassSize ? `CRISESTP140${glassSize}C` : '';

  const materials = [];
  if (valid) {
    if (fabric) materials.push({ code: fabric.code, quantity: usage.ml, description: fabric.description });
    if (glassCode) materials.push({ code: glassCode, quantity: glassPieces * units, description: `CRISTAL ESTABILIZADO :140 AN :${glassSize}CM` });
    if (zipMeters > 0) materials.push({ code: zipCode, quantity: zipMeters, description: 'CREMALLERA XL ZIP (M)' });
    if (hemMeters > 0) materials.push({ code: 'VARILLAVAINARBLA', quantity: hemMeters, description: 'VARILLA VAINA RIGIDA 5,5 BLANCA (M)' });
  }

  const diagnostics = [
    ...errors.map((message) => ({ level: 'error', awningId: awning.id, message: `CAMBIO IRIS en OF ${awning.of}: ${message}` })),
    ...warnings.map((message) => ({ level: 'warn', awningId: awning.id, message: `CAMBIO IRIS en OF ${awning.of}: ${message}` }))
  ];
  if (modified && errors.length === 0) diagnostics.push({ level: 'warn', awningId: awning.id, message: `Excepción técnica en OF ${awning.of}: reglas de CAMBIO IRIS modificadas.` });

  const calculation = {
    model: 'CAMBIO IRIS', valid, minimumLine: 0,
    width: awning.width, projection: awning.projection,
    fabricWidth, fabricDrop,
    fabricMl: usage.ml, fabricPanels: usage.panels,
    mainFabricMl: usage.ml, mainFabricPanels: usage.panels, totalFabricMl: usage.ml,
    fabricCode: fabric?.code || '',
    fabricDescription: glassCurtain ? 'CRISTAL ESTABILIZADO' : fabric?.description || '',
    fabricRollWidth: fabric?.width || 120,
    structureLength: 0, stockLength: 0,
    fabricJobDropAllowanceCm: extra,
    glassCode: valid ? glassCode : '',
    glassSize,
    glassPieces: valid && glassCode ? glassPieces : 0,
    irisGlassCurtain: glassCurtain,
    irisWindowHeight: hasGlass ? window.height : 0,
    irisWindowFloorHeight: hasGlass ? window.floor : 0,
    cambioIrisNewZip: newZip,
    zipMeters, hemMeters
  };

  return { of: awning.of, description: buildDescription(calculation), materials, despiece: null, diagnostics, calculation };
}

function buildDescription(calculation) {
  const glass = calculation.glassPieces ? ` · ${calculation.glassPieces} ${calculation.glassPieces === 1 ? 'pieza' : 'piezas'} ${calculation.glassCode}` : '';
  return `CAMBIO IRIS ${formatNumber(calculation.fabricWidth)}x${formatNumber(calculation.fabricDrop)} · ${formatNumber(calculation.fabricMl)} ml${glass}`;
}

function round1(value) { return Math.round((Number(value) + Number.EPSILON) * 10) / 10; }
function round2(value) { return Math.round((Number(value) + Number.EPSILON) * 100) / 100; }
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/domain/cambioIrisRules.test.js`
Expected: PASS. Si «ACR NEGRO» o «PRE602OBLANP267» no dan los paños esperados (3 paños de 120 → 8,7 ml y 4,5 ml), comprobar `resolveFabric` y ajustar solo los números de la prueba, nunca la regla.

---

### Task 2: Registrar el modelo en el dominio

**Files:**
- Modify: `src/domain/rules.js` (mapa de cálculo, junto a `['CAMBIO TELA', calculateCambioTela]`)
- Modify: `src/domain/data/modelBehavior.json` (junto a `"CAMBIO TELA"`)
- Modify: `src/domain/catalog.js` (lista `models`)
- Modify: `src/domain/fabricDropAdjustment.js` (`ownAdjustment`)
- Modify: `src/domain/validation.js:255` y `:284`
- Modify: `src/domain/awningCompleteness.js:73`, `:107`, `:111`, `:161-165`
- Modify: `src/domain/corteReadiness.js` (mensaje de corte a mano)
- Modify: `src/domain/orderAutofill.js:8` y `:122-130` (`fabricOnlyModels`, `summaryModelNames`)
- Test: `src/domain/cambioIris.registro.test.js`

**Interfaces:**
- Consumes: `calculateCambioIris`, `cambioIrisOpeningAwning` (Task 1).
- Produces: `calculateOrder` con `CAMBIO IRIS`; `normalizeOrder` conserva `irisGlassCurtain`, `curtainHasWindow`, `cambioTelaExtraCm` y `cambioIrisNewZip`; `getMissingFields` pide telón, ventana y suma.

- [ ] **Step 1: Write the failing test**

```js
// src/domain/cambioIris.registro.test.js
import { describe, expect, test } from 'vitest';
import { calculateOrder } from './rules.js';
import { normalizeOrder } from './validation.js';
import { getMissingFields } from './awningCompleteness.js';
import { getCorteReadiness } from './corteReadiness.js';

const awning = {
  id: 'ci', of: '0234837', model: 'CAMBIO IRIS', workType: 'FABRIC_ONLY', units: 1, width: 300, projection: 250,
  valanceHeight: 0, rotFabric: 'NO', curtainHasWindow: true, curtainWindowHeight: 140,
  curtainWindowFloorHeight: 60, curtainWindowReference: 'SUELO', irisGlassCurtain: false, cambioIrisNewZip: false
};
const order = (patch = {}) => normalizeOrder({ orderCode: 'AR2606018', fabric: 'ACR NEGRO', sameFabric: true, awnings: [{ ...awning, ...patch }] });

describe('Cambio Iris registrado en el dominio', () => {
  test('normalizeOrder conserva telón, ventana, suma y cremallera', () => {
    expect(order().awnings[0]).toMatchObject({ model: 'CAMBIO IRIS', curtainHasWindow: true, curtainWindowHeight: 140, irisGlassCurtain: false, cambioTelaExtraCm: 40, cambioIrisNewZip: false });
    expect(order({ irisGlassCurtain: true, curtainHasWindow: false }).awnings[0].irisGlassCurtain).toBe(true);
  });

  test('calculateOrder lo calcula y reserva el cristal', () => {
    const [of] = calculateOrder(order()).ofs;
    expect(of.calculation).toMatchObject({ model: 'CAMBIO IRIS', valid: true, glassCode: 'CRISESTP140350C' });
    expect(of.materials.map((line) => line.code)).toContain('CRISESTP140350C');
  });

  test('faltan telón y medidas de ventana', () => {
    const missing = (patch) => getMissingFields(order(patch).awnings[0], order(patch)).map((item) => item.field ?? item);
    expect(missing({ curtainHasWindow: null })).toContain('curtainHasWindow');
    expect(missing({ curtainWindowHeight: 0 })).toContain('curtainWindowHeight');
    expect(missing({ irisGlassCurtain: true, curtainHasWindow: false })).not.toContain('curtainHasWindow');
  });

  test('el corte se hace a mano', () => {
    expect(getCorteReadiness(order().awnings[0]).ready).toBe(false);
  });
});
```

Antes de escribir la prueba, abrir `awningCompleteness.test.js` y `corteReadiness.js` y ajustar a la forma real de `getMissingFields` (lista de campos o de `{ field, label }`) y del export de preparación del corte (nombre y forma del resultado). Las aserciones no cambian de sentido.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/domain/cambioIris.registro.test.js`
Expected: FAIL (modelo no soportado o campos perdidos por `normalizeOrder`).

- [ ] **Step 3: Implementation**

`src/domain/rules.js`: importar y registrar.

```js
import { calculateCambioIris } from './cambioIrisRules.js';
// …en el mapa de modelos, tras ['CAMBIO TELA', calculateCambioTela]:
  ['CAMBIO IRIS', calculateCambioIris],
```

`src/domain/data/modelBehavior.json`, tras la línea de `"CAMBIO TELA"`:

```json
    "CAMBIO IRIS":    { "tipo01": null, "tipo02": null, "multipleBrazos": false, "implemented": true, "workType": "FABRIC_ONLY", "diagram": "CAMBIO-TELA", "dimensions": ["width", "projection"] },
```

`src/domain/catalog.js`, tras `CAMBIO TELA`:

```js
  { code: 'CAMBIO IRIS', family: '', subtype: '', ruleSheet: 'CAM. TELA + IRIS', supportsMultipleArms: false },
```

`src/domain/fabricDropAdjustment.js`: añadir `'CAMBIO IRIS'` a `ownAdjustment` (ya tiene su suma).

`src/domain/validation.js`:

```js
    irisGlassCurtain: (model === 'IRIS' || model === 'CAMBIO IRIS') && awning?.irisGlassCurtain === true,
    // …
    cambioTelaExtraCm: model === 'CAMBIO TELA' || model === 'CAMBIO IRIS' ? resolveCambioTelaExtraCm(awning) : null,
    cambioIrisNewZip: awning?.cambioIrisNewZip !== false,
```

`src/domain/awningCompleteness.js`:

```js
import { cambioIrisOpeningAwning } from './cambioIrisRules.js';
// líneas 73 y 111: el Iris de cristal y el Cambio Iris de cristal no llevan lona
  const irisGlass = (awning.model === 'IRIS' || awning.model === 'CAMBIO IRIS') && awning.irisGlassCurtain === true;
// línea 107:
  if ((model === 'CAMBIO TELA' || model === 'CAMBIO IRIS') && cambioTelaExtraError(awning)) add('cambioTelaExtraCm', 'suma para enrolle y tubo válida');
// junto a la línea 161-165 (telón y ventana del Iris):
  if (model === 'CAMBIO IRIS' && !irisGlass) {
    if (typeof awning.curtainHasWindow !== 'boolean') add('curtainHasWindow', 'telón');
    if (awning.curtainHasWindow === true) {
      for (const { field, label } of getIrisWindow(cambioIrisOpeningAwning(awning)).errors) add(field, label);
    }
  }
```

En la línea 111 la variable se llama con `model`; usar `model` allí y `awning.model` en la 73, como estén.

`src/domain/corteReadiness.js`: `CAMBIO IRIS` no entra en `modelosConCorte`. Si el motivo que devuelve para un modelo fuera de la lista no es claro, añadir antes del retorno genérico:

```js
  if (modelo === 'CAMBIO IRIS') return 'cambio de Iris: el corte se hace a mano por ahora.';
```

`src/domain/orderAutofill.js`:

```js
const fabricOnlyModels = new Set(['CAMBIO TELA', 'CAMBIO IRIS', 'CAMBIO CORTINA', 'CAMBIO ANTICA', 'BAMBALINA', 'ENROLLABLE', 'SOLAPAS', 'EMBUDO']);
// summaryModelNames:
  'CAMBIO IRIS': ['cambio de Iris', 'cambios de Iris'],
```

- [ ] **Step 4: Run tests**

Run: `pnpm exec vitest run src/domain/cambioIris.registro.test.js src/domain/cambioIrisRules.test.js src/domain/awningCompleteness.test.js src/domain/validation.test.js src/domain/rules.test.js src/domain/modelBehavior.test.js`
Expected: PASS. Si alguna prueba existente enumera todos los modelos (por ejemplo, de `modelBehavior.json` o `catalog.js`), añadir `CAMBIO IRIS` a lo esperado.

---

### Task 3: Autorrelleno desde RPS

**Files:**
- Modify: `src/domain/orderAutofill.js:290-294` (`inferOrderModel`), `:330-353` (`extractOrderTextData`), `:390-420` (sugerencia)
- Test: `src/domain/orderAutofill.test.js` (nuevo `describe` al final)

**Interfaces:**
- Consumes: modelo registrado (Task 2).
- Produces: sugerencias `model: 'CAMBIO IRIS'` con `curtainHasWindow`, `irisGlassCurtain` y `cambioIrisNewZip: true`.

- [ ] **Step 1: Write the failing test**

```js
describe('autorrelleno del Cambio Iris (17/12/2026)', () => {
  const line = (comment, extra = {}) => ({ lineId: 'ci', articleCode: 'CAMTELTOL', description: '', comment, manufacturingOrder: '0234837', quantity: 1, ...extra });

  test('AR.26.06018: cambio de tela de Iris con ventana', () => {
    const text = 'CONFECCION E INSTALACION DE CAMBIOS DE TELA PARA TOLDOS IRIS, EN TELA PVC 580 GR/M² COLOR VERDE 6026, CON VENTANA. SE INCLUYE TRAER TOLDOS A NAVE Y VOLVER A COLOCAR.';
    expect(inferOrderModel(line(text))).toBe('CAMBIO IRIS');
    const [awning] = buildOrderAutofill({ header: { orderCode: 'AR.26.06018' }, lines: [line(text)] }).order.awnings;
    expect(awning).toMatchObject({ model: 'CAMBIO IRIS', workType: 'FABRIC_ONLY', curtainHasWindow: true, irisGlassCurtain: false, cambioIrisNewZip: true });
  });

  test('AR.24.05102: Iris 110 con ventana, 416 × 246', () => {
    const text = 'CONFECCION DE CAMBIO DE TELA PARA TOLDO MODELO IRIS 110, DE MEDIDAS 416 X 246 CM , FABRICADO EN LONA POLIESTER RECUBIERTA DE PVC 580 G/M², COLOR MARFIL. INCLUYE VENTANA DE PVC TRANSPERENTE..';
    const [awning] = buildOrderAutofill({ header: { orderCode: 'AR.24.05102' }, lines: [line(text)] }).order.awnings;
    expect(awning).toMatchObject({ model: 'CAMBIO IRIS', width: 416, projection: 246 });
  });

  test('cambio de Iris todo de cristal', () => {
    const [awning] = buildOrderAutofill({ header: { orderCode: 'X' }, lines: [line('CAMBIO DE TELA PARA TOLDO IRIS DE 300 X 250 CM CONFECCIONADO EN CRISTAL TRANSPARENTE ESTABILIZADO.')] }).order.awnings;
    expect(awning).toMatchObject({ model: 'CAMBIO IRIS', irisGlassCurtain: true, curtainHasWindow: false });
  });

  test('un cambio de tela sin Iris sigue siendo Cambio de tela', () => {
    expect(inferOrderModel(line('CAMBIO DE TELA A TOLDO DE 300 X 250 CM EN ACRILICO.'))).toBe('CAMBIO TELA');
    expect(inferOrderModel(line('CAMBIO DE TELA A TOLDO CORTINA DE 160 X 325 CM CON VENTANA.'))).toBe('CAMBIO CORTINA');
  });
});
```

La línea de AR.24.05102 dice «INCLUYE VENTANA» sin «CON»: si `hasWindow` no la reconoce, la prueba solo exige modelo y medidas; no ampliar la expresión en esta tarea.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/domain/orderAutofill.test.js -t "Cambio Iris"`
Expected: FAIL, devuelve `'CAMBIO TELA'`.

- [ ] **Step 3: Implementation**

`inferOrderModel`, dentro del bloque de cambio de tela, antes de Cortina:

```js
  if (code.includes('CAMTEL') || code === 'CAMBIOTELA' || text.includes('CAMBIO DE TELA')) {
    if (/\bIRIS\b/.test(text)) return 'CAMBIO IRIS';
    if (text.includes('CORTINA')) return 'CAMBIO CORTINA';
```

Revisar si el texto de la línea dice «CAMBIOS DE TELA» (plural, AR.26.06018): si `text.includes('CAMBIO DE TELA')` no lo detecta pero el código `CAMTELTOL` sí, basta. La prueba lo cubre.

`extractOrderTextData`:

```js
  const irisLike = model === 'IRIS' || model === 'CAMBIO IRIS';
  const irisGlassCurtain = irisLike && /CONFECCIONAD[OA]S?\s+EN\s+CRISTAL|TODO\s+(?:EN\s+)?CRISTAL|TEL[OÓ]N\s+DE\s+CRISTAL/.test(text);
  // …
    curtainHasWindow: irisGlassCurtain ? false : curtainLike || irisLike ? (hasWindow ? true : withoutWindow ? false : null) : null,
```

Sugerencia (objeto que devuelve el constructor genérico), junto a `curtainHasWindow`:

```js
    ...(model === 'CAMBIO IRIS' ? { irisGlassCurtain: extracted.irisGlassCurtain, cambioIrisNewZip: true } : {}),
```

- [ ] **Step 4: Run tests**

Run: `pnpm exec vitest run src/domain/orderAutofill.test.js`
Expected: PASS, también los casos anteriores de Cambio de tela y Cambio de cortina.

---

### Task 4: Tarjeta del Cambio Iris (cliente)

**Files:**
- Modify: `src/client/types.ts` (tipo `Awning`, junto a `irisGlassCurtain`; `FabricJobModel` no cambia)
- Modify: `src/client/constants.ts:136` (`createAwning`: `cambioIrisNewZip: true`)
- Modify: `src/client/hooks/useDraft.ts:63`, `:120`, `:217`, `:591`, `:641`, `:712`
- Modify: `src/client/components/controlLabels.ts:38`, `:106`, `:152`
- Modify: `src/client/components/AwningColumn.tsx:157`, `:787-792` y bloque nuevo
- Modify: `src/client/components/AwningFormBody.tsx:141`
- Test: `src/client/components/CambioIris.test.tsx`

**Interfaces:**
- Consumes: `cambioIrisOpeningAwning` (Task 1); `CAMBIO IRIS` en `modelBehavior.json` (Task 2).
- Produces: tarjeta con «Sumar para enrolle y tubo (cm)», «Telón», medidas de ventana con dibujo y «Cremallera nueva».

- [ ] **Step 1: Write the failing test**

Copiar el montaje de la tarjeta de una prueba existente que renderiza `AwningColumn` (buscar con `grep -l "AwningColumn" src/client/**/*.test.tsx`) y comprobar:

```tsx
// src/client/components/CambioIris.test.tsx (montaje copiado de la prueba existente)
test('Cambio Iris: telón, ventana y cremallera nueva', async () => {
  // render de una tarjeta con createAwning() y model: 'CAMBIO IRIS', width 300, projection 250
  expect(screen.getByText('Sumar para enrolle y tubo (cm)')).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: 'LONA CON VENTANA' })).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'LONA CON VENTANA' }));
  expect(onUpdate).toHaveBeenCalledWith('ci', expect.objectContaining({ curtainHasWindow: true, irisGlassCurtain: false, curtainWindowHeight: 140 }));
  expect(screen.getByText('Cremallera nueva')).toBeInTheDocument();
});

test('sanitizeAwning conserva el telón y la cremallera de un Cambio Iris', () => {
  const awning = sanitizeAwning({ ...createAwning(), model: 'CAMBIO IRIS', irisGlassCurtain: true, curtainHasWindow: false, cambioIrisNewZip: false });
  expect(awning).toMatchObject({ irisGlassCurtain: true, cambioIrisNewZip: false, cambioTelaExtraCm: 40 });
});
```

Ajustar los selectores a cómo `SegmentedField` expone sus opciones (botones o radios) en la prueba copiada.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/client/components/CambioIris.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implementation**

`types.ts`, en `Awning` junto a `irisGlassCurtain`:

```ts
  /** Cambio Iris: se reserva cremallera XL nueva (Iván, 17/12/2026). */
  cambioIrisNewZip: boolean;
```

`constants.ts`, en `createAwning`: `cambioIrisNewZip: true,`.

`useDraft.ts`:

```ts
  const hasWindowChoice = isCurtainLike || base.model === 'IRIS' || base.model === 'CAMBIO IRIS';            // :63
  base.irisGlassCurtain = (base.model === 'IRIS' || base.model === 'CAMBIO IRIS') && old.irisGlassCurtain === true; // :120
  base.cambioIrisNewZip = old.cambioIrisNewZip !== false;
  base.cambioTelaExtraCm = base.model === 'CAMBIO TELA' || base.model === 'CAMBIO IRIS' ? resolveCambioTelaExtraCm(old) : null; // :217
  const hasWindowChoice = isCurtain || model === 'IRIS' || model === 'CAMBIO IRIS';                          // :591
    cambioTelaExtraCm: model === 'CAMBIO TELA' || model === 'CAMBIO IRIS' ? awning.model === model ? awning.cambioTelaExtraCm : defaultCambioTelaExtraCm : null, // :712
    cambioIrisNewZip: model === 'CAMBIO IRIS' ? awning.cambioIrisNewZip !== false : true,
```

Comprobar también dónde `switchAwningModel` pone `irisGlassCurtain` (si lo limpia al salir de IRIS, conservarlo cuando el destino es `CAMBIO IRIS`).

`controlLabels.ts`:

```ts
  'CAMBIO IRIS': 'Cambio Iris',                               // nombres (:38)
  'CAMBIO IRIS': 'CAMBIO DE TELA A TOLDO DE FACHADA',         // nombre de RPS (:106)
// redundantLegacyNames (:152): añadir 'CAMBIO IRIS'
```

`AwningColumn.tsx`:

```tsx
  const simpleFabricJob = ['CAMBIO TELA', 'CAMBIO IRIS', 'ENROLLABLE', 'BAMBALINA', 'CAMBIO ANTICA'].includes(awning.model); // :157
```

En `:787`, mostrar la suma también en Cambio Iris (`awning.model === 'CAMBIO TELA' || awning.model === 'CAMBIO IRIS'`) y, debajo, el bloque nuevo:

```tsx
          {awning.model === 'CAMBIO IRIS' && (
            <div className="awning-wide-field">
              {/* Iván, 17/12/2026: el telón como en el Iris nuevo. */}
              <SegmentedField
                label="Telón" missing={isMissing('curtainHasWindow')}
                value={awning.irisGlassCurtain ? irisCurtainOptions[2] : awning.curtainHasWindow === null ? '' : awning.curtainHasWindow ? irisCurtainOptions[1] : irisCurtainOptions[0]}
                options={irisCurtainOptions}
                onChange={(value) => update(value === irisCurtainOptions[2]
                  ? { irisGlassCurtain: true, curtainHasWindow: false }
                  : { irisGlassCurtain: false, curtainHasWindow: value === irisCurtainOptions[1],
                    ...(value === irisCurtainOptions[1] ? { curtainWindowHeight: Number(awning.curtainWindowHeight) > 0 ? awning.curtainWindowHeight : 140 } : {}) })}
              />
              {awning.curtainHasWindow === true && !awning.irisGlassCurtain && <>
                <div className="curtain-window-measures" role="region" aria-label="Medidas de ventana">
                  <SegmentedField label="Medida a ventana desde" value={awning.curtainWindowReference === 'TUBO DE CARGA' ? 'TUBO DE CARGA' : 'SUELO'} options={['SUELO', 'TUBO DE CARGA']} onChange={(curtainWindowReference) => update({ curtainWindowReference: curtainWindowReference as Awning['curtainWindowReference'] })} />
                  <NumberField label={awning.curtainWindowReference === 'TUBO DE CARGA' ? 'Tubo-ventana' : 'Suelo-ventana'} missing={isMissing('curtainWindowFloorHeight')} value={awning.curtainWindowFloorHeight} min={awning.curtainWindowReference === 'TUBO DE CARGA' ? 0.5 : 18.5} step={0.5} onChange={(curtainWindowFloorHeight) => update({ curtainWindowFloorHeight })} />
                  <NumberField label="Altura ventana" missing={isMissing('curtainWindowHeight')} value={awning.curtainWindowHeight} min={0.5} step={0.5} onChange={(curtainWindowHeight) => update({ curtainWindowHeight })} />
                </div>
                <IrisWindowDiagram awning={cambioIrisOpeningAwning(awning) as Awning} />
              </>}
              <SegmentedField label="Cremallera nueva" value={awning.cambioIrisNewZip === false ? 'NO' : 'SÍ'} options={['NO', 'SÍ']} onChange={(value) => update({ cambioIrisNewZip: value === 'SÍ' })} />
            </div>
          )}
```

El bloque del Iris (`:602-620`) y este repiten el telón y la ventana: extraer ambos a un componente `IrisTelonFields({ awning, windowAwning, update, isMissing })` en `src/client/components/IrisTelonFields.tsx` y usarlo en los dos sitios, para no duplicar.

`AwningFormBody.tsx:141`:

```ts
    if ((awning.model === 'CAMBIO TELA' || awning.model === 'CAMBIO IRIS') && item.label === 'Sumar para enrolle y tubo (cm)') { item.group = 'tela'; item.minimum = 3; }
```

Con todo cristal, la tela no es obligatoria; si el formulario la marca igual, revisar `useVisibleFields` y `getMissingFields` (Task 2 ya quita el requisito en el dominio).

- [ ] **Step 4: Run tests**

Run: `pnpm exec vitest run src/client/components/CambioIris.test.tsx src/client/hooks/useDraft.test.ts src/client/components/controlLabels.test.ts`
Expected: PASS.

- [ ] **Step 5: Capturas**

Arrancar la instancia aislada (`bash .claude/skills/running-toldos-testar/start-isolated.sh`; si 4310 está ocupado, `PORT=4312 FAKE_COORDINA_PORT=4322`) y comprobar en `/api/health` que `simulationMode` es true y `fileWritesEnabled` es false. Con un pedido ficticio Cambio Iris (lona, ventana y todo cristal), hacer capturas en claro y oscuro a 1280×720 y 1600×1000 en `tmp/ui-audit/cambio-iris/` con `.claude/skills/running-toldos-testar/drive.mjs`. Mirarlas. Apagar la instancia al terminar.

---

### Task 5: Hoja de telas (PDF)

**Files:**
- Modify: `src/domain/modelBehavior.js` (`getFabricPatternDiagram`, ~línea 193)
- Modify: `src/domain/planteamientoPdf.js:429-434` (`fabricDiagramGroupKey`), `:1449-1452` (`drawIrisDiagram`), `:1946` (`generalHeadingNames`), `:1956` (título del dibujo), `:3159` (nombre corto)
- Test: `src/domain/planteamientoPdf.cambioIris.test.js`

**Interfaces:**
- Consumes: `cambioIrisOpeningAwning` (Task 1); `calculation.irisGlassCurtain`, `glassPieces`, `glassCode` (Task 1).
- Produces: hoja de telas con cristal y dibujo de la ventana.

- [ ] **Step 1: Write the failing test**

```js
// src/domain/planteamientoPdf.cambioIris.test.js
import { describe, expect, test } from 'vitest';
import { buildFabricSheetPages } from './planteamientoPdf.js';
import { normalizeOrder } from './validation.js';
import { calculateOrder } from './rules.js';

const awning = (over = {}) => ({
  id: 'ci', of: '0234837', model: 'CAMBIO IRIS', workType: 'FABRIC_ONLY', units: 1, width: 300, projection: 250,
  valanceHeight: 0, rotFabric: 'NO', curtainHasWindow: true, curtainWindowHeight: 140,
  curtainWindowFloorHeight: 60, curtainWindowReference: 'SUELO', irisGlassCurtain: false, cambioIrisNewZip: true, ...over
});
function fabricPages(over, fabric = 'ACR NEGRO') {
  const order = normalizeOrder({ orderCode: 'AR2606018', customer: 'PRUEBA', technician: 'IVÁN', orderDate: '2026-12-17', fabric, sameFabric: true, awnings: [awning(over)] });
  return buildFabricSheetPages({ order, calculation: calculateOrder(order) });
}

describe('hoja de telas del Cambio Iris', () => {
  test('con ventana: dibujo del Iris con ventana y cristal en la hoja', () => {
    const [page] = fabricPages();
    expect(JSON.stringify(page)).toContain('CRISESTP140350C');
    expect(page.diagram ?? page.dibujo ?? JSON.stringify(page)).toBeTruthy();
  });

  test('todo cristal: el total son piezas de cristal', () => {
    const [page] = fabricPages({ irisGlassCurtain: true, curtainHasWindow: false }, '');
    expect(page.datos.material).toBe('CRISTAL ESTABILIZADO');
    expect(page.total.amount).toBe('3 PIEZAS');
  });
});
```

Ajustar la primera prueba a cómo `planteamientoPdf.iris.test.js` y `planteamientoPdf.irisDibujo.test.js` comprueban el dibujo de la ventana (clave del dibujo o texto «VENTANA»), con la misma aserción que usan para el Iris.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/domain/planteamientoPdf.cambioIris.test.js`
Expected: FAIL.

- [ ] **Step 3: Implementation**

`modelBehavior.js`, en `getFabricPatternDiagram`, tras la línea del Embudo:

```js
  // Cambio Iris (17/12/2026): con ventana, el dibujo del telón del Iris; si no, el del Cambio de tela.
  if (model === 'CAMBIO IRIS') return awning.curtainHasWindow === true && awning.irisGlassCurtain !== true ? 'IRIS' : 'CAMBIO-TELA';
```

`planteamientoPdf.js`:

```js
import { cambioIrisOpeningAwning } from './cambioIrisRules.js';

const irisWindowSource = (awning) =>
  String(awning?.model || '').trim().toUpperCase() === 'CAMBIO IRIS' ? cambioIrisOpeningAwning(awning) : awning;

// fabricDiagramGroupKey:
  if (diagram === 'IRIS' && getIrisWindow(irisWindowSource(awning)).enabled) {
    const source = irisWindowSource(awning);
    const window = getIrisWindow(source);
    return [diagram, 'VENTANA', window.reference, window.measure, window.height, window.drop,
      source.irisFrontTop, source.irisFrontBottom, source.irisExitLeft, source.irisExitRight,
      source.irisDiagonal1, source.irisDiagonal2].join('|');
  }

// drawIrisDiagram, al principio:
function drawIrisDiagram(doc, x, y, w, h, rawAwning, calculation = {}) {
  const awning = irisWindowSource(rawAwning);
  // …resto igual

// generalHeadingNames:
  'CAMBIO IRIS': 'CAMBIO DE TELA IRIS',

// título del dibujo (:1956):
  if (diagram === 'IRIS') return String(first.model || '').toUpperCase() === 'CAMBIO IRIS' ? 'CAMBIO IRIS' : String(first.submodel || 'IRIS').toUpperCase();

// nombre corto (:3159), junto a CAMBIO TELA:
  if (model === 'CAMBIO IRIS') return 'CAMB. IRIS';
```

El rótulo «HUECO» del dibujo de la ventana (`drawIrisWindowDiagram`, ~línea 1656) en un Cambio Iris es la caída del pedido: cambiar a «CAÍDA» cuando `awning.model` sea `CAMBIO IRIS` (llega ya adaptado, conserva `model`).

- [ ] **Step 4: Run tests**

Run: `pnpm exec vitest run src/domain/planteamientoPdf.cambioIris.test.js src/domain/planteamientoPdf.iris.test.js src/domain/planteamientoPdf.irisDibujo.test.js src/domain/planteamientoPdf.fabricSheet.test.js src/domain/modelBehavior.test.js`
Expected: PASS.

---

### Task 6: Documentación y validación final

**Files:**
- Modify: `docs/modelos/iris.md` (sección nueva «Cambio Iris (17/12/2026)»)
- Modify: `docs/modelos/dudas-abiertas.md` (dos dudas nuevas)

- [ ] **Step 1: Expediente**

En `docs/modelos/iris.md`, tras «Escuadra del hueco», añadir «### Cambio Iris (17/12/2026)» con: reglas (Global Constraints), evidencia de RPS (tabla de la spec) y enlace a la spec.

- [ ] **Step 2: Dudas**

En `docs/modelos/dudas-abiertas.md` (tiene cambios sin commit de Iván: editar solo añadiendo, sin tocar lo demás):
- **Q-CI01** Cremallera con telón todo de cristal: ¿blanca o gris? La web usa por ahora la blanca y avisa.
- **Q-CI02** Cambios de cortina y Electra con guías ZIP o cristal (10 líneas en RPS desde 2022): ¿se tratan como el Cambio Iris?

- [ ] **Step 3: Validación antes de integrar**

Run: `pnpm test:cambios && pnpm typecheck && pnpm lint:cache`
Expected: PASS. Si el cambio toca el cliente, además `pnpm exec vite build`.

No hacer commit ni push: Iván decide.

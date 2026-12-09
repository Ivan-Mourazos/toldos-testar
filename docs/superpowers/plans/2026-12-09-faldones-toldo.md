# Faldones de toldo · plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que la web plantee los faldones laterales y frontales de toldo de fachada: ficha, plano por pieza, DXF de
máquina y reserva por OF.

**Architecture:** dos modelos nuevos de Toldos, `FALDON LATERAL` y `FALDON FRONTAL`, siguiendo el patrón del embudo.
El núcleo es un módulo de dominio puro: configuración, geometría en cm, piezas para el DXF en mm y reserva. Las
tareas de integración lo enchufan en catálogo, reglas, corte, plano y formulario.

**Tech Stack:** Node ESM (JS en `src/domain`), React + TypeScript en `src/client`, Vitest, pnpm.

**Diseño:** [`docs/superpowers/specs/2026-12-09-faldones-toldo-design.md`](../specs/2026-12-09-faldones-toldo-design.md).
Léelo antes de empezar. Evidencia: `docs/modelos/faldones-auditoria-2026-12.md`.

## Global Constraints

- Medidas de la ficha y del plano en **cm**; DXF de máquina en **mm**; plano DXF en metros (como `plano.js`).
- Aumentos: **E.T. +6 en acrílico, +6,5 en PVC y Soltis; BN(x) = +x; E.T. dentro de la bastilla del bajo = 4 en
  total; al corte = 0.** Se aplican en perpendicular a cada borde.
- DXF: contorno de corte del **acrílico en ROTULADOR**; del **PVC y Soltis en DISCO1**; **cristal en DISCO1**. Rayas
  de doblez en ROTULADOR a **2 × aumento** del corte, a lo largo del terminado. **BN1 y al corte, sin raya.** La raya
  del terminado no va al DXF.
- Sin paños ni empates. Sin sacos de stock. Sin ganchos, tubo, mordazas, cintas, abatibles, torniquetes ni
  cremallera en la reserva.
- Ventana por defecto: 20 a cada lado y 70 desde abajo. Cristal = ventana + 2 por lado. Cristal por defecto
  `CRISTATP140650`, rollo de 140.
- Reserva de tela: paños verticales, `⌈anchoCorte / (anchoRollo − 2)⌉ × altoCorte`, redondeado con
  `roundFabricMeters` (`src/domain/reservationFabrics.js`).
- Textos de la interfaz en castellano, con mayúscula inicial, solo escritorio (≥1280×720), sin «Excel».
- Pruebas por niveles de `AGENTS.md`: tras cada cambio, `pnpm exec vitest run <ruta.test>`; antes del commit,
  `pnpm test:cambios && pnpm typecheck && pnpm lint:cache`. **Nunca `pnpm test` sin filtro.**
- Trabajar en la rama `auditoria-faldones`. Commits en la rama; sin push ni merge. Sin servidores abiertos al
  terminar.

## Mapa de archivos

| Archivo | Responsabilidad |
|---|---|
| `src/domain/faldonConfiguration.js` (nuevo) | Normalizar la ficha, avisos de campos que faltan, tabla de remates, aumentos y rótulos |
| `src/domain/faldonGeometria.js` (nuevo) | Contorno terminado y de corte (cm), rayas de doblez, hueco de ventana, puerta y cristal |
| `src/domain/corteLona/faldon.js` (nuevo) | Piezas en mm con `geometria` (líneas con capa) para `dibujo()` / `escribirDxf2004` |
| `src/domain/faldonRules.js` (nuevo) | `calculateFaldon`: reserva de tela, cristal, velcro y ollaos por OF |
| `src/domain/catalog.js`, `rules.js`, `awningCompleteness.js`, `validation.js`, `corteReadiness.js` | Registrar los dos modelos |
| `src/domain/corteLona/index.js`, `despiece.js`, `dibujoCorte.js` | Rama de faldones en el corte: sin colocación en rollo ni sacos |
| `src/domain/corteLona/plano.js` | `alzadoFaldon`: presentación por pieza |
| `src/client/components/FaldonConfigurationFields.tsx` (nuevo), `AwningColumn.tsx`, `src/client/types.ts` | Ficha |
| `scripts/estudio-faldones/comparar-dxf.mjs` (nuevo) | Comparar el DXF de la web con el real, capa a capa |

---

### Task 1: Configuración y remates

**Files:**
- Create: `src/domain/faldonConfiguration.js`
- Test: `src/domain/faldonConfiguration.test.js`

**Interfaces:**
- Produces:
  - `REMATES_FALDON: string[]` = `['ET', 'ET_BN', 'BN', 'BN_OLLAOS', 'BN_VELCRO', 'BN_SOLAPA', 'BN_TIRA', 'AL_CORTE']`
  - `normalizeFaldon(raw): Faldon` (forma más abajo)
  - `faldonIssues(raw): {field: string, label: string}[]` (campo con prefijo `faldon_`)
  - `aumentoRemate(remate: {tipo, bastilla}, esPvc: boolean): number` en cm
  - `rayaRemate(remate, esPvc): number[]`: distancias de las rayas medidas desde el corte, en cm (`[]` = sin raya)
  - `etiquetaRemate(remate): string`
  - `bordesFaldon(f): string[]`: lateral `['arriba','abajo','pared','delante']`, frontal
    `['arriba','abajo','izquierda','derecha']`

Forma de `Faldon`:

```js
{
  tipo: 'LATERAL' | 'FRONTAL',
  mano: 'MFI' | 'MFD' | null,           // solo lateral
  medidaDesdePared: number|null, saliente: number, alturaAtras: number|null, alturaDelante: number|null,
  diagonal: number|null,                // solo apunte
  frente: number|null, alturaIzq: number|null, alturaDer: number|null, // solo frontal
  cara: 'DERECHO' | 'REVÉS',
  ventana: null | { alto: number, izquierda: number, derecha: number, abajo: number },
  puerta: null | { ancho: number, desdeIzquierda: number, alto: number },   // solo frontal
  remates: { [borde]: { tipo: string, bastilla: number, velcro?: 'BRAVO'|'SUAVE', velcroCara?: 'DERECHO'|'REVÉS', anchoVelcro?: 3|5, pasoOllaos?: number } }
}
```

- [ ] **Step 1: Write the failing test**

```js
// src/domain/faldonConfiguration.test.js
import { describe, expect, it } from 'vitest';
import { normalizeFaldon, faldonIssues, aumentoRemate, rayaRemate, etiquetaRemate, bordesFaldon } from './faldonConfiguration.js';

describe('faldonConfiguration', () => {
  it('lateral con los valores por defecto de la auditoría', () => {
    const f = normalizeFaldon({ tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: 377, saliente: 4, alturaAtras: 373, alturaDelante: 214 });
    expect(f.remates.arriba).toMatchObject({ tipo: 'ET' });
    expect(f.remates.abajo).toMatchObject({ tipo: 'BN', bastilla: 4 });
    expect(f.remates.pared).toMatchObject({ tipo: 'BN_OLLAOS', bastilla: 4, pasoOllaos: 50 });
    expect(f.remates.delante).toMatchObject({ tipo: 'BN', bastilla: 4 });
    expect(f.cara).toBe('DERECHO');
    expect(faldonIssues(f)).toEqual([]);
  });

  it('frontal con los valores por defecto', () => {
    const f = normalizeFaldon({ tipo: 'FRONTAL', frente: 337, alturaIzq: 204, alturaDer: 204 });
    expect(f.remates.arriba.tipo).toBe('ET');
    expect(f.remates.abajo.tipo).toBe('ET_BN');
    expect(f.remates.izquierda).toMatchObject({ tipo: 'BN', bastilla: 4 });
    expect(bordesFaldon(f)).toEqual(['arriba', 'abajo', 'izquierda', 'derecha']);
  });

  it('ventana con márgenes por defecto 20/20/70', () => {
    const f = normalizeFaldon({ tipo: 'FRONTAL', frente: 337, alturaIzq: 204, alturaDer: 204, ventana: { alto: 109 } });
    expect(f.ventana).toEqual({ alto: 109, izquierda: 20, derecha: 20, abajo: 70 });
  });

  it('avisa de lo que falta', () => {
    const labels = faldonIssues({ tipo: 'LATERAL' }).map((i) => i.field);
    expect(labels).toEqual(expect.arrayContaining(['faldon_mano', 'faldon_medidaDesdePared', 'faldon_alturaAtras', 'faldon_alturaDelante']));
    expect(faldonIssues({ tipo: 'FRONTAL', frente: 300 }).map((i) => i.field)).toEqual(expect.arrayContaining(['faldon_alturaIzq', 'faldon_alturaDer']));
  });

  it('avisa si la ventana no cabe', () => {
    const issues = faldonIssues({ tipo: 'FRONTAL', frente: 100, alturaIzq: 100, alturaDer: 100, ventana: { alto: 50 } });
    expect(issues.map((i) => i.field)).toContain('faldon_ventana');
  });

  it('aumentos: E.T. 6 en acrílico y 6,5 en PVC; BN(x) = x; E.T. en bastilla 4; al corte 0', () => {
    expect(aumentoRemate({ tipo: 'ET' }, false)).toBe(6);
    expect(aumentoRemate({ tipo: 'ET' }, true)).toBe(6.5);
    expect(aumentoRemate({ tipo: 'BN', bastilla: 4.5 }, false)).toBe(4.5);
    expect(aumentoRemate({ tipo: 'BN_VELCRO', bastilla: 1 }, false)).toBe(1);
    expect(aumentoRemate({ tipo: 'ET_BN', bastilla: 4 }, false)).toBe(4);
    expect(aumentoRemate({ tipo: 'AL_CORTE' }, false)).toBe(0);
  });

  it('rayas desde el corte: 2 × aumento; BN1 y al corte sin raya; E.T. en bastilla con la raya del bolsillo a 16 del terminado', () => {
    expect(rayaRemate({ tipo: 'ET' }, false)).toEqual([12]);
    expect(rayaRemate({ tipo: 'ET' }, true)).toEqual([13]);
    expect(rayaRemate({ tipo: 'BN', bastilla: 4 }, false)).toEqual([8]);
    expect(rayaRemate({ tipo: 'BN_VELCRO', bastilla: 1 }, false)).toEqual([]);
    expect(rayaRemate({ tipo: 'AL_CORTE' }, false)).toEqual([]);
    expect(rayaRemate({ tipo: 'ET_BN', bastilla: 4 }, false)).toEqual([8, 20]); // AR2602384 B: 211,5 y 223,5 sobre corte 203,5
  });

  it('rótulos como en los planos de la oficina', () => {
    expect(etiquetaRemate({ tipo: 'ET' })).toBe('E.T. FALDÓN');
    expect(etiquetaRemate({ tipo: 'BN', bastilla: 4 })).toBe('B.N.(4)');
    expect(etiquetaRemate({ tipo: 'BN', bastilla: 4.5 })).toBe('B.N.(4,5)');
    expect(etiquetaRemate({ tipo: 'BN_OLLAOS', bastilla: 4 })).toBe('B.N.(4) + OLLAOS');
    expect(etiquetaRemate({ tipo: 'BN_VELCRO', bastilla: 1, velcro: 'SUAVE', velcroCara: 'REVÉS' })).toBe('B.N.(1) + VELCRO SUAVE REVÉS');
    expect(etiquetaRemate({ tipo: 'ET_BN', bastilla: 4 })).toBe('E.T. FALDÓN + B.N.(4)');
    expect(etiquetaRemate({ tipo: 'AL_CORTE' })).toBe('AL CORTE');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/domain/faldonConfiguration.test.js`
Expected: FAIL, «Failed to resolve import "./faldonConfiguration.js"».

- [ ] **Step 3: Write minimal implementation**

```js
// src/domain/faldonConfiguration.js
// Faldones de toldo de fachada (Iván, 09/12/2026; docs/superpowers/specs/2026-12-09-faldones-toldo-design.md).
// Aumentos medidos en la auditoría de diciembre: E.T. +6 acrílico (75 de 84 bordes), +6,5 PVC y Soltis; BN(x) = +x.
export const REMATES_FALDON = ['ET', 'ET_BN', 'BN', 'BN_OLLAOS', 'BN_VELCRO', 'BN_SOLAPA', 'BN_TIRA', 'AL_CORTE'];
export const VENTANA_POR_DEFECTO = { izquierda: 20, derecha: 20, abajo: 70 };
export const PASO_OLLAOS_CM = 50;
export const BOLSILLO_ET_BAJO_CM = 16; // AR2602384 B: raya del bolsillo del tubo a 16 del terminado

const PORDEFECTO = {
  LATERAL: { arriba: { tipo: 'ET' }, abajo: { tipo: 'BN', bastilla: 4 },
    pared: { tipo: 'BN_OLLAOS', bastilla: 4, pasoOllaos: PASO_OLLAOS_CM }, delante: { tipo: 'BN', bastilla: 4 } },
  FRONTAL: { arriba: { tipo: 'ET' }, abajo: { tipo: 'ET_BN', bastilla: 4 },
    izquierda: { tipo: 'BN', bastilla: 4 }, derecha: { tipo: 'BN', bastilla: 4 } }
};

export const bordesFaldon = (f) => Object.keys(PORDEFECTO[f.tipo] ?? PORDEFECTO.LATERAL);

export function normalizeFaldon(raw = {}) {
  const r = raw ?? {};
  const tipo = String(r.tipo ?? 'LATERAL').trim().toUpperCase() === 'FRONTAL' ? 'FRONTAL' : 'LATERAL';
  const remates = {};
  for (const [borde, defecto] of Object.entries(PORDEFECTO[tipo])) {
    const dado = r.remates?.[borde] ?? {};
    const t = String(dado.tipo ?? defecto.tipo).toUpperCase();
    const rem = { ...defecto, ...dado, tipo: t };
    if (t.startsWith('BN') || t === 'ET_BN') rem.bastilla = numero(rem.bastilla) ?? (t === 'BN_VELCRO' || t === 'BN_SOLAPA' ? 1 : 4);
    if (t === 'BN_VELCRO' || t === 'BN_SOLAPA') Object.assign(rem, { velcro: rem.velcro ?? 'SUAVE', velcroCara: rem.velcroCara ?? 'REVÉS', anchoVelcro: rem.anchoVelcro ?? 5 });
    if (t === 'BN_OLLAOS') rem.pasoOllaos = numero(rem.pasoOllaos) ?? PASO_OLLAOS_CM;
    remates[borde] = rem;
  }
  const v = r.ventana, p = r.puerta;
  return {
    tipo, mano: tipo === 'LATERAL' ? (['MFI', 'MFD'].includes(String(r.mano).toUpperCase()) ? String(r.mano).toUpperCase() : null) : null,
    medidaDesdePared: numero(r.medidaDesdePared), saliente: numero(r.saliente) ?? 0,
    alturaAtras: numero(r.alturaAtras), alturaDelante: numero(r.alturaDelante), diagonal: numero(r.diagonal),
    frente: numero(r.frente), alturaIzq: numero(r.alturaIzq), alturaDer: numero(r.alturaDer),
    cara: String(r.cara ?? 'DERECHO').toUpperCase().replace('REVES', 'REVÉS') === 'REVÉS' ? 'REVÉS' : 'DERECHO',
    ventana: v && numero(v.alto) > 0 ? { alto: numero(v.alto), izquierda: numero(v.izquierda) ?? 20, derecha: numero(v.derecha) ?? 20, abajo: numero(v.abajo) ?? 70 } : null,
    puerta: tipo === 'FRONTAL' && p && numero(p.ancho) > 0 ? { ancho: numero(p.ancho), desdeIzquierda: numero(p.desdeIzquierda) ?? 0, alto: numero(p.alto) ?? 0 } : null,
    remates
  };
}

/** Ancho y alturas del terminado, en cm: el lateral descuenta el saliente (AR2603365: 377 − 4 = 373). */
export function medidasTerminado(f) {
  return f.tipo === 'LATERAL'
    ? { ancho: (f.medidaDesdePared ?? 0) - (f.saliente ?? 0), izq: f.mano === 'MFD' ? f.alturaDelante : f.alturaAtras, der: f.mano === 'MFD' ? f.alturaAtras : f.alturaDelante }
    : { ancho: f.frente ?? 0, izq: f.alturaIzq, der: f.alturaDer };
}

export function faldonIssues(raw = {}) {
  const f = normalizeFaldon(raw), out = [];
  const add = (field, label) => out.push({ field: `faldon_${field}`, label });
  if (f.tipo === 'LATERAL') {
    if (!f.mano) add('mano', 'mano (MFI o MFD)');
    if (!(f.medidaDesdePared > 0)) add('medidaDesdePared', 'medida desde pared (cm)');
    if (!(f.alturaAtras > 0)) add('alturaAtras', 'altura atrás (cm)');
    if (!(f.alturaDelante > 0)) add('alturaDelante', 'altura delante (cm)');
    if (f.medidaDesdePared > 0 && !(f.medidaDesdePared - f.saliente > 0)) add('saliente', 'saliente menor que la medida desde pared');
  } else {
    if (!(f.frente > 0)) add('frente', 'frente (cm)');
    if (!(f.alturaIzq > 0)) add('alturaIzq', 'altura izquierda (cm)');
    if (!(f.alturaDer > 0)) add('alturaDer', 'altura derecha (cm)');
  }
  for (const [borde, rem] of Object.entries(f.remates)) {
    if (!REMATES_FALDON.includes(rem.tipo)) add(`remate_${borde}`, `remate de ${borde}`);
  }
  if (f.ventana && !out.length) {
    const m = medidasTerminado(f), bajo = Math.min(m.izq, m.der);
    if (m.ancho - f.ventana.izquierda - f.ventana.derecha <= 0 || f.ventana.abajo + f.ventana.alto >= bajo) add('ventana', 'ventana que quepa en el faldón');
  }
  return out;
}

export function aumentoRemate(rem, esPvc) {
  if (rem.tipo === 'ET') return esPvc ? 6.5 : 6;
  if (rem.tipo === 'AL_CORTE') return 0;
  return Number(rem.bastilla) || 0;
}

/** Distancias desde el corte de las rayas de ROTULADOR (Iván, 09/12/2026: BN1 sin raya). */
export function rayaRemate(rem, esPvc) {
  const a = aumentoRemate(rem, esPvc);
  if (rem.tipo === 'AL_CORTE' || a <= 1) return [];
  if (rem.tipo === 'ET_BN') return [2 * a, a + BOLSILLO_ET_BAJO_CM];
  return [2 * a];
}

export function etiquetaRemate(rem) {
  const n = (v) => Number(v).toLocaleString('es-ES');
  const bn = `B.N.(${n(rem.bastilla)})`;
  switch (rem.tipo) {
    case 'ET': return 'E.T. FALDÓN';
    case 'ET_BN': return `E.T. FALDÓN + ${bn}`;
    case 'BN': return bn;
    case 'BN_OLLAOS': return `${bn} + OLLAOS`;
    case 'BN_VELCRO': return `${bn} + VELCRO ${rem.velcro} ${rem.velcroCara}`;
    case 'BN_SOLAPA': return `${bn} + SOLAPA CON VELCRO`;
    case 'BN_TIRA': return `${bn} + TIRA DE OLLAOS`;
    default: return 'AL CORTE';
  }
}

function numero(v) {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/domain/faldonConfiguration.test.js`
Expected: PASS (8 tests).

- [ ] **Step 5: Commit**

```bash
git add src/domain/faldonConfiguration.js src/domain/faldonConfiguration.test.js
git commit -m "feat(faldones): ficha y remates por borde"
```

---

### Task 2: Geometría (cm)

**Files:**
- Create: `src/domain/faldonGeometria.js`
- Test: `src/domain/faldonGeometria.test.js`

**Interfaces:**
- Consumes: `normalizeFaldon`, `medidasTerminado`, `aumentoRemate`, `rayaRemate`, `bordesFaldon` (Task 1).
- Produces: `geometriaFaldon(raw, { esPvc }): GeometriaFaldon`, con todas las coordenadas en cm, origen en la esquina
  de abajo a la izquierda **del corte**, x a la derecha e y hacia arriba, y la pieza vista por la cara que se dibuja:

```js
{
  terminado: [[x,y], ...],          // polígono cerrado, antihorario, empezando abajo-izquierda
  corte: [[x,y], ...],              // mismo orden de vértices; cada lado desplazado su aumento en perpendicular
  caja: { ancho, alto },            // del corte
  rayas: [{ borde, distancia, x1, y1, x2, y2 }],   // ROTULADOR, a lo largo del terminado
  ventana: null | [[x,y] x4],       // hueco en la tela, cm
  cristal: null | { ancho, alto },  // ventana + 2 por lado
  puerta: null | [{ x1, y1, x2, y2 }, { ... }],    // dos rayas verticales
  aumentos: { [borde]: number }
}
```

Bordes del polígono terminado en orden: `abajo`, `derecha`, `arriba`, `izquierda`. En el lateral, el borde izquierdo es
`pared` si es MFI y `delante` si es MFD; el derecho, al revés. El terminado de un lateral MFI de ancho `A`, alturas
`hA` (pared) y `hD` (delante): `[[0,0],[A,0],[A,hD],[0,hA]]` antes de trasladar. El frontal: `[[0,0],[F,0],[F,hDer],[0,hIzq]]`
con **arriba horizontal**: si las alturas difieren, el bajo es el inclinado. Por eso el frontal se construye con el
borde de arriba en `y = max(hIzq, hDer)` y los dos de abajo en `max − hIzq` y `max − hDer`.

Las esquinas del corte se obtienen cruzando los lados desplazados (intersección de rectas).

- [ ] **Step 1: Write the failing test** (valores del frontal AR2602384 B, comprobados en su DXF: terminado 337 × 204,
  izquierda BN1 + velcro, derecha BN4, arriba E.T., abajo E.T. en bastilla, ventana 109 a 20/20/70)

```js
// src/domain/faldonGeometria.test.js
import { describe, expect, it } from 'vitest';
import { geometriaFaldon } from './faldonGeometria.js';

const r = (v) => Math.round(v * 10) / 10;
const caja = (pts) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))].map(r);

const AR2602384B = { tipo: 'FRONTAL', frente: 337, alturaIzq: 204, alturaDer: 204, ventana: { alto: 109 },
  remates: { izquierda: { tipo: 'BN_VELCRO', bastilla: 1 }, derecha: { tipo: 'BN', bastilla: 4 } } };

describe('geometriaFaldon', () => {
  it('frontal AR2602384 B: corte 342 × 214', () => {
    const g = geometriaFaldon(AR2602384B, { esPvc: false });
    expect(r(g.caja.ancho)).toBe(342);
    expect(r(g.caja.alto)).toBe(214);
    expect(caja(g.terminado)).toEqual([1, 4, 338, 208]);
  });

  it('rayas como el DXF real: arriba a 12, abajo a 8 y 20, derecha a 8, izquierda (BN1) sin raya', () => {
    const g = geometriaFaldon(AR2602384B, { esPvc: false });
    const por = (b) => g.rayas.filter((x) => x.borde === b).map((x) => x.distancia).sort((a, b) => a - b);
    expect(por('arriba')).toEqual([12]);
    expect(por('abajo')).toEqual([8, 20]);
    expect(por('derecha')).toEqual([8]);
    expect(por('izquierda')).toEqual([]);
    const arriba = g.rayas.find((x) => x.borde === 'arriba');
    expect([r(arriba.y1), r(Math.min(arriba.x1, arriba.x2)), r(Math.max(arriba.x1, arriba.x2))]).toEqual([202, 1, 338]); // a lo largo del terminado
    const derecha = g.rayas.find((x) => x.borde === 'derecha');
    expect([r(derecha.x1), r(Math.min(derecha.y1, derecha.y2)), r(Math.max(derecha.y1, derecha.y2))]).toEqual([334, 4, 208]);
  });

  it('ventana 297 × 109 a 20 de los lados y 70 del bajo; cristal 301 × 113', () => {
    const g = geometriaFaldon(AR2602384B, { esPvc: false });
    expect(caja(g.ventana)).toEqual([21, 74, 318, 183]);
    expect(g.cristal).toEqual({ ancho: 301, alto: 113 });
  });

  it('E.T. en PVC suma 6,5', () => {
    const g = geometriaFaldon({ ...AR2602384B, ventana: null }, { esPvc: true });
    expect(r(g.caja.alto)).toBe(214.5);
  });

  it('lateral MFI: pared a la izquierda, arriba inclinado y aumento perpendicular', () => {
    const g = geometriaFaldon({ tipo: 'LATERAL', mano: 'MFI', medidaDesdePared: 260, alturaAtras: 385, alturaDelante: 257 }, { esPvc: false });
    expect(caja(g.terminado)).toEqual([4, 4, 264, 389]);
    expect(r(g.caja.ancho)).toBe(268);
    // borde de arriba inclinado: la esquina de arriba-izquierda sube 6 / cos(θ), θ = atan(128 / 260)
    const theta = Math.atan2(385 - 257, 260);
    expect(r(g.caja.alto)).toBe(r(4 + 385 + 6 / Math.cos(theta) + 4 * Math.tan(theta)));
  });

  it('lateral MFD: la pared queda a la derecha', () => {
    const g = geometriaFaldon({ tipo: 'LATERAL', mano: 'MFD', medidaDesdePared: 260, alturaAtras: 385, alturaDelante: 257 }, { esPvc: false });
    const t = g.terminado;
    expect(r(Math.max(...t.filter((p) => p[0] > 200).map((p) => p[1])))).toBe(389);
  });

  it('frontal con alturas distintas: arriba horizontal, bajo inclinado', () => {
    const g = geometriaFaldon({ tipo: 'FRONTAL', frente: 282, alturaIzq: 208, alturaDer: 212 }, { esPvc: false });
    const ys = g.terminado.map((p) => r(p[1]));
    expect(new Set(ys.filter((y) => y > 100)).size).toBe(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/domain/faldonGeometria.test.js`
Expected: FAIL, «Failed to resolve import "./faldonGeometria.js"».

- [ ] **Step 3: Write minimal implementation**

```js
// src/domain/faldonGeometria.js
import { normalizeFaldon, medidasTerminado, aumentoRemate, rayaRemate } from './faldonConfiguration.js';

// Lados del polígono terminado en orden antihorario desde abajo-izquierda: abajo, derecha, arriba, izquierda.
const LADOS = ['abajo', 'derecha', 'arriba', 'izquierda'];

/** Qué borde de la ficha es cada lado del dibujo. */
function bordeDeLado(f, lado) {
  if (f.tipo === 'FRONTAL' || lado === 'abajo' || lado === 'arriba') return lado;
  const paredIzq = f.mano !== 'MFD';
  return (lado === 'izquierda') === paredIzq ? 'pared' : 'delante';
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const norm = (v) => { const n = Math.hypot(v[0], v[1]); return [v[0] / n, v[1] / n]; };
// Normal exterior de un lado recorrido en sentido antihorario.
const exterior = (a, b) => { const d = norm(sub(b, a)); return [d[1], -d[0]]; };
const desplazar = ([a, b], d) => { const n = exterior(a, b); return [[a[0] + n[0] * d, a[1] + n[1] * d], [b[0] + n[0] * d, b[1] + n[1] * d]]; };
function cruce([a, b], [c, d]) {
  const r = sub(b, a), s = sub(d, c), den = r[0] * s[1] - r[1] * s[0];
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  return [a[0] + t * r[0], a[1] + t * r[1]];
}

export function geometriaFaldon(raw, { esPvc }) {
  const f = normalizeFaldon(raw), m = medidasTerminado(f);
  const tope = Math.max(m.izq, m.der);
  // Lateral: abajo horizontal, arriba inclinado. Frontal: arriba horizontal (perfil de carga), abajo inclinado.
  const base = f.tipo === 'LATERAL'
    ? [[0, 0], [m.ancho, 0], [m.ancho, m.der], [0, m.izq]]
    : [[0, tope - m.izq], [m.ancho, tope - m.der], [m.ancho, tope], [0, tope]];
  const aumentos = Object.fromEntries(LADOS.map((l) => [l, aumentoRemate(f.remates[bordeDeLado(f, l)], esPvc)]));
  const lados = LADOS.map((l, i) => [base[i], base[(i + 1) % 4]]);
  const corteSinMover = LADOS.map((_, i) => cruce(desplazar(lados[(i + 3) % 4], aumentos[LADOS[(i + 3) % 4]]), desplazar(lados[i], aumentos[LADOS[i]])));
  const x0 = Math.min(...corteSinMover.map((p) => p[0])), y0 = Math.min(...corteSinMover.map((p) => p[1]));
  const mover = (p) => [p[0] - x0, p[1] - y0];
  const terminado = base.map(mover), corte = corteSinMover.map(mover);
  const rayas = [];
  LADOS.forEach((l, i) => {
    const borde = bordeDeLado(f, l);
    for (const desdeCorte of rayaRemate(f.remates[borde], esPvc)) {
      // Raya paralela al lado terminado, hacia dentro, a (desdeCorte − aumento) del terminado; de esquina a esquina del terminado.
      const [a, b] = desplazar([terminado[i], terminado[(i + 1) % 4]], -(desdeCorte - aumentos[l]));
      const previo = [terminado[(i + 3) % 4], terminado[i]], siguiente = [terminado[(i + 1) % 4], terminado[(i + 2) % 4]];
      const p1 = cruce([a, b], previo), p2 = cruce([a, b], siguiente);
      rayas.push({ borde: l, distancia: desdeCorte, x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] });
    }
  });
  let ventana = null, cristal = null;
  if (f.ventana) {
    const v = f.ventana, xa = terminado[0][0] + v.izquierda, xb = terminado[1][0] - v.derecha;
    const ya = Math.max(terminado[0][1], terminado[1][1]) + v.abajo, yb = ya + v.alto;
    ventana = [[xa, ya], [xb, ya], [xb, yb], [xa, yb]];
    cristal = { ancho: xb - xa + 4, alto: v.alto + 4 };
  }
  let puerta = null;
  if (f.puerta) {
    const xa = terminado[0][0] + f.puerta.desdeIzquierda, xb = xa + f.puerta.ancho, ya = Math.max(terminado[0][1], terminado[1][1]);
    puerta = [{ x1: xa, y1: ya, x2: xa, y2: ya + f.puerta.alto }, { x1: xb, y1: ya, x2: xb, y2: ya + f.puerta.alto }];
  }
  const xs = corte.map((p) => p[0]), ys = corte.map((p) => p[1]);
  return { terminado, corte, caja: { ancho: Math.max(...xs), alto: Math.max(...ys) }, rayas, ventana, cristal, puerta, aumentos };
}
```

> Nota de rótulo: en los tests, `rayas[].borde` lleva el nombre del **lado del dibujo** (`izquierda`/`derecha`) también en el
> lateral. El plano rotula con el borde de la ficha (`pared`/`delante`) usando `bordeDeLado`; si hace falta fuera,
> expórtalo.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/domain/faldonGeometria.test.js`
Expected: PASS (7 tests). Si falla el lateral por el redondeo de la caja, revisa la fórmula del test con el dibujo, no
cambies la regla de aumentos.

- [ ] **Step 5: Commit**

```bash
git add src/domain/faldonGeometria.js src/domain/faldonGeometria.test.js
git commit -m "feat(faldones): contorno de corte y rayas por borde"
```

---

### Task 3: Reserva y registro del modelo

**Files:**
- Create: `src/domain/faldonRules.js`, `src/domain/faldonRules.test.js`
- Modify: `src/domain/catalog.js:22-25` (añadir dos entradas como `EMBUDO`), `src/domain/rules.js:56-59` (registrar
  `calculateFaldon` para los dos códigos), `src/domain/awningCompleteness.js:129-131` (como el bloque de `EMBUDO`,
  con `faldonIssues(awning.faldon)`), `src/domain/validation.js:204` (`...(model.startsWith('FALDON') ? { faldon:
  normalizeFaldon(awning?.faldon) } : {})`), `src/client/types.ts` (tipo `FaldonConfiguration` con la forma de Task 1
  y `faldon?: FaldonConfiguration` en `Awning`).

**Interfaces:**
- Consumes: `geometriaFaldon` (Task 2), `normalizeFaldon`, `faldonIssues`, `medidasTerminado` (Task 1),
  `resolveFabric` (`fabricCatalog.js`), `telaConCorte` (`corteReadiness.js`), `roundFabricMeters`.
- Produces: `calculateFaldon({ order, awning })` con la misma forma de retorno que `calculateEmbudo`
  (`src/domain/embudoRules.js`), con `materials` = líneas `{ code, quantity, description }` y
  `calculation.fabricWidth/fabricDrop` = caja de corte en cm, `fabricMl`/`reservedFabricMl` = ML de tela.
  `CRISTAL_FALDON = { code: 'CRISTATP140650', ancho: 140 }`.

- [ ] **Step 1: Write the failing test**

```js
// src/domain/faldonRules.test.js
import { describe, expect, it } from 'vitest';
import { calculateFaldon, mlTelaFaldon, mlCristalFaldon } from './faldonRules.js';

describe('reserva de faldones', () => {
  it('paños verticales: AR2602384 A, 250,6 × 327,1 en acrílico de 120 → 3 paños × 3,271 = 9,81 → 10 (RPS 10)', () => {
    expect(mlTelaFaldon({ ancho: 250.6, alto: 327.1 }, 120)).toBe(10);
  });
  it('frontal AR2602384 B, 342 × 214 → 3 × 2,14 = 6,42 → 6,5', () => {
    expect(mlTelaFaldon({ ancho: 342, alto: 214 }, 120)).toBe(6.5);
  });
  it('PVC de 300 que cabe en un paño', () => {
    expect(mlTelaFaldon({ ancho: 268, alto: 400 }, 300)).toBe(4);
  });
  it('cristal: la ventana a lo ancho del rollo de 140 si cabe', () => {
    expect(mlCristalFaldon({ ancho: 301, alto: 113 })).toBe(3.5); // 3,01 → 3,5
  });
  it('calculateFaldon avisa si falta una medida', () => {
    const r = calculateFaldon({ order: { sameFabric: false }, awning: { id: 'a', of: '0000001', model: 'FALDON LATERAL', faldon: { tipo: 'LATERAL' } } });
    expect(r.diagnostics.some((d) => d.level === 'error')).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/domain/faldonRules.test.js`
Expected: FAIL, «Failed to resolve import "./faldonRules.js"».

- [ ] **Step 3: Write minimal implementation**

```js
// src/domain/faldonRules.js
import { resolveFabric } from './fabricCatalog.js';
import { telaConCorte } from './corteReadiness.js';
import { roundFabricMeters } from './reservationFabrics.js';
import { normalizeFaldon, faldonIssues } from './faldonConfiguration.js';
import { geometriaFaldon } from './faldonGeometria.js';

export { normalizeFaldon, faldonIssues } from './faldonConfiguration.js';
export const CRISTAL_FALDON = Object.freeze({ code: 'CRISTATP140650', ancho: 140, description: 'CRISTAL 650 MICRAS 140' });
const EMPATE_CM = 2;

/** Iván, 09/12/2026: el taller empata en vertical; la oficina no parte la pieza. */
export function mlTelaFaldon(caja, anchoRolloCm) {
  const panos = Math.ceil(caja.ancho / (anchoRolloCm - EMPATE_CM) - 1e-9);
  return roundFabricMeters(panos * caja.alto / 100);
}

export function mlCristalFaldon(cristal) {
  const largo = cristal.alto <= CRISTAL_FALDON.ancho ? cristal.ancho : cristal.alto;
  return roundFabricMeters(largo / 100);
}

export function calculateFaldon({ order, awning }) {
  const f = normalizeFaldon(awning.faldon), fabric = resolveFabric(order.sameFabric !== false ? order.fabric : awning.fabric);
  const diagnostics = [], error = (message) => diagnostics.push({ level: 'error', awningId: awning.id, message });
  if (!fabric) error('El faldón necesita una tela del catálogo.');
  const issues = faldonIssues(f);
  if (issues.length) error(`FALDÓN incompleto en OF ${awning.of}: indica ${issues.map((i) => i.label).join(', ')}.`);
  const materials = [];
  let g = null, ml = 0;
  if (!issues.length && fabric) {
    g = geometriaFaldon(f, { esPvc: telaConCorte(fabric) });
    const uds = Number(awning.units) || 1;
    ml = mlTelaFaldon(g.caja, fabric.width) * uds;
    materials.push({ code: fabric.code, quantity: ml, description: fabric.description });
    if (g.cristal) materials.push({ code: CRISTAL_FALDON.code, quantity: mlCristalFaldon(g.cristal) * uds, description: CRISTAL_FALDON.description });
  }
  const ancho = g?.caja.ancho ?? 0, alto = g?.caja.alto ?? 0;
  return { of: awning.of, description: `FALDÓN ${f.tipo}${f.mano ? ` ${f.mano}` : ''}`, materials, despiece: null, diagnostics,
    calculation: { model: awning.model, valid: diagnostics.length === 0, minimumLine: 0,
      width: ancho, projection: alto, fabricWidth: ancho, fabricDrop: alto, fabricRollWidth: fabric?.width || 0,
      fabricCode: fabric?.code || '', fabricDescription: fabric?.description || '', fabricMl: ml, totalFabricMl: ml,
      mainFabricMl: ml, fabricPanels: 1, mainFabricPanels: 1, valanceFabricCode: '', valanceFabricDescription: '',
      valanceFabricWidth: 0, valanceFabricMl: 0, valanceFabricPanels: 0, valanceDrop: 0, structureLength: 0, stockLength: 0,
      reservedFabricMl: ml, totalReservedFabricMl: ml } };
}
```

Velcro y ollaos: añadir aquí sus líneas cuando la Task 7 confirme los códigos RPS del velcro (bravo/suave 3 y 5) y del
ollao (`OLLAOLPN14`) con `GET /api/rps/...` de la web. **Si no se pueden confirmar, no se reservan** y se dice en el
informe: un código inventado es peor que una línea de menos.

Registro: en `catalog.js` añadir
`{ code: 'FALDON LATERAL', family: '', subtype: '', ruleSheet: 'FALDON', supportsMultipleArms: false }` y lo mismo
con `'FALDON FRONTAL'`. En `rules.js`, `['FALDON LATERAL', calculateFaldon], ['FALDON FRONTAL', calculateFaldon]`. Al
crear la pieza, el `tipo` de `awning.faldon` sale del modelo (`FALDON FRONTAL` → `FRONTAL`): hazlo en
`normalizeFaldon` del cliente (Task 6) y en `validation.js` con `{ ...awning.faldon, tipo: model.endsWith('FRONTAL') ?
'FRONTAL' : 'LATERAL' }`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/domain/faldonRules.test.js src/domain/catalog.test.js src/domain/awningCompleteness.test.js`
Expected: PASS. Si `catalog.test.js` cuenta modelos, actualiza la cifra.

- [ ] **Step 5: Commit**

```bash
git add src/domain/faldonRules.js src/domain/faldonRules.test.js src/domain/catalog.js src/domain/rules.js src/domain/awningCompleteness.js src/domain/validation.js src/client/types.ts
git commit -m "feat(faldones): reserva por paños verticales y registro del modelo"
```

---

### Task 4: DXF de máquina

**Files:**
- Create: `src/domain/corteLona/faldon.js`, `src/domain/corteLona/faldon.test.js`
- Modify: `src/domain/corteReadiness.js` (añadir los dos modelos a `modelosConCorte`; `telaConCorte` no cambia, el
  faldón acepta además acrílico en su rama), `src/domain/corteLona/index.js:57-105` (rama de faldones),
  `src/domain/corteLona/despiece.js:49` (entrada como `EMBUDO`).

**Interfaces:**
- Consumes: `geometriaFaldon` (Task 2), `escribirDxf2004` y `CAPAS_BOT` (`dxfCorte.js`), `CRISTAL_FALDON` (Task 3).
- Produces: `piezasFaldon({ faldon, letra, esPvc }) → Array<{ nombre, largo, alto, marcas: [], sinReves: true,
  geometria: { lineas, arcos: [], textos } }>` en mm, con la misma forma que `piezasEmbudo` (`embudo.js:22-95`), y
  `dibujoFaldones(toldos) → { lineas, textos }` con las piezas una al lado de otra separadas 500 mm.

Reglas (spec, tabla «DXF de máquina»):
- Contorno de corte: capa `ROTULADOR` si acrílico, `DISCO1` si PVC o Soltis.
- Rayas de `geometria.rayas`: `ROTULADOR`. Hueco de ventana: `ROTULADOR`. Rayas de puerta: `ROTULADOR`.
- Cristal: pieza aparte `«{letra} CRISTAL»` rectángulo `DISCO1` de `cristal.ancho × cristal.alto`.
- Textos en capa `texto`: letra y material, como el DXF real («B», «AC. NEGRO», «TRANSPARENTE 650 MI»).

**Integración en `generarCorteLona`:** antes de `telaConCorte`, si `toldo.model.startsWith('FALDON')`, no se agrupa
con los demás. Se reúne en `faldones` (con su tela). Al final se añade un corte por material con
`{ codigoTela, material, anchoRollo, colocadas: [], largo, dibujo, dxf: escribirDxf2004(dibujo), codificacion:
'latin1', soloMarcado: true }` y otro para el cristal si lo hay. **No pasan por `opcionesSolapas`, `colocar`, sacos
ni `estirarAlBorde`.** Mira cómo el resto de la función monta `cortes.conSacos` y `plano` y respeta esa forma para
que el panel Corte, «Generar archivos» y el CMT funcionen sin tocarlos.

- [ ] **Step 1: Write the failing test**

```js
// src/domain/corteLona/faldon.test.js
import { describe, expect, it } from 'vitest';
import { piezasFaldon } from './faldon.js';

const AR2602384B = { tipo: 'FRONTAL', frente: 337, alturaIzq: 204, alturaDer: 204, ventana: { alto: 109 },
  remates: { izquierda: { tipo: 'BN_VELCRO', bastilla: 1 }, derecha: { tipo: 'BN', bastilla: 4 } } };
const por = (lineas, capa) => lineas.filter((l) => l.capa === capa);

describe('piezasFaldon', () => {
  it('acrílico: contorno 3420 × 2140 mm en ROTULADOR y ningún DISCO1 en la tela', () => {
    const [tela] = piezasFaldon({ faldon: AR2602384B, letra: 'B', esPvc: false });
    expect([Math.round(tela.largo), Math.round(tela.alto)]).toEqual([3420, 2140]);
    expect(por(tela.geometria.lineas, 'DISCO1')).toHaveLength(0);
    expect(por(tela.geometria.lineas, 'ROTULADOR').length).toBe(4 + 4 + 4); // contorno + 4 rayas (12, 8, 20, 8) + hueco
  });
  it('PVC: contorno en DISCO1, rayas en ROTULADOR', () => {
    const [tela] = piezasFaldon({ faldon: { ...AR2602384B, ventana: null }, letra: 'B', esPvc: true });
    expect(por(tela.geometria.lineas, 'DISCO1')).toHaveLength(4);
    expect(por(tela.geometria.lineas, 'ROTULADOR')).toHaveLength(4);
  });
  it('cristal aparte, 3010 × 1130 mm en DISCO1', () => {
    const piezas = piezasFaldon({ faldon: AR2602384B, letra: 'B', esPvc: false });
    const cristal = piezas.find((p) => p.nombre === 'B CRISTAL');
    expect([Math.round(cristal.largo), Math.round(cristal.alto)]).toEqual([3010, 1130]);
    expect(por(cristal.geometria.lineas, 'DISCO1')).toHaveLength(4);
  });
});
```

Añade también en `src/domain/corteLona/index.test.js` un caso que llame a `generarCorteLona` con un pedido de un
frontal en acrílico (copia el pedido mínimo que ya usan sus tests de `EMBUDO` y cambia modelo y `faldon`). Debe
comprobar que no hay aviso «solo se corta en la máquina la lona de PVC o Soltis» y que el DXF contiene `ROTULADOR`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/domain/corteLona/faldon.test.js`
Expected: FAIL, «Failed to resolve import "./faldon.js"».

- [ ] **Step 3: Implement** `piezasFaldon` convirtiendo `geometriaFaldon` a mm (`× 10`) y a líneas
  `{ capa, x1, y1, x2, y2 }` según las reglas de arriba. Después, la rama de `index.js` y `despiece.js`. Usa
  `pieza()` de `embudo.js` como modelo para normalizar al origen y poner los textos (expórtala si la reutilizas).

- [ ] **Step 4: Run tests**

Run: `pnpm exec vitest run src/domain/corteLona/faldon.test.js src/domain/corteLona/index.test.js src/domain/corteLona/dxf.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/corteLona/faldon.js src/domain/corteLona/faldon.test.js src/domain/corteLona/index.js src/domain/corteLona/index.test.js src/domain/corteLona/despiece.js src/domain/corteReadiness.js
git commit -m "feat(faldones): DXF de máquina marcado en rotulador (PVC y cristal con disco)"
```

---

### Task 5: Plano por pieza

**Files:**
- Modify: `src/domain/corteLona/plano.js` (rama `if (t.faldon)` junto a la de `t.embudo` en la línea 90, y función
  `alzadoFaldon(t, x, { linea, P, texto, cota })` junto a `alzadoEmbudo`, línea 509; en la 354 el tipo de hoja
  `'FALDÓN'`), `src/domain/corteLona/index.js` (pasar `faldon` en el objeto `t`, como `embudo` en la línea 91).
- Test: `src/domain/corteLona/planoFaldon.test.js`

**Interfaces:**
- Consumes: `geometriaFaldon` (Task 2), `etiquetaRemate` y `normalizeFaldon` (Task 1).
- Produces: en el plano de cada faldón:
  - terminado en capa `referencias` (discontinua, como las bastillas de toldos) y corte en `corte`;
  - cotas (`cota(...)`) de ancho y alturas del terminado y de la caja de corte;
  - rótulo de cada borde con `etiquetaRemate`;
  - ventana acotada a 20/20/70 o a los márgenes elegidos;
  - textos `FALDÓN {letra} · {MFI|MFD|FRONTAL}`, `DERECHO`/`REVÉS` y la tela;
  - cristal aparte, rotulado `TRANSPARENTE 650 MI`.

  Cada faldón en su presentación: igual que el embudo, no se agrupa con otros en la misma hoja (línea 45).

- [ ] **Step 1: Write the failing test**

```js
// src/domain/corteLona/planoFaldon.test.js
import { describe, expect, it } from 'vitest';
import { generarCorteLona } from './index.js';
import { pedidoFaldon } from './fixtures/pedidoFaldon.js';

describe('plano de faldones', () => {
  it('rótulos y cotas del frontal AR2602384 B', () => {
    const r = generarCorteLona(pedidoFaldon(), { ofStockSacos: '0230811' });
    const dxf = r.plano.map((p) => p.dxf).join('\n');
    for (const rotulo of ['E.T. FALDÓN', 'B.N.(4)', 'B.N.(1) + VELCRO SUAVE REVÉS', 'E.T. FALDÓN + B.N.(4)', 'FALDÓN B · FRONTAL']) {
      expect(dxf).toContain(rotulo);
    }
    // Cotas: las de la oficina son DIMENSION con su medida; comprobar 337, 204, 342 y 214 en el texto o en la medida.
    for (const medida of ['337', '204', '342', '214']) expect(dxf).toContain(medida);
  });
});
```

Crea `src/domain/corteLona/fixtures/pedidoFaldon.js`, que exporta `pedidoFaldon()`: un pedido con un toldo
`{ id: 'b', letter: 'B', of: '0228555', model: 'FALDON FRONTAL', units: 1, faldon: AR2602384B, fabric: <acrílico negro
de 120 del catálogo: busca su código en fabricCatalog, p. ej. ACRILI2170P120> }`. Copia la estructura del pedido
mínimo de los tests del embudo.

- [ ] **Step 2: Run it, verify it fails**

Run: `pnpm exec vitest run src/domain/corteLona/planoFaldon.test.js`. Expected: FAIL, sin rótulos de faldón.

- [ ] **Step 3: Implement** `alzadoFaldon`, dibujando `geometriaFaldon` en cm con las mismas funciones que
  `alzadoEmbudo`. Devuelve el ancho ocupado, como `alzadoEmbudo`.

- [ ] **Step 4: Run tests**

Run: `pnpm exec vitest run src/domain/corteLona/planoFaldon.test.js src/domain/corteLona/planoOpciones.test.js src/domain/corteLona/vista.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/corteLona/plano.js src/domain/corteLona/index.js src/domain/corteLona/planoFaldon.test.js src/domain/corteLona/fixtures/pedidoFaldon.js
git commit -m "feat(faldones): plano por pieza con remates y cotas"
```

---

### Task 6: Ficha en la web

**Files:**
- Create: `src/client/components/FaldonConfigurationFields.tsx`,
  `src/client/components/FaldonConfigurationFields.test.tsx`
- Modify: `src/client/components/AwningColumn.tsx` (mostrar la ficha cuando `awning.model.startsWith('FALDON')`, como
  `EmbudoConfigurationFields`; los faldones son «trabajo de solo tela» en la línea 158) y
  `src/client/components/controlLabels.ts` (etiquetas `faldon_*` de `faldonIssues`).

**Interfaces:**
- Consumes: `FaldonConfiguration` (`types.ts`, Task 3), `normalizeFaldon`/`faldonIssues` (Task 1).
- Produces: `<FaldonConfigurationFields awning value onChange onCopiarOtraMano? isMissing />`.

Campos, en el orden de la hoja «FALDON TOLDO FACHADA»:

| Bloque | Campos |
|---|---|
| Lateral | Mano (MFI / MFD); Medida desde pared; Altura atrás; Altura delante; Saliente (se descuenta); Diagonal (apunte) |
| Frontal | Frente; Altura izquierda; Altura derecha |
| Ventana | Casilla «Con ventana»; Alto; Margen izquierda / derecha / abajo (20/20/70) |
| Puerta (frontal) | Casilla «Con puerta»; Ancho; Desde la izquierda; Alto |
| Remates | Por borde, selector con las casillas de la hoja: «Entrada faldón», «Ojal en bastilla», «Velcro», «Tira de llaos», «Solapa», «Tira con oreja», «Bastilla», «Al corte». Con velcro: Bravo/Suave y Derecho/Revés. Con bastilla: cm |
| Cara | Derecho / Revés |

Mapa casilla → tipo: Entrada faldón → `ET` (abajo en el frontal → `ET_BN`); Ojal en bastilla → `BN_OLLAOS`;
Velcro → `BN_VELCRO`; Tira de llaos → `BN_TIRA`; Solapa → `BN_SOLAPA`; Tira con oreja → `BN_TIRA`; Bastilla →
`BN`; Al corte → `AL_CORTE`.

Botón «Copiar a la otra mano» en el lateral: crea una pieza nueva con la misma ficha y la mano contraria. Usa la
función que ya duplica toldos en `AwningColumn`/`useDraft.ts` (búscala con `grep -n "duplic" src/client`).

- [ ] **Step 1: Write the failing test** (patrón de `Embudos.test.tsx`)

```tsx
// src/client/components/FaldonConfigurationFields.test.tsx
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FaldonConfigurationFields } from './FaldonConfigurationFields';

describe('FaldonConfigurationFields', () => {
  it('lateral: pide las medidas de la hoja y cambia la mano', () => {
    const onChange = vi.fn();
    render(<FaldonConfigurationFields value={{ tipo: 'LATERAL' }} onChange={onChange} isMissing={() => false} />);
    expect(screen.getByLabelText('Medida desde pared (cm)')).toBeTruthy();
    expect(screen.getByLabelText('Altura atrás (cm)')).toBeTruthy();
    expect(screen.getByLabelText('Altura delante (cm)')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'MFD' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ mano: 'MFD' }));
  });
  it('frontal: ventana con márgenes 20/20/70 al marcarla', () => {
    const onChange = vi.fn();
    render(<FaldonConfigurationFields value={{ tipo: 'FRONTAL' }} onChange={onChange} isMissing={() => false} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Con ventana' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ ventana: expect.objectContaining({ izquierda: 20, derecha: 20, abajo: 70 }) }));
  });
  it('remate de un borde con velcro pide tipo y cara', () => {
    const onChange = vi.fn();
    render(<FaldonConfigurationFields value={{ tipo: 'FRONTAL' }} onChange={onChange} isMissing={() => false} />);
    fireEvent.change(screen.getByLabelText('Remate izquierda'), { target: { value: 'BN_VELCRO' } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ remates: expect.objectContaining({ izquierda: expect.objectContaining({ tipo: 'BN_VELCRO' }) }) }));
  });
});
```

- [ ] **Step 2: Run it, verify it fails**

Run: `pnpm exec vitest run src/client/components/FaldonConfigurationFields.test.tsx`. Expected: FAIL, falta el componente.

- [ ] **Step 3: Implement** con los mismos controles que `EmbudoConfigurationFields.tsx` (`NumberField`, selectores
  y radios). Estilo como el resto de la ficha, y sin píldoras para acciones secundarias.

- [ ] **Step 4: Run tests and typecheck**

Run: `pnpm exec vitest run src/client/components/FaldonConfigurationFields.test.tsx src/client/components/AwningColumn.reading.test.ts && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Capturas** con la instancia aislada (skill `running-toldos-testar`), en claro y oscuro, a 1280×720 y
  1600×1000, en `tmp/ui-audit/faldones/`: ficha lateral, ficha frontal con ventana y puerta, panel Corte. Cierra el
  servidor al terminar.

- [ ] **Step 6: Commit**

```bash
git add src/client/components/FaldonConfigurationFields.tsx src/client/components/FaldonConfigurationFields.test.tsx src/client/components/AwningColumn.tsx src/client/components/controlLabels.ts
git commit -m "feat(faldones): ficha como la hoja de pedido"
```

---

### Task 7: Comparar con pedidos fabricados

**Files:**
- Create: `scripts/estudio-faldones/comparar-dxf.mjs`, `scripts/estudio-faldones/casos.json`
- Output: `docs/modelos/faldones-validacion-2026-12.md`

**Interfaces:**
- Consumes: `piezasFaldon` (Task 4), `geometriaFaldon` (Task 2). DXF reales ya extraídos en
  `C:\Users\ivan.sanchez\.paseo\worktrees\3e7ff324\auditoria-faldones\tmp\auditoria-faldones\corte-extraido\`
  (`0133-AR2602384.json`, `0143-AR2603365.json`, `0144-AR2603626_faldon.json`, `0108-AR2601308.json`) con
  `geometria[]` (`tipo`, `capa`, `puntos` en mm, `layout`).
- Produces: tabla por pedido, pieza y capa: líneas de la web, líneas reales, coincidentes (±1 mm en extremos tras
  alinear la caja de corte) y lista de las que faltan o sobran.

`casos.json` con las fichas de los pedidos. Sacar los remates de `docs/modelos/faldones-auditoria-2026-12.json`
(`bordes[]` por pedido) y de los PDF de confección; las medidas de la hoja escaneada:
- AR2602384 B: frontal 337, 204/204, ventana 109, izquierda `BN_VELCRO`.
- AR2603365 A: lateral MFD, desde pared 377, saliente 4, 373 / 214, ventana 140, pared «tubo + fleje».
- AR2603365 B1 / B2: frontales 420 (211/208) con puerta de 90, y 282 (208/212).
- AR2603626: dos laterales de PVC (260 / 385 / 257 y 259 / 374 / 252).
- AR2603868: lateral Soltis 240 / 300 / 200.

- [ ] **Step 1:** Escribir `comparar-dxf.mjs`: lee `casos.json`, genera `piezasFaldon`, alinea cada pieza con la del
  DXF real por la caja de su capa de contorno y empareja líneas por capa.
- [ ] **Step 2:** Ejecutar `node scripts/estudio-faldones/comparar-dxf.mjs > docs/modelos/faldones-validacion-2026-12.md`.
- [ ] **Step 3:** Para **cada diferencia**, decir en el informe si es un fallo de la web, un caso que la ficha no
  cubre (recorte de la esquina en el encuentro con el tubo, fleje, solapa…) o un error del plano de la oficina.
  **No cambiar reglas para cuadrar un caso:** el coordinador decide con Iván.
- [ ] **Step 4:** Comparar también la caja de corte con la del plano de la oficina (auditoría `piezas[].corteCm`) y
  la reserva con la prevista en RPS (sección 6 de la auditoría).
- [ ] **Step 5: Commit**

```bash
git add scripts/estudio-faldones docs/modelos/faldones-validacion-2026-12.md
git commit -m "docs(faldones): validación contra pedidos fabricados"
```

---

### Task 8: Cierre

- [ ] `pnpm test:cambios && pnpm typecheck && pnpm lint:cache` en verde.
- [ ] `git status` limpio salvo `tmp/`. Ningún servidor abierto.
- [ ] Informe al coordinador: commits, pruebas ejecutadas con su resultado, diferencias de la Task 7 y lo que quedó
  sin hacer, con su motivo.

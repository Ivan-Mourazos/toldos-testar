# Cortina con riel y sin riel · plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dos modelos nuevos en Puertas (`CORTINARIEL`, `CORTINASINRIEL`) que, desde la línea de RPS o a mano, sacan ficha en cm, plano, corte DXF/CMT y reserva de una lona cortina con bordes editables.

**Architecture:** La lógica vive en `src/puertas/cortina.ts` (medidas, ollaos, ruedas, piezas y rótulos) y se engancha en los puntos donde Puertas ya despacha por modelo (`calcular.ts`, `rps.ts`, `planoTaller.ts`, `PuertasView.tsx`), igual que Saco y System Dock. El corte usa el optimizador común (`colocar` en `corte.ts`) sin cambios: las piezas grandes van con `sinGiro`. El plano se dibuja en `src/puertas/planoCortina.ts` y la ficha en `src/client/puertas/Cortina.tsx`.

**Tech Stack:** TypeScript, React 19, vitest, Express 5. pnpm. Node ≥ 22.18.

**Diseño:** [docs/superpowers/specs/2026-12-04-cortina-riel-design.md](../specs/2026-12-04-cortina-riel-design.md) · Estudio: [docs/modelos/cortina-riel.md](../../modelos/cortina-riel.md)

## Global Constraints

- Normas de `AGENTS.md`: nunca arrancar la web con el `.env` real (solo `start-isolated.sh`), RPS solo `SELECT`, no tocar el 192.168.0.90, nada fuera de `tmp/` en pruebas, añadir ficheros por ruta, sin `git add -A`/`stash`/`reset`, mantener finales de línea, commits en castellano que expliquen el porqué.
- Pruebas por niveles: tras cada cambio `pnpm exec vitest run <ruta.test>`; antes de commit `pnpm test:cambios && pnpm typecheck && pnpm lint:cache`; nunca `pnpm test` sin filtro.
- Medidas internas en cm (como `Puerta.frente`/`alto`). **La ficha de cortinas enseña cm** (Iván, 04/12/2026), con coma decimal (`toLocaleString('es-ES')`). No usar `NumeroPuerta` (convierte a mm) en la ficha de cortinas.
- Textos de interfaz y comentarios en castellano llano. Errores que dicen qué falta y cómo seguir.
- Solo escritorio (1280×720 a 1920). Diseño con las piezas de `src/client/coordina/` y las clases que ya usan Saco/Abrigo (`puerta-config`, `puerta-campos`, `puerta-ayuda`…). Tabla para los bordes, no tarjetas.
- No tocar la paridad de remolques.
- Reglas (no inventar otras): bastilla normal 4,5 con riel y 5 sin riel; doble 9; al corte 0; especial 10. Borde con ollaos → doble 9. Atornillado → especial 10. Unión → solo +5 de solape si la medida es del hueco. Descuentos: Saheco directo 3 (por defecto), Saheco con tubo o ruedas dobles 7, Torres 10, ganchos 4, sin descuento 0. Ollaos N14 LP a 2,5 del borde, paso 50, el primero y el último a 2,5 de los extremos del tramo, repartidos por igual. Ruedas: con un lateral atornillado, punta a 15 y el resto repartidas desde el lado atornillado; sin lateral fijo, 10 y 15 en los extremos (15 en el lado de unión) y el resto repartidas. Empate 2 cm, paño entero abajo y tira arriba. La lona se dibuja vista por el derecho.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `src/puertas/tipos.ts` (modificar) | `ModeloPuerta` con los dos modelos; tipos de la configuración; `Puerta.cortina?` |
| `src/puertas/cortina.ts` (crear) | Reglas, medidas, ollaos, ruedas, rótulos, notas, `calcularCortina`, espejo |
| `src/puertas/nuevaCortina.ts` (crear) | `nuevaCortina(conRiel)` (aparte para no crear un ciclo con `calcular.ts`) |
| `src/puertas/cortinaRps.ts` (crear) | Línea de RPS → cortinas |
| `src/puertas/planoCortina.ts` (crear) | Dibujo del plano de una lona |
| `src/puertas/__fixtures__/cortinas.ts` (crear) | 05591 A/B y 05863 A/B |
| `src/puertas/calcular.ts`, `rps.ts`, `planoTaller.ts`, `planoEnrollable.ts`, `flujo/pedido.ts` (modificar) | Enganches por modelo |
| `src/client/puertas/Cortina.tsx` (crear) | Ficha y vista de la cortina |
| `src/client/puertas/PuertasView.tsx`, `AlzadoPuerta.tsx`, `PedidoPuertasDetalle.tsx` (modificar) | Enganches de pantalla |

---

### Task 1: Modelo, configuración y medidas

**Files:**
- Modify: `src/puertas/tipos.ts` (línea 3 y la interfaz `Puerta`)
- Modify: `src/puertas/calcular.ts:21` (`MODELOS_PUERTAS`)
- Create: `src/puertas/cortina.ts`
- Create: `src/puertas/nuevaCortina.ts`
- Create: `src/puertas/__fixtures__/cortinas.ts`
- Test: `src/puertas/cortina.test.ts`

**Interfaces:**
- Produces: tipos `LadoCortina`, `TipoBastilla`, `FijacionBorde`, `BordeCortina`, `MontajeCortina`, `ConfiguracionCortina` (en `tipos.ts`); `REGLAS_CORTINA`, `esCortina(p)`, `medidaBastilla(tipo, conRiel)`, `nuevaConfiguracionCortina(conRiel)`, `medidasCortina(p) → { ancho, caida, anchoCorte, altoCorte }`, `cambiarBastilla(borde, tipo, conRiel)`, `cambiarLleva(borde, fijacion, activo, conRiel)` (en `cortina.ts`); `nuevaCortina(conRiel): Puerta` (en `nuevaCortina.ts`); fixtures `cortina5591A()`, `cortina5591B()`, `cortina5863A()`, `cortina5863B()`.

- [ ] **Step 1: Tipos.** En `src/puertas/tipos.ts`, cambiar la línea 3 y añadir los tipos antes de `export interface Puerta`:

```ts
export type ModeloPuerta = 'PUERTAENR' | 'PUERTAPLE' | 'PUERTAUTO' | 'SYSTEMDOCK' | 'SACOARENA' | 'ABRIGO' | 'CORTINARIEL' | 'CORTINASINRIEL';
```

```ts
/** Lona cortina con o sin riel (docs/modelos/cortina-riel.md). Medidas en cm; la lona se mira por el derecho. */
export type LadoCortina = 'arriba' | 'abajo' | 'izquierda' | 'derecha';
export type TipoBastilla = 'normal' | 'doble' | 'corte' | 'especial';
export type FijacionBorde = 'ruedas' | 'ollaos' | 'atornillado' | 'union' | 'bolsaTubo' | 'velcro' | 'mordazas' | 'tiraOjetes';
export interface OllaosBorde { modelo: string; distancia: number; paso: number; desde: number; hasta: number | null }
export interface BordeCortina {
  bastilla: TipoBastilla; medida: number; lleva: FijacionBorde[];
  ollaos?: OllaosBorde;
  /** Sin cantidad: una por ollao de ese borde. */
  mordazas?: { cantidad: number | null; largoCinta: number };
}
export type MontajeCortina = 'saheco' | 'sahecoTubo' | 'torres' | 'ganchos' | 'ninguno';
export interface ConfiguracionCortina {
  conRiel: boolean;
  medidaDe: 'lona' | 'hueco';
  lonasEnHueco: number;
  montaje: MontajeCortina;
  descuento: number;
  solape: number;
  empate: number;
  bordes: Record<LadoCortina, BordeCortina>;
  /** Posiciones en cm desde la izquierda de la lona terminada; null = las propone la web. */
  ruedas: { marca: string; doble: boolean; cantidad: number; posiciones: number[] | null };
}
```

y dentro de `Puerta`, junto a `varillaDock`:

```ts
  /** Solo CORTINARIEL y CORTINASINRIEL. */
  cortina?: ConfiguracionCortina;
```

- [ ] **Step 2: Nombres.** En `src/puertas/calcular.ts:21` añadir al final del objeto `MODELOS_PUERTAS`:

```ts
CORTINARIEL: 'Cortina con riel', CORTINASINRIEL: 'Cortina sin riel'
```

- [ ] **Step 3: Fixtures.** Crear `src/puertas/__fixtures__/cortinas.ts`:

```ts
import { nuevaCortina } from '../nuevaCortina.ts';
import type { BordeCortina, Puerta } from '../tipos.ts';

const borde = (b: Partial<BordeCortina> & Pick<BordeCortina, 'bastilla' | 'medida'>): BordeCortina => ({ lleva: [], ...b });
const ollaos = { modelo: 'N14 LP', distancia: 2.5, paso: 50, desde: 0, hasta: null };

/** AR.26.05591 (Jaime): hueco de 270 en dos lonas, 300 de caída, VIP-FR naranja en rollo de 250. Lona A. */
export function cortina5591A(): Puerta {
  const p = nuevaCortina(true);
  return { ...p, of: '0234059', frente: 270, alto: 300, material: 'VIP-FR', color: 'NARANJA 2004', rollo: 250, confirmada: true,
    cortina: { ...p.cortina!, medidaDe: 'hueco', lonasEnHueco: 2, montaje: 'saheco', descuento: 3,
      bordes: {
        arriba: borde({ bastilla: 'normal', medida: 4.5, lleva: ['ruedas'] }),
        abajo: borde({ bastilla: 'normal', medida: 4.5 }),
        izquierda: borde({ bastilla: 'doble', medida: 9, lleva: ['ollaos', 'mordazas'], ollaos, mordazas: { cantidad: null, largoCinta: 40 } }),
        derecha: borde({ bastilla: 'normal', medida: 4.5, lleva: ['union'] }),
      } } };
}
/** La B del 05591: la A en espejo. */
export function cortina5591B(): Puerta {
  const a = cortina5591A();
  return { ...a, cortina: { ...a.cortina!, bordes: { ...a.cortina!.bordes, izquierda: a.cortina!.bordes.derecha, derecha: a.cortina!.bordes.izquierda } } };
}
/** AR.26.05863 (Portanova): lona 363 × (315 + 10), −3,5 medido, atornillada a la izquierda, ollaos de unión hasta 250. */
export function cortina5863A(): Puerta {
  const p = nuevaCortina(true);
  return { ...p, of: '0234551', frente: 363, alto: 325, material: 'PVC 650', color: 'AZUL EUROPA', rollo: 250, confirmada: true,
    cortina: { ...p.cortina!, medidaDe: 'lona', lonasEnHueco: 1, montaje: 'saheco', descuento: 3.5,
      ruedas: { marca: 'DEL CLIENTE', doble: false, cantidad: 3, posiciones: null },
      bordes: {
        arriba: borde({ bastilla: 'normal', medida: 4.5, lleva: ['ruedas'] }),
        abajo: borde({ bastilla: 'normal', medida: 4.5 }),
        izquierda: borde({ bastilla: 'especial', medida: 10, lleva: ['atornillado'] }),
        derecha: borde({ bastilla: 'doble', medida: 9, lleva: ['union', 'ollaos'], ollaos: { ...ollaos, hasta: 250 } }),
      } } };
}
export function cortina5863B(): Puerta {
  const a = cortina5863A();
  return { ...a, cortina: { ...a.cortina!, bordes: { ...a.cortina!.bordes, izquierda: a.cortina!.bordes.derecha, derecha: a.cortina!.bordes.izquierda } } };
}
```

- [ ] **Step 4: Prueba que falla.** Crear `src/puertas/cortina.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { cortina5591A, cortina5863A } from './__fixtures__/cortinas.ts';
import { cambiarLleva, medidaBastilla, medidasCortina, nuevaConfiguracionCortina } from './cortina.ts';
import { nuevaCortina } from './nuevaCortina.ts';

describe('medidas de la cortina', () => {
  it('05591: hueco 270 en dos lonas con 5 de solape y −3 de caída', () => {
    expect(medidasCortina(cortina5591A())).toEqual({ ancho: 140, caida: 297, anchoCorte: 153.5, altoCorte: 306 });
  });
  it('05863: medida de lona, −3,5, atornillado 10 y doble 9', () => {
    expect(medidasCortina(cortina5863A())).toEqual({ ancho: 363, caida: 321.5, anchoCorte: 382, altoCorte: 330.5 });
  });
  it('bastillas propuestas', () => {
    expect([medidaBastilla('normal', true), medidaBastilla('normal', false), medidaBastilla('doble', true), medidaBastilla('corte', true), medidaBastilla('especial', true)])
      .toEqual([4.5, 5, 9, 0, 10]);
  });
  it('nueva con riel: ruedas arriba, Saheco directo −3; sin riel: 5 en todos y sin descuento', () => {
    const con = nuevaConfiguracionCortina(true), sin = nuevaConfiguracionCortina(false);
    expect(con.bordes.arriba).toEqual({ bastilla: 'normal', medida: 4.5, lleva: ['ruedas'] });
    expect([con.montaje, con.descuento]).toEqual(['saheco', 3]);
    expect(Object.values(sin.bordes).map(b => b.medida)).toEqual([5, 5, 5, 5]);
    expect([sin.montaje, sin.descuento]).toEqual(['ninguno', 0]);
    expect(nuevaCortina(true)).toMatchObject({ modelo: 'CORTINARIEL', rollo: 250, ventanasConfirmadas: true });
  });
  it('ollaos ponen doble 9 y atornillado especial 10', () => {
    const b = { bastilla: 'normal' as const, medida: 4.5, lleva: [] };
    expect(cambiarLleva(b, 'ollaos', true, true)).toMatchObject({ bastilla: 'doble', medida: 9, lleva: ['ollaos'], ollaos: { modelo: 'N14 LP', distancia: 2.5, paso: 50, desde: 0, hasta: null } });
    expect(cambiarLleva(b, 'atornillado', true, true)).toMatchObject({ bastilla: 'especial', medida: 10, lleva: ['atornillado'] });
    expect(cambiarLleva({ ...b, lleva: ['union'] }, 'union', false, true).lleva).toEqual([]);
  });
});
```

- [ ] **Step 5:** Ejecutar `pnpm exec vitest run src/puertas/cortina.test.ts`. Esperado: FALLA (no existe `cortina.ts`).

- [ ] **Step 6: Implementar.** Crear `src/puertas/cortina.ts`:

```ts
import type { BordeCortina, ConfiguracionCortina, FijacionBorde, LadoCortina, MontajeCortina, Puerta, TipoBastilla } from './tipos.ts';

// Lona cortina con o sin riel (docs/modelos/cortina-riel.md; diseño en docs/superpowers/specs/2026-12-04-cortina-riel-design.md).
// Medidas en cm. Bastillas y descuentos según el estudio de 2023-2026 y lo decidido con Iván el 03 y 04/12/2026.
export const REGLAS_CORTINA = {
  descuentos: { saheco: 3, sahecoTubo: 7, torres: 10, ganchos: 4, ninguno: 0 } satisfies Record<MontajeCortina, number>,
  solape: 5, empate: 2,
  ollao: { modelo: 'N14 LP', distancia: 2.5, paso: 50 },
  ruedas: { punta: 15, extremo: 10, extremoUnion: 15, marca: 'SAHECO', cantidad: 3 },
  radioOllao: 0.25, largoCinta: 40,
} as const;
export const MONTAJES_CORTINA: Record<MontajeCortina, string> = {
  saheco: 'Saheco directo a techo o pared', sahecoTubo: 'Saheco con tubo o ruedas dobles', torres: 'Riel Torres',
  ganchos: 'Ganchos', ninguno: 'Sin descuento (medida de la lona)',
};
export const LADOS_CORTINA: LadoCortina[] = ['arriba', 'abajo', 'izquierda', 'derecha'];
export const r = (x: number) => Math.round(x * 10000) / 10000;
export const numeroCortina = (x: number) => x.toLocaleString('es-ES', { maximumFractionDigits: 2 });
export const esCortina = (p: Pick<Puerta, 'modelo'>) => p.modelo === 'CORTINARIEL' || p.modelo === 'CORTINASINRIEL';

export function medidaBastilla(tipo: TipoBastilla, conRiel: boolean): number {
  return tipo === 'normal' ? (conRiel ? 4.5 : 5) : tipo === 'doble' ? 9 : tipo === 'corte' ? 0 : 10;
}

export function nuevaConfiguracionCortina(conRiel: boolean): ConfiguracionCortina {
  const normal = medidaBastilla('normal', conRiel);
  const b = (lleva: FijacionBorde[] = []): BordeCortina => ({ bastilla: 'normal', medida: normal, lleva });
  const montaje: MontajeCortina = conRiel ? 'saheco' : 'ninguno';
  return { conRiel, medidaDe: 'lona', lonasEnHueco: 1, montaje, descuento: REGLAS_CORTINA.descuentos[montaje],
    solape: REGLAS_CORTINA.solape, empate: REGLAS_CORTINA.empate,
    bordes: { arriba: b(conRiel ? ['ruedas'] : []), abajo: b(), izquierda: b(), derecha: b() },
    ruedas: { marca: REGLAS_CORTINA.ruedas.marca, doble: false, cantidad: REGLAS_CORTINA.ruedas.cantidad, posiciones: null } };
}

export function cambiarBastilla(borde: BordeCortina, tipo: TipoBastilla, conRiel: boolean): BordeCortina {
  return { ...borde, bastilla: tipo, medida: medidaBastilla(tipo, conRiel) };
}

/** Marcar o quitar lo que lleva un borde. Ollaos → doble 9; atornillado → especial 10 (Iván, 03-04/12/2026). */
export function cambiarLleva(borde: BordeCortina, fijacion: FijacionBorde, activo: boolean, conRiel: boolean): BordeCortina {
  const lleva = activo ? [...new Set([...borde.lleva, fijacion])] : borde.lleva.filter(f => f !== fijacion);
  let b: BordeCortina = { ...borde, lleva };
  if (!activo) return b;
  if (fijacion === 'ollaos') b = { ...cambiarBastilla(b, 'doble', conRiel), ollaos: b.ollaos ?? { ...REGLAS_CORTINA.ollao, desde: 0, hasta: null } };
  if (fijacion === 'atornillado') b = cambiarBastilla(b, 'especial', conRiel);
  if (fijacion === 'mordazas') b = { ...b, mordazas: b.mordazas ?? { cantidad: null, largoCinta: REGLAS_CORTINA.largoCinta } };
  return b;
}

/** Terminada y cortada. Con medida del hueco, el ancho se reparte entre las lonas y la unión suma el solape. */
export function medidasCortina(p: Puerta) {
  const c = p.cortina!, b = c.bordes;
  const solapes = (['izquierda', 'derecha'] as const).filter(l => b[l].lleva.includes('union')).length;
  const ancho = r(c.medidaDe === 'hueco' ? p.frente / Math.max(1, c.lonasEnHueco) + solapes * c.solape : p.frente);
  const caida = r(p.alto - c.descuento);
  return { ancho, caida, anchoCorte: r(ancho + b.izquierda.medida + b.derecha.medida), altoCorte: r(caida + b.arriba.medida + b.abajo.medida) };
}
```

Crear `src/puertas/nuevaCortina.ts`:

```ts
import { nuevaPuerta } from './calcular.ts';
import { nuevaConfiguracionCortina } from './cortina.ts';
import type { Puerta } from './tipos.ts';

/** Cortina nueva, a mano o desde RPS. PVC 580 blanco en rollo de 250 de partida; la ficha lo cambia. */
export function nuevaCortina(conRiel: boolean): Puerta {
  return { ...nuevaPuerta(conRiel ? 'CORTINARIEL' : 'CORTINASINRIEL'), material: 'PVC 580', color: 'BLANCO', rollo: 250,
    ventanasConfirmadas: true, cortina: nuevaConfiguracionCortina(conRiel) };
}
```

- [ ] **Step 7:** `pnpm exec vitest run src/puertas/cortina.test.ts` → PASA. `pnpm typecheck` → sin errores (si algún `Record<ModeloPuerta,…>` u otra lista exhaustiva falla, añadir las dos claves con el nombre de `MODELOS_PUERTAS`).

- [ ] **Step 8: Commit.**

```bash
git add src/puertas/tipos.ts src/puertas/calcular.ts src/puertas/cortina.ts src/puertas/nuevaCortina.ts src/puertas/__fixtures__/cortinas.ts src/puertas/cortina.test.ts
git commit -m "feat(cortina): modelos de cortina con y sin riel y sus medidas terminada y cortada"
```

### Task 2: Ollaos, ruedas, rótulos y notas

**Files:**
- Modify: `src/puertas/cortina.ts`
- Test: `src/puertas/cortina.test.ts`

**Interfaces:**
- Consumes: `medidasCortina`, `REGLAS_CORTINA`, `numeroCortina` (Task 1).
- Produces: `repartir(desde, hasta, paso): number[]`; `ollaosCortina(p): Array<{ lado: LadoCortina; x: number; y: number }>` (coordenadas de la terminada, origen abajo a la izquierda); `ladoFijo(p): 'izquierda' | 'derecha' | null`; `ruedasCortina(p): number[]` (x desde la izquierda de la terminada); `rotuloBorde(p, lado): string`; `notasCortina(p): string[]`; `espejoCortina(p): Puerta`.

- [ ] **Step 1: Prueba que falla.** Añadir a `src/puertas/cortina.test.ts`:

```ts
import { cortina5591B, cortina5863B } from './__fixtures__/cortinas.ts';
import { espejoCortina, notasCortina, ollaosCortina, repartir, rotuloBorde, ruedasCortina } from './cortina.ts';

describe('ollaos y ruedas', () => {
  it('reparto: el menor número que no pasa del paso', () => {
    expect(repartir(2.5, 294.5, 50).map(x => Math.round(x * 100) / 100)).toEqual([2.5, 51.17, 99.83, 148.5, 197.17, 245.83, 294.5]);
  });
  it('05591 A: 7 ollaos en la izquierda a 2,5 del borde', () => {
    const o = ollaosCortina(cortina5591A());
    expect(o).toHaveLength(7);
    expect(new Set(o.map(x => x.x))).toEqual(new Set([2.5]));
    expect([o[0].y, o[6].y]).toEqual([2.5, 294.5]);
  });
  it('05863 A: 6 ollaos en la unión, de 2,5 a 247,5', () => {
    const o = ollaosCortina(cortina5863A());
    expect(o.map(x => x.y)).toEqual([2.5, 51.5, 100.5, 149.5, 198.5, 247.5]);
    expect(new Set(o.map(x => x.x))).toEqual(new Set([360.5]));
  });
  it('05591: 10 del lado de fuera, 15 de la unión y una en medio', () => {
    expect(ruedasCortina(cortina5591A())).toEqual([10, 67.5, 125]);
    expect(ruedasCortina(cortina5591B())).toEqual([15, 72.5, 130]);
  });
  it('05863: punta a 15 y repartidas desde el lado atornillado (confirmado por el comercial el 04/12)', () => {
    expect(ruedasCortina(cortina5863A())).toEqual([116, 232, 348]);
    expect(ruedasCortina(cortina5863B())).toEqual([15, 131, 247]);
  });
  it('rótulos como el plano de Jaime', () => {
    const a = cortina5591A();
    expect(rotuloBorde(a, 'arriba')).toBe('B.N. + 3 RUEDAS SAHECO');
    expect(rotuloBorde(a, 'izquierda')).toBe('B.D. + 7 OLLAOS N14 LP CADA 50 CM +/- + 7 MORDAZAS');
    expect(rotuloBorde(a, 'derecha')).toBe('B.N. + UNIÓN');
    expect(rotuloBorde(cortina5863A(), 'izquierda')).toBe('BASTILLA 10 + ATORNILLADA A PARED');
  });
  it('notas: ruedas desde el lado atornillado y mordazas', () => {
    expect(notasCortina(cortina5863A())).toContain('- ARRIBA: 3 RUEDAS DEL CLIENTE A 116, 232 Y 348 CM DEL LADO ATORNILLADO');
    expect(notasCortina(cortina5591A())).toContain('- 7 MORDAZAS CON CINTA DE 40 CM (IZQUIERDA)');
  });
  it('espejo: cambia izquierda y derecha', () => {
    const b = espejoCortina(cortina5863A());
    expect(b.cortina!.bordes.izquierda.lleva).toEqual(['union', 'ollaos']);
    expect(b.cortina!.bordes.derecha.lleva).toEqual(['atornillado']);
  });
});
```

- [ ] **Step 2:** `pnpm exec vitest run src/puertas/cortina.test.ts` → FALLA (faltan funciones).

- [ ] **Step 3: Implementar.** Añadir a `src/puertas/cortina.ts`:

```ts
/** Puntos repartidos por igual de `desde` a `hasta`, el menor número que no pasa del paso (05591: 7 a 48,67). */
export function repartir(desde: number, hasta: number, paso: number): number[] {
  if (!(hasta > desde) || !(paso > 0)) return [r(desde)];
  const n = Math.ceil((hasta - desde) / paso - 1e-9);
  return Array.from({ length: n + 1 }, (_, i) => r(desde + (i * (hasta - desde)) / n));
}

/** Ollaos en coordenadas de la terminada (cm, origen abajo a la izquierda, vista por el derecho). */
export function ollaosCortina(p: Puerta): Array<{ lado: LadoCortina; x: number; y: number }> {
  const m = medidasCortina(p), out: Array<{ lado: LadoCortina; x: number; y: number }> = [];
  for (const lado of LADOS_CORTINA) {
    const b = p.cortina!.bordes[lado], o = b.ollaos;
    if (!b.lleva.includes('ollaos') || !o) continue;
    const largo = lado === 'arriba' || lado === 'abajo' ? m.ancho : m.caida;
    const hasta = Math.min(largo, o.hasta ?? largo);
    for (const t of repartir(o.desde + o.distancia, hasta - o.distancia, o.paso)) {
      out.push(lado === 'izquierda' ? { lado, x: o.distancia, y: t } : lado === 'derecha' ? { lado, x: r(m.ancho - o.distancia), y: t }
        : lado === 'abajo' ? { lado, x: t, y: o.distancia } : { lado, x: t, y: r(m.caida - o.distancia) });
    }
  }
  return out;
}

export function ladoFijo(p: Puerta): 'izquierda' | 'derecha' | null {
  const b = p.cortina!.bordes, iz = b.izquierda.lleva.includes('atornillado'), de = b.derecha.lleva.includes('atornillado');
  return iz === de ? null : iz ? 'izquierda' : 'derecha';
}

/** Ruedas en x desde la izquierda de la terminada. Con un lado atornillado, punta a 15 y el resto repartidas desde
 * el lado fijo (05863); sin lado fijo, 10 y 15 en los extremos, 15 en la unión (05591). */
export function ruedasCortina(p: Puerta): number[] {
  const c = p.cortina!, L = medidasCortina(p).ancho, n = Math.max(0, Math.round(c.ruedas.cantidad));
  if (!c.bordes.arriba.lleva.includes('ruedas') || n === 0) return [];
  if (c.ruedas.posiciones?.length) return [...c.ruedas.posiciones].sort((a, b) => a - b);
  const fijo = ladoFijo(p), R = REGLAS_CORTINA.ruedas;
  if (fijo) {
    const d = Array.from({ length: n }, (_, i) => r(((i + 1) * (L - R.punta)) / n));
    return (fijo === 'izquierda' ? d : d.map(x => r(L - x))).sort((a, b) => a - b);
  }
  const unionIz = c.bordes.izquierda.lleva.includes('union');
  const iz = unionIz ? R.extremoUnion : R.extremo, de = unionIz ? R.extremo : R.extremoUnion;
  if (n === 1) return [r(L / 2)];
  return Array.from({ length: n }, (_, i) => r(iz + (i * (L - iz - de)) / (n - 1)));
}

const ABREVIATURA: Record<TipoBastilla, string> = { normal: 'B.N.', doble: 'B.D.', corte: 'AL CORTE', especial: '' };
const NOMBRE_LADO: Record<LadoCortina, string> = { arriba: 'ARRIBA', abajo: 'ABAJO', izquierda: 'IZQUIERDA', derecha: 'DERECHA' };
const ollaosDeLado = (p: Puerta, lado: LadoCortina) => ollaosCortina(p).filter(o => o.lado === lado).length;
export const mordazasDeLado = (p: Puerta, lado: LadoCortina) => p.cortina!.bordes[lado].mordazas?.cantidad ?? ollaosDeLado(p, lado);

/** Rótulo del borde en el plano, como los de la oficina (AR.26.05591). */
export function rotuloBorde(p: Puerta, lado: LadoCortina): string {
  const c = p.cortina!, b = c.bordes[lado];
  const partes = [b.bastilla === 'especial' ? `BASTILLA ${numeroCortina(b.medida)}` : ABREVIATURA[b.bastilla]];
  if (b.lleva.includes('ruedas')) partes.push(`${c.ruedas.cantidad} RUEDAS ${c.ruedas.marca}${c.ruedas.doble ? ' DOBLES' : ''}`);
  if (b.lleva.includes('ollaos') && b.ollaos) partes.push(`${ollaosDeLado(p, lado)} OLLAOS ${b.ollaos.modelo} CADA ${numeroCortina(b.ollaos.paso)} CM +/-`);
  if (b.lleva.includes('mordazas')) partes.push(`${mordazasDeLado(p, lado)} MORDAZAS`);
  if (b.lleva.includes('atornillado')) partes.push('ATORNILLADA A PARED');
  if (b.lleva.includes('union')) partes.push('UNIÓN');
  if (b.lleva.includes('bolsaTubo')) partes.push('BOLSA DE TUBO');
  if (b.lleva.includes('velcro')) partes.push('VELCRO');
  if (b.lleva.includes('tiraOjetes')) partes.push('TIRA CON OJETES');
  return partes.join(' + ');
}

const lista = (xs: number[]) => xs.length < 2 ? xs.map(numeroCortina).join('') : `${xs.slice(0, -1).map(numeroCortina).join(', ')} Y ${numeroCortina(xs.at(-1)!)}`;

/** Notas del plano: ruedas, mordazas y la nota libre de la ficha. */
export function notasCortina(p: Puerta): string[] {
  const c = p.cortina!, notas: string[] = [], ruedas = ruedasCortina(p), fijo = ladoFijo(p);
  if (ruedas.length) {
    const L = medidasCortina(p).ancho, desde = fijo === 'derecha' ? ruedas.map(x => r(L - x)).sort((a, b) => a - b) : ruedas;
    notas.push(`- ARRIBA: ${ruedas.length} RUEDAS ${c.ruedas.marca}${c.ruedas.doble ? ' DOBLES' : ''} A ${lista(desde)} CM ${fijo ? 'DEL LADO ATORNILLADO' : 'DESDE LA IZQUIERDA'}`);
  }
  for (const lado of LADOS_CORTINA) {
    const b = c.bordes[lado];
    if (b.lleva.includes('mordazas')) notas.push(`- ${mordazasDeLado(p, lado)} MORDAZAS CON CINTA DE ${numeroCortina(b.mordazas?.largoCinta ?? REGLAS_CORTINA.largoCinta)} CM (${NOMBRE_LADO[lado]})`);
  }
  for (const linea of (p.notaPlano ?? '').split('\n').map(x => x.trim()).filter(Boolean)) notas.push(linea.toUpperCase());
  return notas;
}

/** La otra lona de la pareja: izquierda y derecha cambiadas; las ruedas a mano, en espejo. */
export function espejoCortina(p: Puerta): Puerta {
  const c = p.cortina!, L = medidasCortina(p).ancho;
  return { ...p, cortina: { ...c, bordes: { ...c.bordes, izquierda: c.bordes.derecha, derecha: c.bordes.izquierda },
    ruedas: { ...c.ruedas, posiciones: c.ruedas.posiciones ? c.ruedas.posiciones.map(x => r(L - x)).sort((a, b) => a - b) : null } } };
}
```

- [ ] **Step 4:** `pnpm exec vitest run src/puertas/cortina.test.ts` → PASA.
- [ ] **Step 5: Commit.**

```bash
git add src/puertas/cortina.ts src/puertas/cortina.test.ts
git commit -m "feat(cortina): ollaos, ruedas, rótulos y notas con las reglas del 05591 y el 05863"
```

### Task 3: Piezas, empate y cálculo de Puertas

**Files:**
- Modify: `src/puertas/cortina.ts`
- Modify: `src/puertas/calcular.ts` (`calcularPuertaSinEt7038`, línea 80)
- Test: `src/puertas/cortina.test.ts`

**Interfaces:**
- Consumes: Task 1-2.
- Produces: `calcularCortina(p): ResultadoPuerta` con piezas `clase: 'pano'`: sin empate, una «Lona» (`id 'pano-0-Lona'`); con empate, primero la «Tira del empate» (`'pano-1-Tira del empate'`) y después la «Lona» (`'pano-0-Lona'`, `sinGiro: true`), para que el corte las llame A2 y A1 (el corte invierte los paños de los modelos que no son enrollables). Ollaos en `circulosMarca` con r 0,25.

- [ ] **Step 1: Prueba que falla.**

```ts
import { calcularPuerta } from './calcular.ts';
import { calcularCortina } from './cortina.ts';

describe('piezas de la cortina', () => {
  it('05591: empate a 2 en el rollo de 250 (A1 250, A2 58) y ollaos repartidos entre las dos', () => {
    const r = calcularCortina(cortina5591A());
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
    expect(r.piezas.map(p => [p.nombre, p.ancho, p.alto, p.sinGiro ?? false])).toEqual([
      ['Tira del empate', 153.5, 58, false], ['Lona', 153.5, 250, true]]);
    const [tira, lona] = r.piezas;
    expect(lona.circulosMarca!.map(c => [c.x, c.y])).toEqual([[11.5, 7], [11.5, 55.6667], [11.5, 104.3333], [11.5, 153], [11.5, 201.6667]]);
    expect(tira.circulosMarca!.map(c => [c.x, Math.round(c.y * 10) / 10])).toEqual([[11.5, 2.3], [11.5, 51]]);
    expect(calcularPuerta(cortina5591A()).piezas).toEqual(r.piezas);
  });
  it('sin empate cuando la caída cortada cabe en el rollo', () => {
    const p = { ...cortina5591A(), rollo: 310 };
    expect(calcularCortina(p).piezas.map(x => [x.nombre, x.alto])).toEqual([['Lona', 306]]);
  });
  it('avisos: confirmar, medidas y ruedas', () => {
    const p = { ...cortina5863A(), confirmada: false, frente: 0 };
    expect(calcularCortina(p).avisos.map(a => a.codigo)).toEqual(expect.arrayContaining(['MODELO', 'MEDIDAS']));
    const sinRuedas = { ...cortina5863A(), cortina: { ...cortina5863A().cortina!, ruedas: { ...cortina5863A().cortina!.ruedas, cantidad: 0 } } };
    expect(calcularCortina(sinRuedas).avisos.map(a => a.codigo)).toContain('RUEDAS');
  });
});
```

- [ ] **Step 2:** `pnpm exec vitest run src/puertas/cortina.test.ts` → FALLA.

- [ ] **Step 3: Implementar** en `src/puertas/cortina.ts` (añadir `AvisoPuerta, PiezaPuerta, ResultadoPuerta` al import de tipos):

```ts
/** Piezas de corte. Si la caída cortada no cabe en el rollo, empate a 2 cm: lona entera abajo y la tira arriba (05591). */
export function calcularCortina(p: Puerta): ResultadoPuerta {
  const avisos: AvisoPuerta[] = [], piezas: PiezaPuerta[] = [];
  const res: ResultadoPuerta = { version: 1, piezas, alternativasSaco: null, empates: [], uniones: [], bolsillo: null, avisos };
  const aviso = (codigo: string, texto: string, nivel: AvisoPuerta['nivel'] = 'error') => avisos.push({ codigo, texto, nivel });
  const positivo = (x: number) => Number.isFinite(x) && x > 0 && x <= 5000;
  const c = p.cortina;
  if (!c) { aviso('CORTINA', 'Falta la configuración de la cortina: vuelve a elegir el modelo.'); return res; }
  if (!p.confirmada) aviso('MODELO', 'Falta marcar «Confirmado con el pedido»: revisa medidas, bordes, ruedas y ollaos con la hoja.');
  if (!positivo(p.frente) || !positivo(p.alto)) aviso('MEDIDAS', 'Faltan el ancho y la caída de la cortina (en cm).');
  if (!Number.isInteger(p.cantidad) || p.cantidad < 1 || p.cantidad > 50) aviso('CANTIDAD', 'La cantidad de lonas iguales debe ser un entero entre 1 y 50.');
  if (!positivo(p.rollo)) aviso('ROLLO', 'Falta el ancho del rollo de la lona.');
  if (!p.material.trim() || !p.color.trim()) aviso('MATERIAL', 'Faltan el material o el color de la lona.');
  if (c.bordes.arriba.lleva.includes('ruedas') && !(c.ruedas.cantidad >= 1)) aviso('RUEDAS', 'Indica cuántas ruedas lleva la lona.');
  if (!p.of.trim() || p.of.trim().toUpperCase() === 'SIN OF') aviso('SIN_OF', 'Sin OF: se puede revisar, pero no se guardan archivos hasta poner la OF.', 'aviso');
  if (avisos.some(a => ['MEDIDAS', 'CANTIDAD', 'ROLLO'].includes(a.codigo))) return res;
  const m = medidasCortina(p), b = c.bordes;
  if (!(m.caida > 0) || !(m.ancho > 0)) { aviso('MEDIDAS', 'Con el descuento y el solape la lona se queda sin medida: revisa la caída y el ancho.'); return res; }
  const ollaos = ollaosCortina(p).map(o => ({ x: r(o.x + b.izquierda.medida), y: r(o.y + b.abajo.medida), r: REGLAS_CORTINA.radioOllao }));
  const material = `${p.material.trim()} ${p.color.trim()}`.trim(), of = p.of.trim() || 'SIN OF';
  const pieza = (nombre: string, alto: number, circulos: typeof ollaos, sinGiro: boolean): PiezaPuerta => ({
    id: `${nombre === 'Lona' ? 'pano-0' : 'pano-1'}-${nombre}`, nombre, clase: 'pano', ancho: m.anchoCorte, alto, cantidad: p.cantidad,
    material, rollo: p.rollo, of, radio: 0, contorno: [[0, 0], [m.anchoCorte, 0], [m.anchoCorte, alto], [0, alto]],
    marcas: [], textos: [], huecos: [], circulosMarca: circulos, ...(sinGiro ? { sinGiro: true } : {}) });
  if (m.altoCorte <= p.rollo) { piezas.push(pieza('Lona', m.altoCorte, ollaos, false)); return res; }
  const corteTira = r(p.rollo - c.empate), altoTira = r(m.altoCorte - corteTira);
  if (altoTira > p.rollo) aviso('NO_CABE', `La caída cortada de ${numeroCortina(m.altoCorte)} cm necesita más de un empate en el rollo de ${numeroCortina(p.rollo)} cm: prueba con un rollo más ancho.`);
  piezas.push(pieza('Tira del empate', altoTira, ollaos.filter(o => o.y > corteTira).map(o => ({ ...o, y: r(o.y - corteTira) })), false));
  piezas.push(pieza('Lona', p.rollo, ollaos.filter(o => o.y <= corteTira), true));
  res.empates.push(p.rollo);
  res.uniones.push({ altura: corteTira, solape: c.empate });
  return res;
}
```

En `src/puertas/calcular.ts`: importar `import { calcularCortina, esCortina } from './cortina.ts';` y, al principio de `calcularPuertaSinEt7038`, antes de `if (p.modelo === 'ABRIGO')`:

```ts
  if (esCortina(p)) return calcularCortina(p);
```

Nota: `nuevaCortina.ts` importa `calcular.ts` y `calcular.ts` importa `cortina.ts`; `cortina.ts` no importa `calcular.ts`, así que no hay ciclo.

- [ ] **Step 4:** `pnpm exec vitest run src/puertas/cortina.test.ts` → PASA.
- [ ] **Step 5: Commit.**

```bash
git add src/puertas/cortina.ts src/puertas/calcular.ts src/puertas/cortina.test.ts
git commit -m "feat(cortina): piezas de corte con empate a 2 cm y ollaos en cada paño"
```

### Task 4: Corte con el optimizador de Puertas

**Files:**
- Test: `src/puertas/cortinaCorte.test.ts`
- Modify (solo si la prueba lo exige): `src/puertas/corte.ts`

**Interfaces:**
- Consumes: `calcularPuerta` (Task 3), `generarCortePuertas(pedido)` de `corte.ts`, `pedidoDe` de `__fixtures__/ejemplos.ts`.
- Produces: nada nuevo; garantiza que el corte del 05591 no gasta más que el de Jaime.

- [ ] **Step 1: Prueba.** Crear `src/puertas/cortinaCorte.test.ts`:

```ts
import { expect, it } from 'vitest';
import { cortina5591A, cortina5591B, cortina5863A, cortina5863B } from './__fixtures__/cortinas.ts';
import { pedidoDe } from './__fixtures__/ejemplos.ts';
import { generarCortePuertas } from './corte.ts';

it('05591: A1, A2, B1 y B2 en el rollo de 250 sin pasar de los 4,23 m de Jaime', () => {
  const { cortes, archivo } = generarCortePuertas(pedidoDe('AR2605591', cortina5591A(), cortina5591B()));
  const principal = cortes.filter(c => c.opcion === 'principal');
  expect(principal).toHaveLength(1);
  expect(principal[0].anchoRollo).toBe(2500);
  expect(principal[0].largo).toBeLessThanOrEqual(4230);
  const textos = archivo!.entidades.textos.map(t => t.valor);
  for (const codigo of ['A1', 'A2', 'B1', 'B2']) expect(textos.some(t => t.startsWith(codigo))).toBe(true);
  expect(archivo!.entidades.circulos.filter(c => c.capa === 'ROTULADOR')).toHaveLength(14);
  // La lona entera no se gira: su alto (250) cruza el rollo.
  expect(principal[0].colocadas.filter(c => c.pieza.nombre === 'Lona').every(c => !c.girada)).toBe(true);
});

it('05863: dos lonas de 382 con empate en el rollo de 250', () => {
  const { cortes } = generarCortePuertas(pedidoDe('AR2605863', cortina5863A(), cortina5863B()));
  const c = cortes.find(x => x.opcion === 'principal')!;
  expect(c.colocadas.map(x => [x.pieza.nombre, x.pieza.ancho, x.pieza.alto]).sort()).toEqual([
    ['Lona', 382, 250], ['Lona', 382, 250], ['Tira del empate', 382, 82.5], ['Tira del empate', 382, 82.5]]);
});
```

- [ ] **Step 2:** `pnpm exec vitest run src/puertas/cortinaCorte.test.ts`. Esperado: PASA sin tocar `corte.ts`. Si falla el largo, mirar cómo `colocar` agrupa las tiras (`empaquetar`, `corte.ts:348`) y comparar con el corte de Jaime (`tmp/riel/dxf/AR2605591.dxf`, A2 y B2 giradas una junto a otra). Cambiar solo lo necesario para las piezas de cortina (filtrar por el prefijo de id de los elementos `esCortina`) y añadir la prueba de la causa. Si falla el texto del código (`A1`…), mirar `etiquetaClasePieza` (`corte.ts:85`) y ajustar la prueba al formato real del rótulo, sin cambiar el rótulo de las puertas.
- [ ] **Step 3: Commit.**

```bash
git add src/puertas/cortinaCorte.test.ts
git commit -m "test(cortina): el corte del 05591 no gasta más lona que el de Jaime"
```

### Task 5: Pedido de RPS → cortinas

**Files:**
- Create: `src/puertas/cortinaRps.ts`
- Modify: `src/puertas/rps.ts` (al principio del bucle `for (const l of lineas)`)
- Test: `src/puertas/cortinaRps.test.ts`

**Interfaces:**
- Consumes: `LineaPuertaRps` (`rps.ts`), `nuevaCortina`, `REGLAS_CORTINA`.
- Produces: `cortinasDesdeRps(l: LineaPuertaRps): { puertas: Puerta[]; avisos: string[] } | null`.

- [ ] **Step 1: Prueba que falla.** Crear `src/puertas/cortinaRps.test.ts`:

```ts
import { expect, it } from 'vitest';
import { cortinasDesdeRps } from './cortinaRps.ts';
import { puertasDesdeRps } from './rps.ts';

const l5863 = { articulo: 'CORTINARS', cantidad: 2, descripcion: 'LONA CORTINA CON RIEL SUPERIOR', of: '0234551',
  comentario: 'POR CONFECCION DE LONA CON RIEL SUPERIOR Y RUEDAS, DE MEDIDAS  363 X 315 CM +10 CM , REFORZADA EN PARTE SUPERIOR Y LATERAL , FABRICADA EN LONA POLIESTER RECUBIERTA DE PVC 650 G/M², COLOR AZUL EUROPA.' };
const l5591 = { articulo: 'CORTINARS', cantidad: 1, descripcion: 'LONA CORTINA CON RIEL SUPERIOR', of: '0234059',
  comentario: 'SU PEDIDO Nº0098945\r\nPOR CONFECCION DE CORTINA CON RIEL SUPERIOR Y RUEDAS, DE MEDIDAS 270 CM X 300 CM (EN DOS TRAMOS DE 135 CM X 300 CM), EN PVC 580 GR/M² IGNIFUGO M2 COLOR NARANJA, CON OLLAOS Y CINTAS MORDAZA.' };

it('05863: dos lonas de 363 × 325 (315 + 10), medida de lona, PVC 650 azul Europa', () => {
  const r = cortinasDesdeRps(l5863)!;
  expect(r.puertas).toHaveLength(2);
  expect(r.puertas.map(p => [p.modelo, p.frente, p.alto, p.cantidad, p.of, p.material, p.color])).toEqual([
    ['CORTINARIEL', 363, 325, 1, '0234551', 'PVC 650', 'AZUL EUROPA'], ['CORTINARIEL', 363, 325, 1, '0234551', 'PVC 650', 'AZUL EUROPA']]);
  expect(r.puertas[0].cortina!.medidaDe).toBe('lona');
  expect(r.avisos.join(' ')).toMatch(/bordes, ruedas y ollaos/);
});

it('05591: hueco 270 en dos tramos → dos lonas con la unión en el centro', () => {
  const r = cortinasDesdeRps(l5591)!;
  expect(r.puertas.map(p => [p.frente, p.alto, p.cortina!.medidaDe, p.cortina!.lonasEnHueco])).toEqual([[270, 300, 'hueco', 2], [270, 300, 'hueco', 2]]);
  expect(r.puertas[0].cortina!.bordes.derecha.lleva).toEqual(['union']);
  expect(r.puertas[1].cortina!.bordes.izquierda.lleva).toEqual(['union']);
});

it('ruedas dobles proponen el montaje de 7; sin riel, cortina sin riel', () => {
  const doble = cortinasDesdeRps({ ...l5591, comentario: 'CORTINA CON RIEL SUPERIOR Y RUEDAS DOBLES, DE MEDIDAS 400 CM X 300 CM' })!;
  expect([doble.puertas[0].cortina!.montaje, doble.puertas[0].cortina!.descuento, doble.puertas[0].cortina!.ruedas.doble]).toEqual(['sahecoTubo', 7, true]);
  expect(cortinasDesdeRps({ ...l5591, articulo: 'LONACORTINASRIEL', comentario: 'DE MEDIDAS 200 X 150 CM' })!.puertas[0].modelo).toBe('CORTINASINRIEL');
  expect(cortinasDesdeRps({ ...l5591, articulo: 'PUERTAENR' })).toBeNull();
});

it('puertasDesdeRps abre las cortinas de cualquier cliente', () => {
  expect(puertasDesdeRps([l5863], { clienteCodigo: '001336' }).puertas.map(p => p.modelo)).toEqual(['CORTINARIEL', 'CORTINARIEL']);
  expect(puertasDesdeRps([l5591], { clienteCodigo: '050753' }).puertas).toHaveLength(2);
});
```

- [ ] **Step 2:** `pnpm exec vitest run src/puertas/cortinaRps.test.ts` → FALLA.

- [ ] **Step 3: Implementar** `src/puertas/cortinaRps.ts`:

```ts
import { REGLAS_CORTINA } from './cortina.ts';
import { nuevaCortina } from './nuevaCortina.ts';
import type { Puerta } from './tipos.ts';
import type { LineaPuertaRps } from './rps.ts';

const CON_RIEL = new Set(['CORTINARS', 'LCRSESCENARIOS']);
const SIN_RIEL = new Set(['LONACORTINASRIEL']);
const numero = (t: string) => Number(t.replace(',', '.'));
const PALABRAS: Record<string, number> = { DOS: 2, TRES: 3, CUATRO: 4 };

// Línea de RPS de cortina (CORTINARS, LCRSESCENARIOS, LONACORTINASRIEL), de cualquier cliente. Propone lo que dice el
// texto: «A X C CM (+10 CM)», «EN DOS TRAMOS», ruedas dobles, material y color. Bordes, ruedas y ollaos los pone la oficina.
export function cortinasDesdeRps(l: LineaPuertaRps): { puertas: Puerta[]; avisos: string[] } | null {
  const articulo = l.articulo.trim().toUpperCase();
  if (!CON_RIEL.has(articulo) && !SIN_RIEL.has(articulo)) return null;
  const texto = `${l.descripcion} ${l.comentario}`.replace(/\s+/g, ' ').trim().toUpperCase();
  const m = /(\d+(?:[.,]\d+)?)\s*(?:CM)?\s*(?:DE\s+FRENTE)?\s*[X×]\s*(\d+(?:[.,]\d+)?)\s*(?:CM)?(?:\s*(?:DE\s+CA[IÍ]DA)?\s*\+\s*(\d+(?:[.,]\d+)?)\s*CM)?/.exec(texto);
  const tramosTxt = /EN\s+(DOS|TRES|CUATRO|\d+)\s+TRAMOS/.exec(texto)?.[1];
  const tramos = tramosTxt ? PALABRAS[tramosTxt] ?? Number(tramosTxt) : 1;
  const doble = /RUEDAS?\s+DOBLES?/.test(texto);
  const pvc = /PVC\s*(\d{3})/.exec(texto)?.[1] ?? /(\d{3})\s*G(?:R)?\/M/.exec(texto)?.[1];
  const color = /COLOR\s+([A-ZÁÉÍÓÚÑ]+(?:\s+[A-ZÁÉÍÓÚÑ]+)?(?:\s+\d{4})?)/.exec(texto)?.[1]?.replace(/\s+(CON|Y|EN)$/, '') ?? '';
  const unidades = tramos > 1 ? tramos : Number.isInteger(l.cantidad) && l.cantidad >= 1 && l.cantidad <= 4 ? l.cantidad : 1;
  const cantidad = tramos === 1 && unidades === 1 && Number.isInteger(l.cantidad) && l.cantidad > 4 ? l.cantidad : 1;
  const puertas: Puerta[] = [];
  for (let i = 0; i < unidades; i++) {
    const base = nuevaCortina(CON_RIEL.has(articulo));
    const c = base.cortina!;
    const union = tramos > 1 ? { izquierda: i > 0, derecha: i < tramos - 1 } : { izquierda: false, derecha: false };
    puertas.push({ ...base, articuloOrigen: '', of: l.of.trim(), cantidad,
      frente: m ? numero(m[1]) : 0, alto: m ? numero(m[2]) + (m[3] ? numero(m[3]) : 0) : 0,
      ...(pvc ? { material: `PVC ${pvc}` } : {}), ...(color ? { color } : {}),
      observaciones: [l.articulo.trim(), l.descripcion.trim(), l.comentario.trim()].filter(Boolean).join(' · '),
      cortina: { ...c,
        ...(tramos > 1 ? { medidaDe: 'hueco' as const, lonasEnHueco: tramos } : {}),
        ...(doble ? { montaje: 'sahecoTubo' as const, descuento: REGLAS_CORTINA.descuentos.sahecoTubo, ruedas: { ...c.ruedas, doble: true } } : {}),
        bordes: { ...c.bordes,
          izquierda: union.izquierda ? { ...c.bordes.izquierda, lleva: ['union'] } : c.bordes.izquierda,
          derecha: union.derecha ? { ...c.bordes.derecha, lleva: ['union'] } : c.bordes.derecha } } });
  }
  const avisos = [`Cortina · OF ${l.of.trim()}: revisa con la hoja del pedido los bordes, ruedas y ollaos, y si la medida es del hueco o de la lona.`];
  if (!m) avisos.push(`Cortina · OF ${l.of.trim()}: RPS no trae ancho × caída; ponlos a mano.`);
  return { puertas, avisos };
}
```

En `src/puertas/rps.ts`: importar `import { cortinasDesdeRps } from './cortinaRps.ts';` y poner como primera instrucción del bucle `for (const l of lineas) {`:

```ts
    const cortinas = cortinasDesdeRps(l);
    if (cortinas) { puertas.push(...cortinas.puertas); avisos.push(...cortinas.avisos); continue; }
```

- [ ] **Step 4:** `pnpm exec vitest run src/puertas/cortinaRps.test.ts src/puertas/rps.test.ts` → PASA (si `rps.test.ts` no existe, buscar con `pnpm exec vitest related --run src/puertas/rps.ts`).
- [ ] **Step 5: Commit.**

```bash
git add src/puertas/cortinaRps.ts src/puertas/rps.ts src/puertas/cortinaRps.test.ts
git commit -m "feat(cortina): abrir desde RPS las líneas de cortina de cualquier cliente"
```

### Task 6: Plano

**Files:**
- Create: `src/puertas/planoCortina.ts`
- Modify: `src/puertas/planoTaller.ts` (`dibujarAlzadoTaller`, línea 313; subtítulo, línea 864)
- Modify: `src/puertas/planoEnrollable.ts:528` (nombre de la presentación)
- Modify: `src/puertas/flujo/pedido.ts:19` (`nombresElementosPuertas`)
- Test: `src/puertas/planoCortina.test.ts`

**Interfaces:**
- Consumes: `medidasCortina`, `ollaosCortina`, `ruedasCortina`, `rotuloBorde`, `notasCortina`, `esCortina`, `LienzoEnrollable` (tipo de `planoEnrollable.ts`).
- Produces: `dibujarCortina(p: Puerta): { lienzo: LienzoEnrollable; zona: { x0: number; x1: number; y0: number; y1: number } }`.

- [ ] **Step 1: Prueba que falla.** Crear `src/puertas/planoCortina.test.ts`:

```ts
import { expect, it } from 'vitest';
import { cortina5591A, cortina5863A, cortina5863B } from './__fixtures__/cortinas.ts';
import { pedidoDe } from './__fixtures__/ejemplos.ts';
import { generarCortePuertas } from './corte.ts';
import { dibujarCortina } from './planoCortina.ts';
import { escribirPlanoTaller } from './planoTaller.ts';
import { nombresElementosPuertas } from './flujo/pedido.ts';

it('05591 A como el plano de Jaime: corte 153,5 × 306, terminada 140 × 297, 7 ollaos y rótulos', () => {
  const { lienzo: l } = dibujarCortina(cortina5591A());
  const corte = l.polilineas.find(x => x.capa === 'DISCO1')!;
  expect(corte.puntos).toEqual([[0, 0], [153.5, 0], [153.5, 306], [0, 306]]);
  const terminada = l.polilineas.find(x => x.capa === 'DISCO2')!;
  expect(terminada.puntos).toEqual([[9, 4.5], [149, 4.5], [149, 301.5], [9, 301.5]]);
  expect(l.lineas.some(x => x.capa === 'DISCO2' && x.x1 === 144 && x.x2 === 144)).toBe(true); // solape de 5 en la unión
  expect(l.circulos.filter(c => c.capa === 'ROTULADOR')).toHaveLength(7);
  const textos = l.textos.map(t => t.valor);
  expect(textos).toEqual(expect.arrayContaining(['B.N. + 3 RUEDAS SAHECO', 'B.D. + 7 OLLAOS N14 LP CADA 50 CM +/- + 7 MORDAZAS', 'EMPATE 2 CM', 'VISTA POR EL DERECHO']));
  expect(l.cotas.map(c => c.valor)).toEqual(expect.arrayContaining([297, 140, 135, 5, 10, 57.5, 15]));
});

it('05863: notas con las ruedas desde el lado atornillado y el plano completo se escribe', () => {
  const { lienzo: l } = dibujarCortina(cortina5863A());
  expect(l.textos.map(t => t.valor)).toContain('- ARRIBA: 3 RUEDAS DEL CLIENTE A 116, 232 Y 348 CM DEL LADO ATORNILLADO');
  const pedido = pedidoDe('AR2605863', cortina5863A(), cortina5863B());
  const dxf = escribirPlanoTaller(pedido, generarCortePuertas(pedido).cortes, { cliente: 'PORTANOVA', tecnico: 'IVAN', revisor: '', fecha: '2026-12-04' });
  expect(dxf).toContain('LONA A');
  expect(dxf).toContain('CORTINA');
  expect(nombresElementosPuertas(pedido).one).toBe('lona cortina');
});
```

- [ ] **Step 2:** `pnpm exec vitest run src/puertas/planoCortina.test.ts` → FALLA.

- [ ] **Step 3: Implementar** `src/puertas/planoCortina.ts`:

```ts
import { textoSeguro } from '../domain/corteLona/texto.js';
import { esCortina, ladoFijo, LADOS_CORTINA, medidasCortina, notasCortina, ollaosCortina, r, REGLAS_CORTINA, rotuloBorde, ruedasCortina } from './cortina.ts';
import type { LienzoEnrollable } from './planoEnrollable.ts';
import type { Puerta } from './tipos.ts';

const vacio = (): LienzoEnrollable => ({ lineas: [], polilineas: [], textos: [], cotas: [], inserciones: [], sombreados: [], arcos: [], circulos: [] });
const rect = (l: LienzoEnrollable, capa: string, x: number, y: number, w: number, h: number) =>
  l.polilineas.push({ capa, puntos: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], cerrada: true });
const texto = (l: LienzoEnrollable, valor: string, x: number, y: number, h: number, giro = 0) =>
  l.textos.push({ capa: 'texto', valor: textoSeguro(valor), x, y, h, centrado: true, ...(giro ? { giro } : {}) });
// Cada cota mide lo que dice su número (Iván, 17/11/2026).
const cota = (l: LienzoEnrollable, x1: number, y1: number, x2: number, y2: number, d: number, T: number) =>
  l.cotas.push({ capa: 'cotas', estilo: 'XERA 20', x1, y1, x2, y2, d, giro: x1 === x2 ? 90 : 0, valor: r(x1 === x2 ? Math.abs(y2 - y1) : Math.abs(x2 - x1)), alturaTexto: T / 100 });

/**
 * Una lona cortina como el plano de Jaime (AR.26.05591), vista por el derecho, en cm con el origen en la esquina de
 * abajo a la izquierda del corte: DISCO1 el corte, DISCO2 la terminada y el solape, ROTULADOR los ollaos, las ruedas
 * arriba con sus cotas, un rótulo por borde, la raya del empate y las notas.
 */
export function dibujarCortina(p: Puerta) {
  if (!esCortina(p) || !p.cortina) throw new Error('dibujarCortina solo dibuja cortinas.');
  const l = vacio(), c = p.cortina, b = c.bordes, m = medidasCortina(p);
  const T = Math.max(6, Math.max(m.anchoCorte, m.altoCorte) / 45), x0 = b.izquierda.medida, y0 = b.abajo.medida;
  rect(l, 'DISCO1', 0, 0, m.anchoCorte, m.altoCorte);
  rect(l, 'DISCO2', x0, y0, m.ancho, m.caida);
  // Solape de la unión, solo cuando se sumó (medida del hueco).
  if (c.medidaDe === 'hueco') for (const lado of ['izquierda', 'derecha'] as const) {
    if (!b[lado].lleva.includes('union')) continue;
    const x = lado === 'izquierda' ? x0 + c.solape : x0 + m.ancho - c.solape;
    l.lineas.push({ capa: 'DISCO2', x1: x, y1: y0, x2: x, y2: y0 + m.caida });
  }
  for (const o of ollaosCortina(p)) l.circulos.push({ capa: 'ROTULADOR', x: x0 + o.x, y: y0 + o.y, r: REGLAS_CORTINA.radioOllao });
  // Ruedas: un pequeño rectángulo sobre el borde de arriba y la cadena de cotas desde los extremos.
  const ruedas = ruedasCortina(p), arriba = y0 + m.caida;
  for (const x of ruedas) rect(l, 'referencias', x0 + x - 1.5, arriba, 3, 3);
  if (ruedas.length) {
    const puntos = [0, ...ruedas, m.ancho];
    for (let i = 0; i < puntos.length - 1; i++) if (puntos[i + 1] > puntos[i]) cota(l, x0 + puntos[i], arriba, x0 + puntos[i + 1], arriba, 2.5 * T, T);
  }
  // Cotas de la terminada; con solape, también lo que queda sin él.
  cota(l, x0 - 0.0, y0, x0, y0 + m.caida, -(x0 + 2.5 * T), T);
  cota(l, x0, 0, x0 + m.ancho, 0, -3.5 * T, T);
  if (c.medidaDe === 'hueco') {
    const izq = b.izquierda.lleva.includes('union') ? c.solape : 0, der = b.derecha.lleva.includes('union') ? c.solape : 0;
    if (izq) cota(l, x0, 0, x0 + izq, 0, -2 * T, T);
    cota(l, x0 + izq, 0, x0 + m.ancho - der, 0, -2 * T, T);
    if (der) cota(l, x0 + m.ancho - der, 0, x0 + m.ancho, 0, -2 * T, T);
  }
  // Un rótulo por borde, por fuera del corte.
  texto(l, rotuloBorde(p, 'arriba'), m.anchoCorte / 2, m.altoCorte + 5 * T, T);
  texto(l, rotuloBorde(p, 'abajo'), m.anchoCorte / 2, -5.5 * T, T);
  texto(l, rotuloBorde(p, 'izquierda'), -4.5 * T, m.altoCorte / 2, T, 90);
  texto(l, rotuloBorde(p, 'derecha'), m.anchoCorte + 2 * T, m.altoCorte / 2, T, 90);
  // Empate: dos rayas donde se pisan la lona y la tira (05591).
  if (m.altoCorte > p.rollo) {
    const yTira = r(p.rollo - c.empate);
    for (const y of [yTira, p.rollo]) l.lineas.push({ capa: 'DISCO2', x1: 0, y1: y, x2: m.anchoCorte, y2: y });
    texto(l, `EMPATE ${String(c.empate).replace('.', ',')} CM`, m.anchoCorte / 2, p.rollo - 2.5 * T, T);
  }
  texto(l, 'VISTA POR EL DERECHO', m.anchoCorte / 2, -8 * T, 0.9 * T);
  const notas = notasCortina(p);
  notas.forEach((n, i) => l.textos.push({ capa: 'texto', valor: textoSeguro(n), x: 0, y: -10.5 * T - i * 1.6 * T, h: 0.9 * T }));
  void ladoFijo; void LADOS_CORTINA;
  return { lienzo: l, zona: { x0: -7 * T, x1: m.anchoCorte + 5 * T, y0: -12 * T - notas.length * 1.6 * T, y1: m.altoCorte + 7 * T } };
}
```

(Quitar las dos líneas `void …` y sus imports si el lint de imports sin uso no las pide; están para que el ejemplo compile con todos los nombres que exporta la Task 2.)

En `src/puertas/planoTaller.ts`: importar `import { dibujarCortina } from './planoCortina.ts';` y `import { esCortina } from './cortina.ts';`; en `dibujarAlzadoTaller`, después de la línea del Saco:

```ts
  if (esCortina(p)) return dibujarCortina(p);
```

y en la línea 864, delante de `ps.every(p=>p.modelo==='SACOARENA')`:

```ts
ps.every(esCortina)?'MEDIDAS EN CM · CORTINA':
```

En `src/puertas/planoEnrollable.ts:528` el nombre de la presentación:

```ts
nombre: `${e.input.modelo==='SACOARENA'?'SACO':esCortina(e.input)?'LONA':'PUERTA'} ${String.fromCharCode(65 + i)}`, zona: zonas[i],
```

(con `import { esCortina } from './cortina.ts';`).

En `src/puertas/flujo/pedido.ts`, dentro de `nombresElementosPuertas`, antes del `return`:

```ts
  if(pedido.elementos.length&&pedido.elementos.every(e=>esCortina(e.input))) return {one:'lona cortina',many:'lonas cortina',none:'El pedido no tiene lonas cortina.',femenino:true};
```

(con `import { esCortina } from '../cortina.ts';`).

- [ ] **Step 4:** `pnpm exec vitest run src/puertas/planoCortina.test.ts` → PASA. Si `escribirPlanoTaller` exige otra forma de `cabecera`, copiarla de su firma (`planoTaller.ts:808`).
- [ ] **Step 5: Commit.**

```bash
git add src/puertas/planoCortina.ts src/puertas/planoTaller.ts src/puertas/planoEnrollable.ts src/puertas/flujo/pedido.ts src/puertas/planoCortina.test.ts
git commit -m "feat(cortina): plano de la lona como el de la oficina, vista por el derecho"
```

### Task 7: Ficha en pantalla

**Files:**
- Create: `src/client/puertas/Cortina.tsx`
- Modify: `src/client/puertas/PuertasView.tsx` (despacho de `Configurar` línea 78-79; selector de modelo línea 123; pestañas y botones línea 820)
- Modify: `src/client/puertas/AlzadoPuerta.tsx:131`
- Modify: `src/client/puertas/PedidoPuertasDetalle.tsx:118-119`
- Test: `src/client/puertas/cortina.test.tsx`

**Interfaces:**
- Consumes: todo `cortina.ts`, `nuevaCortina`, `calcularPuerta`, `SelectField`, `InputDecimal`.
- Produces: `ConfigurarCortina({ p, cambiar, corte, derecha, vistas })` y `VistaCortina({ puerta })`.

- [ ] **Step 1: Prueba que falla.** Crear `src/client/puertas/cortina.test.tsx`:

```tsx
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { cortina5591A, cortina5863A } from '../../puertas/__fixtures__/cortinas.ts';
import { ConfigurarCortina, VistaCortina } from './Cortina';

it('ficha del 05863 en cm con el resultado, la tabla de bordes y las ruedas', () => {
  const html = renderToStaticMarkup(<ConfigurarCortina p={cortina5863A()} cambiar={() => {}} derecha="alzado" />);
  expect(html).toContain('Lona terminada 363 × 321,5 · cortada 382 × 330,5 cm');
  expect(html).toContain('medidas en cm');
  for (const lado of ['Arriba', 'Abajo', 'Izquierda', 'Derecha']) expect(html).toContain(`>${lado}<`);
  expect(html).toContain('116; 232; 348');
  expect(html).not.toContain('(mm)');
});

it('vista del 05591 con 7 ollaos y 3 ruedas', () => {
  const html = renderToStaticMarkup(<VistaCortina puerta={cortina5591A()} />);
  expect((html.match(/class="cortina-ollao"/g) ?? []).length).toBe(7);
  expect((html.match(/class="cortina-rueda"/g) ?? []).length).toBe(3);
});
```

- [ ] **Step 2:** `pnpm exec vitest run src/client/puertas/cortina.test.tsx` → FALLA.

- [ ] **Step 3: Implementar** `src/client/puertas/Cortina.tsx`:

```tsx
import React, { useId } from 'react';
import { SelectField } from '../components/SelectField';
import { InputDecimal } from '../remolques/InputDecimal';
import { calcularPuerta } from '../../puertas/calcular.ts';
import { cambiarBastilla, cambiarLleva, LADOS_CORTINA, medidasCortina, MONTAJES_CORTINA, numeroCortina as n, ollaosCortina, REGLAS_CORTINA, ruedasCortina } from '../../puertas/cortina.ts';
import type { BordeCortina, ConfiguracionCortina, FijacionBorde, LadoCortina, MontajeCortina, Puerta, TipoBastilla } from '../../puertas/tipos.ts';

const NOMBRE_LADO: Record<LadoCortina, string> = { arriba: 'Arriba', abajo: 'Abajo', izquierda: 'Izquierda', derecha: 'Derecha' };
const BASTILLAS: Record<TipoBastilla, string> = { normal: 'Normal', doble: 'Doble', corte: 'Al corte', especial: 'Especial' };
const FIJACIONES: Record<FijacionBorde, string> = { ruedas: 'Ruedas', ollaos: 'Ollaos', atornillado: 'Atornillado a pared', union: 'Unión con otra lona',
  bolsaTubo: 'Bolsa de tubo', velcro: 'Velcro', mordazas: 'Cintas con mordaza', tiraOjetes: 'Tira con ojetes' };

/** Número en cm con coma (la ficha de cortinas va en cm, Iván 04/12/2026). */
function Cm({ titulo, valor, cambiar }: { titulo: string; valor: number | null; cambiar: (v: number | null) => void }) {
  return <label className="field puerta-campo"><span>{titulo}</span><InputDecimal aria-label={titulo} value={valor} onValor={cambiar} /></label>;
}

export function VistaCortina({ puerta: p }: { puerta: Puerta }) {
  if (!p.cortina || !(p.frente > 0) || !(p.alto > 0)) return <p className="puerta-ayuda">Completa el ancho y la caída para ver la lona.</p>;
  const m = medidasCortina(p), ancho = 460, k = ancho / Math.max(m.ancho, 1), alto = Math.min(420, m.caida * k), ky = alto / m.caida;
  const x0 = 40, y0 = 40;
  return <svg className="puerta-svg" viewBox={`0 0 ${ancho + 2 * x0} ${alto + 2 * y0}`} role="img" aria-label="Lona terminada vista por el derecho">
    <rect className="puerta-pano" x={x0} y={y0} width={ancho} height={alto} />
    {ruedasCortina(p).map((x, i) => <circle key={i} className="cortina-rueda" cx={x0 + x * k} cy={y0 - 4} r={4} />)}
    {ollaosCortina(p).map((o, i) => <circle key={i} className="cortina-ollao" cx={x0 + o.x * k} cy={y0 + alto - o.y * ky} r={2.5} />)}
    <text className="puerta-cota-texto" x={x0 + ancho / 2} y={y0 + alto + 24} textAnchor="middle">{n(m.ancho)} cm</text>
    <text className="puerta-cota-texto" x={x0 - 8} y={y0 + alto / 2} textAnchor="end">{n(m.caida)}</text>
    <text className="puerta-ayuda" x={x0 + ancho / 2} y={y0 - 18} textAnchor="middle">Vista por el derecho</text>
  </svg>;
}

export function ConfigurarCortina({ p, cambiar, corte, derecha, vistas }: {
  p: Puerta; cambiar: (p: Puerta) => void; corte?: React.ReactNode; derecha: 'alzado' | 'corte'; vistas?: React.ReactNode;
}) {
  const id = useId();
  const c = p.cortina!, r = calcularPuerta(p), m = medidasCortina(p);
  const set = <K extends keyof Puerta>(k: K, v: Puerta[K]) => cambiar({ ...p, [k]: v, confirmada: false });
  const setC = (cambios: Partial<ConfiguracionCortina>) => cambiar({ ...p, cortina: { ...c, ...cambios }, confirmada: false });
  const setBorde = (lado: LadoCortina, b: BordeCortina) => setC({ bordes: { ...c.bordes, [lado]: b } });
  const ruedas = ruedasCortina(p);
  return (
    <div className="puerta-config-alzado">
      <section className="puerta-config panel panel-vidrio" aria-label="Configurador de cortina">
        <header><h2>Configurador</h2><span>{c.conRiel ? 'Cortina con riel' : 'Cortina sin riel'} · medidas en cm</span></header>
        <fieldset>
          <legend>Lona y medidas</legend>
          <div className="puerta-campos">
            <div className="field puerta-campo"><label htmlFor={`${id}-of`}>OF</label>
              <input id={`${id}-of`} name="of" value={p.of} placeholder="SIN OF" spellCheck={false} onChange={e => set('of', e.target.value)} /></div>
            <Cm titulo="Lonas iguales" valor={p.cantidad || null} cambiar={v => set('cantidad', v ?? 0)} />
            <SelectField label="Medida de" value={c.medidaDe} options={['lona', 'hueco']} optionLabel={v => v === 'lona' ? 'La lona' : 'El hueco'}
              onChange={v => setC({ medidaDe: v as 'lona' | 'hueco' })} />
            {c.medidaDe === 'hueco' && <Cm titulo="Lonas que cierran el hueco" valor={c.lonasEnHueco} cambiar={v => setC({ lonasEnHueco: Math.max(1, Math.round(v ?? 1)) })} />}
            <Cm titulo="Ancho (cm)" valor={p.frente || null} cambiar={v => set('frente', v ?? 0)} />
            <Cm titulo="Caída (cm)" valor={p.alto || null} cambiar={v => set('alto', v ?? 0)} />
            <SelectField label="Montaje del riel" value={c.montaje} options={Object.keys(MONTAJES_CORTINA)} optionLabel={v => MONTAJES_CORTINA[v as MontajeCortina]}
              onChange={v => setC({ montaje: v as MontajeCortina, descuento: REGLAS_CORTINA.descuentos[v as MontajeCortina] })} />
            <Cm titulo="Descuento de caída (cm)" valor={c.descuento} cambiar={v => setC({ descuento: v ?? 0 })} />
            {c.medidaDe === 'hueco' && <Cm titulo="Solape en la unión (cm)" valor={c.solape} cambiar={v => setC({ solape: v ?? 0 })} />}
          </div>
          <p className="puerta-ayuda">{p.frente > 0 && p.alto > 0 ? `Lona terminada ${n(m.ancho)} × ${n(m.caida)} · cortada ${n(m.anchoCorte)} × ${n(m.altoCorte)} cm` : 'Completa el ancho y la caída.'}</p>
        </fieldset>
        <fieldset>
          <legend>Bordes (vista por el derecho)</legend>
          <table className="tabla-compacta">
            <thead><tr><th scope="col">Borde</th><th scope="col">Bastilla</th><th scope="col">Medida</th><th scope="col">Lleva</th></tr></thead>
            <tbody>{LADOS_CORTINA.map(lado => { const b = c.bordes[lado]; return <tr key={lado}>
              <th scope="row">{NOMBRE_LADO[lado]}</th>
              <td><select aria-label={`Bastilla ${NOMBRE_LADO[lado]}`} value={b.bastilla} onChange={e => setBorde(lado, cambiarBastilla(b, e.target.value as TipoBastilla, c.conRiel))}>
                {Object.entries(BASTILLAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
              <td><InputDecimal aria-label={`Medida de la bastilla ${NOMBRE_LADO[lado]} (cm)`} value={b.medida} onValor={v => setBorde(lado, { ...b, medida: v ?? 0 })} /></td>
              <td>{(Object.keys(FIJACIONES) as FijacionBorde[]).filter(f => f !== 'ruedas' || lado === 'arriba').map(f =>
                <label key={f} className="puerta-casilla"><input type="checkbox" checked={b.lleva.includes(f)}
                  onChange={e => setBorde(lado, cambiarLleva(b, f, e.target.checked, c.conRiel))} />{FIJACIONES[f]}</label>)}</td>
            </tr>; })}</tbody>
          </table>
        </fieldset>
        {c.bordes.arriba.lleva.includes('ruedas') && <fieldset>
          <legend>Ruedas</legend>
          <div className="puerta-campos">
            <div className="field puerta-campo"><label htmlFor={`${id}-marca`}>Marca</label>
              <input id={`${id}-marca`} value={c.ruedas.marca} onChange={e => setC({ ruedas: { ...c.ruedas, marca: e.target.value.toUpperCase() } })} /></div>
            <Cm titulo="Cuántas" valor={c.ruedas.cantidad} cambiar={v => setC({ ruedas: { ...c.ruedas, cantidad: Math.max(0, Math.round(v ?? 0)), posiciones: null } })} />
            <label className="puerta-casilla"><input type="checkbox" checked={c.ruedas.doble} onChange={e => setC({ ruedas: { ...c.ruedas, doble: e.target.checked } })} />Ruedas dobles</label>
            <label className="field puerta-campo puerta-campo-ancho"><span>Posiciones desde la izquierda (cm)</span>
              <input aria-label="Posiciones de las ruedas (cm)" defaultValue={ruedas.map(n).join('; ')} key={ruedas.join('|')}
                onBlur={e => { const xs = e.target.value.split(';').map(x => Number(x.trim().replace(',', '.'))).filter(Number.isFinite);
                  setC({ ruedas: { ...c.ruedas, posiciones: xs.length ? xs : null } }); }} /></label>
          </div>
          <p className="puerta-ayuda">Con un lado atornillado, la de la punta a 15 cm y el resto repartidas desde ese lado. Déjalo vacío para que las proponga la web.</p>
        </fieldset>}
        {LADOS_CORTINA.filter(l => c.bordes[l].lleva.includes('ollaos') && c.bordes[l].ollaos).map(lado => { const b = c.bordes[lado], o = b.ollaos!; return <fieldset key={lado}>
          <legend>Ollaos · {NOMBRE_LADO[lado].toLowerCase()}</legend>
          <div className="puerta-campos">
            <div className="field puerta-campo"><label htmlFor={`${id}-${lado}-modelo`}>Modelo</label>
              <input id={`${id}-${lado}-modelo`} value={o.modelo} onChange={e => setBorde(lado, { ...b, ollaos: { ...o, modelo: e.target.value.toUpperCase() } })} /></div>
            <Cm titulo="Del borde (cm)" valor={o.distancia} cambiar={v => setBorde(lado, { ...b, ollaos: { ...o, distancia: v ?? 0 } })} />
            <Cm titulo="Paso máximo (cm)" valor={o.paso} cambiar={v => setBorde(lado, { ...b, ollaos: { ...o, paso: v ?? REGLAS_CORTINA.ollao.paso } })} />
            <Cm titulo="Desde (cm)" valor={o.desde} cambiar={v => setBorde(lado, { ...b, ollaos: { ...o, desde: v ?? 0 } })} />
            <Cm titulo="Hasta (cm, vacío = todo)" valor={o.hasta} cambiar={v => setBorde(lado, { ...b, ollaos: { ...o, hasta: v } })} />
          </div>
        </fieldset>; })}
        {LADOS_CORTINA.filter(l => c.bordes[l].lleva.includes('mordazas')).map(lado => { const b = c.bordes[lado], md = b.mordazas ?? { cantidad: null, largoCinta: REGLAS_CORTINA.largoCinta }; return <fieldset key={`m-${lado}`}>
          <legend>Cintas con mordaza · {NOMBRE_LADO[lado].toLowerCase()}</legend>
          <div className="puerta-campos">
            <Cm titulo="Cuántas (vacío = una por ollao)" valor={md.cantidad} cambiar={v => setBorde(lado, { ...b, mordazas: { ...md, cantidad: v } })} />
            <Cm titulo="Largo de la cinta (cm)" valor={md.largoCinta} cambiar={v => setBorde(lado, { ...b, mordazas: { ...md, largoCinta: v ?? REGLAS_CORTINA.largoCinta } })} />
          </div>
        </fieldset>; })}
        <fieldset>
          <legend>Material y notas</legend>
          <div className="puerta-campos">
            <div className="field puerta-campo"><label htmlFor={`${id}-material`}>Material</label>
              <input id={`${id}-material`} value={p.material} onChange={e => set('material', e.target.value)} /></div>
            <div className="field puerta-campo"><label htmlFor={`${id}-color`}>Color</label>
              <input id={`${id}-color`} value={p.color} onChange={e => set('color', e.target.value)} /></div>
            <Cm titulo="Ancho del rollo (cm)" valor={p.rollo || null} cambiar={v => set('rollo', v ?? 0)} />
          </div>
          <label className="field puerta-campo-ancho"><span>Notas del plano</span>
            <textarea rows={3} value={p.notaPlano ?? ''} onChange={e => set('notaPlano', e.target.value)} /></label>
        </fieldset>
        <div className="puerta-confirmaciones">
          <label className="puerta-casilla"><input type="checkbox" name="confirmada" checked={p.confirmada} onChange={e => cambiar({ ...p, confirmada: e.target.checked })} />
            Confirmado con el pedido: medidas, bordes, ruedas y ollaos</label>
        </div>
      </section>
      <div className="puerta-derecha">
        <div className="puerta-dibujo">{vistas}{derecha === 'corte' && corte ? corte : <VistaCortina puerta={p} />}</div>
        <section className="puerta-avisos panel panel-vidrio" aria-label="Comprobaciones de la cortina">
          <h2>Qué falta o revisar</h2>
          {r.avisos.length ? <ul>{r.avisos.map(a => <li key={a.codigo} className={a.nivel === 'error' ? 'es-error' : ''}>{a.texto}</li>)}</ul> : <p>Todo listo: medidas confirmadas.</p>}
        </section>
      </div>
    </div>
  );
}
```

Añadir a `src/client/puertas/puertas.css` (con los tokens de `src/client/coordina/tokens.css`; comprobar los nombres reales de las variables antes de usarlas):

```css
.cortina-rueda { fill: var(--color-surface, #fff); stroke: var(--color-text, currentColor); stroke-width: 1.5; }
.cortina-ollao { fill: none; stroke: var(--color-danger, #c62828); stroke-width: 1.2; }
```

En `src/client/puertas/PuertasView.tsx`:
- import: `import { ConfigurarCortina } from './Cortina';`, `import { esCortina, espejoCortina } from '../../puertas/cortina.ts';`, `import { nuevaCortina } from '../../puertas/nuevaCortina.ts';`
- en `Configurar`, tras la línea del Saco (79): `if(esCortina(p))return <ConfigurarCortina p={p} cambiar={cambiar} corte={corte} derecha={derecha} vistas={vistas}/>;`
- en el `onChange` del selector «Modelo de puerta» (línea 123): si el valor es `CORTINARIEL` o `CORTINASINRIEL`, `cambiar({...nuevaCortina(v==='CORTINARIEL'),of:p.of,cantidad:p.cantidad})`; si no, lo de ahora.
- en las pestañas (línea 820): etiqueta `esCortina(e.input)?'Lona':…` y, si `esCortina(pedido.elementos[indice].input)`, un botón más junto a «Añadir…»: `<button className="ghost-button" type="button" onClick={()=>{setPedido({...pedido,elementos:[...pedido.elementos,{id:uid(),input:espejoCortina(pedido.elementos[indice].input)}]});setIndice(pedido.elementos.length);}}>Añadir lona en espejo</button>` y que «Añadir puerta» diga «Añadir lona» con `nuevaCortina(...)` del mismo modelo.

En `src/client/puertas/AlzadoPuerta.tsx:131`: `if (esCortina(p)) return <VistaCortina puerta={p} />;`.
En `src/client/puertas/PedidoPuertasDetalle.tsx:118-119`: si `esCortina(puerta)`, `MODELOS_PUERTAS[puerta.modelo]` y medidas `${n(frente)} × ${n(alto)} cm` (en cm, sin pasar por `medidaPuerta`).

- [ ] **Step 4:** `pnpm exec vitest run src/client/puertas/cortina.test.tsx` → PASA. Después `pnpm exec vitest related --run src/client/puertas/PuertasView.tsx` → PASA.
- [ ] **Step 5: Commit.**

```bash
git add src/client/puertas/Cortina.tsx src/client/puertas/cortina.test.tsx src/client/puertas/PuertasView.tsx src/client/puertas/AlzadoPuerta.tsx src/client/puertas/PedidoPuertasDetalle.tsx src/client/puertas/puertas.css
git commit -m "feat(cortina): ficha en cm con bordes editables, ruedas, ollaos y lona en espejo"
```

### Task 8: Validación con los dos pedidos

**Files:**
- Create: `tmp/riel/validar/comparar-5591.mjs` (fuera de git)

- [ ] **Step 1: Pruebas del cambio.** `pnpm test:cambios && pnpm typecheck && pnpm lint:cache` → todo verde. Añadir por ruta `src/puertas/cortina*.test.ts src/puertas/planoCortina.test.ts` si `--changed` no las coge.
- [ ] **Step 2: Comparar capa a capa con Jaime.** Generar el DXF del corte del 05591 con `generarCortePuertas` en un script de `tmp/riel/validar/` y compararlo con `tmp/riel/dxf/AR2605591.dxf` (leído con `scripts/lib/leer-dxf.mjs`): tabla por capa (DISCO1 piezas y medidas, ROTULADOR ollaos y letras) de lo que falta o sobra. Esperado: mismas piezas 153,5 × 250 y 153,5 × 58 por lona, 14 ollaos y ≤ 4,23 m.
- [ ] **Step 3: Pantalla.** Arrancar la instancia aislada (`bash .claude/skills/running-toldos-testar/start-isolated.sh`, comprobar `/api/health`: `simulationMode` true y `fileWritesEnabled` false), abrir el AR.26.05863 (o crearlo a mano con las medidas de `cortina5863A/B`) y hacer capturas en claro y oscuro a 1280×720 y 1600×1000 en `tmp/ui-audit/cortina-riel/`. Mirarlas. Apagar la instancia al terminar.
- [ ] **Step 4: Antes de subir a main** (solo quien sube, tras `git pull --rebase`): `pnpm test:completo && pnpm typecheck && pnpm lint && pnpm exec vite build`.
- [ ] **Step 5:** Informe a Iván con capturas, la tabla de la comparación del 05591 y las piezas del 05863. Iván genera y revisa el 05863 en la web desplegada; los agentes no despliegan.

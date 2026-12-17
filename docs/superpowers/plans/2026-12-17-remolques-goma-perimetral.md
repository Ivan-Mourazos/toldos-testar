# Goma perimetral de remolques: plan de implementación

> **Para agentes:** sigue las tareas en orden y marca los pasos (`- [ ]`). Pruebas primero (TDD).
> Lee `AGENTS.md` antes de empezar.

**Objetivo:** cada lona, baquetón y remolque de ganado dice qué goma elástica lleva en el contorno
y cuántos metros se mandan (perímetro + 1 m, al medio metro de arriba, editable a mano).

**Diseño aprobado:** `docs/superpowers/specs/2026-12-17-remolques-goma-perimetral-design.md`.

**Arquitectura:** el cálculo es puro y ya está hecho en `src/remolques/calc/goma.ts`. Esa es la
**tarea 0, el contrato**, y no se cambia sin avisar al coordinador. El servidor da la lista de
gomas de RPS. El importador de RPS propone la goma, la validación la exige en los elementos nuevos,
la hoja de taller la imprime, la ficha del cliente la recuerda y los formularios la eligen.

**Tecnología:** TypeScript, vitest y React 19, con las piezas de `src/client/remolques/Campos.tsx`
y `src/client/coordina/`.

## Reglas comunes

- Textos de la interfaz en castellano llano y decimales con coma (`toLocaleString('es-ES')`).
- RPS es solo lectura (`SELECT`). Nunca se arranca la web con el `.env` real: solo
  `start-isolated.sh`.
- No se toca la paridad de remolques (`src/remolques/paridad-produccion.test.ts`,
  `src/client/remolques/resultados-paridad.test.tsx`) ni sus fixtures. `paridad-hoja.test.ts`
  tiene que seguir pasando sin cambiar sus fixtures.
- Los pedidos sin el campo `goma` (anteriores al 17/12/2026) no lo piden ni sacan la fila en la
  hoja.
- Pruebas por ruta: `pnpm exec vitest run <ruta.test>`. Nunca `pnpm test` sin filtro.
- Sin commits, push ni despliegue: el coordinador integra.

## Tarea 0 (hecha por el coordinador): el contrato

- `src/remolques/calc/goma.ts`: `GomaElegida`, `Goma`, `SIN_GOMA`, `GOMAS_SEED`,
  `esGomaPerimetral`, `gomaDesdeArticulo`, `nombreGoma`, `ordenarGomas`, `perimetroGoma`,
  `redondearMedioMetro`, `metrosGomaCalculados`, `metrosGoma` y `textoGomaHoja`.
- `goma?: GomaElegida` en `LonaInput`, `BaquetonInput` y `GanadoInput`. `emptyLona`,
  `emptyBaqueton` y `emptyGanado` crean `goma: { codigo: "" }`.
- Pruebas: `src/remolques/calc/__tests__/goma.test.ts` (15 en verde). Las 857 pruebas
  relacionadas con `entradas-vacias.ts` siguen en verde.
- Ruta del servidor (la hace la tarea 1 y la usa la interfaz): `GET /api/remolques/gomas` →
  `{ gomas: Goma[], origen: "rps" | "semilla" }`.
- Campos de error de la validación: `goma` (sin elegir) y `gomaMetros` (metros a mano no
  válidos o que faltan).

## Parte A: núcleo (un responsable)

### Tarea 1: lista de gomas de RPS y ruta

**Archivos:** crear `src/remolques/gomas.ts` y `src/remolques/__tests__/gomas.test.ts`
(o junto a `materiales.test.ts`, según la convención). Modificar `src/server.js`, junto a
`/api/remolques/materiales`.

- `filasAGomas(rows: { CodArticle: string; Description: string; Unidad: string }[]): Goma[]` filtra
  con `esGomaPerimetral` y construye con `gomaDesdeArticulo`, ordenado con `ordenarGomas`.
- `getGomasConOrigen(): Promise<{ gomas: Goma[]; origen: "rps" | "semilla" }>` hace un SELECT de
  solo lectura. Toma el pool de `getRpsPool()` de `src/remolques/rps/pool.ts`, como
  `materiales.ts`. La consulta es la de `searchRpsArticles` en `src/rpsCatalog.js`:
  `STKArticle` + `GENMeasureUnit` por `IDUnitQuantityWarehouse`, empresa 001, activos y
  `Description LIKE 'GOMA ELASTICA%'`. Caché de 1 h. Si no hay pool, o RPS falla y no hay caché,
  devuelve `GOMAS_SEED` con `origen: "semilla"`.
- Pruebas: `filasAGomas` con las descripciones reales del diseño (5 que entran y las planas, la
  de nudo y la de unidades que no). La semilla cuando no hay pool.

### Tarea 2: goma propuesta desde RPS

**Archivos:** crear `src/remolques/rps/goma-rps.ts` y `src/remolques/rps/__tests__/goma-rps.test.ts`.
Modificar `src/remolques/rps/aplicar-linea.ts` (`crearInputDesdeRps`) y, si hace falta,
`src/remolques/rps/types.ts` o `pedido-rps.ts`, para que la línea conserve su código de artículo
y su texto.

- `gomaEnTexto(texto: string, gomas: Goma[]): string | null` reconoce «GOMA [ELASTICA] COLOR DE N
  MM», «GOMA ELASTICA NEGRA DE 6MM», «GOMA BLANCA DE 6 MM». BLANCA y BLANCO son blanco, y NEGRA y
  NEGRO son negro. Devuelve el código solo si existe en `gomas`. Sin color o sin grosor, null.
- `gomaDeLineasPedido(codigosArticulo: string[], gomas: Goma[]): string | null` devuelve el código
  si entre las líneas hay exactamente una goma distinta de la lista. Con ninguna o con varias,
  null.
- En `crearInputDesdeRps`: `goma: { codigo: gomaEnTexto(textoDeLaLinea) ?? gomaDeLineasPedido(...)
  ?? "" }`. Nunca se toman los metros de RPS. La lista es la de la ruta, o `GOMAS_SEED` si no
  llega.
- Pruebas con las frases reales del diseño. El texto manda sobre la línea de artículo. Con dos
  gomas distintas en el pedido no se elige ninguna.

### Tarea 3: validación

**Archivos:** modificar `src/remolques/pedidos/validar-planteamiento.ts` y sus pruebas en
`src/remolques/pedidos/__tests__/`.

Para los tres tipos, incluido el de ganado (que hoy vuelve antes), y solo si `input.goma` existe:
- `codigo === ""` → `goma`: «Elige la goma del contorno o marca “Sin goma”.»
- `metrosManual` presente y no positivo → `gomaMetros`: «Escribe los metros de goma o vuelve a
  los calculados.»
- Goma elegida (no `SIN_GOMA`) y `metrosGoma(input) == null` (Cal por medidas sin metros a mano)
  → `gomaMetros`: «Escribe los metros de goma: en Cal por medidas no se calculan.»
- Sin el campo `goma`: ningún error nuevo.

### Tarea 4: hoja de taller

**Archivos:** modificar `src/remolques/hoja/datos-hoja.ts` (`hojaLona`, `hojaBaqueton` y
`hojaGanado`, en su grupo «ACABADOS» o «ACABADOS DE CAL») y las pruebas de
`src/remolques/hoja/__tests__/datos-hoja.test.ts`.

- `{ etiqueta: "GOMA", valores: [textoGomaHoja(i, GOMAS_SEED)] }` solo si el texto no es null.
- En ganado, la fila va en el grupo de acabados que ya existe en cada modelo (el de stock no).
  Si no hay ninguno, se añade «ACABADOS» con solo la goma.
- Pruebas: la fila en los tres tipos, «SIN GOMA», el total con cantidad 2 y ninguna fila sin el
  campo. `paridad-hoja.test.ts` en verde sin tocar fixtures.

### Tarea 5: ficha del cliente

**Archivos:** modificar `src/remolques/clientes/tipos.ts` (`goma?: string` en la ficha, solo el
código), `src/remolques/clientes/aplicar.ts`, `src/client/remolques/guardarEnFicha.ts` y sus
pruebas.

- Al aplicar la ficha, si `input.goma?.codigo === ""` y la ficha tiene goma, se pone su código.
  Nunca se pisa una goma ya elegida (por RPS o a mano) ni se tocan los metros.
- «Guardar en la ficha» incluye la goma elegida (también `SIN_GOMA`), pero no los metros.
- Pruebas en `src/remolques/clientes/__tests__/aplicar.test.ts` y en `guardarEnFicha.test.ts`.

## Parte B: interfaz (otro responsable)

### Tarea 6: elegir la goma en los formularios

**Archivos:** crear `src/client/remolques/CampoGoma.tsx` y `src/client/remolques/CampoGoma.test.tsx`.
Modificar `FormularioLona.tsx`, `FormularioBaqueton.tsx` y `FormularioGanado.tsx`, en la misma
fila que `CampoMaterial`. Modificar también `useRemolques.ts` (cargar `/api/remolques/gomas`) y
el sitio que pasa `materiales` a los formularios, para pasar también `gomas`.

- `CampoGoma({ value, gomas, metrosCalculados, error, errorMetros, onChange })`:
  - Desplegable con «Elige la goma…» (valor ""), «Sin goma» (`SIN_GOMA`) y cada goma con
    `nombreGoma`.
  - Al lado, la casilla «Metros» (`InputDecimal`). Sin valor a mano muestra
    `metrosCalculados(input)` como valor por defecto. Al escribir guarda `metrosManual`, y se ven
    la marca «a mano» y el botón «Volver a la calculada», que quita `metrosManual`.
  - Con «Sin goma» o sin elegir, la casilla de metros se desactiva.
  - Con `cantidad > 1`, debajo, en texto pequeño: «27 m en total».
  - Si `value` es undefined (pedido antiguo), se muestra igual, con «Elige la goma…», y al elegir
    se crea el campo.
- `useRemolques`: carga las gomas igual que los materiales. Si la ruta falla o aún no existe,
  usa `GOMAS_SEED`.
- Pruebas (Testing Library, como `material-pantalla.test.tsx`): elegir goma, escribir metros a
  mano y volver a los calculados, «Sin goma» desactiva los metros, error visible en `goma` y
  `gomaMetros`, y total con cantidad 2.
- Estilo: piezas de `Campos.tsx` y tokens de `src/client/coordina/`, sin decoración. Solo
  escritorio.
- Capturas con Playwright en la instancia aislada (`start-isolated.sh`, puerto libre), en claro y
  oscuro, a 1280×720 y 1600×1000, en `tmp/ui-audit/goma-perimetral/`: un formulario de lona con
  goma elegida y metros a mano.

## Integración (coordinador)

1. Revisar el diff de cada parte frente a este plan.
2. Integrar en `main`, en local y sin commit.
3. Ejecutar `pnpm test:cambios && pnpm typecheck && pnpm lint:cache`, más las rutas de
   `paridad-hoja.test.ts` y las de los formularios.
4. Comprobar de punta a punta en la instancia aislada: obtener un pedido simulado, elegir goma,
   ver la hoja en la vista previa y hacer capturas.

# Bolsas, entrega 1: biblioteca de referencias

> **Para agentes:** se ejecuta en una sola sesión con superpowers:executing-plans, prueba primero.

**Objetivo:** dar las piezas exactas de cada BR2, CAC y BN, y su corte individual en DXF y CMT.

**Cómo:** `src/bolsas` es dominio puro, en milímetros. Las BR2 y la cordura salen de un JSON extraído de los ficheros de la
máquina; el cuerpo y los discos de CAC y BN se calculan. El DXF lo escribe `escribirDxf2004` y el CMT, `dxfACmt`.

## Condiciones

- No se escribe fuera de `tmp/`. `maqcorte` y `Oficina Tecnica` son de solo lectura.
- Capas: `DISCO1` corte, `ROTULADOR` marcas, `texto` rótulos.
- Textos en castellano, medidas de la hoja en cm con coma.
- Sin commit ni push hasta que Iván lo pida.

## Tareas

### 1. Referencias y patrón (`referencia.ts`, `patron.ts`)

- `leerReferencia(codigo: string): Referencia | null` con los códigos de RPS (`CAC45CM50CM`, `CAC45CM85C`,
  `BR265X40:60CM`).
- `nombreReferencia(r: Referencia): string` → `CAC45H50`, `BR2-65X40H60`.
- `patronDePedido({ cliente, textos }): { patron: Patron; motivo: string }`.
- Pruebas: los códigos de los dos pedidos de arranque, uno ajeno (`TRAMEX` → `null`), EROM, Acciona, Mantewind con
  `3102173304`, Batic con `P1647-26`.

### 2. Patrones extraídos (`scripts/bolsas/extraer-patrones.mjs` → `src/bolsas/patrones.json`)

- Lee los DXF copiados en `tmp/bolsas/maq`, separa las piezas por líneas que se tocan y guarda cada una con origen en su
  esquina inferior izquierda: contorno a 5 mm y marcas a 1 mm.
- Las BR2 sin fichero salen de la hermana de otro alto, moviendo 50 mm los extremos, y llevan `deducida`.

### 3. Piezas (`piezas.ts`)

- `piezasBolsa(r: Referencia, patron: Patron): { piezas: PiezaBolsa[]; herrajes: Herrajes; avisos: string[] }`.
- Pruebas: medidas de cuerpo, discos y cordura contra los ficheros de la máquina y contra pedidos fabricados.

### 4. Corte individual (`individual.ts`)

- `corteIndividual(r, patron): { nombre: string; dxf: string; entidades: EntidadesPuertas; avisos: string[] }`.
- Pruebas: solo capas del bot, mismas longitudes de corte que el fichero de la máquina, y CMT sin dudas.

### 5. Contraste y muestras (`scripts/bolsas/contrastar.mjs`)

- Compara toda la biblioteca con los 68 ficheros de la máquina y con los cortes reales de `tmp/bolsas`.
- Deja DXF, CMT y láminas para Iván en `tmp/bolsas/biblioteca`.

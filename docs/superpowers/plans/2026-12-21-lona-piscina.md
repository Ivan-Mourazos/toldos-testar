# Lona piscina — plan de implementación

> **Para quien lo ejecute:** usar superpowers:subagent-driven-development o superpowers:executing-plans, tarea a tarea.

**Objetivo:** que la web haga la lona de piscina entera: ficha, plano DWG, corte y reserva en RPS.

**Arquitectura:** sección propia (`src/piscinas/`, `src/client/piscinas/`, `kind: 'piscinas'`). El cálculo es puro y sin E/S;
el plano, el servidor y la pantalla solo lo consumen. Son tres entregas y cada una se prueba sola.

**Diseño:** `docs/superpowers/specs/2026-12-21-lona-piscina-design.md`. Reglas: `docs/modelos/piscinas.md`.

## Reglas para todas las tareas

- Medidas en cm; ML y cinta en metros solo en materiales. TypeScript con imports `.ts`, sin dependencias nuevas.
- Textos y comentarios en castellano llano, coma decimal, sin citar el Excel. Cada aviso dice qué falla y cómo seguir.
- Prueba primero; solo `pnpm exec vitest run <ruta>`. Antes de commit: `pnpm test:cambios && pnpm typecheck && pnpm lint:cache`.
- No arrancar la web con el `.env` real. RPS, solo `SELECT`. Nada de despliegues.

## Entrega 1 · Cálculo (`src/piscinas/`)

Contrato: `src/piscinas/tipos.ts`.

### Tarea 1 · Contornos — `geometria.ts`
- [x] `contornoForma(forma): { puntos: Punto[]; avisos: AvisoPiscina[] }`: esquinas en sentido antihorario con A en (0,0) y AB
  horizontal. El polígono se levanta por triángulos desde A. Triángulo imposible → error; diagonal extra a más de 1 cm → aviso.
- [x] `desplazar(puntos, d): Punto[]`: lados paralelos a distancia `d` (positivo hacia fuera), esquinas en la intersección.
- [x] Pruebas: rectángulo; polígono del AR.26.05710; escalonado del AR.26.05207 con A en la esquina entrante; no cierra.

### Tarea 2 · Mordazas — `amarres.ts`
- [x] `intermediasPorLado(lado, distancia) = max(0, ⌈lado/distancia⌉ − 1)` y `puntosAmarre(hecha, amarre)`: contorno a 2 cm hacia
  dentro, esquinas en sus vértices e intermedias repartidas por igual. Un número escrito manda.
- [x] Pruebas: 5269 → 36, 3912 → 38, 4000 → 42, 4665 → 36 + 4 esquinas, 5710 con 6-6-6-7-9-9 → 49 en total.

### Tarea 3 · Paños — `panos.ts`
- [x] `repartosPanos(corte, rollo, esRectangulo): RepartoPanos[]`, el propuesto primero. Bandas del ancho del rollo con solape 2.
- [x] Primero el que menos lona gasta (Iván, 22/12/2026); el habitual (`corto` en rectángulos, `lado` en polígonos) queda como opción 2
  si otro (`largo`, `libre`) ahorra.
- [x] Colocación en el rollo: orden y medio giro de cada paño que menos lona gasta, encajando los extremos oblicuos. Nunca en espejo
  (la lona tiene derecho y revés). El último paño estrecho puede ir girado un cuarto.
- [x] Pruebas: 5269 → 4 × 476 = 1904; 4000 → 5 × 559; 5434 → 6 × 735 y 3 × 1297; 5207 → ≈ 1928; 5710 → como mucho 3000;
  ningún paño se sale del rollo ni pisa a otro, y cada uno conserva su superficie.

### Tarea 4 · Cálculo completo — `calcular.ts`
- [x] `calcularPiscina(ficha): CalculoPiscina` une las anteriores: hecha = hueco + aumento, corte = hecha + 4,5.
- [x] Avisos: medidas sin rellenar, lona sin elegir, lado más corto que dos distancias de mordaza, rejilla que no cabe en su lado.

### Tarea 5 · Materiales y nota — `materiales.ts`, `nota.ts`
- [x] `materialesPiscina(ficha, calculo): MaterialPiscina[]` con la tabla «Reserva» del diseño.
- [x] `notaFabricacion(ficha, calculo): string[]`, un renglón por elemento, con el texto de la oficina del apartado «Plano».

### Tarea 6 · Lectura del pedido — `pedido.ts`
- [x] `nuevaPiscina(): FichaPiscina` con los valores por defecto del diseño y `leerPedidoPiscinas(valor: unknown): PedidoPiscinas`,
  que valida los datos que llegan de fuera y da un error claro que nombra la lona («Lona B: …»).

## Entrega 2 · Plano y corte

Plan propio al cerrar la 1. Piezas localizadas:
- Dibujo: `LienzoEnrollable` (`src/puertas/planoEnrollable.ts`) y `src/puertas/planoCortina.ts` como ejemplo de producto sencillo.
- DWG con cajetín y presentaciones: `src/puertas/planoTaller.ts` (`escribirPlanoTaller`), `src/domain/corteLona/cajetin.js`.
- Corte: `CortePuertas` y `src/puertas/corteEnPlano.ts`; opciones excluyentes, `src/puertas/opcionesRestos.ts`.
- La colocación común (`colocacionTetris.ts`) solo admite rectángulos: el corte usa `RepartoPanos.enRollo`.
- **Vista de empates** (Iván, 22/12/2026, como la de Jaime en el AR.26.05710): `dibujarEmpates` en `src/piscinas/empates.ts`, ya hecha.
  Va en el DWG junto al corte: rollos en amarillo (capa `borrar`) sobre el contorno, nombre de cada paño y número de cada empate.
  Los números (ROTULADOR, 1 cm) los pinta la máquina para saber empatar; no hace falta leerlos en papel. `numerosEmpate` da su sitio
  y su giro en cada paño del rollo. Los paños llevan también su nombre y su trozo de rejilla. Si hay opción 2, su propia vista. Fuera del recuadro
  CORTE, para que no llegue a la máquina.
- Cierre: comparar capa a capa con los DWG del 5269 y el 5710.

## Entrega 3 · Servidor, reserva y pantalla

Plan propio al cerrar la 2. Puntos de enganche:
- `src/puertas/flujo/servicio.ts` (1.013 líneas) está atado a Puertas por `generarCortePuertas`, `escribirPlanoPuertas`,
  `leerPedidoPuertas` y stock: extraer esas funciones a un parámetro de producto en vez de copiarlo.
- Números de entrega (`src/entregas.js`, `inicioSerie`), adjuntos (`src/entregasRps.js`), exclusión entre productos y rutas (`src/server.js`).
- Bandeja y menú: `src/client/ordersInbox.ts`, `src/client/modelosInicio.ts`, `src/client/App.tsx`, `src/client/borradores.ts`.
- Pantalla del polígono: con esquinas hacia dentro, los lados y las diagonales desde A pueden dar otra forma sin que se note
  (una U, por ejemplo). Pedir que A sea la esquina que entra, enseñar el dibujo al lado y, si entra más de una esquina, exigir
  una diagonal de comprobación.
- La reserva en RPS escribe datos: se prueba simulada y se activa solo con el visto bueno de Iván.

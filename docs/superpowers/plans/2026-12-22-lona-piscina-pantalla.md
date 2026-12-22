# Lona piscina · Entrega 3: servidor, reserva y pantalla

> **Para agentes:** usar superpowers:executing-plans tarea a tarea. Cada paso lleva su casilla.

**Objetivo:** meter una lona de piscina en la web, guardarla, revisarla, mandar el corte y dejar la reserva preparada, como en Puertas.

**Cómo:** el servicio de pedidos de Puertas (guardar, borrador del DWG, confirmar corte, aprobación en CoordinaOT, producción, papelera)
recibe el producto como parámetro y Piscinas lo usa sin copiarlo. La pantalla es propia, `src/client/piscinas/`, con las piezas de
CoordinaOT. La vista previa es la hoja real del DWG, no otro dibujo.

**Base:** entregas 1 y 2 (`src/piscinas/`, commit `ea06a3a8`). Diseño: `docs/superpowers/specs/2026-12-21-lona-piscina-design.md`.

## Reglas para todas las tareas

- Lo que hace Puertas no cambia: sus pruebas pasan **sin tocarlas**.
- `ENABLE_PISCINAS` apagado por defecto: se puede subir a `main` sin que nadie lo vea. La instancia aislada lo enciende.
- `ENABLE_PISCINAS_RESERVA` apagado por defecto: calcula y enseña la reserva, pero no escribe el XLS. Lo enciende Iván.
- RPS solo `SELECT`. Nada se escribe fuera de `tmp/`. Nunca con el `.env` real.
- Medidas en cm con coma decimal. Textos en castellano llano. Solo escritorio, 1280×720 a 1920, claro y oscuro.
- Pruebas primero. Commits locales; subir, solo Iván lo decide.

## Contratos (se fijan antes de repartir)

```ts
// src/flujoPedidos/producto.ts — lo que cambia de un producto a otro
export interface ProductoFlujo<P extends PedidoFlujo, C> {
  tipo: 'puertas' | 'piscinas';
  tipoPlano: 'plano-puertas' | 'plano-piscinas';
  textos: { deProducto: string; revisa: string };            // «de puertas», «las puertas»
  leer(valor: unknown): Pick<P, 'schemaVersion' | 'kind' | 'orderCode' | 'elementos'>;
  calcular(pedido: P, opciones?: { ofStockSacos?: string }): C & {
    avisos: { nivel: 'error' | 'aviso'; texto: string }[];
    archivo: { nombre: string; dxf: string } | null };
  escribirPlano(datos: { pedido: P; calculado?: C; ofStockSacos?: string;
    cabecera: { cliente: string; tecnico: string; revisor: string; fecha: string } }): string;
  ofs(pedido: P): { letter: string; of: string }[];          // para CoordinaOT
  ofsStock(pedido: P): string[];
  materiales(calculado: C): { of: string; codigo: string; cantidad: number; unidad: string }[];
  lineasLona(calculado: C, ofs: string[]): LineaLona[];
  lonasPorElegir(calculado: C, ofs: string[]): unknown[];
  resumir(pedido: P): { modelos: string[]; elementos: ResumenElemento[] };
  nombres(pedido: P): { one: string; many: string; none: string; femenino: boolean };
  /** Archivos de la reserva; Puertas no tiene. */
  reserva?(pedido: P, calculado: C): { of: string; materials: { code: string; quantity: number; unit: string }[] }[];
}

// src/piscinas/flujo/tipos.ts
export interface PedidoPiscinasGuardado extends PedidoFlujo { kind: 'piscinas'; elementos: { id: string; input: FichaPiscina }[] }

// Añadido a FichaPiscina: cantidades corregidas a mano por código; sin la clave, la calculada.
materialesAMano?: Record<string, number>;
```

| Ruta | Qué hace |
| --- | --- |
| `GET /api/piscinas/rps-pedido?numero=` | `{ pedido: { numero, fecha, cliente, lonas: FichaPiscina[], avisos } \| null }` |
| `GET /api/piscinas/lonas` | Lonas de piscina activas en RPS: `{ codigo, nombre, rollo }[]` |
| `POST /api/piscinas/vista` | `{ pedido, cabecera }` → `{ hojas: string[], avisos, materiales, repartos }`; `hojas` son las del DWG en SVG |
| `/api/piscinas/pedidos…`, `borrador-corte…`, `borradores…` | Las mismas que `/api/puertas/…`, con las mismas respuestas |

## Reparto

| Parte | Tareas | Quién |
| --- | --- | --- |
| Servicio común y servidor | 1 a 4 | Codex |
| Pantalla | 5 y 6 | Gemini, en otra carpeta, contra las rutas de arriba |
| Reserva, integración, capturas y revisión de los dos | 7 y 8 | Claude |

Antes de lanzar se consultan cuotas y perfiles. La tarea 1 va primero y sola: todo lo demás se apoya en ella.

## Tarea 1 · El servicio de pedidos admite otro producto

**Archivos:** crear `src/flujoPedidos/{producto,servicio}.ts`; dejar `src/puertas/flujo/servicio.ts` como envoltorio
(`crearServicioPedidosPuertas(deps) = crearServicioPedidos(productoPuertas, deps)`); crear `src/puertas/flujo/producto.ts`.

- [ ] Ejecutar `pnpm exec vitest run src/puertas/flujo` y anotar el número de pruebas: es la referencia.
- [ ] Prueba nueva `src/flujoPedidos/servicio.test.ts`: con un producto de mentira cuyo `calcular` da un error, `guardar` responde
  «Antes de guardar, resuelve las comprobaciones: …» y no llama a `almacen.guardar`; sin error, guarda con `kind` del producto.
- [ ] Mover el servicio y sustituir los usos de `leerPedidoPuertas`, `generarCortePuertas`, `escribirPlanoPuertas`, `materialesPuertas`,
  `lineasLonaPuertas`, `lonasPorElegirPuertas`, `elementosAprobacion`, `ofsStockPuertas` y `nombresElementosPuertas` por los del producto.
- [ ] Igual con `archivos.ts` (plano), `cadPaginas.ts`, `borradores.ts` y `rutasPedidos.ts`: la ruta base y el tipo, por parámetro.
- [ ] Mismas pruebas de Puertas que al principio, en verde y sin cambiarlas. Commit.

## Tarea 2 · Piscinas en el servidor

**Archivos:** crear `src/piscinas/flujo/{tipos,producto,rutas}.ts` y sus pruebas; modificar `src/server.js`, `src/config.js`,
`src/deploymentFeatures.js`, `src/entregas.js`, `src/entregasRps.js`, `.claude/skills/running-toldos-testar/start-isolated.sh`.

- [ ] `productoPiscinas` sobre `leerPedidoPiscinas`, `generarCortePiscinas`, `escribirPlanoPiscinas` y `materialesPiscina`.
- [ ] Pedidos en la subcarpeta `piscinas` de la carpeta interna, como Puertas. Series de entrega como Puertas (-10):
  `inicioSerie` y el patrón de adjuntos reconocen `piscinas`.
- [ ] Un número es de un solo producto: toldos, remolques, puertas y piscinas se comprueban entre sí en los dos sentidos.
- [ ] Apagado: la lista responde vacía y lo demás 404 «Las piscinas están en pausa: todavía se están preparando.»
- [ ] Prueba de punta a punta con el AR.26.05269: guardar → borrador → confirmar → producción en `tmp/`; el DXF que sale tiene
  las 152 medias vueltas de CUTTER y mide 17,52 ML en la opción 1.
- [ ] Commit.

## Tarea 3 · Leer el pedido de RPS y las lonas

**Archivos:** crear `src/piscinas/rps.ts` y `src/piscinas/lonas.ts` con pruebas; rutas en `src/piscinas/flujo/rutas.ts`.

- [ ] `piscinasDesdeRps(lineas): { lonas: FichaPiscina[]; avisos: string[] }`. Solo `PISCINARECOVER` y `PISCINARECORD`: OF, cantidad
  y texto a las notas. Medidas solo si el texto trae un único par claro; si no, a cero y aviso «Escribe las medidas de la hoja».
  Pruebas con textos reales de `docs/modelos/piscinas-casos.md`.
- [ ] `lonasPiscina(filas)`: Recover, NS86 de piscina y Pool, con su ancho leído del código y la descripción; sin ancho no se ofrece.
- [ ] `POST /api/piscinas/vista`: hojas con `htmlPresentaciones` sobre el DXF de `escribirPlanoPiscinas`. Con medidas a medias responde
  200 con los avisos y sin hojas; nunca 500.
- [ ] Commit.

## Tarea 4 · Stock de lona

- [ ] `lineasLona`: los ML de la opción elegida o, si no se eligió, de la que menos gasta; nunca la suma de las dos.
  Prueba: 5434 pide 38,91 ML, no 83,01.
- [ ] «Sin stock» y «Comprobar de nuevo» con la mecánica de siempre. Commit.

## Tarea 5 · Ficha

**Archivos:** crear `src/client/piscinas/{PiscinasView,FichaPiscina,CamposPoligono,VistaPiscina}.tsx`, `guardarPiscinas.ts`, `piscinas.css`.

Quién la usa: el técnico con la hoja «LONA PISCINA» delante. Acción principal: Guardar. Primero ve la hoja del DWG.

- [ ] Ficha a la izquierda en el orden del papel (Lona y medidas · Amarre · Extras · Notas) y hoja a la derecha. Una pestaña por lona.
- [ ] Polígono: tabla de lados AB, BC… y diagonales desde A, con el dibujo al lado para ver que la forma es la buena. Con más de una
  esquina hacia dentro pide una diagonal de comprobación. Mordazas por lado: la calculada en gris, editable.
- [ ] Reparto: «Menos lona · 17,52 ML» y «Paños al lado corto · 19,04 ML», o las dos en el DWG.
- [ ] Errores junto a su campo; los avisos, solo los que piden algo. Pruebas con Testing Library: coma decimal, cambio de forma sin perder
  lo escrito, y mensaje de diagonal que no cuadra.
- [ ] Commit.

## Tarea 6 · Menú, bandeja y pedido guardado

**Archivos:** `SelectorProducto.tsx`, `InicioProductos.tsx`, `modelosInicio.ts`, `App.tsx`, `ordersInbox.ts`, `OrdersInbox.tsx`, `listaPedidos.ts`,
`enlacePedido.ts`, `ReviewsView.tsx`, `buscadorPedidos.ts`, `formularioGuardado.ts`; crear `src/client/piscinas/PedidoPiscinasDetalle.tsx`.

- [ ] «Piscinas» en el inicio y como filtro de Pedidos, solo con el producto activo. «Buscar pedido» lleva a Piscinas si RPS trae su artículo.
- [ ] Pedido guardado con las piezas comunes: cabecera, Editar, Producción, corte, historial y papelera.
- [ ] Borradores, Reutilizar datos y aviso al salir con cambios. Commit.

## Tarea 7 · Reserva en RPS, simulada

**Archivos:** crear `src/piscinas/flujo/reserva.ts` y prueba; `src/client/piscinas/MaterialesPiscina.tsx`.

- [ ] `reservaPiscinas(pedido)`: un bloque por OF con `materialesPiscina`, sumando códigos repetidos, y el XLS con `buildOfWorkbook`,
  el mismo de toldos. Prueba: 5269 da 40 piquetes, 26,68 m de tira y 17,52 m de lona.
- [ ] Lo que no tiene código (gancho San Cristóbal, goma que no es de 8) no va al XLS: sale en la lista como «Resérvalo a mano en RPS».
- [ ] Tabla de materiales con la cantidad editable (`materialesAMano`) y vuelta a la calculada.
- [ ] Al pasar a producción con `ENABLE_PISCINAS_RESERVA` apagado, la respuesta dice «Reserva en simulación: no se ha escrito en RPS» y
  **la carpeta de RPS queda vacía** (prueba). Encendido, escribe un XLS por OF y pregunta antes de sustituir.
- [ ] Commit.

## Tarea 8 · Cierre

- [ ] Poner la rama al día con `origin/main` (merge) y resolver lo de `opcionesRestos.ts` si choca.
- [ ] Instancia aislada: 5269, 5710, 5207, una con goma y una con dos lonas, de principio a fin. Capturas en claro y oscuro, 1280×720 y
  1600×1000, en `tmp/ui-audit/piscinas/`, miradas una a una.
- [ ] Recorrer en la misma instancia un pedido de Puertas entero: es lo que más se ha tocado.
- [ ] `pnpm test:completo`, `pnpm typecheck`, `pnpm lint` y `pnpm exec vite build`.
- [ ] Enseñar las capturas a Iván. Subir y encender, solo con su visto bueno.

## Fuera

Curvas, escalera romana y formas libres; rejilla quebrada (se retoca en ZWCAD); encender la reserva real.

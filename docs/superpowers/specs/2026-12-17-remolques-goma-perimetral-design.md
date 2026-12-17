# Remolques: goma perimetral (diseño, 17/12/2026)

Aprobado por Iván el 17/12/2026. Cada lona de remolque, baquetón y remolque de ganado dice
qué goma elástica lleva en el contorno y cuántos metros hay que mandar.

## Qué es la goma perimetral

Es el cordón elástico que pasa por los ollaos del borde y baja a los ganchos del cajón
(`docs/remolques/cierres-y-acabados.md`, «Sujeción al remolque»). Es otra cosa que la
recogida «GOMA» de las esquinas. También es otra cosa que la goma fruncida de Cal, que sigue
como está.

## Qué goma

- Un desplegable con las gomas elásticas de RPS que son cordón redondo y se miden en
  metros. Se reconocen por la descripción `GOMA ELASTICA :COLOR :NMM` y la unidad `METROS`.
  Quedan fuera las planas (`PLANA`, 20, 50 y 80 mm), la cortada con nudo y las genéricas en
  unidades.
- Las del 17/12/2026, que serán también la copia de reserva si RPS no responde:
  - BLANCO: 5, 6, 7, 8 y 9 mm.
  - NEGRO: 6, 8 y 10 mm.
  - AMARILLO: 8 mm.
  - KAKI: 6 mm.
- El desplegable las muestra como «Blanco · 6 mm». En el pedido se guarda el código de RPS
  (por ejemplo, `GOMAELBLAN6MM`).
- Una opción más: «Sin goma», para cuando el cliente pone la suya.
- Un elemento nuevo empieza sin goma elegida. Mientras no se elija una (o «Sin goma»), el
  elemento está incompleto, como cuando falta el material.
- Los pedidos guardados antes de este cambio no tienen goma. No se les exige y su hoja sale
  como hasta ahora, sin la fila. Así no cambia la paridad de la hoja de taller.

## Metros

Perímetro del borde de abajo, en cm, más 100 cm. Se pasa a metros y se redondea al medio
metro de arriba.

| Elemento | Perímetro |
|---|---|
| Lona | 2 × largo + ancho + ancho de detrás (si es igual detrás o no se indica, 2 × ancho) |
| Baquetón | 2 × (largo + ancho) |
| Ganado de plantilla | 2 × (largo + ancho) del modelo (300 × 150 en el económico) |
| Ganado de Cal por medidas | Sin cálculo: los metros se escriben a mano (duda Q-GOMA01) |

Largo y ancho son los del remolque, los que se teclean, no los de la lona hecha.

Ejemplo: lona de 412 × 207 → 2 × 412 + 2 × 207 = 1238 cm; con 100 más, 1338 cm. Son
13,38 m, que se redondean a 13,5 m.

- **A mano.** La casilla de metros se puede escribir. Si se escribe, manda esa cifra; al lado
  se ve «a mano» y un botón para volver a la calculada. Si cambian las medidas, el valor
  escrito a mano no se toca.
- **Cantidad.** Con una unidad, la hoja dice `14 M`. Con dos o más, dice
  `14 M POR REMOLQUE · 28 M EN TOTAL`.
- **Sin goma.** No hay metros y la hoja dice «SIN GOMA».

## Dónde sale

- **Formulario** de lona, baquetón y ganado: el desplegable de goma y la casilla de metros,
  junto al material. Se usan las piezas y los tokens de `src/client/coordina/`.
- **Hoja de taller**, en el grupo «ACABADOS» de los tres tipos, con la etiqueta «GOMA»:
  `BLANCO 6 MM · 13,5 M`, `… · 13,5 M POR REMOLQUE · 27 M EN TOTAL` o `SIN GOMA`.
- La goma no se reserva en RPS ni cambia el corte, el DXF ni el dibujo 3D.

## Elegida sola

Al obtener el pedido de RPS se busca qué goma es, nunca cuántos metros. Las cantidades de RPS
no sirven: muchas veces se venden rollos de 200 m o reposiciones. El orden es este:

1. **El texto de la línea** de la lona, del baquetón o del ganado (descripción y comentario).
   Por ejemplo, «GOMA NEGRA DE 6 MM», «GOMA ELASTICA NEGRA DE 6MM» o «GOMA BLANCA DE 6 MM».
   Hace falta que diga el color y el grosor, y que esa goma exista en la lista.
2. **Una línea del pedido con artículo de goma** (`GOMAEL…` de la lista). Si hay una sola goma
   distinta en el pedido, se propone para todos sus elementos. Si hay varias, no se elige
   ninguna.
3. **La ficha del cliente**, si guarda una goma. Solo se aplica si la goma sigue sin elegir.
4. Si no hay nada, queda sin elegir y se elige a mano.

Lo elegido solo es una propuesta y se puede cambiar. Si mañana RPS lo indica siempre, saldrá
sola sin tocar nada.

Datos de RPS del 17/12/2026 (solo lectura): desde 2025, de 2110 líneas de lona de remolque y
de ganado, solo 23 mencionan la goma. Unos 74 pedidos AR traen una línea con artículo de goma,
sobre todo blanca de 6 y de 8 mm.

## Ficha del cliente

La ficha guarda opcionalmente el código de su goma. «Guardar en la ficha» la incluye como el
resto de datos, y al aplicar la ficha se propone en sus próximos pedidos. Los metros nunca se
guardan en la ficha.

## Datos

En la entrada de cada tipo (`LonaInput`, `BaquetonInput`, `GanadoInput`):

```ts
/** Goma perimetral. Ausente: pedido de antes del 17/12/2026 (no se exige ni sale en la hoja). */
goma?: {
  /** Código de RPS, "SIN" para «Sin goma» o "" mientras no se elige. */
  codigo: string;
  /** Metros escritos a mano; ausente, los calculados. */
  metrosManual?: number;
};
```

`emptyLona()`, `emptyBaqueton()` y `emptyGanado()` crean `goma: { codigo: "" }`.

Piezas nuevas:

- `src/remolques/calc/goma.ts`: lógica pura. `perimetroGoma(tipo, input)` devuelve cm o null;
  `metrosGoma(input, tipo)` aplica +100, el redondeo y el valor a mano; `textoGomaHoja(...)`
  da el texto de la hoja.
- `src/remolques/gomas.ts`: lista de gomas de RPS (SELECT de solo lectura, caché de 1 h y
  copia de reserva), como `materiales.ts`. Ruta `GET /api/remolques/gomas` con
  `{ gomas, origen }`.
- `src/remolques/rps/goma-rps.ts`: detecta la goma en el texto de una línea y en las líneas
  con artículo de goma. Se aplica en `crearInputDesdeRps`.

## Errores

- Sin goma elegida: «Elige la goma del contorno o marca “Sin goma”.»
- Metros a mano no válidos (cero, negativos o no numéricos): «Escribe los metros de goma o
  vuelve a los calculados.»
- Cal por medidas, con goma elegida y sin metros a mano: «Escribe los metros de goma: en Cal
  por medidas no se calculan.»
- Si RPS no responde, se usa la copia de reserva con el aviso que ya sale para las lonas.

## Pruebas

- `goma.ts`: perímetros de lona (normal y más ancha detrás), baquetón y ganado; +1 m; redondeo
  (13,38 → 13,5; 13,5 → 13,5; 13,51 → 14); valor a mano; cantidad; «Sin goma»; Cal sin cálculo.
- `gomas.ts`: el filtro de la lista con las descripciones reales de RPS, que deja fuera las
  planas, la cortada con nudo y las de unidades.
- `goma-rps.ts`: frases reales («INCLUYE OLLAOS Y GOMA NEGRA DE 6 MM PARA SU SUJECION», «GOMA
  ELASTICA NEGRA DE 6MM», «GOMA BLANCA DE 6 MM»); texto sin color o sin grosor; una o varias
  líneas con artículo de goma; el texto manda sobre la línea.
- Validación: el elemento nuevo sin goma está incompleto; uno antiguo sin el campo, no.
- Hoja: la fila «GOMA» en los tres tipos; sin fila en los antiguos; `paridad-hoja.test.ts`
  sigue pasando sin cambiar fixtures. No se toca la paridad de producción.
- Ficha: se aplica solo si la goma sigue sin elegir; «Guardar en la ficha» la incluye.
- Pantalla: capturas en la instancia aislada, en claro y oscuro, a 1280×720 y 1600×1000.

## Dudas

- **Q-GOMA01**: en Cal por medidas (planta con recto, cuña y frente), ¿qué contorno lleva la
  goma? Hasta saberlo, los metros se escriben a mano.

# COMBURSA · Mezclas de referencias en el rollo

119 de 119 DXF abiertos (57 de 2025 y 62 de 2026). Hay 99 fechas legibles, 16 con varios archivos, 3 archivos sin fecha inequívoca y 0 fallos de lectura. Se han medido 1749 tiradas dibujadas de las familias estudiadas, 395 mixtas. 39 agrupaciones del lector quedan fuera del cálculo. La vista de RPS devuelve líneas en 91 de 94 sábados. La vista respondió sin líneas en 2025-03-22, 2025-07-26, 2026-05-09. El número de fallos o copias pendientes es 0.

Las cifras de este informe salen de `scripts/assa-investigacion/mezclas-rollo.mjs`. Los DXF se copiaron de maqcorte a `tmp/assa-mezclas/dxf/<año>/`. Las capturas de la ruta de lectura están en `tmp/assa-mezclas/rps/`. El detalle por archivo, tirada, rótulo, referencia, medidas, repetición, candidatos RPS y alternativas está en `tmp/assa-mezclas/detalle.json`, junto con las huellas de los DXF.

## Alcance de la medida

Se estudian los cuerpos rectangulares reconocidos de 420102, 420148, 420150, 430125, 430127, 430129, 430172 sobre rollo de 2040 mm. Se unen las mitades y los tercios separados por una marca de rotulador en una sola tira longitudinal, conservando sus unidades. Se agrupan los cuerpos que tocan lateralmente y solapan en largo. Las secciones entre cortes X verifican la ocupación simultánea, incluidas las piezas cortas consecutivas en un mismo hueco. Una tirada se considera mixta cuando dos códigos coinciden en alguna sección del ancho. Para sumar rollo se exige una geometría sin solapes, como máximo 3 calles simultáneas y el mismo multiplicador en todas. El número de unidades sale de los paños reconocidos por el lector multiplicados por el `xN` de cada grupo.

La tirada es una reconstrucción del dibujo. El lector omite geometrías que no reconoce y puede tomar un rótulo vecino como título. El cálculo excluye accesorios, canalones y cortinas, además de geometrías fuera de los filtros anteriores. Los milímetros estimados corresponden a este subconjunto, sin los huecos del lienzo CAD, los recortes de arranque y parada ni las pérdidas de taller. Las revisiones y los complementos con una misma fecha se muestran por archivo, porque sumar las variantes podría duplicar piezas.

## 1. Referencias, familias y largo de tirada

En total se dibujaron 316 tiradas con 2 referencias, 58 tiradas con 3 referencias, 18 tiradas con 4 referencias, 3 tiradas con 5 referencias. En simultáneo coinciden 2 referencias en 358 tiradas y 3 referencias en 37 tiradas. Se observan 391 parejas de códigos y 28 parejas de familias, contando también variantes dentro de una misma familia. El detalle incluye todas las parejas y el número de tiradas en que se repiten.

| Medición | Casos | Mín. | P25 | Mediana | P75 | P90 | Máx. |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Rango dentro de una tirada con extremo común | 262 | 0 | 200 | 360 | 595 | 1000 | 7607 |
| Rango dentro de una tirada escalonada o en serie | 133 | 253 | 6512 | 6909 | 7157 | 7349,019 | 7802 |
| Diferencia entre tiras de distinto código simultáneas | 1019 | 0 | 360 | 6045 | 6859 | 7157 | 7802 |
| Diferencia entre paños unitarios de distinto código simultáneos | 1019 | 0 | 360 | 6045 | 6859 | 7157 | 7802 |

Largos en mm. Percentiles por rango más próximo, con cada tirada dibujada una vez. En las dos últimas filas se cuenta cada pareja de calles simultáneas del dibujo.

| Diferencia de largo de las tiras (mm) | Con extremo común | Escalonadas o en serie |
| --- | --- | --- |
| Hasta 100 | 40 | 0 |
| Más de 100 hasta 500 | 140 | 2 |
| Más de 500 hasta 1000 | 56 | 1 |
| Más de 1000 hasta 3000 | 5 | 0 |
| Más de 3000 | 21 | 130 |

La caja longitudinal mide lo mismo que la tira más larga en 349 de 395 tiradas mixtas. En 94 de esos casos el DXF también dibuja un borde exterior DISCO1 de ese largo. Las 46 cajas restantes abarcan tiras escalonadas o varias sueltas encadenadas. Su largo se mide desde el primer al último corte X.

- 2025-03-01 · LOTE 01-03.dxf · tirada 13 — `420150-0002` 10.652 × 666 + `420150-0021` 10.052 × 666 + `420150-0090` 10.412 × 666. Caja 10.652 × 1998 mm. Diferencia entre tiras extremas 600 mm.

- 2025-05-10 · LOTE 10-05.dxf · tirada 48 — `420150-0021` 10.052 × 666 + `420150-0020` 9852 × 666 + `430125-0012` 3563 × 691 + `430127-0005` 3053 × 691 + `430127-0001` 3302,981 × 691. Caja 10.052 × 2023 mm. Diferencia entre tiras extremas 6999 mm.

- 2026-02-07 · LOTE 07-02.dxf · tirada 7 — `420150-0091` 10.812 × 666 × 2 calles + `420102-0001` 3010 × 666 + `420102-0092` 4410 × 666. Caja 10.812 × 1998 mm. Diferencia entre tiras extremas 7802 mm.

**Familias que coinciden en el ancho**

| Familias | Tiradas | Mín. / mediana / máx. (mm) |
| --- | --- | --- |
| 420150 + 420150 | 72 | 40 / 360 / 7110 |
| 420102 + 420150 | 51 | 5442 / 6642 / 7802 |
| 420148 + 420150 | 40 | 3 / 363 / 7513 |
| 420150 + 430127 | 36 | 6149 / 6959 / 7399 |
| 420102 + 430127 | 30 | 43 / 143 / 943 |
| 420150 + 430125 | 29 | 251 / 6889 / 7309 |
| 430172 + 430172 | 24 | 40 / 400 / 840 |
| 420102 + 420102 | 23 | 200 / 400 / 900 |
| 420102 + 430125 | 22 | 47 / 493 / 2596 |
| 430127 + 430172 | 18 | 6107 / 6767 / 7607 |
| 420102 + 420148 | 17 | 5805 / 6805 / 7605 |
| 420148 + 420148 | 17 | 160 / 200 / 1000 |
| 420148 + 430172 | 17 | 5 / 355 / 6005,1 |
| 420102 + 430172 | 15 | 4570 / 5950 / 7050 |
| 420150 + 430172 | 13 | 48 / 208 / 6962 |
| 420148 + 430125 | 10 | 6152,1 / 6752 / 7512 |
| 420148 + 430127 | 9 | 6512,019 / 6912 / 7512,019 |
| 430127 + 430127 | 8 | 50 / 150,019 / 250,019 |
| 430129 + 430172 | 6 | 6207 / 6717 / 6957 |
| 420102 + 430129 | 4 | 43 / 293 / 657 |
| 430125 + 430172 | 4 | 6157 / 7157 / 7157 |
| 430127 + 430129 | 4 | 0 / 49,981 / 250 |
| 430125 + 430125 | 3 | 40 / 200 / 250 |
| 430125 + 430127 | 3 | 0 / 49,981 / 50 |
| 420150 + 430129 | 2 | 6909 / 6909 / 7149 |
| 430125 + 430129 | 2 | 250 / 250 / 250 |
| 420148 + 430129 | 1 | 6562 / 6562 / 6562 |
| 430129 + 430129 | 1 | 100 / 100 / 100 |

**Parejas de códigos más repetidas**

| Referencias | Tiradas | Mín. / mediana / máx. (mm) | Ejemplo |
| --- | --- | --- | --- |
| 420150-0002 + 420150-0007 | 6 | 200 / 200 / 200 | 2025-07-05 · LOTE 05-07.dxf · tirada 32 |
| 420150-0002 + 420150-0090 | 6 | 240 / 240 / 240 | 2025-03-01 · LOTE 01-03.dxf · tirada 13 |
| 420102-0034 + 420150-0002 | 5 | 6642 / 6642 / 6642 | 2025-09-06 · LOTE 06-09.dxf · tirada 31 |
| 420102-0050 + 430127-0019 | 5 | 43 / 43 / 43 | 2025-11-01 · LOTE 01-11.dxf · tirada 20 |
| 420150-0002 + 420150-0033 | 5 | 400 / 400 / 400 | 2025-06-07 · LOTE 07-06.dxf · tirada 14 |
| 420102-0017 + 420102-0021 | 4 | 400 / 400 / 400 | 2025-05-10 · LOTE 10-05.dxf · tirada 31 |
| 420148-0099 + 420148-0105 | 4 | 200 / 200 / 200 | 2025-07-05 · LOTE 05-07.dxf · tirada 1 |
| 420148-0105 + 420150-0021 | 4 | 763 / 763 / 763 | 2025-10-18 · LOTE 18-10.dxf · tirada 17 |
| 420150-0021 + 430127-0002 | 4 | 6549 / 6549 / 6549 | 2025-07-05 · LOTE 05-07.dxf · tirada 5 |
| 420150-0033 + 420150-0090 | 4 | 160 / 160 / 160 | 2025-05-10 · LOTE 10-05.dxf · tirada 11 |
| 420150-0090 + 430125-0002 | 4 | 6909 / 6909 / 6909 | 2025-05-10 · LOTE 10-05.dxf · tirada 11 |
| 420150-0091 + 430127-0002 | 4 | 7309 / 7309 / 7309 | 2025-07-12 · LOTE 12-07.dxf · tirada 24 |

## 2. Altos de techo en el ancho compartido

Cada fila cuenta tiras de techo dibujadas que comparten ancho con otro código. Las calles son las que coinciden en algún tramo X con ese techo y otra referencia. Las alturas distintas de 680 y 691 mm incluyen otros fondos y posibles rótulos de accesorios.

| Calles en simultáneo | Alto de techo (mm) | Tiras | Tiradas |
| --- | --- | --- | --- |
| 2 | 666 | 1 | 1 |
| 2 | 680 | 14 | 10 |
| 2 | 691 | 76 | 48 |
| 2 | 991 | 30 | 22 |
| 3 | 300 | 1 | 1 |
| 3 | 680 | 88 | 50 |
| 3 | 691 | 100 | 52 |
| 3 | 700 | 1 | 1 |

- 2026-11-28 · LOTE 28-11.dxf · tirada 7 — `430127-0014` 3553 × 680 + `420102-0021` 3610 × 666 × 2 calles. Caja 3610 × 2012 mm. Techo de 680 mm con 3 calles.

- 2025-09-06 · LOTE 06-09.dxf · tirada 19 — `430127-0002` 3503 × 691 + `420102-0050` 3410 × 666 × 2 calles. Caja 3503 × 2023 mm. Techo de 691 mm con 3 calles.

- 2026-11-07 · LOTE 07-11_.dxf · tirada 13 — `420102-0089` 4010 × 966 + `430125-0002` 3503 × 680. Caja 4010 × 1646 mm. Techo de 680 mm con 2 calles.

Los ejemplos descartan una regla universal de 680 mm por contar tres calles. Hay techos de 691 mm con tres calles cuando ya caben. También hay techos de 680 mm con dos calles reconocidas. Conviene comprobar si esas dos calles ocupaban un resto, si faltaba un paño por reconocer o si se mantuvo un alto ya preparado.

Otras 6 agrupaciones mixtas con rótulo de techo exceden el ancho total de 2040 mm y quedan fuera de las cifras. Para comprobar con taller, 2025-11-15 · LOTE 15-11.dxf · tirada 34 — `430125-0002` 3503 × 691 × 2 calles + `420102-0022` 4210 × 666. Caja 4210 × 2048 mm. El ancho medido pide revisar el dibujo o comprobar qué rollo se usó.

## 3. Palets, pedidos y materiales

**Pedidos.** En 146 mixtas se identifica el pedido de todas las calles. En 60 se identifican dos pedidos distintos a la vez en el ancho. La identificación viene de un pedido escrito junto al código o del cruce unívoco por fecha, código, medidas y cantidad total reconocida de esa medida en el archivo. La cantidad de RPS es la solicitada y puede diferir del corte guardado.

- 2025-11-01 · LOTE 01-11.dxf · tirada 16 — `430172-0009` 10.060 × 966 (AR.25.05471) + `430172-0005` 9660 × 966 (AR.25.04952). Caja 10.060 × 1932 mm.

- 2025-07-05 · LOTE 05-07.dxf · tirada 12 — `430127-0014` 3553 × 691 (AR.25.03233) + `420102-0053` 2610 × 666 (AR.25.03232). Caja 3553 × 1357 mm.

**Palets.** El rótulo de zona en el DXF aproxima el palet de preparación. En 389 mixtas todas las calles tienen una zona inferida, con 0 coincidencias entre zonas distintas. La vista devuelve el campo `palet` cumplimentado en 0 líneas. El reparto de oficina adjunto a la vista permite cruzar todas las calles en 8 mixtas. El recuento de tiradas con referencias de palets distintos en simultáneo es 1.

- 2026-11-07 · LOTE 07-11_.dxf · tirada 16 — `420148-0105` 10.815 × 661 × 2 calles (AR.26.05234) + `420102-0022` 4210 × 666 × 2 calles (AR.26.05240) + `420102-0017` 3210 × 666 (AR.26.05142). Caja 11.630 × 1988 mm. En el reparto de oficina, `420148-0105` va al palet 4 y `420102-0017` va al palet 3. El dibujo sitúa el conjunto en la zona del palet 4. Falta comprobar cómo se separaron las piezas tras el corte.

**Materiales y colores.** En 359 mixtas del alcance todas las calles tienen material identificado por un programa de la vista y una medida compatible. En el conjunto de geometrías válidas aparecen 0 cruces de materiales o colores distintos identificados simultáneamente. Para la referencia roja de catálogo `420150-0133`, el recuento es 1 en tiradas elegibles y 0 en mixtas. 2026-09-26 · LOTE 26-09.dxf · tirada 2 — `420150-0133` 10.412 × 666 × 3 calles. Caja 10.412 × 1998 mm. Para las familias del alcance sin material individual se usa el PLASTEL negro de catálogo como supuesto de cálculo. Los rótulos sueltos de material y las piezas multimaterial requieren un cruce propio.

## 4. Ahorro estimado por lote

La columna «Con mezcla» suma el largo de cada caja elegible por sus repeticiones. «Por referencia» coloca esas mismas tiras, sin deshacer uniones, agrupadas por referencia, largo, alto de base, material y palet dentro del archivo. Cada referencia ocupa hasta las calles que caben en el ancho, con el criterio actual para techos de fondo nominal 600. Se usa la zona dibujada como aproximación si el reparto final de palets no está disponible. «Ahorro» resta el largo con mezcla al largo por referencia. Puede ser negativo si al reunir todas las tiras iguales de un archivo salen menos pasadas. El ahorro bruto del detalle separa las referencias dentro de cada tirada conservando sus posiciones relativas y sin agrupar sobrantes de otras tiradas.

En el conjunto de archivos, incluidos complementos y revisiones, la suma descriptiva es de 49.870.129,777 mm con mezcla, 52.369.229,454 mm por referencia y 2.499.099,677 mm de diferencia. El ahorro bruto local suma 3.456.350,344 mm. Hay 109 archivos con una estimación y 3 con diferencia negativa. Estas sumas cuentan cada versión y sirven para describir la muestra de planos.

El 2026-11-28 suma 33.677 mm de ahorro estimado en 4 tiradas mixtas.

- 2026-11-28 · LOTE 28-11.dxf · tirada 2 — `420150-0001` 9652 × 666 + `420148-0115` 9815 × 661 × 2 calles. Caja 9815 × 1988 mm. Diferencia 163 mm.
- 2026-11-28 · LOTE 28-11.dxf · tirada 7 — `430127-0014` 3553 × 680 + `420102-0021` 3610 × 666 × 2 calles. Caja 3610 × 2012 mm. Diferencia 57 mm.
- 2026-11-28 · LOTE 28-11.dxf · tirada 8 — `420150-0088` 10.212 × 666 + `420148-0105` 10.815 × 661. Caja 10.815 × 1327 mm. Diferencia 603 mm.
- 2026-11-28 · LOTE 28-11.dxf · tirada 9 — `430172-0007` 10.260 × 966 + `430172-0002` 10.460 × 966. Caja 10.460 × 1932 mm. Diferencia 200 mm.

| Fecha | Archivo | Tiradas elegibles / leídas | Mixtas | Pasadas × rep. | Con mezcla (mm) | Por referencia (mm) | Ahorro (mm) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01-11 | LOTE 11-01.dxf | 16 / 17 | 4 | 37 | 352.648 | 364.914 | 12.266 |
| 2025-01-18 | LOTE 18-01.dxf | 18 / 18 | 6 | 80 | 786.508,981 | 830.862,981 | 44.354 |
| 2025-01-25 | LOTE 25-01.dxf | 19 / 19 | 4 | 94 | 958.399 | 986.021 | 27.622 |
| 2025-02-01 | LOTE  01-02.dxf | 11 / 12 | 3 | 27 | 260.401 | 284.182,981 | 23.781,981 |
| 2025-02-08 | LOTE 08-02 (PALET 3_4_5).dxf | 14 / 14 | 2 | 66 | 528.248 | 541.069 | 12.821 |
| 2025-02-08 | LOTE_08_02 (PALET 1 Y 2).dxf | 11 / 11 | 4 | 26 | 243.901 | 271.993 | 28.092 |
| 2025-02-15 | LOTE 15-02.dxf | 16 / 16 | 3 | 54 | 481.844,981 | 508.758,981 | 26.914 |
| 2025-02-22 | LOTE 22-02.dxf | 45 / 45 | 8 | 96 | 760.479,981 | 788.378,981 | 27.899 |
| 2025-03-01 | LOTE 01-03.dxf | 21 / 21 | 2 | 103 | 963.784,981 | 991.347,981 | 27.563 |
| 2025-03-08 | LOTE 08-03.dxf | 3 / 3 | 1 | 39 | 408.468 | 412.228 | 3760 |
| 2025-03-15 | LOTE 15-03.dxf | 23 / 24 | 6 | 77 | 687.569 | 731.456 | 43.887 |
| 2025-03-22 | LOTE 22-03.dxf | 14 / 14 | 1 | 34 | 275.629 | 279.439 | 3810 |
| 2025-03-29 | LOTE 29-03.dxf | 19 / 20 | 5 | 44 | 401.047 | 434.459 | 33.412 |
| 2025-04-05 | LOTE 05-04.dxf | 22 / 24 | 8 | 60 | 611.028 | 651.359 | 40.331 |
| 2025-04-12 | LOTE 12-04.dxf | 22 / 22 | 7 | 68 | 645.591 | 685.690,981 | 40.099,981 |
| 2025-04-16 | LOTE 16-04.dxf | 9 / 9 | 2 | 20 | 94.623 | 90.984 | -3639 |
| 2025-04-26 | LOTE 26-04.dxf | 24 / 24 | 9 | 55 | 469.349 | 506.616 | 37.267 |
| 2025-05-03 | LOTE 03-05.dxf | 0 / 0 | 0 | — | — | — | — |
| 2025-05-10 | LOTE 10-05.dxf | 54 / 56 | 13 | 116 | 1.039.064 | 1.150.294,981 | 111.230,981 |
| 2025-05-17 | LOTE 17-05.dxf | 8 / 9 | 3 | 13 | 96.940 | 107.370 | 10.430 |
| 2025-05-24 | LOTE 24-05.dxf | 50 / 50 | 13 | 132 | 1.181.962 | 1.262.662,981 | 80.700,981 |
| 2025-05-31 | LOTE 31-05.dxf | 18 / 18 | 6 | 78 | 737.621 | 788.623 | 51.002 |
| 2025-06-07 | LOTE 07-06.dxf | 29 / 29 | 10 | 66 | 607.439 | 687.946 | 80.507 |
| 2025-06-14 | LOTE 14-06_1.dxf | 3 / 3 | 0 | 3 | 31.965 | 21.310 | -10.655 |
| 2025-06-14 | LOTE 14-06.dxf | 15 / 15 | 0 | 52 | 524.890 | 524.890 | 0 |
| 2025-06-21 | LOTE 21-06.dxf | 9 / 9 | 2 | 33 | 291.652 | 298.468 | 6816 |
| 2025-06-28 | LOTE 28-06.dxf | 8 / 8 | 2 | 30 | 171.286,981 | 164.136,981 | -7150 |
| 2025-07-05 | LOTE 05-07.dxf | 31 / 32 | 8 | 101 | 901.263 | 944.311 | 43.048 |
| 2025-07-12 | LOTE 12-07_LINEA JAVIER.dxf | 1 / 1 | 0 | 11 | 38.533 | 38.533 | 0 |
| 2025-07-12 | LOTE 12-07.dxf | 24 / 24 | 5 | 61 | 497.820,981 | 503.989,981 | 6169 |
| 2025-07-19 | LOTE 19-07.dxf | 18 / 18 | 5 | 35 | 308.239 | 357.820 | 49.581 |
| 2025-07-26 | LOTE 26-07.dxf | 1 / 1 | 0 | 50 | 520.600 | 520.600 | 0 |
| 2025-07-30 | LOTE 30-07.dxf | 2 / 2 | 0 | 5 | 48.850 | 48.850 | 0 |
| 2025-08-02 | LOTE 02-08.dxf | 10 / 10 | 0 | 96 | 985.753 | 985.753 | 0 |
| 2025-08-06 | LOTE 06-08.dxf | 1 / 1 | 0 | 1 | 3313 | 3313 | 0 |
| 2025-08-09 | LOTE 09-08.dxf | 0 / 0 | 0 | — | — | — | — |
| 2025-08-23 | LOTE 23-08.dxf | 17 / 19 | 5 | 93 | 936.793 | 965.035 | 28.242 |
| 2025-08-30 | LOTE 30-08.dxf | 17 / 17 | 3 | 67 | 653.318 | 673.038 | 19.720 |
| 2025-09-06 | LOTE 06-09.dxf | 33 / 33 | 8 | 104 | 963.944,981 | 1.005.390,981 | 41.446 |
| 2025-09-13 | LOTE 13-09.dxf | 52 / 52 | 6 | 247 | 2.051.001 | 2.095.832 | 44.831 |
| 2025-09-20 | LOTE 20-09.dxf | 10 / 11 | 2 | 44 | 392.530 | 406.848 | 14.318 |
| 2025-09-27 | LOTE 27-09.dxf | 4 / 4 | 1 | 10 | 97.468 | 104.567 | 7099 |
| 2025-10-01 | LOTE 01-10.dxf | 0 / 0 | 0 | — | — | — | — |
| 2025-10-04 | LOTE 04-10.dxf | 18 / 18 | 4 | 62 | 633.026 | 663.255,981 | 30.229,981 |
| 2025-10-11 | LOTE 11-10.dxf | 9 / 9 | 2 | 40 | 379.032 | 396.540 | 17.508 |
| 2025-10-18 | LOTE 18-10.dxf | 29 / 29 | 7 | 68 | 609.051,981 | 650.538,981 | 41.487 |
| 2025-10-25 | LOTE 25-10.dxf | 47 / 47 | 12 | 106 | 950.343,962 | 1.058.140,943 | 107.796,981 |
| 2025-11-01 | LOTE 01-11.dxf | 26 / 26 | 8 | 61 | 558.759 | 609.203,981 | 50.444,981 |
| 2025-11-08 | LOTE 08-11.dxf | 27 / 27 | 5 | 87 | 844.032,981 | 863.521,962 | 19.488,981 |
| 2025-11-15 | LOTE 15-11_URGENTE.dxf | 1 / 1 | 0 | 1 | 3010 | 3010 | 0 |
| 2025-11-15 | LOTE 15-11.dxf | 35 / 37 | 9 | 68 | 625.511 | 685.721 | 60.210 |
| 2025-11-22 | LOTE 22-11_ADICIONALES.dxf | 1 / 1 | 1 | 1 | 10.455 | 20.875 | 10.420 |
| 2025-11-22 | LOTE 22-11.dxf | 19 / 20 | 4 | 58 | 482.391 | 506.105 | 23.714 |
| 2025-11-29 | LOTE 29-11.dxf | 25 / 27 | 5 | 78 | 668.884 | 712.257 | 43.373 |
| 2025-12-06 | LOTE 06-12_RECTIFICADO.dxf | 0 / 0 | 0 | — | — | — | — |
| 2025-12-06 | LOTE 06-12.dxf | 15 / 15 | 7 | 27 | 208.647 | 236.788 | 28.141 |
| 2025-12-13 | LOTE 13-12.dxf | 7 / 7 | 2 | 20 | 200.264 | 220.736 | 20.472 |
| 2026-01-10 | LOTE 10-01_2.dxf | 44 / 44 | 11 | 106 | 954.615 | 1.039.290,981 | 84.675,981 |
| 2026-01-10 | LOTE 10-01.dxf | 0 / 0 | 0 | — | — | — | — |
| 2026-01-17 | LOTE 17-01.dxf | 4 / 7 | 0 | 5 | 28.981 | 28.981 | 0 |
| 2026-01-24 | LOTE 24-01.dxf | 5 / 5 | 1 | 25 | 257.109 | 260.572 | 3463 |
| 2026-01-31 | LOTE 31-01_2.dxf | 5 / 5 | 1 | 7 | 72.258 | 75.611 | 3353 |
| 2026-01-31 | LOTE 31-01.dxf | 3 / 3 | 0 | 28 | 288.800 | 288.800 | 0 |
| 2026-02-07 | LOTE 07-02.dxf | 16 / 16 | 5 | 57 | 516.505 | 547.254 | 30.749 |
| 2026-02-14 | LOTE 14-02.dxf | 10 / 10 | 1 | 49 | 428.414 | 438.480 | 10.066 |
| 2026-02-21 | LOTE 21-02_1.dxf | 0 / 0 | 0 | — | — | — | — |
| 2026-02-21 | LOTE 21-02_2.dxf | 1 / 1 | 0 | 1 | 3553 | 3553 | 0 |
| 2026-02-21 | LOTE 21-02.dxf | 19 / 19 | 5 | 48 | 493.886 | 519.586 | 25.700 |
| 2026-02-28 | LOTE 28-02_1.dxf | 1 / 1 | 0 | 20 | 71.060 | 71.060 | 0 |
| 2026-02-28 | LOTE 28-02.dxf | 18 / 19 | 3 | 64 | 425.307,981 | 452.724,962 | 27.416,981 |
| 2026-03-07 | LOTE 07-03.dxf | 20 / 20 | 6 | 79 | 715.252 | 754.197 | 38.945 |
| 2026-03-14 | LOTE 14-03.dxf | 29 / 29 | 5 | 132 | 1.154.086,981 | 1.184.506,981 | 30.420 |
| 2026-03-21 | LOTE 21-03.dxf | 16 / 16 | 3 | 61 | 416.239 | 434.404 | 18.165 |
| 2026-03-28 | LOTE 28-03.dxf | 16 / 16 | 3 | 37 | 261.939 | 303.474 | 41.535 |
| 2026-04-04 | LOTE 04-04.dxf | 5 / 5 | 1 | 30 | 248.390 | 258.405 | 10.015 |
| 2026-04-11 | LOTE 11-04.dxf | 22 / 22 | 6 | 33 | 295.933,981 | 342.200,981 | 46.267 |
| 2026-04-18 | LOTE18-04.dxf | 36 / 36 | 5 | 105 | 914.090 | 955.176,981 | 41.086,981 |
| 2026-04-25 | LOTE 25-04.dxf | 23 / 24 | 3 | 62 | 577.786 | 602.464 | 24.678 |
| 2026-05-02 | LOTE 02-05.dxf | 28 / 28 | 3 | 68 | 681.784 | 695.702,981 | 13.918,981 |
| 2026-05-09 | LOTE 09-05_2.dxf | 0 / 0 | 0 | — | — | — | — |
| 2026-05-09 | LOTE 09-05.dxf | 6 / 6 | 1 | 28 | 204.204 | 207.707 | 3503 |
| 2026-05-16 | LOTE 16-05.dxf | 11 / 11 | 2 | 13 | 102.557 | 115.622 | 13.065 |
| 2026-05-23 | lote 23-05.dxf | 11 / 11 | 5 | 45 | 327.468,981 | 353.966,981 | 26.498 |
| 2026-05-30 | LOTE 30-05.dxf | 16 / 16 | 4 | 55 | 434.670 | 445.519 | 10.849 |
| 2026-06-06 | LOTE 06-06.dxf | 22 / 22 | 4 | 74 | 701.625 | 734.484 | 32.859 |
| 2026-06-13 | LOTE13-06.dxf | 19 / 19 | 2 | 110 | 1.042.302 | 1.049.328 | 7026 |
| 2026-06-20 | LOTE 20-06.dxf | 5 / 5 | 0 | 50 | 505.576 | 505.576 | 0 |
| 2026-06-27 | LOTE 27-06 (2).dxf | 0 / 0 | 0 | — | — | — | — |
| 2026-06-27 | LOTE 27-06_nuevas.dxf | 2 / 2 | 0 | 2 | 13.868 | 13.868 | 0 |
| 2026-07-04 | LOTE 04-07_1.dxf | 1 / 1 | 0 | 1 | 6020 | 6020 | 0 |
| 2026-07-04 | LOTE 04-07.dxf | 14 / 15 | 4 | 25 | 224.226 | 244.050 | 19.824 |
| 2026-07-18 | LOTE 18-07_2.dxf | 21 / 21 | 5 | 70 | 662.236 | 696.568,981 | 34.332,981 |
| 2026-07-18 | LOTE 18-07.dxf | 18 / 18 | 6 | 40 | 356.836 | 395.488,981 | 38.652,981 |
| 2026-07-25 | LOTE 25-07.dxf | 11 / 12 | 1 | 24 | 243.433 | 253.093 | 9660 |
| 2026-08-01 | LOTE 01-08.dxf | 17 / 17 | 3 | 45 | 431.270 | 461.365 | 30.095 |
| 2026-08-08 | LOTE 08-08.dxf | 23 / 23 | 5 | 35 | 292.798 | 321.496 | 28.698 |
| 2026-08-15 | LOTE 15-08.dxf | 16 / 16 | 3 | 49 | 412.186 | 426.113 | 13.927 |
| 2026-08-22 | LOTE 22-08.dxf | 4 / 4 | 1 | 51 | 526.463 | 535.830,981 | 9367,981 |
| 2026-08-29 | LOTE 29-08.dxf | 14 / 15 | 2 | 46 | 431.581 | 441.439,981 | 9858,981 |
| 2026-09-05 | LOTE 05-09.dxf | 12 / 12 | 4 | 41 | 389.753 | 420.180 | 30.427 |
| 2026-09-12 | LOTE 12-09.dxf | 20 / 22 | 4 | 55 | 493.479 | 510.821 | 17.342 |
| 2026-09-19 | LOTE 19-09.dxf | 7 / 7 | 1 | 25 | 212.563 | 222.815 | 10.252 |
| 2026-09-21 | LOTE 21-09.dxf | 2 / 2 | 0 | 2 | 13.717,981 | 13.717,981 | 0 |
| 2026-09-26 | LOTE 26-09.dxf | 20 / 20 | 6 | 74 | 646.309 | 673.132,981 | 26.823,981 |
| 2026-10-03 | LOTE 03-10.dxf | 17 / 18 | 3 | 48 | 402.973 | 419.781 | 16.808 |
| 2026-10-10 | LOTE 10-10_3.dxf | 1 / 1 | 0 | 1 | 10.220 | 10.220 | 0 |
| 2026-10-10 | LOTE 10-10.dxf | 17 / 17 | 5 | 50 | 481.919,981 | 515.693,981 | 33.774 |
| 2026-10-17 | LOTE 17-10.dxf | 21 / 21 | 4 | 61 | 567.588 | 596.872 | 29.284 |
| 2026-10-24 | LOTE 24-10.dxf | 12 / 12 | 3 | 37 | 315.500,1 | 335.723,1 | 20.223 |
| 2026-10-31 | LOTE 31-10.dxf | 32 / 32 | 7 | 63 | 551.269 | 582.574 | 31.305 |
| 2026-11-07 | LOTE 07-11_.dxf | 22 / 22 | 8 | 78 | 744.894 | 780.767 | 35.873 |
| 2026-11-07 | LOTE 07-11_PALET 4-5.dxf | 0 / 0 | 0 | — | — | — | — |
| 2026-11-14 | LOTE 14-11.dxf | 5 / 5 | 2 | 30 | 316.704 | 327.070 | 10.366 |
| 2026-11-21 | LOTE 21-11.dxf | 9 / 9 | 1 | 38 | 348.594 | 352.004 | 3410 |
| 2026-11-28 | LOTE 28-11.dxf | 10 / 10 | 4 | 31 | 297.342 | 331.019 | 33.677 |
| 2026-12-05 | LOTE 05-12.dxf | 0 / 10 | 0 | — | — | — | — |
| 2026 · sin fecha | LOTE 25 89.dxf | 1 / 1 | 0 | 1 | 10.612 | 10.612 | 0 |
| 2026 · sin fecha | lote 25_ADRI.dxf | 1 / 1 | 0 | 1 | 9852 | 9852 | 0 |
| 2026 · sin fecha | lote rocio.dxf | 7 / 7 | 0 | 15 | 146.355 | 146.355 | 0 |

## 5. Piezas parecidas que se cortaron por separado

Se compararon tiradas independientes de un solo código cada una. Se exige que entren completas en 2040 mm, que su diferencia de largo sea como máximo 1000 mm y que los datos disponibles de zona y material sean compatibles. Hay 39 parejas candidatas, 32 con la misma zona de palet inferida y el mismo material según la vista. Las parejas pueden compartir una tirada de origen. Cada ahorro mostrado es individual, sin sumar opciones que compiten por esas piezas.

| Fecha y archivo | Tiradas | Piezas (largo × alto en mm) | Zona | Ancho base → combinado (mm) | Δ largo (mm) | Ahorro si se combina (mm) |
| --- | --- | --- | --- | --- | --- | --- |
| 2025-09-13 · LOTE 13-09.dxf | 20 + 26 | `430172-0009` 10.060 × 966 + `430172-0031` 10.220 × 966 | 3 | 1932 | 160 | 10.060 |
| 2025-02-22 · LOTE 22-02.dxf | 16 + 28 | `430127-0002` 3503 × 691 × 2 calles + `430125-0002` 3503 × 691 | 4 | 2073 → 2040 | 0 | 3503 |
| 2025-07-05 · LOTE 05-07.dxf | 17 + 19 | `420102-0021` 3610 × 666 + `430125-0002` 3503 × 691 × 2 calles | 3 | 2048 → 2026 | 107 | 3503 |
| 2025-03-01 · LOTE 01-03.dxf | 3 + 5 | `430127-0001` 3302,981 × 691 × 2 calles + `420102-0050` 3410 × 666 | 1 | 2048 → 2026 | 107,019 | 3302,981 |
| 2025-05-24 · LOTE 24-05.dxf | 49 + 50 | `430127-0014` 3553 × 691 × 2 calles + `420102-0050` 3410 × 666 | 6 | 2048 → 2026 | 143 | 3410 |
| 2025-03-29 · LOTE 29-03.dxf | 8 + 9 | `430127-0014` 3553 × 691 × 2 calles + `420102-0050` 3410 × 666 | 2 | 2048 → 2026 | 143 | 3410 |

Son contraejemplos geométricos. El orden de fabricación, los restos de rollo, las prioridades y el reparto final de esas piezas siguen pendientes de comprobar.

## Criterio confirmado el 30/11/2026

1. Empezar por tiras con un extremo común, diferencia máxima de 1000 mm entre la mayor y la menor y hasta 3 calles dentro del ancho de rollo. El umbral cubre 236 de 262 mixtas con un extremo común (180 quedarían con un límite de 500 mm). Las escalonadas y las piezas en serie quedan para otra fase.

2. Medir el largo de la tirada alineada por la tira mayor. Mantener uniones longitudinales y sentido de corte. Calcular el ahorro frente al lote por referencia antes de elegir una combinación y conservar el detalle de pedido, línea, OF y palet para cada paño.

3. En las mezclas con techos de fondo nominal 600, usar 691 mm por defecto. Con tres calles, bajar a 680 mm los techos necesarios si a 691 mm la combinación supera 2040 mm y al reducirlos cabe. Mantener el alto de plantilla para otros fondos y la regla vigente para tres calles de la misma referencia.

4. Exigir el mismo material, color, ancho de rollo y palet. Permitir pedidos distintos con identificación de cada pieza. Las cortinas, los túneles, los canalones y las líneas a mano quedan fuera de las mezclas.

## Repetición

Ejecutar desde la raíz del worktree con Node y las copias locales en los mismos directorios.

```powershell
node scripts/assa-investigacion/mezclas-rollo.mjs --informe
```

Añadir `--capturar-rps` para completar las fechas ausentes o fallidas antes del análisis. La captura conserva las respuestas válidas presentes y espera más de un segundo entre peticiones a la ruta de vista. El análisis por defecto solo usa las copias locales.

## Resultado de la web

Se ejecutó `prepararLote` sobre 91 vistas de RPS con líneas, con las mismas entradas en la versión `118e4037` y en la nueva. Hubo ahorro en 67, con 1355,704 m ahorrados en total. En todos los lotes el papel del cortador cuadró con RPS para las líneas automáticas y el consumo nuevo fue igual o menor.

Web antes y después suman largo por repetición en los cuerpos automáticos del alcance. Tamara suma las tiradas reconocidas del DXF principal. Las columnas de paños indican la cobertura de cada fuente. Un total de paños igual tampoco prueba que coincidan todas las referencias y medidas.

El ensayo toma los palets de oficina cuando están disponibles. Para el resto, se aproxima el palet por la zona del DXF si el código, el pedido y la medida permiten vincular la línea y todas sus calles atribuibles apuntan a una sola zona. Los paños sin palet inferible se mantienen separados por referencia. En producción sigue siendo necesario indicar el palet de cada línea.

La tabla recoge los cinco mayores ahorros con DXF principal de cada año, el lote del 07-11 y el del 28-11.

| Fecha | DXF de Tamara | Web antes (m) | Web después (m) | Tamara (m) | Ahorro web (m) | Paños web / Tamara | Paños web sin palet |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-05-10 | LOTE 10-05.dxf | 1207,126 | 1153,698 | 1039,064 | 53,428 | 372 / 342 | 197 |
| 2025-01-18 | LOTE 18-01.dxf | 830,863 | 779,757 | 786,509 | 51,106 | 227 / 227 | 0 |
| 2025-07-19 | LOTE 19-07.dxf | 369,650 | 331,114 | 308,239 | 38,536 | 112 / 112 | 6 |
| 2025-07-05 | LOTE 05-07.dxf | 954,841 | 916,942 | 901,263 | 37,899 | 278 / 275 | 86 |
| 2025-04-12 | LOTE 12-04.dxf | 729,029 | 691,865 | 645,591 | 37,164 | 228 / 205 | 2 |
| 2026-04-11 | LOTE 11-04.dxf | 519,524 | 471,325 | 295,934 | 48,199 | 144 / 108 | 6 |
| 2026-01-10 | LOTE 10-01_2.dxf | 1183,147 | 1141,437 | 954,615 | 41,710 | 379 / 322 | 214 |
| 2026-04-18 | LOTE18-04.dxf | 913,751 | 877,396 | 914,090 | 36,355 | 336 / 342 | 106 |
| 2026-10-31 | LOTE 31-10.dxf | 604,226 | 580,088 | 551,269 | 24,138 | 197 / 195 | 55 |
| 2026-08-08 | LOTE 08-08.dxf | 336,936 | 315,603 | 292,798 | 21,333 | 122 / 114 | 44 |
| 2026-11-07 | LOTE 07-11_.dxf | 788,480 | 750,178 | 744,894 | 38,302 | 231 / 233 | 0 |
| 2026-11-28 | LOTE 28-11.dxf | 338,182 | 307,858 | 297,342 | 30,324 | 94 / 91 | 0 |

En el 28-11, RPS pide cuatro techos 430127-0014 y las tiradas reconocidas del DXF muestran uno. Tamara usó dos laterales 420102-0021 sueltos con ese techo. La web conserva esos dos laterales unidos en una calle de 7220 mm, fuera del margen de 1000 mm frente al techo. Si se colocan sueltos junto a ese techo, 666 + 666 + 691 suman 2023 mm.

La web combina en esa fecha `420148-0105 + 430172-0002`, `430172-0007 + 420150-0088`, `420148-0115 + 420150-0001`.

La búsqueda junta pasadas completas, por ahorro inmediato, con sus repeticiones disponibles. El estudio de Tamara incluye tiradas escalonadas y piezas en serie, además de las alineadas. Las diferencias frente a su DXF pueden reflejar stock, líneas a mano, medidas o repartos de palet distintos y formas que el lector omite.

Para repetir el contraste con las copias locales: `node scripts/assa-investigacion/mezclas-rollo.mjs --informe --resultado-web=118e4037`.

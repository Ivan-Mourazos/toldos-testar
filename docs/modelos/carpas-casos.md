# Carpas · pedidos, reservas y consumo de taller

Consulta de RPS e inventario del 11 de diciembre de 2026. **118 OF rectangulares,
117 pedidos vinculados y 129 carpas**. De ellas, 117 OF, 116 pedidos y 128
carpas son de la serie comercial AR. El resto corresponde a una OF de BE.
Hay otras 118 OF con artículo de carpa, cenador o variante. Las dos poblaciones
suman 236 OF de producto identificables por código.

## Cómo se encontró el histórico

1. Se buscaron todas las fechas disponibles de la compañía configurada en RPS.
   La identificación principal de la carpa rectangular es el artículo de OF
   o de venta `CARPRECT2` o `CARPRECT4`. Las variantes se buscaron por los
   artículos de producto, incluidas las descripciones de catálogo que empiezan
   por carpa de aluminio, carpa plegable o cenador.
2. Se buscaron también CARPA, JAIMA, CENADOR, PÉRGOLA y HEXAGONAL, incluidos
   plurales y coincidencias sin tilde, en el catálogo, la OF y sus notas, y
   las descripciones y comentarios de venta. Se incluyeron las OF semilla
   y los pedidos con código visible en los dibujos. Las coincidencias
   iniciales fueron 8.273 OF de texto y 13.581 líneas de venta. Solo el
   artículo genérico `REPLONASVARIAS` aportó 6.901 de las OF por texto de
   catálogo. Se conservaron para inspección sus coincidencias con mención
   propia, pedido conocido o materiales indicativos.
3. En previstos e imputaciones se buscaron las piezas propuestas, además
   de otras referencias `PCAR`, `PCAC` y `R` numéricas. Se revisó la
   combinación de tubo Ø50 con gancho o riel. La exploración material
   encontró también reparaciones, ampliaciones, tramos, cortinas y toldos
   que reutilizan las mismas piezas. Por ejemplo, `0120538` es un tramo
   de carpa serie 50 de 4 × 3 m, `0042736` es una ampliación de una
   carpa existente y `0183198` es una OF de toldos Diana con manguito
   de carpa. Se conservaron como evidencia complementaria.
4. Se relacionó la venta por `CodCompany + IDManufacturingOrder`. RPS usa
   `001-0999999` en líneas sin una OF real. Se comprobó la existencia
   de la OF y se deduplicaron las líneas por su identificador. Se conservó
   el código comercial con puntos y el prefijo original, aunque para
   cruzar ficheros se ignoraron los puntos.

La extracción detallada abarcó 2.635 OF. Además de las 236 de producto,
quedaron 1.012 intervenciones o trabajos ligados a un dibujo (793 con
movimientos), 1.230 posibles por mención textual o por piezas (699 con
movimientos) y 157 con pista insuficiente o descartada. Las tres últimas
cifras cuentan órdenes de trabajo. El JSON guarda su clasificación, su
evidencia y sus materiales, incluidas las reparaciones, los techos, los
laterales y los pedidos mixtos. Una venta genérica del histórico puede
documentar una carpa sin enlazar una OF. Hay, por ejemplo, líneas antiguas
de dos y cuatro aguas en `VariableLine`.

| Rectangular | OF | Pedidos con OF | Carpas con OF | Pedidos por artículo de venta | Líneas de venta sin OF válida | Unidades de venta |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Dos aguas | 62 | 61 | 64 | 81 | 26 | 91 |
| Cuatro aguas | 56 | 56 | 65 | 65 | 9 | 74 |
| Total | 118 | 117 | 129 | 146 | 35 | 165 |

Las 153 líneas comerciales codificadas van del 07/01/2008 al 01/10/2026.
Los pedidos enlazados con OF van de abril de 2010 a octubre de 2026. Hay
143 pedidos AR y 3 BE en las 146 ventas codificadas. La tabla de ventas
sin OF al final conserva cada cantidad comercial sin asignarle una orden.
El catálogo tiene `CARPHEXA`, pero la consulta no devolvió ventas ni OF
con ese código. Sí hay dibujos hexagonales. Las menciones a pérgola y los
pilares hexagonales de plegables sirven para orientar la revisión.

En `0102761` (AR.16.05859), la hoja escaneada y la venta describen
cuatro aguas, con planta de 4 × 6 m, frente al código de dos aguas en RPS.
En `0163206` (AR.21.00355), la hoja y la venta dicen dos aguas, pero el
croquis de 3 × 4 m dibuja cuatro paños y RPS usa el código de cuatro.
El censo conserva el código de artículo y registra ambas discrepancias.
Las notas auxiliares de
un pedido con su propio artículo de venta, como las dos subdivisiones
del lote Extraco, se conservan sin volver a sumar su cantidad.

## Qué guardó RPS

- **Previsto** significa una fila de `dbo._MaterialesPrevistosOF`.
  Hay **5 de 118 OF rectangulares** con este rastro, 43 filas, todas con
  `Procesado=true`. La ausencia se muestra como «—». Entre estas cinco
  OF, 35 pares OF–artículo aparecen en ambas fuentes. Ocho coinciden en
  cantidad, siete códigos por OF aparecen solo en previsto y 49 solo en
  imputación. Los recuentos se hacen por OF, artículo y unidad.
- **Tarea** es la cantidad guardada en `CPRMOMaterial` por tarea de la
  OF. Hay filas en **60 de 118** rectangulares, incluidas dos que también
  tienen previstos. La tabla conserva ambas cantidades. La definición de
  `_MaterialesPrevistosOF` no estaba visible para esta cuenta y se desconoce
  por qué una OF histórica puede tener una fuente, ambas o ninguna.
- **Imputado** es la suma de `CPRImputationMaterialMO.Quantity` por
  artículo en su unidad de almacén. Hay movimientos en **116 de 118**
  rectangulares. En estas 118 no hubo cantidades negativas ni movimientos
  marcados como rechazo. `0014568` y `0085065` tienen fecha de fin sin
  imputaciones. `0232735` ya tiene movimientos y carece de fecha de fin
  real. El JSON conserva segunda unidad, movimientos y fechas.

Los metros de tubo y riel se calculan con la longitud de barra que indica
la ficha del artículo, 6 m para el Ø50 habitual y 5 m para `RIELGAL30MM`.
La superficie de rollo es longitud por ancho nominal según la unidad,
por ejemplo `ML250` × 2,50 m. Son equivalencias de almacén. Las longitudes
de corte, la merma y el material montado requieren el despiece.

## Medidas contrastadas y relaciones observadas

| Pedido / OF | Tipo y unidades | Ancho × fondo × alto (m) | Cierres según escaneo | Ø50 / riel / ganchos / ollaos imputados |
| --- | --- | --- | --- | --- |
| AR2500136 / 0212607 | 2 aguas, 1 | 6 × 12 × 2,30 | Todo el perímetro, con ruedas y riel | 19 barras / 7 barras / 85 ud / 128 ud |
| AR2103178 / 0168439 | 2 aguas, 1 | 4 × 4 × — | Sin cierres, riel perimetral | 8 barras / 4 barras / 50 ud / 50 ud |
| AR2202947 / 0181620 | 4 aguas, 1 | 4 × 8 × 2,25 | Sin cierres, se pidió riel para más adelante | 10 barras / 6 barras / 54 ud / 60 ud |
| AR2505740 / 0222643 | 4 aguas, 1 | 4,50 × 5 × — | Tres lados con ventana, gomas en techo | 10 barras / 4 barras / 50 ud / 76 ud |
| AR2300396 / 0188428 | 4 aguas, 10 | Varias plantas × 2,30 nominal en RPS | Dos grupos de 4 y 6. Cierres localizados y canalones en croquis. La línea de venta dice sin riel | 122 barras / 4 barras / 511 ud / 287 ud |
| AR2602825 / 0229338 y asociadas | Dos cambios de lona | Dos techos nominales de 3,92 × 3,85 en la oferta | Seis ventanas, dos puertas y canalón. Estructuras de aluminio existentes | La OF de los dos techos imputa 24,50 ml de lona de 2,50 m de ancho |

- En 84 OF de una sola carpa se pudo extraer una planta en centímetros del
  texto de venta o del escaneo con un patrón conservador. En 67 consta
  consumo positivo de `GANCHOACIN65MMCO`. Entre las diez con cierres
  perimetrales, hay **2,29–2,67 ganchos por metro de perímetro**, con
  mediana 2,37. En las ocho descritas sin cierres, hay **2,25–3,13**,
  con mediana 2,43. Piloño da 85/36 = 2,36. Una carpa sin cierres
  como Sabino lleva 54 y otra como Campos-Taboada lleva 50. La densidad
  es orientativa y el consumo de ganchos por sí solo no identifica cierres.
  La OF `0211556`, 8,63 × 4,75 m y un solo cierre descrito, registra
  140 ganchos (5,23/m), el extremo superior de la muestra.
- El riel es un dato de pedido independiente de los cierres. En los dos
  escaneos sin cierres citados se pidieron 16 y 24 m de perímetro,
  frente a 20 y 30 m nominales de barra imputada. En Piloño son 36 m
  de perímetro frente a 35 m imputados. Extraco imputa 20 m de riel
  aunque la venta dice sin riel. Estas cifras no identifican el corte o
  la longitud finalmente instalada.
- En Piloño, de 6 × 12 m, hay 8 discos `PCAC45`; en `0171175`,
  de 4,50 × 12 m, hay 10. Si hubo un disco por pie y dos pies por
  pórtico, serían cuatro y cinco alineaciones. El mismo fondo ya da dos
  recuentos distintos con ese supuesto. El escaneo de `0171175` confirma
  la planta y señala un refuerzo en la zona de muro. En Casa Guerra (4,50 × 5 m),
  el croquis sí dibuja seis pies, dos vanos longitudinales de 2,50 m
  y coincide con seis discos. La evidencia disponible no fija
  una separación de pórticos para todos los anchos y tipos.
- Muelle 7 (Extraco) tiene cuatro plantas de 4 m de ancho con fondos
  de 6,136, 6,273, 6,273 y 10,78 m. En WAM aparecen tres tramos de
  8 × 4 m y una carpa aislada de 4,50 × 3 m entre las seis unidades.
  La imputación de la única OF no reparte materiales por carpa.

## Cruce de códigos y los tres casos del Excel

Las 20 referencias de los cuatro bloques de materiales de la hoja `RPS`
existen en el catálogo. **`TUBGA25MM0MM1,5` está de baja desde el
28/11/2022**. La fórmula propone 5,7067 barras (34,24 m nominales) para
Piloño. `TUBGA25MM25MM1,5` sigue activo. No hay imputaciones de esos
dos códigos Ø25 en ninguna de las 116 OF rectangulares con movimiento.
Sí aparece Ø20 en algunas, incluidas 4 barras de 6 m en Casa Guerra.
`PCAR5015` existe y se imputa en intervenciones, pero no aparece imputado
en la cohorte rectangular. `C45`, `P45` y `R5001`–`R5015` sin prefijo
son referencias que no aparecen como códigos exactos de artículo en el
catálogo consultado. El disco C45 figura como `PCAC45` y los empalmes
R50xx como `PCAR50xx`. En el catálogo comercial también constan de baja
`CARPJAIM` y `CARPSAH` desde el 30/08/2023.

| Caso | Bloque local del Excel | Lo que consta en RPS |
| --- | --- | --- |
| 0212607, Piloño | Las 11 cantidades de K–M coinciden con la suma por artículo del bloque calculado C–D del mismo caso | 19 barras Ø50 y varias uniones coinciden, pero hay 85 ganchos frente a 82, 7 barras de riel frente a 7,064 y 17 manguitos frente a 16. RPS imputa 74,85 ml de lona blanca de 3 m de ancho (224,55 m² nominales), frente al código de lona negra de 2,50 m del Excel (75,8435 ml). No figura el cristal del Excel. Hay ruedas, ollaos, arandelas, otros herrajes y dos `PCAR5010` que no están en ese bloque. |
| 0188428, Extraco | Diez valores de O–Q coinciden con **el previsto dividido por cinco**, incluidas 18 barras Ø50, 1,5068 barras de riel, 12 discos C45 y 2 manguitos | La OF de 10 carpas prevé 90 barras Ø50, 7,534 de riel, 60 discos y 10 manguitos. Imputa 122, 4, 60 y 134, respectivamente. También quedan imputados 179,80 ml de lona blanca de 2,50 m, 511 ganchos y 287 ollaos. El previsto de la lona es negro (185,1757 ml). La proporción de cinco es una coincidencia aritmética. Se desconoce qué representaba el bloque O–Q. |
| 0222643, Casa Guerra | El bloque calculado F–H pertenece a esta OF de 2025 y propone lona blanca de 2,50 m, 9 barras Ø50, 0 ganchos y 0,8534 barras de riel | Hay 28,05 ml de lona verde de 3 m (84,15 m² nominales), 14,90 ml de cristal de 1,40 m, 10 barras Ø50, 50 ganchos, 4 barras de riel, 36 ruedas y 76 ollaos. Los tres laterales con ventana están documentados en el pedido. |

## Dibujos de Oficina Técnica

Se inventariaron **326 archivos** accesibles, 316 visibles por defecto y
10 ocultos. La cifra inicial de 347 no se reprodujo en este listado. Las
fechas son de última modificación de los archivos (04/01/2003 a
24/11/2026), así que pueden diferir de las fechas comerciales. Hay 179
DWG, 69 BAK, 35 JPG y 6 PDF, además de hojas de cálculo, registros,
bloqueos y otros formatos.

Se copiaron tres DWG a la carpeta temporal y se convirtieron con ODA.
`AR2103178-1` rotula «CARPA 2 AGUAS SERIE 50 mm» y «RIEL TODO ALREDEDOR».
`AR2202947` rotula cuatro aguas. `AR2505740` rotula cuatro aguas, riel
alrededor y pinches soldados. Los DXF contienen cotas y geometría de
varias vistas. Se usaron para corroborar esos rótulos, sin deducir una
lista de cortes automática. En Broña, las notas de taller documentan
un techo curvo tomado de muestra, varillas de tensado y un refuerzo
en la parte central. Es un encargo de confección sobre una estructura
existente.

## Dudas para taller y Oficina Técnica

1. ¿Qué ancho, fondo o condición de montaje obliga a añadir un pórtico
   o refuerzo en cada modelo? ¿Se cuentan de forma distinta los casos
   de 12 m de fondo con 8 y con 10 discos?
2. ¿Qué lleva los ganchos, qué lleva las ruedas y qué lleva los ollaos?
   ¿Qué separación y qué remate se usan en techo, cierres y esquinas?
   ¿Qué datos de riel se eligen por lado aunque todavía no se pida un cierre?
3. ¿Para qué piezas se pide tubo Ø25 y qué código activo hay que usar
   en lugar del redondo de baja? ¿Cuándo corresponde el tubo Ø20
   que figura en Casa Guerra?
4. ¿Qué significa el bloque de referencia de Extraco para el taller y
   se conserva el despiece por unidad o por zona? En AR.21.00355, ¿qué
   techo se hizo finalmente, el escrito en la hoja o el del croquis?
5. ¿Cuándo se usa el disco C45 frente a la base de otro tipo? ¿Qué serie
   de piezas corresponde a la pirámide cuadrada, la jaima o la
   hexagonal y cuáles se compran como conjunto?

## Datos y reproducción

- `tmp/carpas-casos/estudio.json` contiene las OF y líneas comerciales
  clasificadas, los materiales por OF, el cruce de códigos, las notas
  comerciales, los recuentos por familia y el cotejo del Excel.
- `descubrimiento.json`, `detalle-rps.json` y `enriquecido-rps.json`
  preservan la extracción, el alcance, los movimientos y los materiales
  de tarea. `dibujos.json` inventaría cada archivo y su fecha.
  `dibujos-dxf.json` recoge cotas y rótulos de las tres conversiones.
  `medidas-escaneos.json` y `medidas-rps.json` permiten repetir
  el contraste de la muestra.
- Desde el repo, ejecutar `tmp/carpas-casos/inventariar.ps1`, y luego
  con Node los scripts `descubrir.mjs`, `enriquecer.mjs`,
  `analizar.mjs`, `medidas-rps.mjs` y `tablas.mjs` de esa carpeta.
  Se usó la conexión de RPS existente, con consultas SELECT. El bloque
  del Excel se cruzó con las celdas de la copia local. En nueve escaneos
  se revisaron las páginas que daban medidas o remates y en Extraco
  las primeras páginas técnicas del PDF de 29 páginas.

<!-- TABLAS GENERADAS -->

## Resumen de materiales de la carpa rectangular

Los recuentos se refieren a OF con cantidad neta distinta de cero. Las columnas abarcan las poblaciones de 5, 60 y 116 OF con datos en cada fuente. El JSON contiene el mismo resumen por tipo y para las variantes.

| Familia | Previsto (OF y cantidad) | Tarea (OF y cantidad) | Imputado (OF y cantidad) |
| --- | --- | --- | --- |
| Lona | 5 OF · 236,9058 ML250 · 76,5 ML120 (684,0645 m² nominales) | 4 OF · 308,6357 ML250 · 25,5 ML120 (802,1893 m² nominales) | 113 OF · 2602,94 ML250 · 1059,88 ML300 · 59,35 ML153 · 439,97 ML120 · 32,8 ML220 · 7,93 M² (10.377,9195 m² nominales) |
| Ollaos | — | — | 107 OF · 7660 UNI |
| Cuerda y goma | — | — | 94 OF · 2588 METROS · 593 UNI |
| Uniones y bases | 4 OF · 358 UNI | 5 OF · 433 UNI | 94 OF · 3250 UNI |
| Ganchos | 2 OF · 66 UNI | — | 93 OF · 5444 UNI |
| Otros | — | 4 OF · 506 UNI · 24 BARRA (144 m nominales) | 88 OF · 4998,45 UNI · 242,5 METROS · 100,5715 M² · 38,5 BARRA · 0,6 ML150 · 2,7 ML122 · 2,457 ML126 (193,68 m nominales) |
| Tubo galv. 50 | 4 OF · 111 BARRA (666 m nominales) | 4 OF · 594 BARRA (3564 m nominales) | 85 OF · 1014 BARRA (6084 m nominales) |
| Arandelas | — | — | 74 OF · 5470 UNI |
| Ruedas y topes de guía | — | 1 OF · 100 UNI | 70 OF · 2452 UNI |
| Riel | 3 OF · 11,3048 BARRA (56,524 m nominales) | 2 OF · 20,534 BARRA (102,67 m nominales) | 62 OF · 304 BARRA (1520 m nominales) |
| Cintas, hebillas y keder | — | — | 60 OF · 1690,05 METROS · 2478 UNI |
| Velcro | — | — | 56 OF · 1666,8 METROS |
| Cristal PVC | 2 OF · 23,438 ML137 (32,11 m² nominales) | — | 52 OF · 365,54 ML140 · 402,91 ML137 (1063,7427 m² nominales) |
| Otros tubos | — | 1 OF · 24 BARRA (144 m nominales) | 18 OF · 86 BARRA (516 m nominales) |
| Tubo galv. 25 | 3 OF · 3,0243 BARRA (18,1457 m nominales) | 1 OF · 1,4191 BARRA (8,5145 m nominales) | — |

Ningún código tiene presencia del 100 % entre las 116 OF con movimiento. El mayor recuento individual es de 104 para el ollao plano de 14. La lona aparece en 113 OF entre varios códigos. Los ceros indican ausencia de imputaciones en el histórico extraído.

<details>
<summary>Frecuencia de todos los códigos imputados o usados en el Excel</summary>

| Código | 2 aguas / 61 | 4 aguas / 55 | Total / 116 |
| --- | --- | --- | --- |
| OLLAOLPN14 | 53 | 51 | 104 |
| PCAR5007 | 43 | 51 | 94 |
| PCAC45 | 41 | 51 | 92 |
| GANCHOACIN65MMCO | 44 | 42 | 86 |
| TUBGA50MM0MM1,5 | 42 | 43 | 85 |
| PCAR5002 | 42 | 33 | 75 |
| ARANCCLPN30 | 44 | 29 | 73 |
| GOMAELBLAN8MM | 38 | 33 | 71 |
| RIELGAL30MM | 31 | 31 | 62 |
| RUEDARIEL30MMDO | 30 | 29 | 59 |
| HEBIPRHC25MM | 31 | 25 | 56 |
| PCAR5010 | 2 | 50 | 52 |
| PCAR5008 | 2 | 49 | 51 |
| PCAR5003 | 41 | 1 | 42 |
| PCAR5013 | 2 | 33 | 35 |
| PCAR5014 | 1 | 33 | 34 |
| MASCPAP120PV | 18 | 15 | 33 |
| ARANDELPN30 | 9 | 22 | 31 |
| CRISTATP140650 | 14 | 16 | 30 |
| PLEACIN | 14 | 16 | 30 |
| ANIACIN | 14 | 15 | 29 |
| CINTASBLAN25MM | 19 | 10 | 29 |
| PCAR5001 | 29 | 0 | 29 |
| CINTASNEGR25MM | 12 | 15 | 27 |
| TOFRESAHECO | 15 | 9 | 24 |
| VEBCOSBLAN50MM | 15 | 9 | 24 |
| VEBCOSNEGR50MM | 10 | 14 | 24 |
| CRISTIATP137650 | 14 | 7 | 21 |
| LAC650BLANP250 | 15 | 6 | 21 |
| GOMAELNEGR8MM | 10 | 10 | 20 |
| LAC650BLANP300 | 14 | 6 | 20 |
| PCAELO2 | 8 | 10 | 18 |
| PCAR5011 | 7 | 11 | 18 |
| VESSOLNEGR50MM | 8 | 8 | 16 |
| PCAR5004 | 7 | 8 | 15 |
| VESCOSBLAN50MM | 7 | 8 | 15 |
| GAMAM2NEGRP250 | 5 | 7 | 12 |
| RUEDARIEL30MMSP | 4 | 8 | 12 |
| VESSOLBLAN50MM | 8 | 4 | 12 |
| TUBGA20MM0MM1,5 | 7 | 3 | 10 |
| EXT_CINCAR | 6 | 3 | 9 |
| TUBLI3/8 | 4 | 4 | 8 |
| VESCOSNEGR50MM | 3 | 5 | 8 |
| GANCHOHG65MMCO | 2 | 5 | 7 |
| GAMAM2CR14P250 | 3 | 1 | 4 |
| NS86B1NEGRP250 | 1 | 3 | 4 |
| STPLUSMA13P250 | 2 | 2 | 4 |
| ALPHANEGRP250 | 2 | 1 | 3 |
| B8000NE05P250 | 1 | 2 | 3 |
| CINPVCNEGR45MM | 2 | 1 | 3 |
| EXT_LACAR | 0 | 3 | 3 |
| OLLAOLPN00 | 1 | 2 | 3 |
| PCAR5012 | 1 | 2 | 3 |
| RESTOPVC | 1 | 2 | 3 |
| VESCOSBLAN30MM | 1 | 2 | 3 |
| ACRILI2038P120 | 0 | 2 | 2 |
| ACRILI2596P120 | 0 | 2 | 2 |
| ALPHAARENP250 | 2 | 0 | 2 |
| ALPHAVE26P250 | 0 | 2 | 2 |
| ANILABHC | 0 | 2 | 2 |
| ARANDELPN25 | 1 | 1 | 2 |
| CINPVCBLAN45MM | 1 | 1 | 2 |
| CINTANEGR25MM | 2 | 0 | 2 |
| CRESOLBLANTR | 0 | 2 | 2 |
| DIN933HCM1030 | 2 | 0 | 2 |
| LAC650MR17P300 | 2 | 0 | 2 |
| PASABLSNEGR25MM | 1 | 1 | 2 |
| PLEAC40MM6MM | 1 | 1 | 2 |
| PLECI40MM6MM | 1 | 1 | 2 |
| RESTOACRILICO | 0 | 2 | 2 |
| RESTOCINTA | 2 | 0 | 2 |
| RESTOMASCARA | 1 | 1 | 2 |
| STPLUSCR14P250 | 1 | 1 | 2 |
| STPLUSGR37P250 | 2 | 0 | 2 |
| STPLUSGR38P250 | 1 | 1 | 2 |
| STPLUSVE28P250 | 1 | 1 | 2 |
| TORTAENEGRM4,213 | 0 | 2 | 2 |
| VEBCOSBLAN30MM | 0 | 2 | 2 |
| VESHFNEGR50MM | 1 | 1 | 2 |
| VFLTR280P122 | 1 | 1 | 2 |
| VIPFRBE88P250 | 2 | 0 | 2 |
| ACRDOC085P153 | 0 | 1 | 1 |
| ACRILI2170P120 | 0 | 1 | 1 |
| ACRILI2226P120 | 0 | 1 | 1 |
| ACRILI2242P120 | 0 | 1 | 1 |
| ACRILI2316P120 | 0 | 1 | 1 |
| ACRILI2354P120 | 0 | 1 | 1 |
| ACRILIVISOP153 | 0 | 1 | 1 |
| ACRRES2226P120 | 0 | 1 | 1 |
| ALPHAMR04P250 | 1 | 0 | 1 |
| ALPHANEGRP220 | 0 | 1 | 1 |
| ANIHC | 1 | 0 | 1 |
| ARANCCLPNN30 | 1 | 0 | 1 |
| B6000PMR17P300 | 0 | 1 | 1 |
| B8000CREMP250 | 0 | 1 | 1 |
| B8000MARFP250 | 0 | 1 | 1 |
| CASMAQEJE5078MM | 0 | 1 | 1 |
| CASPUNCEJE78MM | 0 | 1 | 1 |
| CHINDALLASE8080 | 1 | 0 | 1 |
| CINTANARJ50MM | 1 | 0 | 1 |
| CORRHGGRIS43CM | 1 | 0 | 1 |
| CRISTATP1371000 | 0 | 1 | 1 |
| CRISTIATP140650 | 0 | 1 | 1 |
| CURSORBLAN10MM2M | 0 | 1 | 1 |
| CURSORPLTA10MM2M | 0 | 1 | 1 |
| DIN933AIA2M870 | 0 | 1 | 1 |
| ELITSOSTBL16 | 0 | 1 | 1 |
| ESEHC40MM4MM | 0 | 1 | 1 |
| EXT_GALVANIZAR | 1 | 0 | 1 |
| G650GR30P250 | 0 | 1 | 1 |
| G650VE26P300 | 0 | 1 | 1 |
| GAMAM2AZEUP250 | 1 | 0 | 1 |
| GAMAM2GR30P250 | 0 | 1 | 1 |
| GAMAM2MA13P250 | 1 | 0 | 1 |
| GAMAM2NA04P250 | 0 | 1 | 1 |
| GAMAM2VE26P250 | 0 | 1 | 1 |
| GANCHOAC50MMCE | 1 | 0 | 1 |
| GANUÑAAC35MMCE | 1 | 0 | 1 |
| GOMAELBLAN7MM | 0 | 1 | 1 |
| HEBIACBLAN25MM2P | 0 | 1 | 1 |
| HEBIACNEGR20MM2P | 0 | 1 | 1 |
| IPN12AC120 | 0 | 1 | 1 |
| LAC640BL10P300 | 0 | 1 | 1 |
| MANIVERBLAN120C | 0 | 1 | 1 |
| MOSQBOACIN60MM | 0 | 1 | 1 |
| OLLAOLPNN14 | 1 | 0 | 1 |
| PASCORBLANPVC25 | 1 | 0 | 1 |
| PCAPA12 | 1 | 0 | 1 |
| PERFLECOBLAN600C | 1 | 0 | 1 |
| PIQUETACIN25MM4, | 0 | 1 | 1 |
| PIQUETHC37MM6MM | 1 | 0 | 1 |
| PLEHC | 1 | 0 | 1 |
| POLY10NEGRP250 | 1 | 0 | 1 |
| PUNI280BL16600C | 0 | 1 | 1 |
| PUNI280BL16700C | 0 | 1 | 1 |
| RECORDGR38P220 | 0 | 1 | 1 |
| RESIDUOSPROVE | 1 | 0 | 1 |
| RESTOCRISTA650 | 1 | 0 | 1 |
| STPLUSBL10P250 | 1 | 0 | 1 |
| STPLUSBURDP250 | 0 | 1 | 1 |
| STPLUSBURDP300 | 0 | 1 | 1 |
| STPLUSMA13P300 | 1 | 0 | 1 |
| TAPOPLUN280BL16 | 0 | 1 | 1 |
| TENCARAC50MMNM | 1 | 0 | 1 |
| TENKEDBLAN13MM2S | 1 | 0 | 1 |
| TENKREBLAN13MM2S | 1 | 0 | 1 |
| TOPFR8986P153 | 1 | 0 | 1 |
| TUBLI1/2" | 1 | 0 | 1 |
| TUERCAHGM10 | 1 | 0 | 1 |
| TURA80HG600C | 0 | 1 | 1 |
| TURA80HG700C | 0 | 1 | 1 |
| V451BLANP126 | 1 | 0 | 1 |
| VARILLAVAINARBLA | 0 | 1 | 1 |
| VEBSOLBLAN50MM | 0 | 1 | 1 |
| VEBSOLNEGR50MM | 0 | 1 | 1 |
| VIPFRMA13P250 | 1 | 0 | 1 |
| VIPFRMR14P250 | 0 | 1 | 1 |
| VITEAD1BLIMP150 | 1 | 0 | 1 |
| TUBGA25MM0MM1,5 | 0 | 0 | 0 |
| PCAR5015 | 0 | 0 | 0 |
| TUBGA25MM25MM1,5 | 0 | 0 | 0 |

</details>

## Otras familias de carpa y cenador

| Tipo RPS | OF | Pedidos con OF | Cantidad de OF | OF con movimientos |
| --- | --- | --- | --- | --- |
| Jaima | 8 | 7 | 9 | 8 |
| Pirámide cuadrada, 4 aguas | 8 | 8 | 9 | 8 |
| H10 | 2 | 0 | 2 | 1 |
| Aluminio con producción auxiliar | 9 | 8 | 23 | 9 |
| Jaima Sahara | 3 | 3 | 4 | 3 |
| Cenador Elit | 2 | 2 | 2 | 2 |
| Carpa eólica | 1 | 1 | 1 | 1 |
| Plegable con producción TGM | 85 | 77 | 166 | 84 |

La cantidad de OF es la registrada en fabricación. En plegables con producción TGM, 166 en fabricación frente a 175 en venta codificada, de las que 172 unidades tienen OF. La producción puede corresponder a rotulación u otro trabajo auxiliar sobre un conjunto de catálogo. Los dos H10 no enlazan pedido en RPS.

| Producto comercial | Líneas | Pedidos | Unidades | Líneas sin OF válida |
| --- | --- | --- | --- | --- |
| Carpa de aluminio | 18 | 16 | 24 | 18 |
| Plegable de catálogo | 535 | 480 | 863 | 535 |
| Cenador de catálogo | 1 | 1 | 1 | 1 |
| Carpa TGM para venta o alquiler | 15 | 15 | 21 | 15 |

## Inventario por carpeta y pedido

| Carpeta | Archivos | DWG | Modificación más antigua | Modificación más reciente |
| --- | --- | --- | --- | --- |
| Raíz | 8 | 0 | 2021-01-25 | 2026-11-24 |
| AR2602825-O Chiringo Broña | 11 | 0 | 2026-07-06 | 2026-07-06 |
| CARPA / archivos sueltos | 21 | 8 | 2005-03-31 | 2026-07-06 |
| CARPA / 2 AGUAS | 86 | 54 | 2003-03-27 | 2026-03-17 |
| CARPA / 4 AGUAS | 88 | 64 | 2003-06-12 | 2026-05-21 |
| CARPA / ANCHO 10 | 6 | 2 | 2004-03-08 | 2023-03-24 |
| CARPA / CUADRADA | 30 | 19 | 2003-01-04 | 2023-06-16 |
| CARPA / FOTOS | 10 | 0 | 2003-09-30 | 2025-12-05 |
| CARPA / HEXAGONAL | 4 | 3 | 2003-01-14 | 2006-03-22 |
| CARPA / JAIMA | 24 | 12 | 2003-11-11 | 2020-03-05 |
| CARPA / LONAS | 15 | 7 | 2015-07-21 | 2019-05-29 |
| CARPA / PLEGABLE | 13 | 7 | 2021-09-21 | 2023-11-14 |
| CENADOR | 10 | 3 | 2017-03-29 | 2026-08-11 |

| Pedido | Carpeta relativa | Fechas de modificación | OF en sus líneas de venta |
| --- | --- | --- | --- |
| AR2602825 | AR2602825-O Chiringo Broña | 2026-07-06 | 0229342, 0229339, 0229340, 0229341, 0229338 |
| AR2103178 | CARPA/2 AGUAS, CARPA/2 AGUAS/Nueva carpeta | 2021-06-03 | 0168439 |
| AR2105086 | CARPA/2 AGUAS, CARPA/2 AGUAS/Nueva carpeta | 2021-08-26 | 0171709 |
| AR2106186 | CARPA/2 AGUAS/Nueva carpeta | 2021-10-07 | 0173509, 0173508 |
| AR2101552 | CARPA/4 AGUAS | 2021-04-05 | 0165643 |
| AR2505740 | CARPA/4 AGUAS | 2025-11-27 | 0222643 |
| AR1805963 | CARPA/4 AGUAS/Nueva carpeta | 2018-10-04 | 0133361, 0133362, 0133363 |
| AR2202947 | CARPA/4 AGUAS/Nueva carpeta | 2022-06-15 | 0181620 |
| AR2301073 | CARPA/ANCHO 10 | 2023-03-24 | 0189712, 0189711, 0189710 |
| AR1702651 | CARPA/LONAS | 2017-05-29 | 0111331 |
| AR2104526 | CARPA/PLEGABLE | 2022-12-28 | 0170721 |
| AR2105464 | CARPA/PLEGABLE | 2021-09-28, 2021-09-29 | 0172315, 0174386, 0172314 |
| AR2403891 | CENADOR | 2024-08-01 | 0206837, 0206836 |

## Lista de las 118 OF rectangulares

| OF | Pedido | Fecha | Cliente | Tipo por artículo | Unidades en OF | Códigos previstos | Códigos de tarea | Códigos imputados |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0004234 | AR.10.01733 | 2010-04-09 | SERIGRAFIA PUBLICIDAD IMAGEN, S. L. | 4 aguas | 1 | 0 | 9 | 9 |
| 0006346 | AR.10.03035 | 2010-06-02 | FUSION MEDIEVAL S.L. | 2 aguas | 1 | 0 | 6 | 4 |
| 0008511 | AR.10.04174 | 2010-07-09 | ELECTRO AGRO FENE, S.L | 2 aguas | 1 | 0 | 10 | 10 |
| 0009519 | AR.10.04713 | 2010-07-31 | BOGO FERNANDEZ Y OTRO, S. C. | 2 aguas | 1 | 0 | 4 | 4 |
| 0010832 | AR.10N00649 | 2010-09-03 | RODRIGUEZ VAZQUEZ, JOSE MANUEL | 2 aguas | 1 | 0 | 4 | 4 |
| 0014568 | AR.10.07188 | 2010-12-13 | TOLDOS GOMEZ S.L. | 2 aguas | 1 | 0 | 0 | 0 |
| 0014569 | AR.10.07188 | 2010-12-13 | TOLDOS GOMEZ S.L. | 2 aguas | 1 | 0 | 0 | 1 |
| 0021402 | AR.11.02859 | 2011-05-25 | HOTEL PUNTA DEL ESTE S.L.U. | 2 aguas | 1 | 0 | 12 | 13 |
| 0021519 | AR.11.02922 | 2011-05-28 | MARIA JESUS Y EMILIO MOSQUERA RODRIGUEZ S.C. | 4 aguas | 1 | 0 | 10 | 10 |
| 0022108 | AR.11N00416 | 2011-06-09 | BERMUDEZ FIGUEIRA, JOSE | 4 aguas | 1 | 0 | 16 | 16 |
| 0022140 | AR.11.03209 | 2011-06-09 | BARREIRO GOMEZ, OLEGARIO MANUEL | 4 aguas | 1 | 0 | 13 | 13 |
| 0022596 | AR.11.03428 | 2011-06-17 | ABELEDO BRAGA, DAVID | 4 aguas | 1 | 0 | 14 | 15 |
| 0033406 | AR.12N00185 | 2012-04-14 | LEIRA CARPENTE, JUAN | 4 aguas | 1 | 0 | 9 | 9 |
| 0034264 | AR.12.01915 | 2012-05-07 | CADAVEIRA GARCIA, JESUS | 4 aguas | 1 | 0 | 17 | 17 |
| 0036255 | AR.12.02739 | 2012-06-14 | VALIÑO QUINTEIRO, MANUEL | 2 aguas | 1 | 0 | 7 | 7 |
| 0039623 | AR.12.04229 | 2012-09-03 | SUMINISTROS DE BEBIDAS ANDOFRAN, S. L. | 2 aguas | 1 | 0 | 10 | 11 |
| 0042044 | BE.12N00195 | 2012-10-30 | CONCELLO DE MONFERO | 2 aguas | 1 | 0 | 13 | 14 |
| 0048476 | AR.13.01789 | 2013-04-23 | COMUNIDAD DE MONTES FILGUEIRA | 2 aguas | 1 | 0 | 20 | 20 |
| 0049998 | AR.13.02460 | 2013-05-27 | SALGADO CAJARAVILLE, CELIA | 4 aguas | 1 | 0 | 15 | 15 |
| 0050959 | AR.13N00342 | 2013-06-13 | LAMAS CARRIL, LUIS | 4 aguas | 1 | 0 | 12 | 12 |
| 0050979 | AR.13N00344 | 2013-06-13 | RODRIGUEZ VAZQUEZ, JOSE RAMON | 4 aguas | 1 | 0 | 11 | 11 |
| 0053221 | AR.13.03908 | 2013-08-01 | MAHOU, S.A. | 4 aguas | 1 | 0 | 23 | 23 |
| 0056380 | AR.13.05294 | 2013-10-16 | DISTRIBUCIONES PRIEGUE, S.L. | 4 aguas | 1 | 0 | 17 | 17 |
| 0056971 | AR.13.05630 | 2013-10-31 | DISTEVA, S. L. | 4 aguas | 1 | 0 | 21 | 21 |
| 0061360 | AR.14.00911 | 2014-02-20 | CARBALLA JIMENEZ, JUAN | 4 aguas | 1 | 0 | 24 | 24 |
| 0064697 | AR.14.02450 | 2014-05-02 | HIJOS DE RIVERA, S.A.U. | 4 aguas | 1 | 0 | 15 | 15 |
| 0065022 | AR.14N00224 | 2014-05-09 | SOUTO REY, FLORA | 4 aguas | 1 | 0 | 13 | 13 |
| 0066055 | AR.14.03080 | 2014-05-29 | BRASERIA CARBALLEIRA C.B. | 2 aguas | 2 | 0 | 14 | 14 |
| 0066694 | AR.14.03320 | 2014-06-09 | LOPEZ LOPEZ, ANIBAL | 4 aguas | 1 | 0 | 18 | 18 |
| 0068346 | AR.14.04202 | 2014-07-11 | SOUTO VARELA, JOSE ANTONIO | 4 aguas | 1 | 0 | 12 | 12 |
| 0069723 | AR.14.04920 | 2014-08-09 | PARROQUIA DE SANTIAGO DO DEAN (ARZOBISPO DE STGO) | 4 aguas | 1 | 0 | 12 | 12 |
| 0082496 | AR.15.03448 | 2015-06-23 | ORECO CORUÑA, S.L. | 2 aguas | 1 | 0 | 18 | 18 |
| 0083148 | AR.15N00393 | 2015-07-07 | LOPEZ VILARIÑO, MANUEL | 4 aguas | 1 | 0 | 22 | 22 |
| 0084433 | AR.15.04425 | 2015-08-03 | CANOSA AGUILAR, BERNARDO | 2 aguas | 1 | 0 | 18 | 17 |
| 0085065 | AR.15.04755 | 2015-08-20 | GESTION INTEGRAL DE PROYECTOS DEL NOROESTE S.L. | 4 aguas | 1 | 0 | 0 | 0 |
| 0087890 | AR.15.06129 | 2015-10-27 | COMPOSTELA MOVIL,  S.A. | 2 aguas | 1 | 0 | 14 | 14 |
| 0097953 | AR.16.03463 | 2016-06-16 | BEBIDAS GONTAN S.L. | 4 aguas | 1 | 0 | 21 | 21 |
| 0099823 | AR.16.04381 | 2016-07-26 | YAÑEZ ARMESTO, MARIA DEL PILAR | 4 aguas | 1 | 0 | 27 | 27 |
| 0102761 | AR.16.05859 | 2016-10-04 | MAQUINARIA AUTOMATICA DEL NOROESTE, S. A. , | 2 aguas | 1 | 0 | 14 | 14 |
| 0104059 | AR.16.06497 | 2016-11-07 | MAHOU, S.A. | 2 aguas | 1 | 0 | 20 | 21 |
| 0107497 | AR.17.00623 | 2017-02-06 | MAHOU, S.A. | 2 aguas | 1 | 0 | 19 | 19 |
| 0111331 | AR.17.02651 | 2017-05-02 | MIGUEZ FILGUEIRAS, JUAN | 4 aguas | 1 | 0 | 12 | 12 |
| 0115918 | AR.17.05170 | 2017-08-03 | ZAS CEBRAL, MANUEL | 4 aguas | 1 | 0 | 13 | 14 |
| 0117111 | AR.17.05819 | 2017-09-08 | MORERA ANDREU, MARGARITA | 2 aguas | 1 | 0 | 11 | 11 |
| 0118097 | AR.17.06319 | 2017-10-02 | HOTEL CALZADA S.L | 2 aguas | 1 | 0 | 22 | 23 |
| 0123692 | AR.18.00999 | 2018-02-20 | GONZALEZ CASTELO, JOSE ANTONIO | 2 aguas | 1 | 0 | 13 | 13 |
| 0124695 | AR.18N00100 | 2018-03-12 | PORTEIRO AGRELO, MIGUEL | 4 aguas | 1 | 0 | 16 | 16 |
| 0126704 | AR.18.02540 | 2018-04-25 | AIN ACTIVE OM S.L | 2 aguas | 1 | 0 | 18 | 19 |
| 0127684 | AR.18.03016 | 2018-05-16 | SANTIAGO FREIRE, BERNARDINO | 4 aguas | 1 | 0 | 13 | 13 |
| 0128973 | AR.18.03639 | 2018-06-11 | SUPER BOCK BEBIDAS ESPAÑA, S.L. -UNICER ESPAÑA S.L. | 2 aguas | 1 | 0 | 16 | 13 |
| 0133786 | AR.18.06167 | 2018-10-04 | ADITIVOS E SERVICIOS GALEGOS SERGAL S.L | 4 aguas | 1 | 0 | 23 | 23 |
| 0140391 | AR.19.01634 | 2019-04-02 | PAZOS PONTE, FELISA | 2 aguas | 1 | 0 | 17 | 17 |
| 0142538 | AR.19.02670 | 2019-05-21 | HIJOS DE RIVERA, S.A.U. | 4 aguas | 1 | 0 | 23 | 23 |
| 0142784 | AR.19.02788 | 2019-05-24 | SUPERVISION Y CONTROL, S. A. UNIPERSONAL | 2 aguas | 1 | 0 | 10 | 10 |
| 0144218 | AR.19N00290 | 2019-06-21 | ARIAS VAZQUEZ, JOSE RAMON | 4 aguas | 1 | 0 | 14 | 14 |
| 0144756 | AR.19.03739 | 2019-07-03 | SUPERVISION Y CONTROL, S. A. UNIPERSONAL | 2 aguas | 1 | 0 | 10 | 10 |
| 0144757 | AR.19.03740 | 2019-07-03 | SUPERVISION Y CONTROL, S. A. UNIPERSONAL | 2 aguas | 1 | 0 | 10 | 10 |
| 0144758 | AR.19.03741 | 2019-07-03 | SUPERVISION Y CONTROL, S. A. UNIPERSONAL | 2 aguas | 1 | 0 | 10 | 10 |
| 0144759 | AR.19.03742 | 2019-07-03 | SUPERVISION Y CONTROL, S. A. UNIPERSONAL | 2 aguas | 1 | 0 | 10 | 10 |
| 0146234 | AR.19.04539 | 2019-08-13 | ALVAREZ BRAÑAS, EDELMIRO | 4 aguas | 1 | 0 | 21 | 21 |
| 0155616 | AR.20.03094 | 2020-06-11 | HIJOS DE RIVERA, S.A.U. | 4 aguas | 1 | 0 | 0 | 7 |
| 0156024 | AR.20.03309 | 2020-06-18 | EDUCANDUANCE S.L. | 2 aguas | 1 | 0 | 0 | 10 |
| 0157222 | AR.20.04244 | 2020-07-22 | SERVICIOS PUENTE LIÑARES  S.L | 2 aguas | 1 | 0 | 0 | 13 |
| 0158855 | AR.20.05282 | 2020-09-08 | CERVELA ALIMENTACION S.L.U. | 2 aguas | 1 | 0 | 0 | 15 |
| 0159849 | AR.20.05851 | 2020-10-05 | CONCELLO DE MONFERO | 2 aguas | 1 | 0 | 0 | 9 |
| 0160138 | AR.20.06034 | 2020-10-14 | DISCOSTA NORTE, S.L. | 2 aguas | 1 | 0 | 0 | 10 |
| 0160851 | AR.20.06424 | 2020-11-04 | TORIBIO VIQUEIRA OTERO, S. L. | 2 aguas | 1 | 0 | 0 | 16 |
| 0161587 | AR.20.06788 | 2020-11-24 | CONCELLO DE CEDEIRA | 2 aguas | 1 | 0 | 0 | 11 |
| 0162764 | AR.21.00086 | 2021-01-11 | MAHOU, S.A. | 4 aguas | 1 | 13 | 0 | 20 |
| 0163206 | AR.21.00355 | 2021-01-22 | RECAMAN TRABAZO, JOSE | 4 aguas | 1 | 0 | 0 | 11 |
| 0165208 | AR.21.01341 | 2021-03-12 | CABANAS RODRIGUEZ, MARIA JOSE | 4 aguas | 1 | 0 | 0 | 21 |
| 0165643 | AR.21.01552 | 2021-03-23 | ANCA CHOUCIÑO, MARIA JOSE | 4 aguas | 1 | 0 | 0 | 26 |
| 0166230 | AR.21.01875 | 2021-04-07 | BOUZA BOUZA, MARIA MANUELA | 2 aguas | 1 | 0 | 0 | 10 |
| 0166487 | AR.21.02026 | 2021-04-14 | BONOME PAZ, MARIA JOSE | 2 aguas | 1 | 0 | 0 | 18 |
| 0166550 | AR.21.02059 | 2021-04-15 | MARTINEZ CUPEIRO, AMADOR | 2 aguas | 1 | 0 | 0 | 1 |
| 0167277 | AR.21.02509 | 2021-04-30 | CANLEMAR, S. L. | 4 aguas | 1 | 0 | 0 | 23 |
| 0167634 | AR.21.02697 | 2021-05-07 | GONZALEZ DAVILA, NATIVIDAD | 4 aguas | 1 | 0 | 0 | 14 |
| 0167746 | AR.21.02756 | 2021-05-11 | DISTRIBUCIONES BLAS PEDRE REY, S. L. | 2 aguas | 1 | 10 | 0 | 19 |
| 0168258 | AR.21.03057 | 2021-05-24 | PARDO NOVAS, JESUS | 4 aguas | 1 | 0 | 0 | 18 |
| 0168439 | AR.21.03178 | 2021-05-27 | E.S. CAMPOS-TABOADA S.L. | 2 aguas | 1 | 0 | 0 | 12 |
| 0168659 | AR.21.03286 | 2021-06-01 | LAGO POUSO, ERUNDINO | 4 aguas | 1 | 0 | 0 | 17 |
| 0171020 | AR.21.04677 | 2021-07-23 | CASTRO BARROS, CONCEPCION | 2 aguas | 1 | 0 | 0 | 20 |
| 0171175 | AR.21.04785 | 2021-07-28 | XUNTA DE GALICIA | 2 aguas | 1 | 0 | 0 | 14 |
| 0171709 | AR.21.05086 | 2021-08-12 | LOPEZ GALDO, UBALDO | 2 aguas | 1 | 0 | 0 | 19 |
| 0173508 | AR.21.06186 | 2021-10-07 | GARCIA CACHEDA, ROCIO | 2 aguas | 2 | 0 | 0 | 24 |
| 0174282 | AR.21.06611 | 2021-10-28 | FLORIDA BOIRO S.L. | 2 aguas | 1 | 0 | 0 | 20 |
| 0177759 | AR.22.00883 | 2022-02-24 | FRIOBORBEN S.L | 4 aguas | 1 | 0 | 0 | 20 |
| 0181031 | AR.22.02649 | 2022-06-01 | CASTRO FRESCO, CARLOS | 4 aguas | 1 | 0 | 0 | 23 |
| 0181165 | AR.22.02720 | 2022-06-03 | CASAL VAZQUEZ, ELADIO | 4 aguas | 1 | 0 | 0 | 26 |
| 0181620 | AR.22.02947 | 2022-06-14 | RIBEIRAO, S. L. | 4 aguas | 1 | 0 | 0 | 15 |
| 0186023 | AR.22.05539 | 2022-10-28 | PULPERIA RIAL ANGUEIRA, S.L. | 4 aguas | 1 | 0 | 0 | 12 |
| 0186256 | AR.22.05630 | 2022-11-08 | GDES WIND S.L. | 2 aguas | 1 | 6 | 6 | 10 |
| 0188428 | AR.23.00396 | 2023-01-25 | EXTRACO CONSTRUCCIONS E PROXECTOS S. A. | 4 aguas | 10 | 11 | 11 | 20 |
| 0190023 | AR.23.01246 | 2023-03-10 | MAHOU, S.A. | 2 aguas | 1 | 0 | 0 | 6 |
| 0190323 | AR.23.01406 | 2023-03-20 | VAZQUEZ ALVAREZ, JORGE | 2 aguas | 1 | 0 | 0 | 8 |
| 0190623 | AR.23.01513 | 2023-03-27 | HIJOS DE RIVERA, S.A.U. | 4 aguas | 1 | 0 | 0 | 13 |
| 0190908 | AR.23.01705 | 2023-04-04 | RODRIGUEZ OTERO, MANUEL | 4 aguas | 1 | 0 | 0 | 23 |
| 0192713 | AR.23.02724 | 2023-05-22 | DISTRIBUCIONES BLAS PEDRE REY, S. L. | 2 aguas | 1 | 0 | 0 | 17 |
| 0192990 | AR.23.02834 | 2023-05-26 | CASA JUANITO S.L. | 4 aguas | 1 | 0 | 0 | 13 |
| 0204130 | AR.24.02240 | 2024-04-29 | QUEIJO COSTA, DOMINGO ANTONIO | 4 aguas | 1 | 2 | 1 | 15 |
| 0204429 | AR.24.02485 | 2024-05-07 | GDES WIND S.L. | 2 aguas | 1 | 0 | 0 | 10 |
| 0204622 | AR.24.02551 | 2024-05-09 | GARCIA CORDIDO, MANUEL | 4 aguas | 1 | 0 | 0 | 13 |
| 0206289 | AR.24.03586 | 2024-06-20 | PENA BARRO, MARIA ISABEL | 2 aguas | 1 | 0 | 0 | 12 |
| 0207169 | AR.24.04092 | 2024-07-12 | GOMEZ GARRIDO, LUCIA | 2 aguas | 1 | 0 | 0 | 12 |
| 0211556 | AR.24.06636 | 2024-11-28 | MIRAGAYA GARCIA, JOSE ANTONIO | 2 aguas | 1 | 0 | 0 | 21 |
| 0212341 | AR.25.00045 | 2025-01-07 | ASOCIACION VECIÑAL SOCIOCULTURAL DE CERNEIRA | 2 aguas | 1 | 0 | 0 | 20 |
| 0212607 | AR.25.00136 | 2025-01-14 | ASOCIACION DE MULLERES STA. CRUZ DE PILOÑO | 2 aguas | 1 | 0 | 0 | 21 |
| 0214136 | AR.25.00985 | 2025-02-27 | HIJOS DE RIVERA, S.A.U. | 2 aguas | 1 | 0 | 0 | 22 |
| 0214791 | AR.25.01291 | 2025-03-19 | AAVV CARBALLEIRA DE SAN MARTIÑO | 2 aguas | 1 | 0 | 0 | 21 |
| 0219003 | AR.25.03604 | 2025-07-07 | HIJOS DE RIVERA, S.A.U. | 4 aguas | 1 | 0 | 0 | 24 |
| 0221558 | AR.25.05113 | 2025-09-30 | EL QUIJOTE, S.C. | 4 aguas | 1 | 0 | 0 | 22 |
| 0222643 | AR.25.05740 | 2025-11-05 | GUERRA TABOADA, PILAR | 4 aguas | 1 | 0 | 0 | 23 |
| 0223027 | AR.25.05922 | 2025-11-17 | CARRACEDO SEVILLANO, MARTIN | 4 aguas | 1 | 0 | 0 | 10 |
| 0223733 | AR.25.06311 | 2025-12-15 | AA.VV. CAMPOSANCOS | 2 aguas | 1 | 0 | 0 | 21 |
| 0228357 | AR.26.02306 | 2026-05-15 | HIJOS DE RIVERA, S.A.U. | 4 aguas | 1 | 0 | 0 | 15 |
| 0228830 | AR.26.02569 | 2026-05-28 | SEDES DEL RIO, KIDIST | 2 aguas | 1 | 0 | 0 | 19 |
| 0229459 | AR.26.02911 | 2026-06-12 | FAJARDO SANTALLA, MARIA DE LOS ANGELES | 2 aguas | 1 | 0 | 0 | 21 |
| 0232735 | AR.26.04875 | 2026-10-01 | ALMACENES ORENSE, S.L. | 2 aguas | 1 | 0 | 0 | 23 |

## Lista de las 118 OF de variantes

<details>
<summary>Abrir el censo de variantes</summary>

| OF | Pedido | Fecha | Cliente | Tipo por artículo | Unidades en OF | Códigos previstos | Códigos de tarea | Códigos imputados |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0001711 | — | 2010-02-15 (inicio previsto) | — | Jaima | 1 | 0 | 5 | 5 |
| 0007555 | AR.10.03673 | 2010-06-23 | EQUITOL JEYCON, S. L. | Pirámide cuadrada, 4 aguas | 1 | 0 | 8 | 8 |
| 0008017 | AR.10N00484 | 2010-07-01 | GRUPO BACOGA, S. L. , | Jaima | 1 | 0 | 5 | 5 |
| 0014314 | — | 2010-12-27 (inicio previsto) | — | H10 | 1 | 0 | 0 | 0 |
| 0016149 | AR.11.00427 | 2011-02-01 | HOSTELVIM, S. L. | Pirámide cuadrada, 4 aguas | 1 | 0 | 9 | 9 |
| 0020915 | AR.11.02586 | 2011-05-13 | COMSA S.A. | Aluminio con producción auxiliar | 1 | 0 | 5 | 5 |
| 0021053 | AR.11.02659 | 2011-05-19 | RODRIGUEZ GANDARELA, JOSE MANUEL | Jaima Sahara | 1 | 0 | 6 | 6 |
| 0021730 | AR.11.03019 | 2011-06-01 | GARCIA VAZQUEZ, MARIA DEL PILAR | Jaima Sahara | 1 | 0 | 6 | 6 |
| 0021800 | AR.11N00392 | 2011-06-02 | SERIGRAFIA PUBLICIDAD IMAGEN, S. L. | Jaima Sahara | 2 | 0 | 3 | 3 |
| 0033309 | AR.12.01512 | 2012-04-11 | GARCIA FERNANDEZ, GERARDO | Cenador Elit | 1 | 0 | 6 | 6 |
| 0054836 | AR.13.04674 | 2013-09-12 | TOLDOS GOMEZ S.L. | Pirámide cuadrada, 4 aguas | 2 | 0 | 16 | 16 |
| 0060295 | AR.14.00394 | 2014-01-23 | INTERNACO, S. A. | Aluminio con producción auxiliar | 11 | 0 | 5 | 5 |
| 0062036 | AR.14.01238 | 2014-03-10 | INTERNACO, S. A. | Aluminio con producción auxiliar | 1 | 0 | 3 | 3 |
| 0065654 | AR.14N00250 | 2014-05-21 | FIGUEROA CASTRO, ISAAC | Pirámide cuadrada, 4 aguas | 1 | 0 | 13 | 13 |
| 0068251 | AR.14.04165 | 2014-07-10 | DISTEVA, S. L. | Jaima | 1 | 0 | 8 | 8 |
| 0085871 | AR.15.05129 | 2015-09-08 | IZQUIERDO SOLUTIONS S.L. | Carpa eólica | 1 | 0 | 7 | 7 |
| 0087664 | AR.15.06035 | 2015-10-21 | CONCELLO DE ARZUA | Jaima | 1 | 0 | 16 | 16 |
| 0091576 | — | 2016-02-28 (inicio previsto) | — | H10 | 1 | 0 | 1 | 1 |
| 0113236 | AR.17.03707 | 2017-06-08 | QUINTELA VILAS, JESUS FERNANDO | Cenador Elit | 1 | 0 | 24 | 23 |
| 0127017 | AR.18.02690 | 2018-05-03 | ESTACION DE SERVICIO SANTA LUCIA S.L | Jaima | 1 | 0 | 14 | 14 |
| 0142129 | AR.19.02476 | 2019-05-10 | REGUEIRO VARELA, ALFONSO | Pirámide cuadrada, 4 aguas | 1 | 0 | 12 | 12 |
| 0146270 | AR.19.04558 | 2019-08-14 | HIJOS DE RIVERA, S.A.U. | Jaima | 1 | 0 | 6 | 6 |
| 0149315 | AR.19N00521 | 2019-11-07 | FREIRE SEXTO, JUAN | Aluminio con producción auxiliar | 1 | 0 | 2 | 2 |
| 0149331 | AR.19N00516 | 2019-10-31 | CAMARERO & CUBO OCIO S.L.L | Aluminio con producción auxiliar | 4 | 0 | 2 | 2 |
| 0152648 | AR.20.00843 | 2020-02-19 | MEIXEIRA AUGUSTO-CONDE, ABILIO | Pirámide cuadrada, 4 aguas | 1 | 0 | 0 | 11 |
| 0157056 | AR.20.04121 | 2020-07-17 | DELGADO BARONA, ANGEL | Pirámide cuadrada, 4 aguas | 1 | 0 | 0 | 6 |
| 0162064 | AR.20.06976 | 2020-12-04 | CLUB DEPORTIVO NAUTICO DE MIÑO | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0162160 | AR.20.07001 | 2020-12-09 | PULPERIA RIAL ANGUEIRA, S.L. | Plegable con producción TGM | 1 | 0 | 0 | 1 |
| 0163394 | AR.21.00403 | 2021-01-26 | RUCAMANQUI HIGIENE S.L. | Plegable con producción TGM | 10 | 0 | 0 | 2 |
| 0164158 | AR.21.00806 | 2021-02-17 | GRUPO VALIN-LAMA S.L. | Plegable con producción TGM | 2 | 0 | 0 | 1 |
| 0164159 | AR.21.00806 | 2021-02-17 | GRUPO VALIN-LAMA S.L. | Plegable con producción TGM | 1 | 0 | 0 | 1 |
| 0164864 | AR.21.01160 | 2021-03-04 | CONCELLO DE AMES | Jaima | 2 | 0 | 0 | 2 |
| 0170550 | AR.21.04439 | 2021-07-13 | COLEXIO DE EDUCADORAS SOCIAIS DE GALICIA | Plegable con producción TGM | 1 | 0 | 0 | 1 |
| 0171784 | AR.21.05122 | 2021-08-13 | CONCELLO DE MIÑO | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0172474 | AR.21.05561 | 2021-09-07 | FREIRE SEXTO, JUAN | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0174383 | AR.21.06685 | 2021-11-02 | SEOANE VILAS,IAGO | Plegable con producción TGM | 2 | 0 | 0 | 2 |
| 0174874 | AR.21.06945 | 2021-11-16 | UNIVERSIDADE DE SANTIAGO DE COMPOSTELA | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0175092 | AR.21.07050 | 2021-11-22 | EVOA REDES S.L | Plegable con producción TGM | 1 | 0 | 0 | 1 |
| 0176077 | AR.22.00015 | 2022-01-03 | CASTRO SANMARTIN, JOSE LUIS | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0177357 | AR.22.00675 | 2022-02-11 | FEDERACION GALEGA DE ATLETISMO | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0177358 | AR.22.00675 | 2022-02-11 | FEDERACION GALEGA DE ATLETISMO | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0177410 | AR.22.00665 | 2022-02-10 | UDISM SA | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0178453 | AR.22.01240 | 2022-03-16 | REAL FEDERACION GALLEGA DE VELA | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0179002 | AR.22.01499 | 2022-03-31 | MAÑA, S. L. , | Plegable con producción TGM | 1 | 0 | 0 | 3 |
| 0179011 | AR.22.01517 | 2022-04-01 | TOLDOS GOMEZ S.L. | Plegable con producción TGM | 1 | 0 | 0 | 1 |
| 0179181 | AR.22.01603 | 2022-04-06 | BEBIDAS ALAMEDA S.L | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0179892 | AR.22.01993 | 2022-04-28 | BEBIDAS ALAMEDA S.L | Plegable con producción TGM | 2 | 0 | 0 | 2 |
| 0181029 | AR.22.02654 | 2022-06-01 | MELAR GALICIA S.L | Plegable con producción TGM | 1 | 0 | 0 | 1 |
| 0181335 | AR.22.02319 | 2022-05-18 | ASOCIACION LIGA NOROESTE ALN | Plegable con producción TGM | 4 | 0 | 0 | 2 |
| 0181398 | AR.22.02834 | 2022-06-09 | FEDERACION GALLEGA DE FUTBOL | Plegable con producción TGM | 10 | 0 | 0 | 3 |
| 0182029 | SA.22.00703 | 2022-06-22 | GASTROPULPO, S.L | Plegable con producción TGM | 2 | 0 | 0 | 3 |
| 0184885 | AR.22.04901 | 2022-09-22 | ESTRELLA GALICIA INTERNACIONAL S.L. | Plegable con producción TGM | 3 | 0 | 0 | 2 |
| 0186687 | AR.22.05891 | 2022-11-22 | TOLDOS GOMEZ S.L. | Jaima | 1 | 0 | 0 | 4 |
| 0187494 | AR.22.06389 | 2022-12-21 | VIAQUA, GESTION INTEGRAL DE AGUAS DE GALICIA S.A.U | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0187496 | AR.22.06389 | 2022-12-21 | VIAQUA, GESTION INTEGRAL DE AGUAS DE GALICIA S.A.U | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0189363 | AR.23.00876 | 2023-02-22 | TOLDOS GOMEZ S.L. | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0190270 | AR.23.01380 | 2023-03-17 | KL1 MOBILIARIO DE OFICINA S.L | Plegable con producción TGM | 15 | 0 | 0 | 3 |
| 0190271 | AR.23.01380 | 2023-03-17 | KL1 MOBILIARIO DE OFICINA S.L | Plegable con producción TGM | 12 | 0 | 0 | 2 |
| 0190272 | AR.23.01380 | 2023-03-17 | KL1 MOBILIARIO DE OFICINA S.L | Aluminio con producción auxiliar | 1 | 0 | 0 | 2 |
| 0190273 | AR.23.01380 | 2023-03-17 | KL1 MOBILIARIO DE OFICINA S.L | Aluminio con producción auxiliar | 1 | 0 | 0 | 2 |
| 0190819 | AR.23.01676 | 2023-04-03 | REPARACIONES CARLOS S.L | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0190916 | AR.23.01709 | 2023-04-04 | OBRADOIRO CAB S.A.D. | Plegable con producción TGM | 2 | 0 | 0 | 1 |
| 0191170 | AR.23.01824 | 2023-04-13 | EMPRESA PUBLICA DE SERVIZOS AGRARIOS GALEGOS S.A | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0191512 | AR.23.02041 | 2023-04-21 | SEDIA INNOVACION AGROALIMENTARIA S.L | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0192323 | AR.23.02523 | 2023-05-11 | FEDERACION GALLEGA DE FUTBOL | Plegable con producción TGM | 4 | 0 | 0 | 2 |
| 0192677 | AR.23.02751 | 2023-05-23 | PADROADO DA CULTURA DO CONCELLO DE NARON | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0192733 | AR.23.02776 | 2023-05-24 | HIJOS DE RIVERA, S.A.U. | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0193204 | AR.23.03050 | 2023-06-05 | GRUPO MUNICIPAL DO BLOQUE NACIONALISTA DE BARALLA | Plegable con producción TGM | 1 | 0 | 0 | 3 |
| 0193326 | AR.23.03071 | 2023-06-06 | REAL ASOCIACION DE HIDALGOS DE ESPAÑA | Pirámide cuadrada, 4 aguas | 1 | 0 | 0 | 18 |
| 0193706 | AR.23.03349 | 2023-06-15 | HIJOS DE RIVERA, S.A.U. | Plegable con producción TGM | 3 | 0 | 0 | 2 |
| 0193711 | AR.23.03030 | 2023-06-05 | ASOCIACION LIGA NOROESTE ALN | Plegable con producción TGM | 2 | 0 | 0 | 2 |
| 0193915 | AR.23.03433 | 2023-06-20 | FEDERACION GALEGA DE CAZA | Plegable con producción TGM | 1 | 0 | 0 | 3 |
| 0195166 | AR.23.04229 | 2023-07-21 | AQUAOURENSE SOCIEDADE PROVINCIAL DE AUGAS E MEDIO AMBIENTE SA | Plegable con producción TGM | 1 | 0 | 0 | 1 |
| 0195168 | AR.23.04238 | 2023-07-21 | AQUAOURENSE SOCIEDADE PROVINCIAL DE AUGAS E MEDIO AMBIENTE SA | Plegable con producción TGM | 2 | 0 | 0 | 1 |
| 0195170 | AR.23.04238 | 2023-07-21 | AQUAOURENSE SOCIEDADE PROVINCIAL DE AUGAS E MEDIO AMBIENTE SA | Plegable con producción TGM | 2 | 0 | 0 | 1 |
| 0195517 | AR.23.04420 | 2023-08-01 | HIJOS DE RIVERA, S.A.U. | Plegable con producción TGM | 3 | 0 | 0 | 2 |
| 0198038 | AR.23.05966 | 2023-10-25 | CONCELLO DE TOURO | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0198724 | AR.23.06344 | 2023-11-14 | ASOCIACION CULTURAL Y D. TEAM DAKAR GALICIA | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0198767 | AR.23.06411 | 2023-11-16 | CIFP LEIXA | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0200870 | AR.24.00454 | 2024-01-26 | CONCELLO DE BERGONDO | Plegable con producción TGM | 2 | 0 | 0 | 2 |
| 0201162 | AR.24.00622 | 2024-02-06 | CLUB TRIATLON SANTIAGO | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0203691 | AR.24.02038 | 2024-04-19 | CONCELLO DE FERROL | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0203782 | AR.24.02106 | 2024-04-22 | KARTING MARINEDA S.L | Plegable con producción TGM | 1 | 0 | 0 | 1 |
| 0204349 | AR.24.02434 | 2024-05-06 | TREBOL SUMINISTROS Y MAQUINARIA S. A. | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0205580 | AR.24.03149 | 2024-06-04 | HIJOS DE RIVERA, S.A.U. | Plegable con producción TGM | 4 | 0 | 0 | 2 |
| 0206205 | AR.24.03548 | 2024-06-19 | C.S.D. ARZUA- TOLDOS GOMEZ | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0206236 | AR.24.03484 | 2024-06-18 | QATRO-ELEC-ISEI S.L. | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0208138 | AR.24.04653 | 2024-08-14 | CONCELLO DE TEO | Plegable con producción TGM | 6 | 0 | 0 | 3 |
| 0208839 | AR.24.05094 | 2024-09-09 | CONCELLO DE TEO | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0209652 | AR.24.05628 | 2024-10-02 | FREIRE SEXTO, JUAN | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0210196 | AR.24.05901 | 2024-10-17 | VIAQUA, GESTION INTEGRAL DE AGUAS DE GALICIA S.A.U | Plegable con producción TGM | 2 | 0 | 0 | 2 |
| 0212648 | AR.25.00164 | 2025-01-15 | CLUB DE REMO MUROS | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0213305 | AR.25.00498 | 2025-02-04 | CONCELLO DE BERGONDO | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0213622 | AR.25.00675 | 2025-02-12 | CLUB DEL MAR DE MUGARDOS | Plegable con producción TGM | 2 | 0 | 0 | 2 |
| 0213794 | AR.25.00722 | 2025-02-14 | C.S.D. ARZUA- TOLDOS GOMEZ | Plegable con producción TGM | 1 | 0 | 0 | 1 |
| 0215617 | AR.25.01723 | 2025-04-09 | CLUB DE REMO PUEBLA | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0216603 | AR.25.02300 | 2025-05-08 | CLUB DE MAR RIA DE ALDAN | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0216785 | AR.25.02381 | 2025-05-12 | A.D. AROUSA FUTBOL 7 | Plegable con producción TGM | 2 | 0 | 0 | 2 |
| 0216786 | AR.25.02381 | 2025-05-12 | A.D. AROUSA FUTBOL 7 | Plegable con producción TGM | 1 | 0 | 0 | 3 |
| 0216846 | AR.25.02425 | 2025-05-13 | COOPERATIVA AGRARIA PROVINCIAL DE A CORUÑA, S.C.G. | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0217740 | AR.25.02913 | 2025-06-03 | RODRIGUEZ PEREZ, ISMAEL | Plegable con producción TGM | 2 | 0 | 0 | 2 |
| 0223447 | AR.25.06141 | 2025-12-03 | CONCELLO DE TEO | Plegable con producción TGM | 2 | 0 | 0 | 2 |
| 0224508 | SA.26.00087 | 2026-01-26 | GASTROPULPO, S.L | Aluminio con producción auxiliar | 2 | 0 | 0 | 2 |
| 0226523 | AR.26.01276 | 2026-03-26 | CLUB DE REMO MUROS | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0226876 | SA.26.00325 | 2026-03-30 | COMISION DE FESTAS DE REIS | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0227055 | AR.26.01572 | 2026-04-13 | CONCELLO DE ALLARIZ | Plegable con producción TGM | 2 | 0 | 0 | 2 |
| 0227056 | AR.26.01572 | 2026-04-13 | CONCELLO DE ALLARIZ | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0228165 | AR.26.02197 | 2026-05-11 | INTERNACO, S. A. | Plegable con producción TGM | 1 | 0 | 0 | 1 |
| 0228400 | AR.26.02311 | 2026-05-18 | ORGANIZACION JUVENIL ESPAÑOLA (OJE) | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0228631 | AR.26.02462 | 2026-05-22 | VIAQUA, GESTION INTEGRAL DE AGUAS DE GALICIA S.A.U | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0228807 | SA.26.00538 | 2026-05-26 | MONTEALEGRE ESPECTACULOS, S.L | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0229622 | AR.26.03024 | 2026-06-18 | VELLO TOJO, JOSE RAMON | Plegable con producción TGM | 2 | 0 | 0 | 0 |
| 0230258 | AR.26.03390 | 2026-07-07 | VIAQUA, GESTION INTEGRAL DE AGUAS DE GALICIA S.A.U | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0231575 | AR.26.04170 | 2026-08-21 | CONCELLO DE TEO | Plegable con producción TGM | 3 | 0 | 0 | 2 |
| 0231849 | AR.26.04314 | 2026-09-03 | C.S.D. ARZUA- TOLDOS GOMEZ | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0233649 | AR.26.04172 | 2026-08-21 | RESONAC GRAPHITE SPAIN S.A.U. | Aluminio con producción auxiliar | 1 | 0 | 0 | 4 |
| 0233756 | AR.26.05408 | 2026-11-04 | VIAQUA, GESTION INTEGRAL DE AGUAS DE GALICIA S.A.U | Plegable con producción TGM | 1 | 0 | 0 | 2 |
| 0233757 | AR.26.05408 | 2026-11-04 | VIAQUA, GESTION INTEGRAL DE AGUAS DE GALICIA S.A.U | Plegable con producción TGM | 1 | 0 | 0 | 2 |

</details>

## Líneas rectangulares de artículo sin OF real enlazada

| Pedido | Fecha | Cliente | Tipo | Cantidad comercial |
| --- | --- | --- | --- | --- |
| AR.08.00090 | 2008-01-07 | PEREIRA BARROS, MARIA ISABEL | 2 aguas | 1 |
| AR.08.00093 | 2008-01-07 | PEREIRA BARROS, MARIA ISABEL | 2 aguas | 1 |
| AR.08.00259 | 2008-01-11 | TERRA MAR DE GALICIA, S.L. | 2 aguas | 1 |
| AR.08.00259 | 2008-01-11 | TERRA MAR DE GALICIA, S.L. | 2 aguas | 1 |
| AR.08.00259 | 2008-01-11 | TERRA MAR DE GALICIA, S.L. | 2 aguas | 1 |
| AR.08.00259 | 2008-01-11 | TERRA MAR DE GALICIA, S.L. | 2 aguas | 1 |
| AR.08.00259 | 2008-01-11 | TERRA MAR DE GALICIA, S.L. | 2 aguas | 1 |
| AR.08.00259 | 2008-01-11 | TERRA MAR DE GALICIA, S.L. | 2 aguas | 1 |
| AR.08.01553 | 2008-02-27 | MONTERO GOMEZ, RAIMUNDO | 2 aguas | 1 |
| AR.08.01838 | 2008-03-07 | FUNDACION LABORAL DE LA CONSTRUCCION, S. C. , | 2 aguas | 1 |
| AR.08.04910 | 2008-06-25 | BALO OTERO, MANUEL | 4 aguas | 1 |
| AR.08.05085 | 2008-06-30 | HOTELES ENCANTADOS, S. L. | 2 aguas | 1 |
| AR.08.06361 | 2008-08-12 | PARROQUIA DE SANTIAGO DO DEAN (ARZOBISPO DE STGO) | 2 aguas | 2 |
| AR.08.07562 | 2008-10-01 | ENERGEA SERVICIOS Y MANTENIMIENTO, S. L. , | 2 aguas | 1 |
| AR.08.08147 | 2008-10-24 | MAYO SENRA, INOCENTE | 4 aguas | 1 |
| AR.08.08721 | 2008-11-17 | CANLE DE COMUNICACION, S. L. , | 2 aguas | 1 |
| AR.09.00811 | 2009-02-19 | CAJIDE MATA, ANABEL | 2 aguas | 1 |
| AR.09.02536 | 2009-05-13 | FRANCISCO PEREZ LEIRA Y OTRO, C. B. , | 2 aguas | 1 |
| AR.09.02897 | 2009-05-28 | PARDO FERNANDEZ, MARIA ELSA | 4 aguas | 1 |
| AR.09.03222 | 2009-06-10 | SANTIAGO DOS, S. L. | 2 aguas | 1 |
| AR.09.03222 | 2009-06-10 | SANTIAGO DOS, S. L. | 2 aguas | 1 |
| AR.09.03577 | 2009-06-23 | VAZQUEZ JANEIRO, MANUEL | 4 aguas | 1 |
| AR.09.03823 | 2009-07-02 | LORENZO FOLGUEIRO, CARMEN | 4 aguas | 1 |
| AR.09.04289 | 2009-07-21 | VENDEDURIA MAJO, S. L. | 4 aguas | 1 |
| AR.09.04591 | 2009-08-03 | VESTAS EOLICAS, S. A. U. | 2 aguas | 1 |
| AR.09.05767 | 2009-10-05 | SOUSA FARO Y SANJURJO,MARIA DEL ROSARIO | 2 aguas | 1 |
| AR.09N00211 | 2009-03-27 | CONCELLO DE OROSO | 2 aguas | 1 |
| AR.09N00366 | 2009-05-14 | SANCHEZ SANCHEZ, DOMINGO | 2 aguas | 1 |
| AR.09N00468 | 2009-06-17 | OTERO IGLESIAS, LUCIANO | 4 aguas | 1 |
| AR.09N00486 | 2009-06-23 | VAZQUEZ JANEIRO, MANUEL | 4 aguas | 1 |
| AR.09N00758 | 2009-09-17 | A DE BERNARDINO.- TABERNA RURAL | 4 aguas | 1 |
| BE.08.00167 | 2008-01-18 | AGRUPACION DEPORTIVA DE TEMPO LIBRE A PEDROSA, | 2 aguas | 1 |
| BE.09.00193 | 2009-02-02 | AGRUPACION DEPORTIVA DE TEMPO LIBRE A PEDROSA, | 2 aguas | 1 |
| AR.24.04796 | 2024-08-26 | MOSQUERA SALGADO, JOSE ANGEL | 2 aguas | 1 |
| AR.24.04644 | 2024-08-14 | VILA VEIGA, JOSE MANUEL | 2 aguas | 1 |

## Material por OF

Cada tabla lista las referencias de las tres fuentes en su unidad de almacén. Un guion indica que la fuente no tiene fila para ese código. Los movimientos originales están en los JSON. Las 1.012 intervenciones y las demás coincidencias exploratorias tienen el mismo detalle en `estudio.json`.


<details>
<summary>0004234 · 4 aguas · AR.10.01733</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 70 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 30 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 31,51 | 78,775 m² nominales |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 15 | 45 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 70 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 30 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | 0 | 40 | — |
| VEBSOLBLAN50MM | VELCRO SOLDAR BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 13,8 | — |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 13,8 | — |

</details>

<details>
<summary>0006346 · 2 aguas · AR.10.03035</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN25 | ARANDELA CON CUELLO :LATON PULIDO :N25 | Arandelas | UNI | — | 0 | — | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 80 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 36 | — |
| OLLAOLPN00 | OLLAO :LATON PULIDO :N00 | Ollaos | UNI | — | 0 | — | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 80 | — |
| TOPFR8986P153 | LONA TOP FR M1  310 GR :GRANATE FR :153AN | Lona | ML153 | — | 0 | 55 | 84,15 m² nominales |

</details>

<details>
<summary>0008511 · 2 aguas · AR.10.04174</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 50 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 15 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 22 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 30 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 19 | 47,5 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 50 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 20 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 12 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | 0 | 24 | — |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 8,8 | — |

</details>

<details>
<summary>0009519 · 2 aguas · AR.10.04713</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 62 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 25 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 62 | — |
| STPLUSMA13P250 | LONA STARPLUS 1L 610 :MARFIL 1013 :250 AN (580) | Lona | ML250 | — | 0 | 36,4 | 91 m² nominales |

</details>

<details>
<summary>0010832 · 2 aguas · AR.10N00649</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 65 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 18 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 65 | — |
| STPLUSVE28P250 | LONA STARPLUS 1L 610:VERDE 163 RAL 6028:250 AN | Lona | ML250 | — | 0 | 15 | 37,5 m² nominales |

</details>

<details>
<summary>0014568 · 2 aguas · AR.10.07188</summary>

RPS carece de filas de material en las tres fuentes.

</details>

<details>
<summary>0014569 · 2 aguas · AR.10.07188</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| EXT_CINCAR | CINCAR | Otros | UNI | — | — | 50 | — |

</details>

<details>
<summary>0021402 · 2 aguas · AR.11.02859</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 114 | — |
| CINPVCNEGR45MM | CINTA DE PVC (SOLDAR) 1,2 T :NEGRO :45-48 MM | Otros | METROS | — | 0 | 34 | — |
| EXT_CINCAR | CINCAR | Otros | UNI | — | — | 20 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 37 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 39,73 | 119,19 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 114 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 10 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | 0 | 9 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 5 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 20 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | 0 | 4 | — |

</details>

<details>
<summary>0021519 · 4 aguas · AR.11.02922</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 30 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 13 | — |
| CRESOLBLANTR | CREMALLERA NYLON 10 SOLDAR :BLANCO :EN TIRA | Otros | METROS | — | 0 | 4 | — |
| CURSORPLTA10MM2M | CURSOR :PLATEADO :10MM :2 MEDALLONES | Otros | UNI | — | 0 | 2 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 26 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 30 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |

</details>

<details>
<summary>0022108 · 4 aguas · AR.11N00416</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 62 | — |
| CRISTIATP140650 | CRISTAL UV IGN M2:ALTA TRANSPAR:140AN:650MI | Cristal PVC | ML140 | — | 0 | 3 | 4,2 m² nominales |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 29 | 87 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 62 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 20 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 35 | — |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 8 | — |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 8 | — |

</details>

<details>
<summary>0022140 · 4 aguas · AR.11.03209</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 62 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 24 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 20 | 60 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 62 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 15 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 15 | — |

</details>

<details>
<summary>0022596 · 4 aguas · AR.11.03428</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 37 | — |
| EXT_CINCAR | CINCAR | Otros | UNI | — | — | 15 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 80 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 17 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 12 | 36 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 37 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 12 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |

</details>

<details>
<summary>0033406 · 4 aguas · AR.12N00185</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRILI2038P120 | LONA ACRILICA MASACRIL 300 :BEIGE 2038 :120 AN | Lona | ML120 | — | 0 | 20,1 | 24,12 m² nominales |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 37 | — |
| GANCHOHG65MMCO | GANCHO:HIERRO GALVANIZADO:65 MM:CORAZON | Ganchos | UNI | — | 0 | 46 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 15 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 37 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |

</details>

<details>
<summary>0034264 · 4 aguas · AR.12.01915</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 50 | — |
| GANCHOHG65MMCO | GANCHO:HIERRO GALVANIZADO:65 MM:CORAZON | Ganchos | UNI | — | 0 | 5 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 50 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 20 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 12 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | 0 | 22 | — |
| STPLUSVE28P250 | LONA STARPLUS 1L 610:VERDE 163 RAL 6028:250 AN | Lona | ML250 | — | 0 | 34,1 | 85,25 m² nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 9 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 9 | — |

</details>

<details>
<summary>0036255 · 2 aguas · AR.12.02739</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 72 | — |
| CINPVCBLAN45MM | CINTA DE PVC (SOLDAR) 1,2 T :BLANCO :45-48 MM | Otros | METROS | — | 0 | 9 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 12 | 16,8 m² nominales |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 48 | 120 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 72 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 20 | — |

</details>

<details>
<summary>0039623 · 2 aguas · AR.12.04229</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 120 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 20 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 19,76 | 27,664 m² nominales |
| EXT_GALVANIZAR | GALVANIZAR EN CALIENTE | Otros | UNI | — | — | 6 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 50 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 68,2 | 170,5 m² nominales |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 1,83 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 120 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 7 | — |

</details>

<details>
<summary>0042044 · 2 aguas · BE.12N00195</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CHINDALLASE8080 | CHAPA IDENTIFICATIVA ALUMIN:LASER:80MM:80MM (BAJA) | Otros | UNI | — | 4 | 4 | — |
| CINTANARJ50MM | CINTA POLIESTER :NARANJA 7,5T 2R1C :50 MM | Cintas, hebillas y keder | METROS | — | 0 | 140,2 | — |
| EXT_CINCAR | CINCAR | Otros | UNI | — | — | 10 | — |
| GANCHOAC50MMCE | GANCHO:ACERO:50 MM:CERRADO | Ganchos | UNI | — | 0 | 28 | — |
| GANUÑAAC35MMCE | GANCHO 1 UÑA 8MM :ACERO :35 MM :CERRADO(A8)BAJA "Ñ | Ganchos | UNI | — | 0 | 10 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 127,8 | 383,4 m² nominales |
| PCAPA12 | PIEZA CARPA PERFIL (BARRA 5,88 m) :PA12 (3,876cm ancho) | Otros | BARRA | — | 0 | 11 | 64,68 m nominales |
| PIQUETHC37MM6MM | PIQUETE SOLDADO :HI.CINCADO :37MM :6MM "PALCO" | Otros | UNI | — | 0 | 20 | — |
| TENCARAC50MMNM | TENSOR CARRACA:ACERO:50 MM:NORMAL | Otros | UNI | — | 0 | 24 | — |
| TENKEDBLAN13MM2S | TENKEDER :BLANCO :13MM :2SOLAPAS | Cintas, hebillas y keder | METROS | — | 0 | 7,8 | — |
| TENKREBLAN13MM2S | TENKEDER REPARABLE :BLANCO :13MM :2SOLAPAS | Cintas, hebillas y keder | METROS | — | 0 | 147,9 | — |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 4,9 | — |
| VESCOSBLAN30MM | VELCRO COSER SUAVE :BLANCO :30MM (R.25M) | Velcro | METROS | — | 0 | 1,6 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 2,6 | — |

</details>

<details>
<summary>0048476 · 2 aguas · AR.13.01789</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 160 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 108 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 50 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 95,08 | 237,7 m² nominales |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 0,68 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 160 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 12 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 50 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | 0 | 12 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 34 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 5 | 25 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 33 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | 0 | 18 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | 0 | 30 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 29 | 174 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 20 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 20 | — |

</details>

<details>
<summary>0049998 · 4 aguas · AR.13.02460</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 35 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 36 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 15 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 35 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 6 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | 0 | 12 | — |
| STPLUSBURDP300 | LONA STARPLUS 1L 610  :BURDEOS :300 AN | Lona | ML300 | — | 0 | 18,5 | 55,5 m² nominales |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | 0 | 8 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 3 | 18 m nominales |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 8,8 | — |

</details>

<details>
<summary>0050959 · 4 aguas · AR.13N00342</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 40 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 38 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 15 | — |
| LAC640BL10P300 | LONA LAC640 2L 640GR :BLANCO RAL9010 :300 AN | Lona | ML300 | — | 0 | 9 | 27 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 40 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | 0 | 8 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 4 | 24 m nominales |

</details>

<details>
<summary>0050979 · 4 aguas · AR.13N00344</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRILI2242P120 | LONA ACRILICA MASACRIL 300 :VERDE 2242 :120 AN | Lona | ML120 | — | 0 | 41,93 | 50,316 m² nominales |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 30 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 26 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 12 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 30 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | 0 | 16 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 4 | 24 m nominales |

</details>

<details>
<summary>0053221 · 4 aguas · AR.13.03908</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 90 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 9,9 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 12,96 | 18,144 m² nominales |
| GANCHOHG65MMCO | GANCHO:HIERRO GALVANIZADO:65 MM:CORAZON | Ganchos | UNI | — | 0 | 44 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 22 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 33,6 | 84 m² nominales |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 2,85 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 90 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| PIQUETACIN25MM4, | PIQUETE SOLDADO :INOX :25MM :4,5MM (PISCINA) | Otros | UNI | — | 0 | 30 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | 0 | 30 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 16 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | 0 | 22 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | 0 | 12 | — |
| TUBLI3/8 | TUBO 6M LISO GALVANIZADO :3/8" (faldones) | Otros tubos | BARRA | — | 0 | 1 | 6 m nominales |

</details>

<details>
<summary>0056380 · 4 aguas · AR.13.05294</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRILI2170P120 | LONA ACRILICA MASACRIL 300 :NEGRO 2170 :120 AN | Lona | ML120 | — | 0 | 36 | 43,2 m² nominales |
| ALPHANEGRP220 | LONA ALPHA 1L 580: NEGRO: 220 AN | Lona | ML220 | — | 0 | 16 | 35,2 m² nominales |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | 0 | 14 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 65 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 14 | 19,6 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 38 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 1,3 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 65 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | 0 | 14 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 30 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 4 | 24 m nominales |

</details>

<details>
<summary>0056971 · 4 aguas · AR.13.05630</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | 0 | 20 | — |
| B8000NE05P250 | LONA B8000 2L 630:NEGRO 7999 RAL9005:250 AN | Lona | ML250 | — | 0 | 25,4 | 63,5 m² nominales |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 9 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 8 | 11,2 m² nominales |
| GANCHOHG65MMCO | GANCHO:HIERRO GALVANIZADO:65 MM:CORAZON | Ganchos | UNI | — | 0 | 50 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | 0 | 15 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 20 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 0,82 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | 0 | 20 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 2 | 10 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 24 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | 0 | 12 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 6 | 36 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 4,6 | — |
| VESCOSNEGR50MM | VELCRO COSER SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 4,6 | — |

</details>

<details>
<summary>0061360 · 4 aguas · AR.14.00911</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 70 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 11,25 | — |
| CRISTATP1371000 | CRISTAL UV:ALTA TRANSPARENCIA:137AN:1000MI | Cristal PVC | ML137 | — | 0 | 6 | 8,22 m² nominales |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 25 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 34 | 102 m² nominales |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 0,6 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 70 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 5 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 20 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 25 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | 0 | 14 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 15 | 90 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 8,8 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 8,8 | — |

</details>

<details>
<summary>0064697 · 4 aguas · AR.14.02450</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 60 | — |
| B8000NE05P250 | LONA B8000 2L 630:NEGRO 7999 RAL9005:250 AN | Lona | ML250 | — | 0 | 17,6 | 44 m² nominales |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 7,8 | 10,92 m² nominales |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | 0 | 15 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 1,5 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 60 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 16 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 2 | 12 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 5 | — |
| VESCOSNEGR50MM | VELCRO COSER SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 5 | — |

</details>

<details>
<summary>0065022 · 4 aguas · AR.14N00224</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 48 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| IPN12AC120 | IPN 12 METROS  :ACERO CARBONO :120 MM (PROVISIONAL | Otros | BARRA | — | 0 | 1 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 48 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 3 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| RECORDGR38P220 | LONA RECORD 1L 580 :GRIS 095 RAL7038 :220 AN | Lona | ML220 | — | 0 | 16,8 | 36,96 m² nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 3 | 18 m nominales |

</details>

<details>
<summary>0066055 · 2 aguas · AR.14.03080</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 174 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 28 | 39,2 m² nominales |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 80 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 5,05 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 174 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 16 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | 0 | 12 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 12 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 32 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 10 | 50 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 30 | 180 m nominales |
| VIPFRBE88P250 | LONA VIP-FR  2L M2 580GR :66653 BEIGE :250AN | Lona | ML250 | — | 112 | 102 | 255 m² nominales |

</details>

<details>
<summary>0066694 · 4 aguas · AR.14.03320</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 72 | — |
| B8000CREMP250 | LONA B8000 2L 630:CREMA :250 AN 1652 | Lona | ML250 | — | 0 | 37,2 | 93 m² nominales |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 8 | 11,2 m² nominales |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 72 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 30 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 14 | 84 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 13,8 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 13,8 | — |

</details>

<details>
<summary>0068346 · 4 aguas · AR.14.04202</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRILI2226P120 | LONA ACRILICA MASACRIL 300 :SIROCO 2226 :120 AN | Lona | ML120 | — | 0 | 24,76 | 29,712 m² nominales |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 84 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 28 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 12 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 84 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | 0 | 10 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 5 | 30 m nominales |

</details>

<details>
<summary>0069723 · 4 aguas · AR.14.04920</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 44 | — |
| GANCHOHG65MMCO | GANCHO:HIERRO GALVANIZADO:65 MM:CORAZON | Ganchos | UNI | — | 0 | 28 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 16 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 11,2 | 28 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 44 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 12 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | 0 | 6 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 5 | 30 m nominales |

</details>

<details>
<summary>0082496 · 2 aguas · AR.15.03448</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 52 | — |
| CINTANEGR25MM | CINTA POLIESTER LISA :NEGRO 1,2T SR :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 4 | — |
| GANCHOHG65MMCO | GANCHO:HIERRO GALVANIZADO:65 MM:CORAZON | Ganchos | UNI | — | 0 | 42 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 4 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 52 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 32 | — |
| STPLUSGR38P250 | LONA STARPLUS 1L 610 :GRIS 095 7038 (CLARO) :250 AN (580) | Lona | ML250 | — | 0 | 34,96 | 87,4 m² nominales |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | 0 | 8 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 6 | 36 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 8 | — |
| VESCOSNEGR50MM | VELCRO COSER SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 8 | — |

</details>

<details>
<summary>0083148 · 4 aguas · AR.15N00393</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANILABHC | CONJUNTO ANILLA Y PUENTE ABATIBLE :HI. CINCADO | Otros | UNI | — | 0 | 18 | — |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 72 | — |
| B8000MARFP250 | LONA B8000 2L 630 :MARFIL 1623 :250 AN | Lona | ML250 | — | 0 | 26 | 65 m² nominales |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 9 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 6,4 | 8,96 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 38 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 19 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 18 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 72 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 16 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | 0 | 4 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 6 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | 0 | 12 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | 0 | 8 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 7 | 42 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 4,5 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 4,5 | — |

</details>

<details>
<summary>0084433 · 2 aguas · AR.15.04425</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 50 | — |
| B8000NE05P250 | LONA B8000 2L 630:NEGRO 7999 RAL9005:250 AN | Lona | ML250 | — | 0 | 30 | 75 m² nominales |
| CINTANEGR25MM | CINTA POLIESTER LISA :NEGRO 1,2T SR :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 12,5 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 5,08 | 7,112 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 96 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | 0 | 15 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 25 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 0,68 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 50 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 12 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 12 | 12 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 24 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 30 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | 0 | 12 | — |
| TUERCAHGM10 | TUERCA DIN 934 :HI.GALVANIZADO :M10 | Otros | UNI | — | 200 | — | — |

</details>

<details>
<summary>0085065 · 4 aguas · AR.15.04755</summary>

RPS carece de filas de material en las tres fuentes.

</details>

<details>
<summary>0087890 · 2 aguas · AR.15.06129</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 80 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 76 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 34 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 39,8 | 119,4 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 80 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 20 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | 0 | 4 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 21 | 126 m nominales |

</details>

<details>
<summary>0097953 · 4 aguas · AR.16.03463</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 100 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 10,8 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 17 | 23,8 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 42 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 24 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 31 | 77,5 m² nominales |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 3,42 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 100 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 30 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 2 | 12 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 8,4 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 8,4 | — |

</details>

<details>
<summary>0099823 · 4 aguas · AR.16.04381</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | 0 | 10 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 36 | — |
| CASMAQEJE5078MM | CASQUILLO MAQUINA EJE 50MM Ø:78 MM | Otros | UNI | — | 0 | 4 | — |
| CASPUNCEJE78MM | CASQUILLO PUNTA CON EJE Ø :78MM | Otros | UNI | — | 0 | 4 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 6,5 | 9,1 m² nominales |
| ELITSOSTBL16 | JGO SOPORTE ELIT VERTICAL S/TEXPRO :BLANCO 9016 | Otros | UNI | — | 0 | 4 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 32 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 8,4 | 21 m² nominales |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 12,3 | 36,9 m² nominales |
| MANIVERBLAN120C | MANIVELA MODELO ROMA :BLANCO :120CM | Otros | UNI | — | 0 | 1 | — |
| MOSQBOACIN60MM | MOSQUETON BOMBERO :AC.INOX :60MM | Otros | UNI | — | 0 | 8 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 36 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | 0 | 10 | — |
| PUNI280BL16600C | PERFIL ALUMINIO UNIVERS 280 :BLANCO 9016 :600CM | Otros | BARRA | — | 0 | 1 | — |
| PUNI280BL16700C | PERFIL ALUMINIO UNIVERS 280 :BLANCO 9016 :700CM | Otros | BARRA | — | 0 | 1 | — |
| RESTOPVC | RESTO LONA PVC | Lona | M² | — | 0 | 1,25 | — |
| TAPOPLUN280BL16 | KIT TAPONES PLASTICO UNIVERS 280 :BLANCO 9016 | Otros | UNI | — | 0 | 4 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 3 | 18 m nominales |
| TURA80HG600C | TUBO C/RANURA Ø 80MM P801 :HI. GALVANIZADO :600CM | Otros | BARRA | — | 0 | 1 | — |
| TURA80HG700C | TUBO C/RANURA Ø 80MM P801 :HI. GALVANIZADO :700CM | Otros | BARRA | — | 0 | 1 | — |
| VARILLAVAINARBLA | VARILLA VAINA RIGIDA 5,5 BLANCA Ø 5,5-5,8MM (r.250m) | Otros | METROS | — | 0 | 23,5 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 18 | — |

</details>

<details>
<summary>0102761 · 2 aguas · AR.16.05859</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 55 | — |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | — | 0 | 15,3 | 38,25 m² nominales |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 1,59 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 55 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| PERFLECOBLAN600C | PERFIL FLECO LONA ELIT :BLANCO :600CM | Otros | BARRA | — | 0 | 1 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 10 | 60 m nominales |

</details>

<details>
<summary>0104059 · 2 aguas · AR.16.06497</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN25 | ARANDELA :LATON PULIDO :N25 | Otros | UNI | — | 0 | 82 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 15 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 19,8 | 27,72 m² nominales |
| EXT_CINCAR | CINCAR | Otros | UNI | — | — | 13 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 56 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 30 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 1,55 | — |
| OLLAOLPN00 | OLLAO :LATON PULIDO :N00 | Ollaos | UNI | — | 0 | 82 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 50 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | 0 | 3 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 5 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 22 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | 0 | 6 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 40 | — |
| STPLUSMA13P250 | LONA STARPLUS 1L 610 :MARFIL 1013 :250 AN (580) | Lona | ML250 | — | 0 | 56,78 | 141,95 m² nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 16 | 96 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 14,4 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 14,4 | — |

</details>

<details>
<summary>0107497 · 2 aguas · AR.17.00623</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 62 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 14,1 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 8,4 | 11,76 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 48 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 30 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 1,445 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 62 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | 0 | 3 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 3 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 12 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 3 | 15 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 22 | — |
| STPLUSMA13P300 | LONA STARPLUS 1L 610 :MARFIL 1013 :300 AN  (580) | Lona | ML300 | — | 0 | 28,31 | 84,93 m² nominales |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | 0 | 14 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 7 | 42 m nominales |
| TUBLI3/8 | TUBO 6M LISO GALVANIZADO :3/8" (faldones) | Otros tubos | BARRA | — | 0 | 1 | 6 m nominales |

</details>

<details>
<summary>0111331 · 4 aguas · AR.17.02651</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 50 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 46 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 24 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 50 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| STPLUSMA13P250 | LONA STARPLUS 1L 610 :MARFIL 1013 :250 AN (580) | Lona | ML250 | — | 0 | 13 | 32,5 m² nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 7 | 42 m nominales |

</details>

<details>
<summary>0115918 · 4 aguas · AR.17.05170</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| EXT_CINCAR | CINCAR | Otros | UNI | — | — | 12 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 52 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| STPLUSGR38P250 | LONA STARPLUS 1L 610 :GRIS 095 7038 (CLARO) :250 AN (580) | Lona | ML250 | — | 0 | 12,9 | 32,25 m² nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 7 | 42 m nominales |

</details>

<details>
<summary>0117111 · 2 aguas · AR.17.05819</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ALPHAARENP250 | LONA ALPHA 1L 580 g/m²:ARENA 938 :250 AN (580) | Lona | ML250 | — | 0 | 15,75 | 39,375 m² nominales |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 50 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 48 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 24 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 50 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | 0 | 3 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 3 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 12 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 10 | 60 m nominales |

</details>

<details>
<summary>0118097 · 2 aguas · AR.17.06319</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 110 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 31 | — |
| DIN933HCM1030 | DIN 933 TORN. ROSCA CBHX :HI.GALVA :M10 :30MM | Otros | UNI | — | 150 | 150 | — |
| EXT_CINCAR | CINCAR | Otros | UNI | — | — | 36 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 120 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 55 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 88 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 67,5 | 202,5 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 110 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 14 | 14 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | 15 | 15 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 7 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | 0 | 10 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 28 | 28 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PLEAC40MM6MM | PLETINA 6M ACERO CARBONO :40MM :6MM | Otros | BARRA | — | 24 | 4 | 24 m nominales |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 13 | 8 | 40 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 100 | 90 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 480 | 39 | 234 m nominales |
| TUERCAHGM10 | TUERCA DIN 934 :HI.GALVANIZADO :M10 | Otros | UNI | — | 150 | 150 | — |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 20 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 20 | — |

</details>

<details>
<summary>0123692 · 2 aguas · AR.18.00999</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 12 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 17,3 | 24,22 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 48 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 16 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 40,79 | 101,975 m² nominales |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | 0 | 3 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 3 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 12 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 5 | 25 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 32 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 9 | 54 m nominales |

</details>

<details>
<summary>0124695 · 4 aguas · AR.18N00100</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 60 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 19 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 5,3 | 7,42 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 35 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 38 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 60 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 3 | 15 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 22 | — |
| STPLUSMA13P250 | LONA STARPLUS 1L 610 :MARFIL 1013 :250 AN (580) | Lona | ML250 | — | 0 | 25 | 62,5 m² nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 6 | 36 m nominales |

</details>

<details>
<summary>0126704 · 2 aguas · AR.18.02540</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 60 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 9,6 | — |
| EXT_CINCAR | CINCAR | Otros | UNI | — | — | 1 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 56 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 16 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 60 | 180 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 60 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | 0 | 3 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 3 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 12 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | 0 | 4 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 5 | 25 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 38 | — |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 18 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 18 | — |

</details>

<details>
<summary>0127684 · 4 aguas · AR.18.03016</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ALPHAVE26P250 | LONA ALPHA 1L 580 g/m²:VERDE 6026 :250 AN (580) | Lona | ML250 | — | 0 | 16,5 | 41,25 m² nominales |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 44 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 40 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 28 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 44 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 7 | 42 m nominales |

</details>

<details>
<summary>0128973 · 2 aguas · AR.18.03639</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ALPHANEGRP250 | LONA ALPHA 1L 580 g/m² :NEGRO :250 AN (580) | Lona | ML250 | — | 0 | 24,6 | 61,5 m² nominales |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 50 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 52 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | 0 | 22 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 50 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | 0 | 3 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 3 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 12 | — |
| RESIDUOSPROVE | RESIDUOS PROVEEDORES | Otros | UNI | — | 2 | 2 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 9 | 54 m nominales |
| TUBGA50MM50MM2MM | TUBO 6M GALVANIZADO :50MM :50MM :2MM | Tubo galv. 50 | BARRA | — | 18 | — | — |
| TUBGA8040MM1,5 | TUBO 6M GALVANIZADO :80MM :40MM :1,5MM | Otros tubos | BARRA | — | 12 | — | — |
| TUBGA80MM40MM2MM | TUBO 6M GALVANIZADO :80MM :40MM :2MM | Otros tubos | BARRA | — | 12 | — | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | 0 | 0,6 | — |

</details>

<details>
<summary>0133786 · 4 aguas · AR.18.06167</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ALPHANEGRP250 | LONA ALPHA 1L 580 g/m² :NEGRO :250 AN (580) | Lona | ML250 | — | 0 | 23,4 | 58,5 m² nominales |
| ARANDELPN25 | ARANDELA :LATON PULIDO :N25 | Otros | UNI | — | 0 | 25 | — |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 65 | — |
| CINPVCNEGR45MM | CINTA DE PVC (SOLDAR) 1,2 T :NEGRO :45-48 MM | Otros | METROS | — | 0 | 62 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 8 | — |
| CRESOLBLANTR | CREMALLERA NYLON 10 SOLDAR :BLANCO :EN TIRA | Otros | METROS | — | 0 | 4 | — |
| CURSORBLAN10MM2M | CURSOR :BLANCO :10MM :2 MEDALLONES | Otros | UNI | — | 0 | 2 | — |
| ESEHC40MM4MM | ESE :HI. CINCADO :40MM :4MM | Otros | UNI | — | 0 | 25 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 25 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 16 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 0,36 | — |
| OLLAOLPN00 | OLLAO :LATON PULIDO :N00 | Ollaos | UNI | — | 0 | 25 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 75 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 22 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | 0 | 6 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 5 | 30 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 13 | — |
| VESCOSNEGR50MM | VELCRO COSER SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 13 | — |

</details>

<details>
<summary>0140391 · 2 aguas · AR.19.01634</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 45 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 7,2 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 8,6 | 12,04 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 30 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 16 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 26 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 45 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 3 | 15 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 21 | — |
| STPLUSCR14P250 | LONA STARPLUS 1L 610 :CREMA 1014 :250 AN (580) | Lona | ML250 | — | 0 | 18,53 | 46,325 m² nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 4 | 24 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 8,32 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 8,32 | — |

</details>

<details>
<summary>0142538 · 4 aguas · AR.19.02670</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANILABHC | CONJUNTO ANILLA Y PUENTE ABATIBLE :HI. CINCADO | Otros | UNI | — | 0 | 24 | — |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 112 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 37 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 18,9 | 26,46 m² nominales |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | — | 0 | 39 | 97,5 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 54 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 62 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 3,96 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 112 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 12 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 5 | 25 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 44 | — |
| TORTAENEGRM4,213 | TOR.AUTORROSCANTE CAB.PHILLIPS :NEGRO TAEN4213 :M4,2 :13MM (cabeza grande) | Otros | UNI | — | 0 | 40 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 11 | 66 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 18 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 18 | — |

</details>

<details>
<summary>0142784 · 2 aguas · AR.19.02788</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 40 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 35 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 15 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 9,6 | 24 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 40 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 7 | 42 m nominales |

</details>

<details>
<summary>0144218 · 4 aguas · AR.19N00290</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 50 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 45 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 22 | — |
| OLLAOLPN00 | OLLAO :LATON PULIDO :N00 | Ollaos | UNI | — | 0 | 50 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 3 | 15 m nominales |
| STPLUSBURDP250 | LONA STARPLUS 1L 610 :BURDEOS 179 :250 AN (580) | Lona | ML250 | — | 0 | 12,55 | 31,375 m² nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 8 | 48 m nominales |

</details>

<details>
<summary>0144756 · 2 aguas · AR.19.03739</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 44 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 30 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 16 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 9,6 | 24 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 44 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 8 | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 24 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 32 | 8 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 5,75 | 34,5 m nominales |

</details>

<details>
<summary>0144757 · 2 aguas · AR.19.03740</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 44 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 30 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 16 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 9,6 | 24 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 44 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 5,75 | 34,5 m nominales |

</details>

<details>
<summary>0144758 · 2 aguas · AR.19.03741</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 44 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 30 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 16 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 9,6 | 24 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 44 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 5,75 | 34,5 m nominales |

</details>

<details>
<summary>0144759 · 2 aguas · AR.19.03742</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 44 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 30 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 16 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 9,6 | 24 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 44 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 5,75 | 34,5 m nominales |

</details>

<details>
<summary>0146234 · 4 aguas · AR.19.04539</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 65 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | 0 | 27 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 11,1 | 15,54 m² nominales |
| DIN933AIA2M870 | DIN933 TOR.CAB.HEXAGONAL :AC.INOX A2 :M8 :70MM | Otros | UNI | — | 0 | 8 | — |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | — | 0 | 42 | 105 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 54 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | 0 | 25 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | 0 | 52 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 65 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 12 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 5 | 25 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 46 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 11 | 66 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 17 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 17 | — |

</details>

<details>
<summary>0155616 · 4 aguas · AR.20.03094</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 56 | — |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | — | — | 13,34 | 33,35 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 50 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 20 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 1,44 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 56 | — |
| VFLTR280P122 | VINILO FLEXIBLE TRUCK AP280 :122 AN | Otros | ML122 | — | — | 0,7 | — |

</details>

<details>
<summary>0156024 · 2 aguas · AR.20.03309</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ALPHAMR04P250 | LONA ALPHA 1L 580 g/m² :MARRON 204 :250 AN (580) | Lona | ML250 | — | — | 73 | 182,5 m² nominales |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 80 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 8,8 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | — | 24,11 | 33,754 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 68 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 24 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 80 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 52 | — |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 11 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 11 | — |

</details>

<details>
<summary>0157222 · 2 aguas · AR.20.04244</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 25 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 22 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 37,5 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | — | 14,45 | 20,23 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 90 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 45 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 22 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 25 | — |
| RESTOCINTA | RESTOS DE CINTA | Otros | UNI | — | — | 9,95 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 39 | — |
| STPLUSGR37P250 | LONA STARPLUS 1L 610 :GRIS 096 7037 (OSCURO) :250 AN (580) | Lona | ML250 | — | — | 64 | 160 m² nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 8,4 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 10,5 | — |

</details>

<details>
<summary>0158855 · 2 aguas · AR.20.05282</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ALPHAARENP250 | LONA ALPHA 1L 580 g/m²:ARENA 938 :250 AN (580) | Lona | ML250 | — | — | 36,7 | 91,75 m² nominales |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 20 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 80 | — |
| CINPVCNEGR45MM | CINTA DE PVC (SOLDAR) 1,2 T :NEGRO :45-48 MM | Otros | METROS | — | — | 6 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 13,2 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | — | 8 | 11,2 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 75 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 38 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 28 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 80 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 20 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 17 | — |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 4 | — |
| VESCOSNEGR50MM | VELCRO COSER SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 2 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 5 | — |

</details>

<details>
<summary>0159849 · 2 aguas · AR.20.05851</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 58 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 27,5 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 11,5 | 15,755 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 30 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 57 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | — | 31,1 | 93,3 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 58 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 28 | — |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 13,2 | — |

</details>

<details>
<summary>0160138 · 2 aguas · AR.20.06034</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 56 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 5,5 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 1,9 | 2,603 m² nominales |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | — | — | 15,25 | 38,125 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 50 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 23 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 10 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 2,16 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 56 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 5 | — |

</details>

<details>
<summary>0160851 · 2 aguas · AR.20.06424</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIHC | ANILLA PUENTE ABATIBLE :HI. CINCADO (HIJO) | Otros | UNI | — | — | 12 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 128 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 44 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 20,1 | 27,537 m² nominales |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | — | — | 45,4 | 113,5 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 75 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 32 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 82 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 5,46 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 128 | — |
| PLEHC | PLETINA PUENTE ABATIBLE :HI. CINCADO (HIJO) | Otros | UNI | — | — | 12 | — |
| RESTOMASCARA | RESTOS DE MASCARA | Otros | M² | — | — | 0,2 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 46 | — |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 17,55 | — |
| VESCOSNEGR50MM | VELCRO COSER SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 17,55 | — |
| VFLTR280P122 | VINILO FLEXIBLE TRUCK AP280 :122 AN | Otros | ML122 | — | — | 2 | — |

</details>

<details>
<summary>0161587 · 2 aguas · AR.20.06788</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 140 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 46,5 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 46,4 | 63,568 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 50 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 92 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | — | 49,74 | 149,22 m² nominales |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 4,74 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 140 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 54 | — |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 48,75 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 48,75 | — |

</details>

<details>
<summary>0162764 · 4 aguas · AR.21.00086</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 32 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 35 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | 17,2701 | — | 14,6 | 20,002 m² nominales |
| GAMAM2CR14P250 | LONA GAMMA2 IGN.M2 620 :CREMA RAL1014 :250 AN | Lona | ML250 | — | — | 29,8 | 74,5 m² nominales |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | 27,4488 | — | — | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | 52 | — | 40 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 20 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 60 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 3,84 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | 8 | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | 8 | — | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | 2 | — | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | 12 | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | 4 | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | 2 | — | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | 2 | — | 2 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 32 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | 1,1068 | — | 4 | 20 m nominales |
| TUBGA25MM25MM1,5 | TUBO 6M GALVANIZADO :25MM :25MM :1,5MM | Tubo galv. 25 | BARRA | 0,1985 | — | — | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | 9 | — | 7 | 42 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 12,6 | — |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 12,6 | — |

</details>

<details>
<summary>0163206 · 4 aguas · AR.21.00355</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 42 | — |
| G650GR30P250 | LONA G650 2L 650 :GRIS RAL 7030 :250AN | Lona | ML250 | — | — | 11,6 | 29 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 40 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 18 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 42 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 4 | 20 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 5 | 30 m nominales |

</details>

<details>
<summary>0165208 · 4 aguas · AR.21.01341</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 50 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 25 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 12 | 16,44 m² nominales |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | — | — | 28,6 | 71,5 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 50 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 56 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 2,04 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 50 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| RESTOMASCARA | RESTOS DE MASCARA | Otros | M² | — | — | 0,43 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 6 | 30 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 25 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 7 | 42 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 10,75 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 10,75 | — |

</details>

<details>
<summary>0165643 · 4 aguas · AR.21.01552</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRILI2038P120 | LONA ACRILICA MASACRIL 300 :BEIGE 2038 :120 AN | Lona | ML120 | — | — | 58,74 | 70,488 m² nominales |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 24 | — |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | — | 50 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 29,2 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | — | 9,4 | 13,16 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 40 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 19 | — |
| HEBIACNEGR20MM2P | HEBILLA ACETAL :NEGRO :20 MM :2 PIEZAS | Cintas, hebillas y keder | UNI | — | — | 7 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 46 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 50 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 24 | — |
| RESTOACRILICO | RESTO ACRILICO | Lona | ML120 | — | — | 1,4 | 1,68 m² nominales |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 6 | 30 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 24 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 7 | 42 m nominales |
| VEBCOSBLAN30MM | VELCRO COSER BRAVO :BLANCO :30MM (R.25M) | Velcro | METROS | — | — | 11,5 | — |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 8,6 | — |
| VESCOSBLAN30MM | VELCRO COSER SUAVE :BLANCO :30MM (R.25M) | Velcro | METROS | — | — | 11,5 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 8,6 | — |

</details>

<details>
<summary>0166230 · 2 aguas · AR.21.01875</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 38 | — |
| GAMAM2MA13P250 | LONA GAMMA2 IGN.M2 620 :MARFIL 928  :250 AN | Lona | ML250 | — | — | 17,2 | 43 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 34 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 38 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 3 | 15 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 6 | 36 m nominales |

</details>

<details>
<summary>0166487 · 2 aguas · AR.21.02026</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 130 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 7,5 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 80 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 32 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | — | 33,7 | 84,25 m² nominales |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | — | 6,7 | 20,1 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 130 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 16 | — |
| RESTOCINTA | RESTOS DE CINTA | Otros | UNI | — | — | 14,5 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 5 | 25 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 50 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 13 | 78 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 17,6 | — |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 17,6 | — |

</details>

<details>
<summary>0166550 · 2 aguas · AR.21.02059</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 4,464 | — |

</details>

<details>
<summary>0167277 · 4 aguas · AR.21.02509</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRILIVISOP153 | LONA ACRILICA MASACRIL 300 :VISON 2266 :153AN | Lona | ML120 | — | — | 36,15 | 43,38 m² nominales |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 13 | — |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | — | 57 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 13 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | — | 2,25 | 3,15 m² nominales |
| EXT_LACAR | EXT_LACADO DE METALES (HIERRO, ALUMINIO, ETC) | Otros | UNI | — | — | 35 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 40 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 18 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 25 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 57 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 13 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 20 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 6 | 36 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 4,4 | — |
| VESCOSNEGR50MM | VELCRO COSER SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 4,4 | — |

</details>

<details>
<summary>0167634 · 4 aguas · AR.21.02697</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 25 | — |
| GAMAM2VE26P250 | LONA GAMMA2 IGN.M2 620 :VERDE RAL6026 :250 AN | Lona | ML250 | — | — | 12 | 30 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 40 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 17 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 25 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 3 | 15 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 7 | 42 m nominales |

</details>

<details>
<summary>0167746 · 2 aguas · AR.21.02756</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 42 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 122 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 46,5 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | 6,1679 | — | 18,5 | 25,345 m² nominales |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | 12,8212 | — | 21,2 | 53 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | 14 | — | 68 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 78 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 1,56 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 122 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | 4 | — | 8 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | 2 | — | 4 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | 6 | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | 8 | — | 16 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 42 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | 2,664 | — | 5 | 25 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 42 | — |
| TUBGA25MM0MM1,5 | TUBO 6M GALVANIZADO :25MM :0MM :1,5MM | Tubo galv. 25 | BARRA | 1,4067 | — | — | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | 6 | — | 13 | 78 m nominales |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 23 | — |

</details>

<details>
<summary>0168258 · 4 aguas · AR.21.03057</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 10 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 16 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 19,4 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 32 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 20 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 16 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 10 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 3 | 15 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 16 | — |
| TORTAENEGRM4,213 | TOR.AUTORROSCANTE CAB.PHILLIPS :NEGRO TAEN4213 :M4,2 :13MM (cabeza grande) | Otros | UNI | — | — | 16 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 5 | 30 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 6,3 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 6,3 | — |
| VIPFRMR14P250 | LONA VIP-FR  2L M2 580GR :66682 MARRON RAL8014 :250AN | Lona | ML250 | — | — | 10 | 25 m² nominales |

</details>

<details>
<summary>0168439 · 2 aguas · AR.21.03178</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 50 | — |
| CORRHGGRIS43CM | CORREAS LONA C/HEBILLA GOMEZ :GRIS :43CM | Cintas, hebillas y keder | UNI | — | — | 3 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 50 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 15 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 50 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 4 | 20 m nominales |
| STPLUSGR37P250 | LONA STARPLUS 1L 610 :GRIS 096 7037 (OSCURO) :250 AN (580) | Lona | ML250 | — | — | 16,6 | 41,5 m² nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 8 | 48 m nominales |

</details>

<details>
<summary>0168659 · 4 aguas · AR.21.03286</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRILI2596P120 | LONA ACRILICA MASACRIL 300 :SEDA 2596 :120 AN | Lona | ML120 | — | — | 34,7 | 41,64 m² nominales |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 18 | — |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | — | 62 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 13 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | — | 3,2 | 4,48 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 34 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 18 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 26 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 62 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 18 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 3 | 15 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 16 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 5 | 30 m nominales |

</details>

<details>
<summary>0171020 · 2 aguas · AR.21.04677</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 34 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 108 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 46 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 17,8 | 24,386 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 100 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 84 | — |
| LAC650MR17P300 | LONA LAC650 IGN.M2 680 :MARRON 887 RAL8017 :300 AN | Lona | ML300 | — | — | 69 | 207 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 108 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 10 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 9 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 5 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 20 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 34 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 7 | 35 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 58 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 16 | 96 m nominales |
| V451BLANP126 | VINILO ORACAL 451 (LONA) :BLANCO :126 AN | Otros | ML126 | — | — | 2,457 | — |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 21,5 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 26,4 | — |

</details>

<details>
<summary>0171175 · 2 aguas · AR.21.04785</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 88 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 39 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | — | 38,5 | 96,25 m² nominales |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | — | 38,3 | 114,9 m² nominales |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 10 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 9 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 5 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 20 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 6 | 30 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 16 | 96 m nominales |
| TUBLI1/2" | TUBO 6M LISO GALVANIZADO :1/2" | Otros tubos | BARRA | — | — | 10 | 60 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 23 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 23 | — |

</details>

<details>
<summary>0171709 · 2 aguas · AR.21.05086</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 14 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 20,5 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 3,6 | 4,932 m² nominales |
| GAMAM2CR14P250 | LONA GAMMA2 IGN.M2 620 :CREMA RAL1014 :250 AN | Lona | ML250 | — | — | 52,6 | 131,5 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 75 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 34 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 1,9725 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 16 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | — | 4 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 14 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 6 | 30 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 16 | 96 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 6,6 | — |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 15 | — |

</details>

<details>
<summary>0173508 · 2 aguas · AR.21.06186</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 84 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 252 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 75,9 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | — | 19,15 | 26,81 m² nominales |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 35,5 | 48,635 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 160 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 73 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 168 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | — | 15 | 37,5 m² nominales |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | — | 81,5 | 244,5 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 252 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 20 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 18 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 10 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 12 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 40 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 84 | — |
| RESTOCRISTA650 | RESTO CRISTAL  :650 MICRAS | Otros | M² | — | — | 6,58 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 12 | 60 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 108 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 34 | 204 m nominales |
| TUBLI3/8 | TUBO 6M LISO GALVANIZADO :3/8" (faldones) | Otros tubos | BARRA | — | — | 7 | 42 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 31,4 | — |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 50 | — |

</details>

<details>
<summary>0174282 · 2 aguas · AR.21.06611</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 90 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 28 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 15 | 20,55 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 70 | — |
| GANCHOHG65MMCO | GANCHO:HIERRO GALVANIZADO:65 MM:CORAZON | Ganchos | UNI | — | — | 21 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 30 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 45 | — |
| LAC650MR17P300 | LONA LAC650 IGN.M2 680 :MARRON 887 RAL8017 :300 AN | Lona | ML300 | — | — | 49 | 147 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 90 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 12 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 38 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 10 | 60 m nominales |
| TUBLI3/8 | TUBO 6M LISO GALVANIZADO :3/8" (faldones) | Otros tubos | BARRA | — | — | 4 | 24 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 13,5 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 15 | — |

</details>

<details>
<summary>0177759 · 4 aguas · AR.22.00883</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRILI2316P120 | LONA ACRILICA MASACRIL 300 :CAFE 2316 :120 AN | Lona | ML120 | — | — | 49,75 | 59,7 m² nominales |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 16 | — |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | — | 70 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 3,4 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 28 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 25 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 4 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 70 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 16 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 2 | 10 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 16 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 5 | 30 m nominales |
| TUBLI3/8 | TUBO 6M LISO GALVANIZADO :3/8" (faldones) | Otros tubos | BARRA | — | — | 1 | 6 m nominales |

</details>

<details>
<summary>0181031 · 4 aguas · AR.22.02649</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRDOC085P153 | LONA ACRILICO DOCRIL :COLOR 085 SEDA :153 AN | Lona | ML153 | — | — | 4,35 | 6,6555 m² nominales |
| ACRILI2596P120 | LONA ACRILICA MASACRIL 300 :SEDA 2596 :120 AN | Lona | ML120 | — | — | 42,52 | 51,024 m² nominales |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | — | 62 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 12 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | — | 8,6 | 12,04 m² nominales |
| EXT_LACAR | EXT_LACADO DE METALES (HIERRO, ALUMINIO, ETC) | Otros | UNI | — | — | 17 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 20 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 18 | — |
| HEBIACBLAN25MM2P | HEBILLA ACETAL :BLANCO :25 MM :2 PIEZAS | Cintas, hebillas y keder | UNI | — | — | 10 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 20 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 62 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 2 | 10 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 24 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 5 | 30 m nominales |
| TUBLI3/8 | TUBO 6M LISO GALVANIZADO :3/8" (faldones) | Otros tubos | BARRA | — | — | 3 | 18 m nominales |
| VEBCOSBLAN30MM | VELCRO COSER BRAVO :BLANCO :30MM (R.25M) | Velcro | METROS | — | — | 20,5 | — |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 8,6 | — |
| VESCOSBLAN30MM | VELCRO COSER SUAVE :BLANCO :30MM (R.25M) | Velcro | METROS | — | — | 20,5 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 8,6 | — |

</details>

<details>
<summary>0181165 · 4 aguas · AR.22.02720</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 34 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 82 | — |
| B6000PMR17P300 | LONA B6000 PANAMA 2L 900 :MARRON RAL8017 :300 AN | Lona | ML300 | — | — | 3,2 | 9,6 m² nominales |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 42 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 23 | 31,51 m² nominales |
| GAMAM2GR30P250 | LONA GAMMA2 IGN.M2 620 :GRIS RAL7030 :250 AN | Lona | ML250 | — | — | 82 | 205 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 78 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 46 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 76 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 82 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 10 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 36 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 6 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 34 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 6 | 30 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 73 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 26 | 156 m nominales |
| TUBLI3/8 | TUBO 6M LISO GALVANIZADO :3/8" (faldones) | Otros tubos | BARRA | — | — | 5 | 30 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 93,65 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 49,9 | — |

</details>

<details>
<summary>0181620 · 4 aguas · AR.22.02947</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 60 | — |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | — | — | 20 | 50 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 54 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 32 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 7,25 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 60 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 6 | 30 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 10 | 60 m nominales |

</details>

<details>
<summary>0186023 · 4 aguas · AR.22.05539</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 48 | — |
| GAMAM2NA04P250 | LONA GAMMA2 IGN.M2 620 :NARANJA RAL2004 :250 AN | Lona | ML250 | — | — | 12,5 | 31,25 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 36 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 17 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 0,9 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 48 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 3 | 15 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 7 | 42 m nominales |

</details>

<details>
<summary>0186256 · 2 aguas · AR.22.05630</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 42 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 34 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 16 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | 11,46 | 11,46 | — | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | — | 11,75 | 35,25 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 42 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | 4 | 4 | 4 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | 2 | 2 | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | 6 | 6 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | 8 | 8 | 8 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | 6 | 6 | 6 | 36 m nominales |

</details>

<details>
<summary>0188428 · 4 aguas · AR.23.00396</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 287 | — |
| CINPVCBLAN45MM | CINTA DE PVC (SOLDAR) 1,2 T :BLANCO :45-48 MM | Otros | METROS | — | — | 100 | — |
| EXT_CINCAR | CINCAR | Otros | UNI | — | — | 240 | — |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | 185,1757 | 185,1757 | — | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 511 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 260 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | — | 179,8 | 449,5 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 287 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | 60 | 60 | 60 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | 60 | 60 | 50 | — |
| PCAR5004 | PIEZA CARPA :R5004 (EMPALME 2 COGIDA D=50/20) | Uniones y bases | UNI | — | — | 26 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | 10 | 10 | 134 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | 80 | 80 | 40 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | 40 | 40 | 20 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | — | 41 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | 20 | 20 | 10 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | 10 | 10 | 20 | — |
| PLEAC40MM6MM | PLETINA 6M ACERO CARBONO :40MM :6MM | Otros | BARRA | — | — | 13 | 78 m nominales |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | 7,534 | 7,534 | 4 | 20 m nominales |
| TUBGA25MM25MM1,5 | TUBO 6M GALVANIZADO :25MM :25MM :1,5MM | Tubo galv. 25 | BARRA | 1,4191 | 1,4191 | — | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | 90 | 90 | 122 | 732 m nominales |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 123,6 | — |

</details>

<details>
<summary>0190023 · 2 aguas · AR.23.01246</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 44 | — |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | — | — | 16,8 | 42 m² nominales |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 18 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 2 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 44 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 5 | 30 m nominales |

</details>

<details>
<summary>0190323 · 2 aguas · AR.23.01406</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 84 | — |
| DIN933HCM1030 | DIN 933 TORN. ROSCA CBHX :HI.GALVA :M10 :30MM | Otros | UNI | — | — | 20 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 44 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | — | 42,5 | 106,25 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 84 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 8 | 40 m nominales |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 16 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 19 | 114 m nominales |

</details>

<details>
<summary>0190623 · 4 aguas · AR.23.01513</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 24 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 70 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 22 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 11,75 | 16,0975 m² nominales |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | — | — | 23,5 | 58,75 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 10 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 23 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 40 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 4,1 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 70 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 24 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 32 | — |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 9 | — |

</details>

<details>
<summary>0190908 · 4 aguas · AR.23.01705</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRILI2354P120 | LONA ACRILICA MASACRIL 300 :TENNERE 2354 :120 AN | Lona | ML120 | — | — | 60 | 72 m² nominales |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 15 | — |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | — | 63 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 13,5 | — |
| EXT_LACAR | EXT_LACADO DE METALES (HIERRO, ALUMINIO, ETC) | Otros | UNI | — | — | 35 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 48 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 25 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 27 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 63 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 15 | — |
| RESTOACRILICO | RESTO ACRILICO | Lona | ML120 | — | — | 7,92 | 9,504 m² nominales |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 2 | 10 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 20 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 7 | 42 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 4,6 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 8,6 | — |

</details>

<details>
<summary>0192713 · 2 aguas · AR.23.02724</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 66 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 25,5 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 21 | 28,77 m² nominales |
| GAMAM2CR14P250 | LONA GAMMA2 IGN.M2 620 :CREMA RAL1014 :250 AN | Lona | ML250 | — | — | 51 | 127,5 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 74 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 30 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 50 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 8,5 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 66 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 12 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 6 | 30 m nominales |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 12 | — |
| TUBGA20MM0MM1,5 | TUBO 6M GALVANIZADO :20MM :0MM :1,5MM | Otros tubos | BARRA | — | — | 4 | 24 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 8 | 48 m nominales |

</details>

<details>
<summary>0192990 · 4 aguas · AR.23.02834</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 64 | — |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | — | — | 23,9 | 59,75 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 60 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 30 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 3,3 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 64 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 12 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 4 | — |

</details>

<details>
<summary>0204130 · 4 aguas · AR.24.02240</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRRES2226P120 | LONA ACRILICA RESINADO 330:SIROCO 2075:120 AN | Lona | ML120 | 25,5 | 25,5 | 26 | 31,2 m² nominales |
| ACRRES3601P120 | LONA ACRILICA RESINADO 330 :COCO 3601 :120 AN | Lona | ML120 | 51 | — | — | — |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | — | 50 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 42 | — |
| GOMAELBLAN7MM | GOMA ELASTICA :BLANCO :7MM | Cuerda y goma | METROS | — | — | 20 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 50 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 4 | 20 m nominales |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 12 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 10 | 60 m nominales |

</details>

<details>
<summary>0204429 · 2 aguas · AR.24.02485</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 39 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 18 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | — | 11,8 | 29,5 m² nominales |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 1,9 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 39 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 7 | 42 m nominales |

</details>

<details>
<summary>0204622 · 4 aguas · AR.24.02551</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 38 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 34 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 20 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 38 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| STPLUSCR14P250 | LONA STARPLUS 1L 610 :CREMA 1014 :250 AN (580) | Lona | ML250 | — | — | 12 | 30 m² nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 6 | 36 m nominales |

</details>

<details>
<summary>0206289 · 2 aguas · AR.24.03586</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ALPHANEGRP250 | LONA ALPHA 1L 580 g/m² :NEGRO :250 AN (580) | Lona | ML250 | — | — | 18,3 | 45,75 m² nominales |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 62 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 62 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 25 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 4,4 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 62 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 16 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 13 | 78 m nominales |

</details>

<details>
<summary>0207169 · 2 aguas · AR.24.04092</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 46 | — |
| GAMAM2AZEUP250 | LONA GAMMA2 IGN.M2 620 :AZUL EUROPA :250 AN | Lona | ML250 | — | — | 24,8 | 62 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 45 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 26 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 46 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 4 | 20 m nominales |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 8 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 11 | 66 m nominales |

</details>

<details>
<summary>0211556 · 2 aguas · AR.24.06636</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 6 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 30 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 7,6 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | — | 4,15 | 5,81 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 140 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 32 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 12 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 30 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 16 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5012 | PIEZA CARPA :R5012 | Uniones y bases | UNI | — | — | 4 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 6 | — |
| PLECI40MM6MM | PLETINA 6M CINCADA :40 MM :6 MM | Otros | BARRA | — | — | 2,5 | 15 m nominales |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 5 | 25 m nominales |
| STPLUSBL10P250 | LONA STARPLUS 1L 610 :BLANCO RAL9010 :250 AN (580) | Lona | ML250 | — | — | 29,4 | 73,5 m² nominales |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 16 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 16 | 96 m nominales |

</details>

<details>
<summary>0212341 · 2 aguas · AR.25.00045</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 34 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 104 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 31,9 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 34 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 58 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | — | 59,75 | 179,25 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 104 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 14 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 34 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 7 | 35 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 30 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | — | 16 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 12 | — |
| TUBGA20MM0MM1,5 | TUBO 6M GALVANIZADO :20MM :0MM :1,5MM | Otros tubos | BARRA | — | — | 5 | 30 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 17 | 102 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 15 | — |

</details>

<details>
<summary>0212607 · 2 aguas · AR.25.00136</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 44 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 134 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 50,7 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 85 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 42 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 84 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | — | 74,85 | 224,55 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 128 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 17 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 1 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 44 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 7 | 35 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 60 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 16 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 19 | 114 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 17,6 | — |

</details>

<details>
<summary>0214136 · 2 aguas · AR.25.00985</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 32 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 90 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 36,65 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | — | 19,43 | 27,202 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 60 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 32 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 63 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 5,7 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 90 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 12 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 32 | — |
| POLY10NEGRP250 | LONA POLYMAR 8210 2L 650  :NEGRO :250 AN (580) | Lona | ML250 | — | — | 48,55 | 121,375 m² nominales |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 6 | 30 m nominales |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 12 | — |
| TUBGA20MM0MM1,5 | TUBO 6M GALVANIZADO :20MM :0MM :1,5MM | Otros tubos | BARRA | — | — | 5 | 30 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 12 | 72 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 12,9 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 13 | — |

</details>

<details>
<summary>0214791 · 2 aguas · AR.25.01291</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 103 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 39,8 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 13,26 | 18,1662 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 80 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 40 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 38 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | — | 44 | 132 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 103 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 9 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 5 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 16 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 2 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 6 | 30 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 9 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | — | 18 | — |
| TUBGA20MM0MM1,5 | TUBO 6M GALVANIZADO :20MM :0MM :1,5MM | Otros tubos | BARRA | — | — | 7 | 42 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 21 | 126 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 8,8 | — |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 10 | — |

</details>

<details>
<summary>0219003 · 4 aguas · AR.25.03604</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 32 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 32,3 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 15,9 | 21,783 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 50 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 26 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 30 | — |
| NS86B1NEGRP250 | LONA  NS86 2L 630 g/m² IGNIFUGA B1 T2:NEGRO:250 AN | Lona | ML250 | — | — | 32,1 | 80,25 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 74 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5012 | PIEZA CARPA :R5012 | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 32 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 30 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 12 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 12 | 72 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 13,66 | — |
| VESHFNEGR50MM | VELCRO SOLDAR HF SUAVE (R.25M) :NEGRO :50MM | Velcro | METROS | — | — | 14 | — |

</details>

<details>
<summary>0221558 · 4 aguas · AR.25.05113</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 47 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 120 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 42,9 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 25,7 | 35,209 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 80 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 78 | — |
| NS86B1NEGRP250 | LONA  NS86 2L 630 g/m² IGNIFUGA B1 T2:NEGRO:250 AN | Lona | ML250 | — | — | 42,2 | 105,5 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 120 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 12 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 4 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 47 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 32 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | — | 16 | — |
| TUBGA20MM0MM1,5 | TUBO 6M GALVANIZADO :20MM :0MM :1,5MM | Otros tubos | BARRA | — | — | 8 | 48 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 20 | 120 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 17,85 | — |
| VESSOLNEGR50MM | VELCRO SOLDAR SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 18 | — |

</details>

<details>
<summary>0222643 · 4 aguas · AR.25.05740</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 76 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 31 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | — | 14,9 | 20,86 m² nominales |
| G650VE26P300 | LONA G650 2L 650 :VERDE RAL 6026 :300AN | Lona | ML300 | — | — | 28,05 | 84,15 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 50 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 24 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 52 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 76 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5011 | PIEZA CARPA :R5011 (EMPALME COGIDA 90º 18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5012 | PIEZA CARPA :R5012 | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | — | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | — | 2 | — |
| PLECI40MM6MM | PLETINA 6M CINCADA :40 MM :6 MM | Otros | BARRA | — | — | 2 | 12 m nominales |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 36 | — |
| TUBGA20MM0MM1,5 | TUBO 6M GALVANIZADO :20MM :0MM :1,5MM | Otros tubos | BARRA | — | — | 4 | 24 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 10 | 60 m nominales |
| VEBSOLNEGR50MM | VELCRO SOLDAR BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 13,2 | — |

</details>

<details>
<summary>0223027 · 4 aguas · AR.25.05922</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ALPHAVE26P250 | LONA ALPHA 1L 580 g/m²:VERDE 6026 :250 AN (580) | Lona | ML250 | — | — | 9,15 | 22,875 m² nominales |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 28 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 30 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 16 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 28 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | — | 2 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 4 | 24 m nominales |

</details>

<details>
<summary>0223733 · 2 aguas · AR.25.06311</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 28 | — |
| ARANCCLPNN30 | ARANDELA CON CUELLO :LATON PAVONADO NEGRO :N30 | Arandelas | UNI | — | — | 32 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 23,1 | — |
| GAMAM2CR14P250 | LONA GAMMA2 IGN.M2 620 :CREMA RAL1014 :250 AN | Lona | ML250 | — | — | 67 | 167,5 m² nominales |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 40 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 48 | — |
| OLLAOLPNN14 | OLLAO :LATON PAVONADO NEGRO :N14 | Ollaos | UNI | — | — | 32 | — |
| PASCORBLANPVC25 | PASADOR BLS NYLON: BLANCO  :PVC :25MM (PARA CORREA) | Otros | UNI | — | — | 48 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 12 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 28 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 6 | 30 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 48 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 12 | — |
| TUBGA20MM0MM1,5 | TUBO 6M GALVANIZADO :20MM :0MM :1,5MM | Otros tubos | BARRA | — | — | 6 | 36 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 15 | 90 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 13,2 | — |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 8,5 | — |

</details>

<details>
<summary>0228357 · 4 aguas · AR.26.02306</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 16 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 70 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 18,6 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 13,5 | 18,495 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 50 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 28 | — |
| NS86B1NEGRP250 | LONA  NS86 2L 630 g/m² IGNIFUGA B1 T2:NEGRO:250 AN | Lona | ML250 | — | — | 29,5 | 73,75 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 70 | — |
| PASABLSNEGR25MM | PASADOR BLS NYLON :NEGRO :25 MM (PARA PISCINAS) | Otros | UNI | — | — | 16 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 16 | — |
| RESTOPVC | RESTO LONA PVC | Lona | M² | — | — | 0,61 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 25 | — |
| TUBGA20MM0MM1,5 | TUBO 6M GALVANIZADO :20MM :0MM :1,5MM | Otros tubos | BARRA | — | — | 2 | 12 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 12,6 | — |
| VESCOSNEGR50MM | VELCRO COSER SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 8,2 | — |

</details>

<details>
<summary>0228830 · 2 aguas · AR.26.02569</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 32 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 92 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 37,1 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 21,3 | 29,181 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 56 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 32 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 62 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 92 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 3 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 12 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 68 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 6 | 30 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 42 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 15 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 15 | 90 m nominales |
| VIPFRMA13P250 | LONA VIP-FR  2L M2 580GR :66652 MARFIL RAL1013 :250AN | Lona | ML250 | — | — | 47,2 | 118 m² nominales |

</details>

<details>
<summary>0229459 · 2 aguas · AR.26.02911</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 34 | — |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | — | 130 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 36,45 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 27 | 36,99 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 100 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 50 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 58 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 130 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 10 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 20 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 34 | — |
| RESTOPVC | RESTO LONA PVC | Lona | M² | — | — | 6,07 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 12 | 60 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 40 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 20 | — |
| TUBGA20MM0MM1,5 | TUBO 6M GALVANIZADO :20MM :0MM :1,5MM | Otros tubos | BARRA | — | — | 3 | 18 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 30 | 180 m nominales |
| TUBLI3/8 | TUBO 6M LISO GALVANIZADO :3/8" (faldones) | Otros tubos | BARRA | — | — | 4 | 24 m nominales |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 2,2 | — |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 25 | — |
| VIPFRBE88P250 | LONA VIP-FR  2L M2 580GR :66653 BEIGE :250AN | Lona | ML250 | — | — | 77 | 192,5 m² nominales |

</details>

<details>
<summary>0232735 · 2 aguas · AR.26.04875</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 34 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 110 | — |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 51,3 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 27,6 | 37,812 m² nominales |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 72 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 38 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 82 | — |
| NS86B1NEGRP250 | LONA  NS86 2L 630 g/m² IGNIFUGA B1 T2:NEGRO:250 AN | Lona | ML250 | — | — | 58,7 | 146,75 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 110 | — |
| PASABLSNEGR25MM | PASADOR BLS NYLON :NEGRO :25 MM (PARA PISCINAS) | Otros | UNI | — | — | 82 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | — | 8 | — |
| PCAR5001 | PIEZA CARPA :R5001 (EMPALME INTERMEDIO 16) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5002 | PIEZA CARPA :R5002 (EMPALME UNA COGIDA D=50/30) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5003 | PIEZA CARPA :R5003 (EMPALME EXTERIOR 8) | Uniones y bases | UNI | — | — | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 16 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 34 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | — | 8 | 40 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 46 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 16 | — |
| TUBGA20MM0MM1,5 | TUBO 6M GALVANIZADO :20MM :0MM :1,5MM | Otros tubos | BARRA | — | — | 6 | 36 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | — | 16 | 96 m nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | — | 18 | — |
| VESHFNEGR50MM | VELCRO SOLDAR HF SUAVE (R.25M) :NEGRO :50MM | Velcro | METROS | — | — | 18 | — |

</details>

<details>
<summary>0001711 · Jaima · —</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 16 | — |
| OLLAOTRAN15/37 | OLLAO :TRANSPARENTE :15/37 | Ollaos | UNI | — | 0 | 32 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 16 | — |
| RESTOPVC | RESTO LONA PVC | Lona | M² | — | 0 | 0 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | 0 | 28 | — |

</details>

<details>
<summary>0007555 · Pirámide cuadrada, 4 aguas · AR.10.03673</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 40 | — |
| LAC630BL10P250 | LONA LAC630 2L 680:BLANCO 867 RAL9010:250 AN(PROV) | Lona | ML250 | — | 0 | 8 | 20 m² nominales |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 13 | 39 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 40 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| RUEDARIEL30MMSP | RUEDA RIEL DE:30 MM:SIMPLE SAHECO SF-40 | Ruedas y topes de guía | UNI | — | 0 | 24 | — |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 9 | — |
| VESCOSBLAN50MM | VELCRO COSER SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 9 | — |

</details>

<details>
<summary>0008017 · Jaima · AR.10N00484</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 30 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 16 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 8,5 | 21,25 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 30 | — |
| REMATEBLAN23MM | REMATE:BLANCO:23 MM (BAJA) | Otros | METROS | — | 0 | 17 | — |

</details>

<details>
<summary>0014314 · H10 · —</summary>

RPS carece de filas de material en las tres fuentes.

</details>

<details>
<summary>0016149 · Pirámide cuadrada, 4 aguas · AR.11.00427</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN25 | ARANDELA CON CUELLO :LATON PULIDO :N25 | Arandelas | UNI | — | 0 | 35 | — |
| B8000NE05P250 | LONA B8000 2L 630:NEGRO 7999 RAL9005:250 AN | Lona | ML250 | — | 0 | 18,5 | 46,25 m² nominales |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 12 | — |
| MASCPAP122PV | MASCARA DE PAPEL:122 AN:PARA PVC(no usar) | Otros | ML122 | — | 0 | 3,8 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 35 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 20 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 16 | — |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 8,8 | — |
| VESCOSNEGR50MM | VELCRO COSER SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 8,8 | — |

</details>

<details>
<summary>0020915 · Aluminio con producción auxiliar · AR.11.02586</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CARALUJAIM5054CE | CARPA ALUMINIO L/BLANCO :JAIMA :500X500X400 :CERRADO | Otros | UNI | — | 0 | 1 | — |
| CINTAVERD60MM | CINTA POLIESTER :VERDE 9T 2R1C :60 MM | Cintas, hebillas y keder | METROS | — | 0 | 20 | — |
| CRESOLBLANTR | CREMALLERA NYLON 10 SOLDAR :BLANCO :EN TIRA | Otros | METROS | — | 0 | 4,2 | — |
| CURSORPLTA10MM2M | CURSOR :PLATEADO :10MM :2 MEDALLONES | Otros | UNI | — | 0 | 2 | — |
| PIQUACBLAN30MM | PIQUETE ACETAL:BLANCO:30 MM  (AC303) | Otros | UNI | — | 0 | 2 | — |

</details>

<details>
<summary>0021053 · Jaima Sahara · AR.11.02659</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ALPHANA04P220 | LONA ALPHA 1L 580: NARANJA RAL2004: 220 AN | Lona | ML220 | — | 0 | 14 | 30,8 m² nominales |
| CINTANARJ35MM | CINTA POLIESTER 3T :NARANJA 2009 :35 MM | Cintas, hebillas y keder | METROS | — | 0 | 6 | — |
| GANUÑAAC35MMCE | GANCHO 1 UÑA 8MM :ACERO :35 MM :CERRADO(A8)BAJA "Ñ | Ganchos | UNI | — | 0 | 6 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5024 | PIEZA CARPA :R5024 (CONO CUMBRE PAGODA 20) | Uniones y bases | UNI | — | 0 | 1 | — |
| TENCARAC35MMNM | TENSOR CARRACA:ACERO:35 MM:NORMAL | Otros | UNI | — | 0 | 6 | — |

</details>

<details>
<summary>0021730 · Jaima Sahara · AR.11.03019</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CINTABLAN35MM | CINTA POLIESTER :BLANCO 3T 2R2C :35 MM | Cintas, hebillas y keder | METROS | — | 0 | 5 | — |
| LAC630BL10P300 | LONA LAC630 2L 680:BLANCO 867 RAL9010:300 AN(PROV) | Lona | ML300 | — | 0 | 22 | 66 m² nominales |
| PCAPOTABLAN700C | PERFIL ALUMINIO CAPOTA :BLANCO :700CM | Otros | BARRA | — | 0 | 1 | — |
| PCAR5024 | PIEZA CARPA :R5024 (CONO CUMBRE PAGODA 20) | Uniones y bases | UNI | — | 0 | 1 | — |
| SOFIJASIMFROBL16 | SOPORTE FIJACION SIMPLE FRONTAL CAPOTA :BLANCO 9016 | Otros | UNI | — | 0 | 5 | — |
| TENCARAC35MMNM | TENSOR CARRACA:ACERO:35 MM:NORMAL | Otros | UNI | — | 0 | 5 | — |

</details>

<details>
<summary>0021800 · Jaima Sahara · AR.11N00392</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B8000RO02P250 | LONA B8000 2L 630:ROJO 3001 :250 AN | Lona | ML250 | — | 0 | 77,05 | 192,625 m² nominales |
| CINTANARJ50MM | CINTA POLIESTER :NARANJA 7,5T 2R1C :50 MM | Cintas, hebillas y keder | METROS | — | 0 | 21,6 | — |
| TENCARAC50MMNM | TENSOR CARRACA:ACERO:50 MM:NORMAL | Otros | UNI | — | 0 | 12 | — |

</details>

<details>
<summary>0033309 · Cenador Elit · AR.12.01512</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PESF9096MTOT500C | PERFIL ALUMINIO SFERIC 90X96 :MADERA TECA TEX :500CM | Otros | METROS | — | 0 | 35 | — |
| PIESFE90X96MTOT | PIE SFERIC 90X96  :MADERA TECA OSCURO TEXTURADO | Otros | UNI | — | 0 | 2 | — |
| SOPPS90X96MTOT | SOPORTE CAPITEL P PALOMA SFERIC90X96 :MADERA TECA | Otros | UNI | — | 0 | 2 | — |
| SOPSF90X96MTOT | SOPORTE SFERIC 90X96  :MADERA TECA OSCURO TEXTURAD | Otros | UNI | — | 0 | 6 | — |
| TAPSF90X96MTOT | TAPON ADAPTADOR SFERIC 90X96 :MADERA TECA OSC TEXT | Otros | UNI | — | 0 | 8 | — |
| TEPPS90X96MTOT | TERMINAL PECHO PALOMA SFERIC  90X96 :MADERA TECA OSCU | Otros | UNI | — | 0 | 6 | — |

</details>

<details>
<summary>0054836 · Pirámide cuadrada, 4 aguas · AR.13.04674</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 75 | — |
| CORONALT60 | Corona adaptada LT60 P-800 y Ø 80 X 2 (9128427) | Otros | UNI | — | 0 | 1 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 88 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 50 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 75 | — |
| OREARTS55//17 | MOTOR OREA RTS :55/ :17 (1181142) | Otros | UNI | — | 0 | 1 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 24 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5009 | PIEZA CARPA :R5009 (EMPALME CUMBRE CUADRADO 18) | Uniones y bases | UNI | — | 0 | 4 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 8 | 40 m nominales |
| RUEDAMOT801MEC | RUEDA MOTRIZ A P-801 MECANIZADA (9017508) | Otros | UNI | — | 0 | 1 | — |
| SOPORTEUNVHIPRO | SOPORTE UNIVERSAL HIPRO (9910000) | Otros | UNI | — | 0 | 1 | — |
| TELIS1RTS | SITUO 1 RTS - 1870405 (ANTES TELIS 1 RTS PURE) | Otros | UNI | — | 0 | 1 | — |
| TERMINCOFREBL16 | JGO TERMINALES COFRE ART :BLANCO 9016 | Otros | UNI | — | 0 | 1 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 24 | 144 m nominales |

</details>

<details>
<summary>0060295 · Aluminio con producción auxiliar · AR.14.00394</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CAPHNEGR300C300C | CARPA PLEGABLE ACERO :NEGRO :300 CM :300CM | Otros | UNI | — | 0 | 11 | — |
| FAS400AMARP100 | VINILO FASCAL 400 :AMARILLO 402 :100 AN | Otros | M² | — | 0 | 2,55 | — |
| LACPNEGR300C | LATERAL CARPA PLEGABLE POLIESTER :NEGRO :300 CM | Otros | UNI | — | 0 | 11 | — |
| TRANTERP50 | TRANSPORTADOR TERMO POLIESTER (TRANSPARENTE) :50AN | Otros | ML50 | — | 0 | 5 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | 0 | 7 | — |

</details>

<details>
<summary>0062036 · Aluminio con producción auxiliar · AR.14.01238</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| LACPNEGR300C | LATERAL CARPA PLEGABLE POLIESTER :NEGRO :300 CM | Otros | UNI | — | 0 | 1 | — |
| TECPPONEGRO300C | TECHO CARPA PLEGABLE POLIESTER :NEGRO :300CM | Otros | UNI | — | 0 | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | 0 | 2,5 | — |

</details>

<details>
<summary>0065654 · Pirámide cuadrada, 4 aguas · AR.14N00250</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 42 | — |
| CINPVCBLAN45MM | CINTA DE PVC (SOLDAR) 1,2 T :BLANCO :45-48 MM | Otros | METROS | — | 0 | 9 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 16 | 22,4 m² nominales |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 24,5 | 61,25 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 42 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 12 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 17 | 102 m nominales |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | 0 | 4,4 | — |

</details>

<details>
<summary>0068251 · Jaima · AR.14.04165</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | 0 | 50 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 4 | 5,6 m² nominales |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 3 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 50 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| STPLUSMA13P250 | LONA STARPLUS 1L 610 :MARFIL 1013 :250 AN (580) | Lona | ML250 | — | 0 | 28,18 | 70,45 m² nominales |
| VEBCOSNEGR50MM | VELCRO COSER BRAVO :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 8,8 | — |
| VESCOSNEGR50MM | VELCRO COSER SUAVE :NEGRO :50MM (R.25M) | Velcro | METROS | — | 0 | 8,8 | — |

</details>

<details>
<summary>0085871 · Carpa eólica · AR.15.05129</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANCCLPN25 | ARANDELA CON CUELLO :LATON PULIDO :N25 | Arandelas | UNI | — | 0 | 50 | — |
| CINTABLAN35MM | CINTA POLIESTER :BLANCO 3T 2R2C :35 MM | Cintas, hebillas y keder | METROS | — | 0 | 22 | — |
| MOSQBOHG50MM | MOSQUETON BOMBERO :HI. GALVANIZADO :50MM | Otros | UNI | — | 0 | 50 | — |
| OLLAOLPN00 | OLLAO :LATON PULIDO :N00 | Ollaos | UNI | — | 0 | 50 | — |
| PIQUETHC37MM6MM | PIQUETE SOLDADO :HI.CINCADO :37MM :6MM "PALCO" | Otros | UNI | — | 0 | 20 | — |
| STPLUSGR38P250 | LONA STARPLUS 1L 610 :GRIS 095 7038 (CLARO) :250 AN (580) | Lona | ML250 | — | 0 | 23 | 57,5 m² nominales |
| TT5GRCLP150 | LONA TT5 325 GR/M2 :GRIS CLARO :150 AN | Lona | ML150 | — | 0 | 43 | 64,5 m² nominales |

</details>

<details>
<summary>0087664 · Jaima · AR.15.06035</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 84 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 44 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 22 | — |
| LAC650BLANP300 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :300 AN | Lona | ML300 | — | 0 | 35 | 105 m² nominales |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 1,6 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 84 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAELO2 | PIEZA:ELO2:TENSOR ELASTICO A CLIC /140 | Cuerda y goma | UNI | — | 0 | 40 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 12 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5022 | PIEZA CARPA :R5022 (EMPALME CUMBRE PERFORADO 20) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5023 | PIEZA CARPA :R5023 | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5024 | PIEZA CARPA :R5024 (CONO CUMBRE PAGODA 20) | Uniones y bases | UNI | — | 0 | 1 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 4 | 20 m nominales |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | 0 | 40 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 12 | 72 m nominales |

</details>

<details>
<summary>0091576 · H10 · —</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PCAPA12 | PIEZA CARPA PERFIL (BARRA 5,88 m) :PA12 (3,876cm ancho) | Otros | BARRA | — | 0 | 1 | 5,88 m nominales |

</details>

<details>
<summary>0113236 · Cenador Elit · AR.17.03707</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRILI2102P120 | LONA ACRILICA MASACRIL 300 :GRIS 2102 :120 AN | Lona | ML120 | — | 0 | 8,3 | 9,96 m² nominales |
| ACRILI2596P120 | LONA ACRILICA MASACRIL 300 :SEDA 2596 :120 AN | Lona | ML120 | — | 0 | 27 | 32,4 m² nominales |
| ARANDELNN30 | ARANDELA :LATON NIQUELADO :N30 | Otros | UNI | — | 0 | 38 | — |
| ARANDELPN24 | ARANDELA :LATON PULIDO :N24 | Otros | UNI | — | 0 | 30 | — |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 15 | — |
| CARRCORT | CARRUCHA CORTINA  INOX CON  RUEDAS EXTERIOR (POLEA CORTINA INOX) | Otros | UNI | — | 0 | 30 | — |
| CRESOLBLANTR | CREMALLERA NYLON 10 SOLDAR :BLANCO :EN TIRA | Otros | METROS | — | 0 | 4,2 | — |
| CRISTATP140650 | CRISTAL UV :ALTA TRANSPARENCIA :140 AN :650MI | Cristal PVC | ML140 | — | 0 | 2 | 2,8 m² nominales |
| CURSORBLAN10MM2M | CURSOR :BLANCO :10MM :2 MEDALLONES | Otros | UNI | — | 0 | 2 | — |
| ELITCENGRUPILLA | ELIT CENADOR GRUPILLA FIJACION LONA  NATURAL | Otros | UNI | — | 50 | — | — |
| ELITCENPIRAMBL16 | KIT MONTAJE CENADOR PIRAMIDAL RECTANGULAR :BLANCO | Otros | UNI | — | 1 | 1 | — |
| ELITSOFRON8BL16 | SOPORTE FRONTAL ELIT 08 :BLANCO RAL9016(PROV | Otros | UNI | — | 4 | 4 | — |
| HEBIACNEGR20MM2P | HEBILLA ACETAL :NEGRO :20 MM :2 PIEZAS | Cintas, hebillas y keder | UNI | — | 0 | 2 | — |
| LAC640BL10P250 | LONA LAC640 2L 640GR :BLANCO RAL9010 :250 AN | Lona | ML250 | — | 0 | 9 | 22,5 m² nominales |
| OLLAOLNN14 | OLLAO :LATON NIQUELADO :N14 | Ollaos | UNI | — | 0 | 38 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 15 | — |
| OLLAOLPN24 | OLLAO :LATON PULIDO :N24 | Ollaos | UNI | — | 0 | 30 | — |
| PECO80BL16500C | PERFIL COLUMNA 80 X 40 ELIT :BLANCO 9016 :500CM | Otros | BARRA | — | 0 | 1 | — |
| PECO80BL16700C | PERFIL COLUMNA 80 X 40 ELIT :BLANCO 9016 :700 CM | Otros | BARRA | — | 0 | 1 | — |
| PECODOBL16500C | PERFIL COLUMNA DOBLE ELIT :BLANCO 9016 :500CM | Otros | BARRA | — | 0 | 2 | — |
| PEGUR8BL16500C | PERFIL ALUMINIO GUIA RANURADO 80 ELIT :BLANCO :500CM | Otros | BARRA | — | 15 | 2 | — |
| PIQUACBLAN30MM | PIQUETE ACETAL:BLANCO:30 MM  (AC303) | Otros | UNI | — | 0 | 18 | — |
| VEBCOSBLAN30MM | VELCRO COSER BRAVO :BLANCO :30MM (R.25M) | Velcro | METROS | — | 0 | 5 | — |
| VESCOSBLAN30MM | VELCRO COSER SUAVE :BLANCO :30MM (R.25M) | Velcro | METROS | — | 0 | 5 | — |

</details>

<details>
<summary>0127017 · Jaima · AR.18.02690</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 28 | — |
| CINPVCBLAN45MM | CINTA DE PVC (SOLDAR) 1,2 T :BLANCO :45-48 MM | Otros | METROS | — | 0 | 16 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 30 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 16 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | 0 | 22,5 | 56,25 m² nominales |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 28 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 12 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5022 | PIEZA CARPA :R5022 (EMPALME CUMBRE PERFORADO 20) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5023 | PIEZA CARPA :R5023 | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5024 | PIEZA CARPA :R5024 (CONO CUMBRE PAGODA 20) | Uniones y bases | UNI | — | 0 | 1 | — |
| RIELGAL30MM | RIEL GUIA GALVANIZADO 5M :30MM (SAHECO) | Riel | BARRA | — | 0 | 3 | 15 m nominales |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 6 | 36 m nominales |

</details>

<details>
<summary>0142129 · Pirámide cuadrada, 4 aguas · AR.19.02476</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ALPHAVE26P250 | LONA ALPHA 1L 580 g/m²:VERDE 6026 :250 AN (580) | Lona | ML250 | — | 0 | 15,1 | 37,75 m² nominales |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | 0 | 50 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | 0 | 43 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | 0 | 20 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | 0 | 50 | — |
| PCAC45 | PIEZA CARPA :C45 (DISCO FIJACION AL SUELO/18) | Uniones y bases | UNI | — | 0 | 6 | — |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | 0 | 8 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | 0 | 4 | — |
| PCAR5010 | PIEZA CARPA :R5010 (EMPALME CUMBRE NAT 18) | Uniones y bases | UNI | — | 0 | 2 | — |
| PCAR5013 | PIEZA CARPA :R5013 (EMPALME TECHO 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 1 | — |
| PCAR5014 | PIEZA CARPA :R5014 (EMPALME LATERAL 4 AGUAS 16) | Uniones y bases | UNI | — | 0 | 2 | — |
| TUBGA50MM0MM1,5 | TUBO 6M GALVANIZADO :50MM :0MM :1,5MM | Tubo galv. 50 | BARRA | — | 0 | 7 | 42 m nominales |

</details>

<details>
<summary>0146270 · Jaima · AR.19.04558</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CINTSGNEGL47MM | CINTA POL.CINTURON SEGURIDAD (LISO) :NEGRO :47 MM | Cintas, hebillas y keder | METROS | — | 0 | 16 | — |
| GAMAM2NEGRP250 | LONA GAMMA2 IGN.M2 620 :NEGRO :250 AN | Lona | ML250 | — | 0 | 61 | 152,5 m² nominales |
| GANCHOAC50MMCE | GANCHO:ACERO:50 MM:CERRADO | Ganchos | UNI | — | 0 | 6 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | 0 | 3,18 | — |
| TENCARAC50MMNM | TENSOR CARRACA:ACERO:50 MM:NORMAL | Otros | UNI | — | 0 | 6 | — |
| VFLTR280P122 | VINILO FLEXIBLE TRUCK AP280 :122 AN | Otros | ML122 | — | 0 | 4,8 | — |

</details>

<details>
<summary>0149315 · Aluminio con producción auxiliar · AR.19N00521</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5AZUL600C400C | CARPA PLEGABLE ALUMINIO 50MM T.PO :AZUL :600CM :400CM | Otros | UNI | — | 0 | 1 | — |
| VITEAD1BLIMP75 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :75 AN | Otros | ML75 | — | 0 | 0,5 | — |

</details>

<details>
<summary>0149331 · Aluminio con producción auxiliar · AR.19N00516</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4ROJO300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :ROJO :300CM :300CM | Otros | UNI | — | 0 | 4 | — |
| VITEAD1BLIMP75 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :75 AN | Otros | ML75 | — | 0 | 0,6 | — |

</details>

<details>
<summary>0152648 · Pirámide cuadrada, 4 aguas · AR.20.00843</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRDOC170P120 | LONA ACRILICO DOCRIL:170:120 AN | Lona | ML120 | — | — | 24 | 28,8 m² nominales |
| ACRILI2296P120 | LONA ACRILICA MASACRIL 300 :AVENA 2296 :120 AN | Lona | ML120 | — | — | 31,51 | 37,812 m² nominales |
| ACRILI2925P120 | LONA ACRILICA MASACRIL 300 :KANSAS 2925 :120 AN | Lona | ML120 | — | — | 14,4 | 17,28 m² nominales |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | — | 44 | — |
| EXT_LACAR | EXT_LACADO DE METALES (HIERRO, ALUMINIO, ETC) | Otros | UNI | — | — | 21 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 40 | — |
| GOMAELNEGR8MM | GOMA ELASTICA :NEGRO :8MM | Cuerda y goma | METROS | — | — | 18 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 44 | — |
| REMATEGRAN25MM | REMATE :GRANATE :25MM | Otros | METROS | — | — | 18 | — |
| RESTOACRILICO | RESTO ACRILICO | Lona | ML120 | — | — | 8,45 | 10,14 m² nominales |
| VARILLAVAINARBLA | VARILLA VAINA RIGIDA 5,5 BLANCA Ø 5,5-5,8MM (r.250m) | Otros | METROS | — | — | 33,7 | — |

</details>

<details>
<summary>0157056 · Pirámide cuadrada, 4 aguas · AR.20.04121</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACRILI2830P120 | LONA ACRILICA MASACRIL 300 :MELOCOTON 2830 :120 AN | Lona | ML120 | — | — | 19,74 | 23,688 m² nominales |
| ARANDELPN30 | ARANDELA :LATON PULIDO :N30 | Otros | UNI | — | — | 44 | — |
| CINPVCNEGR45MM | CINTA DE PVC (SOLDAR) 1,2 T :NEGRO :45-48 MM | Otros | METROS | — | — | 14 | — |
| GANCHOACIN65MMCO | GANCHO:ACERO INOX:65 MM:CORAZON | Ganchos | UNI | — | — | 30 | — |
| GOMAELBLAN7MM | GOMA ELASTICA :BLANCO :7MM | Cuerda y goma | METROS | — | — | 16 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 44 | — |

</details>

<details>
<summary>0162064 · Plegable con producción TGM · AR.20.06976</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5AZUL300C600C | CARPA PLEGABLE ALUMINIO 50MM T.PO :AZUL :300CM :600CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 4 | — |

</details>

<details>
<summary>0162160 · Plegable con producción TGM · AR.20.07001</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5NARJ300C450C | CARPA PLEGABLE ALUMINIO 50MM T.PO :NARANJA :300CM :450CM | Otros | UNI | — | — | 1 | — |

</details>

<details>
<summary>0163394 · Plegable con producción TGM · AR.21.00403</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4VERD300C600C | CARPA PLEGABLE ALUMINIO 40MM T.PO :VERDE :300CM :600CM | Otros | UNI | — | — | 10 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 3 | — |

</details>

<details>
<summary>0164158 · Plegable con producción TGM · AR.21.00806</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C450C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :450CM | Otros | UNI | — | — | 2 | — |

</details>

<details>
<summary>0164159 · Plegable con producción TGM · AR.21.00806</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C600C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :600CM | Otros | UNI | — | — | 1 | — |

</details>

<details>
<summary>0164864 · Jaima · AR.21.01160</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CARALUJAIM0505CE | CARPA ALUMINIO L/BLANCO :JAIMA :500X500X300 :CERRADO | Otros | UNI | — | — | 2 | — |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 13,2 | — |

</details>

<details>
<summary>0170550 · Plegable con producción TGM · AR.21.04439</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |

</details>

<details>
<summary>0171784 · Plegable con producción TGM · AR.21.05122</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5BLAN800C400C | CARPA PLEGABLE ALUMINIO 50MM T.PO :BLANCO :800CM :400CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 3,9 | — |

</details>

<details>
<summary>0172474 · Plegable con producción TGM · AR.21.05561</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5NARJ800C400C | CARPA PLEGABLE ALUMINIO 50MM T.PO :NARANJA :800CM :400CM | Otros | UNI | — | — | 1 | — |
| V3651CBRILP137 | VINILO ORACAL 3651 BLANCO C/TRASERA GRIS :BRILLO :137 AN (NO PEDIR) | Otros | ML137 | — | — | 1 | — |

</details>

<details>
<summary>0174383 · Plegable con producción TGM · AR.21.06685</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4VERD300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :VERDE :300CM :300CM | Otros | UNI | — | — | 2 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,4 | — |

</details>

<details>
<summary>0174874 · Plegable con producción TGM · AR.21.06945</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5BLAN600C300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :BLANCO :600CM :300CM | Otros | UNI | — | — | 1 | — |
| VTEXTENEGRP50 | VINILO - TEXTIL TERMO ADHESIVO CORTE :NEGRO :50 AN | Otros | ML50 | — | — | 2,2 | — |

</details>

<details>
<summary>0175092 · Plegable con producción TGM · AR.21.07050</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4VERD300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :VERDE :300CM :300CM | Otros | UNI | — | — | 1 | — |

</details>

<details>
<summary>0176077 · Plegable con producción TGM · AR.22.00015</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5AZUL400C400C | CARPA PLEGABLE ALUMINIO 50MM T.PO :AZUL :400 CM :400 CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,7 | — |

</details>

<details>
<summary>0177357 · Plegable con producción TGM · AR.22.00675</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4NEGR300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :NEGRO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1 | — |

</details>

<details>
<summary>0177358 · Plegable con producción TGM · AR.22.00675</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4AZUL300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :AZUL :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1 | — |

</details>

<details>
<summary>0177410 · Plegable con producción TGM · AR.22.00665</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4NEGR300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :NEGRO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,4 | — |

</details>

<details>
<summary>0178453 · Plegable con producción TGM · AR.22.01240</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,5 | — |

</details>

<details>
<summary>0179002 · Plegable con producción TGM · AR.22.01499</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ESCAPH600C300C | ESTRUCTURA CARPA PLEGABLE :600 CM:300CM | Otros | UNI | — | — | 1 | — |
| TECPPONEGRO600C | TECHO CARPA PLEGABLE POLIESTER:NEGRO:600 CM x 400 CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 3 | — |

</details>

<details>
<summary>0179011 · Plegable con producción TGM · AR.22.01517</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2 | — |

</details>

<details>
<summary>0179181 · Plegable con producción TGM · AR.22.01603</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4NEGR300C450C | CARPA PLEGABLE ALUMINIO 40MM T.PO :NEGRO :300CM :450CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2 | — |

</details>

<details>
<summary>0179892 · Plegable con producción TGM · AR.22.01993</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4NEGR300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :NEGRO :300CM :300CM | Otros | UNI | — | — | 2 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 3,5 | — |

</details>

<details>
<summary>0181029 · Plegable con producción TGM · AR.22.02654</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2,8 | — |

</details>

<details>
<summary>0181335 · Plegable con producción TGM · AR.22.02319</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5BLAN300C300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 4 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 22 | — |

</details>

<details>
<summary>0181398 · Plegable con producción TGM · AR.22.02834</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5AZUL450c300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :AZUL :450CM :300CM | Otros | UNI | — | — | 10 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 12,4 | — |
| VITEAD1BLIMP75 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :75 AN | Otros | ML75 | — | — | 2,9 | — |

</details>

<details>
<summary>0182029 · Plegable con producción TGM · SA.22.00703</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5BLAN450c300C | CARPA PLEGABLE ALUMINIO 50MM T.PO:BLANCO :450 CM:300CM | Otros | UNI | — | — | 1 | — |
| CPA5BLAN600C300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :BLANCO :600CM :300CM | Otros | UNI | — | — | 1 | — |
| VTEXTENEGRP50 | VINILO - TEXTIL TERMO ADHESIVO CORTE :NEGRO :50 AN | Otros | ML50 | — | — | 8,8 | — |

</details>

<details>
<summary>0184885 · Plegable con producción TGM · AR.22.04901</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4NEGR300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :NEGRO :300CM :300CM | Otros | UNI | — | — | 3 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 4,3 | — |

</details>

<details>
<summary>0186687 · Jaima · AR.22.05891</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PCAR5007 | PIEZA CARPA :R5007 (MANGUITO D=50/100) | Uniones y bases | UNI | — | — | 12 | — |
| PCAR5008 | PIEZA CARPA :R5008 (EMPALME PERIMETRO CUADRADO 16) | Uniones y bases | UNI | — | — | 4 | — |
| PCAR5022 | PIEZA CARPA :R5022 (EMPALME CUMBRE PERFORADO 20) | Uniones y bases | UNI | — | — | 2 | — |
| PCAR5023 | PIEZA CARPA :R5023 | Uniones y bases | UNI | — | — | 1 | — |

</details>

<details>
<summary>0187494 · Plegable con producción TGM · AR.22.06389</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4AZUL300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :AZUL :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,6 | — |

</details>

<details>
<summary>0187496 · Plegable con producción TGM · AR.22.06389</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA2AZUL200C200C | CARPA PLEGABLE ALUMINIO 29MM T.PO :AZUL :200CM :200CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,6 | — |

</details>

<details>
<summary>0189363 · Plegable con producción TGM · AR.23.00876</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5BLAN300C300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2,2 | — |

</details>

<details>
<summary>0190270 · Plegable con producción TGM · AR.23.01380</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CINEMBTRAN | CINTA EMBALAR  :TRANSPARENTE | Otros | UNI | — | — | 2 | — |
| CPA5BLAN200C200C | CARPA PLEGABLE ALUMINIO 50MM:BLANCO :200 CM:200 CM | Otros | UNI | — | — | 15 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 4,7 | — |

</details>

<details>
<summary>0190271 · Plegable con producción TGM · AR.23.01380</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5BLAN300C300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 12 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 7,7 | — |

</details>

<details>
<summary>0190272 · Aluminio con producción auxiliar · AR.23.01380</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CARALUAL10105AB | CARPA ALUMINIO L/BLANCO:AL10:1000X500X300:ABIERTO | Otros | UNI | — | — | 1 | — |
| VFLTR280P122 | VINILO FLEXIBLE TRUCK AP280 :122 AN | Otros | ML122 | — | — | 2 | — |

</details>

<details>
<summary>0190273 · Aluminio con producción auxiliar · AR.23.01380</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CARALUAL8105AB | CARPA ALUMINIO L/BLANCO:AL8:1000X500X300:ABIERTO | Otros | UNI | — | — | 1 | — |
| VFLTR280P122 | VINILO FLEXIBLE TRUCK AP280 :122 AN | Otros | ML122 | — | — | 2 | — |

</details>

<details>
<summary>0190819 · Plegable con producción TGM · AR.23.01676</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4AZUL300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :AZUL :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,9 | — |

</details>

<details>
<summary>0190916 · Plegable con producción TGM · AR.23.01709</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 3 | — |

</details>

<details>
<summary>0191170 · Plegable con producción TGM · AR.23.01824</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1 | — |

</details>

<details>
<summary>0191512 · Plegable con producción TGM · AR.23.02041</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2 | — |

</details>

<details>
<summary>0192323 · Plegable con producción TGM · AR.23.02523</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5AZUL450c300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :AZUL :450CM :300CM | Otros | UNI | — | — | 4 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 13,2 | — |

</details>

<details>
<summary>0192677 · Plegable con producción TGM · AR.23.02751</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5AZUL300C300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :AZUL: 300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,3 | — |

</details>

<details>
<summary>0192733 · Plegable con producción TGM · AR.23.02776</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4NEGR300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :NEGRO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2,5 | — |

</details>

<details>
<summary>0193204 · Plegable con producción TGM · AR.23.03050</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ESCAPH300C300C | ESTRUCTURA CARPA PLEGABLE 40MM :300 CM:300CM | Otros | UNI | — | — | 1 | — |
| TECHOCARPABLAN300C300C | TECHO CARPA PLEGABLE POLIESTER:BLANCO :300 CM:300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,6 | — |

</details>

<details>
<summary>0193326 · Pirámide cuadrada, 4 aguas · AR.23.03071</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANIACIN | ANILLA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 24 | — |
| ARANCCLPN30 | ARANDELA CON CUELLO :LATON PULIDO :N30 | Arandelas | UNI | — | — | 70 | — |
| CINTASBLAN25MM | CINTA POLIESTER CON SURCOS :BLANCO 1,2T :25 MM | Cintas, hebillas y keder | METROS | — | — | 22 | — |
| CRESOLBLANTR | CREMALLERA NYLON 10 SOLDAR :BLANCO :EN TIRA | Otros | METROS | — | — | 4,5 | — |
| CRISTIATP137650 | CRISTAL UV IGN M2 :ALTA TRANSPARENCIA :137 AN :650MI | Cristal PVC | ML137 | — | — | 1,8 | 2,466 m² nominales |
| CURSORBLAN10MM2M | CURSOR :BLANCO :10MM :2 MEDALLONES | Otros | UNI | — | — | 2 | — |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | Cuerda y goma | METROS | — | — | 20 | — |
| HEBIACBLAN25MM2P | HEBILLA ACETAL :BLANCO :25 MM :2 PIEZAS | Cintas, hebillas y keder | UNI | — | — | 2 | — |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | Cintas, hebillas y keder | UNI | — | — | 40 | — |
| LAC650BLANP250 | LONA LAC650 IGN.M2 680 :BLANCO RAL9010 867 :250 AN | Lona | ML250 | — | — | 29,5 | 73,75 m² nominales |
| MASCPAP120PV | MASCARA DE PAPEL :120 AN :PARA PVC | Otros | M² | — | — | 2,4 | — |
| OLLAOLPN14 | OLLAO :LATON PULIDO :N14 | Ollaos | UNI | — | — | 70 | — |
| PLEACIN | PLETINA PUENTE ABATIBLE :ACERO INOX | Otros | UNI | — | — | 24 | — |
| RUEDARIEL30MMDO | RUEDA RIEL DE:30 MM:DOBLE SAHECO SF-75 | Ruedas y topes de guía | UNI | — | — | 25 | — |
| TOFRESAHECO | TOPE Y FRENO SAHECO PARA RIEL GUIA DE 30 | Ruedas y topes de guía | UNI | — | — | 8 | — |
| VEBCOSBLAN50MM | VELCRO COSER BRAVO :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 9 | — |
| VESSOLBLAN50MM | VELCRO SOLDAR SUAVE :BLANCO :50MM (R.25M) | Velcro | METROS | — | — | 9 | — |
| VFLTR280P122 | VINILO FLEXIBLE TRUCK AP280 :122 AN | Otros | ML122 | — | — | 0,7 | — |

</details>

<details>
<summary>0193706 · Plegable con producción TGM · AR.23.03349</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5NEGRO400C400CM | CARPA PLEGABLE ALUMINIO 50MM:NEGRO:400 CM:400CM | Otros | UNI | — | — | 3 | — |
| VITEAD1BLIMP75 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :75 AN | Otros | ML75 | — | — | 9,5 | — |

</details>

<details>
<summary>0193711 · Plegable con producción TGM · AR.23.03030</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 2 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 5 | — |

</details>

<details>
<summary>0193915 · Plegable con producción TGM · AR.23.03433</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ESCAPH300C300C | ESTRUCTURA CARPA PLEGABLE 40MM :300 CM:300CM | Otros | UNI | — | — | 1 | — |
| TECHOCARPABLAN300C300C | TECHO CARPA PLEGABLE POLIESTER:BLANCO :300 CM:300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP75 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :75 AN | Otros | ML75 | — | — | 0,7 | — |

</details>

<details>
<summary>0195166 · Plegable con producción TGM · AR.23.04229</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA2AZUL200C200C | CARPA PLEGABLE ALUMINIO 29MM T.PO :AZUL :200CM :200CM | Otros | UNI | — | — | 1 | — |

</details>

<details>
<summary>0195168 · Plegable con producción TGM · AR.23.04238</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4AZUL300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :AZUL :300CM :300CM | Otros | UNI | — | — | 2 | — |

</details>

<details>
<summary>0195170 · Plegable con producción TGM · AR.23.04238</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA2AZUL200C200C | CARPA PLEGABLE ALUMINIO 29MM T.PO :AZUL :200CM :200CM | Otros | UNI | — | — | 2 | — |

</details>

<details>
<summary>0195517 · Plegable con producción TGM · AR.23.04420</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5NEGRO400C400CM | CARPA PLEGABLE ALUMINIO 50MM:NEGRO:400 CM:400CM | Otros | UNI | — | — | 3 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 4 | — |

</details>

<details>
<summary>0198038 · Plegable con producción TGM · AR.23.05966</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5NEGRO800C400C | CARPA PLEGABLE ALUMINIO 50MM:NEGRO:800 CM:400C | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2,2 | — |

</details>

<details>
<summary>0198724 · Plegable con producción TGM · AR.23.06344</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C600C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :600CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2 | — |

</details>

<details>
<summary>0198767 · Plegable con producción TGM · AR.23.06411</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,4 | — |

</details>

<details>
<summary>0200870 · Plegable con producción TGM · AR.24.00454</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4VERD300C600C | CARPA PLEGABLE ALUMINIO 40MM T.PO :VERDE :300CM :600CM | Otros | UNI | — | — | 2 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,8 | — |

</details>

<details>
<summary>0201162 · Plegable con producción TGM · AR.24.00622</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 5 | — |

</details>

<details>
<summary>0203691 · Plegable con producción TGM · AR.24.02038</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5BLAN600C400C | CARPA PLEGABLE ALUMINIO 50MM T.PO :BLANCO :600CM :400CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP75 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :75 AN | Otros | ML75 | — | — | 1,6 | — |

</details>

<details>
<summary>0203782 · Plegable con producción TGM · AR.24.02106</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5ROJO600C300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :ROJO :600CM :300CM | Otros | UNI | — | — | 1 | — |

</details>

<details>
<summary>0204349 · Plegable con producción TGM · AR.24.02434</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP75 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :75 AN | Otros | ML75 | — | — | 1 | — |

</details>

<details>
<summary>0205580 · Plegable con producción TGM · AR.24.03149</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5NEGRO400C400CM | CARPA PLEGABLE ALUMINIO 50MM:NEGRO:400 CM:400CM | Otros | UNI | — | — | 4 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 13,5 | — |

</details>

<details>
<summary>0206205 · Plegable con producción TGM · AR.24.03548</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C600C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :600CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 6 | — |

</details>

<details>
<summary>0206236 · Plegable con producción TGM · AR.24.03484</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,3 | — |

</details>

<details>
<summary>0208138 · Plegable con producción TGM · AR.24.04653</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4AZUL300C600C | CARPA PLEGABLE ALUMINIO 40MM T.PO:AZUL:300 CM:600 CM | Otros | UNI | — | — | 6 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2,75 | — |
| VITEAD1BLIMP75 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :75 AN | Otros | ML75 | — | — | 1,1 | — |

</details>

<details>
<summary>0208839 · Plegable con producción TGM · AR.24.05094</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,9 | — |

</details>

<details>
<summary>0209652 · Plegable con producción TGM · AR.24.05628</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5BLAN800C400C | CARPA PLEGABLE ALUMINIO 50MM T.PO :BLANCO :800CM :400CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,3 | — |

</details>

<details>
<summary>0210196 · Plegable con producción TGM · AR.24.05901</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA2AZUL200C200C | CARPA PLEGABLE ALUMINIO 29MM T.PO :AZUL :200CM :200CM | Otros | UNI | — | — | 2 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,5 | — |

</details>

<details>
<summary>0212648 · Plegable con producción TGM · AR.25.00164</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2,8 | — |

</details>

<details>
<summary>0213305 · Plegable con producción TGM · AR.25.00498</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4VERD300C600C | CARPA PLEGABLE ALUMINIO 40MM T.PO :VERDE :300CM :600CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP75 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :75 AN | Otros | ML75 | — | — | 0,6 | — |

</details>

<details>
<summary>0213622 · Plegable con producción TGM · AR.25.00675</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 2 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,5 | — |

</details>

<details>
<summary>0213794 · Plegable con producción TGM · AR.25.00722</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C600C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :600CM | Otros | UNI | — | — | 1 | — |

</details>

<details>
<summary>0215617 · Plegable con producción TGM · AR.25.01723</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5BLAN600C300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :BLANCO :600CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 3,5 | — |

</details>

<details>
<summary>0216603 · Plegable con producción TGM · AR.25.02300</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C450C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :450CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2 | — |

</details>

<details>
<summary>0216785 · Plegable con producción TGM · AR.25.02381</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5AZUL300C300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :AZUL: 300CM :300CM | Otros | UNI | — | — | 2 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,5 | — |

</details>

<details>
<summary>0216786 · Plegable con producción TGM · AR.25.02381</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5AZUL450c300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :AZUL :450CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1 | — |
| VITEAD1BLIMP75 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :75 AN | Otros | ML75 | — | — | 1,7 | — |

</details>

<details>
<summary>0216846 · Plegable con producción TGM · AR.25.02425</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5BLAN300C300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,9 | — |

</details>

<details>
<summary>0217740 · Plegable con producción TGM · AR.25.02913</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 2 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,1 | — |

</details>

<details>
<summary>0223447 · Plegable con producción TGM · AR.25.06141</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5AZUL600C400C | CARPA PLEGABLE ALUMINIO 50MM T.PO :AZUL :600CM :400CM | Otros | UNI | — | — | 2 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,5 | — |

</details>

<details>
<summary>0224508 · Aluminio con producción auxiliar · SA.26.00087</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TECHOCARPABLAN600C300C | TECHO CARPA PLEGABLE POLIESTER:BLANCO :600 CM:300CM | Otros | UNI | — | — | 2 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 4,3 | — |

</details>

<details>
<summary>0226523 · Plegable con producción TGM · AR.26.01276</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2 | — |

</details>

<details>
<summary>0226876 · Plegable con producción TGM · SA.26.00325</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4AZUL300C600C | CARPA PLEGABLE ALUMINIO 40MM T.PO:AZUL:300 CM:600 CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,7 | — |

</details>

<details>
<summary>0227055 · Plegable con producción TGM · AR.26.01572</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5BLAN300C300C | CARPA PLEGABLE ALUMINIO 50MM T.PO :BLANCO :300CM :300CM | Otros | UNI | — | — | 2 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,2 | — |

</details>

<details>
<summary>0227056 · Plegable con producción TGM · AR.26.01572</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA5BLAN450c300C | CARPA PLEGABLE ALUMINIO 50MM T.PO:BLANCO :450 CM:300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,6 | — |

</details>

<details>
<summary>0228165 · Plegable con producción TGM · AR.26.02197</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4NEGR300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :NEGRO :300CM :300CM | Otros | UNI | — | — | 1 | — |

</details>

<details>
<summary>0228400 · Plegable con producción TGM · AR.26.02311</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4AZUL300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :AZUL :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 3,5 | — |

</details>

<details>
<summary>0228631 · Plegable con producción TGM · AR.26.02462</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA2AZUL200C200C | CARPA PLEGABLE ALUMINIO 29MM T.PO :AZUL :200CM :200CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 0,9 | — |

</details>

<details>
<summary>0228807 · Plegable con producción TGM · SA.26.00538</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4NEGR300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :NEGRO :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,5 | — |

</details>

<details>
<summary>0229622 · Plegable con producción TGM · AR.26.03024</summary>

RPS carece de filas de material en las tres fuentes.

</details>

<details>
<summary>0230258 · Plegable con producción TGM · AR.26.03390</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA2AZUL200C200C | CARPA PLEGABLE ALUMINIO 29MM T.PO :AZUL :200CM :200CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,5 | — |

</details>

<details>
<summary>0231575 · Plegable con producción TGM · AR.26.04170</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4AZUL300C600C | CARPA PLEGABLE ALUMINIO 40MM T.PO:AZUL:300 CM:600 CM | Otros | UNI | — | — | 3 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 2,4 | — |

</details>

<details>
<summary>0231849 · Plegable con producción TGM · AR.26.04314</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4BLAN300C600C | CARPA PLEGABLE ALUMINIO 40MM T.PO :BLANCO :300CM :600CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 3 | — |

</details>

<details>
<summary>0233649 · Aluminio con producción auxiliar · AR.26.04172</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ANCLMTAM16170 | ANCLAJE MACHO EXPANSION MTA:M-16:170 MM | Otros | UNI | — | — | 300 | — |
| BROSDSPDU16MM22 | BROCA SDS-PLUS :METAL DURO (TE-CX) :16 MM :220MM | Otros | UNI | — | — | 4 | — |
| CARALUAL164670CE | CARPA ALUMINIO L/BLANCO:AL16:4670MM:CERRADO (5,50M ALTURA PILAR) | Otros | UNI | — | — | 1 | — |
| CARALUAL172960CE | CARPA ALUMINIO L/BLANCO:AL17:2960MM:CERRADO (5,50M ALTURA PILAR) | Otros | UNI | — | — | 1 | — |

</details>

<details>
<summary>0233756 · Plegable con producción TGM · AR.26.05408</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA2AZUL200C200C | CARPA PLEGABLE ALUMINIO 29MM T.PO :AZUL :200CM :200CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,2 | — |

</details>

<details>
<summary>0233757 · Plegable con producción TGM · AR.26.05408</summary>

| Código | Descripción | Familia | Unidad | Previsto | Tarea | Imputado | Equivalencia imputada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CPA4AZUL300C300C | CARPA PLEGABLE ALUMINIO 40MM T.PO :AZUL :300CM :300CM | Otros | UNI | — | — | 1 | — |
| VITEAD1BLIMP150 | VINILO TERMO ADHESIVO 70 MICRAS :BLANCO I.D :150 AN | Otros | ML150 | — | — | 1,2 | — |

</details>

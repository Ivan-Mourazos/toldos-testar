# Lona cubre piscinas · pedidos, reservas y consumo de taller

Extracción de RPS del 21/12/2026. **670 pedidos y
571 OF de cobertor PVC identificados** entre el 23/09/2003 y el
15/12/2026. La base más sólida son los **650 pedidos y
563 OF** codificados como `PISCINARECOVER` o
`PISCINARECORD`. Se suman 20 pedidos y 8 OF
recuperados por texto técnico, incluidos precedentes genéricos con geometría o
faldón especial. Se leyeron **53 hojas** de 2023–2026, 50
de la población PVC, con prioridad para 2026 y una segunda muestra por goma
blanca. Están las 19 referencias de arranque. El cruce de una pieza con una OF
abarca 48 pedidos, 47 con movimiento de material.

## Alcance y cruce en RPS

1. Se buscaron todas las fechas disponibles en la compañía configurada en
   RPS. El catálogo y las descripciones, comentarios de venta, notas de OF y
   los 19 pedidos semilla dieron 811 OF y
   2253 líneas como pistas de texto. Se revisó
   también la descripción técnica de la oferta enlazada a la línea.
2. Se buscaron rollos NS86, Cover, Recover, Pool y B7124, piquetes, pasadores
   y otros artículos con indicios de piscina. Se revisaron las tres fuentes
   de materiales; una coincidencia por componente sola se conserva como
   pista. Recover aparece también en lonas que no son cobertores.
3. La unión con la OF usa compañía e identificador de OF en la línea de
   pedido. Se ignoró el identificador de relleno `001-0999999`. Se
   deduplicaron las ventas por identificador de línea. El código de pedido
   conserva su serie original. Cada pedido mixto se cuenta una vez según su
   línea principal; cada OF se cuenta una vez según su propia evidencia.
4. Se leyeron en origen los PDF de `\\192.168.0.128\RPS\VENTAS\PEDIDOS\<año>`
   y se transcribieron los campos técnicos de la hoja y adjuntos pertinentes.
   El inventario incluye 66 PDF
   localizados. Hay expedientes con oferta, anexos, formularios de otras
   piezas o justificantes mezclados. `AR.26.06005` tiene la ficha de piscina
   en la página 3. La muestra por goma buscó casos con el artículo imputado
  para comprobar si el formulario confirma su función. También se buscaron
  los PDF de siete candidatos de la serie BE de 2026 con descripción
  genérica. No aparecieron en la carpeta de pedidos de ese año.

En 2026 aparecen **30 pedidos de cobertor PVC** (24 AR, 5 BE, 1 SA)
y 30
OF vinculadas a sus líneas de producto. También hay 46
pedidos clasificados como intervención. La cifra de más de 40 no queda
verificada para cobertores nuevos en ese año. Las pistas de texto genérico,
los pedidos sin enlace con OF y los trabajos codificados como reparación
limitan la cobertura. La categoría de pistas pendientes conserva casos
que requerirían abrir sus expedientes.

| Clasificación | Pedidos | Pedidos con OF | OF | OF con previsto | OF con imputación | OF con material de tarea |
| --- | --- | --- | --- | --- | --- | --- |
| PVC codificado | 650 | 560 | 563 | 51 | 546 | 299 |
| PVC por texto o escaneo | 20 | 8 | 8 | 0 | 8 | 6 |
| Intervención | 751 | 519 | 524 | 0 | 254 | 136 |
| Variante de cobertor | 86 | 51 | 53 | 0 | 51 | 35 |
| Solo piezas o instalación | 184 | 42 | 42 | 0 | 39 | 19 |
| Pista sin confirmar | 385 | 265 | 348 | 7 | 317 | 145 |

### Pedidos de PVC por año comercial

| Año | Por código de cobertor | Por texto o escaneo | Total |
| --- | --- | --- | --- |
| 2003 | 0 | 2 | 2 |
| 2004 | 0 | 1 | 1 |
| 2005 | 0 | 2 | 2 |
| 2006 | 0 | 2 | 2 |
| 2007 | 0 | 3 | 3 |
| 2008 | 45 | 1 | 46 |
| 2009 | 36 | 1 | 37 |
| 2010 | 44 | 0 | 44 |
| 2011 | 31 | 1 | 32 |
| 2012 | 25 | 0 | 25 |
| 2013 | 24 | 0 | 24 |
| 2014 | 16 | 1 | 17 |
| 2015 | 18 | 1 | 19 |
| 2016 | 25 | 0 | 25 |
| 2017 | 25 | 1 | 26 |
| 2018 | 20 | 2 | 22 |
| 2019 | 27 | 0 | 27 |
| 2020 | 53 | 1 | 54 |
| 2021 | 57 | 0 | 57 |
| 2022 | 59 | 0 | 59 |
| 2023 | 37 | 0 | 37 |
| 2024 | 42 | 0 | 42 |
| 2025 | 36 | 1 | 37 |
| 2026 | 30 | 0 | 30 |

## Materiales y procedencia

- **Previsto** se lee en `_MaterialesPrevistosOF`. Las 51
  OF PVC comparables con imputación tienen alguna diferencia al cotejar la
  cesta completa por artículo. Las fechas de las filas previstas conservadas
  van del 09/11/2021 al 22/06/2023. En el cruce individual
  de escaneos recientes, 0 de 48 tienen filas en esa
  tabla. Un vector vacío indica falta de filas en la extracción.
- **Tarea** se lee en `CPRMOMaterial` por `CPRMOTask`. Se guardan cantidad
  de tarea y su campo de cantidad imputada. Puede reflejar otra fase de la
  planificación y se conserva como fuente independiente.
- **Imputación** se lee en `CPRImputationMaterialMO`, con fecha de
  movimiento, cantidad con signo, unidades y marca de rechazo. El contraste
  suma movimientos por OF y artículo. El detalle conserva las filas y sus
  unidades de almacén. `ML250`, `ML300` y `ML35` son metros lineales
  del ancho del artículo correspondiente. Los metros de anchos diferentes se
  conservan en su unidad original.
- El expediente por pedido/OF está en [`estudio.json`](../../tmp/piscinas-casos/estudio.json). Incluye enlace,
  fechas, nombre de cliente, descripción y comentarios técnicos de pedido y
  oferta, usuarios de alta/modificación, dimensiones que el texto permite
  extraer, material, amarre indicado y las tres listas completas de artículos.
  Los usuarios de alta/modificación son metadatos de RPS. La firma de
  revisión se transcribe solo cuando se lee en la hoja. Las dimensiones
  automáticas se conservan con el fragmento original. Pueden corresponder a
  una cota parcial y se contrastan con el formulario antes de calcular.

| Artículo | Descripción RPS | Unidad | OF con previsto | OF con tarea | OF con imputación |
| --- | --- | --- | --- | --- | --- |
| NS86PAZ/NEP250 | LONA PISCINA NS86 1L 630 g/m² :AZUL/NEGRO :250 AN | ML250 | 0 | 0 | 56 |
| NS86B1NEGRP250 | LONA  NS86 2L 630 g/m² IGNIFUGA B1 T2:NEGRO:250 AN | ML250 | 0 | 0 | 1 |
| COVEVECRP300 | LONA PISCINA BICOLOR 2 L 650g/m² :VERDE/CREMA :300 AN | ML300 | 0 | 0 | 1 |
| COVERVECRP250 | LONA COVER 1 L 650 GR :VERDE/CREMA :250 AN | ML250 | 0 | 1 | 4 |
| COVERVECRP300 | LONA COVER 1 L 650 GR:VERDE/CREMA:300 AN | ML300 | 0 | 0 | 1 |
| RECOVEAZCLP220 | LONA RECOVER 1L 620 :AZUL CLARO :220 AN | ML220 | 9 | 9 | 43 |
| RECOVEAZCLP250 | LONA RECOVER 1L 620 :AZUL CLARO :250 AN | ML250 | 31 | 53 | 326 |
| RECOVEAZCLP300 | LONA RECOVER 1 L 620 :AZUL CLARO:300 AN | ML300 | 0 | 0 | 51 |
| POOLAZ/NEP250 | LONA POOL (piscina) 1C 550-580G :AZUL/NEGRO :250 AN | ML250 | 5 | 5 | 13 |
| POOLAZ/NEP300 | LONA POOL (piscina) 1C 550-580G :AZUL/NEGRO :300 AN | ML300 | 4 | 4 | 23 |
| PIQUETACIN25MM4, | PIQUETE SOLDADO :INOX :25MM :4,5MM (PISCINA) | UNI | 0 | 22 | 334 |
| PASABLSNEGR25MM | PASADOR BLS NYLON :NEGRO :25 MM (PARA PISCINAS) | UNI | 0 | 22 | 235 |
| HEBIPRHC25MM | HEBILLA DE PRESION:HIERRO CINCADO:25 MM | UNI | 26 | 48 | 383 |
| HEBIPRAIA425MM | HEBILLA DE PRESION  :ACERO INOX A4 :25 MM | UNI | 3 | 3 | 30 |
| CINTASNEGR25MM | CINTA POLIESTER CON SURCOS :NEGRO 1,2T :25 MM | METROS | 0 | 22 | 416 |
| CINTANEGR35MM | CINTA POLIESTER :NEGRO 3T SR :35 MM  | METROS | 0 | 0 | 37 |
| CONPISACINM8 | CONJUNTO PISCINA :ACERO INOX :M8 (TOR,TACO,ESP) | UNI | 8 | 8 | 196 |
| COPIS50ACINM8 | CONJUNTO PISCINA LARGO 50MM :INOX :M8 (TACO+TORNI) | UNI | 3 | 6 | 14 |
| TORPISACINM8PLNO | TORNILLO PISCINA 707 :AC.INOX :M8 :18MM PLANO | UNI | 0 | 0 | 13 |
| TACHEMACINM8 | TACO HEMBRA PISCINA :ACERO INOX :M8 | UNI | 1 | 1 | 17 |
| TORPISACINM1018 | TORNILLO PISCINA 707 :AC.INOX :M10 :18MM PLANO | UNI | 0 | 22 | 129 |
| TACHEMLATOM10 | TACO HEMBRA 701 PISCINA :LATON :M10 | UNI | 0 | 22 | 121 |
| TENCARAC25MMNM | TENSOR CARRACA:ACERO:25 MM:NORMAL | UNI | 15 | 37 | 133 |
| TENCARAIA425MMNM | TENSOR CARRACA  :ACERO INOX A4 :25 MM :NORMAL | UNI | 2 | 3 | 30 |
| TENCARAC35MMNM | TENSOR CARRACA:ACERO:35 MM:NORMAL | UNI | 3 | 3 | 25 |
| TENCARACIN35MMNM | TENSOR CARRACA :ACERO INOX  :35 MM  :NORMAL | UNI | 1 | 1 | 4 |
| GOMAELBLAN8MM | GOMA ELASTICA :BLANCO :8MM | METROS | 0 | 0 | 56 |
| GANPIS | GANCHO PISCINA DE LATON  | UNI | 0 | 0 | 30 |
| PANPISCINA | PAÑO DE REJILLA DE 3ª AZUL DE 35 CM DESAGUES PISCINAS (STOCK) | ML35 | 0 | 0 | 24 |
| SEDOCRAZ15P300 | REJILLA SEDOCROM 1000 320 (3ª) :AZUL 5015 :300 AN | ML300 | 0 | 22 | 155 |
| CINPVCNEGR45MM | CINTA DE PVC (SOLDAR) 1,2 T :NEGRO :45-48 MM | METROS | 0 | 22 | 387 |

### Discrepancias que condicionan el cálculo

- **Medida de venta, hueco y lona terminada.** En `AR.26.05710`
  (OF `0234289`), la oferta dice 1.325 × 596 cm en PVC azul/negro con cintas
  de hebilla de presión y ganchos. El pedido RPS dice 1.235,5 × 506 cm. El
  formulario dice aumento 45, rejilla 25, M8, cinta 60, paso 70, esquina con
  mordaza. Sumar 45 por lado da 1.325,5 × 596 cm. En `AR.25.05226`,
  la hoja rotula hueco y pide añadir 20 por todo. De 882 × 395 se pasa a
  922 × 435, que coincide con pedido y oferta. En `AR.26.03593` ambos
  textos comerciales repiten 790 × 395 aunque la casilla de aumento marca
  25. `AR.26.04791` tiene aumento 0 en casilla y 25 en una nota.
- **Anclajes por posición.** En `AR.26.04334` la hoja adjunta enumera
  12 + 21 + 12 + 21 = 66 posiciones, y se reutilizan los tornillos y tojinos.
  RPS da 70 piquetes de 25 y 4 carracas de 25. En `AR.25.05029` hay 10
  esquinas y 10 centros en el croquis. RPS da 20 conjuntos y 24 piquetes de
  25, de los que 4 aparecen en una imputación separada. Una línea adicional
  de trabajo o repuesto puede alterar la relación. `AR.25.05255`
  sitúa amarres en un rastrel cada 46–46,5 cm aunque la plantilla imprime
  el rango 60–70.
- **Color, código y ancho.** Para azul/negro aparecen NS86 de 250 y Pool
  histórico de 220, 250 y 300; Recover azul claro de 220/250/300 tiene
  referencias propias. Verde/crema tiene `COVEVECRP300` y también
  `COVERVECRP250` (`AR.26.04665`) o `COVERVECRP300`
  (`AR.25.05255`). La denominación manuscrita «Recover» se usa como
  nombre comercial incluso cuando el movimiento cita otro artículo.
- **Goma y ganchos.** En `AR.23.05925`, una lona de 1.005 × 575
  con anclajes ya medidos lleva 40 m de goma de 8 mm frente a 31,6 m de
  contorno. `AR.24.05014` tiene ollaos cada 40 cm y «no ganchos», 50 m
  frente a 35,26 m de envolvente rectangular. `AR.23.05954` pide
  40 piquetas específicas para jardín, no tornillos al suelo; son otro
  sistema de anclaje. `GANPIS` es un gancho de latón y no se ha
  confirmado que equivalga al gancho San Cristóbal del formulario.
- **Rejilla y remates.** La hoja marca anchos de 25 y 40 cm, o piezas
  sueltas como 50 × 50 en `AR.25.05190`. `PANPISCINA` es una
  tira en stock de 35 cm, mientras que Sedocrom se imputa en ML del
  rollo. En `AR.26.05710` se anota traer la rejilla del cliente.
  La tira de PVC 45–48 mm concuerda a menudo con el perímetro. En
  `AR.24.02028` se anotan bastilla y ollaos perimetrales y en
  `AR.24.05454` aparece baquetón de 20 cm, suplementos y abatibles.
  Son conceptos que el plano debe poder distinguir.

## Reglas candidatas y resultado del contraste

Cada denominador contiene solo las OF que permiten probar esa condición.
Para el metraje de lona se usaron rectángulos con aumento 0 escrito, una
pieza y un ancho de rollo identificado; se compara con ±0,15 m. La primera
hipótesis compara los dos sentidos de paños de ancho nominal, sin solapes.
La hipótesis de 10 cm añade esa longitud a cada paño paralelo al lado corto.
El paso se compara en cm sobre el contorno dibujado, sin trasladarlo a una
línea exterior de anclajes. En cintas y tira se admiten ±0,15 m. Para goma se
compara la envolvente anotada, que puede diferir del recorrido real.
Las pruebas con piezas apareadas exigen ambas referencias presentes salvo
que se esté comprobando explícitamente la ausencia. Se conserva el
detalle de cada predicción y excepción en [`contraste.json`](../../tmp/piscinas-casos/contraste.json).

| Hipótesis | Cuadran | No cuadran | Evaluables |
| --- | --- | --- | --- |
| Piquetes: techo de perímetro dividido por paso | 0 | 3 | 3 |
| Piquetes: redondeo hacia arriba por lado | 1 | 2 | 3 |
| Piquete soldado de 25 y pasador BLS 1:1 | 29 | 5 | 34 |
| Piquete soldado de 25 y mordaza 1:1 | 4 | 32 | 36 |
| Cinta 25: piquetes por largo indicado | 0 | 17 | 17 |
| Rosca en hoja coincide con todas las referencias de tornillo, tojino y conjunto | 26 | 2 | 28 |
| Rejilla: presencia si consta ancho en la hoja | 3 | 4 | 7 |
| Aumento de casilla: oferta = pedido más dos veces el aumento por eje | 1 | 2 | 3 |
| Tornillo y tojino por separado 1:1 | 2 | 0 | 2 |
| Lona: orientación de menor metraje, sin solapes | 0 | 9 | 9 |
| Lona: paños paralelos al lado corto, sin solapes | 0 | 9 | 9 |
| Lona: paños paralelos al lado corto con 10 cm de margen por paño | 6 | 3 | 9 |
| Cuatro carracas de 25 en rectángulo con esa opción | 6 | 2 | 8 |
| Paño de rejilla: longitud igual al lado largo | 0 | 1 | 1 |
| Paño de rejilla de catálogo 35 cm igual al ancho de hoja | 0 | 3 | 3 |
| Tira PVC 45–48 mm: longitud igual al perímetro | 5 | 2 | 7 |
| Carracas de 35: cantidad explícita en hoja | 2 | 1 | 3 |
| Cinta 35: carracas imputadas por largo de cinta larga | 0 | 2 | 2 |
| Piquetes de 25 frente a posiciones contadas en el plano | 0 | 2 | 2 |
| Piquetes de 25 frente a posiciones contadas más carracas de 25 | 1 | 1 | 2 |
| Reutilizar anclajes implica cero tornillos, tojinos y conjuntos nuevos | 4 | 2 | 6 |
| Goma blanca: metros iguales al perímetro de la envolvente | 0 | 7 | 7 |
| Goma blanca: diámetro de la hoja | 5 | 0 | 5 |
| Ganchos de goma: cantidad explícita frente a RPS | 2 | 0 | 2 |
| Histórico: tornillo y tojino por separado 1:1 para M10 | 125 | 2 | 127 |
| Histórico: piquete soldado de 25 y pasador BLS 1:1 | 161 | 57 | 218 |
| Histórico: tornillo y tojino por separado 1:1 para M8 | 12 | 0 | 12 |
| Reserva e imputación coinciden en todos los artículos | 0 | 51 | 51 |

El contraste resulta insuficiente para reservar los materiales a partir
de largo, ancho y un paso fijo. Las coincidencias de 12/12 en tornillo y
tojino M8, y de 5/5 en diámetro de goma, valen para sus subconjuntos:
primero hay que saber qué fijaciones se aportan y qué amarre se montará.
En M10 las dos excepciones históricas combinan cantidades diferentes de
tornillo y taco en la misma OF. Sus códigos y sumas quedan en el contraste.

## Dudas abiertas para Oficina Técnica y Taller

1. ¿Las medidas de cada versión llegan como hueco, lona existente,
   terminada, borde de anclajes o envolvente de presupuesto? ¿Cuándo
   prevalece «aumento lona» y cuándo la cota anotada o el patrón?
2. ¿Cómo determina el plano la orientación de paños, el solape, la
   longitud de soldadura, los retales y el consumo de cada ancho? Ver
   `AR.26.04000` y `AR.25.05794`, que quedan por debajo de la
   hipótesis de paños nominales.
3. ¿Se reparte el número de puntos por lado, por junta de plaqueta, por
   separación máxima o por posiciones ya dadas? ¿Qué puntos llevan
   piquete, pasador, mordaza, carraca o doble cinta? ¿Qué representa el
   consumo de cinta además de la longitud manuscrita?
4. ¿Cómo se resuelve M8/M10, inox o acero, tornillo/taco suelto o
   conjunto, anclajes existentes y repuestos? Los M10 de la muestra
   reciente requieren confirmar el cambio a M8.
5. ¿Cuándo se prescribe carraca de 25 o 35? ¿Qué longitud tienen los
   dos tramos, qué herraje usa cada extremo y qué se presta para
   montaje? En `AR.25.06038` la hoja pide tres de 35 y se imputan
   siete de 25.
6. ¿Qué código corresponde a San Cristóbal, eses y piquetas de jardín?
   ¿La goma se reserva por recorrido, con margen, por cortes prefijados
   o con sobrante de instalación?
7. ¿Qué largo útil, ancho cortado y refuerzo se dan a la rejilla? ¿Cuándo
   se reserva `PANPISCINA`, rollo Sedocrom, material del cliente o una
   pieza de stock? ¿Cuándo la bastilla sale de la lona principal frente
   a una tira de PVC, un baquetón o un refuerzo aparte?
8. ¿Qué OF conservaron una reserva completa en otro estado o fuente? En
   la muestra escaneada se ha podido probar consumo, pero no la paridad
   entre el futuro cálculo y la reserva de esos mismos pedidos.

## Lectura de formularios

Dimensiones en cm, salvo ancho de cinta, ancho de carraca o diámetro de goma
cuando se expresan en mm. Un guion indica dato ausente, dudoso o remitido a
otra hoja. Aumento 0 se transcribe solo si figura en la hoja; una distancia
del gancho al borde no se usa como paso entre ganchos. Las notas y
discrepancias conservan el sentido del croquis, sin reconstruir tramos que
no se leen. Los identificadores de cliente y sus contactos se omiten.

| Pedido y página | OF PVC | Medida | Aumento | Rejilla | Lona anotada | Amarre y herrajes | Croquis y notas técnicas | Autor / revisor |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| AR.26.06005 p. 3 | 0234831 | 735 × 384 | — | 25 | PVC azul Recover | mordaza · cinta 40 · esquinas mordaza | Rectángulo con saliente de patrón. Ganchos ya instalados, posiciones acotadas: lateral corto 82, 152, 226, 302; laterales largos 75, 148, 215, 287, 357, 428, 501, 575, 649 y 75, 153, 223, 297, 366, 438, 508, 575, 649. Presupuesto en pág. 4 con 730 x 380. | Juan Castro / — |
| AR.26.05710 p. 1 | 0234289 | — | 45 | 25 | PVC azul Recover | mordaza · M8 · cinta 60 · paso 70 · esquinas mordaza | Polígono irregular de seis lados, dividido en dos cuadriláteros. lados 427 / 443 / 249 / 419 / 619,5 / 636. Línea interior 506; diagonales 713, 664,5, 632,5 y 768; otras dos cotas largas requieren confirmación. | Juan Castro / Laudino |
| AR.26.05691 p. 1, 2 | 0234237 | 644 × 343 | — | — | Recover azul/negro | cinta 60 · esquinas mordaza | Rectángulo con saliente curvo que se reproduce por patrón. lados 344 / 644 / 342. Cambio de lona; 4 ganchos completos inox; herrajes inox. Pág. 2 con 344 y 342 en cabezas, 644 largo, cotas interiores 407 y 593, y cinta de 60. Posiciones de amarre en croquis de detalle. | — |
| AR.26.05655 p. 1 | 0234214 | 640 × 403 | 0 | 40 | Recover | mordaza · M8 · esquinas carraca de 25 de acero | Rectángulo. Ganchos a 20 del borde; croquis de bordillo 45, retranqueo 6, 20 de lona; rejilla centrada en un lado sin ganchos en ese margen. | — |
| AR.26.05521 p. 1 | 0233951 | 850 × 450 | — | — | Recover azul/negro | mordaza (por campos marcados) · M10 · cinta 50 · paso 60 · esquinas mordaza | Rectángulo sin prolongaciones dibujadas, cotas en esquema. Separación de ganchos al borde de 20 en lados largos y 15 en cortos. | Óscar / Laudino |
| AR.26.05434 p. 1 | 0233796 | 1288 × 726 | 0 | — | Recover | mordaza · M8 · esquinas carraca de 25 de acero · 5 × carraca 35 · cinta 35 de 775 | Cotas generales; esquema impreso sin trazar. Distancia de ganchos al borde 20; carracas de 35 de acero. | — |
| AR.26.05423 p. 1 | 0233787 | 1346 × 379 | — | 40 | Recover azul/negro | mordaza | Rectángulo entre pared y revestimiento de madera, recorte en escalera. Aumentos parciales anotados 34, 49 y 59; rejilla señalada con 40 y otra cota 90; taco largo 50, perfil negro y ganchos especiales; el aumento general está tachado. | Óscar / Laudino |
| AR.26.05407 p. 1 | — | — | — | 40 | PVC Recover azul/negro en cuatro; PVC 650 verde 6026 en dos | Tubos en cuatro; ollaos y goma en dos · goma Ø8 mm | Cuatro rectángulos independientes y dos lonas cuadradas. Cuatro lonas de anchos 359, 360 y hasta 364, con lados 270/272 y 8 entradas de tubo de 25 por pieza. Dos lonas 500 x 500 con ollaos inox 14 cada 50 cm y goma blanca a calcular.. Pedido mixto fuera de la muestra de una lona | — |
| AR.26.05269 p. 1 | 0233422 | 867 × 467 | — | — | Recover | mordaza · cinta 60 · paso 70 | Rectángulo. Acera 50 en todo el perímetro y refuerzo perimetral de 40; confirmar a qué borde corresponden las cotas. | Óscar / Laudino |
| AR.26.05243 p. 1 | — | — | — | — | Recover azul/negro | — | Rectángulo con saliente semicircular; rectificado. Boca de saliente 291 según nota, laterales 64 y 64, total solicitado 419; se menciona una medida anterior de 201 y se pide comprobar el hueco.. Rectificado | — |
| AR.26.05207 p. 1 | 0233305 | — | 30 | — | Recover azul/negro | mordaza · M8 · cinta 75 · paso 70 · esquinas mordaza | Rectángulo escalonado. lados 885 / 272 / 121,5 / 118 / 1003 / 392 | Juan Castro / — |
| AR.26.05191 p. 1, 2 | 0233271 | — | 0 | — | Recover | mordaza · M8 · esquinas carraca de 25 de acero · 4 × carraca 35 | Polígono escalonado con chaflanes y dos escaleras. lados 508 / 537,5 / 142,5 / 503,5 / 82 / 866,5 / 850 / 21. diagonales 919 / 857 / 1356,5 / 1368,5 / 810 / 697,5 / 954,7. Pág. 2 con diagonales y posiciones de dos grupos de perforaciones Ø40; entrante derecho 72, tramos 493 y 315. Largo de cinta de carraca de 35 a calcular en Oficina Técnica. | — |
| AR.26.05105 p. 1 | 0233126 | 610 × 310 | 0 | — | Recover | mordaza · M8 · esquinas mordaza | Rectángulo. Ganchos a 18 del borde. | — |
| AR.26.04893 p. 1 | 0232759 | 697,5 × 408,5 | — | — | Recover azul/negro | mordaza · cinta 60 · paso 70 | Rectángulo con saliente semicircular y esquinas redondeadas. Medidas de lona hecha; tramos rectos largos 639, boca del saliente 291, flecha 108, tramo 64; acera 48. | Óscar / Laudino |
| AR.26.04791 p. 1 | 0232565 | 840 × 440 | 0 | — | Recover | mordaza (por campos marcados) · M8 · esquinas mordaza | Curva irregular, patrón físico. Ancho menor 365; retiros de 20 dibujados; nota manuscrita «aumento 25» pese al 0 en casilla. | — |
| AR.26.04665 p. 1 | 0232378 | 898 × 459 | — | Sí | Recover verde/crema | mordaza (por campos marcados) · M8 · cinta 50 · esquinas mordaza | Cotas generales; esquema impreso sin trazar. Paso figura como S/; herrajes inox; distancia lona a gancho aproximadamente 25. | Rivadulla / — |
| AR.26.04334 p. 1, 2 | 0231863 | 1080 × 540 | 0 | — | Recover | mordaza (por campos marcados) · esquinas carraca de 25 de acero | Rectángulo. Ganchos a 30; reutilizar el anclaje existente. Pág. 2: posiciones A 12, B 21, C 12, D 21, medidas todas de izquierda a derecha. | — |
| AR.26.04255 p. 1, 2 | 0231742 | 614,5 × 334 | — | — | Recover | mordaza (por campos marcados) · M8 · esquinas mordaza | Rectangular con adaptación a pared y cintas de distintos largos. Pág. 2 con 614,5 x 334, cotas parciales y cintas de 30 y 60 según la posición. Herrajes inox; solapas por fuera. | Rivadulla / Jorge |
| AR.26.04163 p. 1 | 0231572 | 1043 × 541 | — | — | Recover | mordaza (por campos marcados) · cinta 55 · esquinas mordaza | Rectángulo, saliente lateral tachado. Conjunto tornillo/Tojino instalado. Nota de 3 cintas negras de 650 por 2,5 con carracas de 2,5, tramo corto 80. Casilla de carraca 35 lleva anotado 650 y una flecha hacia la nota; no contar como carraca de 35. | — |
| AR.26.04037 p. 1 | 0231365 | 974 × 480 | — | — | Recover azul/negro | mordaza (por campos marcados) · M8 · cinta 75 · esquinas mordaza | Rectángulo con saliente curvo. Tramos del lateral 86, 306 y 86; flecha del saliente parece 100 (tachada); cuerdas en el esquema 94, 117, 62, 58, 72; diagonales legibles 135, 235, 270. Herrajes inox por agua salada; paso S/. | Rivadulla / Jesús |
| AR.26.04000 p. 1 | 0231294 | 1050 × 550 | 0 | — | Recover azul/negro | mordaza · M8 · esquinas carraca de 25 de acero · cinta 35 de 630 | Rectángulo. Distancia de tornillos al borde 35; taladrar en las juntas de plaqueta. | — |
| AR.26.03912 p. 1 | 0231155 | 957 × 457 | 0 | — | Recover azul/negro | mordaza · M8 · esquinas carraca de 25 de acero | Rectángulo. Ganchos a 25 del borde. | — |
| AR.26.03593 p. 1 | 0230622 | 790 × 395 | 25 | — | PVC azul Recover | mordaza · M10 · cinta 60 · paso 70 · esquinas mordaza | Cotas generales; esquema impreso sin trazar | Juan Castro / Laudino |
| AR.26.03445 p. 1 | 0230432 | 489 × 489 | — | Sí | Recover azul/negro | mordazas y abatibles | Decágono. lados 148 / 148 / 148 / 148 / 148 / 148 / 148 / 148 / 148 / 148. Diámetro 489; herrajes inox; rejilla al centro; detalle de esquina con cotas 5, 20 y 27. | — |
| AR.26.02950 p. 1 | 0229712 | 850 × 453 | — | — | Recover azul/negro | mordaza | Rectángulo con saliente semicircular y recorte opuesto. Boca del saliente 273, flecha 110, tramos 87 y 91,5; recorte con cuello 53 y boca 66; ganchos señalados a 27 del borde, dos posiciones junto al cuello; Ø4 anotado junto a la línea de ganchos; pedido sin cargo. | Óscar / Laudino |
| AR.26.02032 p. 1 | 0227877 | — | 0 | — | Recover azul/negro | mordaza (por campos marcados) · M8 · cinta 35 de 750 | Vaso curvo irregular, patrón físico. Cuerdas y cotas 850, 1015, 1050, 740, 260; ganchos a 25; cinta con carraca abraza una piedra. Nota pide fabricar con patrón. | — |
| AR.26.02014 p. 1 | — | 798 × 396 | — | — | Térmica mousse azul 5 mm | 8 cintas para enrollador | Rectángulo con recorte para escalera. Recorte y dos posiciones señaladas en una esquina; cotas 59, 9 y 14.. Térmica, fuera de PVC de invernaje | Óscar / — |
| AR.25.06038 p. 1 | 0223236 | 1050 × 558 | 0 | — | Recover | mordaza · M8 · esquinas carraca de 25 de acero · 3 × carraca 35 · cinta 35 de 675 | Rectángulo. Cintas largas con gancho; distancia al borde de 45; juntas de plaqueta. | Duro / Jorge |
| AR.25.05794 p. 1 | 0222809 | 840 × 310 | 0 | — | Recover | mordaza · M8 · paso 70 · esquinas carraca de 25 de acero | Rectángulo. Distancia de anclaje al borde 50; diagonal de esquina 75; tojinos en ranuras de plaqueta y tapones de plástico. | Duro / Jorge |
| AR.25.05576 p. 1 | 0222400 | 1105 × 496 | 0 | — | Recover | mordaza · M8 · esquinas carraca de 25 de acero | Rectángulo con saliente curvo. Cuerpo 1009, boca de saliente 330; patrón físico, ganchos a 25. Llevar y devolver carracas de instalación. | — |
| AR.25.05298 p. 1 | 0221810 | 630 × 332 | — | 25 | Recover azul/negro | mordaza (por campos marcados) · M8 · cinta 50 · paso 70 · esquinas mordaza | Cotas generales; esquema impreso sin trazar. Las cintas no deben coincidir con rejilla en las dos cabezas; herrajes inox y tornillos de esquina de aproximadamente 5 cm de largo. | Rivadulla / — |
| AR.25.05296 p. 1, 2 | 0221828 | — | — | Sí | Recover azul/negro | mordaza (por campos marcados) · M8 · esquinas carraca de 25 de acero | Polígono irregular con recorte curvo en un lateral, patrón físico. Pág. 2: lados extremos 376 y 452, líneas transversales 533 y 500; boca de recorte 295 aproximadamente y perímetro curvo 433 aproximadamente. Baquetón con cinta y dos carracas a cada lado del recorte, atornilladas a muro; carracas de 25 en otro lado. | Duro / Jorge |
| AR.25.05255 p. 1, 2 | 0221775 | 1194,5 × 787 | 10 | Sí | PVC 620 crema/verde, crema hacia arriba | mordaza · M8 · cinta 45 · esquinas mordaza | Vaso en L con mocheta y rejilla blanca en L. Medidas del vaso en pág. 2; alas de 395 y 405, tramo interior 800. Rejilla blanca en L. Tramo sobre rastrel de madera con posiciones cada 46–46,5. Herrajes inox. | — |
| AR.25.05226 p. 1 | 0221747 | 882 × 395 | Nota 20 | — | Recover azul/negro | mordaza (por campos marcados) · M8 · cinta 50 · paso 70 · esquinas mordaza | Rectángulo con saliente curvo, patrón físico. Medidas de hueco y nota de añadir 20 por todo. Boca 230, flecha 100; diagonales/cuerdas A 95, B 157 y D 202; C corregida y dudosa. Bordillo 38. | Rivadulla / — |
| AR.25.05190 p. 1 | 0221642 | — | — | 50 × 50 | Recover azul/negro | Mordaza y piquete · cinta 120 | Decágono. lados 116 / 116 / 116 / 116 / 116 / 116 / 116 / 116 / 116 / 116. 380 de pico a pico exterior, baquetón de 15 todo el perímetro. Cintas negras de 25 mm cosidas a mordaza, piquetes de fijación aportados por cliente. | Laudino / — |
| AR.25.05184 p. 1 | 0221639 | 940 × 420 | 0 | — | Recover | mordaza · M8 · esquinas carraca de 25 de acero | Rectángulo | Duro / — |
| AR.25.05029 p. 1, 2 | 0221336 | Ø 476 | — | — | Recover | mordaza · M8 · cinta 50 | Decágono. lados 149 / 149 / 149 / 149 / 149 / 149 / 149 / 149 / 149 / 149. Pág. 2: diez lados iguales de unos 149, un enganche por esquina y otro en cada lado, cinta con piquete de 50; rejilla indicada por línea central. | Duro / — |
| AR.25.05026 p. 1 | 0221335 | 880 × 465 | — | Sí | Recover azul/negro | mordaza (por campos marcados) · M8 · cinta 85 · paso 70 · esquinas mordaza | Cotas generales; esquema impreso sin trazar. Paso aproximado. Herrajes inox; última junta de plaqueta para atornillar, aproximadamente 40 alrededor. | Rivadulla / — |
| AR.25.04959 p. 1 | 0221246 | — | — | — | Recover azul/negro | — | Sin dibujo propio en el formulario. Hebillas inox; referencia a medidas aparte. | Rivadulla / — |
| AR.25.04944 p. 1 | 0221186 | 815 × 430 | — | — | Recover azul/negro | cinta 60 | Rectángulo con saliente curvo a la derecha. Tramos del lateral de 75 y 75, saliente de aproximadamente 145 según croquis; patrón plástico de la cabeza y medir ganchos restantes. | Rivadulla / — |
| AR.25.04391 p. 1 | 0220282 | 1065 × 471 | 0 | — | Recover | mordaza (por campos marcados) · M8 · esquinas carraca de 25 de acero | Rectángulo con saliente curvo. Cuerpo 960, boca del saliente 294, patrón de curva; no recortar dos esquinas señaladas. | Duro / — |
| AR.25.04201 p. 1 | 0220043 | 800 × 380 | Nota 40 | — | Recover azul/negro | Mordaza marcada; nota corregida de ollaos y goma elástica | Rectángulo con saliente curvo y recortes de escalera. Tramo recto en cabeza 100; hacer por el patrón de la lona vieja para casar con anclajes ya instalados. | Óscar / — |
| AR.25.03474 p. 1 | 0218771 | 945 × 485 | — | — | Recover | goma · goma Ø8 mm · 0 ganchos | Curva irregular con recorte central, patrón físico. Cota de 365 cerca del recorte; solo ollaos y goma, ganchos colocados. | Rivadulla / Laudino |
| AR.24.05454 p. 1, 2 | 0209522 | 725 × 348 | — | 25 | Recover azul | goma · goma Ø8 mm | Rectángulo con esquinas R12, baquetón y suplementos. Pág. 2: baquetón de 20, rejilla central de ancho 25, ollaos y goma con eses. Seis suplementos en un lado y tres en el otro; 2 abatibles por perfil. | — |
| AR.24.05014 p. 1 | 0208702 | 1244 × 519 | — | — | Recover azul | goma · 0 ganchos | Rectángulo con entrante para escalera. No lleva ganchos; retranqueo del entrante 40 y cotas 286 y 290 señaladas. | — / Laudino |
| AR.24.03422 p. 1 | 0206135 | 930 × 500 | — | — | — | mordaza (por campos marcados) · M10 · cinta 35 · paso 70 · esquinas carraca de 25 | Irregular a partir de lona vieja y patrón. Croquis con cuello de 15; nota de cortar anclajes existentes y elaborar patrón. | — |
| AR.24.02028 p. 1 | 0203727 | — | — | — | Recover | — | Cuadrilátero irregular con saliente curvo. lados 626 / 333 / 624 / 336. Boca de saliente 220 y otra cota junto al saliente de 105; bastilla y ollaos todo el perímetro, patrón en nave. | — |
| AR.24.01651 p. 1 | 0203022 | 559 × 284 | — | — | PVC 580 gris 7038 | goma | Rectángulo sobre estructura, faldón de 20. Tramo de rejilla azul en centro, refuerzo y ollaos perimetrales, goma elástica y esquinas cerradas.. Cobertor sobre estructura con faldón | — |
| AR.24.00275 p. 1 | 0200485 | Ø 600 | — | Sí | Recover azul/negro | goma | Círculo. 24 ollaos y refuerzo perimetral; rejilla central descrita como de piscina. Confirmar destino del cobertor.. Mención indirecta de uso | — |
| AR.23.06233 p. 1 | 0198596 | 867 × 401 | 0 | — | Recover | mordaza · M8 · esquinas carraca de 25 de acero | Rectángulo. Ganchos a 30; el alta de goma en RPS requiere confirmar destino. | — |
| AR.23.06084 p. 1 | 0198259 | 1465 × 826 | — | — | Recover azul/negro | goma · goma Ø8 mm | Cotas generales; croquis en adjunto. Campo de ganchos tachado; nota de cambio de concepto en pedido. | Fátima / Fátima |
| AR.23.05954 p. 1, 2, 3 | 0197991 | 845 × 445 | — | 25 | PVC azul Recover | goma · goma Ø8 mm | Vaso poligonal y curvo dentro de envolvente rectangular. Pág. 2 del vaso, ancho interior 335 frente a 445 exteriores; diferencia de 35 a ambos lados hasta piedra, plaqueta de ajuste. No taladrar; fijar con piquetas en jardín. Pág. 3 pide 40 piquetas específicas. | Juan Castro / — |
| AR.23.05925 p. 1 | 0197950 | 1005 × 575 | — | — | Recover azul | goma · goma Ø8 mm | Rectángulo, salientes tachados. Refuerzo y ollaos; ganchos existentes medidos en hoja adjunta. | — |

## Ficheros de evidencia

- [`hojas.json`](../../tmp/piscinas-casos/hojas.json), [`inventario-hojas.json`](../../tmp/piscinas-casos/inventario-hojas.json),
  [`muestra-hojas.json`](../../tmp/piscinas-casos/muestra-hojas.json) y [`muestra-goma.json`](../../tmp/piscinas-casos/muestra-goma.json) contienen la
  transcripción y el inventario de PDF consultados.
- [`descubrimiento.json`](../../tmp/piscinas-casos/descubrimiento.json), [`detalle-rps.json`](../../tmp/piscinas-casos/detalle-rps.json) y
  [`ofertas.json`](../../tmp/piscinas-casos/ofertas.json) conservan catálogo, pistas, cruces y materiales de
  las consultas SELECT, incluidas las coincidencias que descarta el análisis.
- [`estudio.json`](../../tmp/piscinas-casos/estudio.json), [`muestra-rps.json`](../../tmp/piscinas-casos/muestra-rps.json) y
  [`contraste.json`](../../tmp/piscinas-casos/contraste.json) contienen el índice por pedido y OF, la muestra
  cruzada y los resultados de cada regla.
- Para reproducir las consultas se ejecutan `descubrir.mjs` y
  `enriquecer.mjs`. Con esos JSON y `hojas.json`, se ejecutan
  `analizar.mjs`, `contrastar.mjs` y `tablas.mjs`.

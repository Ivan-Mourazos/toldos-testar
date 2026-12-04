# Lona cortina con riel superior y sin riel

[Guía de trabajo](../guia-revision-modelos.md) · [Dudas para Oficina Técnica](./dudas-abiertas.md#cortinas-de-lona-con-riel-y-sin-riel) · [Datos por lona](./cortina-riel-casos.json)

## 1. Alcance y punto de reanudación

Estudio de Oficina Técnica del 03/12/2026, sobre la revisión `54a17b24`.
Cubre todos los pedidos del corpus de 2023 a 2026. La ficha futura se dirige a
quien prepara el plano de fabricación. Primero necesita identificar el hueco o
la medida acabada, definir el número de lonas y elegir cómo se sujeta cada borde.
Las propuestas de esta ficha quedan pendientes de la revisión de Iván.

Los recuentos se apoyan en datos comerciales y planos. La unidad comercial de
RPS puede ser una lona, un lote o una cortina compuesta. Los tramos de lona
explícitos se desglosan por unidad. Los del riel y los paños soldados se registran
aparte cuando se identifican. La cifra de filas es un mínimo documentable para
los conjuntos con despiece desconocido. Una planta común puede respaldar varias
unidades de un lote. Esas filas se marcan como representantes de la línea.

## 2. Identidad

| Código RPS | Nombre comercial | Lectura para la ficha |
| --- | --- | --- |
| `CORTINARS` | Lona cortina con riel superior | Cortina de lona, normalmente suspendida por ruedas |
| `LCRSESCENARIOS` | Lona cortina con riel superior para escenarios | Una línea en el periodo, AR.25.01337. Revisar la OF y hoja concreta porque el pedido mezcla productos |
| `LONACORTINASRIEL` | Lona cortina sin riel | Puede ser fija, enrollable o colgar de un riel existente o aportado por el cliente |

La familia de las tablas viene del artículo RPS. La suspensión y el suministro
del riel se deciden con la documentación de cada pedido.

## 3. Estado por área

| Área | Estado | Evidencia y pendiente |
| --- | --- | --- |
| Identidad y uso de los artículos | Verificado en la muestra | F01, F02, F03. El criterio comercial del suministro queda en Q-CR06 |
| Variantes y límites | Con dudas | Frecuencias en §6. Faltan límites admisibles, compatibilidades y orientación normalizada |
| Medidas de confección y corte | Con dudas | Cruce de cotas, rótulos y RPS. Hay pedidos con medidas de hueco y otros con medidas acabadas |
| Despiece y reserva | Pendiente | Las familias de componentes aparecen en planos y RPS. Falta contrastar los códigos de compra y stock |
| Formulario y persistencia | Propuesta | §10 y Q-CR01 a Q-CR07 |
| Dibujo 2D y PDF | Evidencia parcial | Fuentes F02 y F03. Las cotas del estudio se limitan a plantas identificadas |
| 3D e imagen sustituta | Fuera de alcance | El estudio trata de confección desde vistas planas |
| Revisión con OT y taller | Pendiente | Dos referencias aportadas por Iván. Preguntas abiertas en §13 |

## 4. Fuentes

| ID | Fuente | Uso y alcance |
| --- | --- | --- |
| F01 | `lineas-rps.json` | Pedidos, OF, fecha, cliente, artículo, cantidades, medidas y extras del comentario. 1816 líneas totales desde 2008 y 295 dentro del periodo |
| F02 | `dxf/` | Cotas, cajetín, líneas de corte y de doblez, símbolos y rótulos |
| F03 | `planos/` | Texto de planos impresos y cotejo de las láminas de pedidos con varios productos |
| F04 | Convenciones y referencias de Iván | AR.26.05591 para comprobar la geometría y AR.26.05863 para orientar la revisión con OT |

El corpus de solo lectura está en
`C:/Users/ivan.sanchez/Documents/Proyectos DEV/toldos-testar/tmp/riel/corpus`.
Los archivos originales se consultan allí. El JSON registra la referencia al
archivo o rótulo, la fuente y el nivel de confianza de los datos deducidos.
`desconocido` identifica lo que queda por confirmar. Las medidas del JSON son
números en centímetros, salvo los campos que indican expresamente milímetros.

Para F02 se comprueba la escala con dos o más cotas independientes por DXF. Los
DXF cuya escala se pudo comprobar usan 100 cm por unidad aunque la cabecera de
AutoCAD pueda declarar otras unidades. Se reconocen `DISCO1` o las capas de
corte antiguas, `DISCO2` cuando representa la línea acabada, y las marcas de
ollaos y ruedas. Para atribuir una planta se cruzan las medidas comerciales, las
cotas de ancho y caída, el contorno y los rótulos cercanos. Si hay varias líneas
que compiten por una misma planta, el cruce queda pendiente. Los lados son
izquierda y derecha del dibujo leído de frente. Un plano marcado «revés» requiere
confirmar la vista de instalación antes de trasladar esos lados a un pedido.

Confianza alta para datos explícitos, escalas verificadas y geometría bien
aislada. Media para asociación espacial, medidas comerciales ambiguas o un
plano que sirve de muestra del lote. Baja para texto suelto de un plano sin
correspondencia completa. Las tablas excluyen lo marcado con confianza baja.
Una palabra como «ollaos» sin lado se conserva como mención general.

## 5. Inventario del estudio

| Área | Archivo | Resultado |
| --- | --- | --- |
| Lectura comercial y escala | [lectura.mjs](../../scripts/cortina-riel/lectura.mjs) | Tramos, unidades, abreviaturas de confección, acabados y posición explícita |
| Planos DXF y PDF | [planos.mjs](../../scripts/cortina-riel/planos.mjs) | Capas, cotas, geometría, rótulos, cajetín y medición |
| Cruce por pedido y OF | [estudiar.mjs](../../scripts/cortina-riel/estudiar.mjs) | Filas por lona, evidencia y cobertura. Casos puntuales contrastados con PDF |
| Recuento | [resumir.mjs](../../scripts/cortina-riel/resumir.mjs) | Tablas de cobertura y variantes por familia, borde y pedido |
| Casos | [cortina-riel-casos.json](./cortina-riel-casos.json) | Medidas y observaciones reproducibles |
| Web | — | Auditoría previa al diseño y la implementación |

## 6. Matriz de configuraciones y cobertura

Se leyeron **253 pedidos, 295 líneas y 613 unidades comerciales**, que dieron
**621 filas de lona**. Se identificaron medidas acabadas en **162 filas de 98
pedidos** y medidas de corte de la lona en **94 filas de 51 pedidos**. El
descuento se pudo contrastar en 113 filas de 75 pedidos.

Se abrieron 212 DXF y 211 admitieron comprobar la escala. De los 359 PDF,
94 contienen texto extraíble, 264 se abrieron sin texto extraíble y uno,
AR.26.05844-2.pdf, tiene la estructura dañada. Las otras hojas de ese
pedido sí contienen evidencia.

Quedaron **459 filas sin planta acabada asignada**. En 370 quedaba por aislar
la planta o cruzarla con la línea de RPS, en 86 faltaba un DXF y en 3 faltaba
comprobar la escala. Los problemas de cruce incluyen planos con varios
productos, plantas irregulares o sin contorno acotado y lotes con medidas
distintas sin identificación comercial por unidad. Para 77 filas de 41 pedidos
solo se pudo aprovechar RPS.

Cada celda de variantes indica pedidos distintos con la observación y hasta tres
ejemplos. Un pedido cuenta una vez por variante y borde aunque incluya varias
lonas iguales. Puede aparecer en varios acabados si las lonas difieren. El
denominador es la familia completa, con distinta cobertura por lado y atributo.
«—» indica que el método no obtuvo evidencia suficiente en ese cruce.

<!-- INICIO DE TABLAS DEL SCRIPT -->

| Cobertura | Con riel, filas / pedidos | Sin riel, filas / pedidos |
| --- | ---: | ---: |
| Total | 288 / 162 | 333 / 95 |
| DXF asociado | 254 / 145 | 279 / 63 |
| PDF asociado con texto | 134 / 64 | 39 / 13 |
| Con DXF y PDF con texto | 125 / 59 | 37 / 11 |
| Solo RPS aprovechable | 25 / 12 | 52 / 30 |
| Medida pedida por lona identificada | 175 / 127 | 306 / 84 |
| Medida terminada de DXF | 96 / 61 | 63 / 35 |
| Medida terminada recuperada de PDF | 2 / 2 | 1 / 1 |
| Medida de corte de la lona | 44 / 27 | 50 / 24 |
| Sin enlace de planta o medidas de PDF | 190 / 101 | 269 / 59 |
| Técnico del cajetín | 252 / 143 | 277 / 62 |
| Planta repetida de referencia para un lote | 9 / 3 | 36 / 10 |

### Con riel · 162 pedidos

**Tipo de bastilla**

| Variante | Arriba | Abajo | Izquierda | Derecha |
| --- | --- | --- | --- | --- |
| normal | 33 · AR.23.01385, AR.23.01994, AR.23.04936 | 47 · AR.23.00014, AR.23.00085, AR.23.00621 | 11 · AR.24.00523, AR.24.03293, AR.24.05118 | 12 · AR.24.00523, AR.24.03293, AR.24.05118 |
| doble | 17 · AR.23.00014, AR.23.00085, AR.23.00621 | — | 7 · AR.23.00014, AR.23.00085, AR.23.04731 | 8 · AR.23.00014, AR.23.00071, AR.23.00085 |
| sin tipo | — | 1 · AR.25.05519 | — | — |

**Medida de bastilla o margen compatible (cm)**

| Variante | Arriba | Abajo | Izquierda | Derecha |
| --- | --- | --- | --- | --- |
| 4,5 | 14 · AR.24.00523, AR.24.00530, AR.24.05887 | 25 · AR.23.00014, AR.23.00085, AR.23.00621 | 9 · AR.24.00523, AR.24.03293, AR.24.05118 | 9 · AR.24.00523, AR.24.03293, AR.24.05118 |
| 9 | 9 · AR.23.00014, AR.23.00085, AR.23.00621 | — | 6 · AR.23.00014, AR.23.00085, AR.23.05309 | 6 · AR.23.00014, AR.23.00085, AR.23.05309 |
| 4 | 2 · AR.26.00079, AR.26.01788 | 2 · AR.26.00079, AR.26.01788 | 1 · AR.26.01788 | 1 · AR.26.01788 |
| 10 | 3 · AR.23.01187, AR.23.06538, AR.23.06749 | 1 · AR.23.01853 | — | — |
| 8 | 4 · AR.23.01853, AR.23.03051, AR.24.05484 | — | — | — |
| 5 | — | 1 · AR.25.02056 | 1 · AR.25.02056 | 1 · AR.25.02056 |
| 15 | — | 1 · AR.23.06749 | — | — |
| 4,9 | — | 1 · AR.23.06862 | — | — |

**Fijaciones y remates que se pudieron situar**

| Variante | Arriba | Abajo | Izquierda | Derecha |
| --- | --- | --- | --- | --- |
| ruedas | 62 · AR.23.00014, AR.23.00071, AR.23.00085 | 4 · AR.23.04731, AR.24.00523, AR.24.05887 | — | 1 · AR.25.01109 |
| bolsa de tubo | 3 · AR.23.01980, AR.23.05345, AR.24.00530 | 2 · AR.24.06208, AR.25.05258 | 30 · AR.23.00621, AR.23.01187, AR.23.01853 | 28 · AR.23.00621, AR.23.01187, AR.23.01853 |
| ollaos | 4 · AR.24.06328, AR.26.00356, AR.26.04842 | 14 · AR.23.00071, AR.23.01980, AR.23.04936 | 12 · AR.23.00014, AR.23.00071, AR.23.00085 | 11 · AR.23.00014, AR.23.00071, AR.23.00085 |
| cinta o hebilla | 6 · AR.23.01187, AR.23.04166, AR.23.04936 | 24 · AR.23.00014, AR.23.01187, AR.23.04166 | 2 · AR.24.00510, AR.25.01109 | 3 · AR.23.00071, AR.23.01980, AR.25.01109 |
| mordazas | 4 · AR.23.04936, AR.23.05345, AR.25.01212 | 20 · AR.23.01187, AR.23.01980, AR.23.04936 | 1 · AR.24.00510 | 1 · AR.25.01109 |
| abatibles | 1 · AR.25.01212 | 23 · AR.23.00014, AR.23.01980, AR.23.02780 | — | — |
| perfil | 22 · AR.23.01853, AR.23.03051, AR.23.04166 | 2 · AR.23.04731, AR.24.00523 | — | — |
| al corte | 2 · AR.23.04731, AR.25.03131 | 4 · AR.23.01187, AR.23.06538, AR.25.03131 | 6 · AR.23.04936, AR.24.05484, AR.26.01979 | 8 · AR.23.00071, AR.23.04936, AR.24.05484 |
| tira tauliner | 9 · AR.23.01187, AR.23.04731, AR.23.06538 | 5 · AR.23.06915, AR.24.06096, AR.25.02054 | 1 · AR.25.02054 | 2 · AR.25.02054, AR.25.03131 |
| tubo | 6 · AR.23.05345, AR.23.06538, AR.25.01109 | 6 · AR.23.01980, AR.23.06915, AR.24.00523 | 1 · AR.25.01109 | 3 · AR.23.01980, AR.25.01109, AR.25.05447 |
| solape | 1 · AR.23.04936 | 1 · AR.25.04298 | 6 · AR.23.06915, AR.24.00530, AR.24.06096 | 6 · AR.23.05345, AR.24.00530, AR.24.06416 |
| velcro | — | 1 · AR.25.01888 | 7 · AR.23.04936, AR.24.05304, AR.26.00271 | 6 · AR.23.04936, AR.25.05018, AR.26.01979 |
| tensores | — | 7 · AR.23.00014, AR.23.01187, AR.23.04166 | 1 · AR.25.01109 | 3 · AR.23.00071, AR.23.01980, AR.25.01109 |
| refuerzo | 3 · AR.23.01385, AR.24.06328, AR.26.05863 | 2 · AR.23.01385, AR.24.06328 | 2 · AR.23.01385, AR.24.06328 | 2 · AR.23.01385, AR.24.06328 |
| tira con ojetes | — | 5 · AR.23.00071, AR.23.01980, AR.24.00510 | 2 · AR.23.00071, AR.25.00912 | 1 · AR.23.00071 |
| atornillado | — | 1 · AR.24.00530 | 1 · AR.25.01109 | — |

**Modelo de ollao**

| Valor | Pedidos y ejemplos |
| --- | --- |
| N14 LP | 1 · AR.26.05591 |

**Paso nominal de ollao (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 50 | 4 · AR.23.00071, AR.24.06329, AR.26.04842 |
| 100 | 2 · AR.23.00085, AR.23.06538 |
| 70 | 1 · AR.24.00510 |

**Separación del centro del ollao al borde terminado (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 2,5 | 2 · AR.24.06329, AR.26.05591 |
| 1 | 2 · AR.26.00356, AR.26.04842 |
| 1,5 | 1 · AR.25.02054 |
| 2 | 1 · AR.25.03136 |
| 0,99 | 1 · AR.26.04842 |

**Marcas de ruedas**

| Valor | Pedidos y ejemplos |
| --- | --- |
| SAHECO | 55 · AR.23.00014, AR.23.00071, AR.23.00085 |
| TORRES | 6 · AR.23.01853, AR.23.03051, AR.23.04166 |
| KLEIN | 1 · AR.26.02342 |

**Ruedas simples o dobles indicadas**

| Valor | Pedidos y ejemplos |
| --- | --- |
| doble | 6 · AR.24.01088, AR.24.03293, AR.25.02696 |

**Distancia de la rueda extrema a cada lado (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 15 | 27 · AR.23.04731, AR.24.00510, AR.24.01088 |
| 10 | 10 · AR.23.00014, AR.23.00071, AR.23.01385 |
| 20 | 2 · AR.23.00085, AR.24.06096 |
| 12 | 2 · AR.24.03293, AR.25.05258 |
| 8,5 | 2 · AR.25.02056, AR.25.03136 |
| 24,4 | 1 · AR.23.00621 |
| 6,5 | 1 · AR.23.00621 |
| 9,97 | 1 · AR.23.04936 |
| 301,7 | 1 · AR.23.04936 |
| 14,94 | 1 · AR.23.06915 |
| 431,3 | 1 · AR.23.06915 |
| 9 | 1 · AR.24.00530 |
| 8,52 | 1 · AR.24.04199 |
| 11,5 | 1 · AR.24.04199 |
| 16,58 | 1 · AR.24.05304 |
| 313 | 1 · AR.24.05304 |
| 14,5 | 1 · AR.24.05304 |
| 121,8 | 1 · AR.24.06096 |
| 15,1 | 1 · AR.24.06096 |
| 14,8 | 1 · AR.24.06096 |
| 14,95 | 1 · AR.24.06208 |
| 23 | 1 · AR.24.06416 |
| 14,97 | 1 · AR.25.00912 |
| 443,2 | 1 · AR.25.00912 |
| 14,31 | 1 · AR.25.02974 |
| 16,5 | 1 · AR.25.03136 |
| 133,98 | 1 · AR.26.00271 |
| 25 | 1 · AR.26.00271 |
| 18 | 1 · AR.26.01979 |

**Descuento de caída (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 7 | 9 · AR.23.01994, AR.24.03293, AR.25.05258 |
| 3 | 8 · AR.23.01385, AR.24.00530, AR.24.01088 |
| 0 | 5 · AR.23.06749, AR.23.06862, AR.24.05118 |
| 10 | 3 · AR.23.00085, AR.23.01853, AR.23.05309 |
| 6 | 3 · AR.23.04166, AR.25.05692, AR.26.04842 |
| 3,5 | 2 · AR.23.00014, AR.26.00356 |
| 9 | 2 · AR.25.01888, AR.26.05417 |
| 12 | 1 · AR.23.01187 |
| 2,8 | 1 · AR.23.01980 |
| 3,7 | 1 · AR.23.04731 |
| 2,92 | 1 · AR.23.04936 |
| 3,21 | 1 · AR.23.05345 |
| 8 | 1 · AR.23.06538 |
| 3,38 | 1 · AR.23.06915 |
| 7,41 | 1 · AR.24.04199 |
| 0,5 | 1 · AR.24.05887 |
| 9,5 | 1 · AR.24.06208 |
| 1 | 1 · AR.25.02476 |
| 2,99 | 1 · AR.25.02974 |
| 11 | 1 · AR.25.04298 |
| 4 | 1 · AR.25.05447 |

**Descuentos con marca registrada (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| SAHECO · 7 cm | 9 · AR.23.01994, AR.24.03293, AR.25.05258 |
| SAHECO · 3 cm | 8 · AR.23.01385, AR.24.00530, AR.24.01088 |
| SAHECO · 0 cm | 3 · AR.24.05118, AR.24.06329, AR.26.00232 |
| SAHECO · 3,5 cm | 2 · AR.23.00014, AR.26.00356 |
| TORRES · 6 cm | 2 · AR.23.04166, AR.25.05692 |
| SAHECO · 9 cm | 2 · AR.25.01888, AR.26.05417 |
| SAHECO · 10 cm | 1 · AR.23.00085 |
| TORRES · 10 cm | 1 · AR.23.01853 |
| SAHECO · 2,8 cm | 1 · AR.23.01980 |
| SAHECO · 3,7 cm | 1 · AR.23.04731 |
| SAHECO · 2,92 cm | 1 · AR.23.04936 |
| SAHECO · 3,21 cm | 1 · AR.23.05345 |
| TORRES · 0 cm | 1 · AR.23.06862 |
| SAHECO · 3,38 cm | 1 · AR.23.06915 |
| SAHECO · 7,41 cm | 1 · AR.24.04199 |
| SAHECO · 0,5 cm | 1 · AR.24.05887 |
| SAHECO · 9,5 cm | 1 · AR.24.06208 |
| SAHECO · 1 cm | 1 · AR.25.02476 |
| SAHECO · 2,99 cm | 1 · AR.25.02974 |
| SAHECO · 11 cm | 1 · AR.25.04298 |
| SAHECO · 4 cm | 1 · AR.25.05447 |
| KLEIN · 7 cm | 1 · AR.26.02342 |
| SAHECO · 6 cm | 1 · AR.26.04842 |

**Descuentos con tipo de rueda registrado (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| doble · 7 cm | 3 · AR.24.03293, AR.26.05219, AR.26.05491 |
| doble · 3 cm | 1 · AR.24.01088 |

**Descuentos por técnico (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| JAIME · 3 cm | 7 · AR.23.01385, AR.24.00530, AR.24.01088 |
| JAIME · 7 cm | 5 · AR.26.01788, AR.26.01979, AR.26.02342 |
| JAIME · 0 cm | 3 · AR.24.05118, AR.24.06329, AR.26.00232 |
| ALBERTO · 10 cm | 2 · AR.23.01853, AR.23.05309 |
| ALBERTO · 7 cm | 2 · AR.23.01994, AR.24.03293 |
| ALBERTO · 0 cm | 2 · AR.23.06749, AR.23.06862 |
| JAIME · 3,5 cm | 1 · AR.23.00014 |
| JAIME · 10 cm | 1 · AR.23.00085 |
| JAIME · 12 cm | 1 · AR.23.01187 |
| ALBERTO · 2,8 cm | 1 · AR.23.01980 |
| ALBERTO · 6 cm | 1 · AR.23.04166 |
| ALBERTO · 3,7 cm | 1 · AR.23.04731 |
| JAIME · 2,92 cm | 1 · AR.23.04936 |
| JAIME · 3,21 cm | 1 · AR.23.05345 |
| ALBERTO · 8 cm | 1 · AR.23.06538 |
| JAIME · 3,38 cm | 1 · AR.23.06915 |
| JAIME · 7,41 cm | 1 · AR.24.04199 |
| ALBERTO · 0,5 cm | 1 · AR.24.05887 |
| ALBERTO · 9,5 cm | 1 · AR.24.06208 |
| BANESA · 9 cm | 1 · AR.25.01888 |
| BANESA · 3 cm | 1 · AR.25.02054 |
| JAIME · 1 cm | 1 · AR.25.02476 |
| JAIME · 2,99 cm | 1 · AR.25.02974 |
| LUCIA G · 11 cm | 1 · AR.25.04298 |
| LUCIA G · 7 cm | 1 · AR.25.05258 |
| ALBERTO · 4 cm | 1 · AR.25.05447 |
| JAIME · 6 cm | 1 · AR.25.05692 |
| LUCIA G · 3,5 cm | 1 · AR.26.00356 |
| IVAN · 6 cm | 1 · AR.26.04842 |
| JAIME · 9 cm | 1 · AR.26.05417 |
| ADRIAN · 7 cm | 1 · AR.26.05422 |

**Descuentos por cliente, combinaciones repetidas (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| FERNANDEZ CABADO, S. L. · 7 cm | 5 · AR.24.03293, AR.26.01979, AR.26.02342 |

**Tramos de lona por unidad comercial, documentados**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 2 | 6 · AR.24.00849, AR.24.06328, AR.24.06329 |
| 3 | 1 · AR.23.02780 |

**Medida de solape de borde (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 5 | 1 · AR.26.05591 |

**Frente de rollo documentado (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 250 | 2 · AR.23.01980, AR.26.05591 |
| 300 | 2 · AR.25.00225, AR.26.00766 |
| 150 | 1 · AR.25.00226 |

**Medida de empate documentada (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 2 | 5 · AR.23.01385, AR.24.06329, AR.25.02974 |

**Otras características (mención localizada o general)**

| Característica | Pedidos y ejemplos |
| --- | --- |
| ruedas en cualquier fuente o posición | 102 · AR.23.00014, AR.23.00071, AR.23.00085 |
| tubo | 81 · AR.23.01187, AR.23.01389, AR.23.01853 |
| tensores | 54 · AR.23.00014, AR.23.00071, AR.23.00573 |
| cinta o hebilla | 54 · AR.23.00071, AR.23.00300, AR.23.00573 |
| ventana o tramo de cristal | 54 · AR.23.00621, AR.23.01385, AR.23.01389 |
| mordazas | 41 · AR.23.00573, AR.23.00621, AR.23.01389 |
| ollaos | 39 · AR.23.00071, AR.23.00085, AR.23.03051 |
| abatibles | 36 · AR.23.00014, AR.23.00573, AR.23.00621 |
| tira con ojetes | 25 · AR.23.01994, AR.23.03051, AR.23.04936 |
| velcro | 15 · AR.23.01187, AR.23.02780, AR.23.03402 |
| pasadores | 15 · AR.23.01389, AR.23.01980, AR.23.02049 |
| rotulación o impresión | 13 · AR.23.00014, AR.23.02780, AR.23.03040 |
| solape | 9 · AR.23.01187, AR.24.00904, AR.24.06416 |
| refuerzo | 9 · AR.23.01385, AR.23.06915, AR.24.00523 |
| bolsa de tubo | 8 · AR.23.04166, AR.24.06096, AR.24.06416 |
| cristal sin división indicada | 6 · AR.24.00163, AR.24.05248, AR.25.00055 |
| tira tauliner | 5 · AR.23.06915, AR.24.06096, AR.25.02054 |
| perfil | 3 · AR.23.00014, AR.23.00071, AR.24.06328 |
| cremallera | 3 · AR.23.03051, AR.25.02974, AR.25.05865 |
| atornillado | 2 · AR.23.00071, AR.26.05417 |
| cristal con medidas contrastadas en plano | 2 · AR.23.01980, AR.24.00510 |
| mosquetones | 1 · AR.23.04731 |


### Sin riel · 95 pedidos

**Tipo de bastilla**

| Variante | Arriba | Abajo | Izquierda | Derecha |
| --- | --- | --- | --- | --- |
| normal | 21 · AR.23.00961, AR.23.01504, AR.23.01889 | 10 · AR.23.01853, AR.23.02413, AR.24.05002 | 21 · AR.23.00961, AR.23.01504, AR.23.01889 | 23 · AR.23.00961, AR.23.01504, AR.23.01889 |
| doble | 6 · AR.23.01853, AR.23.02413, AR.24.05002 | 1 · AR.26.02418 | 3 · AR.23.01853, AR.25.03346, AR.26.02939 | 2 · AR.23.01853, AR.26.02939 |

**Medida de bastilla o margen compatible (cm)**

| Variante | Arriba | Abajo | Izquierda | Derecha |
| --- | --- | --- | --- | --- |
| 5 | 17 · AR.23.00961, AR.23.01504, AR.23.01889 | 1 · AR.24.06833 | 8 · AR.23.01889, AR.24.00585, AR.24.01288 | 8 · AR.23.01889, AR.24.00585, AR.24.01288 |
| 4,5 | 2 · AR.25.03085, AR.25.03346 | 3 · AR.23.02413, AR.25.03085, AR.25.03346 | 2 · AR.23.02413, AR.23.04197 | 3 · AR.23.02413, AR.23.04197, AR.25.03346 |
| 4,98 | — | — | — | 9 · AR.23.00961, AR.23.01504, AR.23.06604 |
| 5,02 | — | — | 9 · AR.23.00961, AR.23.01504, AR.23.06604 | — |
| 10 | 1 · AR.24.06833 | 1 · AR.23.01853 | — | 1 · AR.26.02418 |
| 8 | 3 · AR.23.01853, AR.23.04197, AR.26.02418 | — | — | — |
| 2 | — | 1 · AR.26.00744 | 1 · AR.26.00744 | — |
| 9 | 1 · AR.23.02413 | — | 1 · AR.25.03346 | — |

**Fijaciones y remates que se pudieron situar**

| Variante | Arriba | Abajo | Izquierda | Derecha |
| --- | --- | --- | --- | --- |
| ollaos | 12 · AR.23.02413, AR.24.05002, AR.25.03346 | 5 · AR.26.02418, SA.25.00131, SA.25.00145 | 7 · AR.25.03346, AR.26.02939, SA.24.01206 | 6 · AR.26.02939, SA.24.01206, SA.25.00131 |
| ruedas | 14 · AR.23.04197, AR.24.05227, AR.24.06259 | — | 1 · SA.24.01206 | 1 · SA.24.01206 |
| tira tauliner | 9 · AR.23.04197, AR.25.01097, AR.26.00060 | 3 · AR.23.04197, AR.24.05227, AR.25.01097 | 1 · AR.25.01097 | 1 · AR.25.01097 |
| bolsa de tubo | 1 · AR.24.05002 | — | 4 · AR.24.05227, AR.24.06833, AR.25.04427 | 3 · AR.24.05227, AR.24.06833, AR.25.04427 |
| cinta o hebilla | 2 · AR.24.05227, AR.26.02939 | 4 · AR.26.02411, AR.26.02418, AR.26.02939 | 1 · AR.23.04197 | 1 · AR.23.04197 |
| abatibles | — | 5 · AR.25.04381, AR.26.02411, AR.26.02418 | — | — |
| al corte | 1 · AR.26.00744 | 1 · AR.26.00744 | 2 · AR.24.05002, AR.24.06259 | 1 · AR.26.00744 |
| refuerzo | 1 · SA.25.00145 | 1 · SA.25.00145 | 2 · AR.24.06833, SA.25.00145 | 1 · SA.25.00145 |
| mordazas | — | 3 · AR.26.02411, AR.26.02418, AR.26.03210 | — | — |
| atornillado | 2 · AR.23.04197, AR.25.03346 | — | — | — |
| giratorios | — | — | 1 · SA.24.01206 | 1 · SA.24.01206 |
| perfil | 2 · AR.25.03346, AR.26.02939 | — | — | — |
| tensores | — | 2 · AR.25.04381, AR.26.02939 | — | — |
| velcro | — | — | 2 · AR.24.05002, AR.24.06259 | — |
| mosquetones | 1 · SA.24.00642 | — | — | — |
| tubo | — | 1 · AR.25.04972 | — | — |

**Modelo de ollao**

Sin observación con ese detalle.

**Paso nominal de ollao (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 50 | 1 · AR.23.02413 |
| 100 | 1 · AR.26.02939 |

**Separación del centro del ollao al borde terminado (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 2,5 | 3 · AR.23.02413, AR.25.03346, AR.26.02418 |
| 1,5 | 1 · AR.24.05002 |

**Marcas de ruedas**

| Valor | Pedidos y ejemplos |
| --- | --- |
| SAHECO | 6 · AR.24.05227, AR.24.06259, AR.25.01097 |
| TORRES | 2 · AR.23.04197, AR.26.02939 |

**Ruedas simples o dobles indicadas**

| Valor | Pedidos y ejemplos |
| --- | --- |
| simple | 3 · AR.26.01845, AR.26.03821, AR.26.03822 |
| doble | 2 · SA.23.00727, SA.24.01206 |

**Distancia de la rueda extrema a cada lado (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 15 | 3 · AR.24.05227, AR.25.01097, AR.26.02939 |
| 12,75 | 1 · AR.24.06259 |
| 12,8 | 1 · AR.24.06259 |
| 19,8 | 1 · AR.24.06259 |
| 10 | 1 · AR.25.03346 |
| 7,5 | 1 · AR.25.04427 |

**Descuento de caída (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 0 | 25 · AR.23.01504, AR.23.01889, AR.23.02413 |
| -1,5 | 1 · AR.23.00961 |
| 14,5 | 1 · AR.23.01853 |
| 0,5 | 1 · AR.25.03085 |
| -0,5 | 1 · AR.25.04427 |
| 6 | 1 · AR.25.04427 |
| 2 | 1 · AR.26.02418 |

**Descuentos con marca registrada (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| SAHECO · 0 cm | 3 · AR.24.05227, AR.24.06259, AR.25.01097 |
| TORRES · 0 cm | 2 · AR.23.04197, AR.26.02939 |
| SAHECO · -0,5 cm | 1 · AR.25.04427 |
| SAHECO · 6 cm | 1 · AR.25.04427 |

**Descuentos con tipo de rueda registrado (cm)**

Sin observación con ese detalle.

**Descuentos por técnico (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| JAIME · 0 cm | 18 · AR.23.01504, AR.23.01889, AR.23.02413 |
| ALBERTO · 0 cm | 4 · AR.24.01416, AR.24.03782, AR.25.00392 |
| ALBERTO · -1,5 cm | 1 · AR.23.00961 |
| ALBERTO · 14,5 cm | 1 · AR.23.01853 |
| TAMARA · 0 cm | 1 · AR.24.04128 |
| MANUEL BOUZAS · 0 cm | 1 · AR.24.06833 |
| BANESA · 0,5 cm | 1 · AR.25.03085 |
| ALBERTO · -0,5 cm | 1 · AR.25.04427 |
| ALBERTO · 6 cm | 1 · AR.25.04427 |
| JAIME · 2 cm | 1 · AR.26.02418 |

**Descuentos por cliente, combinaciones repetidas (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| TUBERIA Y CALDERERIA, S. L. · 0 cm | 16 · AR.23.01504, AR.23.01889, AR.23.06604 |

**Tramos de lona por unidad comercial, documentados**

Sin observación con ese detalle.

**Medida de solape de borde (cm)**

Sin observación con ese detalle.

**Frente de rollo documentado (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 300 | 2 · AR.23.02413, AR.26.03210 |
| 250 | 2 · AR.26.02939, AR.26.05844 |

**Medida de empate documentada (cm)**

| Valor | Pedidos y ejemplos |
| --- | --- |
| 2 | 2 · AR.23.04197, AR.26.02939 |
| 1 | 1 · AR.26.00744 |

**Otras características (mención localizada o general)**

| Característica | Pedidos y ejemplos |
| --- | --- |
| ollaos | 34 · AR.23.01853, AR.23.02413, AR.24.00257 |
| ruedas en cualquier fuente o posición | 31 · AR.23.01853, AR.23.02091, AR.23.04197 |
| bolsa de tubo | 21 · AR.23.00961, AR.23.01889, AR.24.01288 |
| tubo | 17 · AR.23.00961, AR.23.02091, AR.24.02661 |
| cristal sin división indicada | 16 · AR.24.00614, AR.24.00763, AR.24.02275 |
| cinta o hebilla | 15 · AR.23.02091, AR.24.01519, AR.24.05227 |
| rotulación o impresión | 14 · AR.23.00961, AR.23.01504, AR.23.01889 |
| ventana o tramo de cristal | 11 · AR.24.05002, AR.24.06209, AR.24.06259 |
| mordazas | 10 · AR.23.02091, AR.24.00257, AR.24.01519 |
| abatibles | 9 · AR.23.02091, AR.24.04630, AR.24.05227 |
| refuerzo | 9 · AR.23.02413, AR.23.04197, AR.25.01097 |
| tensores | 9 · AR.24.04630, AR.24.05227, AR.24.05859 |
| atornillado | 5 · AR.25.03085, AR.26.00058, AR.26.00060 |
| perfil | 4 · AR.23.01853, AR.24.06833, AR.25.05415 |
| velcro | 4 · AR.24.05002, AR.25.03085, AR.25.04427 |
| tira con ojetes | 3 · AR.24.05002, AR.24.06259, AR.25.04427 |
| tira tauliner | 2 · AR.23.04197, AR.25.01097 |
| solape | 2 · AR.24.01519, AR.24.05002 |
| pasadores | 1 · AR.24.04630 |
| cristal con medidas contrastadas en plano | 1 · AR.26.05844 |
| mosquetones | 1 · SA.24.00642 |
| giratorios | 1 · SA.24.01206 |

<!-- FIN DE TABLAS DEL SCRIPT -->

### Variantes con evidencia más escasa

- La cremallera aparece en tres pedidos con riel. En AR.25.02974 y AR.25.05865
  el comentario identifica una **puerta** dentro de la lona. La ficha debe
  distinguir una abertura de la fijación de un borde.
- AR.16.02004 menciona cadenas. AR.14.06842 y AR.13.06492 mencionan tubos de
  contrapeso. Son tres pedidos históricos con riel y cuatro líneas. Quedan
  pendientes la posición y la confección de esos lastres.
- AR.26.03821 y AR.26.03822 documentan ruedas simples atornilladas a pletina
  sin suministro de riel. El atornillado de un herraje y el de la propia lona
  son dos configuraciones de fabricación distintas.
- Hay acabados al corte explícitos. Para «sin fijación» hace falta confirmación
  del plano o de OT. Un borde sin rótulo queda como desconocido.

## 7. Reglas y parámetros para validar

| ID | Observación | Consecuencia para el cálculo |
| --- | --- | --- |
| R01 | El ancho del conjunto, el ancho de cada lona y el del riel son medidas distintas. AR.26.05591 mide 270 cm de hueco y el riel mide 270 cm, pero las dos lonas acaban en 140 cm | Guardar ambos anchos y el solape por lado. El corte parte de cada lona acabada |
| R02 | El descuento depende del montaje del riel (segunda vuelta, 04/12, sección 13.1): Saheco directo −3 a −3,5; Saheco soldado a tubo 4×4 o con escuadras, o ruedas dobles, −7; riel Torres −10; ganchos de Equipos Lagos −4; 0 si la medida ya es de la lona | Selector de montaje que propone el descuento. **Iván (04/12): −3 por defecto con Saheco directo, siempre editable** (en el 05863 −3,5 porque midió las ruedas) |
| R03 | La variación por técnico de la primera vuelta se explica por el montaje de cada pedido, no por el técnico | No hace falta tabla por técnico |
| R04 | Sin riel domina la coincidencia entre caída pedida y terminada en las plantas comparables. Persisten casos con diferencias y con ruedas, como AR.25.04427 | 0 cm se puede sugerir tras confirmar que la entrada es medida acabada |
| R05 | Con riel, 4,5 y 9 cm están bien representados y AR.23.01187, AR.23.06538 y AR.23.06749 documentan 10 cm arriba. Sin riel se repite 5 cm arriba y en ambos laterales | La bastilla y el ancho se editan por borde. Mostrar medidas habituales y permitir otras explícitas |
| R06 | Los ollaos de AR.26.05591 llevan 50 cm nominales y 48,66–48,67 cm dibujados. Otros planos indican 70 o 100 cm. Se leen distancias al borde de 1 a 2,5 cm | Diferenciar paso objetivo y separación real. Permitir reparto entre dos posiciones extremas o lista de posiciones |
| R07 | El empate de paños del rollo y el solape al cerrar dos lonas cumplen funciones distintas. Se lee empate de 2 cm y rollos de 250 o 300 cm | Guardar material y ancho útil por bobina, sentido de corte, número de paños y medida de empate. Solicitar revisión cuando no esté claro el tendido |
| R08 | AR.26.05844 tiene cristal central. El DXF acota 286 × 140 con 300 micras y el PDF rotula corte de 285 × 140 con 650 micras | Conservar luz vista, corte y material por separado. Pedir revisión del plano vigente cuando haya versiones que discrepan |

Los descuentos de las tablas son diferencias entre caída comercial y cota
acabada. Se muestran con signo positivo cuando disminuye la caída. Se excluyen
del recuento los pares sin una caída común y los cruces con más de 20 cm de
diferencia. Ese umbral filtra correspondencias dudosas y puede dejar fuera
trabajos especiales. Los cambios de décimas pueden corresponder a geometrías
inclinadas o a cómo se tomaron las medidas.

Los extremos de rueda se miden desde el borde acabado. La marca y el número de
símbolos que se midieron en DXF pueden complementarse con el rótulo. Algunas
vistas solo dibujan parte de las ruedas. Antes de pasar a un pedido se revisan
las indicaciones del rótulo y el número de herrajes.

## 8. Despiece técnico

| Pieza | Posición o función | Dato que hace falta |
| --- | --- | --- |
| Lona principal | Una por tramo de cierre. Uno o más paños de confección | Ancho y caída acabados, bastillas, solapes, material, rollo y despiece |
| Cristal | Ventana, franja central o lona transparente completa | Ancho y alto, posición, espesor, luz vista y cota de corte |
| Riel o perfil | Suspensión superior o estructura | Suministro, marca, sección, largo y número de barras |
| Ruedas y remates | Cabeza de cada lona | Simples o dobles, cantidad por lona, posiciones y compatibilidad |
| Ollaos y cintas de ojetes | Borde o refuerzo | Modelo, paso, distancia a borde y esquinas, cantidad y colocación |
| Velcro, cremallera y solapa | Unión, cierre o abertura | Ancho, largo, cara, mano y zona |
| Tubo, bolsa, varilla o lastre | Sujeción, enrollado o carga | Sección o diámetro, largo, salidas, cierre y lado |
| Cintas, mordazas, tensores, abatibles, pasadores y mosquetones | Sujeción o recogida | Cantidad, posición, longitud y herrajes compatibles |
| Refuerzo y rotulación | Borde, caras o área interior | Lado, medidas, cara y material o arte |

Las referencias comerciales y las piezas reutilizadas deben figurar en la
ficha. Falta validar la correspondencia con los artículos de stock y las
cantidades de reserva.

## 9. Contraste de reserva

La auditoría usa las líneas comerciales preparadas y la OF consignada en RPS
o el cajetín. Para el primer pedido de prueba hay que cotejar la lista de
materiales con las referencias que salen a taller. Q-CR06 y Q-CR07.

## 10. Formulario y ficha de parámetros

| Campo | Propuesta de valor al abrir la ficha | Opciones y motivo |
| --- | --- | --- |
| Artículo y suministro de riel | Artículo del pedido. Confirmar el suministro | Riel nuevo, existente, del cliente o sin riel. En sin riel se mencionan ruedas en 31 pedidos de 95 |
| Medida principal y tipo de entrada | Ancho y caída sin rellenar. Elegir hueco o medida acabada | Un ancho, dos anchos si hay inclinación y caída a izquierda y derecha. Mostrar por separado medidas acabadas y de corte |
| Número de lonas | Una, editable | Configuración por tramo, orden de montaje, lado fijo y lado de unión. El solape se introduce por borde y se revisa el ancho resultante |
| Bastilla superior | Con riel, sugerir normal 4,5. Sin riel, sugerir normal 5 | Hay más menciones de normal que de doble. Confirmar 8, 9 o 10 cuando la rueda, la fijación o el refuerzo lo pidan |
| Bastilla inferior | Con riel, sugerir normal 4,5. Sin riel, pendiente hasta elegir remate | En con riel se leen 25 pedidos a 4,5. Sin riel hay bastilla, al corte, bolsa y opciones de sujeción |
| Bastilla lateral | Pedir confirmar los dos lados | Opciones normal, doble, especial y al corte. Ofrecer 4,5 y 9 con riel y 5 sin riel como medidas frecuentes. Permitir copiar o invertir lados |
| Fijación por borde | Ruedas arriba si se confirma suspensión. Los demás lados requieren elección | Varias fijaciones por lado. Rueda, ollao, tira de ojetes, velcro, tubo o bolsa, cinta, mordaza, atornillado, cremallera de borde, mosquetón, carga o sin fijación |
| Ollaos | Proponer 50 cm de paso editable cuando se eligen. Modelo y distancia por confirmar | Tipo o referencia, extremos, distancia perpendicular, paso o posiciones. Los 2,5 cm y N14 LP quedan como sugerencia del ejemplo conocido, pendiente de OT |
| Ruedas | Saheco como primera sugerencia si se suministran. Cantidad y clase por confirmar | Torres, Klein, otras. Entrada por cantidad o reparto. Sugerir 15 cm de extremo cuando no haya otro condicionante, editable por lado |
| Descuento de caída | Con riel, pedir confirmar. Con medida acabada, empezar en 0 | Mostrar resultado y equivalencia con el hueco si consta. Evitar aplicar dos veces el descuento cuando ya viene incluido |
| Material y rollo | Material del pedido si se identifica, bobina por confirmar | Calidad, color, gramaje o espesor, ignifugación y ancho útil. Ofrecer 250 y 300 cm cuando existan para ese material |
| Empate y solape | Se configuran cuando la lona los necesita | Empate inicial de 2 cm como propuesta. Solape, lado, ancho, cara y material editables. AR.26.05591 usa 5 cm en los dos lados del centro |
| Ventana, abertura y acabados adicionales | Añadir según el pedido | Tipo de ventana, posición, medidas, material y espesor. Área transparente completa, recorte, puerta con cremallera, refuerzo, rotulación y accesorios |

Con y sin riel comparten el formulario de lona y de bordes. El suministro del
riel, la suspensión y los herrajes pueden variar independientemente. Las
opciones por defecto son propuestas editables que OT debe ratificar.

## 11. Dibujos, imágenes y lectura en taller

| Vista | Contenido que debe quedar visible | Caso de contraste |
| --- | --- | --- |
| D01 · Lona acabada | Orientación, ancho y caídas, fijaciones, origen de cada posición y contorno visible del cristal | AR.26.05591, AR.23.00071 |
| D02 · Lona de corte | Contorno, márgenes por borde, unión de paños, corte de cristal, material y bobina | AR.26.05591, AR.26.05844 |
| D03 · Conjunto | Identificador de cada lona, lado fijo, centro, solape, riel y accesorios | AR.26.01979, AR.26.05422 |

## 12. Casos y pruebas

| ID | Pedido | Contraste |
| --- | --- | --- |
| V01 | AR.26.05591 | Dos lonas de 135 × 300 pedidas, 140 × 297 acabadas y 153,5 × 306 cortadas. Bastillas 4,5 y 9. Siete ollaos N14 LP a 2,5 cm del borde, con centros de 2,5 a 294,5 cm de distancia desde abajo. Tres ruedas Saheco por lona a 10 cm del lado exterior, a 15 del interior y una en medio. Rollo 250 cm, empate de 2 cm, cintas de 40 cm |
| V02 | AR.26.05863 | RPS indica 363 × 315 y «+10 cm» sin aclarar el eje. Iván indica 4,5 cm arriba y abajo, 10 cm en lado atornillado, doble en la unión y 3,5 cm de caída. Sin plano en el corpus. Las indicaciones de OT se conservan aquí y quedan fuera de las frecuencias del plano |
| V03 | AR.23.00014 | 800 × 510,5 pedido, 800 × 507 terminado, 818 × 520,5 cortado. 15 ruedas superiores Saheco. Cintas con carracas y abatibles abajo |
| V04 | AR.23.00071 | Cortina de rejilla de 710 cm con dos caídas terminadas, 146 cm a la izquierda y 277 cm a la derecha |
| V05 | AR.26.02939 | Artículo sin riel. PDF de lona 1000 × 498, once ruedas Torres arriba, tira tauliner y ollaos laterales cada metro |
| V06 | AR.26.05422 | RPS da un conjunto. DXF dibuja dos lonas A de 692,5 × 409 y rotula once ruedas Saheco por lona |
| V07 | AR.26.05844 | Se mantienen las dos lecturas del cristal de la cortina motorizada. Confirmar el plano vigente antes de cortar |

Pruebas dirigidas del analizador en
[lectura.test.mjs](../../scripts/cortina-riel/lectura.test.mjs).
La comprobación de corpus vuelve a generar los casos y las tablas partiendo
de los originales.

## 13. Discrepancias y decisiones con Iván

Las preguntas Q-CR01 a Q-CR07 están en
[dudas abiertas](./dudas-abiertas.md#cortinas-de-lona-con-riel-y-sin-riel).
Cubren significado de las medidas, descuento, vista y bastillas, reparto de
ollaos y ruedas, solape y velcro, suministro, y corte de cristal y de bobina.

Respuestas de Iván (04/12/2026):

- **Medidas (Q-CR01).** Unas veces dan el hueco y otras la lona. La ficha
  lleva un selector «medida del hueco / medida de la lona».
- **Descuento (Q-CR02).** Se miró en pedidos (13.1). Por defecto −3 con riel
  Saheco directo, editable en cada pedido.
- **Lados (Q-CR03).** El dibujo de la lona se ve por el derecho (la cara
  buena); de ahí salen izquierda y derecha. El corte rotula DERECHO o REVÉS.
- **Ruedas (Q-CR04).** Las posiciones las pone la oficina. Si la lona va fija
  a un lado, la rueda de la punta va a 15 cm y el resto repartidas desde el
  lado fijo. Si no va fija a ningún lado, repartidas.
- **Solape (Q-CR05).** Como el 05591: 5 cm más en cada lona en el lado de la
  unión; da igual cuál monte encima.

### 13.1 Segunda vuelta: descuento y orientación (04/12)

Script: [descuento.mjs](../../scripts/cortina-riel/descuento.mjs). Compara la
caída pedida en RPS con la cota (DIMENSION) terminada más cercana por debajo
(hasta 12 cm) en los DXF de 2023-2026. 114 lonas con riel medidas. Después se
leyeron los rótulos de riel y ruedas de los planos que se salían.

| Montaje según el rótulo del plano | Descuento | Casos | Ejemplos |
| --- | ---: | ---: | --- |
| Riel Saheco directo a techo o pared, ruedas simples | 3 a 3,7 | ~30 (15 en 3) | AR.26.05591, AR.23.00014, AR.25.05257 |
| Riel Saheco soldado a tubo 4×4 o con escuadras | 7 | ~8 | AR.26.00363, AR.26.00197, AR.25.05258, AR.24.03964 |
| Ruedas dobles Saheco | 7 | 4 | AR.26.05491, AR.26.05219, AR.24.03293 |
| Riel Torres (riel 40) | 10 | 2 | AR.23.01853, AR.24.06833 |
| Equipos Lagos, ganchos corazón y eses | 4 | 16 lonas | AR.26.03116, AR.25.02122 |
| Medida ya de la lona | 0 | ~6 | AR.26.00232, AR.24.06329 |

AR.26.02342 y AR.26.01979 (Fernández Cabado) dan 7 y el plano solo dice
«ruedas Saheco»; ese cliente suele llevar dobles. Quedan sueltos sin explicar
(4, 6 y 9 cm), menos de 15 lonas.

Rótulos de ruedas: se repite «primeras a 15 cm de las esquinas, resto
repartidas cada 50 a 63 cm» (AR.26.00197, AR.25.02678); también 10 y 20 cm.

Orientación: «REVÉS» rotulado en 150 pedidos y «DERECHO» en 85 (en el
05591, en el corte). «LONAS VISTAS POR DERECHO» en AR.26.00271 y AR.23.04197.

### 13.2 Dudas de implementación

- **Q-CR08 · Selección de bobina.** El diseño prevé comparar rollos. El
  optimizador de Puertas coloca las piezas en el ancho configurado en la
  ficha. ¿Qué bobinas disponibles y qué criterio de desempate debe usar si
  varias dan el mismo consumo? Para el 05591 y el 05863 se usa el rollo de
  250 cm de sus datos de contraste.

- **Q-CR09 · Cantidad y tramos en RPS. Contestada el 04/12.** Los casos de
  cantidad 2 que dicen «DOS TRAMOS FIJOS DE 500 × 195» son dos lonas. No hay
  casos reales de «EN N TRAMOS» con cantidad mayor que uno. Se conserva el
  aviso por si aparece una línea así.
- **Q-CR10 · Lona de stock en RPS. Contestada el 04/12.** Se copia lo que
  indica RPS sobre la lona y la oficina elige la bobina en la ficha.
- **Q-CR11 · Cara de corte. Contestada el 04/12.** En el rollo se corta por
  el revés si hay rayas, letras u otras marcas de rotulador que quedarían
  visibles en la lona acabada. Las piezas y sus marcas se dibujan en espejo
  respecto a la vista por el derecho. Los puntos de los ollaos quedan
  tapados al colocarlos, así que los cortes del 05591 y el 05863 salen por
  el derecho.
- **Ollaos de la unión del 05863. Confirmado el 04/12.** Se mantienen de
  2,5 a 247,5 cm desde abajo, incluido el último, aunque quede cerca del
  empate.

## 14. Entrega y reproducción

Desde la raíz del worktree, con Node y las dependencias del repo instaladas.

```powershell
$corpus = 'C:/Users/ivan.sanchez/Documents/Proyectos DEV/toldos-testar/tmp/riel/corpus'
node scripts/cortina-riel/estudiar.mjs "$corpus" docs/modelos/cortina-riel-casos.json
node scripts/cortina-riel/resumir.mjs docs/modelos/cortina-riel-casos.json
```

El lector admite años inicial y final como dos argumentos opcionales después
del destino. La segunda orden imprime las tablas de §6. Las menciones
históricas de lastre se contrastaron aparte y quedan fuera de esos recuentos.
La siguiente revisión de OT puede empezar por AR.26.05591, AR.26.05863,
AR.26.02939 y AR.26.05844 antes de cerrar campos y referencias de reserva.

# Plano de oficina del faldón lateral · diciembre de 2026

Medidas del modelo en cm. Comparación con el DWG web de AR2605652 del 11/12.
Se convirtieron con ODA las dos plantillas y los DWG de nueve pedidos del
[censo](faldones-auditoria-2026-12.json). Se cruzaron 14 laterales (10 de
2026) con sus hojas de visita, sin contar frontales, copias de trabajo ni
ejemplos heredados. En AR2601308 se usó el DWG de 2026, en AR2603626 el
sufijo «_faldon» de TOLDOS. Iván figura en AR2603365 y AR2602011.

## Qué miden las líneas amarillas

En las dos plantillas, ejemplo BASE, 10BEA y 10BEB comparten el tornillo.
Desde el bajo de pared (0, 0), hacia la carga, van de (0, 0) y (0, 220)
a (230, 220). El eje del R4 queda en (8, 294,77). El ejemplo de la captura
(230,3 de pendiente) es distinto. Tiene diagonal 12F8B, centro a centro
12F8A, separación 8 y subidas de 4 y 3. No tiene la horizontal completa.

Barrido auxiliar de los JSON de oficina del censo, con OF admitida de faldón
o cambio de tela. Se buscaron centros R4 distintos por DWG dentro de una
ventana de papel, con arco de radio entre 9 y 12 a menos de 25 cm y referencias
cercanas o trazos de obra. Se contaron segmentos de dos vértices en
`vent-pre-noimpr` con salida mayor de 50 cm, desde la zona de pared
(±45 del eje) hacia la carga. Para la diagonal se exigió subida mayor de
45 y para la pareja un extremo común (X al cm, Y a la centésima).
Son candidatos geométricos, no un recuento de piezas entregadas.

| Año | Ambos | Solo diagonal | Solo horizontal | Sin pareja identificable ni raya aislada |
|---|---:|---:|---:|---:|
| 2026 · 30 | 18 | 7 (1308 ×2, 1478 ×2, 2011 ×2, 2930) | 2 (3626) | 3 (0303, 1330, 2335) |
| 2025 · 38 | 17 | 4 (2085 ×2, 2986, 4644) | 2 (5281, 2825) | 15 (0926, 1208 ×2, 1262, 1829 ×2, 3721 ×4, 4802, 5281, 6012 ×2, 6359) |

Cruce manual. H = MEDIDA DESDE PARED, horizontal a la altura del tornillo.
D = DIAGONAL, desde la base indicada hasta ese tornillo. C = MEDIDA DESDE
CENTRO A CENTRO, entre eje de enrolle y tornillo. Longitudes CAD redondeadas.
Las tres son continuas, ACI 51, visibles en CAD, excluidas al imprimir.

| Pedido · página del escaneo | H | D | C y particularidades |
|---|---|---|---|
| AR2602384 A · 2 | 245,6 | 317,5 | E99F/E9A4. Subida 207,5 − 6,29. |
| AR2603365 A · 2 | 377 | 430 | 173B9/173BA. Saliente 4, base de D 373, subida 213,94. H duplicada en 1760E. |
| AR2603868 · 1 | 240 | 312 | D arranca en el suelo, 12 por debajo del bajo. |
| AR2601947 · 3 | 272 | 336 | C 281. Perla Box. |
| AR2602011 · 2, dos manos | — | 278 | C 160,4 en ambas. D y C también acotadas en verde. |
| AR2601308 A/B · 3/2 | — | 200 / 198 | A conserva C 179 y diagonal auxiliar de 101 a la mampara. Anchos de tela 127/126. |
| AR2603626 · 3, dos manos | 260 / 259 | solo cotas 348 / 347 | Dos POINT en carga. H de la primera a +3 del punto. Capa cotas apagada. |
| AR2502825 · 2, dos manos | 231 / 225 | 326 / 326 | Primera D y ambas H acotadas sin imprimir. La segunda D termina 2,87 por encima de H. |
| AR2506012 · 3, dos manos | — | — | Solo C, 202,5 / 199,1 aprox. |

En 2026 hay 8/10 con raya D, 6/10 con H y 4/10 con C. El punto de carga
no lleva círculo en ninguno. No se rotulan H, D o C con su nombre.

## Comparación con el 5652 antes del cambio

| Elemento | Oficina | Web anterior |
|---|---|---|
| H y D | Mismo tornillo, independiente del ancho de tela. H parte de pared, D del bajo o saliente. | FALTA H. IGUAL D en A y B. |
| Enrolle | R4 en 10/10, 8 en marca 1, 3365 en referencias 6 y 1947 en ROTULADOR 1. | IGUAL en marca. |
| Corte y dobleces | Continuos, blanco 7 y rojo 1. Arco R10 en 9/10, R10,79 en 1947. Capas corte/marca o DISCO1/ROTULADOR (3365, 1947 y mezclas en 2011 y 3626). | IGUAL corte/marca. |
| Terminado | Continuo magenta 6, referencias o DISCO2. | DISTINTO a trazos. |
| Ventana | 8/8 de 2026 con ventana, hueco rojo marca y solape exterior 2 por lado en ejes 23, JIS_02_1.0 a escala 1. | IGUAL geometría, DISTINTO escala 0,035. |
| Remates | MTEXT texto 106, 7 o 10 de alto, E.T.FALDÓN sobre la pendiente con su giro, B.N.(4) por fuera a 90° en los lados y paralelo al bajo debajo. | DISTINTO dentro. La web adapta la altura al A4. |
| Tiras | En ambas plantillas 1302A/B y 12FA8/9, marca roja a 6 en pared y 16 en bajo. Segunda línea a +7,5 en referencia-1 11, flecha central de 3 hacia la marca. T.O interior y T.ORELLA(3OLLADOS) sobre la línea. En 2384 y 3365 se omite la cifra, 2011 omite flecha, 1947 lleva 20 y 3626 usa marca para la flecha. | FALTA detalle de pared, segunda línea y flechas. IGUAL 16 y cantidad de la ficha. |
| Cotas verdes 3 | XERAL horizontal del ancho terminado en 10/10 y vertical hasta eje en 10/10. Separación, 3 desde el borde del R4 y 13 bajo el círculo en BASE y 1308, 2384, 3365, 3868. XERAL 5 para detalles, XERAL en 3365. Frente hasta carga y +3 cuando coincide con la tela (2384, 3868). | FALTAN ancho, eje y detalle estándar. SOBRA pendiente alineada sistemática (sí en captura, no en 2384 ni 3365). |
| Cotas de ventana | Márgenes horizontales y altura. Desde el bajo hasta el hueco, 70 en 2384, 3365 y 2011. Cota 16 independiente. | DISTINTO 16 + 54. |
| Identificación | Letra interior en 1308, 2384, 3365. Materiales y cristal en corte. Cajetín con pedido, cliente, OF, técnico, revisión, fecha y hoja. | SOBRAN título repetido y cristal duplicado en alzado. IGUAL datos principales del cajetín, sin revisor asignado. |
| Refuerzo | Arcos auxiliares en ejes con radios distintos (28,5 en 2011, 29 en 3365, 30 en 2384). | FALTA si lo pide el montaje. Pendiente de especificación, no ordenar refuerzo ni asignar radio por defecto. |

**Aplicación a AR2605652, hoja 2.** Con X desde pared hacia fuera e Y desde
suelo, A une (0, 208), (0, 10) y (28, 0) con (209, 208). Las diagonales
miden 287,90 y 275,73 frente a 288 y 271 en la hoja. B une (0, 212)
y (0, 0) con (185, 212), D = 281,37. Los ejes están en (10, 249) y
(10, 253). Según la [corrección de Iván](faldones-tiras-2026-12.md) del
14/12, 128 y 100 son los anchos **abajo**. El delantero llega al tornillo.
Desde el cruce amarillo se suben 3 cm en vertical, también con el delantero
inclinado. La tangente rosa al tubo R4 arranca en (209, 211) y (185, 215).
H queda como referencia amarilla, sin cota.
Los márgenes se miden en la base de la ventana a 70 sobre el bajo, donde
el delantero está más cerca. Se reduce la escala de trazos a 0,035 para
reconocer todo el solape. En pared quedan el doblez y T.O, sin las dos
paralelas auxiliares de la plantilla. La flecha de oreja queda en el bajo.

La ficha conserva los avisos de diagonal y entre centros sin ajustar las
medidas de obra. No distingue todos los orígenes auxiliares
de visita (suelo separado del bajo, mampara), ni trae revisor ni un
refuerzo de esquina definido. No se deducen de estos ejemplos.

En el plano corregido se dibuja H siempre. Por indicación de Iván se
añaden solo las diagonales de la hoja, incluida «centro a centro» desde
la tangencia superior del R4 hasta el tornillo. Esta última mide 203,1 en A
y 179,7 en B. La rosa parte 3 cm más arriba. Las rayas van en amarillo
sin imprimir y sus cotas alineadas XERAL en verde, con la longitud real.
La ficha avisa si la diferencia supera 2 cm. Se abren huecos en los trazos
verdes donde se cruzarían con las rayas de obra o con otras cotas del alzado.
Se conserva la cota útil de 221 en el encuentro a medida de A junto a los
239 hasta el eje. En el lateral manual se mantiene el cristal acotado aparte
porque no hay vista de máquina. El cajetín y la distribución de las vistas
siguen el formato A4 de la web. En el de oficina hay también montajes con
dos manos en una sola presentación (AR2602011).

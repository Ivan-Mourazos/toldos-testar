# Lona piscina de PVC · reglas del histórico

## Cobertura

Se buscaron los **670 pedidos** de PVC del [estudio de RPS](piscinas-casos.md).
Se revisaron las carpetas anuales de Oficina Técnica y sus subcarpetas,
incluida la numeración de la serie N. Se localizaron **456 DWG de 444
pedidos** y se convirtieron los 456 a DXF. Quedaron **226 pedidos sin DWG
identificado**. En 2024–2026 hay dibujo para **89 de 109 pedidos**. Dos
coincidencias de nombre en «PISCINAS BURBUJAS» quedaron excluidas porque
su dibujo solo tiene cotas o un contorno y no identifica el material PVC.

| Año del pedido | Pedidos del estudio | Pedidos con DWG | DWG / DXF |
| --- | ---: | ---: | ---: |
| 2003 | 2 | 0 | 0 / 0 |
| 2004 | 1 | 0 | 0 / 0 |
| 2005 | 2 | 0 | 0 / 0 |
| 2006 | 2 | 0 | 0 / 0 |
| 2007 | 3 | 0 | 0 / 0 |
| 2008 | 46 | 10 | 10 / 10 |
| 2009 | 37 | 11 | 11 / 11 |
| 2010 | 44 | 9 | 10 / 10 |
| 2011 | 32 | 6 | 6 / 6 |
| 2012 | 25 | 6 | 6 / 6 |
| 2013 | 24 | 17 | 18 / 18 |
| 2014 | 17 | 13 | 13 / 13 |
| 2015 | 19 | 14 | 15 / 15 |
| 2016 | 25 | 24 | 24 / 24 |
| 2017 | 26 | 24 | 25 / 25 |
| 2018 | 22 | 17 | 17 / 17 |
| 2019 | 27 | 24 | 24 / 24 |
| 2020 | 54 | 44 | 49 / 49 |
| 2021 | 57 | 52 | 54 / 54 |
| 2022 | 59 | 48 | 49 / 49 |
| 2023 | 37 | 36 | 36 / 36 |
| 2024 | 42 | 39 | 39 / 39 |
| 2025 | 37 | 27 | 27 / 27 |
| 2026 | 30 | 23 | 23 / 23 |
| **Total** | **670** | **444** | **456 / 456** |

Se recuperaron candidatos de contorno terminado en **373 DXF**, parejas
de contorno terminado y corte en **277**, y la disposición de bandas en
**194**. El resto incluye expedientes con solo cotas o una parte del
planteamiento, copias de trabajo, patrones y planos con capas distintas.
Cada contraste usa solo los pedidos que permiten comprobar su condición.
Los doce pedidos con más de un plano cuentan una vez y las geometrías
incompatibles se excluyen del contraste automático. Los extractos por
DXF conservan todas las versiones, los candidatos y los campos sin
lectura. Hay **418 pedidos con DXF, una sola OF PVC de una unidad y
movimiento de materiales**. Para comparar artículos entre sí se usaron
las **571 OF**, incluidas las **554 con movimiento**, con independencia
de si aparece su dibujo. El historial suma cantidades con signo de las
imputaciones y conserva las unidades de cada artículo. Una suma sin
movimiento del artículo se lee como ausencia en esa OF.

Las tablas cuentan «cuadran / no cuadran» sobre los casos evaluables.
Para el desplazamiento del contorno se admiten 2 mm por lado, para
solapes 1,5 mm, para largos geométricos de paño 1,5 cm y para metrajes
imputados 0,15 m. Los recuentos de piezas son exactos. El metraje
geométrico se compara solo cuando se pudo medir el desarrollo y la OF
usa el mismo ancho de rollo.

## Corte, bastilla y refuerzo

| Regla o hipótesis comprobada | Casos | Cuadran / no cuadran | 2024–2026 | Cómo aplicarla |
| --- | ---: | ---: | ---: | --- |
| Bastilla de **4,5 cm por lado** desde la lona hecha | 241 | **169 / 72** | **63 / 11** | Usarla como valor inicial de bastilla normal actual, con margen por borde para remates especiales. |
| Bastilla de 5 cm por lado | 241 | **45 / 196** | **1 / 73** | Frecuente antes de 2016. Todavía aparece en el expediente AR.26.05423. |
| Solape de soldadura de **2 cm** entre paños contiguos | 187 | **184 / 3** | **72 / 0** | Ancho útil de avance = ancho de rollo − 0,02 m. Los tres solapes de 2,4–2,5 cm son de 2008–2009. |
| Número de paños en rectángulo = techo de (ancho que se cubre − solape) / (rollo − solape), mínimo uno | 112 | **112 / 0** | **41 / 0** | El primer paño dispone del ancho nominal. El último se puede cortar al ancho restante. |
| Largo de cada paño rectangular = largo en ese sentido del contorno de corte | 89 | **89 / 0** | **39 / 0** | Añadir 10 cm después del contorno de corte da **0 / 89**. |
| Largo del paño = largo en ese sentido de la lona hecha + 9 cm | 81 | **80 / 1** | **35 / 0** | Son dos bastillas de 4,5 cm. AR.16.05458 lleva 5 cm por extremo y da 10 cm. |
| Paños paralelos al lado corto | 112 | **110 / 2** | **40 / 1** | Es el sentido habitual. Las dos excepciones medibles son AR.09.00208 y AR.26.05434. |
| El sentido elegido da el menor ML rectangular teórico | 112 | **81 / 31** | **27 / 14** | Comparar ambos sentidos. La elección real también admite mantener el sentido habitual. |
| Metros de desarrollo dibujado = ML imputados al mismo ancho | 95 | **50 / 45** | **25 / 19** | El plano da el desarrollo y RPS recoge las salidas y correcciones. Mantener ambos valores. |
| Separación de la línea cerrada de refuerzo al borde hecho = 40 cm | 10 DXF | **3 / 7** | **1 / 0** | La capa también tiene trazos de función distinta. Tomar el ancho de la cota o nota de fabricación. |

Los 5 cm cuadran en **35 de 48** comparaciones de 2003–2015,
frente a 6 de 48 de 4,5 cm. En 2016–2020 hay 34 de 47 de 4,5 y
7 de 47 de 5. En 2021–2023 hay 66 de 72 de 4,5 y 2 de 72 de 5.
Entre los márgenes distintos figuran 4,5 cm en tres lados y 12 cm en
el cuarto (AR.24.05337), 4,5 cm en dos lados y cero en los otros
(AR.25.03366), y el contorno auxiliar a 1 cm en el expediente con
baquetón AR.24.05454. La función de algunos contornos auxiliares
queda indeterminada si el plano carece de cota de remate.

Los 89 cortes rectangulares medidos incluyen 72 de rollo de 2,50 m, 8
de 2,20, 8 de 3,00 y un marco de 2,505 m. El resultado de margen cero
sobre corte se mantiene en los cuatro grupos. La medida del corte y la
lona hecha explica los 9–10 cm habituales. En AR.26.05269 la línea de
refuerzo queda a 40 cm del borde hecho, con nota «refuerzo de 35 cm a
continuación» de la bastilla y cotas REF. (40). La lectura concuerda
con 35 cm de refuerzo útil más el remate perimetral en ese expediente.

- **AR.26.04000.** Cinco paños dibujados de **5,59 m**, exactamente el
  lado de corte, frente a los **5,50 m** de la lona hecha. El quinto
  tiene 0,67 m de ancho. El desarrollo suma **27,95 ML250** y RPS
  lleva **22,40 ML250**, casi cuatro paños completos (22,36 m).
  Aprovechar el quinto en un retal es compatible con los números.
  El movimiento de RPS no identifica su procedencia.
- **AR.26.05434.** Rotula **44,10 ML** en el sentido corto
  (6 × 7,35 m) y **38,90 ML** en el sentido largo (3 × 12,97 m
  = 38,91 m). El despiece gira los paños. Los 39,30 ML250 imputados se acercan
  a los 38,91 ML del plano girado, con 0,39 m de diferencia. El ahorro
  dibujado es de unos **5,20 m**.
- **AR.26.05269.** El cuerpo da **19,04 ML250** de paños y hay
  **20,90 ML250** imputados. El desarrollo muestra líneas de corte de
  tiras separadas del cuerpo y se pide refuerzo. El expediente explica
  que hay corte adicional. Queda sin asignar el origen concreto de
  los 1,86 m de diferencia.

## Amarres y materiales

| Regla o hipótesis comprobada | Casos | Cuadran / no cuadran | 2024–2026 | Cómo aplicarla |
| --- | ---: | ---: | ---: | --- |
| Puntos = marcas circulares identificadas junto al borde hecho | 190 | **148 / 42** | **51 / 7** | Si el recuento difiere del texto, comprobar patrón, esquinas y piezas aparte. |
| Por lado = techo(lado hecho / 0,70) − 1 entre esquinas. Sumar cada esquina una vez | 141 rectángulos | **50 / 91** | **19 / 17** | Paso inicial de 70 cm para estimar. Dar prioridad a las posiciones del plano y al paso especificado. |
| La misma fórmula a 70 cm coincide lado por lado con las marcas | 98 rectángulos con cuatro esquinas | **45 / 53** | **19 / 12** | Con 60, 65 y 75 cm hay respectivamente **8, 9 y 8** aciertos sobre esos 98 casos. |
| Fórmula con el paso escrito en la hoja | 9 | **6 / 3** | **6 / 3** | Discrepancias en AR.26.05710, AR.26.05521 y AR.24.03422. En este último solo se anotan cuatro carracas y RPS incluye goma. |
| Fórmula a 70 cm para todos los lados de un polígono recto | 53 | **11 / 42** | **5 / 8** | Introducir posiciones por lado, señalar qué esquinas llevan amarre y dejar el patrón para los arcos. |
| Cinta 25 en m = suma de puntos del grupo × (largo indicado en cm + 15) / 100 + 2 m por cinta de tensado anotada | 178 | **13 / 165** | **10 / 51** | Estimación para ciertos planos. Entre los casos con cinta positiva en RPS queda **13 / 160**. Desglosar por largo y contabilizar aparte tirantes y tensado. |
| Piquetes de 25 = puntos con piquete indicados en el plano | 215 | **124 / 91** | **37 / 28** | Contar por tipo de terminal y comprobar los suministros existentes. |
| Pasadores BLS = puntos con piquete indicados en el plano | 215 | **126 / 89** | **44 / 21** | Comprobar si el pasador forma parte del amarre y cuántos se suministran. |
| Un BLS por piquete de 25 en RPS cuando se imputan los dos artículos | 218 OF | **161 / 57** | **56 / 14** | En toda OF con piquetes, incluidas las que carecen de BLS, resulta **161 / 188**. Hasta 2015 hay 78 OF con piquetes y ninguna pareja 1:1 registrada. |
| Hebillas de 25 en RPS = mordazas de 25 anotadas + una de cada cinta de tensado | 239 | **120 / 119** | **39 / 29** | La hebilla de presión es el artículo a contrastar cuando el plano dice «mordaza». Revisar tensado y material aportado para el montaje. |
| Carracas de 25 imputadas = carracas de 25 anotadas | 133 | **92 / 41** | **24 / 12** | Contar esquinas y tirantes largos por separado. En AR.26.04163 hay cuatro de esquina, tres extras y siete en RPS. |
| Carracas de 35 imputadas = cantidad explícita del plano u hoja | 4 | **3 / 1** | **3 / 1** | AR.25.06038 pide tres de 35 y en su OF constan siete de 25. AR.26.05434 sí tiene las cinco de 35. |
| Tornillo y taco sueltos = 1:1 para M10 / para M8 | 127 / 12 OF | **125 / 2 · 12 / 0** | **1 / 0 · 3 / 0** | Para suministro completo, una pareja del tipo elegido por anclaje nuevo. En M8 también existe el artículo de conjunto. |
| Conjuntos M8 imputados = todos los puntos anotados | 159 | **51 / 108** | **20 / 31** | Contar los anclajes nuevos del tipo elegido. Distinguir lo instalado, los abatibles, los tacos de 50 mm y los tirantes. |
| Tira de PVC 45–48 mm = perímetro hecho cuando hay tira imputada | 269 | **77 / 192** | **19 / 45** | El perímetro es la longitud teórica de una vuelta. Hay 133 imputaciones por encima y 59 por debajo de la tolerancia. |
| Goma en m = perímetro hecho | 27 | **0 / 27** | **0 / 5** | Introducir el recorrido y la longitud de suministro. En AR.23.05925 son 40 m frente a 31,60 m de perímetro. |
| Ollaos con goma cada 50 cm, calculados sobre todo el perímetro | 23 | **1 / 22** | **0 / 3** | Usar separación o posiciones del pedido. En 72 OF con goma blanca hay 63 con ollaos y 2 con gancho de piscina. Ninguna reúne las tres referencias. |
| Rejilla acotada y anotada aparece en la OF | 29 | **11 / 18** | **4 / 4** | Puede salir de stock, de rollo o de material aportado. En AR.26.05710 la hoja cita rejilla del cliente. |
| PANPISCINA en ML35 = longitud dibujada | 16 | **11 / 5** | **11 / 5** | El artículo tiene 35 cm nominales. En AR.26.05691, 5,44 ML35 para una franja dibujada de 5,44 × 0,30 m. |
| Sedocrom en ML300 = longitud dibujada de rejilla | 66 | **1 / 65** | **0 / 7** | Se imputa rollo de 3 m. La hipótesis de tiras transversales, ancho × techo(largo/3), da **9 / 57** (2024–2026, **2 / 5**). |

### Cinta de 25 mm

En las 178 OF comparables hay 5 sin cinta de 25 imputada, 61 con varias
filas de cinta, y 160 con cinta positiva que se apartan de la fórmula
(94 por debajo y 66 por encima). Con cinta positiva y manteniendo los
2 m de tensado, los incrementos de 0, 5, 10, 15 y 20 cm por punto dan
3, 9, 8, 13 y 0 coincidencias de 173. Los 15 cm son una práctica
comprobada en algunos expedientes. Confirmaciones en 2026 incluyen
AR.26.05269, AR.26.05710, AR.26.04665, AR.26.04893 y AR.26.04037.

| Pedido | Fórmula / imputado | Qué explica el expediente |
| --- | ---: | --- |
| AR.26.05521 | 30,50 / 32,60 m | Una fila de 28,50 m equivale exactamente a 38 × 0,75 m. La otra es de 4,10 m y el plano anota una cinta de tensado de 2 m. El destino de los 2,10 m adicionales queda abierto. |
| AR.26.05207 | 43,40 / 40,60 m | Los 46 puntos aparecen en dibujo y RPS. Están anotados 75 cm por cinta y tensado de 2 m. Hay una sola fila de cinta. Quedan 2,80 m sin explicar por la fórmula. |
| AR.26.05691 | 20,00 / 18,20 m | La nota manda seguir un patrón en el saliente curvo. Hay 18 marcas recuperadas del dibujo, 24 mordazas anotadas y 25 piquetes/BLS imputados. La combinación real de largos queda sin identificar. |
| AR.26.04163 | 40,00 / 65,00 m | La hoja añade tres tirantes de 25 con un tramo de 6,50 y otro de 0,80 m. Son 21,90 m adicionales y las tres carracas sí aparecen en RPS. Quedan 3,10 m tras sumar esos tramos sin márgenes. |
| AR.26.04000 | 36,50 / 23,90 m | Las 42 mordazas y 4 carracas de 25 constan en plano. Los tres tirantes de 35 y los 38,10 m de cinta de 35 van por separado. La diferencia en la cinta de 25 sigue abierta. |

En cinta de 35, multiplicar las carracas por el largo de una sola
cinta cuadra en **0 de 2** OF con datos completos de esa hipótesis.
AR.26.05434 da 39,75 m frente a 5 × 7,75 m (38,75 m). En
AR.26.04000 hay dos filas de 19,05 m para tres
conjuntos, frente a los 18,90 m de un solo tramo de 6,30 m por
conjunto. El detalle muestra dos tramos por conjunto. Queda por
confirmar el margen exacto de cada tramo.

### Puntos, polígonos y rejilla

Los centros de amarre medidos suelen ir unos **20 mm hacia dentro** del
borde terminado. En AR.26.05269 hay 6 interiores en cada lateral
corto y 12 en cada largo, más cuatro esquinas, con pasos interiores de
66–67 cm. En AR.26.05521 hay 6 en cada corto y 11 en cada largo,
más cuatro esquinas. Los pasos interiores son 63,7 y 70,5 cm aunque la
hoja marca 60 cm. Es el plano el que cierra el número que va al taller.

En el hexágono AR.26.05710 se recuperan **6, 6, 6, 7, 9 y 9**
interiores más seis esquinas, **49 puntos**. El lado de 4,98 m lleva
7 intervalos, con paso interior de 70,6 cm; el techo a 70 cm habría
puesto 8. El escalonado AR.26.05207 da **13, 6, 15, 2, 1 y 3**
interiores más seis esquinas. Los lados cortos de la escalera tienen
su propio reparto. En el patrón curvo AR.26.05691 el dibujo remite
al patrón para la semicircunferencia.

Para los paños de polígonos se vio que se orienta el contorno de corte
dentro de bandas paralelas al sentido elegido, se conserva el solape y
se recortan los paños de los extremos. Al encajar las piezas en rollo
pueden cambiar de posición y giro. En AR.26.05710 hay cinco bandas
de 2,50 m con avance de 2,48 m. Antes de encajar, las proyecciones de
esas cinco piezas son aproximadamente 5,75, 6,56, 8,22, 8,29 y 4,66 m.
En el escalonado AR.26.05207 salen cuatro bandas con proyección de
4,61 m y una de 1,87 m, con un extremo recortado. La suma de
proyecciones previas al encaje mide otra cosa que la extensión de
la primera a la última marca de corte sobre el rollo.

| Polígono o curva | Desarrollo medido en rollo | Imputación ML250 | Cuadra |
| --- | ---: | ---: | --- |
| AR.26.05710, hexágono | 29,79 | 30,00 | No, diferencia de 0,21 m |
| AR.26.05207, escalonado | 19,28 | 19,40 | Sí |
| AR.26.05691, saliente curvo | 11,31 | 11,50 | No, diferencia de 0,19 m |
| AR.26.04893, saliente curvo | 13,23 | 13,35 | Sí |
| AR.26.04037, saliente curvo | 24,73 | 19,70 | No, faltan 5,03 ML en la imputación respecto a la extensión dibujada |

En estos cinco casos revisados a mano, cuadran **2 de 5** a 0,15 m.
En AR.26.04037 el movimiento de lona consta en tres filas de 9,90,
4,90 y 4,90 m. El reparto de esos tramos y la posible procedencia
de retales quedan pendientes de confirmar.

En **249 DXF** pudo medirse una franja candidata, **232** de ellas de
unos 30 cm. La posición se recupera respecto de la esquina de la
envolvente del contorno terminado, con largo y ancho si se distinguen
los bordes. Una franja geométrica puede ser una marca de plantilla.
Por ejemplo AR.26.04000 dibuja 9,50 × 0,30 m y la OF carece de
rejilla; AR.26.05207 dibuja una franja de 7,85 × 0,30 m y solo
aparecen 2,74 ML35 en la OF. AR.26.05710 tiene dos tramos de
unos 4,84 y 4,79 m, de 0,30 m de ancho, con suministro del cliente.
La serie histórica tiene **155 OF** con
SEDOCRAZ15P300 y **24** con PANPISCINA. En 2025 coexisten
ambos formatos. En 2026 se observan 15 OF con PANPISCINA y
ninguna con Sedocrom.

### Rosca y goma

Por fecha de pedido, antes del **01/05/2019** hay 129 OF con una
referencia M10, 12 con M8 suelto y ninguna con conjunto M8. Desde esa
fecha hasta 2023 hay 147 con conjunto M8, 3 con M8 suelto y 2 con
M10. En 2024–2026 son respectivamente 59, 7 y 1. El primer movimiento
de conjunto M8 de la extracción es de **29/07/2019**
(AR.19.03669). El 1 de mayo sirve como referencia de transición.
Los pedidos AR.19N00198 y AR.24.03422 aún tienen parejas M10 y
AR.23.06024 solo tiene diez tornillos M10. En AR.26.05521 la
hoja marca M10 y la OF imputa 38 conjuntos M8. La rosca depende de la
fijación que se va a suministrar. Los dos descuadres M10 1:1,
AR.11.04902 y AR.16.05305, tienen una fila de tacos y dos filas
iguales de tornillos del mismo día. El extracto permite explicar
el doble recuento en RPS, sin atribuirlo a una repetición de taller.

En la goma blanca se observan 56 OF con 8 mm y también diámetros
de 6, 7 y 9 mm. En AR.24.05014 se piden ollaos cada 40 cm sin
ganchos y se imputan 50 m de goma. El formulario distingue además
piquetas de jardín y anclajes ya instalados. Las dos OF históricas
con goma y GANPIS tienen 55 ganchos con 100 y 55 m de goma,
respectivamente. La lectura anterior de hojas da 2 coincidencias
sobre 2 cantidades de ganchos escritas, con la equivalencia del
código San Cristóbal pendiente de confirmar.

## Preguntas para Jaime y Alberto

1. ¿Cuándo se aprovecha un paño estrecho en otro corte o en retal?
   Confirmar el quinto de AR.26.04000 y cómo se anota el encaje
   cuando se giran y juntan paños de un polígono.
2. ¿Los 15 cm de cinta de 25 se añaden siempre al preparar una
   cinta con piquete? Confirmar el tramo de 2,10 m de
   AR.26.05521, el largo servido en AR.26.05207 y la
   pieza corta de los tirantes de 25/35.
3. ¿Cómo se apunta la salida de rejilla Sedocrom, el sobrante de
   goma y la tira perimetral cuando salen de retales o de stock?
   Confirmar también el artículo que corresponde al gancho San
   Cristóbal.

[Inventario por pedido](../../tmp/piscinas-historico/inventario.json) ·
[Geometría por DXF](../../tmp/piscinas-historico/geometria-dxf.json) ·
[Contrastes por OF, regla y época](../../tmp/piscinas-historico/contraste-historico.json).

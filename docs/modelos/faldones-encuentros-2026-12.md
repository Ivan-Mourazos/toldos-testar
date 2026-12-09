# Faldones de fachada · encuentros de confección

Fecha de estudio 09/12/2026. Cotas en cm, salvo las entidades de máquina, en
mm. El cajetín del plano identifica la OF y la revisión. Las cotas del plano
fijan el terminado y los remates. El DXF acredita qué llegó a máquina, incluso
cuando el patrón se giró, se sacó por el revés o cambió respecto al PDF.

## Alcance y fuentes

Del [censo de la auditoría](./faldones-auditoria-2026-12.json) se tomaron todas
las OF admitidas de FALDON y CAMBIOTELAFALDON con CAD, plano publicado o
DXF de corte en el inventario. La búsqueda devuelve **165 OF de 124 pedidos**,
60 pedidos de 2026 y 64 de 2025. Hay fuente de oficina en los 124 y DXF de
máquina en 100 (41 de 2026 y 59 de 2025). Se recuperaron los 124 PDF originales
de pedidos de RPS en lectura. Un PDF de pedido puede contener varios toldos,
revisiones y hojas con medidas referidas a suelos distintos. La OF, la letra,
la mano y los rasgos del patrón son la clave del cruce. Los recuentos de
abajo indican su denominador y su fuente.

Se revisaron primero los casos con discrepancia en la
[validación de máquina](./faldones-validacion-2026-12.md) y los planos de Iván.
En AR2603365 el técnico del plano de faldón es Iván. En AR2602011 su nombre
consta en el cajetín del DWG. El plano de faldón de AR2603626 corresponde a
Tamara, con revisión de Jaime, aunque otro DWG del mismo pedido lleva a Iván.

## 1. Encuentro del lateral con el tubo de enrolle

El patrón habitual tiene un recorte cóncavo en la esquina alta de pared. La
pendiente se toma entre el enrolle y el tornillo de carga. El contorno de
corte superior sigue la tangente de la E.T. y acaba al encontrar la vertical
del recorte. La cota **3** de la anotación del tubo es horizontal y la de
**13** va en vertical desde el punto inferior del círculo. El otro **3**,
encima de la altura del tornillo de carga, levanta la referencia de la E.T.
en ese extremo.

| Regla observada | Cifra | Casos que la cumplen | Excepciones o límites |
| --- | ---: | --- | --- |
| Recorte de cuarto de círculo entre dos rectas a escuadra | R10 | **98 candidatos en 62 pedidos** al exigir tangencia a dos rectas en máquina. **38 en 25 pedidos de 2026**. El filtro reconoce la geometría y puede incluir otros redondeos. | **AR2601947** lleva R10,7857 en ROTULADOR. Otros 7 arcos R10 del barrido carecían de las dos rectas a escuadra recuperables. |
| Círculo de referencia del enrolle, cuando consta junto al arco | R4 en ROTULADOR | **69** de los 98 candidatos con círculo R4 próximo. **60/69**, 26/29 en 2026, sitúan el centro 3 cm hacia el lado de la pendiente y 7 arriba del centro del arco. | Los 9 desplazados son **AR2501208** (2), **AR2503062** (2), **AR2503462** (1), **AR2503968** (1), **AR2602011** (2) y **AR2602161** (1). En 29 candidatos no hay círculo R4 próximo, p. ej. **AR2603365 A** y **AR2603626** (2). **AR2601947** conserva círculo R4 con un arco distinto. |
| Distancia perpendicular de centro de tubo a línea alta de corte | 10, o 10,5 en Soltis con E.T. +6,5 | **61/68** cruces medibles dan 10, incluidos **26/29** de 2026. **AR2603868** da 10,5. Equivale a una referencia tangente a R4 y un aumento perpendicular de 6 o 6,5. | **AR2503582** (2) da 15, **AR2501208** (2) da 16,14 y 16,25, **AR2602011** (2) da 10,33. Los 30 restantes no tienen centro o recta alta emparejables. |
| Ancho del recorte de plantilla desde el corte de pared | separación + aumento pared + 7 | **37 piezas en 26 pedidos** con medida de hoja, remate de oficina y ancho de máquina concordantes. Se enumeran debajo. | **AR2601308 A** corta 11 de escalón en la pared alta, y quedan 12 de ancho visible del recorte. **AR2502825** tiene 25 en una mano y 21 en la otra en la hoja. La segunda pasa a 31 en CAD. Máquina 36,5 y 42,5 con BN4,5. **AR2601947** usa otro detalle. |

| Año | Pedidos y medidas de recorte desde corte de pared | Piezas |
| --- | --- | ---: |
| 2026 | AR2600156, 21,5 (2) · AR2600194, 22 (2) · AR2600303, 29 · AR2601013, 22,5 (2) · AR2601062, 23 (2) · AR2601308 B, 23 · AR2601624, 19,5 (2) · AR2601894, 19 · AR2601937, 22 · AR2602161, 37 · AR2602384 A, 23 · AR2602641, 23 · AR2603365 A, 21 · AR2603868, 20,5. | **19** |
| 2025 | AR2501094, 25 (2) · AR2501436, 23 · AR2502083, 23 · AR2503375, 22 · AR2504233, 19 · AR2504325, 23,5 (2) · AR2504644, 19,5 · AR2505281, 18,5 (2) · AR2505443, 19 · AR2505938, 20 (2) · AR2506012, 23 y 39 · AR2506359, 22 (2). | **18** |

AR2600156 cita Monobloc y carga redonda en la hoja (p. 3). Las dos
separaciones de 10,5 dan R10/R4 y recorte de 21,5 con BN4. AR2503375
también apunta Monobloc, con separación 9 y E.T. con fleje de 6, y el
recorte mide 22. En cambio, AR2501208 anota Perla Box y separaciones 8/0
(p. 2), con R10 y círculo desplazado. Junto al Perla Box de AR2601947,
son dos ejemplos con detalles diferentes dentro de un mismo nombre
de cofre. AR2602011, de Iván, mantiene ancho 21 pero alarga el recorte
hasta 35,14 y coloca el círculo 16,97 por encima del centro del arco.
AR2602161 conserva el ancho de la fórmula y acorta el alto del recorte
a 20,23, con círculo solo 3 por encima del centro del arco. En AR2603626
el ancho baja a 13,5 en cada mano. La casilla de separación queda en
blanco y el DXF omite el círculo. En AR2600762 la hoja da separaciones
12 y 14 y los recortes de máquina miden 25 y 27,5. El margen implícito
del encuentro es 6 y 6,5, respectivamente, con fleje en PVC. El plano
muestra otra preparación de la soldadura. La versión efectiva se guarda
por mano. AR2502986 anota Cuarzo Box y goma elástica de 7 mm. La máquina
mantiene el arco R10 y omite el círculo. Ese 7 mm pertenece a la goma de
anclaje.

El arco va en la capa del contorno del cuerpo, ROTULADOR en acrílico y
DISCO1 cuando el cuerpo se corta a disco. El círculo de referencia se marca
en ROTULADOR aunque el faldón vaya en DISCO1, como en AR2603868. En
AR2603365 A el DWG contiene el círculo y el DXF de máquina conserva el
arco pero omite el círculo. El R4 dibujado representa un diámetro de 8 cm.
Los tubos de 3/8, Ø20 u otras referencias imputadas a la OF pueden pertenecer
a la E.T. o a los herrajes y tienen otra función.

### Cotas y cálculo de la plantilla habitual

Ejemplo **AR2602384 A**, pared a la izquierda tras orientar el patrón. El
origen horizontal es el terminado de pared. El origen vertical del detalle
es el eje del tubo. E99D–E9BA del DWG y 422F, 4230, 4233, 4238–423A del DXF.

```text
                  x=0       9  12    19      x hacia el frente →
                  pared        eje   │
 y= +7,77                            ●╲     corte superior
                                     │ ╲
 y=  0                         ⊙ R4  │  ╲   referencia tangente al R4
 y= −7                     C arco    ●      tangencia vertical
                            R10     ╱
 y=−17  ┌───────────────────●─────╯        tangencia horizontal
        │         │
 x=−4   │ corte   │ terminado de pared (x=0)

        |← 4 →|←──── 12 ────→|← 7 →|
        |←──────── ancho 23 ───────→|

 C arco = (9, −7). El tramo horizontal desde el corte de pared
 mide 13. El tramo vertical de la punta mide 14,77.
 Del bajo del círculo (y=−4) a la base del recorte (y=−17) hay 13.
```

En coordenadas de la pieza, llamar **S** a la separación, **P** a la distancia
horizontal hasta el tornillo de carga y **H** a la altura del eje sobre el
origen vertical común. El eje está en (S,H). Para el detalle estándar:

1. Construir la recta superior terminada tangente por encima del círculo de
   R4 y por el punto de carga (P, hCarga + 3). Si m es la pendiente de
   caída hacia carga, cumple
   `hCarga + 3 + m × (P − S) − H = 4 × √(1 + m²)`.
2. Desplazar esa recta perpendicularmente por el aumento de E.T. e. La
   raya de doblez queda a 2e perpendicular del corte, cuando se exporta.
   Cortar la pendiente en x = S + 7. La punta queda sobre el eje
   `(4 + e) × √(1 + m²) − 7m`. El alto del recorte hasta su base es esa
   subida **más 17**, con R10 y centro (S − 3, H − 7). En producción
   medida la punta sube **7,77** (AR2602384 A), **8,11 / 8,00**
   (AR2601308 A/B), **7,86** desde el eje virtual de plano (AR2603365 A)
   y **8,25** (AR2603868).
3. Llevar la horizontal del arco al borde de corte de pared. Un escalón,
   retranqueo o tramo de fleje cambia dónde acaba esa horizontal. Refuerzo
   de la esquina según plano. Las dos manos se obtienen reflejando el
   detalle con el derecho/revés indicado en el patrón.

La hoja aporta los orígenes. **SEPARACIÓN** fija la posición del eje en X.
**MEDIDA DESDE PARED** fija el alcance horizontal hasta la carga o hasta el
elemento anotado en obra. **MEDIDA DESDE CENTRO A CENTRO** es la distancia
inclinada del eje al tornillo. Con alturas medidas desde un mismo nivel
permite comprobar `D² = (P − S)² + (H − hCarga)²`. Por ejemplo, AR2501094
apunta 234, separación 12, 258/205 y 230 centro a centro. La comprobación
da 228,2. Para AR2601947, 272, 295/206 y 281 darían separación 5,47 desde
un nivel común, frente a 8,55 en CAD. **DIAGONAL** tiene un origen distinto
(suelo/pared, mampara o saliente marcado en el croquis) y se comprueba desde
ese punto. Si el origen es dudoso hace falta la cota horizontal.

La **ALTURA DEL FALDÓN** mide desde eje a bajo de tela en el lado recogido.
La **ALTURA DESDE SUELO** fija la cota de instalación desde el nivel de
medida. Si el bajo está inclinado o apoya sobre una mampara, conservar su
nivel en ambos extremos. En **AR2601947 Perla Box**, hoja p. 3, la casilla de
separación está en blanco. La oficina usa **8,55** desde el terminado de
pared al eje, **11,45** entre tangencia vertical y el punto 4 cm hacia la
pendiente respecto del eje, y **6,5** desde el bajo del círculo a la base
del recorte. Son **28,00** de ancho de recorte incluyendo BN4, con la base
**10,5** por debajo del eje y la punta **14,47** por encima (alto de
recorte **24,97**). Su perfil y el gancho adaptado quedan
documentados. El caso acredita una variante de montaje. Hace falta otro
cruce controlado para asignar el recorte por el nombre del cofre o por un
diámetro de catálogo.

### Por qué salen bajas las cajas

Punta y referencia inferior son cambios distintos. Estas cifras miden
desde el punto de corte más bajo de cada DXF orientado. La descomposición
usa `eje sobre corte más bajo + punta sobre eje`.

| Pedido | Hoja y plano | Descomposición del DXF en cm | Diferencia de altura web |
| --- | --- | --- | ---: |
| **AR2602384 A** | Hoja p. 2, separación 12, pared 245,6, cota trasera 309. Plano -10, altura delante 207,5 y arranque de E.T. 3 por encima. El bajo sube hacia pared. | Eje a **319,31** desde el corte más bajo, **10,31** por encima de la cota local de 309. Punta **+7,77**. Total **327,08**. | −5,93 respecto al DXF, −5,95 con 327,1 redondeado en plano. |
| **AR2601308 A** | Hoja p. 3, altura de faldón a mampara **145**, escalón **11** que arranca a **95**. El plano distingue 145 y 149 y añade la E.T. inferior. | Eje **155**, es decir **145 + 4 + 6**. Punta **+8,11**. Total **163,11**. | −4,69 aproximadamente. La ficha de validación conserva 145, con otro datum inferior y sin recorte. |
| **AR2601308 B** | Hoja p. 2, **152** de faldón y **303** de suelo detrás, anotadas para la mampara. Plano **152 + 4 = 156** al bajo de referencia. | Eje **162**, es decir **156 + 6**. Punta **+8,00**. Total **170,00**. | −4,60 aun usando 156 en la comparación. |
| **AR2603868** | Hoja p. 1, **300** de faldón, **312** de suelo atrás y **212** de suelo delante. Plano conserva 300/200 locales al bajo, con diferencia de nivel **12,64** entre extremos del bajo. | Eje **317,37** por el bajo inclinado y el margen real de corte. Punta **+8,25**. Total **325,62**. | −12,70 respecto al DXF, −12,68 con la cifra publicada. Copiar 300 y 200 sobre un mismo bajo horizontal pierde el desnivel. |
| **AR2603365 A** | Hoja p. 2, **373** tanto de faldón como de suelo detrás y saliente **4** aparte. El CAD cambia los orígenes de pared y del corto delantero. | Eje de plano **377,00** desde el bajo cortado. Punta **+7,86**. Total **384,86**. | +1,22 respecto al DXF. La falta de la esquina tampoco predice el signo del error. |

La web termina la pendiente en el cruce de dos márgenes de un trapecio.
Puede extender ese vértice más que la punta real. Por eso sumar la altura
de la punta sobre el centro a la caja de la web contaría dos veces parte
del aumento. Para reproducir las alturas hay que dibujar los puntos de
obra en un mismo sistema y recortar la esquina al final.

## 2. Unión de dos frontales

| Regla o montaje | Cifra por borde | Casos | Excepciones y comprobación |
| --- | ---: | --- | --- |
| Pareja con bravo y suave en la junta | **2,5** de prolongación geométrica **+1** de BN por paño. **3,5** de corte desde el eje de reparto por extremo, **5** de cobertura terminada si parten del mismo eje. | **10 extremos en 5 parejas** con contorno cotejado. En 2026, AR2603365 B1/B2 y AR2601471 (4 extremos). En 2025, AR2501627, AR2502590 y AR2504464 (6). | Predomina bravo derecho con suave revés. AR2502590 usa bravo revés con suave derecho, ambos de 5, con la misma prolongación. AR2501065 contiene el mismo dibujo de referencia que varios DWG de otros pedidos, sin pareja en su DXF. Se excluyen esos duplicados del recuento. |
| Borde de frontal que enlaza con lateral | **1** de BN en el lado con bravo y **4 o 4,5** en el otro extremo | **4/4 frontales** en **AR2502825 C/D** (270/300 → 275,5/305,5) y **AR2506012 C/D** (235/335 → 240/340). Ambas hojas indican dos frontales. El plano sitúa los dos bravos hacia los laterales del conjunto. | Los **4 bordes a 9** de esos pedidos que figuran en la auditoría son de los **laterales** A/B. Suman **8** desde el eje y **BN1** con suave revés. C/D llevan BN4 en los bordes interiores. |
| Unión con solapa independiente entre frentes | **13** de hueco de obra indicado para cubrir con solapa. Velcro **5** al corte donde lo especifica el plano de PVC. | **2 juntas** de los dos toldos de **AR2600762**, hoja p. 2 y 3. CAD rotula suave/bravo revés al corte y dibuja solapas y otras bandas como componentes. | Los **13** miden el espacio entre los dos frentes. **AR2501046** (p. 2) asigna la solapa central a un solo frontal. **AR2505726** (p. 2) anota un hueco de 22,5. **AR2602384** pide solapa entre lateral A y frontal B, de **12 × 200** en p. 5 y con OF propia. |
| Rótulo y raya de junta en máquina cuando lleva BN1 y velcro | Letra de pieza en «texto», sin raya vertical de BN1 en esa junta. | **2/2** extremos centrales **AR2603365**. El DXF rotula **B1** y **B2** y continúa el contorno en ROTULADOR. Conserva las preparaciones de E.T. cerca del extremo. | La raya vertical de B2, entidad 323, está a **8** del corte del **otro extremo**, igual que 1AE1A en CAD. La cara y el tipo de velcro se leen del plano, que distingue bravo derecho y suave revés. AR2600762 añade identificadores de paños en ROTULADOR por su despiece de PVC. |

Los croquis de la hoja indican cuántos frontales hay, los frentes y las
alturas de los pies o puntos de unión. El CAD conserva por separado el
eje de reparto, el borde terminado con la prolongación y el borde de
corte. Esa separación permite conservar la medida de pedido al cambiar
el remate o volver a medir.

**AR2603365, de Iván.** En DWG, 19894→19895 y 1AE05→1AE06 miden 2,5,
más 1 hasta 19973 y 1AE0B. B1 da **420 + 4 + 2,5 + 1 = 427,5**. B2 da
**282 + 4 + 2,5 + 1 = 289,5**. El extremo libre de B2 tiene 4 reales en
CAD/DXF aunque el plano rotula BN1 + bravo derecho. De los 5,5 que faltan
en B2 en la web, **2,5** son de junta y **3** de ese otro extremo.
En AR2601471 se cotejaron las cotas ECCD/EDC9 y los bordes 3ECD/3ECE de
máquina. Las cotas son 15BE2/15DFB en AR2501627, 15A86/15AA6 en AR2502590
y 15A29/15ADE en AR2504464. AR2502794 conserva la misma separación entre referencias en
varios contornos compatibles con máquina. Hay variantes superpuestas y
se deja pendiente asignar cada borde a su pareja y versión.

## 3. E.T. de pared con fleje

El aumento perpendicular de una **E.T. con fleje** se mide desde la línea
de referencia del tramo que lleva tubo, aunque el borde nominal de pared
continúe a otra distancia por debajo. Se midieron los pares de líneas de
la auditoría por identificador CAD y se comprobó la marca longitudinal
paralela. En AR2603365 el DXF muestra la transición, y en AR2603626 se
conservan también las bandas individuales. Los 11 pares tienen raya
en ROTULADOR en máquina. En el patrón compartido de AR2603626, 20EE y
20F1 están a 130 mm de sus respectivos flancos de disco (20EF y 216D).

| Regla | Aumento y raya (desde corte) | Casos | Excepciones o transiciones |
| --- | --- | --- | --- |
| E.T. con fleje acrílico | **+6** y **raya a 12**. | **9/9 bordes**, seis pedidos. **AR2501094** (2), **AR2503375** (1), **AR2600872** (2), **AR2601937** (1), **AR2602011** (2) y **AR2603365** (1). En 2026, **6/6**. | En AR2501094 comparte borde con un BN rotulado. Se mide el borde común una vez. |
| E.T. con fleje PVC | **+6,5** y **raya a 13**. | **2/2**, **AR2603626 MFI/MFD** (OF 0230701). CAD 179CC/179CB y 179CE/179CD. | AR2600762 aporta dos referencias adicionales de PVC con marca de soldadura a **6,5 del terminado** en CAD (EA5C/F219 y EAAE/F227). El fleje independiente está acotado a **19 × 365** y **19 × 343**. En AR2603626 las bandas de fleje son **19 × 372** y **19 × 361**. |
| Paso de E.T. a BN en un tramo de pared | En **AR2603365 A**, **+6** sobre la referencia superior desplazada **4** respecto a pared nominal, y raya a **12** del corte. Abajo **BN4** y raya a **8** del corte de ese tramo. | **1 transición medida**, a **69** del bajo de corte (304, 309, 30B–30D), con salto entre bordes de corte de **6**. Hoja p. 2 dice «tubo + fleje» y anota saliente **4** y cota baja **61**. | La cota del cambio y su relación con el saliente se guardan por pedido. El otro lado tiene un escalón con la referencia del velcro delantero **8** más hacia fuera y **1** de BN abajo. |

**AR2603365 A, diferencia de 12 en el ancho.** Tomando 373 de ancho
nominal, la web da `373 + 6 + 1 = 380`. El corte da
`373 + (4 + 6) + (8 + 1) = 392`. Los 4 corresponden al cambio de
referencia de pared en la zona de fleje y los otros 8 a la prolongación
delantera donde cose el velcro. En el DWG se pueden seguir desde 1912A,
173B5 y 173CE atrás, y desde 173C3, 174F4 y 17606 delante. Las rayas
horizontales de máquina a **8 y 20** sobre el bajo (30F, 310) pertenecen
a la confección inferior y a la tira de orella. La raya de pared a **12**
se limita al tramo de E.T. La de **8** empieza con el tramo de BN.

## Índice de cruces por pedido

Se rastrearon las cabeceras de **570 páginas** de pedido y se revisaron las
miniaturas de todos los PDF sin coincidencia para recuperar formularios
desvaídos. La columna «Hoja» indica las **139 páginas localizadas en 119
pedidos** y revisadas visualmente. Se leyó a mayor tamaño la hoja de los
casos acotados en el informe. El barrido geométrico abarcó los DXF
recuperados del censo. En **98 pedidos** coinciden hoja localizada, oficina
y DXF.
Que estén las tres fuentes no garantiza una medida conciliada. Una hoja puede
poner la cota en blanco o remitir a otra revisión. En los cinco pedidos sin
ese formulario, AR2500233 (p. 2), AR2503067 (p. 1), AR2503723 (p. 2) y
AR2504810 (p. 1–2) aportan croquis en otros impresos. AR2502360 trae pedido
y documentación comercial. Esos cinco quedan fuera del contraste de casillas.

D = DWG de oficina. P = plano PDF. Sí en máquina indica que hay un DXF
inventariado para el pedido. La cifra entre paréntesis indica los arcos R10
candidatos emparejados. Las revisiones y rutas concretas están por pedido
en el JSON de la auditoría.

| Pedido | OF admitidas con fuente de oficina o máquina | Hoja (p.) | Oficina | Máquina |
| --- | --- | --- | --- | --- |
| AR2605180 | 0233253 | 1 | P | — |
| AR2604929 | 0232834, 0232835 | 2 | P | — |
| AR2604832 | 0232692, 0232693 | 2, 3 | P | — |
| AR2604716 | 0232470 | 3 | P | — |
| AR2603991 | 0231300, 0231301 | 3, 4 | P | — |
| AR2603888 | 0231103 | 3 | D+P | Sí |
| AR2603881 | 0231108 | 2 | P | — |
| AR2603868 | 0231076 | 1 | D+P | Sí (1) |
| AR2603734 | 0230859, 0230860 | 2 | P | — |
| AR2603626 | 0230701 | 3 | D+P | Sí (2) |
| AR2603533 | 0230529 | 2 | P | — |
| AR2603406 | 0230345, 0230346 | 3 | P | — |
| AR2603365 | 0230263, 0230264 | 2 | D+P | Sí (1) |
| AR2603123 | 0229790 | 1 | D+P | Sí |
| AR2602992 | 0229590 | 3, 4 | P | — |
| AR2602930 | 0229487 | 2 | D+P | Sí (1) |
| AR2602817 | 0229329, 0229330 | 2 | D+P | Sí |
| AR2602670 | 0229112 | 2, 7 | D+P | Sí |
| AR2602641 | 0229007 | 3 | D+P | Sí (1) |
| AR2602591 | 0229026, 0229027 | 3 | P | — |
| AR2602547 | 0228819 | 1 | D+P | Sí |
| AR2602544 | 0228808, 0228809 | 3, 4 | P | — |
| AR2602387 | 0228686 | 1 | D+P | Sí |
| AR2602384 | 0228555, 0228556, 0228557 | 2, 3 | D+P | Sí (1) |
| AR2602376 | 0228497 | 2 | P | — |
| AR2602346 | 0228388 | 2 | P | — |
| AR2602335 | 0228413 | 3 | D+P | Sí (2) |
| AR2602181 | 0228164 | 2 | D+P | Sí (1) |
| AR2602167 | 0228127 | 2 | D+P | Sí (1) |
| AR2602161 | 0228115 | 2 | D+P | Sí (1) |
| AR2602130 | 0228060 | 3, 4 | P | — |
| AR2602011 | 0227785 | 2 | D+P | Sí (2) |
| AR2601952 | 0227747 | 2 | P | — |
| AR2601947 | 0227726 | 3 | D+P | Sí |
| AR2601937 | 0227706 | 2 | D+P | Sí (1) |
| AR2601894 | 0227635 | 2 | D+P | Sí (1) |
| AR2601846 | 0227515 | 2 | P | — |
| AR2601813 | 0227615, 0227616 | 4, 5 | P | — |
| AR2601760 | 0227435 | 2 | D+P | Sí |
| AR2601631 | 0227159 | 2 | D+P | Sí |
| AR2601624 | 0227163, 0227164 | 2 | D+P | Sí (2) |
| AR2601618 | 0227170 | 2 | D+P | Sí |
| AR2601502 | 0226985 | 2 | D+P | Sí |
| AR2601478 | 0226900, 0226901 | 2 | D+P | Sí |
| AR2601471 | 0226927, 0226928 | 4 | D+P | Sí (2) |
| AR2601470 | 0227034 | 1 | D+P | Sí |
| AR2601330 | 0226646 | 2 | D+P | Sí (1) |
| AR2601308 | 0226602 | 2, 3 | D+P | Sí (2) |
| AR2601088 | 0226205 | 2 | D+P | Sí |
| AR2601062 | 0226121, 0226122 | 2 | D+P | Sí (2) |
| AR2601013 | 0226081 | 2 | D+P | Sí (2) |
| AR2600935 | 0225882, 0225883 | 1 | D+P | Sí (2) |
| AR2600872 | 0225859, 0225860 | 3 | D+P | Sí (2) |
| AR2600762 | 0225536, 0225537 | 2, 3 | D+P | Sí (2) |
| AR2600553 | 0225082 | 3 | P | — |
| AR2600303 | 0224614 | 3 | D+P | Sí (1) |
| AR2600194 | 0224376 | 1 | D+P | Sí (2) |
| AR2600167 | 0224466 | 2 | D+P | Sí |
| AR2600156 | 0224327, 0224328 | 3, 4, 5 | D+P | Sí (2) |
| AR2600021 | 0224033, 0224034 | 2 | D+P | Sí |
| AR2506359 | 0223786, 0223787 | 3 | D+P | Sí (2) |
| AR2506340 | 0223796, 0223797 | 4, 5 | D+P | Sí (4) |
| AR2506273 | 0223661 | 1 | D+P | Sí |
| AR2506012 | 0223201, 0223202 | 3 | D+P | Sí (2) |
| AR2505938 | 0223056 | 3 | D+P | Sí (2) |
| AR2505726 | 0222658 | 1, 2 | D+P | Sí |
| AR2505636 | 0222464 | 2 | D+P | Sí (1) |
| AR2505478 | 0222156 | 2 | D+P | Sí |
| AR2505443 | 0222082, 0222083 | 1 | D+P | Sí (1) |
| AR2505281 | 0221831 | 2 | D+P | Sí (2) |
| AR2504997 | 0221299 | 1 | D+P | Sí (1) |
| AR2504913 | 0221194 | 1 | D+P | Sí |
| AR2504810 | 0220969 | — | D+P | — |
| AR2504802 | 0221067 | 1 | D+P | Sí (1) |
| AR2504792 | 0220957 | 1 | D+P | Sí |
| AR2504644 | 0221059 | 1 | D+P | Sí (1) |
| AR2504639 | 0220664 | 1 | D+P | Sí |
| AR2504587 | 0220583 | 2 | D+P | Sí |
| AR2504464 | 0220417 | 3 | D+P | Sí |
| AR2504325 | 0220200, 0220201 | 2 | D+P | Sí (2) |
| AR2504233 | 0219989 | 1 | D+P | Sí (1) |
| AR2503968 | 0219737 | 2 | D+P | Sí (1) |
| AR2503723 | 0219185 | — | P | — |
| AR2503721 | 0219193 | 3, 4 | D+P | Sí |
| AR2503582 | 0218956, 0218957 | 2, 3 | D+P | Sí (2) |
| AR2503462 | 0218825 | 2, 3, 5 | D+P | Sí (3) |
| AR2503375 | 0218617 | 2 | D+P | Sí (1) |
| AR2503318 | 0218475 | 1 | D+P | Sí (2) |
| AR2503100 | 0218132 | 1 | D+P | Sí |
| AR2503077 | 0218044 | 2 | D+P | Sí (1) |
| AR2503067 | 0218075 | — | D+P | Sí |
| AR2503062 | 0218741 | 1 | D+P | Sí (2) |
| AR2502987 | 0217862, 0217863 | 2 | D+P | Sí |
| AR2502986 | 0217885 | 1 | D+P | Sí (1) |
| AR2502981 | 0217896 | 2 | D+P | Sí |
| AR2502840 | 0217690, 0217691 | 3 | D+P | Sí (2) |
| AR2502839 | 0217657 | 3 | P | — |
| AR2502825 | 0217616, 0217617 | 2 | D+P | Sí (2) |
| AR2502794 | 0217562, 0217564 | 1, 3 | D+P | Sí (2) |
| AR2502681 | 0217306, 0217380 | 3 | D+P | Sí (1) |
| AR2502590 | 0217226, 0217227, 0217224 | 2 | D+P | Sí (2) |
| AR2502479 | 0216957 | 1 | D+P | Sí |
| AR2502464 | 0216906, 0216907 | 3 | D+P | Sí (2) |
| AR2502411 | 0216816 | 1 | D+P | Sí (1) |
| AR2502399 | 0216780 | 1 | D+P | Sí |
| AR2502360 | 0216692 | — | P | — |
| AR2502136 | 0216346, 0216347 | 2 | D+P | Sí |
| AR2502085 | 0216190 | 1 | D+P | Sí (2) |
| AR2502083 | 0216165 | 2 | D+P | Sí (1) |
| AR2501972 | 0215951 | 2 | D+P | Sí |
| AR2501871 | 0215785 | 1 | D+P | Sí |
| AR2501829 | 0215747 | 2 | D+P | Sí (2) |
| AR2501627 | 0215423, 0215424 | 3, 6 | D+P | Sí (2) |
| AR2501436 | 0215032 | 2 | D+P | Sí (1) |
| AR2501262 | 0214725 | 2 | D+P | Sí (1) |
| AR2501208 | 0214624 | 2 | D+P | Sí (2) |
| AR2501133 | 0214935 | 2 | P | — |
| AR2501094 | 0214388, 0214389 | 2 | D+P | Sí (2) |
| AR2501065 | 0214309 | 2 | D+P | Sí |
| AR2501046 | 0214282, 0214281 | 2 | D+P | Sí (1) |
| AR2500926 | 0214058 | 1 | D+P | Sí (1) |
| AR2500865 | 0213960, 0213963, 0213964 | 6 | D+P | Sí |
| AR2500638 | 0213594 | 2 | D+P | Sí |
| AR2500233 | 0212747 | — | D+P | Sí |

## Campos propuestos para la ficha

| Nombre en la hoja | Qué guardar y cómo se usaría |
| --- | --- |
| **SEPARACIÓN** | Distancia horizontal pared–eje, por mano. Con ella se coloca el círculo y se abre el recorte. Admitir 0 si se midió en el plano de pared. |
| **MEDIDA DESDE PARED** y **MEDIDA DESDE CENTRO A CENTRO** | Horizontal hasta el tornillo y distancia oblicua entre centros con sus orígenes. Adjuntar el saliente, retranqueo u obstáculo descrito en **OBSERVACIONES**. Usar la horizontal para P y la segunda medida para contrastar la pendiente. |
| **ALTURA DEL FALDÓN** y **ALTURA DESDE SUELO** | Guardarlas por separado, con extremos y origen. Para una altura de suelo común se obtiene el nivel de bajo local como `altura desde suelo − altura del faldón`. Si el suelo, la mampara o el saliente cambian de nivel, pedir la diferencia de datum o las dos cotas del bajo desde una misma referencia. |
| **DIAGONAL** | Guardar valor, punto inicial y punto final del croquis. Usar como contraste de las cotas introducidas. |
| **FRENTE TOTAL**, **Nº FRONTALES**, **ALTURA DESDE SUELO**, **PIES** | Anchos hasta el eje de cada unión y alturas de extremos y centros. Por borde de unión guardar cuánto prolonga, qué BN lleva y la dirección de solape. Fórmula de ancho `frente entre ejes + prolongaciones + márgenes de los dos remates`. |
| **VELCRO**, **SOLAPA**, **ENTRADA FALDÓN**, **OBSERVACIONES** y **ANOTACIONES Y CROQUIS** | Cara, bravo/suave y ancho, solapa integrada o aparte, hueco a cubrir. Para «tubo + fleje», tramo desde/hasta, referencia desplazada y ancho/largo de banda si es pieza propia. Aplicar **E.T. +6/+6,5** y marca **12/13** al tramo. El otro remate conserva su margen local. |
| **TIPO TUBO DE CARGA** y anotación del cofre/gancho | Conservar el perfil y las cotas de detalle de taller. Proponer un detalle estándar R10/R4, además de variante acotada para un montaje como Perla Box o para un obstáculo. Guardar si el círculo se marca en máquina. |

Propuesta para validar con Iván antes de pasar a código. Confirmar el valor
de **+2,5 por paño** como propuesta editable en una junta directa, la
elección de la variante del tubo y cuáles de las marcas de refuerzo deben
salir a máquina.

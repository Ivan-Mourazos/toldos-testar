# Bolsas de elevación (BR2, BR4, BN, CAC)

- Fecha: 30/12/2026. Está en la web en Estándar → Bolsas de elevación. Pedidos de arranque: AR2606156 y AR2606170.
- Encargo de Iván: tener todas las referencias en la máquina, cada una con su dibujo y su corte, y que la web monte el
  corte del pedido colocando esas piezas en el rollo. Las etiquetas, después.

## Fuentes

- Estandarización de la oficina: `Oficina Tecnica\ESTANDARIZACIONES\01-BOLSAS` (`Notas.txt` del 15/06/2026 explica el
  motivo: que las bolsas no pasen por Oficina Técnica).
- Corte por referencia, DXF y CMT: `maqcorte\ESTANDARD\BOLSAS ELEVACION`. Hojas `TGM-EST-BOL-01` a `04`.
- Planos maestros: `DIBUJOS\BOLSAS CAD\BOLSAS CON CORDURA` y su carpeta `BOLSAS EROM - ACCIONA`.
- Materiales por bolsa: `DIBUJOS\BOLSAS CAD\RESERVA AUTÓMATICA DE MATERIALES.xlsx`.
- 390 pedidos de RPS desde 2022 y 370 cortes reales (`maqcorte\<año>\AR….cmt`) leídos pieza a pieza. Desde 2024 casi no
  se guarda DWG por pedido.

## Qué se vende

| Unidades | 2022 | 2023 | 2024 | 2025 | 2026 |
| --- | ---: | ---: | ---: | ---: | ---: |
| BR2 | 252 | 322 | 451 | 256 | 273 |
| CAC | 327 | 399 | 200 | 224 | 172 |
| BN | 36 | 11 | 33 | 28 | 29 |
| BR4 | 39 | 18 | 0 | 10 | 0 |
| CT | 2 | 1 | 5 | 8 | 0 |

En 2026: 65 pedidos y 25 referencias; 51 pedidos con más de una bolsa y 18 con varias referencias. CST no se ha vendido
desde 2022. Tela: PVC 900, sobre todo azul 941; también amarillo, azul 5002 y negro.

## Piezas (medidas de corte en mm; D, L, A y H en mm)

**CAC y BN.** Cuerpo, discos de PVC para el tablero y una pieza curva de cordura. Ancho del cuerpo y cordura dependen
solo del diámetro:

| D | Ancho del cuerpo | Radios de la cordura |
| ---: | ---: | --- |
| 200 | 660 | 453,6 / 688,0 |
| 250 | 816 | 719,5 / 1003,0 |
| 300 | 973 | 865,4 / 1148,9 |
| 350 | 1130 | 1227,4 / 1560,3 |
| 400 | 1287 | 1652,1 / 2034,5 |
| 450 | 1441 (EROM, Acciona) o 1451 (resto) | 3417,4 / 3848,2 |
| 500 | 1601 | 2689,1 / 3171,0 |

Hay **dos patrones según el cliente**, constantes desde finales de 2023:

| | EROM y Acciona | Resto |
| --- | --- | --- |
| Alto del cuerpo | H + 160 | H + 145 |
| Discos por bolsa | 2: D + 5 y D + 15 | 1: D + 15 (D + 10 en el de 450) |
| Base de madera | D, como el aro | D − 10 |
| Bolsillo transparente de 10 × 12 cm, abierto por un lado | Sí | No |

La base y el bolsillo salen de las plantillas de `DIBUJOS\BOLSAS CAD\BOLSAS CON CORDURA` («Hablado José el 19-12-23: pedir los
tableros del mismo tamaño que los aros; los círculos, cortar uno de la medida de siempre y otro 1 cm más pequeño») y de 32
planos de pedidos: base D en las 14 reforzadas y D − 1 cm en las 11 normales de 2026; en 2025 las normales están mezcladas.
Los 1,5 cm de alto se dieron «para poder soldar la base a soplete»: por eso los ficheros viejos son más cortos. **La cinta no
cambia con el patrón**: las fichas con asas más cortas (303 en la BN30H100) están tachadas en la plantilla. Las BR2 de EROM y
Acciona son las de siempre («las BR2 las hacemos como siempre»).

Iván (30/12/2026): el reforzado se hizo solo para esos clientes, porque van un poco más reforzadas, y **hay que
verificarlo con el pedido**. El dato que lo confirma es el número de pedido del cliente: los de Acciona son `310` y siete
cifras más («SU PEDIDO Nº 3102353261»). Contraste de los 125 pedidos con CAC o BN medidos desde octubre de 2023:

| Pedido | Reforzado | Normal | Los dos |
| --- | ---: | ---: | ---: |
| Número `310…`, sea quien sea el cliente | 62 | 0 | 1 |
| EROM o Acciona sin ese número | 4 | 0 | 0 |
| Resto | 1 | 57 | 0 |

- Los dos de Mantewind (AR2601451 y AR2603646) son pedidos de Acciona: la hoja es de Acciona y lleva número `310…`.
- El único del resto es AR2405255 (FM Suministros): muestras para GE Vernova, con «acabados perfectos» en la hoja.
- El de los dos patrones es AR2501381 (Acciona): el BN30H100 se cortó normal.
- «Tablero hidrófugo» no sirve de señal: lo dicen también 31 de 69 líneas de patrón normal.

**BR2.** Cuerpo en cruz de (2H + A + 100) × (L + A + 30), funda del tablero de (A + 50) × unos L − 5, y cordura de
2(L + A) + 50 × 400. La hoja estándar pone 2·ALTO + ANCHO + 13 y LARGO + 4,5, que no es lo que se corta. En varias
medidas pequeñas y en las de ancho 30 y 35 hay diferencias de 10 a 50 mm con estas fórmulas: manda la medida del fichero.
Excepción: la cordura de la 50×40×45 mide 1850 y no los 1810 del fichero de la máquina. Las siete de AR2601451 se cortaron a
1850, igual que la fórmula y que la 50×40×50.
El 30/12/2026 se cambió también en la máquina y en `REFERENCIAS ESTANDAR`.

La cinta larga de las BR2 **no sigue una regla con el alto**: en 45×40, 50×40, 60×40 o 70×35 es la misma en los dos altos, y
en 65×40 y 70×40 sube de 460 a 480. Si una medida no tiene dato, se deja sin confirmar. La 50×35×50 lleva 415: lo pone el
plano de la oficina y cuadra con el Excel de reservas (5,6 m = 415 + 2 × 40 + 2 × 30).

**BR4** (cuatro asas; H, L y A en mm). Banda de costados y fondo de (2H + L + 100) × A, dos frentes de (L + 60) × (H + 80) y
cordura de 2(L + A) + 50, con 310, 330 o 350 de ancho según la base. Tablero 1 cm más corto a lo largo. Una cinta de cada medida:

| Base | Cinta larga (cm) | Cinta corta (cm) |
| --- | --- | --- |
| 50 × 25 | 52 + (2H + 130) + 52 | 42 + (2H + 92) + 42 |
| 55 × 27,5 | 54 + (2H + 142) + 54 | 44 + (2H + 100) + 44 |
| 60 × 30 | 58 + (2H + 148) + 58 | 45 + (2H + 104) + 45 |
| 65 × 32,5 | 62 + (2H + 166) + 62 | 52 + (2H + 106) + 52 |

Sale de `BR4.dwg`, con una ficha por cada una de las 18 referencias del catálogo. Contraste: 17 iguales en piezas, rayas, cordura
y cintas; en la 65×32,5×40 la banda no está bien dibujada, pero su cota da la misma medida. Piezas confirmadas en los cortes de
AR2501589 y AR2501492. Las corduras de 50×25 y 55×27,5 están dibujadas como la de 60×30: solo vale la cota. Último pedido,
diciembre de 2025.

`BR2.DWG` trae además una 90×60×60 (base 89×60, cinta larga de 520) que no está en el catálogo. Las plantillas de polipasto,
Ascend, Biurrarena y Molok, Sela, Ventoil, Montelnor y demás son bolsas a medida de un cliente, no estandarizadas.

## Rayas de rotulador

**Acaban a 1,5 cm de la raya de corte, como en puertas (Iván, 30/12/2026).** Los ficheros de siempre las llevan hasta el
borde. Las marcas cortas de la funda se corren enteras para no perderlas. A la izquierda, las rayas largas del cuerpo
redondo empiezan a 3 cm, que es el solape de cerrar el cuerpo.

| Cuerpo de CAC y BN | Normal | Reforzado |
| --- | ---: | ---: |
| Bajo | 100 | 100 |
| Reflectante | 310 | 325 |
| Cordura | H + 55 | H + 70 |
| Cintas, desde y hasta | 115 a H − 5 | 130 a H + 10 |

- Los CAC de la máquina llevan otra raya a H + 10, «cinta soldar por revés». No sale en los reforzados cortados desde
  2024 y no se dibuja.
- El cuerpo de 45×70 reforzado mide 1451 y no 1441, en la máquina y en los pedidos.
- CAC40H60 lleva la reflectante a 410 en sus cinco pedidos, por la plantilla de la que salió. Se usa 310.
- Cinta de CAC y BN: 2 × (alto + un suplemento por diámetro) + asa, con las excepciones de `TRAMOS` en `src/bolsas/piezas.ts`,
  que salen de las fichas de la plantilla.

## Cómo se coloca el corte

- PVC en rollo de 3 m y cordura en rollo de 1,60, cada una por su lado.
- Cuerpos pegados con línea de corte compartida, sin raya en el borde del rollo. Fondos y discos en los huecos.
- La cordura curva se apila encajada, una debajo de otra. Los tramos iguales se rotulan «X2».

### Lo que hace la web (entrega 2, corte)

`cortePedido` (`src/bolsas/pedido.ts`) monta un rollo de PVC por color y uno de cordura con todas las bolsas del pedido.
`colocarEnRollo` (`src/bolsas/rollo.ts`) busca el menor largo: las piezas rectas comparten raya, los discos y la cordura curva
se encajan a 10 mm, y las piezas pequeñas pueden ir en los huecos de la cruz de las BR2. No hay raya en el orillo ni se corta
dos veces la misma recta. Cada pieza lleva el nombre de su bolsa en la capa `texto`, que no se dibuja en la máquina.

La separación de 10 mm (Iván, 30/12/2026) sale de los cortes de la oficina: el hueco más justo entre discos es de 12,5 mm en AR2501381, 10,4 en
AR2601451, 10,7 en AR2603646 y 12,8 en AR2603802.

Largo de rollo, en metros, con las mismas bolsas (30/12/2026):

| Pedido | PVC oficina | PVC web | Cordura oficina | Cordura web |
| --- | ---: | ---: | ---: | ---: |
| AR2501381 | 11,21 | 11,03 | 10,95 | 10,20 |
| AR2601451 | 7,07 | 6,97 | 6,15 | 5,90 |
| AR2502313 | 9,84 | 9,74 | 8,19 | 7,95 |
| AR2603802 | 21,13 | 17,94 | 18,80 | 18,25 |
| AR2606156 | — | 5,56 | — | 5,38 |
| AR2606170 | — | 3,83 | — | 4,03 |

- El CMT de AR2501381 ocupa 3.014 mm de ancho en el PVC y el de AR2603802, 1.617 en la cordura. La web no pasa de 3.000 y 1.606.
- AR2603802 lleva dibujada una cordura de BR2 75×40 más de las cinco pedidas.
- La línea TRAMEX de AR2606156 (lona roja de 580 g) no es una bolsa: queda fuera y se corta aparte.

### Planteamiento (entrega 2)

Hoja A4 con cajetín por cada bolsa: la bolsa de pie, sus piezas derechas, las cintas y el corte del pedido
(`src/bolsas/planteamiento.ts`, `planteamientoRectangular.ts` y `plano.ts`). Hecho para CAC, BN, BR2 y BR4
(`planteamientoCuatroAsas.ts`); las BR4 las tiene que ver Iván.
Iván dio el visto bueno al dibujo, de principio, con la CAC30H50 del AR2606170 y la BR2 60×40×55 del AR2606156 (30/12/2026).
Falta abrirlos en ZWCAD y cortar el primero.

- **Varias bolsas en un pedido:** cada una lleva una letra (A, B, C…) en su título y en sus piezas del corte.
- **Cordura terminada:** 4 cm menos arriba (dobladillo) y 1 cm menos abajo (costura). Igual en todas las plantillas de
  `BOLSAS CON CORDURA`. El lado derecho coincide con el corte; en el izquierdo sobra lo que se pisa. Las CAC de Ø20, 35, 40,
  45 y 50 llevan en la plantilla una segunda raya abajo, a 4 cm.
- **Asa:** las dos patas se juntan por encima de la boca al alto que la ficha llama «ASAS» (25 en Ø20, 30 en Ø25 y el diámetro
  en las demás), y la cinta que queda hace el lazo. Lo dice la plantilla, «AC (ALTURA CINTA) = D», y lo acota así la CAC de
  Ø50 del AR2603802.
- **Solo en las reforzadas:** «CINTA DE SOLDAR POR EL REVÉS» y las costuras en cruz del cuerpo. Salen en las fichas del
  AR2601451 y del AR2603802, y no en la normal del AR2406119.
- **BR2:** una cinta larga que pasa por debajo y hace las dos asas, con una anilla en cada una, y cuatro asas de mano. Los 37 cm
  a punta de anilla solo están en las fichas de 65×40×60 y 60×40×60; en las demás no se acota.

## Qué hay en la máquina

Hasta el 30/12/2026 había 69 bolsas (BN 30, BR2 28, CAC 11), todas con el rotulador llegando al corte; los CAC eran del
patrón reforzado y los BN del normal, sin decirlo. Ese día se sustituyeron por las de la biblioteca, a petición de Iván. En
`DIBUJOS\BOLSAS CAD\REFERENCIAS ESTANDAR` está cada referencia con su DWG, DXF y CMT, y las viejas guardadas en
`_ANTERIORES DE LA MAQUINA (hasta 2026-12-30)`. Las cinco con dudas (Q-BOL07, 08 y 09) no están en la máquina: esperan en
`PENDIENTES DE CONFIRMAR`.

## Biblioteca de la web

`src/bolsas` calcula las piezas y el corte individual; `scripts/bolsas/contrastar.mjs` las compara con copias de los
ficheros de la máquina y `scripts/bolsas/biblioteca.mjs` los genera dentro de `tmp`. Contraste del 30/12/2026 con los 69
ficheros: contornos y discos iguales en 67; los otros dos son `BN20H100` y `BN25H180` (Q-BOL04 y Q-BOL02). El nombre dice el
patrón (`CAC45H50 REFORZADA`), porque los ficheros de siempre no lo distinguen.

En el corte individual las piezas se giran y se juntan a lo ancho del rollo, con 20 mm entre ellas: las 178 bolsas suman
153 m de PVC en vez de los 292 de ponerlas en fila. El planteamiento es otro dibujo: la bolsa de pie, como mejor se
entienda la pieza y su confección (Iván, 30/12/2026).

### La pantalla

- El número de pedido trae de RPS las bolsas, las cantidades, las OF, el cliente y el color. Todo se puede corregir. Lo que
  no es una bolsa (un TRAMEX, por ejemplo) sale aparte y no entra en el corte.
- Un solo patrón para todo el pedido; las BR2 y BR4 no cambian con él. La web lo propone y dice por qué.
- Si RPS no dice un color conocido, la lona queda por elegir.
- Una bolsa con una duda abierta (Q-BOL07, 08 o 09) no deja sacar el corte hasta que se conteste.
- Un archivo de corte por pedido, con el PVC y la cordura. Después sigue el camino de los demás productos.
- No reserva material en RPS.

El código está en `src/bolsas/flujo/` y `src/client/bolsas/`.

## Dudas

Con qué herramienta van los discos (Q-MAQ02) y el largo máximo de un corte (Q-MAQ01) son dudas de todos los productos:
están en [máquina de corte](./dudas-abiertas.md#máquina-de-corte--todos-los-productos-30122026).

Las que esperan respuesta (Q-BOL07, 08 y 09) están también en la [lista única](./dudas-abiertas.md#bolsas-de-elevación--30122026) y se contestan en la web, en
«Estado de los modelos» (`src/estadoModelos/pendientes.json`).

- **Q-BOL01, cerrada (30/12/2026).** Reforzado si el cliente es EROM o Acciona, o si el número de pedido es `310…`. Se
  verifica con el pedido y se puede cambiar. AR2606156 va reforzado (el BN30H100 de la máquina no sirve: es el normal) y
  AR2606170 (Batic) va normal (el CAC30H50 de la máquina no sirve: es el reforzado).
- **Q-BOL02.** `BN25H180` de la máquina mide 2145 de cuerpo, igual que el H200; le tocarían 1945.
- **Q-BOL03, cerrada con la plantilla (30/12/2026).** La funda del tablero de BR2 65×40 mide 595: es así en la plantilla y en
  las 550 bolsas de 65×40×60 vendidas desde 2022.
- **Q-BOL04, cerrada con la plantilla.** `BN20H100` mide 1130 de cuerpo porque es anterior a los 1,5 cm de más; tocan 1145. Su
  cinta de 302 sí es buena.
- **Q-BOL05, cerrada con los planos.** Base de madera: D en las reforzadas y D − 1 cm en las normales.
- **Q-BOL06.** `BN35H180` y `BN35H200` repiten la cinta de la H160 (453), también en la plantilla. Se usa la regla (493 y 533).
  Las de `BN40H100` y `BN40H120` (396 y 436) son buenas: con 396 se fabricaron 17 bolsas en 2023 y 2024.
- **Q-BOL07.** BR2-50X35H50: en la oficina y en los pedidos AR2201443 y AR2603802, las marcas de un lado van a 210 y 280 mm
  del borde; en su hermana de 45 de alto van a 160 y 230, y en todas las BR2 las esquinas van a 160. Parece que se estiró
  la bolsa sin mover las marcas. De momento se dibujan a 160 y 230.
- **Q-BOL08.** Falta la cinta larga de BR2-50X30H45, BR2-55X35H45 y BR2-65X35H55, que no tienen fichero, plano ni ficha en la plantilla.
- **Q-BOL09.** La cinta corta de BR4-65X32,5H65 (330) es la misma que la de la H60; por la serie serían 340. Así está en la
  plantilla y así se fabricó en AR2501492. Se deja en 330, con aviso.
- **Q-BOL10, cerrada (Iván, 30/12/2026).** La cordura de Ø45 reforzada mide 1605 y el rollo 1600: se pone igual a lo ancho y se
  come ese medio centímetro.
- **Q-BOL11, cerrada (30/12/2026).** «Color azul», sin código, es **Azul Europa 941** (`LAC900AZEUP300`). Lo rotula así la oficina en
  los pedidos que solo decían azul: AR2600619, AR2506291, AR2504329, AR2503949 y AR2405080. AR2406119, el anterior de Batic
  con la misma CAC30H50, también fue en Azul Europa. La lona prevista en la OF no sirve de prueba: RPS pone Azul Europa
  por defecto, también en bolsas amarillas, negras o naranjas. Otra cosa es «azul 5002», que es otra lona.

## Etiquetas (segunda fase)

Hoy se hacen a mano en Corel (`Elaboración Etiquetas Bolsas\*.cdr`): logo, CE, código de barras, carga nominal (200 kg en
BN y con tapa, 250 kg en BR2), factor 8:1, pictogramas y calendario de revisiones. Las de cordura de Ø30 hasta 60 de alto
y Ø50 hasta 100 citan la norma UNE EN 21898:2006, según el tutorial de la oficina de 2014. Falta confirmar si sigue vigente.

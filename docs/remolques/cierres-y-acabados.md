# Remolques: cierres y acabados (para el dibujo y la hoja de taller)

Lo que el taller hace de verdad, contado por Iván el 29-30/09/2026. El dibujo realista
(fase 2) y la hoja de taller (fase 4) tienen que representarlo así.

## Cierres de las esquinas (las «recogidas» del formulario)

Se eligen por separado delante y detrás. Sus medidas de cálculo están en Parámetros
(`recogidas`, en `src/remolques/calc/params.ts`: centímetros delante / atrás y el extra del
lateral cuando solo lleva cierre atrás o delante).

| Cierre | Cómo es |
|---|---|
| NO | Sin cierre. |
| GOMA | Orejas en la esquina que se sujetan con goma (el aviso de la web dice «preparar orejas por lado»). Confirmado por Iván el 30/09/2026 con las fotos `lona_camion_arquillada_tir_2.jpg` (camión blanco de «Servicios de Xardinería», esquina de atrás a la derecha), `IMG_3934.PNG` (lona azul, esquina de cerca) e `IMG_3930.jpg` (remolque gris visto desde atrás): la oreja del paño de delante o de atrás dobla sobre el lateral y lleva **2 o 3 ollaos en su borde libre, en la parte baja de la pared** (2 si la pared mide 80 cm o menos; 3 si es más alta). De cada ollao baja una **goma larga en diagonal**, que dobla la esquina y va a un **gancho del cajón en la cara del paño** (la de delante o la de atrás). Se usan los ganchos de la goma perimetral según el reparto de abajo. No hay ollaos sueltos en el lateral ni goma en zigzag entre los dos bordes. |
| CREMALLERA | Corregido por Iván el 30/09/2026: es una **cremallera fina** en el **paño de delante o de atrás** (no en el lateral ni en una oreja: la recogida no lleva solapa), **vertical**, a **5 cm de la arista de la esquina hacia dentro** del paño, **de abajo hasta 4 cm por debajo de la cima** de la pared (nunca llega arriba), **una en cada esquina** de ese paño. En el dibujo: una tira oscura de 1 cm pegada al paño con un tirador pequeño arriba. Algunos clientes la quieren **del 9 (grande)**, por ejemplo Cano Muños. |
| VELCRO | Velcro de **3 cm en el borde de la oreja**, que se pega sobre la lona lateral. |
| PUENTES (ESVA, LATERALES, HIJOS DE PEDRO LOPEZ) | Cierre con **puentes**. En el de Hijos de Pedro López (foto `PUENTES 1.jpg`): **solapa cosida en vertical** en la esquina y, sobre ella, **puentes metálicos** (anilla rectangular sobre placa ovalada) repartidos a lo alto, por los que pasa una **cincha blanca de plástico**; arriba acaba en una presilla cosida y abajo queda suelta para abrochar, sin bajar más que la lona (Iván, 14/12/2026: en el dibujo, la cinta va de abajo a arriba de la pared). **Cada cuánto va un puente**: el taller lo hace a su criterio; la web los separa con el **paso de los ollaos** del elemento (35 cm por defecto), con 10 cm de margen arriba y abajo (Iván, 30/09/2026: «pon una medida como ollaos y listo»). **Dónde van** (Iván, 14/12/2026: «los puentes Esva son atrás, y los laterales sí van de lado»): en los **laterales** y en los de **Hijos de Pedro López**, la oreja del paño dobla sobre el lateral y los puentes van en el lateral; en los **Esva**, lo que le sobra al lateral (19 cm, «lateral solo delante/atrás» en Parámetros) dobla la esquina sobre el **paño de delante o de atrás**. En ese paño, el dibujo sitúa el centro de los puentes Esva y la cinta a **unos 4 cm de la arista de la esquina** (confirmado por Iván el 14/12/2026). Si la solapa es estrecha, el cierre se centra y se ajusta a su ancho. En **Esva y laterales** cada hebilla asoma por el hueco oscuro de un ollao de la solapa y la cinta vertical pasa por debajo del arco metálico. En los laterales se mantiene el centro a 4 cm del borde libre de la solapa. |
| GANCHOS CORAZON | Foto `REMOLQUE CON GANCHOS CORAZON 1.jpg`: **dos filas de ganchos metálicos con forma de corazón/mariposa**, remachados, alternados a un lado y otro de la costura, y un **cordón elástico blanco** en zigzag de uno a otro, anudado abajo. Es una recogida más del formulario («Ganchos corazón») desde el 30/09/2026. Sus medidas son **provisionales, las de la goma** (27 delante y 27 atrás, sin extra del lateral) hasta que el taller dé las suyas; los Parámetros guardados antes la reciben sola. En el dibujo: la oreja dobla sobre el lateral; una fila de ganchos va sobre la oreja, a 3 cm de su borde libre, y la otra sobre el lateral, a 3 cm del borde; cada fila lleva un gancho cada **paso de los ollaos** y las dos van desfasadas medio paso, así que se alternan a lo alto (10 cm de margen arriba y abajo). El cordón sube en zigzag de uno a otro y se anuda abajo, en el borde de la oreja, con un lazo colgando. |

### Orejas y gomas de esquina en el dibujo (Iván, 15/12/2026)

Se dibuja la **oreja terminada**. A lo que sobra en el corte por cada lado se le quitan
**3 cm de bastilla normal (B.N.)** en el borde libre. Por ejemplo, de una oreja de 12 cm
se ven 9 cm. Solo cambia el dibujo. El paño se corta con la bastilla incluida.

Cada esquina con **GOMA** aprovecha los ganchos de la goma perimetral de su cara
(delante o detrás), desde la esquina hasta el centro. Las dos esquinas pueden compartir
un gancho que quede a menos de **8 cm del centro**.

- **Pared de menos de 100 cm**. Desde el ollao más alto hacia abajo se toman los ganchos
  por orden, del más cercano a la esquina al más lejano. Con varios ganchos las gomas se
  cruzan en X. Si faltan ganchos, se repite el último.
- **Pared de 100 cm o más**. Todas las gomas de esa esquina van al gancho de su mitad
  más cercano al centro.
- **Sin ganchos en esa mitad**. Se ponen ganchos propios como antes, cerca de la esquina
  en la pared baja y en el centro de la cara en la alta.

## Remolques más anchos detrás (sesgados)

Contado por Iván el 30/09/2026 con el CAD de un pedido de Hijos de Pedro López (HPL).

- **Los remolques de HPL son 1,5 cm más anchos detrás.** Ejemplo: 130 delante y 131,5 detrás,
  con sus puentes delante y detrás. La lona hecha sí sigue al remolque (131 delante, 132,5
  detrás) y los ollaos se reparten sobre cada ancho: delante 2,5 · 34 · 65,5 · 97 · 128,5 y
  detrás 2,5 · 34,4 · 66,3 · 98,1 · 130 (paso 35; el reparto de la web da exactamente esos).
- **Paño trasero de HPL con el ancho de delante**: los 42,5 de su recogida ya llevan el 1,5, así
  que el paño trasero es 130 + 42,5 = **172,5**, igual que el delantero (no 131,5 + 42,5 = 174).
  Es una marca de la recogida («PUENTES HIJOS DE PEDRO LOPEZ», `panoTraseroConAnchoDelante` en
  Parámetros); las demás recogidas miden el paño trasero con el ancho de detrás. Los Parámetros
  guardados antes de esta marca la reciben al leerlos, sin tocar sus medidas.
- **Con el remolque distinto detrás el paño contorno se corta en trapecio**: una medida de
  contorno en la punta de delante y otra en la de detrás (en el CAD, 169,3 delante y 170,8
  detrás con el paño de 234,5 de largo; la punta más ancha es la de detrás, donde van las
  solapas de la recogida). La diferencia sale del otro ancho (y del otro alto, si lo hay). En el
  formulario, «Detrás distinto» en Sí enseña «Ancho detrás», «Alto detrás» y «Contorno detrás»
  (con su «Usar calculado» sobre el ancho de detrás más la demasía de la lona hecha y el alto de
  detrás); con el remolque distinto detrás, el contorno de detrás es obligatorio. En los
  resultados: «Paño contorno 234,5 × 169,3 del. / 170,8 tras.». Los metros de tela no cambian
  (salen del largo del paño). Pasar «Detrás distinto» a No borra las medidas de detrás, para que
  nada se calcule con un dato que no se ve (si había algo escrito, pregunta antes).

## Bastilla para enfundar

Se añaden **5 cm más por cada lado** para hacer un **dobladillo de 5 cm**, que deja el borde
más reforzado. Por eso la web sube la demasía del contorno: normal 3 cm, con bastilla
13 cm (`demasiaContornoNormal` / `demasiaContornoEnfundar`).

## Sujeción al remolque

- La lona acaba en el borde de arriba del cajón del remolque, no llega al suelo.
- Por el borde van **ollaos pequeños de latón dorado** (aro de unos 2 cm), muy cerca del borde
  y a su paso real. La hoja de taller de antes los dibujaba demasiado grandes.
- Una **goma** (cordón elástico blanco, gris o negro) pasa por los ollaos y baja en zigzag
  hasta los ganchos del lateral del cajón, haciendo uves a lo largo del borde.

Además (publicaciones de TGM en `lonaspararemolque`, fotos IMG_3930 a IMG_3935):

- Todas las lonas llevan **ollaos de latón niquelado** y una **cuerda elástica de 6 mm
  perimetral** (texto de la publicación). En las fotos los ollaos se ven dorados.
- **Trasera con goma**: la tapa trasera cuelga de **ganchos arriba** y la goma sale de los
  ollaos de abajo y cruza en diagonal hasta los ganchos del cajón, con una uve en cada
  esquina (IMG_3930). En las esquinas laterales, goma en uve entre la lona y los ganchos
  (IMG_3934).
- **Recogida con solapa**: recomendada para remolques altos o arquillados y de ganado.
- **Trasera abierta**: la lona de atrás se enrolla hacia arriba y se ata con cintas
  (IMG_3935).

## Ollaos repartidos y a medida

Iván, 30/10/2026: el número de ollaos es dinámico, sin el antiguo tope de 12 posiciones.
En «A medida» aparece otra casilla al completar las anteriores. El reparto automático
calcula todas las posiciones hasta el último ollao y la tabla permite desplazarse para verlas.
El dibujo y la hoja de taller reciben el reparto completo: en la hoja, una tabla de más de
20 columnas sigue debajo en otro tramo, con la numeración seguida, para que las cifras se lean.
Los ganchos de un pedido tampoco tienen tope (el de 11 venía de esos 12). El paso mínimo es de
1 cm, para que una errata no pida miles de ollaos.

En lonas y baquetones, los repartidos tienen un **paso para los laterales** y otro
**para las cabezas** (delante y atrás). Los pedidos anteriores, que solo guardaban un
paso, lo usan en ambos grupos hasta que se edite. Cada cabeza sigue repartiéndose sobre
su propio ancho hecho, también si el remolque es distinto detrás.

## Pedidos con medidas de ganchos

Algunos pedidos traen las posiciones de los **ganchos** del remolque en vez de las de los
ollaos. El taller pone un **ollao en el medio de cada par de ganchos** y, si se quiere, uno
en cada extremo (no siempre a 2,5 cm). Las medidas suelen seguir el convenio de los ollaos
(delante y detrás de izquierda a derecha, laterales de atrás a delante) y van **sobre el
remolque**: para pasarlas a la lona hecha, que es 1 cm más grande, se suma medio
centímetro. A veces el pedido viene medido al revés.

## Ventana

De **malla con borde negro**, con una **persiana de lona enrollable** encima que se recoge
arriba enrollada y sujeta con dos cintas (IMG_3931); cerrada, la persiana tapa la ventana
como una solapa (IMG_3932).

## El remolque en el dibujo 3D

Para que se vea cuál es la parte de delante y cuál la de detrás (Iván, 30/09/2026: «ruedas o
enganche o algo»), la lona o el baquetón van sobre un **remolque genérico**, que no está a escala
de ningún pedido ni cambia ninguna medida de la lona o del cajón (sus medidas están en
`src/remolques/escena/constantes.ts`):

- **Delante**: lanza en V de tubo cuadrado con el **enganche de bola** en la punta y una **rueda
  jockey** pequeña que apoya en el suelo.
- **A media caja**: un **eje con dos ruedas** (neumático y llanta galvanizada) por fuera del cajón,
  con sus **guardabarros**.
- **Detrás**: dos **pilotos rojos** (con su parte ámbar hacia la esquina) abajo en la cara trasera
  del cajón, como en `IMG_3930.jpg`.

En las vistas rectas se lee siempre, con o sin cotas, **DELANTE** y **DETRÁS**: en el lateral y
desde arriba, cada uno en su punta; de frente y de espaldas, como título. Las cotas de abajo van por
debajo de las ruedas.

El **cajón es liso**, sin nervio ni reborde (Iván, 15/12/2026). En la hoja impresa la
lona va sin arrugas. Las aristas de la lona y los cierres van en negro y las de la chapa
y el chasis, en gris.

## Recogidas en la hoja con dibujo de confección (Iván, 15/12/2026)

Las vistas de delante y de detrás ya no llevan el pie «RECOGIDA». Si alguna cara recoge,
debajo de la vista lateral se añade una tercera fila con un detalle de la esquina de cada
cara. El título indica la cara y el cierre, por ejemplo «DELANTE: GOMA». Si una cara no
recoge, en su recuadro se lee «SIN RECOGIDA». Si ninguna recoge, se omite la fila.

Las tablas de ollaos y ganchos van debajo de todo, a todo el ancho de la hoja, también
bajo la columna de datos, y la caja de observaciones se acorta. Así caben 26 posiciones
por fila en lugar de 20. Si con eso no caben las observaciones, las tablas van solo bajo
las vistas y el dibujo, como antes, y la columna de datos llega hasta abajo.

Las vistas, siempre lo más grandes que se pueda: si a todo el ancho las tablas se
ahorran tramos y las observaciones son cortas (unas 6 líneas con solo ollaos, 2 con
ganchos), las vistas se agrandan contando con eso. En esa hoja las tablas no vuelven a
estrecharse: si aun así no caben las observaciones, baja su letra y, si tampoco, avisa.

## Rotulación

No se dibuja: no se sabe su sitio exacto. Solo se indica si lleva o no.

## Fotos de referencia

`tmp/fotos-remolques/` (en el PC de Iván, no se sube). Están: remolques enteros con goma
(varias formas), puentes de Hijos de Pedro López de cerca y ganchos corazón de cerca.
También ventana con persiana, traseras con goma y ollaos de cerca (IMG_3930 a IMG_3935).
Pendientes: cremallera y bastilla de cerca.

## Bastilla de abajo y ollao N14

La bastilla normal de 3 cm y la doble de 4,5 son independientes de la de
enfundar. Al elegir doble se propone el ollao grande N14. Se puede cambiar
aparte e indicar el acabado, por ejemplo LP (latón pulido) o NP (níquel pulido).
Sin ollaos se indica solo la bastilla. Los lados de las orejas siguen con BN 3.

El AR2606053 es el único caso visto con doble. De su plano sale la marca
del ollao a 1 cm hacia dentro desde el terminado.

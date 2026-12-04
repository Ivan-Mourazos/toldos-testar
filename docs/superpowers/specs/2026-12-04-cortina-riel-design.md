# Cortina con riel y sin riel en Puertas — diseño

Fecha: 04/12/2026. Decidido con Iván (Oficina Técnica) por partes.
Estudio de base: [docs/modelos/cortina-riel.md](../../modelos/cortina-riel.md)
(253 pedidos 2023-2026, segunda vuelta en su sección 13.1).

## Para qué

La oficina dibuja a mano unas 50 lonas cortina al año (artículos RPS
`CORTINARS` y `LONACORTINASRIEL`). Queremos que la web saque la ficha, el
plano, el corte para la máquina y la reserva, como ya hace con las puertas.
Primer pedido real: **AR.26.05863** (Portanova, entrega 17/12). Pedido de
contraste ya fabricado: **AR.26.05591** (Jaime).

## Dónde va

Dentro de Puertas, como dos modelos más, elegidos por el artículo de la línea
de RPS igual que el resto (`PUERTAENR`, `ABRIGO`, `SACOARENA`…):

| Artículo RPS | Modelo | Nombre en pantalla |
| --- | --- | --- |
| `CORTINARS`, `LCRSESCENARIOS` | `CORTINARIEL` | Cortina con riel |
| `LONACORTINASRIEL` | `CORTINASINRIEL` | Cortina sin riel |

Se aprovecha lo que ya funciona en Puertas: pestañas por pieza, Editar y
Guardar, vistas CAD, plano DWG con cajetín, corte optimizado con empates,
DXF/CMT a la máquina y reserva. No se duplica nada en una sección aparte.

## Alcance de la primera versión

Dentro: lo que piden el 05863 y el 05591. Lona rectangular con bastillas y
fijaciones por borde, ruedas, ollaos, cintas con mordaza, solape de unión,
lonas en espejo, empate y notas libres.

Fuera, hasta que salga un pedido que lo pida: ventanas y tramos de cristal,
lonas con dos caídas («270/232»), rotulación y curvas de riel.

## Unidades

**Centímetros en pantalla** (Iván, 04/12), con coma decimal. El resto de
Puertas sigue en mm; el plano, en cm como siempre.

## Ficha

Ficha a la izquierda y vistas a la derecha, como Saco y Abrigo. Pestañas
«Lona 1 · OF…», con «Añadir lona» y «Quitar lona».

### Bloque 1 · Lona y medidas

- Lona (buscador de siempre), rollo y cantidad de lonas iguales.
- **Medida de:** hueco / lona. Con hueco, cuántas lonas lo cierran.
- Ancho y caída.
- **Montaje del riel**, que propone el descuento de caída (siempre editable):

  | Montaje | Descuento |
  | --- | ---: |
  | Saheco directo a techo o pared (por defecto) | 3 |
  | Saheco soldado a tubo 4×4, con escuadras, o ruedas dobles | 7 |
  | Riel Torres (riel 40) | 10 |
  | Ganchos (corazón, eses) | 4 |
  | Sin descuento (la medida ya es de la lona terminada) | 0 |

  Sin riel, el montaje empieza en «Sin descuento».
- **Lonas en espejo** (casilla): con dos lonas, la B es la A con los lados
  cambiados.
- Resultado siempre visible: «Lona terminada A × C · cortada A × C».

### Bloque 2 · Bordes

Tabla de cuatro filas (arriba, abajo, izquierda, derecha) con: bastilla
(normal, doble, al corte, especial), medida y lo que lleva (varias marcas).
Izquierda y derecha se entienden **con la lona vista por el derecho**.

Lo que puede llevar un borde: ruedas, ollaos, atornillado a pared, unión con
otra lona, bolsa de tubo, velcro, cintas con mordaza, tira con ojetes.

Valores que propone la ficha (todos editables):

| Caso | Propuesta |
| --- | --- |
| Con riel | Arriba normal 4,5 + ruedas; abajo normal 4,5; laterales normal 4,5 |
| Sin riel | Normal 5 en los cuatro bordes |
| Bastilla normal / doble / al corte | 4,5 / 9 / 0 (sin riel, normal 5) |
| Borde con ollaos | Doble 9 (en el 05591 los ollaos van fuera; en el 05863, en la unión) |
| Borde atornillado a pared | Bastilla especial de 10 |
| Borde de unión con otra lona | No cambia la bastilla; con medida de hueco, +5 de solape en ese borde |

### Bloque 3 · Detalle de lo que lleva cada borde

- **Ruedas**: marca (Saheco, Torres, del cliente), simple o doble, número.
  Posiciones propuestas (Iván, 03-04/12):
  - con un lateral atornillado: la de la punta a 15 cm y el resto repartidas
    por igual desde el lado atornillado;
  - sin lateral fijo: repartidas con 10 y 15 cm en los extremos (05591).
  Se ven como cotas y se pueden corregir una a una.
- **Ollaos**: modelo (N14 LP), distancia del centro al borde terminado (2,5),
  paso máximo (50), tramo desde/hasta (por defecto todo el borde). Número =
  el menor que no pasa del paso; repartidos por igual.
- **Cintas con mordaza**: número (una por ollao por defecto) y largo de cinta.

### Bloque 4 · Notas del plano

Texto libre que sale tal cual en el plano («1 PERFIL SAHECO DE 270 CM»…).

## Cálculo

1. **Terminada.** Medida de lona: ancho tal cual; caída − descuento. Medida de
   hueco: ancho del hueco / número de lonas + solape de los bordes de unión;
   caída − descuento.
2. **Cortada.** Terminada + bastilla de cada borde. Las líneas de doblez van a
   la medida de la bastilla desde el corte (normal) o en dos líneas (doble).
3. **Ollaos y ruedas** como en el bloque 3, en coordenadas de la terminada.
4. **Empate.** Si la pieza cortada no cabe en el rollo, se empata a 2 cm con el
   paño entero abajo y la tira arriba (como el 05591). El optimizador de corte
   de Puertas elige rollo y colocación (menos ML, no empatar lo que cabe).

## Plano

Como el AR.26.05591: lonas vistas por el derecho, una al lado de otra (A, B),
con cotas de la terminada, rótulo por borde («B.N. + 3 RUEDAS SAHECO»,
«B.D. + 6 OLLAOS N14 LP CADA 50 CM +/-», «ATORNILLADO (10)»), ruedas y ollaos
dibujados, raya y rótulo del empate, notas, recuadro CORTE y cajetín. Capas de
la oficina: DISCO1 corte, DISCO2 dobleces y solape, ROTULADOR ollaos y letras,
texto y cotas.

## Casos de prueba

**AR.26.05591** (debe salir igual que el plano de Jaime, comparado capa a capa):
2 lonas de 135 × 300 con medida de hueco 270 en dos lonas, montaje Saheco
directo (−3), unión con solape 5. Terminada 140 × 297; cortada 153,5 × 306;
arriba B.N. 4,5 + 3 ruedas Saheco a 10 / medio / 15; abajo B.N. 4,5; lado de
fuera B.D. 9 + 7 ollaos N14 LP a 2,5 cada 48,67; unión B.N. 4,5; VIP-FR
naranja rollo 250, empate 2 (A1 250, A2 58), 4,23 ML; 7 mordazas con cinta de
40 por lona.

**AR.26.05863** (Portanova, PVC 650 azul Europa): 2 lonas en espejo de
363 × (315 + 10), medida de lona, descuento 3,5 (medido por Iván con las
ruedas). Terminada 363 × 321,5; cortada 382 × 330,5. Arriba B.N. 4,5 + 3
ruedas del cliente a 116, 232 y 348 desde el lado atornillado (confirmado por
el comercial el 04/12); abajo B.N. 4,5; lado de fuera atornillado, bastilla
10; unión B.D. 9 + 6 ollaos N14 LP en el tramo de 0 a 250 desde abajo: el
primero y el último a 2,5 de los extremos del tramo, como en el 05591 (de 2,5
a 247,5, cada 49).
Empate a 2 cm.

Pruebas de lógica (vitest) para terminada, cortada, ollaos, ruedas, espejo y
descuento; prueba del plano y del corte con los dos pedidos; capturas de la
ficha en claro y oscuro a 1280×720 y 1600×1000 en la instancia aislada.

## Riesgos

- Cobertura del estudio: solo 162 de 621 lonas con medida terminada leída;
  las propuestas son de partida y todo queda editable.
- El tramo de ollaos «para unir» del 05863 se toma desde abajo hasta 250;
  confirmar con el plano impreso antes de mandar a máquina.

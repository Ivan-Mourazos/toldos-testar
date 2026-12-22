# Lona piscina — diseño

Fecha: 21/12/2026. Decidido con Iván parte a parte. Reglas y evidencia:
[expediente](../../modelos/piscinas.md), [casos de RPS](../../modelos/piscinas-casos.md)
y [reglas del histórico](../../modelos/piscinas-reglas.md).

## Para qué

La oficina dibuja a mano en ZWCAD unas 25–50 lonas de piscina al año (cobertor
de invierno de PVC; artículos RPS `PISCINARECOVER` y `PISCINARECORD`, «LONA CUBRE
PISCINAS BICOLOR»; ~670 pedidos desde 2003). Queremos que la web haga lo mismo
que con el resto de productos: hoja de pedido → plano DWG con cajetín, corte
para la máquina y reserva en RPS.

## Alcance de la primera versión

Dentro:

- Formas: **rectángulo** y **polígono por lados y diagonales** (≈12 de cada 19
  pedidos de 2026).
- Amarre **con mordaza** completo; **con goma** con los metros escritos a mano.
- Extras: **rejilla de desagüe** y **refuerzo perimetral**.
- Varias lonas en un mismo pedido (una pestaña por lona: «LONA A», «LONA B»…).

Fuera (se siguen dibujando a mano): curvas, fondos redondos, escalera romana,
formas libres por plantilla, solapas con velcro, cortes de escalera, perfil de
capota, mantas de burbujas. Si el pedido es una de esas formas, la web lo dice
(«Esta forma aún se dibuja a mano en ZWCAD») y no genera nada.

## Dónde va

**Sección propia «Piscinas»**, al nivel de Toldos, Puertas y Remolques (decisión
de Iván frente a meterla como modelo de Puertas).

- Código propio: `src/piscinas/` (dominio, plano, corte, RPS) y
  `src/client/piscinas/` (pantalla). Pedido guardado de tipo `kind: 'piscinas'`.
- Entrada en el menú de inicio: «Lona piscina».
- Se abre el pedido por su número como en el resto. Si sus líneas de RPS son
  `PISCINARECOVER` o `PISCINARECORD`, va a Piscinas con cliente y fecha de RPS.
- **Se reutiliza sin copiar** (importando los módulos que ya existen): cabecera y
  autor al coger el pedido en CoordinaOT, Editar/Guardar, papelera y borrador,
  escritura de DXF/DWG y cajetín TGM, colocación optimizada en el rollo, envío del
  corte (DXF con DISCO1/CUTTER, CMT y carpeta del técnico), aviso de stock de lona
  y reserva en RPS. Si alguna de esas piezas está atada a Puertas o Toldos, se
  extrae a un módulo común en lugar de duplicarla.
- **Propio de Piscinas**: ficha, geometría, reparto de mordazas, paños, reglas de
  materiales, plano y nota de fabricación.

## Unidades

Centímetros en pantalla con coma decimal (como la hoja de papel); el plano en cm.

## Ficha

Ficha a la izquierda y vistas (plano y corte) a la derecha. Orden de la hoja
«LONA PISCINA».

### Bloque 1 · Lona y medidas

| Dato | Valores | Por defecto |
| --- | --- | --- |
| Lona | Buscador de lonas filtrado a piscina: Recover azul claro 220/250/300, NS86 azul/negro 250, verde/crema 250/300, Pool. Aviso de stock como en el resto. | — |
| Las medidas son | Hueco del vaso · Lona hecha | Hueco del vaso |
| Aumento por lado | cm, solo con «hueco» | 25 |
| Forma | Rectángulo · Polígono | Rectángulo |
| Rectángulo | Largo y ancho | — |
| Polígono | Lados AB, BC, CD… y diagonales desde A (AC, AD…). Bastan n−3; si se meten más se comprueban. | — |
| Lado casa | Lado del contorno donde está la casa (se rotula) | sin indicar |

Aviso si el polígono no cierra: una diagonal extra que difiere más de 1 cm de la
calculada → «La diagonal AD medida (686,5) no cuadra con los lados: daría 690,2.
Revisa los lados o la diagonal.»

### Bloque 2 · Amarre

Con mordaza (por defecto):

| Dato | Por defecto |
| --- | --- |
| Rosca | M8 (M10 posible) |
| Inox (mordazas y carracas) | No |
| Largo de cinta con piquete (cm) | 60 |
| Distancia entre mordazas (cm) | 70 (habitual 60–70) |
| Esquinas | Carraca de 25 · Mordaza en diagonal |
| Mordazas por lado | Calculadas (ver Cálculo), **editables lado a lado** |
| Cintas de tensado de 200 con mordaza | 1 |
| Carracas de 35 (piscinas grandes) | 0; cantidad y largo a mano |
| Reutiliza los anclajes | No (si sí, sin tornillos, tacos ni conjuntos) |

Con goma: distancia entre ollaos, diámetro de goma (8 mm), **metros de goma a
mano** y número de ganchos.

### Bloque 3 · Extras

- Rejilla: ancho (30), largo, lado al que va paralela y distancia a ese lado;
  material `PANPISCINA` (paño de stock de 35, por defecto), Sedocrom 3ª azul de 300
  o «la trae el cliente».
- Refuerzo perimetral: No · 35 · 40.

### Bloque 4 · Notas

Texto libre que va al plano.

## Cálculo

Reglas del histórico (456 DWG y 571 OF; peso a 2024–2026). Entre paréntesis,
casos que cuadran / no cuadran.

| Qué | Regla |
| --- | --- |
| Lona hecha | Hueco + aumento por lado. En el polígono, cada lado se desplaza hacia fuera paralelo a sí mismo; las esquinas se cierran en la intersección. Con «lona hecha», la medida tal cual. |
| Contorno de corte | Lona hecha + **4,5 cm** por lado de bastilla (63/11 en 2024–2026). |
| Refuerzo | Línea a 35 o 40 cm hacia dentro de la lona hecha. |
| Mordazas | Por lado: ⌈lado hecho ÷ distancia⌉ − 1 intermedias repartidas por igual + 1 en cada esquina (carraca o mordaza en diagonal). Es la propuesta; el número de cada lado se puede cambiar y manda. Marcadas a 2 cm del borde hecho. |
| Paños | Paralelos al lado corto (110/2). Nº = ⌈(corte − 2) ÷ (rollo − 2)⌉ con **solape de 2 cm** (112/0; solape 184/3). Largo de cada paño = lado de corte, **sin margen** (89/0). El último paño se corta al ancho que falta. |
| Opción 2 | Se propone siempre el reparto que menos lona gasta, aunque salgan tiras estrechas o más soldaduras (Iván, 22/12/2026). Si no es el habitual (lado corto, o alineado con un lado en polígonos), el habitual queda como opción 2. AR.26.05434: 38,91 girado frente a 44,10 ML. |
| Polígono | El contorno de corte se reparte en bandas paralelas a la orientación elegida con el mismo solape; cada paño se recorta al contorno y se coloca en el rollo con la colocación optimizada de siempre. |
| ML de lona | Desarrollo en el rollo de los paños colocados. |

Reserva (artículos de RPS):

| Artículo | Cantidad |
| --- | --- |
| Lona elegida (ML del ancho) | ML de los paños |
| `PIQUETACIN25MM4,` piquete soldado de 25 | Mordazas + carracas de 25 |
| `PASABLSNEGR25MM` pasador BLS | Igual que piquetes (161/57 en OF con ambos) |
| `HEBIPRHC25MM` / `HEBIPRAIA425MM` hebilla de presión (mordaza) | Mordazas + cintas de tensado |
| `TENCARAC25MMNM` / `TENCARAIA425MMNM` carraca de 25 | Esquinas con carraca |
| `TENCARAC35MMNM` / `TENCARACIN35MMNM` carraca de 35 | Cantidad escrita |
| `CINTASNEGR25MM` cinta de 25 (m) | Puntos × (largo + 15) + 2 m por cinta de tensado (regla escrita en la plantilla de la oficina: «darle 15 cm + para poder tirar») |
| `CINTANEGR35MM` cinta de 35 (m) | Carracas de 35 × largo escrito |
| `CONPISACINM8` conjunto piscina M8 | Un conjunto por punto (no si reutiliza anclajes) |
| `TORPISACINM1018` + `TACHEMLATOM10` (M10) | Pareja por punto (125/2) |
| `CINPVCNEGR45MM` tira de PVC 45–48 (m) | Perímetro de la lona hecha |
| `GOMAELBLAN8MM` goma (m) | Metros escritos |
| Ganchos | Cantidad escrita (código del gancho San Cristóbal: duda) |
| `PANPISCINA` (ML35) / `SEDOCRAZ15P300` (ML300) | Largo de la rejilla (11/5 en 2026) / ML del rollo; nada si la trae el cliente |

Las cantidades se pueden revisar antes de reservar, como en el resto de
productos.

## Plano

DWG con cajetín TGM, en cm, con las capas habituales de la oficina:

- Contorno del vaso (si se metió el hueco) y contorno de la lona hecha con cotas
  por lado; en polígono, también las diagonales.
- Línea de refuerzo y franja de rejilla acotadas.
- Mordazas marcadas a 2 cm del borde; carracas en diagonal en las esquinas.
- Rótulos «LADO CASA» y «DERECHO».
- Nota de fabricación con el texto de la oficina, por ejemplo:
  «BASTILLA NORMAL + TIRA TODO ALREDEDOR · - 4 CARRACAS (2,5) COSIDAS (EN
  ESQUINAS) · - 36 MORDAZAS (2,5) COSIDAS - CINTAS NEGRAS CON PIQUETE DE 60 CM DE
  LARGO - TACOS PISCINA (M8) - CINTA (2,5) CON MORDAZA PARA TENSADO LONA 200 CM».
  Con refuerzo: «+ REFUERZO DE 35 CM A CONTINUACIÓN».

## Corte

- Vista de empates como la de Jaime en el AR.26.05710 (Iván, 22/12/2026): los rollos en amarillo encima de la piscina,
  con el nombre de cada paño y el número de cada empate; los mismos que llevan los paños en el rollo.
- Paños A1, A2… dentro del contorno de corte, con el solape de 2 cm, numerados.
- En polígonos, cada paño recortado al contorno y colocado en el rollo.
- Rejilla aparte.
- Opción 1 / opción 2 claramente excluyentes cuando la girada ahorra lona.
- A la máquina igual que el resto: DXF (DISCO1/CUTTER), CMT y carpeta del técnico.

## Errores y avisos

Solo avisos con motivo concreto, en castellano llano, que dicen qué falta y cómo
seguir: polígono que no cierra, lado más corto que dos distancias de mordaza,
lona sin stock, forma fuera de esta fase.

## Casos de prueba

Pedidos reales como pruebas, con lo esperado sacado de su DWG y de RPS:

| Pedido | Qué comprueba |
| --- | --- |
| AR.26.05269 | Rectángulo 867 × 467 (lona hecha), carracas, refuerzo: corte 876 × 476, 4 paños de 4,76 = 19,04 ML; 36 mordazas + 4 carracas = 40 piquetes; tira 26,68 m |
| AR.26.03912 | Rectángulo con carracas: 38 mordazas; tira 28,28 m |
| AR.26.04000 | Rectángulo 1050 × 550: 5 paños de 5,59; 42 mordazas + 4 carracas |
| AR.26.04665 | Mordaza en esquinas, verde/crema 250: 40 mordazas |
| AR.26.05434 | Opción 2 girada: 3 × 12,97 frente a 6 × 7,35 |
| AR.26.05710 | Polígono por diagonales: 49 puntos tras ajustar lados; ≈ 29,8 ML |
| AR.26.05207 | Escalonado: ≈ 19,3 ML |

Además:

- Pruebas unitarias (vitest) por pieza: contorno desde lados y diagonales y
  aviso de cierre; desplazamiento del aumento; mordazas por lado; paños y solape;
  materiales y artículos; nota del plano.
- Comparación capa a capa del plano generado con el DWG de la oficina (al menos
  5269 y 5710): tabla de lo que falta o sobra.
- Capturas en la instancia aislada, claro y oscuro, 1280×720 y 1600×1000.

## Dudas abiertas (no bloquean)

Para Jaime y Alberto (detalle en el expediente):

1. ¿Cuándo se aprovecha un paño estrecho en otro corte o en un retal?
   (AR.26.04000: el plano dibuja 5 paños y RPS imputa casi 4.)
2. ¿Se añaden siempre 15 cm a la cinta con piquete? (AR.26.05521, AR.26.05207.)
3. ¿Cómo se imputan rejilla, goma y tira cuando salen de stock o de retales, y
   qué artículo es el gancho San Cristóbal?

## Riesgos

- La colocación de paños recortados de polígonos en el rollo es la parte más
  nueva; si la colocación común no admite piezas no rectangulares, se extrae lo
  necesario y se prueba con 5710 y 5207.
- Las reservas históricas no cuadran enteras con ninguna regla (0/51 OF iguales):
  se reserva por regla y se deja revisar antes de reservar.

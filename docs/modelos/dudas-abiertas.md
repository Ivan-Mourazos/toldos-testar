# Dudas abiertas

## Máquina de corte · todos los productos (30/12/2026)

Las pide Iván; hay que preguntarlas a quien lleva las máquinas. En la web, en «Estado de los modelos» → «Máquina de corte».

- **Q-MAQ01 · Largo máximo del corte.** ¿Cuánto admite cada máquina, la vieja (CMT) y la nueva (DXF)? Si un pedido lo
  pasa, ¿se parte en dos cortes? La web no pone límite en ningún producto. Como pista, entre 479 CMT de 2025 y 2026 hay
  rectas de corte seguidas de hasta 46,8 m (AR2600191). Eso dice lo que se ha dibujado, no el límite.
- **Q-MAQ02 · Círculos: DISCO1 o CUTTER.** ¿Con qué herramienta van los círculos y las curvas cerradas? ¿Depende del
  diámetro o de la máquina? Hoy no hay un criterio único:
  - Bolsas: discos de unos 20 a 52 cm en DISCO1. Así están los círculos de AR2502313 y AR2603802.
  - Remolques, máquina vieja: curvas de menos de 30 cm de radio en CUTTER (`src/cmt/curvasCutter.ts`, 16/11/2026). Con
    esa regla, todos los discos de las bolsas irían en CUTTER.
  - Círculos enteros en esos 479 CMT: por debajo de 10 cm, 35 en CUTTER; de 10 a 30 cm, 25 en DISCO1 y 6 en CUTTER;
    de 30 a 70 cm, 39 en DISCO1.

## Combursa · dibujos de confección (15/12/2026)

- **Q-ACD01.** Iván debe decidir si una vista nueva del maestro sustituye
  a la de lote cuando difieren. Se mantienen los 113 dibujos de lote.
- **Q-ACD02.** ¿Dónde está la vista de confección de `430129-0039`?
  Bajo el rótulo del maestro hay una pila de corte de 7.406 × 1.982 mm.
  No hay una vista individual con sus cotas y su canalón. Las referencias
  `420148-0201` y `420148-0205` tienen vista sin cotas imprimibles.
- **Q-ACD03.** Falta localizar las vistas de las cortinas y túneles con
  programa propio que no aparecen en los dos maestros ni en los lotes.
  Falta también confirmar las variantes, materiales y juegos de canalón
  señalados en el [recuento de cobertura](./assa-combursa-cobertura.md).
  El recuento separa los casos a mano de los que solo carecen de dibujo.

## Combursa · decisiones de Taller sobre cortinas 410

| Duda | Qué se consultó | Estado |
| --- | --- | --- |
| Q-A410-01 | `410174-0049`. ¿Cuántas solapas lisas de 350 × 300 y cuántas tiras de 300 × 1.400 lleva cada cortina? En 25-10-2025 hay una tira con marcas extra y la nota «cortar primero» en el lote de 6. En 06-12-2025 rectificado figuran dos tiras de 300 × 1.400 para una sola cortina. ¿La primera sirve de muestra para rotular el resto? En `410155-0002`, el maestro anota ×4 y el bloque rotulado de máquina del 10-10-2026 dibuja once solapas en total sin multiplicador para un pedido de cuatro cortinas. ¿Cuántas solapas se cortan por unidad y se repite el bloque? | Resuelta. Por cortina, la `0049` lleva 11 solapas sueltas, 4 en tira marcada y dos tapas de 900 g, una perforada. La `410155-0002` lleva cuatro solapas de 1 mm, dos sesgados de 2 mm y dos refuerzos de 300 × 400 de 2 mm, además del cuerpo. |
| Q-A410-02 | `410129-0003`. RPS usa la referencia para una puerta plegable `410120-0003` y para una cortina superior `TWP 300×300×2500`. ¿Qué dibujo y despiece corresponden a la cortina? | Resuelta. En `OK410129.dwg` está la variante superior `TWP 300×300×2500`. La línea de puerta plegable sigue a mano. |
| Q-A410-03 | `410129-0105`. El maestro `OK410129.dwg`, rótulo `OK410129-105`, dibuja cinco agujeros Ø40 con paso de 425 mm. Máquina lleva seis con paso de 340 mm en 09-11-2024, 16-11-2024 y 04-10-2025. ¿Qué dibujo manda para el próximo corte? | Resuelta. La vista de corte `OK410129-105` del mismo maestro y máquina llevan seis agujeros Ø40 a paso de 340. |
| Q-A410-04 | `410241-0011` y `410242-0004`. Los maestros y el DXF de 22-06-2024 rotulan la letra D o C en las cinco piezas. El DXF de 26-09-2026 lleva también el número. Se ve la misma diferencia entre plano y máquina en `410241-0017` y `410242-0008` (30-11-2024), y `410245-0001` y `410252-0003` (09-11-2024). En `410122-0007`, el maestro indica D y máquina rotula A1, A2 y A3. ¿Qué se marca sobre cada pieza? | Resuelta. Letra y número en ROTULADOR a 10 mm en cada paño, como el lote del 26-09-2026. |
| Q-A410-05 | `410172-0104` y `410173-0104`. Los maestros dibujan 12 solapas y en 11-05-2024 se ven los cortes de separación con disco. En 25-10-2025 las separaciones se dibujan con rotulador. También se marcan separaciones en `410174-0060` (noviembre de 2024), `410172-0105` y `410173-0105` (17-05-2025), `410174-0063` (11-10-2025), `410174-0025` (27-07-2024, lote rotulado), las dos manos `410170` y `410171` acabado `0002` (23-03-2024) y `0003` (04-10-2025), y `410173-0106` (21-03-2026). ¿Se entregan las solapas ya cortadas o en tiras marcadas? | Resuelta. Las solapas lisas se cortan separadas y las destinadas a rotular van en tiras con las separaciones marcadas. |
| Q-A410-06 | `410129-0002`, `410129-0051`, `410129-0205` y `410129-0206`. El maestro dibuja dos marcas de 20 mm a cada lado. Se ven los agujeros y faltan las marcas laterales en los cortes de 13-04-2024 y 11-01-2025 de la `0002`, en los de 30-06-2023 y 03-02-2024 de la `0051` y en el 14-07-2023 de las `0205` y `0206`. ¿Hay que rotularlas en máquina? | Resuelta el 03/12/2026. Jaime confirma que las cuatro marcas de 20 mm se hacen con ROTULADOR. Iván indica retranquear 15 mm las marcas cortas que tocan el borde en Combursa, conservando su largo. |
| Q-A410-07 | `410129-0005`. RPS trae `300×300×300` en cuatro líneas. El maestro y los cortes de 27-07-2024 y 23-08-2025 tienen 3.000 mm de largo. En `410129-0211`, RPS y el cuerpo del maestro dan 2.200 mm, pero el frente de 3 mm mide 3.100 mm en el maestro y el DXF del 14-03-2026. ¿Qué largo se prepara en cada referencia? | Resuelta. La `0005` mide 3.000 de largo y 1.000 de ancho (300 + 300 + 300 + 50 + 50). El frente de la `0211` mide 2.200. El corte a 3.100 fue un error. |
| Q-A410-08 | `410143-0003`. En 18-08-2023 los dos círculos de Ø8 del frente se cortaron con CUTTER. En 08-06-2024 se hicieron con ROTULADOR. El maestro los dibuja como marcas. ¿Qué herramienta se usa para esta referencia? | Resuelta. CUTTER para los círculos de la lona de 2 mm y ROTULADOR para los de la lona de 3 mm. |
| Q-A410-09 | `410245-0005`. El 22-06-2024 aparece la letra D en la capa del rotulador. En el palet 1–2 del 08-02-2025, D y los números de pieza están como rótulos del plano. En `410122-0008`, el maestro indica D y los DXF del 10-05 y 17-05 de 2025 dejan los números de paño como texto del plano. ¿Hay que marcar la D sobre la lona? | Resuelta. Letra D y número pequeño en la lona de cada paño. |
| Q-A410-10 | `410251-0002`. Los tres cortes guardados piden PVC negro de 580 g. La OF `0216014` del 10-05-2025 imputó POLYMAR negro de 650 g. En el lote 16-04-2025 pasa lo mismo en el bloque de `410123-0005`, `410241-0007`, `410242-0003` y `410245-0002`. En `410252-0002`, máquina pide 580 g y la OF `0215988` imputa POLYMAR de 620 g. Las dos fichas de POLYMAR terminan en «(580)». ¿Qué gramaje preparamos para el siguiente lote de estas referencias? | Resuelta. PVC negro de 580 g. Las imputaciones de POLYMAR correspondían a un cambio por falta de material. |
| Q-A410-11 | `410143-0004` y `410143-0005`. El maestro `HOK410143.dwg` deja 300 mm de lona a cada lado de la abertura del frente. El DXF del 23-03-2024 de la `0004` y los del 26-04 y 03-05 de 2025 de la `0005` dejan 400 mm. ¿Qué medida se corta en el siguiente pedido de cada referencia? | Resuelta. 300 mm por lado en las dos referencias. Los 400 mm de máquina fueron un error. |
| Q-A410-12 | `410186-0001` y `410187-0001`. Los maestros dan una tira de lona de 1 mm de 416,2 mm de ancho. Las dos manos se cortaron a 400 mm en el 21-07-2023. El 14-10-2023 se cortó a 416,2 mm la `410187-0001`. ¿Qué ancho se prepara para cada mano en el siguiente lote? | Resuelta. La tira de 1 mm mide 416,2 mm en las dos manos. |
| Q-A410-13 | `410179-0053`. El 30-08-2025 se cortan los cuerpos con disco y los círculos de las tapas se dibujan con rotulador. El 01-10-2025 ambas operaciones se hacen con cuchilla. En agosto los dos cuerpos del bloque llevan trazos de rotulador y en octubre solo los lleva el primero. ¿Con qué herramienta se corta el cuerpo, se perforan o se marcan las tapas y cuántos cuerpos van rotulados? | Resuelta. CUTTER para el cuerpo de 2 mm. DISCO1 para las tapas de 900 g y CUTTER para sus círculos interiores. Se conservan las marcas de los cuerpos del maestro. |

## Cortinas de túnel de Combursa

| Duda | Qué se consultó | Estado |
| --- | --- | --- |
| Q-ATU02 | ¿Por qué figuraban seis unidades de más de `P1602304-0001` en la línea 8 del pedido `AR.26.05285` (LOTE 05-12)? | Resuelta. Tamara confirmó el 01/12/2026 que fue un error suyo y que ya lo corrigió. El corte y el papel del cortador usan las 18 unidades de RPS. |
| Q-ATU03 | Confirmar el juego completo y la herramienta de cada marca, agujero y accesorio del techo con vierteaguas `D001624514-001`. | Resuelta. Jaime confirma el corte como en el modelo 420150. Se emplean las medidas y el juego de la plantilla propia, `D001624514.dwg`. |

- **Q-ATU01 (Iván, 27/11/2026).** Los techos NT 600 no caben de tres en
  tres: el LOTE 05-12 estaba mal y van de dos en dos. Al NT 900 se le
  quita 1 mm (1020) para que vayan dos en el rollo de 2040 mm.

[Regla y comparación de las cortinas de túnel](./assa-combursa-tuneles.md).

## Combursa · 26/11/2026

Respuestas de Jaime y comprobaciones en el
[catálogo de corte](./assa-combursa-catalogo.md#respuestas-de-taller). Todas resueltas el 30/11/2026.

- **Q-ASC01 y Q-ASC02.** Las cortinas `410xxx` se cortan a máquina, se cosen
  y van en sus palets, sin envarillar. El dibujo corresponde a la referencia
  y las cotas se toman de TWB, TWT, OP, etc. Las cuatro variantes
  [contrastadas](./assa-combursa-cortinas-410.md) ya salen en tiradas por material.
- **Q-ASC03.** `420150-0133` habilitada en PLASTEL roja de 2.040 mm.
  La `410130-0172` sigue a mano. Lleva PLASTEL negra de 2.040 mm, PVC
  negro de 900 g y lona de 3 mm. Los materiales comparten DXF con tiradas
  separadas.
- **Q-ASC06 · 420148-0115 (30/11/2026).** La oficina la guardó en `COMBURSA (CRAWFORD).dwg`
  a 9.815 × 661, la medida del LOTE 23-05. La web la corta por la plantilla.
- **Q-ASC08 · 420148-0118 (Iván, 27/11/2026).** La plantilla la dibuja a NT 600
  (10.615 × 661) y así se cortó en el LOTE 17-10, pero el pedido ROBA010646
  (`AR.26.04884`, posición 70) y RPS dicen NT 900: se hizo mal. La web la corta a
  10.615 × 961. La oficina corrigió la plantilla a 961 el 30/11/2026 y la web la corta
  por la plantilla, sin aviso.
- **Q-ASC09 · 430127-0068 (30/11/2026).** La oficina guardó el cuerpo en
  `COMBURSA (CRAWFORD).dwg`: 3.803 × 691 con 14 agujeros y 2 rayas de rotulador, con su
  canalón. La web ya la corta.
- **Q-ASC11 (Iván, 30/11/2026).** Manda siempre la plantilla. Los cortes anteriores solo
  sirven de comprobación y no se toman al 100 %: pueden estar mal.
- **420150-0126 (27/11/2026).** ASSA cambió la referencia a NW 2.900
  (pedido ROBA012908, `AR.26.05801`, posición 90: «Clad w.r.c NW2900 NH3400
  NT600») y la oficina actualizó `COMBURSA (CRAWFORD).dwg`: cuerpo de
  9.702 × 666 mm (antes 9.752), 10 agujeros centrales y canalón de 3.060 mm
  (mitades de 1.530). RPS sigue diciendo NB=2950; la web corta NB 2.900 y avisa.
- **Q-ASC04 (27/11/2026).** La descripción de RPS de la `430127-0023`
  (`NT600NB3450NH3600`) está mal. El pedido del cliente CRW3 022074
  (`AR.25.01183`, línea 17) pide «Lona envolvente con vierteaguas NT600
  NB=2900», igual que la plantilla (corte 2.953 × 691 mm, canalón de
  3.063 mm) y el Excel de medidas (2.903 × 625 mm). La web la corta con
  NT 600 y NB 2.900 y avisa de que RPS dice otra cosa.
- **Q-ASC05.** Desde el 03/12/2026 RPS dice NT 900, NB 3.450 y NH 3.200 mm
  para la `430172-0010`: se corta con su propio dibujo y canalón de la plantilla.
- **Q-ASC07 y Q-ASC10.** Reconocidos los rótulos de tres cifras
  `-049`, `-059` y `-105`, y las equivalencias de nombres `H7A` con
  `7A` y `D00…-001` con `P…`. Se habilitan la `420102-0049` y la
  `420102-0059`. La `420102-0102` sigue sin pedidos localizados.
  Se confirma que se hizo la `410122-0006` en `AR.21.02474` (56 uds.)
  y `AR.25.01976` (18 uds.). Las muestras `MUESTRALONA` son siempre
  manuales.

## Puertas de Belts Vigo y Puertas Luz · 24/11/2026

Estudio de las plantillas `BELTS VIGO.dwg` y `PUERTAS LUZ.dwg`, las hojas escaneadas de pedido (`RPS\VENTAS\PEDIDOS\{año}`), los PDF de planteamientos y los cortes reales de `maqcorte` de los 31 pedidos históricos ya fabricados (todas las OF cerradas con `RealEndDate` en RPS: 20 de Belts Vigo y 11 de Puertas Luz). Expediente y contraste en [puertas-belts-luz.md](./puertas-belts-luz.md).

**Confirmado por Iván (24/11/2026):** todas las puertas se dibujan por el revés; la «vista por el revés» de Belts Vigo y Puertas Luz es correcta.

### Dudas que siguen abiertas (2)

| Código | Cliente | Pregunta para Iván / taller | Qué hace la web mientras tanto |
| --- | --- | --- | --- |
| Q-BV03 | Belts Vigo | En 3 años han repetido 3 veces el mismo croquis fotocopiado de enrollable sencilla sin saco (`AR2400015`, `AR2401252`, `AR2600848`: cordón Ø4,5 arriba, ventana de 700 mm sin E.T. intermedias, vaina Ø40 abajo y remate doble de 50 mm / tira B.N. de 190 mm), aparte de 4 `PUERTAPLET` sueltos. ¿Queréis un tipo propio para esa puerta o se sigue haciendo a mano? | Queda fuera de Enrollable y Apilable; RPS avisa cuando entra un `PUERTAPLET`/`PUERTAPLETRAM`. |
| Q-PL04 | Puertas Luz | En las enrollables transparentes 4 de 5 puertas llevan **60 mm** de margen lateral blanco (como la foto del cliente). En las dos hojas donde comercial anotó a mano *«15 cm de blanco en laterales»*, Tamara puso **150 mm** (`AR2603463`, 3730 mm) pero tú dejaste **60 mm** (`AR2602586`, 1980 mm). ¿Se deja siempre 60 mm salvo que se pidan 150 mm expresamente, o depende del ancho? *(La cabecera es 135 mm en 4 de 5 puertas y 225 mm en `AR2604660` por ajuste del tramo superior; queda editable.)* | Propone 60 mm de margen lateral (con botón rápido 150 mm) y 135 mm de cabecera, ambos editables en «Tramos». |

### Dudas resueltas por pedidos anteriores (24/11/2026)

- **Q-BV01 · resuelta por pedidos anteriores (24/11/2026):** la bajada de la E.T. inferior depende del tubo inferior pedido en la hoja (**Ø40 → 130 mm**, **Ø50 → 140 mm**, **Ø60 → 130 mm**, **30×80 → 160 mm**, con marca a `2 × bajada`) y el saco exterior mide **390 mm** por defecto (bolsillo estándar de 170–180 mm, en 9 de 11 pedidos) o **`2 × faldón + 40 mm`** cuando la hoja acota otra altura (`150 mm → 340 mm` en `AR2602598`; `580 mm` en `AR2600478` al envolver faldón + tubo Ø50). La web ofrece botones rápidos por tubo inferior (`Ø40`, `Ø50`, `Ø60`, `30×80`) y saco editable.

| Pedido (OF cerrada) | Técnico / rev. | Qué pidió la hoja | Bajada E.T. inf. | Saco maqcorte |
| --- | --- | --- | --- | --- |
| AR.26.04762 (2026-10-14) | IVÁN | Tubo rectangular 30×80, faldón negro/amarillo | 16 cm (marca 32) | 288 × 39 cm |
| AR.26.04618 (2026-10-14) | IVÁN | Tubo rectangular 30×80, faldón negro/amarillo | 16 cm (marca 32) | 288 × 39 cm |
| AR.26.02598 (2026-07-28) | IVÁN / JAIME | Tubo Ø60 + **faldón 150 mm** | 13 cm (marca 26) | 366 × 34 cm (`2×15+4`) |
| AR.26.00478 (2026-03-26) | TAMARA / ALBERTO | Tubo Ø50 + faldón 150 mm | 14 cm (marca 28) | 430 × 58 cm (envuelve todo) |
| AR.25.05965 / 01549 / 00554 / 24.00462 | LUCÍA G / PAULA (rev. JAIME) | Tubo Ø40, bolsillo negro 17 cm | 13 cm (marca 26) | 320 × 39 cm |
| AR.25.05886 (2025-12-09) | LUCÍA G / JAIME | Tubo Ø50, faldón negro 180 mm | 14 cm (marca 28) | 320 × 39 cm |
| AR.25.05363 (2025-11-12) | ALBERTO | Tubo Ø40 | 12 cm (marca 24) | 283 × 39 cm |
| AR.24.03480 (2024-07-15) | JAIME | Tubo Ø40 | 14 cm (marca 28) | 280 × 39 cm |

- **Q-BV02 · resuelta por pedidos anteriores (24/11/2026):** en enrollables con pletina `30×10` o `40 mm` la E.T. se corta de **100 mm (`10 cm`)**. La nota de taller de `AR2501549` (rev. Jaime) exige un hueco útil de `5–5,5 cm` con electrodo de `2 cm` (`9,5 cm` acotado) y en `maqcorte` se corta de `10 cm` (+0,5 cm de seguridad) en **6 de 7 pedidos** (`AR2400462`, `AR2500554`, `AR2501549`, `AR2505965`, `AR2604618` y `AR2604762` de Iván en sep 2026; solo `AR2505886` de Lucía G cortó `10,5 cm`). La web mantiene **100 mm** por defecto en enrollable (`135 mm` en Ø40, `125 mm` en Ø35).

- **Q-PL01 · resuelta por pedidos anteriores (24/11/2026):** práctica vigente 2026 confirmada: en **apilables y enrollables de lona** el faldón exterior se corta a ancho **`F` exacto** (4 de 4 pedidos en 2026: `AR2600326`, `AR2600374`, `AR2600508` de Lucía G y `AR2602927` de Adrián; en 2025 Lucía G cortaba `F+3` en `AR2501810`, `AR2503726` y `AR2505627`). En **enrollables transparentes** va siempre **`F + 30 mm`** (5 de 5 puertas en 2025–2026, 3 técnicos: `AR2501810` L4/L5, `AR2602586`, `AR2603463`, `AR2604660`) porque la pestaña de 3 cm para cerrar la E.T. va en el propio `SACO DE 350`. Ya coincide con el valor por defecto de la web.

- **Q-PL02 · resuelta por pedidos anteriores (24/11/2026):** el saco de arena de `220 mm` lo piden **10 de 10 pedidos de 2025–2026** en la hoja (*«+ BOLSA APARTE PARA LLENARLA DE ARENA»*; solo faltó en el primero de dic 2024, `AR2406937`). Por tipo en 2026: en **lona** (apilable y enrollable), **`F` exacto y marca a 30 mm** (`190 mm`, 4 de 4 pedidos: `AR2600326`, `AR2600374`, `AR2600508`, `AR2602927`); en **enrollable transparente**, **`F − 60 mm` y marca a 50 mm** (`170 mm`, 5 de 5 puertas en 2025–2026: `AR2501810` L4/L5, `AR2602586`, `AR2603463`, `AR2604660`). Ya coincide con el valor por defecto de la web.

- **Q-PL03 · resuelta por pedidos anteriores (24/11/2026):** no depende de un umbral de 5 m (`AR2505627` mide 5060 mm y pide `80 × 70` sin parches): **siempre viene acotado en la hoja escaneada de Puertas Luz**. Hojas con `RECORTE PARA PASACINTA 80.00 × 70.00` sin parches (`AR2505627`, `AR2600374`, `AR2600508`, `AR2602927`) → corte `80 × 75 mm`, E.T. `120 mm`. Hojas con `125.00 × 70.00` y `PARCHE REFUERZO` (`AR2501810` L1/L2, `AR2503726` L1/L2) → corte `125 × 75 mm` + parches de refuerzo. La web mantiene `80 × 75 mm` por defecto con acceso rápido `80 / 125`.

## Enrollado de puertas con tubos interiores · 12/11/2026

Iván confirma eje Ø80, LAC900, refuerzos Ø30 o Ø42 y entradas orientadas hacia el eje.
El arranque se estima en tres vueltas, sin cota fija. Se busca repartir los tubos alrededor
sin pisarlos. [Estudio geométrico preliminar](./puertas-enrollado-tubos.md).

- **Q-ENR-P01:** espesor real de lona, abultamiento de la entrada y referencia de su eje pendientes de medir. La web supone de 1,2 a 1,8 mm por vuelta con lona de 0,8 (Iván, 29/12/2026: engorda más de lo que se contaba). Es un supuesto apoyado en el AR2605784: falta medir el diámetro de un rollo acabado y sus vueltas.
- **Q-ENR-P02:** recorrido y contacto de la lona pendientes de contrastar con un enrollado físico.
- **Q-ENR-P03:** pendiente incorporar crecimiento entre tubos, comprobar dos/tres/cuatro vueltas iniciales y continuar el patrón si se supera el primer grupo.
- **Q-ENR-P04:** pendiente confirmar la separación admisible entre refuerzos por funcionamiento y resistencia. El ajuste geométrico no certifica esa condición.
- **Q-ENR-P05 · Remates con tubo de Ø50.** El cierre de abajo (14 cm, Q-TGM05) y la E.T. sándwich de rejilla (31 cm, Q-TGM07) se tomaron con Ø42. Falta saber cuánto llevan con Ø50. Mientras, la web avisa y no cambia la medida. En rejilla, resuelto el 29/12/2026 con los planos de Alvarellos: 33,5 cortada y 14,1 terminada. En PVC, también: 13,5 de más y la raya a 27 del corte.
- **Q-ENR-P06 · Ancho de E.T. según el tubo.** Por defecto sale 14,5 cm, medida de Ø42; el AR2605784, con Ø50, lleva 17. Falta confirmar si 17 es la norma para Ø50. Mientras, se escribe a mano.
- **Q-ENR-P07 · Tramo máximo sin tubo.** Para separar los tubos, el reparto puede dejar tramos largos (1293 mm en el AR2605784). Falta saber si hay un máximo. Mientras, la web avisa cuando se aleja más de 100 mm del reparto igual.
- **Q-ENR-P08 · Lado de la E.T.** El 12/11/2026 Iván dijo que las entradas quedan hacia el eje; el simulador las dibuja por fuera desde el 18/11/2026. Falta confirmar el lado. Con el tubo centrado entre las dos lonas no cambia el reparto.

Los cinco tubos de Ø30 a 72° y cuatro de Ø42 a 90° son candidatos del modelo ideal;
sus separaciones calculadas todavía no son cotas de fabricación. La web conserva las medidas del pedido.

Iván precisa después que el **alto es entrada** y deben adaptarse la cantidad y las posiciones
de E.T. Se preparan ejemplos CAD de 250, 300 y 400 cm con el generador habitual, todavía
provisionales; el rango de búsqueda del prototipo no es una altura máxima de fabricación.

## Saco confeccionado de Portanova · 17/11/2026

| Código | Pregunta | Respuesta confirmada |
| --- | --- | --- |
| Q-SA01 · contestada | En ene–mar 2026 los sacos de 9 aplastado se dibujaban de 19 (corte 22) y ahora de 21 (corte 24). La web usa 21 = 2 × 9 + 3. ¿Es la buena? | Manda la regla de los planos de Iván: **2 × aplastado + 3**; los 19/22 antiguos eran de otro técnico. AR2602823 (2000 × 9), AR2604808 (2500 × 9) y AR2604933 (1500 × 7,5, confirmado por la hoja escaneada) cumplen la regla. Véase [saco-arena.md](./saco-arena.md). |

## Recogida con correas · 13/11/2026

Ejemplo: AR2504631 de Remolques Jalón (JTL240, arquillado con aguas, abierta detrás con dos correas por
esquina) y la lámina `DIBUJOS/REMOLQUES/REMOLQUES GANADO/remolques especiales/RECOLLER_CON_CORREAS.jpg`.
Aplicado: paño de la goma (+27), orejas sin ollaos, cinta de 2,5 en el paño y hebilla en el lateral; raya
justo debajo de cada cinta (en la oreja, de 3 a 5 cm del borde; en el contorno, de 1 a 3 cm de la punta).
Reparto (Iván: «repartidas por la oreja»): la primera a 15 sobre la lona hecha, la de arriba con su borde
alto a 10 de lo alto de la oreja y las justas entre medias, sin pasar de 35 de hueco entre cintas.

Ojo al meter el arquillado con aguas (TIPO 03): en la web las aguas se miden desde el hombro virtual. El
Excel del 4631 decía «aguas 17» (desde donde empieza la curva); en la web son **aguas 8,2 con radio 10**,
y así la oreja sale a 68,5 y las correas a 15 y 52,5, como a mano.

## Chaflán con aguas · 11/11/2026

**Q-CH01 · pedido AR.26.05496:** falta el radio numérico que Oficina Técnica obtiene del dibujo
original. Iván confirma plano superior real de 37 cm, aguas de 14 y demasía de lona hecha de 1 cm.
La web permite indicar los radios y recalcula la cara y el contorno; no asigna un radio supuesto
al pedido. [Expediente y geometría](./chaflan-aguas.md).

## Refuerzos de stock en remolques · 10/11/2026

**Q-STOCK-R01:** ¿Queréis guardar también tiras de refuerzo de menos de 123 cm de largo?
La menor que hemos podido medir cerrada en los cortes consultados es de 123 × 16,5 cm (AR2601123).
Mientras no se confirme un largo menor, la web usa 123 cm como mínimo conservador, con anchos de corte
de 20 o 16,5 cm y sin alargar el rollo. El mínimo se puede cambiar al generar el corte; no cambia ninguna
plantilla de ganado. Evidencia y regla en [stock de remolques](../remolques-stock-refuerzos.md).

## Puertas y tramos de ARAUJO · 03/11/2026

Contraste y límites en [puertas-araujo.md](./puertas-araujo.md). El CAD del pedido que se está planteando no se usa como referencia; en el 5365 solo valen hoja y RPS.

| Código | Pregunta para Iván / taller | Qué hace la web mientras tanto |
| --- | --- | --- |
| Q-AR01 · solo COMB | Si se vuelve a usar el canutillo de 6,5: el 4373 se cortó 0,25 cm más largo que la regla que acabas de dar. ¿Se necesita ese cuarto de centímetro en ese remate? | El habitual de 7 está contestado y es el predeterminado para todos los pedidos. COMB se elige a mano: referencia a 3,45, rotulador a 6,5 y corte según esa regla; el aviso aparece solo al elegir COMB. |
| Q-AR06 · reparto impreso · contestada el 04/11 | Iván confirma: separar al ancho del rollo (300 cm por defecto) y dar 2 cm más al paño superior para soldar; en las impresas, acotar las entradas también sobre el corte del plano. | Aplicado: reparto sin giro, marcas y ventanas en su posición, empate de 2 cm por unión y cotas de E.T. en oficina. El 6255 queda en 300 + 9,4, sin piezas de E.T. ni bloqueo por superar 300. Véase el expediente de puertas Araujo. |


Preguntas para Iván (Oficina Técnica) y el taller. Aquí solo están las que hacen falta para que la web funcione y los pedidos salgan bien: qué pieza lleva cada toldo, cuántas y de qué medida. Cada pregunta dice qué hace la web mientras tanto y por qué importa. El código del final (Q-…) enlaza con el expediente del modelo.

Actualizado el 30/09/2026: **el taller contestó 16 dudas** (Q-G01, Q-G02, Q-G03, Q-M03, Q-AG01, Q-AG02, Q-CO04, Q-CO05, Q-E02, Q-E03, Q-D01, Q-PR01, Q-PR02, Q-PR03, Q-PR04 y Q-A06). Iván cerró además Q-T01 (la consignación va aparte). Q-CO05 y Q-E02 se cierran: no hay medida, el taller decide y lo normal es el Ø78. Queda a medias Q-CO04 (qué Maestria va según el tamaño). Q-E01 se cierra según lo que se gasta. **Hecho en la web el 30/09/2026:** Q-G02, Q-G03, Q-AG01, Q-AG02, Q-E03, Q-D01, Q-PR01, Q-PR02, Q-PR04 y Q-A06. Ya no queda ninguna pregunta abierta de «Todos los modelos». Están en [Contestadas el 30/09/2026](#contestadas-el-30092026), con lo que cambia en la web.

Actualizado el 25/09/2026:

- **Iris y HERA ya no tienen dudas.** El taller las contestó el 24/09. Lo que la web hace de forma provisional está en [iris.md](./iris.md) y [hera.md](./hera.md).
- **Fuera lo que miraba el pasado.** Salen las preguntas sobre pedidos antiguos que pudieron salir mal y las que solo tocaban el Excel. La referencia ahora es la web.
- **Iván contestó 11 dudas el 25/09** y aclaró parte de otras tres (Q-G03, Q-M03 y Q-A02). Las contestadas están al final, en [Contestadas](#contestadas-el-25092026), con lo que cambia en la web. Las que siguen aquí son para el taller.

Cómo se decide cada respuesta: primero, el manual del fabricante (el de Oficina Técnica o, si no está, el de la web del fabricante); después, el maestro de RPS (qué piezas existen y cuáles están de baja); y por último, lo que de verdad se gasta en las OF. En el expediente de cada modelo se anota en qué se apoya cada decisión.

## Ágata Box: soportes y terminal (04/11/2026)

**Q-AG04 a Q-AG06 cerradas (Iván, 04/11/2026): «Ágata, dejamos como lo hace ahora mismo».** Se mantienen las cantidades actuales de soportes, el terminal TERMI y el SOIN solo en cofre y semicofre; no se pregunta más.

Revisión del AR2605385 contra 33 OF desde 2023, con prioridad a 2025–2026. [Tabla por OF y decisiones](./agata-soportes-consumo.md). Techo lleva frontal más techo: corregido. Cofre y semicofre recientes llevan inferior más tejadillo/lira: corregido. Tres brazos necesitan también el terminal suelto: corregido, con el mismo lado que el brazo.

| Código | Pregunta | Qué hace la web mientras tanto |
| --- | --- | --- |
| Q-AG04 | ¿Cuántos **juegos y sueltos** de SOFT/SOTE y SOTL hay que pedir según frente y brazos? En 2026, 650×200 de techo gastó 3 juegos de cada soporte de montaje; 555×400 gastó 2 juegos y un suelto; 717×400 frontal gastó 4 juegos. La última OF de cofre reúne dos toldos de 684 y 690 y gastó 7 juegos frontales: no sabemos cómo se reparten. No basta con dividir la fórmula actual entre dos. | Conserva las cantidades de la fórmula anterior, también con el candado; **no quedan validadas por esta revisión**. En el 5385 siguen saliendo 6 juegos frontales más 6 de techo y 4 de tejadillo/lira. No se ha demostrado que sean las cantidades correctas. Hace falta fijar la tabla de juegos y sueltos, sobre todo para 724×300 con tres brazos. |
| Q-AG05 | ¿Cuándo lleva soporte inferior SOIN el Open y cuántos juegos lleva cada variante? Open 717 y 730 gastan 5 juegos, pero 555 y 575 no gastan ninguno; 775 tampoco. El semicofre 1145 gastó solo 1 juego y el 800 gastó 5. | Añade SOIN en cofre y conserva el de semicofre, junto a SOTL, con la cantidad provisional de soportes de perfil que ya calculaba. En el 5385 son 4 juegos de inferior. No añade SOIN a todos los Open sin conocer la condición. |
| Q-AG06 | ¿Cuándo se usa el terminal de regulación fina TERRF en vez de TERMI? En los últimos cofres, abril de 2026 lleva TERMI y julio TERRF, ambos con tres brazos Onyx. Con salida 300 hay TERMI en semicofre; con 350 hay TERRF y con 400 aparecen las dos familias. En Open hay además TERMIUNIV, TERMINEVO y sobrantes de juegos que el consumo no explica. | Mantiene TERMI, un juego por dos brazos y un suelto si son tres; falta confirmar la familia que corresponde al 5385. El lado del suelto se elige con el brazo; si no se indica, decide el taller y se reserva derecho. Lo que no existe en el lacado se reserva blanco para lacar, como las demás piezas. |

## Recogidas de ganado y caballos · estudio 04/11/2026

Evidencia y pedidos terminados en [ganado-recogidas.md](./ganado-recogidas.md).
**Q-GANR01 a Q-GANR06 contestadas.** La configuración de recogidas de la web se activa por pedido.
Los datos de confección que varían por pedido se introducen con sus medidas y trazados.

| Código | Pregunta para Iván / taller | Qué se propone mientras tanto |
| --- | --- | --- |
| Q-GANR01 · contestada por Iván, 04/11 | Goma fruncida: si el pedido no indica nada, **se añaden los 5 cm y la marca**; editable si el pedido dice otra cosa. | Proponer 5 y marca por defecto para goma fruncida. Separar goma/cuerda fruncidas de goma por ollaos. El diámetro y sobrante observados siguen siendo los de cada pedido. |
| Q-GANR02 · contestada por Iván, 04/11 | **BRAVO siempre en las tapas, por el REVÉS; SUAVES por el DERECHO.** Orejas comprobadas: el 1412 tiene **10 útiles + 3 de BN por lado**, no 13 útiles: 151 → 171 acabado → 177 corte. | Proponer **10 cm útiles por defecto**, editables y con remates aparte. El 4709 tiene referencia acabada 161 + 10 + 10; el 4038, corte 162 + 10 + 10 y marca 10 dentro, como el 10 + 10 de lona. Medición y contraste NORTE en el expediente. |
| Q-GANR03 · contestada por Iván, 04/11 | Puentes: «exacto, normalmente va como en el rectificado; se hizo mal en un inicio». **El 4709 RECTIFICADO es la referencia buena; la primera versión fue un error.** | Tomar la oreja y orientación del rectificado como referencia normal. Se corrige la interpretación inicial del estudio; no tomar el primer PDF como versión definitiva ni quitar los ollaos de puerta por analogía. |
| Q-GANR04 · contestada por Iván, 05/11 | **La tira es por los recortes de la puerta**: la puerta trasera del 4709 lleva recortes abajo en las esquinas, alrededor de los postes, y la tira de 95 × 8,5 es la tira de la oreja de abajo, que empieza más arriba por esos recortes (foto del remolque, 05/11/2026). Los recortes los pide el pedido; la puerta es la pieza normal con los recortes hechos. No es una pieza fija del ganado: solo va cuando la puerta lleva recortes. | Está en el **corte del bot**, DISCO1 **16B0/16B1/16B2**, y en la preparación de corte del DWG, no identificada como pieza suelta acotada en el PDF de 29/09. [Imagen señalada](../../tmp/ganado-recogidas/senalar-4709-tira.png). No convertirla en tira genérica sin conocer su función. |
| Q-GANR05 · contestada por Iván, 04/11 | Las correas del 4038 son **HEBILLAS compradas**. En el planteamiento se dibujan como **rectángulos pequeños rosas**, no solo texto. El ejemplo de Iván, **AR2605331**, tiene cuatro de **2 × 10 cm**, capa **`referencia-1`**, color PorCapa **ACI 11**, con texto **«CORREAS DE RECOLLER»**. | **Solo plano**, según zona y posición del pedido; sin piezas de lona ni marcas en el corte del bot. [Imagen y posiciones medidas](./ganado-recogidas.md#cómo-dibujar-las-hebillas-ejemplo-de-iván-ar2605331). Los 2 × 10 describen el símbolo, no una medida de corte comercial. |
| Q-GANR06 · contestada por Iván, 04/11 | El **«51» es una errata de la nota final del 4709**: el lateral MFD debe decir **«143 - 151 - 171»**. | Usar **151** en ese reparto. La [imagen de la nota original](../../tmp/ganado-recogidas/senalar-4709-nota.png) conserva el literal de la entidad **27045**, capa **`vent-pre-noimpr`**, para mantener la evidencia de la errata. Las revisiones del plano y del bot siguen identificadas por separado. |

| Código | Dato pendiente de verificar | Qué hace la web |
| --- | --- | --- |
| Q-GANR07 · puentes | ¿Cuál es el trazado final de la puerta MFI, los rebajes del cuerpo y las posiciones de las parejas de ollaos para cada pedido? En el AR2604709, el corte archivado es anterior al reparto final. El AR2604038 tiene puentes a 33 y el trasero va fuera de línea. | Pide los trazados del pedido, con los rebajes, marcas y ollaos de su revisión. Deja el corte a mano si faltan. La tira de la oreja inferior se añade solo al marcar recortes y dar sus medidas. |
| Q-GANR08 · velcro y hebillas | Falta contrastar la posición de las contrapartes de velcro y las hebillas por pieza en los pedidos completos. ¿Qué cotas de montaje acompañarán a cada pedido nuevo? | Las posiciones se introducen por pieza y zona. Las hebillas y el velcro se representan en el plano. |

## Cal: seguimiento del levantamiento 3D · 04/11/2026

Contraste reproducible y referencias en [remolque-ganado-medidas.md](./remolque-ganado-medidas.md).
Q-GAN05–09 permanecen contestadas; estas preguntas no reabren sus respuestas.

| Código | Pregunta concreta | Qué hace la web mientras tanto |
| --- | --- | --- |
| Q-GAN11 · contestada por Iván, 04/11 | «Cuando ya se tiene la medida del contorno gracias al desarrollo, se hace la lona del contorno de la medida + 1,5 cm». Va SOLO al cuerpo que da la vuelta, no al morro. Sobre el CAD: «A lo mejor se redondeó, no lo sé». | Calcula automáticamente el levantamiento 3D y el desarrollo desde las medidas. Usa `ajusteContorno` y el parámetro común de remolques, una sola vez al recorrido transversal del cuerpo. Morro sin ese aumento. Mantiene 297,6628, sin redondear; CAD 297,5 posiblemente redondeado. |
| Q-GAN12 · contestada por Iván, 04/11 | «Si coge la nuestra, ponemos la nuestra, salvo indicar otra en pedido». | Estándar **50 × 35**, tapa **53 × 38**, si cabe. Una medida distinta indicada en pedido se introduce en campos editables; se respeta y avisa si no cabe, sin recortarla. El 5319 conserva la estándar. |
| Q-GAN13 · contestada por Iván, 04/11 | Marcas: «valen de 20», se mantienen cortas. Ollaos: «hay que ponerlos bien»; no se acepta el desvío, precisión **0,1 mm**. | La web mantiene las marcas de 20 mm. Sus ocho ollaos cumplen 0,1 mm respecto a sus diagonales: retranqueo 10 mm y centros a 25 / 351,666667 / 678,333333 / 1005. El CAD tiene la matriz girada **0,063604°** respecto a sus propios bordes: retranqueo 9,972 → 8,884 mm, error máximo local **1,115709 mm**. No se copia ese error. Evidencia por entidad en `tmp/ganado-cal/salida/OLLAOS-POSICION.md`; queda por corregir el dibujo de oficina. |

## Contestadas el 03/11/2026 (Iván)

- **Q-GAN03:** la lona va por el **exterior** del arco. Comprobado a mano en el 5319: se le dio radio 9,5.
- **Q-GAN04:** la ventana se adapta al espacio del frente. Si cabe la estándar de TGM, **50 × 35**, se pone esa.
- **Q-GAN02:** AR.25.00389 era especial: llevaba atrás para fruncir la goma y **no tenía paño trasero**. No sirve para fijar reglas.
- **Q-GAN01:** las dos piezas del AR2601847 están en el plano de la oficina (BN(3) + ollaos + velcro suave por el revés, «mandar contrario»; y el paño de 47/51,5 × 71/73 con ventana 30 × 50 y BN(3) + ollaos). Imagen: `tmp/ganado-cal/AR2601847-plano-ivan.png`.
- **Q-TELA03:** en principio, RPS está bien: Soltis 267; PVC 250 o 300; acrílico 120 o 153. Puede haber del mismo color en los dos anchos. Manda el código de RPS.
- **Q-TELA01:** el ancho a veces viene en la referencia; si no, se pide en el pedido.
- **Q-TELA02:** `CRISTATP140650` es cristal, `PLASCHP200300` plastel y `SOLTIS92AVENP267` Soltis: son lonas y siguen valiendo.
- **Q-FF01:** depende del caso. **Q-FF02:** depende del remate. Los faldones siguen a mano.
- **Q-DP01 a Q-DP07:** si se gastan siempre, se reservan; antes hay que comprobar en RPS que de verdad se consumen y con qué configuración.
  - Comprobado el 03/11/2026 en RPS (consumo imputado de las OF de toldos desde 2025, `tmp/qdp/consumo.mjs`). **Ninguna se gasta siempre, así que no se añade ninguna a la reserva:**
  - Q-DP01 Cuarzo (Storbox 250, 28 OF): no hay barra de carga suelta; va en el kit de perfiles `PSBOX250…` (19 de 28).
  - Q-DP02 terminales: Ámbar/Microbox 0 de 22, Perla/Storbox S-300 1 de 197, Coral/Storbox 400 0 de 49. Vienen con el cofre.
  - Q-DP03 Electra (27 OF): puente abatible (pletina y anilla inox) en 6 y regleta Zamak en 4, todas «con cofre, sin guía» (de 11); ninguna «sin cofre, con guía». No es fijo ni en esa configuración.
  - Q-DP04 cadenas de cortina: 42 de 69 en «cortina enrollable para escenario con motor» y 2 de 225 en la universal. Van según el pedido, no siempre.
  - Q-DP05 Xacobeo: rueda LT50 nunca; rueda Hipro Ø68 en 1 de 27 (motor).
  - Q-DP06 tornillería y taco de máquina: nunca se imputan. Se quedan fuera, como hasta ahora.
  - Q-DP07 Iris (46 OF): la pletina terminal en 34 (ya se reserva); el perfil terminal vertical ZIP en 6. No hay compensador SWBS imputado.
- **Q-I10:** se queda como está (aviso a partir de 2 cm). **Q-I11:** el comercial puede dar la medida desde suelo o desde tubo, como en las cortinas; la web deja elegir.
- **Laterales «Al corte»:** van tal cual la medida rematada; con bastilla llevan el aumento de la bastilla.
- **Bamba de la cortina en la hoja de telas:** debe poner la real del corte.
- **Q-FF03:** en AR2601656 la puerta se movió (no se ensanchó), y eso es lo que valió.
- **Q-FF04:** en AR2602384 la ventana se dejó en 109 para que tuviera sitio la entrada de tubo (E.T.) de arriba.
- **Q-FF05:** son cierres independientes, colgados de un tubo en una estructura (foto de Iván: pérgola con parra), no de un toldo. Si llevan mordazas o algo parecido, es para ir sujetos a algún sitio.

## COMBURSA · catálogo de plantillas (24/11/2026)

- **430127-0023.** Resuelta en Q-ASC04 (27/11/2026): NT 600 y NB 2.900 según el pedido del cliente.
- **430172-0010.** El maestro dibuja 9.860 × 966 mm y un canalón de 3.660 mm. Con NB 3.250 y NH 3.200 mm, la línea necesita otro juego. Resuelta el 03/12/2026: RPS pasó a NB 3.450, como el dibujo.
- **420148-0115.** Resuelta en Q-ASC06: está en la plantilla desde el 30/11/2026 (9.815 × 661 mm).
- **Cortinas 410129-0117, 410130-0175, 410170-0001 y 410171-0001.** Resuelta
  la preparación por materiales el 27/11/2026. Véase el
  [contraste de cortinas](./assa-combursa-cortinas-410.md).
- El [informe del catálogo](assa-combursa-catalogo.md) identifica el resto de referencias inventariadas que requieren revisión y separa las discrepancias de los DXF históricos de las dudas de plantilla.

## COMBURSA · lote 07-11 (03/11/2026)

El DWG completo se conserva como revisión de oficina para las 25 líneas exactas del lote. No se han
inventado reglas para las referencias a mano ni se ha cambiado el envío al bot. Evidencia, capturas y
detalle en [assa-combursa-lote-0711.md](./assa-combursa-lote-0711.md).

**Q-AS0711-01 · contestada (Tamara, 05/11/2026): «sí, se cortan todas»** (también las sueltas).  En la 420102-0021 del palet 1 aparece una pareja de tres alturas con «x3» y, a su
derecha, otras pilas de tres y de una unidad. RPS pide 18. ¿Son alternativas de preparación o hay que
cortar también esas sueltas? Mientras tanto, la web conserva todos los dibujos y rótulos del definitivo,
pero no da por demostradas 22 unidades ni las convierte en stock.

**Q-AS0711-02 · resuelta por pedidos anteriores (24/11/2026).** En corte nunca se parte una línea por palet: siempre se corta entera en un solo grupo y el reparto en bultos se hace solo en expedición (sin fórmula fija: 90 uds de `420150-0090` salieron `45+45`, `65+25` y `70+20`). En el 07-11 (`PL0000793`), las 54 uds de `AR.26.05142/4` entraron completas en el palet 5; el «PALET 5 y 6» del plano era previsión de volumen. La pantalla (`PaletsLote.tsx`) sustituye «reparto pendiente» por «Corte conjunto · bultos en expedición». Script: `scripts/assa-investigacion/analizar-palets-historico.mjs` (34 líneas multi-palet en RPS 2021–2026 y 9 lotes en oficina 2025–2026).

| Lote fabricado | Pedido / referencia | Uds | Corte | Expedición / nota de palets |
| --- | --- | --- | --- | --- |
| 18-01-2025 | AR.24.06097/3 · `420150-0002` | 81 | Conjunto `X27` | «16 UDS PALET 1» / «65 UDS PALET 2» |
| 08-03-2025 | AR.25.00792/2 · `420150-0090` | 84 | Conjunto `x28` | «PALET 1 24 UD» / «PALET 2 60 UD» |
| 11-04-2026 | `410134-0002` | 45 | Conjunto `x22` | «PALET 3/4/5 15 uds» |
| 22-08-2026 | AR.26.03639/3 · `420150-0090` | 90 | Conjunto `x30` | 45 + 45 en P2 y P3 (oficina y RPS) |
| 07-11-2026 | AR.26.05142/4 · `410130-0175` | 54 | Conjunto | Plano «PALET 5 y 6»; `PL0000793` todo en P5 (54/54) |

**Q-AS0711-03 · resuelta por pedidos anteriores (24/11/2026).**
- **PVC 650 g vs 900 g (`410130-0175` y familia `410130`):** nunca se usa PVC 650 g (0 imputaciones en 44 líneas RPS 2021–2026; plano ASSA ABLOY `OK410130`: `0,9 mm / 850 g/m²`; 100 % de los DWG de oficina y maqcorte dicen «PVC 900 GR NEGRO»; RPS imputa `LAC900NE05P300`, `PANAMANE05P300` o `RESTOPVC`). La mención a «650 g» en la nota del 03/11 era errata.
- **Piezas por 1 unidad:**
  - `410129-0117`: **1 cuerpo PLASTEL** (`2000 × 900`, 4×Ø40) + **2 tapas PLASTEL** (`320 × 340`) + **1 frente 3 mm** (`2000 × 300`). En el 07-11 (27 uds), el «X8» sobre los 8 cuerpos es errata por **«X3»** (`3 × 8 + 3 = 27`, confirmado por RPS `30,70 m` frente a `30,60 m` teóricos); 3 mm = `5 × X5 + 2 = 27`.
  - `410130-0175`: **1 cuerpo PLASTEL** (`2300 × 900`) + **2 tapas PVC 900 g negro** (`324,1 × 340`, 1 lisa + 1 con 6×Ø40) + **1 frente 3 mm** (`2250 × 300`). En el 07-11 (54 uds), el «x2» sobre los 2 cuerpos es errata por **«x27»** (`27 × 2 = 54`); maqcorte corta 112 tapas (54 pares + 2 relleno, RPS `4,70 m`) y `5 × x10 + 4 = 54` frentes de 3 mm.
  - `410170-0001` (der.) y `410171-0001` (izq.): **1 cuerpo 2 mm** (`2600 × 1116`) + **2 tapas 2 mm** (`370 × 447,75`, 1 lisa + 1 con 6×Ø40, en bloque `2974 × 1116` repetido `× uds`) + **1 tira 1 mm** (`2600 × 416,2`) + **12 solapas 1 mm** (`350 × 400`: **8 sin marca + 4 con marca** de parking guide; las 22/mano del 07-11 son caso aislado).
- El [corte automático del 27/11](./assa-combursa-cortinas-410.md) aplica
  este despiece por material. Los cálculos del 24/11 se conservan en
  `analizar-rps-cortinas.mjs`, `analizar-cortinas-0711.mjs`,
  `verificar-cuentas-q03.mjs` e `inspeccion-exacta-q03.mjs`.

| Referencia | Lotes fabricados contrastados (2023–2026) | Piezas por unidad verificadas |
| --- | --- | --- |
| `410129-0117` | 26-07-2025 (12), 13-09-2025 (6), 07-11-2026 (27) | PLASTEL: 1 cuerpo + 2 tapas · 3 mm: 1 frente |
| `410130-0175` | 09-08-2025 (24), 13-09-2025 (12), 07-11-2026 (54) | PLASTEL: 1 cuerpo · PVC 900 g: 2 tapas · 3 mm: 1 frente |
| `410170-0001` / `410171-0001` | 28-07-2023 (10+10), 18-08-2023 (10+10), 08-06-2024 (16+16), 23-08-2025 (1+1), 25-07-2026 (26+26), 07-11-2026 (1+1) | 2 mm: 1 cuerpo + 2 tapas · 1 mm: 1 tira + 12 solapas (8 lisas + 4 marcadas) |

**Q-AS0711-04 · resuelta por pedidos anteriores (24/11/2026).** Con las 25 OF del 07-11 ya fabricadas (`finReal = 2026-11-20`) y resueltas Q-02, Q-03 y Q-05 (`scripts/assa-investigacion/consumo-lote-0711.mjs`), queda cerrado el largo real de rollo del lote completo separado por material:

| Material (ancho rollo) | Cálculo teórico 07-11 | Imputado real en RPS (25 OF) |
| --- | --- | --- |
| PLASTEL 8800 TE62 (2040 mm) | **956,153 m** (20 automáticas web `853,398 m` + `420148-0040` `10,055 m` + cortinas `92,700 m`; `963,266 m` con piezas extra del 07-11) | **920,79 m** (`888,70 m` rollo + `32,09 m` restos; ahorro ~35 m por filas mixtas) |
| Lona 3 mm (1600 mm) | **36,750 m** cortinas (`0117`: `12,000` + `0175`: `24,750`) + refuerzos de canalones | **56,05 m** (`53,05 m` rollo + `3,00 m` restos) |
| PVC 900 g negro (3000 mm) | **4,537 m** (`410130-0175`, 112 tapas) | **4,70 m** (`PANAMANE05P300`) |
| Lona 2 mm (2100 mm) | **5,948 m** (`410170-0001` + `410171-0001`, `2 × 2,974 m`) | **6,40 m** (`MUCA76NEGRP210`) |
| Lona 1 / 1,2 mm (1500 mm) | **8,000 m** por separado (`2 × [2,600 + 1,400]`) | **1,09 m** (`RESTOMUELLEC1,2`, cortado de restos) |

**Q-AS0711-05 · resuelta por pedidos anteriores (24/11/2026) para `420102-0021`, `430129-0002`, `430172-0005` y `430172-0034`.** El catálogo vigente habilita también `420148-0040`, con un cuerpo de 10.055 × 961 mm registrado en los dos maestros.
- **Pasadas superpuestas (`430129-0002`, `430172-0005`, `430172-0034`):** analizados 55 lotes DXF (107 paños) y 24 lotes CMT legibles en máquina (36 paños) con `scripts/assa-investigacion/analizar-cmt-duplicados.mjs`, hay **0 pasadas dobles de corte** (`DISCO1`, `DISCO2` ni `CUTTER`). El 100 % son rabillos de **3 mm solo en `ROTULADOR`** (`CM-PEN-Def` en CMT) heredados de las plantillas de oficina. `compararOperaciones()` tolera rabillos ≤ 3,5 mm solo en `ROTULADOR` y mantiene estricto cualquier trazo largo o herramienta de corte. Además `430129-0002` valida su juego de canalón en 15/16 lotes (incluido el 07-11).
- **`420102-0021` (triples y +4 sueltas):** en 30 lotes de `0021` y 1.134 filas de toda la familia `420102` (`scripts/assa-investigacion/analizar-420102-0021.mjs`), manda **en parejas de 2**; las tiras de 3 solo aparecen en el 4,6 % de filas (2 de 30 lotes en `0021`: `21-06-2025` y `03-10-2026`), sin regla fija. `extraerPanos()` ya lee tiras triples de 3 paños, validando la referencia hasta el último lote. Las +4 sueltas del 07-11 (`22` vs `18` RPS) son un caso único (`1/30` lotes, sin nota en pedido ni OF): la web sigue cortando la cantidad de RPS en parejas de 2.
- **Corte de cortinas.** El [programa multimaterial del 27/11](./assa-combursa-cortinas-410.md)
  habilita las cuatro variantes. La copia exacta del 07-11 se conserva para
  el contraste. El DWG nuevo usa los dibujos validados y las cantidades de RPS.

| Referencia | Lotes contrastados (geometría / líneas) | Canalón | CMT en máquina sin dobles de corte | Estado en web |
| --- | --- | --- | --- | --- |
| `420102-0021` | 29 / 32 (últimos 2026: `01-08`, `15-08`, `03-10`, `07-11`) | No lleva | — | **Validada** (parejas de 2) |
| `430129-0002` | 14 / 17 (últimos 2026: `18-07`, `26-09`, `07-11`) | 15 / 16 | 4 / 4 lotes | **Validada** |
| `430172-0005` | 27 / 32 (últimos 2026: `03-10`, `17-10`, `24-10`, `07-11`) | 28 / 30 | 15 / 15 lotes | **Validada** |
| `430172-0034` | 9 / 13 (últimos 2026: `15-08`, `26-09`, `07-11`) | 11 / 12 | 5 / 5 lotes | **Validada** |
| `420148-0040` | 1 / 1 (`07-11-2026`, 1 ud) | No lleva | — | Habilitada por plantilla |

## Embudo · contraste del planteamiento CAD (03/11/2026)

La cinta corta ya la indica el pedido: **Q-EMB01 sigue contestada**, con 12 cm por defecto. No se cambia esa decisión. Contraste de los 50 originales y alcance de cada pedido en [embudo-planteamiento-cad.md](./embudo-planteamiento-cad.md).

| Código | Duda para Iván | Qué hace la web mientras tanto |
| --- | --- | --- |
| Q-EMB02 | AR2602793: el corte mide 79 × 165, pero alto 150 + entrada de cinta de 6 + B.N (10) suman 166. ¿La bastilla de ese pedido era de 9 o el corte se quedó corto? | **Contestada (Iván, 04/11/2026):** «se hizo con bastilla de 9». El corte de 165 es correcto; la bastilla la indica el pedido y la web admite cualquier medida. Antes: Mantiene la regla confirmada de cada remate: con esos datos corta 79 × 166. No copia los 165 como regla. |
| Q-EMB03 | AR2500699 y AR2501759: hay una raya a 10 cm en la boca superior, pero solo aparece tira de refuerzo abajo. ¿La raya superior tiene otra función o falta su tira en el dibujo? | **Contestada (Iván, 04/11/2026):** «también lleva refuerzo de 10 arriba»: la raya es el refuerzo superior y faltaba su tira en el dibujo. Se elige en el pedido. Antes: Solo añade las tiras y marcas de los remates elegidos en el pedido. No añade una tira superior por ver esa raya. |
| Q-EMB04 | AR2601582 lleva dos cintas negras, dos mordazas y separación de 10 cm. La tarjeta actual representa una sujeción y no pide color ni posición de varias cintas. ¿Qué datos deben pedirse para esta disposición? | **Contestada (Iván, 04/11/2026):** fue un embudo pedido así específicamente; queda como especial, sin campos nuevos. Antes: Ese pedido queda fuera de los ejemplos homologados. La presentación conserva las observaciones escritas, pero no representa automáticamente esas cintas. |
| Q-EMB05 | AR2601252 dibuja dos notas REF.(10), mientras la referencia de Nutrimentos era refuerzo solo abajo; en el anidado no se identifican todas las tiras que resultarían de reforzar ambas bocas. ¿Ese pedido llevaba realmente refuerzo arriba? | **Contestada (Iván, 04/11/2026):** «lleva refuerzo arriba y abajo». Antes: Los dos remates los decide el pedido. No se deducen del cliente ni se toma ese anidado como aprobado. |
| Q-EMB06 | AR2602675: las presentaciones dicen altos de 80 y 100, pero sus arcos de corte conservan los radios del embudo de 70. ¿Cuál fue el corte que se fabricó? | **Contestada (Iván, 04/11/2026):** se hicieron de 80 y 100 de alto, perímetro superior 100 e inferior 65; el corte está con esas medidas y el desarrollo guardado (con 70) estaba mal. La web, que calcula con los altos introducidos, es correcta. Antes: Calcula los desarrollos con los altos introducidos y deja este original como duda; no cambia la fórmula para copiar esos arcos. |

## Caballos por medidas · Talleres Cal (01/11/2026)

La web calcula las piezas por medidas, con radio exterior y ventana adaptada. **AR.26.05319, línea 3, ya tiene juego completo**, puerta MFI integrada en el morro y refuerzo MFD opcional. Fuentes y contraste por script en [remolque-ganado-medidas.md](./remolque-ganado-medidas.md).

**Q-GAN02 (contestada el 03/11, ver «Contestadas el 03/11/2026»).** AR.25.00389 (OF 0213084, «curva de Remolcar», con croquis a mano) no sale con las reglas que sí cuadran en el gemelo AR.25.06052: el cuerpo falla hasta 28 mm, la curva 7 mm y 15 de 21 ollaos no coinciden. ¿Tuvo algo especial ese pedido? Hay que preguntárselo a quien lo dibujó. Sin aclararlo, las reglas salen de un solo pedido y no se pueden dar por generales.

**Q-GAN03 (contestada el 03/11, ver «Contestadas el 03/11/2026»).** ¿Qué radio lleva la lona del 5319: el exterior del arco, **R93,1**, o **R76,4**, el de los diez pedidos anteriores de Cal, que coincide con la raya interior del cartón? Iván entiende que la lona va por el lado exterior del tubo, pero esos pedidos no lo confirman. Se aclara midiendo una lona real ya hecha.

**Q-GAN04 (contestada el 03/11, ver «Contestadas el 03/11/2026»).** ¿La ventana del 5319 es de **50 × 35** con tapa de **53 × 38**, como en el gemelo? Son las medidas de ese otro pedido; en la hoja del 5319 no están confirmadas.

**Q-GAN05 (contestada por Iván, 04/11/2026; aclaración confirmada Q-GAN10).** Los **161 cm son el ancho TRASERO** (160 + 1). La puerta va en la **DIAGONAL DEL MORRO, de 103 cm**, como en su CAD. «Non leva solapas neste caso»; atrás va cuerda fruncida y la puerta con cremalleras, unidas al morro «a 4 cm do borde». Fruncido del 5319: **5 cm**, sigue editable. Se quita el bloqueo del caso confirmado; la puerta forma parte del morro, sin añadir un rectángulo independiente.

**Q-GAN06 (contestada por Iván, 04/11/2026; seguimiento de Q-GAN01).** El rectángulo **98 × 32 es el HUECO DE PUERTA** y el **34,5 × 56 la TAPA DE VENTANA** de AR2601847. Se nombran en pantalla, hoja, plano y corte, conservando sus posiciones y sin inventar acabados ni ollaos.

**Q-GAN07 (contestada por Iván, 04/11/2026).** Morro: «vale la diferencia de **1,5 mm en contorno y 1 mm en ollaos**»; el contraste del gemelo se da por bueno con esas tolerancias. Se conservan las diferencias sin mover puntos. El máximo observado de ollaos es **1,044907723 mm**: su aceptación expresa pertenece a este contraste histórico y no amplía la tolerancia nominal general de 1 mm. Siguen faltando cuatro CAD y seis cortes del bot de los 19 pedidos históricos.

**Q-GAN08 (contestada por Iván, 04/11/2026).** Los altos «se miden hasta el punto donde se cruzarían el lateral y las aguas». Se confirma la referencia que ya usa el cálculo.

**Q-GAN09 (contestada por Iván, 04/11/2026).** «2 esq» son **OLLAOS: a 2,5 y a 10 cm de la esquina**, y después las medidas dadas por el cliente: **30 / 55 / 94 / 126 / 157 / 193 desde atrás**. El ejemplo 5319 incorpora las ocho posiciones en cada lateral; no sustituye 126 / 157 / 193 por los 127 / 158 / 194 del CAD localizado después.

**Q-GAN10 (contestada por Iván, 04/11/2026; aclaración del ancho de Q-GAN05).** «Los 161 cm son el ancho TRASERO (160 + 1); la puerta va en la DIAGONAL DEL MORRO, de 103 cm, como en su CAD. Sin solapas, cremalleras unidas al morro a 4 cm del borde, cuerda fruncida atrás (5 cm).» Las entidades 1185C/1185D sitúan las dos cremalleras a 4 cm de los extremos de la diagonal; llegan a la tangencia del lateral delantero. La web marca esa posición sobre el morro calculado.

Refuerzo MFD del 5319: localizado como **marca 10EE4 y corte 10EE7**, con nota REFORZAR 10EE6. Se repite su cuadrilátero en diez pedidos Cal anteriores, por ejemplo AR2605157 18B41/18B70 y AR2601621 160C4/160F3. Se incorpora como pieza independiente y marca de posición, opcional en las medidas y en la ficha del cliente; no se regulariza su forma histórica.

## Remolcar estándar · remolque de ganado (29/10/2026)

**Q-GAN01 (contestada el 03/11, ver «Contestadas el 03/11/2026»).** En el corte real de AR2601847 hay dos piezas de **98 × 32** y **34,5 × 56** de corte que no
tienen dibujo de confección identificado en la zona de t163. ¿Qué son esas dos piezas y llevan ollaos o
algún acabado? Mientras tanto, el bot conserva exactamente el corte real y la pantalla, el plano y la hoja
las muestran como «Pieza del corte sin dibujo de confección», con su medida de corte, sin darles nombre de
puerta ni inventar terminado o acabado. Fuentes y contraste por script en [remolque-ganado.md](./remolque-ganado.md#remolcar-estándar-300--160-ar2601847).

## SYSTEM DOCK · lonas perimetrales (23/10/2026)

Estudio de 44 pedidos de lonas; ocho pedidos escaneados y sus planteamientos y DWG revisados. El modelo ya está en la web, junto con Puertas. Evidencia y discrepancias en [system-dock.md](./system-dock.md).

| Código | Pregunta | Situación mientras no se conteste |
| --- | --- | --- |
| Q-SD01 | Los pedidos anotan PVC/LAC 640 negro y los planos dicen G650 negro. ¿Qué lona y qué ancho de rollo debe proponer la web para SYSTEM DOCK? ¿Se elige por pedido o hay una referencia fija? | Contestada (Iván, 23/10/2026): **lona PVC 650 g negra (G650 negro), rollo de 250**. Siempre la misma; no recuerda otra. |
| Q-SD02 | En los ocho planos el corte suma 1 cm al largo y 6,6 cm al ancho. ¿Es la regla que debemos mantener para la lona perimetral, también en ancho 85? ¿Ese añadido se reparte en 0,5 por extremo y 3,3 por cada lado con varilla negra de 4,5, dejando los extremos «AL CORTE»? | Contestada (Iván, 23/10/2026): **la misma regla para todas**, solo cambian el largo y el alto: +1 de largo (0,5 por extremo) y +6,6 de ancho (3,3 por cada lado con varilla), también en 85. |
| Q-SD03 | En el trazado de oficina no aparecen marcas de rotulador y faltan algunos bordes exteriores. Para el bot, ¿qué rayas de doblado/soldadura y qué textos quieres en cada lona: OF, medida, REVÉS u otra identificación? ¿El borde que falta se toma del orillo o hay que cortarlo? | Contestada (Iván, 23/10/2026): **sin rotulador**. Solo la lona terminada (la capa rosa) y DISCO1, que es el corte. Textos: las varillas («VARILLA NEGRA 4,5 mm» arriba y abajo), «AL CORTE» en los extremos, la medida («1040 CM X 55 CM»), las unidades («x3») y la OF. Ejemplo de planteamiento: AR.26.04615. |

## Cortina PVC · corte y plano (22/10/2026)

Iván contestó el 22/10/2026 las siete dudas del estudio ([cortina-pvc-corte.md](./cortina-pvc-corte.md#10-dudas-para-iván-contestadas-el-22102026)) y dejó tres ejemplos base. Quedan tres cosas en las que sus ejemplos no cuadran con la regla:

| Código | Pregunta | Qué hará la web mientras tanto |
| --- | --- | --- |
| Q-CP01 | Bamba: la regla es alto + 3,5 + 3 con marca a 7 (26,5 para 20), pero los ejemplos dibujan 26 (varilla), 28 (E.T.) y 25 con B.N(2). Iván, 22/10/2026: «depende de cómo vaya unida la bamba con el toldo, si va varilla o E.T.; por eso el paño de la bamba cambia» | **Contestada.** Arriba según la unión con el cuerpo: varilla blanca +3, E.T. +5; abajo, lo de su bastilla: B.N(3) +3, B.N(2) +2; a los lados, su B.N. Como en los ejemplos base: 26 con varilla y 28 con E.T. para 20 |
| Q-CP02 | La raya «EMPATE EN HORIZONTAL» a 34 cm bajo el terminado de arriba, en los tres ejemplos: ¿es fija o depende del ancho del rollo? Iván, 22/10/2026: «no va siempre a esa medida, va a 2,50 desde abajo, que es el tamaño del paño» | **Contestada.** El paño de abajo es del ancho del rollo (250): la raya del empate va a 250 del corte de abajo y el paño de arriba lleva el resto más el solape. En los ejemplos estaba solo indicada |
| Q-CP03 | E.T. Ø40: el rotulador va a 9 por encima del terminado (21 del corte), pero la nota dice «marcar 17 cm por el derecho» y hay otra raya a 17. ¿Cuál va en el DXF de la máquina? Iván, 22/10/2026: «la de 21; la de 17 es otra referencia para que por el otro lado de la lona sepan dónde soldar» | **Contestada.** En el DXF, rotulador a 21 del corte (9 sobre el terminado). En el plano también la raya de 17 en ejes con la nota «MARCAR 17 CM POR EL DERECHO (MEDIDA LONA CORTADA) Y SOLDAR» |

## Portanova · enrollable con ventanas pequeñas · 10/11/2026

Contraste en [puertas-portanova-ventanas.md](./puertas-portanova-ventanas.md). El AR2605470 está en curso; su CAD no se usa como regla. El antecedente AR2600650 contiene la misma puerta. Para ventanas nuevas prevalece la última indicación de Iván: colocarlas entre E.T., centradas en el tramo elegido; él ajusta después en el corte.

| Código | Duda en lenguaje llano | Qué hace la web mientras tanto |
| --- | --- | --- |
| Q-PN-V01 · Contestada, criterio revisado | ¿Hay que centrar las ventanas en el tramo de E.T.? | **Última indicación de Iván, 10/11/2026:** «estas puertas debemos poner las ventanas entre E.T.s; después ya yo moveré en el corte si es necesario». Mismo bloque que las apilables: se elige el tramo y se centran entre sus ejes. Para el 5470, 75,5 y 141 cm (755 y 1410 mm en pantalla). Las ventanas antiguas sin tramo conservan su altura fija editable; no se migran los pedidos. |
| Q-PN-V02 | ¿Se mantienen siempre los radios de hueco 2 y cristal 4 cuando la hoja no los acota? Coinciden en los antecedentes revisados 650 y 945. | Se proponen 2 y 4 cm, como en las apilables; los dos radios son editables en cada ventana. El cristal suma 2 por cada lado. |

## Puertas · contestadas el 22/10/2026

**Q-PU04 contestada por Iván el 22/10/2026, por la noche:** «sí, los refuerzos son
solo dibujo, no cambia el corte ni nada». Se conservan los símbolos de confección
de AR2605036/4906 (alturas esquemáticas de 13,5 y 11,5), sin crear piezas, medidas
de fabricación ni consumos a partir de ellos. Duda cerrada.

| Código | Respuesta de Iván | Qué hace la web |
| --- | --- | --- |
| Q-PU01 | «No sé por qué se hizo así, es una excepción.» Los 3 cm de AR2605065 son una excepción, no una regla | Conserva el corte de E.T. de 8 y «CERRAR E.T / 2 CM MÁXIMO», sin cambiar ninguna medida por esa nota |
| Q-PU02 | «Viene indicado en el pedido con unas líneas verticales en el medio.» El técnico decide mirando el dibujo; también introduce la distancia de las rayas laterales que marca el pedido | Casilla de espaciador central desmarcada; distancia lateral configurable, 10 cm si falta en un pedido antiguo. Alzado y plano con línea doble y nota vertical; corte con marcas en cada paño, sin pieza nueva de stock |
| Q-PU03 | AMARILLO/NEGRO es el saco negro con diagonales amarillas que se imprimen después de cortarlo; el amarillo entero es otro color de lona | Casilla de impresión para todos los modelos, desmarcada de inicio y validada al leer el pedido; alzado/plano indican AMARILLO/NEGRO y los rótulos del saco avisan al corte. Material, piezas y anidado siguen en negro |

Las posiciones y alturas de los textos de taller proceden de AR2604638, AR2604725, AR2605036,
AR2604904 y AR2605065. Son anotaciones del alzado, no nuevas fórmulas del corte.

## Piezas del despiece que no se reservan

Añadidas el 03/10/2026, al comparar en los 17 modelos lo que sale en el despiece del PDF con lo que la web reserva (`tmp/revision-modelos/despiece-vs-reserva.mjs`, 2.576 casos de ejemplo). Estas piezas salen en el despiece sin referencia y la web no reserva nada por ellas. La pregunta es la misma en todas: **¿se gasta una pieza aparte que haya que reservar, o viene dentro de otra (un kit, un juego) y está bien así?** Mientras tanto la web sigue como está: las enseña en el despiece y no las reserva.

| Código | Modelo | Pieza del despiece | Por qué importa |
| --- | --- | --- | --- |
| Q-DP01 (contestada el 03/11) | Cuarzo Box | Barra de carga Storbox 250 | Si no viene con el cofre, falta en la reserva |
| Q-DP02 (contestada el 03/11) | Ámbar, Perla y Coral Box | Juego de terminales | En el Arzúa y el Xacobeo los terminales sí se reservan |
| Q-DP03 (contestada el 03/11) | Electra | Cadenillas inox, puentes abatibles y regleta Zamack | En la Cortina el puente y la regleta sí llevan referencia |
| Q-DP04 (contestada el 03/11) | Cortina | Cadenillas inox | Sale siempre con «—» en la referencia |
| Q-DP05 (contestada el 03/11) | Xacobeo | Rueda motriz LT50, con la referencia `ADAPTADORESTUBO70` | Tiene referencia en el despiece pero no se reserva |
| Q-DP06 (contestada el 03/11) | Arzúa, Galicia, Xacobeo, Punto Recto, cofres y Antica | Kit de tornillos de máquina y taco de nylon | Tornillería menuda: seguramente no se reserva a propósito, falta confirmarlo |
| Q-DP07 (contestada el 03/11) | Iris | Tubo de carga (el perfil terminal de abajo) y el terminal compensador SWBS | Se cortan a medida y salen en el despiece, pero no hay ninguna referencia reservada para ellos: solo la pletina del lastre, los tapones y la goma |

Lo que sí se arregla sin preguntar (03/10/2026): el despiece del Iris y el del HERA salen de las piezas que ya se reservan; el Xacobeo pone en el despiece las referencias de tapones y terminales que ya reserva; y el Ágata Box añade al despiece los dos kits de patines.

## Iris (07 y 08/10/2026)

Del pedido AR2604748: el primer Iris con motor solar (Somfy RS100 Solar IO 15/12, el que pidió compras) y la escuadra del hueco.

| Código | Pregunta | Qué hace la web mientras tanto |
| --- | --- | --- |
| Q-I09 | ¿Qué adaptación lleva el motor solar RS100 en el tubo de 70 del Iris? El único solar anterior fue un HERA, con el kit Swift de 56 | Reserva la misma que con el Sunilus: casquillo para motor 50 ZIP, rueda motriz y soporte Hipro |
| Q-I10 (contestada el 03/11) | ¿Cuánto se admite entre el frente inferior medido y el que dan las salidas y las diagonales? Ninguna guía de Oficina Técnica lo dice en cifras | Más de 2 cm es error («las seis medidas no cuadran»). Se cambia en los parámetros del Iris (`squaringToleranceCm`) |
| Q-I11 (contestada el 03/11) | Ventana del Iris: ¿se mide desde suelo o desde tubo de carga, y se descuentan también 18 cm desde suelo? Iván, 22/10/2026: hay que preguntarlo a taller; de inicio igual que la cortina | Se elige suelo o tubo. Desde suelo descuenta 18 cm para dibujar; desde tubo conserva la medida. La ventana va de borde a borde, con alto inicial 140 cm editable. La lona descuenta ese alto y el cristal reserva tantas piezas de 140 cm como hagan falta, con aviso de empate si supera 140 |
| Q-I12 (abierta, 17/12/2026) | En AR2605907 (27 Iris), 20 salen «no cuadran» y Tamara puso excepción técnica: en los 27 las diagonales vienen entre 0,3 y 1,7 cm más cortas de lo que dan los lados. La tolerancia se queda como está (Iván, 17/12/2026: «las que tenemos ya en código»). Queda abierto: con excepción, el ancho del toldo sale de las diagonales cortas y queda hasta 5 cm por debajo del frente medido (R: hueco 146,8 / 147,1 → toldo 142,1; Z: 78,8 / 77,0 → 72,0; S: 146,0 / 146,8 → 142,6). ¿Se fabrica así o con el frente menor medido? | Calcula como siempre, con las diagonales. La tarjeta dice que sin cuadrar no se puede confirmar la compensadora |

## Cambio Iris (17/12/2026)

Cambio de tela de un Iris con ventana de cristal estabilizado o todo cristal. Diseño en
`docs/superpowers/specs/2026-12-17-cambio-iris-design.md`; reglas en `docs/modelos/iris.md`.

| Código | Pregunta | Qué hace la web mientras tanto |
| --- | --- | --- |
| Q-CI01 (contestada el 17/12) | Con el telón todo de cristal no hay lona de la que sacar el color: ¿la cremallera XL va blanca o gris? | Iván, 17/12/2026: se pregunta en la tarjeta. Con todo cristal y cremallera nueva sale «Color cremallera» (Blanca · Gris); sin elegirlo falta un dato y no se reserva |
| Q-CI02 (contestada el 17/12) | Hay 10 cambios de tela que no son Iris y también gastaron cremallera o cristal (cortina con guías ZIP, Electra con ZIP, toldos con ventana de cristal). ¿Se tratan como el Cambio Iris? | Iván, 17/12/2026: de principio solo el Iris. Siguen como Cambio de tela o Cambio de cortina; la cremallera y el cristal se añaden a mano |
| Q-CI03 (pendiente de confirmar) | Con «Ventana hasta arriba» (Iván, 17/12/2026: solo lona abajo y cristal arriba), ¿lo que se suma para enrolle y tubo es cristal, o es mejor que lo que se enrolla sea PVC y el cristal sea solo lo que se ve? | Iván, 17/12/2026, de principio: se enrolla cristal. El cristal mide caída − tubo-ventana + lo sumado para enrolle y tubo, y la lona es solo la franja de abajo. Falta confirmar con taller si es mejor enrollar PVC |

## Clásicos

### Antica

Sus preguntas van aparte, en [la lista para el encargado](./antica-preguntas-taller.md): son muchas y el Antica es de fabricación propia.

## Remolques

**Q-R09 · Resuelta el 06/11/2026: recto con aguas hacia delante y atrás.** Iván
confirma una soldadura donde baja cada lateral, con 2 cm de solape. Techo y dos
laterales completos, sin partirlos por el centro; delantero y trasero separados.
El techo monta encima del lateral, por el agua; marca roja en los laterales, a 2 cm
del borde inclinado, hasta donde llega el techo (Iván, 06/11/2026).
Se conservan confecciones, demasías y el aumento de 1 cm en largo y ancho.
La propuesta de contorno continuo queda descartada. Pendiente únicamente la
regla del rebaje de puentes en esta orientación; su corte automático queda bloqueado.
[Expediente](./recto-aguas-delante-atras.md).

Añadidas el 30/09/2026, al hacer el dibujo 3D. Cómo es cada cierre está en [cierres-y-acabados.md](../remolques/cierres-y-acabados.md).

Contestadas el 20/10/2026, al revisar los DWG de PAMILAKAN para el corte (Iván: «Pamilakan las lonas altas son
con bastilla de enfundar. Las rayas son las marcas para eso»; «cuando recoge con cremallera, las marcas en el plano
van enteras y en el corte se recortan y queda el inicio inferior y una T arriba»):

| Código | Pregunta | Respuesta | En la web |
| --- | --- | --- | --- |
| Q-R08 | Marcas de la cremallera en la cabeza | En la cabeza que recoge con cremallera, una raya a 5 cm de cada lado, desde 3,5 cm sobre la base hasta 4,5 por debajo de lo que tiene encima: entera en el plano; en el corte, el arranque de abajo y una T arriba | Hecho el 20/10 en el corte y en el plano |
| Q-R07 | Marcas de rotulador de la bastilla de enfundar en la lona alta | Son las marcas de la bastilla. En sus seis cortes a mano: el doblez a 10 cm de cada punta del contorno (en el corte, sus extremos de 3,5 a 6 cm de cada borde; en el plano, la línea entera), la marca del centro a 6–7,5 cm de la punta y sin marcas de hombro | Hecho el 20/10 en el corte y en el plano |

Faltan dos fotos de cerca (una cremallera puesta y una bastilla de enfundar); Iván las subirá.

Contestadas el 30/09 (Iván):

| Código | Pregunta | Respuesta | En la web |
| --- | --- | --- | --- |
| Q-R01 | Ganchos corazón como recogida | Sí, mejor | Hecho el 30/09: recogida «Ganchos corazón» en Parámetros (27 y 27, como la goma, hasta tener las suyas; los Parámetros ya guardados la reciben sola) y en el dibujo 3D, con los ganchos al paso de los ollaos |
| Q-R02 | Ollaos de la oreja en la esquina con goma | Como lo hace ahora | Ya lo hace |
| Q-R03 | Cada cuánto va un puente a lo alto | Da igual, el taller lo hace a su criterio; poner una medida como los ollaos | Hecho el 30/09: en el dibujo 3D los puentes van al paso de los ollaos del elemento (35 cm por defecto), con 10 cm de margen arriba y abajo |
| Q-R05 | Gancho a 0 cm | No pasa | Ya lo hace: no deja poner 0 |
| Q-R04 | Cremallera del 9: ¿qué clientes la piden? (02/10) | Sacado de RPS (`CREINY…` y `CREABI…` gastadas en lonas de remolque): REMOLQUES NUÑEZ (001302, 133 pedidos hasta 2021) y J&B AGROMÁQUINAS (000033, 73 hasta 2019). Desde 2022, solo 3 pedidos sueltos de particulares. Iván, 17/12/2026: REMOLQUES NUÑEZ lleva la cremallera gorda de 10 de coser (como dice su plantilla), no la del 9 | Ninguna ficha de cliente la necesita hoy; se elige a mano en el pedido cuando haga falta. En la ficha de Núñez no se marca «Cremallera del 9»: va como observación fija «CREMALLERA GORDA DE 10 DE COSER» |
| Q-R06 | AYALA en RPS: 036662, 048286 o los dos (02/10) | Iván dejó en la ficha de AYALA el código que es | Hecho en la ficha del servidor |
| Q-R01 | Medidas de los ganchos corazón: paño y separación (03/10) | Iván: los ganchos los pone el taller a ojo | El paño lleva lo mismo que con la goma (27 y 27, en Parámetros); el elemento dice en sus notas «el taller coloca los ganchos a ojo» |

Las muestras de PDF que tenía que mirar el taller (Cambio de tela, Enrollable, Bambalina y Cambio Antica) se quitan: Iván, 03/10/2026, «olvídate».

## Bambalinas con onda

Añadidas el 28/10/2026 (ver [bambalina.md](./bambalina.md)):

| Código | Pregunta | Ahora la web |
| --- | --- | --- |
| Q-BO01 | Con onda, ¿bastilla o remate abajo? | Contestada el 28/10 (Iván): «bastilla solo la puede llevar la bamba recta, el resto lleva remate. Los remates se cortan aparte, no se incluyen en el corte; puede ser de una tela diferente». La tira con onda es la bamba + 3 (sin la B.N(2) de abajo) |
| Q-BO02 | ¿Cuánto separar la onda del borde de abajo de la tira? En AR2603936 iba a 2,75 del orillo | Contestada el 28/10 (Iván): «sí, deja 1 cm». Ya lo hace |

## Solapas con velcro

Contestada el 28/10/2026 (Iván: «las solapas sí pueden empatarse, así que están bien en el ejemplo»):

| Código | Pregunta | Respuesta | En la web |
| --- | --- | --- | --- |
| Q-SO01 | ¿Se puede empatar una solapa oblicua más larga que el ancho del rollo? | Sí | Ya lo hace: prueba la solapa entera y acostada y partida con 2 cm de empate, y deja la que gasta menos lona. En AR2604205 la D va partida: 3,6 m de corte; entera serían 5,5 m |

## Contestadas el 01/10/2026

| Código | Pregunta | Respuesta | En la web |
| --- | --- | --- | --- |
| Q-C08 | Margen para enrolle y entrada de tubo del Cambio de tela | El taller pide 40 cm en total para el enrolle y la entrada de tubo (corregido el 02/10/2026: el 01/10 se había leído como 55). Hace falta poder variarlo en el formulario | Hecho: «Sumar para enrolle y tubo (cm)», 40 por defecto, editable por toldo sin candado. La caída y la reserva usan ese valor; vacío o negativo bloquea el cálculo con un mensaje. La ficha de revisión y su PDF muestran la suma junto a las medidas |

## Contestadas el 30/09/2026

Respuestas del taller, traídas por Iván. «Pendiente» quiere decir que la web todavía no lo aplica.

| Código | Pregunta | Respuesta | En la web |
| --- | --- | --- | --- |
| Q-G01 | Máquina del Galicia: MB-11 L-120 o Geiger 1.13 L-140 | MB-11, siempre | Ya lo hace (también en el Monoblock 350) |
| Q-G02 | Motor del Galicia: 55/17 o 70/17 | Depende del número de brazos y de la salida, como en la tarifa del Monoblock | Hecho: la tabla de motores del Monoblock 350 por brazos y salida (55/17 con dos brazos, 70/17 con tres); con el candado, otro |
| Q-AG01 | Patines, regleta de unión y pasadores del Ágata Box | Patines siempre, de codo y de horquilla. Kit de unión con más de 7 m de frente | Hecho: dos kits de patines de codo (`PABMODUL`) y dos de horquilla (`PASBMODUL`) por toldo; con más de 7 m, `KUNIONMODUL` y `PASADORMODUL`. De paso, el motor de 100 va a 12 rpm (`SUNILUSIO100//12`): el //17 no existe |
| Q-AG02 | Motor del Ágata Box | Siempre Sunea; la potencia depende del toldo | Hecho el 30/09: motor Sunea en todas las variantes, también en el Open (`SUNEAIO35//17`, `40`, `55`, `70`, `85//17` y `SUNEAIO100//12`, todos activos en RPS), con la misma tabla por brazos y salida. Descripción «MOTOR SOMFY SUNEA … IO» |
| Q-CO06 | Altura del velcro de Cortina con las reglas nuevas de tela | Iván, 02/10/2026: sigue al ajuste elegido | Hecho: en Cortina y Cambio de cortina, salida + 8 menos el descuento de la tarjeta (sin ajuste, salida + 8; con «Descontar 18», salida − 10). Selena y Electra siguen con salida − 18 + 8 |
| Q-T02 | Nombre corto de las lonas técnicas en el PDF | Iván, 02/10/2026: no; la gama es lo que las distingue | Ya lo hace: Soltis, Recscreen, Frontlit, Black out, Mesh… salen con el nombre de RPS. Solo las lonas de PVC de siempre y las acrílicas van con nombre corto |
| Q-CO04 | Motor de la cortina | Maestria; depende también del tamaño. En RPS casi no hay Maestria (2 OF): Iván aprobó el 02/10/2026 la tabla sacada de lo gastado | Hecho: 15/17 por defecto; 35/17 con salida de más de 350, o de más de 300 con PVC y ventana; 55/17 con frente de más de 800. Con el candado se elige cualquiera ([Cortina](./cortina.md#motores-consumidos-en-rps-02102026-para-q-co04)) |
| Q-G03 | Galicia con tres brazos y 3,50 m de salida | Sí se hace | Hecho: sin aviso con tres brazos y 3,50 de salida |
| Q-M03 | Monoblock de 7,10 a 7,25 m: barra de carga | Una barra; si falta poco, se empata con un resto | Ya lo hace: una barra de 7 m |
| Q-CO05 | Tubo de Ø70 en la cortina | Con poca salida y según el stock, a criterio del taller; no hay medida. Lo normal es el de Ø78 | Cerrada: Ø78 |
| Q-E02 | Tubo de Ø70 en la Electra | Como en la cortina | Cerrada: Ø78 |
| Q-E03 | Puente abatible en la Electra con cofre | Lo lleva cuando va con tubo Univers sin guías (en la práctica, casi siempre) | Hecho: la Electra con cofre y sin guía (con cofre la barra es siempre el Univers) reserva dos anillas `ANIACIN`, dos pletinas `PLEACIN` y dos mosquetones |
| Q-E01 | Tapas del perfil de carga de la Electra sin cofre | Según lo que se gasta (Iván) | Cerrada: la web reserva el juego `TAPASLAMAXSC` en negro, que es lo que se gasta en 2026 (RPS) |
| Q-D01 | Kit de montaje del cable de la Diana vertical | Va siempre con cable (taller vía Iván, 08/10/2026); en las OF anteriores no se descontaba | Hecho: `MONTCABLEMAXSC` uno por toldo siempre que lleve cable; fuera la casilla de la tarjeta |
| Q-PR01 | Kit de motor del Punto Recto | Según el tubo, de 70 o de 80. Con tubo de 70 lleva `CORONACENMEC70` y `RUEDAMOTHI68` | Hecho: con tubo de 70, `CORONACENMEC70` y `RUEDAMOTHI68` |
| Q-PR03 | Barra de carga del Punto Recto | Solo la Univers 280 | Ya lo hace |
| Q-PR04 | Punto Recto de 1,60 m de salida | Es una excepción; no hay stock | Hecho: se sigue ofreciendo, con aviso en la tarjeta de que es una excepción sin stock |
| Q-PR02 | Casquillo de máquina: eje 50 o eje 63 | Depende de la máquina: exterior, casquillos largos; interior, cortos | Hecho: el largo es el eje 63 y el corto el eje 50. Donde la tarjeta dice si la máquina es interior o exterior (Arzúa, Galicia, Cortina, Xacobeo y Electra) se elige por ella. En los modelos que solo dicen «máquina», Iván (30/09) dijo que se ponga el eje 50, que es el que más se gasta: Antica y Ágata pasan del eje 63 al 50 del mismo Ø (`CASMAQEJE5070MM` / `CASMAQEJE5078MM`); los demás ya lo llevaban. El Coral no cambia: lleva `CASTRAEX80`, que es otra pieza |
| Q-A06 | Largo de la barra que se reserva | La más corta que llegue al corte | Hecho: tubo y barra de carga, cada uno el más corto que existe en RPS en ese lacado y llega (Arzúa, Galicia y cofres); fuera el largo de 650, que no existe. En el Ágata, barras iguales empalmadas por encima de 7 m |
| Q-A06 (margen) | Barra más corta que llega: ¿con margen de corte? | Sin margen: «ya se adaptan en taller» | Cerrada: la web sigue sin margen (un corte de 400 lleva barra de 400) |
| Q-T01 | Tela en consignación: ¿cuenta como disponible? | Mejor aparte | Cerrada: ya lo hace; bajo la tela elegida el stock de RPS no suma el almacén «CONSIGNACIÓN ARZÚA» y lo enseña aparte («+ 70 m en consignación») |

## Contestadas el 25/09/2026

Respuestas de Iván. «Pendiente» quiere decir que la web todavía no lo aplica.

| Código | Pregunta | Respuesta | En la web |
| --- | --- | --- | --- |
| Q-A01 | Descuentos de lona y barra Univers del Arzúa Pro: manual o taller | Según el manual (AROND-350) | Ya lo hace: 12,4 / 12,2 / 10,8 de lona y 10,4 de barra |
| Q-A03 | Brazos cruzados en el Arzúa Pro | Sí: se están haciendo, y el kit cruzado cita el AROND-350 como soporte válido | Ya lo hace, con el kit cruzado AROND |
| Q-A04 | Lado del brazo y el soporte sueltos con tres brazos (Galicia, Monoblock 350, Ágata Box) | No es de un lado concreto. Tiene que ser un dato opcional del pedido; si no se pone, decide el taller | Hecho: «Lado del brazo suelto» en la tarjeta (Galicia, Monoblock 350 y Ágata con brazos impares). Sin elegir, se reserva el derecho y el despiece dice «lado a elegir en taller» |
| Q-G03 | Galicia con más de 7 m de frente | La barra se empalma | Hecho: hasta 8 m; por encima de 7 m, tubo de enrolle de 800 y barra de carga empalmada en barras iguales. La salida de 3,50 con tres brazos sigue abierta |
| Q-X01 | Lona del Xacobeo con máquina exterior: 12,5 u 11,9 | Como el manual: 11,9 | Hecho, en los tres accionamientos: 11,9 / 11,6 / 9,9. Los valores de antes guardados en el servidor pasan solos a los del manual |
| Q-M01 | Monoblock 350 con tres brazos: manual de 2016 o catálogo actual | El manual más reciente del modelo | Hecho: el más reciente es el catálogo MONOBLOC-350 actual (brazos Onyx). Tres brazos: mínimos 383 … 611 y máximo 8,25 con 3,25 y 3,50. Los valores de 2016 guardados en el servidor se migran solos |
| Q-M02 | Motor del Monoblock 350 con cuatro brazos | Como dice el manual | Ya lo hace: 85/17 con cuatro brazos |
| Q-M04 | Descuento de la barra Univers 280 en el Monoblock 350 | 1 cm menos que la EVO, porque la EVO lleva tapas más grandes | Hecho: barra Univers = descuento EVO − 1 cm |
| Q-SE04 | Selena a motor | En teoría, sí | Hecho: la tarjeta ofrece motor, con el kit de la Cortina (comparte tubo y piezas) y un aviso de que nunca se ha fabricado así |
| Q-CA01 | Qué «salida» se escribe en un Cambio Antica | El pedido trae la medida de la tela vieja tal cual (se abre y se mide). Con un campo sencillo para sumar lo que haga falta | Hecho: caída = medida de la tela + «Sumar a la caída». Con eso sobra también Q-CA02 (40 o 55 con la bamba en otra tela): ya no se suma nada |
| Q-A02 | Lacados poco habituales (bronce, gris texturado, lacado especial…) | A veces se venden; las piezas se mandan a lacar. Reservar la pieza en blanco y que la laquen | Hecho: si la pieza no existe en ese color, se reserva la blanca y la tarjeta avisa de qué piezas van a lacar. De unos 300 códigos inexistentes quedan 4 (barra EVO de 400 del Monoblock, que tampoco existe en blanco) |
| Q-B07 | Notas largas de la Bambalina | En la línea va «bamba de tanto, hecha de tanto»; lo demás, en Observaciones | Hecho: la línea dice «BAMBALINA DE 30CM, HECHA DE 25CM» y las notas van al recuadro de Observaciones con la letra del toldo |
| Q-C04 | Posición de las medidas bajo el dibujo de Cortina con ventana | En `drawCurtainDiagram` las filas H. VENTANA y ALTURA VELCRO quedaban debajo del marco; la última podía coincidir con las notas de tela | Hecha (02/10/2026): altura del dibujo y de la ventana reducida para dejar sitio a las cinco filas dentro del recuadro. Probados Cortina y Cambio de cortina con ventana, velcro, ET y bamba incluida, sin notas y con 35 observaciones completas; capturas claras y oscuras a 1280×720 y 1600×1000 revisadas. Solo cambia la colocación; valores y cálculos conservados |

## Faldones laterales y frontales · estudio iniciado el 29/10/2026

[Expediente y casos](./faldones-frontales.md#13-dudas-para-cerrar-antes-de-automatizar). Fase documental: todavía no hay cálculo propio en la web.

| Código | Duda y muestra para decidir | Tratamiento mientras tanto |
| --- | --- | --- |
| Q-FF01 (contestada el 03/11) | ¿Qué aumentos y reglas de esquina se aplican hoy por bastilla, entrada de tubo, fleje, tira, solapa, cara y material? La [matriz de confección](./faldones-frontales-confeccion.md) concreta 12 casos: entre ellos AR2600316 tiene 320×60 hechos y 329×73 de patrón con BN4,5 y dos ET, mientras otros paños con ET tienen diferencias de 10, 10,5 o 12 en ese eje | Se conservan referencias, remates, material y versiones por caso. Las diferencias observadas no se dividen ni promedian para inventar márgenes por borde; no se trasladan a faldones los aumentos de los bloques ENROLLABLE o CAMBIO TELA |
| Q-FF02 (contestada el 03/11) | La instrucción de medición describe la tira inferior a 15 cm; AR2601947 la pide y dibuja a 20 cm. ¿Los 15 cm siguen como habitual editable o ha cambiado el criterio general? | Prevalece la posición explícita del pedido; sin nuevo valor obligatorio |
| Q-FF03 (contestada el 03/11) | AR2601656 reforma el frontal de AR2600872. Se pide «aumentar a porta 35 cm para a dereita»; el original tiene puerta de120 a165 del borde y el plano reformado conserva120 y la sitúa a200. ¿Se debía desplazar o ensanchar la abertura? | Conservar original, petición y revisión separados; sin interpretación automática ni recuento como nueva fabricación. Evidencia R01 del expediente |
| Q-FF04 (contestada el 03/11) | En AR2602384 (O Lugar), la hoja de visita p2 pide ventana de130 de alto en lateral y frontal; ambos planos de28/05 y el DWG la dejan en109. ¿Se ajustó para conservar25 arriba y70 abajo dentro del frontal de204 y alinear las ventanas, o hubo otra indicación? | Se conservan130 como petición y109 como diseño dibujado; no crear un descuento habitual de21. Caso V09 y fuentes F44–F48 de la ampliación de ejemplos |
| Q-FF05 (contestada el 03/11) | Tras revisar escaneos completos y DWG, ¿estos trabajos colgaban de un toldo de fachada o eran cierres independientes? AR2501946, Jesús Barreiro, lona verde 347×212; AR2505788, Antonio Orois, 230×218; AR2604299, Fernando Mayo, dos paños grises con ventana | Consultado a Iván, sin respuesta registrada. Los tres quedan fuera de las reglas de faldón hasta acreditar el montaje. La [revisión técnica](./faldones-frontales-revision-tecnica.md) conserva la evidencia y separa los otros ocho montajes revisados |

## Catálogo de telas RPS · 01/11/2026

| Código | Duda | Tratamiento mientras tanto |
| --- | --- | --- |
| Q-TELA01 (contestada el 03/11) | ¿Qué ancho real tienen las 76 referencias activas cuyo código y unidad no lo indican? Lista completa en el [informe del catálogo](../telas-rps-2026-11-01.md) | Ancho desconocido. La selección exige indicar el ancho de rollo antes de calcular; no se aplica 120 por defecto. Se conserva el ancho explícito de pedidos anteriores |
| Q-TELA02 (contestada el 03/11) | `CRISTATP140650`, `PLASCHP200300` y `SOLTIS92AVENP267` no aparecen en la foto de familia LONA. ¿Siguen siendo referencias utilizables para reservas? | Se conservan para abrir pedidos antiguos y quedan fuera de la búsqueda local. La foto de una sola familia no permite distinguir un cambio de familia de una baja |
| Q-TELA03 (contestada el 03/11) | En 37 telas el ancho del catálogo no coincide con el de su código: 7 ACR RES (120 / P153), 4 LAC640/G650 (250 / P300), 24 Soltis (267 / P177) y 2 Soltis (267 / P270). ¿Cuál es el real? | Con RPS disponible, la web usa el del código, como hasta ahora. El catálogo no se cambia: un pedido guardado solo con el nombre de la tela calcularía distinto al abrirlo |

## Dibujos de confección · Embudo · 01/11/2026

| Código | Duda | Tratamiento mientras tanto |
| --- | --- | --- |
| Q-EMB01 | ¿Cómo se indica la longitud de la cinta corta de la mordaza? Barcala (AR2503676, AR2600734, AR2605215) lleva 12 cm; AR2500699, AR2501759 y AR2601252 indican 30 cm. La tarjeta solo pide el largo de la cinta larga | **Contestada** (Iván, 02/11/2026): el tamaño de la cinta lo da el pedido. La web debe pedir también el largo de la cinta corta |

## Dibujos de confección · acabados laterales · 01/11/2026

| Código | Duda | Tratamiento mientras tanto |
| --- | --- | --- |
| Q-DIB01 | ¿Cómo se elige AL CORTE o BASTILLA en las lonas técnicas? Los planos AR2603932 (Punto Recto, Soltis96), AR2604955 (Electra, rejilla) y AR2602210 (Maxiscreen, Recscreen350P) piden AL CORTE, pero la plantilla GENERAL dice BASTILLA. ¿Depende del tejido, del modelo o se indica por pedido? | **Contestada** (Iván, 02/11/2026): depende del pedido y de la tela. La web debe dejar elegir bastilla o al corte en cada pedido |

## Lacados Llaza 2026 · 04/11/2026

[Correspondencia, artículos y comprobaciones](../lacados-llaza-2026.md).

| Código | Duda | Tratamiento mientras tanto |
| --- | --- | --- |
| Q-LAC01 | ¿Qué sufijo vigente debe usarse para gris sombra textura 7022-7422 y DB703? No hay artículos identificados del primero; los 18 AN03 / 99703 del segundo están de baja | Ambos aparecen en la tarifa y se ofrecen con sufijo vacío, como el lacado especial; se conserva la reserva en blanco/bruto para lacar y las restricciones de cada modelo. No se usan referencias de baja |
| Q-LAC02 | ¿Se mantienen los diez colores fuera de la tarifa? Azul mate 5004-5104, aluminio blanco 9006-99006, blanco mate 9003, gris antracita mate 7016, marrón 8002/8007/8019, pardo 8019, plata anodizado 537 y verde 6009. ¿Qué acabado tienen los que no indican brillo/mate? | Se conservan en «Otros colores (fuera de la tarifa Llaza)», sin inventar el acabado. MR19/PA19 y BL06/PL06/BT06 siguen separados por tener sufijos distintos; el informe detalla sus piezas y usos |
| Q-LAC03 | Algunas descripciones NM05 dicen 9005-9105; la tarifa y el nombre histórico de la web dicen 9005-9405. ¿Es 9105 una errata del maestro? | Se muestra negro intenso textura 9005-9405 y se conserva NM05. No se añade 9105 como equivalencia confirmada |

## Puertas · Santa Pau · 04/11/2026

**Q-SP01–06 contestadas por Iván el 04/11/2026; Q-SP07 cerrada al releer el DWG.** Criterio general: «no te fíes mucho de los pedidos antiguos porque se han hecho cambios; fíate de los últimos como el mío». La referencia actual es el **5363 corregido por Iván**, recibido después del contraste del4815. El4815 conserva su corte anterior. [Tabla completa, piezas y comparación con Portanova](./puertas-santapau.md), [contraste por capas y revisión actual](./puertas-santapau-capas.md).

| Código | Duda en lenguaje llano | Tratamiento mientras tanto |
| --- | --- | --- |
| Q-SP01 · Contestada | Aumento del paño inferior y E.T. | **Iván, 04/11, primera respuesta:** «haz exactamente lo del CORTE del 4815»: bajo **+5 cm**, inferiores130. **Revisión posterior:** manda el5363 corregido, bajo **+2,5 cm**, inferiores137,5. Se guarda la revisión por pedido; los documentos sin revisión con aumento5 conservan el4815. E.T. **sueltas de9** en ambos |
| Q-SP02 · Contestada | Aumentos del cristal | **Iván, 04/11:** «como el 4815». Se mantiene cristal de lado a lado **F+2 por h+4**, sin trasladar los aumentos de pedidos antiguos |
| Q-SP03 · Contestada | Corte y cantidad de refuerzos | **Iván, 04/11:** «SÍ se cortan: de ancho el que indica el pedido (8 en 4815/5363) y de alto como la E.T. (9 en este caso)». **Dos por E.T.**, misma lona/color; piezas reales en bot, plano y consumo. Con tres E.T.: seis de8×9 por puerta |
| Q-SP04 · Contestada | Logos | **Iván, 04/11:** «los logos no los marcamos nosotros». Se retiran campo, aviso, nota y marca de logo de la pantalla, plano y corte |
| Q-SP05 · Contestada | Rollos | **Iván, 04/11:** «iguales al resto, 300/140/300 por defecto sin aviso de provisional». Valores iniciales confirmados y editables |
| Q-SP06 · Contestada | Lado cerrado | **Iván, 04/11:** «mejor elegir». Elección obligatoria por pedido, mirando por el revés; sin elegir no se genera el bot |
| Q-SP07 · Cerrada por comprobación | El informe anterior atribuía X2 al alzado B del5363. La reconversión de la copia local del DWG y sus entidades muestran **X1**, igual que hoja y RPS | **B×1**, OF0233645, también rotulada X1 en el alzado. A×2, OF0233644. No queda una contradicción de cantidad |

## Puertas · TGM enrollable · 18/11/2026

- **Q-TGM01 · Bolsillo de la varilla (contestada).** Iván, 18/11: la lona lleva 3,5 cm de más arriba para la
  entrada de la varilla (como la cabecera de Portanova), los 30 cm de enrolle se cuentan desde la varilla ya puesta
  y el bolsillo va soldado.
- **Q-TGM02 · Perfil fleco (contestada).** Bulto de 1 cm (Iván, 18/11); basta con que el tubo quede un poco
  desplazado. Calculado con el modelo del rollo: el bulto sube 9,6 mm encima del perfil y a 25° ya está por debajo de
  la mitad (5 mm); a unos 36° desaparece. Mínimo 25°.
- **Q-TGM03 · E.T. (contestada).** Iván, 18/11: la E.T. es solo una tira de lona que sujeta el tubo. Se corta del
  ancho exacto que dice el pedido (depende del tubo), se suelda 2-3 cm por arriba y por abajo y el tubo va en el
  centro. Ancho provisional por defecto para Ø42: 14,5 cm (9,5 cm de hueco y 2,5 cm de soldadura por cada lado).
  Si el pedido da el ancho, se usa el del pedido. En rejilla las E.T. son tiras aparte y los paños se empatan por el
  ancho del rollo. En PVC, cuando el empate va en una E.T., el paño inferior forma la entrada lisa, el
  solape ocupa todo el ancho de la E.T. y se marca solo el paño superior con flecha.
- **Q-TGM04 · Tubo abajo (contestada).** Iván, 18/11: sin saco, el tubo de abajo va en el cierre: la lona lleva un
  aumento que se dobla, se suelda y deja el tubo dentro con la medida terminada.
- **Q-TGM05 · Aumento del cierre de abajo (contestada).** Iván, 18/11: el aumento de abajo son 14 cm y la marca
  va a 23 cm del borde del corte (9 cm por encima del bajo terminado del cierre).
- **Q-TGM06 · Soldadura compartida del último tubo.** Iván confirma que los dos bordes del saco se sueldan
  en la misma franja que el cierre. La medida habitual es 50 mm. El terminado se mide desde la raya hasta el doblez.
  El simulador llega al eje del tubo y excluye el envoltorio.
  Supuestos por confirmar en taller: al variar la soldadura, el aumento y la distancia del corte a la raya
  varían en la misma cantidad. Si la ficha tiene ajustes manuales, ambos son referencias para 50 mm.
  **Contestado (Iván, 19/11):** el saco lleva la misma soldadura por delante y por detrás, y el terminado se mide
  sin contar la soldadura; por eso se corta a 2 × (terminado + soldadura). El tubo va apoyado en el fondo de su
  bolsa, con el eje un radio por encima del bajo de la lona. Esa bolsa no llega al fondo del saco: entre el bajo
  de la lona y el doblez se reservan al menos 5 mm, y el diámetro entero debe caber bajo la raya. Con la ficha
  habitual el saco terminado mínimo es 95 mm.
  En laterales, el paño lleva solo la bastilla indicada incluso con frente mayor de 6 m. Confirmar este criterio.

### Plano de Jaime para AR2605499 (19/11/2026)

Comparado el DWG de Jaime (4 portales en rejilla especial verde: A 575, B 587, C 575 y D 689) con el que generó la web
(AR26054991). Iván contestó el 19/11 y la web ya lo hace así:

- **Q-TGM07 · Tubo de abajo en rejilla (contestada).** Como Jaime: E.T. de PVC tipo sándwich cortada de 31 cm, aparte.
  Es la misma confección siempre; solo cambia si cambia la medida del saco.
- **Q-TGM08 · Saco del portal D (contestada).** En rejilla el saco va en PVC aparte, soldado en la E.T. sándwich.
- **Q-TGM09 · Varilla y laterales (contestada).** Como Jaime, «B.N. (10)». La web pregunta qué varilla lleva arriba:
  blanca (5,5) o negra (4,5).
- **Q-TGM10 · Un dibujo por portal (contestada).** Si son exactamente iguales, una puerta con «X2».
- **Q-TGM11 · Número de los paños (contestada).** Da igual: se deja como la web, para que vayan todas iguales.
- **Q-TGM12 · Notas del dibujo (contestada).** Las de Jaime, no las de Portanova: «COSER VARILLA … EN LAS ESQUINAS» y
  «COSER E.T. EN LAS ESQUINAS», sin «PISAR LAS E.T.» ni la soldadura del cierre.
- **Q-TGM13 · Hoja de tubos (contestada).** De momento no; solo las puertas.
- **Q-TGM14 · Saco de PVC en rejilla (contestada).** La lona acaba 8,3 cm sobre el bajo, la raya de soldar va 5 cm
  por encima del corte y el saco cuelga su medida útil (15 cm en el portal D) y se corta de 31 + 2 × lo que cuelga (61).
  Iván, 20/11: la web lo calcula bien; Jaime le quitó medio centímetro solo para que el corte le entrara en el rollo de
  300. En rejilla el saco va siempre en PVC, también con «tubo con saco envolvente». Las puertas de PVC normalmente no
  llevan E.T. sándwich: siguen con el cierre doblado.
- **Q-TGM15 · Enrolle del AR2605743 (cerrada).** Iván confirma que es un recambio hecho con las medidas
  del cliente. Se configura en General → Enrollable y se corta con las cotas de la hoja. La comprobación
  de enrolle corresponde a TGM cuando se fabrica con su propio tubo.

## Puertas · Portanova · Abrigo de carga · 19/11/2026

Estudio en `abrigo-portanova.md` (ejemplo AR2605646 y nueve pedidos de 2024 a 2026).

- **Q-AB01 · Ollao grande (contestada).** Iván, 19/11: es un ollao grande; la presentación lo dice
  («OLLAO GRANDE EN ESQUINA») y en el corte se marca con rotulador, con el punto a unos 5 mm de la esquina del borde
  corto del extremo inclinado. Material, el de la OF en RPS (en 2026, latón pavonado negro N14 + arandela N30).
- **Q-AB02 · Franja del lateral (contestada).** Iván, 19/11: sí, siempre en el extremo recto y centrada en el ancho
  (99,5 × 10 con cuatro puntos de rotulador, a 0,5 cm del borde). «MARCA DERECHO» es un texto para que se sepa que
  la pieza se corta por el derecho.
- **Q-AB03 · Logotipo del frente (contestada).** Iván, 19/11: no se indica. En ninguna presentación anterior sale el
  logotipo; solo las notas de las franjas («FRANJAS EN AMARILLO», «… O EN BLANCO»). Ni rotulador ni cota del logo.
- **Q-AB04 · Medidas (contestada).** Iván, 19/11: las medidas son las que trae el pedido; se adapta la plantilla y
  listo. La web no propone medidas por regla (nada de frente + 10 ni frente + 70).
- **Q-AB05 · Colocación en el rollo (contestada).** Iván, 19/11: la web lo coloca de la mejor manera (manda la lona),
  pero separando materiales (lona de 3 mm, PVC 580 y tiras de resto) y con las notas de cada bloque (material, OF,
  «X n», «AL CORTE ALREDEDOR», «MARCA DERECHO», «OLLAO GRANDE EN ESQUINA»).

## Stock de lona en puertas · 23/11/2026

¿Qué códigos de bobina corresponden al resto de nombres cortos del cajetín?
Para LAC900 AZUL 5002 se identifica la bobina de 300 cm por su RAL en el
catálogo. Los demás nombres cortos sin equivalencia confirmada se omiten
en la comprobación de stock.

## Bobinas de lona en puertas

**Q-PU-STOCK-01 (23/11/2026).** ¿Son estas las bobinas que hay que consultar en RPS al generar una entrega de puertas? Las activas coinciden con el ancho y el RAL o con la referencia ya contrastada. Las pendientes requieren confirmar el color, el nombre comercial o el ancho. En el diálogo se puede añadir la referencia correcta del catálogo con sus metros.

### Ventanal corrido en apilables · 25/11/2026

- **Q-PU05.** Para AR2605731, ¿queda la E.T. de Ø42 en 13,5 también junto al cristal?
  El DWG de AR2605136 confirma 2 cm de solape arriba y abajo con E.T. de Ø30.
  Aplicado a la medida de Ø42 del pedido da cristal de 504 × 42,5 y cachos de 16 × 42,5.
  En la plantilla antigua hay una nota genérica de 14 cm para ventanales de lado a lado.
- **Q-PU06 · contestada por Iván el 25/11/2026.** Un tubo entre dos ventanales
  corridos lleva dos E.T., delantera y trasera, tanto en apilable como en enrollable.
  Si los tramos llevan ventanas individuales, el tubo sigue llevando una sola E.T.

| Nombre en el corte | Ancho (cm) | Código propuesto | Estado |
|---|---:|---|---|
| LAC900 AZUL 5002 | 300 | `LAC900AZ02P300` | Confirmada |
| LAC900 AZUL 5010 | 300 | `LAC900AZ10P300` | Activa |
| LAC900 BLANCO 9016 | 300 | `LAC900BLANP300` | Activa |
| LAC900 GRIS 7037 | 300 | `LAC900GROSP300` | Activa |
| LAC900 GRIS 7038 | 300 | `LAC900GR38P300` | Activa |
| LAC900 GRIS 9006 / PLATA 9006 | 300 | `LAC900PL06P300` | Activa. El catálogo lo llama plata |
| LAC900 NEGRO 9005 | 300 | `LAC900NE05P300` | Activa |
| LAC900 ROJO 3002 | 300 | `LAC900RO02P300` | Activa |
| LAC650 VERDE 6026 | 300 | `LAC650VE26P300` | Activa |
| PVC G650 NEGRO (System Dock) | 250 | `G650NEGRP250` | Activa, conforme al expediente |
| PVC ALPHA 580 GR NEGRO (abrigo) | 250 | `ALPHANEGRP250` | Activa |
| LAC900 AMARILLO | 300 | `LAC900AM03P300` | Pendiente de confirmar RAL 1003 |
| LAC900 BLANCO | 300 | `LAC900BLANP300` | Pendiente de confirmar RAL 9016 |
| LAC900 NEGRO | 300 | `LAC900NE05P300` | Pendiente de confirmar RAL 9005 también para sacos |
| LAC900 IGNÍFUGA M2 ROJO 3002 | 300 | `PANAIGRO20P300` | Pendiente de confirmar si la bobina PANAMA 900 M2 es la misma |
| LAC900 IGNÍFUGA M2 BLANCO | 300 | `PANAIGBLANP300` | Pendiente por el mismo motivo |
| LAC900 sin color, AZUL sin RAL o GRIS 7016 | 300 | | Falta una bobina que coincida |
| TENTALU PLATA/NEGRO | 300 | | Solo consta `TENTALUP/NP250` de 250 cm |
| REJILLA | Variable | | Falta tipo, color o ancho para elegir una bobina |
| RESTO LONA 3 MM NEGRO (abrigo) | 160 | | Hay una referencia genérica para restos de 3 mm. Falta una bobina con ancho y color |

### Cortinas de lona con riel y sin riel

- **Q-CR01 · contestada el 04/12.** Unas veces dan el hueco y otras la lona:
  la ficha lleva el selector «medida del hueco / medida de la lona».
- **Q-CR02 · contestada el 04/12.** Depende del montaje (expediente, 13.1).
  Por defecto −3 con riel Saheco directo, siempre editable.
- **Q-CR03 · contestada el 04/12.** El dibujo se ve por el derecho; de ahí
  salen izquierda y derecha. Las bastillas se eligen por borde con 4,5 y 9
  (con riel) y 5 (sin riel) como habituales.
- **Q-CR04 · ruedas contestadas el 04/12.** Las pone la oficina: fija a un
  lado → punta a 15 cm y resto repartidas desde el lado fijo; sin lado fijo,
  repartidas. Sigue abierto el modelo y paso de los ollaos.
- **Q-CR05 · contestada el 04/12.** Como el 05591: 5 cm más en cada lona en la
  unión; da igual cuál monte encima. Velcro, cuando lo pida el pedido.
- **Q-CR06.** ¿Cuándo hay que pedir riel nuevo, cuándo se reutiliza el del
  cliente y cuándo se suministran solo ruedas? Para el primer pedido de prueba,
  confirmar qué referencias de riel, ruedas, tubos, cintas y herrajes reserva OT.
- **Q-CR07.** ¿Qué medida de empate y ancho útil admite cada bobina? En una
  ventana, confirmar qué medida se da de luz vista, cuál se corta y qué
  espesor manda si el plano y el comercial discrepan, como en AR.26.05844.

## Carpas · 11/12/2026

Producto nuevo. 21 preguntas para Alberto en [carpas-dudas.md](./carpas-dudas.md); expediente en [carpas.md](./carpas.md).

## Antica · configurador nuevo · 16/12/2026

- **Q-AN01 · Pletina 25×4 (contestada).** Iván, 16/12: la «PLETINA DE 25 X 4» del antiguo
  «soporte fijo 3 agujeros» es el contrapeso. El contrapeso es siempre la pletina de aluminio
  25×4 (PLA4BLAN25MM635C o PLA4NEGR25MM635C según el lacado), del largo del frente. La
  pletina 30×10 es solo una opción de tubo de carga, como el 50×30 o el redondo.
- **Q-AN02 · Contrapeso en Cambio Antica (contestada).** Iván, 16/12: en Cambio Antica manda
  la medida del pedido; el contrapeso no suma nada. La tira de bamba de otra tela se corta
  con 5 cm de más (alto + 5).

## Lona piscina · 21/12/2026

Tres dudas para Jaime y Alberto (Q-PIS01 a Q-PIS03): paño estrecho a retal, 15 cm de cinta y cómo se imputan rejilla, goma y tira de stock. Detalle en [piscinas.md](./piscinas.md#4-dudas-para-jaime-y-alberto).

## Alvarellos · 29/12/2026

Dos dudas abiertas (Q-ALV01 y Q-ALV03): máximo de 120 cm entre tubos y otros diámetros. Detalle en [puertas-alvarellos.md](./puertas-alvarellos.md#dudas).

## Dibujo realista de las puertas · 29/12/2026

Solo afectan a la pestaña «Realista» y a la simulación del enrolle; ni el alzado ni el corte dependen de ello.

- **Q-BV04 · Saco de Belts colgado (resuelta con los planos).** El 29/12/2026 se miraron ocho planos de
  oficina de 2024 a 2026 (AR2403480, 2501549, 2505363, 2505886, 2505965, 2600478, 2602598 y 2604762): el alto
  de la puerta llega al bajo de la E.T. inferior y el saco va doblado por la mitad y soldado en la misma
  soldadura que esa E.T. Con 39 de corte y la E.T. de 13, cuelga 6,5 cm por debajo. Así se pinta.
- **Q-PR01 · Tubo de las E.T. (resuelta por rótulo y tamaño, 29/12/2026).** Si el plano rotula el tubo, manda el
  rótulo. Iván: cuando la E.T. va justa se suelda lo mínimo; Portanova corta 8 para Ø30. Con esa cuenta (el tubo
  pide media vuelta de hueco) un Ø40 entra en 9 soldando 1,3 cm por lado, así que el Ø40 del AR2600326 es bueno.
  Para Ø42 se cortan de 13,5 (Iván, y así salen en los planos y en la web); TGM es la excepción, con 14,5.
  Si no lo rotula, decide el tamaño: en 26 planos de Belts, Puertas Luz y Santa Pau, las de 12 a 14,5 cm son de
  tubo redondo y las de 9 a 10 que nombran el tubo, salvo ese pedido, son de 30×10. El 4815 de Santa Pau pide
  30×10 en su hoja y el 5363 lleva la misma E.T. de 9. RPS no lo aclara: no hay tubos ni pletinas en los
  consumos ni en las ventas de estos tres clientes.
  Donde la hoja no lo dice, la pestaña «Realista» deja escribirlo («40» o «30x10»): cambia el dibujo y el
  enrolle y avisa si no cabe en la E.T. Se guarda en el pedido (`tuboEt`) y no toca el corte.

## Bolsas de elevación · 30/12/2026

Medidas, evidencia y dudas ya cerradas, en el [expediente](./bolsas.md#dudas). Ninguna frena los pedidos AR2606156 ni AR2606170.

- **Q-BOL07.** BR2 50×35×50: ¿las marcas de un lado van a 16 y 23 cm del borde, como en su hermana de 45 de alto, o a 21 y 28,
  como en la oficina y en AR2201443 y AR2603802? De momento, a 16 y 23.
- **Q-BOL08.** ¿Cuánto mide la cinta larga de las BR2 50×30×45, 55×35×45 y 65×35×55? No hay fichero, plano ni ficha: salen con
  «medida sin confirmar».
- **Q-BOL09.** BR4 65×32,5×65: ¿la cinta corta es de 330, como en la plantilla y en AR2501492, o de 340, como pide la serie?
  De momento, 330 con aviso.

Las cinco bolsas afectadas esperan en `PENDIENTES DE CONFIRMAR`; al contestar, se regeneran y se pasan a la máquina.

# Carpas — expediente del producto

[Seguimiento](./README.md) · Casos reales de RPS: [carpas-casos.md](./carpas-casos.md) · Confección de lonas: carpas-lonas.md (en estudio)

## 1. Alcance y punto de reanudación

- Fecha: 11/12/2026. Revisión: main `8f42628d`. Producto nuevo, sin código en la web.
- Fuente principal: Excel de la oficina `\\192.168.0.128\Oftecnica\Oficina Tecnica\PROGRAMAS CALCULO\CARPAS\CALCULO CARPAS\CALCULO CARPAS.(alberto 14-1-25)xlsb.xlsb`
  (la versión más reciente, enero 2025; hay tres anteriores: VF02 «comprobar fallos», VF03 «corregido fallo materiales C4A» de 02/2023).
  Copia convertida a xlsx con fórmulas en `tmp/carpas/excel/calculo-carpas-2025.xlsx`; volcados en `tmp/carpas/dump/`.
- Dibujos de la oficina: `DIBUJOS\CARPAS - CENADORES` (347 archivos, 179 DWG: plantillas de 2 y 4 aguas, pedidos antiguos, jaimas,
  hexagonal, cuadrada, plegable, cenador, ventanas troqueladas). Copia local sin fotos en `C:\Users\ivan.sanchez\tmp\carpas-dibujos`.
- Catálogo del fabricante de la estructura («Serie 50», piezas R50xx, C45, P45, PA01, TA50): `carpa 2 aguas.jpg`, `piezas 2 aguas.jpg`,
  `PIEZAS 4 AGUAS.jpg` (copias en `tmp/carpas/img/`) y `CARPAS MITJAVILA(HIERRO).pdf`.
- Autor del Excel: Alberto; revisa Jaime.
- Siguiente acción: contrastar con los pedidos reales (Codex) y los DWG de lonas (Gemini Neon), y pasar las dudas al compañero.

## 2. Qué calcula el Excel

Dos hojas de cálculo, una por tipo, y una hoja de parámetros comunes:

| Hoja | Contenido |
| --- | --- |
| P | Parámetros (mm): ángulo del tejado, descuentos de corte de cada tubo, ganchos, ollaos, riel, tubo. Bloque de 2 aguas (col. C) y de 4 aguas (col. I). |
| C2A | Carpa a dos aguas: datos, tubos, piezas de unión, ganchos, ollaos, lonas, materiales y tres «presentaciones» imprimibles. |
| C4A | Carpa a cuatro aguas: lo mismo. |
| CP1…CP6 | Lista de croquis para elegir en la presentación (sin cercha, 1, 2 o 3 cerchas intermedias, carpa circo…). |
| RPS | Lista de materiales para reservar (2 y 4 aguas), con la cantidad multiplicada por el número de carpas. Las columnas K–Q son la reserva real de dos OF de ejemplo (0212607 y 0188428). |
| TC | Tabla de 1 363 artículos (descripción → código RPS) para el BUSCARV de los materiales. |

Las tres presentaciones de cada hoja son lo que se imprime: (1) estructura con el corte de tubos (referencia, nº de tubos y largo en cm),
las piezas de unión, ganchos por tubo y tubos de faldón; (2) techo con las posiciones de los ollaos frontales y laterales
(«medidas sin mover metro», acumuladas desde el borde); (3) croquis elegido y observaciones.

### 2.1 Datos de entrada

| Dato | 2 aguas (C2A) | 4 aguas (C4A) | Uso real en el Excel |
| --- | --- | --- | --- |
| Nº pedido, cliente, OF, realizado/revisado, fecha | D3–D12 | D3–D10 | Cabecera. |
| Número de carpas | D7 | D12 | Solo multiplica en la hoja RPS. |
| Ancho de pórtico, fondo, altura (m) | D14–D16 | D13–D15 | Todo. |
| Cerchas intermedias | D18 = REDONDEAR.MAS(fondo/4 − 1) + adicional | D16 = igual con P!I9 | Pórticos como mucho cada 4 m. |
| Cercha intermedia adicional | D19 | D17 | Suma a la anterior. |
| ¿Pies regulables? ¿Riel lateral? ¿Riel frontal? | D17, D20, D21 | D18–D20 | **Solo se escriben en la hoja; no cambian ningún material** (el riel se reserva siempre). |
| ¿Cierres laterales? / a descontar | D33, D35 | D33, D35 | Nº de lonas laterales = 2·(pórticos) módulos (2 aguas) / 2 fijo (4 aguas). |
| ¿Cierres frontales? / a descontar | D39, D41 | D39, D41 | 2 lonas frontales. |
| Bambalina (cm) | D45 = 25 | D45 = 25 | Suma 2·25 al ancho del techo. |
| Ventanas (ancho × alto cm) | laterales 195×130, frontales 325×130 | igual | Se reserva cristal por cada cierre, sin opción «sin ventana». |

### 2.2 Estructura (tubo galvanizado de 50, barras de 6 m)

2 aguas (ángulo 30°): hipotenusa A = (ancho/2)/cos 30°; altura de cumbre C = A·sen 30°.

| Ref. | Tubo | Cantidad | Largo de corte |
| --- | --- | --- | --- |
| A | Hipotenusas de cercha | 2·(2 + cerchas) | A − 0,140 |
| B | Base de cercha | 2 + cerchas | ancho − 0,250 |
| C | Soporte vertical de cercha | 2 + cerchas | C − 0,183 |
| D | Atado entre cerchas (cumbre + 2 aleros) | 3·(1 + cerchas) | (fondo − 0,126 − 0,076·cerchas)/(1 + cerchas) |
| H | Pies | 2·(2 + cerchas) | altura − 0,130 |
| Riel | Riel guía galvanizado 30 mm (barras de 5 m) | D − módulos | (fondo − 0,090)/módulos; más 2 tubos B de riel frontal |
| Faldón | Tubo 25 mm (barras de 6 m) | 2 por cierre lateral + 2 por frontal | alto − (5+5) cm − 5 cm; frontales alto − 19 cm |

4 aguas (cerchas a 27,1°, limas de esquina a 19,9°): coincide con la tabla «débit des tubes» del catálogo del fabricante
(A = X − 0,165; E = Y − 0,165; F = Y − X + 0,160; la lima B de 4 m sale 2,768 en el Excel y 2,769 en el catálogo).

Tubos 50 a reservar = REDONDEAR.MAS(suma de largos / 6). **No tiene en cuenta cómo se aprovechan las barras** (p. ej. ocho hipotenusas de 3,32 m
no caben dos por barra de 6 m: hacen falta 8 barras, el Excel cuenta 4,4).

Piezas de unión (2 aguas): R5001 = 3·cerchas; R5002 = 2 + cerchas; R5003 = 6; R5007A = 4·(2 + cerchas); C45 (pie) = 2·(2 + cerchas).
R5004, R5011, R5012, R5015 y P45 están en la lista pero siempre a 0.
Piezas de unión (4 aguas): C45 = pies; R5002 = cerchas; R5007 = 4·(1 + cerchas); R5008 = 4; R5010 = 2; R5013 = cerchas; R5014 = 2·cerchas.

### 2.3 Ganchos y ollaos

- Ganchos de cierre (GANCHOACIN65MMCO): por tubo D (2 aguas) o E (4 aguas), primer gancho a 12,5 cm del extremo; se elige el número de
  ganchos que deja la separación más grande que no pase de 48 cm. Ganchos frontales: primer gancho a 5,5 cm (2 aguas) o 12,5 cm (4 aguas).
  Total = ganchos por tubo × nº de lonas de cierre.
- Ollaos del techo: frontales = ganchos frontales + 1 (primero a 11 cm); laterales = ganchos × módulos − 1 + 4 (primero a 3 cm, segundo a 9 cm).
  Las posiciones se imprimen acumuladas desde el borde.
- Parámetros sin uso: distancia mínima entre ganchos (30 cm) en 2 aguas, «distancia ollaos que coinciden en tubos verticales» (32,6 cm)
  y «ancho de pórtico máximo» (4 m) en 4 aguas.

### 2.4 Lonas (lo que reserva)

| Pieza | Medida que calcula (cm) | Reserva |
| --- | --- | --- |
| Techo | (2·hipotenusa + 5 + 2·bambalina + 2·1,5) × (fondo + 2·1,5) | m² / 2,2 |
| Cierre lateral (cada uno) | ((fondo − pies por lado·5)/(pies por lado − 1) − 5) × (alto − 10); una lona por módulo entre pórticos | m² / 2,2 × nº |
| Cierre frontal (cada uno) | (ancho − 2·5 − 5) × (alto − 10 − 4) | m² / 2,2 × nº |
| Ventana lateral / frontal | 195×130 / 325×130 por cierre | m² / 1,37 (cristal de 137) |

Lona del ejemplo: GAMMA2 negra 620 g de 250 (2 aguas) y LAC650 blanca 680 g de 250 (4 aguas). El ML se saca dividiendo m² entre 2,2,
no entre el ancho del rollo (2,5) ni colocando piezas: es una estimación. El techo de 4 aguas se trata como un rectángulo.

## 3. Fallos del Excel encontrados (comprobados en la fórmula)

| Id | Fallo | Efecto |
| --- | --- | --- |
| F-C01 | 4 aguas, hoja de materiales: las cantidades de las piezas de unión están desplazadas una fila (R5002 toma la cantidad de C45, R5007 la de R5002, R5008 la de R5007…; R5014 se queda con la de R5013). | Reserva de piezas equivocada en toda carpa de 4 aguas. Ya estaba en la versión «corregido fallo materiales C4A» de 02/2023. |
| F-C02 | 4 aguas: el riel se calcula con el tubo base de cercha (C) y el tubo de faldón 25×25 con el soporte vertical de cercha (D). | Riel y faldón sin relación con los cierres; se reservan aunque no haya cierres ni riel. |
| F-C03 | Riel (2 y 4 aguas) y cristal se reservan aunque se marque «riel NO» o no se quieran ventanas. | Sobrerreserva. |
| F-C04 | 4 aguas mezcla parámetros de 2 aguas (primer gancho frontal a 5,5 de la hoja de 2 aguas en la tabla auxiliar y 12,5 de 4 aguas en el reparto; ollaos con los de 2 aguas). | Posiciones incoherentes según la celda. |
| F-C05 | Tubos de 50 por metros totales / 6, sin aprovechamiento real de barras. | Infrarreserva de tubo cuando los largos no se combinan. |
| F-C06 | 4 aguas: «ancho de pórtico máximo 4 m» no se comprueba (el ejemplo AR2505740 es de 4,5 m; el catálogo del fabricante llega a 4 m). | Sin aviso. |

## 4. Contraste con la realidad (11/12/2026)

**Pedidos de RPS** ([carpas-casos.md](./carpas-casos.md), Codex): 118 OF de carpa rectangular (62 de 2 aguas, 56 de 4 aguas; 129 carpas)
y otras 118 de variantes (plegable, jaima, pirámide, cenador). RPS solo guarda el previsto en 5 OF; el consumo está en 116.
Comprobado por mí en RPS el consumo de la OF 0212607 (Piloño, 2 aguas 6 × 12): 19 barras de 50, 7 de riel, 85 ganchos, 128 ollaos,
74,85 ml de LAC650 blanca de 300, 8 C45, 6 R5001, 4 R5002, 6 R5003, 17 R5007, 2 R5010, 1 R5013, 60 ruedas, 16 topes y herrajes que el Excel no reserva.

**Planos de lona** ([carpas-lonas.md](./carpas-lonas.md), Gemini Neon, 179 DWG convertidos y 24 contrastados con el Excel):
- Ollaos y ganchos del Excel cuadran con los planos (≤ 0,5 cm). Cierres de 2 aguas terminados: 0 cm de diferencia.
- Techo de 2 aguas: cuerpo + 2 triángulos frontales («pinches») que el Excel no cuenta; ~3 cm más estrecho que el Excel.
- Techo de 4 aguas: 2 trapecios + 2 triángulos (rótulos «TUBO E + 16,5», «TUBO A + 16,5», «TUBO F + 2,5», comprobados en el DXF);
  el Excel lo trata como un rectángulo y se queda corto. Con 4,5 m de ancho no cabe en rollo de 250 (AR2505740 se hizo en 300).
- Ventanas: 30 cm de marco a cada lado, no fijas; en cierres anchos, dos ventanas (frontal de 485 con dos de 167,5, comprobado).
- Capas: DISCO1, DISCO2, ROTULADOR, como el resto de la web.

Lo que el Excel antiguo de 4 aguas decía y el actual ha perdido: ancho máximo 4 m, cercha en medio a partir de 3 m de fondo,
como mucho 3 m entre cerchas, y por encima de 12 m preguntar a compras.

## 5. Dudas

En [carpas-dudas.md](./carpas-dudas.md): 21 preguntas para Alberto (11/12/2026). Según Alberto, las reservas del Excel no se usan: solo consulta la parte de estructura, y la lona se dibuja y se corta a mano. Se quiere todo en la web: estructura, lona, plano, corte y reserva.

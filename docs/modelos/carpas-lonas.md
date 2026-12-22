# Carpas Serie 50 y variantes — Análisis de confección y dibujo de lonas

> **Alcance y fuentes:** Análisis realizado exclusivamente a partir de los 179 archivos `.dwg` locales (`C:\Users\ivan.sanchez\tmp\carpas-dibujos`, convertidos a DXF ACAD2018 con ODA File Converter y leídos por script sobre las entidades reales, completado con inspección visual renderizada), los libros Excel (`tmp/carpas-lonas/calculo-carpas-2025.xlsx` y los antiguos `2AGUAS2.xls`, `carpa 2 aguas.xls`, `4 AGUAS.xls`), el catálogo Mitjavila Serie 50 (`CARPAS MITJAVILA(HIERRO).pdf` e imágenes `tmp/carpas-lonas/img/*.jpg`) y el expediente reciente de 2026 `AR2602825-O Chiringo Broña` (`AR.26.02825.pdf` y `Notas.txt`).
>
> **Criterio de rigor:** Todas las medidas de piezas, cotas y rótulos indicados con nombre de archivo están **leídas directamente** de las entidades del DXF (`LINE`, `LWPOLYLINE`, `DIMENSION`, `TEXT`, `MTEXT`, `CIRCLE`). Cuando una regla se **deduce** al comparar varios planos o contrastar con el Excel, se indica explícitamente.
>
> **Convención de unidades en los DWG:** Aunque el encabezado `$INSUNITS` marca `4` (mm), **el espacio modelo de todos los DWG de carpas está dibujado en metros** (`1 ud = 1 m`), mientras que el texto de las cotas está formateado con factor `100` para leerse en **centímetros** (igual que el resto de planos de TGM). Todas las tablas siguientes expresan medidas de lona en **cm** (salvo la medida nominal de carpa en metros).

---

## 1. Resumen ejecutivo de hallazgos y grandes diferencias con el Excel

Se inventariaron los **179 DWG** (censo completo de capas, textos y cotas) y se analizaron en profundidad **69 DWG** con despiece textil, de ellos **15 DWG de 2 aguas** y **14 DWG de 4 aguas** contrastados uno a uno contra `calculo-carpas-2025.xlsx`.

| Aspecto | Qué hace el Excel (`calculo-carpas-2025.xlsx`) | Qué hacen los DWG reales de oficina | Impacto para la web |
| :--- | :--- | :--- | :--- |
| **Techo 2 aguas — piezas** | Trata el techo como 1 único rectángulo `(2·hip + 5 + 2·bamb + 3) × (L + 3)` | **3 piezas**: 1 cuerpo rectangular (dividido en paños `A1, A2…` con empate de 2 cm) **+ 2 triángulos frontales («pinches»)** de base `W + 1` (corte `W + 3`) y bambalina `25 cm` | **Crítico.** El Excel omite los 2 pinches frontales en medida y en consumo de lona |
| **Techo 2 aguas — ancho y bastillas** | Suma `+5 cm` de tubo/riel y `+3 cm` (`2×1,5`) al desarrollo transversal | En los DWG terminados el desarrollo es `2·hip + 2,1 + (2 a 3) + 2·bamb` (**1,4 a 3,9 cm menor** que el Excel). En **corte** suma **`+6 cm`** al ancho (`2 × B.N(3)`) y **`+20 cm`** al largo (`2 × B.ENF(10)`, marcado a 20 cm) | **Crítico.** El corte real es `~20 cm` más largo y `~6 cm` más ancho que el terminado |
| **Techo 4 aguas — geometría** | Aplica la misma fórmula rectangular que en 2 aguas (`(2·hipG + 5 + 2·bamb + 3) × (L + 3)`) y estima `m² / 2,2` | **4 piezas reales**: **2 trapecios** laterales (base mayor `Y`, cumbrera `A = L − W + 18,5` sin cercha ó `+ 20,5` con cercha, limatesa `B_lona = tubo B + 16,5..17 cm`) + **2 triángulos** frontales (base `X`, limatesa `B_lona`), todos con bambalina `25 cm` integrada y esquina recortada | **Crítico.** La fórmula del Excel no sirve para dibujar ni despiezar 4 aguas; además subestima el consumo real y no detecta cuándo `W > 4 m` obliga a usar rollo de `300 cm` (ej. `AR2505740`) |
| **Empate entre paños** | No modela empates; divide `m² / 2,2` (rollo 250 cm) | **Empate de `2 cm`** entre paños en PVC (paño útil = `248 cm` en rollo 250; `298 cm` en rollo 300). En acrílico (`4 aguas`), se lee `DOBLAR 1 CM - ENFUNDAR 3` / `DOBLEZ 1 CM + ENFUNDAR 2` | Necesario para nesting y consumo real de ML |
| **Cierres laterales y frontales (2 aguas)** | Lateral: `((L − pies·5)/(pies−1) − 5) × (H − 10)`. Frontal: `(W − 15) × (H − 14)` | **Cuadra exacto (`0,0 cm` de diferencia)** en medida terminada en todos los DWG modernos de 2 aguas. En **corte** suma **`+15 cm`** de ancho (`2 × 7,5 cm` por `E.T.(Ø20/Ø22) ELÉC 3`) y **`+9 cm`** de alto (`2 × 4,5 cm` por `B.N(4.5)`), más solapa/tapajuntas `S.L` / `S.F` (`37–39 cm` corte → `19–20 cm` terminado) | El Excel acierta el acabado en 2 aguas, pero no incluye corte de `E.T.`, `B.N(4.5)` ni solapas `S.L`/`S.F` |
| **Cierres en 4 aguas** | Resta `10 cm` al alto lateral y `14 cm` al alto frontal (`4 cm` menos el frontal) | En todos los DWG reales de 4 aguas, **lateral y frontal tienen la misma altura** (`215` ó `220 cm`, es decir `H − 10` ó `H − 15` por igual). Además, en `3×4,25` y `3×4,50` se han hecho laterales de 1 solo paño entero | Inconsistencia del Excel `C4A` heredada por copiar `C2A` |
| **Ventanas de cristal** | Medidas fijas: `195 × 130 cm` (lateral) y `325 × 130 cm` (frontal) | **No son fijas:** en los DWG se deja marco de lona de **`30 cm` a cada lado** (`ancho_ventana = ancho_cierre − 60 cm`), `~22,5 cm` arriba y `70 cm` abajo (`alto visible = 122,5 a 129 cm`; corte de cristal `TRANSP` = **`alto visible + 4 cm`** = `126,5` a `133 cm`). Existen también ventanas troqueladas inglesas (`100×140` y `130×185`, ver `VENTANAS TROQUEL.dwg`) | **Crítico.** En carpas medianas/grandes el Excel subestima el cristal hasta en un ~55% |
| **Ollaos y ganchos** | Calcula listas acumuladas «sin mover metro» en `C2A` y `C4A` | **Cuadra exactamente** (diferencia ≤ 0,5 cm por redondeo) en los pedidos contrastados (`6X12` = `AR2500136` en `C2A` y `AR2505740` en `C4A`) | Las fórmulas de ganchos y ollaos del Excel están validadas por los DWG |
| **«Reforzada abajo» / «en cabezas»** | No existe parámetro específico en `C2A`/`C4A` | Son **tubos estructurales Ø50 en la parte inferior** entre pies (con piezas `R5004`/`R5011`). Los DWG con ese título son solo planos de estructura y **no cambian el techo de lona** | Falta confirmar con oficina si acortan o condicionan los cierres |

---

## 2. Carpa a 2 aguas (Serie 50)

### 2.1. Piezas de lona que salen

Leído directamente en `CARPA2AGUAS(PLANTILLA).dwg`, `5X 8 CON LATERALES.dwg`, `6X12 (LATERALES SIN VENTANA).dwg`, `4 X 3 (20-5-24) SIN RIEL.dwg`, `5 X 4 RIEL SIN CIERRES.dwg` y `6 X 8 CON LATERALES.dwg`:

1. **Cuerpo de techo (1 unidad terminada, compuesta por paños `A1, A2, A3…`):**
   - Cubre **ambas aguas + las dos bambalinas laterales** en un solo desarrollo rectangular.
   - Se corta en paños transversales al fondo (`A1, A2…`), de ancho igual al rollo (`250 cm` por defecto; `300 cm` en pedidos grandes como `6X12`, donde el texto de `despiece.dwg` indica `PVC 650 IGN M2 BLANCO (3 MTS)`).
   - **Empate entre paños:** medido exactamente en `5X 8 CON LATERALES.dwg` (pasos `248 cm` sobre rollo `250 cm`) y `6X12 (LATERALES SIN VENTANA).dwg` (pasos `298 cm` sobre rollo `300 cm`) → **`2 cm` de solape de soldadura entre paños**.
   - **Nota de oficina en `CARPA2AGUAS(PLANTILLA).dwg` (capa `vent-pre-noimpr`):**
     - `DAR AL CONTORNO 2 CM MÁS DE MARGEN CON RESPECTO AL CONTORNO DEL PINCHE`
     - `4 CM + AL LARGO PARA ENFUNDAR Y MARGEN`
     - `BASTILLA DE ENFUNDAR (10 CM MARCAR 20)`
   - **Desglose de líneas del cuerpo de techo (leído en `4 X 3`, `5X 8`, `6X12`):**
     - *Dirección transversal (desarrollo alero a alero):*
       - `y = 0`: borde inferior de corte (`corte` / `DISCO1`).
       - `y = 3 cm`: doblez de **`B.N(3)`** (bastilla normal 3 cm de la bambalina).
       - `y = 28 cm`: línea del tubo de alero (`28 − 3 = 25 cm` de bambalina estándar; en `CARPA2AGUAS(PLANTILLA)2.dwg` y `6X850.dwg` aparece una variante con bambalina de `20 cm`, `y = 23 cm`).
       - `y = 38 cm`: marca interior de rotulador (`marca` / `ROTULADOR`, a `10 cm` por encima del alero) para posicionar la tira con ollaos `T.O` (`tira con ollaos os 10 cm` en plantilla).
       - Simétrico en el borde superior (`H_corte − 38`, `H_corte − 28`, `H_corte − 3`, `H_corte`).
       - **Relación corte vs terminado:** `desarrollo_corte = desarrollo_terminado + 6 cm` (`2 × 3 cm` de `B.N(3)`).
     - *Dirección longitudinal (fondo):*
       - `x = 0`: borde izquierdo de corte.
       - `x = 10 cm` (u `11 cm` en `6X12`/`6X850`): línea de acabado (`B.ENF(10)`).
       - `x = 20 cm`: marca de rotulador (`marca` / `ROTULADOR`), de modo que al doblar `10 cm` el borde llega a la marca de `20 cm`.
       - Simétrico en el borde derecho (`L_corte − 20`, `L_corte − 10`, `L_corte`).
       - **Relación corte vs terminado:** `largo_corte = largo_terminado + 20 cm` (en `6X12` y `6X850`, `largo_terminado = L + 2` y `largo_corte = L + 24`, es decir `L + 4 + 20`).
   - En los bordes de cabeza aparece la leyenda **`ENFUNDAR COSIDO(3 CM)`** (o `ENFUNDAR COSIDO(1,5 CM)` en `5 X 10`, `ar2105086`, `ar2106186`, `PLANTILLA2`; `ENFUNDAR COSIDO TIPO CAMIÓN` en el ejemplo `1081×438` de `PLANTILLA`).
   - En techos estrechos sin riel (`4 X 3 (20-5-24) SIN RIEL.dwg`), si se corta en horizontal (paños a lo largo del fondo), aparece **`EMPATE`** por el eje de cumbrera (`y = 203,5 cm` sobre `407 cm`).

2. **Triángulos de testero / «pinches» frontales del techo (2 unidades):**
   - Cubren los dos gabletes triangulares (pendiente 30° en Serie 50) + bambalina frontal de `25 cm`.
   - **Leído en todos los DWG (`350×617`, `4×4`, `5×4`, `5×8`, `5×10`, `6×8`, `6×12`, `PLANTILLA`):**
     - **Base terminada** = **`W + 1 cm`** (`301`, `351`, `401`, `501`, `601 cm`).
     - **Base de corte** = **`W + 3 cm`** (`353`, `403`, `503`, `603 cm`).
     - **Altura total de corte** (incluyendo bambalina `25 cm` + `B.N(3)` + margen de enfundar): `131,6 cm` (W=3,5 m), `146,1 cm` (W=4 m), `174,9 cm` (W=5 m), `203,8 cm` (W=6 m).
     - *Deducido de estas 4 medidas:* `altura_corte_pinche = (W / 2)·tan(30°) + 25 + 3 + 2,6 cm` (coincide a ±0,1 cm en los cuatro anchos).
     - **Líneas desde el borde inferior de la bambalina (leído en `5X 8` y `6X12`):** `0 cm` corte, `3 cm` doblez `B.N(3)`, `24,7 cm` línea `T.O` (`TIRA CON OLLAOS A 0,5 CM DEL MEDIO DEL TUBO FRONTAL`), `28 cm` línea de tubo frontal (`25 cm` de bambalina), `34,7 cm` marca interior `ROTULADOR`/`marca` de longitud reducida (`W − 17,2 cm` en 5 m; `W − 24,8 cm` en 6 m) para no interferir con los pilares.
   - En el nesting de corte (`5X 8`, `6X12`, `4 X 4`, `5 X 10`), los dos triángulos se anidan invertidos junto al resto del último paño del techo (`A4`/`A5`) y las tiras `T.O`.

3. **Cierres laterales (normalmente `2 × nº módulos` uds, uno por vano entre pilares) y frontales (`2 uds`, uno por cabeza):**
   - **Construcción sin ventana** (`6X12 (LATERALES SIN VENTANA).dwg`): 1 paño rectangular por cierre (`L` o `F`).
   - **Construcción con ventana rectangular** (`5X 8`, `5 X 10`, `350×617`, `PLANTILLA`): marco de 4 tiras soldadas alrededor del cristal (`L1` faldón inferior, `L2` faldón superior, `L3/L4` montantes laterales; `F1/F2/F3/F4` en frontales) + 1 rectángulo de cristal **`TRANS IGN`** / **`TRANSP`**.
   - **Demasías de corte (constantes en todos los DWG con cierres):**
     - **Ancho de corte** = `ancho_terminado + 15 cm` (`2 × 7,5 cm` para entrada de tubo **`E.T.(Ø20) ELÉC 3`** o `E.T.(Ø22) ELÉC 3` en ambos bordes verticales; marcas `ROTULADOR`/`marca` a `14 cm` del borde de corte izquierdo y derecho).
     - **Alto de corte** = `alto_terminado + 9 cm` (`2 × 4,5 cm` para bastilla **`B.N(4.5)`** arriba y abajo; marca inferior `T.O` a `29,5 cm` del borde inferior de corte).
   - **Solapa / tapajuntas de unión entre cierres (`S.L` / `S.F`):**
     - 1 solapa vertical por cierre (`T.S.` / `S.L` / `S.F`), acabada en **`19` ó `20 cm`** de ancho × alto del cierre, cortada a **`37`–`38 cm`** de ancho (doblada en doble capa).
     - Borde interior: `SOLDAR EN SOLDADURA E.T. ELÉC 3`.
     - Borde exterior: `VELCRO (5) BRAVO REVÉS AL CORTE`. En el cierre vecino, lado izquierdo: `VELCRO (5) SUAVE DERECHO AL LADO E.T.`.
   - **Confección y accesorios estándar leídos en los textos de todos los cierres (2A y 4A):**
     - `ARRIBA: RUEDAS SAHECO. PRIMERAS EN E.T. RESTO A 65 CM +-`
     - `ABAJO: OLLAOS EN TIRA CADA 65 CM +-` (o `70`/`80 cm` en frontales) `+ 4 a 7 MORDAZAS(25) CON CINTA DE 50 CM` (o `70 cm`) `- ABATIBLES`
     - `LADO M.F.IZQ / DER: 1 TUBO Ø20 DE 215 CM` (en laterales, o `H − 15 cm`) / `DE 211 CM` (en frontales, o `H − 19 cm`, aunque algunas notas ponen `Ø22` en tabla de estructura y `Ø20` en confección) `- 2 MORDAZAS(25) CON CINTA DE 50 CM`
     - `OJO: LOS CORTES PARA LAS MORDAZAS EN LATERAL VAN A DISTINTA MEDIDA DE UN LADO QUE DE OTRO`
     - `4` ó `6 MORDAZAS DE 100 CM PARA ATAR LATERALES` (para recogerlos abiertos en los pilares).
   - **Variantes de cierres detectadas en DWG de 2 aguas:**
     - *Lateral de 1 pieza cubriendo 2 vanos* (`6 X 8 CON LATERALES.dwg`): cierre de `785 × 220 cm` terminado (`800 × 229` corte) con 2 ventanas de `332,5 × 127,5` y **`SOLAPA INTERMEDIA POR REVÉS PARA ABRAZAR TUBO`** en el pilar central (`x = 400 cm`).
     - *Laterales partidos en el medio* (`350 X 617 CON LATERAL PARTIDOS EN EL MEDIO.dwg`): divide el fondo en 2 vanos de `296 × 220 cm` (`311 × 229` corte, ventana `216 × 120`), con `4` hojas laterales (`2` por lado) y `8 tubos Ø22 de 215 cm`.
     - *Frontal con 2 ventanas* (`5 X 10 CON LATERALES.dwg`, `ar2105086.dwg`, `ar2106186.dwg`): frontal `485 × 216 cm` (`500 × 225` corte) con 2 ventanas de `167,5 × 117,3 cm`, márgenes laterales `50 cm`, pilar central `50 cm` y `80 cm` abajo.

### 2.2. Tabla de contraste: 12 DWG reales de 2 aguas frente a `calculo-carpas-2025.xlsx` (`C2A`)

> Fórmula Excel `C2A`: Techo = `(2·(W/2)/cos(30°)·100 + 5 + 2·25 + 3) × (L·100 + 3)`. Lateral = `((L·100 − pies·5)/(pies−1) − 5) × (H·100 − 10)`. Frontal = `(W·100 − 15) × (H·100 − 14)`. Todas las cotas en cm; `Δ = DWG terminado − Excel`.

| Archivo DWG (carpeta `CARPA/2 AGUAS/`) | Carpa `W×L` (H, riel) | Techo DWG terminado / **corte** | Techo Excel `C2A` | Δ Techo term. (ancho / largo) | Pinches DWG (2 uds) term. / **corte** | Cierres DWG term. / **corte** | Cierres Excel `C2A` | Δ Cierres term. |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `4 X 3 (20-5-24) SIN RIEL.dwg` | `3 × 4 m` (sin riel) | `401 × 403` / **`407 × 423`** | `404,4 × 403` | `-3,4 / 0,0` | base `301` / **`303`** | Sin cierres | — | — |
| `CARPA 3X8 SIN RIEL.dwg` | `3 × 8 m` (sin riel) | `401 × 803` / **`407 × 823`** | `404,4 × 803` | `-3,4 / 0,0` | *(en nesting)* | Sin cierres | — | — |
| `Nueva carpeta/350 X 617 CON LATERAL PARTIDOS EN EL MEDIO.dwg` | `3,5 × 6,17 m` (2,30, sí) | `459,4 × 620,5` / **`465,4 × 640,5`** | `462,1 × 620` | `-2,7 / +0,5` | `351` / **`353 × 131,6`** | Lat `296×220` (**`311×229`**); Fron `335×216` (**`350×225`**) | Lat `296×220`; Fron `335×216` | **`0,0 / 0,0`** |
| `Nueva carpeta/4 X 4 RIEL SIN LONAS.dwg` *(igual que `AR2103178-1.dwg`)* | `4 × 4 m` (sí) | `518,5 × 403,5` / **`524,5 × 423,5`** | `519,9 × 403` | `-1,4 / +0,5` | `401` / **`403 × 146,1`** | Sin cierres | — | — |
| `Nueva carpeta/4 X 6 (BUENA).dwg` | `4 × 6 m` (no) | `516 × 604` / **`522 × 624`** | `519,9 × 603` | `-3,9 / +1,0` | *(no dibujado)* | Sin cierres | — | — |
| `5 X 4 RIEL SIN CIERRES.dwg` | `5 × 4 m` (sí) | `632,5 × 402,5` / **`638,5 × 422,5`** | `635,4 × 403` | `-2,9 / -0,5` | `501` / **`503 × 174,9`** | *(borrador `402,6×229`, `500×225`)* | — | — |
| `5X 8 CON LATERALES.dwg` | `5 × 8 m` (2,30, sí) | `632,5 × 803,5` / **`638,5 × 823,5`** | `635,4 × 803` | `-2,9 / +0,5` | `501` / **`503 × 174,9`** | Lat `387,6×220` (**`402,6×229`**); Fron `485×216` (**`500×225`**) | Lat `387,5×220`; Fron `485×216` | **`+0,1 / 0,0`** |
| `Nueva carpeta/5 X 10 CON LATERALES.dwg` *(igual que `ar2105086`, `ar2106186`)* | `5 × 10 m` (2,30, sí) | `633,5 × 1003,5` / **`639,5 × 1023,5`** | `635,4 × 1003` | `-1,9 / +0,5` | `501` / **`503 × 174,9`** | Lat `321,7×220` (**`336,7×229`**); Fron `485×216` (**`500×225`**) | Lat `321,7×220`; Fron `485×216` | **`0,0 / 0,0`** |
| `Nueva carpeta/6 X 8 CON LATERALES.dwg` | `6 × 8 m` (2,30, sí) | `748 × 804` / **`754 × 824`** | `750,8 × 803` | `-2,8 / +1,0` | `601` / **`603 × 203,8`** | Lat 1 paño `785×220` (**`800×229`**); Fron `585×220` (**`600×229`**) | Lat `387,5×220` (×2); Fron `585×216` | Lat 1 paño; Fron `+4` alto |
| `6X850.dwg` | `6 × 8,5 m` (2,30, sí, bamb 20) | `738 × 852` / **`744 × 874`** | `740,8 × 853` *(bamb 20)* | `-2,8 / -1,0` | `601` / **`603`** | Lat `412,5×220` (**`427,5×229`**); Fron `585×216` (**`600×225`**) | Lat `412,5×220` *(1 cercha)*; Fron `585×216` | **`0,0 / 0,0`** |
| `CARPA2AGUAS(PLANTILLA).dwg` | `6 × 8,5 m` (2,30, sí, bamb 25) | `748 × 852` / **`754 × 874`** | `750,8 × 853` | `-2,8 / -1,0` | `601` / **`603`** | Lat `412,5×220` (y ej. `255,5×220`); Fron `585×216` (y `485×216`) | Lat `412,5×220`; Fron `585×216` | **`0,0 / 0,0`** |
| `6X12 (LATERALES SIN VENTANA).dwg` *(pedido `AR2500136`, ejemplo del Excel `C2A`)* | `6 × 12 m` (2,30, sí) | `748 × 1202` / **`754 × 1224`** | `750,8 × 1203` | `-2,8 / -1,0` | `601` / **`603 × 203,8`** | Lat `388,3×220` (**`403,3×229`**); Fron `585×216` (**`600×225`**) | Lat `388,3×220`; Fron `585×216` | **`0,0 / 0,0`** |

**Conclusión de contraste (2 aguas):**
- **Ancho transversal del techo:** El DWG terminado es sistemáticamente **`2,7` a `3,4 cm` menor** que la fórmula del Excel (o `-1,4` a `-1,9 cm` en dos casos). *Causa deducida:* el Excel suma `+5 cm` de riel/tubo + `+3 cm` (`2×1,5` de enfundar) = `+8 cm` sobre `2·hip + 2·bamb`, mientras que en oficina parten del contorno real `2·hip + 2,1 cm` (celda `C8` de hoja `P`) y añaden `+2` ó `+3 cm` de margen (`+4,1` a `+5,1 cm` en total), reservando el `+6 cm` (`2 × B.N(3)`) para el corte.
- **Largo del techo:** Terminado coincide a ±1 cm con `L + 3 cm`, pero el **corte real añade `+20 cm`** por `B.ENF(10)` en ambas cabezas (no reflejado en el Excel).
- **Cierres:** Cuadran **al milímetro (`0,0 cm`)** con el Excel en medida terminada; para corte hay que añadir `+15 cm` ancho (`E.T.`) y `+9 cm` alto (`B.N(4.5)`), más las solapas `S.L`/`S.F`.
- **Ollaos y ganchos:** En `6X12 (LATERALES SIN VENTANA).dwg` las cotas de ganchos (`12,5 - 58,2 - … - 378,1` y `5,5 - 48,9 - … - 569,5`) son **idénticas al decimal** a la hoja `C2A` del Excel `calculo-carpas-2025.xlsx`.

---

## 3. Carpa a 4 aguas (Serie 50)

### 3.1. Piezas de lona que salen y geometría del techo

A diferencia de 2 aguas (cuerpo rectangular + 2 pinches), el techo de 4 aguas se confecciona **siempre en 4 piezas independientes** (leído en `CARPA4AGUAS(PLANTILLA).dwg`, `CARPA4AGUAS(PLANTILLA2.dwg`, `AR2505740.dwg`, `4 X 5 CON CIERRES.dwg`, `3 X 6 CIERRES.dwg`, `3 X 4 PVC SIN CIERRES.dwg`, `4 X 8.dwg`, `4 X 9.dwg`):

1. **2 trapecios isósceles (lados largos / laterales del techo)**, unidos entre sí a lo largo de la cumbrera (`EMPATE`).
2. **2 triángulos isósceles (cabezas / frontales del techo)**, unidos a los trapecios a lo largo de las 4 limatesas inclinadas (`ENFUNDAR SOLDADO` en PVC; `DOBLAR 1 CM - ENFUNDAR 3` ó `DOBLEZ 1 CM + ENFUNDAR 2` en acrílico).
3. **Bambalina integrada en la base ancha de las 4 piezas:** normalmente **`25 cm`** (en `3 X 4 PVC SIN CIERRES` y `4 X 5 CON CIERRES` aparece `20 cm`, en `AR2505740` `23`/`25 cm`), con un pequeño recorte inclinado/esquina en ambos extremos para que al bajar la bambalina no haga bolsa en los 4 esquineros (`- LA TIRA CON OLLAOS TIENE QUE QUEDAR A 1 CM DEL MEDIO DEL TUBO - DONDE HACE LA ESQUINA LA BAMBALINA`, texto en `vent-pre-noimpr`).

**Fórmulas exactas de oficina leídas directamente en el bloque `CALCULO LONA TECHO` de `CARPA4AGUAS(PLANTILLA2.dwg` y `AR2505740.dwg` (y confirmadas en `4 AGUAS.xls`):**
- **Base mayor del trapecio (terminada):** `Y = fondo` (etiqueta en cota: `TUBO E + 16,5` sin cercha intermedia). En **corte**: `Y + 3 cm` (`+1,5 cm` por lado; en `4 X 8` y `4 X 9` se observa `Y + 4 cm`).
- **Base del triángulo frontal (terminada):** `X = ancho pórtico` (etiqueta en cota: `TUBO A + 16,5`). En **corte**: `X + 3 cm` (en acrílico `3X4` y `3X4,5`: `X + 8` ó `+9 cm` por el enfundado cosido mayor).
- **Base menor del trapecio / cumbrera (`A`):** etiqueta en cota **`TUBO F + 2,5`** (confirmado en `4 AGUAS.xls` hoja `Hoja1`):
  - Sin cercha intermedia: `A = (L − W) + 16 + 2,5 = L − W + 18,5 cm`.
  - Con cercha(s) intermedia(s): `A = (L − W) + 16 + 2 + 2,5 = L − W + 20,5 cm` (leído exacto: `70,5 cm` en `AR2505740` 4,5×5; `120,5 cm` en `4×5` y `3×4`; `170,5 cm` en `3×4,5`; `320,5 cm` en `3×6`; `421,5 cm` en `4×8`; `521,5 cm` en `4×9`).
- **Arista inclinada / limatesa (`B_lona`):** etiqueta en cota **`TUBO "B" + 17`** (en `4 AGUAS.xls`: `TUBO B + 16,5 cm`), donde `TUBO B = (√(W²+W²)/2) / cos(19,9°) − 24 cm`.
  - Leído exacto en DWG: `180,5` (W=2,5 m), `208,8` (W=2,87 m), `218,6–219,5` (W=3 m), `293,8–294,2` (W=4 m), `331,4` (W=4,5 m).
  - En el corte (`corte`), las dos aristas inclinadas del trapecio miden `B_lona − 0,7` y las del triángulo `B_lona + 2,2 cm` (debido a la demasía **`ENFUNDAR 1,5 SOLDADO`** en PVC).
- **Altura total de corte de cada trapecio (para saber si cabe en rollo de 250 cm):**
  - *Deducido y verificado al mm en `AR2505740`:* la apotema del trapecio es `h_trap = √(B_lona² − ((Y − A)/2)²)`. Sumando `bambalina + bastilla B.N(3)` (o `B.N(2)`):
    - `W = 3,00 m`: `h_trap ≈ 168 cm` + `28 cm` = **`196 cm`** ≤ 250 cm (cabe sobrado en rollo 250).
    - `W = 4,00 m`: `h_trap ≈ 215–220 cm` + `25–28 cm` = **`240–248 cm`** ≤ 250 cm (cabe justo en rollo 250, bajando `B.N` a `2 cm` y/o bambalina a `20–24 cm` como se lee en `4 X 5`, `4 X 8` y `4 X 9`).
    - `W = 4,50 m` (`AR2505740`): `h_trap = 252,4 cm` + `25` + `3` = **`280,4 cm`** (leído `280,4` en cota del DWG) → **NO cabe en rollo de 250 cm**, por eso en `AR2505740` el nesting pasa a **rollo de `300 cm`**!
- **Nesting y empates en 4 aguas:**
  - Las 4 piezas se anidan alternadas (trapecio + trapecio invertido + triángulo + triángulo invertido) a lo largo del rollo (`4 X 5 CON CIERRES.dwg`: **`1293,2 × 250 cm`** solo techo; `3 X 4 PVC SIN CIERRES.dwg`: **`1044,5 × 232,1 cm`** solo techo).
  - En PVC: **`B.N(3)`** (ó `B.N(2)` en 4 m ancho para no exceder 250 cm) en el borde inferior de la bambalina, **`ENFUNDAR 1,5 SOLDADO`** en las 4 limatesas y **`EMPATE`** en la cumbrera.
  - En acrílico (`3X4 CON CIERRES(acrilico)`, `3 X 450 con cierres acrilico`, variante en `CARPA4AGUAS(PLANTILLA)`): **`DOBLAR 1 CM - ENFUNDAR 3`** o **`DOBLEZ 1 CM + ENFUNDAR 2`**, y **`MONTA 10 CM`** cuando hay solape cosido.

### 3.2. Tabla de contraste: 12 DWG reales de 4 aguas frente a `calculo-carpas-2025.xlsx` (`C4A`)

> Fórmula Excel `C4A` (rectángulo simplificado): `(2·(W/2)/cos(27,1°)·100 + 5 + 2·25 + 3) × (L·100 + 3)`. En `4 aguas`, la geometría real no es rectangular: se contrastan las cotas reales `(X, Y, A, B_lona)` con la fórmula de oficina (`CALCULO LONA TECHO`) y el consumo/medidas de cierres con `C4A`.

| Archivo DWG (`CARPA/4 AGUAS/`) | Carpa `W×L` (H, tejido) | Techo DWG: `X / Y / A / B_lona` (bamb, corte base) | Fórmula oficina `A / B_lona` (`Δ`) | Techo Excel `C4A` (rectángulo) y ML Excel vs Nesting DWG | Cierres DWG term. / **corte** | Cierres Excel `C4A` (`Δ`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `287 X 377 LATERALES.dwg` *(y `250X390*.dwg`, mismo plano)* | `2,87 × 3,77 m` (2,20, PVC) | `287 / 377 / 108,5 / 208,8` (bamb 25; corte `290`, `380`) | `108,5 / 208,8` (`0,0 / 0,0`) | `380,4 × 380` (`6,57 m`) / *(sin nesting)* | Lat `362×210` (**`377×219`**); Fron `272×210` (**`287×219`**) | Lat `362×210` (`0`); Fron `272×206` (**`+4` alto**) |
| `3 X 4 PVC SIN CIERRES.dwg` | `3 × 4 m` (PVC) | `301 / 401 / 120,5 / 218,6` (bamb 20; corte `303`, `403`) | `120,5 / 218,6` (`0,0 / 0,0`) | `385 × 403` *(bamb 20)* (`7,05 m`) / **Nesting `10,45 m`** (rollo 232) → **Excel `-3,40 m`** | Sin cierres | — |
| `3X4 CON CIERRES(acrilico).dwg` | `3 × 4 m` (2,30, Acr.) | `301 / 401 / 120,5 / 218,7` (bamb 25; corte `309`, `403`) | `120,5 / 218,6` (`0,0 / +0,1`) | `395 × 403` (`7,24 m`) / *(sin nesting)* | Lat `385×220` (**`398×229`**); Fron `285×220` (**`298×229`**) | Lat `385×220` (`0`); Fron `285×216` (**`+4` alto**) |
| `3 X 4,25 CIERRES.dwg` | `3 × 4,25 m` (2,25, PVC) | `300 / 425,5 / 144 / 218,7` (bamb 25; corte `303`, `428,5`) | `143,5 / 218,6` (`+0,5 / +0,1`) | `395 × 428` (`7,68 m`) / *(sin nesting)* | Lat 1 paño `410×214,5` (**`425×238,3`**); Fron `285×214,5` (**`300×226,8`**) | Lat `200×215` (×2); Fron `285×211` (**`+3,5` alto**) |
| `3 X 450 con cierres acrilico.dwg` *(igual que `AR2101552.dwg`)* | `3 × 4,5 m` (2,25, Acr.) | `302 / 450 / 170,5 / 218,7` (bamb 25; corte `308`, `453`) | `170,5 / 218,6` (`0,0 / +0,1`) | `395 × 453` (`8,13 m`) / *(sin nesting)* | Lat 1 paño `435,5×215` (**`448,5×224`**); Fron `285×215` (**`298×224`**) | Lat `212,5×215` (×2); Fron `285×211` (**`+4` alto**) |
| `3 X 6 CIERRES.dwg` | `3 × 6 m` (2,25, PVC) | `300 / 600 / 320,5 / 218,7` (bamb 25; corte `303`, `603`) | `320,5 / 218,6` (`0,0 / +0,1`) | `395 × 603` (`10,83 m`) / *(cierres nesting `10,57 m`)* | Lat `287,5×215` (**`302,5×224`**); Fron `285×215` (**`300×224`**) | Lat `287,5×215` (`0`); Fron `285×211` (**`+4` alto**) |
| `4 X 5 CON CIERRES.dwg` | `4 × 5 m` (2,25, PVC) | `400 / 500 / 120,5 / 293,8` (bamb 20, `B.N(2)`; corte `403`, `503`) | `120,5 / 293,8` (`0,0 / 0,0`) | `497,3 × 503` *(bamb 20)* (`11,37 m`) / **Nesting `12,93 m`** (rollo 250) → **Excel `-1,56 m`** | Lat `238×215` (**`253×224`**); Fron `385×215` (**`400×224`**) | Lat `237,5×215` (`+0,5`); Fron `385×211` (**`+4` alto**) |
| `4 X 8.dwg` | `4 × 8 m` (PVC) | `401 / 801 / 421,5 / 294,2` (bamb 25, `B.N(2)`; corte `404`, `804`) | `420,5 / 293,8` (`+1,0 / +0,4`) | `507,3 × 803` (`18,52 m`) / *(parcial en rollo 250,8)* | Sin cierres | — |
| `4 X 9.dwg` | `4 × 9 m` (PVC) | `401 / 901 / 521,5 / 294,2` (bamb 25, `B.N(2)`; corte `404`, `904`) | `520,5 / 293,8` (`+1,0 / +0,4`) | `507,3 × 903` (`20,82 m`) / *(parcial en rollo 250,8)* | Sin cierres | — |
| `AR2505740.dwg` *(pedido real 2025, ejemplo exacto del Excel `C4A`)* | `4,5 × 5 m` (H=2,90 est., cierres 2,30, PVC) | `450 / 500 / 70,5 / 331,4` (bamb 25, `h_trap=280,4`; corte `453`, `503`) | `70,5 / 331,4` (`0,0 / 0,0`) | `563,5 × 503` (`12,88 m` en 250) / **Nesting total `26,13 m` en rollo 300** (techo solo `~15,8 m` en 300!) | Lat `237,5×220` (**`252,5×229`**); Fron `435×220` (**`450×229`**) | Lat `237,5×220` (`0`); Fron `435×216` (**`+4` alto**) |
| `CARPA4AGUAS(PLANTILLA).dwg` *(ej. `3,86×7,46`)* | `3,86 × 7,46 m` (PVC) | `386 / 746 / 380,5 / 283,3` (bamb 25; corte `389`, `749`) | `380,5 / 283,3` (`0,0 / 0,0`) | `491,6 × 749` (`16,74 m`) | *(varias plantillas de cierres)* | — |
| `Nueva carpeta/CARPA 2,55 X 3,75 (BUENA) REFORZADA ABAJO.dwg` | `2,55 × 3,75 m` (PVC) | `257 / 377 / 141 / 186` (corte en rollo 250: `8,93 m` + retal `1,25 m`) | `138,5 / 184,3` (`+2,5 / +1,7`) | `344,4 × 378` (`5,92 m`) / **Nesting `~10,18 m`** (rollo 250) | Sin cierres | — |

**Conclusión de contraste (4 aguas):**
- **Las fórmulas de oficina (`CALCULO LONA TECHO`) cuadran a `0,0–0,1 cm` en prácticamente todos los DWG modernos** (y ±1 cm en `4×8`/`4×9`, donde sumaron +1 cm a X e Y).
- **El consumo ML del Excel `C4A` se queda sistemáticamente corto** (en `-1,5` a `-4 m` en techos de 3 a 4 m, y falla completamente al no advertir que con `W > 4 m` como `AR2505740` el trapecio `280,4 cm` no cabe en rollo de `250 cm` y exige rollo de `300 cm` o empate horizontal).
- **Ollaos y ganchos en `AR2505740`:** las listas leídas en el DWG (`OLLAOS LATERALES: 3 - 12,5 - 42 - 85 - … - 487,5 - 497` y `OLLAOS FRONTALES: 3 - 9 - 43,5 - 89 - … - 441 - 447`) coinciden exactamente (redondeo a 0,5 cm) con la hoja `C4A` del Excel `calculo-carpas-2025.xlsx`.
- **En cierres acrílicos** (`3X4` y `3X4,5`): el ancho de corte es `ancho_terminado + 13 cm` (`285 → 298`, `385 → 398`, `435,5 → 448,5`) en vez de `+15 cm` en PVC, y la solapa lleva `BN(1) + VELCRO(5) BRAVO REVÉS` (en vez de `AL CORTE`).

---

## 4. Ventanas de cristal y troqueles (`VENTANAS TROQUEL.dwg`)

### 4.1. Ventanas rectangulares en cierres (contraste con Excel)

El Excel fija `195 × 130 cm` para laterales y `325 × 130 cm` para frontales. Los DWG reales demuestran que **el ancho de la ventana es paramétrico, no fijo**:

| DWG | Tipo cierre | Cierre terminado (cm) | Ventana visible DWG (cm) | Margen izq / der (cm) | Margen abajo / arriba (cm) | Corte cristal `TRANSP` (cm) | Excel `C2A`/`C4A` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `5X 8 CON LATERALES` | Lateral (2A) | `387,6 × 220` | `327,6 × 127,5` | `30 / 30` | `70 / 22,5` | alto `131,5` (`+4`) | `195 × 130` (**`-132,6 cm`**) |
| `5X 8 CON LATERALES` | Frontal (2A) | `485 × 216` | `425 × 127,3` | `30 / 30` | `70 / 18,7` | alto `131,3` (`+4`) | `325 × 130` (**`-100 cm`**) |
| `5 X 10 CON LATERALES` | Frontal (2A, 2 vent.) | `485 × 216` | `2 × (167,5 × 117,3)` | `50 / 50 / 50` | `80 / 18,7` | *(no acot.)* | `325 × 130` |
| `350 X 617 PARTIDOS` | Lateral (2A) | `296 × 220` | `216 × 120` | `40 / 40` | `60 / 40` | *(no acot.)* | `195 × 130` |
| `350 X 617 PARTIDOS` | Frontal (2A) | `335 × 216` | `255 × 120` | `40 / 40` | `60 / 36` | *(no acot.)* | `325 × 130` |
| `6 X 8 CON LATERALES` | Lateral 1 paño (2A) | `785 × 220` | `2 × (332,5 × 127,5)` | `30 / 60 / 30` | `70 / 22,5` | alto `131,3` (`+3,8`) | `195 × 130` |
| `6 X 8 CON LATERALES` | Frontal (2A) | `585 × 220` | `525 × 131,3` | `30 / 30` | `70 / 18,7` | `525 × 131,3` | `325 × 130` (**`-200 cm`**) |
| `3 X 4,25 CIERRES` | Lateral 1 paño (4A) | `410 × 214,5` | `350 × 122,5` | `30 / 30` | `70 / 22` | *(no acot.)* | `195 × 130` |
| `3 X 6 CIERRES` | Lateral (4A) | `287,5 × 215` | `227,5 × 122,5` | `30 / 30` | `70 / 22,5` | alto `126,5` (`+4`) | `195 × 130` (`-32,5`) |
| `3 X 6 CIERRES` | Frontal (4A) | `285 × 215` | `225 × 122,5` | `30 / 30` | `70 / 22,5` | alto `126,5` (`+4`) | `325 × 130` (`+100`) |
| `4 X 5 CON CIERRES` | Lateral (4A) | `238 × 215` | `175,9 × 122,5` | `30 / 30` | `70 / 22,5` | alto `126,5` (`+4`) | `195 × 130` (`+19,1`) |
| `4 X 5 CON CIERRES` | Frontal (4A) | `385 × 215` | `325 × 122,5` | `30 / 30` | `70 / 22,5` | alto `126,5` (`+4`) | `325 × 130` (`0,0`) |
| `AR2505740` | Lateral (4A) | `237,5 × 220` | `177,5 × 129` | `30 / 30` | `68,5 / 22,5` | alto **`133`** (`+4`) | `195 × 130` (`+17,5`) |
| `AR2505740` | Frontal (4A) | `435 × 220` | `375 × 129` | `30 / 30` | `68,5 / 22,5` | alto **`133`** (`+4`) | `325 × 130` (**`-50 cm`**) |

- **Regla estándar deducida de los DWG:**
  - `ancho_ventana_visible = ancho_cierre_terminado − 60 cm` (`30 cm` de marco de lona a cada lado).
  - `alto_ventana_visible = alto_cierre_terminado − 92,5 cm` aprox. (`70 cm` abajo + `22,5 cm` arriba; da `122,5 cm` para cierres de `215`, `127,5 cm` para `220`, y `129 cm` en `AR2505740`).
  - **Cristal de corte (`TRANSP`):** se corta en rollo de `137 cm` (`CRISTIATP137650`) añadiendo **`+4 cm` al alto visible** (`2 cm` de solape de soldadura arriba y `2 cm` abajo; `126,5`, `131,5` ó `133 cm`). En ancho se suma también solape (p.ej. `4×5`: `4 × 178 + 2 × 325 = 1362`, nesting `1386 cm` → `+4 cm` por ventana, es decir `2 cm` por lado).

### 4.2. Ventanas troqueladas («inglesas») en `CARPA/VENTANAS TROQUEL.dwg`

Leído directamente de las cotas y geometría de `VENTANAS TROQUEL.dwg`:
1. **`VENTANA INGLESA STANDARD`** (arco de medio punto arriba, palillería 3×3 abajo + 4 gajos radiales en el arco):
   - Contorno exterior (`corte`): **`100 × 139,5 cm`**.
   - Luz interior / línea de troquel interior (`cotas`): **`95 × 134,5 cm`** (`2,5 cm` de marco por lado).
2. **`VENTANA INGLESA RECTA`** (parte superior poligonal facetada en 4 tramos rectos, misma palillería):
   - Exterior (`corte`): **`100 × 140 cm`** (cota izq. marca `134,5`; geometría `1,00 × 1,40 m`). Interior (`cortes - lona`): **`95 × 134,5 cm`**.
3. **Ventana inglesa grande sin título** (centro del archivo, arco de medio punto, palillería 3×3 + 4 gajos + perfil exterior magenta a la derecha):
   - Cotas: **`130 × 185 cm`** (ancho × alto), con margen de **`2 cm`** en base.
- Uso real observado: aparece insertada en un cierre de `CARPA/CUADRADA/CARPA 4 X 4.dwg` (ventana en arco sobre PVC con pieza aparte `TRANSP IGN`).

---

## 5. Refuerzos («reforzada abajo» y «reforzada en cabezas»)

Comprobado en los 6 DWG con esos nombres (`CARPA2AGUASreforzada abajo.(PLANTILLA).dwg`, `6 X 10 REFORAZADA EN CABEZAS (BUENA).dwg`, `6 X 25 REFORZADA ABAJO (BUENA).dwg`, `CARPA 2,55 X 3,75 (BUENA) REFORZADA ABAJO.dwg`, `CARPA 3 X 6 (BUENA) refuerzos abajo.dwg`, `CARPA 4 X 5 (BUENA) Refuerzo abajo.dwg`):
- **Son refuerzos exclusivamente estructurales**: tubos horizontales galvanizados Ø50 en la parte inferior entre los pies (textos leídos: `TUBOS EN PARTE INFERIOR`, `EN CABEZAS METER TUBOS EN PARTE INFERIOR`, `REFORZAR EN ESQUINAS`, `ABAIXO LEVA TUBOS REFUERZO`), fijados con abrazaderas `R5004` y `R5011` (`Option` del catálogo Mitjavila Serie 50).
- En 5 de los 6 archivos **no hay ninguna entidad de lona** (solo despiece de tubos y piezas). En el único que lleva lona (`CARPA 2,55 X 3,75 (BUENA) REFORZADA ABAJO.dwg`), el techo es el estándar de 4 aguas (2 trapecios + 2 triángulos, sin cierres).
- **No afectan al techo de lona.** Queda como duda abierta para oficina confirmar si, cuando hay tubos de refuerzo abajo y además cierres, cambia la altura o el remate inferior del cierre.

---

## 6. Otros tipos de carpas analizados en los DWG

### 6.1. Carpa cuadrada (Serie 50)
- **DWG leídos:** `CARPA 4 X 4.dwg`, `CARPA 3 X3 PERFECTA.dwg`, `CARPA 2,50 X 2,50 PERFECTA.dwg`, `CARPA CUADRADA(PLANTILLA).dwg`, `CARPA CUADRADA (PLANTILLA) SUBIDA 4 CM TUBOS MEDIO.dwg`.
- **Techo:** **4 triángulos isósceles iguales** con bambalina integrada (en `CARPA 4 X 4.dwg`, nesting de los 4 triángulos en rollo de **`250,2 × 1168,4 cm`**; en `CARPA 3 X3 PERFECTA.dwg`, triángulo de base `301,5 cm`, arista `225 cm`, bambalina **`30 cm`** con `ONDA SUAVE`).
- **Cierres (`CARPA 4 X 4.dwg`):** 4 cierres de `385 cm` terminado en nesting de rollo **`250 × 1750 cm`** (`PVC REVÉS`), uno de ellos con ventana troquelada de arco (`TRANSP IGN`).

### 6.2. Carpa jaima (pirámide de lados curvos con mástil central `E=R5023`)
- **DWG leídos:** `CARPAJAIMA(PLANTILLA).dwg`, `JAIMA 3 X 3 (BUENA).dwg`, `JIAMA 5 X 5 LONA.dwg`, `JAIMA 3 X 3.dwg`, `PIRAMIDEjaima(12x5).dwg`.
- **Techo:** **4 triángulos iguales con aristas laterales CÓNCAVAS** (curvadas hacia dentro para tensar contra el mástil central `E=R5023` / `R5024`), con bambalina y tira de ollaos `T.O` + lista `OLLAOS EN TIRAS` (ej. `JAIMA 3 X 3 (BUENA)`: `ESQ-10-43-76-113-150-187-224-261-290-ESQ`).
- **Nesting (`JAIMA 3 X 3 (BUENA).dwg`):** los 4 gajos curvos alternados en rollo **`246,3 × 819,1 cm`** (`REVÉS`).
- **Nota importante de taller (`JIAMA 5 X 5 LONA.dwg`, `AR.15.06035`):** `MEDIDAS DE CARPA SE SACARON POR OTRAS QUE ESTABAN HECHAS EN NAVE NUEVA. NO COINCIDEN CON LAS MEDIDAS DE LA TABLA PERO SE COMPROBO Y VALIO PERFECTAMENTE. NO SIEMPRE VAN IGUAL`.

### 6.3. Carpa hexagonal
- **DWG leídos:** `CARPAHEXAGONAL(PLANTILLA).dwg`, `hexagonal.dwg`, `LUIS VILLAR HERNANDEZ.dwg`.
- **Resultado:** Los 3 archivos contienen **únicamente estructura** (despiece de tubos y tabla de diámetros `4,00` a `9,50 m`, **`0` entidades de lona**). No hay planos de confección de lona hexagonal en la carpeta; *por geometría se deduce* que serían 6 triángulos iguales, pero no hay medidas ni demasías documentadas en DWG.

### 6.4. Carpa plegable (tijera aluminio)
- **DWG leídos:** `PLEGABLE 3 X 3.dwg`, `4 X 4.dwg`, `586 X 296.dwg`, `592 X 299.dwg`, `AR2105464 LATERALES.dwg`, `CARPA PLEGABLE (3 X 3) ALUMINIO 40 SPIDER BRAVO 3 X 3.dwg`.
- **Techo:** 4 triángulos iguales en cuadradas (`PLEGABLE 3 X 3.dwg`: `x4`, base `300,5 cm`, aristas `234 cm`, nesting **`286,7 × 756,3 cm`**) o 2 trapecios + 2 triángulos en rectangulares (`586 × 296`).
- **Confección muy distinta a Serie 50 (leída en `PLEGABLE 3 X 3` y `586 X 296`):**
  - Uniones: **`ENFUNDE 1 CM COSIDO Y DESPUES PISADO`** (no soldado).
  - Bambalina sin ollaos: lleva **`VELCRO SUAVE REVÉS`** por todo el borde inferior y esquinas para sujetar cierres.
  - Refuerzos de esquinas y centro: piezas **`REF`** (`45 cm` en centro y esquinas, `REF 50×23` en cúspide) + `2 tiras de pvc 53 cm con velcro(5) suave-bravo` + `VELCRO(10) EN ESQUINAS` + `PIQUETES EN ESQUINAS POR EXTERIOR`.
  - Cierres (`AR2105464 LATERALES`, `586 X 296`): se fijan con velcro superior (`VELCRO BRAVO DERECHO AL CORTE`) y tiras laterales de `16–18 × 19 cm` con velcro suave-bravo para abrazar las patas.

### 6.5. Carpa Ancho 10 m, carpas con Tenkeder, canalón y cúpula (`AR2602825`)
- **Ancho 10 m (`CARPA/ANCHO 10/LONA CARPA 10 AR2301073.dwg`):** estructura de aluminio con guía (no Serie 50). Techo por **módulos independientes de `493,4 × 1143 cm`** (`498 × 1149` corte, divididos en 2 paños de `248 cm`, `A1/A2, B1/B2, C1/C2`) con **`TENKEDER`** en los lados largos, `B.N.(3)` + `T.O. + OLLAOS` en aleros, más 2 triángulos testeros (`503 × 320 cm` con `B.N.(10) + GANCHOS CORAZÓN` + `TENKEDER`).
- **Carpas con Tenkeder (`LONAS CARPAS CON TENKEDER.dwg`):** techos `1685 × 245 cm` (`1719` corte) con `TENKEDER (13 mm)` y `E.T (12 CM HUECOS) - ELECTRODO 5` + `PIQUETES (40)` en las 4 esquinas.
- **Carpas con canalón (`CARPA/con canalon.dxf`):** 2 carpas de 2 aguas unidas (`1550 cm` fondo, techo `1570 × 740 cm` corte) con un lateral del techo acabado en `E.T FALDÓN` y canalón intermedio de recogida de agua.
- **Pedido reciente 2026 (`AR2602825-O Chiringo Broña`, `AR.26.02825.pdf` + `Notas.txt`):** cambio de lonas de 2 carpas de aluminio tipo **cúpula curva** (`392,5 × 392,5 cm` cada una, flecha `68 cm`, arco `289–290 cm`) con 4 cuartos curvos unidos en cúspide (`Refuerzo circular después de juntar las cuatro partes`), bambalina `25 + 4 + 5 cm` con `T.O macarrón combursa (cortada de 11)` y `TENKEDER 13`, laterales partidos en 2 hojas con `OLLAOS MALLEROS`, `HEBILLAS ACETAL` y `E.T. 20 cm (cortada 40)`, más lona canalón entre carpas (`100 × 385 cm`) y vierteaguas (`450×52` y `259×22`). Cajetín moderno TGM: **`EMPATE: 2 CM`**, `Medidas en: CM`.

### 6.6. Cenadores (`CENADOR/`)
- **`CENADOR LEROY.dwg`** (`AR1701511` / `AR1703353`): techo tipo 4 aguas `393,5 × 293 cm` (bambalina `27–33 cm`, `ESQUINAS CERRADAS`, `T.O` con `36 MORDAZAS(25) CON CINTAS DE 50 CM`) con versiones en PVC (`SOLDAR`, `B.N(3)` o `AL CORTE`) y acrílico (`COSIDO`, `REMATE`), nesting en rollo `250 × 1024 cm`. Cierres con `E.T FALDÓN` arriba y abajo para tubo faldón `280 cm`.
- **`CON CINTAS VELCRO.dwg`:** techo cuadrado `301 × 301 cm` en 4 triángulos (`arista 225,7 cm`, `CINTAS CON VELCRO PARA TUBO`).

---

## 7. Capas, colores y textos estándar para generar planos y DXF de corte

Censo completo sobre los **179 DWG** y auditoría de propiedades (color ACI, tipo de línea, impresión) en los **8 DWG de referencia** (`CARPA2AGUAS(PLANTILLA)`, `PLANTILLA2`, `5X 8`, `6X12`, `CARPA4AGUAS(PLANTILLA)`, `AR2505740`, `4 X 5`, `3 X 6`):

### 7.1. Tabla de capas

| Capa | Color ACI | Tipo línea | Imprime | Frec. (179 DWG) | Uso real en planos de carpas |
| :--- | :---: | :--- | :---: | :---: | :--- |
| **`DISCO1`** | `7` (blanco/negro) | Continuous | Sí | 12 *(modernos)* | **Corte principal de máquina** (contorno exterior de paños en PVC y cristal) |
| **`DISCO2`** | `140` (azul) | Continuous | Sí | 11 *(modernos)* | **Corte secundario / ventanas / separaciones** en máquina de corte |
| **`ROTULADOR`** | `1` (rojo) | Continuous | Sí | 8 *(modernos)* | **Marcas de bolígrafo de máquina** (dobleces `B.ENF`, `T.O`, etiquetas `A1`, `L1`, `SL`, `SF` en el nesting) |
| **`corte`** | `7` (blanco/negro) | Continuous | Sí | 60 | Contorno de corte en el dibujo de confección (y nesting en planos previos a `DISCO1`) |
| **`cortes - lona`** | `7` (blanco/negro) | Continuous | Sí | 45 | Contorno de ventanas, triángulos/pinches o piezas de lona |
| **`marca`** | `1` (rojo) | Continuous | Sí | 46 | Líneas de marca de confección (`B.ENF(10)` a 20 cm, `T.O` a 38 cm, `E.T.` a 14 cm, marcas de empate) |
| **`marcas-tapaj`** | `1` (rojo) | Continuous | Sí | 40 | Líneas de tira de ollaos `T.O` y tapajuntas/solapas |
| **`curv`** | `112` (verde-azul) | Continuous | Sí | 16 | Contornos curvos o bordes de corte especiales (bambalina de pinches / ventanas curvas) |
| **`referencias`** | `6` (magenta) | Continuous | Sí | 66 | Contorno **terminado** de la lona (línea de doblez de `B.N`, línea de tubo alero, borde acabado) |
| **`referencia-1`** | `11` (salmón) | Continuous | Sí | 59 | Líneas auxiliares de referencia (eje de tubo, posición `T.O` a 0,5–1 cm del tubo) |
| **`cotas`** | `3` (verde) | Continuous | Sí | 174 | Todas las acotaciones (`DIMENSION`) y tablas de despiece de tubos/piezas |
| **`texto`** / **`texto2`** | `106` (verde oscuro) | Continuous | Sí | 108 / 31 | Rótulos de confección (`B.N(3)`, `B.ENF(10)`, `T.O`, `REVÉS`, listas de ollaos, notas de cierres) |
| **`numero paño`** | `31` (naranja) | Continuous | Sí | 18 | Numeración de paños (`A1`, `A2`, `L1`, `F1`…) |
| **`ollaos`** | `234` (morado) | Continuous | Sí | 4 | Círculos/marcas de ollaos en detalles puntuales de 4 aguas |
| **`tubos`** / **`piezas`** | `5` (azul) / `1` (rojo) | Continuous | Sí | 153 / 154 | Geometría de la estructura metálica (tubos Ø50 y conectores Serie 50) |
| **`ejes`** | `23` (marrón) | `JIS_02_1.0` | Sí | 38 | Ejes de simetría / cumbrera |
| **`orientativo`** | `3` ó `6` | `ACAD_ISO07W100` | Sí | 121 | Líneas discontinuas orientativas (proyecciones, doblados) |
| **`vent-pre-noimpr`** | `51` (amarillo pálido) | Continuous | **No (`290=0`)** | 68 | Ventanas de presentación y notas internas de delineante (fórmulas recordatorio) |
| **`borrar`** | `40` (naranja) | Continuous | Sí | 34 | Rejilla temporal de reparto de anchos de rollo (250/300 cm con solape 2 cm) |

> **Nota para el DXF de corte de la web:** Los DWG más recientes (`5X 8 CON LATERALES`, `CARPA2AGUAS(PLANTILLA)2`, `6X12`, `AR2505740`, `PLEGABLE 3 X 3`) siguen exactamente el mismo estándar de máquina de corte que el resto de Toldos Gómez: **`DISCO1`** (corte principal), **`DISCO2`** (corte secundario/interior), **`ROTULADOR`** (marcas y códigos de pieza sobre el revés de la lona) y **`texto`** / **`cotas`** para el plano de taller en presentaciones A4 (`DESPIECE`, `TECHO`, `LATERALES` / `LONA`, `GANCHOS`).

### 7.2. Textos y rótulos estándar de confección

- **Techo 2 aguas:** `B.N(3)`, `B.ENF(10)`, `ENFUNDAR COSIDO(3 CM)` (ó `1,5 CM`), `T.O`, `EMPATE`, `OLLAOS LATERALES DESDE 1 ESQUINA LONA SIN MOVER METRO: …`, `OLLAOS CABEZAS DESDE 1 ESQUINA LONA SIN MOVER METRO: …`.
- **Techo 4 aguas:** `B.N(3)` (ó `B.N(2)` en 4 m ancho), `T.O`, `EMPATE`, `ENFUNDAR SOLDADO` / `ENFUNDAR 1,5 SOLDADO` (PVC) ó `DOBLAR 1 CM - ENFUNDAR 3` (acrílico), `OLLAOS LATERALES: …`, `OLLAOS FRONTALES: …`.
- **Cierres laterales y frontales:** `LATERALES N UDS`, `FRONTALES N UDS`, `B.N (4.5)`, `ET(Ø20)ELEC 3` (ó `Ø22`), `T.O`, `L1` / `L2` / `L3` / `L4`, `F1` / `F2` / `F3` / `F4`, `S.L` / `S.F` / `T.S.`, `SOLDAR EN SOLDADURA E.T. ELÉC 3`, `VELCRO (5) BRAVO REVÉS AL CORTE`, `VELCRO (5) SUAVE DERECHO AL LADO E.T.`, bloque inferior de 4 líneas (`ARRIBA: RUEDAS SAHECO…`, `ABAJO: OLLAOS EN TIRA…`, `LADO M.F.IZQ: 1 TUBO Ø20 DE …`, `LADO M.F.DER: 1 TUBO Ø20 DE …`) y aviso `OJO: LOS CORTES PARA LAS MORDAZAS EN LATERAL VAN A DISTINTA MEDIDA DE UN LADO QUE DE OTRO`.
- **Bloques de nesting (máquina de corte):** `REVÉS` (o `PVC REVÉS`), `A1`, `A2`…, `L`, `F`, `S.L`, `S.F`, `TRANSP` / `TRANS IGN`, `SOLAPAS N UDS`.

---

## 8. Dudas abiertas para oficina técnica

Preguntas concretas en lenguaje llano para cerrar antes de programar el cálculo y el dibujo automático de carpas en la web:

1. **Margen exacto del techo de 2 aguas (`+2` / `+3 cm` vs Excel):** En los planos reales de 2 aguas el techo terminado sale unos `3 cm` más estrecho que en el Excel (por ejemplo `748 cm` en plano frente a `751 cm` en Excel para una carpa de 6 m, y `401` frente a `404` para una de 3 m). ¿Mandamos la regla de los planos (`2 × hipotenusa + 2,1 cm de contorno + 2 ó 3 cm de margen + 2 × bambalina`, y en corte `+6 cm` por `B.N(3)`)? ¿Cambia ese margen según lleve o no riel lateral?
2. **Enfundado en cabezas de 2 aguas (`1,5 cm` vs `3 cm` y largo `+2` a `+4 cm`):** En unos planos pone `ENFUNDAR COSIDO(3 CM)` y en otros `ENFUNDAR COSIDO(1,5 CM)`, y el largo terminado varía entre `fondo + 2 cm` (`852`, `1202`) y `fondo + 3,5 / 4 cm` (`604`, `803,5`, `1003,5`), sumando siempre `+20 cm` en corte por `B.ENF(10)`. ¿Qué regla única dejamos fija para la web?
3. **Techo de 4 aguas con ancho mayor de 4 m (como `AR2505740`, 4,5 × 5 m):** Al pasar de 4 m de ancho, el trapecio + bambalina mide `280,4 cm` y ya no cabe en rollo de `250 cm`. En `AR2505740` se pasó a rollo de `300 cm`, y en las de 4 m (`4×5`, `4×8`, `4×9`) se redujo la bastilla a `B.N(2)` (y a veces bambalina a `20 cm`) para entrar en `250 cm`. ¿Cuál es el criterio estándar: cambiar a rollo de `300 cm` a partir de 4 m, o empatar el trapecio si la lona solo existe en 250 cm?
4. **Separación máxima entre cerchas en 4 aguas (`3 m` vs `4 m`):** El catálogo de Mitjavila y el Excel viejo marcan máximo `3 m` entre pórticos en 4 aguas, pero el Excel 2025 tiene `4 m` (y en algunos planos de `3×4,25` y `3×4,50` hay un solo paño lateral largo sin partir). ¿Qué límite ponemos para meter cercha intermedia y partir los cierres laterales?
5. **Altura de cierres frontales en 4 aguas (`H − 10` igual que laterales vs `H − 14` del Excel):** En todos los DWG reales de 4 aguas los cierres laterales y frontales llevan la misma altura (`215` ó `220 cm`), mientras que el Excel `C4A` resta 4 cm más al frontal (como en 2 aguas). Confirmar que en 4 aguas frontales y laterales van a la misma altura (y qué altura de cierre corresponde a `H = 2,30 m`: `215` ó `220 cm`, porque en unos DWG sale `215` y en otros `220`).
6. **Ventanas en cierres (paramétrica con marco de `30 cm` vs fija del Excel):** En los DWG la ventana se dibuja dejando `30 cm` de lona a izquierda y derecha (`ancho cierre − 60 cm`), `~22,5 cm` arriba y `70 cm` abajo (cristal cortado `+4 cm` de solape), frente a los `195×130` y `325×130` fijos del Excel. ¿Usamos la regla de los `30 cm` de marco en la web? ¿Y a partir de qué ancho de cierre se parte en 2 ventanas (como en `5×10` frontal de `485 cm` con dos ventanas de `167,5`)?
7. **Diámetro y largo del tubo vertical de los cierres (`Ø20` vs `Ø22` vs `Ø25`):** El Excel pide tubo galvanizado de `25 mm` en la tabla de materiales (`TUBGA25MM0MM1,5`), pero en el texto de presentación dice `TUBOS DIÁM. 20` y en los DWG mezcla `Ø20` (en los textos del cierre) con `Ø22` (en los resúmenes de estructura). ¿Cuál es el tubo real que se mete hoy en la entrada `E.T.` de los cierres?
8. **Carpas «reforzada abajo» / «reforzada en cabezas» con cierres:** Hemos visto que ese refuerzo consiste en tubos Ø50 horizontales abajo entre los pies. Cuando una carpa lleva tubos abajo y además lleva cierres laterales/frontales, ¿cambia la altura del cierre o su forma de atarse abajo (mordazas/ollaos)?
9. **Alcance de la primera fase en la web:** Además de 2 aguas y 4 aguas Serie 50, hemos documentado **cuadrada**, **jaima**, **plegable** y **ancho 10 con tenkeder** (de hexagonal no hay planos de lona). ¿Entran solo 2 aguas y 4 aguas Serie 50 en la primera versión, o también cuadrada/jaima?

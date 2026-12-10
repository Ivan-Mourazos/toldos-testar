# Faldones de fachada · validación contra máquina

La geometría procede de los extractos locales de los DXF de taller en milímetros. Las cotas del plano y los datos de RPS proceden de la [auditoría de diciembre](faldones-auditoria-2026-12.md). La lista prevista y la imputación de cada OF se cuentan una vez, aunque incluya varias piezas.

Se seleccionan el cuerpo y los auxiliares por identificador, fuera de la leyenda. El giro o espejo refleja la orientación del DXF de taller. Las cajas se alinean abajo a la izquierda, salvo AR2603365 A, que se ancla a la pared a la derecha para conservar la referencia del tubo. Se emparejan extremos en ambos sentidos en la misma capa, con 1 mm de tolerancia. En las curvas se cotejan centro y radio porque el extracto carece de ángulos. Algunas cajas de máquina son parciales cuando falta un flanco del contorno o se comparte con otra pieza. El recuento excluye los rótulos.

El siguiente comando regenera el informe con los extractos de la auditoría.

```bash
node scripts/estudio-faldones/comparar-dxf.mjs > docs/modelos/faldones-validacion-2026-12.md
```

## Líneas por pieza y capa

| Pedido y pieza | Capa | Líneas web | Líneas reales | Líneas coincidentes | Curvas coincidentes/reales | Clasificación |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| AR2602384 A | ROTULADOR | 13 | 14 | 7 | 2/2 | Bajo y tira históricos. La máquina dispone las rayas de tira y velcro según el plano. |
| AR2602384 A · cristal | DISCO1 | 4 | 3 | 2 | 0/0 | Fuera de ficha · cristal contiguo a B y lado largo compartido. El extracto carece de cierre inferior. |
| AR2602384 B | ROTULADOR | 12 | 12 | 12 | 0/0 | Coincide |
| AR2602384 B · cristal | DISCO1 | 4 | 3 | 2 | 0/0 | Fuera de ficha · cristal contiguo a A y lado largo compartido. El extracto carece de cierre inferior. |
| AR2603365 A | ROTULADOR | 16 | 19 | 9 | 1/1 | La unión alcanza el ancho de oficina. Quedan el escalón delantero específico del CAD y la ventana de otra revisión. |
| AR2603365 A · cristal | DISCO1 | 12 | 2 | 0 | 0/0 | Revisión distinta. La hoja requiere tres paños y la máquina histórica cortó una sola pieza de 137 cm de alto. |
| AR2603365 B1 | ROTULADOR | 14 | 14 | 9 | 0/0 | Marcas de bajo, ventana y puerta según el trazado específico de oficina. |
| AR2603365 B1 · cristal | DISCO1 | 4 | 3 | 1 | 0/0 | Fuera de ficha · lado largo compartido con B2 y cierre inferior ausente en el extracto. |
| AR2603365 B2 | ROTULADOR | 12 | 12 | 6 | 0/0 | Marcas del bajo y posición de la ventana medidas desde referencias de oficina. |
| AR2603365 B2 · cristal | DISCO1 | 4 | 3 | 2 | 0/0 | Fuera de ficha · lado largo compartido con B1 y cierre inferior ausente en el extracto. |
| AR2603626 MFI | DISCO1 | 6 | 6 | 0 | 0/1 | Trazado histórico compartido, sin círculo del enrolle, con solapas y otras bandas extra. |
| AR2603626 MFI | ROTULADOR | 8 | 9 | 0 | 0/0 | Trazado histórico compartido, sin círculo del enrolle, con solapas y otras bandas extra. |
| AR2603626 MFI · cristal | DISCO1 | 4 | 4 | 2 | 0/0 | Fuera de ficha · cristales contiguos con lados largos compartidos. |
| AR2603626 MFI · fleje | DISCO1 | 4 | 4 | 4 | 0/0 | Coincide |
| AR2603626 · piezas auxiliares compartidas | DISCO1 | 0 | 25 | 0 | 0/0 | Fuera de ficha · solapas, bandas y tramos comunes de las dos manos guardados en el mismo DXF. |
| AR2603626 · piezas auxiliares compartidas | ROTULADOR | 0 | 2 | 0 | 0/0 | Fuera de ficha · solapas, bandas y tramos comunes de las dos manos guardados en el mismo DXF. |
| AR2603626 MFD | DISCO1 | 6 | 5 | 0 | 0/1 | Trazado histórico compartido, sin círculo del enrolle, con solapas y otras bandas extra. |
| AR2603626 MFD | ROTULADOR | 8 | 9 | 0 | 0/0 | Trazado histórico compartido, sin círculo del enrolle, con solapas y otras bandas extra. |
| AR2603626 MFD · cristal | DISCO1 | 4 | 4 | 1 | 0/0 | Fuera de ficha · cristales contiguos con lados largos compartidos. |
| AR2603626 MFD · fleje | DISCO1 | 4 | 4 | 3 | 0/0 | Una de las líneas de la segunda banda comparte trazado con la banda de 372 cm. |
| AR2603868 Lateral | DISCO1 | 6 | 5 | 5 | 1/1 | Tira camuflada y rayas omitidas en el patrón de máquina. |
| AR2603868 Lateral | ROTULADOR | 4 | 1 | 0 | 1/1 | Tira camuflada y rayas omitidas en el patrón de máquina. |
| AR2601308 A | ROTULADOR | 14 | 17 | 8 | 2/2 | Escalón de mampara de 11 cm y ventana siguiendo la pendiente. |
| AR2601308 A · cristal | DISCO1 | 4 | 2 | 0 | 0/0 | El DXF conserva cristal de borde alto inclinado. La ficha genera cristal rectangular. |
| AR2601308 B | ROTULADOR | 14 | 14 | 11 | 2/2 | Ventana siguiendo la pendiente y rayas específicas de taller. |
| AR2601308 B · cristal | DISCO1 | 4 | 3 | 0 | 0/0 | El DXF conserva cristal de borde alto inclinado. La ficha genera cristal rectangular. |

## Entidades sin pareja

- **AR2602384 A · ROTULADOR.** Bajo y tira históricos. La máquina dispone las rayas de tira y velcro según el plano.
  - Líneas web sin pareja en máquina · web 7 [40; 143,18 → 2496; 80,28], web 8 [2496; 2079,04 → 230; 3138,37], web 10 [240; 803,17 → 2296; 803,17], web 11 [2296; 803,17 → 2296; 1893,17], web 12 [2296; 1893,17 → 240; 1893,17], web 13 [240; 1893,17 → 240; 803,17].
  - Líneas de máquina sin pareja en la web · 4231 [2470,59; 2090,91 → 230; 3138,33], 4235 [2497,02; 80,26 → 41,02; 143,12], 4237 [2500,09; 200,22 → 44,09; 263,08], 4247 [240; 740,27 → 2296; 740,27], 4248 [2296; 740,27 → 2296; 1830,27], 4249 [2296; 1830,27 → 240; 1830,27], 424A [240; 1830,27 → 240; 740,27].
- **AR2602384 A · cristal · DISCO1.** Fuera de ficha · cristal contiguo a B y lado largo compartido. El extracto carece de cierre inferior.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2096; 0], web 3 [2096; 1130 → 0; 1130].
  - Líneas de máquina sin pareja en la web · 424E [-3010; 1130 → 2096; 1130].
- **AR2602384 B · cristal · DISCO1.** Fuera de ficha · cristal contiguo a A y lado largo compartido. El extracto carece de cierre inferior.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 3010; 0], web 3 [3010; 1130 → 0; 1130].
  - Líneas de máquina sin pareja en la web · 424E [0; 1130 → 5106; 1130].
- **AR2603365 A · ROTULADOR.** La unión alcanza el ancho de oficina. Quedan el escalón delantero específico del CAD y la ventana de otra revisión.
  - Líneas web sin pareja en máquina · web 7 [3710; 3848,61 → 0; 2236,31], web 8 [0; 2236,31 → 0; 0], web 12 [3710; 3717,77 → 90; 2144,58], web 13 [290; 740 → 3620; 740], web 14 [3620; 740 → 3620; 2140], web 15 [3620; 2140 → 290; 2140], web 16 [290; 2140 → 290; 740].
  - Líneas de máquina sin pareja en la web · 303 [90; 2274,84 → 3710; 3848,61], 305 [90; 2274,84 → 90; 2099,42], 306 [0; 2099,42 → 0; 0], 307 [0; 2099,42 → 90; 2099,42], 30A [113,92; 2154,39 → 3710; 3717,76], 310 [3820; 200 → 90; 200], 344 [290,35; 739,94 → 290,35; 2069,94], 345 [290,35; 2069,94 → 3660; 2069,94], 346 [3660; 2069,94 → 3660; 739,94], 347 [3660; 739,94 → 290,35; 739,94].
  - Curvas web sin pareja · CIRCLE (R 40 mm).
- **AR2603365 A · cristal · DISCO1.** Revisión distinta. La hoja requiere tres paños y la máquina histórica cortó una sola pieza de 137 cm de alto.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 1440; 0], web 2 [1440; 0 → 1440; 1400], web 3 [1440; 1400 → 0; 1400], web 4 [0; 1400 → 0; 0], web 5 [1940; 0 → 3380; 0], web 6 [3380; 0 → 3380; 1400], web 7 [3380; 1400 → 1940; 1400], web 8 [1940; 1400 → 1940; 0], web 9 [3880; 0 → 5320; 0], web 10 [5320; 0 → 5320; 610], web 11 [5320; 610 → 3880; 610], web 12 [3880; 610 → 3880; 0].
  - Líneas de máquina sin pareja en la web · 328 [0; 0 → 0; 1370], 329 [3409,65; 1370 → 3409,65; 0].
- **AR2603365 B1 · ROTULADOR.** Marcas de bajo, ventana y puerta según el trazado específico de oficina.
  - Líneas web sin pareja en máquina · web 9 [3240; 75,29 → 3240; 1955,29], web 11 [240; 765,29 → 4040; 765,29], web 12 [4040; 765,29 → 4040; 2055,29], web 13 [4040; 2055,29 → 240; 2055,29], web 14 [240; 2055,29 → 240; 765,29].
  - Líneas de máquina sin pareja en la web · 31B [3239,74; 1955 → 3239,74; 67,72], 348 [240,41; 734,75 → 240,41; 2024,75], 349 [240,41; 2024,75 → 4040,06; 2024,75], 34A [4040,06; 2024,75 → 4040,06; 734,75], 34B [4040,06; 734,75 → 240,41; 734,75].
- **AR2603365 B1 · cristal · DISCO1.** Fuera de ficha · lado largo compartido con B2 y cierre inferior ausente en el extracto.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 3840; 0], web 3 [3840; 1330 → 0; 1330], web 4 [0; 1330 → 0; 0].
  - Líneas de máquina sin pareja en la web · 329 [0; 1370 → 0; 0], 32B [0; 1330 → 6299,3; 1330].
- **AR2603365 B2 · ROTULADOR.** Marcas del bajo y posición de la ventana medidas desde referencias de oficina.
  - Líneas web sin pareja en máquina · web 7 [2815; 46,13 → 2815; 2165,57], web 8 [2855; 2105,57 → 10; 2105,57], web 9 [235; 775,57 → 2655; 775,57], web 10 [2655; 775,57 → 2655; 2065,57], web 11 [2655; 2065,57 → 235; 2065,57], web 12 [235; 2065,57 → 235; 775,57].
  - Líneas de máquina sin pareja en la web · 323 [2815; 2165 → 2815; 45], 325 [10; 2105 → 2879,53; 2105], 34C [2654,59; 744,75 → 2654,59; 2034,75], 34D [2654,59; 2034,75 → 234,94; 2034,75], 34E [234,94; 2034,75 → 234,94; 744,75], 34F [234,94; 744,75 → 2654,59; 744,75].
- **AR2603365 B2 · cristal · DISCO1.** Fuera de ficha · lado largo compartido con B1 y cierre inferior ausente en el extracto.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2460; 0], web 3 [2460; 1330 → 0; 1330].
  - Líneas de máquina sin pareja en la web · 32B [-3839,65; 1330 → 2459,65; 1330].
- **AR2603626 MFI · DISCO1.** Trazado histórico compartido, sin círculo del enrolle, con solapas y otras bandas extra.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2705; 0], web 2 [2705; 0 → 2705; 2692,69], web 3 [2705; 2692,69 → 135; 3972,44], web 4 [135; 3972,44 → 135; 3820], web 5 [35; 3720 → 0; 3720], web 6 [0; 3720 → 0; 0].
  - Líneas de máquina sin pareja en la web · 20CE [2670; 2488,75 → 2705; 2488,75], 20CF [2570; 2741,58 → 2570; 2588,75], 20EF [2705; 2488,75 → 2705; 984,16], 2169 [0; 44,82 → 2704,26; 0], 216A [2704,26; 0 → 2705; 984,16], 216F [0; 43,94 → 0; 1504,72].
  - Curvas de máquina sin equivalente · 20D0 ARC (R 100 mm).
  - Curvas web sin pareja · ARC (R 100 mm).
- **AR2603626 MFI · ROTULADOR.** Trazado histórico compartido, sin círculo del enrolle, con solapas y otras bandas extra.
  - Líneas web sin pareja en máquina · web 7 [65; 80 → 2665; 80], web 8 [2625; 40 → 2625; 2659,92], web 9 [2665; 2567,39 → 135; 3827,22], web 10 [130; 3720 → 130; 40], web 11 [165; 940 → 2565; 940], web 12 [2565; 940 → 2565; 2173], web 13 [2565; 2173 → 165; 2173], web 14 [165; 2173 → 165; 940].
  - Líneas de máquina sin pareja en la web · 20CB [2640; 341,07 → 2460; 341,07], 20CC [2460; 341,07 → 2460; 44,15], 20D4 [40; 319,21 → 2460; 279,09], 20D5 [1250; 299,15 → 1250; 289,15], 20D6 [1260; 289,15 → 1240; 289,15], 20D7 [1250; 269,15 → 1240; 289,15], 20D9 [1250; 269,15 → 1260; 289,15], 20EA [68,19; 1393,27 → 2570; 2597,31], 20EE [2575; 2557,52 → 2575; 41,07].
  - Curvas web sin pareja · CIRCLE (R 40 mm).
- **AR2603626 MFI · cristal · DISCO1.** Fuera de ficha · cristales contiguos con lados largos compartidos.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2440; 0], web 3 [2440; 1273 → 0; 1273].
  - Líneas de máquina sin pareja en la web · 215B [2440; 1272,32 → -2440; 1272,32], 215D [-2440; 0 → 2440; 0].
- **AR2603626 · auxiliares · DISCO1.** Fuera de ficha · solapas, bandas y tramos comunes de las dos manos guardados en el mismo DXF. Coordenadas originales del DXF · 20F9 [959,2; 1843,55 → 6359,2; 1843,55], 2163 [3656,99; 3332,19 → 3656,99; 3192,48], 2164 [3656,99; 3192,48 → 2384,48; 3192,48], 2165 [2384,48; 3192,48 → 2384,48; 3332,19], 2166 [2384,48; 3332,19 → 3656,99; 3332,19], 2170 [4629,25; 3051,57 → 4629,25; 3181,57], 2171 [4629,25; 3181,57 → 3356,92; 3181,57], 2172 [3356,92; 3181,57 → 3356,92; 3051,57], 2173 [3356,92; 3051,57 → 4629,25; 3051,57], 2174 [4938,44; 3191,23 → 4938,44; 3356,41], 2175 [4938,44; 3356,41 → 3666,11; 3356,41], 2176 [3666,11; 3356,41 → 3666,11; 3191,23], 2177 [3666,11; 3191,23 → 4938,44; 3191,23], 2178 [4228,15; 2865,54 → 4228,15; 3030,54], 2179 [4228,15; 3030,54 → 2955,83; 3030,54], 217A [2955,83; 3030,54 → 2955,83; 2865,54], 217B [2955,83; 2865,54 → 4228,15; 2865,54], 217C [6163,13; 3760,24 → 6236,85; 3607,06], 217D [6236,85; 3607,06 → 3654,2; 2364,11], 217E [3654,2; 2364,11 → 3580,48; 2517,29], 217F [3580,48; 2517,29 → 6163,13; 3760,24], 2180 [3513,69; 2381,86 → 3587,53; 2534,98], 2181 [3587,53; 2534,98 → 1014,91; 3775,54], 2182 [1014,91; 3775,54 → 941,07; 3622,41], 2183 [941,07; 3622,41 → 3654,2; 2314,1].
- **AR2603626 · auxiliares · ROTULADOR.** Fuera de ficha · solapas, bandas y tramos comunes de las dos manos guardados en el mismo DXF. Coordenadas originales del DXF · 20FA [3666,11; 3226,41 → 4938,44; 3226,41], 20FC [2955,83; 2995,54 → 4228,15; 2995,54].
- **AR2603626 MFD · DISCO1.** Trazado histórico compartido, sin círculo del enrolle, con solapas y otras bandas extra.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2695; 0], web 2 [2695; 0 → 2695; 3610], web 3 [2695; 3610 → 2660; 3610], web 4 [2560; 3710 → 2560; 3862,95], web 5 [2560; 3862,95 → 0; 2642,94], web 6 [0; 2642,94 → 0; 0].
  - Líneas de máquina sin pareja en la web · 20E0 [0; 2392,43 → 35; 2392,43], 20E2 [135; 2645,24 → 135; 2492,43], 216D [0; 2392,43 → 0; 15,12], 216E [0; 15,12 → 2695; 0], 216F [2695; 0 → 2695; 1460,79].
  - Curvas de máquina sin equivalente · 20E1 ARC (R 100 mm).
  - Curvas web sin pareja · ARC (R 100 mm).
- **AR2603626 MFD · ROTULADOR.** Trazado histórico compartido, sin círculo del enrolle, con solapas y otras bandas extra.
  - Líneas web sin pareja en máquina · web 7 [40; 80 → 2630; 80], web 8 [2565; 40 → 2565; 3610], web 9 [2560; 3718,95 → 40; 2518], web 10 [80; 2609,06 → 80; 40], web 11 [140; 940 → 2530; 940], web 12 [2530; 940 → 2530; 2173], web 13 [2530; 2173 → 140; 2173], web 14 [140; 2173 → 140; 940].
  - Líneas de máquina sin pareja en la web · 20DA [215; 50,94 → 215; 250,94], 20DB [215; 250,94 → 65; 250,94], 20E3 [235,08; 288,8 → 2655; 275,17], 20E4 [1335,13; 275,23 → 1335,13; 265,23], 20E5 [1345,13; 265,23 → 1325,13; 265,23], 20E6 [1335,13; 245,23 → 1325,13; 265,23], 20E8 [1335,13; 245,23 → 1345,13; 265,23], 20EB [2626,77; 1299,35 → 135; 2500,92], 20F1 [130; 2461,2 → 130; 54,75].
  - Curvas web sin pareja · CIRCLE (R 40 mm).
- **AR2603626 MFD · cristal · DISCO1.** Fuera de ficha · cristales contiguos con lados largos compartidos.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2430; 0], web 2 [2430; 0 → 2430; 1273], web 3 [2430; 1273 → 0; 1273].
  - Líneas de máquina sin pareja en la web · 215B [4880; 1272,32 → 0; 1272,32], 215D [0; 0 → 4880; 0], 2160 [2440; 1272,32 → 2440; 0].
- **AR2603626 MFD · fleje · DISCO1.** Una de las líneas de la segunda banda comparte trazado con la banda de 372 cm.
  - Líneas web sin pareja en máquina · web 3 [3610; 190 → 0; 190].
  - Líneas de máquina sin pareja en la web · 2187 [3665; 190 → -55; 190].
- **AR2603868 Lateral · DISCO1.** Tira camuflada y rayas omitidas en el patrón de máquina.
  - Líneas web sin pareja en máquina · web 2 [2490; 131,14 → 2490; 3003,83].
- **AR2603868 Lateral · ROTULADOR.** Tira camuflada y rayas omitidas en el patrón de máquina.
  - Líneas web sin pareja en máquina · web 7 [45; 92,49 → 2445; 218,89], web 8 [2400; 171,46 → 2400; 3003,83], web 9 [2285; 3111,37 → 45; 2004,94], web 10 [90; 2099,66 → 90; 49,8].
  - Líneas de máquina sin pareja en la web · 422F [73,79; 2018,99 → 2285; 3111,22].
- **AR2601308 A · ROTULADOR.** Escalón de mampara de 11 cm y ventana siguiendo la pendiente.
  - Líneas web sin pareja en máquina · web 2 [1350; 0 → 1350; 1380], web 3 [1350; 1380 → 1220; 1380], web 8 [1270; 60 → 1270; 1380], web 10 [80; 1192,9 → 80; 60], web 13 [1000; 1312 → 240; 1312], web 14 [240; 1312 → 240; 260].
  - Líneas de máquina sin pareja en la web · 3F04 [1350; 600 → 1350; 0], 3F05 [1270; 600 → 1270; 100], 3F06 [1240; 1380 → 1240; 600], 3F07 [1160; 1380 → 1160; 600], 3F08 [1200; 600 → 1350; 600], 3F09 [1240; 1380 → 1220; 1380], 3F10 [80; 100 → 80; 1178,46], 3F12 [240; 1037,9 → 1000; 1311,54], 3F15 [240; 260 → 240; 1037,9].
- **AR2601308 A · cristal · DISCO1.** El DXF conserva cristal de borde alto inclinado. La ficha genera cristal rectangular.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 800; 0], web 2 [800; 0 → 800; 1092], web 3 [800; 1092 → 0; 1092], web 4 [0; 1092 → 0; 0].
  - Líneas de máquina sin pareja en la web · 3F16 [800; 811,96 → 0; 1099,99], 3F17 [0; 1099,99 → 0; 0].
- **AR2601308 B · ROTULADOR.** Ventana siguiendo la pendiente y rayas específicas de taller.
  - Líneas web sin pareja en máquina · web 8 [1260; 60 → 1260; 1232,55], web 12 [1100; 260 → 1100; 1417], web 13 [1100; 1417 → 240; 1417].
  - Líneas de máquina sin pareja en la web · 3EF0 [1260; 100 → 1260; 1216,94], 3EF8 [1100; 260 → 1100; 1080,43], 3EF9 [1100; 1080,43 → 240; 1416,89].
- **AR2601308 B · cristal · DISCO1.** El DXF conserva cristal de borde alto inclinado. La ficha genera cristal rectangular.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 900; 0], web 2 [900; 0 → 900; 1197], web 3 [900; 1197 → 0; 1197], web 4 [0; 1197 → 0; 0].
  - Líneas de máquina sin pareja en la web · 3EFA [900; 1206,19 → 900; 0], 3EFB [0; 854,08 → 900; 1206,19], 3EFC [0; 0 → 0; 855,44].

## Cajas de corte (cm)

| Pedido y pieza | Web antes | Web después | Plano de oficina | Diferencia web − plano | Caja leída en máquina |
| --- | ---: | ---: | ---: | ---: | ---: |
| AR2602384 A | 250,6 × 321,15 | 250,6 × 327,08 | 250,6 × 327,1 | 0 × -0,02 | 250,6 × 327,08 |
| AR2602384 B | 342 × 214 | 342 × 214 | 342 × 214 | 0 × 0 | 342 × 214 |
| AR2603365 A | 380 × 386,08 | 392 × 384,86 | 392 × 384,9 | 0 × -0,04 | 392 × 384,86 |
| AR2603365 B1 | 425 × 221,53 | 427,5 × 221,53 | 427,5 × 221,5 | 0 × 0,03 | 427,5 × 221,5 |
| AR2603365 B2 | 284 × 222,51 | 289,5 × 222,56 | 289,5 × 222,5 | 0 × 0,06 | 289,5 × 222,5 |
| AR2603626 MFI | 270,5 × 399,44 | 270,5 × 397,24 | — | — | 270,5 × 274,16 |
| AR2603626 MFD | 269,5 × 388,25 | 269,5 × 386,3 | — | — | 269,5 × 264,52 |
| AR2603868 Lateral | 249 × 312,92 | 249 × 325,64 | 249 × 325,6 | 0 × 0,04 | 249 × 325,62 |
| AR2601308 A | 135 × 158,42 | 135 × 163,11 | 135 × 163,1 | 0 × 0,01 | 135 × 163,11 |
| AR2601308 B | 134 × 165,4 | 134 × 170 | 134 × 170 | 0 × 0 | 134 × 170 |

## Reserva por OF (ML)

| Pedido y piezas | OF | Tela web | Tela prevista RPS | Diferencia | Tela imputada, incluidos restos | Cristal web / imputado |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| AR2602384 A | 0228556 | 10 | 10 | 0 | 8,5 | 2,5 / 2,1 |
| AR2602384 B | 0228555 | 6,5 | 6,8 | -0,3 | 8,5 | 3,5 / 2,1 |
| AR2603365 A | 0230264 | 15,5 | 16 | -0,5 | 15,76 | 4,5 / 3,4 |
| AR2603365 B1 / B2 | 0230263 | 16 | 14 | 2 | 16,1 | 6,5 / 6,3 |
| AR2603626 MFI / MFD | 0230701 | 8 | — | — | 5,6 | 5 / 5 |
| AR2603868 Lateral | 0231076 | 3,5 | — | — | 3,5 | 0 / — |
| AR2601308 A / B | 0226602 | 0 (falta A, B) | 7,5 | — | 5,4 | 0 / 1,7 |

## Fichas y procedencia

- **AR2602384 A.** Hoja p. 2, separación 12, pared 245,6 y altura de faldón 309 atrás. Altura de carga 207,5 y desfase de bajo 6,29 del plano -10 y de E9D8/E9EB en DWG.
- **AR2602384 B.** La mano de los remates se toma del DXF de máquina (BN1 izquierda, BN4 derecha), como en el caso de control. La auditoría lee los lados al revés en la otra cara.
- **AR2603365 A.** Hoja p. 2, separación 8, desde pared 377, saliente 4, alturas 373 y 214. En CAD la E.T. arranca a 65 del bajo terminado, con referencia de pared desplazada 4. Ventana 140 solicitada, 138 en PDF y 133 en CAD/DXF. La unión delantera suma 8 cm de prolongación y BN1 con velcro suave revés según CAD y DXF.
- **AR2603365 B1.** Ancho y alturas de la hoja. BN4,5 en el bajo por el +10,5 de la auditoría. Puerta de 90 con 10 al borde derecho según plano, alto estimado en máquina.
- **AR2603365 B2.** Ancho y alturas de la hoja. Los dos velcros son BN1 según la auditoría. La prolongación observada no se introduce como una bastilla. El alto de ventana se lee en las marcas del DXF. La junta añade 2,5 y se usa BN4 en el extremo exterior según el CAD y el DXF, cuya raya está a 8.
- **AR2603626 MFI.** Hoja y auditoría. Ventana 123,3 deducida de los 1.273 mm de cristal de máquina y 4 cm de solape de ficha. Se asigna el cuerpo por su ancho de corte y el rótulo común REVÉS. La comparación conserva la orientación de máquina. La separación viene en blanco. La oficina sitúa el círculo sobre la referencia de pared y el recorte de máquina de 13,5 confirma separación 0 con E.T. de 6,5.
- **AR2603626 MFD.** Hoja y auditoría. Ventana 123,3 deducida de los 1.273 mm de cristal de máquina y 4 cm de solape de ficha. Se asigna el cuerpo por su ancho de corte y el rótulo común REVÉS. La comparación conserva la orientación de máquina. La separación viene en blanco. La oficina sitúa el círculo sobre la referencia de pared y el recorte de máquina de 13,5 confirma separación 0 con E.T. de 6,5.
- **AR2603868 Lateral.** Hoja p. 1, separación 9, pared 240, 300 del faldón y 312/212 desde suelo. Bajo y altura delantera local 200 según plano -10. El bajo del CAD sube 12,64 hacia pared. Se conserva el revés de máquina. El aumento de 4,5 del bajo corresponde al par E89F/E8A1 en DWG.
- **AR2601308 A.** Hoja p. 3, separación 12. La hoja mide hasta la mampara y el plano sitúa el bajo de referencia 4 cm más abajo. Delante se toma el punto CAD de carga, 3 cm por debajo de la referencia alta.
- **AR2601308 B.** Hoja p. 2, separación 12. La hoja mide hasta la mampara y el plano sitúa el bajo de referencia 4 cm más abajo. Delante se toma el punto CAD de carga, 3 cm por debajo de la referencia alta.

El N14 `OLLAOLPN14` se verifica con la imputación de AR2602384 A. El extracto por SELECT contiene referencias distintas para el velcro por color y fijación. La ficha de faldones recoge tipo, ancho y cara. La referencia de velcro queda pendiente de elegir el color y el sistema de fijación.

La ficha escaneada de AR2603365 A produce un cristal de 337 × 144 cm. La web saca tres tramos verticales con empate de 2 cm y reserva 4,5 ML. El alto visible de 133 del CAD posterior deja 137 cm con el solape y esa revisión sí cabe entera.

La ventana inclinada de AR2601308 es un fallo de la web frente al diseño. El generador de geometría devuelve un hueco rectangular y, por su comprobación de altura, la ficha rechaza las dos piezas con las alturas observadas. Las líneas de esas dos piezas son un contraste en memoria de la geometría, sin afirmar que la web autorice sus archivos o su reserva.

En AR2603365 A el remate de pared se divide en E.T. con fleje y BN4 inferior. La unión delantera añade los 8 cm del CAD y conserva la referencia de la ventana. La pendiente se prolonga hasta el nuevo corte y el CAD tiene un escalón en esa esquina. El plano de AR2603626 ofrece una caja para el trazado compartido. Las cajas de máquina en esta tabla son parciales por mano.

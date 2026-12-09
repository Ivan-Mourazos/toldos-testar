# Faldones de fachada · validación contra máquina

La geometría procede de los extractos locales de los DXF de taller en milímetros. Las cotas del plano y los datos de RPS proceden de la [auditoría de diciembre](faldones-auditoria-2026-12.md). La lista prevista y la imputación de cada OF se cuentan una vez, aunque incluya varias piezas.

Se selecciona el cuerpo y el cristal por identificador de entidad, fuera de la leyenda. El giro indicado corrige la orientación de máquina antes de alinear las cajas por su esquina inferior izquierda. Se emparejan extremos en ambos sentidos con tolerancia de 1 mm y dentro de la misma capa. Los tramos comunes se identifican en ambas piezas. El extracto conserva centros y radios de curvas y carece de ángulos. La caja de máquina usa los puntos disponibles de las entidades del contorno, por lo que algunas cajas abiertas son parciales. Los rótulos quedan fuera del recuento de líneas.

El siguiente comando regenera el informe con los extractos de la auditoría.

```bash
node scripts/estudio-faldones/comparar-dxf.mjs > docs/modelos/faldones-validacion-2026-12.md
```

## Líneas por pieza y capa

| Pedido y pieza | Capa | Web | Reales | Coinciden | Curvas reales | Clasificación |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| AR2602384 A | ROTULADOR | 11 | 14 | 4 | 2 | Fuera de ficha · recorte de tubo, círculo y prolongación junto al bajo; el corte histórico está girado. |
| AR2602384 A · cristal | DISCO1 | 4 | 3 | 2 | 0 | Fuera de ficha · cristal contiguo a B y lado largo compartido. El extracto carece de cierre inferior. |
| AR2602384 B | ROTULADOR | 12 | 12 | 12 | 0 | Coincide |
| AR2602384 B · cristal | DISCO1 | 4 | 3 | 2 | 0 | Fuera de ficha · cristal contiguo a A y lado largo compartido. El extracto carece de cierre inferior. |
| AR2603365 A | ROTULADOR | 11 | 19 | 0 | 1 | Fuera de ficha · encuentro con tubo, fleje con cambio de remate y tira. Discrepancia de revisión en la altura de ventana. |
| AR2603365 A · cristal | DISCO1 | 4 | 2 | 0 | 0 | Fuera de ficha · bordes largos unidos al trazado de los otros cristales. |
| AR2603365 B1 | ROTULADOR | 14 | 14 | 0 | 0 | Fuera de ficha · prolongación junto a la unión. Discrepancias de trazado y de referencia en las rayas del bajo y la puerta. |
| AR2603365 B1 · cristal | DISCO1 | 4 | 3 | 1 | 0 | Fuera de ficha · lado largo compartido con B2 y cierre inferior ausente en el extracto. |
| AR2603365 B2 | ROTULADOR | 11 | 12 | 0 | 0 | Fuera de ficha · prolongación de la unión B1/B2. Discrepancia entre la raya de extremo y el remate BN1 documentado. |
| AR2603365 B2 · cristal | DISCO1 | 4 | 3 | 2 | 0 | Fuera de ficha · lado largo compartido con B1 y cierre inferior ausente en el extracto. |
| AR2603626 MFI | DISCO1 | 4 | 6 | 0 | 1 | Fuera de ficha · recorte de tubo, bandas y contorno compartido. Orientación de máquina por el revés. |
| AR2603626 MFI | ROTULADOR | 8 | 9 | 0 | 0 | Fuera de ficha · recorte de tubo, bandas y contorno compartido. Orientación de máquina por el revés. |
| AR2603626 MFI · cristal | DISCO1 | 4 | 4 | 2 | 0 | Fuera de ficha · cristales contiguos con lados largos compartidos. |
| AR2603626 · piezas auxiliares compartidas | DISCO1 | 0 | 32 | 0 | 0 | Fuera de ficha · solapas, bandas y tramos comunes de las dos manos guardados en el mismo DXF. |
| AR2603626 · piezas auxiliares compartidas | ROTULADOR | 0 | 2 | 0 | 0 | Fuera de ficha · solapas, bandas y tramos comunes de las dos manos guardados en el mismo DXF. |
| AR2603626 MFD | DISCO1 | 4 | 5 | 0 | 1 | Fuera de ficha · cuerpo con contorno recortado y bandas, con tramo común con el otro lateral. Orientación de máquina por el revés. |
| AR2603626 MFD | ROTULADOR | 8 | 9 | 0 | 0 | Fuera de ficha · cuerpo con contorno recortado y bandas, con tramo común con el otro lateral. Orientación de máquina por el revés. |
| AR2603626 MFD · cristal | DISCO1 | 4 | 4 | 1 | 0 | Fuera de ficha · cristales contiguos con lados largos compartidos. |
| AR2603868 Lateral | DISCO1 | 4 | 5 | 0 | 1 | Fuera de ficha · recorte de tubo y tira camuflada. El contorno de máquina no es el trapecio sin recortes. |
| AR2603868 Lateral | ROTULADOR | 4 | 1 | 0 | 1 | Fuera de ficha · recorte de tubo y tira camuflada. El contorno de máquina no es el trapecio sin recortes. |
| AR2601308 A | ROTULADOR | 12 | 17 | 4 | 2 | Fuera de ficha · escalón y recorte de tubo. Fallo de la web en el borde alto de la ventana, que debe seguir la pendiente. |
| AR2601308 A · cristal | DISCO1 | 4 | 2 | 0 | 0 | Fallo de la web · cristal rectangular donde el diseño pide seguir la pendiente. El extracto conserva un trazado inclinado abierto. |
| AR2601308 B | ROTULADOR | 12 | 14 | 4 | 2 | Fuera de ficha · recorte de tubo. Fallo de la web en el borde alto de la ventana, que debe seguir la pendiente. |
| AR2601308 B · cristal | DISCO1 | 4 | 3 | 0 | 0 | Fallo de la web · cristal rectangular donde el diseño pide seguir la pendiente. El extracto conserva un trazado inclinado abierto. |

## Entidades sin pareja

- **AR2602384 A · ROTULADOR.** Fuera de ficha · recorte de tubo, círculo y prolongación junto al bajo; el corte histórico está girado.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2506; 0], web 2 [2506; 0 → 2506; 2175,79], web 3 [2506; 2175,79 → 0; 3211,45], web 4 [0; 3211,45 → 0; 0], web 5 [40; 80 → 2496; 80], web 6 [2496; 2050,08 → 40; 3065,08], web 7 [80; 3113,47 → 80; 40].
  - Líneas de máquina sin pareja en la web · 4230 [2506; 2206,83 → 230; 3270,8], 4231 [2470,59; 2090,91 → 230; 3138,33], 4232 [80; 3023,13 → 80; 103,13], 4233 [0; 3023,13 → 0; 64,14], 4234 [2506; 0 → 0; 64,14], 4235 [2497,02; 80,26 → 41,02; 143,12], 4236 [2506; 2206,83 → 2506; 0], 4237 [2500,09; 200,22 → 44,09; 263,08], 4238 [130; 3023,13 → 0; 3023,13], 4239 [230; 3270,8 → 230; 3123,13].
  - Curvas de máquina sin equivalente · 422F CIRCLE (R 40 mm), 423A ARC (R 100 mm).
- **AR2602384 A · cristal · DISCO1.** Fuera de ficha · cristal contiguo a B y lado largo compartido. El extracto carece de cierre inferior.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2096; 0], web 3 [2096; 1130 → 0; 1130].
  - Líneas de máquina sin pareja en la web · 424E [-3010; 1130 → 2096; 1130].
- **AR2602384 B · cristal · DISCO1.** Fuera de ficha · cristal contiguo a A y lado largo compartido. El extracto carece de cierre inferior.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 3010; 0], web 3 [3010; 1130 → 0; 1130].
  - Líneas de máquina sin pareja en la web · 424E [0; 1130 → 5106; 1130].
- **AR2603365 A · ROTULADOR.** Fuera de ficha · encuentro con tubo, fleje con cambio de remate y tira. Discrepancia de revisión en la altura de ventana.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 3800; 0], web 2 [3800; 0 → 3800; 3860,8], web 3 [3800; 3860,8 → 0; 2240,96], web 4 [0; 2240,96 → 0; 0], web 5 [10; 80 → 3740; 80], web 6 [3680; 40 → 3680; 3744,42], web 7 [3740; 3704,78 → 10; 2114,78], web 8 [210; 740 → 3540; 740], web 9 [3540; 740 → 3540; 2140], web 10 [3540; 2140 → 210; 2140], web 11 [210; 2140 → 210; 740].
  - Líneas de máquina sin pareja en la web · 300 [110; 3600 → 0; 3600], 301 [210; 3700 → 210; 3848,61], 303 [3830; 2274,84 → 210; 3848,61], 304 [0; 3600 → 0; 690], 305 [3830; 2274,84 → 3830; 2099,42], 306 [3920; 2099,42 → 3920; 0], 307 [3920; 2099,42 → 3830; 2099,42], 309 [120; 3600 → 120; 690], 30A [3806,08; 2154,39 → 210; 3717,76], 30B [60; 0 → 60; 690], 30C [140; 40 → 140; 690], 30D [60; 690 → 0; 690], 30E [60; 0 → 3920; 0], 30F [100; 80 → 3830; 80], 310 [100; 200 → 3830; 200], 344 [3629,65; 739,94 → 3629,65; 2069,94], 345 [3629,65; 2069,94 → 260; 2069,94], 346 [260; 2069,94 → 260; 739,94], 347 [260; 739,94 → 3629,65; 739,94].
  - Curvas de máquina sin equivalente · 302 ARC (R 100 mm).
- **AR2603365 A · cristal · DISCO1.** Fuera de ficha · bordes largos unidos al trazado de los otros cristales.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 3370; 0], web 2 [3370; 0 → 3370; 1440], web 3 [3370; 1440 → 0; 1440], web 4 [0; 1440 → 0; 0].
  - Líneas de máquina sin pareja en la web · 328 [0; 0 → 0; 1370], 329 [3409,65; 1370 → 3409,65; 0].
- **AR2603365 B1 · ROTULADOR.** Fuera de ficha · prolongación junto a la unión. Discrepancias de trazado y de referencia en las rayas del bajo y la puerta.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 4250; 30,36], web 2 [4250; 30,36 → 4250; 2215,29], web 3 [4250; 2215,29 → 0; 2215,29], web 4 [0; 2215,29 → 0; 0], web 5 [40; 90,29 → 4240; 120,29], web 6 [40; 205,29 → 4240; 235,29], web 7 [4240; 2095,29 → 40; 2095,29], web 8 [80; 2155,29 → 80; 45,57], web 9 [3240; 75,29 → 3240; 1955,29], web 10 [4140; 75,29 → 4140; 1955,29], web 11 [240; 765,29 → 4040; 765,29], web 12 [4040; 765,29 → 4040; 2055,29], web 13 [4040; 2055,29 → 240; 2055,29], web 14 [240; 2055,29 → 240; 765,29].
  - Líneas de máquina sin pareja en la web · 311 [4275; 2215 → 0; 2215], 312 [4235; 2095 → 10; 2095], 313 [0; 2215 → 0; 30], 314 [4275; 2215 → 4275; 0], 315 [0; 30 → 4275; 0], 316 [10; 120 → 4235; 90], 317 [10; 235 → 4235; 205], 318 [4195; 2155 → 4195; 45], 31A [135,26; 1955 → 135,26; 75], 31B [1035,26; 1955 → 1035,26; 67,72], 348 [4034,59; 734,75 → 4034,59; 2024,75], 349 [4034,59; 2024,75 → 234,94; 2024,75], 34A [234,94; 2024,75 → 234,94; 734,75], 34B [234,94; 734,75 → 4034,59; 734,75].
- **AR2603365 B1 · cristal · DISCO1.** Fuera de ficha · lado largo compartido con B2 y cierre inferior ausente en el extracto.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 3840; 0], web 3 [3840; 1330 → 0; 1330], web 4 [0; 1330 → 0; 0].
  - Líneas de máquina sin pareja en la web · 329 [0; 1370 → 0; 0], 32B [0; 1330 → 6299,3; 1330].
- **AR2603365 B2 · ROTULADOR.** Fuera de ficha · prolongación de la unión B1/B2. Discrepancia entre la raya de extremo y el remate BN1 documentado.
  - Líneas web sin pareja en máquina · web 1 [0; 40,28 → 2840; 0], web 2 [2840; 0 → 2840; 2225,15], web 3 [2840; 2225,15 → 0; 2225,15], web 4 [0; 2225,15 → 0; 40,28], web 5 [10; 130,15 → 2830; 90,15], web 6 [10; 245,16 → 2830; 205,16], web 7 [2830; 2105,15 → 10; 2105,15], web 8 [210; 775,15 → 2630; 775,15], web 9 [2630; 775,15 → 2630; 2065,15], web 10 [2630; 2065,15 → 210; 2065,15], web 11 [210; 2065,15 → 210; 775,15].
  - Líneas de máquina sin pareja en la web · 31C [0; 2225 → 2895; 2225], 31E [2895; 2225 → 2895; 40], 31F [0; 2225 → 0; 0], 320 [2895; 40 → 0; 0], 321 [2885; 130 → 40; 90], 322 [2885; 245 → 40; 205], 323 [80; 2165 → 80; 45], 325 [2885; 2105 → 15,47; 2105], 34C [240,41; 744,75 → 240,41; 2034,75], 34D [240,41; 2034,75 → 2660,06; 2034,75], 34E [2660,06; 2034,75 → 2660,06; 744,75], 34F [2660,06; 744,75 → 240,41; 744,75].
- **AR2603365 B2 · cristal · DISCO1.** Fuera de ficha · lado largo compartido con B1 y cierre inferior ausente en el extracto.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2460; 0], web 3 [2460; 1330 → 0; 1330].
  - Líneas de máquina sin pareja en la web · 32B [-3839,65; 1330 → 2459,65; 1330].
- **AR2603626 MFI · DISCO1.** Fuera de ficha · recorte de tubo, bandas y contorno compartido. Orientación de máquina por el revés.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2705; 0], web 2 [2705; 0 → 2705; 2662,76], web 3 [2705; 2662,76 → 0; 3994,45], web 4 [0; 3994,45 → 0; 0].
  - Líneas de máquina sin pareja en la web · 20CE [2670; 2488,75 → 2705; 2488,75], 20CF [2570; 2741,58 → 2570; 2588,75], 20EF [2705; 2488,75 → 2705; 984,16], 2169 [0; 44,82 → 2704,26; 0], 216A [2704,26; 0 → 2705; 984,16], 216F [0; 43,94 → 0; 1504,72].
  - Curvas de máquina sin equivalente · 20D0 ARC (R 100 mm).
- **AR2603626 MFI · ROTULADOR.** Fuera de ficha · recorte de tubo, bandas y contorno compartido. Orientación de máquina por el revés.
  - Líneas web sin pareja en máquina · web 5 [65; 80 → 2665; 80], web 6 [2625; 40 → 2625; 2629,69], web 7 [2665; 2537,55 → 65; 3817,55], web 8 [130; 3858 → 130; 40], web 9 [165; 940 → 2565; 940], web 10 [2565; 940 → 2565; 2173], web 11 [2565; 2173 → 165; 2173], web 12 [165; 2173 → 165; 940].
  - Líneas de máquina sin pareja en la web · 20CB [2640; 341,07 → 2460; 341,07], 20CC [2460; 341,07 → 2460; 44,15], 20D4 [40; 319,21 → 2460; 279,09], 20D5 [1250; 299,15 → 1250; 289,15], 20D6 [1260; 289,15 → 1240; 289,15], 20D7 [1250; 269,15 → 1240; 289,15], 20D9 [1250; 269,15 → 1260; 289,15], 20EA [68,19; 1393,27 → 2570; 2597,31], 20EE [2575; 2557,52 → 2575; 41,07].
- **AR2603626 MFI · cristal · DISCO1.** Fuera de ficha · cristales contiguos con lados largos compartidos.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2440; 0], web 3 [2440; 1273 → 0; 1273].
  - Líneas de máquina sin pareja en la web · 215B [2440; 1272,32 → -2440; 1272,32], 215D [-2440; 0 → 2440; 0].
- **AR2603626 · auxiliares · DISCO1.** Fuera de ficha · solapas, bandas y tramos comunes de las dos manos guardados en el mismo DXF. Coordenadas originales del DXF · 20F9 [959,2; 1843,55 → 6359,2; 1843,55], 2163 [3656,99; 3332,19 → 3656,99; 3192,48], 2164 [3656,99; 3192,48 → 2384,48; 3192,48], 2165 [2384,48; 3192,48 → 2384,48; 3332,19], 2166 [2384,48; 3332,19 → 3656,99; 3332,19], 2170 [4629,25; 3051,57 → 4629,25; 3181,57], 2171 [4629,25; 3181,57 → 3356,92; 3181,57], 2172 [3356,92; 3181,57 → 3356,92; 3051,57], 2173 [3356,92; 3051,57 → 4629,25; 3051,57], 2174 [4938,44; 3191,23 → 4938,44; 3356,41], 2175 [4938,44; 3356,41 → 3666,11; 3356,41], 2176 [3666,11; 3356,41 → 3666,11; 3191,23], 2177 [3666,11; 3191,23 → 4938,44; 3191,23], 2178 [4228,15; 2865,54 → 4228,15; 3030,54], 2179 [4228,15; 3030,54 → 2955,83; 3030,54], 217A [2955,83; 3030,54 → 2955,83; 2865,54], 217B [2955,83; 2865,54 → 4228,15; 2865,54], 217C [6163,13; 3760,24 → 6236,85; 3607,06], 217D [6236,85; 3607,06 → 3654,2; 2364,11], 217E [3654,2; 2364,11 → 3580,48; 2517,29], 217F [3580,48; 2517,29 → 6163,13; 3760,24], 2180 [3513,69; 2381,86 → 3587,53; 2534,98], 2181 [3587,53; 2534,98 → 1014,91; 3775,54], 2182 [1014,91; 3775,54 → 941,07; 3622,41], 2183 [941,07; 3622,41 → 3654,2; 2314,1], 2184 [1720,32; 3607,45 → 1720,32; 3797,45], 2185 [1720,32; 3797,45 → 5440,32; 3797,45], 2186 [5440,32; 3797,45 → 5440,32; 3607,45], 2187 [5440,32; 3607,45 → 1720,32; 3607,45], 2188 [1775,32; 3607,45 → 1775,32; 3417,45], 2189 [1775,32; 3417,45 → 5385,32; 3417,45], 218A [5385,32; 3417,45 → 5385,32; 3607,45].
- **AR2603626 · auxiliares · ROTULADOR.** Fuera de ficha · solapas, bandas y tramos comunes de las dos manos guardados en el mismo DXF. Coordenadas originales del DXF · 20FA [3666,11; 3226,41 → 4938,44; 3226,41], 20FC [2955,83; 2995,54 → 4228,15; 2995,54].
- **AR2603626 MFD · DISCO1.** Fuera de ficha · cuerpo con contorno recortado y bandas, con tramo común con el otro lateral. Orientación de máquina por el revés.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2695; 0], web 2 [2695; 0 → 2695; 3882,47], web 3 [2695; 3882,47 → 0; 2613,01], web 4 [0; 2613,01 → 0; 0].
  - Líneas de máquina sin pareja en la web · 20E0 [0; 2392,43 → 35; 2392,43], 20E2 [135; 2645,24 → 135; 2492,43], 216D [0; 2392,43 → 0; 15,12], 216E [0; 15,12 → 2695; 0], 216F [2695; 0 → 2695; 1460,79].
  - Curvas de máquina sin equivalente · 20E1 ARC (R 100 mm).
- **AR2603626 MFD · ROTULADOR.** Fuera de ficha · cuerpo con contorno recortado y bandas, con tramo común con el otro lateral. Orientación de máquina por el revés.
  - Líneas web sin pareja en máquina · web 5 [40; 80 → 2630; 80], web 6 [2565; 40 → 2565; 3749,38], web 7 [2630; 3708,15 → 40; 2488,15], web 8 [80; 2578,84 → 80; 40], web 9 [140; 940 → 2530; 940], web 10 [2530; 940 → 2530; 2173], web 11 [2530; 2173 → 140; 2173], web 12 [140; 2173 → 140; 940].
  - Líneas de máquina sin pareja en la web · 20DA [215; 50,94 → 215; 250,94], 20DB [215; 250,94 → 65; 250,94], 20E3 [235,08; 288,8 → 2655; 275,17], 20E4 [1335,13; 275,23 → 1335,13; 265,23], 20E5 [1345,13; 265,23 → 1325,13; 265,23], 20E6 [1335,13; 245,23 → 1325,13; 265,23], 20E8 [1335,13; 245,23 → 1345,13; 265,23], 20EB [2626,77; 1299,35 → 135; 2500,92], 20F1 [130; 2461,2 → 130; 54,75].
- **AR2603626 MFD · cristal · DISCO1.** Fuera de ficha · cristales contiguos con lados largos compartidos.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2430; 0], web 2 [2430; 0 → 2430; 1273], web 3 [2430; 1273 → 0; 1273].
  - Líneas de máquina sin pareja en la web · 215B [4880; 1272,32 → 0; 1272,32], 215D [0; 0 → 4880; 0], 2160 [2440; 1272,32 → 2440; 0].
- **AR2603868 Lateral · DISCO1.** Fuera de ficha · recorte de tubo y tira camuflada. El contorno de máquina no es el trapecio sin recortes.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 2490; 0], web 2 [2490; 0 → 2490; 3129,17], web 3 [2490; 3129,17 → 0; 2091,67], web 4 [0; 2091,67 → 0; 0].
  - Líneas de máquina sin pareja en la web · 422E [2490; 1128,68 → 205; 0], 4230 [2490; 1128,68 → 2490; 3256,21], 4231 [2490; 3256,21 → 0; 3125,06], 4232 [105; 252,53 → 0; 252,53], 4233 [205; 0 → 205; 152,53].
  - Curvas de máquina sin equivalente · 4234 ARC (R 100 mm).
- **AR2603868 Lateral · ROTULADOR.** Fuera de ficha · recorte de tubo y tira camuflada. El contorno de máquina no es el trapecio sin recortes.
  - Líneas web sin pareja en máquina · web 5 [45; 80 → 2445; 80], web 6 [2400; 40 → 2400; 3021,25], web 7 [2445; 2969,58 → 45; 1969,58], web 8 [90; 2058,75 → 90; 40].
  - Líneas de máquina sin pareja en la web · 422F [2416,21; 1237,22 → 205; 144,99].
  - Curvas de máquina sin equivalente · 422D CIRCLE (R 40 mm).
- **AR2601308 A · ROTULADOR.** Fuera de ficha · escalón y recorte de tubo. Fallo de la web en el borde alto de la ventana, que debe seguir la pendiente.
  - Líneas web sin pareja en máquina · web 2 [1350; 0 → 1350; 1584,24], web 3 [1350; 1584,24 → 0; 1188,8], web 4 [0; 1188,8 → 0; 0], web 6 [1270; 60 → 1270; 1498,28], web 7 [1310; 1447,48 → 40; 1075,48], web 8 [80; 1149,72 → 80; 60], web 11 [1000; 1312 → 240; 1312], web 12 [240; 1312 → 240; 260].
  - Líneas de máquina sin pareja en la web · 3F04 [1350; 600 → 1350; 0], 3F05 [1270; 600 → 1270; 100], 3F06 [1240; 1380 → 1240; 600], 3F07 [1160; 1380 → 1160; 600], 3F08 [1200; 600 → 1350; 600], 3F09 [1240; 1380 → 1220; 1380], 3F0A [1120; 1631,08 → 1120; 1480], 3F0C [0; 1227,83 → 1120; 1631,08], 3F0D [40; 1114,69 → 1120; 1503,54], 3F10 [80; 100 → 80; 1178,46], 3F11 [0; 0 → 0; 1227,83], 3F12 [240; 1037,9 → 1000; 1311,54], 3F15 [240; 260 → 240; 1037,9].
  - Curvas de máquina sin equivalente · 3F03 CIRCLE (R 40 mm), 3F0B ARC (R 100 mm).
- **AR2601308 A · cristal · DISCO1.** Fallo de la web · cristal rectangular donde el diseño pide seguir la pendiente. El extracto conserva un trazado inclinado abierto.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 800; 0], web 2 [800; 0 → 800; 1092], web 3 [800; 1092 → 0; 1092], web 4 [0; 1092 → 0; 0].
  - Líneas de máquina sin pareja en la web · 3F16 [800; 811,96 → 0; 1099,99], 3F17 [0; 1099,99 → 0; 0].
- **AR2601308 B · ROTULADOR.** Fuera de ficha · recorte de tubo. Fallo de la web en el borde alto de la ventana, que debe seguir la pendiente.
  - Líneas web sin pareja en máquina · web 2 [1340; 0 → 1340; 1267,92], web 3 [1340; 1267,92 → 0; 1653,96], web 4 [0; 1653,96 → 0; 0], web 6 [1260; 60 → 1260; 1228,52], web 7 [1300; 1154,56 → 40; 1517,56], web 8 [80; 1568,48 → 80; 60], web 10 [1100; 260 → 1100; 1417], web 11 [1100; 1417 → 240; 1417].
  - Líneas de máquina sin pareja en la web · 3EEB [1340; 1265,72 → 230; 1699,99], 3EEC [1300; 1152,51 → 230; 1571,14], 3EEF [1340; 0 → 1340; 1265,72], 3EF0 [1260; 100 → 1260; 1216,94], 3EF1 [0; 1450 → 0; 0], 3EF2 [80; 1450 → 80; 60], 3EF3 [130; 1450 → 0; 1450], 3EF4 [230; 1699,99 → 230; 1550], 3EF8 [1100; 260 → 1100; 1080,43], 3EF9 [1100; 1080,43 → 240; 1416,89].
  - Curvas de máquina sin equivalente · 3EEA CIRCLE (R 40 mm), 3EF5 ARC (R 100 mm).
- **AR2601308 B · cristal · DISCO1.** Fallo de la web · cristal rectangular donde el diseño pide seguir la pendiente. El extracto conserva un trazado inclinado abierto.
  - Líneas web sin pareja en máquina · web 1 [0; 0 → 900; 0], web 2 [900; 0 → 900; 1197], web 3 [900; 1197 → 0; 1197], web 4 [0; 1197 → 0; 0].
  - Líneas de máquina sin pareja en la web · 3EFA [900; 1206,19 → 900; 0], 3EFB [0; 854,08 → 900; 1206,19], 3EFC [0; 0 → 0; 855,44].

## Cajas de corte (cm)

| Pedido y pieza | Web | Plano de oficina | Diferencia web − plano | Caja leída en máquina |
| --- | ---: | ---: | ---: | ---: |
| AR2602384 A | 250,6 × 321,15 | 250,6 × 327,1 | 0 × -5,95 | 250,6 × 327,08 |
| AR2602384 B | 342 × 214 | 342 × 214 | 0 × 0 | 342 × 214 |
| AR2603365 A | 380 × 386,08 | 392 × 384,9 | -12 × 1,18 | 392 × 384,86 |
| AR2603365 B1 | 425 × 221,53 | 427,5 × 221,5 | -2,5 × 0,03 | 427,5 × 221,5 |
| AR2603365 B2 | 284 × 222,51 | 289,5 × 222,5 | -5,5 × 0,01 | 289,5 × 222,5 |
| AR2603626 MFI | 270,5 × 399,44 | — | — | 270,5 × 274,16 |
| AR2603626 MFD | 269,5 × 388,25 | — | — | 269,5 × 264,52 |
| AR2603868 Lateral | 249 × 312,92 | 249 × 325,6 | 0 × -12,68 | 249 × 325,62 |
| AR2601308 A | 135 × 158,42 | 135 × 163,1 | 0 × -4,68 | 135 × 163,11 |
| AR2601308 B | 134 × 165,4 | 134 × 170 | 0 × -4,6 | 134 × 170 |

## Reserva por OF (ML)

| Pedido y piezas | OF | Tela web | Tela prevista RPS | Diferencia | Tela imputada, incluidos restos | Cristal web / imputado |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| AR2602384 A | 0228556 | 10 | 10 | 0 | 8,5 | 2,5 / 2,1 |
| AR2602384 B | 0228555 | 6,5 | 6,8 | -0,3 | 8,5 | 3,5 / 2,1 |
| AR2603365 A | 0230264 | 15,5 | 16 | -0,5 | 15,76 | 1,5 / 3,4 |
| AR2603365 B1 / B2 | 0230263 | 16 | 14 | 2 | 16,1 | 6,5 / 6,3 |
| AR2603626 MFI / MFD | 0230701 | 8 | — | — | 5,6 | 5 / 5 |
| AR2603868 Lateral | 0231076 | 3,5 | — | — | 3,5 | 0 / — |
| AR2601308 A / B | 0226602 | 0 (falta A, B) | 7,5 | — | 5,4 | 0 / 1,7 |

## Fichas y procedencia

- **AR2602384 A.** Medidas hechas y remates de la auditoría. Ventana 109 en el DXF, márgenes de partida.
- **AR2602384 B.** La mano de los remates se toma del DXF de máquina (BN1 izquierda, BN4 derecha), como en el caso de control. La auditoría lee los lados al revés en la otra cara.
- **AR2603365 A.** Hoja escaneada 377 menos saliente 4, ventana 140. PDF 138 y CAD posterior 133. Se usa ET como remate representable del tramo de pared con fleje.
- **AR2603365 B1.** Ancho y alturas de la hoja. BN4,5 en el bajo por el +10,5 de la auditoría. Puerta de 90 con 10 al borde derecho según plano, alto estimado en máquina.
- **AR2603365 B2.** Ancho y alturas de la hoja. Los dos velcros son BN1 según la auditoría. La prolongación observada no se introduce como una bastilla. El alto de ventana se lee en las marcas del DXF.
- **AR2603626 MFI.** Hoja y auditoría. Ventana 123,3 deducida de los 1.273 mm de cristal de máquina y 4 cm de solape de ficha. Se asigna el cuerpo por su ancho de corte y el rótulo común REVÉS. La comparación conserva la orientación de máquina.
- **AR2603626 MFD.** Hoja y auditoría. Ventana 123,3 deducida de los 1.273 mm de cristal de máquina y 4 cm de solape de ficha. Se asigna el cuerpo por su ancho de corte y el rótulo común REVÉS. La comparación conserva la orientación de máquina.
- **AR2603868 Lateral.** 240/300/200 de hoja, BN4,5 medidos en los dos lados de la auditoría. La mano MFD se deduce tras girar el trazado de máquina, con la pared alta a la derecha.
- **AR2601308 A.** Dimensiones de auditoría. En ventana se mide el lado alto visible del DXF (105,2), los márgenes desde el terminado y la altura del bajo.
- **AR2601308 B.** Dimensiones de auditoría. En ventana se mide el lado alto visible del DXF (115,7). El DXF lo rotula por el revés.

El N14 `OLLAOLPN14` se verifica con la imputación de AR2602384 A. El extracto por SELECT contiene referencias distintas para el velcro por color y fijación. La ficha de faldones recoge tipo, ancho y cara. La referencia de velcro queda pendiente de elegir el color y el sistema de fijación.

La ficha escaneada de AR2603365 A produce un cristal de 337 × 144 cm con los márgenes de partida. Sus dos lados superan el rollo de 140 cm. La web computa 1,5 ML sin detectar que el patrón entero no cabe. Es un fallo de la estimación de reserva con esa ficha. El alto de 133 del CAD posterior daría 137 cm con el solape y sí cabría girado.

La ventana inclinada de AR2601308 es un fallo de la web frente al diseño. El generador de geometría devuelve un hueco rectangular y, por su comprobación de altura, la ficha rechaza las dos piezas con las alturas observadas. Las líneas de esas dos piezas son un contraste en memoria de la geometría, sin afirmar que la web autorice sus archivos o su reserva.

AR2603365 A tiene tres alturas de ventana según documento y revisión. Esa revisión y los rótulos de la unión B1/B2 quedan pendientes de confirmar. La evidencia disponible no acredita cuál de esas versiones sería un error de plano. La comparación conserva las reglas del cálculo.

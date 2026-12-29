# Puertas de Alvarellos (RPS 048310)

Estudio del 29/12/2026. La web hace las lonas enrollables de **rejilla**. Las de PVC con ventana o fuelle siguen a mano.

La confección sale de los planos de la oficina AR2603208, AR2604895 y AR2606015. **La posición de los tubos no**: los
planos antiguos se hacían sin calcular el enrolle y no sirven de referencia (Iván, 29/12/2026). Manda el cálculo.

## Datos que da Iván (29/12/2026)

- Tubo de enrolle de **Ø90**.
- Tubos de las entradas de **Ø50** casi siempre; se puede cambiar.
- La rejilla se cuenta con el mismo grosor que la lona (0,8 mm).
- La lona del AR2606015 no puede llevar menos de cinco tubos.

- El cliente da de más para el enrolle de arriba: 50 en el AR2606015. Es un campo editable, porque cambia con el pedido.

## Alto y tubos: manda la hoja del cliente

Las hojas escaneadas están en `RPS\VENTAS\PEDIDOS\{año}`. Traen el alto total y, entre paréntesis, el del hueco. RPS copia
unas veces uno y otras el otro, y nunca dice cuántos tubos lleva:

| Pedido | Hoja: total (hueco), mm | RPS, cm | Añadido que hay que escribir | Tubos Ø50 dibujados |
| --- | --- | --- | --- | --- |
| AR2606134 | 3392 (2892) y 3352 (2852) | 339,2 y 335,2: el total | 0 | 4 |
| AR2606135 | 5326 (4726) y 4300 (3800) | 532,6 y 430: el total | 0 | 5 |
| AR2606015 | 5422 (4922) | 492,2: el hueco | 50 | 5 |

El número de tubos cuenta el de abajo. Al traer el pedido, la web avisa para que se miren las dos cosas en la hoja.

## Confección de la rejilla (cm)

| Parte | Medida |
| --- | --- |
| Arriba, tubo Ø90 | E.T. sándwich de PVC cortada de 50,5 y terminada de 20. La rejilla se corta 15 por debajo del borde |
| Tubos Ø50 | E.T. de PVC de 17 por el revés |
| Abajo, tubo Ø50 | E.T. sándwich cortada de 33,5 y terminada de 14,1 |
| Laterales | Tira de PVC al corte de 10, de todo el alto |
| Faldilla, si la lleva | PVC de 33,5 + 2 × lo que cuelga (15 → 63,5). Cuelga por debajo del alto pedido |
| Rayas | A 5 del corte, arriba y abajo |
| PVC de las piezas | 650, del color de la rejilla |

El empate de la rejilla nunca cae dentro de una E.T.: la unión se mueve hasta librarla.

## Reparto de los tubos

- La web calcula el enrolle completo con el rollo apretado y flojo, y con las entradas ajustadas y holgadas. Manda el peor caso.
- Pide 5 mm libres entre tubos. El número de tubos es el de la hoja; mientras no se escriba, sale de no pasar de 120 cm entre uno y otro.
- Si con 120 cm no hay sitio, sube el máximo poco a poco hasta 139 y avisa del tramo que se pasa.
- El cálculo no está comparado todavía con un rollo real (Q-ENR-P01 y Q-ENR-P02).

## Lectura de RPS

- Artículos `PUERTAENR`, `LONAEC` y `LCERRTEXTIL`, si la descripción o el comentario hablan de entradas de tubo.
- Una lona de más de 15 m de frente no se mete y se avisa. La de 22,80 m del AR2606135 lleva dos tubos de Ø60 y otra
  confección arriba: va a mano.
- La rotulación se avisa; la web no la dibuja.

## Dudas

- **Q-ALV01 · Máximo entre tubos.** Los 120 cm salen de una hoja de enero. Falta saber si es un tope de Alvarellos o una preferencia: con cinco tubos, el reparto que no se monta deja tramos de hasta 133.
- **Q-ALV02 · Medida del AR2606015 (contestada).** Iván, 29/12/2026: la diferencia entre RPS (492,2) y el plano (542,2)
  son los 50 cm que se dan para el enrolle de arriba.
- **Q-ALV03 · Otros diámetros.** La E.T. sándwich está medida con Ø90 arriba y Ø50 abajo. Con otros tubos la web avisa.
- **Q-ALV04 · PVC con ventana y fuelle.** Pendiente de estudiar con el AR2604410 y el AR2606014.

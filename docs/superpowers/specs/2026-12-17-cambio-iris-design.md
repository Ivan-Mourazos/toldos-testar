# Cambio Iris: cambio de tela de un Iris con ventana o todo cristal

17/12/2026 · Decidido por Iván en conversación con el coordinador.

## Problema

Un cambio de tela de un Iris entra hoy como **Cambio de tela** (`orderAutofill.js`, `inferOrderModel`):
solo calcula lona. No reserva el cristal estabilizado de la ventana ni el telón todo de cristal, ni la
cremallera ni la varilla, que sí se gastan.

## Evidencia (RPS, solo lectura, 17/12/2026)

14 líneas de cambio de tela de Iris desde 2022 (`CAMTELTOL` y `CAMTELTOLMOT`). Script y resultado en
`tmp/iris-cambio-tela/`.

| Material | OF que lo gastaron |
| --- | --- |
| Cristal estabilizado `CRISESTP140xxxC` | 7 de las 7 con ventana (una de 2024 gastó `CRISTATP140650`) |
| Cremallera `CREMALLEZIP…` / `ZIPXL…` | 9 de 14. En el resto se reutilizó o solo se cambió la lona |
| Varilla vaina `VARILLAVAINARBLA` | 11 de 14 |
| Macarrón | Ninguna |

Proporciones con medidas en el texto:

| OF | Medidas | Varilla | Cremallera |
| --- | --- | --- | --- |
| 0231969 | 334 × 335 | 6,80 m (2 × frente) | — |
| 0231406 | 406 × 453 | 8,10 m (2 × frente) | 9,10 m (2 × caída) |
| 0208983 | 555 × 475 | 11,00 m (2 × frente) | 10,00 m (2 × caída) |
| 0208891 | 416 × 246 | 9,00 m (2 × frente) | — |

Pedido de referencia en curso: AR.26.06018 (OF 0234837), PVC 580 verde 6026 con ventana.

## Alcance

- Solo Iris. Los cambios de cortina y Electra con guías ZIP (10 líneas en RPS con cremallera o
  cristal) quedan fuera y se anotan como duda en `docs/modelos/dudas-abiertas.md`.
- Los cambios de Iris ya guardados como Cambio de tela no se migran.

## Diseño

### 1. Modelo y tarjeta

- Modelo nuevo `CAMBIO IRIS`, `workType` FABRIC_ONLY, junto a Cambio de tela, Cambio de cortina y
  Cambio Antica (`modelBehavior.json`, `rules.js`). Nombre en la interfaz: «Cambio Iris».
- Campos como Cambio de tela: frente, caída, unidades, tela y «Sumar para enrolle y tubo (cm)»,
  40 por defecto y editable por toldo (`resolveCambioTelaExtraCm`). Sin bamba.
- Campos del Iris nuevo:
  - **Telón**: lona, lona con ventana o todo cristal. Obligatorio.
  - Con ventana: **alto** (140 cm propuesto, editable) y **posición** desde suelo o desde tubo de
    carga, con las mismas validaciones del Iris (`irisWindow.js`): la ventana debe caber en la caída,
    dejando lona arriba y abajo; desde suelo, más de 18 cm.
  - **Cremallera nueva**: No · Sí, Sí por defecto.
- Con todo cristal no se pide tela.

### 2. Cálculo y reserva

Caída de tela = caída del pedido + suma para enrolle y tubo (igual que Cambio de tela).

| Material | Regla |
| --- | --- |
| Lona | Como Cambio de tela (`calculateFabricUsage`, con sus márgenes de costura). Con ventana, cada paño descuenta el alto de la ventana, como en el Iris. Con todo cristal, ninguna |
| Cristal `CRISESTP140xxxC` | Largo: el primero del catálogo que cubre el frente (`resolveIrisGlassSize`). Piezas por toldo: techo(alto ventana / 140) con ventana; techo(caída de tela / 140) con todo cristal. Por las unidades |
| Cremallera `ZIPXLBLAN` / `ZIPXLGRIS` | 2 × caída de tela por toldo, en metros, solo con «Cremallera nueva: Sí». Blanca si la lona es clara (su descripción dice blanco, marfil, crudo, lino, beige o crema), gris en el resto. Con todo cristal se elige en la tarjeta («Color cremallera», Blanca · Gris), obligatorio si hay cremallera nueva (Q-CI01, Iván 17/12/2026) |
| Varilla vaina `VARILLAVAINARBLA` | 2 × frente por toldo, en metros |

Avisos y bloqueos, los del Iris (`irisRules.js`):

- Cristal: aviso de que tarda alrededor de un mes.
- Ventana de más de 140: aviso de empate horizontal, que se confirma con taller.
- Frente de más de 450: no hay cristal; error salvo excepción técnica.
- Falta tela (con lona o ventana), telón, alto o posición de ventana: no válido, sin reserva.

Se reutilizan las funciones del Iris, no se copian. `getIrisWindow` se llama con el toldo adaptado a un
hueco escuadrado de frente = frente del pedido y salida = caída del pedido, así la ventana se valida
contra la caída del pedido sin tocar el Iris.

### 3. Autorrelleno

- En `inferOrderModel`, una línea de cambio de tela cuyo texto dice `IRIS` da `CAMBIO IRIS`. Se
  comprueba antes que Cortina y Antica; ninguno de los 14 textos de Iris dice cortina ni Antica.
- Ventana y todo cristal se sacan del texto con las mismas expresiones que el Iris (`irisGlassCurtain`,
  `hasWindow` / `withoutWindow`). Cremallera nueva: Sí.
- Lo demás (medidas, tela, unidades) como Cambio de tela.

### 4. PDF, dibujo y corte

- Hoja de telas: como la del Iris. «CRISTAL ESTABILIZADO» y sus piezas; dibujo del telón con el
  cristal de borde a borde, lona arriba y abajo, alto y posición acotados. Cremallera y varilla en la
  reserva, no en el despiece (material de confección, como en el Iris).
- Corte: a mano por ahora, como el Iris. `corteReadiness.js` no incluye `CAMBIO IRIS` y la web lo
  dice.

### 5. Pruebas

TDD en el cálculo:

- Lona sola: reserva igual a la de un Cambio de tela con las mismas medidas, más varilla y cremallera.
- Ventana de 140 y de más de 140 (dos piezas y aviso de empate).
- Todo cristal: sin lona, piezas por la caída de tela.
- Cremallera nueva No: sin cremallera.
- Frente de más de 450: error.
- Falta tela, telón, alto o posición: no válido y sin reserva.
- Unidades mayores que uno multiplican cristal, cremallera y varilla.

Autorrelleno con los textos reales de AR.26.06018 (ventana), AR.26.04033 (ventana, sin cofre, varias
unidades) y AR.24.05102 (Iris 110 con ventana, 416 × 246). Un cambio de tela sin «IRIS» sigue siendo
Cambio de tela.

Capturas de la tarjeta en la instancia aislada, claro y oscuro, 1280×720 y 1600×1000, en
`tmp/ui-audit/cambio-iris/`.

## Fuera de alcance

- Corte automático del Cambio Iris.
- Cambios de cortina y Electra con ZIP o cristal.
- Migrar cambios de tela de Iris ya guardados.

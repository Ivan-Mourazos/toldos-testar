# Antica: configurador nuevo, caída unificada y dibujo — diseño

Fecha: 16/12/2026. Decidido con Iván en la conversación del 16/12. Afecta a ANTICA y, solo en
formulario, texto y dibujo, a CAMBIO ANTICA.

## 1. Configurador (tarjeta del toldo)

| Campo | Valores | Cuándo se pide | Defecto |
|---|---|---|---|
| Soporte | `3 AGUJEROS` · `OTRO` | siempre, obligatorio | vacío |
| Altura soporte-brazo (cm) | número > 0 | siempre (también con `OTRO`), obligatorio | vacío |
| Tubo de carga | `50X30` · `30X10` · `REDONDO` | siempre, obligatorio | vacío |
| Ø del tubo (mm) | número > 0 | solo con `REDONDO`, obligatorio | vacío |
| Bajar más de 90° (+15) | No · Sí | siempre | **Sí** |
| Bamba (cm), curva, tela de bamba | los actuales | como hoy | como hoy |
| Contrapeso | No · Sí | solo si bamba > 0, obligatorio | vacío |

- Sustituye al desplegable «Configuración Antica» de 6 variantes (`anticaVariant`).
- `OTRO` soporte no pide nada más; los detalles van en observaciones. Calcula igual que `3 AGUJEROS`.
- Sin bamba no hay contrapeso (el campo no se ve y se guarda vacío).
- Formularios con las reglas comunes (contorno fino, 32 px, «No · Sí»), diseño CoordinaOT.

## 2. Caída de tela (ANTICA)

```
diagonal = √(salida² + alturaSoporte²)
caída    = diagonal + 40 (enrolle en el tubo) + 15 (E.T. del tubo de carga)
         + 15 si «bajar más» = Sí
         + 6  si contrapeso = Sí y la bamba es de la misma tela
         + bamba si es de la misma tela
         + ajuste de caída de la tarjeta (fabricDropAdjustmentCm), si lo hay
```

- Bamba de **otra tela**: la tela principal no suma ni bamba ni el +6. La tira de bamba se
  corta con `alto + 5`, más `+ 6` si lleva contrapeso.
- Los aumentos (40, 15, 15, 6) son parámetros con nombre, no un número suelto.
- El resumen de la tarjeta (`fabricDropSummary`) enseña cada sumando con su nombre:
  «Caída 311,4 = diagonal 215,4 + enrolle 40 + E.T. 15 + bajar más 15 + contrapeso 6 + bamba 20».
- CAMBIO ANTICA no cambia su caída (medida de la tela vieja + «Sumar a la caída»).

## 3. Anchos y despiece

- Ancho de tela: frente − 12 (máquina) / − 11 (motor), como Punto Recto.
- Tubo de enrolle: frente − 11 (máquina) / − 10 (motor), como Punto Recto.
- Tubo de carga: medida = frente. `50X30` y `30X10` conservan sus referencias de acero actuales;
  `REDONDO` sale en el despiece sin referencia (nombre «TUBO CARGA Ø{d}»).
- Contrapeso Sí: pletina de aluminio 25×4 (PLA4BLAN25MM635C / PLA4NEGR25MM635C según el
  lacado, blanca o negra), largo = frente (Iván, 16/12: la 30×10 es solo opción de tubo de carga).
- Cambio Antica con bamba de otra tela: la tira se corta con alto + 5; el contrapeso no suma.
- Brazos, manivela, motor, soportes: sin cambios.

## 4. Textos

- Línea de tela: `BAMBA DE {B}CM + ENTRADA DE TUBO {50×30 | 30×10 | Ø{d}} INCLUIDA`,
  más ` + CONTRAPESO` si lo lleva. Con bamba de otra tela, la línea de bamba aparte como hoy.
- Avisos (naranjas) solo por algo concreto del toldo (p. ej. tubo más largo que la barra,
  manivela sin artículo). Los datos que faltan son errores de «falta…», como en el resto.
- Hoja de revisión, consulta de reglas (RuleReferencePanels) y planteamiento: misma terminología.

## 5. Dibujo del planteamiento (se rehace `drawAnticaDiagram`)

Vista lateral limpia, sin rótulos montados:
- Pared y soporte: `3 AGUJEROS` dibujado; `OTRO` como soporte genérico rotulado «OTRO SOPORTE».
- Brazo con cotas de salida (S) y altura soporte-brazo (H).
- Tela desde el tubo de enrolle por el brazo hasta el tubo de carga.
- Tubo de carga con su forma: rectángulo 50×30 o 30×10, círculo con su Ø.
- Bamba colgando **por debajo del tubo**, con la cota de la bamba empezando bajo el tubo
  (que se vea que la medida es desde debajo del tubo). Contrapeso dibujado si lo lleva.
- Sin flecha de «bajar más».
- Desglose de la caída bajo el dibujo, con los mismos sumandos que la tarjeta.
- Legible a la escala de la página de telas; sin solapes en ningún caso del punto 7.

## 6. Pedidos guardados

- No se convierten. Un toldo con `anticaVariant` antiguo y sin los campos nuevos sigue
  calculando y dibujando como hasta hoy (reglas actuales intactas en ese camino).
- Al darle a **Editar**, la tarjeta enseña el configurador nuevo. Se rellena solo lo que se
  deduce sin dudas (tubo y Ø de Ø33/Ø42/50×30/30×10; contrapeso de «50×30 contrapeso» = Sí,
  de «30×10 con bamba» = No; soporte de «soporte fijo 3 agujeros»; altura si estaba).
  Lo demás queda como dato que falta. «Bajar más» viene en Sí. Al guardar, el toldo pasa a
  la regla nueva.
- Pedidos nuevos: siempre el configurador nuevo.

## 7. Verificación antes de entregar

- Pruebas de cálculo para todas las combinaciones: soporte (2) × tubo (50×30, 30×10,
  redondo con Ø 33/42/otro) × bajar más (Sí/No) × bamba (no / misma tela / otra tela) ×
  contrapeso (Sí/No cuando hay bamba) × máquina/motor. Comprobando caída, tira de bamba,
  anchos, despiece y textos.
- Pedidos antiguos: las 6 variantes viejas dan exactamente el mismo cálculo que antes.
- Editar un pedido antiguo: rellena lo deducible y pide lo demás.
- CAMBIO ANTICA: caída igual que hoy, configurador y dibujo nuevos.
- Capturas del formulario (claro/oscuro, 1280×720 y 1600×1000) y del PDF con varias
  combinaciones, en `tmp/ui-audit/antica-configurador/`, revisadas.
- `pnpm test:cambios && pnpm typecheck && pnpm lint:cache`; `vite build` (toca cliente).

## Fuera de alcance

- Desglose físico de los aumentos antiguos y las dudas viejas del expediente.
- Conversión masiva de pedidos guardados.

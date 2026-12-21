# Lona piscina — expediente del producto

[Diseño](../superpowers/specs/2026-12-21-lona-piscina-design.md) ·
[Casos de RPS](./piscinas-casos.md) · [Reglas del histórico](./piscinas-reglas.md)

## 1. Alcance y punto de reanudación

- Fecha: 21/12/2026. Producto nuevo, sin código en la web.
- Cobertor de invierno de PVC. Artículos RPS `PISCINARECOVER` y `PISCINARECORD`
  («LONA CUBRE PISCINAS BICOLOR»). ~670 pedidos y 571 OF de 2003 a 2026.
- Hoja de pedido escaneada: formulario «LONA PISCINA» en
  `\\192.168.0.128\RPS\VENTAS\PEDIDOS\<año>\AR.AA.NNNNN.pdf`.
- Planos: `Oficina Tecnica\<año>\AR<AA><NNNNN>.dwg` (dibujados en metros; capa
  «referencias» = lona hecha). Plantillas con las reglas escritas:
  `DIBUJOS\PISCINAS\LONAS PISCINA*.dwg`. Guía de un fabricante: «Cómo se mide y
  cómo se instala un cobertor de piscinas» (misma carpeta).
- Copias y DXF: `tmp/piscinas` (19 de 2026 y plantillas), `tmp/piscinas-historico`
  (456 DWG de 444 pedidos), `tmp/piscinas-casos` (RPS y 53 hojas transcritas).
- Siguiente acción: plan de implementación a partir del diseño.

## 2. Reglas escritas por la oficina (plantillas)

Texto de las plantillas `LONAS PISCINA*.dwg` y del AR.26.04791:

- Las tapas de piscina llevan bastilla normal (5 cm) todo alrededor + tira soldada.
- Cintas cosidas con mordaza cada 70 cm ±, marcadas por el derecho a 2,5 cm de la
  medida hecha. Antes se hacían con ollaos en la lona y las cintas aparte.
- Las piquetas suelen ir entre 20 y 30 cm de la lona; darle 15 cm más para poder
  tirar. Si no dicen nada, cintas de 60 cm. Las cintas llevan piquete en un extremo.
- En las esquinas, una sola cinta en diagonal; si son grandes, mejor carraca de 2,5.
- Tacos de piscina M8 (antes M10; cambio desde el 01/05/2019).
- Rejilla de 30 cm ± soldada por el derecho encima de la lona Recover, con cortes
  en la lona para que desagüe. Recover en 220, 250 y 300.
- Curvas muy pronunciadas: mejor soldar el refuerzo aparte (Víctor). Lonas rectas
  con curva en algún lado: la curva se podría cortar aparte (Carlos).
- La guía del fabricante: hueco del vaso + 25 cm a cada lado («la mitad de la
  piedra»), con piedra de 50 cm o más.

## 3. Reglas comprobadas en el histórico

Resumen; detalle y excepciones en [piscinas-reglas.md](./piscinas-reglas.md).

| Regla | Cuadran / no | 2024–2026 |
| --- | ---: | ---: |
| Bastilla de 4,5 cm por lado sobre la lona hecha | 169 / 72 | 63 / 11 |
| Solape de soldadura de 2 cm | 184 / 3 | 72 / 0 |
| Nº de paños = ⌈(corte − 2) ÷ (rollo − 2)⌉ | 112 / 0 | 41 / 0 |
| Largo del paño = lado de corte, sin margen | 89 / 0 | 39 / 0 |
| Paños paralelos al lado corto | 110 / 2 | 40 / 1 |
| Mordazas por lado a 70 cm (propuesta editable) | 50 / 91 | 19 / 17 |
| Piquete y pasador BLS 1:1 | 161 / 57 | 56 / 14 |
| Tornillo y taco M10 1:1 / M8 1:1 | 125 / 2 · 12 / 0 | — |
| Conjunto M8 desde 2019 | — | 59 OF |
| Rejilla 2026 en `PANPISCINA` ML35 = largo | 11 / 5 | — |
| Cinta 25 = puntos × (largo + 15) + 2 m por tensado | 13 / 165 | 10 / 51 |
| Tira PVC = perímetro de la lona hecha | 77 / 192 | 19 / 45 |

La cinta y la tira no siguen una regla en RPS (lo imputado sube y baja); la web
aplica la regla escrita en la plantilla y deja revisar antes de reservar.

## 4. Dudas para Jaime y Alberto

- **Q-PIS01.** ¿Cuándo se aprovecha un paño estrecho en otro corte o en un retal?
  En AR.26.04000 el plano dibuja 5 paños de 5,59 m (el quinto de 0,67 m de ancho)
  y RPS imputa 22,40 ML, casi cuatro paños.
- **Q-PIS02.** ¿Se añaden siempre 15 cm a cada cinta con piquete? En AR.26.05521
  sobran 2,10 m sin explicar y en AR.26.05207 faltan 2,80 m.
- **Q-PIS03.** ¿Cómo se imputan la rejilla, la goma y la tira cuando salen de stock
  o de retales? ¿Qué artículo es el gancho San Cristóbal (¿`GANPIS`?)?

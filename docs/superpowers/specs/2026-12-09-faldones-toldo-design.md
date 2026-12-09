# Faldones laterales y frontales de toldo · diseño

Fecha: 09/12/2026. Decidido con Iván en esta conversación. Evidencia en
[la auditoría de faldones](../../modelos/faldones-auditoria-2026-12.md) y su JSON.

## Objetivo

Que la web plantee los faldones de toldo de fachada: ficha → plano por pieza → DXF/CMT de máquina → reserva por OF,
igual que la bambalina suelta o el embudo. Hoy se hacen a mano en CAD.

## Alcance

**Entra:** faldón lateral (MFI / MFD) y faldón frontal (uno o varios paños), en acrílico, PVC o Soltis, con o sin
ventana de cristal 650 micras y con o sin puerta de cremallera.

**No entra en esta versión:** faldones intermedios entre toldos, escalones o recortes de mampara/zócalo (se siguen
haciendo a mano), ganchos y herrajes de cofre (los pide calderería), mordazas, cintas, abatibles y torniquetes en la
reserva, y empates de paños (los hace el taller).

## Dónde vive

Dentro de **Toldos**, como dos modelos nuevos del catálogo: **«FALDON LATERAL»** y **«FALDON FRONTAL»**. Un pedido
puede mezclar toldos y faldones, y varias piezas pueden compartir OF, porque la reserva ya se agrupa por OF (los dos
laterales suelen llevar una OF y el frontal otra). Cada lateral es su pieza, con un botón «Copiar a la otra mano».

Se sigue el patrón del embudo: `embudoConfiguration.js` (normalizar + avisos), `embudoRules.js` (reserva),
`corteLona/embudo.js` (piezas con contorno propio), su entrada en `catalog.js`, `rules.js`, `corteLona/despiece.js`,
`corteLona/index.js` y `corteReadiness.js`. **`telaConCorte` hoy solo admite PVC y Soltis: el faldón debe admitir
también acrílico**, que sale marcado en ROTULADOR.

## Ficha

Copia la hoja de pedido **«FALDON TOLDO FACHADA»**, con sus mismos nombres y en el mismo orden. La oficina copia
sus medidas al plano casi tal cual (AR2603365, AR2602384 y AR2603868). Todo en cm.

**Lateral**
- Mano: MFI / MFD. Se dibuja como en la hoja: MFI con la pared a la izquierda y MFD a la derecha.
- Medida desde pared, altura atrás (en la pared) y altura delante.
- Saliente que se descuenta (por defecto 0). En AR2603365 la hoja dice 377 con «saliente 4» y el plano lleva 373.
- Diagonal: solo como apunte. No se usa para calcular, porque no cuadra con la forma en los pedidos revisados.
- Forma terminada: abajo horizontal; atrás y delante verticales; arriba inclinado de altura atrás a altura delante;
  ancho = medida desde pared − saliente.

**Frontal**
- Frente y altura en cada extremo. Arriba horizontal, colgado del perfil de carga; abajo inclinado si las dos
  alturas difieren.
- Varios frontales: un paño por frontal (AR2603365: 420 + 282), cada uno con su letra.

**Ventana (opcional)**
- Alto de la ventana y márgenes a izquierda, derecha y abajo. Por defecto 20 / 20 / 70: 14 de 23 ventanas tienen 20
  a los lados y 10 de 19 tienen 70 abajo. El ancho sale de la pieza menos los márgenes.
- En el lateral, la ventana sigue la inclinación de arriba a 20 en perpendicular (AR2601308).

**Puerta (opcional, frontal)**
- Ancho, distancia desde el borde izquierdo y alto. Se dibuja con dos rayas de cremallera (AR2603365 B1: 90 de
  ancho). Sin reserva de cremallera en esta versión.

**Material:** tela del catálogo (acrílico, PVC o Soltis) y, si hay ventana, cristal 650 micras (CRISTATP140650 por
defecto). Cara: DERECHO / REVÉS.

## Remates por borde

Cada borde (lateral: arriba, abajo, pared, delante; frontal: arriba, abajo, izquierda, derecha) tiene un remate. La
casilla de la hoja elige el remate y trae su aumento, que se puede cambiar.

| Casilla de la hoja | Remate rotulado | Aumento (cm) | Raya en el DXF |
|---|---|---:|---|
| Entrada faldón | E.T. FALDÓN | **6** acrílico / **6,5** PVC y Soltis | a 2 × aumento del corte |
| Ojal en bastilla | B.N.(4) + OLLAOS | 4 | a 8 del corte |
| Velcro | B.N.(1) + VELCRO BRAVO/SUAVE DERECHO/REVÉS | 1 | **sin raya** |
| Tira de llaos | B.N.(4) + tira de ollaos aparte | 4 | a 8 del corte |
| Solapa | B.N.(1) + solapa de velcro aparte | 1 | sin raya |
| Tira con oreja (supuesto, sin confirmar) | B.N.(4) + tira con ollaos para atar abajo | 4 | a 8 del corte |
| (nada marcado) | B.N.(4) | 4 | a 8 del corte |
| E.T. dentro de la bastilla del bajo | E.T. FALDÓN + B.N.(4) | 4 en total | a 8 del corte; ver validación |
| Al corte | AL CORTE | 0 | sin raya |

Otras bastillas elegibles: **BN(x) = +x** exacto (BN3, BN4,5…). Si mide 4,5, el rótulo es B.N.(4,5). Evidencia: BN1
en 44 de 45 bordes, BN4 en 121 de 149 (los otros 28 eran 4,5 mal rotulados), BN4,5 en 24 de 24. E.T. con borde
propio: acrílico +6 en 75 de 84 bordes; PVC +6,5 en 6 de 6 (AR2603626 y AR2601502), Soltis +6,5 (AR2603868).

Valores por defecto (más habituales en la auditoría):
- **Lateral:** E.T. arriba; abajo BN4; pared BN4 con ollaos; delante BN4, o BN1 + velcro si se une a otro paño.
- **Frontal:** E.T. arriba; E.T. dentro de la bastilla abajo; extremos BN4, o BN1 + velcro en la unión.

El aumento se aplica **perpendicular** a cada borde, también en los inclinados. Las esquinas salen del cruce de los
bordes desplazados.

## Plano

Una presentación por pieza, «FALDÓN B · MFI» o «FALDÓN D · FRONTAL», con el cajetín de TGM. Lleva:
- forma terminada con sus cotas (ancho, alto atrás y delante, o las dos alturas del frontal);
- contorno de corte acotado;
- rótulo del remate en cada borde;
- ventana y puerta acotadas a los bordes del terminado;
- MFI/MFD, DERECHO/REVÉS, materiales y OF.

Aparte, el cristal de la ventana (ventana + 2 de solape por lado), la tira de ollaos y la solapa si las hay. Sin
paños ni empates. Estilo de dibujo GENERAL, como el resto de planos de toldos.

## DXF de máquina

Un DXF por pedido con cada faldón entero, separado y con su letra. Comprobado en los DXF reales de AR2602384,
AR2603365, AR2601308 y AR2603626.

| Qué | Capa |
|---|---|
| Contorno de corte del acrílico | **ROTULADOR** (se marca y se corta a mano) |
| Contorno de corte del PVC y del Soltis | **DISCO1** |
| Cristal de la ventana (ventana + 2 por lado) | **DISCO1** |
| Rayas de doblez: E.T. a 12 (o 13), BN4 a 8, BN4,5 a 9 | ROTULADOR, a lo largo del terminado y no de esquina a esquina |
| BN1, velcro, al corte | **sin raya** (Iván, 09/12) |
| Hueco de la ventana en la tela | ROTULADOR |
| Rayas de la puerta (cremalleras) | ROTULADOR |
| Raya del terminado (discontinua en el plano) | **no va** |

Escala en mm. CMT generado como el resto de cortes de la web.

## Reserva por OF

- **Tela:** paños verticales, porque así empata el taller. Paños = ⌈ancho de corte / (ancho de rollo − 2)⌉;
  ML = paños × alto de corte. Ejemplo: AR2602384 A, 250,6 × 327,1 en acrílico de 120 → 3 × 3,27 = 9,8 ML; reservado
  10. Redondeo con `roundFabricMeters`.
- **Cristal:** largo de rollo de 140 que ocupan las ventanas con su solape. Se contrasta con RPS en la validación.
- **Velcro:** metros de los bordes con velcro, por tipo y ancho.
- **Ollaos:** a 20 de cada extremo y cada 50, según OLLAOS LATE y AR2304742. Paso editable.
- **No se reservan:** ganchos, tubo, mordazas, cintas, abatibles, torniquetes ni cremallera.

## Validación

Reproducir en la web estos pedidos ya fabricados y comparar con el plano y el DXF de la oficina:

| Pedido | Qué prueba |
|---|---|
| AR2602384 | Lateral A + frontal B en acrílico, ventanas 109 de alto, BN1 velcro en la unión |
| AR2603365 | Lateral A + frontales B1 (con puerta de 90) y B2 en acrílico, alturas distintas |
| AR2603626 | Dos laterales de PVC 580 con DISCO1 y E.T. +6,5 |
| AR2603868 | Lateral en Soltis |

**Criterios de aceptación:**
1. Las medidas de corte coinciden con el plano de la oficina (±0,1 cm).
2. Las rayas del DXF coinciden capa a capa con el DXF real; las diferencias se apuntan por pedido.
3. La reserva de tela queda cerca de la prevista en RPS.

Tres cosas se resuelven en la validación, sin suponerlas:
- las rayas a 8 y a 16 del bajo del frontal AR2602384 B (E.T. dentro de la bastilla);
- el recorte de la esquina en el encuentro con el tubo de enrolle (círculo y tramos de 13 y 14,8 en el lateral
  AR2602384 A);
- las rayas inclinadas del bajo del frontal AR2603365.

## Decisiones de Iván (09/12/2026)

- Llevarlo a la web, dentro de Toldos. La ficha copia la hoja de pedido.
- E.T.: +6 en acrílico y +6,5 en PVC. BN(x) = +x.
- La unión del cristal «da igual»: solo se dibuja el solape de 2. Ganchos fuera.
- La oficina no hace empates: el taller los hace, normalmente verticales, y el DXF lleva la pieza entera.
- Acrílico en rotulador. PVC en DISCO1. BN1 sin raya. Algunas rayas del plano no pasan al DXF.

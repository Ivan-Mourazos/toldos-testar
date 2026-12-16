# Remolques: plano como la caja abierta y hoja de taller con el dibujo de confección

Fecha: 09/12/2026. Petición de producción: en remolques con cosas raras la hoja de taller no basta;
falta ver dónde va cada bastilla, de cuánto es, las rayas de rotulador, la cremallera…

Dos partes, en este orden (la hoja usa el dibujo del plano):

1. **Plano de remolques** (`src/remolques/corte/plano.js`): las piezas colocadas como van montadas.
2. **Hoja de taller** (`src/client/hoja/`, `src/remolques/hoja/`): rediseño de la página actual para que
   lleve el render con sus medidas y, debajo, el dibujo de confección del DWG.

Alcance: lonas altas, cosidas y soldadas. Baquetones y ganado se quedan como están.

## 1. Plano: la caja abierta

```
                     ┌──────────────── LATERAL IZQ. ────────────────┐
 ◄ DELANTE  ┌──────┐ ├─────────────────── TECHO ────────────────────┤ ┌──────┐  DETRÁS ►
            │abajo │ │                     A1                       │ │arriba│
            │ A2   │ │                                              │ │  A3  │
            │arriba│ │                                              │ │abajo │
            └──────┘ ├──────────────────────────────────────────────┤ └──────┘
                     └──────────────── LATERAL DCHO. ───────────────┘
```

- **Contorno** en horizontal: el largo del remolque a lo ancho, delante a la izquierda (como en el
  render). Hoy va con el largo de arriba abajo.
- **Cabezas** giradas, cada una hacia su lado: la delantera con su borde de arriba pegado al extremo
  delantero del techo y la parte de abajo hacia la izquierda; la trasera igual hacia la derecha.
- **Textos siempre horizontales**, aunque la pieza vaya girada.
- **Textos de siempre**: los que ya pone el plano (rótulos A1/A2/A3, título, BN (3), C.S. por revés,
  ganchos, correas, hebillas, empate, puerta lateral y solapas…), junto al borde al que se refieren.
- **Entre piezas**, en cada unión cabeza–contorno, cómo se remata: «B.ENF. (n)» si lleva bastilla de
  enfundar y, si no, «ENFUNDAR 1 CM». Sale de los datos que la web ya calcula; no hay reglas nuevas.
- **Cremallera**: si hay raya de cremallera, el rótulo «CREMALLERA» junto a ella y sus cotas.
- **Letra a la escala**: el tamaño de textos y cotas sale del tamaño del dibujo, para que impreso en la
  hoja (A4, unos 1:60 en un remolque de 12 m) se lea siempre igual (mínimo ~2,5 mm en papel). Separación
  entre piezas suficiente para los textos de las uniones.
- **Cotas de los ollaos**: en el plano se ponen como hoy; en la hoja solo se enseñan si caben sin
  pisarse. Si no caben, se quitan: los ollaos ya están en la tabla de la hoja.
- **Lona soldada** (techo y laterales aparte): misma colocación, con techo y laterales en su sitio
  real y la nota del solape de siempre.
- **El corte no cambia**: el recuadro CORTE, el DXF de la máquina y el CMT salen idénticos.

## 2. Hoja de taller

Una página A4 apaisada por elemento, como ahora, redistribuida:

```
┌──────────────────────────────────────────────────────────────────┐
│ Cabecera (como ahora, algo más baja) · título · banda de corte     │
├───────────────┬──────────────────────────────────────────────────┤
│ FORMA         │  3/4 grande (la forma)  │ DELANTE: ancho, alto,    │
│ ACABADOS      │                         │ aguas                    │
│ MATERIAL      │                         │ LATERAL: largo, alto     │
│ OBSERVACIONES │                         │ del./tras.               │
├───────────────┴──────────────────────────────────────────────────┤
│ DIBUJO DE CONFECCIÓN (la caja abierta), a lo ancho                 │
├──────────────────────────────────────────────────────────────────┤
│ Tabla de ollaos (y ganchos), más compacta                          │
└──────────────────────────────────────────────────────────────────┘
```

- **Render**: una sola vista 3/4. DELANTE y LATERAL con sus cotas (ancho, alto, aguas; largo, alto
  delante/detrás). DETRÁS solo si la trasera no es como la delantera (otro alto, trasera a la línea).
- **Columna de textos** más estrecha; mismo contenido.
- **Dibujo de confección**: la zona de esa lona en el plano, del **DWG revisado** si lo hay (así sale
  lo que el técnico haya cambiado a mano en ZWCAD) o, si no, del plano que genera la web. Sin el
  recuadro CORTE ni el cajetín (la cabecera ya está en la hoja). Se pinta con el mismo render DXF→SVG
  de la vista CAD (`src/cadPaginas/renderDxfSvg.ts`), encuadrado a la zona de la lona.
- **Zona de cada lona**: la web guarda, al escribir el plano, el recuadro de cada lona (por OF). Si el
  técnico ha movido piezas fuera de su recuadro, no salen; se avisa al generar.
- **Tabla de ollaos**: igual, en menos alto.
- Ganado y baquetón: la hoja de siempre.

## Cuándo se hace

- «Vista previa del PDF» y «Generar archivos», como ahora. Al generar, el DWG ya está revisado.
- Si el DWG cambia después de archivar el PDF, al volver a generar sale con el dibujo nuevo (el aviso de
  cambios manuales ya existe).

## Errores

- DWG que no se puede leer o lona sin zona: la hoja sale con el dibujo de la web y una nota pequeña
  «dibujo de la web, no del DWG revisado». Nunca se queda sin hoja.

## Pruebas

- Plano: posiciones y giro de cada pieza (contorno horizontal, delantera a la izquierda con la parte de
  abajo hacia fuera, trasera a la derecha), textos de las uniones (B.ENF. / ENFUNDAR 1 CM), CREMALLERA
  con cotas, tamaño de letra según la escala.
- Corte idéntico antes y después en los fixtures de `src/remolques/corte/__fixtures__`.
- Hoja: página con el dibujo encuadrado a la lona correcta; DETRÁS solo cuando toca; cotas de ollaos
  fuera cuando no caben.
- PDF de muestra con pedidos reales (uno normal, uno con aguas y trasera a la línea, uno soldado, uno
  con cremallera o puerta lateral) para revisar impreso antes de darlo por bueno.

## Fuera de alcance

- Baquetones y ganado.
- Varias presentaciones por lona en el DWG (la hoja recorta sola).

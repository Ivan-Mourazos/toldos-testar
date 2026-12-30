# Guía de DWG y corte

Léela antes de tocar planos, DXF, CMT o la colocación en el rollo. Vale para cualquier agente y cualquier equipo.
Resume cómo trabaja Oficina Técnica y las decisiones de Iván. El detalle de cada producto está en los documentos del
final.

Contrastada con el código de `main` el 29/12/2026 (`610fe4f5`). Lo marcado con **(taller)** es una decisión de Iván o
del taller que no se deduce del código.

**Si algo no coincide:** manda lo último que haya dicho Iván; después, el código y sus pruebas; después, esta guía.
Corrige la guía en el mismo cambio.

## Lo que no se hace nunca

- Escribir en las carpetas de la máquina (`maqcorte`), en `BOT\Pendientes` o en `Oficina Tecnica\<año>` sin que Iván
  lo pida en ese momento.
- Modificar un DWG de la oficina. Se copia a `tmp/`, se trabaja con la copia y, si Iván pide el resultado, se deja al lado
  con otro nombre.
- Controlar ZWCAD por programa mientras Iván lo tiene abierto, o sin su permiso.
- Sacar reglas del DWG del pedido en curso: puede estar sin revisar. Se miran pedidos **ya fabricados y recientes**; los
  antiguos solo apoyan, porque ha habido cambios.
- Inventar una regla. Si falta un dato, va a `docs/modelos/dudas-abiertas.md`.

## Tres archivos distintos

| | Plano (DWG) | DXF de máquina | CMT |
| --- | --- | --- | --- |
| Para qué | Revisar, retocar en ZWCAD y guardar lo planteado | Máquina nueva (OTEMAN, CutPath) | Máquina vieja (Cutmatic) |
| Unidades | **Metros** | **Milímetros** | Milímetros |
| Formato | DWG 2018 (AC1032) | DXF 2004 (AC1018) | Lo escribe `src/cmt/` |
| Contenido | Dibujo, corte, cotas, cajetín y presentaciones | Solo el corte, sin cotas ni recuadros | Solo el corte |

- El texto de los planos dice las medidas en cm. La pantalla de puertas va en mm.
- `$INSUNITS` no es fiable: muchos DWG de la oficina dicen mm y están en metros. `unidades.ts` toma un DWG como metros
  (×1000), salvo que mida 1.000 unidades o más: entonces está en mm.
- Los números de esta guía son los del código en la fecha de arriba. Antes de cambiar uno, míralo en su fichero.

## Capas

Las que entiende la máquina:

| Capa | Para qué |
| --- | --- |
| `DISCO1` | Cortes rectos de la lona |
| `DISCO2` | Segundo disco |
| `CUTTER` | Cuchilla: curvas, ondas y recortes |
| `ROTULADOR` | Marcas para quien suelda |
| `taladro` | Taladro o punzón |
| `texto` | Rótulos |

- Sin confirmar: qué herramienta lleva los círculos (Q-MAQ02) y el largo máximo de un corte (Q-MAQ01). Están en
  [dudas abiertas](./modelos/dudas-abiertas.md#máquina-de-corte--todos-los-productos-30122026).
- No van a la máquina: `cotas`, `RECUADROS`, `REFERENCIAS`, `REFERENCIA-1`, `DEFPOINTS` ni la capa `0`.
- Equivalencias de planos antiguos (`capasIniciales.json`): `CORTES - LONA`, `CORTE` y `CORTE (VENT)` son DISCO1;
  `MARCA` es ROTULADOR; `CURV` es CUTTER.
- El cristal de las ventanas se dibuja en DISCO1 con azul de ventana. `CORTE (VENT)` es de plantillas antiguas: no se usa.
- Ante una capa desconocida o dos rayas solapadas de capas distintas, **decide el técnico**. El color solo sugiere.
- Colores: textos en verde oscuro, cotas en verde fluorescente, rotulador en rojo, ventanas en azul y cutter en menta. Todo
  sale de `src/domain/corteLona/estiloImpresion.js`. Producción imprime en blanco y negro: comprueba también el gris.

### Rosa y rotulador no son lo mismo (taller)

- **Rosa** (referencias): cómo queda la pieza terminada. Los dobleces van aquí.
- **ROTULADOR**: hasta dónde tiene que **llegar el borde cortado** al doblar. En el taller llevan el borde a la raya y
  sueldan. No se marca el doblez.
- Lo rosa es del dibujo: nunca entra en el corte.
- Los mininúmeros de los empates van en ROTULADOR, a 1 cm, con el mismo número en las dos piezas. No se agrandan ni se
  mueven para que se lea mejor el plano.

## Flujo de un pedido con corte

**Manda el DWG revisado, no el corte que calculó la web al principio.**

1. Se meten los datos. El panel «Corte» calcula en memoria, sin tocar ningún DWG.
2. «Abrir corte» deja el borrador y lo abre en ZWCAD con el enlace `tgm-pedidos:`.
3. El autor lo revisa y lo retoca. **El corte es lo que queda dentro del recuadro `CORTE`** (capa `RECUADROS`).
4. Se confirma el corte: se apunta quién, cuándo y una huella. La huella no depende del orden, el sentido ni la posición;
   cambia si cambia una pieza, una raya o un texto.
5. Se guarda para revisión y se aprueba en CoordinaOT.
6. Al mandar a la máquina se vuelve a leer el DWG. Si la huella ha cambiado, la web avisa y pregunta.

Lo que el autor retoca a mano se respeta:

- Los textos van a la máquina donde están, con sus renglones, su giro y su anclaje.
- Una raya repetida o pisada por otra de la misma capa se manda una sola vez.
- Lo que haya en el recuadro `CORTE` en una capa que no es de máquina no se corta. La web avisa, pero no lo impide.

Cosas que se confunden:

- **«Recalcular corte»** (puertas) solo enseña cómo saldría hoy. **«Regenerar corte»** y **«Actualizar corte»** sustituyen el DWG y
  pueden borrar retoques hechos a mano: la web avisa antes y ese aviso no se quita.
- `docs/flujo-corte-dwg.md` conserva la propuesta original y dice que no está hecha. **Ya está programada** en
  `src/flujoDwg/`; ese documento sirve para entender el porqué.
- `docs/corte-maquina.md` describe el envío directo como apagado, que era el estado del 13/11/2026. Según las notas de
  Oficina Técnica se usa desde el 16/11/2026. El estado real se mira en Configuración, no en un documento.

### Nombres y carpetas

- **Un pedido, un DXF**, con todas sus telas y opciones: en la máquina un técnico elige qué cortar. No se hace un DXF por
  color ni por opción.
- A la máquina va siempre `AR2600000`, **sin sufijo de entrega**.
- En la carpeta del año, la primera entrega va sin sufijo y las siguientes con él (`codigoAnual`, en `src/entregas.js`).
  En la de planteamientos el sufijo va siempre: desde `-1` en toldos y desde `-10` en puertas,
  remolques y piscinas.
- Los planos nuevos de toldos van a `<año>\TOLDOS\AR… (plano).dwg`. Las copias anteriores, a `<año>\.anteriores\`.
- Las carpetas de los técnicos no se crean: si falta una, se avisa.
- Si un archivo no aparece en la máquina, compara `maqcorte` por su ruta directa y por la de DFS: la máquina lee la réplica.
  DFS no copia los `.tmp`, por eso `src/corteEnvios.js` escribe directamente con el nombre final.

## Colocación en el rollo

Por este orden:

1. **Menos metros lineales.** Nunca se alarga el corte para meter algo.
2. Con el mismo largo, aprovechar más lona, con sacos de stock si caben.
3. Después, ocupar menos ancho.

- **Si todo cabe entero, no se empata nada ni se dan opciones.**
- El corte no sigue el orden A, B, C: manda la lona. El orden alfabético es para el dibujo.
- Lo que comparte lona se corta junto.
- **El ancho del rollo lo dice la lona elegida** («… · 300 AN»). En remolques, sin ancho en el nombre es 250
  (`src/remolques/rollo.ts`); si no es de 250, el corte lo rotula («ROLLO DE 300») (Iván, 30/12/2026, AR2606153).
- **La lona que sale del rollo no lleva cuchilla en el orillo** (y = 0 o y = ancho del rollo). Lo que puede salir de un
  resto (sacos, cristales y piezas apartadas) sí la lleva, pero **suelta, a 5 mm de cada lado** (`rayaRestos.js`): así el
  operario puede borrarla sin llevarse las de al lado. En los faldones de acrílico el contorno va en ROTULADOR.
- **El disco no pasa dos veces por la misma recta**: las rayas comunes o pisadas se unen (`unirRectas.js`).
- Una raya recta a menos de **1 cm** del borde se estira hasta él y se quita (`estirarAlBorde.js`). Lo aplican
  puertas, toldos, remolques y piscinas; «Planos a corte» y Combursa, no. No se tocan los extremos donde empieza una curva o una raya inclinada.
- La bamba con onda va la última de su columna y con la onda hacia arriba, nunca contra otra pieza.
- **Sacos de stock:** un saco es 130 × 85 cm y sale de una tira de 260 × 85 (preferida, ahorra una costura) o de dos trozos de
  130 × 85. Margen de ±10 cm. No se recuperan medidas antiguas.
- El «REVÉS» o «DERECHO» del corte dice por qué cara se corta: los toldos de PVC por el revés, los baquetones por el derecho.

### Restos y opciones

**No se puede dar por hecho que el resto existe.** En puertas, toldos y cortinas, cuando algo puede salir de un resto se dan
las dos opciones, rotuladas y separadas:

- **Opción 1, todo en el rollo.** Es la principal y la que cuentan el cajetín y el aviso de stock.
- **Opción 2, con restos.** Solo si el rollo baja **al menos 30 cm**.
- Las dos llevan «CORTAR SOLO UNA DE LAS DOS OPCIONES». Tiene que verse que son el mismo corte. No se obliga a elegir en
  la web: elige el operario de la máquina.

Además:

- En puertas, los paños bajos van a restos solo si, **apilados todos juntos**, no llegan a medio ancho de rollo.
- En puertas, si no gasta más rollo, a restos va lo que menos lona ocupe.
- Las piezas de restos van aparte en el mismo DXF, con «CORTAR DE RESTOS». Las E.T. se apilan sin hueco.
- Remolques tiene sus propias opciones: tira empatada en dos o tira entera. Las tiras enteras de varios remolques que van
  aparte salen **apiladas en un solo resto**, no una por remolque (Iván, 30/12/2026, AR2606153).

## Dibujo y presentaciones

- **Se imprimen en A4 puertas, toldos y ganado.** Los remolques normales no: en ellos importa el espacio modelo.
- En lo que se imprime, el dibujo y su corte van **en la misma presentación**. Nada de hojas de corte o de notas aparte.
- Una presentación por puerta. Los toldos pequeños se juntan si se leen bien. Se llaman «PUERTA A», «TOLDOS A + B»…
- El dibujo, lo más grande posible. Si el corte es muy largo y el dibujo es alto, el corte va girado a la derecha; si el
  dibujo es ancho, va debajo. **Se gira la vista, nunca las piezas del modelo.**
- El corte del plano tiene que ser **el mismo que corta la máquina**. No se recoloca nada solo para que quede bonito.
- Las cotas se miden sobre la pieza y son cotas de verdad (`DIMENSION`). Van solo en el plano.
- El plano se escribe con `escribirDxfPlano` y lleva el cajetín TGM. Portanova conserva el de su plantilla.
- Los rótulos no se tocan entre sí ni pisan cotas o líneas de corte.
- En planos, DXF y cajetines, los nombres van en MAYÚSCULAS.

## «Planos a corte»: un DWG o DXF suelto

Convierte un plano hecho a mano en DXF limpio y CMT. El código está en `src/cmt/preparacion/`.

- La zona de corte la marca un rectángulo en la **capa 0** o el recuadro `CORTE` de la web. Sin marco no se genera nada.
- Solo importa lo que hay dentro. Lo de fuera no debe bloquear, pero si no se sabe situar un objeto, se dice: **nunca se da
  por «fuera» sin estar seguro**.
- No se genera ni se manda nada con decisiones pendientes.
- Una raya de la capa 0 que va **de un corte a otro** cierra un paño: la web para y pregunta «¿Cortar o es el orillo?»
  (`rayasCapa0.ts`). En el AR2606014 y el AR2606015 eran el corte de arriba de seis paños y la máquina no los cortó
  (Iván, 30/12/2026).
- Lo que está en el DWG pero no se corta va en una capa «No cortar» o fuera del marco. No se borra: el DWG es el registro.
- Los avisos normales salen como «Pasos dados» (`src/cmtPasosDados.js`), para que no parezcan fallos.
- Los textos conservan el giro **exacto** del plano. Al probar un cambio, compáralos uno a uno: ya salieron torcidos por leer
  datos repetidos del MTEXT (AR2605701).
- El redondeo del CMT imita al del robot antiguo porque es el probado en la máquina. No lo «mejores».
- Los lotes de Combursa van a la carpeta `COMBURSA` del año de la fecha del lote, no del año en que se mandan.

## Por producto

| Producto | Lo que más se olvida | Documentos |
| --- | --- | --- |
| Toldos PVC | Cuerpo y bamba se enganchan al tubo: el cuerpo lleva siempre su marca de abajo | `dxf-corte-pvc.md`, `modelos/bambalina.md` |
| Cortinas | Con ventana, de restos solo salen los laterales y la bamba | `modelos/cortina-pvc-corte.md` |
| Faldones | El acrílico y el cristal tienen reglas propias de orillo | `modelos/faldones-frontales.md` |
| Remolques | No comparten reglas de despiece con los toldos | `dxf-corte-remolques.md` |
| Puertas | Cada cliente tiene las suyas; no se copian entre clientes | `modelos/puertas.md` y `modelos/puertas-*.md` |
| System Dock | Las lonas pueden ir juntas en una presentación | `modelos/system-dock.md` |
| Ganado y embudos | Hay curvas que tocan el orillo y no se estiran | `modelos/remolque-ganado.md`, `modelos/embudo.md` |
| Piscinas | Sus opciones de corte no son las de restos | `modelos/piscinas-reglas.md` |
| Combursa | Se trabaja por lotes de varios rollos | `modelos/assa-combursa.md` |

En remolques, además **(taller)**:

- Los ollaos se cuentan sobre la lona hecha: laterales de atrás a delante; delante y detrás, de izquierda a derecha. Los fijos
  de las puntas no se mueven al adaptar una medida.
- Los empates van en la parte de atrás: el paño entero, delante.
- Si una cabeza baja hasta 20 cm más que los laterales, la oreja llega hasta abajo; si baja más, lleva recorte.
- Ante «baja X cm», pregunta con un dibujo qué paño baja. Ya se entendió al revés una vez (AR2605589).

En la plantilla de Portanova solo vale lo que está dentro del recuadro azul grande, y nunca lo tachado.

## Cómo se comprueba un cambio

1. Pruebas de lo que tocas, como dice `AGENTS.md`.
2. **Vuelve a generar el plano y el DXF** de un pedido real en `tmp/`. Pasar las pruebas no basta.
3. Convierte el plano a DWG con ODA, pásalo a imagen y **míralo** antes de enseñarlo. Un DXF suelto o un JSON no le sirven a
   Iván para revisar.
4. El DXF de máquina del ejemplo sale del recuadro `CORTE` del plano, igual que en la web.
5. Comprueba:
   - medidas totales y metros de rollo;
   - capas, sin nada rosa ni cotas en el DXF;
   - orillo: sin raya en la lona del rollo, y suelta en lo que puede salir de un resto;
   - giro y posición de los textos;
   - opciones bien separadas y rotuladas.
6. Si tocas `src/cmt/`, compara antes y después con muchos planos reales, no solo con el que fallaba.
7. Lo que se vaya a cortar lo revisa una persona en ZWCAD.

Si Iván pide dejar un ejemplo en `DXF PRUEBAS WEB`, va en la carpeta de su producto, nunca suelto en la raíz.

## Trabajar desde el Mac o desde un PC de la oficina

| | Mac | PC con ZWCAD |
| --- | --- | --- |
| Programar, calcular y generar DXF y CMT | Sí | Sí |
| Consultar RPS (solo `SELECT`) | Con la red de la empresa | Sí |
| Pasar DXF a DWG y al revés | Con ODA File Converter para macOS | Sí |
| «Abrir corte» y revisar en ZWCAD | No | **Sí** |

En el Mac hay que indicar dos rutas al arrancar la instancia aislada, porque la búsqueda automática de Arial es la de Windows.
Son las habituales; comprueba que existen:

```bash
ODA_FILE_CONVERTER="/Applications/ODAFileConverter.app/Contents/MacOS/ODAFileConverter" \
CMT_ARIAL_PATH="/System/Library/Fonts/Supplemental/Arial.ttf" \
bash .claude/skills/running-toldos-testar/start-isolated.sh
```

- Sin ODA, el plano sale en DXF 2018 en vez de DWG y no se pueden leer DWG.
- Con otra Arial, los textos del CMT pueden variar: compáralos antes de dar por bueno un cambio.
- Algunos scripts de `scripts/` llevan rutas de Windows.
- Cuando algo necesite ZWCAD, déjalo escrito para el PC: pedido, archivo y **qué hay que mirar**.

## Mantener esta guía

Cuando Iván corrija un plano o decida una regla de corte, apúntala **aquí o en el documento del producto, en el mismo
cambio que el código**. No basta con la memoria del agente: solo la ve ese equipo.

- Escribe la regla vigente y sustituye la anterior; no acumules historia.
- Pon el pedido que la motivó si ayuda a entenderla.
- No apuntes estados que caducan («falta desplegar») ni claves.

## Dónde está cada cosa

| Tema | Documento | Código |
| --- | --- | --- |
| Flujo del DWG | `flujo-corte-dwg.md`, `plan-flujo-corte-dwg.md` | `src/flujoDwg/` |
| Corte de toldos | `dxf-corte-pvc.md`, `corte-lona-servidor.md` | `src/domain/corteLona/` |
| Corte de remolques | `dxf-corte-remolques.md` | `src/remolques/corte/` |
| Corte de puertas | `modelos/puertas.md` | `src/puertas/corte.ts`, `opcionesRestos.ts`, `planoTaller.ts` |
| Corte de piscinas | `modelos/piscinas-reglas.md` | `src/piscinas/corte.ts` |
| CMT y planos sueltos | `src/cmt/README.md` | `src/cmt/` |
| Envío a las máquinas | `corte-maquina.md` | `src/corteEnvios.js` |
| ODA en el servidor | `despliegue-oda.md` | `src/odaConverter.js` |
| Vista del CAD en la web | — | `src/cadPaginas/` |

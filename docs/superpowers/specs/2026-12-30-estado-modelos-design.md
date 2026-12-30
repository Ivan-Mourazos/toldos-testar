# Estado de los modelos: qué está listo, qué falta y respuestas desde la web — diseño

Fecha: 30/12/2026. Pedido por Iván ese día: saber qué modelos están listos «en teoría», cómo indicarlo y que
la gente vea qué dudas o cosas faltan. Aprobó las marcas en el selector de modelo y que se pueda apuntar la
respuesta desde la web.

## 1. Qué se quiere

- Quien elige un modelo ve si tiene algo pendiente.
- Cualquiera de la oficina ve qué falta y qué hace la web mientras tanto.
- La respuesta se apunta en la web, con nombre y fecha. **Ninguna respuesta cambia un cálculo:** la revisa Iván y
  después se programa.

Fuera de alcance: correos, avisos a CoordinaOT, adjuntar fotos, permisos con contraseña y bloquear pedidos.

## 2. Cuándo está listo un modelo

Listo = medidas, reserva, formulario, PDF y corte (si lo lleva) revisados, y ninguna cosa pendiente propia.

| Estado | Cuándo | Cómo se ve en el selector |
|---|---|---|
| Listo | No tiene nada pendiente | Sin marca |
| Con algo pendiente | Tiene al menos una duda o algo que falta | «1 cosa pendiente», «2 cosas pendientes» |
| En estudio | Todavía no está en la web (hoy, Carpas) | No sale en el selector, solo en la página |

El estado se calcula contando lo pendiente. No se escribe a mano, para que no se quede viejo.

## 3. Qué es una cosa pendiente

| Dato | Ejemplo |
|---|---|
| Modelo | Iris |
| Tipo | `duda` (hay que contestarla) o `falta` (la web aún no lo hace) |
| Pregunta | Si las diagonales salen cortas, ¿el ancho sale de ellas o del hueco medido? |
| Mientras tanto | Usa las diagonales |
| Respuesta | Texto, quién la apunta y fecha |

Recorrido de una duda:

1. **Abierta.** Se ve en el selector y en la página.
2. **Contestada.** Alguien apunta la respuesta. Sigue contando como pendiente, con el texto «Contestada, falta revisarla».
3. **Aprobada.** Iván la da por buena: «Aprobada, falta aplicarla». Si no le vale, la devuelve a abierta con una nota.
4. **Cerrada.** Está aplicada en la web, o Iván la cierra porque la web ya lo hace así. Deja de contar y queda en
   «Cerradas», con su historial.

Una `falta` va de abierta a cerrada.

## 4. Pantallas

### Selector de modelo
- Menú de inicio y ventana «Añadir toldo»: texto pequeño bajo el nombre, solo si hay algo pendiente. En la ventana
  se quitan los iconos verdes de «Completo» y su leyenda: lo listo no lleva nada.
- Al pasar el ratón por ese texto, o llegar con el teclado, sale un recuadro con las cosas pendientes, numeradas.
  Con más de tres, dice cuántas quedan. Al final dice dónde: «Pulsa para contestarlas en Estado de los modelos» (Iván, 30/12).
- Pulsar el texto abre la página en ese modelo, ya desplegado; desde «Añadir toldo», en otra pestaña del navegador, para no
  perder el pedido a medias. Es un botón aparte del modelo, que sigue abriendo el pedido.
- En Puertas, la marca va en el cliente (Alvarellos, Puertas Luz…).
- Al pie, un enlace «Estado de los modelos». Pulsar un modelo sigue abriendo el pedido, también si tiene algo pendiente.

### Página «Estado de los modelos»
- Se abre desde ese enlace y con `?herramienta=modelos`. No añade otra pestaña a la barra.
- Una lista por producto, con los filtros «Con algo pendiente» (al entrar), «Todos» y «Listos», y un buscador.
- Al desplegar un modelo salen sus cosas pendientes numeradas: la pregunta y qué hace la web mientras tanto.
  No se indica quién tiene que contestarlas (Iván, 30/12).
- «Responder» abre un campo de texto. El nombre de quien la apunta es el de «Soy».
- «Apuntar una duda» en cada modelo: solo la pregunta.
- Iván ve además «Dar por buena», «Volver a preguntar» y «Cerrar», y arriba «3 respuestas por revisar» si las hay.

«Soy» no es una contraseña: ordena el trabajo, no lo protege. Todo queda en el historial y se puede deshacer.

### Dentro del pedido
Nada. El boceto llevaba una línea en la tarjeta, pero sería un recordatorio fijo, e Iván pidió el 16/12 que los avisos
salgan solo por un motivo concreto. Los avisos que ya da cada cálculo no cambian.

## 5. Datos

- **Lista de partida en el repositorio:** `src/estadoModelos/pendientes.json`, con un identificador fijo por cosa
  (`Q-I12`…). Sustituye a `src/domain/modelReadiness.js`.
- **Lo que escribe la gente, en el servidor:** `estado-modelos.json` y su historial, en la carpeta de la Configuración.
  Esa carpeta ya entra en la copia de seguridad diaria.
- **Al leer se juntan por identificador.** Del repositorio salen la pregunta y el «mientras tanto»; del servidor, las
  respuestas y las dudas nuevas. Por eso:
  - una duda nueva puesta por un agente aparece al desplegar;
  - al aplicar una respuesta, el mismo cambio marca la duda como cerrada en el repositorio y se cierra sola al desplegar;
  - desplegar nunca borra una respuesta.
- Cada cosa lleva su versión. Si dos personas contestan a la vez, la segunda ve la respuesta de la primera antes de
  guardar y no pierde lo que ha escrito.

Rutas: `GET /api/estado-modelos`, `POST /api/estado-modelos` (duda nueva) y `PUT /api/estado-modelos/:id` (responder, dar
por buena, devolver, cerrar, reabrir). Mismo patrón que las fichas de clientes de remolques
(`src/remolquesClientesStore.js`). Un agente lee las respuestas con el `GET`.

`docs/modelos/dudas-abiertas.md` sigue siendo el expediente técnico. A esta lista solo pasa lo que alguien de la oficina
o del taller puede contestar, escrito en castellano llano y sin nombres internos.

## 6. Si algo falla

- El servidor no da la lista: el selector funciona igual, sin marcas. La página dice que no se ha podido leer y ofrece
  reintentar.
- El fichero está roto: se enseña la lista del repositorio, se avisa y no se guarda encima.
- Textos de hasta 1.000 caracteres, que se pintan siempre como texto.

## 7. Lista de partida

Sale de los expedientes. **Antes de publicarla se repasa con el código y la revisa Iván.**

| Producto | Pendiente |
|---|---|
| Iris | Ancho con diagonales cortas (oficina); motor solar en el tubo de 70 (taller) |
| Cambio Iris | Con la ventana hasta arriba, si se enrolla cristal o PVC (taller) |
| Antica | 17 preguntas para el encargado de taller, repasadas con el configurador del 16/12 |
| Puertas Luz | Franja lateral de 60 mm, y 150 solo si lo pide el pedido (oficina) |
| Alvarellos | Tope de 120 cm entre tubos (cliente); E.T. con otros diámetros (taller) |
| Puertas TGM | Ancho de la E.T. con Ø50 y contraste del enrolle con un rollo real (taller) |
| Cortinas de lona | Cuándo se pide riel nuevo; empate y ancho útil de cada bobina (oficina) |
| Remolque de ganado | Puerta MFI y rebajes; posición de velcros y hebillas (taller) |
| Lona Piscina | Paño estrecho, 15 cm de cinta y material de stock (Jaime y Alberto); curvas y escalera romana, a mano |
| Combursa | Vistas de confección que faltan y referencias que siguen a mano (Iván y Jaime) |
| Carpas (en estudio) | 21 preguntas para Alberto |

Listos en teoría: el resto de toldos y trabajos de tela (también los faldones, contestados el 03/11), Embudos, System Dock, Portanova, Araujo, Santa Pau, Belts Vigo,
Remolque y Baquetón. La enrollable sencilla de Belts Vigo sigue a mano y no cuenta como pendiente.

## 8. Comprobaciones

- Pruebas del almacén: juntar repositorio y servidor, no perder respuestas al desplegar, dos personas a la vez, fichero
  roto y textos no válidos.
- Prueba de que cada modelo de la lista existe en el selector y de que todos los del selector tienen estado.
- Pruebas del selector y de la página, también sin servidor.
- Capturas en claro y oscuro a 1280×720 y 1600×1000 en la instancia aislada.

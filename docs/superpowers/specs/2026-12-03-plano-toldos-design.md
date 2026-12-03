# El plano que manda en toldos: dónde está, qué pasa si falta y la estructura aparte

03/12/2026. Comité Codex + Claude tras el AR2605844; decisiones de Iván al final. Solo **toldos** en estas fases; puertas y remolques se igualan después («igual en todos»).

## Qué pasó (AR2605844)

Jaime guardó para revisión; la web escribió `Oftecnica\2026\AR2605844 (plano).dwg` y lo apuntó en `corteConfirmado`. Después cambió el corte y ese archivo desapareció. Solo queda `2026\TOLDOS\AR2605844.dwg`, la plantilla de la oficina (sin recuadro CORTE). La pantalla seguía ofreciendo «Generar» y «Mandar», que fallan con «No está el plano revisado…».

Puntos frágiles (comprobados en el código):
- `corteConfirmado.plano` es una ruta absoluta; todas las lecturas (`flujo.ts` corteDelDwg, enlacesRevisado, planosDelDwg; `produccion.js` prepararPlanoProduccion) se paran si no está. Nadie busca por nombre ni huella.
- `/borrador/estado` da `revisado = Boolean(review.corteConfirmado)` sin mirar el disco (`server.js` ~525); `pasoCorteEditable` (`flujoCorteDwg.tsx`) no conoce «falta».
- `archivoModificadoAMano` trata un archivo ausente como «sin cambios» (`cadPaginas/cambiosManuales.ts` ~104-110): regenerar no avisa de que se pierden retoques.
- Al sustituir no queda copia del plano anterior.
- Si fallan las presentaciones, el `-1.pdf` sale con la hoja de telas y un aviso con el error en bruto (`server.js` ~1892-1896).
- `antesDeMandar` acepta un booleano genérico para mandar un corte cambiado (`flujo.ts` ~590-603).

## Fase 1 — La pantalla dice la verdad

- `/borrador/estado` (toldos) añade `planoRevisado: 'ok' | 'falta' | 'cambiado' | 'inaccesible'` por plano: `existeFichero` sobre cada plano de `corteConfirmado`, y `cambiado` si su sha256/mtime/size difieren de `archivosEscritos` (barato, sin ODA). `inaccesible` = carpeta de red no disponible (distinguirlo de «falta»).
- El cliente (`pasoCorteEditable`, ficha `ReviewOrderDetail`, `ProduccionPedido`) muestra en la ficha una línea fija **«Plano del corte: `<ruta de red>`»** con su estado, botón «Abrir en ZWCAD» y «Copiar ruta».
- Con `falta`/`inaccesible`: «Pasar a producción», «Generar PDF» y «Mandar corte» desactivados, con el motivo en el propio botón/título. Aviso corto arriba: «Falta el plano del corte de AR…. Búscalo o regenéralo.»
- «Regenerar corte» con el plano ausente avisa: «Falta el DWG guardado. Un corte nuevo no recupera los retoques de ZWCAD.» (`cambiosManuales.ts`: ausente ≠ sin cambios).
- Si hay `corteConfirmado` y fallan las presentaciones del CAD, **no se escribe** el `-1.pdf` conjunto ni se pasa a producción: aviso «No se ha podido sacar el plano del CAD en el PDF. Avisa a informática.»; detalle técnico al registro del servidor.
- **Corte cambiado tras aprobar** (decisión de Iván): al mandar, si la huella del corte no es la aprobada → opción principal **«Volver a revisión»**; excepción **«Mandar igual»** sin motivo (Iván, 03/12: «no hace falta el motivo»), que queda apuntado (quién y cuándo) y ligado a la huella mostrada (si el DWG vuelve a cambiar entre la pregunta y la confirmación, se pregunta de nuevo). Se quita el «sí» genérico. La vuelta por CoordinaOT aprobada después del último cambio sigue valiendo. Un cambio solo en presentaciones/cajetín (sha256 distinto, huella del corte igual) solo avisa de que el PDF hay que rehacerlo.

## Fase 2 — Buscar plano / Usar este DWG / copias

- `buscarCandidatos(orderCode)` en `flujoDwg/flujo.ts`: `AR…*.dwg` (y `.dxf`) en `{año}`, `{año}\TOLDOS` y borradores; no recorre toda la red. Por cada uno: nombre, carpeta, fecha, si tiene recuadro CORTE válido (`corteDelPlano`) y si su huella coincide con la confirmada.
- Ventana **«Buscar plano»**: tabla corta (archivo · carpeta · fecha · «sirve para el corte sí/no») con vista previa del corte. **«Usar este DWG»** solo con recuadro CORTE válido y sin objetos no convertibles; si no: «Este DWG no tiene recuadro CORTE: no vale para el corte.» Con varios candidatos decide el técnico; nunca se elige solo.
- Usar = **copiar** a la ruta que manda (sin mover ni borrar el original), guardar antes copia del que hubiera, actualizar `corteConfirmado` (huella, por, fecha, archivosEscritos) y dejar nota en el pedido. Si la huella coincide con la aprobada se conserva la aprobación; si no, vuelve a revisión (regla de la fase 1).
- **Copias** en `{año}\.anteriores\AR… (plano) AAAA-MM-DD HHMMSS.dwg` (nombre que no pisa otro): al guardar para revisión **y** antes de sustituir. «Planos a corte» ya omite carpetas con punto (comprobarlo con prueba). Botón «Recuperar la última copia» en «Buscar plano» si existe.
- **Ruta para toldos nuevos** (decisión de Iván): `Oftecnica\{año}\TOLDOS\AR… (plano).dwg`. Solo toldos: **no** cambiar `corteLonaPlanoDirectory` (la comparten puertas, remolques y ASSA); añadir `TOLDOS` donde toldos calcula su carpeta (`flujo.ts` prepararRegeneracion/alGuardarEditable, `server.js` ~1582). Los pedidos ya guardados conservan la ruta apuntada. `negarPlanosAjenos` y «Planos a corte» deben seguir funcionando (pruebas).

## Fase 3 — PDF de la estructura aparte

- En la ficha: **«Ver / imprimir estructura»** y **«Guardar PDF de estructura»**, disponibles aunque falte el plano. Solo genera e imprime: sin reservas, sin bot, sin tocar estado.
- Contenido: las hojas de estructura de la entrega (`buildOrderPlanteamientoPdf` sin `cad`; el generador ya separa estructura y telas, `planteamientoPdf.js` ~374). Solo cambio de tela → «Esta entrega solo lleva tela».
- Nombres: en planteamientos `AR…-1 (estructura).pdf` (siguientes `-2`…); en la carpeta del año la 1.ª sin sufijo `AR… (estructura).pdf`, siguientes `AR…-2 (estructura).pdf` (regla `codigoAnual`, `entregas.js`). Rehacer la misma entrega sustituye. Comprobar que `entregasRps.js` no los cuenta como entregas.
- El `AR…-1.pdf` conjunto y `{año}\TOLDOS\AR….pdf` (ficha editable) no cambian.

## Caso añadido el 03/12: PDF impreso a mano que ocupa el número

En el 5844, a las 8:50 alguien dejó en `RPS\VENTAS\PLANTEAMIENTOS\2026` `AR.26.05844-1.pdf` (el planteamiento de la web impreso a PDF desde el navegador, sin datos adjuntos) y `AR.26.05844-10.pdf` (la presentación A4 del DWG impresa desde ZWCAD). `catalogoEntregas` cuenta el `-1` como entrega «Excel antiguo», así que la web pasó el pedido a la entrega 2 (plano `AR2605844-2 (plano).dwg`). Si en «Pasar a producción» se elige «sustituir la entrega 1», `necesitaPrepararDestino` responde `needsPrepararEntrega` y sale «Esta entrega necesita preparar su corte…», aunque el corte esté al día.

En la fase 1: en la ventana de entrega, un PDF «Excel antiguo» con fecha posterior a la creación del pedido en la web se marca como «PDF guardado a mano hoy: ¿es este mismo pedido?» y, si se elige sustituirlo, la web debe explicar en llano qué pasa con el corte (no «prepara su corte» sin más). Además, el aviso de `needsPrepararEntrega` (`salidaPedido.ts`) debe decir qué entrega tiene preparada el corte y cuál se eligió.

## Fuera de estas fases

PDF solo de presentaciones; elegir un DWG del PC; igualar en puertas y remolques.

## Pruebas

TDD. `flujo.test.ts`: plano falta / inaccesible / cambiado / solo presentaciones; candidatos (movido a TOLDOS, «Guardar como», plantilla sin CORTE, dos candidatos, copia exacta por sha256); copias `.anteriores`; «Mandar igual» con huella que cambia entre pregunta y confirmación; ruta TOLDOS solo en toldos. Rutas de server y nombres de PDF de estructura con y sin entrega. Batería de AGENTS.md antes de subir. Capturas en claro y oscuro (1280×720 y 1600×1000) de la ficha en cada estado y de la ventana «Buscar plano».

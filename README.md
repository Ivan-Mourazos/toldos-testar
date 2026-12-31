# Toldos Testar

Nueva app web para sustituir el Excel de planteamientos de toldos.

## Revisión y mejora de modelos

La [guía de trabajo para agentes](./docs/guia-revision-modelos.md) define cómo
contrastar manuales, configuraciones, despieces y referencias RPS, y mejorar
formularios, parámetros y dibujos con Oficina Técnica. Incluye una
[plantilla de expediente](./docs/modelos/PLANTILLA.md) y el
[seguimiento de todos los modelos](./docs/modelos/README.md).

## Desarrollo

Requisitos:

- Node.js `>=22.18.0` (el servidor carga ficheros `.ts`); se recomienda Node 24 para nuevas instalaciones.
- pnpm `12.31.0` (pnpm cambia solo a la versión que fija `packageManager`).

```bash
pnpm install --frozen-lockfile
pnpm dev
```

El servidor de desarrollo usa `http://127.0.0.1:4400` salvo que `.env` defina
otros valores para `HOST` o `PORT`.

HERA está habilitado con `pnpm dev` y en la configuración PM2 de producción
(`ENABLE_HERA=true`). Fuera de PM2, producción requiere definir explícitamente
esta variable. Se conservan la revisión y los bloqueos por datos pendientes.

Las puertas están activas también en producción desde el 24/10/2026 (PM2 define
`ENABLE_PUERTAS=true`). Con `ENABLE_PUERTAS=false` se pausan: no sale su pestaña
ni su filtro en Pedidos y el servidor no atiende `/api/puertas`.

Las piscinas están activas desde el 22/12/2026, también en producción. Con
`ENABLE_PISCINAS=false` se pausan igual que las puertas. Al pasar a producción
dejan un XLS por OF en la carpeta de subida de RPS, como los toldos; con
`ENABLE_PISCINAS_RESERVA=false` la reserva solo se simula y la web lo avisa.

Las rutas antiguas `/api/export` y `/api/export/save` se conservan para pruebas
de desarrollo, pero PM2 las desactiva. La aprobación de una revisión no genera
archivos: la generación se ejecuta después, mediante un botón separado.

La base actual contiene:

- interfaz para pedido con N toldos;
- catálogo inicial extraído del Excel actualizado;
- contrato de reserva compatible con `materiales-ot`;
- motor de reglas preparado para migrar cálculos por modelo sin copiar el Excel celda a celda.

## Flujo de revisión

El pedido no se envía directamente a producción:

- `Guardar borrador` (Toldos y Remolques) deja un pedido a medias en el servidor, uno por número de
  pedido, para seguirlo desde cualquier puesto. Sale en Pedidos › «Borradores» para todos, no cuenta
  como pendiente ni va a CoordinaOT, y desaparece al guardarlo para revisión o con «Descartar
  borrador». Se guarda en la carpeta de borradores de Configuración (`DRAFTS_DIRECTORY`).

- `Guardar para revisión` crea únicamente `PEDIDO.pdf` en la carpeta TOLDOS compartida. El PDF muestra los paneles del formulario e incorpora internamente los datos editables para que la bandeja pueda volver a abrir el pedido.
- La pestaña `Revisión` muestra esa bandeja a todos los puestos. Reproduce el mismo formulario de Pedido en solo lectura y una vista previa paginada del planteamiento.
- `Aprobar` guarda el estado `APPROVED` dentro del mismo `PEDIDO.pdf` y lo mueve a la lista `Aprobados`. No genera reservas, archivos RPS ni `PEDIDO-1.pdf`.
- En un pedido `APPROVED`, `Generar archivos` crea `PEDIDO-1.pdf` en Planteamientos y un `.xls` de reserva por cada OF en Subida de material. En la carpeta anual TOLDOS sustituye el borrador por el mismo planteamiento definitivo con el nombre `PEDIDO.pdf`; el documento conserva adjuntos los datos necesarios para reabrirlo desde la web. Si algún archivo existe, pide confirmación antes de sustituirlo y después conserva en la ficha la fecha, el autor y las rutas generadas.
- Cuando RPS procesa los archivos, la web recupera las reservas desde `procesados` y los PDF desde el histórico anual de RPS. La ficha permite alternar entre el PDF y una tabla de cada reserva sin duplicar los archivos.
- `Corregir en Pedido` carga los datos en el formulario editable. Los pedidos aprobados también se pueden reutilizar como base sin modificar el PDF histórico.
- Un pedido modificado y guardado de nuevo vuelve siempre a estado pendiente de revisión.

Mientras la aplicación todavía se use de forma local, `Guardar para revisión`
guarda `PEDIDO.pdf` en TOLDOS: paneles compactos que reproducen los datos
visibles de cada toldo, su estado y las medidas calculadas de frente/salida de tela,
sin desglose de materiales ni archivos de producción. Lleva la
marca `BORRADOR PARA REVISION - NO PRODUCCION` y no guarda ni envía archivos a RPS.

La implementación HERA todavía es provisional: en desarrollo genera el mini
planteamiento dimensional, señala que debe completarse en CAD y reserva
la tela y el anillo de cadena cuando coinciden color y medida con una referencia
verificada. Sin color o sin referencia exacta, queda pendiente de revisión con
compras y se bloquea la generación definitiva. La investigación está documentada en
`docs/rps-hera-evidence.md` y `docs/modelos/hera.md`. La activación solicitada
permite este alcance parcial; el despiece completo sigue pendiente.

### Parámetros de toldos: versiones por modelo y dibujos

Cada modelo de Parámetros (y lo común de los trabajos de tela) tiene su versión e historial. Se guarda
con la barra de su ficha: quién guarda es el «Soy» y el motivo es opcional; el historial de arriba, el
del modelo que se ve, dice solo qué cambió («Margen de caída: 45 → 50», «Dibujo «Plano» añadido»).
Solo hay conflicto si otro puesto guardó ese mismo modelo. Por debajo:
`PUT /api/rule-parameters/models/:modelo` y `GET /api/rule-parameters/history?scope=:modelo`
(`PUT /api/rule-parameters` sigue para pestañas abiertas con la web anterior). El fichero
(`rule-parameters.json`) sigue guardando solo lo que difiere del código y la versión de todo el
fichero; el de antes se lee tal cual y su historial se reparte por modelo al leerlo; el primer
guardado escribe el formato nuevo de una vez. Un fichero que no se puede leer no se sobrescribe.

En cada modelo, «Dibujos» enseña «Lo que sale hoy» (el dibujo de la web de cada variante, hecho por el
mismo código que el PDF con un toldo de ejemplo, y el dibujo del taller que lo sustituye) y los
dibujos del taller, cada uno «Solo a mano» o «Automático cuando…» con condiciones de valores reales
del modelo. En la tarjeta del toldo, «Dibujo de confección» deja elegir un dibujo del taller o un
trabajo especial, y «Automático (sale: …)» dice cuál sale. Precedencia en el PDF: imagen del toldo,
elegido a mano, automático del taller, dibujo de la web.

Prueba aislada: `TOLDOS_ISOLATED_URL=http://127.0.0.1:4312 node scripts/test-dibujos-e2e.mjs`.
Usa `ISOLATED_DIR="$PWD/tmp/dibujos-codex" PORT=4312 FAKE_COORDINA_PORT=4322` al arrancar la aislada;
las capturas quedan en `tmp/ui-audit/codex-dibujos/`.

### Fichas de cliente de remolques

En Parámetros › Remolques › Clientes hay una ficha por cliente real, con sus códigos de RPS y lo
habitual (perfil, recogidas y su recogida propia, ventana, rotulación, material, sesgo detrás,
cremallera del 9, extras de baquetón, observaciones fijas y medidas habituales con sus ollaos). Al
obtener un pedido de RPS de uno de sus códigos, los campos vacíos se rellenan con la ficha y llevan la
marca «del cliente»; si el largo × ancho coincide con una medida habitual, los ollaos salen a medida.
«Guardar en la ficha del cliente», en cada elemento, guarda lo que tiene distinto. Las fichas viven en
`REMOLQUES_CLIENTES_FILE` (por defecto, junto a los parámetros de remolques); la primera vez se crean
solas con lo que había por cliente en los parámetros.

Cada ficha se guarda sola, con su botón «Guardar»: quién guarda es el «Soy» y el motivo es opcional.
Cada ficha tiene su versión (solo avisa de conflicto si otro puesto guardó **esa** ficha antes) y su
historial, que dice solo qué cambió («Medida 220 × 130 de lona nueva», «Recogida detrás: — → Goma»,
«Códigos de RPS: + 099991»…) y permite «Cargar esta versión». Los cambios sin guardar de una ficha se
quedan al pasar a otra (la lista los marca). Crear y quitar una ficha se guardan al momento. Los
parámetros generales de remolques y los de toldos se siguen guardando todos a la vez, con quién y motivo.

### Buscador de remolques

En Pedidos, junto a «Generados», «Buscar remolques» abre un buscador sobre todos los pedidos de
remolques guardados en la carpeta interna (todos los años, también los pasados de la web vieja; los
que solo existen como PDF en las carpetas compartidas no entran). Filtra cada elemento por texto libre
(pedido, cliente, OF u observaciones), cliente (por nombre, por el código de cliente de RPS —«001300»
o «1300»— o por el nombre de su ficha, que saca los pedidos con cualquiera de sus códigos), tipo, perfil, recogida
(delante, detrás o cualquier lado), medidas con margen (± 5 cm si no se pone otro), radios, aguas,
chaflán, ventana, rotulación, bastilla de enfundar, detrás distinto, material, estado y fechas. Sale
una fila por elemento, del pedido más nuevo al más antiguo (500 como mucho, con aviso); al pulsarla se
abre el pedido con ese elemento elegido, y desde ahí «Corregir» o «Reutilizar datos» como siempre. Por
debajo es `POST /api/remolques/buscar` con los filtros en JSON.

El código de cliente de RPS va en el pedido (`clienteRps`) cuando sus elementos se traen con «Obtener
de RPS»; «Corregir» lo conserva. Los pedidos guardados antes del 02/10/2026 lo reciben con el comando
del paso 7 de «Despliegue Linux con PM2»; los que no lo tienen se siguen encontrando por el nombre escrito.

## Configuración de carpetas

Las cuatro rutas se administran desde la pestaña `Configuración` y se guardan en el servidor para todos los usuarios:

- Pedidos para revisión (TOLDOS).
- Planteamientos generados (`PEDIDO-1.pdf`).
- Subida de material (un `.xls` por OF).
- Histórico de planteamientos RPS (solo lectura, después del procesado).

Además, dos carpetas internas del servidor (no compartidas): la de los pedidos de remolques
guardados (`REMOLQUES_REVISION_DIRECTORY`) y la de los borradores de toldos y remolques
(`DRAFTS_DIRECTORY`, paso 08). Sin la de borradores la web funciona igual, pero no se pueden guardar
borradores.

Se admite el marcador `{YYYY}`, que se sustituye por el año extraído del pedido. El interruptor de generación no afecta a la aprobación web: aunque esté desactivado se pueden guardar y aprobar pedidos, pero no generar el PDF definitivo ni los Excel. Los valores de `.env` sirven únicamente como configuración inicial.

La configuración guardada por la pestaña `Configuración` se conserva en el
archivo indicado por `WORKFLOW_SETTINGS_FILE` y prevalece sobre las semillas de
`.env` en los arranques posteriores. En Linux ese archivo debe quedar fuera del
repositorio y en una ruta persistente con permisos para el usuario de la
aplicación.

El mapa inicial del Excel está en `docs/excel-map.md`.
Las decisiones de producto están en `docs/product-decisions.md`.

## Despliegue Linux con PM2

Pasos esenciales para un servidor que ya dispone de Node 24, pnpm, PM2, proxy y
usuario de servicio.

La aplicación no tiene autenticación. Debe publicarse únicamente en la red
interna o detrás del sistema de acceso que ya utilice IT.

### 1. Preparar rutas

Usar rutas Linux montadas; no configurar unidades Windows ni rutas UNC:

- `/mnt/toldos/oficina-tecnica`
- `/mnt/toldos/rps`
- `/mnt/rps/ventas/planteamientos` para el histórico de PDF de RPS
- `/var/lib/toldos-testar` para la configuración persistente y los parámetros de
  cálculo comunes a todos los puestos (`rule-parameters.json` y su historial)
- `/var/lib/toldos-testar/remolques-pedidos` para los pedidos de remolques guardados (carpeta
  interna: un JSON por pedido, pendiente o generado; incluirla en la copia de seguridad)
- `/var/lib/toldos-testar/borradores` para los borradores de toldos y remolques (carpeta interna:
  un JSON por pedido a medias; incluirla en la copia de seguridad)

El usuario que ejecuta PM2 debe poder leer, crear y renombrar archivos en los
dos montajes de entrada. En el histórico de planteamientos basta con permiso de
lectura. PM2 debe arrancar después de que estén disponibles.

### 2. Configurar `.env`

En `/webs/toldos-testar`:

```bash
cp .env.production.example .env
chmod 600 .env
```

Ajustar servidores, montajes y credenciales reales:

```dotenv
NODE_ENV=production
HOST=127.0.0.1
PORT=4400

ENABLE_HERA=true
ENABLE_LEGACY_EXPORTS=false
ENABLE_FILE_WRITES=true

REVIEW_DIRECTORY=/mnt/toldos/oficina-tecnica/{YYYY}/TOLDOS
PLANTEAMIENTOS_DIRECTORY=/mnt/toldos/oficina-tecnica/{YYYY}/TOLDOS
RPS_UPLOAD_DIRECTORY=/mnt/toldos/rps
RPS_PLANTEAMIENTOS_DIRECTORY=/mnt/rps/ventas/planteamientos/{YYYY}
# Hoja de taller de remolques: copiar aquí los valores de RUTA_PLANTEAMIENTOS y RUTA_OFICINA_TECNICA
# del .env de la web vieja de remolques; a la de oficina técnica se le añade /{YYYY}.
REMOLQUES_PLANTEAMIENTOS_DIRECTORY=
REMOLQUES_OFICINA_TECNICA_DIRECTORY=
# Pedidos de remolques guardados (carpeta interna, no la compartida).
REMOLQUES_REVISION_DIRECTORY=/var/lib/toldos-testar/remolques-pedidos
# Borradores de toldos y remolques (carpeta interna, no la compartida).
DRAFTS_DIRECTORY=/var/lib/toldos-testar/borradores
WORKFLOW_SETTINGS_FILE=/var/lib/toldos-testar/workflow-settings.json
RULE_PARAMETERS_FILE=/var/lib/toldos-testar/rule-parameters.json
REMOLQUES_CLIENTES_FILE=/var/lib/toldos-testar/remolques-clientes.json

DB_SERVER=<SERVIDOR_SQL>
DB_PORT=1433
DB_USER=<USUARIO_LECTURA>
DB_PASSWORD=<CONTRASENA>
DB_DATABASE=RPSNext
DB_COMPANY=001
```

Usar `HOST=0.0.0.0` únicamente si se publica el puerto directamente dentro de
una VLAN controlada. Con proxy local, conservar `127.0.0.1`.

El JSON de `WORKFLOW_SETTINGS_FILE` prevalece sobre las rutas y el interruptor
de escritura de `.env` cuando ya existe. [ecosystem.config.cjs](./ecosystem.config.cjs)
activa HERA y mantiene bloqueadas las exportaciones antiguas.

### 3. Publicar y arrancar

Con el código situado en `/webs/toldos-testar`:

```bash
cd /webs/toldos-testar
pnpm install --frozen-lockfile
PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright-core install chromium
pnpm build
pnpm deploy:check
pnpm deploy:smoke
pnpm pm2:start
pm2 save
```

`ecosystem.config.cjs` ejecuta una sola instancia `fork`. No debe cambiarse a
cluster porque la configuración persistente y los archivos son compartidos.

La hoja de taller de remolques la hace el propio servidor con un Chromium sin ventana
(`playwright-core`, WebGL por SwiftShader; Chrome for Testing se instala en
`~/.cache/ms-playwright`). La primera vez en un servidor nuevo hacen falta además sus
librerías: `PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright-core install --with-deps chromium` (como root).
La variable `PLAYWRIGHT_SKIP_BROWSER_GC=1` va en todas las órdenes de instalación: evita que Playwright
borre los navegadores de otros proyectos del servidor (n8n, CoordinaOT). El paso
`PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright-core install chromium` del despliegue es idempotente y
rápido si ya está. `deploy:check` comprueba que está instalado y arranca, y `deploy:smoke` hace una hoja
de verdad. Chromium vive fuera del proceso de Node: el límite de memoria de PM2 no lo cuenta.

En los ratos libres deja abierta una página con el 3D ya montado, para que la siguiente hoja no espere a montarlo. Se
prepara al arrancar la web y después de cada PDF, y mientras espera ocupa memoria de Chromium. Si al servidor le
faltara, `HOJA_PREPARADA=0` en el `.env` y `pnpm pm2:reload` la quitan: las hojas salen igual, solo que más despacio.

Tras el primer arranque, revisar las tres rutas en `Configuración`. La generación
de archivos solo debe activarse cuando sus permisos estén comprobados.

### 4. Comprobar

```bash
curl -fsS http://127.0.0.1:4400/api/health | jq .
curl -fsS http://127.0.0.1:4400/api/catalog | jq -e '.features.heraEnabled == true'
curl -fsS -H 'Accept: text/html' http://127.0.0.1:4400/ -o /dev/null
```

Si se habilita la generación de archivos, `/api/health` debe devolver
`productionReady: true`, `simulationMode: false` y `fileWritesEnabled: true`.
Esto no es necesario para guardar o aprobar revisiones y no sustituye la prueba
de permisos sobre los montajes ni la comprobación del acceso a SQL.

### 5. Actualizar

```bash
cd /webs/toldos-testar && bash scripts/desplegar.sh
```

Hace lo mismo que antes (comprobar que no hay commits locales, `git pull --ff-only`,
dependencias y Chromium solo si cambió el lockfile, tipos, build, `deploy:check`,
`deploy:smoke`, `pm2:reload`, y `pm2 save` solo si cambió `ecosystem.config.cjs`), pero sin dejar la web en blanco: compila en
`dist-a` o `dist-b`, la que no está sirviendo, pasa las comprobaciones sobre ella con la web en
pie y solo al final apunta `.dist-activa` a la nueva y recarga. Antes `vite build` vaciaba
`dist/` con la web en marcha. Conserva además los ficheros de la versión anterior de los
últimos 7 días, para que quien tenga la web abierta no se quede con errores. Si algo falla,
sigue la versión de antes. Para volver atrás: `echo dist-a > .dist-activa && pnpm pm2:reload`
(la otra carpeta).

Sale una línea por paso con lo que tarda. La salida completa queda en
`/tmp/desplegar-toldos-testar.log`, y si un paso falla se enseña en pantalla.

Los tipos se comprueban con caché (`node_modules/.cache/tsc`): no borrar esa carpeta, o el
build vuelve a tardar más de un minuto en el .90 (17/11/2026). No usar `pnpm build` a mano en
el servidor para desplegar: compila en `dist/`, que ya no es la que sirve la web.

**Una vez (borradores)**, antes del primer `pnpm pm2:reload` con esta versión. En el .90 se es
root, sin `sudo`. Se crea la carpeta de los borradores con el mismo dueño que la carpeta de datos:

```bash
mkdir -p /var/lib/toldos-testar/borradores
chown --reference=/var/lib/toldos-testar /var/lib/toldos-testar/borradores
grep -q '^DRAFTS_DIRECTORY=' /webs/toldos-testar/.env || echo 'DRAFTS_DIRECTORY=/var/lib/toldos-testar/borradores' >> /webs/toldos-testar/.env
```

Si se prefiere, en lugar de tocar el `.env` se escribe la misma ruta en `Configuración` › paso 08.
Después, el `pnpm pm2:reload` de siempre. Esa carpeta hay que incluirla en las copias de seguridad
(son trabajo a medias de la oficina técnica); sin ella la web funciona igual, pero no deja guardar
borradores.

**Una vez (fichas de cliente de remolques, fase 3)**, también antes del primer `pnpm pm2:reload` con
esta versión. Las fichas se crean solas con lo que hay en los parámetros de remolques, y el primer
guardado de parámetros quita de ese fichero lo que era de un cliente. Se guarda antes una copia, por
si hubiera que volver atrás (si el fichero no existe, no pasa nada):

```bash
cp /var/lib/toldos-testar/remolques-parameters.json /var/lib/toldos-testar/remolques-parameters.antes-fase-3.json 2>/dev/null || true
```

Copias de seguridad: además de la carpeta de borradores, `remolques-parameters.json`,
`remolques-clientes.json` y sus historiales (`remolques-parameters-history.jsonl`,
`remolques-clientes-history.jsonl`), todos en `/var/lib/toldos-testar`.

Comprobar después `/api/health` y la portada. Para diagnóstico:

```bash
pnpm pm2:status
pnpm pm2:logs
```

### Medir «Generar archivos»

En el servidor .90, añade `TIEMPOS_GENERAR=1` al `.env` de la aplicación y
recarga el proceso con `pm2 reload toldos-testar --update-env`. Para desactivarlo,
borra la línea o pon `TIEMPOS_GENERAR=0` y vuelve a recargar.

```bash
pm2 logs toldos-testar --raw --lines 200 | grep '"evento":"tiempos-generar"'
```

Cada respuesta de «Generar archivos» o «Pasar a producción» deja una línea JSON.
Incluye el pedido, la ruta, el estado HTTP, la pregunta si hubo un 409, el total
y los tiempos por fase en milisegundos. `conversionesOda` cuenta las conversiones
intentadas y `bytesEscritos` suma los datos de los archivos publicados. Las fases
pueden solaparse (por ejemplo, ODA dentro de la comprobación del DWG o una
escritura dentro de `saveReview`). La medida está apagada por defecto.

El rollback consiste en volver al commit anterior, repetir `pnpm install`,
`pnpm build`, `pnpm deploy:check` y `pnpm pm2:reload`. No se debe tocar el JSON
persistente ni los archivos de las carpetas compartidas.

Si se vuelve a una versión anterior al guardado por ficha, la pantalla de historial antigua puede mostrar números de versión repetidos y «Cargar esta versión» no hace nada en los renglones nuevos (solo es estético).

Si se vuelve a una versión anterior a la fase 3 de remolques (fichas de cliente), hay que restaurar
también `/var/lib/toldos-testar/remolques-parameters.antes-fase-3.json` como
`remolques-parameters.json`: el primer guardado de parámetros con la fase 3 quita del fichero lo que
era de cada cliente, y la versión anterior lo necesita.

Después de desplegar la fase 3 de remolques:

```bash
ls -l /var/lib/toldos-testar/remolques-clientes.json
pm2 logs toldos-testar --lines 100 --nostream | grep -i "fichas de partida"
```

El fichero tiene que existir (se crea al primer uso) y en los registros no debe haber avisos de
«fichas de partida». Después, abrir Parámetros › Remolques › Clientes y comprobar las tres fichas
(HIJOS DE PEDRO LOPEZ, AYALA y GENERAL WOLDER), sobre todo en HPL la casilla «Paño trasero con el
ancho de delante» de su recogida propia.

**Una versión por ficha.** Si en el servidor ya están las fichas de la primera fase 3 (una versión para
todas), no hay que hacer nada: se leen tal cual (cada ficha empieza en su versión 1 y su historial
de antes sale en el de cada ficha) y el primer guardado escribe el fichero en el formato nuevo. Ese
formato nuevo lo sigue leyendo la versión anterior de la web, por si hubiera que volver atrás. Antes
de desplegar, por si acaso, una copia:

```bash
cp /var/lib/toldos-testar/remolques-clientes.json /var/lib/toldos-testar/remolques-clientes.antes-por-ficha.json 2>/dev/null || true
cp /var/lib/toldos-testar/remolques-clientes-history.jsonl /var/lib/toldos-testar/remolques-clientes-history.antes-por-ficha.jsonl 2>/dev/null || true
```

### 6. Web vieja de remolques (retirada)

La web vieja de remolques (PM2 `remolques-tgm`, puerto 4500, `/webs/remolques-tgm`) ya no está en el
servidor: sus pedidos se pasaron a la carpeta interna el 01/10/2026 y no queda nada que migrar. El
comando de aquel paso (`scripts/migrar-remolques.mjs`) sigue en el repositorio con sus pruebas, por si
hubiera que recuperar una copia antigua de sus datos.

En el 4500 no escucha nada. Si algún puesto conserva el favorito viejo, un redirector que solo manda a
Planteamientos TGM (4400) se arranca así, como root y desde `/webs/toldos-testar`:

```bash
cd /webs/toldos-testar && pm2 start scripts/redireccion-remolques.mjs --name remolques-redireccion && pm2 save
```

### 7. Código de cliente de RPS en los pedidos de remolques ya guardados (una vez)

Los pedidos de remolques guardados antes del 02/10/2026 (también los pasados de la web vieja) no
llevan el código de cliente de RPS, y el buscador lo usa porque no falla como el nombre escrito.
Después de desplegar, en el .90, como root (sin sudo) y desde `/webs/toldos-testar`, primero
simulando:

```bash
cd /webs/toldos-testar && node scripts/completar-codigo-cliente-remolques.mjs --simular
cd /webs/toldos-testar && node scripts/completar-codigo-cliente-remolques.mjs
```

Busca el número de cada pedido sin código en RPS (solo lectura, un `SELECT`) y le añade su cliente
(código y nombre); nada más del pedido cambia, ni su fecha de guardado. La simulación no escribe nada.
El informe lista cada pedido con el cliente de RPS y el nombre escrito en el pedido (para comparar a
ojo), los que RPS no tiene (se quedan sin código y se siguen encontrando por su nombre) y los que no
se pudieron mirar (entonces sale con código 1: se puede repetir). Repetirlo solo vuelve a mirar los
que siguen sin código. Una opción mal escrita corta con un mensaje corto (código 2). La carpeta es la
interna de `Configuración`; para probar con otra, `--destino <carpeta>`.

## Prueba de extremo a extremo con RPS

```bash
pnpm test:e2e:rps
```

La prueba arranca una instancia aislada con rutas temporales, consulta RPSNext en
solo lectura y contrasta cinco pedidos/OF reales. El caso `AR2603332` recorre la
interfaz completa con Chromium, abre la vista previa, guarda el archivo de revisión,
aprueba el pedido, verifica el PDF y RPS definitivos y limpia el formulario. Los artefactos
y el informe JSON quedan en `output/playwright/rps-e2e/`.

## Validación masiva de pedidos guardados

```bash
pnpm validate:rps:all
```

La validación específica de Electra / Elit Vertical se puede ejecutar con
`pnpm validate:electra`. Contrasta pedidos y libros reales en solo lectura,
incluidos los descuentos por soporte, las medidas de corte y las referencias
esenciales del despiece. Las caídas de tela históricas variables se reproducen
mediante la excepción técnica y quedan visibles en el informe en lugar de
asumirse como una constante.

Por defecto recorre los libros de pedidos de 2025 y 2026, consulta RPSNext en
solo lectura y ejecuta los validadores de los 17 modelos implementados. Cada
estructura se reconstruye con las reglas de la web y se contrasta con las
medidas del libro guardado; cuando el validador dispone de los datos necesarios,
también compara los materiales con la reserva final del Excel o con los
materiales previstos actuales de RPS.

Los resultados se guardan en `output/rps-validation/report.json`, con un resumen
legible en `output/rps-validation/summary.md` y el detalle por modelo/año en
`output/rps-validation/details/`. Un estado `REVIEW` se conserva en el informe:
puede indicar una excepción histórica, un pedido aún no subido o una diferencia
que deba corregirse.

La horquilla puede ampliarse sin cambiar código:

```powershell
$env:RPS_VALIDATION_YEARS='2024,2025,2026'
pnpm validate:rps:all
```

Para años anteriores también debe existir el libro anual en
`Y:\AÑO\TOLDOS`; los PDF por sí solos no contienen todos los datos necesarios
para reconstruir fielmente el pedido. `RPS_VALIDATION_CONCURRENCY` controla el
número de validadores simultáneos y `RPS_VALIDATION_STRICT=true` hace fallar el
comando si queda cualquier modelo en revisión.

La batería completa combina la validación masiva y el recorrido real del
navegador:

```bash
pnpm test:rps:full
```

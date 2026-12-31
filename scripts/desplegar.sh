#!/usr/bin/env bash
# Actualiza Planteamientos en el servidor sin dejar la web en blanco mientras compila.
#
#   cd /webs/toldos-testar && bash scripts/desplegar.sh
#
# Antes `vite build` vaciaba dist/ con la web en marcha. Ahora hay dos carpetas, dist-a y dist-b:
# se compila en la libre, se pasan deploy:check y deploy:smoke sobre ella con la web en pie, y solo
# al final se apunta .dist-activa a la nueva y se recarga PM2. Si algo falla antes, no se toca nada.
#
# Volver a la versión anterior (sigue compilada en la otra carpeta):
#   echo dist-a > .dist-activa && pnpm pm2:reload      (o dist-b)
# Todo va entre llaves: bash lee el bloque entero antes de empezar. Sin ellas lee el fichero
# a medida que avanza, y el git pull de abajo lo cambia a mitad de camino (25/11/2026).
{
set -euo pipefail
cd "$(dirname "$0")/.."

APP=toldos-testar
SALUD=http://127.0.0.1:4400/api/health
t0=$SECONDS
# Una línea por paso, con lo que tarda. La salida completa va a $registro y solo se enseña
# si algo falla. Colores solo si la salida es una pantalla.
registro=/tmp/desplegar-$APP.log
: > "$registro"
pantalla=; c_ok=; c_mal=; c_gris=; c_fin=
if [ -t 1 ]; then pantalla=1; c_ok=$'\e[1;32m'; c_mal=$'\e[1;31m'; c_gris=$'\e[2m'; c_fin=$'\e[0m'; fi
mal() { echo "${c_mal}!! $1${c_fin}"; }

# paso NOMBRE ORDEN...  Si la orden falla, enseña su salida y termina el despliegue.
# - La orden puede dejar en `nota` algo que añadir a su línea.
# - `si_falla` es el aviso que sale al fallar.
# - Dentro de una función llamada desde aquí no actúa `set -e`: encadenar con && o || return 1.
nota=
si_falla="No se ha cambiado nada: sigue la versión de antes."
paso() {
  local nombre=$1 t=$SECONDS desde
  shift
  nota=
  echo "── $nombre" >> "$registro"
  desde=$(($(wc -l < "$registro") + 1))
  if [ -n "$pantalla" ]; then printf '  … %s' "$nombre"; fi
  if "$@" >> "$registro" 2>&1; then
    if [ -n "$pantalla" ]; then printf '\r\e[K'; fi
    printf '  %s✓%s %-15s%4d s  %s%s%s\n' "$c_ok" "$c_fin" "$nombre" $((SECONDS - t)) "$c_gris" "$nota" "$c_fin"
    return 0
  fi
  if [ -n "$pantalla" ]; then printf '\r\e[K'; fi
  printf '  %s✗ %-15s%4d s%s\n\n' "$c_mal" "$nombre" $((SECONDS - t)) "$c_fin"
  tail -n "+$desde" "$registro" | tail -n 80
  echo
  mal "Ha fallado «${nombre}». Salida completa: $registro"
  mal "$si_falla"
  exit 1
}

esperar_web() {
  for _ in $(seq 1 60); do
    if curl -fsS -m 2 "$SALUD" >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  echo "La web no responde tras 60 s."
  return 1
}

bajar() {
  git pull --ff-only || return 1
  nota=$(git rev-list --count "$antes..HEAD")
  case $nota in 0) nota="sin cambios" ;; 1) nota="1 cambio" ;; *) nota="$nota cambios" ;; esac
}

dependencias() {
  pnpm install --frozen-lockfile &&
    PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright-core install chromium
}

# Tipos y build a la vez: no dependen uno del otro. Los tipos van con caché
# (node_modules/.cache/tsc): no borrarla. Si falla cualquiera de los dos, no se cambia nada.
compilar() {
  local log_tipos pid_tipos t=$SECONDS fallo=0
  log_tipos=$(mktemp) || return 1
  # Los comprueba TypeScript 7, que no es un programa de Node: no le afecta su límite de memoria.
  pnpm typecheck > "$log_tipos" 2>&1 &
  pid_tipos=$!
  pnpm exec vite build --outDir "$nueva" --emptyOutDir || fallo=1
  nota="build $((SECONDS - t)) s"
  t=$SECONDS
  wait "$pid_tipos" || fallo=1
  nota="$nota, espera a los tipos $((SECONDS - t)) s"
  cat "$log_tipos"
  rm -f "$log_tipos"
  return "$fallo"
}

# Quien tenga Planteamientos abierto sigue pidiendo los ficheros de su versión al entrar en una
# parte que aún no había cargado. Se conservan los de la versión anterior de los últimos 7 días
# (cp -p mantiene su fecha, así que los viejos se van cayendo solos).
conservar_anteriores() {
  if [ -d "$activa/assets" ]; then
    find "$activa/assets" -maxdepth 1 -type f -mtime -7 -exec cp -pn {} "$nueva/assets/" \;
  fi
}

revisar() {
  local t=$SECONDS
  DIST_DIR=$nueva pnpm deploy:check || return 1
  nota="check $((SECONDS - t)) s"
  t=$SECONDS
  DIST_DIR=$nueva pnpm deploy:smoke || return 1
  nota="$nota, smoke $((SECONDS - t)) s"
}

recargar() {
  echo "$nueva" > .dist-activa && pnpm pm2:reload || return 1
  # pm2 save solo guarda la lista de PM2 para cuando arranque la máquina: hace falta si cambió
  # ecosystem.config.cjs (variables o forma de arrancar), no en cada despliegue.
  if [ "$(git rev-parse HEAD:ecosystem.config.cjs)" != "$pm2_antes" ]; then pm2 save || return 1; fi
  esperar_web
}

activa=$(cat .dist-activa 2>/dev/null || echo dist)
if [ "$activa" = "dist-a" ]; then nueva=dist-b; else nueva=dist-a; fi
antes=$(git rev-parse HEAD)
lock_antes=$(git rev-parse HEAD:pnpm-lock.yaml)
pm2_antes=$(git rev-parse HEAD:ecosystem.config.cjs)

# El árbol de producción llegó a tener commits propios (Codex, 15/09/2026): el pull fallaría.
if [ -n "$(git log --oneline origin/main..HEAD)" ]; then
  mal "Hay commits locales que no están en origin/main. Resuélvelo antes de desplegar:"
  git log --oneline origin/main..HEAD
  exit 1
fi

echo "$APP: $activa → $nueva"
paso "git pull" bajar
git log --format='      %s' -n 8 "$antes..HEAD" | cut -c1-100

# Dependencias y Chromium solo si cambió el lockfile: tocan node_modules con la web en marcha.
if [ "$(git rev-parse HEAD:pnpm-lock.yaml)" != "$lock_antes" ]; then
  paso "dependencias" dependencias
fi

paso "build y tipos" compilar
paso "copia assets" conservar_anteriores
paso "comprobaciones" revisar

si_falla="Mira: pnpm pm2:logs. Para volver atrás: echo $activa > .dist-activa && pnpm pm2:reload"
paso "recarga" recargar
echo "${c_ok}Listo en $((SECONDS - t0)) s${c_fin}: la web responde con $nueva. Detalle: $registro"
exit 0
}
exit

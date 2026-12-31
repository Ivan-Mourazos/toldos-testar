# Normas para agentes (Codex y otros)

Proyecto: **Planteamientos TGM** (`toldos-testar`). Express 5 + React 19 + TypeScript, vitest,
Playwright, pnpm 12, Node ≥ 22.18. Toldos (`src/domain`, `src/client`) y remolques
(`src/remolques`, `src/client/remolques`, `src/client/hoja`). El usuario es Iván, de Oficina
Técnica, y habla castellano.

## Seguridad: no negociable

- **Nunca arranques la web con el `.env` real.** Escribe en la carpeta compartida del
  taller. Usa solo la instancia aislada:
  `bash .claude/skills/running-toldos-testar/start-isolated.sh` (puerto 4310). Si otro
  agente puede estar usándola, usa otro puerto:
  `PORT=4312 FAKE_COORDINA_PORT=4322 bash .claude/skills/running-toldos-testar/start-isolated.sh`.
  Comprueba `/api/health`: `simulationMode` true y `fileWritesEnabled` false.
- **RPS (SQL Server) es solo lectura**: solo `SELECT`.
- No toques el servidor 192.168.0.90: Iván despliega a mano.
- Los repos `coordina-ot` y `Remolques-TGM` son de solo lectura.
- En las pruebas no se escribe nada fuera de `tmp/` del repo.

## Git

- Codex trabaja en su propia carpeta, un worktree de git: `..\toldos-testar-codex`, rama
  `codex-trabajo`. Así no pisa los cambios a medio hacer de otro agente que trabaja en
  `toldos-testar`. Para subir: `git pull --rebase origin main` y luego
  `git push origin HEAD:main`. Sin worktree se trabaja en `main` y antes de subir se hace
  `git pull --rebase`.
- Añade los ficheros por su ruta (`git add ruta/fichero`). Nada de `git add -A`, `stash`,
  `reset` ni `checkout` de ficheros que no son tuyos: puede haber otro agente trabajando.
- Mantén los finales de línea de cada fichero.
- Commits en castellano que expliquen el porqué.

## Despliegue

Iván despliega a mano por SSH; los agentes no despliegan nunca. Tras subir a main, termina
la respuesta con este comando listo para pegar (detalles y vuelta atrás en el README):

```bash
cd /webs/toldos-testar && bash scripts/desplegar.sh
```

No des `pnpm build && pnpm pm2:reload`: la web sirve desde `dist-a`/`dist-b` (`.dist-activa`).

## Cómo se trabaja

- Pruebas primero (TDD) para la lógica. Varios agentes comparten el PC: la batería completa
  tarda minutos y, si coinciden dos, se satura. Valida por niveles:
  - **Tras cada cambio:** solo las pruebas de lo que tocas, por ruta:
    `pnpm exec vitest run <ruta.test>` (o `pnpm exec vitest related --run <fichero>` si no
    sabes cuáles lo cubren; `-t "caso"` para un solo caso). Nunca `pnpm test` sin filtro.
  - **Antes del commit:** `pnpm test:cambios && pnpm typecheck && pnpm lint:cache`.
    `--changed` sigue los imports: si cambias fixtures, plantillas o datos que se leen con
    `fs`, añade por ruta las pruebas que los usan.
  - **Antes de subir a `main`:** solo quien sube, tras el `git pull --rebase`:
    `pnpm antes-de-subir`. Pasa a la vez los tipos, el lint, el build y las pruebas de lo que
    toca el cambio, que elige sola. La batería completa solo va la primera vez del día en cada
    equipo, si el cambio toca piezas comunes o con `--todo` (úsalo si dudas). Si otro agente
    está con la suya, espera su turno: no lances la batería completa por otro lado, que dos
    juntas tardan más del doble. Si algo cambia después, se repite antes de subir.
- Si cambias pantallas, haz capturas con Playwright en la instancia aislada, en claro y
  oscuro, a 1280×720 y 1600×1000, en `tmp/ui-audit/<tarea>/`, y míralas. La guía y las
  ayudas están en `.claude/skills/running-toldos-testar/` (`SKILL.md`, `drive.mjs`).
- **Solo escritorio** (1280×720 a 1920). No adaptes a móvil.
- **Diseño igual que CoordinaOT**: usa los tokens y piezas de `src/client/coordina/`
  (`tokens.css`, `piezas.css`…), en claro y oscuro.
- **Pantallas y piezas nuevas** (igual que en `docs/ESTILO-HEROUI.md` de CoordinaOT; el
  acabado aprobado manda sobre cualquier idea de «dar personalidad»):
  - Plan corto antes de construir: quién la usa, cuál es la acción principal y qué datos
    ve primero. Repásalo buscando lo genérico y luego construye. Si cambia cómo se
    trabaja, Iván lo decide con capturas.
  - Bordes, chips, numeración e iconos solo si distinguen algo, no para decorar.
  - Nada de clichés por inercia: filas de tarjetas iguales donde una tabla se lee mejor,
    una palabra del título resaltada en color, flechas o iconos de adorno en botones,
    degradados o brillos, animaciones que no explican nada.
  - Movimiento solo si explica un cambio, y siempre con `prefers-reduced-motion`.
  - Textos largos (ayudas, notas, correos) a menos de ~80 caracteres por línea.
  - Errores que dicen qué falló y cómo seguir, sin «Error 500» ni nombres internos.
- Textos de la interfaz y comentarios en castellano llano. Decimales con coma
  (`toLocaleString('es-ES')`). No cites el Excel en la interfaz: la web manda.
- **Antes de tocar planos, DXF, CMT o la colocación en el rollo, lee `docs/guia-dwg-y-corte.md`.** Si Iván decide una
  regla nueva de corte, apúntala allí o en el documento del producto en el mismo cambio: la memoria de
  un agente solo la ve su equipo.
- Para cualquier decisión sobre piezas o medidas de un modelo, mira su expediente en
  `docs/modelos/` y las dudas en `docs/modelos/dudas-abiertas.md`. No inventes una regla:
  si falta un dato, déjalo anotado como duda.
- No toques la paridad de remolques (`src/remolques/paridad-produccion.test.ts`,
  `src/client/remolques/resultados-paridad.test.tsx`) ni sus fixtures.

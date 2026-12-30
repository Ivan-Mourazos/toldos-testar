import { link, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { renombrarAtomico } from '../../renombrarAtomico.js';
import path from "node:path";
import { comprobarConfirmacionPapelera, moverRegistroAPapelera } from "../../gestionRegistro.js";
import { codigoPedido, ErrorPedidoRemolques } from "./pedido.ts";
import { TIPO_PEDIDO_REMOLQUES, type PedidoRemolques } from "./tipos.ts";

// Los pedidos de remolques, pendientes y generados, dentro de la web (Iván, 01/10/2026): un JSON
// por pedido en la carpeta interna de remolques (Configuración; semilla REMOLQUES_REVISION_DIRECTORY).
// En las carpetas compartidas solo aparecen los dos PDF al generar, como con la web vieja.

export const SIN_CARPETA_INTERNA = "Falta la carpeta interna de remolques en Configuración: no se pueden guardar pedidos de remolques.";

/** Lo mínimo de un pedido guardado como JSON (remolques y puertas). */
interface PedidoJson {
  kind: string;
  orderCode: string;
  updatedAt: string;
}

export interface AlmacenPedidos<T extends PedidoJson> {
  obtener(orderCode: string): Promise<T | null>;
  /** Escribe el pedido (lo sustituye si ya estaba). Devuelve la ruta del fichero. */
  guardar(pedido: T): Promise<string>;
  /** Solo si no existe: lo usa el paso desde la web vieja, que nunca pisa nada. */
  crear(pedido: T): Promise<"creado" | "ya-existe">;
  /** Todos, del más reciente al más antiguo. Un fichero que no es un pedido se salta (y se avisa). */
  listar(): Promise<T[]>;
  /**
   * Lo mismo para una lista: `resumir` cada pedido y recordarlo mientras no cambie su fichero, sin volver a leerlos todos.
   * `resumir` tiene que ser siempre la misma función y depender solo del pedido.
   */
  listarResumen<R>(resumir: (pedido: T) => R): Promise<R[]>;
  enviarAPapelera?(orderCode: string, opciones: { usuario: string; confirmacion?: unknown; fecha?: string }): Promise<string>;
}

export type AlmacenPedidosRemolques = AlmacenPedidos<PedidoRemolques>;

/** El número normalizado como nombre: solo letras y cifras, así nunca sale de la carpeta. */
export const ficheroPedido = (carpeta: string, orderCode: string) => path.join(carpeta, `${codigoPedido(orderCode)}.json`);

const esPedidoDe = (tipo: string) => (valor: unknown): boolean => {
  const p = valor as Partial<PedidoRemolques> | null;
  return Boolean(p && p.kind === tipo && typeof p.orderCode === "string" && p.orderCode
    && Array.isArray(p.elementos) && p.summary);
};

const contenido = (pedido: PedidoJson) => `${JSON.stringify(pedido, null, 2)}\n`;
const temporalDe = (fichero: string) => `${fichero}.${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`;
const codigo = (error: unknown) => (error as NodeJS.ErrnoException).code;

export function crearAlmacenPedidosRemolques({ carpeta, registrar }: {
  /** La carpeta interna de la configuración en este momento ('' si no está puesta). */
  carpeta: () => Promise<string>;
  registrar?: (mensaje: string) => void;
}): AlmacenPedidosRemolques {
  return crearAlmacenPedidos<PedidoRemolques>({ carpeta, registrar, tipo: TIPO_PEDIDO_REMOLQUES, nombre: "remolques", sinCarpeta: SIN_CARPETA_INTERNA });
}

/**
 * Un JSON por pedido en una carpeta: el de remolques y, en su subcarpeta «puertas», el de puertas
 * (22/10/2026). `tipo` es el `kind` que tiene que llevar cada fichero; los demás se saltan.
 */
export function crearAlmacenPedidos<T extends PedidoJson>({ carpeta, tipo, nombre, sinCarpeta, registrar = (mensaje: string) => console.error(mensaje) }: {
  carpeta: () => Promise<string>;
  tipo: string;
  /** Para los avisos: «remolques», «puertas». */
  nombre: string;
  /** El error al guardar sin carpeta. */
  sinCarpeta: string;
  registrar?: (mensaje: string) => void;
}): AlmacenPedidos<T> & Required<Pick<AlmacenPedidos<T>, "enviarAPapelera">> {
  const esPedido = esPedidoDe(tipo);
  type Recordado = { huella: string; updatedAt: string; resumen: unknown };
  const resumenes = new WeakMap<object, Map<string, Recordado>>();
  async function leer(fichero: string): Promise<T> {
    const datos: unknown = JSON.parse(await readFile(fichero, "utf8"));
    if (!esPedido(datos)) throw new Error(`${path.basename(fichero)} no es un pedido de ${nombre}.`);
    return datos as T;
  }

  /** Los JSON de la carpeta; sin carpeta o si aún no existe, ninguno. */
  async function ficheros(): Promise<string[]> {
    const dir = (await carpeta()).trim();
    if (!dir) return [];
    try {
      return (await readdir(dir)).filter((fichero) => fichero.toLowerCase().endsWith(".json")).map((fichero) => path.join(dir, fichero));
    } catch (error) {
      if (codigo(error) === "ENOENT") return [];
      throw error;
    }
  }

  const avisarIlegible = (fichero: string, error: unknown) =>
    registrar(`No se pudo leer el pedido de ${nombre} ${path.basename(fichero)}: ${error instanceof Error ? error.message : String(error)}`);

  async function carpetaObligatoria() {
    const dir = (await carpeta()).trim();
    if (!dir) throw new ErrorPedidoRemolques(sinCarpeta);
    await mkdir(dir, { recursive: true });
    return dir;
  }

  return {
    async enviarAPapelera(orderCode, { usuario, confirmacion, fecha }) {
      const codigo = codigoPedido(orderCode);
      comprobarConfirmacionPapelera(codigo, confirmacion);
      const dir = (await carpeta()).trim();
      if (!dir) throw new ErrorPedidoRemolques(sinCarpeta);
      const fichero = ficheroPedido(dir, codigo);
      try {
        const pedido = await leer(fichero);
        if (pedido.orderCode !== codigo) throw new ErrorPedidoRemolques("El código del registro no coincide.", 409);
        return await moverRegistroAPapelera([fichero], { codigo, usuario, fecha });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new ErrorPedidoRemolques("No se encontró el pedido.", 404);
        throw error;
      }
    },

    async obtener(orderCode) {
      const dir = (await carpeta()).trim();
      if (!dir) return null;
      try {
        return await leer(ficheroPedido(dir, orderCode));
      } catch (error) {
        if (codigo(error) === "ENOENT") return null;
        throw error;
      }
    },

    async guardar(pedido) {
      const fichero = ficheroPedido(await carpetaObligatoria(), pedido.orderCode);
      const temporal = temporalDe(fichero);
      await writeFile(temporal, contenido(pedido), { flag: "wx" });
      try {
        await renombrarAtomico(temporal, fichero);
      } catch (error) {
        await rm(temporal, { force: true });
        throw error;
      }
      return fichero;
    },

    async crear(pedido) {
      const fichero = ficheroPedido(await carpetaObligatoria(), pedido.orderCode);
      const temporal = temporalDe(fichero);
      await writeFile(temporal, contenido(pedido), { flag: "wx" });
      try {
        // link falla con EEXIST si ya está: nunca se pisa un pedido.
        await link(temporal, fichero);
        return "creado";
      } catch (error) {
        if (codigo(error) === "EEXIST") return "ya-existe";
        throw error;
      } finally {
        await rm(temporal, { force: true });
      }
    },

    async listar() {
      const pedidos = await Promise.all((await ficheros()).map(async (fichero) => {
        try {
          return await leer(fichero);
        } catch (error) {
          avisarIlegible(fichero, error);
          return null;
        }
      }));
      return pedidos
        .filter((pedido): pedido is Awaited<T> => pedido !== null)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async listarResumen<R>(resumir: (pedido: T) => R) {
      const anteriores = resumenes.get(resumir);
      const recordados = new Map<string, Recordado>();
      const nuevos: { fichero: string; huella: string; pedido: T }[] = [];
      await Promise.all((await ficheros()).map(async (fichero) => {
        try {
          // La huella, antes de leer: si lo guardan a la vez, la próxima lista lo ve cambiado y lo vuelve a leer.
          const { mtimeMs, ctimeMs, size, ino } = await stat(fichero);
          const huella = `${mtimeMs}:${ctimeMs}:${size}:${ino}`;
          const anterior = anteriores?.get(fichero);
          if (anterior?.huella === huella) {
            recordados.set(fichero, anterior);
            return;
          }
          const pedido = await leer(fichero);
          nuevos.push({ fichero, huella, pedido });
        } catch (error) {
          avisarIlegible(fichero, error);
        }
      }));
      for (const { fichero, huella, pedido } of nuevos) recordados.set(fichero, { huella, updatedAt: pedido.updatedAt, resumen: resumir(pedido) });
      resumenes.set(resumir, recordados);
      return [...recordados.values()]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(({ resumen }) => resumen as R);
    },
  };
}

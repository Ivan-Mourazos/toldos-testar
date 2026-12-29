import { createHash } from "node:crypto";
import { readdir, readFile, rm, stat } from "node:fs/promises";
import path from "node:path";
import { cortesDelDxf } from '../cadPaginas/cortesDxf.ts';
import { estadoArchivoRevisado, registrarArchivosEscritos, type CorteConfirmadoConEscritos } from "../cadPaginas/cambiosManuales.ts";
import { carpetaCorte } from "../corteLonaArchivos.js";
import { escribirDxf2004 } from "../domain/corteLona/dxfCorte.js";
import { corteDelPlano, entidadesBot } from "./corteDwg.js";
import { carpetasPlanosToldos, guardarCopiaPlano, leerPlanoAnterior, listarPlanosDirectos, sha256Plano } from './planosToldos.ts';
import { rutaDeRed, rutaParaTgmPedidos } from "./rutaPc.js";

// El flujo del corte con el DWG que manda (plan del 24/10/2026), común a puertas, remolques y toldos: el borrador del plano
// y «Abrir corte» (fase 1), «Confirmar corte» y el paso del DWG a la carpeta del año al guardar para revisión (fase 2), y el
// DXF del bot sacado del DWG revisado, con aviso si cambió (fase 3). Cada producto da su plano y guarda su pedido.
// Un pedido puede llevar varios planos (toldos: uno por tela y ancho de rollo): se confirman, se guardan y se mandan juntos.

/** Un fallo con su código HTTP, como los de los pedidos. */
export class ErrorFlujoDwg extends Error {
  statusCode: number;
  // Sin «public statusCode» en el constructor: los scripts cargan este fichero con Node, que solo quita los tipos.
  constructor(mensaje: string, statusCode = 400) {
    super(mensaje);
    this.name = "ErrorFlujoDwg";
    this.statusCode = statusCode;
  }
}

export interface FicheroPlano { filename: string; savedPath: string; contenido: Uint8Array }

/** El corte que confirmó el autor y dónde quedó el DWG al guardar para revisión. */
export interface CorteConfirmado {
  huella: string;
  por: string;
  fecha: string;
  filename: string;
  /** El DWG en la carpeta del año, el que abre el revisor. */
  plano: string;
  /** Con varios planos (toldos de varias telas), todos; `filename` y `plano` son el primero. */
  planos?: Array<{ filename: string; plano: string }>;
  /** La huella de los datos del pedido con que salió este corte. Falta en los guardados antes del 30/10/2026. */
  datos?: string;
  /** Huella anterior cuando se guarda un corte distinto sin que lo haya aprobado CoordinaOT. */
  huellaAprobada?: string;
  aceptadoSinRegenerar?: { por: string; fecha: string; pedidoActualizadoEn: string };
}

type Confirmacion = { huella: string; por: string; fecha: string; filename: string; ficheros?: string[] };

/** Lo confirmado con «Confirmar corte», antes de guardar el pedido (src/flujoDwg/confirmaciones.js). */
export interface ConfirmacionesCorte {
  leer(orderCode: string): Promise<Confirmacion | null>;
  guardar(orderCode: string, datos: Confirmacion): Promise<void>;
  borrar(orderCode: string): Promise<void>;
}

export interface AjustesFlujoDwg {
  productionEnabled?: boolean;
  corteBorradoresDirectory?: string;
  corteBorradoresRed?: string;
  corteLonaPlanoDirectory?: string;
}

export interface DependenciasFlujoDwg {
  /** Fase 1 del plan editable: solo toldos; los demás conservan su flujo. */
  editable?: boolean;
  toldos?: boolean;
  ajustes: () => Promise<AjustesFlujoDwg>;
  /** El plano de una carpeta en DXF (el DWG pasado por ODA). Sin él, el flujo no está en marcha. */
  leer?: (ruta: string) => Promise<string>;
  /** Lee los bytes recién calculados sin tener que publicarlos antes en una carpeta. */
  leerContenido?: (fichero: FicheroPlano) => Promise<string>;
  /** Publica el plano completo; si falla, conserva o restaura el anterior (creando la carpeta si falta). */
  escribir: (fichero: FicheroPlano) => Promise<void>;
  confirmaciones?: ConfirmacionesCorte;
  registrar?: (mensaje: string) => void;
  ahora?: () => Date;
}

type Respuesta = { status: number; cuerpo: unknown };

export async function existeFichero(fichero: string): Promise<boolean> {
  try {
    return (await stat(fichero)).isFile();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw new ErrorFlujoDwg(`No se puede leer la carpeta ${path.dirname(fichero)}: comprueba que está disponible.`, 503);
  }
}

/** Por qué no se pudo escribir un plano, en palabras de la oficina. */
export function motivoPlano(error: unknown, nombre: string): string {
  if (error instanceof Error && 'respaldo' in error) return error.message;
  const codigo = (error as NodeJS.ErrnoException).code;
  if (codigo === "EACCES" || codigo === "EPERM") {
    return `No se pudo sustituir ${nombre}: el servidor no tiene permiso para cambiar el plano o el archivo está bloqueado. Comprueba los permisos de la carpeta y que nadie tenga el plano abierto; después vuelve a guardar.`;
  }
  if (codigo === "EBUSY" || codigo === "ETXTBSY") return `No se pudo sustituir ${nombre}: está abierto (quizá en AutoCAD o ZWCAD). Ciérralo y vuelve a intentarlo.`;
  return `No se pudo escribir ${nombre} en su carpeta. Comprueba que la carpeta está disponible y vuelve a guardar.`;
}

/** La huella de varios planos juntos; con uno, la suya (así no cambia la de los pedidos de un solo plano). */
const huellaJunta = (huellas: string[]) => huellas.length === 1 ? huellas[0]
  : createHash("sha256").update([...huellas].sort().join("|")).digest("hex");

/** Cuándo se guardó por última vez alguno de los DWG revisados (ms). */
async function ultimoCambio(confirmado: CorteConfirmado) {
  let ultimo = 0;
  for (const p of planosDe(confirmado)) ultimo = Math.max(ultimo, (await stat(p.plano)).mtimeMs);
  return ultimo;
}

/** Desde cuándo están aprobadas todas las OF del pedido en CoordinaOT (la aprobación más antigua), o null si falta alguna. */
export function aprobacionDeTodas(estado: { ofs?: Record<string, { estado?: string; actualizado?: string | null }> } | null | undefined, ofs: string[]) {
  const fechas = ofs.map((of) => estado?.ofs?.[of]).filter((e) => e?.estado === "aprobada" && e.actualizado).map((e) => e!.actualizado!);
  return ofs.length && fechas.length === ofs.length ? fechas.sort()[0] : null;
}

/** Los datos de un pedido en una huella, sin que importe el orden de sus campos. */
export function huellaDatos(valor: unknown) {
  const estable = (v: unknown): string => {
    if (Array.isArray(v)) return `[${v.map(estable).join(",")}]`;
    if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${estable(o[k])}`).join(",")}}`;
    }
    return JSON.stringify(v) ?? "null";
  };
  return createHash("sha256").update(estable(valor)).digest("hex");
}

/** Dónde se apunta con qué datos se creó el borrador, junto a las confirmaciones (no es una confirmación: no lleva autor). */
const claveDatos = (orderCode: string) => `${orderCode}-datos`;

/** Todos los planos de un corte confirmado. */
export const planosDe = (c: CorteConfirmado) => c.planos?.length ? c.planos : [{ filename: c.filename, plano: c.plano }];

const rutaComparable = (ruta: string) => path.resolve(ruta).toLowerCase();

/**
 * Iván, 19/11/2026 (AR2605499): la web nunca sustituye en la carpeta del año un plano que no escribió ella para este
 * pedido, aunque se confirme o se regenere: puede ser el que dibujó otro técnico a mano.
 */
async function negarPlanosAjenos(rutas: Array<{ filename: string; ruta: string }>, revisado: CorteConfirmado | undefined, otros: string[] = []) {
  const propios = new Set([...(revisado ? planosDe(revisado).map(p => p.plano) : []), ...otros].map(rutaComparable));
  const ajenos = [];
  for (const r of rutas) if (!propios.has(rutaComparable(r.ruta)) && await existeFichero(r.ruta)) ajenos.push(r.filename);
  if (!ajenos.length) return;
  const cual = ajenos.length > 1 ? `los planos ${ajenos.join(' · ')}` : `el plano ${ajenos[0]}`;
  throw new ErrorFlujoDwg(`En la carpeta del año ya está ${cual} y no lo ha hecho la web para este pedido (puede ser de otro técnico). ` +
    'No se sustituye: si sobra, muévelo o cámbiale el nombre y vuelve a guardar.', 409);
}

export function crearFlujoDwg(deps: DependenciasFlujoDwg) {
  const registrar = deps.registrar ?? ((mensaje: string) => console.error(mensaje));
  const ahora = () => (deps.ahora ?? (() => new Date()))().toISOString();

  /** El flujo editable también sigue el plano del año sin exigir una carpeta de borradores. */
  const activo = (a: AjustesFlujoDwg) => Boolean(deps.leer && (deps.editable && a.corteLonaPlanoDirectory
    || a.corteBorradoresDirectory && a.corteBorradoresRed && deps.confirmaciones));

  /**
   * Los borradores del pedido en su carpeta: `AR….dwg` o, con varios planos, `AR… (…).dwg`; DXF si faltaba ODA al crearlos
   * (con los dos, el DWG). Por nombre, para que el orden sea siempre el mismo.
   */
  async function borradoresDe(carpeta: string, orderCode: string) {
    let nombres: string[];
    try {
      nombres = await readdir(carpeta);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw new ErrorFlujoDwg(`No se puede leer la carpeta ${carpeta}: comprueba que está disponible.`, 503);
    }
    const codigo = orderCode.toUpperCase();
    const delPedido = nombres.filter((n) => /\.(dwg|dxf)$/i.test(n) && [`${codigo}.`, `${codigo} (`].some((p) => n.toUpperCase().startsWith(p)));
    const base = (n: string) => n.slice(0, -4).toUpperCase();
    return delPedido
      .filter((n) => !/\.dxf$/i.test(n) || !delPedido.some((o) => /\.dwg$/i.test(o) && base(o) === base(n)))
      .sort()
      .map((filename) => ({ filename, ruta: path.join(carpeta, filename) }));
  }

  async function leerCorte(ruta: string) {
    let dxf: string;
    try {
      dxf = await deps.leer!(ruta);
    } catch (error) {
      registrar(`No se pudo leer el plano del corte ${ruta}: ${(error as Error).message}`);
      throw new ErrorFlujoDwg(`No se pudo leer el plano del corte: ${(error as Error).message}`, 503);
    }
    return { ...(corteDelPlano(dxf) as { error: string | null; avisos: string[]; huella?: string; fuera: unknown[]; entidades: Array<{ capa: string }> }), dxf };
  }

  /** El corte de varios planos: el primero que falle, con su nombre si hay más de uno, y la huella de todos. */
  async function leerCortes(ficheros: Array<{ filename: string; ruta: string }>) {
    const cortes = [];
    for (const f of ficheros) {
      const corte = await leerCorte(f.ruta);
      if (corte.error) {
        return { error: ficheros.length > 1 ? `${f.filename}: ${corte.error}` : corte.error, fuera: corte.fuera.length, cortes: [], huella: "" };
      }
      cortes.push({ ...corte, avisos: corte.avisos.map(a => (ficheros.length > 1 ? `${f.filename}: ${a}` : a)) });
    }
    return { error: null, fuera: 0, cortes, huella: huellaJunta(cortes.map((c) => c.huella ?? "")) };
  }

  /**
   * Fase 1: el plano tal como está en pantalla, en la carpeta de borradores, para abrirlo en ZWCAD y perfilarlo. Si ya hay
   * uno, no se pisa: se abre el que hay, salvo que el autor pida generarlo de nuevo. Al corregir un pedido con el corte
   * confirmado, se sigue desde el DWG revisado (`revisado`). Devuelve el enlace `tgm-pedidos:` con su ruta de red, y con
   * varios planos, el de cada uno en `ficheros`. Se apunta con qué `datos` del pedido sale el borrador (los del DWG revisado,
   * `datosRevisado`, si se sigue desde él), para que `alGuardar` lo compruebe desde cualquier PC.
   */
  async function borrador({ orderCode, preparar, regenerar = false, revisado, datos, datosRevisado }: {
    orderCode: string;
    preparar: (carpeta: string) => Promise<{ fichero?: FicheroPlano | null; ficheros?: FicheroPlano[]; avisos: string[] }>;
    regenerar?: boolean;
    revisado?: string | string[];
    datos?: string;
    datosRevisado?: string;
  }): Promise<Respuesta> {
    const ajustes = await deps.ajustes();
    if (!deps.editable && !ajustes.productionEnabled) throw new ErrorFlujoDwg("Modo simulación: no se ha escrito el borrador del corte.", 403);
    if ((!ajustes.corteBorradoresDirectory || !ajustes.corteBorradoresRed) && !(deps.editable && revisado && !regenerar)) {
      throw new ErrorFlujoDwg("Falta la carpeta de borradores del corte en Configuración (la del servidor y la de red).", 409);
    }
    const carpeta = ajustes.corteBorradoresDirectory!;
    // En toldos abrir lo que ya hay no recalcula ni exige que los datos sigan iguales.
    // El revisado se abre en su carpeta: no se crea una segunda copia que pueda quedar atrás.
    if (deps.editable && !regenerar) {
      const existentes = carpeta ? await borradoresDe(carpeta, orderCode) : [];
      const revisados = Array.isArray(revisado) ? revisado : revisado ? [revisado] : [];
      if (existentes.length || revisados.length) {
        let ficheros;
        if (existentes.length) {
          const red = rutaParaTgmPedidos(ajustes.corteBorradoresRed).replace(/[\\/]+$/, '');
          ficheros = existentes.map(b => {
            const ruta = `${red}\\${b.filename}`;
            return { filename: b.filename, ruta, url: `tgm-pedidos://open?kind=cad&path=${encodeURIComponent(ruta)}` };
          });
        } else {
          const planos = revisados.map(plano => ({ filename: path.basename(plano), plano }));
          ficheros = (await enlacesRevisado({ huella: '', por: '', fecha: '', ...planos[0], planos })).ficheros;
        }
        return { status: 200, cuerpo: { ok: true, existente: true, ...ficheros[0], ficheros, avisos: [] } };
      }
    }
    if (!ajustes.productionEnabled) throw new ErrorFlujoDwg("Modo simulación: no se ha escrito el borrador del corte.", 403);
    const preparado = await preparar(carpeta);
    const { avisos } = preparado;
    const ficheros = preparado.ficheros ?? (preparado.fichero ? [preparado.fichero] : []);
    if (!ficheros.length) throw new ErrorFlujoDwg(avisos.at(-1) ?? "No se pudo preparar el borrador del corte.", 500);
    // La Configuración guardada con la IP o con \\stinkor también abre: se pasa a la ruta de DFS (rutaPc.js).
    const redBase = rutaParaTgmPedidos(ajustes.corteBorradoresRed).replace(/[\\/]+$/, "");
    const enlace = (filename: string) => {
      const ruta = `${redBase}\\${filename}`;
      return { filename, ruta, url: `tgm-pedidos://open?kind=cad&path=${encodeURIComponent(ruta)}` };
    };
    const respuesta = (nombres: string[], extra: object) =>
      ({ status: 200, cuerpo: { ok: true, ...extra, ...enlace(nombres[0]), ...(nombres.length > 1 ? { ficheros: nombres.map(enlace) } : {}), avisos } });
    const apuntarDatos = async (huella?: string) => {
      if (!deps.confirmaciones) return;
      if (huella) await deps.confirmaciones.guardar(claveDatos(orderCode), { huella, por: "", fecha: ahora(), filename: "" });
      else await deps.confirmaciones.borrar(claveDatos(orderCode));
    };
    let existentes = await borradoresDe(carpeta, orderCode);
    const revisados = Array.isArray(revisado) ? revisado : revisado ? [revisado] : [];
    if (!existentes.length && !regenerar && revisados.length) {
      const presentes = [];
      for (const r of revisados) if (await existeFichero(r)) presentes.push(r);
      for (const r of presentes) await deps.escribir({ filename: path.basename(r), savedPath: path.join(carpeta, path.basename(r)), contenido: await readFile(r) });
      if (presentes.length) {
        avisos.push(presentes.length > 1 ? "Son los DWG que se guardaron para revisión." : "Es el DWG que se guardó para revisión.");
        await apuntarDatos(datosRevisado);
        existentes = await borradoresDe(carpeta, orderCode);
      }
    }
    if (existentes.length && !regenerar) return respuesta(existentes.map((e) => e.filename), { existente: true });
    try {
      // Generado de nuevo: fuera los que ya no salen (p. ej. una tela quitada del pedido).
      for (const e of existentes) if (!ficheros.some((f) => f.filename === e.filename)) await rm(e.ruta, { force: true });
      for (const f of ficheros) await deps.escribir(f);
    } catch (error) {
      registrar(`Pedido ${orderCode}: no se pudo escribir el borrador del corte: ${(error as Error).message}`);
      throw new ErrorFlujoDwg(motivoPlano(error, ficheros.map((f) => f.filename).join(" · ")), 500);
    }
    await apuntarDatos(datos);
    return respuesta(ficheros.map((f) => f.filename), { existente: false, sustituido: existentes.length > 0 });
  }

  /**
   * Fase 2, «Confirmar corte»: lee el borrador tal como lo dejó el autor en ZWCAD, comprueba que el corte está dentro de su
   * recuadro y apunta quién, cuándo y su huella. «Guardar para revisión» exige esta confirmación y que no haya cambiado.
   */
  async function confirmar(orderCode: string, autor: string): Promise<Respuesta> {
    const ajustes = await deps.ajustes();
    if (!activo(ajustes)) throw new ErrorFlujoDwg("Falta la carpeta de borradores del corte en Configuración.", 409);
    const borradores = ajustes.corteBorradoresDirectory ? await borradoresDe(ajustes.corteBorradoresDirectory, orderCode) : [];
    if (!borradores.length) throw new ErrorFlujoDwg(`No hay borrador del corte de ${orderCode}: pulsa «Abrir corte» para crearlo.`, 409);
    const leido = await leerCortes(borradores);
    if (leido.error) return { status: 409, cuerpo: { error: leido.error, fuera: leido.fuera } };
    const datos: Confirmacion = { huella: leido.huella, por: autor, fecha: ahora(), filename: borradores[0].filename,
      ...(borradores.length > 1 ? { ficheros: borradores.map((b) => b.filename) } : {}) };
    await deps.confirmaciones!.guardar(orderCode, datos);
    return { status: 200, cuerpo: { ok: true, avisos: leido.cortes.flatMap(c => c.avisos), confirmado: datos, entidades: leido.cortes.reduce((n, c) => n + c.entidades.length, 0) } };
  }

  /**
   * Fase 2, al guardar para revisión: solo con el corte confirmado y sin cambios desde entonces. Devuelve la pregunta si el
   * plano ya está en la carpeta del año, o cómo terminar: `escribir` lo deja en su carpeta (antes de guardar el pedido) y
   * `limpiar` quita el borrador y su confirmación (después). Null si el flujo no está en marcha: todo como antes.
   * `datos`: la huella de los datos que se guardan. Si no son aquellos con los que salió el borrador, no se guarda: el DWG
   * sería de otras medidas. Un borrador sin datos apuntados (anterior a este aviso) no se comprueba.
   */
  async function alGuardar({ orderCode, technician, confirmOverwrite, datos, revisado, aceptarHuella, mantener = false, usuario, pendienteAceptacion = false, propios }: {
    orderCode: string; technician: string; confirmOverwrite: boolean; datos?: string; revisado?: CorteConfirmado; propios?: string[];
    aceptarHuella?: string; mantener?: boolean; usuario?: string;
    pendienteAceptacion?: boolean;
  }):
    Promise<null | { respuesta: Respuesta } | { corteConfirmado: CorteConfirmado; escribir: () => Promise<void>; limpiar: () => Promise<string[]> }> {
    const ajustes = await deps.ajustes();
    if (!activo(ajustes)) return null;
    if (deps.editable) return alGuardarEditable({ orderCode, technician, datos, revisado, aceptarHuella, mantener, usuario, pendienteAceptacion, propios });
    const borradores = ajustes.corteBorradoresDirectory ? await borradoresDe(ajustes.corteBorradoresDirectory, orderCode) : [];
    const confirmacion = await deps.confirmaciones!.leer(orderCode);
    if (!borradores.length || !confirmacion) {
      throw new ErrorFlujoDwg("Antes de guardar para revisión, abre el corte («Abrir corte»), revísalo en ZWCAD y pulsa «Confirmar corte».", 409);
    }
    const leido = await leerCortes(borradores);
    if (leido.error) throw new ErrorFlujoDwg(leido.error, 409);
    if (leido.huella !== confirmacion.huella) {
      throw new ErrorFlujoDwg("El borrador del corte ha cambiado desde que lo confirmaste: revísalo y vuelve a pulsar «Confirmar corte».", 409);
    }
    const apuntados = await deps.confirmaciones!.leer(claveDatos(orderCode));
    if (datos && apuntados && apuntados.huella !== datos) {
      throw new ErrorFlujoDwg("Los datos del pedido han cambiado desde que se creó este corte: el DWG no los lleva. Pulsa «Abrir corte» y «Generar de nuevo», revísalo y confírmalo. Si el DWG tenía cambios hechos en ZWCAD, habrá que repetirlos.", 409);
    }
    if (!ajustes.corteLonaPlanoDirectory) throw new ErrorFlujoDwg("Falta la carpeta de planos del corte en Configuración.", 409);
    const carpeta = carpetaCorte(ajustes.corteLonaPlanoDirectory, { orderCode, technician });
    const planos = borradores.map((b) => ({ ...b, plano: path.join(carpeta, b.filename) }));
    if (!confirmOverwrite) {
      const yaEstan = [];
      for (const p of planos) if (await existeFichero(p.plano)) yaEstan.push(p.filename);
      if (yaEstan.length) {
        return { respuesta: { status: 409, cuerpo: { needsConfirmation: true, existing: yaEstan, motivo: "plano",
          error: `${yaEstan.length > 1 ? `Los planos ${yaEstan.join(" · ")} ya están` : `El plano ${yaEstan[0]} ya está`} en su carpeta del año: se sustituirá por el borrador con el corte confirmado.` } } };
      }
    }
    return {
      corteConfirmado: { huella: confirmacion.huella, por: confirmacion.por, fecha: confirmacion.fecha, filename: planos[0].filename, plano: planos[0].plano,
        ...(planos.length > 1 ? { planos: planos.map(({ filename, plano }) => ({ filename, plano })) } : {}), ...(datos ? { datos } : {}) },
      async escribir() {
        for (const p of planos) {
          try {
            await deps.escribir({ filename: p.filename, savedPath: p.plano, contenido: await readFile(p.ruta) });
          } catch (error) {
            registrar(`Pedido ${orderCode}: no se pudo pasar el borrador a su carpeta: ${(error as Error).message}`);
            throw new ErrorFlujoDwg(motivoPlano(error, p.filename), 500);
          }
        }
      },
      async limpiar() {
        try {
          for (const p of planos) await rm(p.ruta, { force: true });
          await deps.confirmaciones!.borrar(orderCode);
          await deps.confirmaciones!.borrar(claveDatos(orderCode));
          return [];
        } catch (error) {
          registrar(`Pedido ${orderCode}: no se pudo quitar el borrador: ${(error as Error).message}`);
          return [`El plano ya está en su carpeta, pero no se pudo quitar el borrador ${planos.map((p) => p.filename).join(" · ")}: bórralo a mano.`];
        }
      },
    };
  }

  function carpetaDePlanos(ajustes: AjustesFlujoDwg, orderCode: string, technician: string) {
    if (!ajustes.corteLonaPlanoDirectory) throw new ErrorFlujoDwg('Falta la carpeta de planos del corte en Configuración.', 409);
    return deps.toldos ? carpetasPlanosToldos(ajustes.corteLonaPlanoDirectory, orderCode, technician).toldos
      : carpetaCorte(ajustes.corteLonaPlanoDirectory, { orderCode, technician });
  }

  function destinoToldos(filename: string, destino: string, revisado?: CorteConfirmado) {
    if (!deps.toldos || !revisado) return destino;
    const previo = planosDe(revisado).find(p => path.parse(p.filename).name.toLowerCase() === path.parse(filename).name.toLowerCase());
    if (!previo) return destino;
    if (path.extname(previo.filename).toLowerCase() !== path.extname(filename).toLowerCase()) {
      throw new ErrorFlujoDwg('El corte nuevo tiene otro formato. Regenera el corte cuando se pueda guardar como ' + path.extname(previo.filename).slice(1).toUpperCase() + '.', 409);
    }
    return previo.plano;
  }

  /** El DWG guardado manda. Mantener permite guardar datos sin aceptar todavía el corte. */
  async function prepararRegeneracion({ orderCode, technician, usuario, datos, preparar, revisado, propios }: {
    orderCode: string; technician: string; usuario: string; datos?: string; revisado?: CorteConfirmado;
    /** Otros planos que la web ya escribió para este pedido y puede sustituir. */
    propios?: string[];
    preparar: (carpeta: string) => Promise<{ ficheros: FicheroPlano[]; avisos: string[] }>;
  }) {
    const ajustes = await deps.ajustes();
    if (!deps.editable || !ajustes.productionEnabled) throw new ErrorFlujoDwg('La escritura del corte no está activada.', 403);
    const carpeta = carpetaDePlanos(ajustes, orderCode, technician);
    const copias = deps.toldos && carpetasPlanosToldos(ajustes.corteLonaPlanoDirectory!, orderCode, technician).anteriores;
    const preparado = await preparar(carpeta);
    if (!preparado.ficheros.length) throw new ErrorFlujoDwg(preparado.avisos.at(-1) || 'No se pudo preparar el corte.', 409);
    const ficheros = preparado.ficheros.map(f => ({ ...f, savedPath: destinoToldos(f.filename, f.savedPath, revisado) }));
    await negarPlanosAjenos(ficheros.map(f => ({ filename: f.filename, ruta: f.savedPath })), revisado, propios);
    const huellas = [];
    for (const f of ficheros) {
      const dxf = deps.leerContenido ? await deps.leerContenido(f) : Buffer.from(f.contenido).toString('utf8');
      const corte = corteDelPlano(dxf);
      if (corte.error) throw new ErrorFlujoDwg(corte.error, 409);
      if (entidadesBot(corte.entidades).noConvertibles.length) throw new ErrorFlujoDwg('El corte calculado contiene objetos que no se pueden mandar al bot (bloques, sombreados…).', 409);
      huellas.push(corte.huella!);
    }
    const planos = ficheros.map(f => ({ filename: f.filename, plano: f.savedPath }));
    const corteConfirmado: CorteConfirmado = { huella: huellaJunta(huellas), por: usuario, fecha: ahora(), ...planos[0], planos, datos,
      ...(deps.toldos && revisado ? { huellaAprobada: revisado.huellaAprobada ?? revisado.huella } : {}) };
    const anteriores = new Map<string, Buffer | null>();
    const escritos = new Set<string>();
    async function deshacer() {
      for (const [ruta, contenido] of anteriores) {
        if (!escritos.has(ruta)) continue;
        if (contenido === null) await rm(ruta, { force: true });
        else await deps.escribir({ filename: path.basename(ruta), savedPath: ruta, contenido });
        escritos.delete(ruta);
      }
      anteriores.clear();
    }
    return { corteConfirmado, avisos: preparado.avisos, deshacer,
      async escribir() {
        // La preparación y todas las preguntas han terminado antes de sustituir el primer plano.
        let nombre = ficheros[0].filename;
        try {
          for (const f of ficheros) {
            nombre = f.filename;
            const anterior = await leerPlanoAnterior(f.savedPath);
            anteriores.set(f.savedPath, anterior);
            if (copias && anterior) await guardarCopiaPlano(copias, f.filename, anterior, ahora());
          }
          if (copias && revisado) for (const p of planosDe(revisado)) {
            if (anteriores.has(p.plano)) continue;
            const anterior = await leerPlanoAnterior(p.plano);
            if (anterior) await guardarCopiaPlano(copias, p.filename, anterior, ahora());
          }
          for (const f of ficheros) {
            nombre = f.filename;
            await deps.escribir(f);
            escritos.add(f.savedPath);
            if (copias) await guardarCopiaPlano(copias, f.filename, f.contenido, ahora());
          }
        } catch (error) {
          registrar(`Pedido ${orderCode}: no se pudo regenerar ${nombre}: ${(error as Error).stack ?? String(error)}`);
          await deshacer();
          throw new ErrorFlujoDwg(motivoPlano(error, nombre), 500);
        }
      },
      async limpiar() {
        anteriores.clear();
        escritos.clear();
        try {
          // Los borradores y planos obsoletos se retiran solo después de guardar el pedido.
          const borradores = ajustes.corteBorradoresDirectory ? await borradoresDe(ajustes.corteBorradoresDirectory, orderCode) : [];
          const obsoletos = revisado ? planosDe(revisado).filter(p => !planos.some(n => n.plano === p.plano)) : [];
          const sobrantes = [...borradores.map(b => b.ruta), ...obsoletos.map(p => p.plano)]
            .filter(ruta => !planos.some(p => p.plano === ruta));
          for (const ruta of sobrantes) await rm(ruta, { force: true });
          await deps.confirmaciones?.borrar(orderCode);
          await deps.confirmaciones?.borrar(claveDatos(orderCode));
          return [] as string[];
        } catch { return ['El corte nuevo está guardado, pero no se pudieron quitar todos los planos anteriores.']; }
      } };
  }

  /** El corte existente se comprueba sin modificar sus archivos hasta que se guarda. */
  async function alGuardarEditable({ orderCode, technician, datos, revisado, aceptarHuella, mantener, usuario, pendienteAceptacion, propios }: {
    orderCode: string; technician: string; datos?: string; revisado?: CorteConfirmado; aceptarHuella?: string; mantener: boolean; usuario?: string; propios?: string[];
    pendienteAceptacion: boolean;
  }) {
    const ajustes = await deps.ajustes();
    const borradores = ajustes.corteBorradoresDirectory ? await borradoresDe(ajustes.corteBorradoresDirectory, orderCode) : [];
    if (!borradores.length && !revisado) throw new ErrorFlujoDwg('Abre o genera el corte antes de guardar para revisión.', 409);
    const aceptado = borradores.length ? await deps.confirmaciones?.leer(orderCode) : revisado;
    const fuentes = borradores.length ? borradores.map(b => ({ filename: b.filename, plano: b.ruta })) : planosDe(revisado!);
    const temporal: CorteConfirmado = { huella: aceptado?.huella ?? '', por: aceptado?.por ?? '', fecha: aceptado?.fecha ?? '',
      filename: fuentes[0].filename, plano: fuentes[0].plano, planos: fuentes };
    // También comprueba bloques y sombreados, antes de aceptar o escribir nada.
    const dwg = await corteDelDwg(temporal);
    const cambiados = dwg.huella !== temporal.huella;
    if (!mantener && (cambiados || pendienteAceptacion) && aceptarHuella !== dwg.huella) return { respuesta: preguntaHuella(dwg) };
    const carpeta = borradores.length ? carpetaDePlanos(ajustes, orderCode, technician) : '';
    const copias = deps.toldos && ajustes.corteLonaPlanoDirectory && carpetasPlanosToldos(ajustes.corteLonaPlanoDirectory, orderCode, technician).anteriores;
    const destinos = fuentes.map(p => ({ ...p, destino: borradores.length && ajustes.productionEnabled
      ? destinoToldos(p.filename, path.join(carpeta, p.filename), revisado) : p.plano }));
    await negarPlanosAjenos(destinos.filter(p => p.plano !== p.destino).map(p => ({ filename: p.filename, ruta: p.destino })), revisado, propios);
    const corteConfirmado: CorteConfirmado = { ...temporal,
      ...(!mantener ? { huella: dwg.huella, por: cambiados || pendienteAceptacion ? usuario || technician : temporal.por, fecha: cambiados || pendienteAceptacion ? ahora() : temporal.fecha } : {}),
      plano: destinos[0].destino, planos: destinos.map(p => ({ filename: p.filename, plano: p.destino })),
      datos: mantener ? revisado?.datos : datos,
      ...(deps.toldos && revisado ? { huellaAprobada: revisado.huellaAprobada ?? revisado.huella } : {}) };
    const anteriores = new Map<string, Buffer | null>();
    const escritos = new Set<string>();
    async function deshacer() {
      for (const [ruta, contenido] of anteriores) {
        if (!escritos.has(ruta)) continue;
        if (contenido === null) await rm(ruta, { force: true });
        else await deps.escribir({ filename: path.basename(ruta), savedPath: ruta, contenido });
        escritos.delete(ruta);
      }
      anteriores.clear();
    }
    return { corteConfirmado, deshacer,
      async escribir() {
        if (!ajustes.productionEnabled) return;
        let nombre = destinos[0].filename;
        try {
          for (const p of destinos) {
            nombre = p.filename;
            if (p.plano !== p.destino) {
              const anterior = await leerPlanoAnterior(p.destino);
              anteriores.set(p.destino, anterior);
              if (copias && anterior) await guardarCopiaPlano(copias, p.filename, anterior, ahora());
              const contenido = await readFile(p.plano);
              await deps.escribir({ filename: p.filename, savedPath: p.destino, contenido });
              escritos.add(p.destino);
              if (copias) await guardarCopiaPlano(copias, p.filename, contenido, ahora());
            } else if (copias) {
              await guardarCopiaPlano(copias, p.filename, await readFile(p.plano), ahora());
            }
          }
        } catch (error) {
          registrar(`Pedido ${orderCode}: no se pudo guardar ${nombre}: ${(error as Error).stack ?? String(error)}`);
          await deshacer();
          throw new ErrorFlujoDwg(motivoPlano(error, nombre), 500);
        }
      },
      async limpiar() {
        anteriores.clear();
        escritos.clear();
        if (!ajustes.productionEnabled) return dwg.avisos;
        try {
          for (const b of borradores) await rm(b.ruta, { force: true });
          await deps.confirmaciones?.borrar(orderCode);
          await deps.confirmaciones?.borrar(claveDatos(orderCode));
          return dwg.avisos;
        } catch {
          return [...dwg.avisos, 'El corte está guardado, pero no se pudo quitar su borrador.'];
        }
      } };
  }

  async function localizarCandidatos(orderCode: string, technician: string, confirmado: CorteConfirmado, filename: string) {
    const destino = planosDe(confirmado).find(p => p.filename === filename);
    if (!destino) throw new ErrorFlujoDwg('Ese plano ya no corresponde al pedido. Vuelve a abrir la ficha.', 409);
    const ajustes = await deps.ajustes();
    if (!ajustes.corteLonaPlanoDirectory) throw new ErrorFlujoDwg('Falta la carpeta de planos del corte en Configuración.', 409);
    const carpetas = carpetasPlanosToldos(ajustes.corteLonaPlanoDirectory, orderCode, technician);
    const base = orderCode.toUpperCase().match(/^AR\d{7}(?:_\d+)?/)?.[0] ?? orderCode.toUpperCase();
    const carpetasInaccesibles: string[] = [];
    async function listar(carpeta: string, coincide: (nombre: string) => boolean) {
      try { return await listarPlanosDirectos(carpeta, coincide); }
      catch (error) {
        registrar('No se pudo buscar planos en ' + carpeta + ': ' + (error as Error).message);
        carpetasInaccesibles.push(carpeta);
        return [];
      }
    }
    const nombrePedido = (nombre: string) => nombre.toUpperCase().startsWith(base) && !/^(?:\d|_\d)/.test(nombre.slice(base.length));
    const directorios = [...new Set([carpetas.anio, carpetas.toldos, ajustes.corteBorradoresDirectory].filter((r): r is string => Boolean(r)))];
    const encontrados = (await Promise.all(directorios.map(r => listar(r, nombrePedido)))).flat();
    const { name, ext } = path.parse(filename);
    const copias = await listar(carpetas.anteriores, nombre => nombre.startsWith(name + ' ') && path.extname(nombre).toLowerCase() === ext.toLowerCase());
    const conFecha = async (e: typeof encontrados[number]) => ({
      ...e, id: sha256Plano(e.ruta),
      fecha: await stat(e.ruta).then(s => s.mtime.toISOString(), () => '')
    });
    const candidatos = await Promise.all(encontrados.map(conFecha));
    const todasLasCopias = await Promise.all(copias.map(conFecha));
    const recientes = (a: typeof candidatos[number], b: typeof candidatos[number]) =>
      b.fecha.localeCompare(a.fecha) || b.nombre.localeCompare(a.nombre, 'es', { numeric: true });
    const rutaVisible = (r: string) => rutaDeRed(r, ajustes.corteBorradoresDirectory, ajustes.corteBorradoresRed) || r;
    return { destino, candidatos: candidatos.filter(c => c.fecha).sort(recientes), copias: todasLasCopias.filter(c => c.fecha).sort(recientes),
      ajustes, carpetaCopias: carpetas.anteriores, rutaVisible, carpetasInaccesibles: carpetasInaccesibles.map(rutaVisible) };
  }

  type Candidato = Awaited<ReturnType<typeof localizarCandidatos>>['candidatos'][number];

  async function leerCandidato(candidato: Candidato, destino: string) {
    try {
      const contenido = await readFile(candidato.ruta);
      const fichero = { filename: candidato.nombre, savedPath: candidato.ruta, contenido };
      const dxf = deps.leerContenido ? await deps.leerContenido(fichero) : contenido.toString('utf8');
      const corte = corteDelPlano(dxf);
      const problema = !corte.recuadro ? 'Este plano no tiene recuadro CORTE: no vale para el corte.' : corte.error;
      const noConvertibles = entidadesBot(corte.entidades).noConvertibles.length;
      const valido = !problema && !noConvertibles;
      const formato = path.extname(destino).slice(1).toUpperCase();
      const otroFormato = path.extname(candidato.nombre).slice(1).toUpperCase();
      const motivo = problema || (noConvertibles ? 'Hay objetos en el recuadro CORTE que no se pueden mandar al bot. Revísalos en ZWCAD.'
        : otroFormato !== formato ? 'Este es un ' + otroFormato + '; guárdalo como ' + formato + ' en ZWCAD para usarlo.'
        : rutaComparable(candidato.ruta) === rutaComparable(destino) ? 'Este es el plano que ya usa el pedido.' : '');
      return { contenido, dxf, avisos: corte.avisos as string[], huella: corte.huella ?? '', sha256: sha256Plano(contenido), valido, usable: !motivo, motivo };
    } catch (error) {
      registrar('No se pudo leer el candidato ' + candidato.ruta + ': ' + (error as Error).message);
      return { valido: false, usable: false, motivo: 'No se pudo leer este plano. Comprueba que abre en ZWCAD.' };
    }
  }

  async function huellasDeOtros(confirmado: CorteConfirmado, filename: string) {
    const huellas: string[] = [];
    for (const p of planosDe(confirmado).filter(p => p.filename !== filename)) {
      try {
        if (!await existeFichero(p.plano)) return null;
        const corte = await leerCorte(p.plano);
        if (corte.error || entidadesBot(corte.entidades).noConvertibles.length) return null;
        huellas.push(corte.huella!);
      } catch { return null; }
    }
    return huellas;
  }

  async function buscarCandidatos(orderCode: string, technician: string, confirmado: CorteConfirmadoConEscritos, filename: string, vistaId?: string) {
    const lista = await localizarCandidatos(orderCode, technician, confirmado, filename);
    const otras = await huellasDeOtros(confirmado, filename);
    const escrito = confirmado.archivosEscritos?.find(p => rutaComparable(p.plano) === rutaComparable(lista.destino.plano));
    async function presentar(c: Candidato) {
      const leido = await leerCandidato(c, lista.destino.plano);
      const coincide = leido.valido && (otras
        ? huellaJunta([...otras, leido.huella!]) === (confirmado.huellaAprobada ?? confirmado.huella)
        : leido.sha256 === escrito?.sha256);
      const vista = vistaId === c.id && leido.dxf ? cortesDelDxf(leido.dxf).map(corte => ({ ...corte, archivo: c.nombre })) : undefined;
      return { id: c.id, nombre: c.nombre, carpeta: lista.rutaVisible(c.carpeta), fecha: c.fecha,
        valido: leido.valido, usable: leido.usable, motivo: leido.motivo, avisos: leido.avisos ?? [], coincide, sha256: leido.sha256, vista };
    }
    const candidatos = [];
    for (const c of lista.candidatos) {
      if (!vistaId || vistaId === c.id) candidatos.push(await presentar(c));
    }
    const ultima = lista.copias[0];
    return { candidatos, ultimaCopia: ultima && (!vistaId || vistaId === ultima.id) ? await presentar(ultima) : null,
      carpetasInaccesibles: lista.carpetasInaccesibles, escrituraActivada: Boolean(lista.ajustes.productionEnabled) };
  }

  async function usarCandidato(orderCode: string, technician: string, confirmado: CorteConfirmadoConEscritos, filename: string,
    id: string, sha256: string, usuario: string, guardar: (corte: CorteConfirmadoConEscritos, nota: string) => Promise<void>, aprobadoEn?: string | null) {
    const lista = await localizarCandidatos(orderCode, technician, confirmado, filename);
    if (!lista.ajustes.productionEnabled) throw new ErrorFlujoDwg('La escritura del corte no está activada.', 403);
    const candidato = [...lista.candidatos, ...lista.copias.slice(0, 1)].find(c => c.id === id);
    if (!candidato) throw new ErrorFlujoDwg('Ese plano ya no está en la lista. Vuelve a buscarlo.', 409);
    const anterior = await leerPlanoAnterior(lista.destino.plano);
    const leido = await leerCandidato(candidato, lista.destino.plano);
    if (!leido.usable || !leido.contenido) throw new ErrorFlujoDwg(leido.motivo, 409);
    if (leido.sha256 !== sha256) throw new ErrorFlujoDwg('El plano ha cambiado. Vuelve a abrir su vista previa.', 409);
    const otras = await huellasDeOtros(confirmado, filename);
    const huella = otras ? huellaJunta([...otras, leido.huella]) : '';
    let huellaAprobada = confirmado.huellaAprobada ?? confirmado.huella;
    if (anterior && otras && aprobadoEn && Date.parse(aprobadoEn) > await ultimoCambio(confirmado)) {
      const previo = await leerCorte(lista.destino.plano).catch(() => null);
      if (previo?.huella && !previo.error) huellaAprobada = huellaJunta([...otras, previo.huella]);
    }
    const fecha = ahora();
    if (anterior) await guardarCopiaPlano(lista.carpetaCopias, filename, anterior, fecha);
    const ruta = lista.destino.plano;
    const enDisco = await leerPlanoAnterior(ruta);
    if (anterior ? !enDisco?.equals(anterior) : enDisco !== null) {
      throw new ErrorFlujoDwg('El plano del pedido ha cambiado durante la búsqueda. Vuelve a buscarlo.', 409);
    }
    await deps.escribir({ filename, savedPath: ruta, contenido: leido.contenido });
    try {
      const archivosEscritos = await registrarArchivosEscritos([lista.destino]);
      if (archivosEscritos[0]?.sha256 !== sha256) throw new ErrorFlujoDwg('No se pudo verificar la copia del plano.', 409);
      const corteConfirmado = { ...confirmado, huella, huellaAprobada, por: usuario, fecha,
        archivosEscritos: [...(confirmado.archivosEscritos ?? []).filter(p => rutaComparable(p.plano) !== rutaComparable(ruta)), ...archivosEscritos] };
      const requiereRevision = Boolean(huella && huella !== huellaAprobada);
      const nota = 'Plano ' + filename + ' sustituido por una copia de ' + candidato.nombre + ' por ' + usuario + '.'
        + (requiereRevision ? ' El corte ha cambiado y debe volver a revisión.' : '');
      await guardar(corteConfirmado, nota);
      return { corteConfirmado, requiereRevision, faltanPlanos: !otras };
    } catch (error) {
      if (anterior) await deps.escribir({ filename, savedPath: ruta, contenido: anterior });
      else await rm(ruta, { force: true });
      throw error;
    }
  }

  const preguntaHuella = ({ huella, avisos }: { huella: string; avisos: string[] }): Respuesta => ({ status: 409, cuerpo: { cambioCorte: true, huella, avisos,
    error: conAvisos('El corte tiene cambios desde la última vez', avisos) } });

  /** Aceptación explícita por huella: una aprobación en CoordinaOT no acepta el DWG. */
  async function aceptarActual(confirmado: CorteConfirmado, huella: string | undefined, usuario: string, forzar = false) {
    const dwg = await corteDelDwg(confirmado);
    if ((forzar || dwg.huella !== confirmado.huella) && huella !== dwg.huella) return { respuesta: preguntaHuella(dwg) };
    return { corteConfirmado: { ...confirmado, huella: dwg.huella,
      ...(huella === dwg.huella ? { por: usuario, fecha: ahora() } : {}) }, dwg };
  }

  /**
   * Fase 3: el DXF del bot del DWG revisado tal como está ahora (con lo que se haya cambiado en ZWCAD): lo de dentro del
   * recuadro CORTE, en las capas del bot, sin cotas ni recuadro. Con varios planos, uno encima de otro, como las telas del
   * DXF del bot de siempre. También devuelve su huella y los planos en DXF (`plano`, el primero).
   */
  async function corteDelDwg(confirmado: CorteConfirmado) {
    if (!deps.leer) throw new ErrorFlujoDwg("Este servidor no puede leer el plano del corte.", 503);
    const planos = planosDe(confirmado);
    for (const p of planos) {
      if (!(await existeFichero(p.plano))) {
        throw new ErrorFlujoDwg(`No está el plano revisado ${p.filename} en su carpeta: no se puede sacar el corte.`, 409);
      }
    }
    const leido = await leerCortes(planos.map((p) => ({ filename: p.filename, ruta: p.plano })));
    if (leido.error) throw new ErrorFlujoDwg(leido.error, 409);
    const juntos = { lineas: [] as Linea[], textos: [] as Texto[], arcos: [] as Arco[], circulos: [] as Circulo[] };
    let noConvertibles = 0, siguiente = 0;
    for (const corte of leido.cortes) {
      const bot = entidadesBot(corte.entidades) as { lineas: Linea[]; textos: Texto[]; arcos: Arco[]; circulos: Circulo[]; noConvertibles: unknown[] };
      noConvertibles += bot.noConvertibles.length;
      const ys = [...bot.lineas.flatMap((l) => [l.y1, l.y2]), ...bot.textos.map((t) => t.y), ...bot.arcos.flatMap((a) => [a.y - a.r, a.y + a.r]),
        ...bot.circulos.flatMap((c) => [c.y - c.r, c.y + c.r])];
      if (!ys.length) continue;
      const dy = siguiente - Math.min(...ys);
      juntos.lineas.push(...bot.lineas.map((l) => ({ ...l, y1: l.y1 + dy, y2: l.y2 + dy })));
      juntos.textos.push(...bot.textos.map((t) => ({ ...t, y: t.y + dy })));
      juntos.arcos.push(...bot.arcos.map((a) => ({ ...a, y: a.y + dy })));
      juntos.circulos.push(...bot.circulos.map((c) => ({ ...c, y: c.y + dy })));
      siguiente = Math.max(...ys) + dy + 1000;
    }
    if (noConvertibles) {
      throw new ErrorFlujoDwg(`En el recuadro CORTE hay ${noConvertibles} ${noConvertibles === 1 ? "objeto" : "objetos"} que no se pueden mandar al bot (bloques, sombreados…): explótalos o bórralos en ZWCAD.`, 409);
    }
    return { huella: leido.huella, avisos: leido.cortes.flatMap(c => c.avisos), dxf: escribirDxf2004(juntos) as string, plano: leido.cortes[0].dxf, planos: leido.cortes.map((c) => c.dxf) };
  }

  /**
   * «Abrir corte» en la revisión (Iván, 26/10/2026: «faltan los botones de abrir corte en las revisiones»): el enlace
   * tgm-pedidos: de cada DWG revisado, en la carpeta del año. La ruta de red sale del mismo montaje que los borradores.
   */
  async function estadoRevisado(confirmado: CorteConfirmadoConEscritos) {
    const ajustes = await deps.ajustes();
    const planosRevisados = await Promise.all(planosDe(confirmado).map(async p => {
      const escrito = confirmado.archivosEscritos?.find(r => rutaComparable(r.plano) === rutaComparable(p.plano));
      const estado = await estadoArchivoRevisado(p.plano, escrito, confirmado.fecha, existeFichero);
      const red = rutaDeRed(p.plano, ajustes.corteBorradoresDirectory, ajustes.corteBorradoresRed);
      return { filename: p.filename, estado, ruta: red || p.plano,
        url: red ? 'tgm-pedidos://open?kind=cad&path=' + encodeURIComponent(red) : null };
    }));
    const planoRevisado = (['inaccesible', 'falta', 'cambiado', 'ok'] as const).find(e => planosRevisados.some(p => p.estado === e)) ?? 'ok';
    return { planoRevisado, planosRevisados };
  }

  async function enlacesRevisado(confirmado: CorteConfirmado) {
    const ajustes = await deps.ajustes();
    const ficheros = [];
    for (const p of planosDe(confirmado)) {
      if (!(await existeFichero(p.plano))) throw new ErrorFlujoDwg(`No está el plano revisado ${p.filename} en su carpeta.`, 409);
      const ruta = rutaDeRed(p.plano, ajustes.corteBorradoresDirectory, ajustes.corteBorradoresRed);
      if (!ruta) throw new ErrorFlujoDwg("No se sabe la ruta de red del plano: revisa la carpeta de borradores en Configuración.", 409);
      ficheros.push({ filename: p.filename, ruta, url: `tgm-pedidos://open?kind=cad&path=${encodeURIComponent(ruta)}` });
    }
    return { ficheros };
  }

  /** Fase 4: los DWG revisados tal como están, en DXF, para imprimir sus presentaciones. */
  async function planosDelDwg(confirmado: CorteConfirmado) {
    if (!deps.leer) throw new ErrorFlujoDwg("Este servidor no puede leer el plano del corte.", 503);
    const planos = [];
    for (const p of planosDe(confirmado)) {
      if (!(await existeFichero(p.plano))) throw new ErrorFlujoDwg(`No está el plano revisado ${p.filename} en su carpeta.`, 409);
      planos.push(await deps.leer(p.plano));
    }
    return planos;
  }

  /**
   * Fase 3, al mandar: si el corte del DWG ya no es el que se confirmó (y revisó), se pregunta; si se acepta, queda la nota.
   * Si hay que revisarlo, se pasa a revisión en CoordinaOT (Iván, 25/10/2026): aprobado otra vez después del último cambio
   * del DWG (`aprobadoEn`, la última aprobación de sus OF), sale sin preguntar.
   */
  async function antesDeMandar(confirmado: CorteConfirmadoConEscritos, aceptarCambio: boolean | { huella?: unknown } | undefined,
    usuario: string, aprobadoEn?: string | null):
    Promise<{ respuesta: Respuesta } | { dwg: Awaited<ReturnType<typeof corteDelDwg>>; nota: string; avisos?: string[];
      excepcion?: { huella: string; usuario: string; fecha: string } }> {
    const dwg = await corteDelDwg(confirmado);
    const mismaHuella = dwg.huella === (deps.toldos ? confirmado.huellaAprobada ?? confirmado.huella : confirmado.huella);
    const permiso = typeof aceptarCambio === 'object' && aceptarCambio ? aceptarCambio : undefined;
    const permisoDesfasado = permiso?.huella && permiso.huella !== dwg.huella;
    if (mismaHuella && !permisoDesfasado) {
      const cambiado = deps.toldos && (await estadoRevisado(confirmado)).planoRevisado === 'cambiado';
      const avisos = [...(cambiado ? ['El corte sigue igual. Genera de nuevo el PDF para recoger los cambios del plano.'] : []), ...dwg.avisos];
      return { dwg, nota: "", ...(avisos.length ? { avisos } : {}) };
    }
    const aprobado = aprobadoEn ? Date.parse(aprobadoEn) : NaN;
    if (!permisoDesfasado && Number.isFinite(aprobado) && aprobado > await ultimoCambio(confirmado)) {
      return { dwg, nota: "Corte cambiado en el DWG y aprobado de nuevo en CoordinaOT.", ...(dwg.avisos.length ? { avisos: dwg.avisos } : {}) };
    }
    if (deps.toldos) {
      // Iván, 03/12/2026: «Mandar igual» sin motivo; queda quién, cuándo y la huella del corte que se mandó.
      if (permiso?.huella === dwg.huella) {
        return { dwg, excepcion: { huella: dwg.huella, usuario, fecha: ahora() },
          nota: 'Corte cambiado tras aprobar. ' + usuario + ' decidió mandarlo igual.' };
      }
      return { respuesta: { status: 409, cuerpo: { cambioCorte: true, mandarIgual: true, huella: dwg.huella,
        error: conAvisos('El corte del DWG ha cambiado desde que se revisó. Devuelve las OF a revisión en CoordinaOT o mándalo igual.', dwg.avisos) } } };
    }
    if (aceptarCambio !== true) {
      return { respuesta: { status: 409, cuerpo: { cambioCorte: true,
        error: conAvisos("El corte del DWG ha cambiado desde que se confirmó y se revisó. Si lo mandas, irá con esos cambios y quedará apuntado. Si hay que revisarlo, pásalo a revisión en CoordinaOT: cuando lo aprueben otra vez, saldrá sin preguntar.", dwg.avisos) } } };
    }
    return { dwg, nota: `Corte cambiado en el DWG después de confirmarlo; lo mandó ${usuario} con los cambios.` };
  }

  /**
   * En qué paso está el corte de un pedido, para que la pantalla ponga los botones cuando tocan (Iván, 26/10/2026):
   * si hay borrador, si está confirmado y si el DWG se ha guardado después de confirmarlo. Sin leer el DWG (eso lo hace
   * «Guardar para revisión», con la huella): basta la fecha del fichero, con un minuto de margen por los relojes.
   */
  async function estado(orderCode: string) {
    const ajustes = await deps.ajustes();
    if (!activo(ajustes)) return { activo: false as const };
    const borradores = ajustes.corteBorradoresDirectory ? await borradoresDe(ajustes.corteBorradoresDirectory, orderCode) : [];
    const confirmacion = borradores.length ? await deps.confirmaciones?.leer(orderCode) : null;
    let cambiadoTrasConfirmar = false;
    if (confirmacion) {
      const limite = Date.parse(confirmacion.fecha) + 60_000;
      for (const b of borradores) if ((await stat(b.ruta)).mtimeMs > limite) cambiadoTrasConfirmar = true;
    }
    return { activo: true as const, borrador: borradores.length > 0, ficheros: borradores.map((b) => b.filename),
      ...(deps.editable ? { datos: (await deps.confirmaciones?.leer(claveDatos(orderCode)))?.huella, simulacion: !ajustes.productionEnabled,
        sinCarpetaBorradores: !ajustes.corteBorradoresDirectory || !ajustes.corteBorradoresRed } : {}),
      confirmado: confirmacion ? { por: confirmacion.por, fecha: confirmacion.fecha } : null, cambiadoTrasConfirmar };
  }

  return { activo, borrador, confirmar, estado, alGuardar, prepararRegeneracion, corteDelDwg, planosDelDwg, enlacesRevisado, estadoRevisado, antesDeMandar, aceptarActual, buscarCandidatos, usarCandidato };
}

/** Lo que hay que decidir y, detrás, lo que el técnico tiene que saber antes. */
const conAvisos = (texto: string, avisos: string[]) => (avisos.length ? [/[.!?]$/.test(texto) ? texto : texto + '.', ...avisos].join(' ') : texto);

type Linea = { capa: string; x1: number; y1: number; x2: number; y2: number };
type Texto = { capa: string; x: number; y: number; h: number; valor: string };
type Arco = { capa: string; x: number; y: number; r: number; desde: number; hasta: number };
type Circulo = { capa: string; x: number; y: number; r: number };

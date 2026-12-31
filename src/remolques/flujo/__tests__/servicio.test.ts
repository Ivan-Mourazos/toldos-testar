import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import pdfLib from "pdf-lib";
import casos from "../../__fixtures__/produccion-2026-09.json";
import type { BaquetonInput } from "../../calc/baqueton.ts";
import type { LonaInput } from "../../calc/lona.ts";
import { DEFAULT_PARAMS, type CalcParams } from "../../calc/params.ts";
import type { DatosHojaPedido, ElementoPedidoHoja } from "../../hoja/tipos.ts";
import { COORDINA_UNAVAILABLE } from "../../../reviewRules.js";
import { leerDatosPedido } from "../adjunto.ts";
import { crearAlmacenPedidosRemolques } from "../almacen.ts";
import { ErrorPedidoRemolques } from "../pedido.ts";
import {
  comprobadorPedidoToldos, crearServicioPedidosRemolques, esPedidoDeToldosSegunError, MENSAJE_TOLDOS_SIN_COMPROBAR, mensajePedidoDeRemolques,
  paramsDeLaPantalla, yaEsPedidoDeRemolques, type CorteRemolques, type EstadoCoordina,
} from "../servicio.ts";

// Para simular una carpeta que da un error de acceso al mirar si el PDF ya está (EACCES, red caída).
const sinAcceso = vi.hoisted(() => ({ activo: false }));
vi.mock("node:fs/promises", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...original,
    stat: (async (ruta: Parameters<typeof original.stat>[0], ...resto: unknown[]) => {
      if (sinAcceso.activo && String(ruta).endsWith("AR2604286-10.pdf")) throw Object.assign(new Error("EACCES"), { code: "EACCES" });
      return (original.stat as (...a: unknown[]) => unknown)(ruta, ...resto);
    }) as typeof original.stat,
  };
});

// Nada fuera de tmp/ del repositorio en las pruebas.
const TMP = path.join(process.cwd(), "tmp");
const temporales: string[] = [];
afterEach(() => {
  sinAcceso.activo = false;
  for (const dir of temporales.splice(0)) rmSync(dir, { recursive: true, force: true });
});

type Caso = { caso: string; tipo: "lona" | "baqueton"; input: LonaInput | BaquetonInput };
const elemento = (id: string, version: string, of: string, numeroPedido = "AR.26.04286"): ElementoPedidoHoja => {
  const c = (casos as Caso[]).find((x) => x.caso === id)!;
  return {
    version, tipo: c.tipo,
    input: { ...c.input, cabecera: { ...c.input.cabecera, numeroPedido, version, cliente: "TALLERES CAL", fecha: "2026-09-01", ordenFabricacion: of } },
  };
};
const ELEMENTOS = () => [elemento("lona-02", "10", "231780"), elemento("baqueton-01", "11", "231781")];
const APROBADAS: EstadoCoordina = {
  disponible: true,
  ofs: { "0231780": { estado: "aprobada", revisor: "jaime" }, "0231781": { estado: "aprobada", revisor: "jaime" } },
};

function montar({ generacion = true, coordina = APROBADAS, toldos = [] as string[], corte = undefined as CorteRemolques | undefined, registrar = undefined as ((mensaje: string) => void) | undefined } = {}) {
  mkdirSync(TMP, { recursive: true });
  const raiz = mkdtempSync(path.join(TMP, "remolques-servicio-"));
  temporales.push(raiz);
  const planteamientos = path.join(raiz, "PLANTEAMIENTOS");
  const oficina = path.join(raiz, "OFICINA TECNICA");
  mkdirSync(planteamientos);
  mkdirSync(oficina);
  const llamadas = { coordina: [] as Array<{ ofs: string[]; fresh?: boolean }>, pdf: [] as DatosHojaPedido[], despertar: [] as string[][] };
  let estadoCoordina = coordina;
  let retenido: { entrar: () => void; espera: Promise<void> } | null = null;
  const averias = { toldos: null as Error | null, almacenGuardar: null as Error | null };
  let retenidoToldos: { entrar: () => void; espera: Promise<void> } | null = null;
  const servicio = crearServicioPedidosRemolques({
    almacen: (() => {
      const real = crearAlmacenPedidosRemolques({ carpeta: async () => path.join(raiz, "interna") });
      return { ...real, guardar: async (pedido: Parameters<typeof real.guardar>[0]) => {
        if (averias.almacenGuardar) throw averias.almacenGuardar;
        return real.guardar(pedido);
      } };
    })(),
    ajustes: async () => ({
      productionEnabled: generacion,
      remolquesPlanteamientosDirectory: planteamientos,
      remolquesOficinaTecnicaDirectory: path.join(oficina, "{YYYY}"),
    }),
    despertarCarpetas: async (carpetas) => { llamadas.despertar.push(carpetas); },
    parametros: async () => DEFAULT_PARAMS,
    coordina: {
      statusOf: async (ofs, opciones) => {
        llamadas.coordina.push({ ofs, fresh: opciones?.fresh });
        return estadoCoordina;
      },
    },
    tecnicos: ["JAIME", "IVÁN", "ÁNGEL"],
    hacerPdf: async (datos) => {
      llamadas.pdf.push(datos);
      if (retenido) {
        retenido.entrar();
        await retenido.espera;
      }
      const documento = await pdfLib.PDFDocument.create();
      datos.elementos.forEach(() => documento.addPage([842, 595]));
      return documento.save();
    },
    esPedidoDeToldos: async (codigo) => {
      if (retenidoToldos) {
        retenidoToldos.entrar();
        await retenidoToldos.espera;
      }
      if (averias.toldos) throw averias.toldos;
      return toldos.includes(codigo);
    },
    corte,
    registrar,
    ahora: () => new Date("2026-10-01T08:00:00.000Z"),
  });
  return {
    servicio,
    llamadas,
    pdfPlan: path.join(planteamientos, "AR2604286-10.pdf"),
    pdfOficina: path.join(oficina, "2026", "AR2604286.pdf"),
    averias,
    oficina,
    interna: path.join(raiz, "interna"),
    cambiarCoordina: (nuevo: EstadoCoordina) => { estadoCoordina = nuevo; },
    /** El próximo PDF se queda esperando hasta soltarlo; `dentro` se cumple al empezar a hacerlo. */
    retenerPdf: () => {
      let entrar!: () => void;
      let abrir!: () => void;
      const dentro = new Promise<void>((resolver) => { entrar = resolver; });
      retenido = { entrar, espera: new Promise<void>((resolver) => { abrir = resolver; }) };
      return { dentro, soltar: () => { retenido = null; abrir(); } };
    },
    /** El próximo «Guardar» se queda esperando a mitad (al mirar si es de toldos) hasta soltarlo. */
    retenerGuardar: () => {
      let entrar!: () => void;
      let abrir!: () => void;
      const dentro = new Promise<void>((resolver) => { entrar = resolver; });
      retenidoToldos = { entrar, espera: new Promise<void>((resolver) => { abrir = resolver; }) };
      return { dentro, soltar: () => { retenidoToldos = null; abrir(); } };
    },
  };
}

type Servicio = ReturnType<typeof montar>["servicio"];
const guardar = (servicio: Servicio, extra: Record<string, unknown> = {}) =>
  servicio.guardar({ elementos: ELEMENTOS(), params: DEFAULT_PARAMS, savedBy: "IVÁN", ...extra });

async function falla(promesa: Promise<unknown>) {
  try {
    await promesa;
  } catch (error) {
    return [(error as { statusCode?: number }).statusCode, (error as Error).message];
  }
  throw new Error("no ha fallado");
}

describe("guardar para revisión", () => {
  it("crea el pedido pendiente con quien guarda como autor y sale en Pedidos de su año", async () => {
    const { servicio } = montar();
    const r = await guardar(servicio);
    expect(r.status).toBe(200);
    expect(r.cuerpo).toMatchObject({
      ok: true, overwritten: false,
      review: { orderCode: "AR2604286", kind: "remolques", status: "PENDING_REVIEW", summary: { technician: "IVÁN", reviewer: "JAIME", ofs: ["0231780", "0231781"] } },
    });
    expect((await servicio.listar(2026)).reviews.map((p) => p.orderCode)).toEqual(["AR2604286"]);
    expect((await servicio.listar(2025)).reviews).toEqual([]);
    const pedido = await servicio.obtener("ar.26.04286");
    expect(pedido.elementos.map((e) => e.input.cabecera.realizadoPor)).toEqual(["IVÁN", "IVÁN"]);
  });

  // Fase 2: guardar no es revisar ni requiere confirmar la sustitución del pedido.
  it("actualiza sin confirmar; el revisor sale de CoordinaOT y el autor no cambia", async () => {
    const { servicio } = montar();
    await guardar(servicio);
    expect((await guardar(servicio, { savedBy: "JAIME" })).status).toBe(200);
    const r = await guardar(servicio, { savedBy: "JAIME", confirmOverwrite: true });
    expect(r.cuerpo).toMatchObject({ overwritten: true, review: { summary: { technician: "IVÁN", reviewer: "JAIME" } } });
  });

  it("al generar, el pedido conserva su cliente de RPS", async () => {
    const { servicio } = montar();
    await guardar(servicio, { clienteRps: { codigo: "001300", nombre: "TALLERES CAL" } });
    await servicio.generar("AR2604286", {});
    expect(await servicio.obtener("AR2604286")).toMatchObject({ status: "PRODUCED", clienteRps: { codigo: "001300", nombre: "TALLERES CAL" } });
  });

  it("guarda con los parámetros que manda la pantalla y, si no manda, con los comunes", async () => {
    const { servicio } = montar();
    const propios: CalcParams = { ...DEFAULT_PARAMS, demasiaAlto: DEFAULT_PARAMS.demasiaAlto + 1 };
    await guardar(servicio, { params: propios });
    expect((await servicio.obtener("AR2604286")).params.demasiaAlto).toBe(propios.demasiaAlto);
    await servicio.guardar({ elementos: ELEMENTOS(), savedBy: "IVÁN", confirmOverwrite: true });
    expect((await servicio.obtener("AR2604286")).params).toEqual(DEFAULT_PARAMS);
    expect(paramsDeLaPantalla(propios)).toEqual(propios);
    expect(() => paramsDeLaPantalla({ ...DEFAULT_PARAMS, pasoOllaosDefecto: 0 }))
      .toThrow("Los parámetros de remolques del pedido no son válidos: «pasoOllaosDefecto» debe ser mayor que 0.");
  });

  it("guarda el cliente de RPS que manda la pantalla, sale en Pedidos y «Corregir» sin él no lo pierde", async () => {
    const { servicio } = montar();
    const r = await guardar(servicio, { clienteRps: { codigo: " 001300 ", nombre: " HIJOS DE PEDRO LOPEZ " } });
    expect(r.cuerpo).toMatchObject({ review: { clienteRps: { codigo: "001300", nombre: "HIJOS DE PEDRO LOPEZ" } } });
    expect((await servicio.obtener("AR2604286")).clienteRps).toEqual({ codigo: "001300", nombre: "HIJOS DE PEDRO LOPEZ" });
    expect((await servicio.listar(2026)).reviews[0].clienteRps).toEqual({ codigo: "001300", nombre: "HIJOS DE PEDRO LOPEZ" });

    await guardar(servicio, { confirmOverwrite: true });
    expect((await servicio.obtener("AR2604286")).clienteRps).toEqual({ codigo: "001300", nombre: "HIJOS DE PEDRO LOPEZ" });
    await guardar(servicio, { confirmOverwrite: true, clienteRps: null });
    expect((await servicio.obtener("AR2604286")).clienteRps).toEqual({ codigo: "001300", nombre: "HIJOS DE PEDRO LOPEZ" });

    await guardar(servicio, { confirmOverwrite: true, clienteRps: { codigo: "002000" } });
    expect((await servicio.obtener("AR2604286")).clienteRps).toEqual({ codigo: "002000", nombre: "" });
  });

  it("sin cliente de RPS el pedido no lleva el campo; uno mal hecho es un 400 y no guarda", async () => {
    const { servicio } = montar();
    await guardar(servicio);
    expect("clienteRps" in (await servicio.obtener("AR2604286"))).toBe(false);
    for (const malo of [{ codigo: 1300 }, { codigo: "  " }, "001300", { codigo: "001300", nombre: 5 }]) {
      expect(await falla(guardar(servicio, { confirmOverwrite: true, clienteRps: malo })))
        .toEqual([400, "El cliente de RPS del pedido no es válido: hace falta su código."]);
    }
    expect("clienteRps" in (await servicio.obtener("AR2604286"))).toBe(false);
  });

  it("no guarda un elemento incompleto, un número que es de toldos ni encima de uno generado", async () => {
    const { servicio } = montar({ toldos: ["AR2699999"] });
    const [lona] = ELEMENTOS();
    expect(await falla(servicio.guardar({ elementos: [{ ...lona, input: { ...lona.input, altoDelante: 0 } }], savedBy: "IVÁN" })))
      .toEqual([400, "Remolque 1: Introduce el alto delantero."]);
    expect(await falla(servicio.guardar({ elementos: [elemento("lona-02", "10", "1", "AR.26.99999")], savedBy: "IVÁN" })))
      .toEqual([409, "AR2699999 ya está guardado como pedido de toldos: un pedido es de toldos o de remolques. Revisa el número."]);
    await guardar(servicio);
    await servicio.generar("AR2604286", {});
    expect((await guardar(servicio, { confirmOverwrite: true })).cuerpo).toMatchObject({ unchanged: true });
    expect((await servicio.obtener("AR2604286")).entregaActual).toBe(10);
  });
});

describe("revisión: casos de error", () => {
  it("si no se puede comprobar si es de toldos, falla con 503, no guarda nada y suelta el bloqueo", async () => {
    const m = montar();
    m.averias.toldos = new ErrorPedidoRemolques(MENSAJE_TOLDOS_SIN_COMPROBAR, 503);
    expect(await falla(guardar(m.servicio))).toEqual([503, MENSAJE_TOLDOS_SIN_COMPROBAR]);
    expect((await m.servicio.listar(2026)).reviews).toEqual([]);
    m.averias.toldos = null;
    expect((await guardar(m.servicio)).status).toBe(200);
  });

  it("clasifica el error de leer el pedido de toldos: no está, fichero no entendible o no se sabe", () => {
    expect(esPedidoDeToldosSegunError(Object.assign(new Error("x"), { code: "ENOENT" }))).toBe(false);
    expect(esPedidoDeToldosSegunError(Object.assign(new Error("x"), { code: "NOT_EDITABLE_REVIEW_PDF" }))).toBe(true);
    expect(esPedidoDeToldosSegunError(new SyntaxError("json roto"))).toBe(true);
    for (const raro of [Object.assign(new Error("x"), { code: "EACCES" }), Object.assign(new Error("x"), { code: "EIO" }), new Error("otro")]) {
      try {
        esPedidoDeToldosSegunError(raro);
        throw new Error("no ha fallado");
      } catch (error) {
        expect([(error as { statusCode?: number }).statusCode, (error as Error).message]).toEqual([503, MENSAJE_TOLDOS_SIN_COMPROBAR]);
      }
    }
  });

  it("mira si un número es de toldos como el servidor: sin carpeta no; leído o no entendible sí; no está no", async () => {
    const tienda = (reviewDirectory: string, getReview: () => Promise<unknown>) => ({ getSettings: async () => ({ reviewDirectory }), getReview });
    const enoent = async () => { throw Object.assign(new Error("x"), { code: "ENOENT" }); };
    expect(await comprobadorPedidoToldos(tienda("", async () => ({})))("AR2604286")).toBe(false);
    expect(await comprobadorPedidoToldos(tienda("/t/{YYYY}", async () => ({})))("AR2604286")).toBe(true);
    expect(await comprobadorPedidoToldos(tienda("/t/{YYYY}", async () => { throw new SyntaxError("roto"); }))("AR2604286")).toBe(true);
    expect(await comprobadorPedidoToldos(tienda("/t/{YYYY}", enoent))("AR2604286")).toBe(false);
    const caida = comprobadorPedidoToldos(tienda("/t/{YYYY}", async () => { throw Object.assign(new Error("x"), { code: "EIO" }); }));
    expect(await falla(caida("AR2604286"))).toEqual([503, MENSAJE_TOLDOS_SIN_COMPROBAR]);
  });

  it("toldos no guarda un número que ya es de remolques; si la carpeta interna falla, toldos sigue", async () => {
    const m = montar();
    await guardar(m.servicio);
    const almacen = crearAlmacenPedidosRemolques({ carpeta: async () => m.interna });
    const avisos: string[] = [];
    const registrar = (mensaje: string) => { avisos.push(mensaje); };
    expect(await yaEsPedidoDeRemolques(almacen, "AR.26.04286", registrar)).toBe(true);
    expect(await yaEsPedidoDeRemolques(almacen, "AR2604287", registrar)).toBe(false);
    expect(mensajePedidoDeRemolques("AR2604286")).toBe("AR2604286 ya está guardado como pedido de remolques: un pedido es de toldos o de remolques. Revisa el número.");
    // Sin carpeta interna en Configuración: no hay pedidos de remolques, sin avisos.
    const sinCarpeta = crearAlmacenPedidosRemolques({ carpeta: async () => "" });
    expect(await yaEsPedidoDeRemolques(sinCarpeta, "AR2604286", registrar)).toBe(false);
    expect(avisos).toEqual([]);
    // Un fichero roto (o la carpeta caída) no para a toldos: se apunta y se sigue.
    writeFileSync(path.join(m.interna, "AR2604288.json"), "{ roto");
    expect(await yaEsPedidoDeRemolques(almacen, "AR2604288", registrar)).toBe(false);
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain("AR2604288");
  });

  it("quien guarda tiene que ser un técnico de la lista; params null cuenta como sin params", async () => {
    const { servicio } = montar();
    const aviso = [400, "Elige quién eres en «Soy» antes de guardar."];
    expect(await falla(guardar(servicio, { savedBy: "" }))).toEqual(aviso);
    expect(await falla(guardar(servicio, { savedBy: undefined }))).toEqual(aviso);
    expect(await falla(guardar(servicio, { savedBy: "NADIE" }))).toEqual(aviso);
    expect((await guardar(servicio, { params: null })).status).toBe(200);
    expect((await servicio.obtener("AR2604286")).params).toEqual(DEFAULT_PARAMS);
  });
});

describe("generar archivos", () => {
  it("con todo aprobado hace el PDF con el revisor, lo deja en las dos carpetas con los datos dentro y pasa a PRODUCED", async () => {
    const { servicio, llamadas, pdfPlan, pdfOficina } = montar();
    await guardar(servicio);
    const r = await servicio.generar("AR2604286", {});
    expect(r.status).toBe(200);
    expect(r.cuerpo).toMatchObject({
      ok: true, nombre: "AR2604286-10.pdf",
      review: { status: "PRODUCED", reviewedBy: "JAIME" },
      saved: [
        { type: "pdf", filename: "AR2604286-10.pdf", savedPath: pdfPlan },
        { type: "pdf", filename: "AR2604286.pdf", savedPath: pdfOficina },
      ],
    });
    expect(llamadas.coordina).toEqual([{ ofs: ["0231780", "0231781"], fresh: undefined }, { ofs: ["0231780", "0231781"], fresh: true }]);
    expect(llamadas.pdf[0].revisadoPor).toBe("JAIME");
    expect(llamadas.pdf[0].elementos.map((e) => e.version)).toEqual(["10", "11"]);
    const plan = readFileSync(pdfPlan);
    expect(plan.equals(readFileSync(pdfOficina))).toBe(true);
    const dentro = await leerDatosPedido(plan);
    expect(dentro).toMatchObject({
      orderCode: "AR2604286", status: "PRODUCED", reviewedBy: "JAIME",
      production: { files: [{ savedPath: pdfPlan }, { savedPath: pdfOficina }] },
    });
    expect(dentro.elementos.map((e) => e.input.cabecera.revision)).toEqual(["JAIME", "JAIME"]);
    expect(await servicio.obtener("AR2604286")).toEqual(dentro);
    // Ya generado: no se vuelve a hacer.
    expect(await servicio.generar("AR2604286", {})).toMatchObject({ status: 200, cuerpo: { ok: true, unchanged: true } });
    expect(llamadas.pdf).toHaveLength(1);
  });

  it("los datos dentro del PDF llevan los resultados recalculados con los parámetros del pedido, como la hoja", async () => {
    const { servicio, llamadas, pdfPlan, interna } = montar();
    const propios: CalcParams = { ...DEFAULT_PARAMS, demasiaAlto: DEFAULT_PARAMS.demasiaAlto + 1 };
    await guardar(servicio, { params: propios });
    // Un pedido con resultados y parámetros por elemento que ya no son los del cálculo (p. ej. de la web vieja).
    const fichero = path.join(interna, "AR2604286.json");
    const guardado = JSON.parse(readFileSync(fichero, "utf8"));
    guardado.elementos = guardado.elementos.map((e: Record<string, unknown>) => ({ ...e, result: { viejo: true }, paramsSnapshot: DEFAULT_PARAMS }));
    writeFileSync(fichero, JSON.stringify(guardado));
    expect((await servicio.generar("AR2604286", {})).status).toBe(200);
    const dentro = await leerDatosPedido(readFileSync(pdfPlan));
    expect(dentro.elementos.map((e) => e.version)).toEqual(["10", "11"]);
    expect(dentro.elementos.map((e) => e.result)).toEqual(llamadas.pdf[0].elementos.map((e) => e.result));
    expect(dentro.elementos.map((e) => e.result)).not.toContainEqual({ viejo: true });
    expect(dentro.elementos.map((e) => e.paramsSnapshot)).toEqual([propios, propios]);
    expect(await servicio.obtener("AR2604286")).toEqual(dentro);
  });

  it("no genera con la generación desactivada, sin aprobar o sin CoordinaOT", async () => {
    const apagado = montar({ generacion: false });
    await guardar(apagado.servicio);
    expect(await falla(apagado.servicio.generar("AR2604286", {})))
      .toEqual([403, "La generación de archivos está desactivada en Configuración: no se ha generado nada."]);
    const m = montar({ coordina: { disponible: true, ofs: { "0231780": { estado: "devuelta", nota: "cota" }, "0231781": { estado: "aprobada", revisor: "jaime" } } } });
    await guardar(m.servicio);
    expect(await falla(m.servicio.generar("AR2604286", {}))).toEqual([409, "Sin aprobar en CoordinaOT: A (0231780) devuelta."]);
    m.cambiarCoordina({ disponible: false, motivo: "CoordinaOT no responde." });
    expect(await falla(m.servicio.generar("AR2604286", {}))).toEqual([503, COORDINA_UNAVAILABLE]);
    expect(m.llamadas.pdf).toHaveLength(0);
    expect(existsSync(m.pdfPlan)).toBe(false);
  });

  it("sin OF identifica el baquetón que falta", async () => {
    const { servicio, interna } = montar();
    await guardar(servicio);
    // También se protegen pedidos antiguos guardados antes de exigir la OF al guardar.
    const ruta = path.join(interna, "AR2604286.json");
    const antiguo = JSON.parse(readFileSync(ruta, "utf8"));
    antiguo.elementos[1].input.cabecera.ordenFabricacion = "";
    writeFileSync(ruta, JSON.stringify(antiguo));
    expect(await falla(servicio.generar("AR2604286", {}))).toEqual([409, "Falta la OF en el baquetón B."]);
  });

  it("si un PDF ya está en las carpetas, pregunta antes de hacer nada y sustituye solo confirmando", async () => {
    const { servicio, pdfPlan, pdfOficina, llamadas } = montar();
    await guardar(servicio);
    mkdirSync(path.dirname(pdfOficina), { recursive: true });
    writeFileSync(pdfOficina, "%PDF-viejo");
    expect(await servicio.generar("AR2604286", {})).toEqual({ status: 409, cuerpo: { needsConfirmation: true, existing: ["AR2604286.pdf"] } });
    expect(llamadas.pdf).toHaveLength(0);
    expect((await servicio.generar("AR2604286", { confirmOverwrite: true })).status).toBe(200);
    expect(readFileSync(pdfOficina).equals(readFileSync(pdfPlan))).toBe(true);
  });

  it("no genera dos veces a la vez el mismo pedido", async () => {
    const m = montar();
    await guardar(m.servicio);
    const { dentro, soltar } = m.retenerPdf();
    const primero = m.servicio.generar("AR2604286", {});
    await dentro;
    expect(await m.servicio.generar("AR2604286", {})).toEqual({ status: 409, cuerpo: { error: "Ya se están generando los archivos de este pedido." } });
    soltar();
    expect((await primero).status).toBe(200);
  });

  it("no guarda encima de un pedido mientras se generan sus archivos", async () => {
    const m = montar();
    await guardar(m.servicio);
    const { dentro, soltar } = m.retenerPdf();
    const primero = m.servicio.generar("AR2604286", {});
    await dentro;
    expect(await guardar(m.servicio, { savedBy: "JAIME", confirmOverwrite: true })).toEqual({
      status: 409, cuerpo: { error: "Espera a que se generen los archivos antes de volver a guardar." },
    });
    soltar();
    expect((await primero).status).toBe(200);
    // Lo generado no se ha pisado: sigue PRODUCED y el autor no ha cambiado.
    expect(await m.servicio.obtener("AR2604286")).toMatchObject({ status: "PRODUCED", summary: { technician: "IVÁN" } });
  });

  it("no genera mientras se está guardando el mismo pedido, ni guarda dos veces a la vez", async () => {
    const m = montar();
    await guardar(m.servicio);
    const { dentro, soltar } = m.retenerGuardar();
    const guardando = guardar(m.servicio, { savedBy: "JAIME", confirmOverwrite: true });
    await dentro;
    expect(await m.servicio.generar("AR2604286", {})).toEqual({
      status: 409, cuerpo: { error: "Se está guardando este pedido: vuelve a intentarlo en un momento." },
    });
    expect(await guardar(m.servicio, { confirmOverwrite: true })).toEqual({
      status: 409, cuerpo: { error: "Se está guardando este pedido: vuelve a intentarlo en un momento." },
    });
    expect(m.llamadas.pdf).toHaveLength(0);
    soltar();
    expect((await guardando).status).toBe(200);
    // Terminado el guardado, ya se puede generar.
    expect((await m.servicio.generar("AR2604286", {})).status).toBe(200);
  });
});

describe("generar: carpetas de red", () => {
  it("despierta las dos carpetas de remolques antes de mirar si el PDF ya está, sin pasar por Configuración", async () => {
    const m = montar();
    await guardar(m.servicio);
    await m.servicio.generar("AR2604286", {});
    expect(m.llamadas.despertar).toEqual([[path.dirname(m.pdfPlan), path.dirname(path.dirname(m.pdfOficina))]]);
  });
});

describe("generar: corte de lona", () => {
  // Un corte de mentira que apunta lo que le piden; el de verdad tiene sus pruebas en corte/.
  function corteDePrueba({ fallaPreparar = false, fallaEscribir = false } = {}) {
    const llamadas = { preparar: [] as string[][], escritos: [] as string[] };
    const corte: CorteRemolques = {
      async preparar(pedido) {
        if (fallaPreparar) throw new Error("geometría rota");
        llamadas.preparar.push(pedido.elementos.map((e) => JSON.stringify(e.result).slice(0, 20)));
        return {
          ficheros: [
            { type: "corte-lona", material: "LONA PVC 580 GRIS CLARO 7038", filename: "AR2604286.dxf", savedPath: "/corte/AR2604286.dxf", contenido: new Uint8Array([1]) },
            { type: "plano-corte-lona", material: "LONA PVC 580 GRIS CLARO 7038", filename: "AR2604286.dwg", savedPath: "/planos/AR2604286.dwg", contenido: new Uint8Array([2]) },
          ],
          avisos: ["0231780: revisar la ventana."],
        };
      },
      async escribir(ficheros) {
        if (fallaEscribir) throw new Error("carpeta de la máquina caída");
        llamadas.escritos.push(...ficheros.map((f) => f.savedPath));
      },
      vista: (pedido) => ({ ofs: pedido.elementos.map((e) => e.input.cabecera.ordenFabricacion), resultados: pedido.elementos.map((e) => e.result) }),
    };
    return { corte, llamadas };
  }

  it("al generar deja solo los PDF: no prepara ni escribe el DXF de corte", async () => {
    const { corte, llamadas } = corteDePrueba();
    const m = montar({ corte });
    await guardar(m.servicio);
    const r = await m.servicio.generar("AR2604286", {});
    expect(r.status).toBe(200);
    expect(r.cuerpo).toMatchObject({ ok: true, corte: null });
    expect(llamadas.escritos).toEqual(["/planos/AR2604286.dwg"]);
    expect(llamadas.preparar).toHaveLength(1);
    // Los resultados recalculados, los mismos que lleva la hoja.
    expect(llamadas.preparar[0]).toEqual(m.llamadas.pdf[0].elementos.map((e) => JSON.stringify(e.result).slice(0, 20)));
    const pedido = await m.servicio.obtener("AR2604286");
    expect(pedido.production?.corte).toBeUndefined();
    expect(pedido.production?.files.map((f) => f.type)).toEqual(["pdf", "pdf"]);
  });

  it("enseña el corte como saldría al generar, con los resultados recalculados y sin escribir nada", async () => {
    const { corte, llamadas } = corteDePrueba();
    const m = montar({ corte });
    await guardar(m.servicio);
    const vista = await m.servicio.corte("AR2604286") as { ofs: string[]; resultados: unknown[] };
    expect(vista.ofs).toEqual(["231780", "231781"]);
    await m.servicio.generar("AR2604286", {});
    expect(vista.resultados).toEqual(m.llamadas.pdf[0].elementos.map((e) => e.result));
    expect(llamadas.escritos).toEqual(["/planos/AR2604286.dwg"]);
    // Sin corte en el servidor, se dice.
    const sin = montar();
    await guardar(sin.servicio);
    expect(await falla(sin.servicio.corte("AR2604286"))).toEqual([404, "El corte de lona no está disponible en este servidor."]);
  });

  it("los errores al guardar el plano no afectan a generar los PDF ni mandan el corte", async () => {
    for (const fallo of [{ fallaPreparar: true }, { fallaEscribir: true }]) {
      const registrados: string[] = [];
      const m = montar({ corte: corteDePrueba(fallo).corte, registrar: (mensaje) => registrados.push(mensaje) });
      await guardar(m.servicio);
      const r = await m.servicio.generar("AR2604286", {});
      expect(r.status).toBe(200);
      expect(existsSync(m.pdfPlan)).toBe(true);
      const corte = (await m.servicio.obtener("AR2604286")).production?.corte;
      expect(corte).toBeUndefined();
      expect(registrados.some((mensaje) => /corte/.test(mensaje))).toBe(true);
    }
  });
});

describe("plano del corte para revisar antes de aprobar", () => {
  const plano = { type: "plano-corte-lona" as const, material: "LONA PVC 580", filename: "AR2604286.dwg", savedPath: "/planos/AR2604286.dwg" };
  function corteDePrueba(fallaEscribir = false) {
    const escritos: string[] = [];
    const corte: CorteRemolques = {
      preparar: async () => ({
        ficheros: [{ ...plano, type: "corte-lona", filename: "AR2604286.dxf", savedPath: "/corte/AR2604286.dxf", contenido: new Uint8Array([1]) }, { ...plano, contenido: new Uint8Array([2]) }],
        avisos: ["0231780: revisar la ventana."],
      }),
      escribir: async (ficheros) => {
        if (fallaEscribir) throw new Error("carpeta caída");
        escritos.push(...ficheros.map((f) => f.savedPath));
      },
      vista: () => null,
    };
    return { corte, escritos };
  }

  it("al guardar escribe solo el plano (el DXF de corte espera a generar) y lo dice en la respuesta", async () => {
    const { corte, escritos } = corteDePrueba();
    const m = montar({ corte });
    const r = await guardar(m.servicio);
    expect(r.cuerpo).toMatchObject({ ok: true, planoCorte: { files: [plano], avisos: ["0231780: revisar la ventana."] } });
    expect(escritos).toEqual([plano.savedPath]);
    // «Guardar plano para revisar» de la ficha lo vuelve a escribir sin tocar el pedido.
    const antes = await m.servicio.obtener("AR2604286");
    expect(await m.servicio.planoCorte("AR2604286")).toMatchObject({ status: 200, cuerpo: { ok: true, planoCorte: { files: [plano] } } });
    expect(escritos).toEqual([plano.savedPath, plano.savedPath]);
    expect(await m.servicio.obtener("AR2604286")).toEqual(antes);
  });

  it("si el plano ya está en su carpeta, no lo sustituye sin preguntar; el pedido se guarda igual", async () => {
    mkdirSync(TMP, { recursive: true });
    const carpeta = mkdtempSync(path.join(TMP, "remolques-plano-"));
    temporales.push(carpeta);
    const savedPath = path.join(carpeta, "AR2604286.dwg");
    writeFileSync(savedPath, "hecho a mano");
    const escritos: string[] = [];
    const corte: CorteRemolques = {
      preparar: async () => ({ ficheros: [{ ...plano, savedPath, contenido: new Uint8Array([2]) }], avisos: [] }),
      escribir: async (ficheros) => { escritos.push(...ficheros.map((f) => f.savedPath)); },
      vista: () => null,
    };
    const m = montar({ corte });
    const r = await guardar(m.servicio);
    expect(r.status).toBe(200);
    expect(r.cuerpo).toMatchObject({ ok: true, planoCorte: { files: [], existentes: ["AR2604286.dwg"] } });
    expect(await m.servicio.planoCorte("AR2604286")).toMatchObject({ status: 409, cuerpo: { needsConfirmation: true, existing: ["AR2604286.dwg"] } });
    expect(escritos).toEqual([]);
    // Con el «sí», se sustituye.
    expect(await m.servicio.planoCorte("AR2604286", { confirmOverwrite: true })).toMatchObject({ status: 200, cuerpo: { ok: true, planoCorte: { files: [{ savedPath }] } } });
    expect(escritos).toEqual([savedPath]);
  });

  it("en simulación no escribe y lo avisa; si la carpeta falla, el pedido se guarda igual", async () => {
    const simulado = corteDePrueba();
    const m = montar({ corte: simulado.corte, generacion: false });
    expect((await guardar(m.servicio)).cuerpo).toMatchObject({ ok: true, planoCorte: { files: [], avisos: ["Modo simulación: no se ha escrito el plano del corte."] } });
    expect(simulado.escritos).toEqual([]);
    const registrados: string[] = [];
    const caido = montar({ corte: corteDePrueba(true).corte, registrar: (mensaje) => registrados.push(mensaje) });
    const r = await guardar(caido.servicio);
    expect(r.status).toBe(200);
    expect(r.cuerpo).toMatchObject({ planoCorte: { files: [], avisos: ["0231780: revisar la ventana.", "No se pudo escribir el plano del corte en su carpeta."] } });
    expect(registrados.some((mensaje) => /plano del corte/.test(mensaje))).toBe(true);
  });

  it("si no le dejan sustituir el plano que había (hecho por otra persona o abierto), dice por qué y qué hacer", async () => {
    // AR2605158 (21/10/2026): el DWG de Iván solo deja leer a la cuenta del servidor y el «Sustituir» no hacía nada.
    for (const [code, motivo] of [["EACCES", /lo creó otra persona/], ["EPERM", /lo creó otra persona/], ["EBUSY", /abierto/]] as const) {
      const corte: CorteRemolques = {
        preparar: async () => ({ ficheros: [{ ...plano, contenido: new Uint8Array([2]) }], avisos: [] }),
        escribir: async () => { throw Object.assign(new Error(`${code}: rename`), { code }); },
        vista: () => null,
      };
      const m = montar({ corte });
      await guardar(m.servicio);
      const r = await m.servicio.planoCorte("AR2604286", { confirmOverwrite: true });
      const avisos = (r.cuerpo as { planoCorte: { avisos: string[] } }).planoCorte.avisos;
      expect(avisos).toHaveLength(1);
      expect(avisos[0]).toMatch(/AR2604286\.dwg/);
      expect(avisos[0]).toMatch(motivo);
      expect(avisos[0]).toContain(code === "EBUSY" ? "Ciérralo y vuelve a guardar el plano." : "Bórralo o cámbiale el nombre y guarda otra vez.");
    }
  });
});

describe("generar: fallos al archivar", () => {
  it("si no se puede apuntar el estado generado tras archivar los PDF, falla con 500 y un aviso claro", async () => {
    const m = montar();
    await guardar(m.servicio);
    m.averias.almacenGuardar = new Error("disco lleno");
    const [estado, mensaje] = await falla(m.servicio.generar("AR2604286", {}));
    expect(estado).toBe(500);
    expect(mensaje).toBe("PDF guardados, pero el pedido sigue sin marcar como generado. Avisa a informática antes de repetir.");
    expect(existsSync(m.pdfPlan)).toBe(true);
  });

  it("si no se puede mirar si el PDF ya está (no es que no exista), responde 503 de carpeta no disponible", async () => {
    const m = montar();
    await guardar(m.servicio);
    sinAcceso.activo = true;
    const [estado, mensaje] = await falla(m.servicio.generar("AR2604286", {}));
    expect(estado).toBe(503);
    expect(mensaje).toContain("No se puede guardar en «PLANTEAMIENTOS». Revisa la carpeta y los permisos.");
  });
});

describe("ver la hoja guardada y el PDF generado", () => {
  it("la vista previa usa los parámetros guardados, sin revisor, y no escribe nada", async () => {
    const { servicio, llamadas, pdfPlan } = montar();
    const propios: CalcParams = { ...DEFAULT_PARAMS, demasiaAlto: DEFAULT_PARAMS.demasiaAlto + 1 };
    await guardar(servicio, { params: propios });
    const { pdf, nombre } = await servicio.vistaPrevia("AR2604286");
    expect(nombre).toBe("AR2604286-10.pdf");
    expect(Buffer.from(pdf).subarray(0, 4).toString("ascii")).toBe("%PDF");
    expect(llamadas.pdf[0].params.demasiaAlto).toBe(propios.demasiaAlto);
    expect(llamadas.pdf[0].revisadoPor).toBe("");
    expect(existsSync(pdfPlan)).toBe(false);
    expect(await falla(servicio.obtener("AR2600000"))).toEqual([404, "No se encontró el pedido de remolques."]);
  });

  it("abrir otra vez el mismo pedido no vuelve a pintar la hoja; si cambia el pedido o su dibujo, sí", async () => {
    let svg = "<svg>uno</svg>";
    const corte = {
      preparar: async () => ({ ficheros: [], avisos: [] }), escribir: async () => {}, vista: async () => null,
      dibujos: async () => ({ "0231780": { svg, anchoMm: 10, altoMm: 10, origen: "dwg" } }),
    } as unknown as CorteRemolques;
    const { servicio, llamadas } = montar({ corte });
    await guardar(servicio);
    const [primera] = await Promise.all([servicio.vistaPrevia("AR2604286"), servicio.vistaPrevia("AR2604286")]);
    const otra = await servicio.vistaPrevia("AR2604286");
    expect(llamadas.pdf).toHaveLength(1);
    expect((await leerDatosPedido(otra.pdf))).toEqual(await leerDatosPedido(primera.pdf));

    svg = "<svg>cambiado en ZWCAD</svg>";
    await servicio.vistaPrevia("AR2604286");
    expect(llamadas.pdf).toHaveLength(2);
    await guardar(servicio, { params: { ...DEFAULT_PARAMS, demasiaAlto: DEFAULT_PARAMS.demasiaAlto + 1 }, confirmOverwrite: true });
    await servicio.vistaPrevia("AR2604286");
    expect(llamadas.pdf).toHaveLength(3);
    // El PDF que se archiva se hace siempre de nuevo.
    await servicio.generar("AR2604286", {});
    expect(llamadas.pdf).toHaveLength(4);
  });

  it("la lista no lleva las entregas ni los envíos, que se leen al abrir el pedido", async () => {
    const { servicio } = montar();
    await guardar(servicio);
    await servicio.generar("AR2604286", {});
    const [fila] = (await servicio.listar(2026)).reviews;
    expect(fila).toMatchObject({ kind: "remolques", orderCode: "AR2604286", numeroPedido: "AR.26.04286", status: "PRODUCED", ofsEntregaActual: ["0231780", "0231781"] });
    expect(fila.summary.awningList).toHaveLength(2);
    for (const campo of ["elementos", "params", "entregas", "enviosCorte", "production", "corteConfirmado"]) expect(fila).not.toHaveProperty(campo);
  });

  it("el generado se abre de planteamientos o, si RPS ya se lo llevó, de oficina técnica", async () => {
    const { servicio, pdfPlan, pdfOficina } = montar();
    await guardar(servicio);
    expect(await falla(servicio.archivo("AR2604286"))).toEqual([404, "Este pedido todavía no tiene archivos generados."]);
    await servicio.generar("AR2604286", {});
    expect((await servicio.archivo("AR2604286")).nombre).toBe("AR2604286-10.pdf");
    rmSync(pdfPlan);
    expect((await servicio.archivo("AR2604286")).nombre).toBe("AR2604286.pdf");
    rmSync(pdfOficina);
    expect(await falla(servicio.archivo("AR2604286"))).toEqual([404, "El PDF generado ya no está en sus carpetas de archivo."]);
  });
});

it("guarda datos de un producido sin revisión y conserva su autor, estado y entrega", async () => {
  const { servicio, llamadas } = montar();
  const elementos = ELEMENTOS();
  await servicio.guardar({ elementos, savedBy: "JAIME" });
  await servicio.generar("AR2604286", { savedBy: "JAIME" });
  const anterior = await servicio.obtener("AR2604286");
  const consultas = llamadas.coordina.length;
  elementos[0].input.cabecera.cliente = "TALLERES CAL EDITADO";
  await servicio.guardar({ elementos, savedBy: "IVÁN" }, { registro: true });
  expect(await servicio.obtener("AR2604286")).toMatchObject({
    status: "PRODUCED", createdBy: "JAIME", reviewedBy: anterior.reviewedBy, production: anterior.production,
    entregas: anterior.entregas, updatedBy: "IVÁN",
    summary: { technician: "JAIME", customer: "TALLERES CAL EDITADO" },
    ediciones: [{ usuario: "IVÁN" }],
  });
  expect(llamadas.coordina).toHaveLength(consultas);
});

it("termina sin motivo, reabre y mueve solo el registro de remolques a su papelera", async () => {
  const { servicio, interna } = montar();
  await servicio.guardar({ elementos: ELEMENTOS(), savedBy: "JAIME" });
  const codigo = "AR2604286";
  const otraCarpeta = path.join(interna, "puertas");
  mkdirSync(otraCarpeta);
  const otro = path.join(otraCarpeta, codigo + ".json");
  writeFileSync(otro, "otro producto");
  await expect(servicio.gestionar(codigo, "terminar", { usuario: "IVÁN" })).resolves.toMatchObject({
    status: "TERMINADO_SIN_GENERAR", terminadoSinGenerar: { usuario: "IVÁN" },
  });
  await expect(servicio.gestionar(codigo, "reabrir", { usuario: "IVÁN" })).resolves.toMatchObject({ status: "PENDING_REVIEW" });
  await expect(servicio.gestionar(codigo, "papelera", { usuario: "IVÁN", confirmacion: "incorrecto" })).rejects.toMatchObject({ statusCode: 400 });
  await servicio.gestionar(codigo, "papelera", { usuario: "IVÁN", confirmacion: codigo });
  expect((await servicio.listar(2026)).reviews).toEqual([]);
  expect(existsSync(path.join(interna, "papelera"))).toBe(true);
  expect(readFileSync(otro, "utf8")).toBe("otro producto");
});

it("al añadir una OF a un producido prepara solo esa OF como entrega nueva", async () => {
  const { servicio } = montar();
  const elementos = ELEMENTOS();
  await servicio.guardar({ elementos, savedBy: "JAIME" });
  await servicio.generar("AR2604286", { savedBy: "JAIME" });
  elementos[0].input.cabecera.cliente = "TALLERES CAL EDITADO";
  elementos.push(elemento("lona-02", "12", "231782"));
  const guardado = await servicio.guardar({ elementos, savedBy: "IVÁN", confirmarEntradaEntrega: true }, { registro: true });
  expect(guardado).toMatchObject({ status: 200, cuerpo: { review: {
    status: "PENDING_REVIEW", entregaActual: 11, ofsEntregaActual: ["0231782"], createdBy: "JAIME",
  } } });
  expect((await servicio.obtener("AR2604286")).entregas).toHaveLength(1);
});

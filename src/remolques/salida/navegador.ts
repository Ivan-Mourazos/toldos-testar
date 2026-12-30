import { chromium, type Browser } from "playwright-core";

// Chromium sin ventana para la hoja de taller de remolques (fase 4). Se abre una vez y se
// reutiliza (arrancarlo cuesta segundos); los PDF se hacen de uno en uno, con un tiempo máximo y
// mensajes que se entienden. Cada PDF usa un contexto nuevo: sin caché ni estado de otro.
// Nada puede dejar la cola parada: abrir y cerrar también tienen límite, y un Chromium que se
// cuelga se descarta (se cierra o se mata) para que la siguiente hoja abra otro.
// La página preparada (30/12/2026): sin tarjeta gráfica, montar el 3D costaba en el servidor unos 8 s de cada hoja. En los
// ratos libres se deja una página limpia con todo montado, esperando. Vale para una sola hoja; después se prepara otra.
// Si no está o falla, la hoja se hace como siempre.

/** WebGL por software (SwiftShader): el servidor .90 no tiene GPU. Los mismos que usan las e2e. */
export const ARGUMENTOS_CHROMIUM = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
export const TIEMPO_MAXIMO_MS = 30_000;
/** Abrir o cerrar una página, o cerrar Chromium: si tarda más, se da por colgado. */
export const TIEMPO_CIERRE_MS = 5_000;
/** El PDF en marcha más los que esperan; con más, se responde enseguida que se vuelva a intentar. */
export const MAX_PENDIENTES = 5;
export const MENSAJE_COLA_LLENA = "Hay otras hojas de taller preparándose; vuelve a intentarlo en unos segundos.";
const MENSAJE_CERRADO = "El servidor se está cerrando: no se pueden hacer más hojas de taller ahora.";
/** A4 apaisado a 96 ppp: la página se pinta al tamaño de la hoja. */
const VENTANA = { width: 1123, height: 794 };

export interface PaginaHojaPdf {
  /** Errores de la página (excepciones y `console.error`) desde que se abrió. */
  errores: string[];
  ir(url: string, tiempoMs: number): Promise<void>;
  /** Espera a `window.hojaLista` o a `window.hojaError`; devuelve el error o null. */
  esperarHoja(tiempoMs: number): Promise<string | null>;
  /** En la página que espera: hasta que puede recibir su pedido (el 3D lo sigue montando ella sola); devuelve el error o null. */
  esperarPreparada(tiempoMs: number): Promise<string | null>;
  /** En la página ya preparada: que pinte la hoja con ese identificador. */
  pintar(id: string): Promise<void>;
  pdf(): Promise<Buffer>;
  cerrar(): Promise<void>;
}

export interface NavegadorPdf {
  conectado(): boolean;
  /** Una página que solo puede pedir recursos a `origen` (el propio servidor). */
  abrirPagina(origen: string): Promise<PaginaHojaPdf>;
  cerrar(): Promise<void>;
  /** Mata el proceso si `cerrar()` no ha podido. */
  matar?(): Promise<void>;
}

export interface TrabajoPdf {
  /** Se llama cuando el trabajo sale de la cola: guarda los datos de la hoja y devuelve su identificador. */
  preparar(): string;
  /** Falso si quien pidió el PDF ya no espera (cerró la conexión): entonces el trabajo se salta. */
  sigueEsperando?(): boolean;
  /** Qué página imprimir; sin ella, la `urlHoja` del servicio (la hoja de remolques). */
  url?(id: string): string;
}

export interface ServicioPdf {
  /** Con un identificador ya guardado o con un trabajo que lo guarda al salir de la cola. */
  generar(trabajo: string | TrabajoPdf): Promise<Buffer>;
  /** Abre Chromium y deja una página preparada (si el servicio tiene `urlEspera`). Nunca falla: solo lo apunta. */
  calentar(): Promise<void>;
  cerrar(): Promise<void>;
}

/** Cualquier fallo al hacer el PDF: la ruta responde 503 con este mensaje. */
export class ErrorSalidaPdf extends Error {
  statusCode = 503;
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorSalidaPdf";
  }
}

/** Se acabó el tiempo de algo que hace Chromium. */
class ErrorTiempo extends ErrorSalidaPdf {}

const texto = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Resumen para el registro. */
export const primeraLinea = (error: unknown) => texto(error).split("\n")[0].trim();

export function mensajeFalloLanzar(error: unknown): string {
  const detalle = texto(error);
  return /Executable doesn't exist|playwright install/i.test(detalle)
    ? "Falta el programa para generar la hoja de taller. Avisa a informática."
    : "No se pudo iniciar la generación del PDF. Vuelve a intentarlo.";
}

/** Los errores de consola que no estropean la hoja: solo que falte el icono de la pestaña. */
export function errorConsolaIgnorable(mensaje: string, url: string): boolean {
  return /^Failed to load resource/.test(mensaje) && /\/favicon\.(?:ico|png)(?:[?#]|$)/.test(url);
}

/** La promesa, o un ErrorTiempo a los `ms`; si llega tarde, su valor se entrega a `sobrante` (para cerrarlo). */
function conLimite<T>(promesa: Promise<T>, ms: number, mensaje: string, sobrante?: (valor: T) => void): Promise<T> {
  return new Promise<T>((resolver, rechazar) => {
    let vencido = false;
    const temporizador = setTimeout(() => {
      vencido = true;
      rechazar(new ErrorTiempo(mensaje));
    }, ms);
    promesa.then(
      (valor) => {
        clearTimeout(temporizador);
        if (vencido) sobrante?.(valor);
        else resolver(valor);
      },
      (error: unknown) => {
        clearTimeout(temporizador);
        if (!vencido) rechazar(error);
      },
    );
  });
}

export async function lanzarChromium(): Promise<NavegadorPdf> {
  // launchServer y no launch: el servidor de Chromium sabe matar el proceso si no se cierra solo.
  // El precio es un websocket sin autenticación (solo una ruta aleatoria): por eso escucha solo en
  // 127.0.0.1, nunca en la red.
  // Sin los manejadores de señales de Playwright: con ellos, el SIGINT con que PM2 para y recarga
  // hacía process.exit(130) antes de que el cierre ordenado de la web terminara. Chromium lo
  // cierra shutdown() (servicio.cerrar()).
  const servidor = await chromium.launchServer({
    headless: true,
    args: ARGUMENTOS_CHROMIUM,
    timeout: TIEMPO_MAXIMO_MS,
    host: "127.0.0.1",
    handleSIGINT: false,
    handleSIGTERM: false,
    handleSIGHUP: false,
  });
  let navegador: Browser;
  try {
    navegador = await chromium.connect(servidor.wsEndpoint(), { timeout: TIEMPO_MAXIMO_MS });
  } catch (error) {
    await servidor.kill().catch(() => {});
    throw error;
  }
  return {
    conectado: () => navegador.isConnected(),
    async cerrar() {
      await navegador.close().catch(() => {});
      await servidor.close();
    },
    matar: () => servidor.kill(),
    async abrirPagina(origen) {
      const contexto = await navegador.newContext({ viewport: VENTANA, deviceScaleFactor: 1 });
      try {
        // La hoja no tiene nada que pedir fuera del propio servidor.
        await contexto.route("**/*", (ruta) =>
          new URL(ruta.request().url()).origin === origen ? ruta.continue() : ruta.abort("blockedbyclient"));
        const pagina = await contexto.newPage();
        const errores: string[] = [];
        pagina.on("pageerror", (error) => errores.push(error.message));
        pagina.on("console", (mensaje) => {
          if (mensaje.type() === "error" && !errorConsolaIgnorable(mensaje.text(), mensaje.location().url)) {
            errores.push(mensaje.text());
          }
        });
        return {
          errores,
          async ir(url, tiempoMs) {
            await pagina.goto(url, { waitUntil: "load", timeout: tiempoMs });
          },
          async esperarHoja(tiempoMs) {
            await pagina.waitForFunction(
              () => window.hojaLista === true || typeof window.hojaError === "string",
              undefined,
              { timeout: tiempoMs },
            );
            return pagina.evaluate(() => window.hojaError ?? null);
          },
          async esperarPreparada(tiempoMs) {
            await pagina.waitForFunction(
              () => typeof window.pintarHoja === "function" || typeof window.hojaError === "string",
              undefined,
              { timeout: tiempoMs },
            );
            return pagina.evaluate(() => window.hojaError ?? null);
          },
          pintar: (id) => pagina.evaluate((hoja) => window.pintarHoja!(hoja), id),
          pdf: () => pagina.pdf({ format: "A4", landscape: true, printBackground: true, preferCSSPageSize: true }),
          cerrar: () => contexto.close(),
        };
      } catch (error) {
        await contexto.close().catch(() => {});
        throw error;
      }
    },
  };
}

export function crearServicioPdf({
  urlHoja,
  urlEspera,
  lanzar = lanzarChromium,
  tiempoMaximoMs = TIEMPO_MAXIMO_MS,
  tiempoCierreMs = TIEMPO_CIERRE_MS,
  maxPendientes = MAX_PENDIENTES,
  registrar = (mensaje: string) => console.error(mensaje),
}: {
  urlHoja: (id: string) => string;
  /** La página que se prepara de antemano para las hojas de `urlHoja`; sin ella no se prepara ninguna. */
  urlEspera?: () => string;
  lanzar?: () => Promise<NavegadorPdf>;
  tiempoMaximoMs?: number;
  tiempoCierreMs?: number;
  maxPendientes?: number;
  /** Adónde va el detalle completo de los fallos (por defecto, console.error). */
  registrar?: (mensaje: string) => void;
}): ServicioPdf {
  let navegador: NavegadorPdf | null = null;
  let cola: Promise<unknown> = Promise.resolve();
  let pendientes = 0;
  let cerrado = false;
  let preparada: { nav: NavegadorPdf; pagina: Promise<PaginaHojaPdf | null> } | null = null;

  /** El detalle técnico se queda en el registro. */
  function fallo(prefijo: string, error: unknown): ErrorSalidaPdf {
    registrar(`${prefijo}: ${error instanceof Error && error.stack ? error.stack : texto(error)}`);
    return new ErrorSalidaPdf(`${prefijo}. Vuelve a intentarlo.`);
  }

  async function cerrarNavegador(nav: NavegadorPdf): Promise<void> {
    try {
      await conLimite(nav.cerrar(), tiempoCierreMs, "Chromium no se cerró a tiempo.");
    } catch (error) {
      registrar(`${texto(error)} Se mata el proceso.`);
      await nav.matar?.().catch((otro: unknown) => registrar(`No se pudo matar Chromium: ${texto(otro)}`));
    }
  }

  /** Deja de usar ese Chromium (sin esperar a que se cierre): la siguiente hoja abre otro. */
  function descartar(nav: NavegadorPdf, motivo: string) {
    if (navegador === nav) navegador = null;
    if (preparada?.nav === nav) preparada = null;
    registrar(`Se descarta el Chromium de la hoja de taller (${motivo}); la siguiente hoja abrirá otro.`);
    void cerrarNavegador(nav);
  }

  async function abrirNavegador(): Promise<NavegadorPdf> {
    if (navegador?.conectado()) return navegador;
    if (navegador) descartar(navegador, "se desconectó");
    let nuevo: NavegadorPdf;
    try {
      nuevo = await conLimite(lanzar(), tiempoMaximoMs, "Chromium tardó demasiado en abrirse.", (tarde) => void cerrarNavegador(tarde));
    } catch (error) {
      registrar(`No se pudo abrir Chromium para la hoja de taller: ${texto(error)}`);
      throw new ErrorSalidaPdf(mensajeFalloLanzar(error));
    }
    if (cerrado) {
      void cerrarNavegador(nuevo);
      throw new ErrorSalidaPdf(MENSAJE_CERRADO);
    }
    navegador = nuevo;
    return nuevo;
  }

  const mensajeTiempo = `La hoja de taller tardó más de ${(tiempoMaximoMs / 1000).toLocaleString("es-ES")} s en prepararse. Vuelve a intentarlo; si se repite, avisa a informática.`;
  // Los tiempos de Playwright van algo por encima del límite de la hoja para que gane siempre el
  // de conLimite, con su mensaje; si aun así salta uno de Playwright, se dice lo mismo.
  const tiempoPlaywrightMs = tiempoMaximoMs + 1_000;

  const cerrarSinEsperar = (pagina: PaginaHojaPdf) => void pagina.cerrar().catch(() => {});

  async function prepararPagina(nav: NavegadorPdf, url: string): Promise<PaginaHojaPdf | null> {
    let pagina: PaginaHojaPdf | null = null;
    try {
      pagina = await conLimite(nav.abrirPagina(new URL(url).origin), tiempoCierreMs, "Chromium no abrió la página a tiempo.", cerrarSinEsperar);
      const abierta = pagina;
      const error = await conLimite(abierta.ir(url, tiempoPlaywrightMs).then(() => abierta.esperarPreparada(tiempoPlaywrightMs)),
        tiempoMaximoMs, "La página tardó demasiado en prepararse.");
      if (error ?? abierta.errores[0]) throw new Error(error ?? abierta.errores.join(" · "));
      return abierta;
    } catch (error) {
      if (!cerrado) registrar(`No se pudo dejar preparada la página de la hoja de taller: ${primeraLinea(error)}`);
      if (pagina) cerrarSinEsperar(pagina);
      return null;
    }
  }

  /** Va por la cola solo para abrir Chromium; la página se prepara aparte y no hace esperar a las demás hojas. */
  function calentar(): Promise<void> {
    const hecho = cola.then(async () => {
      if (!urlEspera || cerrado || pendientes > 0 || (preparada && preparada.nav === navegador && preparada.nav.conectado())) return;
      const nav = await abrirNavegador();
      const nueva = { nav, pagina: prepararPagina(nav, urlEspera()) };
      preparada = nueva;
      // Si no ha salido, que la próxima vez se intente con otra.
      void nueva.pagina.then((pagina) => { if (!pagina && preparada === nueva) preparada = null; });
    }).catch(() => undefined); // abrirNavegador ya lo ha apuntado.
    cola = hecho;
    return hecho;
  }

  /** La página preparada para esta hoja, si la hay. Si aún se está abriendo se espera: es lo mismo que habría que hacer. */
  async function tomarPreparada(nav: NavegadorPdf, trabajo: TrabajoPdf): Promise<PaginaHojaPdf | null> {
    if (trabajo.url || preparada?.nav !== nav) return null;
    const pagina = await preparada.pagina;
    if (cerrado) throw new ErrorSalidaPdf(MENSAJE_CERRADO);
    // Quien la pidió se ha ido mientras tanto: se queda para otro.
    comprobarQueEspera(trabajo);
    preparada = null;
    return pagina;
  }

  function comprobarQueEspera(trabajo: TrabajoPdf) {
    if (!trabajo.sigueEsperando || trabajo.sigueEsperando()) return;
    registrar("Se salta una hoja de taller: quien la pidió ya no espera.");
    throw new ErrorSalidaPdf("Quien pidió la hoja de taller ya no espera: no se hace el PDF.");
  }

  /** La hoja con la página preparada, o null si no ha podido ser y hay que hacerla como siempre. */
  async function hacerConPreparada(nav: NavegadorPdf, pagina: PaginaHojaPdf, trabajo: TrabajoPdf): Promise<Buffer | null> {
    let colgada = false;
    try {
      const id = trabajo.preparar();
      return await conLimite(pagina.pintar(id).then(() => imprimir(pagina)), tiempoMaximoMs, mensajeTiempo);
    } catch (error) {
      if (cerrado) throw new ErrorSalidaPdf(MENSAJE_CERRADO);
      if (seColgo(error)) {
        // Ya ha esperado el máximo: no se le hace esperar otra vez entera.
        colgada = true;
        throw new ErrorTiempo(mensajeTiempo);
      }
      registrar(`La página preparada no ha servido (${primeraLinea(error)}); la hoja se hace con una nueva.`);
      return null;
    } finally {
      await terminar(nav, pagina, colgada);
    }
  }

  const seColgo = (error: unknown) => error instanceof ErrorTiempo || (error instanceof Error && error.name === "TimeoutError");

  /** Cierra la página; si se ha colgado o no se deja cerrar, se descarta ese Chromium. */
  async function terminar(nav: NavegadorPdf, pagina: PaginaHojaPdf, colgada: boolean): Promise<void> {
    if (colgada) {
      // No se espera: cerrar Chromium entero cierra también la página.
      cerrarSinEsperar(pagina);
      descartar(nav, "la hoja se quedó colgada");
      return;
    }
    const cerrada = await conLimite(pagina.cerrar(), tiempoCierreMs, "Chromium no cerró la página a tiempo.").then(
      () => true,
      (error: unknown) => {
        registrar(texto(error));
        return false;
      },
    );
    if (!cerrada) descartar(nav, "no cerró la página");
  }

  async function imprimir(pagina: PaginaHojaPdf): Promise<Buffer> {
    const error = await pagina.esperarHoja(tiempoPlaywrightMs);
    if (error) {
      registrar(`Falló la hoja de taller: ${error}`);
      throw new ErrorSalidaPdf("No se pudo preparar la hoja de taller. Vuelve a pedir el PDF.");
    }
    if (pagina.errores.length > 0) {
      registrar(`Errores al mostrar la hoja de taller: ${pagina.errores.join(" · ")}`);
      throw new ErrorSalidaPdf("No se pudo mostrar la hoja de taller. Avisa a informática.");
    }
    const pdf = await pagina.pdf();
    if (pdf.subarray(0, 4).toString("ascii") !== "%PDF") throw new ErrorSalidaPdf("El PDF de la hoja de taller no es válido. Vuelve a generarlo.");
    return pdf;
  }

  async function hacer(trabajo: TrabajoPdf): Promise<Buffer> {
    if (cerrado) throw new ErrorSalidaPdf(MENSAJE_CERRADO);
    comprobarQueEspera(trabajo);
    const nav = await abrirNavegador();
    const lista = await tomarPreparada(nav, trabajo);
    const pdf = lista && await hacerConPreparada(nav, lista, trabajo);
    if (pdf) return pdf;
    comprobarQueEspera(trabajo);
    const url = (trabajo.url ?? urlHoja)(trabajo.preparar());
    let pagina: PaginaHojaPdf;
    try {
      pagina = await conLimite(nav.abrirPagina(new URL(url).origin), tiempoCierreMs, "Chromium no abrió la página a tiempo.",
        cerrarSinEsperar);
    } catch (error) {
      descartar(nav, "no abrió la página");
      throw fallo("No se pudo abrir la hoja de taller", error);
    }
    let colgada = false;
    try {
      return await conLimite(pagina.ir(url, tiempoPlaywrightMs).then(() => imprimir(pagina)), tiempoMaximoMs, mensajeTiempo);
    } catch (error) {
      if (error instanceof ErrorTiempo) colgada = true;
      if (error instanceof Error && error.name === "TimeoutError") {
        colgada = true;
        registrar(`Tiempo agotado en Chromium: ${texto(error)}`);
        throw new ErrorTiempo(mensajeTiempo);
      }
      if (cerrado && !(error instanceof ErrorSalidaPdf)) {
        // Al parar el servidor se cierra Chromium con la hoja en marcha: Playwright dice «Target closed».
        registrar(`Hoja de taller interrumpida por el cierre del servidor: ${primeraLinea(error)}`);
        throw new ErrorSalidaPdf(MENSAJE_CERRADO);
      }
      throw error instanceof ErrorSalidaPdf ? error : fallo("No se pudo hacer el PDF", error);
    } finally {
      await terminar(nav, pagina, colgada);
    }
  }

  return {
    generar(entrada) {
      const trabajo: TrabajoPdf = typeof entrada === "string" ? { preparar: () => entrada } : entrada;
      if (cerrado) return Promise.reject(new ErrorSalidaPdf(MENSAJE_CERRADO));
      if (pendientes >= maxPendientes) return Promise.reject(new ErrorSalidaPdf(MENSAJE_COLA_LLENA));
      pendientes += 1;
      const hecho = cola.then(() => hacer(trabajo)).finally(() => {
        pendientes -= 1;
        if (pendientes === 0) void calentar();
      });
      cola = hecho.catch(() => undefined);
      return hecho;
    },
    calentar,
    async cerrar() {
      cerrado = true;
      const actual = navegador;
      navegador = null;
      if (actual) await cerrarNavegador(actual);
    },
  };
}

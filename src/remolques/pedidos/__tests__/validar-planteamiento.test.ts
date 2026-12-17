import { describe, expect, it } from "vitest";
import { emptyBaqueton, emptyGanado, emptyLona } from "../../entradas-vacias.ts";
import { errorPlanteamientoIncompleto, erroresPlanteamiento } from "../validar-planteamiento.ts";

// Una lona válida ya no es solo una lona medida: es una lona *decidida*. Las
// siete decisiones van explícitas aquí porque `emptyLona()` arranca sin ninguna
// tomada, y una lona a la que nadie ha mirado el perfil no debe pasar por buena.
const lonaValida = () => ({
  ...emptyLona(),
  cabecera: { ...emptyLona().cabecera, numeroPedido: "AR2603583" },
  largo: 600,
  ancho: 250,
  altoDelante: 220,
  contorno: 620,
  material: "PVC 580 AZUL",
  tipoPerfil: "TIPO 01" as const,
  recogeDelante: "NO",
  recogeAtras: "NO",
  ventana: false,
  bastillaEnfundar: false,
  rotulacion: false,
  modoOllaos: "REPARTIDOS" as const,
  goma: { codigo: "GOMAELBLAN6MM" },
});

describe("validación previa al guardado y PDF", () => {
  it("valida la pared sin aguas y el largo terminado y permite el cierre pendiente", () => {
    const lona = { ...lonaValida(), largo: 300, ancho: 162, altoDelante: 82, aguas: 14, tipoPerfil: "TIPO 02" as const };
    const puerta = { lado: "derecho", desde: "delante", distancia: 4, ancho: 90, alto: 40 } as const;
    expect(erroresPlanteamiento({ ...lona, puertaLateral: puerta })).toEqual([]);
    expect(erroresPlanteamiento({ ...lona, puertaLateral: { ...puerta, alto: 69, ancho: 298 } }).map(e => e.campo))
      .toEqual(["puertaLateral.ancho", "puertaLateral.alto"]);
    expect(erroresPlanteamiento({ ...lona, puertaLateral: {} }).map(e => e.campo))
      .toEqual(["puertaLateral.lado", "puertaLateral.desde", "puertaLateral.distancia", "puertaLateral.ancho", "puertaLateral.alto"]);
  });
  it("rechaza las medidas y datos de producción vacíos", () => {
    const campos = erroresPlanteamiento(emptyLona()).map((error) => error.campo);
    expect(campos).toEqual(expect.arrayContaining([
      "numeroPedido", "largo", "ancho", "altoDelante", "contorno", "material",
    ]));
  });

  it("permite los ollaos repartidos sin posiciones manuales", () => {
    expect(errorPlanteamientoIncompleto(lonaValida())).toBeNull();
  });

  it("exige la geometría propia de los perfiles especiales", () => {
    expect(erroresPlanteamiento({ ...lonaValida(), tipoPerfil: "TIPO 03", aguas: 0 }))
      .toContainEqual(expect.objectContaining({ campo: "aguas" }));
    expect(erroresPlanteamiento({ ...lonaValida(), tipoPerfil: "TIPO 04", chaflan: 0 }))
      .toContainEqual(expect.objectContaining({ campo: "chaflan" }));
    expect(erroresPlanteamiento({ ...lonaValida(), tipoPerfil: "TIPO 05", radioEsquina: 0 }))
      .toContainEqual(expect.objectContaining({ campo: "radioEsquina" }));
  });

  it("sin contorno escrito no lo pide si la web lo puede calcular (Iván, 21/10/2026)", () => {
    expect(errorPlanteamientoIncompleto({ ...lonaValida(), contorno: undefined })).toBeNull();
    expect(errorPlanteamientoIncompleto({ ...lonaValida(), contorno: 0 })).toBeNull();
    // Sin perfil no hay forma que medir: se pide.
    expect(erroresPlanteamiento({ ...lonaValida(), contorno: 0, tipoPerfil: "" }))
      .toContainEqual(expect.objectContaining({ campo: "contorno" }));
  });

  it("con el remolque distinto detrás pide el contorno de detrás solo si no se puede calcular", () => {
    // Recto: se calcula solo con el ancho y el alto de detrás.
    expect(errorPlanteamientoIncompleto({ ...lonaValida(), anchoAtras: 251.5 })).toBeNull();
    expect(errorPlanteamientoIncompleto({ ...lonaValida(), altoAtras: 225 })).toBeNull();
    // Con chaflán sin medida no se puede: se pide (el de delante está escrito a mano).
    const sinChaflan = { ...lonaValida(), anchoAtras: 251.5, tipoPerfil: "TIPO 04" as const, chaflan: 0 };
    expect(erroresPlanteamiento(sinChaflan)).toContainEqual({
      campo: "contornoAtras",
      mensaje: "Confirma el contorno de corte de detrás antes de guardar o generar el PDF.",
    });
    expect(erroresPlanteamiento({ ...sinChaflan, contornoAtras: 621.5 }))
      .not.toContainEqual(expect.objectContaining({ campo: "contornoAtras" }));
    // Igual delante y detrás no se pide.
    expect(errorPlanteamientoIncompleto({ ...lonaValida(), anchoAtras: 250, altoAtras: 220 })).toBeNull();
    // Ni con la trasera a la línea por arriba: el contorno no cambia (AR2605158).
    expect(errorPlanteamientoIncompleto({ ...lonaValida(), altoAtras: 215, traseraPorArriba: true })).toBeNull();
  });

  it("exige las dos medidas cuando el remolque lleva ventana", () => {
    const sinMedidas = erroresPlanteamiento({ ...lonaValida(), ventana: true });
    expect(sinMedidas).toContainEqual(expect.objectContaining({ campo: "ventanaAncho" }));
    expect(sinMedidas).toContainEqual(expect.objectContaining({ campo: "ventanaAlto" }));
    expect(errorPlanteamientoIncompleto({
      ...lonaValida(), ventana: true, ventanaAncho: 80, ventanaAlto: 45,
    })).toBeNull();
  });

  it("rechaza a medida si alguna cara está sin cubrir", () => {
    const input = {
      ...lonaValida(),
      modoOllaos: "SEGUN SE INDICA" as const,
      ollaosManuales: { laterales: [2.5, 35], atras: [], delante: [2.5, 35] },
    };
    expect(errorPlanteamientoIncompleto(input)).toMatch(/atrás/);
  });

  it("acepta a medida con las tres caras cubiertas", () => {
    const input = {
      ...lonaValida(),
      modoOllaos: "SEGUN SE INDICA" as const,
      ollaosManuales: { laterales: [2.5], atras: [2.5], delante: [2.5] },
    };
    expect(errorPlanteamientoIncompleto(input)).toBeNull();
  });
});

describe("las decisiones sin tomar son errores", () => {
  /** Una lona con todas las medidas puestas pero ninguna decisión tomada. */
  const conMedidas = () => ({
    ...emptyLona(),
    cabecera: { ...emptyLona().cabecera, numeroPedido: "AR2603583" },
    largo: 600, ancho: 250, altoDelante: 220, contorno: 620,
    material: "PVC 580 AZUL",
  });

  const campos = (input: ReturnType<typeof conMedidas>) =>
    erroresPlanteamiento(input).map((error) => error.campo);

  it("no deja completar una lona sin ninguna decisión tomada", () => {
    expect(campos(conMedidas())).toEqual(expect.arrayContaining([
      "tipoPerfil", "modoOllaos", "recogeDelante", "recogeAtras",
      "ventana", "rotulacion", "bastillaEnfundar", "goma",
    ]));
  });

  it("cada decisión tomada retira su error", () => {
    const decidida = {
      ...conMedidas(),
      tipoPerfil: "TIPO 01" as const,
      recogeDelante: "NO", recogeAtras: "NO",
      ventana: false, rotulacion: false, bastillaEnfundar: false,
      modoOllaos: "REPARTIDOS" as const,
      goma: { codigo: "GOMAELBLAN6MM" },
    };
    expect(erroresPlanteamiento(decidida)).toEqual([]);
  });

  it("decir que no es una decisión, y basta", () => {
    // El valor no importa: importa que se haya dicho algo.
    const conVentana = { ...conMedidas(), ventana: true, ventanaAncho: 50, ventanaAlto: 35 };
    expect(campos(conVentana)).not.toContain("ventana");
  });

  it("el baquetón también exige su modo de ollaos y su rotulación", () => {
    const baqueton = {
      ...emptyBaqueton(),
      cabecera: { ...emptyBaqueton().cabecera, numeroPedido: "AR2603583" },
      largo: 600, ancho: 250, baqueton: 12, material: "PVC 580 AZUL",
    };
    const campos = erroresPlanteamiento(baqueton).map((error) => error.campo);
    expect(campos).toContain("modoOllaos");
    expect(campos).toContain("rotulacion");
  });
});

describe("ollaos según ganchos", () => {
  const conGanchos = (extra = {}) => ({
    ...lonaValida(),
    modoOllaos: "SEGUN GANCHOS" as const,
    ganchos: { laterales: [5, 300, 595], atras: [10, 125, 240], delante: [10, 125, 240] },
    ...extra,
  });
  const camposGanchos = (input: Parameters<typeof erroresPlanteamiento>[0]) =>
    erroresPlanteamiento(input).filter((e) => e.campo === "ganchos").map((e) => e.mensaje);

  it("con dos o más ganchos por lado dentro del remolque es válido y no pide ollaos a medida", () => {
    expect(errorPlanteamientoIncompleto(conGanchos())).toBeNull();
  });

  it("bloquea un lado con menos de dos ganchos", () => {
    expect(camposGanchos(conGanchos({ ganchos: { laterales: [5, 595], atras: [10, 240], delante: [10] } })))
      .toEqual(["Pon al menos dos ganchos en delante: los ollaos van entre ellos."]);
  });

  it("bloquea ganchos fuera del remolque, con el ancho trasero si va sesgado", () => {
    expect(camposGanchos(conGanchos({ ganchos: { laterales: [5, 700], atras: [10, 240], delante: [10, 240] } })))
      .toEqual(["Hay ganchos de laterales fuera del remolque (0 a 600 cm)."]);
    expect(camposGanchos(conGanchos({ anchoAtras: 200 })))
      .toEqual(["Hay ganchos de atrás fuera del remolque (0 a 200 cm)."]);
  });

  it("con varios lados mal da un solo mensaje por clase, con todos los lados", () => {
    expect(camposGanchos(conGanchos({ ganchos: { laterales: [5], atras: [10], delante: [10, 240] } })))
      .toEqual(["Pon al menos dos ganchos en laterales y atrás: los ollaos van entre ellos."]);
    expect(camposGanchos(conGanchos({ anchoAtras: 200, ganchos: { laterales: [5, 700], atras: [10, 240], delante: [10, 240] } })))
      .toEqual(["Hay ganchos fuera del remolque en laterales (0 a 600 cm) y atrás (0 a 200 cm)."]);
  });

  it("las medidas que bajan solo son un aviso, no un error", () => {
    expect(camposGanchos(conGanchos({ ganchos: { laterales: [595, 300, 5], atras: [10, 240], delante: [10, 240] } })))
      .toEqual([]);
  });

  it("la distancia del extremo solo se valida si lleva extremos", () => {
    expect(erroresPlanteamiento(conGanchos({ primerOllao: -1 })))
      .toContainEqual(expect.objectContaining({ campo: "primerOllao" }));
    expect(erroresPlanteamiento(conGanchos({ primerOllao: -1, ollaosExtremos: false })))
      .not.toContainEqual(expect.objectContaining({ campo: "primerOllao" }));
  });

  it("vale igual para el baquetón", () => {
    const baqueton = {
      ...emptyBaqueton(),
      cabecera: { ...emptyBaqueton().cabecera, numeroPedido: "AR2603583" },
      largo: 181, ancho: 121, baqueton: 22, material: "PVC 580 AZUL", rotulacion: false, goma: { codigo: "GOMAELBLAN6MM" },
      modoOllaos: "SEGUN GANCHOS" as const,
      ganchos: { laterales: [10, 170], atras: [20], delante: [20, 100] },
    };
    expect(camposGanchos(baqueton)).toEqual(["Pon al menos dos ganchos en atrás: los ollaos van entre ellos."]);
  });
});

describe("goma perimetral (17/12/2026)", () => {
  const errores = (goma: object | undefined, base: object = lonaValida()) =>
    erroresPlanteamiento({ ...base, goma } as Parameters<typeof erroresPlanteamiento>[0]).map((e) => `${e.campo}: ${e.mensaje}`);

  it("un elemento nuevo sin goma está incompleto; «Sin goma» vale", () => {
    expect(errores({ codigo: "" })).toEqual(["goma: Elige la goma del contorno o marca «Sin goma»."]);
    expect(errores({ codigo: "SIN" })).toEqual([]);
  });

  it("los pedidos de antes, sin el campo, no la piden", () => {
    expect(errores(undefined)).toEqual([]);
  });

  it("metros a mano no válidos", () => {
    expect(errores({ codigo: "GOMAELBLAN6MM", metrosManual: 0 })).toEqual(["gomaMetros: Escribe los metros de goma o vuelve a los calculados."]);
    expect(errores({ codigo: "GOMAELBLAN6MM", metrosManual: 20 })).toEqual([]);
  });

  it("en Cal por medidas los metros se escriben a mano", () => {
    const cal = { ...emptyGanado("CAL_MEDIDAS"), cabecera: { ...emptyGanado().cabecera, numeroPedido: "AR2603583" }, material: "PVC" };
    const deGoma = (goma: object) => errores(goma, cal).filter((e) => e.startsWith("goma"));
    expect(deGoma({ codigo: "GOMAELBLAN8MM" })).toEqual(["gomaMetros: Escribe los metros de goma: en Cal por medidas no se calculan."]);
    expect(deGoma({ codigo: "GOMAELBLAN8MM", metrosManual: 18 })).toEqual([]);
  });

  it("el ganado de plantilla también la pide", () => {
    const ganado = { ...emptyGanado(), cabecera: { ...emptyGanado().cabecera, numeroPedido: "AR2603583" }, material: "PVC" };
    expect(errores({ codigo: "" }, ganado)).toContain("goma: Elige la goma del contorno o marca «Sin goma».");
  });
});

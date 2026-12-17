import { describe, expect, it } from "vitest";
import { crearInputDesdeRps } from "../aplicar-linea.ts";
import { materialPreferidoRps } from "../material-rps.ts";
import { DEFAULT_PARAMS } from "../../calc/params.ts";
import type { LonaInput } from "../../calc/lona.ts";
import type { LineaPedidoRps, PedidoRps } from "../types.ts";

const linea: LineaPedidoRps = {
  idLinea: "L1", numeroLinea: 20, codigoArticulo: "LONAREMOLQUE",
  ordenFabricacion: "0230001", cantidad: 2, tipoTrabajo: "lona",
  largo: 250, ancho: 150, alto: 90, altoDelante: null, altoAtras: null,
  aguas: null, baqueton: null, ventana: true, rotulacion: false,
  recogidaDelante: false, recogidaAtras: true,
  materialRps: { gramaje: 580, color: "GRIS 7038", texto: "PVC 580 · color GRIS 7038" },
  tipoRotulacion: null, textoRotulacion: null,
  descripcion: "LONA REMOLQUE", detalle: "Detalle RPS", requiereRevision: false,
};
const pedido: PedidoRps = {
  numero: "AR2600001", fecha: "2026-07-20", fechaSalida: "2026-08-01",
  cliente: { codigo: "C1", nombre: "CLIENTE COMPLETO", alias: "CLIENTE" },
  lineas: [linea],
};

describe("crearInputDesdeRps", () => {
  it("crea una copia editable con cabecera, OF, cantidad y medidas", () => {
    const result = crearInputDesdeRps(pedido, linea, 1, [], DEFAULT_PARAMS, "IVÁN");
    expect(result.tipo).toBe("lona");
    expect(result.input).toMatchObject({
      cantidad: 2, largo: 250, ancho: 150, altoDelante: 90, altoAtras: 90,
      ventana: true, observaciones: "",
      cabecera: {
        numeroPedido: "AR2600001", version: "11", cliente: "CLIENTE",
        ordenFabricacion: "0230001", realizadoPor: "IVÁN",
        fecha: "2026-07-20", fechaSalida: "2026-08-01",
      },
    });
  });

  it("propone por su nombre simple la lona de la bobina compatible con más stock", () => {
    const materiales = [
      { nombre: "LONA ALPHA 580 :GRIS 7038 :250 AN", codigoBobina: "A", stockArzua: 35 },
      { nombre: "LONA ALPHA 580 :ROJO 3002 :250 AN", codigoBobina: "B" },
    ];
    expect(materialPreferidoRps(linea, materiales)).toBe("PVC 580 GRIS 7038 · 250 AN");
    expect(materialPreferidoRps(linea, [...materiales, {
      nombre: "LONA RECORD 580 :GRIS 7038 :220 AN", codigoBobina: "C", stockArzua: 80,
    }])).toBe("PVC 580 GRIS 7038 · 220 AN");
  });

  // AR2605823: «GRIS OSCURO 7037» solo casaba con la VIP-FR (la única que dice OSCURO), sin stock.
  describe("color con RAL y lonas ignífugas", () => {
    const materiales = [
      { nombre: "LONA MONZA 1L 580g/m² :GRIS RAL7037 :250AN (580)", codigoBobina: "MONZAGR37P250", stockArzua: 0 },
      { nombre: "LONA NS86 2L 630 g/m²  :GRIS 7037:250 AN (580)", codigoBobina: "NS86GR37P250", stockArzua: 293 },
      { nombre: "LONA VIP-FR  2L M2 580GR :66671 GRIS OSCURO RAL 7037 :250AN", codigoBobina: "VIPFRGR37P250", stockArzua: 500 },
    ];
    const gris = (detalle: string) => ({ ...linea, detalle,
      materialRps: { gramaje: 580, color: "GRIS OSCURO 7037", texto: "PVC 580 · color GRIS OSCURO 7037" } });

    it("con número RAL manda el número y la ignífuga no se propone si no se pide", () => {
      const elegido = materialPreferidoRps(gris("LONA REMOLQUE 202 X 130, PVC 580, GRIS OSCURO 7037."), materiales);
      expect(elegido).not.toMatch(/VIP|FR/);
      expect(elegido).toBe(materialPreferidoRps(gris(""), materiales.slice(0, 2)));
    });

    it("si la línea pide lona ignífuga, propone la ignífuga", () => {
      expect(materialPreferidoRps(gris("LONA IGNÍFUGA PVC 580 GRIS OSCURO 7037"), materiales)).toMatch(/VIP-FR/);
    });

    it("si solo hay ignífuga de ese color, la propone antes que nada", () => {
      expect(materialPreferidoRps(gris(""), materiales.slice(2))).toMatch(/VIP-FR/);
    });
  });

  describe("RPS resuelve lo que sabe y deja sin elegir lo que no", () => {
    const crear = (cambios: Partial<LineaPedidoRps>) =>
      crearInputDesdeRps(pedido, { ...linea, ...cambios }, 0, [], DEFAULT_PARAMS).input as LonaInput;

    it("una recogida sin mencionar es un «NO»; mencionada, falta saber de qué tipo", () => {
      // El regex de interpretar-linea solo delata que el texto la nombra.
      const creado = crear({ recogidaDelante: true, recogidaAtras: false });
      expect(creado.recogeDelante).toBe("");
      expect(creado.recogeAtras).toBe("NO");
    });

    it("resuelve la ventana, que RPS sí afirma", () => {
      expect(crear({ ventana: true }).ventana).toBe(true);
      expect(crear({ ventana: false }).ventana).toBe(false);
    });

    it("deja la rotulación sin elegir cuando RPS no lo dice", () => {
      // LineaPedidoRps declara rotulacion: boolean | null, con null cuando RPS
      // no aporta el dato. Esa distinción llega hasta el formulario.
      expect(crear({ rotulacion: null }).rotulacion).toBeNull();
    });

    it("la resuelve cuando RPS sí lo dice", () => {
      expect(crear({ rotulacion: true }).rotulacion).toBe(true);
    });

    it("no inventa el perfil ni el reparto de ollaos, que RPS no aporta", () => {
      const creado = crear({ aguas: 25 });
      expect(creado.aguas).toBe(25);
      expect(creado.tipoPerfil).toBe("");
      expect(creado.modoOllaos).toBe("");
      expect(creado.bastillaEnfundar).toBeNull();
    });
  });

  it("mapea una tercera medida pequeña a baquetón", () => {
    const result = crearInputDesdeRps(pedido, {
      ...linea, tipoTrabajo: "baqueton", alto: null, baqueton: 14,
    }, 0, [], DEFAULT_PARAMS);
    expect(result.tipo).toBe("baqueton");
    expect(result.input).toMatchObject({ baqueton: 14, largo: 250, ancho: 150 });
  });
});

describe("goma perimetral desde RPS (17/12/2026)", () => {
  const goma = (l: Partial<LineaPedidoRps>, p: Partial<PedidoRps> = {}) =>
    crearInputDesdeRps({ ...pedido, ...p }, { ...linea, ...l }, 0, [], DEFAULT_PARAMS).input.goma;

  it("la del texto de la línea, la sugerida por el servidor o la única del pedido; nunca metros", () => {
    expect(goma({ detalle: "INCLUYE OLLAOS Y GOMA NEGRA DE 6 MM PARA SU SUJECION" })).toEqual({ codigo: "GOMAELNEGRO6MM" });
    expect(goma({ gomaSugerida: "GOMAELBLAN9MM" })).toEqual({ codigo: "GOMAELBLAN9MM" });
    expect(goma({}, { gomasPedido: ["GOMAELBLAN8MM"] })).toEqual({ codigo: "GOMAELBLAN8MM" });
  });

  it("sin nada, sin elegir; también en baquetón y ganado", () => {
    expect(goma({})).toEqual({ codigo: "" });
    expect(goma({ tipoTrabajo: "baqueton", detalle: "GOMA BLANCA DE 6 MM" })).toEqual({ codigo: "GOMAELBLAN6MM" });
    expect(goma({ tipoTrabajo: "ganado", modeloGanado: "REMOLCAR_ECONOMICO", detalle: "GOMA BLANCA DE 6 MM" })).toEqual({ codigo: "GOMAELBLAN6MM" });
  });
});

import { describe, expect, it } from "vitest";
import { emptyBaqueton, emptyGanado, emptyLona } from "../../entradas-vacias.ts";
import {
  GOMAS_SEED, SIN_GOMA, esGomaPerimetral, gomaDesdeArticulo, metrosGoma, metrosGomaCalculados,
  nombreGoma, perimetroGoma, redondearMedioMetro, textoGomaHoja,
} from "../goma.ts";

// Diseño: docs/superpowers/specs/2026-12-17-remolques-goma-perimetral-design.md (Iván, 17/12/2026).
const lona = (cambios = {}) => ({ ...emptyLona(), largo: 412, ancho: 207, ...cambios });

describe("perímetro de la goma", () => {
  it("lona: 2 × largo + ancho delante + ancho detrás", () => {
    expect(perimetroGoma(lona())).toBe(1238);
    expect(perimetroGoma(lona({ anchoAtras: 215 }))).toBe(2 * 412 + 207 + 215);
  });

  it("baquetón: 2 × (largo + ancho)", () => {
    expect(perimetroGoma({ ...emptyBaqueton(), largo: 300, ancho: 150 })).toBe(900);
  });

  it("ganado de plantilla: la medida del modelo; Cal por medidas no se calcula", () => {
    expect(perimetroGoma(emptyGanado("REMOLCAR_ECONOMICO"))).toBe(900);
    expect(perimetroGoma(emptyGanado("CAL_MEDIDAS"))).toBeNull();
  });

  it("sin medidas todavía no hay perímetro", () => {
    expect(perimetroGoma(emptyLona())).toBeNull();
  });
});

describe("metros de goma", () => {
  it("redondea al medio metro de arriba", () => {
    expect(redondearMedioMetro(13.38)).toBe(13.5);
    expect(redondearMedioMetro(13.5)).toBe(13.5);
    expect(redondearMedioMetro(13.51)).toBe(14);
    expect(redondearMedioMetro(13)).toBe(13);
  });

  it("perímetro + 1 m, redondeado", () => {
    expect(metrosGomaCalculados(lona())).toBe(13.5);
  });

  it("los metros a mano mandan sobre los calculados", () => {
    expect(metrosGoma(lona({ goma: { codigo: "GOMAELBLAN6MM", metrosManual: 20 } }))).toBe(20);
    expect(metrosGoma(lona({ goma: { codigo: "GOMAELBLAN6MM" } }))).toBe(13.5);
  });

  it("sin goma, sin elegir o pedido antiguo no hay metros", () => {
    expect(metrosGoma(lona({ goma: { codigo: SIN_GOMA } }))).toBeNull();
    expect(metrosGoma(lona({ goma: { codigo: "" } }))).toBeNull();
    expect(metrosGoma({ ...lona(), goma: undefined })).toBeNull();
  });
});

describe("gomas de RPS", () => {
  it("solo el cordón redondo en metros", () => {
    expect(esGomaPerimetral("GOMA ELASTICA :BLANCO :6MM", "METROS")).toBe(true);
    expect(esGomaPerimetral("GOMA ELASTICA :NEGRO :10MM", "METROS")).toBe(true);
    expect(esGomaPerimetral("GOMA ELASTICA :BLANCO :20 MM (PLANA)", "METROS")).toBe(false);
    expect(esGomaPerimetral("GOMA ELASTICA :NEGRO :50MM (ROLLO 50M)", "UNI")).toBe(false);
    expect(esGomaPerimetral("GOMA ELASTICA CORTADA C/NUDO :BLANCO  :7MM :70 CM", "UNI")).toBe(false);
    expect(esGomaPerimetral("GOMA ELASTICA", "UNI")).toBe(false);
  });

  it("saca color y grosor de la descripción", () => {
    expect(gomaDesdeArticulo("GOMAELNEGRO6MM", "GOMA ELASTICA :NEGRO :6MM"))
      .toEqual({ codigo: "GOMAELNEGRO6MM", color: "NEGRO", grosor: 6 });
    expect(nombreGoma({ codigo: "GOMAELNEGRO6MM", color: "NEGRO", grosor: 6 })).toBe("Negro · 6 mm");
  });

  it("la copia de reserva trae las diez gomas del 17/12/2026", () => {
    expect(GOMAS_SEED.map((g) => g.codigo)).toEqual([
      "GOMAELAMAR8MM", "GOMAELBLAN5MM", "GOMAELBLAN6MM", "GOMAELBLAN7MM", "GOMAELBLAN8MM",
      "GOMAELBLAN9MM", "GOMAELKAKI6MM", "GOMAELNEGRO6MM", "GOMAELNEGR8MM", "GOMAELNEGR10MM",
    ]);
  });
});

describe("texto de la hoja de taller", () => {
  it("goma, grosor y metros", () => {
    expect(textoGomaHoja(lona({ goma: { codigo: "GOMAELBLAN6MM" } }), GOMAS_SEED)).toBe("BLANCO 6 MM · 13,5 M");
  });

  it("con varias unidades, por remolque y total", () => {
    expect(textoGomaHoja(lona({ cantidad: 2, goma: { codigo: "GOMAELBLAN6MM" } }), GOMAS_SEED))
      .toBe("BLANCO 6 MM · 13,5 M POR REMOLQUE · 27 M EN TOTAL");
  });

  it("sin goma; y nada en los pedidos de antes", () => {
    expect(textoGomaHoja(lona({ goma: { codigo: SIN_GOMA } }), GOMAS_SEED)).toBe("SIN GOMA");
    expect(textoGomaHoja({ ...lona(), goma: undefined }, GOMAS_SEED)).toBeNull();
  });

  it("una goma que ya no está en la lista se lee por su código", () => {
    expect(textoGomaHoja(lona({ goma: { codigo: "GOMAELROJO6MM" } }), GOMAS_SEED)).toBe("GOMAELROJO6MM · 13,5 M");
  });
});

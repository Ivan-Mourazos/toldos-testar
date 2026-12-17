import { describe, expect, it } from "vitest";
import { GOMAS_SEED } from "../../calc/goma.ts";
import { gomaDeLineasPedido, gomaEnTexto, gomaPropuestaRps } from "../goma-rps.ts";

// Frases reales de líneas de lona de remolque en RPS (consulta de solo lectura del 17/12/2026).
describe("goma en el texto de la línea", () => {
  it("reconoce color y grosor", () => {
    expect(gomaEnTexto("CON SISTEMA DE RECOGIDA, INCLUYE OLLAOS Y GOMA NEGRA DE 6 MM PARA SU SUJECION", GOMAS_SEED)).toBe("GOMAELNEGRO6MM");
    expect(gomaEnTexto("INCLUYE GOMA ELASTICA NEGRA DE 6MM", GOMAS_SEED)).toBe("GOMAELNEGRO6MM");
    expect(gomaEnTexto("INCLUYE GOMA BLANCA DE 6 MM PARA LA SUJECION DE LA LONA", GOMAS_SEED)).toBe("GOMAELBLAN6MM");
    expect(gomaEnTexto("goma elástica blanca de 8 mm", GOMAS_SEED)).toBe("GOMAELBLAN8MM");
  });

  it("sin color o sin grosor no propone nada", () => {
    expect(gomaEnTexto("INCLUYE OLLAOS Y GOMA PARA SU SUJECION", GOMAS_SEED)).toBeNull();
    expect(gomaEnTexto("INCLUYE OLLAOS Y GOMA NEGRA PARA SU SUJECION", GOMAS_SEED)).toBeNull();
    expect(gomaEnTexto("SISTEMA DE RECOGIDA TRASERO MEDIANTE SOLAPA Y GOMA", GOMAS_SEED)).toBeNull();
  });

  it("una goma que no está en la lista no se propone", () => {
    expect(gomaEnTexto("CON GOMA ROJA DE 6 MM", GOMAS_SEED)).toBeNull();
    expect(gomaEnTexto("CON GOMA NEGRA DE 7 MM", GOMAS_SEED)).toBeNull();
  });
});

describe("goma en las líneas del pedido", () => {
  it("una sola goma distinta se propone", () => {
    expect(gomaDeLineasPedido(["GOMAELBLAN8MM"], GOMAS_SEED)).toBe("GOMAELBLAN8MM");
    expect(gomaDeLineasPedido(["GOMAELBLAN8MM", "GOMAELBLAN8MM"], GOMAS_SEED)).toBe("GOMAELBLAN8MM");
  });

  it("con varias o con ninguna de la lista, nada", () => {
    expect(gomaDeLineasPedido(["GOMAELBLAN8MM", "GOMAELNEGR8MM"], GOMAS_SEED)).toBeNull();
    expect(gomaDeLineasPedido(["GOMAESPUMA", "GOMAEL"], GOMAS_SEED)).toBeNull();
    expect(gomaDeLineasPedido([], GOMAS_SEED)).toBeNull();
  });
});

describe("goma propuesta para un elemento", () => {
  const linea = (texto: string) => ({ descripcion: texto, detalle: "" });

  it("el texto de la línea manda sobre la línea de goma del pedido", () => {
    expect(gomaPropuestaRps({ gomasPedido: ["GOMAELBLAN8MM"] }, linea("INCLUYE GOMA NEGRA DE 6 MM"), GOMAS_SEED)).toBe("GOMAELNEGRO6MM");
  });

  it("sin nada en el texto, la del pedido; sin nada, sin elegir", () => {
    expect(gomaPropuestaRps({ gomasPedido: ["GOMAELBLAN8MM"] }, linea("LONA REMOLQUE"), GOMAS_SEED)).toBe("GOMAELBLAN8MM");
    expect(gomaPropuestaRps({}, linea("LONA REMOLQUE"), GOMAS_SEED)).toBe("");
  });
});

import { describe, expect, it, vi } from "vitest";
import { GOMAS_SEED } from "./calc/goma.ts";
// Nunca se conecta a RPS en las pruebas: sin pool, como sin credenciales.
vi.mock("./rps/pool.ts", () => ({ getRpsPool: () => null }));

import { filasAGomas, getGomasConOrigen } from "./gomas.ts";

// Descripciones reales de RPS (consulta de solo lectura del 17/12/2026).
const filas = [
  { CodArticle: "GOMAELBLAN6MM", Description: "GOMA ELASTICA :BLANCO :6MM", Unidad: "METROS" },
  { CodArticle: "GOMAELNEGR10MM", Description: "GOMA ELASTICA :NEGRO :10MM", Unidad: "METROS" },
  { CodArticle: "GOMAELAMAR8MM", Description: "GOMA ELASTICA :AMARILLO :8MM", Unidad: "METROS" },
  { CodArticle: "GOMAELNEGRO6MM", Description: "GOMA ELASTICA :NEGRO :6MM", Unidad: "METROS" },
  { CodArticle: "GOMAELKAKI6MM", Description: "GOMA ELASTICA :KAKI :6MM", Unidad: "METROS" },
  { CodArticle: "GOMAELBLAN20MM", Description: "GOMA ELASTICA :BLANCO :20 MM (PLANA)", Unidad: "METROS" },
  { CodArticle: "GOMAELNEGR50MM", Description: "GOMA ELASTICA :NEGRO :50MM (ROLLO 50M)", Unidad: "UNI" },
  { CodArticle: "GOMBLAN7MM70CM", Description: "GOMA ELASTICA CORTADA C/NUDO :BLANCO  :7MM :70 CM", Unidad: "UNI" },
  { CodArticle: "GOMAEL", Description: "GOMA ELASTICA", Unidad: "UNI" },
];

describe("gomas de RPS", () => {
  it("se queda con el cordón redondo en metros, por color y grosor", () => {
    expect(filasAGomas(filas).map((g) => g.codigo)).toEqual([
      "GOMAELAMAR8MM", "GOMAELBLAN6MM", "GOMAELKAKI6MM", "GOMAELNEGRO6MM", "GOMAELNEGR10MM",
    ]);
  });

  it("sin RPS configurado, la copia de reserva", async () => {
    expect(await getGomasConOrigen()).toEqual({ gomas: GOMAS_SEED, origen: "semilla" });
  });
});

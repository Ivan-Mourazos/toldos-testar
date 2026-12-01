import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS } from "../../calc/params.ts";
import type { LonaInput } from "../../calc/lona.ts";
import { emptyLona } from "../../entradas-vacias.ts";
import { aplicarFichaAlImportar } from "../aplicar.ts";
import { validarFichas } from "../reglas.ts";
import type { FichaCliente } from "../tipos.ts";

// AR2605823 (Remolques Ayala, 01/12/2026): «302 X 202 X 113/124» no es delante/detrás, es el alto
// del lateral y el de la cumbrera: 124 de alto con 11 de aguas. Ayala lo escribe así siempre
// (60/70, 75/85, 21/31…); otros clientes usan la barra para delante/detrás, así que va en la ficha.
const ficha: FichaCliente = { id: "ayala", nombre: "AYALA", codigosRps: ["048286"], altoBarraAguas: true };
const params = { ...DEFAULT_PARAMS };
const deRps = (delante: number, atras: number, aguas = 0): LonaInput =>
  ({ ...emptyLona(), largo: 302, ancho: 202, altoDelante: delante, altoAtras: atras, aguas });
const importar = (input: LonaInput, f: FichaCliente = ficha) =>
  aplicarFichaAlImportar({ tipo: "lona", version: "10", input }, f, params);

describe("alto con barra = aguas (Ayala)", () => {
  it("113/124 es alto 124 delante y detrás con 11 de aguas, marcado del cliente", () => {
    const linea = importar(deRps(113, 124));
    expect(linea.input).toMatchObject({ altoDelante: 124, altoAtras: 124, aguas: 11 });
    expect(linea.delCliente?.campos).toEqual(expect.arrayContaining(["altoDelante", "altoAtras", "aguas"]));
  });

  it("sin la marca en la ficha la barra sigue siendo delante/detrás", () => {
    const linea = importar(deRps(113, 124), { ...ficha, altoBarraAguas: undefined });
    expect(linea.input).toMatchObject({ altoDelante: 113, altoAtras: 124, aguas: 0 });
  });

  it("un alto sin barra, una barra con el primero mayor o unas aguas ya puestas no se tocan", () => {
    expect(importar(deRps(45, 45)).input).toMatchObject({ altoDelante: 45, altoAtras: 45, aguas: 0 });
    expect(importar(deRps(87, 75)).input).toMatchObject({ altoDelante: 87, altoAtras: 75, aguas: 0 });
    expect(importar(deRps(60, 70, 5)).input).toMatchObject({ altoDelante: 60, altoAtras: 70, aguas: 5 });
  });

  it("la ficha valida la marca como sí o no", () => {
    expect(validarFichas([ficha], { recogidasGenerales: [] }).ok).toBe(true);
    expect(validarFichas([{ ...ficha, altoBarraAguas: "sí" as unknown as boolean }], { recogidasGenerales: [] }).ok).toBe(false);
  });
});

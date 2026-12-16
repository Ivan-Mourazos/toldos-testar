import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS } from "../../calc/params.ts";
import { emptyLona } from "../../entradas-vacias.ts";
import { aplicarFichaAlImportar } from "../aplicar.ts";
import { adaptarPosiciones, propuestaOllaos } from "../adaptar-ollaos.ts";
import type { FichaCliente, MedidaHabitual } from "../tipos.ts";

const medida: MedidaHabitual = { tipo: "lona", largo: 200, ancho: 130, hecha: { largo: 201, ancho: 131 }, ollaos: { laterales: [10, 40, 97, 157.5, 191], delante: [10, 42.7, 88.2, 121], atras: [10, 42.7, 88.2, 121] } };
const ficha: FichaCliente = { id: "norte", nombre: "NORTE", codigosRps: [], demasiaLonaHecha: 2, medidas: [medida] };
const input = { ...emptyLona(), largo: 201, ancho: 131, demasiaLonaHecha: 2 };

describe("propuestas de ollaos cercanos", () => {
  it("estira el recorrido útil y conserva las distancias de las puntas", () => {
    expect(adaptarPosiciones([10, 42.7, 88.2, 121], 131, 133)).toEqual([10, 43.3, 89.6, 123]);
    expect(adaptarPosiciones([2.5, 50, 97.5], 100, 100.4)).toEqual([2.5, 50.2, 97.9]);
  });
  it("nunca añade ollaos: solo estira los huecos (Iván, 15/12/2026)", () => {
    expect(adaptarPosiciones([10, 50, 90], 100, 110)).toEqual([10, 55, 100]);
    // AR2605991: baquetón 131×103 de Remolcar desde el 130×100 del AR2603827 (hecha 101 → 104).
    expect(adaptarPosiciones([8, 50.5, 93], 101, 104)).toEqual([8, 52, 96]);
  });
  it("rechaza medidas inválidas y patrones que no se pueden estirar", () => {
    for (const p of [[], [10], [10, 10], [50, 10], [10, NaN], [10, 110]]) expect(adaptarPosiciones(p, 100, 101)).toBeNull();
    expect(adaptarPosiciones([10, 90], 100, 15)).toBeNull();
  });
  it("siempre repartidos impide adaptar una exacta con otra demasía", () => {
    const p = propuestaOllaos({ ...ficha, ollaosRepartidos: true }, "lona", { ...input, largo: 200, ancho: 130 }, DEFAULT_PARAMS);
    expect(p).toBeNull();
  });
  it("usa una cercana por lado, con su medida hecha original y con aviso", () => {
    const p = propuestaOllaos(ficha, "lona", input, DEFAULT_PARAMS)!;
    expect(p.ollaos!.delante).toEqual([10, 43.3, 89.6, 123]);
    expect(p.origenes).toEqual(["200×130"]);
    const linea = aplicarFichaAlImportar({ tipo: "lona", version: "10", input: { ...input, demasiaLonaHecha: undefined } }, ficha);
    expect(linea.input).toMatchObject({ modoOllaos: "SEGUN SE INDICA", ollaosAdaptados: { origenes: ["200×130"] } });
    expect(ficha.medidas).toEqual([medida]);
  });
  it("no toma medidas lejanas, de otro tipo ni fuentes con referencia dudosa", () => {
    expect(propuestaOllaos(ficha, "lona", { ...input, largo: 260, ancho: 160 }, DEFAULT_PARAMS)).toBeNull();
    expect(propuestaOllaos(ficha, "baqueton", input, DEFAULT_PARAMS)).toBeNull();
    expect(propuestaOllaos({ ...ficha, medidas: [{ ...medida, hecha: undefined, hechaDudosa: "Sin fecha ni corte de origen" }] }, "lona", input, DEFAULT_PARAMS)).toBeNull();
    expect(propuestaOllaos(ficha, "lona", { ...input, largo: 0, ancho: 0 }, DEFAULT_PARAMS)).toBeNull();
  });
  it("siempre repartidos tiene prioridad sobre cualquier propuesta", () => {
    expect(propuestaOllaos({ ...ficha, ollaosRepartidos: true }, "lona", input, DEFAULT_PARAMS)).toBeNull();
  });
  it("el ancho de detrás se adapta por separado y los vacíos siguen vacíos", () => {
    const p = propuestaOllaos(ficha, "lona", { ...input, anchoAtras: 132 }, DEFAULT_PARAMS)!;
    expect(p.ollaos!.atras.at(-1)).toBe(124);
    expect(p.ollaos!.delante.at(-1)).toBe(123);
    const parcial = { ...ficha, medidas: [{ ...medida, ollaos: { ...medida.ollaos, atras: [] } }] };
    expect(propuestaOllaos(parcial, "lona", input, DEFAULT_PARAMS)!.ollaos!.atras).toEqual([]);
  });
});

import { bajo } from "../bastilla.ts";
import { expect, it } from "vitest";
import { emptyLona } from "../../entradas-vacias.ts";
import { calcLona, type LonaInput } from "../lona.ts";
import { DEFAULT_PARAMS } from "../params.ts";
import { escenaLona } from "../../escena/lona.ts";

const input: LonaInput = { ...emptyLona(), largo: 307, ancho: 187, altoDelante: 102,
  tipoPerfil: "TIPO 02", aguas: 6, recogeDelante: "NO", recogeAtras: "CORREAS",
  bastillaEnfundar: true, bastillaAbajo: "doble", ollao: "grande", modoOllaos: "REPARTIDOS" };

it("suma las vueltas a los parámetros de corte y conserva la curva", () => {
  const r = calcLona({ ...input, tipoPerfil: "TIPO 05", radioEsquina: 8 },
    { ...DEFAULT_PARAMS, demasiaAlto: 5, ajusteContornoBase: 8 });
  expect(r.panoDelantero.alto).toBe(112.5);
  expect(r.ajusteContorno).toBe(19 + DEFAULT_PARAMS.ajusteContornoCurva);
});

it("centra el N14 en la doble aunque también se enfunde", () => {
  const e = escenaLona(input, calcLona(input, DEFAULT_PARAMS), DEFAULT_PARAMS)!;
  expect(e.cuerpo).toMatchObject({ bastilla: 4.5, diametroOllao: 2.8 });
  expect(e.ollaos.length).toBeGreaterThan(0);
  expect(e.ollaos.every(o => o.punto[1] === 2.25)).toBe(true);
});

it("rotula la bastilla y el ollao por separado", () => {
  expect(bajo(input).rotulo).toBe("B.D. (4,5) + OLLAOS N14");
  expect(bajo({ ...input, bastillaAbajo: "normal" }).rotulo).toBe("B.N. (3) + OLLAOS N14");
  expect(bajo({ ...input, ollao: "normal", ollaoAcabado: "LP" }).rotulo).toBe("B.D. (4,5) + OLLAOS");
  expect(bajo({ ...input, modoOllaos: "SIN OLLAOS" }).rotulo).toBe("B.D. (4,5)");
});

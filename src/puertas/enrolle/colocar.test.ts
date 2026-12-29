import { describe, expect, it } from 'vitest';
import { angulosAlPerfil, CONFIG_CODEX, construir, revisarCiclo, type ConfigEnrolle } from './geometria.ts';
import { colocarTubos, repartoIgual } from './colocar.ts';

const ajustes = { margen: 5, desvio: 100, anguloPerfil: 20 };
const tgm = { ...CONFIG_CODEX, altoPerfil: 10, anchoPerfil: 10 };
const conPerfil = { ...ajustes, anguloPerfil: 25 };

describe('reparto igual', () => {
  it('con tubo abajo, n tramos; con saco, n + 1', () => {
    expect(repartoIgual(4200, 3, false)).toEqual([1400, 2800, 4200]);
    expect(repartoIgual(4000, 3, true)).toEqual([1000, 2000, 3000]);
  });

  it('sin saco el último tubo queda en el final exacto de la lona', () => {
    expect(repartoIgual(4200.05, 3, false)).toEqual([1400, 2800, 4200.05]);
  });
});

// AR2605784 (Iván, 29/12/2026): la web repartió con tubos de Ø42 una lona que los lleva de Ø50 y, al ir a montarla, los
// tubos se montaban. El rollo real tampoco queda tan apretado como el grosor de la lona: engorda más en cada vuelta.
describe('varios supuestos: el reparto aguanta aunque el rollo engorde o las entradas queden holgadas', () => {
  const robusto = { ...conPerfil, engorde: 0.4 };
  const alvarellos = { ...CONFIG_CODEX, diametroEnrolle: 90, diametroTubo: 50, conFunda: true };
  const conFunda = { ...tgm, conFunda: true };

  it('AR2605784: con el tubo de Ø50 avisa de que el 2 y el de abajo se montan; con Ø42 no lo veía', () => {
    const manual = [957.8, 1814.8, 2891.8, 3828];
    const caso = { largo: 3828, nTubos: 4, conSaco: false, manual };
    const c = colocarTubos(alvarellos, { ...robusto, anguloPerfil: 0 }, caso);
    expect(c.avisos.map(a => [a.codigo, a.nivel])).toEqual([['TUBOS_SOLAPAN', 'error']]);
    expect(c.avisos[0].texto).toContain('tubos 2 y 4 se montan');
    expect(c.marcas).toEqual(manual);
    expect(colocarTubos(conFunda, conPerfil, { ...caso, largo: 3806, manual: [957.5, 1815, 2891.5, 3806] }).parejas[0].separacion).toBeGreaterThan(40);
  });

  it.each([
    { cfg: conFunda, largo: 4200, nTubos: 3, conSaco: false },
    { cfg: conFunda, largo: 3660, nTubos: 3, conSaco: false },
    { cfg: conFunda, largo: 4400, nTubos: 3, conSaco: true },
    { cfg: conFunda, largo: 3806, nTubos: 4, conSaco: false },
    { cfg: alvarellos, largo: 3828, nTubos: 4, conSaco: false, sinPerfil: true },
  ])('$largo mm con $nTubos tubos de Ø$cfg.diametroTubo: separados con el rollo apretado o flojo y las entradas ajustadas u holgadas', ({ cfg, sinPerfil, ...caso }: { cfg: ConfigEnrolle; sinPerfil?: boolean; largo: number; nTubos: number; conSaco: boolean }) => {
    const ajustes = sinPerfil ? { ...robusto, anguloPerfil: 0 } : robusto, c = colocarTubos(cfg, ajustes, caso);
    expect(c.casos.map(x => [x.grosor, x.holgada])).toEqual([[0.8, false], [1, false], [1.2, false], [0.8, true], [1, true], [1.2, true]]);
    for (const conFunda of [true, false]) for (const grosor of [0.8, 1, 1.2]) {
      const m = construir({ ...cfg, conFunda, grosor }, c.marcas, caso.largo);
      expect(revisarCiclo(m)[0].separacion, `con ${grosor}, ${conFunda ? 'ajustadas' : 'holgadas'}`).toBeGreaterThanOrEqual(robusto.margen);
      if (grosor === 0.8 && conFunda) expect(Math.min(...angulosAlPerfil(m))).toBeGreaterThanOrEqual(ajustes.anguloPerfil);
    }
    expect(c.avisos.filter(a => a.codigo !== 'DESVIO_EXCEDIDO')).toEqual([]);
    expect(c.peor!.pareja.separacion).toBe(Math.min(...c.casos.map(x => x.pareja!.separacion)));
  });

  it('con seis tubos no cabe en todos los supuestos: vale el de la lona apretada, con aviso y sin bloquear', () => {
    const c = colocarTubos(conFunda, robusto, { largo: 6000, nTubos: 6, conSaco: false });
    expect(c.parejas[0].separacion).toBeGreaterThanOrEqual(5);
    expect(c.avisos.map(a => [a.codigo, a.nivel])).toEqual([['TUBOS_JUSTOS', 'aviso']]);
  });

  it('un pedido anterior, sin engorde, conserva sus posiciones y solo avisa si se montarían', () => {
    const antes: Array<[number, number, boolean, number[], string[]]> = [
      [4200, 3, false, [1415.625, 2700, 4200], []],
      [3660, 3, false, [1041, 2429, 3660], ['DESVIO_EXCEDIDO', 'TUBOS_JUSTOS']],
      [4400, 3, true, [1123, 2122, 3360], ['TUBOS_JUSTOS']],
      [3806, 4, false, [957.5, 1815, 2891.5, 3806], []],
    ];
    for (const [largo, nTubos, conSaco, marcas, avisos] of antes) {
      const c = colocarTubos(conFunda, conPerfil, { largo, nTubos, conSaco });
      expect(c.marcas).toEqual(marcas);
      expect(c.avisos.map(a => a.codigo)).toEqual(avisos);
      expect(c.avisos.every(a => a.nivel === 'aviso')).toBe(true);
    }
  });
});

describe('colocar tubos', () => {
  it.each([
    { largo: 6000, nTubos: 6, minimo: 20 },
    { largo: 4782, nTubos: 5, minimo: 35 },
  ])('mantiene al menos $minimo mm durante el ciclo de $largo mm con $nTubos tubos', ({ largo, nTubos, minimo }) => {
    const c = colocarTubos(tgm, conPerfil, { largo, nTubos, conSaco: false });
    expect(c.parejas[0].separacion).toBeGreaterThanOrEqual(minimo);
    expect(c.marcas.at(-1)).toBe(largo);
    expect(c.avisos).toEqual([]);
    for (const [k, marca] of c.marcas.entries()) {
      expect(Math.abs(marca - c.iguales[k])).toBeLessThanOrEqual(conPerfil.desvio);
      expect(marca - (c.marcas[k - 1] ?? 0)).toBeGreaterThanOrEqual(50);
      expect(c.angulos[k]).toBeGreaterThanOrEqual(conPerfil.anguloPerfil);
    }
  });

  it.each([
    { largo: 4200, anterior: 75.3369 },
    { largo: 3660, anterior: 65.0129 },
  ])('con tres tubos en $largo mm conserva el mínimo anterior con una tolerancia de 1 mm', ({ largo, anterior }) => {
    const c = colocarTubos(tgm, conPerfil, { largo, nTubos: 3, conSaco: false });
    expect(c.parejas[0].separacion).toBeGreaterThanOrEqual(anterior - 1);
  });

  it('repite las mismas marcas para el mismo caso con varios arranques', () => {
    const caso = { largo: 4782, nTubos: 5, conSaco: false };
    const primera = colocarTubos(tgm, conPerfil, caso);
    expect(colocarTubos(tgm, conPerfil, caso).marcas).toEqual(primera.marcas);
  });

  it('4200 con 3 tubos: separa mucho más que los tramos iguales y sin pasarse del desvío', () => {
    const c = colocarTubos(CONFIG_CODEX, { ...ajustes, anguloPerfil: 0 }, { largo: 4200, nTubos: 3, conSaco: false });
    expect(c.marcas.at(-1)).toBe(4200);
    expect(c.parejas[0].separacion).toBeGreaterThan(70);
    c.marcas.forEach((m, k) => expect(Math.abs(m - c.iguales[k])).toBeLessThanOrEqual(100));
    expect(c.avisos).toEqual([]);
  });
  it('con perfil fleco ningún tubo cae encima del perfil', () => {
    const c = colocarTubos(tgm, ajustes, { largo: 3660, nTubos: 3, conSaco: false });
    expect(Math.min(...c.angulos)).toBeGreaterThanOrEqual(20);
    expect(c.parejas[0].separacion).toBeGreaterThanOrEqual(5);
  });
  it('con saco se mueven todos los tubos y ninguno llega al saco', () => {
    const c = colocarTubos(tgm, ajustes, { largo: 4400, nTubos: 3, conSaco: true });
    expect(c.marcas).toHaveLength(3);
    expect(c.marcas.at(-1)!).toBeLessThan(4400);
  });

  it('con un solo tubo y saco también lo aparta del perfil', () => {
    const c = colocarTubos(tgm, ajustes, { largo: 576.6, nTubos: 1, conSaco: true });
    expect(c.parejas).toEqual([]);
    expect(c.angulos[0]).toBeGreaterThanOrEqual(20);
    expect(c.avisos).toEqual([]);
  });
  // Solos tardan unos 0,8 s; con toda la batería en paralelo pasan del segundo, así que el límite es 2 s.
  it('5 y 6 tubos en menos de dos segundos', () => {
    const t = performance.now();
    expect(colocarTubos(tgm, ajustes, { largo: 4782, nTubos: 5, conSaco: false }).parejas[0].separacion).toBeGreaterThan(5);
    expect(colocarTubos(tgm, ajustes, { largo: 6000, nTubos: 6, conSaco: false }).parejas).toHaveLength(15);
    expect(performance.now() - t).toBeLessThan(2000);
  });
  it('posiciones a mano: no las mueve y avisa si se solapan', () => {
    const sinPerfil = { ...ajustes, anguloPerfil: 0, engorde: 0 };
    const c = colocarTubos(CONFIG_CODEX, sinPerfil, { largo: 4200, nTubos: 3, conSaco: false, manual: [1400, 2800, 4200] });
    expect(c.marcas).toEqual([1400, 2800, 4200]);
    expect(c.avisos).toEqual([]); // 6 mm > margen 5
    const justo = colocarTubos(CONFIG_CODEX, { ...sinPerfil, margen: 10 }, { largo: 4200, nTubos: 3, conSaco: false, manual: [1400, 2800, 4200] });
    expect(justo.avisos.map(a => a.codigo)).toEqual(['TUBOS_SOLAPAN']);
  });
  it('sin sitio: TUBOS_SOLAPAN', () => {
    const c = colocarTubos(CONFIG_CODEX, { margen: 50, desvio: 0, anguloPerfil: 0 }, { largo: 4200, nTubos: 3, conSaco: false });
    expect(c.avisos.some(a => a.codigo === 'TUBOS_SOLAPAN' && a.nivel === 'error')).toBe(true);
  });
  it('si hace falta más desvío, lo propone con DESVIO_EXCEDIDO', () => {
    // Con ±100 mm se llega a unos 75 mm (prototipo del 18/11); con ±50 no debería bastar para 70.
    const c = colocarTubos(CONFIG_CODEX, { margen: 70, desvio: 50, anguloPerfil: 0, engorde: 0 }, { largo: 4200, nTubos: 3, conSaco: false });
    expect(c.avisos.map(a => a.codigo)).toEqual(['DESVIO_EXCEDIDO']);
    expect(c.desvioUsado).toBe(100);
  });
});

describe('reparto con límite de tramo y rollo flojo', () => {
  const cfg = { ...tgm, diametroEnrolle: 90, diametroTubo: 50, conFunda: true };
  const robusto = { ...conPerfil, engorde: 0.4 };

  it.each([5422, 5326])('separa cinco tubos en los seis supuestos con %i mm', largo => {
    const c = colocarTubos(cfg, robusto, { largo, nTubos: 5, conSaco: false });
    expect(c.casos).toHaveLength(6);
    expect(c.peor!.pareja.separacion).toBeGreaterThanOrEqual(5);
    expect(c.avisos.filter(a => a.codigo !== 'DESVIO_EXCEDIDO')).toEqual([]);
    expect(c.marcas.every(m => Number.isInteger(m * 10))).toBe(true);
  });

  it('con cinco tubos encuentra otro reparto si el máximo excluye el mejor sin límite', () => {
    const datos = { largo: 5422, nTubos: 5, conSaco: false };
    const c = colocarTubos(cfg, { ...robusto, tramoMaximo: 1340 }, datos);
    expect(c.marcas.every((m, i) => m - (c.marcas[i - 1] ?? 0) <= 1340)).toBe(true);
    expect(c.peor!.pareja.separacion).toBeGreaterThanOrEqual(5);
  });

  it('identifica los tramos largos a mano, incluido el saco', () => {
    const c = colocarTubos(cfg, { ...robusto, tramoMaximo: 900 }, {
      largo: 3100, nTubos: 2, conSaco: true, manual: [1000, 2050],
    });
    const largos = c.avisos.filter(a => a.codigo === 'TRAMO_LARGO');
    expect(largos.map(a => a.nivel)).toEqual(['aviso', 'aviso', 'aviso']);
    expect(largos[0].texto).toMatch(/perfil.*tubo 1.*1000.*900/);
    expect(largos[1].texto).toMatch(/tubo 1.*tubo 2.*1050.*900/);
    expect(largos[2].texto).toMatch(/tubo 2.*saco.*1050.*900/);
  });

  it('prefiere respetar el máximo aunque sin él quede más separación', () => {
    const datos = { largo: 3392, nTubos: 3, conSaco: false };
    const libre = colocarTubos(cfg, robusto, datos);
    expect(libre.marcas[1] - libre.marcas[0]).toBeGreaterThan(1310);
    const c = colocarTubos(cfg, { ...robusto, tramoMaximo: 1310 }, datos);
    expect(c.marcas.every((m, i) => m - (c.marcas[i - 1] ?? 0) <= 1310)).toBe(true);
    expect(c.peor!.pareja.separacion).toBeGreaterThanOrEqual(5);
    expect(c.avisos.some(a => a.codigo === 'TRAMO_LARGO')).toBe(false);
  });

  it('guarda el mínimo que pide una ventana en su tramo', () => {
    const c = colocarTubos(cfg, { ...robusto, tramoMaximo: 1200 }, { largo: 3684, nTubos: 4, conSaco: false, minimo: { tramo: 2, largo: 910 } });
    expect(c.marcas[2] - c.marcas[1]).toBeGreaterThanOrEqual(910);
    expect(c.peor!.pareja.separacion).toBeGreaterThanOrEqual(5);
  });

  it('avisa cuando el largo impide respetar el máximo', () => {
    const c = colocarTubos(cfg, { ...robusto, tramoMaximo: 1000 }, { largo: 3392, nTubos: 3, conSaco: false });
    expect(c.avisos.some(a => a.codigo === 'TRAMO_LARGO')).toBe(true);
    expect(c.peor!.pareja.separacion).toBeGreaterThanOrEqual(5);
  });
});

// Al marcar y soldar, cada tubo puede quedar unos milímetros fuera de su raya (Iván, 29/12/2026, AR2606014).
describe('errores de colocación: cada tubo hasta 5 mm fuera de su sitio', () => {
  const alvarellos = { ...CONFIG_CODEX, diametroEnrolle: 90, diametroTubo: 50, conFunda: true };
  const conFunda = { ...tgm, conFunda: true };
  const deAlvarellos = { ...ajustes, anguloPerfil: 0, engorde: 0.4, tramoMaximo: 1200 };
  const deTgm = { ...conPerfil, engorde: 0.4 };
  /** El peor hueco con todas las combinaciones de errores, revisando la subida entera. */
  const peorHueco = (cfg: ConfigEnrolle, marcas: number[], grosores: number[]) => {
    let peor = Infinity;
    for (let caso = 0; caso < 2 ** marcas.length; caso++) {
      const movidas = marcas.map((m, k) => m + (caso >> k & 1 ? 5 : -5));
      for (const conFunda of [true, false]) for (const grosor of grosores)
        peor = Math.min(peor, revisarCiclo(construir({ ...cfg, conFunda, grosor }, movidas))[0].separacion);
    }
    return peor;
  };

  it.each([
    { nombre: 'rejilla de cuatro tubos', cfg: alvarellos, base: deAlvarellos, largo: 4029, nTubos: 4 },
    { nombre: 'rejilla de tres tubos', cfg: alvarellos, base: deAlvarellos, largo: 3392, nTubos: 3 },
    { nombre: 'TGM con perfil', cfg: conFunda, base: deTgm, largo: 3660, nTubos: 3 },
    { nombre: 'rejilla de cinco tubos', cfg: alvarellos, base: deAlvarellos, largo: 5422, nTubos: 5, grosores: [0.8, 1.2] },
  ])('$nombre, $largo mm: los tubos no se montan', ({ cfg, base, largo, nTubos, grosores = [0.8, 1, 1.2] }) => {
    const c = colocarTubos(cfg, { ...base, tolerancia: 5 }, { largo, nTubos, conSaco: false });
    expect(peorHueco(cfg, c.marcas, grosores)).toBeGreaterThanOrEqual(0);
    expect(c.peor!.pareja.separacion).toBeGreaterThanOrEqual(5);
    expect(c.avisos.some(a => a.codigo === 'TUBOS_SIN_HOLGURA')).toBe(false);
  }, 20_000);

  it('AR2606014: guarda el sitio de la ventana y deja más hueco que el reparto exacto', () => {
    const datos = { largo: 3684, nTubos: 4, conSaco: false, minimo: { tramo: 2, largo: 870 } };
    const antes = colocarTubos(alvarellos, deAlvarellos, datos), c = colocarTubos(alvarellos, { ...deAlvarellos, tolerancia: 5 }, datos);
    expect(c.marcas[2] - c.marcas[1]).toBeGreaterThanOrEqual(870);
    expect(peorHueco(alvarellos, c.marcas, [0.8, 1.2])).toBeGreaterThan(peorHueco(alvarellos, antes.marcas, [0.8, 1.2]) + 2);
  }, 20_000);

  it('con tubos a mano que se montarían por unos milímetros, avisa de cuáles y no los mueve', () => {
    const manual = [932.3, 1814.5, 2846.8, 4029], caso = { largo: 4029, nTubos: 4, conSaco: false, manual };
    const c = colocarTubos(alvarellos, { ...deAlvarellos, tolerancia: 5 }, caso);
    expect(c.marcas).toEqual(manual);
    expect(c.avisos.map(a => [a.codigo, a.nivel])).toEqual([['TUBOS_SIN_HOLGURA', 'aviso']]);
    expect(c.avisos[0].texto).toMatch(/^Si los tubos se colocan 5 mm fuera de su sitio, el 1 y el 2 se montan al enrollar/);
    expect(colocarTubos(alvarellos, deAlvarellos, caso).avisos).toEqual([]);
  });

  it.each([undefined, 5])('en un largo donde no caben ni apretados, avisa y no se queda dando vueltas (error de %s mm)', tolerancia => {
    for (const largo of [40, 90]) for (const nTubos of [2, 4, 5]) {
      const c = colocarTubos(alvarellos, { ...deAlvarellos, tolerancia }, { largo, nTubos, conSaco: false });
      expect(c.avisos.some(a => a.nivel === 'error'), `${nTubos} tubos en ${largo} mm`).toBe(true);
    }
  });

  it('si los tubos ya se montan en su sitio, basta con ese aviso', () => {
    const c = colocarTubos(alvarellos, { ...deAlvarellos, tolerancia: 5 }, { largo: 3828, nTubos: 4, conSaco: false, manual: [957.8, 1814.8, 2891.8, 3828] });
    expect(c.avisos.map(a => a.codigo)).toEqual(['TUBOS_SOLAPAN']);
  });
});

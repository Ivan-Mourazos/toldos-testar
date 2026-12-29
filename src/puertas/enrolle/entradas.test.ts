import { describe, expect, it } from 'vitest';
import { colocarTubos } from './colocar.ts';
import { centros, construir, mediaBolsa, radioMedioTubo, revisarCiclo, type ConfigEnrolle } from './geometria.ts';

// La entrada de tubo como se suelda: el tubo entre dos lonas, con lo que queda sin soldar a cada lado del eje.
const cfg: ConfigEnrolle = { diametroEnrolle: 90, diametroTubo: 50, grosor: 0.8, altoPerfil: 0, anchoPerfil: 0, conFunda: true, mediaEntrada: 55 };
const ajustes = { margen: 5, desvio: 250, anguloPerfil: 0, engorde: 0.4, tolerancia: 5 };

describe('entrada de tubo como se suelda', () => {
  it('la tangente más el arco miden justo lo que queda sin soldar', () => {
    for (const libre of [45, 55, 70, 120]) {
      const { lona, avance } = mediaBolsa({ ...cfg, mediaEntrada: libre }), r = radioMedioTubo(cfg);
      expect(lona).toBe(libre);
      expect(Math.sqrt(avance ** 2 - r ** 2) + r * Math.asin(r / avance)).toBeCloseTo(libre, 6);
      expect(avance).toBeGreaterThan(r);
      expect(avance).toBeLessThan(libre);
    }
  });

  it('si no sobra E.T. se queda soldada hasta el tubo: medio arco', () => {
    const r = radioMedioTubo(cfg);
    for (const libre of [0, 10, Math.PI * r / 2]) expect(mediaBolsa({ ...cfg, mediaEntrada: libre })).toMatchObject({ lona: Math.PI * r / 2, avance: r });
  });

  it('el tubo apoya en la vuelta de debajo con una sola lona por medio', () => {
    const [tubo] = construir({ ...cfg, mediaEntrada: 0 }, [600], 1200).tubos;
    const vueltas = construir({ ...cfg, mediaEntrada: 0 }, [600], 1200).marcas[0] / (Math.PI * 91);
    // Radio del tubo de enrolle, las vueltas que lleva, la que lo lleva a él y el radio del tubo.
    expect(Math.abs(Math.hypot(tubo.x, tubo.y) - (45 + 0.8 * vueltas + 0.8 + 25))).toBeLessThan(0.8);
  });

  it('el tubo no atraviesa el de enrolle en ningún momento', () => {
    const m = construir(cfg, [957.8, 1814.8, 2891.8, 3828], 3828);
    let cerca = Infinity;
    for (let s = 0; s <= m.largo; s += 1) for (const c of centros(m, s)) cerca = Math.min(cerca, Math.hypot(c.x, c.y));
    expect(cerca).toBeGreaterThanOrEqual(45 + 25);
  });

  it('se comprueba en nueve supuestos; sin el dato de la soldadura, en los seis de siempre', () => {
    const datos = { largo: 3828, nTubos: 4, conSaco: false, manual: [957.8, 1814.8, 2891.8, 3828] };
    const anterior = { ...cfg }; delete anterior.mediaEntrada;
    expect(colocarTubos(cfg, ajustes, datos).casos.map(c => c.entrada)).toEqual([...Array(3).fill('medida'), ...Array(3).fill('ajustada'), ...Array(3).fill('holgada')]);
    expect(colocarTubos(anterior, ajustes, datos).casos.map(c => c.entrada)).toEqual([...Array(3).fill('ajustada'), ...Array(3).fill('holgada')]);
  });

  it('AR2605784: avisa de que el 2 y el de abajo se montan', () => {
    const c = colocarTubos(cfg, ajustes, { largo: 3828, nTubos: 4, conSaco: false, manual: [957.8, 1814.8, 2891.8, 3828] });
    expect(c.peor!.pareja).toMatchObject({ i: 1, j: 3 });
    expect(c.peor!.pareja.separacion).toBeLessThan(-10);
    expect(c.avisos.length).toBeGreaterThan(0);
  });

  it('AR2605784: con lo que engorda un rollo de verdad se montan el 1, el 2 y el 4, como pasó al instalarla', () => {
    const pares = revisarCiclo(construir({ ...cfg, grosor: 1.5, mediaEntrada: 0 }, [957.8, 1814.8, 2891.8, 3828], 3828));
    expect(pares.filter(p => p.separacion < 0).map(p => `${p.i + 1}-${p.j + 1}`).sort()).toEqual(['1-2', '1-4', '2-4']);
  });

  it.each([[3000, 4], [3367, 4], [3828, 4], [4275, 4], [4900, 5], [5397, 5]])('Alvarellos de %s mm con %s tubos: de 1,2 a 1,8 mm por vuelta no se monta ninguno', (largo, nTubos) => {
    const c = colocarTubos({ ...cfg, grosor: 1.2 }, { margen: 5, desvio: 100, anguloPerfil: 0, engorde: 0.6, tolerancia: 5, tramoMaximo: 1200 }, { largo, nTubos, conSaco: false });
    expect(c.conErrores!.separacion).toBeGreaterThanOrEqual(0);
    for (let g = 1.2; g < 1.81; g += 0.1) for (const entrada of [{}, { mediaEntrada: 0 }, { conFunda: false }]) {
      expect(revisarCiclo(construir({ ...cfg, ...entrada, grosor: g }, c.marcas, largo))[0].separacion).toBeGreaterThanOrEqual(5);
    }
  });

  it('dos tubos que caen encima dan separación negativa, no se apartan solos', () => {
    const vuelta = Math.PI * 92;
    expect(revisarCiclo(construir(cfg, [600, 600 + vuelta * 1.15], 1400))[0].separacion).toBeLessThan(0);
  });
});

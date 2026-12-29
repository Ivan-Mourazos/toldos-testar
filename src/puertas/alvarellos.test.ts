import { describe, expect, it } from 'vitest';
import { geometriaAlzado } from './alzado.ts';
import { pedidoDe } from './__fixtures__/ejemplos.ts';
import { calcularPuerta } from './calcular.ts';
import { fichaPorCodigo, fichaPorId } from './clientes.ts';
import { generarCortePuertas } from './corte.ts';
import { nuevaPuertaDeCliente } from './nuevaPuertaCliente.ts';
import { leerPedidoPuertas } from './pedido.ts';
import { dibujarAlzadoEnrollable } from './planoEnrollable.ts';
import { puertasDesdeRps } from './rps.ts';
import { enrolleTgm, puertaParaAlzadoTgm, tubosPorTramoMaximo } from './tgm.ts';
import type { Puerta } from './tipos.ts';

// Lonas de rejilla de Alvarellos (docs/modelos/puertas-alvarellos.md). La confección sale de sus planos AR2603208 y
// AR2604895; la posición de los tubos la pone el cálculo, no los planos (Iván, 29/12/2026).
type Tgm = NonNullable<Puerta['tgm']>;
function lona(frente: number, alto: number, tgm: Partial<Tgm> = {}, saco?: number): Puerta {
  const p = nuevaPuertaDeCliente('alvarellos', 'enrollable');
  return { ...p, of: '0232756', frente, alto, confirmada: true, ventanasConfirmadas: true,
    enrollable: { ...p.enrollable, sinSaco: !saco, ...(saco ? { saco } : {}) },
    tgm: { ...p.tgm!, altoHueco: alto, nTubos: tubosPorTramoMaximo(p, alto), ...(saco ? { abajo: 'saco' as const } : {}), ...tgm } };
}
const errores = (p: Puerta) => calcularPuerta(p).avisos.filter(a => a.nivel === 'error');
const piezas = (p: Puerta) => calcularPuerta(p).piezas.map(x => [x.nombre, x.ancho, x.alto, x.cantidad, x.material]);
const iguales = (alto: number, n: number) => Array.from({ length: n }, (_, k) => alto * 10 * (k + 1) / n);

describe('ficha de Alvarellos', () => {
  it('empieza con la confección y los tubos de sus lonas de rejilla', () => {
    expect(fichaPorCodigo('048310').id).toBe('alvarellos');
    expect(fichaPorId('alvarellos')!.tipos.map(t => t.id)).toEqual(['enrollable']);
    expect(nuevaPuertaDeCliente('alvarellos', 'enrollable')).toMatchObject({
      material: 'REJILLA ESPECIAL', color: 'VERDE 6026', rollo: 300, enrollable: { sinSaco: true, sinVentanal: true, anchoEt: 17 },
      tgm: { lona: 'rejilla', materialEt: 'LAC650', arriba: 'et', laterales: 'tira', tira: 10, abajo: 'tubo', anadido: 0,
        diametroEnrolle: 90, diametroTubo: 50, anchoEt: 17, ajustes: { altoPerfil: 0, tramoMaximo: 1200 } },
    });
  });

  it('propone los tubos que hacen falta para no pasar de 120 cm entre uno y otro', () => {
    const p = nuevaPuertaDeCliente('alvarellos', 'enrollable');
    expect([335.2, 339.2, 360, 402.9, 460, 532.6, 542.2].map(alto => tubosPorTramoMaximo(p, alto))).toEqual([3, 3, 3, 4, 4, 5, 5]);
    expect(tubosPorTramoMaximo(nuevaPuertaDeCliente('tgm', 'enrollable'), 900)).toBe(3);
  });

  it('guarda y recupera el pedido sin cambios, y rechaza remates que no existen', () => {
    const pedido = pedidoDe('PRUEBA', lona(416.5, 451, { tubosManual: [1127.5, 2255, 3382.5, 4485] }, 150));
    expect(leerPedidoPuertas(JSON.parse(JSON.stringify(pedido)))).toEqual(pedido);
    const [e] = pedido.elementos;
    for (const cambios of [{ arriba: 'otra' }, { laterales: 'otra' }, { tira: 'x' }, { ajustes: { ...e.input.tgm!.ajustes, tramoMaximo: 'x' } }])
      expect(() => leerPedidoPuertas({ ...pedido, elementos: [{ ...e, input: { ...e.input, tgm: { ...e.input.tgm, ...cambios } } }] })).toThrow(/campos inválidos/);
  });
});

describe('despiece de rejilla como el AR2603208 (478,5 × 460)', () => {
  const p = lona(478.5, 460, { tubosManual: iguales(460, 4) });

  it('corta la rejilla entre las dos E.T. sándwich, y las E.T. y las tiras en PVC de 650', () => {
    expect(errores(p).filter(a => a.codigo !== 'TUBOS_SOLAPAN')).toEqual([]);
    // De 15 bajo el borde de arriba a 9,1 sobre el de abajo hay 435,9; el empate añade 2.
    const panos = calcularPuerta(p).piezas.filter(x => x.clase === 'pano');
    expect(panos.reduce((s, x) => s + x.alto, 0)).toBeCloseTo(437.9, 5);
    expect(Math.max(...panos.map(x => x.alto))).toBeLessThanOrEqual(300);
    expect(new Set(panos.map(x => x.material))).toEqual(new Set(['REJILLA ESPECIAL VERDE 6026']));
    const pvc = 'LAC650 VERDE 6026';
    expect(piezas(p).filter(x => x[4] === pvc)).toEqual([
      ['Entrada de tubo 1', 478.5, 17, 1, pvc], ['Entrada de tubo 2', 478.5, 17, 1, pvc], ['Entrada de tubo 3', 478.5, 17, 1, pvc],
      ['E.T. sándwich de arriba', 478.5, 50.5, 1, pvc], ['E.T. sándwich', 478.5, 33.5, 1, pvc], ['Tira lateral', 460, 10, 2, pvc],
    ]);
  });

  it('marca a 5 del corte arriba y abajo, y el borde de arriba de cada E.T.', () => {
    const panos = calcularPuerta(p).piezas.filter(x => x.clase === 'pano');
    // Altura de cada raya de lado a lado, medida desde arriba como en el plano.
    const rayas = panos.flatMap(x => x.marcas.filter(m => m[1] === m[3] && m[2] - m[0] > 400).map(m => 460 - x.origenAlzado![1] - m[1]));
    for (const y of [20, 106.5, 221.5, 336.5, 445.9]) expect(rayas.some(r => Math.abs(r - y) < .001), `falta la raya a ${y}`).toBe(true);
    for (const y of [123.5, 238.5, 353.5]) expect(rayas.some(r => Math.abs(r - y) < .001), `sobra la raya a ${y}`).toBe(false);
  });

  it('el empate de la rejilla nunca cae dentro de una E.T.', () => {
    // El rollo se acaba a 150,9 desde arriba: con un tubo ahí, la unión baja hasta librar la E.T.
    for (const eje of [1440, 1500, 1519, 1580]) {
      const q = lona(478.5, 460, { tubosManual: [700, eje, 3450, 4575] }), r = calcularPuerta(q);
      const [u] = r.uniones, y = 460 - u.altura;
      expect(Math.abs(y - eje / 10), `tubo a ${eje}`).toBeGreaterThanOrEqual(9.5 - .001);
      expect(r.piezas.filter(x => x.clase === 'pano').every(x => x.alto <= 300)).toBe(true);
    }
  });

  it('no pregunta la varilla ni avisa del cierre: sus medidas son de Ø50', () => {
    const codigos = calcularPuerta(p).avisos.map(a => a.codigo);
    expect(codigos).not.toContain('TGM_VARILLA');
    expect(codigos).not.toContain('TGM_CIERRE_TUBO');
    expect(codigos).not.toContain('TGM_MAX_TUBOS');
    expect(calcularPuerta(lona(478.5, 460, { diametroEnrolle: 101 })).avisos).toContainEqual(expect.objectContaining({ codigo: 'TGM_ET_ENROLLE', nivel: 'aviso' }));
  });

  it('el corte sale con las piezas de los dos materiales', () => {
    const { archivo } = generarCortePuertas(pedidoDe('ALVARELLOS-3208', lona(478.5, 460)));
    expect(archivo?.dxf).toContain('REJILLA ESPECIAL');
    for (const rotulo of ['ET SÁNDWICH ARRIBA', 'TIRA']) expect(archivo?.dxf).toContain(rotulo);
    expect(archivo?.dxf).toContain('EOF');
  });
});

it.each([[333, 339.2], [466.3, 335.2]])('un paño de arriba estrecho lleva su código, y REVÉS pasa al grande (AR2606134, %d × %d)', (frente, alto) => {
  const { lienzo } = dibujarAlzadoEnrollable(lona(frente, alto), 'A'), textos = lienzo.textos.map(t => t.valor);
  const rayas = lienzo.lineas.filter(l => l.capa === 'ROTULADOR' && l.y1 === l.y2 && Math.abs(l.x2 - l.x1) > 300);
  for (const t of lienzo.textos.filter(t => t.valor === 'A1' || t.valor.startsWith('EMPATE')))
    expect(rayas.filter(l => Math.abs(l.y1 - t.y) < t.h / 2), t.valor).toEqual([]);
  expect(textos).toEqual(expect.arrayContaining(['A1', 'A2']));
  expect(textos.filter(t => t === 'REVÉS')).toHaveLength(1);
});

describe('faldilla como el AR2604895 (416,5 × 451 + 15)', () => {
  const p = lona(416.5, 451, { tubosManual: iguales(451, 4) }, 150);

  it('cuelga por debajo del alto pedido: no mueve la rejilla ni los tubos', () => {
    const sin = lona(416.5, 451, { tubosManual: iguales(451, 4) });
    const panos = (x: Puerta) => calcularPuerta(x).piezas.filter(y => y.clase === 'pano').map(y => [y.ancho, y.alto]);
    expect(panos(p)).toEqual(panos(sin));
    expect(enrolleTgm(p)!.largo).toBe(enrolleTgm(sin)!.largo);
    expect(enrolleTgm(p)!.altoLona).toBe(466);
    expect(piezas(p)).toContainEqual(['Faldilla', 416.5, 63.5, 1, 'LAC650 VERDE 6026']);
    expect(piezas(p)).toContainEqual(['Tira lateral', 451, 10, 2, 'LAC650 VERDE 6026']);
  });

  it('el plano lleva las capas, las cotas y los textos del de Jaime', () => {
    const { lienzo } = dibujarAlzadoEnrollable(p, 'A');
    const h = (capa: string, y: number) => lienzo.lineas.some(x => x.capa === capa && Math.abs(x.y1 - x.y2) < .001 && Math.abs(x.y1 + y) < .06 && Math.abs(x.x2 - x.x1) > 400);
    for (const y of [20, 104.25, 217, 329.75, 436.9]) expect(h('ROTULADOR', y), `rotulador a ${y}`).toBe(true);
    for (const y of [0, 451, 466]) expect(h('referencias', y), `borde a ${y}`).toBe(true);
    for (const x of [10, 406.5]) expect(lienzo.lineas.some(l => Math.abs(l.x1 - x) < .001 && l.x1 === l.x2 && Math.abs(l.y1 - l.y2) > 450), `tira a ${x}`).toBe(true);
    const textos = lienzo.textos.map(t => t.valor);
    expect(textos).toEqual(expect.arrayContaining([
      'E.T. Ø90 EN PVC TIPO SÁNDWICH CORTADA DE 50,5 CM EN PVC 650 VERDE 6026',
      'E.T. Ø50 EN PVC TIPO SÁNDWICH CORTADA DE 33,5 CM EN PVC 650 VERDE 6026',
      'E.T. Ø50 EN PVC 650 VERDE 6026 POR REVÉS CORTADA DE 17 CM',
      'TIRA AL CORTE (10) EN PVC 650 VERDE 6026', 'FALDILLA TIPO FUELLE CORTADA DE 63,5 CM EN PVC 650 VERDE 6026',
      '- COSER E.T. EN LAS ESQUINAS 15 CM',
    ]));
    expect(textos.some(t => /VARILLA|AL CORTE$|SACO/.test(t))).toBe(false);
  });

  it('el alzado de pantalla enseña las dos E.T. sándwich, las tiras y la faldilla', () => {
    const d = puertaParaAlzadoTgm(p), g = geometriaAlzado(d, calcularPuerta(p));
    const textos = g.formas.flatMap(f => f.tipo === 'texto' ? f.lineas : []);
    expect(textos).toEqual(expect.arrayContaining(['E.T. SÁNDWICH Ø90', 'E.T. SÁNDWICH', 'TIRA (10)']));
    expect(textos.some(t => /VARILLA/.test(t))).toBe(false);
    expect(g.formas).toContainEqual(expect.objectContaining({ tipo: 'rect', clase: 'puerta-entrada-alzado', y: 0, alto: 20 }));
  });
});

describe('reparto de los tubos', () => {
  it.each([[466.3, 335.2], [333, 339.2], [566, 430], [512.7, 532.6], [614.7, 542.2]])('%s × %s: los tubos no se montan aunque el rollo quede flojo', (frente, alto) => {
    const { colocacion } = enrolleTgm(lona(frente, alto))!;
    expect(colocacion.peor!.pareja.separacion).toBeGreaterThanOrEqual(5);
    expect(colocacion.avisos.map(a => a.codigo)).not.toContain('DESVIO_EXCEDIDO');
  });

  it('el añadido para enrollar se suma al alto del pedido (AR2606015: 492,2 + 50)', () => {
    const con = lona(614.7, 492.2, { anadido: 50, nTubos: 5 }), total = lona(614.7, 542.2, { nTubos: 5 });
    expect(piezas(con)).toEqual(piezas(total));
    expect(enrolleTgm(con)!.colocacion!.marcas).toEqual(enrolleTgm(total)!.colocacion!.marcas);
    expect(leerPedidoPuertas(pedidoDe('AR2606015', con)).elementos[0].input.tgm?.anadido).toBe(50);
  });

  it('si con 120 cm no hay sitio, sube el tramo lo justo y los tubos no se montan', () => {
    for (const alto of [335.2, 402.9, 492.2, 532.6, 542.2]) {
      const base = lona(400, alto), p = { ...base, tgm: { ...base.tgm!, nTubos: tubosPorTramoMaximo(base, alto) } };
      const c = enrolleTgm(p)!.colocacion;
      expect(c.peor!.pareja.separacion, `${alto}`).toBeGreaterThanOrEqual(5);
      expect(Math.max(...c.marcas.map((m, i) => m - (c.marcas[i - 1] ?? 0))), `${alto}`).toBeLessThanOrEqual(1392);
    }
  });

  it('con un tramo de más de 120 cm, lo dice con su medida', () => {
    const r = calcularPuerta(lona(478.5, 460, { tubosManual: [1300, 2300, 3450, 4575] }));
    expect(r.avisos.find(a => a.codigo === 'TRAMO_LARGO')?.texto).toMatch(/borde de arriba al tubo 1 mide 1300 mm y el máximo es 1200 mm/);
  });
});

describe('pedidos de Alvarellos desde RPS', () => {
  const linea = (articulo: string, comentario: string, of = '0235085') => ({ articulo, cantidad: 1, descripcion: 'LONA PARA PUERTA ENROLLABLE', comentario, of });
  const rps = (...lineas: ReturnType<typeof linea>[]) => puertasDesdeRps(lineas, { clienteCodigo: '048310' });

  it('AR2606134: lee las medidas aunque no ponga «MEDIDAS» y propone los tubos', () => {
    const { puertas } = rps(
      linea('PUERTAENR', 'REFERENCIA: X POR CONFECCION DE LONA PARA ESTRUCTURA DE 333 X 339,2 CM , CON ENTRADAS DE TUBO, FABRICADA EN REJILLA ESPECIAL VERDE. '),
      linea('MANIPUVARIOS', 'REFERENCIA: X POR SUMINISTRO TUBO DE ENROLLE DE LARGO 100 CM'));
    expect(puertas).toHaveLength(1);
    expect(puertas[0]).toMatchObject({ clientePuertas: 'alvarellos', frente: 333, alto: 339.2, of: '0235085', material: 'REJILLA ESPECIAL', color: 'VERDE 6026',
      tgm: { altoHueco: 339.2, nTubos: 3, arriba: 'et' }, confirmada: false });
  });

  it('lee también LONAEC y LCERRTEXTIL, con «MEDIAS» y la rejilla de primera', () => {
    const { puertas } = rps(linea('LONAEC', 'POR CONFECCION DE LONA PARA ESTRUCTURA DE MEDIAS 614,7 X 492,2 CM, CON ENTRADAS DE TUBO, FABRICADA EN REJILLA PRIMERA  VERDE.INCLUYE ROTULACION.'));
    expect(puertas[0]).toMatchObject({ articuloOrigen: '', frente: 614.7, alto: 492.2, material: 'REJILLA 1ª', tgm: { nTubos: 5 } });
  });

  it('avisa de que RPS no dice si el alto es el total ni cuántos tubos lleva', () => {
    const { avisos } = rps(linea('LONAEC', 'LONA PARA ESTRUCTURA DE MEDIAS 614,7 X 492,2 CM, CON ENTRADAS DE TUBO, FABRICADA EN REJILLA PRIMERA VERDE.', '0234841'));
    expect(avisos.join(' ')).toMatch(/0234841.*492,2 es el alto total o el del hueco, y cuántos tubos/);
  });

  it('una lona de casi 23 m no es una puerta de Ø90: avisa y no la inventa', () => {
    const { puertas, avisos } = rps(linea('LCERRTEXTIL', 'POR CONFECCION DE LONA PARA ESTRUCTURA DE 22806 X 402,9 CM , CON ENTRADAS DE TUBO, FABRICADA EN REJILLA ESPECIAL VERDE. ', '0235094'));
    expect(puertas).toEqual([]);
    expect(avisos.join(' ')).toMatch(/0235094.*22806/);
  });

  it('las de PVC con ventana o fuelle todavía no: avisa y no inventa una puerta', () => {
    const { puertas, avisos } = rps(linea('LONAEC', 'POR CONFECCION DE LONA PARA ESTRUCTURA DE MEDIAS 360,8 X 370,9 CM, CON ENTRADAS DE TUBO, VENTANA EN PVC TRANSPARENTE Y FUELLE INFERIOR, FABRICADA EN LONA POLIESTER RECUBIERTA DE PVC 900', '0234844'));
    expect(puertas).toEqual([]);
    expect(avisos.join(' ')).toMatch(/0234844.*PVC/);
  });
});

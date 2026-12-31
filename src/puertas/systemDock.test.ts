import { describe, expect, it } from 'vitest';
import { nuevaPuerta } from './calcular.ts';
import { generarCortePuertas } from './corte.ts';
import { textoMlPuerta } from './metrosPorOf.ts';
import { lineasLonaPuertas, lonasPorElegirPuertas } from '../stockLona.js';
import { puertasDesdeRps } from './rps.ts';
import { calcularSystemDock, tandasSystemDock } from './systemDock.ts';
import type { PedidoPuertas, Puerta } from './tipos.ts';

// Pedidos de SYSTEM DOCK del estudio (docs/modelos/system-dock.md) y reglas de Iván (23/10/2026).
const lona = (largo: number, ancho: number, cantidad: number, of: string): Puerta => ({
  ...nuevaPuerta('SYSTEMDOCK'), frente: largo, alto: ancho, cantidad, of, material: 'PVC G650', color: 'NEGRO', rollo: 250, confirmada: true,
});
const pedido = (orderCode: string, ...lonas: Puerta[]): PedidoPuertas => ({ schemaVersion: 1, kind: 'puertas', orderCode,
  elementos: lonas.map((input, i) => ({ id: `lona-${i + 1}`, input })) });

describe('SYSTEM DOCK · lona perimetral', () => {
  it('una pieza por lona: largo + 1 y ancho + 6,6, también en 85, sin avisos que bloqueen', () => {
    const r = calcularSystemDock(lona(1040, 55, 3, '0232270'));
    expect(r.avisos.filter(a => a.nivel === 'error')).toEqual([]);
    expect(r.piezas.map(p => [p.ancho, p.alto, p.cantidad, p.material, p.of])).toEqual([[1041, 61.6, 3, 'PVC G650 NEGRO', '0232270']]);
    expect(calcularSystemDock(lona(1060, 85, 1, '0229533')).piezas.map(p => [p.ancho, p.alto])).toEqual([[1061, 91.6]]);
  });

  it('admite los lotes grandes de 100 lonas iguales (AR.26.00937), hasta 500', () => {
    expect(calcularSystemDock(lona(1040, 55, 100, '0225903')).avisos.some(a => a.codigo === 'CANTIDAD')).toBe(false);
    expect(calcularSystemDock(lona(1040, 55, 501, '0225903')).avisos.some(a => a.codigo === 'CANTIDAD')).toBe(true);
  });

  it('AR.26.04615: una tanda de cuatro (la 1270 y las tres 1040) de 1271 × 246,4, como el planteamiento a mano', () => {
    const { cortes, archivo } = generarCortePuertas(pedido('AR2604615', lona(1040, 55, 3, '0232270'), lona(1270, 55, 1, '0232269')));
    expect(cortes).toHaveLength(1);
    const [c] = cortes;
    expect([c.material, c.anchoRollo, c.largo]).toEqual(['PVC G650 NEGRO', 2500, 12710]);
    expect(Math.max(...c.colocadas.map(k => k.y + k.pieza.alto * 10))).toBeCloseTo(2464, 6);
    // Sin rotulador ni REVÉS: la medida y la OF de cada lona.
    const textos = c.entidades.textos.map(t => t.valor);
    expect(textos.filter(v => v === '1040 CM X 55 CM')).toHaveLength(3);
    expect(textos.filter(v => v === '0232270')).toHaveLength(3);
    expect(textos).toContain('1270 CM X 55 CM');
    expect(textos.some(v => /REVÉS|DERECHO/.test(v))).toBe(false);
    expect(c.entidades.lineas.every(l => l.capa === 'DISCO1')).toBe(true);
    // Los orillos no se cortan: ninguna raya horizontal sobre y = 0 ni sobre el ancho del rollo.
    expect(c.entidades.lineas.some(l => l.y1 === l.y2 && (l.y1 === 0 || l.y1 === 2500))).toBe(false);
    expect(archivo?.dxf).toContain('DISCO1');
  });

  it('AR.26.00937: cien lonas iguales en una tanda de cuatro dibujada una vez con «×25»', () => {
    const tandas = tandasSystemDock(calcularSystemDock(lona(1040, 55, 100, '0225903')).piezas.map(pieza => ({ pieza, medida: '1040 CM X 55 CM' })), 250);
    expect(tandas.map(t => [t.lonas.length, t.largo, t.veces])).toEqual([[4, 1041, 25]]);
    const [c] = generarCortePuertas(pedido('AR2600937', lona(1040, 55, 100, '0225903'))).cortes;
    expect(c.largo).toBe(10410);
    expect(c.colocadas).toHaveLength(4);
    const textos = c.entidades.textos.map(t => t.valor);
    expect(textos).toContain('TANDA ×25 · CORTAR 25 VECES');
    expect(textos).toContain('PVC G650 NEGRO · CORTE · 260,25 M EN TOTAL');
  });

  it('41 lonas iguales: una tanda de 4 «×10» y una suelta, con las unidades totales arriba (Iván, 23/10/2026)', () => {
    const [c] = generarCortePuertas(pedido('AR2600041', lona(1040, 55, 41, '0230041'))).cortes;
    const tandas = tandasSystemDock(calcularSystemDock(lona(1040, 55, 41, '0230041')).piezas.map(pieza => ({ pieza, medida: '' })), 250);
    expect(tandas.map(t => [t.lonas.length, t.veces])).toEqual([[4, 10], [1, 1]]);
    expect(c.colocadas).toHaveLength(5);
    expect(c.largo).toBe(20820);
    const textos = c.entidades.textos.map(t => t.valor);
    expect(textos).toContain('UNIDADES TOTALES: 41');
    expect(textos).toContain('TANDA ×10 · CORTAR 10 VECES');
  });

  it('los ML de la lona cuentan todas las tandas, no solo la dibujada: stock, reserva y cajetín (AR2606019, 16/12/2026)', () => {
    const p = pedido('AR2606019', lona(1040, 55, 100, '0234839'));
    const r = generarCortePuertas(p, { incluirMetrosLona: true });
    expect(r.cortes[0].largo).toBe(10410);
    expect(r.metrosLona).toEqual([expect.objectContaining({ material: 'PVC G650 NEGRO', of: '0234839', cm: 26025 })]);
    expect(textoMlPuerta(r.cortes, p.elementos[0])).toBe('260,25 ML');
    const ml = [...lineasLonaPuertas(r), ...lonasPorElegirPuertas(r)].reduce((s, l) => s + l.ml, 0);
    expect(ml).toBeCloseTo(260.25, 6);
    // 41 lonas: 10 tandas de cuatro y una suelta, 11 × 10,41.
    const p41 = pedido('AR2600041', lona(1040, 55, 41, '0230041'));
    expect(textoMlPuerta(generarCortePuertas(p41).cortes, p41.elementos[0])).toBe('114,51 ML');
  });

  it('con lonas de 85 caben dos por tanda en el rollo de 250 (AR.26.02949)', () => {
    const tandas = tandasSystemDock([
      ...calcularSystemDock(lona(1060, 85, 1, '0229533')).piezas, ...calcularSystemDock(lona(1040, 85, 2, '0229532')).piezas,
    ].map(pieza => ({ pieza, medida: '' })), 250);
    expect(tandas.map(t => [t.lonas.map(l => l.pieza.ancho), t.veces])).toEqual([[[1061, 1041], 1], [[1041], 1]]);
  });

  it('desde RPS: «LONA PERIMETRAL 10400X550 (ESTANDAR)» en mm, la OF y la cantidad, con PVC G650 negro de 250', () => {
    const { puertas } = puertasDesdeRps([
      { articulo: 'A110210400550-4', cantidad: 100, descripcion: 'LONA PERIMETRAL 10400X550 (ESTANDAR)', comentario: 'SU PEDIDO Nº NN26000095', of: '0225903' },
      { articulo: 'A110210400550', cantidad: 65, descripcion: 'LONA PERIMETRAL', comentario: 'PVC POLIESTER LAC 640 G/M2, 1040 X 55 CM, VARILLA EN EXTREMOS', of: '0217372' },
      { articulo: 'PORTES', cantidad: 1, descripcion: 'PORTES', comentario: '', of: '' },
    ], { clienteCodigo: '032286' });
    expect(puertas.map(p => [p.modelo, p.frente, p.alto, p.cantidad, p.of, p.material, p.color, p.rollo]))
      .toEqual([['SYSTEMDOCK', 1040, 55, 100, '0225903', 'PVC G650', 'NEGRO', 250], ['SYSTEMDOCK', 1040, 55, 65, '0217372', 'PVC G650', 'NEGRO', 250]]);
    // De otro cliente no se toma como SYSTEM DOCK.
    expect(puertasDesdeRps([{ articulo: 'X', cantidad: 1, descripcion: 'LONA PERIMETRAL 10400X550', comentario: '', of: '1' }], { clienteCodigo: '001336' }).puertas).toEqual([]);
  });
});

// Pedido de 03/12/2026 con macarrón de 8 en vez de varilla de 4,5. Comprobado en fábrica (Iván, 03/12/2026): con
// el macarrón de 8 llega con 3,5 por lado (+7 al ancho); la de 4,5 se queda en 3,3.
describe('SYSTEM DOCK · macarrón de 8', () => {
  const macarron = (largo: number, ancho: number, cantidad: number, of: string): Puerta => ({ ...lona(largo, ancho, cantidad, of), varillaDock: 'macarron8' });

  it('ancho + 7 (3,5 por lado, comprobado en fábrica); el largo sigue + 1', () => {
    expect(calcularSystemDock(macarron(1040, 55, 2, '0240001')).piezas.map(p => [p.ancho, p.alto])).toEqual([[1041, 62]]);
    // Sin el campo, como siempre: varilla negra de 4,5.
    expect(calcularSystemDock(lona(1040, 55, 1, '0240001')).piezas.map(p => p.alto)).toEqual([61.6]);
  });

  it('el corte usa el ancho del macarrón: cuatro de 62 por tanda (248) en el rollo de 250, cada una con su ancho', () => {
    const [c] = generarCortePuertas(pedido('AR2600008', macarron(1040, 55, 3, '0240001'), lona(1040, 55, 1, '0240002'))).cortes;
    const altos = c.colocadas.map(k => [k.pieza.of, k.pieza.alto]);
    expect(altos.filter(([of]) => of === '0240001').map(([, a]) => a)).toEqual([62, 62, 62]);
    expect(altos.filter(([of]) => of === '0240002').map(([, a]) => a)).toEqual([61.6]);
    const tandas = tandasSystemDock(calcularSystemDock(macarron(1040, 55, 9, '0240001')).piezas.map(pieza => ({ pieza, medida: '' })), 250);
    expect(tandas.map(t => [t.lonas.length, t.veces])).toEqual([[4, 2], [1, 1]]);
  });

  it('el plano rotula «MACARRÓN DE 8 MM» en vez de la varilla de 4,5', async () => {
    const { escribirPlanoSystemDock } = await import('./planoSystemDock.ts');
    const p = pedido('AR2600008', macarron(1040, 55, 1, '0240001'));
    const dxf = escribirPlanoSystemDock(p, generarCortePuertas(p).cortes, { cliente: 'SYSTEM DOCK', tecnico: 'IVÁN', revisor: '', fecha: '2026-12-03' });
    expect(dxf).toMatch(/MACARR(Ó|\\U\+00D3)N DE 8 MM/);
    expect(dxf).not.toContain('VARILLA NEGRA 4,5');
  });

  it('desde RPS: si la línea habla de macarrón de 8, la lona sale con macarrón', () => {
    const { puertas } = puertasDesdeRps([
      { articulo: 'A110210400550', cantidad: 2, descripcion: 'LONA PERIMETRAL 10400X550', comentario: 'CON MACARRON DE 8MM', of: '0240001' },
      { articulo: 'A110210400550', cantidad: 1, descripcion: 'LONA PERIMETRAL 10400X550', comentario: 'VARILLA DE 8 MM', of: '0240002' },
      { articulo: 'A110210400550', cantidad: 1, descripcion: 'LONA PERIMETRAL 10400X550 (ESTANDAR)', comentario: '', of: '0240003' },
    ], { clienteCodigo: '032286' });
    expect(puertas.map(p => p.varillaDock ?? 'negra45')).toEqual(['macarron8', 'macarron8', 'negra45']);
  });
});

describe('SYSTEM DOCK · cabecera del corte en plano y máquina', () => {
  type TextoAuditado = { ventana: number | null; capa: string; texto: string; alturaMm: number; caja: { x0: number; y0: number; x1: number; y1: number } };
  type HojaAuditada = { nombre: string; solapes: unknown[]; cruces: unknown[]; recortes: unknown[]; encimaCajetin: unknown[]; textos: TextoAuditado[] };
  type BotExtraido = {
    lineas: Array<{ capa: string; x1: number; y1: number; x2: number; y2: number }>;
    textos: Array<{ capa: string; x: number; y: number; h: number; valor: string; giro?: number; centrado?: boolean; literal?: boolean }>;
    arcos: Array<{ capa: string; x: number; y: number; r: number; desde: number; hasta: number }>;
    circulos: Array<{ capa: string; x: number; y: number; r: number }>;
  };
  const cabecera = { cliente: 'SYSTEM DOCK, S.L', tecnico: 'IVÁN', revisor: '', fecha: '2026-12-15' };
  const esCabecera = (t: string) => /^(UNIDADES TOTALES:|PVC |TANDA )/.test(t);

  async function revisarPedido(orderCode: string, ...lonas: Puerta[]) {
    const { escribirPlanoSystemDock } = await import('./planoSystemDock.ts');
    const { auditarDxf } = await import('../domain/corteLona/auditoriaPlano.js');
    const { corteDelPlano, entidadesCorte } = await import('../flujoDwg/corteDwg.js');
    const { escribirDxf2004 } = await import('../domain/corteLona/dxfCorte.js');
    const { cortesDelDxf } = await import('../cadPaginas/cortesDxf.ts');
    const { dxfACmt } = await import('../cmt/index.ts');
    const { UNIDADES } = await import('../cmt/geometria.ts');
    const p = pedido(orderCode, ...lonas);
    const { cortes } = generarCortePuertas(p);
    const dxfPlano = escribirPlanoSystemDock(p, cortes, cabecera);
    const aud = auditarDxf(dxfPlano, { capasTextosExcluidas: ['ROTULADOR'] } as never) as { hojas: HojaAuditada[] };
    const corte = corteDelPlano(dxfPlano);
    const bot = entidadesCorte(corte.entidades) as BotExtraido;
    const dxfMaquina = escribirDxf2004(bot);
    const cmt = dxfACmt(dxfMaquina, { sinLeyenda: true });
    const minXDisco = Math.min(...cmt.objetos.filter(o => o.layer === 'DISCO1').flatMap(o => o.paths.flatMap(ps => ps.map(q => q.x / UNIDADES))));
    const vistaWeb = cortesDelDxf(dxfPlano);
    return { cortes, dxfPlano, aud, corte, bot, dxfMaquina, cmt, minXDisco, vistaWeb };
  }

  it('AR2606019 (100 lonas, 1 tanda ×25): cabeceras ≥ 4,5 mm en A4, en orden, alineadas a x=0 y DISCO1 en X=300 mm en CMT', async () => {
    const { aud, corte, bot, cmt, minXDisco, vistaWeb } = await revisarPedido('AR2606019', lona(1040, 55, 100, '0234839'));
    expect(corte.error).toBeNull();
    expect(cmt.dudas).toEqual([]);
    const hoja = aud.hojas[0];
    expect(hoja.solapes).toEqual([]);
    expect(hoja.cruces).toEqual([]);
    expect(hoja.recortes).toEqual([]);

    const enCorte = hoja.textos.filter(t => t.ventana === 3 && t.capa === 'texto');
    const unidades = enCorte.find(t => t.texto === 'UNIDADES TOTALES: 100')!;
    const material = enCorte.find(t => t.texto === 'PVC G650 NEGRO · CORTE · 260,25 M EN TOTAL')!;
    const tanda = enCorte.find(t => t.texto === 'TANDA ×25 · CORTAR 25 VECES')!;
    expect([unidades, material, tanda].every(Boolean)).toBe(true);
    for (const t of [unidades, material, tanda]) expect(t.alturaMm).toBeGreaterThanOrEqual(4.5);
    // Orden de arriba abajo: UNIDADES > material > TANDA, sin apelotonarse.
    expect(unidades.caja.y0).toBeGreaterThan(material.caja.y1 + 1);
    expect(material.caja.y0).toBeGreaterThan(tanda.caja.y1 + 1);
    // Alineación izquierda idéntica en x=0 y sin salirse a la izquierda de DISCO1.
    expect(Math.abs(unidades.caja.x0 - material.caja.x0)).toBeLessThan(0.5);
    expect(Math.abs(material.caja.x0 - tanda.caja.x0)).toBeLessThan(0.5);
    const minXDiscoBot = Math.min(...bot.lineas.filter(l => l.capa === 'DISCO1').flatMap(l => [l.x1, l.x2]));
    for (const t of bot.textos.filter(x => esCabecera(x.valor))) {
      expect(t.centrado).toBe(false);
      expect(t.x).toBeGreaterThanOrEqual(minXDiscoBot - 0.1);
    }
    // En CMT sin leyenda, DISCO1 arranca en X = 300 mm sin desplazamiento por los textos.
    expect(minXDisco).toBeCloseTo(300, 0);
    // La vista previa web (cortesDelDxf) conserva las tres cabeceras dentro del recuadro CORTE.
    const textosVista = vistaWeb[0].vista.filter(e => e.tipo === 'texto').map(e => e.pares.find(p => p[0] === 1)?.[1]);
    expect(textosVista).toEqual(expect.arrayContaining([
      'UNIDADES TOTALES: 100',
      'PVC G650 NEGRO · CORTE · 260,25 M EN TOTAL',
      'TANDA ×25 · CORTAR 25 VECES',
    ]));
  });

  it('41 lonas (2 tandas: 4×10 y 1×1): cabeceras ≥ 4,5 mm, TANDA sobre su tanda, sin solapes y DISCO1 en X=300 mm', async () => {
    const { aud, bot, minXDisco } = await revisarPedido('AR2600041', lona(1040, 55, 41, '0230041'));
    const hoja = aud.hojas[0];
    expect(hoja.solapes).toEqual([]);
    expect(hoja.cruces).toEqual([]);
    expect(hoja.recortes).toEqual([]);
    const cabeceras = hoja.textos.filter(t => t.ventana === 3 && t.capa === 'texto' && esCabecera(t.texto));
    expect(cabeceras).toHaveLength(3);
    for (const t of cabeceras) expect(t.alturaMm).toBeGreaterThanOrEqual(4.5);
    const minXDiscoBot = Math.min(...bot.lineas.filter(l => l.capa === 'DISCO1').flatMap(l => [l.x1, l.x2]));
    const tanda = bot.textos.find(t => t.valor === 'TANDA ×10 · CORTAR 10 VECES')!;
    expect(tanda.x).toBeCloseTo(minXDiscoBot, 0);
    expect(minXDisco).toBeCloseTo(300, 0);
  });

  it('1 de 1270 y 3 de 1040 (AR.26.04615) y dos tandas repetidas distintas: cabeceras ≥ 4,5 mm, TANDA sobre cada tanda y DISCO1 en X=300 mm', async () => {
    const r4615 = await revisarPedido('AR2604615', lona(1040, 55, 3, '0232270'), lona(1270, 55, 1, '0232269'));
    for (const hoja of r4615.aud.hojas) {
      expect(hoja.solapes).toEqual([]);
      expect(hoja.cruces).toEqual([]);
      expect(hoja.recortes).toEqual([]);
      const cab = hoja.textos.filter(t => t.ventana != null && t.caja.y1 < 120 && t.capa === 'texto' && esCabecera(t.texto));
      expect(cab).toHaveLength(2);
      for (const t of cab) expect(t.alturaMm).toBeGreaterThanOrEqual(4.5);
    }
    expect(r4615.minXDisco).toBeCloseTo(300, 0);

    // Dos tandas repetidas distintas: 8 de 1270 (2 tandas de 4) y 8 de 1040 (2 tandas de 4).
    const rDos = await revisarPedido('AR2600016', lona(1270, 55, 8, '0232269'), lona(1040, 55, 8, '0232270'));
    for (const hoja of rDos.aud.hojas) {
      expect(hoja.solapes).toEqual([]);
      expect(hoja.cruces).toEqual([]);
      expect(hoja.recortes).toEqual([]);
      const cab = hoja.textos.filter(t => t.ventana != null && t.caja.y1 < 120 && t.capa === 'texto' && esCabecera(t.texto));
      expect(cab).toHaveLength(4);
      for (const t of cab) expect(t.alturaMm).toBeGreaterThanOrEqual(4.5);
    }
    const minXDiscoBot = Math.min(...rDos.bot.lineas.filter(l => l.capa === 'DISCO1').flatMap(l => [l.x1, l.x2]));
    const tandas = rDos.bot.textos.filter(t => t.valor.startsWith('TANDA ')).sort((a, b) => a.x - b.x);
    expect(tandas).toHaveLength(2);
    expect(tandas[0].x).toBeCloseTo(minXDiscoBot, 0);
    expect(tandas[1].x).toBeCloseTo(minXDiscoBot + 12710, 0);
    expect(rDos.minXDisco).toBeCloseTo(300, 0);
  });

  it('1 sola lona (1040×55): cabeceras ≥ 4,5 mm, pegadas encima de lo ocupado (61,6 cm, no 250 cm) y DISCO1 en X=300 mm', async () => {
    const { cortes, aud, bot, minXDisco } = await revisarPedido('AR2600001', lona(1040, 55, 1, '0230001'));
    const hoja = aud.hojas[0];
    expect(hoja.solapes).toEqual([]);
    expect(hoja.cruces).toEqual([]);
    expect(hoja.recortes).toEqual([]);
    const cabeceras = hoja.textos.filter(t => t.ventana === 3 && t.capa === 'texto' && esCabecera(t.texto));
    expect(cabeceras).toHaveLength(2);
    for (const t of cabeceras) expect(t.alturaMm).toBeGreaterThanOrEqual(4.5);
    // En el modelo del corte, la cabecera de material va pegada encima de la tira (616 mm), no en rollo=2500 mm.
    const matModelo = cortes[0].entidades.textos.find(t => t.valor.startsWith('PVC '))!;
    expect(matModelo.y).toBeLessThan(1200);
    // También en el DXF extraído del plano, el material va cerca de la tira (616 mm), no a 2500 mm.
    const matBot = bot.textos.find(t => t.valor.startsWith('PVC '))!;
    expect(matBot.y).toBeLessThan(1200);
    expect(minXDisco).toBeCloseTo(300, 0);
  });

  it('cotas de alzado y corte ≥ 4 mm impresas, AL CORTE simétricos sin raya de enlace y cero solapes/cruces en todos los casos', async () => {
    const { leerPlanoTexto } = await import('../flujoDwg/planoDxf.js');
    const casos: Array<[string, Puerta[]]> = [
      ['AR2606019', [lona(1040, 55, 100, '0234839')]],
      ['AR2600041', [lona(1040, 55, 41, '0230041')]],
      ['AR2604615', [lona(1040, 55, 3, '0232270'), lona(1270, 55, 1, '0232269')]],
      ['AR2600016', [lona(1270, 55, 8, '0232269'), lona(1040, 55, 8, '0232270')]],
      ['AR2600001', [lona(1040, 55, 1, '0230001')]],
    ];
    for (const [codigo, lonas] of casos) {
      const { aud, dxfPlano } = await revisarPedido(codigo, ...lonas);
      const modelo = leerPlanoTexto(dxfPlano).modelo as Array<{ tipo: string; capa: string; deCota?: boolean }>;
      // Sin rayas sueltas de enlace en capa cotas (como la que salía al expulsar AL CORTE derecho).
      expect(modelo.filter(p => p.tipo === 'raya' && p.capa === 'cotas' && !p.deCota), codigo).toEqual([]);
      for (const hoja of aud.hojas) {
        expect(hoja.solapes, `${codigo} ${hoja.nombre}`).toEqual([]);
        expect(hoja.cruces, `${codigo} ${hoja.nombre}`).toEqual([]);
        expect(hoja.recortes, `${codigo} ${hoja.nombre}`).toEqual([]);
        expect(hoja.encimaCajetin, `${codigo} ${hoja.nombre}`).toEqual([]);
        const cotas = hoja.textos.filter(t => t.ventana != null && t.capa === 'cotas');
        expect(cotas.length, `${codigo} ${hoja.nombre}`).toBeGreaterThanOrEqual(4);
        for (const c of cotas) expect(c.alturaMm, `${codigo} ${hoja.nombre} cota ${c.texto}`).toBeGreaterThanOrEqual(4);
        const alCorte = hoja.textos.filter(t => t.ventana != null && t.texto === 'AL CORTE').sort((a, b) => a.caja.x0 - b.caja.x0);
        expect(alCorte, `${codigo} ${hoja.nombre}`).toHaveLength(2);
        expect(alCorte[0].alturaMm, `${codigo} AL CORTE izq`).toBeGreaterThanOrEqual(2);
        expect(Math.abs(alCorte[0].alturaMm - alCorte[1].alturaMm), `${codigo} altura AL CORTE`).toBeLessThan(0.05);
        expect(Math.abs(alCorte[0].caja.y0 - alCorte[1].caja.y0), `${codigo} y0 AL CORTE`).toBeLessThan(0.5);
        expect(Math.abs(alCorte[0].caja.y1 - alCorte[1].caja.y1), `${codigo} y1 AL CORTE`).toBeLessThan(0.5);
      }
    }
  });
});

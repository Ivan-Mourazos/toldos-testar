import { describe, expect, it } from 'vitest';
import { CAPAS_DXF_CORTE } from '../../domain/corteLona/dxfCorte.js';
import { numero, registrosDxf, valor, variable } from '../../domain/corteLona/dxfTestHelpers.js';
import AR2604390 from './__fixtures__/AR2604390.json' with { type: 'json' };
import AR2604412 from './__fixtures__/AR2604412.json' with { type: 'json' };
import AR2604800 from './__fixtures__/AR2604800.json' with { type: 'json' };
import AR2604802 from './__fixtures__/AR2604802.json' with { type: 'json' };
import AR2604990 from './__fixtures__/AR2604990.json' with { type: 'json' };
import AR2605078 from './__fixtures__/AR2605078.json' with { type: 'json' };
import AR2605129 from './__fixtures__/AR2605129.json' with { type: 'json' };
import AR2605158 from './__fixtures__/AR2605158.json' with { type: 'json' };
import AR2605071 from './__fixtures__/AR2605071.json' with { type: 'json' };
import AR2605079 from './__fixtures__/AR2605079.json' with { type: 'json' };
import AR2605088 from './__fixtures__/AR2605088.json' with { type: 'json' };
import AR2605132 from './__fixtures__/AR2605132.json' with { type: 'json' };
// Reconstruido de su hoja (CANO MUÑOZ, 21/10/2026) con las calculadoras de la web: baquetón 186 × 121 y lona alta
// TIPO 03 de 253 × 152 × 75; da los mismos paños que la hoja (155 × 79,5, 256 × 278 y 213 × 148).
import AR2605809 from './__fixtures__/AR2605809.json' with { type: 'json' };
import AR2605192 from './__fixtures__/AR2605192.json' with { type: 'json' };
import { generarCorteRemolques, resumirMaterial } from './index.js';
import { calcLona } from '../calc/lona.ts';
import { DEFAULT_PARAMS } from '../calc/params.ts';
import { emptyLona } from '../entradas-vacias.ts';
import { piezasLona, contornoConEmpate, contornoConTiraEntera, rebajePuentes, soportada } from './lonaAlta.js';
import { piezaBaqueton } from './baqueton.js';
import { escaleraCabeza } from './plano.js';

// Pedidos reales de la web de remolques, con los metros de rollo que dieron por buenos en Oficina Técnica
// (iguales o mejores que el corte a mano).
const rotulador = (c) => c.entidades.textos.filter((t) => t.capa === 'ROTULADOR');

describe('resumirMaterial', () => {
  it('deja LONA PVC, el gramaje del paréntesis y el color con su RAL', () => {
    expect(resumirMaterial('LONA NS86 2L 630 g/m² :GRIS CLARO 7038 :250 AN (580)')).toBe('LONA PVC 580 GRIS CLARO 7038');
    expect(resumirMaterial('LONA ALPHA 1L 580 g/m² :VERDE RAL 6024')).toBe('LONA PVC 580 VERDE 6024');
  });
});

describe('generarCorteRemolques', () => {
  it('si la tira entera entra en el corte sin alargarlo, no se empata ni hay opciones (Iván, 23/10/2026, AR2605192)', () => {
    const { cortes } = generarCorteRemolques(AR2605192);
    expect(cortes).toHaveLength(1);
    const [c] = cortes;
    expect(c.opcion).toBeUndefined();
    // El corte a mano de Iván: 570,5, con la tira B4 entera encima de las demás piezas. Son 570,26 desde que el pico
    // redondeado toca la pieza de al lado (29/12/2026).
    expect(c.largo).toBeCloseTo(5702.6, 6);
    expect(c.apartes).toEqual([]);
    const textos = c.entidades.textos.map((t) => t.valor);
    expect(textos.some((v) => /B4-[12]|CORTAR DE RESTOS|OPCIÓN/.test(v))).toBe(false);
    expect(textos).toContain('B4');
  });

  it('corta dos lonas altas de la misma lona juntas, con letras por remolque (AR2605132)', () => {
    const { cortes, aMano } = generarCorteRemolques(AR2605132);
    expect(aMano).toEqual([]);
    // El contorno de A no cabe en el rollo. Antes salían dos opciones (tira empatada en dos o entera); con el Tetris
    // (Iván, 23/10/2026) la tira entera cabe sin alargar el corte, así que va entera y sin opciones (regla de AR2605192).
    expect(cortes.map((x) => x.opcion)).toEqual([undefined]);
    const [c] = cortes;
    expect(c.nombre).toBe('AR2605132');
    expect(c.largo).toBeLessThanOrEqual(8031);
    // Sin empate y sin la tira aparte; la tapa pequeña que no cabe sin alargar va de restos, como en AR2605023, pero
    // dibujada aparte para cortarla, no solo con sus medidas (Iván, 29/10/2026).
    expect(c.entidades.textos.some((t) => /[AB]4-[12]|TIRA ENTERA/.test(t.valor))).toBe(false);
    for (const a of c.apartes) {
      expect(a.nombre).toMatch(/^TAPA DE VENTANA /);
      expect(c.entidades.lineas.filter((l) => l.capa === 'DISCO1' && Math.min(l.x1, l.x2) >= a.x - 0.01)).toHaveLength(4);
      // La de abajo, separada medio centímetro de los lados (Iván, 17/12/2026).
      expect(c.entidades.lineas.filter((l) => l.capa === 'DISCO1' && l.y1 === 0 && l.y2 === 0 && Math.min(l.x1, l.x2) >= a.x - 0.01)
        .map((l) => [Math.min(l.x1, l.x2), Math.max(l.x1, l.x2)])).toEqual([[a.x + 5, a.x + a.w - 5]]);
    }
    // Piezas A1…A3 y B1…B3 en la esquina, y la tapa de la ventana de cada una (A4, B4, la pieza siguiente) si cabe,
    // con «VENTANA» (o «VENT» si no cabe) debajo de su nombre.
    const esquinas = rotulador(c).filter((t) => !t.literal).map((t) => t.valor);
    for (const pieza of ['A1', 'A2', 'A3', 'B1', 'B2', 'B3']) expect(esquinas).toContain(pieza);
    expect(esquinas.some((v) => /[AB]6/.test(v))).toBe(false);
    const centro = c.entidades.textos.filter((t) => t.capa === 'texto').map((t) => t.valor);
    expect(centro.some((v) => v === 'VENTANA' || v === 'VENT') || c.entidades.textos.some((t) => /TAPA DE VENTANA .* [(][AB]4[)]/.test(t.valor))).toBe(true);
    // El rotulador, siempre de 1 cm.
    expect(new Set(rotulador(c).map((t) => t.h))).toEqual(new Set([10]));
    // Material resumido y «DERECHO» una sola vez, encima del corte.
    const textos = c.entidades.textos.map((t) => t.valor);
    expect(textos).toContain('LONA PVC 580 GRIS CLARO 7038');
    expect(textos.filter((v) => v === 'DERECHO')).toHaveLength(1);
  });

  it('el contorno que no cabe en el rollo se empata arriba, en la parte de atrás (AR2605079)', () => {
    const [c] = generarCorteRemolques(AR2605079).cortes;
    expect(c.largo).toBeLessThanOrEqual(4623);
    expect(c.avisos.some((a) => /empate de 2 cm/.test(a))).toBe(true);
    // La pieza grande va tal cual (2500 de alto): sus dos números de unión, en el borde de arriba, dentro
    // de los 2 cm de empate.
    const uniones = rotulador(c).filter((t) => t.literal && t.giro === 0 && ['1', '2'].includes(t.valor));
    expect(uniones.filter((t) => t.y === 2490).map((t) => t.valor).sort()).toEqual(['1', '2']);
    // Las medias tiras: el mismo número de la grande y el 3 entre ellas.
    expect(rotulador(c).filter((t) => t.valor === '3')).toHaveLength(2);
  });

  it('el contorno en trapecio que no cabe en el rollo también se empata, no va a mano (AR2605695, 23/11/2026)', () => {
    // Como AR2605079 pero con el remolque distinto detrás: contorno de 263 × 295,3 delante y 310 detrás.
    const pedido = structuredClone(AR2605079);
    const [el] = pedido.elementos;
    el.result.panoContorno.altoAtras = 310;
    expect(soportada(el)).toBeNull();
    const { cortes, aMano } = generarCorteRemolques(pedido);
    expect(aMano).toEqual([]);
    expect(cortes.length).toBeGreaterThan(0);
    for (const c of cortes) {
      expect(c.avisos.some((a) => /empate de 2 cm/.test(a))).toBe(true);
      // Ninguna línea de corte se sale del rollo.
      const disco = c.entidades.lineas.filter((l) => l.capa === 'DISCO1');
      expect(Math.max(...disco.flatMap((l) => [l.y1, l.y2]))).toBeLessThanOrEqual(2500.01);
    }
    // Las piezas del empate, recortadas del trapecio: los lados inclinados siguen inclinados en la grande.
    const P = piezasLona(el);
    const { grande, tiras } = contornoConEmpate(P.c, 1, '');
    expect(grande.h).toBe(2500);
    expect(grande.lineas.some(([x1, y1, x2, y2]) => x1 !== x2 && y1 !== y2)).toBe(true);
    expect(tiras).toHaveLength(2);
    // Los números de unión caen en el mismo punto del contorno en las dos piezas que se sueldan.
    const g = P.c.geo, desde = P.c.w - (P.c.w - 2500 + 20), dv = g.H / 2 - 10;
    const enLona = (p, dvp, du) => p.numeros.map(([x, y, n]) => [n, Math.round(x + dvp), Math.round(y + du)]);
    const todos = [...enLona(grande, 0, 0), ...enLona(tiras[0], 0, desde), ...enLona(tiras[1], dv, desde)];
    for (const n of ['1', '2', '3']) {
      const sitios = todos.filter(([m]) => m === n).map(([, v, u]) => [v, u]);
      expect(sitios).toHaveLength(2);
      expect(sitios[0]).toEqual(sitios[1]);
    }
    const entera = contornoConTiraEntera(P.c, 1, '');
    expect(entera.tira.h).toBe(P.c.w - 2500 + 20);
  });

  it('las medias tiras del empate van como la pieza grande, sin espejo, y cada número cae en el mismo punto al soldar (AR2605192)', () => {
    // Contorno de 254 × 300 cm (la lona alta 253 × 152 × 75 de AR2605192): la tira de atrás sale empatada.
    const A = 2540, B = 3000, EMPATE = 20, desde = 2500 - EMPATE, mitad = (B + EMPATE) / 2;
    const { grande, tiras } = contornoConEmpate({ w: A, h: B, ollaos: [], rot: [] }, 1, 'b');
    // Todas con x a lo ancho del contorno (v) e y a lo largo de la lona (u), hacia atrás: así, para soldarlas, basta
    // con moverlas, sin girarlas ni darles la vuelta (con la tira en espejo, b1 caía donde la grande tiene b2).
    expect([tiras[0].w, tiras[0].h]).toEqual([mitad, A - desde]);
    // Cada número, en coordenadas de la lona (v, u), en el mismo sitio en las dos piezas que se sueldan.
    const enLona = (p, dv, du) => p.numeros.filter(([, , n]) => /^b[0-9]$/.test(n)).map(([x, y, n]) => [n, x + dv, y + du]);
    const todos = [...enLona(grande, 0, 0), ...enLona(tiras[0], 0, desde), ...enLona(tiras[1], (B - EMPATE) / 2, desde)];
    for (const n of ['b1', 'b2', 'b3']) {
      const sitios = todos.filter(([m]) => m === n).map(([, v, u]) => [v, u]);
      expect(sitios).toHaveLength(2);
      expect(sitios[0]).toEqual(sitios[1]);
    }
    // A 1 cm del borde (en medio de los 2 cm de empate) y a 1 cm de la punta (Iván, 22/10/2026).
    expect(todos.find(([n]) => n === 'b1').slice(1)).toEqual([10, 2490]);
    expect(todos.find(([n]) => n === 'b2').slice(1)).toEqual([B - 10, 2490]);
  });

  it('con dos remolques, el nombre de cada media tira va en medio de su empate, lejos de los números de unión', () => {
    const doble = structuredClone(AR2605079);
    doble.elementos[0].input.cantidad = 2;
    const rot = generarCorteRemolques(doble).cortes.flatMap((c) => rotulador(c));
    // Empatadas son una sola pieza: A4-1 y A4-2 (Iván, 22/10/2026).
    for (const [nombre, union] of [['A4-1', 'a1'], ['A4-2', 'a2']]) {
      const rotulo = rot.find((t) => t.valor === nombre);
      expect(rotulo).toBeDefined();
      // A más de 50 cm de cualquier número de unión: no se confunde con ellos.
      expect(Math.min(...rot.filter((t) => /^a[0-9]$/.test(t.valor)).map((t) => Math.hypot(t.x - rotulo.x, t.y - rotulo.y)))).toBeGreaterThan(500);
      expect(rot.some((t) => t.valor === union)).toBe(true);
    }
  });

  it('una lona alta y un baquetón (como AR2605192) no llevan el nombre de pieza en rotulador; los empates, sí', () => {
    const mixto = structuredClone(AR2605079);
    mixto.elementos.push({ ...structuredClone(AR2605071.elementos[0]), version: 'baqueton-1' });
    mixto.elementos[1].input.cantidad = 1;
    const rot = generarCorteRemolques(mixto).cortes.flatMap((c) => rotulador(c));
    expect(rot.filter((t) => !t.literal).map((t) => t.valor)).toEqual([]);
    for (const n of ['a1', 'a2', 'a3']) expect(rot.some((t) => t.literal && t.valor === n)).toBe(true);
  });

  it('con un contorno que no cabe, dos opciones en el mismo DXF: tira empatada en dos o tira entera (AR2605079)', () => {
    const { cortes, archivo } = generarCorteRemolques(AR2605079);
    expect(cortes.map((c) => c.opcion)).toEqual(['OPCIÓN 1 · TIRA EMPATADA EN DOS · ELEGIR SOLO UNA', 'OPCIÓN 2 · TIRA ENTERA · ELEGIR SOLO UNA']);
    const [empatada, entera] = cortes;
    // Opción 1: tres uniones (1, 2 y 3). Opción 2: una sola, con el mismo número en las dos puntas de las dos piezas.
    expect(rotulador(empatada).filter((t) => t.literal).map((t) => t.valor).sort()).toEqual(['1', '1', '2', '2', '3', '3']);
    expect(rotulador(entera).filter((t) => t.literal).map((t) => t.valor)).toEqual(['1', '1', '1', '1']);
    // La tira entera, en el corte si cabe sin alargarlo; si no, aparte para cortar de restos, con sus medidas.
    const textos = entera.entidades.textos.map((t) => t.valor);
    if (entera.apartes.length) {
      expect(textos).toEqual(expect.arrayContaining(['CORTAR DE RESTOS', 'SI NO HAY RESTO, CORTAR DEL ROLLO']));
      expect(textos.some((v) => /^TIRA ENTERA [0-9]/.test(v))).toBe(true);
      expect(entera.largo).toBeLessThanOrEqual(empatada.largo);
    }
    // Los dos en el mismo DXF de corte, cada uno con su rótulo.
    const enDxf = registrosDxf(archivo.dxf).filter((r) => ['TEXT', 'MTEXT'].includes(r.tipo)).map((r) => valor(r, 1));
    expect(enDxf.filter((v) => /ELEGIR SOLO UNA/.test(v))).toHaveLength(2);
    // La opción 1 arriba y la 2 debajo (Iván, 29/10/2026), en el DXF de corte y en el plano.
    for (const dxf of [archivo.dxf, archivo.plano.dxf]) {
      const y = (n) => registrosDxf(dxf).filter((r) => ['TEXT', 'MTEXT'].includes(r.tipo) && String(valor(r, 1)).includes(`OPCIÓN ${n}`)).map((r) => numero(r, 20))[0];
      expect(y(1)).toBeGreaterThan(y(2));
    }
  });

  it('el plano dice cómo va la tira en el corte: entera, o en dos o entera si hay dos opciones (AR2606092)', () => {
    const rotulo = (pedido) => registrosDxf(generarCorteRemolques(pedido).archivo.plano.dxf)
      .filter((r) => ['TEXT', 'MTEXT'].includes(r.tipo)).map((r) => String(valor(r, 1))).filter((v) => /EMPATE 2 CM/.test(v));
    const alta = structuredClone(AR2605079);
    for (const e of alta.elementos) e.result.panoContorno.ancho += 20;
    // Una sola opción, con la tira entera (por caber en el corte o por pasar de 30 cm).
    for (const pedido of [AR2605192, alta]) {
      const textos = rotulo(pedido);
      expect(textos.length).toBeGreaterThan(0);
      for (const t of textos) expect(t).toMatch(/TIRA DE [0-9,]+ ENTERA \([A-Z]4/);
    }
    const dos = rotulo(AR2605079);
    expect(dos.length).toBeGreaterThan(0);
    for (const t of dos) expect(t).toMatch(/TIRA DE [0-9,]+ EN DOS O ENTERA \([A-Z]4/);
  });

  it('la bastilla de enfundar se indica en el contorno, no junto a los paños (Iván, 22/12/2026)', () => {
    // Con empate cerca de la punta de atrás (contorno de 265), la nota no cabe dentro: va por fuera, pegada a él.
    const conEmpate = structuredClone(AR2604990);
    for (const e of conEmpate.elementos) e.result.panoContorno.ancho = 265;
    for (const [pedido, dentroAtras] of [[AR2604990, true], [conEmpate, false], [AR2605809, true]]) {
      const r = registrosDxf(generarCorteRemolques(pedido).archivo.plano.dxf);
      const x = (t) => numero(t, 10);
      const notas = r.filter((t) => ['TEXT', 'MTEXT'].includes(t.tipo) && /B\.ENF\. \(5\)/.test(String(valor(t, 1)))).sort((a, b) => x(a) - x(b));
      expect(notas).toHaveLength(2);
      // Las dos rayas del doblez, de lado a lado del contorno (en metros).
      const dobleces = r.filter((l) => l.tipo === 'LINE' && valor(l, 8) === 'ROTULADOR' && numero(l, 10) === numero(l, 11)
        && Math.abs(numero(l, 21) - numero(l, 20)) > 2).map(x).sort((a, b) => a - b);
      const [delante, atras] = [dobleces[0], dobleces.at(-1)];
      expect(x(notas[0])).toBeGreaterThan(delante);
      expect(x(notas[0])).toBeLessThan(delante + 0.35);
      // Por fuera, el borde del corte está a 10 cm del doblez y el paño, a 50 más.
      expect(x(notas[1])).toBeGreaterThan(dentroAtras ? atras - 0.35 : atras + 0.1);
      expect(x(notas[1])).toBeLessThan(dentroAtras ? atras : atras + 0.3);
    }
  });

  it('una tira de más de 30 cm de alto no se empata al medio: solo la tira entera (Iván, 29/10/2026, AR2605291)', () => {
    const alta = structuredClone(AR2605079);
    // El contorno 20 cm más ancho: la tira pasa de 15 a 35 cm.
    for (const e of alta.elementos) e.result.panoContorno.ancho += 20;
    const { cortes } = generarCorteRemolques(alta);
    expect(cortes).toHaveLength(1);
    expect(cortes[0].opcion).toBeUndefined();
    expect(cortes[0].avisos.some((a) => /tira entera de/.test(a))).toBe(true);
    expect(cortes[0].avisos.some((a) => /empatada en dos/.test(a))).toBe(false);
  });

  it('pone una letra a cada baquetón cuando hay más de uno (AR2605071)', () => {
    const [c] = generarCorteRemolques(AR2605071).cortes;
    expect(c.largo).toBe(2940);
    expect(rotulador(c).map((t) => t.valor).sort()).toEqual(['A1', 'B1']);
  });

  it('los baquetones de PAMILAKAN llevan refuerzos en las esquinas, como a mano (AR2604802)', () => {
    const { cortes: [c], archivo } = generarCorteRemolques(AR2604802);
    expect(c.refuerzos).toBe(true);
    expect(c.entidades.textos.some((t) => t.valor === 'REFUERZOS EN ESQUINAS, SIN MARCAR')).toBe(true);
    // Esquina de 9: no caben dentro y van sueltos encima de la pieza, cuatro de 11 × 11 en fila (lado = esquina + 2,
    // brazos de 7), apoyados en el borde de arriba (largo 184, girada: arriba en y = 1840).
    const encima = c.entidades.lineas.filter((l) => l.capa === 'DISCO1' && Math.min(l.y1, l.y2) >= 1840 - 0.1 && Math.max(l.y1, l.y2) > 1840 + 0.1);
    const xs = encima.flatMap((l) => [l.x1, l.x2]), ys = encima.flatMap((l) => [l.y1, l.y2]);
    expect([Math.max(...xs) - Math.min(...xs), Math.max(...ys)]).toEqual([440, 1840 + 110]);
    // En el dibujo de confección, los cuatro en su esquina (en trazos, sin imprimir).
    const enPlano = registrosDxf(archivo.plano.dxf).filter((r) => r.tipo === 'LWPOLYLINE' && valor(r, 8) === 'vent-pre-noimpr' && numero(r, 90) === 6);
    expect(enPlano).toHaveLength(4);
  });

  // Iván, 05/11/2026: los refuerzos se marcan en el formulario de cada baquetón; las observaciones ya no deciden
  // (un «sin refuerzos» los ponía). Sin marcar, PAMILAKAN sí y el resto no.
  it('los refuerzos los decide la casilla de cada baquetón, no las observaciones', () => {
    const conTexto = (pedido) => generarCorteRemolques(pedido).cortes[0].entidades.textos.filter((t) => t.valor === 'REFUERZOS EN ESQUINAS, SIN MARCAR').length;
    const sinRefuerzos = structuredClone(AR2605071);
    for (const e of sinRefuerzos.elementos) e.input.observaciones = 'SIN REFUERZOS';
    expect(conTexto(sinRefuerzos)).toBe(0);
    const uno = structuredClone(AR2605071);
    uno.elementos[0].input.refuerzosEsquinas = true;
    // Un baquetón de dos unidades: el texto en cada una.
    expect(conTexto(uno)).toBe(2);
    const pamilakanSin = structuredClone(AR2604802);
    for (const e of pamilakanSin.elementos) e.input.refuerzosEsquinas = false;
    expect(generarCorteRemolques(pamilakanSin).cortes[0].refuerzos).toBe(false);
  });

  it('la lona alta con bastilla de enfundar lleva las marcas del doblez, como a mano (AR2604990, PAMILAKAN)', () => {
    const { cortes: [c], archivo } = generarCorteRemolques(AR2604990);
    const rot = c.entidades.lineas.filter((l) => l.capa === 'ROTULADOR');
    const largo = (l) => Math.round(Math.hypot(l.x2 - l.x1, l.y2 - l.y1));
    // Los extremos del doblez (a 10 cm de cada punta, de 3,5 a 6 cm del borde): dos por punta. Y la trasera recoge
    // con cremallera: en cada lado, el arranque de abajo y la T de arriba (palo de 2,5 y travesaño de 2).
    expect(rot.filter((l) => largo(l) === 25)).toHaveLength(4 + 2 + 2);
    expect(rot.filter((l) => largo(l) === 20)).toHaveLength(2);
    // En el contorno solo el centro (a 6–7,5 cm de la punta), sin marcas de hombro: las de 15 son el centro del
    // contorno en cada punta y el de arriba de cada cabeza.
    expect(rot.filter((l) => largo(l) === 15)).toHaveLength(4);
    // En el plano, el doblez entero de lado a lado (contorno de 267 − 7 cm), en rotulador.
    const dobleces = registrosDxf(archivo.plano.dxf).filter((r) => r.tipo === 'LINE' && valor(r, 8) === 'ROTULADOR'
      && Math.abs(Math.hypot(numero(r, 11) - numero(r, 10), numero(r, 21) - numero(r, 20)) - 2.6) < 0.001);
    expect(dobleces).toHaveLength(2);
    // Y la cremallera entera en la trasera: de 3,5 cm sobre la base a 4,5 por debajo de las aguas (a 5 cm del lado).
    // Con las aguas exactas en el terminado (AR2605769) el corte baja 1,7 mm más en el hombro: 53,16, antes 53,31.
    const cremallera = registrosDxf(archivo.plano.dxf).filter((r) => r.tipo === 'LINE' && valor(r, 8) === 'ROTULADOR'
      && Math.abs(Math.hypot(numero(r, 11) - numero(r, 10), numero(r, 21) - numero(r, 20)) - 0.5316) < 0.001);
    expect(cremallera).toHaveLength(2);
  });

  it('corta el arquillado con aguas con arcos en los hombros y en la cumbrera, como a mano (AR2604412, AR2604390)', () => {
    // Santaballa, 200 × 121 × 93: aguas de 8 y hombros de 10,1 → arcos de 111 (radio + 1 cm); los mismos metros.
    const [a] = generarCorteRemolques(AR2604412).cortes;
    expect(a.largo).toBeLessThanOrEqual(4192);
    expect(new Set(a.entidades.arcos.map((x) => Math.round(x.r)))).toEqual(new Set([111]));
    expect(a.entidades.arcos).toHaveLength(2 * 2);
    // Hombros de 7,5 → 85 y cumbrera de 7,5 → 75 (el radio tal cual).
    const [b] = generarCorteRemolques(AR2604390).cortes;
    const radios = b.entidades.arcos.map((x) => Math.round(x.r)).sort();
    expect(radios).toEqual([75, 75, 85, 85, 85, 85]);
  });

  it('con la trasera a la línea por arriba, el paño trasero sale más corto y el plano lo acota (AR2605158)', () => {
    // Como AR2604412 pero con la trasera 4 cm más corta (lo que da la web con «Trasera a la línea por arriba»).
    const pedido = structuredClone(AR2604412);
    const [el] = pedido.elementos;
    Object.assign(el.input, { altoAtras: el.input.altoDelante - 4, traseraPorArriba: true });
    el.result.panoTrasero.alto -= 4;
    const { archivo } = generarCorteRemolques(pedido);
    const cotas = registrosDxf(archivo.plano.dxf).filter((r) => r.tipo === 'DIMENSION').map((r) => Math.round(numero(r, 42) * 10) / 10);
    expect(cotas).toContain(el.result.panoTrasero.alto);
    expect(cotas).toContain(el.result.panoDelantero.alto);
  });

  it('detrás, las marcas del hombro del contorno van a la altura de la oreja del trasero (AR2605158)', () => {
    // Arquillado de radio 5 (cortes + 1: 60), 87 delante y 83 detrás a la línea por arriba, goma detrás. Iván,
    // 21/10/2026: las marcas de detrás del contorno, como la oreja del trasero (81,5), no como delante (85,5).
    const el = { ...AR2605158.elementos[0], of: '0233203' };
    const P = piezasLona(el);
    expect(P.t.altoOreja).toBe(875 - 60);
    expect(P.d.altoOreja).toBe(915 - 60);
    const marcas = (u) => P.c.rot.filter(([u1]) => u1 === u).map(([, v]) => v).sort((a, b) => a - b);
    const B = P.c.geo.H;
    // Delante no cierra (recoge NO): solo la marca del centro (Iván, 21/10/2026).
    expect(marcas(10)).toEqual([B / 2]);
    // El trasero va a la línea por arriba y acaba 4 cm antes por abajo, y el contorno llega hasta el fondo: la oreja
    // (81,5 desde el borde del trasero) cae en el contorno a 81,5 + 4 = 85,5 del borde (Iván, corregido en el plano).
    expect(P.bajaTrasera).toBe(40);
    expect(marcas(P.c.w - 10)).toEqual([855, B / 2, B - 855]);
    // El plano lo acota: 85,5 desde cada borde y los 4 cm que se queda corto el trasero.
    const cotas = registrosDxf(generarCorteRemolques(AR2605158).archivo.plano.dxf)
      .filter((r) => r.tipo === 'DIMENSION').map((r) => Math.round(numero(r, 42) * 10) / 10);
    expect(cotas.filter((v) => v === 85.5)).toHaveLength(2);
    expect(cotas.filter((v) => v === 4)).toHaveLength(2);
  });

  it('con la trasera a la línea por arriba y 17 cm más larga, la oreja del trasero cae 17 cm más abajo en el contorno (AR2605589)', () => {
    // Iván, 09/12/2026: delantera y laterales a la línea con 80 de alto; la trasera baja 17 cm más (97).
    const base = AR2605158.elementos[0];
    const input = { ...base.input, altoDelante: 80, altoAtras: 97, traseraPorArriba: true };
    const el = { ...base, of: '0233203', input, result: calcLona(input, DEFAULT_PARAMS) };
    const P = piezasLona(el);
    expect(el.result.panoTrasero.alto - el.result.panoDelantero.alto).toBe(17);
    expect(P.bajaTrasera).toBe(-170);
    const B = P.c.geo.H;
    const hombro = P.t.altoOreja - 170;
    expect(P.c.rot.filter(([u1]) => u1 === P.c.w - 10).map(([, v]) => v).sort((a, b) => a - b))
      .toEqual([hombro, B / 2, B - hombro]);
  });

  it('trasera más larga: hasta 20 cm, oreja hasta abajo; con más, recorte y la oreja desde los laterales (Iván, 09/12/2026)', () => {
    const base = AR2605158.elementos[0];
    const trasero = (altoAtras) => {
      const input = { ...base.input, altoDelante: 80, altoAtras, traseraPorArriba: true };
      return piezasLona({ ...base, of: '0233203', input, result: calcLona(input, DEFAULT_PARAMS) });
    };
    // 20 cm justos: la oreja baja hasta el borde de abajo del paño, como siempre.
    const veinte = trasero(100);
    expect(veinte.t.p.lineas).toContainEqual([0, 0, veinte.t.p.w, 0]);
    expect(veinte.t.p.lineas).toContainEqual([0, 0, 0, veinte.t.altoOreja]);
    // 25 cm: abajo solo el perfil; a 25 cm, el escalón hasta la oreja, que sube hasta su alto de siempre.
    const P = trasero(105);
    const { w } = P.t.p, o = P.oreja;
    expect(P.t.p.lineas).not.toContainEqual([0, 0, w, 0]);
    expect(P.t.p.lineas).toContainEqual([o, 0, w - o, 0]);
    for (const [borde, perfil] of [[0, o], [w, w - o]]) {
      expect(P.t.p.lineas).toContainEqual([perfil, 0, perfil, 250]);
      expect(P.t.p.lineas).toContainEqual([perfil, 250, borde, 250]);
      expect(P.t.p.lineas).toContainEqual([borde, 250, borde, P.t.altoOreja]);
    }
    // Los ollaos de la oreja, en su borde de abajo (a la altura del borde de los laterales).
    expect(P.t.p.ollaos).toContainEqual([45, 250 + 45]);
    expect(P.t.p.ollaos).not.toContainEqual([45, 45]);
    // El delantero, sin cambios.
    expect(P.d.p.lineas).toContainEqual([0, 0, P.d.p.w, 0]);
    // El plano acota el recorte (25) y la oreja desde él.
    const pedido = structuredClone(AR2605158);
    const input = { ...base.input, altoDelante: 80, altoAtras: 105, traseraPorArriba: true };
    Object.assign(pedido.elementos[0], { input, result: calcLona(input, DEFAULT_PARAMS) });
    const cotas = registrosDxf(generarCorteRemolques(pedido).archivo.plano.dxf)
      .filter((r) => r.tipo === 'DIMENSION').map((r) => Math.round(numero(r, 42) * 10) / 10);
    expect(cotas).toContain(25);
    expect(cotas).toContain(Math.round((P.t.altoOreja - 250)) / 10);
  });

  it('las marcas del hombro del contorno solo van en la punta que cierra con orejas (AR2605088, AR2605132)', () => {
    // Iván, 21/10/2026: «solo se hacen si el paño cierra con oreja o similar». AR2605088 recoge detrás con
    // cremallera, sin orejas: a mano, en las dos puntas, solo la marca del centro.
    for (const e of AR2605088.elementos.filter((x) => x.tipo !== 'baqueton')) {
      const P = piezasLona({ ...e, of: 'x' });
      expect(P.c.rot.filter(([u1]) => u1 === 10 || u1 === P.c.w - 10)).toHaveLength(2);
    }
    // Goma detrás: el centro y los dos hombros detrás; delante, solo el centro.
    const P = piezasLona({ ...AR2605132.elementos.find((x) => x.tipo !== 'baqueton'), of: 'x' });
    expect(P.c.rot.filter(([u1]) => u1 === 10)).toHaveLength(1);
    expect(P.c.rot.filter(([u1]) => u1 === P.c.w - 10)).toHaveLength(3);
  });

  it('el hecho del baquetón va centrado en el corte y las cuatro esquinas son iguales, también en AYALA (AR2605129)', () => {
    // Taller, 21/10/2026: con AYALA (+1 de costura y +1 de hecho a lo ancho) la rosa quedaba a 8,5 del corte por
    // abajo y a 7,5 por arriba, y las esquinas salían de 7 a lo largo y 7,5 a lo ancho.
    for (const el of AR2605129.elementos.filter((x) => x.tipo === 'baqueton')) {
      const pz = piezaBaqueton(el, AR2605129.params);
      expect(pz.eb).toBe(70);
      expect(pz.eb).toBe(pz.eI);
      const margen = (pz.A - el.result.remolqueHecho.ancho * 10) / 2;
      expect(pz.eb + 10).toBe(margen);
    }
    // Los otros clientes, como estaban: HIJOS DE PEDRO LOPEZ, esquina de 8 (7 + 1, la mitad de su +2).
    const hpl = structuredClone(AR2605129.elementos.find((x) => x.tipo === 'baqueton'));
    hpl.input.clienteEspecifico = 'HIJOS DE PEDRO LOPEZ';
    hpl.result = { ...hpl.result, panoUnico: { ...hpl.result.panoUnico, ancho: hpl.input.ancho + 19 }, remolqueHecho: { ...hpl.result.remolqueHecho, ancho: hpl.input.ancho + 1 } };
    expect(piezaBaqueton(hpl, AR2605129.params).eb).toBe(80);
  });
  it('el baquetón rematado lleva por dentro las cotas del remolque, como a mano (AR2605071, AR2605129)', () => {
    // Taller, 21/10/2026: «faltan las cotas de baquetón rematado, las que lleva por dentro». En AR2605071, a mano:
    // 153 y 120 sobre el remolque en trazos, en vent-pre-noimpr.
    const cotas = (p) => registrosDxf(generarCorteRemolques(p).archivo.plano.dxf)
      .filter((r) => r.tipo === 'DIMENSION' && valor(r, 8) === 'vent-pre-noimpr').map((r) => Math.round(numero(r, 42) * 10) / 10);
    expect(cotas(AR2605071)).toEqual(expect.arrayContaining([153, 120]));
    expect(cotas(AR2605129)).toEqual(expect.arrayContaining([200, 130, 250, 152, 170]));
  });
  it('en el recto también van las marcas del hombro detrás, a la altura de la oreja (AR2605129)', () => {
    // Iván, 21/10/2026: «no le hiciste las marcas de las orejas, solo unas cotas al centro». Recto de 45 con goma
    // detrás: la oreja del trasero llega a 5 cm del borde de arriba (495 − 50).
    const P = piezasLona({ ...AR2605129.elementos.find((x) => x.tipo === 'lona'), of: 'x' });
    expect(P.t.altoOreja).toBe(445);
    const B = P.c.geo.H;
    const marcas = (u) => P.c.rot.filter(([u1]) => u1 === u).map(([, v]) => v).sort((a, b) => a - b);
    expect(marcas(10)).toEqual([B / 2]);
    expect(marcas(P.c.w - 10)).toEqual([445, B / 2, B - 445]);
    // El plano acota la oreja desde cada borde (44,5), no hasta el centro.
    const cotas = registrosDxf(generarCorteRemolques(AR2605129).archivo.plano.dxf).filter((r) => r.tipo === 'DIMENSION').map((r) => Math.round(numero(r, 42) * 10) / 10);
    expect(cotas.filter((v) => v === 44.5)).toHaveLength(2 + 1);
    expect(cotas).not.toContain(Math.round(B / 2) / 10);
  });

  it('el delantero lleva orejas si recoge con goma delante, como el trasero', () => {
    const el = structuredClone({ ...AR2605158.elementos[0], of: 'x' });
    el.input.recogeDelante = 'GOMA';
    el.result.panoDelantero.ancho = el.input.ancho + 27; // lo que da la web con goma delante
    const P = piezasLona(el);
    expect(P.d.p.w).toBe(1470);
    expect(P.orejaDelante).toBe(120);
    expect(P.c.rot.filter(([u1]) => u1 === 10)).toHaveLength(3);
  });

  it('coloca los baquetones junto a las lonas altas de la misma lona, como a mano (AR2605088)', () => {
    const { cortes, archivo } = generarCorteRemolques(AR2605088);
    // Siempre un DXF y un plano por pedido (Iván, 20/10/2026): las dos lonas en el mismo DXF, cada una en su
    // corte (una encima de otra), con su material, y el plano con los dos cortes.
    expect(new Set(cortes.map((c) => c.material)).size).toBe(2);
    expect(archivo.nombre).toBe('AR2605088');
    const materiales = registrosDxf(archivo.dxf).filter((r) => ['TEXT', 'MTEXT'].includes(r.tipo)).map((r) => valor(r, 1));
    expect(materiales).toEqual(expect.arrayContaining(['LONA PVC 580 GRIS CLARO 7038', 'LONA PVC 580 GRIS 7037']));
    expect(materiales.filter((v) => v === 'DERECHO')).toHaveLength(cortes.length);
    const medidas = registrosDxf(archivo.plano.dxf).filter((r) => r.tipo === 'DIMENSION').map((r) => Math.round(numero(r, 42) * 10) / 10);
    expect(medidas).toEqual(expect.arrayContaining(cortes.map((c) => Math.round(c.largo) / 10)));
    const claro = cortes.find((c) => /GRIS CLARO/.test(c.material));
    // A mano, 19,24 m con las cabezas encima de los baquetones; antes, con los baquetones detrás, 20,71.
    expect(claro.largo).toBeLessThanOrEqual(19240);
    expect(claro.elementos.map((e) => e.of)).toEqual(['0233083', '0233085', '0233086', '0233087', '0233088', '0233089', '0233090']);
  });

  it('corta los puentes de Hijos de Pedro López como a mano: contorno en trapecio con rebaje detrás (AR2605078, AR2604800)', () => {
    // 200 × 130 (131,5 detrás) × 83, arquillado con aguas, dos remolques. Como a mano: contorno de 2145 de largo,
    // 2855 delante y 2870 detrás, con el techo 9 cm más corto detrás; trasero de 1725 con el perfil de 1345 y
    // orejas de 190 hasta el hombro (715 a mano, 714 con las aguas exactas en el terminado), sin ollaos en las orejas. Los lados del rebaje, iguales que las orejas
    // (Iván, 21/10/2026: a mano salieron de 752 y estaba mal).
    const { cortes, aMano } = generarCorteRemolques(AR2605078);
    expect(aMano).toEqual([]);
    const [c] = cortes;
    const lineas = c.entidades.lineas.filter((l) => l.capa === 'DISCO1');
    const largo = (l) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
    // Lados inclinados del contorno (2145 de largo, 7,5 mm de inclinación a cada lado) y el rebaje de 9 cm.
    const inclinados = lineas.filter((l) => Math.abs(largo(l) - Math.hypot(2145, 7.5)) < 0.5);
    expect(inclinados).toHaveLength(2 * 2);
    expect(lineas.filter((l) => Math.abs(largo(l) - 90) < 0.5)).toHaveLength(2 * 2);
    expect(lineas.filter((l) => Math.abs(largo(l) - (2870 - 2 * 714)) < 1)).toHaveLength(2);
    // Ollaos: los del pedido en los laterales, delante y detrás, y ninguno en las orejas.
    const { reparto } = AR2605078.elementos[0].result;
    expect(c.entidades.circulos).toHaveLength(2 * (2 * reparto.laterales.length + reparto.delante.length + reparto.atras.length));
    expect(c.avisos.some((a) => /PUENTES HIJOS DE PEDRO LOPEZ/.test(a))).toBe(true);
    // El plano acota el contorno delante (285,5) y detrás (287), con su terminado (− 7), y el fondo del rebaje.
    const { archivo } = generarCorteRemolques(AR2605078);
    const cotas = registrosDxf(archivo.plano.dxf).filter((r) => r.tipo === 'DIMENSION').map((r) => Math.round(numero(r, 42) * 10) / 10);
    expect(cotas).toEqual(expect.arrayContaining([285.5, 278.5, 287, 280, 9]));

    // AR2604800 (220 × 130/131,5 × 25, una ventana): 2345 de largo, como a mano, y lados del rebaje de 134 (135 a mano).
    const otro = generarCorteRemolques(AR2604800);
    expect(otro.aMano).toEqual([]);
    const l2 = otro.cortes[0].entidades.lineas.filter((l) => l.capa === 'DISCO1');
    expect(l2.filter((l) => Math.abs(largo(l) - Math.hypot(2345, 7.5)) < 0.5)).toHaveLength(2);
    expect(l2.filter((l) => Math.abs(largo(l) - (1708 - 2 * 134)) < 1)).toHaveLength(1);
  });

  it('corta el perfil con chaflán con el chaflán en los hombros, como lo dibuja la web', () => {
    // Iván, 21/10/2026: «es lo mismo prácticamente que el resto; el chaflán es en el hombro». AR2604412 con un
    // chaflán de 20 (cara entre vértices virtuales: pata de 14,1) y aristas vivas.
    const pedido = structuredClone(AR2604412);
    const [el] = pedido.elementos;
    Object.assign(el.input, { tipoPerfil: 'TIPO 04', chaflan: 20, radioChaflanAbajo: 0, radioChaflanArriba: 0, radioHombro: 0, aguas: 0 });
    const { cortes, aMano, archivo } = generarCorteRemolques(pedido);
    expect(aMano).toEqual([]);
    const lineas = cortes[0].entidades.lineas.filter((l) => l.capa === 'DISCO1');
    const largo = (l) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
    const diagonales = lineas.filter((l) => Math.abs(Math.abs(l.x2 - l.x1) - Math.abs(l.y2 - l.y1)) < 0.5 && largo(l) > 1);
    // Dos chaflanes por cabeza (delantera y trasera).
    expect(diagonales).toHaveLength(2 * 2);
    expect(diagonales.every((l) => Math.abs(largo(l) - 200) < 0.5)).toBe(true);
    expect(cortes[0].entidades.arcos).toHaveLength(0);
    expect(archivo.plano.dxf.length).toBeGreaterThan(0);
    // Con radio en las dos aristas, arcos de radio + 1 cm en cada esquina (como el arquillado).
    Object.assign(el.input, { radioChaflanAbajo: 5, radioChaflanArriba: 5 });
    const conRadios = generarCorteRemolques(pedido).cortes[0].entidades.arcos;
    expect(conRadios).toHaveLength(2 * 2 * 2);
    expect(new Set(conRadios.map((a) => Math.round(a.r)))).toEqual(new Set([60]));
  });

  it('las cotas de los ollaos de las cabezas van por debajo, para dejar sitio a los textos (AR2604800)', () => {
    // Iván, 21/10/2026: en AR2604800 (paños de 29,5 con 5 ollaos y una ventana de 14) la escalera tapaba el
    // rótulo y la ventana; mejor así siempre. Las cotas del ancho bajan lo que ocupa la escalera.
    expect(escaleraCabeza(5)).toEqual({ abajo: true, bajan: 34, textoDesde: 4.5 }); // 6 + 6,5 × 4 + 2: filas a 6,5 cm para no pisarse (09/11/2026)
    expect(escaleraCabeza(4)).toMatchObject({ abajo: true, bajan: 27.5 });
  });

  it('el chaflán con hombros de Euro Remolque sale como a mano (AR2604263)', () => {
    // 160 × 120 × 70 con goma detrás. En sus 10 cortes a mano con chaflán (2025-2026), cada hombro: arco de 80
    // contra el lado, tramo recto y arco de 85 contra el techo. En la web: chaflán 14, radios 7 y 7,5 (+1 al cortar).
    const input = { ...emptyLona(), largo: 160, ancho: 120, altoDelante: 70, altoAtras: 70, tipoPerfil: 'TIPO 04', chaflan: 14, radioChaflanAbajo: 7, radioChaflanArriba: 7.5, recogeDelante: 'NO', recogeAtras: 'GOMA', contorno: 200, modoOllaos: 'REPARTIDOS', cantidad: 1 };
    const P = piezasLona({ input, result: calcLona(input, DEFAULT_PARAMS), of: 'x' });
    const cerca = (a, b, mm = 2.5) => Math.abs(a - b) <= mm;
    // A mano, desde el lado izquierdo del perfil y la base: la oreja (y el lado recto) hasta 611,7; arcos de 80 con
    // centro en (80, 611,7) y de 85 en (133,5, 660).
    expect(cerca(P.t.altoOreja, 611.7)).toBe(true);
    const arcos = P.t.p.arcos.filter((a) => a.x < P.t.p.w / 2).map((a) => ({ x: a.x - P.oreja, y: a.y, r: a.r }));
    expect(arcos).toHaveLength(2);
    const [lado, techo] = arcos.sort((a, b) => a.r - b.r);
    expect(lado.r).toBe(80);
    expect(cerca(lado.x, 80) && cerca(lado.y, 611.7)).toBe(true);
    expect(techo.r).toBe(85);
    expect(cerca(techo.x, 133.5) && cerca(techo.y, 660)).toBe(true);
  });

  it('los puentes ESVA rebajan el techo la demasía configurada, también en la tira (NORTE: 190 en 44 de 52 cortes)', () => {
    const pedido = structuredClone(AR2604800);
    const el = pedido.elementos[0];
    el.input = { ...el.input, recogeDelante: 'NO', recogeAtras: 'PUENTES ESVA' };
    el.paramsSnapshot = DEFAULT_PARAMS;
    el.result = calcLona(el.input, DEFAULT_PARAMS);
    expect(rebajePuentes(el)).toBe(190);
    const { cortes, aMano } = generarCorteRemolques(pedido);
    expect(aMano).toEqual([]);
    expect(cortes[0].avisos.some((a) => /PUENTES ESVA: rebaje de 19 cm/.test(a))).toBe(true);
    const c = { w: 2800, h: 2700, ollaos: [], rot: [], geo: { reb: 190, rebajeLado: 400 } };
    const fondo = (p) => p.lineas.filter(([, y1, , y2]) => y1 === y2 && y1 === 320 - 190).length;
    expect(fondo(contornoConTiraEntera(c).tira)).toBe(1);
    expect(contornoConEmpate(c).tiras.map(fondo)).toEqual([1, 1]);
  });

  it('el rebaje que caería en el empate va a mano, con su motivo', () => {
    const pedido = structuredClone(AR2604800);
    const el = pedido.elementos[0];
    el.paramsSnapshot = DEFAULT_PARAMS;
    el.input = { ...el.input, recogeDelante: 'NO', recogeAtras: 'PUENTES ESVA', largo: 230, ancho: 130, altoDelante: 70, altoAtras: 70, anchoAtras: 130, contorno: 0, contornoAtras: 0 };
    el.result = calcLona(el.input, DEFAULT_PARAMS);
    expect(soportada(el)).toBe('el rebaje de los puentes cae en el empate');
  });

  it('sigue dejando a mano los puentes sin corte contrastado', () => {
    const pedido = structuredClone(AR2604800);
    pedido.elementos[0].input.recogeAtras = 'PUENTES LATERALES';
    const { cortes, aMano } = generarCorteRemolques(pedido);
    expect(cortes).toEqual([]);
    expect(aMano).toEqual([expect.objectContaining({ motivo: expect.stringContaining('puentes') })]);
  });

  it('no toca el pedido que recibe', () => {
    const copia = structuredClone(AR2605132);
    generarCorteRemolques(AR2605132);
    expect(AR2605132).toEqual(copia);
  });

  it('escribe el DXF de corte en mm y el plano en metros con el rotulador de 0,01', () => {
    const { archivo } = generarCorteRemolques(AR2605132);
    expect(variable(archivo.dxf, '$ACADVER')).toBe('AC1018');
    expect(archivo.plano.codificacion).toBe('utf8');
    const alturas = registrosDxf(archivo.plano.dxf)
      .filter((r) => ['TEXT', 'MTEXT'].includes(r.tipo) && valor(r, 8) === 'ROTULADOR')
      .map((r) => numero(r, 40));
    expect(alturas.length).toBeGreaterThan(0);
    expect(new Set(alturas)).toEqual(new Set([0.01]));
    // El corte lleva su largo total y su alto como cotas de verdad (en cm).
    const medidas = registrosDxf(archivo.plano.dxf).filter((r) => r.tipo === 'DIMENSION').map((r) => Math.round(numero(r, 42) * 10) / 10);
    expect(medidas).toContain(803.1);
    expect(medidas).toContain(250);
  });

  it('el DXF de corte nunca lleva cotas ni capas que no sean del DXF de corte (Iván: «no es capa compatible»)', () => {
    for (const pedido of [AR2605132, AR2605079, AR2605071, AR2604802]) {
      const entidades = registrosDxf(generarCorteRemolques(pedido).archivo.dxf);
      expect(entidades.some((e) => e.tipo === 'DIMENSION')).toBe(false);
      // Solo capas del corte (la leyenda del corte las usa todas).
      expect(entidades.every((e) => CAPAS_DXF_CORTE.includes(valor(e, 8)))).toBe(true);
    }
  });

  it('los baquetones llevan su dibujo de confección con las cotas de terminado y de corte (AR2605071)', () => {
    const { archivo } = generarCorteRemolques(AR2605071);
    expect(archivo.plano.codificacion).toBe('utf8');
    expect(variable(archivo.plano.dxf, '$INSUNITS')).toBe('6');
    const cotas = registrosDxf(archivo.plano.dxf).filter((r) => r.tipo === 'DIMENSION');
    const medidas = (capa) => cotas.filter((r) => valor(r, 8) === capa).map((r) => Math.round(numero(r, 42) * 10) / 10);
    // Terminado: baquetón | hecho | baquetón, a lo largo y a lo ancho; y los ollaos en escalera.
    expect(medidas('cotas')).toEqual(expect.arrayContaining([10, 154, 121, 2.5, 32.5, 62, 92, 121.5, 151.5, 41, 80, 118.5]));
    // Corte: el paño único y las esquinas.
    expect(medidas('vent-pre-noimpr')).toEqual(expect.arrayContaining([180, 147, 12]));
    // Dos unidades iguales: un solo dibujo con las dos piezas.
    const textos = registrosDxf(archivo.plano.dxf).filter((r) => r.tipo === 'MTEXT').map((r) => valor(r, 1));
    expect(textos).toContain('A1 · B1');
    expect(textos.some((t) => /BAQUETÓN 153 × 120 × 10 × 2/.test(t))).toBe(true);
  });
});

describe('ventana del delantero', () => {
  it('va a 5 cm del terminado de arriba, que está 1 cm por dentro del corte (Iván, 28/10/2026: «a 4 desde el borde, pero es desde la línea rosa, 5 cm»)', () => {
    const e = AR2604412.elementos.find((x) => x.input.ventana);
    const { p } = piezasLona({ ...e, of: 'x', input: { ...e.input, tipoPerfil: 'TIPO 01' } }).d;
    const ventana = p.rot.filter(([x1, , x2]) => Math.abs(x2 - x1) === e.input.ventanaAncho * 10);
    expect(Math.max(...ventana.map(([, y]) => y))).toBe(p.h - 60);
  });
});

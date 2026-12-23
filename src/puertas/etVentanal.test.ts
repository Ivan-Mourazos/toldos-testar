import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { calcularPuerta, nuevaPuerta } from './calcular.ts';
import { generarCortePuertas } from './corte.ts';
import { pedidoDe } from './__fixtures__/ejemplos.ts';
import { escribirPlanoPuertas } from './plano.ts';
import { dxfACmt } from '../cmt/index.ts';
import { numero, registrosDxf, valor } from '../domain/corteLona/dxfTestHelpers.js';
import type { Puerta } from './tipos.ts';

// AR2605639 (Portanova): T 154, D 60 en 345 de alto; la hoja pide E.T. a 60, 131 y 191 y se guardó solo la de 60.
function puerta5639(alturas: number[]): Puerta {
  const p = nuevaPuerta('PUERTAENR');
  return { ...p, frente: 312, alto: 345, of: '0234164', confirmada: true, ventanasConfirmadas: true,
    material: 'LAC900', color: 'GRIS 7038',
    enrollable: { ...p.enrollable, T: 154, D: 60, margen: 6, saco: 80, sacoPartido: true },
    entradas: alturas.map(altura => ({ altura, diametro: 30 as const, largo: 312, alto: 8, huecos: [] })) };
}

describe('E.T. de los bordes del ventanal de enrollable', () => {
  it('avisa si falta la E.T. de arriba o de abajo del ventanal', () => {
    const r = calcularPuerta(puerta5639([60]));
    const aviso = r.avisos.find(a => a.codigo === 'ET_FALTA');
    expect(aviso?.nivel).toBe('error');
    expect(aviso?.texto).toContain('191 y 131');
  });
  it('no avisa con las tres E.T. de la hoja', () => {
    const r = calcularPuerta(puerta5639([60, 131, 191]));
    expect(r.avisos.some(a => a.codigo === 'ET_FALTA')).toBe(false);
    expect(r.piezas.filter(x => x.clase === 'entrada').length).toBe(3);
  });
  it('sin E.T. encima del ventanal no pide la de arriba', () => {
    const p = puerta5639([60, 131]);
    const r = calcularPuerta({ ...p, enrollable: { ...p.enrollable, sinEtArriba: true } });
    expect(r.avisos.some(a => a.codigo === 'ET_FALTA')).toBe(false);
  });
});

describe('E.T. enteras de restos en el mismo corte', () => {
  const stock = { ofStockSacos: '0230811' };
  it('5639 completo coloca las cinco puertas y sus 15 E.T. en 18,92 ML, con los dos A2 de 312 uno encima de otro', () => {
    const a = puerta5639([60, 131, 191]);
    const b = { ...a, frente: 322, cantidad: 2, of: '0234165', entradas: a.entradas.map(e => ({ ...e, largo: 322 })) };
    const c = { ...a, alto: 360, cantidad: 2, of: '0234166', enrollable: { ...a.enrollable, T: 169 } };
    const pedido = pedidoDe('AR2605639', a, b, c);
    const { cortes } = generarCortePuertas(pedido, stock);
    const lona = cortes[0];
    expect(cortes.some(c => c.opcion === 'con-restos')).toBe(false);
    // 18,92 ML a mano. Los dos A2 de 125,75 de la puerta C, juntos, pasan de medio rollo: van uno encima de otro en la
    // lona y no sueltos a restos (Iván, 02/12/2026).
    expect(lona.largo).toBe(18920);
    expect(lona.colocadas.filter(t => t.pieza.clase === 'entrada')).toHaveLength(15);
    expect(lona.colocadas.filter(t => t.aparte)).toHaveLength(0);
    expect(lona.colocadas.filter(t => t.pieza.clase === 'pano')).toHaveLength(10);
    expect(lona.colocadas.filter(t => t.pieza.clase === 'cacho')).toHaveLength(10);
    expect(lona.colocadas.filter(t => t.pieza.id.startsWith('stock-'))).toHaveLength(2);
    const cajas = lona.colocadas.map(t => ({ x: t.x, y: t.y, aparte: t.aparte,
      w: 10 * (t.girada ? t.pieza.alto : t.pieza.ancho), h: 10 * (t.girada ? t.pieza.ancho : t.pieza.alto) }));
    cajas.forEach((a,i) => {
      expect(a.x + a.w).toBeLessThanOrEqual(a.aparte ? lona.extensionDibujo! : lona.largo);
      expect(a.y + a.h).toBeLessThanOrEqual(lona.anchoRollo);
      expect(cajas.slice(i+1).some(b => a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.h && b.y < a.y+a.h)).toBe(false);
    });
  });
  it('5639 conserva todas las piezas y sus bordes, con el consumo acotado al rollo principal', () => {
    const pedido = pedidoDe('AR2605639', puerta5639([60,131,191]));
    const {cortes, archivo, resultados} = generarCortePuertas(pedido, stock);
    const lona = cortes.find(c => c.opcion === 'con-restos')!, aparte = lona.colocadas.filter(t => t.x >= lona.largo + 1500);
    expect(lona.largo).toBe(3120);
    // Con el mismo rollo, los dos cachos a restos en vez de una tercera E.T. (Iván, 23/12/2026, AR2606108).
    expect(aparte.map(t => t.pieza.clase)).toEqual(['entrada', 'entrada', 'cacho', 'cacho']);
    const anchoDe = (t: typeof aparte[number]) => t.girada ? t.pieza.alto : t.pieza.ancho;
    const altoDe = (t: typeof aparte[number]) => t.girada ? t.pieza.ancho : t.pieza.alto;
    // Lo que mide el bloque de restos: lo necesita la segunda opción.
    expect(lona.largoRestos).toBe(Math.max(...aparte.map(t => t.x + 10 * (t.girada ? t.pieza.alto : t.pieza.ancho))) - lona.largo - 1500);
    const ids = cortes.filter(c => c.opcion === 'principal').flatMap(c => c.colocadas.filter(t=>!t.pieza.id.startsWith('stock-')).map(t=>t.pieza.id)).sort();
    expect(ids).toEqual(resultados.flatMap(r=>r.piezas.flatMap(p=>Array(p.cantidad).fill(p.id))).sort());
    // Apiladas sin hueco y sin la raya de abajo del todo, que es el borde del resto (Iván, 23/11/2026, AR2605694).
    const bordes = lona.entidades.lineas.filter(l=>l.capa==='DISCO1' && Math.min(l.x1,l.x2)>=lona.largo+1500);
    const pila = aparte.filter(t => t.pieza.clase === 'entrada').sort((a,b)=>a.y-b.y);
    const cachos = aparte.filter(t => t.pieza.clase === 'cacho');
    const techoEt = pila.at(-1)!.y + 10 * pila.at(-1)!.pieza.alto;
    // Los cachos, tumbados, encima de las E.T. y uno pegado al otro.
    expect(cachos.map(t => [t.x, t.y])).toEqual([[pila[0].x, techoEt], [pila[0].x + 10 * anchoDe(cachos[0]), techoEt]]);
    expect(pila[0].y).toBe(0);
    pila.slice(1).forEach((t,i)=>expect(t.y).toBe(pila[i].y+10*pila[i].pieza.alto));
    // Desde el 17/12/2026 la de abajo sí va, pero separada medio centímetro de cada lado: la máquina la ve suelta y
    // se puede borrar sin llevarse otras rayas; si se deja, ese medio centímetro se termina a mano (Iván).
    expect(bordes.filter(l=>l.y1===0 && l.y2===0).map(l=>[Math.min(l.x1,l.x2),Math.max(l.x1,l.x2)]))
      .toEqual([[pila[0].x+5, pila[0].x+10*pila[0].pieza.ancho-5]]);
    for (const t of aparte) {
      for (const y of [t.y, t.y+10*altoDe(t)].filter(y=>y>0)) {
        const rayas = bordes.filter(l=>l.y1===y && l.y2===y && Math.min(l.x1,l.x2)<t.x+10*anchoDe(t) && Math.max(l.x1,l.x2)>t.x);
        expect(rayas).toHaveLength(1);
        expect(Math.min(rayas[0].x1,rayas[0].x2)<=t.x && Math.max(rayas[0].x1,rayas[0].x2)>=t.x+10*anchoDe(t)).toBe(true);
      }
    }
    const plano = escribirPlanoPuertas({pedido,...stock,cabecera:{cliente:'PORTANOVA',tecnico:'IVÁN',revisor:'',fecha:'2026-11-19'}});
    expect(plano).toContain('CORTAR DE RESTOS');
    // Cotas del ancho y del alto totales de lo que se corta de restos.
    const altoPila = pila.reduce((s,t)=>s+t.pieza.alto,0) + altoDe(cachos[0]), anchoPila = Math.max(...pila.map(t=>t.pieza.ancho));
    const cotas = registrosDxf(plano).filter(r => r.tipo === 'DIMENSION' && valor(r, 3) === 'XERA 20');
    // El plano va en metros: el rollo empieza donde su cota vertical y las de restos van pasado su largo.
    const inicioRollo = Math.min(...cotas.map(r => Math.min(numero(r, 13), numero(r, 14))));
    const derechaRollo = inicioRollo + lona.largo / 1000;
    const deRestos = cotas.filter(r => Math.min(numero(r, 13), numero(r, 14)) > derechaRollo);
    expect(deRestos.map(r => Math.round(numero(r, 42) * 10) / 10).sort((a, b) => a - b)).toEqual([anchoPila, altoPila].sort((a, b) => a - b));
    const convertido=dxfACmt(archivo!.dxf,{sinTextos:true});
    expect(convertido.dudas).toEqual([]);
    expect(convertido.cmt).toBeTruthy();
    // El CMT usa puntos de 1/72 de pulgada y traslada el origen del dibujo.
    const puntos = convertido.objetos.filter(o => o.layer === 'DISCO1').flatMap(o => o.paths.flat());
    const derecha = Math.max(...puntos.map(p => p.x));
    const ox = derecha - lona.extensionDibujo! * 72/25.4;
    const oy = Math.min(...puntos.filter(p => Math.abs(p.x-derecha)<.1).map(p => p.y));
    for (const t of aparte) {
      for (const x of [t.x, t.x + anchoDe(t)*10]) for (const y of [t.y, t.y + altoDe(t)*10]) {
        expect(puntos.some(p => Math.abs((p.x-ox)*25.4/72-x)<.1 && Math.abs((p.y-oy)*25.4/72-y)<.1)).toBe(true);
      }
    }
  });
  it('coloca sobre los paños las E.T. que caben en el largo base y manda a restos lo más pequeño', () => {
    const p = puerta5639([60, 131, 191]);
    p.alto = 337;
    p.enrollable.T = 146;
    const c = generarCortePuertas(pedidoDe('AR2605639', p), stock).cortes.find(t => t.opcion === 'con-restos')!;
    expect(c.largo).toBe(3120);
    expect(c.colocadas.filter(t => t.pieza.clase === 'entrada' && !t.aparte)).toHaveLength(2);
    expect(c.colocadas.filter(t => t.aparte).map(t => t.pieza.clase)).toEqual(['entrada', 'cacho', 'cacho']);
  });
  it.each([[49, 3], [50, 0]])('tres E.T. de %i cm frente a medio rollo de 150 cm', (alto, apartes) => {
    const p = puerta5639([60, 131, 191]);
    p.enrollable.anchoEt = alto;
    const c = generarCortePuertas(pedidoDe('AR2605639', p), stock).cortes.find(t => t.opcion === (apartes ? 'con-restos' : 'principal'))!;
    expect(c.colocadas.filter(t => t.aparte)).toHaveLength(apartes);
  });
  it('mantiene en el rollo las tiras numerosas y completa huecos con stock', () => {
    const p=puerta5639([60, 131, 191, ...Array.from({length:19},(_,i)=>15+i*8)].sort((a,b)=>a-b));
    const c=generarCortePuertas(pedidoDe('AR2605639',p),stock).cortes[0];
    expect(c.colocadas.filter(t=>t.pieza.clase==='entrada')).toHaveLength(22);
    expect(c.colocadas.every(t=>t.x<c.largo)).toBe(true);
    expect(c.colocadas.some(t=>t.pieza.id.startsWith('stock-'))).toBe(true);
  });
  it('con todo dentro conserva el corte de una sola pieza de rollo', () => {
    const p=puerta5639([60,131,191]); p.alto=310; p.enrollable.T=119;
    const c=generarCortePuertas(pedidoDe('AR2605639',p),stock).cortes[0];
    expect(c.largo).toBe(3120);
    expect(c.colocadas.filter(t=>t.pieza.clase==='entrada')).toHaveLength(3);
    expect(c.extensionDibujo).toBeUndefined();
    // La colocación completa ya cabía en main. Se conservan entidades, posiciones y rótulos.
    expect(createHash('sha256').update(JSON.stringify(c)).digest('hex')).toBe('df2996083e09b6585f256ca3a543dc2ddeb0a124ac664f4fa041ff72ac36a3ee');
  });
});

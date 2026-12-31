import { sinEstiloImpresion } from '../domain/corteLona/dxfTestHelpers.js';
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { geometriaAlzado } from './alzado.ts';
import { calcularPuerta } from './calcular.ts';
import { generarCortePuertas } from './corte.ts';
import { cotasImpresionAraujo, presentarImpresionAraujo } from './cotasImpresionAraujo.ts';
import { escribirPlanoPuertas } from './plano.ts';
import { registrosDxf, numero, valor } from '../domain/corteLona/dxfTestHelpers.js';
import { araujo2391, araujo6255, araujo5365, araujo5733, araujo4292, araujo4373 } from './__fixtures__/araujo.ts';
import type { PedidoPuertas, Puerta } from './tipos.ts';
import type { LienzoEnrollable } from './planoEnrollable.ts';
import { entidadesDePieza } from './corteEnPlano.ts';

const pedido=(inputs:Puerta[]):PedidoPuertas=>({schemaVersion:1,kind:'puertas',orderCode:'AR2506255',elementos:inputs.map((input,i)=>({id:'p'+i,input}))});
describe('Correcciones de Iván: marcas y piezas independientes de Araujo',()=>{
  it('6255: la marca superior no lleva cota de 7 ni rótulo de E.T.; conserva la cota inferior de 7',()=>{
    const p=araujo6255(),g=geometriaAlzado(p,calcularPuerta(p)).grupos![0];
    const cuerpo=g.find(f=>f.tipo==='rect')!;
    if(cuerpo.tipo!=='rect')throw Error('Falta el cuerpo');
    const siete=g.filter(f=>f.tipo==='cota').filter(f=>f.valor===7);
    expect(siete).toHaveLength(1);
    expect(siete[0].y2).toBeCloseTo(cuerpo.y+cuerpo.alto);
    expect(g.filter(f=>f.tipo==='texto'&&f.lineas[0]==='E.T.')).toHaveLength(2);
  });
  it('2391: bolsas y cristales en dos filas, de A a B, con 80 cm entre muestras y dos cotas por pieza',()=>{
    const doc=pedido(araujo2391());
    const dxf=escribirPlanoPuertas({pedido:doc,cabecera:{cliente:'ARAUJO',tecnico:'IVÁN',revisor:'',fecha:'2026-11-05'}});
    const registros=registrosDxf(dxf),cotas=registros.filter(r=>r.tipo==='DIMENSION'&&valor(r,3)==='XERA 20');
    const filas=[[[293.5,35.4,0],[404.5,35.4,0]],[[94,39,4],[386,49,4]]];
    const techos:number[]=[];
    for(const fila of filas){
      const anchos=fila.map(([ancho])=>cotas.find(r=>Math.abs(numero(r,42)-ancho)<1e-6)!);
      anchos.forEach(r=>expect(r).toBeDefined());
      expect(numero(anchos[1],13)-numero(anchos[0],14)).toBeCloseTo(.8,5);
      const arriba=fila.map(([,alto,radio],i)=>numero(anchos[i],23)+(alto-radio)/100);
      expect(arriba[0]).toBeCloseTo(arriba[1],5);techos.push(arriba[0]);
      fila.forEach(([,alto,radio],i)=>{
        const ancho=anchos[i],x=numero(ancho,13),y=numero(ancho,23);
        // El escritor ancla las auxiliares de los cristales redondeados al inicio de sus tramos rectos; el de abajo, en el
        // orillo, empieza medio centímetro más adentro (Iván, 29/12/2026).
        const altura=cotas.find(r=>Math.abs(numero(r,42)-alto)<1e-6&&Math.abs(numero(r,13)-x-(radio&&radio+.5)/100)<1e-6&&Math.abs(numero(r,23)-y+radio/100)<1e-6);
        expect(altura).toBeDefined();
        expect(numero(altura!,10)).toBeLessThan(x);
        expect(numero(ancho,20)).toBeLessThan(y);
      });
    }
    expect(Math.abs(techos[0]-techos[1])).toBeGreaterThan(1);
    for(const material of ['LAC900 AMARILLO','TRANSP. 1000MI'])
      expect(registros.filter(r=>r.tipo==='MTEXT'&&valor(r,8)==='texto'&&valor(r,1)===material)).toHaveLength(1);
  });
  it.each([
    ['5365',araujo5365,'7e6e556562ba3ba3e8ab8027de768f241d71a6bbdc601ed8207d4e423dc3f831'],
    ['5733',araujo5733,'dfb2d81607dfa6912683e7548f28efb46f512fd9faf28faeb3b255d389da6573'],
    ['4292',araujo4292,'703bd9dcff349289a90e97077ac8c915ac3bffafbb136121a6d13e71deb47c96'],
    ['4373',araujo4373,'62a9910ac5e3dcfaab86b345be6185448387fbab2df89660dbb23c103b953b1e'],
    ['2391',araujo2391,'a3809ee8a2e930e57b23587e738bda2296c30f614498435fb959c3e10fdbac16'],
    ['6255',araujo6255,'aaa1e687f611038a0b288d9ca6ebf734187360e0572e190b36485f4a14585e0b'],
  ] as const)('%s: el resultado completo y el DXF de corte conservan la huella de b8c23c3',(_codigo,crear,huella)=>{
    const doc=pedido([crear()].flat());
    expect(createHash('sha256').update(JSON.stringify(generarCortePuertas(doc))).digest('hex')).toBe(huella);
  });
  it('6255: las cotas izquierdas miden del corte inferior a las marcas rojas y la cadena derecha une marcas',()=>{
    const p=araujo6255(),g=geometriaAlzado(p,calcularPuerta(p)).grupos![0];
    const rect=g.find(f=>f.tipo==='rect')!;
    if(rect.tipo!=='rect')throw Error('Falta el cuerpo');
    const marcas=g.filter(f=>f.tipo==='linea'&&f.clase==='puerta-marca').map(f=>f.tipo==='linea'?f.y1:0);
    const cotas=g.filter(f=>f.tipo==='cota');
    for(const medida of [72.7,162.7,300.4]){
      const c=cotas.find(c=>Math.abs(c.valor-medida)<1e-6)!;
      expect(c).toBeDefined();expect(c.y2).toBeCloseTo(rect.y+rect.alto);
      expect(marcas.some(y=>Math.abs(y-c.y1)<1e-6)).toBe(true);
    }
    for(const medida of [65.7,90,137.7]){
      const c=cotas.find(c=>Math.abs(c.valor-medida)<1e-6)!;
      expect(c).toBeDefined();
      expect(marcas.some(y=>Math.abs(y-c.y1)<1e-6)).toBe(true);
      expect(marcas.some(y=>Math.abs(y-c.y2)<1e-6)).toBe(true);
    }
  });
  it('6255: cuerpo, cabecera y bolsa conservan medidas; las muestras quedan horizontales, separadas y con cotas exteriores',()=>{
    const v=generarCortePuertas(pedido([araujo6255()]));
    expect(v.resultados[0].piezas.map(p=>[p.ancho,p.alto])).toEqual([[147,300],[147,9.4],[139.5,35.4]]);
    for(const original of v.cortes){
      const antes=JSON.stringify(original);
      const c=presentarImpresionAraujo(original);
      expect(JSON.stringify(original)).toBe(antes);
      expect(c.colocadas.every(t=>!t.girada)).toBe(true);
      const l:LienzoEnrollable={lineas:[],polilineas:[],textos:[],cotas:[],inserciones:[],sombreados:[],arcos:[],circulos:[]};
      cotasImpresionAraujo(l,c,0);
      for(const q of l.cotas.filter(q=>q.giro===90)){
        // La auxiliar sale del borde próximo: tampoco debe atravesar el interior de la muestra.
        expect(c.colocadas.some(t=>Math.abs(q.x1-(q.d>q.x1?t.x/10+t.pieza.ancho:t.x/10))<1e-6)).toBe(true);
      }
      for(const t of c.colocadas){
        const x=t.x/10,y=t.y/10,w=t.pieza.ancho,h=t.pieza.alto;
        expect(l.cotas.some(q=>Math.abs(q.valor-h)<1e-6&&q.giro===90)).toBe(true);
        expect(l.cotas.some(q=>q.valor===w&&q.giro===0)).toBe(true);
        for(const q of l.cotas)expect(q.giro===90?q.d<=x||q.d>=x+w:q.d<=y||q.d>=y+h).toBe(true);
      }
      for(const [i,t]of c.colocadas.entries())for(const otra of c.colocadas.slice(i+1))
        expect(otra.x-t.x-t.pieza.ancho*10).toBeGreaterThanOrEqual(1400);
    }
  });
  it.each([
    ['5365',araujo5365,'76cbff2cdb749a210fea5ce9f3fca838cf6e504202272ba1f210222527e432fe'],
    ['5733',araujo5733,'e3d4a4cbfa702c76c62f571425b374839bd0db1c050649756e8b35898d8b91a5'],
    ['4292',araujo4292,'b73b8587ac76081cbc71e292f7a38a0d6f5be0015ef341d9c1afc400ec13f551'],
    ['4373',araujo4373,'52de7fbac9b869a55c1d6985010271faa594491a50679c0435f6b4ac98876c7f'],
  ] as const)('%s: el corte, el alzado y el plano no impresos conservan la huella previa a esta revisión',(codigo,crear,huella)=>{
    const p=crear(),doc={...pedido([p]),orderCode:'AR260'+codigo};
    const datos=[generarCortePuertas(doc),[geometriaAlzado(p,calcularPuerta(p))],sinEstiloImpresion(escribirPlanoPuertas({pedido:doc,cabecera:{cliente:'ARAUJO',tecnico:'IVÁN',revisor:'',fecha:'2026-11-05'}}))];
    expect(createHash('sha256').update(JSON.stringify(datos)).digest('hex')).toBe(huella);
  });
  it('la presentación impresa conserva juntos los sacos de stock de los retales, sin dispersarlos entre muestras',()=>{
    const v=generarCortePuertas(pedido([araujo6255()]),{ofStockSacos:'0233011'});
    const original=v.cortes.find(c=>c.colocadas.some(t=>t.pieza.impresionAraujo))!;
    const c=presentarImpresionAraujo(original),stock=original.colocadas.filter(t=>t.pieza.id.startsWith('stock-'));
    expect(stock.length).toBeGreaterThan(0);
    expect(c.colocadas.filter(t=>t.pieza.id.startsWith('stock-'))).toEqual(stock);
    expect(c.largo).toBeLessThanOrEqual(original.largo+1470+1600);
  });
  it('2391: cada puerta tiene sus muestras de cristal y bolsa, incluso con la misma OF',()=>{
    const inputs=araujo2391();inputs[1].of=inputs[0].of;
    const v=generarCortePuertas(pedido(inputs));
    const auxiliares=v.cortes.filter(c=>c.colocadas.some(t=>t.pieza.clase==='cristal'||t.pieza.clase==='saco'));
    expect(auxiliares).toHaveLength(4);
    auxiliares.forEach(c=>{
      expect(new Set(c.colocadas.map(t=>t.pieza.id.split(':')[0])).size).toBe(1);
      expect(c.colocadas.every(t=>!t.girada)).toBe(true);
    });
    expect(auxiliares.filter(c=>c.colocadas[0].pieza.clase==='cristal').map(c=>c.colocadas[0].pieza.multiplicador).sort()).toEqual([1,2]);
    for(const c of auxiliares)for(const t of c.colocadas.filter(t=>t.pieza.clase==='cristal')){
      // La raya del orillo, 1 cm más corta: medio por cada lado (Iván, 29/12/2026).
      const e=entidadesDePieza(c,t,{cerrarOrillo:true}),p=t.pieza;
      expect(e.lineas.filter(q=>q.capa==='DISCO1').reduce((s,q)=>s+Math.hypot(q.x2-q.x1,q.y2-q.y1),0)).toBeCloseTo(2*(p.ancho+p.alto)-8*p.radio-1);
      expect(e.arcos).toHaveLength(4);
    }
  });
  it('2391: la envolvente completa de cada alzado deja al menos 150 cm antes de la siguiente puerta',()=>{
    const inputs=araujo2391(),doc=pedido(inputs);
    const dxf=escribirPlanoPuertas({pedido:doc,cabecera:{cliente:'ARAUJO',tecnico:'IVÁN',revisor:'',fecha:'2026-11-05'}});
    const textos=registrosDxf(dxf).filter(r=>r.tipo==='MTEXT'&&['A1','B1'].includes(valor(r,1)));
    const b=textos.find(t=>valor(t,1)==='B1')!;
    const g0=geometriaAlzado(inputs[0],calcularPuerta(inputs[0])),g1=geometriaAlzado(inputs[1],calcularPuerta(inputs[1]),'B');
    const local=g1.formas.find(f=>f.tipo==='texto'&&f.lineas[0]==='B1');
    if(local?.tipo!=='texto')throw Error('Falta B1');
    const dy=(numero(b,20)-100)*100+local.y;
    expect(-g0.vista.yMin-g0.vista.alto-(dy-g1.vista.yMin)).toBeGreaterThanOrEqual(150);
  });
  it('separa también un cristal alto de otra puerta cuando necesita girarse para caber en su rollo',()=>{
    const inputs=araujo2391(),t=inputs[0].araujo!.tramos[1];
    t.alto=220;t.ventanas=[{...t.ventanas[0],alto:145}];
    const v=generarCortePuertas(pedido(inputs));
    expect(v.avisos.filter(a=>a.nivel==='error')).toEqual([]);
    expect(v.archivo).not.toBeNull();
    const cristal=v.cortes.flatMap(c=>c.colocadas).find(t=>t.pieza.clase==='cristal'&&t.pieza.alto===149)!;
    expect(cristal.girada).toBe(true);
  });
});

import { createHash } from 'node:crypto';
import { corteHistorico } from './__fixtures__/corteHistorico.ts';
import express from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import { nuevaPuerta } from './calcular.ts';
import { generarCortePuertas } from './corte.ts';
import { registrarRutaPuertas } from './rutas.js';

const pedido = () => {
  const p = nuevaPuerta('PUERTAENR');
  Object.assign(p, { frente: 172, alto: 314, of: '0232309', cantidad: 1, color: 'AZUL 5002', rollo: 300, rolloSaco: 300, rolloCristal: 140, confirmada: true, ventanasConfirmadas: true });
  p.enrollable = { T: 123, D: 60, margen: 6, empates: [] };
  return { schemaVersion: 1, kind: 'puertas', orderCode: 'AR2604638', elementos: [{ id: 'puerta-a', input: p }] };
};
describe('Corte de puertas', () => {
  it('AR2604725: Iván, 01/12/2026, A2 no llega a medio rollo y sale de restos; el rollo se queda sin sacos', () => {
    const p = pedido();
    Object.assign(p.elementos[0].input, { frente: 474, alto: 430, of: '0232504', color: 'GRIS 7038' });
    p.elementos[0].input.enrollable = { T: 239, D: 60, margen: 11, empates: [], sacoPartido: true };
    p.elementos[0].input.entradas = [60, 131, 191, 241].map(altura => ({ altura, diametro: 30, largo: 474, alto: 8, huecos: [] }));
    p.orderCode = 'AR2604725';
    const calculado = generarCortePuertas(p, { ofStockSacos: '0230811' });
    const conStock = calculado.cortes;
    expect(conStock[0].largo).toBe(9480);
    expect(conStock[0].colocadas.some(t => t.aparte)).toBe(false);
    // Misma huella histórica de la puerta que comprueba sacos-regresion, al aislar el corte con restos.
    expect(createHash('sha256').update(corteHistorico(calculado).archivo.dxf, 'latin1').digest('hex'))
      .toBe('7b67feaa6b4b1426f075bf48c69c9c4a09d8404e23565b15fefec0b129b0522d');
    const lona = conStock.find(c => c.opcion === 'con-restos' && c.material === 'LAC900 GRIS 7038');
    // Opción 1 con A2 en el rollo (9,48 m). Opción 2 con A2 de restos y solo A1 en el rollo (4,74 m).
    expect(lona.largo).toBe(4740);
    expect(lona.colocadas.filter(k => k.pieza.nombre === 'Saco de stock')).toHaveLength(0);
    const aparte = lona.colocadas.filter(k => k.aparte);
    expect(aparte.map(k => k.pieza.nombre)).toEqual(['Paño inferior']);
    expect(aparte.every(k => k.x >= lona.largo + 1500)).toBe(true);
    // Ni en el transparente ni en el saco, y sin OF de stock no hay sacos.
    expect(conStock.filter(c => c.opcion !== 'principal' || !c.material.includes('GRIS')).flatMap(c => c.colocadas).some(k => k.pieza.nombre === 'Saco de stock')).toBe(false);
    expect(lona.largo).toBe(generarCortePuertas(p).cortes.find(c => c.opcion === 'con-restos' && c.material === 'LAC900 GRIS 7038').largo);
  });
  it('aprovecha el rollo como el corte a mano: AR2604638 gasta 172 cm de lona (paños con el frente a lo largo)', () => {
    const p = pedido();
    p.elementos[0].input.entradas = [{ altura: 60, diametro: 30, largo: 172, alto: 8, huecos: [] }];
    const lona = generarCortePuertas(p).cortes.find(c => c.material.includes('BLANCO') || c.material === 'LAC900 AZUL 5002');
    expect(lona.largo).toBe(1720);
  });
  it('AR2605134 (3 puertas de 212 × 360) mantiene los tres pares de paños y corta de restos las nueve E.T.', () => {
    const p = pedido();
    Object.assign(p.elementos[0].input, { frente: 212, alto: 360, cantidad: 3 });
    p.elementos[0].input.enrollable = { T: 169, D: 60, margen: 6, empates: [] };
    p.elementos[0].input.entradas = [60, 131, 191].map(altura => ({ altura, diametro: 30, largo: 212, alto: 8, huecos: [] }));
    const lona = generarCortePuertas(p).cortes.find(c => c.opcion === 'con-restos' && c.material === 'LAC900 AZUL 5002');
    expect(lona.colocadas.filter(k => k.pieza.clase === 'pano').every(k => !k.girada)).toBe(true);
    expect(lona.colocadas.filter(k => k.aparte && k.pieza.clase === 'entrada')).toHaveLength(9);
    expect(lona.largo).toBe(6500);
    // Iván, 22/10/2026: en el corte, A1 arriba y A2 debajo, como en el alzado (y es Y hacia arriba).
    const textos = lona.entidades.textos;
    const alturaDe = (codigo) => textos.filter(t => t.valor === codigo).map(t => t.y);
    expect(Math.min(...alturaDe('A1'))).toBeGreaterThan(Math.max(...alturaDe('A2')));
    const cachos = lona.colocadas.filter(k => k.pieza.clase === 'cacho');
    expect(cachos).toHaveLength(6);
    expect(cachos.every(k => k.x < lona.largo)).toBe(true);
  });
  it('mantiene códigos únicos a partir de la puerta 27', () => {
    const p=pedido(),input=p.elementos[0].input;
    p.elementos=Array.from({length:27},(_,i)=>({id:`puerta-${i}`,input:structuredClone(input)}));
    const textos=generarCortePuertas(p).cortes.flatMap(c=>c.entidades.textos).filter(t=>/^[A-Z]+1$/.test(t.valor));
    expect(new Set(textos.map(t=>t.valor)).size).toBe(27);
    expect(textos.some(t=>t.valor==='AA1')).toBe(true);
  });
  it('con dos puertas, los paños de cada una llevan su letra (A1, B1…), no la de la última', () => {
    const p = pedido();
    p.elementos.push({ id: 'puerta-b', input: structuredClone(p.elementos[0].input) });
    const textos = generarCortePuertas(p).cortes.flatMap(c => c.entidades.textos.map(t => t.valor));
    for (const codigo of ['A1', 'A2', 'B1', 'B2']) expect(textos).toContain(codigo);
  });
  it('los cristales iguales se dibujan una vez, aparte, con cuántos son dentro (Iván, 21/10/2026: se cortan de restos)', () => {
    const p = pedido();
    p.elementos[0].input.cantidad = 3;
    const r = generarCortePuertas(p);
    const cristal = r.cortes.find(c => c.material.includes('TRANSP'));
    expect(cristal.colocadas).toHaveLength(1);
    expect(cristal.entidades.textos.some(t => t.valor === 'X3')).toBe(true);
    // Una puerta sola: un cristal, sin multiplicador.
    const una = generarCortePuertas(pedido()).cortes.find(c => c.material.includes('TRANSP'));
    expect(una.colocadas).toHaveLength(1);
    expect(una.entidades.textos.some(t => /^Xd/.test(t.valor))).toBe(false);
  });

  it('genera un DXF 2004 con capas del bot y materiales apilados', () => {
    // 19/11/2026: con las E.T. del ventanal; sin ellas el corte ya no se genera (ET_FALTA).
    const p = pedido(); p.elementos[0].input.entradas = [131, 191].map(altura => ({ altura, diametro: 30, largo: 172, alto: 8, huecos: [] }));
    const r = generarCortePuertas(p);
    expect(r.archivo?.dxf).toContain('AC1018');
    expect(r.archivo?.dxf).toContain('0232309');
    expect(r.archivo?.dxf).toMatch(/\r\nEOF\r\n/);
    // Lona, cristal y saco; y la alternativa del saco en dos (Iván, 06/11/2026).
    expect(r.cortes).toHaveLength(4);
    for (const c of r.cortes) for (const x of c.colocadas) {
      expect(x.y).toBeGreaterThanOrEqual(0);
      expect(x.y + (x.girada ? x.pieza.ancho : x.pieza.alto)*10).toBeLessThanOrEqual(c.anchoRollo+0.01);
    }
    // Iván, 22/10/2026: las puertas se cortan siempre por el revés; va una vez al principio de cada material,
    // como el DERECHO de remolques, y no en cada pieza. Desde el 26/10/2026, solo en la lona de los paños: el saco y el
    // cristal, sin REVÉS (Iván).
    expect(r.archivo?.entidades.textos.filter(x => x.valor === 'CORTAR POR EL REVÉS' && !x.centrado)).toHaveLength(1);
    expect(r.archivo?.entidades.textos.some(x => x.valor.includes('DERECHO'))).toBe(false);
    expect(r.archivo?.entidades.lineas.some(x => x.y1 > 4000)).toBe(true);
    const textosPieza = r.cortes.flatMap(c => c.entidades.textos).filter(t => t.centrado);
    expect(textosPieza.some(t => t.valor === 'A1' && t.h === 200)).toBe(true);
    expect(textosPieza.some(t => t.valor === 'A2' && t.h === 200)).toBe(true);
    expect(textosPieza.some(t => t.valor.includes('CACHO'))).toBe(true);
    expect(textosPieza.some(t => t.valor.includes('SACO'))).toBe(true);
    expect(textosPieza.some(t => t.valor.includes('CRISTAL'))).toBe(true);
    expect(textosPieza.some(t => t.valor.includes('REVÉS'))).toBe(false);
    expect(textosPieza.some(t => t.valor === '0232309' && t.h === 200)).toBe(true);
  });
  it('AR2605220: Iván, 01/12/2026, A2 sale de restos y el rollo se queda con A1, sin sacos', () => {
    const p = pedido();
    Object.assign(p.elementos[0].input, { frente: 366, alto: 410, of: '0233291', color: 'AZUL 5010' });
    p.elementos[0].input.enrollable = { T: 229, D: 60, margen: 8, empates: [] };
    p.elementos[0].input.entradas = [50, 121, 181, 231].map(altura => ({ altura, diametro: 30, largo: 366, alto: 8, huecos: [] }));
    const lona = generarCortePuertas(p, { ofStockSacos: '0230811' }).cortes.find(c => c.opcion === 'con-restos' && c.material === 'LAC900 AZUL 5010');
    // Antes 7,32 m con seis trozos de saco encima de A2.
    expect(lona.largo).toBe(3660);
    expect(lona.colocadas.filter(k => k.pieza.id.startsWith('stock-'))).toHaveLength(0);
    expect(lona.colocadas.filter(k => k.aparte).map(k => k.pieza.nombre)).toEqual(['Paño inferior']);
    // Los cachos siguen pegados, compartiendo el corte.
    const cachos = lona.colocadas.filter(k => k.pieza.clase === 'cacho');
    expect(cachos[0].y).toBe(cachos[1].y);
    expect(cachos[1].x).toBe(cachos[0].x + 10 * (cachos[0].girada ? cachos[0].pieza.alto : cachos[0].pieza.ancho));
  });
  it('sin OF dibuja SIN OF y no crea archivo ni aun con un pedido identificado', () => {
    const p=pedido(); p.elementos[0].input.of='';
    const r=generarCortePuertas(p);
    expect(r.archivo).toBeNull();
    expect(r.cortes.flatMap(c=>c.entidades.textos).some(t=>t.valor.includes('SIN OF'))).toBe(true);
  });
  it('no coloca piezas que no caben ni genera archivo con incongruencias', () => {
    const p=pedido(); p.elementos[0].input.rolloCristal=30;
    const r=generarCortePuertas(p);
    expect(Boolean(r.archivo)).toBe(false);
    expect(r.avisos.some(a=>a.codigo==='NO_CABE')).toBe(true);
    expect(r.cortes.every(c=>c.colocadas.every(x=>Math.min(x.pieza.ancho,x.pieza.alto)*10<=c.anchoRollo))).toBe(true);
  });
  it('mantiene curva CUTTER, rotulador y cortes sin duplicados', () => {
    const p=pedido(); const puerta=p.elementos[0].input;
    puerta.modelo='PUERTAUTO'; puerta.ventanas=[{x:40,y:50,ancho:40,alto:30,radio:2,radioCristal:4}];
    const r=generarCortePuertas(p);
    const entidades=r.cortes.flatMap(c=>c.entidades.arcos);
    expect(entidades.filter(a=>a.capa==='CUTTER')).toHaveLength(8);
    // Por corte: el saco entero y su alternativa en dos son cortes distintos y pueden compartir una raya (06/11/2026).
    const lineas=r.cortes.flatMap(c=>c.entidades.lineas.map(l=>JSON.stringify([c.material,c.opcion,l])));
    expect(new Set(lineas).size).toBe(lineas.length);
    expect(r.archivo?.dxf).toContain('ROTULADOR');
  });
});

let servidor;
afterEach(async () => { vi.restoreAllMocks(); if(servidor) await new Promise(resolve=>servidor.close(()=>resolve())); });
describe('POST /api/puertas/corte/vista-previa', () => {
  async function post(body) {
    const app=express(); app.use(express.json()); registrarRutaPuertas(app);
    servidor=app.listen(0,'127.0.0.1');
    await new Promise(resolve=>servidor.once('listening',resolve));
    const address=servidor.address();
    if(!address || typeof address==='string') throw new Error('Servidor de prueba sin puerto.');
    return fetch(`http://127.0.0.1:${address.port}/api/puertas/corte/vista-previa`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  }
  it('solo devuelve geometría en memoria, sin DXF ni escrituras', async () => {
    const escribir=vi.spyOn(fs,'writeFile'); const mkdir=vi.spyOn(fs,'mkdir');
    const p=pedido(); p.elementos[0].input.of='';
    const respuesta=await post(p); const r=await respuesta.json();
    expect(respuesta.status).toBe(200); expect(respuesta.headers.get('cache-control')).toBe('no-store');
    expect(r.sinOf).toEqual(['puerta-a']); expect(r.cortes.length).toBeGreaterThan(0);
    expect(JSON.stringify(r)).not.toMatch(/AC1018|"archivo"|"dxf"/);
    expect(escribir).not.toHaveBeenCalled(); expect(mkdir).not.toHaveBeenCalled();
  });
  // Iván, 26/11/2026: el panel Corte del formulario enseña lo que irá en el corte real, el recuadro CORTE del plano
  // que escribe la web, con sus cotas y en su orden; no el dibujo suelto de cada rollo.
  it('devuelve el corte del plano que escribiría la web, con cotas', async () => {
    const r=await (await post(pedido())).json();
    expect(r.cortesPlano.length).toBeGreaterThan(0);
    expect(r.cortesPlano[0].vista.length).toBeGreaterThan(0);
    expect(r.cortesPlano[0].cotas.length).toBeGreaterThan(0);
    expect(r.cortesPlano[0].medidasMm.ancho).toBeGreaterThan(0);
  });
  it.each([{}, {elementos:'mal'}, { ...pedido(), elementos: [{id:'x',input:{modelo:'otro'}}] }, { ...pedido(), elementos:Array(51).fill(pedido().elementos[0]) }])('rechaza estructuras inválidas sin calcular (%j)', async body=>{
    expect((await post(body)).status).toBe(400);
  });
});

// Iván, 16/12/2026: en el taller ya no quieren nunca la raya del borde del rollo, tampoco en sacos y cristales.
describe('Ningún corte lleva raya sobre el orillo', () => {
  const sobreOrillo = c => c.entidades.lineas.filter(l => ['DISCO1', 'DISCO2', 'CUTTER'].includes(l.capa)
    && Math.abs(l.y1 - l.y2) < .01 && (Math.abs(l.y1) < .01 || Math.abs(l.y1 - c.anchoRollo) < .01) && Math.max(l.x1, l.x2) <= c.largo + .01);
  it.each([['sin sacos de stock', {}], ['con sacos de stock', { ofStockSacos: '0230811' }]])('AR2604638 %s: lona, sacos y cristal', (_, opciones) => {
    const p = pedido();
    p.elementos[0].input.enrollable.sacoPartido = true;
    const { cortes } = generarCortePuertas(p, opciones);
    for (const clase of ['pano', 'saco', 'cristal']) expect(cortes.some(c => c.colocadas.some(t => t.pieza.clase === clase)), clase).toBe(true);
    for (const c of cortes) expect(sobreOrillo(c), `${c.material} · ${c.opcion}`).toEqual([]);
  });
});

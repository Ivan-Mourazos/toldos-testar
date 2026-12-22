import { expect, it } from 'vitest';
import { generarCorteLona } from './index.js';
import { archivoCorte } from './opcionesArchivo.js';
import { pedidoVariasTelas, blanca } from './fixtures/variasTelas.js';
import { anchoArial } from './texto.js';

it('apila en un solo DXF cada tela, sin pisar líneas ni textos ni alterar medidas o rótulos', () => {
  const resultado = generarCorteLona(pedidoVariasTelas(), { ofStockSacos: '0230811' });
  const originales = structuredClone(resultado.cortes);
  const archivo = archivoCorte(resultado.cortes, 'AR2604784');
  expect(archivo.filename).toBe('AR2604784.dxf');
  // Orden: cada tela con todo en el rollo y, si tiene alternativa, la de restos justo después.
  const grupos = originales.conSacos.flatMap(c => {
    const separado = originales.trozoSeparado?.find(o => o.codigoTela === c.codigoTela && o.anchoRollo === c.anchoRollo);
    return separado ? [[c, 'OPCIÓN 1 · TODO EN EL ROLLO'], [separado, 'OPCIÓN 2 · CON RESTOS']] : [[c, null]];
  });
  // Iván, 22/12/2026: el cuerpo tiene un paño que puede salir de un resto; la bamba blanca, sola, no tiene opciones.
  expect(grupos.filter(([, etiqueta]) => etiqueta)).toHaveLength(2);
  const alcance = t => t.giro ? anchoArial(t.valor, t.h) : t.h;
  let linea = 0, texto = 0, techoAnterior = -1000;
  for (const [grupo, etiqueta] of grupos) {
    const ls = archivo.dibujo.lineas.slice(linea, linea + grupo.dibujo.lineas.length);
    const ts = archivo.dibujo.textos.slice(texto, texto + grupo.dibujo.textos.length);
    const dy = ls[0].y1 - grupo.dibujo.lineas[0].y1;
    expect(ls).toEqual(grupo.dibujo.lineas.map(l => ({ ...l, y1: l.y1 + dy, y2: l.y2 + dy })));
    expect(ts).toEqual(grupo.dibujo.textos.map(t => ({ ...t, y: t.y + dy })));
    const suelo = Math.min(dy, ...ls.flatMap(l => [l.y1, l.y2]), ...ts.map(t => t.y - alcance(t)));
    expect(suelo - techoAnterior).toBeGreaterThanOrEqual(1000);
    techoAnterior = Math.max(dy + grupo.anchoRollo, ...ls.flatMap(l => [l.y1, l.y2]), ...ts.map(t => t.y + alcance(t)));
    linea += ls.length;
    texto += ts.length;
    if (etiqueta) {
      for (const valor of [etiqueta, 'CORTAR SOLO UNA DE LAS DOS OPCIONES']) {
        const rotulo = archivo.dibujo.textos[texto++];
        expect(rotulo.valor).toContain(valor);
        expect(rotulo.y).toBeGreaterThan(techoAnterior);
        techoAnterior = rotulo.y + rotulo.h;
      }
    }
  }
  expect(archivo.dibujo.lineas).toHaveLength(linea);
  expect(archivo.dibujo.textos).toHaveLength(texto);
  expect(resultado.cortes).toEqual(originales);
});

it('un pedido de dos toldos con colores y OF distintos da un solo DXF con los dos', () => {
  const order = pedidoVariasTelas();
  order.sameFabric = false;
  Object.assign(order.awnings[0], { fabric: order.fabric, width: 494, projection: 150, valanceFabric: '' });
  order.awnings.push({ ...order.awnings[0], id: 'blanco', of: '0232569', fabric: blanca });
  const { cortes } = generarCorteLona(order, { ofStockSacos: '0230811' });
  const archivo = archivoCorte(cortes, order.orderCode);
  expect(archivo.filename).toBe(`${order.orderCode}.dxf`);
  for (const valor of ['AZUL 5010', 'BLANCO 9016', '0232568', '0232569', 'A BAMBA', 'B BAMBA', 'REVÉS']) expect(archivo.dxf).toContain(valor);
});

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { altoFilaDespiece, HojaEstructura, repartirDespiece } from './HojaEstructura';
import { contarPaginas, HojasTelas } from './HojaTelas';
import type { FilaDespiece, HojaEstructuraDatos, HojaTelasDatos } from './tipos';

const pieza = (num: number, name: string, reference: string, length = '—', bold = false): FilaDespiece => ({ num: String(num), name, reference, units: '1', length, bold });
// El Arzúa de las pruebas del dominio: 11 filas, un accesorio y sin observaciones.
const ejemplo: HojaEstructuraDatos = {
  kind: 'estructura',
  structureIndex: 0,
  header: { of: '0230194', orderCode: 'AR2603332', customer: 'CLIENTE', technician: 'IVÁN', reviewer: '—', date: '02/10/2026', letter: 'A', model: 'ARZÚA PRO', device: 'MOTOR' },
  despiece: [
    pieza(1, 'JUEGO SOPORTE AROND', 'SOPAR350BL16'),
    pieza(2, 'TUBO DE ENROLLE P801', 'TURA80HG400C', '327,2', true),
    pieza(3, 'CASQUILLO PUNTA', 'CASPUNCEJE78MM'),
    pieza(4, 'TUBO DE CARGA EVO 80', 'PEVO80BL16500C', '327,2', true),
    pieza(5, 'KIT TAPONES EVO 80', 'TAPONEVO8BL16'),
    pieza(6, 'JUEGO DE BRAZOS ONYX', 'BONYXBL16225C', '225', true),
    pieza(7, 'JUEGO DE TERMINALES', 'TERMINEVOBL16'),
    pieza(8, 'RUEDA MOTRIZ A P-801 MECANIZADA', 'RUEDAMOT801MEC'),
    pieza(9, 'MOTOR SOMFY SUNILUS 55/17 IO', 'SUNILUSIO55//17', '—', true),
    pieza(10, 'CORONA ADAPTADA LT60 P-801', 'CORONALT60'),
    pieza(11, 'SOPORTE UNIVERSAL HIPRO', 'SOPORTEUNVHIPRO')
  ],
  rowsPerPage: 28,
  accessories: [{ name: 'MANDO SITUO 1 IO PURE', reference: 'SITUOIO1PURE', units: '1' }],
  anchoring: { name: 'NO INDICADO', reference: '—', units: '—' },
  partida: [['FRENTE', '337'], ['SALIDA TOLDO', '225'], ['UNIDADES', '1']],
  valid: true,
  detalles: [['LACADO', 'BLANCO'], ['DISPOSITIVO', 'MOTOR'], ['POSICIÓN MOTOR', 'M.F.DER'], ['COLOCACIÓN TOLDO', 'FRONTAL']],
  tela: [['TELA', '326,2'], ['SALIDA PAÑO', '300'], ['PAÑO', '9,0 ML']],
  notes: '',
  footer: 'Toldo A · Estructura'
};
const telas: HojaTelasDatos = {
  kind: 'telas',
  planIndex: 0,
  header: { of: '0230194', orderCode: 'AR2603332', customer: 'CLIENTE', technician: 'IVÁN', reviewer: '—', date: '02/10/2026', title: 'PLANTEAMIENTO DE TELAS' },
  diagramTitle: 'ARZÚA PRO',
  rotulacion: { tela: 'NO', bamba: 'NO' },
  datos: { material: 'ACR NEGRO 2170 :120 AN', curva: 'RECTA', remate: '—' },
  rows: [{ letter: 'A', fabricWidth: '326,2', dropLabel: 'SALIDA', fabricDrop: '300,0', units: '1', line: '' }],
  total: { label: 'ACRILI2170P120', amount: '9,0 ML' },
  notes: '',
  footer: 'Planteamiento de telas'
};
const pintar = (datos: HojaEstructuraDatos) => renderToStaticMarkup(<HojaEstructura datos={datos} onLista={() => {}} onError={() => {}} />);

describe('HojaEstructura', () => {
  it.each([1, 3, 8])('ajusta el recuadro a %i comentarios y deja crecer las filas', (cantidad) => {
    const notes = Array.from({ length: cantidad }, (_, i) => `COMENTARIO ${i + 1}`).join('\n');
    const requerido = 20 + cantidad * 15.65;
    const [pagina] = repartirDespiece({ ...ejemplo, despiece: ejemplo.despiece.slice(0, 6), notes }, requerido);
    expect(pagina.alto).toBeGreaterThan(9.7);
    expect(pagina.alto).toBeLessThanOrEqual(17);
    expect(pagina.notas.x).toBe(14);
    expect(pagina.notas.h).toBeCloseTo(requerido, 1);
    expect(pintar({ ...ejemplo, notes }).split('aria-hidden="true"')[0].match(/class="telas-comentario"/g)).toHaveLength(cantidad);
  });

  it('con 28 piezas mantiene el suelo y continúa las notas que exceden el hueco', () => {
    const datos = { ...ejemplo, despiece: Array.from({ length: 28 }, (_, i) => pieza(i + 1, 'PIEZA', 'REF')),
      notes: Array.from({ length: 8 }, (_, i) => `COMENTARIO ${i}`).join('\n') };
    const [pagina] = repartirDespiece(datos, 150);
    expect(pagina.alto).toBe(8);
    expect(pagina.notas.x).toBe(14);
    expect(pagina.notas.h).toBeLessThan(150);
    const [iris] = repartirDespiece({ ...datos, diagramBox: { x: 417.28, y: 245, width: 164, height: 150.53 } }, 150);
    expect(iris.alto).toBe(pagina.alto);
    expect(iris.notas).toEqual(pagina.notas);
    expect(repartirDespiece({ ...datos, notes: '' })[0].alto).toBe(altoFilaDespiece(28, false, 1, false));
  });

  it.each([null, { name: 'NO INDICADO', reference: '—', units: '—' }, { name: 'QUÍMICO', reference: '', units: '1' }])('omite el anclaje no indicado: %j', (anchoring) => {
    const html = pintar({ ...ejemplo, anchoring });
    expect(html).not.toContain('SISTEMA DE ANCLAJE');
    expect(html).not.toContain('NO INDICADO');
  });

  it.each([2, 5, 10])('IRIS reserva las %i líneas medidas sin bajar de 8 pt', (lineas) => {
    const datos = { ...ejemplo, diagramBox: { x: 417.28, y: 245, width: 164, height: 150.53 },
      despiece: Array.from({ length: 23 }, (_, i) => pieza(i + 1, 'PIEZA', 'REF')), notes: 'COMPROBAR' };
    const requerido = 19.75 + lineas * 7.8;
    const [pagina] = repartirDespiece(datos, requerido);
    expect(pagina.alto).toBeGreaterThanOrEqual(8);
    expect(pagina.notas.x).toBe(14);
    if (lineas <= 5) expect(pagina.notas.h).toBeCloseTo(requerido, 1);
    else expect(pagina.notas.h).toBeLessThan(requerido);
    const [sinAnclaje] = repartirDespiece({ ...datos, anchoring: null }, requerido);
    const [conAnclaje] = repartirDespiece({ ...datos, anchoring: { name: 'QUÍMICO', reference: 'ANCLA', units: '1' } }, requerido);
    expect(conAnclaje.alto).toBeLessThanOrEqual(sinAnclaje.alto);
    expect(pintar({ ...datos, anchoring: { name: 'QUÍMICO', reference: 'ANCLA', units: '1' } })).toContain('SISTEMA DE ANCLAJE');
  });
  it('IRIS deja el dibujo libre a la derecha y mantiene las observaciones a la izquierda', () => {
    const html = pintar({ ...ejemplo, diagramBox: { x: 417.28, y: 245, width: 164, height: 150.53 },
      despiece: Array.from({ length: 16 }, (_, i) => pieza(i + 1, 'PIEZA', 'REF')),
      notes: 'COMPROBAR ESCUADRA' });
    expect(html.match(/class="estructura-pagina"/g)).toHaveLength(1);
    expect(html).toContain('data-estructura-escuadrado=""');
    expect(html).toContain('estructura-valido-compacto');
    expect(html).toMatch(/left:14pt;top:[^;]+;width:395.28pt;[^>]*.*?OBSERVACIONES/s);
    expect(pintar(ejemplo)).not.toContain('data-estructura-escuadrado');
  });

  it('IRIS con 28 piezas aprovecha el hueco liberado por el anclaje sin indicar', () => {
    const html = pintar({ ...ejemplo, diagramBox: { x: 417.28, y: 245, width: 164, height: 150.53 },
      despiece: Array.from({ length: 28 }, (_, i) => pieza(i + 1, 'PIEZA', 'REF')), notes: 'COMPROBAR ESCUADRA' });
    expect(html).toContain('OBSERVACIONES');
    expect(html).toContain('data-estructura-escuadrado');
  });

  it('cabecera con OF, pedido, la letra del toldo, el modelo y el dispositivo', () => {
    const html = pintar(ejemplo);
    for (const texto of ['OF:', '0230194', 'Nº PEDIDO:', 'AR2603332', 'TOLDO A', 'ARZÚA PRO', 'MOTOR']) expect(html).toContain(texto);
    expect(html).toContain('data-hoja-telas=""');
    expect(html.match(/class="estructura-pagina"/g)).toHaveLength(1);
  });

  it('despiece con las palabras enteras en la cabecera y la longitud con coma', () => {
    const html = pintar(ejemplo);
    expect(html).toContain('TUBO DE ENROLLE P801');
    expect(html).toContain('327,2');
    expect(html).toContain('>UNIDADES<');
    expect(html).toContain('>LONGITUD<');
    expect(html).not.toContain('UNID.');
    expect(html).not.toContain('LONGIT.');
  });

  it('accesorios y anclaje sin número de fila', () => {
    const html = pintar({ ...ejemplo, anchoring: { name: 'QUÍMICO', reference: 'ANCLA', units: '1' } });
    expect(html).toContain('MANDO SITUO 1 IO PURE');
    expect(html).toContain('QUÍMICO');
    for (const numero of ['>21<', '>22<', '>23<', '>25<']) expect(html).not.toContain(numero);
  });

  it('solo las filas de accesorios que traen algo; sin ninguno, una fila con «—»', () => {
    expect(pintar(ejemplo).match(/data-accesorio=""/g)).toHaveLength(1);
    const dos = pintar({ ...ejemplo, accessories: [...ejemplo.accessories, { name: 'SENSOR EOLIS 3D', reference: 'EOLIS3D', units: '1' }] });
    expect(dos.match(/data-accesorio=""/g)).toHaveLength(2);
    const html = pintar({ ...ejemplo, accessories: [] });
    expect(html.match(/data-accesorio=""/g)).toHaveLength(1);
    expect(html).toMatch(/data-accesorio="".*?>—<.*?>—<.*?>—</s);
  });

  it('sin observaciones no hay recuadro; con ellas, sí', () => {
    expect(pintar(ejemplo)).not.toContain('OBSERVACIONES');
    const html = pintar({ ...ejemplo, notes: 'COMPROBAR ANCLAJE' });
    expect(html).toContain('OBSERVACIONES');
    expect(html).toContain('COMPROBAR ANCLAJE');
  });

  it('un cálculo que no vale pinta REVISAR', () => {
    expect(pintar(ejemplo)).toContain('VÁLIDO');
    const html = pintar({ ...ejemplo, valid: false });
    expect(html).toContain('REVISAR');
    expect(html).not.toContain('VÁLIDO');
  });

  it('un despiece largo sigue en otra página: accesorios y anclaje solo en la última', () => {
    const despiece = Array.from({ length: 30 }, (_, i) => pieza(i + 1, `PIEZA ${i + 1}`, `REF${i + 1}`));
    const html = pintar({ ...ejemplo, despiece, anchoring: { name: 'QUÍMICO', reference: 'ANCLA', units: '1' } });
    const paginas = html.split('class="estructura-pagina"').slice(1);
    expect(paginas).toHaveLength(2);
    expect(paginas[0]).toContain('Estructura · 1/2');
    expect(paginas[1]).toContain('Estructura · 2/2');
    expect(paginas[0]).toContain('PIEZA 28<');
    expect(paginas[0]).not.toContain('PIEZA 29<');
    expect(paginas[1]).toContain('PIEZA 29<');
    expect(paginas[0]).not.toContain('ELEMENTOS ACCESORIOS');
    expect(paginas[0]).not.toContain('SISTEMA DE ANCLAJE');
    expect(paginas[1]).toContain('ELEMENTOS ACCESORIOS');
    expect(paginas[1]).toContain('SISTEMA DE ANCLAJE');
    // La columna derecha va en todas.
    expect(paginas[0]).toContain('DATOS DE PARTIDA');
    expect(paginas[1]).toContain('DATOS DE PARTIDA');
  });

  it('con una sola página el pie no lleva «1/1»', () => {
    expect(pintar(ejemplo)).toContain('>Toldo A · Estructura<');
  });

  it('las tablas de la derecha dan 70,5 pt a la etiqueta y 93,5 pt al valor para que quepan lacados largos', () => {
    const html = pintar({
      ...ejemplo,
      detalles: [['LACADO', 'ROJO VINO BRILLO 3005'], ...ejemplo.detalles.slice(1)]
    });
    expect(html).toMatch(/width:70\.5pt;[^>]*><span[^>]*>LACADO<\/span>/);
    expect(html).toMatch(/width:93\.5pt;[^>]*><span[^>]*>ROJO VINO BRILLO 3005<\/span>/);
  });
});

describe('altoFilaDespiece', () => {
  it('las filas crecen hasta 17 pt antes de reservar las notas medidas', () => {
    expect(altoFilaDespiece(11, true)).toBe(17);
    expect(altoFilaDespiece(11, false)).toBe(17);
  });

  it('con muchas filas se estrechan para que quepan', () => {
    expect(altoFilaDespiece(28, true)).toBeLessThan(9.7);
    expect(altoFilaDespiece(28, true)).toBeGreaterThan(6);
  });

  it('menos de seis filas cuentan como seis', () => {
    expect(altoFilaDespiece(1, false, 30)).toBe(altoFilaDespiece(6, false, 30));
    expect(altoFilaDespiece(6, false, 30)).toBeLessThan(17);
  });
});

describe('HojasTelas con hojas de los dos tipos', () => {
  it('pinta la de estructura y la de telas, en ese orden, cada una con su marca', () => {
    const html = renderToStaticMarkup(<HojasTelas hojas={[ejemplo, telas]} onLista={() => {}} onError={() => {}} />);
    expect(html.match(/data-hoja-telas=""/g)).toHaveLength(2);
    expect(html.indexOf('class="estructura-pagina"')).toBeGreaterThan(-1);
    expect(html.indexOf('class="estructura-pagina"')).toBeLessThan(html.indexOf('class="telas-pagina"'));
    expect(html).toContain('PAÑO TOTAL NECESARIO');
  });

  it('cuenta las páginas de los dos tipos', () => {
    const selectores: string[] = [];
    const hoja = (paginas: number) => ({ querySelectorAll: (selector: string) => { selectores.push(selector); return { length: paginas }; } });
    const raiz = { querySelectorAll: () => [hoja(2), hoja(1)] } as unknown as ParentNode;
    expect(contarPaginas(raiz)).toEqual([2, 1]);
    expect(selectores).toEqual(['.telas-pagina, .estructura-pagina', '.telas-pagina, .estructura-pagina']);
  });
});

// Iván, 05/11/2026: con un despiece largo, que se vea que sigue en otra hoja.
describe('despiece en varias hojas', () => {
  it('avisa en cada hoja que no es la última de que el despiece sigue', () => {
    const largo = { ...ejemplo, notes: '', despiece: Array.from({ length: 30 }, (_, i) => pieza(i + 1, `PIEZA ${i + 1}`, `REF${i + 1}`)), rowsPerPage: 28 };
    const paginas = repartirDespiece(largo);
    expect(paginas.map((p) => p.sigue)).toEqual(['EL DESPIECE SIGUE EN LA HOJA SIGUIENTE (1/2)', '']);
    expect(renderToStaticMarkup(<HojaEstructura datos={largo} onLista={() => {}} onError={() => {}} />)).toContain('EL DESPIECE SIGUE EN LA HOJA SIGUIENTE (1/2)');
  });
});

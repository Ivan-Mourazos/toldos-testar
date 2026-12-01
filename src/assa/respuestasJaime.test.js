import { expect, it } from 'vitest';
import { prepararLote } from './lote.js';

export function loteJaime(codigo, descripcion, cantidad = 5) {
  const fecha = '2026-09-26';
  const linea = {
    IDOrderLine: 'linea-jaime', NumLine: 2, CodOrder: 'AR.26.04400', of_: '0232003',
    CodArticle: codigo.startsWith('D00') ? codigo : 'H0K' + codigo,
    descripcion, cantidad, entregaSolicitada: fecha,
  };
  return prepararLote(fecha, [linea], {}, undefined, { palets: { [linea.IDOrderLine]: 3 } });
}

function piezasPorMaterial(lote) {
  expect(lote.lineas[0].estado).toBe('validado');
  expect(lote.programas.every(p => p.anchoOcupadoMm <= p.anchoRolloMm)).toBe(true);
  for (const fila of lote.cortador) {
    expect(fila).toMatchObject({ cuadra: true, unidades: fila.pedidas, palet: 3 });
  }
  return Object.fromEntries(lote.cortador.map(f => [f.material, f.unidades]));
}

it.each([
  ['410129-0003', 'TOP CURTAIN TWP 300X300X2500', 2500, 1000, 6, 850],
  ['410129-0105', 'PLANE TWP OBEN 300X400X2500 SCHWARZ SCHWARZ', 2500, 1200, 6, 950],
  ['410129-0005', 'PLANE TWP OBEN 300X300X300', 3000, 1000, 8, 850],
  ['410129-0211', 'Top PVC WB300XWT200X2200 black', 2200, 800, 5, 675],
])('corta el cuerpo, dos tapas y el frente de %s', (codigo, descripcion, largo, alto, agujeros, y) => {
  const lote = loteJaime(codigo, descripcion, 1);
  expect(piezasPorMaterial(lote)).toEqual({ 'PLASTEL 8800 TE62 negra': 3, 'Lona 3 mm': 1 });
  expect(lote.lineas[0]).toMatchObject({ corteMm: [largo, alto], fuentePlantilla: { fichero: 'OK410129.dwg' } });
  const cuerpo = lote.programas.find(p => p.nombrePiezas.includes('cuerpo'));
  expect(cuerpo.entidades.circulos).toHaveLength(agujeros);
  expect(cuerpo.entidades.circulos.every(c => c.capa === 'CUTTER' && c.r === 20 && c.y === y)).toBe(true);
  const frente = lote.programas.find(p => p.material === 'Lona 3 mm');
  expect(frente).toMatchObject({ largoMm: largo, anchoOcupadoMm: 300 });
});

it.each([
  ['410143-0003', 'PLANE PWP OBEN TWB400xTWT300xB3100 OP=700', 3100, 1100, 7, 400, 675],
  ['410143-0004', 'PLANE TWP OBEN TWB300XTWT300XB2850 OP=700 PVC BLACK 2MM REINFORCED', 2850, 1000, 6, 300, 675],
  ['410143-0005', 'PLANE SC IN COMPLETE WIDTH WB300XWT300XB3000 OP=400 PVC BLACK, 2MM REINFORCED', 3000, 1000, 7, 300, 375],
])('corta con la abertura del maestro y las herramientas acordadas de %s', (codigo, descripcion, largo, alto, agujeros, hombro, frenteAlto) => {
  const lote = loteJaime(codigo, descripcion, 1);
  expect(piezasPorMaterial(lote)).toEqual({ 'Lona 2 mm': 3, 'Lona 3 mm': 1 });
  expect(lote.lineas[0].corteMm).toEqual([largo, alto]);
  const cuerpo = lote.programas.find(p => p.nombrePiezas === 'cuerpos');
  expect(cuerpo.entidades.circulos).toHaveLength(agujeros);
  expect(cuerpo.entidades.circulos.every(c => c.r === 20 && c.capa === 'CUTTER')).toBe(true);
  const frente = lote.programas.find(p => p.material === 'Lona 3 mm');
  expect(frente.anchoOcupadoMm).toBe(frenteAlto);
  expect(frente.entidades.lineas).toEqual(expect.arrayContaining([
    expect.objectContaining({ capa: 'CUTTER', x1: 0, x2: hombro }),
    expect.objectContaining({ capa: 'CUTTER', x1: largo - hombro, x2: largo }),
  ]));
  expect(frente.entidades.circulos.map(c => [c.x, c.capa, c.r])).toEqual([
    [hombro + 200, 'ROTULADOR', 4], [largo - hombro - 200, 'ROTULADOR', 4],
  ]);
});

it('corta la 410179-0053 con cuchilla en el cuerpo y en los agujeros de las tapas', () => {
  const lote = loteJaime('410179-0053', 'PLANE 2MM WB=300 WT=300 H=2900, SCHWARZPVC, WHITE PKG IN CONTINUOUS HEIGHT, H=2900', 1);
  expect(piezasPorMaterial(lote)).toEqual({ 'Lona 2 mm': 1, 'PVC 900 g negro': 2 });
  const [cuerpo, tapas] = lote.programas;
  expect(cuerpo).toMatchObject({ largoMm: 2900, anchoOcupadoMm: 1000 });
  expect(cuerpo.entidades.lineas.filter(l => l.capa === 'CUTTER')).toHaveLength(5);
  expect(tapas).toMatchObject({ largoMm: 340, anchoOcupadoMm: 744 });
  expect(tapas.entidades.lineas.every(l => l.capa === 'DISCO1')).toBe(true);
  expect(tapas.entidades.circulos).toHaveLength(6);
  expect(tapas.entidades.circulos.every(c => c.capa === 'CUTTER' && c.r === 20)).toBe(true);
});

it.each([
  ["410170-0002","PLANE RIGHT SCHUPPEN/REINFORCED 2MM H=2300 FRONT=400 SWB REAR=300, SWT=300 PKG 750MM WHITE",2300,1116.2,416.2,400,7,[4],false],
  ["410170-0003","PLANE RIGHT SCHUPOEN/REINFORCED 2MM H=2800 SWB FRONT=400 SWB REAR=300 SWT=350 PKG 750MM WHITE",2800,1214.2,464.2,400,9,[4],false],
  ["410171-0002","PLANE LEFT SCHUPPEN/REINFORCED 2MM H=2300 SWB FRONT=400 SWB REAR=300, SWT=300 PKG STD 750MM WHITE",2300,1116.2,416.2,400,7,[4],false],
  ["410171-0003","PLANE LEFT SCHUPOEN/REINFORCED 2MM H=2800 SWB FRONT=400 SWB REAR=300 SWT=350 PKG 750MM WHITE",2800,1214.2,464.2,400,9,[4],false],
  ["410172-0104","PLANE LEFT Schuppen/reinf.WB400XWT300X2600 Parking guide throughout (410172-:0104)",2600,1100,400,400,0,[4,4,4],true],
  ["410172-0105","PLANE LEFT SCHUPPEN/REINF.300x300x3000 PARKING GUIDE WHITE 750mm",3000,1000,400,300,10,[4],true],
  ["410173-0104","PLANE RIGHT SCHUPPEN/REINF.WB400xWT300x2600 Parking guide throughout (410173-:0104)",2600,1100,400,400,0,[4,4,4],true],
  ["410173-0105","PLANE RIGHT SCHUPPEN/REINF.WB300xWT300x3000 PARKING GUIDE 750mm",3000,1000,400,300,10,[4],true],
  ["410173-0106","Side R PVC for SC 2mm Reinf. WB=200 WT=300 H=2760 black",2760,900,400,200,0,[4,4,5],true],
  ["410174-0025","PLANE SEITE MIT SCHUPPEN 300x300x2500 STR; STANDARSCHW A=SCHW, PKG WHITE",2500,1000,0,300,8,[4],true],
  ["410174-0049","PLANE SEITE MIT SCHUPPEN 300X500X3100 STR:ST SCHW",3100,1200,0,300,11,[4],true],
  ["410174-0060","PLANE SEITE MIT SCHUPPEN WB300xWT400xH3000 WHITE",3000,1200,0,300,10,[4],true],
  ["410174-0063","PLANE SEITE MIT SCHUPPEN WB300XWT300XH2700 WHITE PARKING GUIDE 750MM, BLACK PVC",2700,1000,0,300,9,[4],true],
  ["410186-0001","PLANE RIGHT REINFORCED 2MM H=2600 SWB FRONT=400 SWB REAR=300, SWT=300 PKG 750MM, SIMILAR DRAW. OK410170 BUT WITHOUT SCHUPOEN (WEAR PLEATS)",2600,1116.2,416.2,0,0,[],false],
  ["410187-0001","PLANE LEFT REINFORCED 2MM H=2600 SWB FRONT=400 SWB REAR=300, SWT=300 PKG 750MM, SIMILAR DRAW. OK410171 BUT WITHOUT SCHUPPEN (WEAR PLEATS)",2600,1116.2,416.2,0,0,[],false],
])('despieza las solapas y respeta el maestro de %s', (codigo, descripcion, largo, alto, tira, anchoSolapa, lisas, tirasMarcadas, pvc) => {
  const lote = loteJaime(codigo, descripcion, 1);
  const marcadas = tirasMarcadas.reduce((suma, unidades) => suma + unidades, 0);
  expect(piezasPorMaterial(lote)).toEqual({
    'Lona 2 mm': pvc ? 1 : 3, 'Lona 1 mm': lisas + marcadas + Number(Boolean(tira)),
    ...(pvc && { 'PVC 900 g negro': 2 }),
  });
  expect(lote.lineas[0].corteMm).toEqual([largo, alto]);
  const cuerpo = lote.programas.find(p => p.nombrePiezas === 'cuerpos');
  expect(cuerpo.entidades.lineas.some(l => l.capa === 'CUTTER' && l.y1 === alto && l.y2 === alto)).toBe(true);
  const tapas = lote.programas.filter(p => p.nombrePiezas.includes('tapa'));
  const agujeros = codigo === '410173-0106' ? 4 : 6;
  expect(tapas.flatMap(p => p.entidades.circulos).map(c => [c.r, c.capa])).toEqual(Array(agujeros).fill([20, 'CUTTER']));
  if (tira) expect(lote.programas.find(p => p.nombrePiezas === 'tiras')).toMatchObject({ largoMm: largo, anchoOcupadoMm: tira });
  const sueltas = lote.programas.filter(p => p.nombrePiezas === 'solapas lisas');
  expect(sueltas.reduce((n, p) => n + p.piezas * p.repeticiones, 0)).toBe(lisas);
  for (const p of sueltas) {
    expect(p.largoMm).toBe(350);
    expect(p.anchoOcupadoMm).toBe(anchoSolapa * p.piezas);
    expect(p.entidades.lineas.every(l => l.capa === 'DISCO1')).toBe(true);
  }
  const programas = lote.programas.filter(p => p.nombrePiezas === 'tiras de solapas para rotular');
  expect(programas.reduce((n, p) => n + p.piezas * p.repeticiones, 0)).toBe(marcadas);
  for (const p of programas) {
    const solapasPorTira = p.largoMm / 350;
    expect(tirasMarcadas).toContain(solapasPorTira);
    const separaciones = p.entidades.lineas.filter(l => l.x1 === l.x2 && l.x1 > 0 && l.x1 < p.largoMm);
    expect(separaciones).toHaveLength((solapasPorTira - 1) * p.gruposDePiezas);
    expect(separaciones.every(l => l.capa === 'ROTULADOR')).toBe(true);
  }
});

it('corta el cuerpo, dos sesgados, dos refuerzos y cuatro solapas de la 410155-0002', () => {
  const lote = loteJaime('410155-0002', 'TOP PVC 2MM W.WP ON EDGSE TRWB500 TFWB400 B3100 BLACK', 4);
  expect(piezasPorMaterial(lote)).toEqual({ 'Lona 2 mm': 20, 'Lona 1 mm': 16 });
  expect(lote.lineas[0].corteMm).toEqual([3100, 1116.2]);
  const p = lote.programas.find(p => p.material === 'Lona 2 mm');
  expect(p).toMatchObject({ largoMm: 3770, anchoOcupadoMm: 1116.2, piezas: 5, repeticiones: 4 });
  expect(p.entidades.lineas.filter(l => l.x1 === 3100 && l.x2 === 3470 && l.y1 !== l.y2)).toHaveLength(2);
  expect(p.entidades.lineas.filter(l => l.x1 === 3470 && l.x2 === 3770 && l.y1 === l.y2).map(l => l.y1)).toEqual([400, 800]);
});

it.each([
  ["410122-0007","TOP PVC 0,5mm GLOSSY BLACK TNB1980xTWB300xTWT400_OP=200_WITHOUT CAMERA RECESS",2000,432,6,"D",3,1180],
  ["410122-0008","TOP PVC 0,5MM GLOSSY BLACK TNB2080xTWB300xTWT400_OP=200_WITHOUT CAMERA RECESS",2100,432,6,"D",3,1280],
  ["410123-0005","TOP PVC 0,5mm GLOSSY BLK TNB2080xTWB300xTWT450",3100,482,6,"A",3,0,false,true],
  ["410241-0007","SIDE LEFT CURTAIN SNH1850_SWBO400_SWBU300_SWT0450",483.22,1870,4,"B",5,0,false,true],
  ["410241-0011","SIDE LEFT CURTAIN SNH2000_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350",433.22,2020,4,"D",5],
  ["410241-0017","SIDE LEFT SNH2250_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1450 GLOSS BLK PVC",433.22,2270,4,"B",5],
  ["410242-0003","SIDE RIGHT CURTAIN DH1850_SWBO400_SWBU300_SWTO450",483.22,1870,4,"C",5,0,false,true],
  ["410242-0004","SIDE RIGHT DH2000_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350 glossy black P",433.22,2020,4,"C",5],
  ["410242-0008","SIDE RIGHT SNH2250_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1450",433.22,2270,4,"C",5],
  ["410245-0001","BOTTOM PVC 0,5mm GLOSSY BLACK B1980-WBxWT/250x250",2000,282,3,"D",3],
  ["410245-0002","BOTTOM PVC 0,5MM BLACK, B400_WBxWT300X250",400,282,3,"D",3,0,false,true],
  ["410245-0005","BOTTOM PVC 0,5MM, GLOSSY BLACK, BNB=2080_BWBXBWT/250X250",2100,282,3,"D",3],
  ["410251-0002","LEFT PVC GLOSS BLACK_WS 1000x200_SNH2000_SWBO400_SWBU300_SWTO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350",433.22,2020,4,"B",5,0,false,true],
  ["410252-0002","RIGHT PVC_WS_1200x200_SNH2000_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350",433.22,2020,4,"C",5,0,true,true],
  ["410252-0003","RIGHT PVC_WS_ 1000x200_SNH2000_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350",433.22,2020,4,"C",5],
])('corta y rotula los paños de %s', (codigo, descripcion, largo, alto, agujeros, letra, numeroPanos, refuerzo, numerado = true, pvc580 = false) => {
  const lote = loteJaime(codigo, descripcion, 3);
  const material = pvc580 ? 'PVC 580 g negro' : 'ALPHA negro 580 g';
  expect(piezasPorMaterial(lote)).toEqual({ [material]: 3 * numeroPanos, ...(refuerzo && { 'Lona 3 mm': 3 }) });
  expect(lote.lineas[0].corteMm).toEqual([largo, alto]);
  const panos = lote.programas.filter(p => p.material === material);
  expect(panos).toHaveLength(numeroPanos);
  expect(panos.every(p => p.entidades.lineas.some(l => l.capa === 'DISCO1'))).toBe(true);
  const rotulos = panos.flatMap(p => p.entidades.textos.filter(t => t.capa === 'ROTULADOR'));
  expect(rotulos.map(t => [t.valor, t.h])).toEqual(
    Array.from({ length: numeroPanos }, (_, i) => [numerado ? letra + (i + 1) : letra, 10]),
  );
  expect(panos.flatMap(p => p.entidades.circulos).map(c => [c.r, c.capa])).toEqual(Array(agujeros).fill([12.5, 'CUTTER']));
  if (refuerzo) {
    const p = lote.programas.find(programa => programa.material === 'Lona 3 mm');
    expect(p).toMatchObject({ largoMm: refuerzo, anchoOcupadoMm: 210, repeticiones: 3 });
    expect(p.entidades.lineas.every(l => l.capa === 'CUTTER')).toBe(true);
  }
});


import cuerpos from './cuerposCortinas410.json' with { type: 'json' };
import panos from './panosCortinas410.json' with { type: 'json' };
import { MARGEN_ROTULADOR, MATERIAL_COMBURSA, entidadesVacias, desplazarEntidades, unirEntidades, separarRotuladorDelBorde } from './faseA.js';

const lona1 = { nombre: 'Lona 1 mm', anchoRolloMm: 1500 };
const lona2 = { nombre: 'Lona 2 mm', anchoRolloMm: 2100 };
const lona3 = { nombre: 'Lona 3 mm', anchoRolloMm: 1600 };
const pvc = { nombre: 'PVC 900 g negro', anchoRolloMm: 3000 };
const alpha = { nombre: 'ALPHA negro 580 g', anchoRolloMm: 2500 };
const pvc580 = { nombre: 'PVC 580 g negro', anchoRolloMm: 2500 };

const rectangulo = (capa, largo, alto) => [
  [capa, 0, 0, 0, alto], [capa, largo, 0, largo, alto], [capa, 0, alto, largo, alto],
];
const marcasLaterales = (x, fin, alturas = [300, 600]) => alturas.map(y => ['ROTULADOR', x, y, fin, y]);
const agujerosDeCuerpo = (ancho, cantidad, y, margen = 400) =>
  Array.from({ length: cantidad }, (_, i) => ['CUTTER', margen + i * (ancho - 2 * margen) / (cantidad - 1), y, 20]);
function separarRotulador([largo, alto] = [], operaciones) {
  const cortes = operaciones?.filter(([capa, , , , y2]) => y2 !== undefined && /^(DISCO[12]|CUTTER)$/.test(capa))
    .map(([, ...puntos]) => puntos);
  return operaciones?.map(op => op[0] === 'ROTULADOR' && op.length === 5
    ? ['ROTULADOR', ...separarRotuladorDelBorde(op[1], op[2], op[3], op[4], largo, alto, MARGEN_ROTULADOR, cortes)]
    : op);
}
const grupo = (material, nombre, piezasPorGrupo, porTirada, medidasMm, operaciones, gruposPorUnidad = 1) =>
  ({ material, nombre, piezasPorGrupo, gruposPorUnidad, porTirada, medidasMm, operaciones: separarRotulador(medidasMm, operaciones) });

function cuerpoReforzado(ancho, alto, agujeros, margen, { alturaAgujeros = 150, marcaInferior = 350 } = {}) {
  const alturas = [marcaInferior, alto - marcaInferior];
  return [
    ...rectangulo('CUTTER', ancho, alto), ...agujerosDeCuerpo(ancho, agujeros, alturaAgujeros, margen),
    ...marcasLaterales(0, 20, alturas), ...marcasLaterales(ancho, ancho - 20, alturas),
  ];
}

function superiorConTapasPvc(ancho, agujeros, alturaAgujeros, anchoRolloMm, porTirada) {
  return [
    grupo({ ...lona2, anchoRolloMm }, 'cuerpos', 1, porTirada, [ancho, 1000], [
      ...rectangulo('CUTTER', ancho, 1000), ...agujerosDeCuerpo(ancho, agujeros, alturaAgujeros),
    ]),
    grupo(pvc, 'tapas lisas', 1, 8, [340, 370], rectangulo('DISCO1', 340, 370), 2),
  ];
}

function superiorPerforada(ancho, {
  alto = 900, agujeros = 4, tapa = [320, 340], tapasJuntas = false, cerrarBase = false, frentesPorTirada = 5,
  alturaAgujeros = alto === 900 ? 800 : 850, anchoFrente = 300, tapasArriba = false, margenAgujeros = 400,
} = {}) {
  const alturas = [(alto - anchoFrente) / 2, (alto + anchoFrente) / 2];
  const [anchoTapa, altoTapa] = tapa;
  const cuerposPorTirada = Math.floor(MATERIAL_COMBURSA.anchoRolloMm / alto);
  const operaciones = [
    ...rectangulo('DISCO1', ancho, alto), ...marcasLaterales(0, 20, alturas), ...marcasLaterales(ancho, ancho - 20, alturas),
    ...agujerosDeCuerpo(ancho, agujeros, alturaAgujeros, margenAgujeros),
  ];
  const frente = grupo(lona3, 'frentes', 1, Math.min(frentesPorTirada, Math.floor(lona3.anchoRolloMm / anchoFrente)),
    [ancho, anchoFrente], rectangulo('CUTTER', ancho, anchoFrente));
  if (tapasArriba) {
    const cortesTapas = tapasEnFilas(2, anchoTapa, 1, altoTapa, 'DISCO1')
      .map(([capa, x1, y1, x2, y2]) => [capa, x1, y1 + alto, x2, y2 + alto]);
    if (cerrarBase) cortesTapas.push(['DISCO1', 0, 0, ancho, 0]);
    return [grupo(MATERIAL_COMBURSA, 'juegos de cuerpo y 2 tapas', 3, 1, [ancho, alto + altoTapa],
      [...operaciones, ...cortesTapas]), frente];
  }
  if (tapasJuntas) {
    return [
      {
        ...grupo(MATERIAL_COMBURSA, 'juegos de cuerpo y 2 tapas', 3, cuerposPorTirada, [ancho, alto], operaciones),
        tapasJuntoAlCuerpo: { ancho: anchoTapa, alto: altoTapa, capa: 'DISCO1', cerrarBase },
      },
      frente,
    ];
  }
  return [
    grupo(MATERIAL_COMBURSA, 'cuerpos', 1, cuerposPorTirada, [ancho, alto], operaciones),
    grupo(MATERIAL_COMBURSA, 'tapas', 1, Math.floor(MATERIAL_COMBURSA.anchoRolloMm / altoTapa),
      tapa, rectangulo('DISCO1', anchoTapa, altoTapa), 2),
    frente,
  ];
}

function frenteConDosTrazos(ancho, fondo, alturaMarca, herramienta, { material = lona3, desdeArriba = false } = {}) {
  const inicio = desdeArriba ? fondo : 0;
  return grupo(material, 'frentes', 1, Math.floor(material.anchoRolloMm / fondo), [ancho, fondo], [
    ...rectangulo('CUTTER', ancho, fondo),
    ...[200, ancho - 200].flatMap(x => [[herramienta, x, inicio, x, alturaMarca], ['ROTULADOR', x, alturaMarca, 4]]),
  ]);
}

function superior143(largo, alto, agujeros, anchoTapa, hombro, base, fondo) {
  const cuerpo = grupo(lona2, 'cuerpos', 1, Math.floor(lona2.anchoRolloMm / alto), [largo, alto],
    cuerpoReforzado(largo, alto, agujeros));
  const tapas = grupo(lona2, 'tapas', 1, 5, [anchoTapa, 370], rectangulo('CUTTER', anchoTapa, 370), 2);
  const frente = grupo(lona3, 'frentes con abertura', 1, 2, [largo, base + fondo],
    frenteConAbertura(largo, hombro, base, fondo));
  return [cuerpo, tapas, { ...frente, frentesEnfrentados: true, cerrarFrenteSuelto: true }];
}

function superiorPlastelConFrenteMarcado(ancho) {
  const [cuerpo] = superiorPerforada(ancho, { alto: 1000, agujeros: 12, margenAgujeros: 150, tapa: [340, 370], tapasJuntas: true });
  return [cuerpo, frenteConDosTrazos(ancho, 675, 320, 'ROTULADOR', { desdeArriba: true })];
}

const superiorPlastelConFrenteAlto = [
  grupo(MATERIAL_COMBURSA, 'cuerpos', 1, 1, [2500, 1200], [
    ...rectangulo('DISCO1', 2500, 1200), ...agujerosDeCuerpo(2500, 6, 1000),
  ]),
  grupo(MATERIAL_COMBURSA, 'tapas', 1, 6, [470, 340], rectangulo('DISCO1', 470, 340), 2),
  frenteConDosTrazos(2500, 975, 655, 'CUTTER', { material: { ...lona3, anchoRolloMm: 1000 } }),
];
function contornoLateral(capa, largo, alto, inicio, fin) {
  return [
    [capa, 0, alto, largo, alto], [capa, largo, 0, largo, alto],
    [capa, 0, 0, 50, inicio], [capa, 50, inicio, 50, fin], [capa, 50, fin, 0, alto],
  ];
}

function lateral(largo, alto, [marcaInicio, marcaFin, longitudMarca], tapa, nombreFrente, frentesPorTirada,
  { material = lona3, ancho = 300, continua = false, rotulo = 'B' } = {}) {
  const [inicio, fin] = [(alto - ancho) / 2, (alto + ancho) / 2], alturas = [inicio, fin];
  const cuerpo = grupo(MATERIAL_COMBURSA, 'cuerpos', 1, Math.floor(MATERIAL_COMBURSA.anchoRolloMm / alto), [largo, alto], [
    ...contornoLateral('DISCO1', largo, alto, inicio, fin),
    ...marcasLaterales(marcaInicio, marcaInicio + longitudMarca, alturas),
    ...marcasLaterales(largo - marcaFin, largo - marcaFin - longitudMarca, alturas),
  ]);
  const tapas = tapa.lisa ? tapasPvcSeparadas(tapa)
    : [{ ...grupo(pvc, 'pares de tapas (lisa y perforada)', 2, 4, [tapa.ancho, tapa.alto + (tapa.altoLisa ?? tapa.alto)]), tapa }];
  const largoFrente = largo - 50, y0 = (ancho - 100) / 2, y1 = y0 + 100;
  const marcas = continua ? [
    ['ROTULADOR', 0, y0, largoFrente, y0], ['ROTULADOR', 0, y1, largoFrente, y1],
  ] : [
    ['ROTULADOR', 350, y0, 350, y1], ['ROTULADOR', 350, y0, 1100, y0],
    ['ROTULADOR', 350, y1, 1100, y1], ['ROTULADOR', 1100, y0, 1100, y1],
  ];
  const frente = {
    ...grupo(material, nombreFrente, 1, frentesPorTirada, [largoFrente, ancho], [
      ...rectangulo('CUTTER', largoFrente, ancho), ...marcas,
    ]),
    rotulos: [{ valor: rotulo, x: 355.2732, y: y0 + 4.4298, giro: 0 }],
  };
  return [cuerpo, ...tapas, frente];
}

function tapasPvcSeparadas({ ancho, alto, xs, ys, lisa: [anchoLisa, altoLisa] }) {
  return [
    grupo(pvc, 'tapas perforadas', 1, Math.floor(pvc.anchoRolloMm / alto), [ancho, alto], [
      ...rectangulo('DISCO1', ancho, alto), ...xs.flatMap(x => ys.map(y => ['CUTTER', x, y, 20])),
    ]),
    grupo(pvc, 'tapas lisas', 1, Math.floor(pvc.anchoRolloMm / altoLisa), [anchoLisa, altoLisa],
      rectangulo('DISCO1', anchoLisa, altoLisa)),
  ];
}

const lateralConMuestra = [
  {
    ...grupo(lona2, 'cuerpos', 1, 2, [2900, 1000], contornoLateral('CUTTER', 2900, 1000, 350, 650)),
    marcasDeMuestra: [400, 1150].flatMap((x, i) => [450, 550].flatMap((y, j) => [
      ['ROTULADOR', x, y, x + (i ? -20 : 20), y], ['ROTULADOR', x, y, x, y + (j ? -20 : 20)],
    ])),
  },
  {
    ...grupo(pvc, 'pares de tapas (lisa y perforada)', 2, 4, [340, 744]),
    tapa: { ancho: 340, alto: 374, altoLisa: 370, travesano: 'DISCO1', xs: [70, 170, 270], ys: [170, 270] },
  },
];
const solapas = grupo(lona1, 'juegos de 8 solapas lisas y 4 marcadas', 12, 1, [1400, 1200], [
  ...[0, 350, 700, 1050, 1400].map(x => ['DISCO1', x, 0, x, 1200]),
  ...[400, 800, 1200].map(y => ['DISCO1', 0, y, 1400, y]),
  ...[0, 350].flatMap(x => [150, 250, 550, 650].map(y => ['ROTULADOR', x, y, x + 350, y])),
]);

const tramos = (capa, puntos) => puntos.slice(1).map((punto, i) => [capa, ...puntos[i], ...punto]);
const tramosDisco = puntos => tramos('DISCO1', puntos);

const lateralConSolapasSeparadas = (() => {
  const largo = 3060;
  const cuerpo = [
    ...tramos('CUTTER', [[0, 0], [0, 50], [50, 350], [50, 650], [0, 950], [0, 1000], [largo, 1000], [largo, 0]]),
    ...Array.from({ length: 14 }, (_, i) => 260 + 200 * i).flatMap(x => [
      ['ROTULADOR', x, 350, x, 650], ['ROTULADOR', x - 10, 650, x, 650],
    ]),
    ['ROTULADOR', 3045, 650, 3055, 650],
    ...tramos('ROTULADOR', [[largo, 500], [3049.2, 500], [3049.2, 494.6], [3039.847, 500], [3049.2, 505.4], [3049.2, 500]]),
  ];
  const valmex = { nombre: 'Lona VALMEX 1,2 mm negra', anchoRolloMm: 1500 };
  const bordes = rectangulo('DISCO1', 350, 300);
  return [
    grupo({ ...lona2, anchoRolloMm: 2040 }, 'cuerpos', 1, 2, [largo, 1000], cuerpo),
    {
      ...grupo(pvc, 'pares de tapas (lisa y perforada)', 2, 4, [340, 743]),
      tapa: { ancho: 340, alto: 373, altoLisa: 370, travesano: 'DISCO1', xs: [70, 170, 270], ys: [103, 203], lisasPorBloque: 4 },
    },
    grupo(valmex, 'solapas lisas', 1, 5, [350, 300], bordes, 8),
    grupo(valmex, 'solapas marcadas', 1, 5, [350, 300], [
      ...bordes, ['ROTULADOR', 0, 100, 350, 100], ['ROTULADOR', 0, 200, 350, 200],
    ], 4),
  ];
})();

function piezaSoldada(ancho, extremoSuperior) {
  const diferencia = 370 - ancho;
  const alto = 862.828 - diferencia;
  const perfilInferior = [
    [[396.09, 245.914], [384.157, 76.326], [559.028, 64.126], [605.427, 10.767]],
    [[605.782, 10.742], [759.199, .038]],
    [[759.756, 0], [813.114, 46.399], [827.034, 245.914]],
  ];
  const reflejar = ([x, y]) => [x, alto - y];
  // El maestro de 360 mm prolonga este corte junto al chaflán superior.
  const [primerTramo, ...otrosTramos] = perfilInferior;
  const perfilSuperior = [
    [...primerTramo.slice(0, 2).map(reflejar), extremoSuperior], primerTramo.slice(2).map(reflejar),
    ...otrosTramos.map(puntos => puntos.map(reflejar)),
  ];
  const costados = [
    [[394.619, 225.019], [50, 225.019], [50, 245.914], [0, 295.019],
      [0, 566.019 - diferencia], [50, 616.914 - diferencia], [50, 636.019 - diferencia], [394.656, 636.019 - diferencia]],
    [[824.89, 225.914], [1027.09, 225.914], [1027.09, 245.914], [1077.09, 295.914],
      [1077.09, 566.914 - diferencia], [1027.09, 616.914 - diferencia], [1027.09, 636.914 - diferencia],
      [824.89, 636.914 - diferencia]],
  ];
  const marcas = [
    ...[395.989, 826.09, 1027.09].map(x => [x, 245.914, x, 255.914]),
    [226.057, 246.651, 226.057, 256.651], [50, 245.914, 50, 255.019],
    ...[50, 395.989, 826.09, 1027.09].map(x => [x, 616.914 - diferencia, x, 606.914 - diferencia]),
    [226.057, 617.651 - diferencia, 226.057, 607.651 - diferencia],
  ];
  const cortes = [...costados, ...perfilInferior, ...perfilSuperior]
    .flatMap(puntos => tramos('CUTTER', puntos));
  return [grupo(lona2, 'piezas soldadas', 1, 1, [1077.09, alto], [
    ...cortes, ...marcas.map(marca => ['ROTULADOR', ...marca]),
  ])];
}

const piezaSoldada500 = (() => {
  const largo = 1144, alto = 985.16;
  const perfil = [[252, 246.58], [263.978, 46.939], [316.848, 0], [551.499, 14.079],
    [598.377, 67.003], [763.081, 76.885], [752.899, 246.58]];
  const contornos = [
    [[253.2, 226.58], [50, 226.58], [50, 246.58], [0, 296.58], [0, 688.58], [50, 738.58], [50, 758.58], [253.2, 758.58]],
    [[754.099, 226.58], [1094, 226.58], [1094, 246.58], [1144, 296.58], [1144, 688.58],
      [1094, 738.58], [1094, 758.58], [754.099, 758.58]],
    perfil, perfil.map(([x, y]) => [x, alto - y]),
  ];
  return [grupo(lona2, 'piezas soldadas', 1, 1, [largo, alto], contornos.flatMap(puntos => tramos('CUTTER', puntos)))];
})();

function superiorConTapasTrapezoidales(ancho, tapasJuntas = true) {
  const alto = 1116.2, fondoTapa = 370, baseTapa = 557.74851;
  const recorteTapa = fondoTapa / 3;
  const ladoCorto = baseTapa - recorteTapa;
  const operaciones = rectangulo('DISCO1', ancho, alto);
  if (tapasJuntas) {
    const tapas = tramosDisco([[0, alto], [recorteTapa, alto + fondoTapa], [baseTapa + ladoCorto, alto + fondoTapa],
      [2 * baseTapa, alto]]);
    return [grupo(MATERIAL_COMBURSA, 'juegos de cuerpo y 2 tapas', 3, 1, [ancho, alto + fondoTapa],
      [...operaciones, ...tapas, ['DISCO1', baseTapa, alto, baseTapa, alto + fondoTapa]])];
  }
  const anchoPar = baseTapa + ladoCorto;
  return [
    grupo(MATERIAL_COMBURSA, 'cuerpos', 1, 1, [ancho, alto], operaciones),
    grupo(MATERIAL_COMBURSA, 'pares de tapas trapezoidales', 2, 5, [anchoPar, fondoTapa], [
      ...rectangulo('DISCO1', anchoPar, fondoTapa), ['DISCO1', baseTapa, 0, ladoCorto, fondoTapa],
    ]),
  ];
}

const techoConEntrante = [
  {
    ...grupo(alpha, 'pares A1 y A2', 2, 1, [864, 2100], [
      ...tramosDisco([[22, 0], [22, 10], [0, 32], [0, 2068], [22, 2090], [22, 2100], [864, 2100]]),
      ...tramosDisco([[842, 0], [842, 10], [864, 32], [864, 2068], [842, 2090], [842, 2100]]),
      ...tramosDisco([[432, 0], [432, 820], [232, 820], [232, 1280], [432, 1280], [432, 2100]]),
      ...tramosDisco([[432, 1280], [632, 1280], [632, 820], [432, 820]]),
    ]),
    rotulos: [
      { valor: 'A1', x: 437.151, y: 2094.901, giro: 270 },
      { valor: 'A2', x: 414.935, y: 2096.169, giro: 270 },
    ],
  },
  {
    ...grupo(alpha, 'frentes A3', 1, 7, [3330, 320], [
      ...tramosDisco([[25, 0], [25, 10], [0, 35], [0, 285], [25, 310], [25, 320],
        [3305, 320], [3305, 310], [3330, 285], [3330, 35], [3305, 10], [3305, 0]]),
      ...[425, 1225, 1425, 1905, 2105, 2905].map(x => ['ROTULADOR', x, 10, x, 20]),
    ]),
    rotulos: [{ valor: 'A3', x: 8.454, y: 274.034, giro: 0 }],
  },
];

const techoConEntranteCerrado = [{
  ...grupo(alpha, 'juegos de tres paños A1, A2 y A3', 3, 1, [3101.5, 1185.5], [
    ...tramosDisco([[1.5, 0], [1.5, 410], [11.5, 410], [33.5, 432], [2769.5, 432]]),
    ...[311.5, 1111.5, 1311.5, 1791.5, 1991.5, 2791.5].flatMap(x => tramosDisco([[x - 22, 432], [x, 410], [x + 22, 432]])),
    ...tramosDisco([[2813.5, 432], [3069.5, 432], [3091.5, 410], [3101.5, 410], [3101.5, 0]]),
    ...tramosDisco([[33.5, 432], [10, 455.5], [0, 455.5], [0, 1185.5], [820, 1185.5],
      [820, 985.5], [1280, 985.5], [1280, 1185.5], [2100, 1185.5], [2100, 455.5], [2090, 455.5], [2066.5, 432]]),
    ['DISCO1', 0, 865.5, 2100, 865.5],
    ...[85, 185, 285, 1815, 1915, 2015].map(x => ['CUTTER', x, 655.5, 12.5]),
  ]),
  rotulos: [[3.33, 2.775], [5.178, 869.193], [5.576, 851.166]].map(([x, y]) => ({ valor: 'A', x, y, giro: 0 })),
}];

function techoSinEntrante(fondo, chaflanInterior) {
  const alto = 2100, anchoPar = 860, largoCentro = 2924;
  const chaflan = x => [[x, 0], [x, 10], [x + 20, 30], [x + 20, 2070], [x, 2090], [x, alto]];
  const reflejar = puntos => puntos.map(([x, y]) => [anchoPar - x, y]);
  const mitades = chaflanInterior
    ? [
      [[0, 0], [0, alto], [410, alto], ...chaflan(410).slice(0, -1).reverse()],
      [[860, 0], [860, alto], [450, alto], [450, 2090], [430, 2070]],
      [[430, 30], [450, 10], [450, 0]],
    ]
    : [
      [[20, 0], [20, 10], [0, 30], [0, 2070], [20, 2090], [20, alto], [430, alto]],
      reflejar([[20, 0], [20, 10], [0, 30], [0, 2070], [20, 2090], [20, alto], [430, alto]]),
      [[430, 0], [430, alto]],
    ];
  const anchoTaladro = chaflanInterior ? 210 : 220;
  const rotulos = chaflanInterior ? [[7.788, 2.849, 90], [441.79, 28.353, 90]] : [[422.212, 2097.151, 270], [848.21, 2071.647, 270]];
  const trazosCentro = tramosDisco([[20, 0], [20, 10], [0, 30]])
    .concat(tramosDisco([[0, fondo - 30], [20, fondo - 10], [20, fondo], [largoCentro - 20, fondo],
      [largoCentro - 20, fondo - 10], [largoCentro, fondo - 30], [largoCentro, 30], [largoCentro - 20, 10], [largoCentro - 20, 0]]));
  const bordesCentro = chaflanInterior ? [['DISCO1', 0, 0, 0, fondo]]
    : [['DISCO1', 0, 0, 0, fondo - 30], ['DISCO1', largoCentro, 0, largoCentro, 30]];
  return [
    {
      ...grupo(alpha, 'pares A1 y A3', 2, 1, [anchoPar, alto], [
        ...mitades.flatMap(tramosDisco), ...[85, 185, 285, 1815, 1915, 2015].map(y => ['CUTTER', anchoTaladro, y, 12.5]),
      ]),
      rotulos: rotulos.map(([x, y, giro]) => ({ valor: 'A', x, y, giro, h: 5 })),
    },
    {
      ...grupo(alpha, 'paños A2', 1, Math.floor(alpha.anchoRolloMm / fondo), [largoCentro, fondo], [...trazosCentro, ...bordesCentro]),
      rotulos: [{ valor: 'A', x: 24.768, y: fondo - 7.478, giro: 0, h: 5 }],
    },
  ];
}

function lateralCincoPanos(letra, alto, ventana = false) {
  const derecha = letra === 'C';
  const reflejaX = ancho => ([x, y]) => [ancho - x, y];
  const reflejaY = fondo => ([x, y]) => [x, fondo - y];
  const bordeLargo = [[281.322, 0], [341.96, 1359.076], [433.22, alto], [22, alto],
    [22, alto - 10], [0, alto - 32], [0, 32], [22, 10], [22, 0]];
  const centro = [[420, 0], [420, alto + 6.7], [100, alto + 6.7], [0, 0]];
  const tapa = [[0, 0], [420, 0], [420, 410], [410, 410], [388, 432], [32, 432], [10, 410], [0, 410]];
  const tapaPerforada = [[0, 22], [10, 22], [32, 0], [288, 0], [310, 22], [320, 22], [320, 282], [0, 282]];
  const marcaLarga = [[332, 1360], [322, 1360]];
  const huecoVentana = [[386.22, 10], [186.22, 10], [186.22, 1210], [386.22, 1210], [386.22, 10]];
  const cuarto = ventana && derecha ? tapa.map(reflejaY(432)) : tapa;
  const quinto = ventana ? tapaPerforada.map(reflejaY(282)) : tapaPerforada;
  const panos = [
    [433.22, alto, derecha ? bordeLargo.map(reflejaX(433.22)) : bordeLargo,
      tramos('ROTULADOR', derecha ? marcaLarga.map(reflejaX(433.22)) : marcaLarga)],
    [420, alto + 6.7, derecha ? centro.map(reflejaY(alto + 6.7)) : centro, []],
    [433.22, alto, derecha ? bordeLargo : bordeLargo.map(reflejaX(433.22)), [
      ...tramos('ROTULADOR', derecha ? marcaLarga : marcaLarga.map(reflejaX(433.22))),
      ...(ventana ? tramos('ROTULADOR', derecha ? huecoVentana.map(reflejaX(433.22)) : huecoVentana) : []),
    ]],
    [420, 432, cuarto, []],
    [320, 282, quinto, [
      ...[110, 210].flatMap(x => (ventana ? [85, 185] : [97, 197]).map(y => ['CUTTER', x, y, 12.5])),
      ['ROTULADOR', 160, ventana ? 10 : 272, 160, ventana ? 20 : 262],
    ]],
  ];
  const rotulos = derecha
    ? (ventana ? [[162.733, 12.694, 0], [398.769, 12.759, 0], [260.626, 12.872, 0], [21.231, 419.241, 180], [21.231, 22.819, 180]]
      : [[163.368, 12.694, 0], [399.404, 12.759, 0], [261.26, 12.872, 0], [399.404, 12.759, 0], [299.404, 259.18, 0]])
    : (ventana ? [[260.398, 12.695, 0], [408.857, 2113.941, 180], [162.505, 12.873, 0], [11.142, 12.76, 0], [308.857, 22.82, 180]]
      : [[260.255, 12.694, 0], [409.001, 2413.94, 180], [162.363, 12.872, 0], [10.999, 12.759, 0], [10.999, 259.18, 0]]);
  return panos.map(([ancho, fondo, borde, extras], i) => {
    const [x, y, giro] = rotulos[i];
    return {
      ...grupo(alpha, `paño ${letra}${i + 1}`, 1, 1, [ancho, fondo], [...tramosDisco([...borde, borde[0]]), ...extras]),
      rotulos: [{ valor: letra, x, y, giro }],
    };
  });
}

function frenteConAbertura(ancho, borde, base, fondo, { marcarPliegue = true, marcarTaladros = true } = {}) {
  const alto = base + fondo;
  return [
    ['CUTTER', 0, 0, 0, base], ['CUTTER', 0, base, borde, base],
    ['CUTTER', borde, base, borde, alto], ['CUTTER', borde, alto, ancho - borde, alto],
    ['CUTTER', ancho - borde, alto, ancho - borde, base], ['CUTTER', ancho - borde, base, ancho, base],
    ['CUTTER', ancho, base, ancho, 0], ...(marcarPliegue ? [['ROTULADOR', borde, base, ancho - borde, base]] : []),
    ...[borde + 200, ancho - borde - 200].flatMap(x => [
      ['CUTTER', x, base + 20, x, alto], ...(marcarTaladros ? [['ROTULADOR', x, base + 20, 4]] : []),
    ]),
  ];
}

function tapasEnFilas(columnas, ancho, filas, altoTapa = 370, capa = 'CUTTER') {
  const largo = columnas * ancho, alto = filas * altoTapa;
  return [
    ...Array.from({ length: columnas + 1 }, (_, i) => [capa, i * ancho, 0, i * ancho, alto]),
    ...Array.from({ length: filas }, (_, i) => [capa, 0, (i + 1) * altoTapa, largo, (i + 1) * altoTapa]),
  ];
}

function superiorConAbertura(ancho, {
  altoCuerpo, agujeros, porTirada, anchoTapa, tapasEnDosFilas, borde, fondo,
  alturaAgujeros, marcaInferior, tapasJuntas, cerrarFrenteSuelto = true,
}) {
  const operaciones = cuerpoReforzado(ancho, altoCuerpo, agujeros, undefined, { alturaAgujeros, marcaInferior });
  const frente = grupo(lona3, 'frentes con abertura', 1, porTirada, [ancho, borde + fondo],
    frenteConAbertura(ancho, borde, borde, fondo));
  const frentes = porTirada === 2 ? { ...frente, frentesEnfrentados: true, cerrarFrenteSuelto } : frente;
  if (tapasJuntas) {
    return [
      { ...grupo(lona2, 'juegos de cuerpo y 2 tapas', 3, 1, [ancho, altoCuerpo], operaciones), tapasJuntoAlCuerpo: tapasJuntas },
      frentes,
    ];
  }
  const cuerpo = grupo(lona2, 'cuerpos', 1, porTirada, [ancho, altoCuerpo], operaciones);
  const tapas = tapasEnDosFilas
    ? { ...grupo(lona2, 'pares de tapas', 2, 7, [anchoTapa, 740], []), anchoTapa }
    : grupo(lona2, 'pares de tapas', 2, 1, [2 * anchoTapa, 370], tapasEnFilas(2, anchoTapa, 1));
  return [cuerpo, tapas, frentes];
}

const superiorConTapasJuntas = [
  {
    ...grupo(lona2, 'juegos de cuerpo y 2 tapas', 3, 2, [2500, 1000], cuerpoReforzado(2500, 1000, 7, 150)),
    tapasJuntoAlCuerpo: { ancho: 340, alto: 370, capa: 'CUTTER' },
  },
  {
    ...grupo(lona3, 'frentes', 1, 2, [2500, 575], [
      ...rectangulo('CUTTER', 2500, 575),
      ...[200, 2300].flatMap(x => [['CUTTER', x, 0, x, 255], ['ROTULADOR', x, 255, 4]]),
    ]),
    cerrarSiSuelto: true,
  },
];

function superiorPlastelConAbertura(ancho, agujeros, { tapasJuntas = true, marcarTaladros = true, bocaSueltaEnOrillo = false } = {}) {
  const plastel = superiorPerforada(ancho, { alto: 1000, agujeros, tapa: [340, 370], tapasJuntas, alturaAgujeros: 150 }).slice(0, -1);
  return [...plastel, {
    ...grupo(lona3, 'frentes con abertura', 1, 2, [ancho, 575], frenteConAbertura(ancho, 300, 300, 275, { marcarPliegue: false, marcarTaladros })),
    frentesEnfrentados: 'centro', bocaSueltaEnOrillo,
  }];
}

function cortarFrentesEnfrentados(n, largo, alto, { operaciones, cerrarFrenteSuelto, frentesEnfrentados, bocaSueltaEnOrillo }) {
  if (n === 1 && !bocaSueltaEnOrillo) {
    return entidadesDe(cerrarFrenteSuelto ? [...operaciones, ['CUTTER', 0, 0, largo, 0]] : operaciones);
  }
  const invertir = (x, y) => [largo - x, alto - y];
  const invertidas = operaciones.filter(([, , y1, , y2]) => y1 !== alto || y2 !== alto)
    .map(([capa, x1, y1, x2, y2]) => y2 === undefined
      ? [capa, ...invertir(x1, y1), x2]
      : [capa, ...invertir(x1, y1), ...invertir(x2, y2)]);
  if (n === 1) return entidadesDe([...invertidas, ['CUTTER', 0, alto, largo, alto]]);
  const alCentro = frentesEnfrentados === 'centro';
  const entidades = entidadesDe(alCentro ? [...operaciones, ['CUTTER', 0, 2 * alto, largo, 2 * alto]]
    : [...invertidas, ['CUTTER', 0, alto, largo, alto]]);
  unirEntidades(entidades, desplazarEntidades(entidadesDe(alCentro ? invertidas : operaciones), 0, alto));
  return entidades;
}

function conMano(codigo, derecha) {
  const { medidasMm, operaciones } = cuerpos[codigo];
  const x = n => derecha ? n : 2600 - n;
  return [
    grupo(lona2, 'juegos de cuerpo y 2 tapas', 3, 1, medidasMm, operaciones),
    grupo(lona1, 'tiras', 1, 3, [2600, 416.2], [
      ['DISCO1', x(2600), 416.2, x(0), 416.2], ['DISCO1', x(2600), 0, x(2600), 416.2],
      ['DISCO1', x(50), 0, x(50), 50], ['DISCO1', x(50), 50, x(0), 366.2],
      ['DISCO1', x(0), 366.2, x(0), 416.2],
    ]),
    solapas,
  ];
}

function solapasLisas(ancho, cantidad) {
  return grupo(lona1, 'solapas lisas', 1, Math.floor(lona1.anchoRolloMm / ancho),
    [350, ancho], rectangulo('DISCO1', 350, ancho), cantidad);
}

function tirasDeSolapas(ancho, reparto, marcasDeRotulacion) {
  return [...Map.groupBy(reparto, cantidad => cantidad)].map(([cantidad, tiras]) => {
    const largo = cantidad * 350;
    const separaciones = Array.from({ length: cantidad - 1 }, (_, i) =>
      ['ROTULADOR', (i + 1) * 350, 0, (i + 1) * 350, ancho]);
    const marcas = marcasDeRotulacion ? [(ancho - 100) / 2, (ancho + 100) / 2]
      .map(y => ['ROTULADOR', 0, y, largo, y]) : [];
    return grupo(lona1, 'tiras de solapas para rotular', cantidad, Math.floor(lona1.anchoRolloMm / ancho),
      [largo, ancho], [...rectangulo('DISCO1', largo, ancho), ...separaciones, ...marcas], tiras.length);
  });
}

const tapasPvc340 = { ancho: 340, alto: 373, xs: [70, 170, 270], ys: [170, 270], lisa: [340, 370] };
const tapasPvc340Altas = { ...tapasPvc340, alto: 473, lisa: [340, 470] };

function lateralDePlantilla(codigo, fichero, anchoSolapa, lisas = 0, marcadas = [], tapasPvc) {
  const { medidasMm, operaciones, tapa, tira } = cuerpos[codigo];
  const grupos = [grupo(lona2, 'cuerpos', 1, Math.floor(lona2.anchoRolloMm / medidasMm[1]), medidasMm, operaciones)];
  if (tapa) grupos.push(grupo(lona2, 'pares de tapas sesgadas', 2, 1, tapa.medidasMm, tapa.operaciones));
  if (tapasPvc) grupos.push(...tapasPvcSeparadas(tapasPvc));
  if (tira) grupos.push(grupo(lona1, 'tiras', 1, 1, tira.medidasMm, tira.operaciones));
  if (lisas) grupos.push(solapasLisas(anchoSolapa, lisas));
  grupos.push(...tirasDeSolapas(anchoSolapa, marcadas, codigo !== '410174-0049'));
  return { fichero, medidasMm, grupos };
}

function panosDePlantilla(codigo, fichero, material = alpha) {
  const piezas = panos[codigo];
  const grupos = piezas.map(({ medidasMm, operaciones, rotulo, refuerzo }, i) => ({
    ...grupo(refuerzo ? lona3 : material, refuerzo ? 'refuerzos de 3 mm' : `paños ${i + 1}`,
      1, 1, medidasMm, operaciones),
    ...(rotulo && { rotulos: [rotulo] }),
  }));
  return { fichero, medidasMm: piezas[0].medidasMm, grupos };
}

const modelos = {
  '410122-0007': {
    descripcion: "TOP PVC 0,5MM GLOSSY BLACK TNB1980XTWB300XTWT400_OP=200_WITHOUT CAMERA RECESS",
    ...panosDePlantilla('410122-0007', 'HOK410122.dwg'),
  },
  '410122-0008': {
    descripcion: "TOP PVC 0,5MM GLOSSY BLACK TNB2080XTWB300XTWT400_OP=200_WITHOUT CAMERA RECESS",
    ...panosDePlantilla('410122-0008', 'HOK410122.dwg'),
  },
  '410123-0005': {
    descripcion: "TOP PVC 0,5MM GLOSSY BLK TNB2080XTWB300XTWT450",
    ...panosDePlantilla('410123-0005', 'HOK410123.dwg', pvc580),
  },
  '410241-0007': {
    descripcion: "SIDE LEFT CURTAIN SNH1850_SWBO400_SWBU300_SWT0450",
    ...panosDePlantilla('410241-0007', 'HOK410241.dwg', pvc580),
  },
  '410241-0011': {
    descripcion: "SIDE LEFT CURTAIN SNH2000_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350",
    ...panosDePlantilla('410241-0011', 'HOK410241.dwg'),
  },
  '410241-0017': {
    descripcion: "SIDE LEFT SNH2250_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1450 GLOSS BLK PVC",
    ...panosDePlantilla('410241-0017', 'HOK410241-0015.dwg'),
  },
  '410242-0003': {
    descripcion: "SIDE RIGHT CURTAIN DH1850_SWBO400_SWBU300_SWTO450",
    ...panosDePlantilla('410242-0003', 'HOK410242-0004.dwg', pvc580),
  },
  '410242-0004': {
    descripcion: "SIDE RIGHT DH2000_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350 GLOSSY BLACK P",
    ...panosDePlantilla('410242-0004', 'HOK410242-0004.dwg'),
  },
  '410242-0008': {
    descripcion: "SIDE RIGHT SNH2250_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1450",
    ...panosDePlantilla('410242-0008', 'HOK410242-0004.dwg'),
  },
  '410245-0001': {
    descripcion: "BOTTOM PVC 0,5MM GLOSSY BLACK B1980-WBXWT/250X250",
    ...panosDePlantilla('410245-0001', 'HOK410245-0001.dwg'),
  },
  '410245-0002': {
    descripcion: "BOTTOM PVC 0,5MM BLACK, B400_WBXWT300X250",
    ...panosDePlantilla('410245-0002', 'HOK410245.dwg', pvc580),
  },
  '410245-0005': {
    descripcion: "BOTTOM PVC 0,5MM, GLOSSY BLACK, BNB=2080_BWBXBWT/250X250",
    ...panosDePlantilla('410245-0005', 'HOK410245-0005.dwg'),
  },
  '410251-0002': {
    descripcion: "LEFT PVC GLOSS BLACK_WS 1000X200_SNH2000_SWBO400_SWBU300_SWTO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350",
    ...panosDePlantilla('410251-0002', 'HOK410251.dwg', pvc580),
  },
  '410252-0002': {
    descripcion: "RIGHT PVC_WS_1200X200_SNH2000_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350",
    ...panosDePlantilla('410252-0002', 'HOK410252.dwg', pvc580),
  },
  '410252-0003': {
    descripcion: "RIGHT PVC_WS_ 1000X200_SNH2000_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350",
    ...panosDePlantilla('410252-0003', 'HOK410252.dwg'),
  },
  '410170-0002': {
    descripcion: "PLANE RIGHT SCHUPPEN/REINFORCED 2MM H=2300 FRONT=400 SWB REAR=300, SWT=300 PKG 750MM WHITE",
    ...lateralDePlantilla('410170-0002', 'OK410170.dwg', 400, 7, [4]),
  },
  '410170-0003': {
    descripcion: "PLANE RIGHT SCHUPOEN/REINFORCED 2MM H=2800 SWB FRONT=400 SWB REAR=300 SWT=350 PKG 750MM WHITE",
    ...lateralDePlantilla('410170-0003', 'OK410170.dwg', 400, 9, [4]),
  },
  '410171-0002': {
    descripcion: "PLANE LEFT SCHUPPEN/REINFORCED 2MM H=2300 SWB FRONT=400 SWB REAR=300, SWT=300 PKG STD 750MM WHITE",
    ...lateralDePlantilla('410171-0002', 'OK410171.dwg', 400, 7, [4]),
  },
  '410171-0003': {
    descripcion: "PLANE LEFT SCHUPOEN/REINFORCED 2MM H=2800 SWB FRONT=400 SWB REAR=300 SWT=350 PKG 750MM WHITE",
    ...lateralDePlantilla('410171-0003', 'OK410171.dwg', 400, 9, [4]),
  },
  '410172-0104': {
    descripcion: "PLANE LEFT SCHUPPEN/REINF.WB400XWT300X2600 PARKING GUIDE THROUGHOUT (410172-:0104)",
    ...lateralDePlantilla('410172-0104', 'OK410172.dwg', 400, 0, [4, 4, 4], { ancho: 440, alto: 373, xs: [120, 220, 320], ys: [103, 203], lisa: [440, 370] }),
  },
  '410172-0105': {
    descripcion: "PLANE LEFT SCHUPPEN/REINF.300X300X3000 PARKING GUIDE WHITE 750MM",
    ...lateralDePlantilla('410172-0105', 'OK410172.dwg', 300, 10, [4], tapasPvc340),
  },
  '410173-0104': {
    descripcion: "PLANE RIGHT SCHUPPEN/REINF.WB400XWT300X2600 PARKING GUIDE THROUGHOUT (410173-:0104)",
    ...lateralDePlantilla('410173-0104', 'OK410173.dwg', 400, 0, [4, 4, 4], { ancho: 440, alto: 373, xs: [120, 220, 320], ys: [103, 203], lisa: [440, 370] }),
  },
  '410173-0105': {
    descripcion: "PLANE RIGHT SCHUPPEN/REINF.WB300XWT300X3000 PARKING GUIDE 750MM",
    ...lateralDePlantilla('410173-0105', 'OK410173.dwg', 300, 10, [4], { ...tapasPvc340, ys: [103, 203] }),
  },
  '410173-0106': {
    descripcion: "SIDE R PVC FOR SC 2MM REINF. WB=200 WT=300 H=2760 BLACK",
    ...lateralDePlantilla('410173-0106', 'OK410173.dwg', 200, 0, [4, 4, 5], { ancho: 240, alto: 373, xs: [70, 170], ys: [103, 203], lisa: [240, 373] }),
  },
  '410174-0025': {
    descripcion: "PLANE SEITE MIT SCHUPPEN 300X300X2500 STR; STANDARSCHW A=SCHW, PKG WHITE",
    ...lateralDePlantilla('410174-0025', 'OK410174.dwg', 300, 8, [4], { ...tapasPvc340, ys: [103, 203] }),
  },
  '410174-0049': {
    descripcion: "PLANE SEITE MIT SCHUPPEN 300X500X3100 STR:ST SCHW",
    ...lateralDePlantilla('410174-0049', 'OK410174.dwg', 300, 11, [4], tapasPvc340Altas),
  },
  '410174-0060': {
    descripcion: "PLANE SEITE MIT SCHUPPEN WB300XWT400XH3000 WHITE",
    ...lateralDePlantilla('410174-0060', 'OK410174.dwg', 300, 10, [4], tapasPvc340Altas),
  },
  '410174-0063': {
    descripcion: "PLANE SEITE MIT SCHUPPEN WB300XWT300XH2700 WHITE PARKING GUIDE 750MM, BLACK PVC",
    ...lateralDePlantilla('410174-0063', 'OK410174.dwg', 300, 9, [4], { ...tapasPvc340, ys: [103, 203] }),
  },
  '410186-0001': {
    descripcion: "PLANE RIGHT REINFORCED 2MM H=2600 SWB FRONT=400 SWB REAR=300, SWT=300 PKG 750MM, SIMILAR DRAW. OK410170 BUT WITHOUT SCHUPOEN (WEAR PLEATS)",
    ...lateralDePlantilla('410186-0001', 'HOK410186.dwg'),
  },
  '410187-0001': {
    descripcion: "PLANE LEFT REINFORCED 2MM H=2600 SWB FRONT=400 SWB REAR=300, SWT=300 PKG 750MM, SIMILAR DRAW. OK410171 BUT WITHOUT SCHUPPEN (WEAR PLEATS)",
    ...lateralDePlantilla('410187-0001', 'HOK410187.dwg'),
  },
  '410155-0002': {
    descripcion: 'TOP PVC 2MM W.WP ON EDGSE TRWB500 TFWB400 B3100 BLACK',
    fichero: '0K410155.dwg', medidasMm: [3100, 1116.2],
    grupos: [
      grupo(lona2, 'juegos de cuerpo, 2 sesgados y 2 refuerzos', 5, 1, cuerpos['410155-0002'].medidasMm, cuerpos['410155-0002'].operaciones),
      solapasLisas(300, 4),
    ],
  },
  '410129-0002': {
    descripcion: 'PLANE TWP OBEN 300X300X2400',
    fichero: 'OK410129.dwg', medidasMm: [2400, 1000],
    grupos: superiorPerforada(2400, { alto: 1000, agujeros: 5, tapa: [370, 340] }),
  },
  '410129-0003': {
    descripcion: 'TOP CURTAIN TWP 300X300X2500',
    fichero: 'OK410129.dwg', medidasMm: [2500, 1000],
    grupos: superiorPerforada(2500, { alto: 1000, agujeros: 6, tapa: [340, 370], tapasJuntas: true }),
  },
  '410129-0005': {
    descripcion: 'PLANE TWP OBEN 300X300X300',
    fichero: 'OK410129.dwg', medidasMm: [3000, 1000],
    grupos: superiorPerforada(3000, { alto: 1000, agujeros: 8, tapa: [340, 370] }),
  },
  '410129-0105': {
    descripcion: 'PLANE TWP OBEN 300X400X2500 SCHWARZ SCHWARZ',
    fichero: 'OK410129.dwg', medidasMm: [2500, 1200],
    grupos: superiorPerforada(2500, { alto: 1200, agujeros: 6, alturaAgujeros: 950, tapa: [470, 340], tapasArriba: true }),
  },
  '410129-0211': {
    descripcion: 'TOP PVC WB300XWT200X2200 BLACK',
    fichero: 'OK410129.dwg', medidasMm: [2200, 800],
    grupos: superiorPerforada(2200, { alto: 800, agujeros: 5, alturaAgujeros: 675, tapa: [340, 270], tapasArriba: true, cerrarBase: true }),
  },
  '410143-0003': {
    descripcion: 'PLANE PWP OBEN TWB400XTWT300XB3100 OP=700',
    fichero: 'HOK410143.dwg', medidasMm: [3100, 1100], grupos: superior143(3100, 1100, 7, 440, 400, 400, 275),
  },
  '410143-0004': {
    descripcion: 'PLANE TWP OBEN TWB300XTWT300XB2850 OP=700 PVC BLACK 2MM REINFORCED',
    fichero: 'HOK410143.dwg', medidasMm: [2850, 1000], grupos: superior143(2850, 1000, 6, 340, 300, 300, 375),
  },
  '410143-0005': {
    descripcion: 'PLANE SC IN COMPLETE WIDTH WB300XWT300XB3000 OP=400 PVC BLACK, 2MM REINFORCED',
    fichero: 'HOK410143.dwg', medidasMm: [3000, 1000], grupos: superior143(3000, 1000, 7, 340, 300, 300, 75),
  },
  '410179-0053': {
    descripcion: 'PLANE 2MM WB=300 WT=300 H=2900, SCHWARZPVC, WHITE PKG IN CONTINUOUS HEIGHT, H=2900',
    fichero: 'OK410179.dwg', medidasMm: [2900, 1000],
    grupos: [
      grupo(lona2, 'cuerpos', 1, 2, [2900, 1000], [
        ...contornoLateral('CUTTER', 2900, 1000, 350, 650),
        ...marcasLaterales(50, 70, [450, 550]), ...marcasLaterales(2900, 2880, [450, 550]),
      ]),
      {
        ...grupo(pvc, 'pares de tapas (lisa y perforada)', 2, 4, [340, 744]),
        tapa: { ancho: 340, alto: 374, altoLisa: 370, travesano: 'DISCO1', xs: [70, 170, 270], ys: [170, 270], perforadaPrimero: true, alternas: true },
      },
    ],
  },
  '410121-0004': {
    descripcion: 'TOP PVC 0,5MM GLOSSY BLK. TNB2080XTWB300XTWT400_WITHOUT OP_WITHOUT CAMERA RECESS',
    fichero: 'HOK410121.dwg', medidasMm: [2924, 320], grupos: techoSinEntrante(320, true),
  },
  '410121-0006': {
    descripcion: 'TOP PVC 0,5MM GLOSSY BLK. TNB2080XTWB450XTWT400_WITHOUT OP_WITHOUT CAMERA RECESS',
    fichero: 'HOK410121.dwg', medidasMm: [2924, 470], grupos: techoSinEntrante(470, false),
  },
  '410123-0004': {
    descripcion: 'TOP PVC 0,5MM GLOSSY BLK TNB2080XTWB300XTWT400_W/O OP_480X200_CLOSED RECESS',
    fichero: 'HOK410123.dwg', medidasMm: [3101.5, 1185.5], grupos: techoConEntranteCerrado,
  },
  '410124-0003': {
    descripcion: 'TOP PVC 0,5MM GLOSSY BLK TNB2080XTWB300XTWT400_W/O OP_480X200_OPEN RECESS',
    fichero: 'HOK410124.dwg', medidasMm: [3330, 320], grupos: techoConEntrante,
  },
  '410129-0010': {
    descripcion: 'PLANE TWP OBEN 300X300X1900',
    fichero: 'OK410129.dwg', medidasMm: [1900, 1000],
    grupos: superiorPerforada(1900, { alto: 1000, tapa: [370, 340] }),
  },
  '410129-0013': {
    descripcion: 'TOP CURTAIN TWP 300X300X2250',
    fichero: 'OK410129.dwg', medidasMm: [2250, 1000],
    grupos: superiorPerforada(2250, { alto: 1000, agujeros: 5, tapa: [340, 370], tapasJuntas: true }),
  },
  '410129-0015': {
    descripcion: 'PLANE TWP OBEN 300X300X2600',
    fichero: 'OK410129.dwg', medidasMm: [2600, 1000],
    grupos: superiorPerforada(2600, { alto: 1000, agujeros: 6, tapa: [340, 370], tapasJuntas: true }),
  },
  '410129-0051': {
    descripcion: 'TOP CURTAIN TWP 300X300X3100 BLACK',
    fichero: 'OK410129.dwg', medidasMm: [3100, 1000],
    grupos: superiorPerforada(3100, { alto: 1000, agujeros: 8, tapa: [340, 370], tapasJuntas: true }),
  },
  '410129-0052': {
    descripcion: 'TOP CURTAIN TWP 300X300X3200 U=BLACK/A=BLACK',
    fichero: 'OK410129.dwg', medidasMm: [3200, 1000],
    grupos: superiorPerforada(3200, { alto: 1000, agujeros: 8, tapa: [340, 370], tapasJuntas: true }),
  },
  '410129-0053': {
    descripcion: 'TOP CURTAIN TWP WB300XWT250X3100 BLACK',
    fichero: 'OK410129.dwg', medidasMm: [3100, 900],
    grupos: superiorPerforada(3100, { agujeros: 7, tapasArriba: true, cerrarBase: true }),
  },
  '410129-0056': {
    descripcion: 'TOP CURTAIN TWP 300X300X1850 U=BLACK/A=BLANCK',
    fichero: 'OK410129.dwg', medidasMm: [1850, 1000], grupos: superiorPerforada(1850, { alto: 1000, tapa: [340, 370] }),
  },
  '410129-0091': {
    descripcion: 'PLANE TWP OBEN 300X300X3600 PVC SCHWARZ',
    fichero: 'OK410129.dwg', medidasMm: [3600, 1000],
    grupos: superiorPerforada(3600, { alto: 1000, agujeros: 9, tapa: [340, 370] }),
  },
  '410129-0112': {
    descripcion: 'PLANE TWP OBEN WB400XWT300XB=2500 PVC BLACK',
    fichero: 'OK410129.dwg', medidasMm: [2500, 1100],
    grupos: superiorPerforada(2500, { alto: 1100, agujeros: 6, alturaAgujeros: 950,
      tapa: [370, 440], anchoFrente: 400, tapasJuntas: true, cerrarBase: true }),
  },
  '410129-0115': {
    descripcion: 'PLANE TWP OBEN WB400XWT400XB=2550 MATTE PVC BLACK',
    fichero: 'OK410129.dwg', medidasMm: [2550, 1300],
    grupos: superiorPerforada(2550, { alto: 1300, agujeros: 6, alturaAgujeros: 1050,
      tapa: [470, 440], anchoFrente: 400, tapasArriba: true }),
  },
  '410129-0117': {
    descripcion: 'TOP CURTAIN TWP TWB300XTWT250X2000',
    fichero: 'COMBURSA (CRAWFORD)2.dwg', medidasMm: [2000, 900], grupos: superiorPerforada(2000),
  },
  '410129-0205': {
    descripcion: 'PLANE TWP OBEN WB300XWT250X2000',
    fichero: 'OK410129.dwg', medidasMm: [2000, 900],
    grupos: superiorPerforada(2000, { tapasJuntas: true }),
  },
  '410129-0206': {
    descripcion: 'PLANE TWP OBEN WB300XWT250X2200',
    fichero: 'OK410129.dwg', medidasMm: [2200, 900],
    grupos: superiorPerforada(2200, { agujeros: 5, tapasJuntas: true }),
  },
  '410129-0209': {
    descripcion: 'PLANE TWP OBEN WB300XWT300X3400',
    fichero: 'OK410129.dwg', medidasMm: [3400, 1000],
    grupos: superiorPerforada(3400, { alto: 1000, agujeros: 9, tapa: [340, 370] }),
  },
  '410129-0212': {
    descripcion: 'TOP PVC WB300XWT250X1900 BLACK',
    fichero: 'OK410129.dwg', medidasMm: [1900, 900],
    grupos: superiorPerforada(1900, { tapasJuntas: true, cerrarBase: true, frentesPorTirada: 2 }),
  },
  '410130-0165': {
    descripcion: 'PLANE SC SEITLICH WB300XWT250XH2500 PARKING GUIDE WHITE/STANDARD (750MM)',
    fichero: 'OK410130.dwg', medidasMm: [2500, 900],
    grupos: lateral(2500, 900, [60, 10, 50],
      { ancho: 324.1, alto: 340, xs: [104.1, 204.1], ys: [70, 170, 270], lisa: [320, 340] }, 'frentes con marca blanca', 5),
  },
  '410130-0166': {
    descripcion: 'PLANE SC SEITLICH WB300 X WT300 X H2450 PARKING GUIDE WHITE/STANDAR (750MM)',
    fichero: 'OK410130.dwg', medidasMm: [2450, 1000],
    grupos: lateral(2450, 1000, [60, 10, 50],
      { ancho: 340, alto: 373, xs: [70, 170, 270], ys: [170, 270], lisa: [340, 370] },
      'frentes con marca blanca', 3, { material: { ...lona3, anchoRolloMm: 1000 } }),
  },
  '410130-0167': {
    descripcion: 'PLANE SC SEITLICH WB400XWT300XH2900 PARKING GUIDE YELLOW RAL 1021 STANDARD (750MM)',
    fichero: 'OK410130.dwg', medidasMm: [2900, 1100],
    grupos: lateral(2900, 1100, [60, 10, 50],
      { ancho: 373, alto: 440, xs: [103, 203], ys: [120, 220, 320], lisa: [370, 440] },
      'frentes con marca amarilla RAL 1021', 4, { ancho: 400, rotulo: 'A' }),
  },
  '410130-0169': {
    descripcion: 'PLANE SC SEITLICH WB300XWT300XH3400 PARKIING GUIDE WHITE/STANDARD (750MM)',
    fichero: 'OK410130.dwg', medidasMm: [3400, 1000],
    grupos: lateral(3400, 1000, [60, 10, 50],
      { ancho: 340, alto: 373, altoLisa: 370, travesano: 'DISCO1', xs: [70, 170, 270], ys: [170, 270], lisasPorBloque: 2 },
      'frentes con marca blanca', 4),
  },
  '410130-0171': {
    descripcion: 'PLANE SC SEITLICH WB300 X WT300 X H4300 PARKING GUIDE WHITE / STANDARD (750MM)',
    fichero: 'OK410130.dwg', medidasMm: [4300, 1000],
    grupos: lateral(4300, 1000, [60, 10, 50],
      { ancho: 340, alto: 373, altoLisa: 370, travesano: 'DISCO1', xs: [70, 170, 270], ys: [170, 270], lisasPorBloque: 2 },
      'frentes con marca blanca', 4),
  },
  '410130-0098': {
    descripcion: 'PLANE SC SEITLICH 300X300X2700 PKG WHITE/CONTINUOUSLLY H=2700',
    fichero: 'OK410130.dwg', medidasMm: [2700, 1000],
    grupos: lateral(2700, 1000, [50, 10, 50],
      { ancho: 340, alto: 373, altoLisa: 370, travesano: 'DISCO1', xs: [70, 170, 270], ys: [170, 270], alternas: true },
      'frentes con marca blanca continua', 5, { continua: true }),
  },
  '410130-0170': {
    descripcion: 'PLANE SC SEITLICH WB300XWT300XH2780 PARKING GUIDE YELLOW RAL 1021/STANDARD (750MM)',
    fichero: 'OK410130.dwg', medidasMm: [2780, 1000],
    grupos: lateral(2780, 1000, [60, 10, 50],
      { ancho: 340, alto: 373, altoLisa: 370, travesano: 'DISCO1', xs: [70, 170, 270], ys: [170, 270], lisasPorBloque: 2 },
      'frentes con marca amarilla RAL 1021', 2, { rotulo: 'A' }),
  },
  '410130-0172': {
    descripcion: 'PLANE SC SEITLICH WB350XWT300XH2780 PARKIING GUIDE YELLOW RAL1021/STANDARD (750MM)',
    fichero: 'OK410130.dwg', medidasMm: [2780, 1050],
    grupos: lateral(2780, 1050, [60, 10, 50],
      { ancho: 390, alto: 373, altoLisa: 370, travesano: 'DISCO1', xs: [95, 195, 295], ys: [103, 203], alternas: true },
      'frentes con marca amarilla RAL 1021', 2, { ancho: 350, rotulo: 'A' }),
  },
  '410130-0173': {
    descripcion: 'PLANE SC SEITLICH 300X300X3100 PARKING GUIDE WHITE/CONTINUOSUSLY WITH H=3100MM',
    fichero: 'OK410130.dwg', medidasMm: [3100, 1000],
    grupos: lateral(3100, 1000, [50, 10, 50],
      { ancho: 340, alto: 373, altoLisa: 370, travesano: 'DISCO1', xs: [70, 170, 270], ys: [170, 270], alternas: true },
      'frentes con marca blanca continua', 4, { continua: true }),
  },
  '410130-0175': {
    descripcion: 'PLANE SC SEITLICH WB300XWT250XH2300 PARKING GUIDE WHITE/STANDARD (750MM)',
    fichero: 'COMBURSA (CRAWFORD)2.dwg', medidasMm: [2300, 900],
    grupos: lateral(2300, 900, [51.7486, 10, 50],
      { ancho: 324.1, alto: 340, travesano: 'DISCO1', recorteLisa: 4.1, xs: [104.1, 204.1], ys: [70, 170, 270] }, 'frentes con marca', 5),
  },
  '410130-0018': {
    descripcion: 'SC SIDE CURTAIN 300X300X2400 ANFAHRSTREIFEN: WEIS/STANDARD',
    fichero: 'OK410130.dwg', medidasMm: [2400, 1000],
    grupos: lateral(2400, 1000, [50, 50, 100],
      { ancho: 340, alto: 370, travesano: 'DISCO2', recorteLisa: 0, xs: [70, 170, 270], ys: [170, 270] }, 'frentes con marca blanca', 4),
  },
  '410130-0015': {
    descripcion: 'SC SIDE CURTAIN 00X300X2650 PARKING GUIDE:WHITE/ST',
    fichero: 'OK410130.dwg', medidasMm: [2650, 1000],
    grupos: lateral(2650, 1000, [50, 10, 50],
      { ancho: 340, alto: 370, travesano: 'DISCO1', xs: [70, 170, 270], ys: [170, 270], alternas: true }, 'frentes con marca blanca', 4),
  },
  '410130-0017': {
    descripcion: 'SC SIDE CURTAIN 300X300X2500 PARK GUIDE=WHITE',
    fichero: 'OK410130.dwg', medidasMm: [2500, 1000],
    grupos: lateral(2500, 1000, [60, 10, 50],
      { ancho: 340, alto: 370, travesano: 'DISCO1', recorteLisa: 0, xs: [70, 170, 270], ys: [170, 270] }, 'frentes con marca blanca', 5),
  },
  '410130-0006': {
    descripcion: 'SC SIDE CURTAIN 300X300X3000 ANFAHRSTREIFEN:WEI?/S',
    fichero: 'OK410130.dwg', medidasMm: [3000, 1000],
    grupos: lateral(3000, 1000, [50, 0, 50],
      { ancho: 340, alto: 370, travesano: 'DISCO1', recorteLisa: 0, xs: [70, 170, 270], ys: [170, 270], alternas: true }, 'frentes con marca blanca', 5),
  },
  '410130-0003': {
    descripcion: 'PLANE SC SEITLICH300X300X2800ANFAHRSTREIFEN:WEISS:S',
    fichero: 'OK410130.dwg', medidasMm: [2800, 1000],
    grupos: lateral(2800, 1000, [50, 50, 100],
      { ancho: 340, alto: 370, travesano: 'DISCO1', xs: [70, 170, 270], ys: [170, 270],
        alternas: true, perforadaPrimero: true }, 'frentes con marca blanca', 4),
  },
  '410130-0004': {
    descripcion: 'PLANE SC SEITLICH300X300X2900 ANFAHRSTREIFEN:WEISSS',
    fichero: 'OK410130.dwg', medidasMm: [2900, 1000],
    grupos: lateral(2900, 1000, [50, 50, 100],
      { ancho: 340, alto: 370, travesano: 'DISCO1', recorteLisa: 0, xs: [70, 170, 270], ys: [170, 270] }, 'frentes con marca blanca', 4),
  },
  '410134-0002': {
    descripcion: 'PLANE SC STANDARD 300X300X2500 OP=600 PVC SCHWARZ, REINFORCED',
    fichero: 'OK410134.dwg', medidasMm: [2500, 1000], grupos: superiorConTapasJuntas,
  },
  '410135-0106': {
    descripcion: 'PLANE TWP OBEN WB300XWT300X3600 OP=600 SCHWARZ',
    fichero: 'OK410135.dwg', medidasMm: [3600, 1000],
    grupos: superiorPlastelConAbertura(3600, 8, { tapasJuntas: false, marcarTaladros: false, bocaSueltaEnOrillo: true }),
  },
  '410135-0108': {
    descripcion: 'PLANE TWP OBEN WB300XWT300X3200 OP=600 SCHWARZ SCHWARZ',
    fichero: 'OK410135.dwg', medidasMm: [3200, 1000], grupos: superiorPlastelConAbertura(3200, 7),
  },
  '410135-0109': {
    descripcion: 'PLANE TWP OBEN WB300XWT300X3400 OP=600 SCHWARZ SCHWARZ',
    fichero: 'OK410135.dwg', medidasMm: [3400, 1000], grupos: superiorPlastelConAbertura(3400, 8),
  },
  '410137-0037': {
    descripcion: 'PLANE SC STANDARD WB300XWT400XB2500',
    fichero: 'OK410137.dwg', medidasMm: [2500, 1200], grupos: superiorPlastelConFrenteAlto,
  },
  '410137-0038': {
    descripcion: 'PLANE SC STANDARD WB300XWT300XB4500, OP=700 SCHWARZ SCHWARZ',
    fichero: 'OK410137.dwg', medidasMm: [4500, 1000], grupos: superiorPlastelConFrenteMarcado(4500),
  },
  '410137-0039': {
    descripcion: 'PLANE SC STANDARD WB300XWT300XB4580, OP=700 SCHWARZ SCHWARZ',
    fichero: 'OK410137.dwg', medidasMm: [4580, 1000], grupos: superiorPlastelConFrenteMarcado(4580),
  },
  '410143-0002': {
    descripcion: 'PLANE SC IN COMPLETE WIDTH WB400XWT300XB3350 OP=600 PVC BACLK, 2MM REINFORCED',
    fichero: 'HOK410143.dwg', medidasMm: [3350, 1100], grupos: superiorConAbertura(3350, {
      altoCuerpo: 1100, agujeros: 8, porTirada: 1, anchoTapa: 440, borde: 400, fondo: 175,
    }),
  },
  '410143-0006': {
    descripcion: 'PLANE TWP OBEN TWB250XTWT350XB3100 OP=600 PVC BLACK 2MM REINFORCED',
    fichero: 'HOK410143.dwg', medidasMm: [3100, 1050],
    grupos: superiorConAbertura(3100, {
      altoCuerpo: 1050, agujeros: 7, alturaAgujeros: 200, marcaInferior: 400, porTirada: 2, borde: 250, fondo: 325,
      tapasJuntas: { ancho: 290, alto: 420, capa: 'CUTTER' }, cerrarFrenteSuelto: false,
    }),
  },
  '410143-0007': {
    descripcion: 'PLANE SC IN COMPLETE WIDTH WB300XWT300XB3000 OP=700 PVC BLACK, 2MM REINFORCED',
    fichero: 'HOK410143.dwg', medidasMm: [3000, 1000],
    grupos: superiorConAbertura(3000, {
      altoCuerpo: 1000, agujeros: 7, porTirada: 2, anchoTapa: 340, tapasEnDosFilas: true, borde: 300, fondo: 375,
    }),
  },
  '410149-0001': {
    descripcion: 'PLANE TWP OBEN TRWB500XTFWB400XTWT300XB3400',
    fichero: 'HOK410149.dwg', medidasMm: [3400, 1116.2], grupos: superiorConTapasTrapezoidales(3400),
  },
  '410149-0002': {
    descripcion: 'PLANE TWP OBEN TRWB500XTFWB400XTWT300XB3350',
    fichero: 'HOK410149.dwg', medidasMm: [3350, 1116.2], grupos: superiorConTapasTrapezoidales(3350),
  },
  '410149-0003': {
    descripcion: 'PLANE TWP OBEN TRWB500XTFWB400TWT300XB3100',
    fichero: 'HOK410149.dwg', medidasMm: [3100, 1116.2], grupos: superiorConTapasTrapezoidales(3100, false),
  },
  '410170-0001': {
    descripcion: 'PLANE RIGHT SCHUPPEN/REINFORCED 2MM H=2600 SWB FRONT=400 SWB=300, SWT=300 PKG 750MM, SIMILAR DRAW. OK410173 BUT WITH SWB FRONT AND SWB REAR',
    fichero: 'OK410170.dwg', medidasMm: [2600, 1116.2], grupos: conMano('410170-0001', true),
  },
  '410171-0001': {
    descripcion: 'PLANE LEFT SCHUPOEN/REINFORCED 2MM H=2600 SWB FRONT=400 SWB REAR=300 SWT=300 PKG STD 750MM, SIMILAR DRAW. OK410172BUT WITH SWB FRONT AND SWB REAR',
    fichero: 'OK410171.dwg', medidasMm: [2600, 1116.2], grupos: conMano('410171-0001', false),
  },
  '410174-0062': {
    descripcion: 'PLANE SEITE MIT SCHUPPEN WB300XWT300XH3060 WHITE PARKING GUIDE 750MM, BLACK PVC',
    fichero: 'OK410174.dwg', medidasMm: [3060, 1000], grupos: lateralConSolapasSeparadas,
  },
  '410179-0054': {
    descripcion: 'PLANE 2MM WB=300 WT=300 H=2900 SCHWARZ PVC, WHITE PKG 750MM',
    fichero: 'OK410179.dwg', medidasMm: [2900, 1000], grupos: lateralConMuestra,
  },
  '410241-0019': {
    descripcion: 'SIDE LEFT SNH2400 SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350 GLOSSY BLK PVC',
    fichero: 'HOK410241-0015.dwg', medidasMm: [420, 2426.7], grupos: lateralCincoPanos('B', 2420),
  },
  '410242-0019': {
    descripcion: 'SIDE RIGHT SNH2400_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350 GLOSSYBLK PVC',
    fichero: 'HOK410242-0015.dwg', medidasMm: [420, 2426.7], grupos: lateralCincoPanos('C', 2420),
  },
  '410251-0006': {
    descripcion: 'LEFT PVC GLOSSY BLACK_WS 1200X200_SNH2100_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350',
    fichero: 'HOK410251.dwg', medidasMm: [420, 2126.7], grupos: lateralCincoPanos('B', 2120, true),
  },
  '410252-0006': {
    descripcion: 'RIGHT PVC GLOSSY BLACK_WS 1200X200_SNH2100_SWBO400_SWBU300_SWTO400_SWTU250_WTM310_WTMH1350',
    fichero: 'HOK410252.dwg', medidasMm: [420, 2126.7], grupos: lateralCincoPanos('C', 2120, true),
  },
  '410300-0001': {
    descripcion: 'SPECIAL PVC 2MM BLACK, 500X490 - 200/170MM WELDED',
    fichero: 'OK410300.dwg', medidasMm: [1144, 985.16], grupos: piezaSoldada500,
  },
  '410300-0005': {
    descripcion: 'SPECIAL PVC 2MM BLACK, 430X370- 170/200MM WELDED',
    fichero: 'OK410300.dwg', medidasMm: [1077.09, 862.828], grupos: piezaSoldada(370, [559.028, 798.702]),
  },
  '410300-0006': {
    descripcion: 'SPECIAL PVC 2MM BLACK, 430X360- 170/200MM WELDED',
    fichero: 'OK410300.dwg', medidasMm: [1077.09, 852.828], grupos: piezaSoldada(360, [571.316, 789.559]),
  },
  '410182-0031': {
    descripcion: 'PLANE OBEN 2MM SC WB=300 WT=300 B=2500 SCHWARZ',
    fichero: 'OK410182.dwg', medidasMm: [2500, 1000], grupos: superiorConTapasPvc(2500, 6, 150, 2040, 2),
  },
  '410182-0037': {
    descripcion: 'PLANE OBEN 2MM SC WB=300 WT=300 B=3100 SCHWARZ',
    fichero: 'OK410182.dwg', medidasMm: [3100, 1000], grupos: superiorConTapasPvc(3100, 8, 250, 1200, 1),
  },
};

const sinCorteLocalizado = new Set([
  '410121-0001', '410122-0006', '410129-0116', '410129-0200', '410129-0210', '410129-0213',
  '410130-0088', '410130-0176', '410130-0177', '410172-0107', '410182-0036',
  '410182-0038', '410185-0001', '410241-0014', '410242-0007',
]);

/** Para proponer la descripción en las líneas metidas a mano. */
export const codigosCortina410 = () => Object.keys(modelos);
export const descripcionCortina410 = codigo => modelos[codigo]?.descripcion ?? null;

export function calcularCortina410(linea, codigo) {
  const modelo = modelos[codigo];
  const familia = codigo.slice(0, 6);
  const motivos = [];
  if (!String(linea.of_ ?? '').trim()) motivos.push('Falta la OF de RPS.');
  if (!Number.isSafeInteger(linea.cantidad) || linea.cantidad <= 0) motivos.push('La cantidad de RPS debe ser un entero positivo.');
  if (!modelo) motivos.push(sinCorteLocalizado.has(codigo)
    ? 'Sin corte de taller para contrastar.'
    : 'Falta contrastar las piezas, los materiales y las herramientas de esta cortina con un corte de taller.');
  else if (String(linea.descripcion ?? '').trim().toUpperCase().replace(/\s+/g, ' ').replace(/\.+$/, '') !== modelo.descripcion) {
    motivos.push('La descripción de RPS difiere de la variante de cortina contrastada. Revisa las medidas, la mano y los materiales.');
  }
  if (motivos.length) return { estado: 'a-mano', codigo, familia, motivos, avisos: [] };
  return { estado: 'generado', codigo, familia, motivos, avisos: [], cantidadPedida: linea.cantidad,
    grupos: modelo.grupos, pieza: { medidasMm: modelo.medidasMm },
    fuentePlantilla: { fichero: modelo.fichero, rotulo: codigo }, referencia: linea.CodArticle };
}

function entidadesDe(operaciones, rotulos = []) {
  const e = entidadesVacias();
  for (const [capa, x1, y1, x2, y2] of operaciones) {
    if (y2 === undefined) e.circulos.push({ capa, x: x1, y: y1, r: x2 });
    else e.lineas.push({ capa, x1, y1, x2, y2 });
  }
  for (const rotulo of rotulos) e.textos.push({ h: 10, ...rotulo, capa: 'ROTULADOR', literal: true });
  return e;
}

function columnaPvc(pares, { ancho, alto: altoTapa, altoLisa = altoTapa, travesano, recorteLisa = 0,
  xs, ys, alternas, perforadaPrimero = false, lisasPorBloque }) {
  const alto = pares * (altoTapa + altoLisa);
  const operaciones = [['DISCO1', 0, 0, 0, alto], ['DISCO1', ancho, 0, ancho, alto]];
  const orden = [];
  if (lisasPorBloque) {
    for (let quedan = pares; quedan > 0; quedan -= lisasPorBloque) {
      const bloque = Math.min(quedan, lisasPorBloque);
      orden.push(...Array(bloque).fill(false), ...Array(bloque).fill(true));
    }
  } else {
    for (let i = 0; i < 2 * pares; i++) orden.push(alternas ? (i % 2 === 0) === perforadaPrimero : i < pares);
  }
  let y = 0;
  for (const perforada of orden) {
    const inicio = y;
    y += perforada ? altoTapa : altoLisa;
    operaciones.push([travesano, !perforada && y < alto ? recorteLisa : 0, y, ancho, y]);
    if (perforada) operaciones.push(...xs.flatMap(x => ys.map(centro => ['CUTTER', x, centro + inicio, 20])));
  }
  return entidadesDe(operaciones);
}

export function generarProgramasCortina(g, sueltas, muestras = 1) {
  return g.grupos.flatMap(p => {
    const marcados = p.marcasDeMuestra ? muestras : 0;
    const cantidad = g.cantidadPedida * p.gruposPorUnidad - marcados;
    const capacidad = sueltas && (p.nombre === 'cuerpos' || p.tapasJuntoAlCuerpo) ? 1 : p.porTirada;
    const [largoMm, alto] = p.medidasMm;
    return [[1, marcados, p.marcasDeMuestra], [capacidad, Math.floor(cantidad / capacidad)], [cantidad % capacidad, 1]]
      .filter(([n, repeticiones]) => n && repeticiones)
      .map(([n, repeticiones, marcas]) => {
        const largoTotal = p.anchoTapa ? largoMm * n : largoMm + (p.tapasJuntoAlCuerpo?.ancho ?? 0);
        const anchoOcupadoMm = p.anchoTapa ? alto : alto * n;
        let entidades;
        if (p.tapa) entidades = columnaPvc(n, p.tapa);
        else if (p.anchoTapa) entidades = entidadesDe(tapasEnFilas(n, p.anchoTapa, 2));
        else if (p.frentesEnfrentados) {
          entidades = cortarFrentesEnfrentados(n, largoMm, alto, p);
        }
        else {
          entidades = entidadesVacias();
          const base = entidadesDe(marcas ? [...p.operaciones, ...marcas] : p.operaciones, p.rotulos);
          for (let i = 0; i < n; i++) unirEntidades(entidades, desplazarEntidades(base, 0, i * alto));
          if (p.tapasJuntoAlCuerpo) {
            const { ancho, alto: altoTapa, capa, cerrarBase } = p.tapasJuntoAlCuerpo;
            const cortes = tapasEnFilas(1, ancho, 2 * n, altoTapa, capa).slice(1);
            unirEntidades(entidades, desplazarEntidades(entidadesDe(cortes), largoMm, 0));
            if (cerrarBase) unirEntidades(entidades, entidadesDe([[capa, 0, 0, largoTotal, 0]]));
          }
          if (p.cerrarSiSuelto && n === 1) {
            unirEntidades(entidades, entidadesDe([['CUTTER', 0, 0, largoMm, 0]]));
          }
        }
        entidades.textos.push({ capa: 'texto', x: 100, y: anchoOcupadoMm + 120, h: 200, literal: true, valor: g.referencia },
          { capa: 'texto', x: 100, y: anchoOcupadoMm + 420, h: 200, literal: true, valor: `x${repeticiones}` });
        return { tipo: 'cortina', panos: 0, piezas: p.piezasPorGrupo * n, gruposDePiezas: n,
          nombrePiezas: marcas ? 'cuerpos con marca de muestra (cortar primero)' : p.nombre,
          material: p.material.nombre, anchoRolloMm: p.material.anchoRolloMm, largoMm: largoTotal, anchoOcupadoMm, repeticiones, entidades };
      });
  });
}

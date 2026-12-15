import * as THREE from 'three';

// Materiales del render: lona de PVC (tejido con algo de brillo), chapa galvanizada, latón de
// los ollaos, goma blanca y herrajes; y, del remolque genérico, neumáticos, pilotos rojos y ámbar. Las texturas se pintan en un canvas; en las pruebas (sin
// DOM) se piden sin texturas.

export type ClaveMaterial =
  | 'lona' | 'lonaOscura' | 'chapa' | 'laton' | 'hueco' | 'goma' | 'oscuro' | 'malla' | 'cincha' | 'herraje' | 'tirador'
  | 'guardabarros' | 'neumatico' | 'piloto' | 'ambar';
export type Materiales = Record<ClaveMaterial, THREE.Material>;

/** Materiales adicionales del chasis detallado en pantalla (lanza/eje, llanta y buje). */
export type ClaveMaterialExtra = 'acero' | 'llanta' | 'buje';
export type MaterialesExtra = Record<ClaveMaterialExtra, THREE.Material>;
export interface MaterialesPantalla {
  base: Materiales;
  extra: MaterialesExtra;
}

function lienzo(lado: number, pintar: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = lado;
  canvas.height = lado;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  pintar(ctx);
  const textura = new THREE.CanvasTexture(canvas);
  textura.wrapS = THREE.RepeatWrapping;
  textura.wrapT = THREE.RepeatWrapping;
  return textura;
}

/** Trama y urdimbre del tejido: las UV van en centímetros, así que se repite cada 2 cm. */
function texturaTejido() {
  const t = lienzo(64, (ctx) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 64; i += 4) {
      ctx.fillStyle = i % 8 ? '#9a9a9a' : '#6a6a6a';
      ctx.fillRect(i, 0, 2, 64);
      ctx.fillRect(0, i, 64, 2);
    }
  });
  t?.repeat.set(0.5, 0.5);
  return t;
}

/**
 * Ondulaciones suaves de la lona tensada (cada 1,6 m): la lona nunca queda plana como una chapa y
 * el brillo del PVC se ve justo en esas ondas. Es un mapa de normales hecho de senos con
 * frecuencias enteras, así que se repite sin costuras. Va en la capa de barniz (clearcoat): la
 * trama del tejido sigue en el bumpMap de la base, y three.js no mezcla bumpMap y normalMap en la
 * misma capa.
 */
const PERIODO_ONDAS = 200;
const ONDAS: Array<[number, number, number, number]> = [
  // [frecuencia u, frecuencia v, amplitud, fase]
  [1, 0, 1, 0.3], [0, 1, 0.8, 1.7], [1, 1, 0.55, 2.9], [2, -1, 0.4, 0.8],
  [2, 1, 0.2, 4.1], [-1, 2, 0.18, 5.2],
];
function texturaOndas() {
  const lado = 256;
  const t = lienzo(lado, (ctx) => {
    const imagen = ctx.createImageData(lado, lado);
    for (let y = 0; y < lado; y += 1) {
      for (let x = 0; x < lado; x += 1) {
        let du = 0;
        let dv = 0;
        for (const [fu, fv, a, fase] of ONDAS) {
          const c = a * Math.cos(2 * Math.PI * (fu * x + fv * y) / lado + fase);
          du += c * fu;
          dv += c * fv;
        }
        const n = new THREE.Vector3(-du * 0.05, -dv * 0.05, 1).normalize();
        const i = (y * lado + x) * 4;
        imagen.data[i] = (n.x * 0.5 + 0.5) * 255;
        imagen.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
        imagen.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
        imagen.data[i + 3] = 255;
      }
    }
    ctx.putImageData(imagen, 0, 0);
  });
  t?.repeat.set(1 / PERIODO_ONDAS, 1 / PERIODO_ONDAS);
  return t;
}

/** Malla mosquitera de la ventana: hilos opacos y huecos transparentes de 1,5 mm. A la distancia del
 *  render los hilos no se distinguen (como en las fotos): los mipmaps los funden en una trama gris
 *  translúcida en vez de dibujar un damero que no existe. */
function texturaRejilla() {
  const t = lienzo(32, (ctx) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 32; i += 8) {
      ctx.fillRect(i, 0, 2, 32);
      ctx.fillRect(0, i, 32, 2);
    }
  });
  t?.repeat.set(1 / 0.6, 1 / 0.6);
  return t;
}

/** Materiales de pantalla (sin los extras del chasis detallado). Lo usan las pruebas unitarias. */
export function crearMateriales(color: string, { texturas }: { texturas: boolean }): Materiales {
  const { base, extra } = crearMaterialesPantalla(color, { texturas });
  const usadasEnBase = new Set<THREE.Texture>();
  for (const material of Object.values(base)) {
    for (const valor of Object.values(material)) if (valor instanceof THREE.Texture) usadasEnBase.add(valor);
  }
  const texturasExtra = new Set<THREE.Texture>();
  for (const material of Object.values(extra)) {
    for (const valor of Object.values(material)) {
      if (valor instanceof THREE.Texture && !usadasEnBase.has(valor)) texturasExtra.add(valor);
    }
    material.dispose();
  }
  texturasExtra.forEach((t) => t.dispose());
  return base;
}

/**
 * Materiales de la hoja de taller (fase 4). La impresora del taller es de blanco y negro, así que
 * el dibujo se piensa en grises: lona gris claro, cajón y chasis en otro gris, goma y ollaos en
 * negro. Mismas claves que en pantalla y sin texturas: en papel la trama del tejido solo ensucia.
 */
export function crearMaterialesImpresion(): Materiales {
  // Las caras, un pelo hacia el fondo: las aristas (líneas justo en su borde) ganan siempre la
  // pelea de profundidad y salen enteras, no a trazos.
  const mate = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({
    color, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...extra,
  });
  const doble = { side: THREE.DoubleSide };
  return {
    // La lona y los cierres mandan (Iván, 15/12/2026): cajón, chasis y ruedas, en gris claro; cinchas,
    // dientes y tirador de la cremallera, blancos con su arista oscura; herrajes, velcro y gomas, casi negros.
    lona: mate('#eeeeee', doble),
    lonaOscura: mate('#b4b4b4', doble),
    chapa: mate('#d2d2d2'),
    laton: mate('#111111'),
    hueco: new THREE.MeshBasicMaterial({ color: '#000000' }),
    goma: mate('#111111'),
    oscuro: mate('#161616', doble),
    malla: mate('#8c8c8c', { ...doble, transparent: true, opacity: 0.55 }),
    cincha: mate('#ffffff', doble),
    herraje: mate('#1a1a1a'),
    tirador: mate('#ffffff'),
    guardabarros: mate('#dadada', doble),
    neumatico: mate('#a0a0a0'),
    piloto: mate('#c4c4c4'),
    ambar: mate('#cccccc'),
  };
}

function lienzoRect(ancho: number, alto: number, pintar: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  pintar(ctx);
  const textura = new THREE.CanvasTexture(canvas);
  textura.wrapS = THREE.RepeatWrapping;
  textura.wrapT = THREE.RepeatWrapping;
  return textura;
}

/** Generador determinista sencillo para texturas procedurales reproducibles. */
function generadorAzar(semillaInicial: number) {
  let s = semillaInicial >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Texturas de chapa galvanizada clara y uniforme: flor de zinc muy fina (~1 cm, apenas visible
 * de cerca) con variación mínima de tono y rugosidad para que el cajón sea un gris metálico claro
 * con reflejo sutil del entorno, sin manchas ni efecto camuflaje que compita con la lona.
 */
function texturasGalvanizado() {
  if (typeof document === 'undefined') return null;
  const lado = 256;
  const azar = generadorAzar(7919);
  const puntos: Array<{ x: number; y: number; tono: number; rug: number }> = [];
  for (let i = 0; i < 220; i += 1) {
    puntos.push({
      x: azar() * lado,
      y: azar() * lado,
      tono: 0.985 + azar() * 0.03,
      rug: 0.31 + azar() * 0.065,
    });
  }

  // Celdas finas tileables (~0,8–1,2 cm reales con repetición cada 14 cm).
  const celdas = new Uint8Array(lado * lado);
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      let mejor = 0;
      let dMin = Infinity;
      for (let i = 0; i < puntos.length; i += 1) {
        let dx = Math.abs(x - puntos[i].x);
        let dy = Math.abs(y - puntos[i].y);
        if (dx > lado / 2) dx = lado - dx;
        if (dy > lado / 2) dy = lado - dy;
        const d = dx * dx + dy * dy;
        if (d < dMin) {
          dMin = d;
          mejor = i;
        }
      }
      celdas[y * lado + x] = mejor;
    }
  }

  const mapaColor = lienzo(lado, (ctx) => {
    const img = ctx.createImageData(lado, lado);
    const rGrano = generadorAzar(313);
    for (let i = 0; i < lado * lado; i += 1) {
      const p = puntos[celdas[i]];
      const grano = (rGrano() - 0.5) * 3.5;
      const v = Math.min(255, Math.max(0, 214 * p.tono + grano));
      const idx = i * 4;
      img.data[idx] = v * 0.98;
      img.data[idx + 1] = v * 0.995;
      img.data[idx + 2] = Math.min(255, v * 1.015);
      img.data[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
  if (mapaColor) {
    mapaColor.colorSpace = THREE.SRGBColorSpace;
    mapaColor.repeat.set(1 / 14, 1 / 14);
    mapaColor.anisotropy = 4;
  }

  const mapaRugosidad = lienzo(lado, (ctx) => {
    const img = ctx.createImageData(lado, lado);
    const rGrano = generadorAzar(971);
    for (let i = 0; i < lado * lado; i += 1) {
      const p = puntos[celdas[i]];
      const grano = (rGrano() - 0.5) * 5;
      const v = Math.min(255, Math.max(60, Math.round(p.rug * 255 + grano)));
      const idx = i * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
  if (mapaRugosidad) {
    mapaRugosidad.repeat.set(1 / 14, 1 / 14);
    mapaRugosidad.anisotropy = 4;
  }

  return { mapaColor, mapaRugosidad };
}

/** Acero estructural cepillado fino para lanza, eje y guardabarros. */
function texturaAceroCepillado() {
  const t = lienzo(128, (ctx) => {
    const azar = generadorAzar(5113);
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 1) {
      const tono = Math.round(132 + azar() * 34);
      ctx.fillStyle = `rgb(${tono},${tono},${tono})`;
      ctx.fillRect(0, y, 128, 1);
    }
  });
  if (t) t.repeat.set(2, 2);
  return t;
}

/**
 * Dibujo de banda de rodadura y flanco para `LatheGeometry` de la rueda:
 * U recorre la circunferencia (se repite 18 veces) y V va de un talón al otro (0..1),
 * con la banda de rodadura ocupando el centro (0,27..0,73).
 */
function texturasNeumatico() {
  if (typeof document === 'undefined') return null;
  const w = 128;
  const h = 256;

  // Dibujamos el mapa de altura (0 = surco profundo, 255 = taco/flanco alto) y derivamos color y rugosidad.
  const altura = document.createElement('canvas');
  altura.width = w;
  altura.height = h;
  const hctx = altura.getContext('2d');
  if (!hctx) return null;

  // Flancos lisos a altura media-alta.
  hctx.fillStyle = '#c8c8c8';
  hctx.fillRect(0, 0, w, h);

  // Líneas moldeadas sutiles en los flancos.
  hctx.strokeStyle = '#9e9e9e';
  hctx.lineWidth = 2;
  for (const vy of [0.12, 0.21, 0.79, 0.88]) {
    hctx.beginPath();
    hctx.moveTo(0, vy * h);
    hctx.lineTo(w, vy * h);
    hctx.stroke();
  }

  // Banda de rodadura: tacos altos con canales longitudinales y surcos transversales en V.
  const y0 = Math.round(h * 0.27);
  const y1 = Math.round(h * 0.73);
  hctx.fillStyle = '#ececec';
  hctx.fillRect(0, y0, w, y1 - y0);

  // 3 canales circunferenciales profundos.
  hctx.fillStyle = '#141414';
  for (const vc of [0.39, 0.5, 0.61]) {
    hctx.fillRect(0, Math.round(vc * h) - 4, w, 8);
  }

  // Surcos transversales / en chevron que se repiten sin costura en U.
  hctx.strokeStyle = '#181818';
  hctx.lineCap = 'butt';
  hctx.lineWidth = 10;
  for (const ox of [-w, 0, w]) {
    // Hombro izquierdo (bloques diagonales).
    hctx.beginPath();
    hctx.moveTo(ox + 18, y0 - 2);
    hctx.lineTo(ox + 52, Math.round(0.39 * h));
    hctx.stroke();
    // Hombro derecho (simétrico en chevron).
    hctx.beginPath();
    hctx.moveTo(ox + 18, y1 + 2);
    hctx.lineTo(ox + 52, Math.round(0.61 * h));
    hctx.stroke();
    // Nervios centrales con cortes oblicuos desplazados.
    hctx.lineWidth = 7;
    hctx.beginPath();
    hctx.moveTo(ox + 72, Math.round(0.39 * h));
    hctx.lineTo(ox + 96, Math.round(0.5 * h));
    hctx.lineTo(ox + 72, Math.round(0.61 * h));
    hctx.stroke();
    hctx.lineWidth = 10;
  }

  // Pequeños sipes (cortes finos) en los tacos de los hombros.
  hctx.strokeStyle = '#404040';
  hctx.lineWidth = 3;
  for (const ox of [-w, 0, w]) {
    hctx.beginPath();
    hctx.moveTo(ox + 76, y0 + 2);
    hctx.lineTo(ox + 102, Math.round(0.38 * h));
    hctx.moveTo(ox + 76, y1 - 2);
    hctx.lineTo(ox + 102, Math.round(0.62 * h));
    hctx.stroke();
  }

  const datosAltura = hctx.getImageData(0, 0, w, h).data;

  const configurar = (t: THREE.CanvasTexture | null, esColor = false) => {
    if (!t) return null;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(18, 1);
    t.anisotropy = 4;
    if (esColor) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const mapaRelieve = configurar(new THREE.CanvasTexture(altura));

  const mapaColor = configurar(lienzoRect(w, h, (ctx) => {
    const img = ctx.createImageData(w, h);
    const azar = generadorAzar(2029);
    for (let i = 0; i < w * h; i += 1) {
      const a = datosAltura[i * 4] / 255;
      // Goma negra real: surcos casi negros (#101113), tacos y flanco goma carbón (#24262a).
      const base = 15 + a * 24 + (azar() - 0.5) * 4;
      const idx = i * 4;
      img.data[idx] = base;
      img.data[idx + 1] = base * 1.01;
      img.data[idx + 2] = base * 1.04;
      img.data[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }), true);

  const mapaRugosidad = configurar(lienzoRect(w, h, (ctx) => {
    const img = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i += 1) {
      const a = datosAltura[i * 4] / 255;
      // Surcos muy mates (0,96), goma exterior satinada mate (0,78).
      const r = Math.round((0.96 - a * 0.18) * 255);
      const idx = i * 4;
      img.data[idx] = r;
      img.data[idx + 1] = r;
      img.data[idx + 2] = r;
      img.data[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }));

  return { mapaColor, mapaRugosidad, mapaRelieve };
}

/** Relieve prismático fino para las lentes de los pilotos traseros. */
function texturaPiloto() {
  const t = lienzo(64, (ctx) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        ctx.fillStyle = (x + y) % 16 === 0 ? '#b8b8b8' : '#585858';
        ctx.fillRect(x, y, 7, 7);
      }
    }
  });
  if (t) t.repeat.set(3, 2);
  return t;
}

/**
 * Materiales del render 3D en pantalla: chapa galvanizada clara y uniforme, acero estructural en
 * lanza/eje/guardabarros, neumático con banda de rodadura, llanta y buje metálicos, y pilotos
 * acrílicos con emisión. La lona conserva exactamente su color y legibilidad.
 */
export function crearMaterialesPantalla(color: string, { texturas }: { texturas: boolean }): MaterialesPantalla {
  const tejido = texturas ? texturaTejido() : null;
  const rejilla = texturas ? texturaRejilla() : null;
  const ondas = texturas ? texturaOndas() : null;
  const galv = texturas ? texturasGalvanizado() : null;
  const aceroRug = texturas ? texturaAceroCepillado() : null;
  const ruedaTex = texturas ? texturasNeumatico() : null;
  const pilotoBump = texturas ? texturaPiloto() : null;

  const lona = (tono: THREE.Color) => new THREE.MeshPhysicalMaterial({
    color: tono, roughness: 0.48, metalness: 0, clearcoat: 0.24, clearcoatRoughness: 0.38,
    envMapIntensity: 0.52,
    side: THREE.DoubleSide, bumpMap: tejido, bumpScale: 0.15,
    clearcoatNormalMap: ondas, clearcoatNormalScale: new THREE.Vector2(0.45, 0.45),
  });

  const base: Materiales = {
    lona: lona(new THREE.Color(color)),
    lonaOscura: lona(new THREE.Color(color).multiplyScalar(0.8)),
    // Chapa del cajón galvanizada clara y uniforme: flor de zinc apenas visible de cerca.
    chapa: new THREE.MeshStandardMaterial({
      color: galv?.mapaColor ? '#e2e6eb' : '#c6ccd3',
      map: galv?.mapaColor ?? null,
      roughnessMap: galv?.mapaRugosidad ?? null,
      metalness: 0.62,
      roughness: galv?.mapaRugosidad ? 1.0 : 0.34,
      envMapIntensity: 1.15,
    }),
    laton: new THREE.MeshStandardMaterial({ color: '#dfb858', metalness: 0.96, roughness: 0.28, envMapIntensity: 1.2 }),
    hueco: new THREE.MeshBasicMaterial({ color: '#141518' }),
    goma: new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.68 }),
    oscuro: new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.76, side: THREE.DoubleSide }),
    malla: new THREE.MeshStandardMaterial({
      color: '#7d8286', roughness: 0.9, side: THREE.DoubleSide,
      transparent: true, alphaMap: rejilla, opacity: rejilla ? 1 : 0.55,
    }),
    cincha: new THREE.MeshStandardMaterial({ color: '#f4f4f1', roughness: 0.85, side: THREE.DoubleSide }),
    herraje: new THREE.MeshStandardMaterial({ color: '#c8ced4', metalness: 0.9, roughness: 0.26, envMapIntensity: 1.2 }),
    tirador: new THREE.MeshStandardMaterial({ color: '#e2e5e8', metalness: 0.65, roughness: 0.32 }),
    // Guardabarros de acero galvanizado claro curvado, en sintonía con la chapa del cajón.
    guardabarros: new THREE.MeshStandardMaterial({
      color: '#bfc6ce',
      roughnessMap: aceroRug,
      metalness: 0.72,
      roughness: aceroRug ? 0.5 : 0.3,
      envMapIntensity: 1.2,
      side: THREE.DoubleSide,
    }),
    // Neumático negro de goma con dibujo en la banda de rodadura.
    neumatico: new THREE.MeshStandardMaterial({
      color: ruedaTex?.mapaColor ? '#ffffff' : '#1b1d20',
      map: ruedaTex?.mapaColor ?? null,
      roughnessMap: ruedaTex?.mapaRugosidad ?? null,
      bumpMap: ruedaTex?.mapaRelieve ?? null,
      bumpScale: 1.35,
      metalness: 0.02,
      roughness: ruedaTex?.mapaRugosidad ? 1.0 : 0.86,
    }),
    // Pilotos acrílicos con brillo especular y emisión viva (sin quemar con AgX).
    piloto: new THREE.MeshPhysicalMaterial({
      color: '#b81018',
      emissive: '#b8141a',
      emissiveIntensity: 0.65,
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      bumpMap: pilotoBump,
      bumpScale: 0.12,
    }),
    ambar: new THREE.MeshPhysicalMaterial({
      color: '#e67d12',
      emissive: '#d86808',
      emissiveIntensity: 0.55,
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      bumpMap: pilotoBump,
      bumpScale: 0.12,
    }),
  };

  const extra: MaterialesExtra = {
    // Acero estructural galvanizado para lanza, eje, enganche y tubo de jockey.
    acero: new THREE.MeshStandardMaterial({
      color: '#aeb6bf',
      roughnessMap: aceroRug,
      metalness: 0.74,
      roughness: aceroRug ? 0.54 : 0.32,
      envMapIntensity: 1.2,
    }),
    // Llanta de acero/aluminio brillante.
    llanta: new THREE.MeshStandardMaterial({
      color: '#d2d8e0',
      metalness: 0.86,
      roughness: 0.24,
      envMapIntensity: 1.25,
    }),
    // Buje central y tuercas de acero más oscuro.
    buje: new THREE.MeshStandardMaterial({
      color: '#6b737d',
      metalness: 0.9,
      roughness: 0.3,
      envMapIntensity: 1.2,
    }),
  };

  return { base, extra };
}

export function liberarMateriales(materiales: Materiales) {
  const texturas = new Set<THREE.Texture>();
  for (const material of Object.values(materiales)) {
    for (const valor of Object.values(material)) if (valor instanceof THREE.Texture) texturas.add(valor);
    material.dispose();
  }
  texturas.forEach((t) => t.dispose());
}

export function liberarMaterialesPantalla(pantalla: MaterialesPantalla) {
  const texturas = new Set<THREE.Texture>();
  for (const grupo of [pantalla.base, pantalla.extra]) {
    for (const material of Object.values(grupo)) {
      for (const valor of Object.values(material)) if (valor instanceof THREE.Texture) texturas.add(valor);
      material.dispose();
    }
  }
  texturas.forEach((t) => t.dispose());
}

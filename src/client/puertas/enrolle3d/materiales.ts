import * as THREE from 'three';

// Materiales del rollo: lona de PVC satinada con su trama, canto de la lona (tejido claro entre dos capas de PVC),
// acero de los tubos y aluminio del perfil fleco. Las texturas se pintan aquí; la escena va en centímetros.

const TRAMA = 8; // hilos por baldosa
export const LADO_TRAMA = TRAMA * 0.11; // cm: unos 9 hilos por centímetro, como la lona de 900 g

function lienzo(ancho: number, alto: number, pintar: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = ancho; canvas.height = alto;
  pintar(canvas.getContext('2d')!);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Mapa de normales de una altura que se repite sin costura. */
function normales(lado: number, altura: (u: number, v: number) => number, fuerza: number) {
  const h = new Float32Array(lado * lado);
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) h[y * lado + x] = altura(x / lado, y / lado);
  const en = (x: number, y: number) => h[((y + lado) % lado) * lado + (x + lado) % lado];
  return lienzo(lado, lado, ctx => {
    const img = ctx.createImageData(lado, lado);
    for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
      const nx = (en(x - 1, y) - en(x + 1, y)) * fuerza, ny = (en(x, y - 1) - en(x, y + 1)) * fuerza, l = Math.hypot(nx, ny, 1);
      img.data.set([(nx / l * 0.5 + 0.5) * 255, (ny / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], (y * lado + x) * 4);
    }
    ctx.putImageData(img, 0, 0);
  });
}

const tafetan = (u: number, v: number) => {
  const x = u * TRAMA, y = v * TRAMA, arriba = (Math.floor(x) + Math.floor(y)) % 2 === 0;
  const hilo = (t: number) => Math.sin(Math.PI * (t % 1));
  return arriba ? hilo(x) * (0.55 + 0.45 * hilo(y)) : hilo(y) * (0.55 + 0.45 * hilo(x));
};
const aguas = (u: number, v: number) => {
  const T = 2 * Math.PI;
  return Math.sin(T * u + 0.4) + 0.7 * Math.sin(T * (u + v) + 2.1) + 0.5 * Math.sin(T * (2 * v - u) + 4) + 0.3 * Math.sin(T * (3 * u + v) + 1);
};

/** Los hilos de la lona y las aguas que le hacen los brillos. Se repiten cada `LADO_TRAMA` y cada 70 cm. */
export const relieveLona = (fuerza = 1.7) => ({ trama: normales(128, tafetan, fuerza), ondas: normales(128, aguas, 0.35) });

/** El canto: PVC, tejido de poliéster claro y PVC, con la junta oscura que separa una vuelta de la siguiente. */
function canto(color: THREE.Color) {
  const claro = color.clone().lerp(new THREE.Color('#ffffff'), 0.62).getStyle(), tono = color.getStyle(), junta = color.clone().multiplyScalar(0.22).getStyle();
  return lienzo(32, 64, ctx => {
    ctx.fillStyle = tono; ctx.fillRect(0, 0, 32, 64);
    ctx.fillStyle = claro; ctx.fillRect(0, 22, 32, 20);
    ctx.fillStyle = tono; for (let x = 0; x < 32; x += 8) ctx.fillRect(x, 22, 2, 20);
    ctx.fillStyle = junta; ctx.fillRect(0, 0, 32, 7); ctx.fillRect(0, 57, 32, 7);
  });
}

/** La E.T. es de la misma lona; se aclara o se oscurece un poco para distinguirla de la puerta. */
export function colorEntrada(color: string): string {
  const c = new THREE.Color(color), { h, s, l } = c.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  return `#${c.setHSL(h, s * 0.85, l > 0.55 ? l - 0.13 : l + 0.13, THREE.SRGBColorSpace).getHexString()}`;
}

export function crearMateriales(color: string, rejilla: boolean, tonoEt = colorEntrada(color)) {
  const { trama, ondas } = relieveLona(rejilla ? 5 : 1.7);
  const huecos = rejilla ? lienzo(64, 64, ctx => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#4a4a4a';
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) ctx.fillRect(x * 16 + 5, y * 16 + 5, 8, 8);
  }) : null;
  if (huecos) huecos.colorSpace = THREE.SRGBColorSpace;
  ondas.repeat.setScalar(LADO_TRAMA / 70);
  const lona = (tono: string, calada: boolean) => new THREE.MeshPhysicalMaterial({
    color: tono, side: THREE.DoubleSide, metalness: 0, roughness: calada ? 0.72 : 0.42, map: calada ? huecos : null,
    normalMap: trama, normalScale: new THREE.Vector2(0.5, 0.5),
    clearcoat: calada ? 0 : 0.6, clearcoatRoughness: 0.2, clearcoatNormalMap: ondas, clearcoatNormalScale: new THREE.Vector2(0.6, 0.6),
    envMapIntensity: 0.95,
  });
  const borde = (tono: string) => {
    const t = canto(new THREE.Color(tono));
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.9 });
  };
  const cepillado = lienzo(256, 4, ctx => {
    for (let x = 0; x < 256; x++) {
      const v = 150 + Math.round(40 * Math.abs(Math.sin(x * 12.9898) * 43758.5453 % 1));
      ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(x, 0, 1, 4);
    }
  });
  const acero = new THREE.MeshStandardMaterial({ color: '#c3c9cf', metalness: 0.88, roughness: 0.62, roughnessMap: cepillado, envMapIntensity: 1.15 });
  const et = lona(tonoEt, false);
  et.vertexColors = true;
  return {
    lona: lona(color, rejilla), cantoLona: borde(color), et, cantoEt: borde(tonoEt), acero,
    aceroCorte: new THREE.MeshStandardMaterial({ color: '#e4e8ec', metalness: 0.75, roughness: 0.34, envMapIntensity: 1.3 }),
    interior: new THREE.MeshStandardMaterial({ color: '#4c535b', metalness: 0.55, roughness: 0.7, side: THREE.BackSide, envMapIntensity: 0.35 }),
    fondo: new THREE.MeshStandardMaterial({ color: '#6c747d', metalness: 0.7, roughness: 0.5, envMapIntensity: 0.7 }),
    aluminio: new THREE.MeshStandardMaterial({ color: '#dfe3e7', metalness: 0.8, roughness: 0.36, envMapIntensity: 1.2 }),
    guia: new THREE.MeshStandardMaterial({ color: '#5d666f', metalness: 0.55, roughness: 0.5 }),
    varilla: new THREE.MeshStandardMaterial({ color: '#17191c', roughness: 0.5 }),
    saco: new THREE.MeshPhysicalMaterial({ color: '#3b3e43', roughness: 0.52, normalMap: trama, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.3, clearcoatRoughness: 0.35, side: THREE.DoubleSide }),
    tapaSaco: new THREE.MeshStandardMaterial({ color: '#45494f', roughness: 0.75 }),
    aviso: new THREE.MeshBasicMaterial({ color: '#e8590c', toneMapped: false }),
  };
}
export type MaterialesEnrolle = ReturnType<typeof crearMateriales>;

export function liberarMateriales(m: MaterialesEnrolle) {
  for (const material of Object.values(m)) {
    for (const v of Object.values(material)) if (v instanceof THREE.Texture) v.dispose();
    material.dispose();
  }
}

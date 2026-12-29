import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import type { EscenaRemolque } from '../../../remolques/escena/tipos.ts';

// Entorno de taller y postprocesado del render 3D en pantalla: sombra de contacto bajo ruedas y
// chasis, suelo de hormigón fratasado que se funde con el fondo degradado (claro y oscuro), y
// oclusión ambiental (GTAO a media resolución). La hoja impresa nunca carga este módulo.

/** Exposición de la pantalla con el mapeo de tonos Neutral, la misma que antes del render de taller. */
export const EXPOSICION_PANTALLA = 0.7;

/** Escala de resolución de GTAO (0,5 = media resolución: ~4× menos píxeles en GPU integrada). */
const ESCALA_GTAO = 0.5;

export function esTemaOscuro(): boolean {
  return typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark';
}

export interface SueloContacto {
  malla: THREE.Mesh;
  actualizar(escena: EscenaRemolque, oscuro: boolean): void;
  actualizarTema(oscuro: boolean): void;
  liberar(): void;
}

/**
 * Sombra de contacto suave bajo la huella del remolque y cada rueda (principales y jockey).
 * Se dibuja una vez en canvas al cambiar de escena: coste prácticamente nulo al girar.
 */
export function crearSueloContacto(): SueloContacto {
  const geometria = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshBasicMaterial({
    color: 0x0f1520,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const malla = new THREE.Mesh(geometria, material);
  malla.rotation.x = -Math.PI / 2;
  malla.renderOrder = -1;
  malla.userData.sinAO = true;

  let textura: THREE.CanvasTexture | null = null;

  function actualizarTema(oscuro: boolean) {
    material.color.setHex(oscuro ? 0x040609 : 0x0f1520);
    material.opacity = oscuro ? 0.72 : 0.46;
  }

  function actualizar(escena: EscenaRemolque, oscuro: boolean) {
    actualizarTema(oscuro);
    const { min, max } = escena.caja;
    // En el mundo del render se espeja X (`aMundo`): minX/maxX se intercambian al reflejar.
    const mundoMinX = -max[0];
    const mundoMaxX = -min[0];
    const mundoMinZ = min[2];
    const mundoMaxZ = max[2];
    const margenX = Math.max(85, (mundoMaxX - mundoMinX) * 0.45);
    const margenZ = Math.max(95, (mundoMaxZ - mundoMinZ) * 0.35);
    const ancho = (mundoMaxX - mundoMinX) + margenX * 2;
    const fondo = (mundoMaxZ - mundoMinZ) + margenZ * 2;
    const cx = (mundoMinX + mundoMaxX) / 2;
    const cz = (mundoMinZ + mundoMaxZ) / 2;

    malla.scale.set(ancho, fondo, 1);
    malla.position.set(cx, min[1] - 0.03, cz);

    if (typeof document === 'undefined') return;
    const lado = 512;
    const canvas = document.createElement('canvas');
    canvas.width = lado;
    canvas.height = lado;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const aU = (xMundo: number) => ((xMundo - (cx - ancho / 2)) / ancho) * lado;
    const aV = (zMundo: number) => ((zMundo - (cz - fondo / 2)) / fondo) * lado;

    const pintarElipse = (xMundo: number, zMundo: number, rxMundo: number, rzMundo: number, alfaCentro: number, exponente = 1.6) => {
      const px = aU(xMundo);
      const py = aV(zMundo);
      const rx = (rxMundo / ancho) * lado;
      const rz = (rzMundo / fondo) * lado;
      if (rx <= 0.5 || rz <= 0.5) return;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(rx, rz);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      grad.addColorStop(0, `rgba(255,255,255,${alfaCentro.toFixed(3)})`);
      grad.addColorStop(0.35, `rgba(255,255,255,${(alfaCentro * Math.pow(0.65, exponente)).toFixed(3)})`);
      grad.addColorStop(0.7, `rgba(255,255,255,${(alfaCentro * Math.pow(0.28, exponente)).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // alphaMap en three.js lee el canal verde: partimos de negro opaco (#000000) para un degradado limpio.
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, lado, lado);

    // 1) Penumbra ambiental amplia y suave bajo el cajón.
    const cajon = escena.cajon;
    const anchoCajon = Math.max(cajon.anchoDelante, cajon.anchoAtras);
    const largoCajon = cajon.zHasta - cajon.zDesde;
    const centroZCajon = (cajon.zDesde + cajon.zHasta) / 2;
    pintarElipse(0, centroZCajon, anchoCajon * 0.74, largoCajon * 0.66, 0.24, 1.9);
    pintarElipse(0, centroZCajon, anchoCajon * 0.50, largoCajon * 0.48, 0.20, 2.1);

    // 2) Sombra sutil bajo la lanza hacia delante.
    const zLanza = (cajon.zHasta + max[2]) / 2;
    pintarElipse(0, zLanza, anchoCajon * 0.24, (max[2] - cajon.zHasta) * 0.6, 0.11, 2.0);

    // 3) Contacto cercano justo bajo cada rueda principal (espejando X).
    for (const r of escena.chasis.ruedas) {
      const rx = -r.centro[0];
      const rz = r.centro[2];
      pintarElipse(rx, rz, r.ancho * 1.45, r.radio * 1.15, 0.36, 1.9);
      pintarElipse(rx, rz, r.ancho * 0.82, r.radio * 0.56, 0.85, 2.3);
    }

    // 4) Contacto bajo la rueda jockey.
    const j = escena.chasis.ruedaJockey.rueda;
    pintarElipse(-j.centro[0], j.centro[2], j.ancho * 1.9, j.radio * 1.35, 0.34, 1.9);
    pintarElipse(-j.centro[0], j.centro[2], j.ancho * 0.95, j.radio * 0.68, 0.78, 2.3);

    if (textura) textura.dispose();
    textura = new THREE.CanvasTexture(canvas);
    textura.needsUpdate = true;
    material.alphaMap = textura;
    material.needsUpdate = true;
  }

  return {
    malla,
    actualizar,
    actualizarTema,
    liberar() {
      textura?.dispose();
      geometria.dispose();
      material.dispose();
    },
  };
}

export interface SueloTaller {
  malla: THREE.Mesh;
  fondo(oscuro: boolean): THREE.Texture;
  colorHorizonte(oscuro: boolean): THREE.Color;
  actualizar(escena: EscenaRemolque, oscuro: boolean): void;
  actualizarTema(oscuro: boolean): void;
  liberar(): void;
}

/**
 * Paleta HDR lineal para el fondo y la niebla: compensa AgX (exposición 0,78) para que en modo
 * claro el taller sea luminoso y la lona gris 7038 recorte con claridad, y en modo oscuro se
 * integre con la superficie carbón (#202024).
 */
const PALETA_TALLER = {
  claro: {
    cielo: [1.95, 2.08, 2.28] as const,
    horizonte: [2.95, 3.02, 3.12] as const,
    suelo: '#f2f4f8',
  },
  oscuro: {
    cielo: [0.020, 0.024, 0.034] as const,
    horizonte: [0.048, 0.056, 0.074] as const,
    suelo: '#2a303a',
  },
} as const;

function texturaFondoTaller(
  cielo: readonly [number, number, number],
  horizonte: readonly [number, number, number],
): THREE.DataTexture {
  const alto = 128;
  const datos = new Uint16Array(alto * 4);
  const uno = THREE.DataUtils.toHalfFloat(1);
  for (let y = 0; y < alto; y += 1) {
    const arriba = y / (alto - 1);
    const t = Math.min(1, Math.max(0, (arriba - 0.56) / 0.44));
    const suave = t * t * (3 - 2 * t);
    const i = y * 4;
    datos[i] = THREE.DataUtils.toHalfFloat(horizonte[0] + (cielo[0] - horizonte[0]) * suave);
    datos[i + 1] = THREE.DataUtils.toHalfFloat(horizonte[1] + (cielo[1] - horizonte[1]) * suave);
    datos[i + 2] = THREE.DataUtils.toHalfFloat(horizonte[2] + (cielo[2] - horizonte[2]) * suave);
    datos[i + 3] = uno;
  }
  const tex = new THREE.DataTexture(datos, 1, alto, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Genera texturas procedurales de hormigón fratasado de taller limpio. */
function texturasHormigon() {
  if (typeof document === 'undefined') return null;

  const lado = 512;
  const crear = (pintar: (ctx: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = lado;
    c.height = lado;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    pintar(ctx);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    return t;
  };

  let semilla = 4219;
  const azar = () => {
    semilla = (semilla * 1664525 + 1013904223) >>> 0;
    return semilla / 0xffffffff;
  };

  const mapaColor = crear((ctx) => {
    ctx.fillStyle = '#e5e7ea';
    ctx.fillRect(0, 0, lado, lado);
    for (let i = 0; i < 65; i += 1) {
      const x = azar() * lado;
      const y = azar() * lado;
      const r = 35 + azar() * 90;
      const claro = azar() > 0.5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, claro ? 'rgba(255,255,255,0.055)' : 'rgba(90,98,108,0.045)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.fillStyle = g;
      for (const ox of [-lado, 0, lado]) {
        for (const oy of [-lado, 0, lado]) {
          if (x + ox + r >= 0 && x + ox - r <= lado && y + oy + r >= 0 && y + oy - r <= lado) {
            ctx.beginPath();
            ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    const img = ctx.getImageData(0, 0, lado, lado);
    for (let i = 0; i < img.data.length; i += 4) {
      const d = (azar() - 0.5) * 7;
      img.data[i] = Math.min(255, Math.max(0, img.data[i] + d));
      img.data[i + 1] = Math.min(255, Math.max(0, img.data[i + 1] + d));
      img.data[i + 2] = Math.min(255, Math.max(0, img.data[i + 2] + d));
    }
    ctx.putImageData(img, 0, 0);
    // Juntas de dilatación muy discretas.
    ctx.strokeStyle = 'rgba(110,118,128,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 1); ctx.lineTo(lado, 1);
    ctx.moveTo(1, 0); ctx.lineTo(1, lado);
    ctx.stroke();
  });

  if (mapaColor) {
    mapaColor.colorSpace = THREE.SRGBColorSpace;
    mapaColor.anisotropy = 4;
  }

  const mapaRugosidad = crear((ctx) => {
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(0, 0, lado, lado);
    for (let i = 0; i < 55; i += 1) {
      const x = azar() * lado;
      const y = azar() * lado;
      const r = 30 + azar() * 80;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const brillo = azar() > 0.5 ? 'rgba(175,175,175,0.2)' : 'rgba(238,238,238,0.2)';
      g.addColorStop(0, brillo);
      g.addColorStop(1, 'rgba(210,210,210,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  return { mapaColor, mapaRugosidad };
}

/** Suelo de taller de hormigón opaco que se funde con niebla en el fondo degradado. */
export function crearSueloTaller(oscuro: boolean): SueloTaller {
  const geometria = new THREE.PlaneGeometry(1, 1);
  const tex = texturasHormigon();
  const fondoClaro = texturaFondoTaller(PALETA_TALLER.claro.cielo, PALETA_TALLER.claro.horizonte);
  const fondoOscuro = texturaFondoTaller(PALETA_TALLER.oscuro.cielo, PALETA_TALLER.oscuro.horizonte);
  const paleta = oscuro ? PALETA_TALLER.oscuro : PALETA_TALLER.claro;
  const material = new THREE.MeshStandardMaterial({
    color: paleta.suelo,
    map: tex?.mapaColor ?? null,
    roughnessMap: tex?.mapaRugosidad ?? null,
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: oscuro ? 0.24 : 0.85,
  });
  const malla = new THREE.Mesh(geometria, material);
  malla.rotation.x = -Math.PI / 2;
  malla.receiveShadow = true;
  malla.userData.sinAO = true;

  function actualizarTema(esOscuro: boolean) {
    const p = esOscuro ? PALETA_TALLER.oscuro : PALETA_TALLER.claro;
    material.color.set(p.suelo);
    material.envMapIntensity = esOscuro ? 0.24 : 0.85;
    material.needsUpdate = true;
  }

  function actualizar(escena: EscenaRemolque, esOscuro: boolean) {
    actualizarTema(esOscuro);
    const { min, max } = escena.caja;
    const cx = -(min[0] + max[0]) / 2;
    const cz = (min[2] + max[2]) / 2;
    const medida = Math.max(max[0] - min[0], max[2] - min[2]);
    // Plano muy amplio: el borde queda más allá de `fog.far`, así nunca se ve horizonte cortado.
    const lado = Math.max(medida * 18, 5200);
    malla.scale.set(lado, lado, 1);
    malla.position.set(cx, min[1] - 0.06, cz);
    if (tex?.mapaColor) {
      const repeticiones = Math.max(12, Math.round(lado / 180));
      tex.mapaColor.repeat.set(repeticiones, repeticiones);
      tex.mapaRugosidad?.repeat.set(repeticiones, repeticiones);
    }
  }

  return {
    malla,
    fondo: (esOscuro) => (esOscuro ? fondoOscuro : fondoClaro),
    colorHorizonte: (esOscuro) => {
      const h = esOscuro ? PALETA_TALLER.oscuro.horizonte : PALETA_TALLER.claro.horizonte;
      return new THREE.Color().setRGB(h[0], h[1], h[2], THREE.LinearSRGBColorSpace);
    },
    actualizar,
    actualizarTema,
    liberar() {
      tex?.mapaColor?.dispose();
      tex?.mapaRugosidad?.dispose();
      fondoClaro.dispose();
      fondoOscuro.dispose();
      geometria.dispose();
      material.dispose();
    },
  };
}

export interface PostprocesadoAO {
  actualizarCamara(camara: THREE.Camera): void;
  redimensionar(ancho: number, alto: number): void;
  render(conAO: boolean): void;
  liberar(): void;
}

/**
 * Cadena de postprocesado con GTAO a media resolución y MSAA 4×.
 * Durante el giro interactivo con el ratón (`conAO = false`) renderiza directo sin pasar por GTAO
 * para mantener fluidez en equipos de oficina sin gráfica dedicada.
 */
export function crearPostprocesadoAO(
  renderer: THREE.WebGLRenderer,
  escena: THREE.Scene,
  camaraInicial: THREE.Camera,
  ancho: number,
  alto: number,
  /** Hasta dónde llega la sombra de contacto, en cm, y cuánto oscurece. */
  { radio = 18, intensidad = 0.56 }: { radio?: number; intensidad?: number } = {},
): PostprocesadoAO {
  const pr = renderer.getPixelRatio();
  const wPx = Math.max(1, Math.round(ancho * pr));
  const hPx = Math.max(1, Math.round(alto * pr));

  const renderTarget = new THREE.WebGLRenderTarget(wPx, hPx, {
    type: THREE.HalfFloatType,
    samples: 4,
  });

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(pr);
  composer.setSize(ancho, alto);

  const renderPass = new RenderPass(escena, camaraInicial);
  renderPass.clearAlpha = 0;

  const gtaoPass = new GTAOPass(
    escena,
    camaraInicial,
    Math.max(1, Math.round(wPx * ESCALA_GTAO)),
    Math.max(1, Math.round(hPx * ESCALA_GTAO)),
  );
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.blendIntensity = intensidad;
  gtaoPass.updateGtaoMaterial({
    radius: radio,
    distanceExponent: 1.5,
    thickness: 1.8,
    distanceFallOff: 0.9,
    scale: 1.0,
    samples: 12,
  });
  gtaoPass.updatePdMaterial({
    lumaPhi: 10,
    depthPhi: 2,
    normalPhi: 3,
    radius: 4,
    radiusExponent: 2,
    rings: 2,
    samples: 8,
  });

  // Excluir del G-buffer de GTAO el suelo, la sombra de contacto y mallas transparentes (como la
  // malla mosquitera de la ventana) para que no generen bordes ni bloques oscuros de oclusión.
  const gtaoInterno = gtaoPass as unknown as {
    _overrideVisibility: () => void;
    _visibilityCache: THREE.Object3D[];
    gtaoMaterial: THREE.ShaderMaterial;
  };
  const overrideOriginal = gtaoInterno._overrideVisibility.bind(gtaoPass);
  gtaoInterno._overrideVisibility = () => {
    overrideOriginal();
    escena.traverse((obj) => {
      if (!obj.visible) return;
      if (obj.userData?.sinAO) {
        obj.visible = false;
        gtaoInterno._visibilityCache.push(obj);
        return;
      }
      if (obj instanceof THREE.Mesh) {
        const mat = obj.material;
        if (mat instanceof THREE.Material && mat.transparent) {
          obj.visible = false;
          gtaoInterno._visibilityCache.push(obj);
        }
      }
    });
  };

  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(gtaoPass);
  composer.addPass(outputPass);

  let esPerspectiva = camaraInicial instanceof THREE.PerspectiveCamera;
  let anchoActual = ancho;
  let altoActual = alto;

  function sincronizarTamanoAO() {
    const ratio = renderer.getPixelRatio();
    const wAO = Math.max(1, Math.round(anchoActual * ratio * ESCALA_GTAO));
    const hAO = Math.max(1, Math.round(altoActual * ratio * ESCALA_GTAO));
    gtaoPass.setSize(wAO, hAO);
  }
  sincronizarTamanoAO();

  return {
    actualizarCamara(camara) {
      renderPass.camera = camara;
      gtaoPass.camera = camara;
      const persp = camara instanceof THREE.PerspectiveCamera;
      if (persp !== esPerspectiva) {
        esPerspectiva = persp;
        gtaoInterno.gtaoMaterial.defines.PERSPECTIVE_CAMERA = persp ? 1 : 0;
        gtaoInterno.gtaoMaterial.needsUpdate = true;
      }
    },
    redimensionar(nuevoAncho, nuevoAlto) {
      anchoActual = nuevoAncho;
      altoActual = nuevoAlto;
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(nuevoAncho, nuevoAlto);
      sincronizarTamanoAO();
    },
    render(conAO) {
      if (!conAO) {
        renderer.render(escena, renderPass.camera);
        return;
      }
      gtaoPass.enabled = true;
      composer.render();
    },
    liberar() {
      gtaoPass.dispose();
      outputPass.dispose();
      renderTarget.dispose();
      composer.dispose();
    },
  };
}

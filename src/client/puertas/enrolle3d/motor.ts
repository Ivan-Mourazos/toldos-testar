import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { crearPostprocesadoAO, esTemaOscuro, type PostprocesadoAO } from '../../remolques/render/entornoTaller';

// Lo común a los dibujos realistas de Puertas: lienzo, luz, fondo según el tema y sombra de contacto.

const EXPOSICION = 1.05;
const FONDO = { claro: ['#f7f9fc', '#d5dde7'], oscuro: ['#3d4650', '#1e242b'] };

/** El fondo pasa por el mismo revelado que la puerta, que quema los oscuros: se deshace antes para ver el color pedido. */
function sinRevelar(color: string): string {
  const c = new THREE.Color(color), minimo = Math.min(c.r, c.g, c.b), resta = minimo < 0.04 ? Math.sqrt(minimo / 6.25) - minimo : 0.04;
  return `#${c.setRGB(...([c.r, c.g, c.b].map(v => Math.min(1, (v + resta) / EXPOSICION)) as [number, number, number])).getHexString()}`;
}

function pintarFondo(textura: THREE.CanvasTexture, oscuro: boolean) {
  const canvas = textura.image as HTMLCanvasElement, ctx = canvas.getContext('2d')!;
  const [centro, borde] = FONDO[oscuro ? 'oscuro' : 'claro'];
  const g = ctx.createRadialGradient(128, 104, 10, 128, 128, 190);
  g.addColorStop(0, sinRevelar(centro)); g.addColorStop(1, sinRevelar(borde));
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  textura.needsUpdate = true;
}

export interface Motor3D {
  renderer: THREE.WebGLRenderer; escena: THREE.Scene; sol: THREE.DirectionalLight; camara: THREE.PerspectiveCamera; ao: PostprocesadoAO;
  redimensionar(ancho: number, alto: number): void;
  liberar(): void;
}
interface Opciones {
  fov: number;
  sombra: { radio: number; intensidad: number };
  /** El navegador ha quitado el 3D a la página: hay que pasar al dibujo plano. */
  alPerder: () => void;
  alCambiarTema: () => void;
}

/** Pone el lienzo dentro de `div`. Devuelve null si el equipo no puede pintar en 3D. */
export function crearMotor(div: HTMLElement, { fov, sombra, alPerder, alCambiarTema }: Opciones): Motor3D | null {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); } catch { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = EXPOSICION;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const lienzo = renderer.domElement;
  lienzo.setAttribute('role', 'img');
  lienzo.addEventListener('webglcontextlost', alPerder);
  div.appendChild(lienzo);

  const escena = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(renderer), sala = new RoomEnvironment();
  const entorno = pmrem.fromScene(sala, 0.03);
  sala.dispose(); pmrem.dispose();
  escena.environment = entorno.texture;
  escena.environmentRotation.y = 0.9;
  const lienzoFondo = document.createElement('canvas'); lienzoFondo.width = lienzoFondo.height = 256;
  const fondo = new THREE.CanvasTexture(lienzoFondo); fondo.colorSpace = THREE.SRGBColorSpace;
  escena.background = fondo;
  const sol = new THREE.DirectionalLight(0xfff8ee, 2.3);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0003; sol.shadow.radius = 6;
  escena.add(sol, sol.target);
  const tema = () => {
    const oscuro = esTemaOscuro();
    pintarFondo(fondo, oscuro);
    escena.environmentIntensity = oscuro ? 0.8 : 1;
    sol.intensity = oscuro ? 2.2 : 2.6;
  };
  tema();
  const cambioTema = new MutationObserver(() => { tema(); alCambiarTema(); });
  cambioTema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const camara = new THREE.PerspectiveCamera(fov, 1, 1, 5000), ao = crearPostprocesadoAO(renderer, escena, camara, 2, 2, sombra);
  return {
    renderer, escena, sol, camara, ao,
    redimensionar(ancho, alto) {
      camara.aspect = ancho / alto;
      renderer.setSize(ancho, alto, false); ao.redimensionar(ancho, alto);
    },
    liberar() {
      cambioTema.disconnect(); ao.liberar(); entorno.dispose(); fondo.dispose(); sol.dispose();
      lienzo.removeEventListener('webglcontextlost', alPerder);
      renderer.dispose(); renderer.forceContextLoss(); lienzo.remove();
    },
  };
}

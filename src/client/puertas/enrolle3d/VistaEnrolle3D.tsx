import React, { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Minus, Plus, Scan } from 'lucide-react';
import type { PerfilEnrolle } from '../perfilEnrolle';
import { crearPostprocesadoAO, esTemaOscuro, type PostprocesadoAO } from '../../remolques/render/entornoTaller';
import { crearEscenaEnrolle, type DatosEnrolle3D, type EscenaEnrolle } from './escena';

// Render 3D del enrolle. Se carga aparte (React.lazy) para que three.js no pese en el resto de la web, y pinta solo
// cuando cambia algo: el avance, la vista, el tamaño, el tema o al girarlo.

export type VistaEnrolle = 'perfil' | 'detalle' | 'entera';
export interface MandoEnrolle { pintar(perfil: PerfilEnrolle, enMarcha: boolean): void }
interface Props {
  datos: DatosEnrolle3D;
  /** mm del rollo acabado: con él se encuadra desde el principio, y así la vista no se mueve al reproducir. */
  diametro: number;
  vista: VistaEnrolle;
  onFallo: () => void;
  ref?: React.Ref<MandoEnrolle>;
}
interface Motor {
  renderer: THREE.WebGLRenderer; escena: THREE.Scene; sol: THREE.DirectionalLight; suelo: THREE.Mesh; camara: THREE.PerspectiveCamera;
  controles: OrbitControls; ao: PostprocesadoAO; rollo: EscenaEnrolle | null;
  ancho: number; alto: number; moviendo: boolean; lento: number; antes: number; liberar(): void;
}

const NOMBRE: Record<VistaEnrolle, string> = { perfil: 'de perfil', detalle: 'en tres cuartos', entera: 'de la puerta entera' };
const EXPOSICION = 1.05;
const FONDO = { claro: ['#f7f9fc', '#d5dde7'], oscuro: ['#3d4650', '#1e242b'] };
const MIRADA: Record<VistaEnrolle, [number, number, number]> = { perfil: [-0.1, 0.07, 1], detalle: [-0.85, 0.42, 1], entera: [-1, 0.13, 0.5] };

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

export default function VistaEnrolle3D({ datos, diametro, vista, onFallo, ref }: Props) {
  const caja = useRef<HTMLDivElement>(null), rotulos = useRef<HTMLDivElement>(null), motor = useRef<Motor | null>(null);
  const actual = useRef({ diametro, vista, onFallo });
  // El primer momento llega antes de que exista el lienzo.
  const ultimo = useRef<PerfilEnrolle | null>(null);
  useLayoutEffect(() => { actual.current = { diametro, vista, onFallo }; });
  const [zoom, setZoom] = useState(100);

  const pintar = useCallback((enMarcha = false) => {
    const m = motor.current;
    if (!m?.rollo || !m.ancho) return;
    // La sombra de contacto es lo que más cuesta: si el equipo no llega, se deja para cuando se para.
    const ahora = performance.now();
    if (enMarcha && m.antes) m.lento += ((ahora - m.antes > 34 ? 1 : 0) - m.lento) * 0.08;
    m.antes = enMarcha ? ahora : 0;
    m.ao.render(!m.moviendo && !(enMarcha && m.lento > 0.5));
    const capa = rotulos.current;
    if (!capa) return;
    const p = new THREE.Vector3(), deCanto = m.camara.position.z > 0 && actual.current.vista !== 'entera';
    m.rollo.puntas.forEach((punta, i) => {
      const el = capa.children[i] as HTMLElement | undefined;
      if (!el) return;
      p.copy(punta).project(m.camara);
      el.style.visibility = deCanto && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 ? 'visible' : 'hidden';
      el.style.transform = `translate(${((p.x + 1) / 2 * m.ancho).toFixed(1)}px, ${((1 - p.y) / 2 * m.alto).toFixed(1)}px) translate(-50%, -50%)`;
    });
  }, []);

  const encuadrar = useCallback(() => {
    const m = motor.current;
    if (!m?.ancho) return;
    const { vista: v, diametro: d } = actual.current, rollo = d / 10, largo = datos.alto / 10;
    const mirada = new THREE.Vector3(...MIRADA[v]).normalize(), { camara, controles, sol } = m;
    camara.fov = v === 'perfil' ? 11 : 20;
    const aspecto = m.ancho / m.alto, media = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
    const centro = v === 'entera' ? new THREE.Vector3(0, rollo / 2 - (largo + rollo / 2) / 2, -datos.frente / 20)
      : new THREE.Vector3(0, -rollo * 0.2, v === 'perfil' ? 0 : -rollo * 0.35);
    // Lo que tiene que caber de alto y de ancho, visto desde esa dirección.
    const cabeAlto = v === 'entera' ? (largo + rollo) * 1.02 : rollo * (v === 'perfil' ? 1.55 : 1.75);
    const cabeAncho = v === 'entera' ? (datos.frente / 10) * 1.02 + rollo : rollo * 1.3;
    const lejos = Math.max(cabeAlto / 2, cabeAncho / 2 / aspecto) / media + (v === 'entera' ? datos.frente / 70 : 0);
    camara.position.copy(centro).addScaledVector(mirada, lejos);
    camara.near = Math.max(1, lejos / 50); camara.far = lejos + datos.frente / 10 * 3 + 2000;
    camara.zoom = 1; camara.updateProjectionMatrix();
    controles.target.copy(centro); controles.update();
    const radio = v === 'entera' ? Math.max(largo, datos.frente / 10) * 0.75 : rollo * 2.2;
    sol.target.position.copy(v === 'entera' ? centro : new THREE.Vector3(0, -rollo * 0.4, -rollo));
    sol.position.copy(sol.target.position).add(new THREE.Vector3(-0.75, 1.05, 0.95).normalize().multiplyScalar(radio * 3));
    Object.assign(sol.shadow.camera, { left: -radio, right: radio, top: radio, bottom: -radio, near: radio, far: radio * 6 });
    sol.shadow.camera.updateProjectionMatrix();
    sol.shadow.normalBias = radio * 0.0012;
    m.suelo.visible = v === 'entera';
    if (m.rollo) m.rollo.guias.visible = v === 'entera';
    m.suelo.position.y = -largo - 1;
    m.renderer.domElement.setAttribute('aria-label', `Enrolle de la puerta ${NOMBRE[v]}`);
    m.renderer.shadowMap.needsUpdate = true;
    setZoom(100);
    pintar();
  }, [datos.frente, datos.alto, pintar]);

  useImperativeHandle(ref, () => ({
    pintar(perfil, enMarcha) {
      ultimo.current = perfil;
      const m = motor.current;
      if (!m) return;
      m.rollo?.actualizar(perfil);
      m.renderer.shadowMap.needsUpdate = true;
      pintar(enMarcha);
    },
  }), [pintar]);

  useEffect(() => {
    const div = caja.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); } catch { actual.current.onFallo(); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = EXPOSICION;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const lienzo = renderer.domElement, alPerder = () => actual.current.onFallo();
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
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.ShadowMaterial({ opacity: 0.12 }));
    suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; suelo.userData.sinAO = true;
    escena.add(sol, sol.target, suelo);
    const tema = () => {
      const oscuro = esTemaOscuro();
      pintarFondo(fondo, oscuro);
      escena.environmentIntensity = oscuro ? 0.8 : 1;
      sol.intensity = oscuro ? 2.2 : 2.6;
    };
    tema();
    const camara = new THREE.PerspectiveCamera(20, 1, 1, 5000), controles = new OrbitControls(camara, lienzo);
    controles.enablePan = false; controles.enableZoom = false;
    const m: Motor = {
      renderer, escena, sol, suelo, camara, controles, ao: crearPostprocesadoAO(renderer, escena, camara, 2, 2, { radio: 3.2, intensidad: 0.85 }),
      rollo: null, ancho: 0, alto: 0, moviendo: false, lento: 0, antes: 0,
      liberar() {
        controles.dispose(); m.ao.liberar(); m.rollo?.liberar(); entorno.dispose(); fondo.dispose(); sol.dispose();
        suelo.geometry.dispose(); (suelo.material as THREE.Material).dispose();
        lienzo.removeEventListener('webglcontextlost', alPerder);
        renderer.dispose(); renderer.forceContextLoss(); lienzo.remove();
      },
    };
    motor.current = m;
    controles.addEventListener('start', () => { m.moviendo = true; });
    controles.addEventListener('change', () => { if (m.moviendo) pintar(); });
    controles.addEventListener('end', () => { m.moviendo = false; pintar(); });
    const cambioTema = new MutationObserver(() => { tema(); pintar(); });
    cambioTema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const tamano = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (!width || !height) return;
      m.ancho = width; m.alto = height;
      camara.aspect = width / height;
      renderer.setSize(width, height, false); m.ao.redimensionar(width, height);
      encuadrar();
    });
    tamano.observe(div);
    return () => { tamano.disconnect(); cambioTema.disconnect(); motor.current = null; m.liberar(); };
  }, [encuadrar, pintar]);

  useEffect(() => {
    const m = motor.current;
    if (!m) return;
    const rollo = crearEscenaEnrolle(datos);
    m.rollo = rollo;
    m.escena.add(rollo.grupo);
    if (ultimo.current) rollo.actualizar(ultimo.current);
    encuadrar();
    return () => { m.escena.remove(rollo.grupo); if (m.rollo === rollo) { m.rollo = null; rollo.liberar(); } };
  }, [datos, encuadrar]);

  useEffect(() => { encuadrar(); }, [vista, diametro, encuadrar]);

  function acercar(paso: number) {
    const m = motor.current;
    if (!m) return;
    const nuevo = Math.min(400, Math.max(50, zoom + paso));
    m.camara.zoom = nuevo / 100; m.camara.updateProjectionMatrix();
    setZoom(nuevo);
    pintar();
  }

  return <div className="enrolle-3d">
    <div className="enrolle-3d__lienzo" ref={caja} />
    <div className="enrolle-3d__rotulos" ref={rotulos} aria-hidden="true">
      {Array.from({ length: datos.nTubos }, (_, i) => <span key={i} className={datos.riesgo.includes(i) ? 'es-justo' : undefined}>T{i + 1}</span>)}
    </div>
    <div className="enrolle-3d__zoom" role="group" aria-label="Zoom del simulador">
      <button type="button" className="chip-3d" aria-label="Alejar" title="Alejar" disabled={zoom <= 50} onClick={() => acercar(-50)}><Minus aria-hidden="true" /></button>
      <button type="button" className="chip-3d" aria-label="Acercar" title="Acercar" disabled={zoom >= 400} onClick={() => acercar(50)}><Plus aria-hidden="true" /></button>
      <button type="button" className="chip-3d" aria-label="Volver a encuadrar" title="Volver a encuadrar" onClick={encuadrar}><Scan aria-hidden="true" /></button>
    </div>
  </div>;
}

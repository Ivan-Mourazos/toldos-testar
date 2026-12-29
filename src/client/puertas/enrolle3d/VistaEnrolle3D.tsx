import React, { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Minus, Plus, Scan } from 'lucide-react';
import type { PerfilEnrolle } from '../perfilEnrolle';
import { crearEscenaEnrolle, type DatosEnrolle3D, type EscenaEnrolle } from './escena';
import { crearMotor, type Motor3D } from './motor';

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
interface Motor extends Motor3D {
  suelo: THREE.Mesh; controles: OrbitControls; rollo: EscenaEnrolle | null;
  ancho: number; alto: number; moviendo: boolean; lento: number; antes: number;
}

const NOMBRE: Record<VistaEnrolle, string> = { perfil: 'de perfil', detalle: 'en tres cuartos', entera: 'de la puerta entera' };
const MIRADA: Record<VistaEnrolle, [number, number, number]> = { perfil: [-0.1, 0.07, 1], detalle: [-0.85, 0.42, 1], entera: [-1, 0.13, 0.5] };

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
    const base = crearMotor(div, { fov: 20, sombra: { radio: 3.2, intensidad: 0.85 }, alPerder: () => actual.current.onFallo(), alCambiarTema: () => pintar() });
    if (!base) { actual.current.onFallo(); return; }
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.ShadowMaterial({ opacity: 0.12 }));
    suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; suelo.userData.sinAO = true;
    base.escena.add(suelo);
    const controles = new OrbitControls(base.camara, base.renderer.domElement);
    controles.enablePan = false; controles.enableZoom = false;
    const m: Motor = {
      ...base, suelo, controles, rollo: null, ancho: 0, alto: 0, moviendo: false, lento: 0, antes: 0,
      liberar() {
        controles.dispose(); m.rollo?.liberar();
        suelo.geometry.dispose(); (suelo.material as THREE.Material).dispose();
        base.liberar();
      },
    };
    motor.current = m;
    controles.addEventListener('start', () => { m.moviendo = true; });
    controles.addEventListener('change', () => { if (m.moviendo) pintar(); });
    controles.addEventListener('end', () => { m.moviendo = false; pintar(); });
    const tamano = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (!width || !height) return;
      m.ancho = width; m.alto = height;
      m.redimensionar(width, height);
      encuadrar();
    });
    tamano.observe(div);
    return () => { tamano.disconnect(); motor.current = null; m.liberar(); };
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

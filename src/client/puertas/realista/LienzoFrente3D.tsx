import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { crearMotor, type Motor3D } from '../enrolle3d/motor';
import { crearEscenaFrente, type ColoresFrente, type EscenaFrente } from './escenaFrente';
import type { DibujoFrente } from './piezasFrente';

// Pinta la puerta de frente. La cámara se coloca para que el plano de la lona caiga justo debajo de las cotas del SVG.
// Se carga aparte (React.lazy) y solo pinta cuando cambia algo.

const FOV = 24;
const PARED = -16; // cm por detrás de la lona

interface Motor extends Motor3D { pared: THREE.Mesh; puerta: EscenaFrente[]; ancho: number; alto: number }

export default function LienzoFrente3D({ piezas, colores, onFallo }: { piezas: DibujoFrente; colores: ColoresFrente[]; onFallo: () => void }) {
  const caja = useRef<HTMLDivElement>(null), motor = useRef<Motor | null>(null), actual = useRef({ piezas, onFallo });
  useLayoutEffect(() => { actual.current = { piezas, onFallo }; });

  const encuadrar = useCallback(() => {
    const m = motor.current;
    if (!m?.ancho) return;
    const { vista, F, fondo } = actual.current.piezas, { camara, sol, pared } = m;
    // Como el SVG: cabe entero y centrado.
    const cm = Math.max(vista.alto / m.alto, vista.ancho / m.ancho), alto = cm * m.alto;
    const x = vista.xMin + vista.ancho / 2, y = -(vista.yMin + vista.alto / 2), lejos = alto / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    camara.position.set(x, y, lejos);
    camara.lookAt(x, y, 0);
    camara.near = lejos / 4; camara.far = lejos * 2; camara.updateProjectionMatrix();
    pared.position.set(x, y, PARED); pared.scale.setScalar(alto * 4);
    const radio = Math.hypot(F, fondo) / 2 + 30;
    sol.target.position.set(F / 2, -fondo / 2, 0);
    sol.position.copy(sol.target.position).add(new THREE.Vector3(-0.55, 0.85, 0.9).normalize().multiplyScalar(radio * 3));
    Object.assign(sol.shadow.camera, { left: -radio, right: radio, top: radio, bottom: -radio, near: radio, far: radio * 6 });
    sol.shadow.camera.updateProjectionMatrix();
    sol.shadow.normalBias = radio * 0.0012;
    m.renderer.shadowMap.needsUpdate = true;
    m.ao.render(true);
  }, []);

  useEffect(() => {
    const div = caja.current!;
    const base = crearMotor(div, { fov: FOV, sombra: { radio: 5, intensidad: 0.8 }, alPerder: () => actual.current.onFallo(), alCambiarTema: () => encuadrar() });
    if (!base) { actual.current.onFallo(); return; }
    const pared = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.16 }));
    pared.receiveShadow = true; pared.userData.sinAO = true;
    base.escena.add(pared);
    base.renderer.domElement.setAttribute('aria-hidden', 'true');
    const m: Motor = { ...base, pared, puerta: [], ancho: 0, alto: 0 };
    motor.current = m;
    const tamano = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (!width || !height) return;
      m.ancho = width; m.alto = height;
      m.redimensionar(width, height);
      encuadrar();
    });
    tamano.observe(div);
    return () => {
      tamano.disconnect(); motor.current = null;
      for (const q of m.puerta) q.liberar(); pared.geometry.dispose(); (pared.material as THREE.Material).dispose();
      base.liberar();
    };
  }, [encuadrar]);

  useEffect(() => {
    const m = motor.current;
    if (!m) return;
    const puerta = piezas.paneles.map((q, i) => crearEscenaFrente(q, colores[i]));
    m.puerta = puerta;
    m.escena.add(...puerta.map(q => q.grupo));
    encuadrar();
    return () => { m.escena.remove(...puerta.map(q => q.grupo)); if (m.puerta === puerta) { m.puerta = []; for (const q of puerta) q.liberar(); } };
  }, [piezas, colores, encuadrar]);

  return <div className="puerta-realista__lienzo" ref={caja} />;
}

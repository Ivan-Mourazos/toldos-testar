import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Minus, Plus, Scan } from 'lucide-react';
import type { CotaEscena, EscenaRemolque, Vista } from '../../../remolques/escena/tipos.ts';
import { aMundo, crearCamara, encuadre, encuadrarPantalla, espejar } from './camaras';
import { CapaCotas, CapaRotulos } from './CapaCotas';
import { cotasLibres } from './cotasLibres';
import { colocarSol, montarEscenaBase } from './escenaBase';
import {
  crearPostprocesadoAO,
  crearSueloContacto,
  crearSueloTaller,
  esTemaOscuro,
  EXPOSICION_PANTALLA,
  type PostprocesadoAO,
  type SueloContacto,
  type SueloTaller,
} from './entornoTaller';
import { construirMallas, liberarGrupo } from './mallas';
import {
  crearMaterialesPantalla,
  liberarMaterialesPantalla,
  type Materiales,
  type MaterialesExtra,
} from './materiales';
import { cotasVisibles, proyectarCotas, rotulosVisibles, type CotasPantalla, type RotuloPantalla } from './proyeccion';

// Render 3D de la lona o el baquetón (fase 2b). Se carga aparte (React.lazy desde
// DibujoRemolque) para que three.js no pese en el resto de la web. Pinta a demanda: al cambiar
// la escena, la vista, el tamaño o al girar, no en bucle.

interface Motor {
  renderer: THREE.WebGLRenderer;
  escena: THREE.Scene;
  sol: THREE.DirectionalLight;
  contra?: THREE.DirectionalLight;
  suelo: THREE.Mesh;
  sueloContacto: SueloContacto;
  sueloTaller: SueloTaller;
  postprocesado: PostprocesadoAO | null;
  camara: THREE.Camera | null;
  controles: OrbitControls | null;
  grupo: THREE.Group | null;
  materiales: Materiales | null;
  materialesExtra: MaterialesExtra | null;
  /** Color con el que se crearon `materiales`: si no cambia, se reutilizan (y sus texturas). */
  color: string | null;
  /** La 3/4 se ha girado con el ratón: hasta volver a la vista fija, las cotas van según desde dónde se mira. */
  girada: boolean;
  /** Mientras se arrastra con el ratón, se salta el GTAO para girar fluido en GPU integrada. */
  arrastrando: boolean;
  /** La caja de la última escena (en texto): si no cambia, la 3/4 girada se queda como está. */
  caja: string | null;
  ancho: number;
  alto: number;
}

/** Las cotas de la 3/4 girada: las de las caras que se ven desde donde está ahora la cámara. */
function cotasDeLaGirada(m: Motor, escena: EscenaRemolque): CotaEscena[] {
  if (!m.camara || !m.controles) return [];
  const mirada = aMundo(m.camara.position.clone().sub(m.controles.target));
  return cotasLibres(escena, [mirada.x, mirada.y, mirada.z]);
}

export interface RenderRemolqueProps {
  escena: EscenaRemolque;
  vista: Vista;
  conCotas: boolean;
  onFallo: () => void;
  /** Texto al pie de la vista (la recogida de frente y de espaldas), como en la hoja de taller. */
  nota?: string | null;
}

/** Cómo se nombra cada vista en la etiqueta del lienzo, para quien usa lector de pantalla. */
const NOMBRE_VISTA: Record<Vista, string> = {
  'tres-cuartos': 'en tres cuartos',
  delante: 'de delante',
  detras: 'de detrás',
  lateral: 'lateral',
  arriba: 'desde arriba',
};

export default function RenderRemolque({ escena, vista, conCotas, onFallo, nota = null }: RenderRemolqueProps) {
  const lienzo = useRef<HTMLDivElement>(null);
  const motor = useRef<Motor | null>(null);
  const datos = useRef({ escena, vista, conCotas });
  const onFalloRef = useRef(onFallo);
  // Antes que los efectos de abajo: `pintar` y `colocarCamara` leen siempre las props de este render.
  useLayoutEffect(() => {
    datos.current = { escena, vista, conCotas };
    onFalloRef.current = onFallo;
  });
  const [cotas, setCotas] = useState<CotasPantalla | null>(null);
  const [rotulos, setRotulos] = useState<RotuloPantalla[] | null>(null);
  const [tamano, setTamano] = useState({ ancho: 0, alto: 0 });
  const [movida, setMovida] = useState(false);
  const [zoom, setZoom] = useState(100);

  const pintar = useCallback(() => {
    const m = motor.current;
    if (!m?.camara) return;
    if (m.postprocesado) m.postprocesado.render(!m.arrastrando);
    else m.renderer.render(m.escena, m.camara);
    const d = datos.current;
    // Al girar, solo las de las caras que se ven: las de atrás se pintarían encima de la lona.
    const nuevas = !d.conCotas ? null
      : m.girada ? proyectarCotas(cotasDeLaGirada(m, d.escena), [], m.camara, m.ancho, m.alto)
        : cotasVisibles(d.escena, d.vista, m.camara, m.ancho, m.alto);
    // Sin nada que rotular, null: al girar no se vuelve a pintar el componente en cada movimiento.
    setCotas(nuevas && (nuevas.lineas.length > 0 || nuevas.marcas.length > 0) ? nuevas : null);
    // DELANTE y DETRÁS, siempre en las vistas rectas; la 3/4 no los lleva (y al girarla sigue en null).
    const conRotulos = m.girada ? [] : rotulosVisibles(d.escena, d.vista, m.camara, m.ancho, m.alto);
    setRotulos(conRotulos.length > 0 ? conRotulos : null);
  }, []);

  const colocarCamara = useCallback(() => {
    const m = motor.current;
    if (!m || m.ancho === 0 || m.alto === 0) return;
    const d = datos.current;
    m.controles?.dispose();
    m.controles = null;
    const vistaCamara = d.vista === 'lateral' && d.escena.puertaLateral?.lado === 'izquierdo' ? 'lateral-izquierdo' : d.vista;
    const camara = crearCamara(vistaCamara, d.escena.caja, m.ancho / m.alto);
    if (m.grupo) {
      const puntos = d.escena.rotulos.filter((r) => r.vistas.includes(d.vista)).map((r) => aMundo(r.punto));
      if (d.conCotas) {
        for (const c of d.escena.cotas.filter((c) => c.vistas.includes(d.vista))) {
          puntos.push(aMundo(c.desde), aMundo(c.hasta));
          if (c.hueco) puntos.push(aMundo(c.hueco.borde), aMundo(c.hueco.dentro.desde), aMundo(c.hueco.dentro.hasta));
        }
        puntos.push(...d.escena.etiquetas.filter((e) => e.vistas.includes(d.vista)).map((e) => aMundo(e.punto)));
      }
      encuadrarPantalla(camara, m.grupo, m.ancho, m.alto, puntos, d.conCotas ? 40 : 32);
    }
    m.renderer.domElement.setAttribute('aria-label', `Render ${d.escena.cuerpo.tipo === 'lona' ? 'de la lona' : 'del baquetón'} sobre el remolque, vista ${NOMBRE_VISTA[d.vista]}`);
    m.camara = camara;
    if (!m.postprocesado) m.postprocesado = crearPostprocesadoAO(m.renderer, m.escena, camara, m.ancho, m.alto);
    else m.postprocesado.actualizarCamara(camara);
    colocarSol(m.sol, d.escena.caja, vistaCamara, m.contra);
    m.renderer.shadowMap.needsUpdate = true;
    // Desde arriba la sombra del suelo sale como una losa gris pegada a un lado del remolque; en
    // las vistas de frente el suelo queda de canto y no se ve. Solo la 3/4 lleva hormigón.
    const verSuelo = d.vista !== 'arriba';
    // Mirando recto hacia abajo, la lanza devolvía entero el panel de luz del techo y en claro no se
    // distinguía del fondo: en esa vista los reflejos se giran para que coja la parte oscura de la sala.
    m.escena.environmentRotation.x = verSuelo ? 0 : 0.9;
    const conHormigon = d.vista === 'tres-cuartos';
    // En 3/4, el suelo de hormigón opaco ya recibe la sombra real del sol: evitamos doblarla.
    m.suelo.visible = verSuelo && !conHormigon;
    m.sueloContacto.malla.visible = verSuelo;
    m.sueloTaller.malla.visible = conHormigon;
    const oscuro = esTemaOscuro();
    m.escena.background = m.sueloTaller.fondo(oscuro);
    if (conHormigon) {
      const { centro, tamano } = encuadre(d.escena.caja);
      const radio = tamano.length() / 2;
      const dist = camara.position.distanceTo(centro);
      // La niebla empieza detrás del remolque: 0 % sobre la lona y fundido suave del hormigón al horizonte.
      m.escena.fog = new THREE.Fog(m.sueloTaller.colorHorizonte(oscuro), dist + radio * 0.9, dist + radio * 4.2);
    } else {
      m.escena.fog = null;
    }
    if (d.vista === 'tres-cuartos') {
      const controles = new OrbitControls(camara, m.renderer.domElement);
      controles.target.copy(encuadre(d.escena.caja).centro);
      controles.enablePan = false;
      // La rueda desplaza la página; el zoom se maneja con los botones del visor.
      controles.enableZoom = false;
      // Girar alrededor sin meterse bajo el suelo.
      controles.minPolarAngle = 0.15;
      controles.maxPolarAngle = Math.PI / 2 - 0.05;
      controles.addEventListener('change', () => {
        // Al girar, la nueva silueta sigue dentro del visor. Se encuadra a escala normal y después
        // se conserva el zoom elegido para inspeccionar un detalle.
        if (m.girada && m.grupo && camara instanceof THREE.PerspectiveCamera) {
          const zoomActual = camara.zoom;
          camara.zoom = 1;
          // Con cotas, se encuadran también ellas, para que no se salgan del visor al girar.
          const conCotas = datos.current.conCotas;
          const puntos = conCotas ? cotasDeLaGirada(m, datos.current.escena).flatMap((c) => [aMundo(c.desde), aMundo(c.hasta)]) : [];
          encuadrarPantalla(camara, m.grupo, m.ancho, m.alto, puntos, conCotas ? 40 : 32);
          camara.zoom = zoomActual;
          camara.updateProjectionMatrix();
        }
        pintar();
      });
      controles.addEventListener('start', () => {
        m.girada = true;
        m.arrastrando = true;
        setMovida(true);
      });
      controles.addEventListener('end', () => {
        if (m.arrastrando) {
          m.arrastrando = false;
          pintar();
        }
      });
      controles.update();
      m.controles = controles;
    }
    m.girada = false;
    m.arrastrando = false;
    setMovida(false);
    setZoom(100);
    pintar();
  }, [pintar]);

  const cambiarZoom = useCallback((paso: number) => {
    const m = motor.current;
    if (!m) return;
    const camara = m.camara;
    if (!(camara instanceof THREE.PerspectiveCamera || camara instanceof THREE.OrthographicCamera)) return;
    const siguiente = Math.min(250, Math.max(50, Math.round(camara.zoom * 100) + paso));
    camara.zoom = siguiente / 100;
    camara.updateProjectionMatrix();
    setZoom(siguiente);
    pintar();
  }, [pintar]);

  useEffect(() => {
    const caja = lienzo.current;
    if (!caja) return undefined;
    let renderer: THREE.WebGLRenderer;
    try {
      // preserveDrawingBuffer: la e2e lee los píxeles y la fase 4 capturará cada vista para el PDF.
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch {
      onFalloRef.current();
      return undefined;
    }
    // Si el navegador tira el contexto (driver, demasiados lienzos), se vuelve al dibujo técnico.
    const alPerderContexto = () => onFalloRef.current();
    renderer.domElement.addEventListener('webglcontextlost', alPerderContexto);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Neutral y no AgX: AgX lavaba los colores vivos en el techo (verde 6024 casi pastel, rojo 3002 salmón).
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = EXPOSICION_PANTALLA;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // El mapa de sombras solo se recalcula al cambiar de escena o vista, no en cada paso del giro.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.domElement.setAttribute('role', 'img');
    caja.appendChild(renderer.domElement);

    const base = montarEscenaBase(renderer);
    const { escena: escena3D, sol, contra, suelo } = base;
    const oscuroInicial = esTemaOscuro();
    (suelo.material as THREE.ShadowMaterial).opacity = oscuroInicial ? 0.34 : 0.22;
    const sueloContacto = crearSueloContacto();
    escena3D.add(sueloContacto.malla);
    const sueloTaller = crearSueloTaller(oscuroInicial);
    escena3D.add(sueloTaller.malla);
    escena3D.background = sueloTaller.fondo(oscuroInicial);

    motor.current = {
      renderer, escena: escena3D, sol, contra, suelo, sueloContacto, sueloTaller, postprocesado: null,
      camara: null, controles: null, grupo: null, materiales: null, materialesExtra: null, color: null,
      girada: false, arrastrando: false, caja: null, ancho: 0, alto: 0,
    };

    let observadorTema: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined') {
      observadorTema = new MutationObserver(() => {
        const m = motor.current;
        if (!m) return;
        const oscuro = esTemaOscuro();
        (m.suelo.material as THREE.ShadowMaterial).opacity = oscuro ? 0.34 : 0.22;
        m.sueloContacto.actualizarTema(oscuro);
        m.sueloTaller.actualizarTema(oscuro);
        m.escena.background = m.sueloTaller.fondo(oscuro);
        if (m.escena.fog instanceof THREE.Fog) m.escena.fog.color.copy(m.sueloTaller.colorHorizonte(oscuro));
        pintar();
      });
      observadorTema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    const observador = new ResizeObserver(([entrada]) => {
      const m = motor.current;
      const { width, height } = entrada.contentRect;
      if (!m || width === 0 || height === 0) return;
      m.ancho = width;
      m.alto = height;
      renderer.setSize(width, height, false);
      m.postprocesado?.redimensionar(width, height);
      setTamano({ ancho: width, alto: height });
      // Aunque llegue antes que las mallas, solo pinta el suelo; el efecto de la escena vuelve a colocarla.
      colocarCamara();
    });
    observador.observe(caja);

    return () => {
      observador.disconnect();
      observadorTema?.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', alPerderContexto);
      const m = motor.current;
      m?.controles?.dispose();
      m?.postprocesado?.liberar();
      m?.sueloContacto.liberar();
      m?.sueloTaller.liberar();
      if (m?.grupo) liberarGrupo(m.grupo);
      if (m?.materiales && m.materialesExtra) {
        liberarMaterialesPantalla({ base: m.materiales, extra: m.materialesExtra });
      }
      base.liberar();
      renderer.dispose();
      // Suelta ya el contexto WebGL: el navegador admite pocos a la vez y, en desarrollo, StrictMode
      // monta, desmonta y vuelve a montar.
      renderer.forceContextLoss();
      renderer.domElement.remove();
      motor.current = null;
    };
  }, [colocarCamara, pintar]);

  useEffect(() => {
    const m = motor.current;
    if (!m) return;
    if (m.grupo) {
      m.escena.remove(m.grupo);
      liberarGrupo(m.grupo);
      m.grupo = null;
    }
    try {
      if (!m.materiales || !m.materialesExtra || m.color !== escena.color) {
        if (m.materiales && m.materialesExtra) {
          liberarMaterialesPantalla({ base: m.materiales, extra: m.materialesExtra });
          m.materiales = null;
          m.materialesExtra = null;
        }
        const pack = crearMaterialesPantalla(escena.color, { texturas: true });
        m.materiales = pack.base;
        m.materialesExtra = pack.extra;
        m.color = escena.color;
      }
      m.grupo = construirMallas(escena, m.materiales, { extra: m.materialesExtra });
    } catch {
      onFalloRef.current();
      return;
    }
    espejar(m.grupo);
    m.escena.add(m.grupo);
    const { centro, tamano: t } = encuadre(escena.caja);
    m.suelo.scale.set(t.x * 4, t.z * 4, 1);
    m.suelo.position.set(centro.x, escena.caja.min[1] - 0.05, centro.z);
    const oscuro = esTemaOscuro();
    m.sueloContacto.actualizar(escena, oscuro);
    m.sueloTaller.actualizar(escena, oscuro);
    // Si la 3/4 está girada y el remolque ocupa lo mismo (otro color, otra recogida…), se cambian
    // las mallas y se repinta sin devolver la cámara a la vista fija.
    const caja = JSON.stringify(escena.caja);
    const mismaCaja = m.caja === caja;
    m.caja = caja;
    if (m.girada && mismaCaja) {
      m.renderer.shadowMap.needsUpdate = true;
      pintar();
    } else {
      colocarCamara();
    }
  }, [escena, colocarCamara, pintar]);

  useEffect(() => { colocarCamara(); }, [vista, colocarCamara]);
  useEffect(() => {
    const m = motor.current;
    // Con la 3/4 girada, encender o apagar las cotas no la devuelve a la vista fija: se vuelve a
    // encuadrar desde donde está.
    if (m?.girada && m.controles) m.controles.dispatchEvent({ type: 'change' });
    else colocarCamara();
  }, [conCotas, colocarCamara]);

  return (
    <div className="rem-render" data-vista={vista} data-cotas={conCotas}>
      {/* React no toca los hijos de este div: ahí va el lienzo de three.js. */}
      <div className="rem-render-lienzo" ref={lienzo} />
      {rotulos && <CapaRotulos rotulos={rotulos} ancho={tamano.ancho} alto={tamano.alto} />}
      {cotas && <CapaCotas cotas={cotas} ancho={tamano.ancho} alto={tamano.alto} color={escena.color} />}
      {nota && <p className="rem-render-nota">{nota}</p>}
      <div className="rem-render-zoom" role="group" aria-label="Zoom del dibujo">
        <button type="button" className="chip-3d" aria-label="Alejar dibujo" title="Alejar dibujo" disabled={zoom <= 50} onClick={() => cambiarZoom(-25)}><Minus aria-hidden="true" /></button>
        <span className="rem-render-zoom-valor">{zoom.toLocaleString('es-ES')} %</span>
        <button type="button" className="chip-3d" aria-label="Acercar dibujo" title="Acercar dibujo" disabled={zoom >= 250} onClick={() => cambiarZoom(25)}><Plus aria-hidden="true" /></button>
        <button type="button" className="chip-3d" aria-label="Encuadrar dibujo" title="Encuadrar dibujo" onClick={colocarCamara}><Scan aria-hidden="true" /></button>
      </div>
      {vista === 'tres-cuartos' && movida && (
        <button type="button" className="chip-3d rem-render-reiniciar" onClick={colocarCamara}>
          Volver a la vista fija
        </button>
      )}
    </div>
  );
}

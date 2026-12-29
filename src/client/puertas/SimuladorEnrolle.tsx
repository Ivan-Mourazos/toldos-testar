import React, { Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { angulosAlPerfil, construir, diametroFinal, mediaBolsa, revisarCiclo } from '../../puertas/enrolle/geometria.ts';
import { admiteEnrolle, enrolleConTubos, tubosSupuestos, type TubosSupuestos } from '../../puertas/enrolle/puertaConTubos.ts';
import type { EnrolleTgm } from '../../puertas/tgm.ts';
import type { Puerta } from '../../puertas/tipos.ts';
import { InputDecimal } from '../remolques/InputDecimal';
import { numeroPuerta as numero } from './medidasPuertas';
import { SegmentedField } from '../components/SegmentedField';
import { NumeroPuerta } from './NumeroPuerta';

import { colorBaseMaterial } from '../../remolques/geometry/color-lona.ts';
import { LimiteFallo } from '../remolques/DibujoRemolque';
import { soporteWebGL } from '../remolques/soporteWebGL';
import type { EntradaEnrolle } from '../../puertas/enrolle/colocar.ts';
import { avancePorGiro, giroPorAvance, prepararTrayectoria } from './trayectoriaEnrolle';
import { perfilEnrolle, type PerfilEnrolle } from './perfilEnrolle';
import type { MandoEnrolle, VistaEnrolle } from './enrolle3d/VistaEnrolle3D';

// three.js va en un trozo aparte que solo se pide al abrir un simulador.
const VistaEnrolle3D = React.lazy(() => import('./enrolle3d/VistaEnrolle3D'));
const VISTAS: Record<string, VistaEnrolle> = { 'De perfil': 'perfil', '3/4': 'detalle', 'Puerta entera': 'entera' };
const ENTRADAS: Record<EntradaEnrolle, string> = { medida: 'Como se suelda', ajustada: 'Ajustadas', holgada: 'Holgadas' };

const formatoAvance = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1, useGrouping: false });
const DURACION = 15000;
const LADO_LIENZO = 440;
const RESOLUCION_LIENZO = 2;

/** Dibujo plano para los equipos sin 3D, con el mismo perfil que el render. */
function dibujar(canvas: HTMLCanvasElement, { lona, tiras, tubos, giro }: PerfilEnrolle, enrolle: EnrolleTgm, grosor: number, color: (nombre: string) => string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { cfg, colocacion } = enrolle, justos = tubosJustos(enrolle);
  const escala = LADO_LIENZO / (Math.max(colocacion.diametroFinal, cfg.diametroEnrolle) * 1.5);
  const cx = LADO_LIENZO / 2, cy = LADO_LIENZO * 0.4;
  const circulo = (x: number, y: number, radio: number, relleno: string, borde: string) => {
    ctx.beginPath();
    ctx.arc(x, y, radio, 0, 2 * Math.PI);
    ctx.fillStyle = relleno;
    ctx.fill();
    ctx.strokeStyle = borde;
    ctx.stroke();
  };
  const trazar = (puntos: ReadonlyArray<{ x: number; y: number }>, tono: string) => {
    ctx.beginPath();
    puntos.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = tono;
    ctx.lineWidth = grosor;
    ctx.stroke();
  };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(RESOLUCION_LIENZO, 0, 0, RESOLUCION_LIENZO, 0, 0);
  ctx.translate(cx, cy);
  ctx.scale(escala, -escala);
  ctx.rotate(giro);
  ctx.lineWidth = 2 / escala;
  circulo(0, 0, cfg.diametroEnrolle / 2, color('--surface-2'), color('--text-muted'));
  if (cfg.altoPerfil > 0 && cfg.anchoPerfil > 0) {
    const radio = cfg.anchoPerfil / 2;
    circulo(cfg.diametroEnrolle / 2 + cfg.altoPerfil - radio, 0, radio, color('--text-muted'), color('--text-muted'));
  }
  tubos.forEach((t, k) => {
    ctx.lineWidth = 2 / escala;
    circulo(t.x, t.y, cfg.diametroTubo / 2, color('--surface'), color(justos.includes(k) ? '--tramo-ajustado' : '--text'));
  });
  trazar(lona, color('--control-active-border'));
  for (const tira of tiras) trazar(tira, color('--tramo-holgado'));
  ctx.setTransform(RESOLUCION_LIENZO, 0, 0, RESOLUCION_LIENZO, 0, 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = color('--text');
  const cos = Math.cos(giro), sin = Math.sin(giro);
  tubos.forEach(({ x, y }, i) => ctx.fillText(`T${i + 1}`, cx + escala * (x * cos - y * sin), cy - escala * (x * sin + y * cos)));
}

/** Los dos tubos que no llegan al margen, para marcarlos en el dibujo. */
function tubosJustos({ colocacion, ajustes }: EnrolleTgm): number[] {
  const justa = colocacion.parejas[0];
  return justa && justa.separacion < ajustes.margen ? [justa.i, justa.j] : [];
}

const etiquetaGrosor = (grosor: number, grosores: number[]) =>
  `${numero(grosor)} mm${grosor === grosores[0] ? ' (apretado)' : grosor === grosores.at(-1) ? ' (flojo)' : ''}`;

export function SimuladorEnrolle({ enrolle: original, manual = false, soloManual = false, soloVer = false, frente = 0, lona = '', cambiarManual, recalcular, children }: {
  enrolle: EnrolleTgm;
  manual?: boolean;
  soloManual?: boolean;
  /** Los tubos vienen de la hoja del cliente: se comprueban, pero no se proponen otros. */
  soloVer?: boolean;
  /** Ancho de la puerta en mm. */
  frente?: number;
  /** Material y color, para pintar la lona del suyo. */
  lona?: string;
  cambiarManual?: (marcas: number[] | null) => void;
  /** Solo en pedidos que se guardaron con un cálculo anterior. */
  recalcular?: () => void;
  children?: React.ReactNode;
}) {
  // Al abrir se ve la entrada como se suelda, con la lona apretada; si en algún supuesto no caben, el peor.
  const { casos, peor } = original.colocacion;
  const grosores = [...new Set(casos.map(c => c.grosor))];
  const entradas = [...new Set(casos.map(c => c.entrada))];
  const [elegido, setElegido] = useState<{ grosor: number; entrada: EntradaEnrolle } | null>(null);
  const inicial = casos[0]?.entrada === 'medida' && (!peor || peor.pareja.separacion >= original.ajustes.margen) ? casos[0] : peor ?? casos[0];
  const { grosor, entrada } = casos.find(c => c.grosor === elegido?.grosor && c.entrada === elegido.entrada) ?? inicial;
  const enrolle = useMemo(() => {
    const cfg = { ...original.cfg, grosor, conFunda: entrada !== 'holgada',
      ...(original.cfg.mediaEntrada === undefined ? {} : { mediaEntrada: entrada === 'ajustada' ? 0 : original.cfg.mediaEntrada }) };
    const modelo = construir(cfg, original.colocacion.marcas, original.largo);
    return { ...original, cfg, colocacion: { ...original.colocacion, parejas: revisarCiclo(modelo), angulos: angulosAlPerfil(modelo), diametroFinal: diametroFinal(modelo) } };
  }, [original, grosor, entrada]);
  const { largo, cfg, colocacion, ajustes, conSaco } = enrolle;
  const conPerfil = cfg.altoPerfil > 0;
  const ultimoFijo = enrolle.ultimoFijo ?? !conSaco;
  const modelo = useMemo(() => construir(cfg, colocacion.marcas, largo), [cfg, colocacion.marcas, largo]);
  const anchos = useMemo(() => colocacion.marcas.map((_, i, todas) => 10 * (!conSaco && i === todas.length - 1 ? original.cierreBajo : original.anchoEt)),
    [colocacion.marcas, conSaco, original.cierreBajo, original.anchoEt]);
  const bolsa = mediaBolsa(cfg);
  const extension = conSaco ? 0 : bolsa.avance + Math.max(6, original.cierreBajo * 5 - bolsa.lona);
  const trayectoria = useMemo(() => prepararTrayectoria(modelo, extension), [modelo, extension]);
  const [en3D, setEn3D] = useState(soporteWebGL);
  const [vista, setVista] = useState('De perfil');
  const mando = useRef<MandoEnrolle | null>(null);
  const saco = conSaco ? Math.max(0, original.altoLona * 10 - largo) : 0;
  const riesgo = tubosJustos(enrolle).join(' ');
  const { diametroEnrolle, diametroTubo, altoPerfil, anchoPerfil } = cfg, nTubos = colocacion.marcas.length, { grosorLona } = original;
  const datos3D = useMemo(() => ({ frente: frente > 0 ? frente : 3000, diametroEnrolle, diametroTubo, altoPerfil, anchoPerfil, saco, grosor: grosorLona,
    nTubos, color: colorBaseMaterial(lona), rejilla: /rejilla/i.test(lona), riesgo: riesgo ? riesgo.split(' ').map(Number) : [], alto: largo + saco }),
  [frente, diametroEnrolle, diametroTubo, altoPerfil, anchoPerfil, saco, grosorLona, nTubos, lona, riesgo, largo]);
  const fraccion = useRef(1);
  const barra = useRef<HTMLInputElement>(null);
  const salida = useRef<HTMLOutputElement>(null);
  const pintar = useRef<(f: number, enMarcha?: boolean) => void>(() => {});
  // La reproducción avanza por giro del rollo, no por mm de lona: así no se para en los tramos rectos.
  const fraccionDeGiro = useRef((g: number) => g);
  const [inicio, setInicio] = useState<number | null>(null);
  const [enPausa, setEnPausa] = useState(false);
  const [error, setError] = useState('');
  const [tema, setTema] = useState(() => globalThis.document?.documentElement.dataset.theme ?? '');
  const lienzo = useRef<HTMLCanvasElement>(null);
  const id = useId();
  const justa = colocacion.parejas[0];
  const haySolape = justa && justa.separacion < ajustes.margen;
  const textoAvance = `${numero(largo)} de ${numero(largo)} mm de avance`;

  useEffect(() => {
    if (inicio === null) return;
    let idFotograma: number;
    let primero: number | undefined;
    const paso = (t: number) => {
      primero ??= t;
      const siguiente = Math.min(1, inicio + (t - primero) / DURACION);
      pintar.current(fraccionDeGiro.current(siguiente), siguiente < 1);
      if (siguiente < 1) idFotograma = requestAnimationFrame(paso);
      else setInicio(null);
    };
    idFotograma = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(idFotograma);
  }, [inicio]);

  useEffect(() => {
    const raiz = document.documentElement;
    const cambios = new MutationObserver(() => setTema(raiz.dataset.theme ?? ''));
    cambios.observe(raiz, { attributes: true, attributeFilter: ['data-theme'] });
    return () => cambios.disconnect();
  }, []);

  useEffect(() => {
    const max = numero(largo);
    pintar.current = (f, enMarcha = false) => {
      fraccion.current = f;
      const mm = f * largo;
      const perfil = perfilEnrolle(trayectoria, modelo.proyectar(mm), { anchos, grosor: grosorLona });
      mando.current?.pintar(perfil, enMarcha);
      const canvas = lienzo.current;
      if (canvas) {
        const css = getComputedStyle(canvas);
        dibujar(canvas, perfil, enrolle, grosorLona, nombre => css.getPropertyValue(nombre).trim());
      }
      const texto = `${formatoAvance.format(mm)} de ${max} mm de avance`;
      if (barra.current) {
        barra.current.valueAsNumber = mm;
        barra.current.setAttribute('aria-valuetext', texto);
      }
      if (salida.current?.firstChild) salida.current.firstChild.nodeValue = texto;
    };
    fraccionDeGiro.current = g => g >= 1 ? 1 : Math.min(1, modelo.desplegar(avancePorGiro(trayectoria, g)) / largo);
    pintar.current(fraccion.current);
  }, [modelo, trayectoria, enrolle, anchos, grosorLona, tema, largo, en3D]);

  // El render llega después que esta pantalla: en cuanto está, se le da el momento que toca.
  const ponerMando = useCallback((m: MandoEnrolle | null) => {
    mando.current = m;
    if (m) pintar.current(fraccion.current);
  }, []);

  function mover(mm: number) {
    setInicio(null);
    setEnPausa(false);
    pintar.current(Math.max(0, Math.min(mm / largo, 1)));
  }

  function reproducir() {
    setEnPausa(inicio !== null);
    if (inicio !== null) setInicio(null);
    else {
      const desde = fraccion.current === 1 ? 0 : giroPorAvance(trayectoria, modelo.proyectar(fraccion.current * largo));
      pintar.current(fraccionDeGiro.current(desde));
      setInicio(desde);
    }
  }

  function cambiarMarca(i: number, valor: number | null) {
    const anterior = colocacion.marcas[i - 1] ?? 0;
    const siguiente = colocacion.marcas[i + 1] ?? largo;
    if (valor === null || valor <= anterior || valor >= siguiente) {
      setError(`Pon la marca del tubo ${i + 1} entre ${numero(anterior)} y ${numero(siguiente)} mm.`);
      return;
    }
    setError('');
    cambiarManual?.(colocacion.marcas.map((marca, k) => k === i ? valor : marca));
  }

  return <section className="simulador-enrolle panel panel-vidrio" aria-labelledby={`${id}-titulo`}>
    <h2 id={`${id}-titulo`}>Simulador de enrolle</h2>
    <div className="simulador-enrolle__cuerpo">
      <div className="simulador-enrolle__dibujo">
        {en3D ? <>
          <div className="tira-3d cabecera-pestanas simulador-enrolle__vistas" role="group" aria-label="Vista del enrolle">
            {Object.keys(VISTAS).map(v => <button key={v} type="button" className={v === vista ? 'pestana pestana-activa' : 'pestana'} aria-pressed={v === vista} onClick={() => setVista(v)}>{v}</button>)}
          </div>
          <LimiteFallo onFallo={() => setEn3D(false)}>
            <Suspense fallback={<div className="enrolle-3d enrolle-3d--cargando">Preparando el dibujo…</div>}>
              <VistaEnrolle3D ref={ponerMando} datos={datos3D} diametro={colocacion.diametroFinal} vista={VISTAS[vista]} onFallo={() => setEn3D(false)} />
            </Suspense>
          </LimiteFallo>
        </> : <canvas ref={lienzo} width={LADO_LIENZO * RESOLUCION_LIENZO} height={LADO_LIENZO * RESOLUCION_LIENZO} aria-hidden="true" />}
        <div className="simulador-enrolle__mandos">
          <label htmlFor={`${id}-avance`}>Enrollado</label>
          <input key={largo} id={`${id}-avance`} type="range" min={0} max={largo} step="any" ref={barra} defaultValue={largo}
            aria-valuetext={textoAvance} onChange={e => mover(e.currentTarget.valueAsNumber)} />
          <output ref={salida} htmlFor={`${id}-avance`} aria-live="off">{textoAvance}</output>
          <div className="simulador-enrolle__acciones">
            <button type="button" className="ghost-button" onClick={reproducir}>{inicio !== null ? 'Pausar' : enPausa ? 'Seguir' : 'Reproducir'}</button>
            <button type="button" className="ghost-button" disabled={!justa} onClick={() => justa && mover(modelo.desplegar(justa.donde))}>Ir al punto más justo</button>
          </div>
        </div>
      </div>
      <div className="simulador-enrolle__resultados">
        {children}
        {grosores.length > 1 && <SegmentedField label="Grosor por vuelta" value={etiquetaGrosor(grosor, grosores)} options={grosores.map(g => etiquetaGrosor(g, grosores))}
          onChange={v => setElegido({ grosor: grosores.find(g => etiquetaGrosor(g, grosores) === v)!, entrada })} />}
        {entradas.length > 1 && <SegmentedField label="Entradas de tubo" value={ENTRADAS[entrada]} options={entradas.map(e => ENTRADAS[e])}
          onChange={v => setElegido({ grosor, entrada: entradas.find(e => ENTRADAS[e] === v)! })} />}
        <dl className="simulador-enrolle__datos">
          <div className={haySolape ? 'es-error' : undefined}>
            <dt>Separación mínima</dt>
            <dd>{justa ? `${numero(justa.separacion)} mm` : '—'}</dd>
            {justa && <dd className="simulador-enrolle__detalle">Tubos {justa.i + 1} y {justa.j + 1}</dd>}
          </div>
          {peor && casos.length > 1 && <div className={peor.pareja.separacion < ajustes.margen ? 'es-error' : undefined}>
            <dt>En el peor supuesto</dt>
            <dd>{numero(peor.pareja.separacion)} mm</dd>
            <dd className="simulador-enrolle__detalle">Tubos {peor.pareja.i + 1} y {peor.pareja.j + 1} · {numero(peor.grosor)} mm, {ENTRADAS[peor.entrada].toLowerCase()}</dd>
          </div>}
          {colocacion.conErrores && ajustes.tolerancia && <div className={colocacion.conErrores.separacion < 0 ? 'es-error' : undefined}>
            <dt>Con los tubos {numero(ajustes.tolerancia)} mm fuera de su sitio</dt>
            <dd>{numero(colocacion.conErrores.separacion)} mm</dd>
            <dd className="simulador-enrolle__detalle">Tubos {colocacion.conErrores.i + 1} y {colocacion.conErrores.j + 1}</dd>
          </div>}
          <div><dt>Diámetro final</dt><dd>{numero(colocacion.diametroFinal)} mm</dd></div>
        </dl>
        {recalcular && !manual && <div className="simulador-enrolle__recalcular">
          <p className="puerta-ayuda">Este pedido conserva el reparto con el que se guardó, con un cálculo del enrolle anterior. Recalcularlo mueve los tubos.</p>
          <button type="button" className="ghost-button" onClick={recalcular}>Recalcular el reparto</button>
        </div>}
        {cambiarManual && !soloManual && <label className="puerta-casilla">
          <input type="checkbox" checked={manual} onChange={e => { setError(''); cambiarManual(e.target.checked ? [...colocacion.marcas] : null); }} />
          Colocar los tubos a mano
        </label>}
        <table className="simulador-enrolle__tabla">
          <caption>{conPerfil ? 'Marcas en lona plana desde el perfil fleco (mm)' : 'Marcas en lona plana desde el borde de arriba (mm)'}</caption>
          <thead><tr><th scope="col">Tubo</th>{!soloVer && <th scope="col">Reparto igual</th>}<th scope="col">Colocado</th>{!soloVer && <th scope="col">Diferencia</th>}{conPerfil && <th scope="col">Ángulo al perfil</th>}</tr></thead>
          <tbody>{colocacion.marcas.map((m, k) => <tr key={k}>
            <th scope="row">{k + 1}</th>
            {!soloVer && <td>{numero(colocacion.iguales[k])}</td>}
            <td>{manual && (!ultimoFijo || k !== colocacion.marcas.length - 1)
              ? <InputDecimal aria-label={`Marca del tubo ${k + 1} (mm)`} value={m} onValor={v => cambiarMarca(k, v)} />
              : numero(m)}</td>
            {!soloVer && <td>{numero(m - colocacion.iguales[k])}</td>}
            {conPerfil && <td>{numero(colocacion.angulos[k])}°</td>}
          </tr>)}</tbody>
        </table>
        {manual && ultimoFijo && <p className="puerta-ayuda">{conSaco ? 'La E.T. inferior queda fija en la soldadura del saco.' : 'El último tubo queda fijo en el cierre.'}</p>}
        {error && <p className="simulador-enrolle__error" role="status">{error}</p>}
      </div>
    </div>
  </section>;
}

/** El mismo simulador en las enrollables que traen los tubos en la hoja del cliente. No cambia nada del pedido. */
export function SimuladorPuerta({ p }: { p: Puerta }) {
  const propuestos = tubosSupuestos(p);
  const [escritos, setEscritos] = useState<Partial<TubosSupuestos>>({});
  // Al cambiar el tubo de las E.T. en la puerta, manda ese y no el que se probó aquí.
  const [tuboAnterior, setTuboAnterior] = useState(propuestos.diametroTubo);
  if (tuboAnterior !== propuestos.diametroTubo) { setTuboAnterior(propuestos.diametroTubo); setEscritos(x => ({ ...x, diametroTubo: undefined })); }
  const tubos = { diametroEnrolle: escritos.diametroEnrolle ?? propuestos.diametroEnrolle, diametroTubo: escritos.diametroTubo ?? propuestos.diametroTubo }, { diametroEnrolle, diametroTubo } = tubos;
  const enrolle = useMemo(() => enrolleConTubos(p, { diametroEnrolle, diametroTubo }), [p, diametroEnrolle, diametroTubo]);
  if (!admiteEnrolle(p)) return null;
  if (!enrolle) return <section className="simulador-enrolle panel panel-vidrio" aria-label="Simulador de enrolle">
    <h2>Simulador de enrolle</h2><p className="puerta-ayuda">Escribe el frente, el alto y la altura de cada entrada de tubo para ver el enrolle.</p>
  </section>;
  return <SimuladorEnrolle enrolle={enrolle} soloVer frente={p.frente * 10} lona={`${p.material} ${p.color}`}>
    <div className="puerta-campos form-rejilla">
      <NumeroPuerta titulo="Tubo de enrolle (mm)" unidad="mm" valor={diametroEnrolle} cambiar={v => setEscritos(x => ({ ...x, diametroEnrolle: v ?? undefined }))} />
      <NumeroPuerta titulo="Tubo de las entradas (mm)" unidad="mm" valor={diametroTubo} cambiar={v => setEscritos(x => ({ ...x, diametroTubo: v ?? undefined }))} />
    </div>
    <p className="puerta-ayuda">Escribe aquí otras medidas para probar: solo cambian esta simulación, no el despiece ni el plano. Las pletinas se cuentan como un tubo redondo de su ancho, así que su rollo real sale más fino.{(p.belts || p.santapau) && ' El tubo del bajo, si lleva, no está contado.'}</p>
    {enrolle.colocacion.avisos.map(a => <p key={a.codigo + a.texto} className="simulador-enrolle__error" role="status">{a.texto}</p>)}
  </SimuladorEnrolle>;
}

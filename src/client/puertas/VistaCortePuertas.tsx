import React, { useEffect, useRef, useState } from 'react';
import { LARGO_ROLLO_MAXIMO_M, lonasConLargo, type LargosRollo } from '../../puertas/largosRollo.ts';
import { colorAci, legible } from '../../cmt/colorAci.ts';
import { AVISO_OPCIONES, COLOR_OPCIONES, CON_RESTOS, esAvisoOpcion, tieneOpciones, TODO_EN_ROLLO } from '../../puertas/opcionesRestos.ts';
import { RefreshCw } from 'lucide-react';
import type { CortePuertas, EntidadesPuertas, PedidoPuertas, VistaPuertas } from '../../puertas/tipos.ts';
import { anchoArial } from '../../domain/corteLona/texto.js';
import { presentarImpresionAraujo } from '../../puertas/cotasImpresionAraujo.ts';
import { entidadesDePieza } from '../../puertas/corteEnPlano.ts';
import { MATERIAL_SACO_AMARILLO } from '../../puertas/saco.ts';
import '../coordina/corte-lona.css';
import { numeroPuerta, textoMedidasMm } from './medidasPuertas';
import { CortesDelPlano, type CorteDelPlanoCliente } from '../components/CortesDelPlano';

const colorOpcion = colorAci(COLOR_OPCIONES)!;
const tintaOpcion = { fill: `light-dark(${legible(colorOpcion, 'claro')}, ${legible(colorOpcion, 'oscuro')})` };

function TrazosCorte({ entidades, factorMm = 1 }: { entidades: EntidadesPuertas; factorMm?: number }) {
  return <>
    {entidades.lineas.map((l,i)=><line key={i} x1={l.x1} y1={-l.y1} x2={l.x2} y2={-l.y2} data-capa={l.capa} className={l.capa==='ROTULADOR'?'corte-marca':l.capa==='CUTTER'?'puerta-cutter':'corte-linea'} vectorEffect="non-scaling-stroke"/>)}
    {entidades.arcos.map((a,i)=>{
      const rad=(v:number)=>v*Math.PI/180;
      const x0=a.x+a.r*Math.cos(rad(a.desde)),y0=-a.y-a.r*Math.sin(rad(a.desde));
      const x1=a.x+a.r*Math.cos(rad(a.hasta)),y1=-a.y-a.r*Math.sin(rad(a.hasta));
      return <path key={i} d={`M ${x0} ${y0} A ${a.r} ${a.r} 0 0 0 ${x1} ${y1}`} data-capa={a.capa} className={a.capa==='CUTTER'?'puerta-cutter':'corte-linea'} vectorEffect="non-scaling-stroke"/>;
    })}
    {entidades.textos.map((t,i)=><text key={i} style={t.color === COLOR_OPCIONES ? tintaOpcion : undefined} data-capa={t.capa} x={t.x} y={-t.y} fontSize={t.h} className={t.capa==='ROTULADOR'?'puerta-texto-rotulador':undefined} textAnchor={t.centrado?'middle':'start'} dominantBaseline={t.centrado?'central':'auto'} transform={t.giro?`rotate(${-t.giro} ${t.x} ${-t.y})`:undefined}>{textoMedidasMm(t.valor)}<title>{t.capa} · {textoMedidasMm(t.valor)} · {(t.h * factorMm).toLocaleString('es-ES')} mm</title></text>)}
  </>;
}

/** Recupera cada mitad del corte real en sus propias coordenadas, con sus marcas de unión. */
function SacoPartidoHorizontal({ corte }: { corte: CortePuertas }) {
  let alto = 0;
  const piezas = [];
  for (const t of corte.colocadas) {
    const base = alto + t.pieza.alto;
    piezas.push({ base, entidades: entidadesDePieza(corte, t) });
    alto = base + 4;
  }
  const ancho = Math.max(...corte.colocadas.map(t => t.pieza.ancho));
  return <>
    <p className="corte-ayuda">Piezas en horizontal · La colocación en el rollo se conserva en el DXF.</p>
    <svg role="img" aria-label={`Piezas del saco en horizontal · ${corte.material}`} className="corte-dibujo puerta-corte-dibujo"
      viewBox={`-2 -2 ${ancho + 4} ${alto}`}>
      {piezas.map(({ base, entidades }, i) => <g key={i} transform={`translate(0 ${base})`}>
        <TrazosCorte entidades={entidades} factorMm={10}/>
      </g>)}
    </svg>
  </>;
}


/** Ancho real ocupado en el rollo (mm) por las piezas colocadas, tal como se dibujan. */
export function anchoOcupadoCorte(corte: CortePuertas): number {
  const c = presentarImpresionAraujo(corte);
  const maxY = Math.max(0, ...c.colocadas.map(p => p.y + 10 * (p.girada ? p.pieza.ancho : p.pieza.alto)));
  return Math.round(maxY * 100) / 100;
}

/** Medidas ocupadas por las piezas y ancho real del rollo. */
export function textoCabeceraCorte(corte: CortePuertas, enCm = false): string {
  const ocupado = anchoOcupadoCorte(corte);
  const unidad = enCm ? 'cm' : 'mm';
  const n = (mm: number) => numeroPuerta(enCm ? mm / 10 : mm);
  if (ocupado <= 0) return `Rollo de ${n(corte.anchoRollo)} ${unidad} · ${n(corte.largo)} ${unidad}`;
  return `Ocupa ${n(corte.largo)} × ${n(ocupado)} ${unidad} · rollo de ${n(corte.anchoRollo)} ${unidad}`;
}

type TextoCorte = CortePuertas['entidades']['textos'][number];

function cajaTextoCorte(t: TextoCorte): { xMin: number; xMax: number; yMin: number; yMax: number } {
  const etiqueta = textoMedidasMm(t.valor);
  const ancho = anchoArial(etiqueta, t.h);
  if (t.giro) {
    return t.centrado
      ? { xMin: t.x - t.h / 2, xMax: t.x + t.h / 2, yMin: t.y - ancho / 2, yMax: t.y + ancho / 2 }
      : { xMin: t.x - t.h, xMax: t.x + t.h, yMin: t.y, yMax: t.y + ancho };
  }
  return t.centrado
    ? { xMin: t.x - ancho / 2, xMax: t.x + ancho / 2, yMin: t.y - t.h / 2, yMax: t.y + t.h / 2 }
    : { xMin: t.x, xMax: t.x + ancho, yMin: t.y - t.h * 0.25, yMax: t.y + t.h };
}

/**
 * Calcula los textos recolocados (si el rótulo del material flotaba encima del rollo vacío) y la caja exacta
 * del dibujo ajustado para que entren piezas, rótulos de material y textos sin espacio sobrante del rollo.
 */
export function geometriaCorteAjustado(corte: CortePuertas) {
  const c = presentarImpresionAraujo(corte);
  const ocupado = anchoOcupadoCorte(c);
  const extension = c.extensionDibujo ?? c.largo;

  // En clientes que colocan el bloque de títulos encima del rollo entero (todos los textos sobre lo ocupado
  // empiezan en y >= anchoRollo), bajar ese bloque junto a lo realmente ocupado para evitar espacio vacío.
  const sobreOcupado = ocupado > 0 && ocupado < c.anchoRollo
    ? c.entidades.textos.filter(t => t.y > ocupado)
    : [];
  const bloqueFlotando = sobreOcupado.length > 0 && sobreOcupado.every(t => t.y >= c.anchoRollo);
  let dySobreRollo = 0;
  if (bloqueFlotando) {
    const yMinSobre = Math.min(...sobreOcupado.map(t => t.y));
    const hRef = Math.max(...sobreOcupado.map(t => t.h));
    const yObjetivo = ocupado + hRef * 0.6;
    if (yObjetivo < yMinSobre) dySobreRollo = yObjetivo - yMinSobre;
  }

  const textos = dySobreRollo < 0
    ? c.entidades.textos.map(t => (t.y > ocupado ? { ...t, y: t.y + dySobreRollo } : t))
    : c.entidades.textos;

  let xMin = 0;
  let xMax = extension;
  let yMin = 0;
  let yMax = ocupado > 0 ? ocupado : c.anchoRollo;

  for (const l of c.entidades.lineas) {
    xMin = Math.min(xMin, l.x1, l.x2);
    xMax = Math.max(xMax, l.x1, l.x2);
    yMin = Math.min(yMin, l.y1, l.y2);
    yMax = Math.max(yMax, l.y1, l.y2);
  }
  for (const a of c.entidades.arcos) {
    xMin = Math.min(xMin, a.x - a.r);
    xMax = Math.max(xMax, a.x + a.r);
    yMin = Math.min(yMin, a.y - a.r);
    yMax = Math.max(yMax, a.y + a.r);
  }
  for (const t of textos) {
    const caja = cajaTextoCorte(t);
    xMin = Math.min(xMin, caja.xMin);
    xMax = Math.max(xMax, caja.xMax);
    yMin = Math.min(yMin, caja.yMin);
    yMax = Math.max(yMax, caja.yMax);
  }

  const margen = Math.max(20, Math.min(xMax - xMin, yMax - yMin) * 0.04);
  return {
    corte: c,
    ocupado,
    textos,
    vista: {
      x: xMin - margen,
      y: -yMax - margen,
      ancho: xMax - xMin + 2 * margen,
      alto: yMax - yMin + 2 * margen,
    },
  };
}

/** `ajustado`: solo lo que ocupan las piezas y sus rótulos, sin el espacio vacío del resto del rollo. */
/** Todos los cortes de una ficha a la misma escala: el más largo ocupa el ancho entero y los demás su parte
 *  (Iván, 25/11/2026: un cristal de 1,5 m no puede salir tan grande como una lona de 12 m). */
export function largoReferenciaCortes(cortes: CortePuertas[]): number {
  return Math.max(0, ...cortes.map(c => geometriaCorteAjustado(c).vista.ancho));
}

export function DibujoCortePuertas({ corte, zoom = 1, ajustado = false, largoReferencia }: { corte: CortePuertas; zoom?: number; ajustado?: boolean; largoReferencia?: number }) {
  if (corte.opcion === 'saco-partido' && corte.material.trim().toUpperCase() === MATERIAL_SACO_AMARILLO
    && corte.colocadas.some(t => t.girada)) return <SacoPartidoHorizontal corte={corte} />;
  const { corte: c, ocupado, textos, vista } = geometriaCorteAjustado(corte);
  const alto = Math.max(c.anchoRollo + 430, ...c.entidades.textos.map(t => t.y + t.h + 20));
  const titulosAparte = c.extensionDibujo ? c.entidades.textos.filter(t => t.x >= c.largo + 1500).map(t => t.y + t.h) : [];
  const techo = Math.max(ocupado, ...titulosAparte);
  // El título del material va a 200 mm aunque el corte sea corto (un saco entero): la vista llega hasta donde acaba,
  // para que no se corte por la derecha. En SVG el tamaño es el del cuerpo, no el de las mayúsculas como en el DXF.
  const extension = c.extensionDibujo ?? c.largo;
  const derecha = Math.max(extension, ...c.entidades.textos.filter(t => !t.giro && !t.centrado).map(t => t.x + anchoArial(textoMedidasMm(t.valor), t.h * 0.716)));
  const textosPintar = ajustado ? textos : c.entidades.textos;
  const altoRollo = ajustado ? (ocupado > 0 ? ocupado : c.anchoRollo) : c.anchoRollo;
  const viewBox = ajustado
    ? `${vista.x} ${vista.y} ${vista.ancho} ${vista.alto}`
    : zoom > 1
      ? `0 ${-techo} ${extension} ${techo}`
      : `-100 ${-alto} ${derecha + 200} ${alto + 100}`;
  return (
    <svg
      role="img"
      aria-label={`Corte ${c.material}`}
      className={`corte-dibujo puerta-corte-dibujo${ajustado ? ' is-ajustado' : ''}`}
      style={zoom > 1 ? { width: `${zoom * 100}%`, maxHeight: 'none' }
        : ajustado && largoReferencia ? { width: `${Math.min(100, Math.max(30, vista.ancho / largoReferencia * 100))}%` } : undefined}
      viewBox={viewBox}
    >
      <rect className="corte-rollo" width={c.largo} height={altoRollo} y={-altoRollo} />
      <TrazosCorte entidades={{ ...c.entidades, textos: textosPintar }} />
    </svg>
  );
}

const EXPLICACION_RESTOS = 'Opción 1 · Todo en el rollo. Opción 2 · Con restos, si hay un resto suficiente.';
const avisoDeOpciones = (explicacion: string) => <p className="corte-aviso"><strong>Cortar solo una de las dos opciones del mismo corte.</strong>{' '}
  {explicacion}</p>;
const avisoOpciones = avisoDeOpciones(EXPLICACION_RESTOS);

/** Lo que dice el plano de cada opción: en Puertas, rollo o restos; en Lona Piscina, cómo van los paños. */
export function explicacionOpciones(titulos: string[]): string {
  const distintos = [...new Set(titulos)].sort();
  if (!distintos.length || distintos.every(t => t === TODO_EN_ROLLO || t === CON_RESTOS)) return EXPLICACION_RESTOS;
  // Con varias lonas, cada una puede llevar repartos distintos: lo dice el dibujo.
  if (distintos.length > 2) return 'El dibujo dice cuáles son en cada lona.';
  return distintos.map(t => `${t.replace(/^OPCIÓN (\d) · (.)(.*)$/u, (_, n: string, a: string, b: string) => `Opción ${n} · ${a}${b.toLocaleLowerCase('es-ES')}`)}.`).join(' ');
}

// La conversión de MTEXT a las líneas de la vista conserva la capa, pero pierde el color propio.
export function CortesConOpciones({ cortes, atenuado }: React.ComponentProps<typeof CortesDelPlano>) {
  let alternativas = false;
  const titulos: string[] = [];
  const planos = cortes.map(c => ({ ...c, vista: c.vista.map(p => {
    if (p.tipo !== 'texto' || p.capa !== 'texto') return p;
    const texto = p.pares.find(([codigo]) => codigo === 1)?.[1] ?? '';
    if (!esAvisoOpcion(texto)) return p;
    if (texto === AVISO_OPCIONES) alternativas = true;
    else if (/^OPCIÓN \d · /u.test(texto)) titulos.push(texto);
    return { ...p, color: colorOpcion };
  }) }));
  return <>
    {alternativas && <div>{avisoDeOpciones(explicacionOpciones(titulos))}</div>}
    <CortesDelPlano cortes={alternativas ? planos : cortes} atenuado={atenuado} />
  </>;
}

/** Con el recuadro CORTE del plano que escribiría la web (cotas y orden del corte real). */
type DatosVista = VistaPuertas & { cortesPlano?: Omit<CorteDelPlanoCliente, 'archivo'>[] };
export function CortesPlanoPuertas({ datos, enCm }: { datos: DatosVista; enCm: boolean }) {
  const cortes = datos.cortesPlano ?? [];
  return <>
    <CortesConOpciones cortes={cortes.map(c => ({ ...c, medidasMm: enCm ? null : c.medidasMm, archivo: '' }))} />
    {enCm && <div>{datos.cortes.map((c, i) => <p className="corte-ayuda" key={i}>
      {datos.cortes.length > 1 ? `${c.material}${tieneOpciones(c) ? nombreOpcion(c) : ''} · ` : ''}{textoCabeceraCorte(c, true)}
    </p>)}</div>}
  </>;
}
type EstadoVista = { entrada: string; datos?: DatosVista; error?: string; cargando?: boolean };
type Lonas = ReturnType<typeof lonasConLargo>;
export type VistaCorte = { lonas?: Lonas; actual: EstadoVista | null; anticuada: boolean; calcular: () => Promise<void> };

/** El corte del pedido, calculado solo al cambiar los datos (Iván, 26/10/2026: «que salga ya el corte tal cual, con
 * los cristales y sacos; así no hay que andar bajando»). Lo comparten el resumen junto al alzado y la vista grande. */
export function useVistaCortePuertas(pedido: PedidoPuertas, activo: boolean): VistaCorte {
  const entrada = JSON.stringify(pedido), solicitud = useRef<AbortController | null>(null);
  const [vista, setVista] = useState<EstadoVista | null>(null);
  const [lonas, setLonas] = useState<Lonas>([]);
  const actual = vista?.entrada === entrada ? vista : null;
  async function calcular() {
    solicitud.current?.abort(); const abortar = new AbortController(); solicitud.current = abortar;
    setVista({ entrada, cargando: true });
    try {
      const r = await fetch('/api/puertas/corte/vista-previa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: entrada, signal: abortar.signal });
      const datos = await r.json() as DatosVista & { error?: string };
      if (!r.ok) throw new Error(datos.error || 'No se pudo calcular el corte.');
      if (!abortar.signal.aborted) {
        setLonas(lonasConLargo(datos.cortes));
        setVista({ entrada, datos });
      }
    } catch (error) { if (!abortar.signal.aborted) setVista({ entrada, error: error instanceof Error ? error.message : 'No se pudo calcular el corte.' }); else setVista(v => v?.cargando ? null : v); }
  }
  // Se recalcula solo, un momento después de dejar de escribir.
  useEffect(() => {
    if (!activo || (vista?.entrada === entrada && vista.datos)) return;
    const espera = setTimeout(() => void calcular(), 600);
    return () => { clearTimeout(espera); solicitud.current?.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entrada, activo]);
  return { actual, lonas, anticuada: Boolean(vista && !actual), calcular };
}

export const nombreOpcion = (c: CortePuertas) => c.opcion === 'con-restos' ? ' · Opción 2 · Con restos'
  : tieneOpciones(c) ? ' · Opción 1 · Todo en el rollo' : c.opcion === 'saco-entero' ? ' · saco entero (alternativa)' : c.opcion === 'saco-partido' ? ' · saco en dos' : '';

type CambiarLargo = (clave: string, metros: number | null) => void;

function LargoRollo({ titulo, metros, cambiar }: { titulo: string; metros?: number; cambiar: (m: number | null) => void }) {
  const id = React.useId();
  const [texto, setTexto] = useState<string | null>(null);
  const [error, setError] = useState(false);
  function confirmar() {
    if (texto === null) return;
    const valor = texto.trim().replace(',', '.');
    const m = valor ? Number(valor) : null;
    if (m !== null && (!/^\d*\.?\d+$/.test(valor) || m <= 0 || m > LARGO_ROLLO_MAXIMO_M)) {
      setError(true);
      return;
    }
    setTexto(null);
    if (m !== (metros ?? null)) cambiar(m);
  }
  return <div className="field puerta-campo puerta-largo">
    <label htmlFor={id}>{titulo}</label>
    <input id={id} inputMode="decimal" placeholder="Sin límite" value={texto ?? metros?.toLocaleString('es-ES', { maximumFractionDigits: 20 }) ?? ''}
      aria-invalid={error} aria-describedby={error ? id + '-error' : undefined}
      onChange={e => { setTexto(e.target.value); setError(false); }} onBlur={confirmar}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />
    {error && <small role="alert" id={id + '-error'} className="field-hint-warn">Escribe más de 0 y hasta {LARGO_ROLLO_MAXIMO_M} m o deja el campo vacío.</small>}
  </div>;
}

/**
 * El corte junto al alzado. Iván, 26/11/2026: enseña lo que irá en el corte real, el recuadro CORTE del plano que
 * escribiría la web con estos datos, con sus cotas y en su orden, como la ficha del pedido. Si ese plano no tiene
 * recuadro, cada material con su rollo, uno debajo de otro.
 */
export function CorteResumen({ vista, enCm = false, largos, cambiarLargo }: { vista: VistaCorte; enCm?: boolean; largos?: LargosRollo; cambiarLargo?: CambiarLargo }) {
  const { actual, lonas = [] } = vista;
  const cortesPlano = actual?.datos?.cortesPlano ?? [];
  return (
    <section className="puerta-corte-resumen panel panel-vidrio" aria-label="Corte del pedido" aria-busy={Boolean(actual?.cargando)}>
      <h2>Corte <span>{actual?.cargando ? 'calculando…' : actual?.datos && !cortesPlano.length && !actual.datos.cortes.some(tieneOpciones) ? `${actual.datos.cortes.length} ${actual.datos.cortes.length === 1 ? 'rollo' : 'rollos'}` : ''}</span>
        {/* Iván, 26/11/2026: rehacer el corte con el código de hoy sin tocar el DWG real ni guardar nada. */}
        <button type="button" className="ghost-button boton-3d puerta-corte-recalcular" disabled={Boolean(actual?.cargando)}
          title="Rehace el corte con la web actual. No guarda nada ni toca el DWG." onClick={() => void vista.calcular()}>
          <RefreshCw size={14} aria-hidden="true" />Recalcular corte
        </button></h2>
      {cambiarLargo && lonas.length > 0 && <div className="puerta-largos">
        {lonas.map(({ clave, material, anchoRollo }) => <LargoRollo key={clave} metros={largos?.[clave]}
          titulo={`${lonas.length > 1 ? `${material} (${anchoRollo.toLocaleString('es-ES')} mm) · ` : ''}Largo del rollo (m)`}
          cambiar={m => cambiarLargo(clave, m)} />)}
      </div>}
      {actual?.error && <p role="alert" className="corte-aviso">{actual.error}</p>}
      {actual?.datos?.avisos.filter(a => a.codigo === 'LARGO_ROLLO').map(a => <p role="alert" className="corte-aviso" key={a.texto}>{a.texto}</p>)}
      {actual?.datos && !actual.datos.cortes.length && <p className="puerta-ayuda">Completa las medidas y los anchos de rollo para colocar las piezas.</p>}
      {!cortesPlano.length && actual?.datos?.cortes.some(tieneOpciones) && avisoOpciones}
      {cortesPlano.length > 0 && actual?.datos
        ? <CortesPlanoPuertas datos={actual.datos} enCm={enCm} />
        : actual?.datos?.cortes.map((c, i) => (
          <figure key={i}>
            <figcaption>{c.material}{nombreOpcion(c)} · {textoCabeceraCorte(c, enCm)}</figcaption>
            <DibujoCortePuertas corte={c} ajustado />
          </figure>
        ))}
    </section>
  );
}

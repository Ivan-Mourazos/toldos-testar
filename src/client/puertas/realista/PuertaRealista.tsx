import React, { Suspense, useCallback, useMemo, useState } from 'react';
import { tipoDePuerta } from '../../../puertas/clientes.ts';
import type { Puerta, ResultadoPuerta, TuboEt } from '../../../puertas/tipos.ts';
import { colorBaseMaterial, tintaSobre } from '../../../remolques/geometry/color-lona.ts';
import { LimiteFallo } from '../../remolques/DibujoRemolque';
import { soporteWebGL } from '../../remolques/soporteWebGL';
import { AlzadoPuerta } from '../AlzadoPuerta';
import { geometriaPantallaPuerta } from '../alzadoPantalla';
import { medidaPuerta } from '../medidasPuertas';
import { CampoTuboEt, dudaDeTubo } from './CampoTuboEt';
import type { CotaFrente } from './cotasFrente';
import { dibujoFrente } from './piezasFrente';

const LienzoFrente3D = React.lazy(() => import('./LienzoFrente3D'));

function LineasCota({ c, tinta }: { c: CotaFrente; tinta: string }) {
  const [x1, y1, x2, y2] = c.linea, vertical = x1 === x2, m = c.letra * 0.32;
  const lineas = <>
    <line x1={x1} y1={y1} x2={x2} y2={y2} />
    {[[x1, y1], [x2, y2]].map(([x, y], i) => <line key={i} x1={vertical ? x - m : x} x2={vertical ? x + m : x} y1={vertical ? y : y - m} y2={vertical ? y : y + m} />)}
  </>;
  return <g className={`cota-frente ${tinta}`}>
    {tinta && <g className="cota-frente__halo">{lineas}</g>}
    {lineas}
    {c.auxiliares.map(([a, b, d, e], i) => <line key={i} className="cota-frente__auxiliar" x1={a} y1={b} x2={d} y2={e} />)}
  </g>;
}

const NumeroCota = ({ c, tinta }: { c: CotaFrente; tinta: string }) => <g className={`cota-frente ${tinta}`}>
  <text x={c.x} y={c.y} style={{ fontSize: `${c.letra}px` }} textAnchor={c.ancla} transform={c.giro ? `rotate(-90 ${c.x} ${c.y})` : undefined}>{c.texto}</text>
</g>;

/** La puerta terminada como se verá colgada, con sus medidas y las de cada componente. */
export function PuertaRealista({ puerta: p, resultado, letra, cambiarTubo }: { puerta: Puerta; resultado: ResultadoPuerta; letra: string; cambiarTubo: (t: TuboEt | undefined) => void }) {
  const [en3D, setEn3D] = useState(soporteWebGL);
  // En pantallas bajas el dibujo encoge: los números se hacen algo mayores para seguir leyéndose.
  const [bajo, setBajo] = useState(false);
  const medir = useCallback((caja: HTMLDivElement | null) => {
    if (!caja) return;
    const o = new ResizeObserver(([e]) => setBajo(e.contentRect.height < 560));
    o.observe(caja);
    return () => o.disconnect();
  }, []);
  const dibujo = useMemo(() => dibujoFrente(p, geometriaPantallaPuerta(p, resultado, letra), resultado, bajo ? 1.2 : 1), [p, resultado, letra, bajo]);
  const { material, color, materialSaco } = p, rejilla = p.tgm?.lona === 'rejilla', diagonales = Boolean(p.sacoDiagonalesAmarillas);
  const colores = useMemo(() => dibujo.paneles.map(q => ({ lona: colorBaseMaterial(q.material ?? `${material} ${color}`),
    saco: colorBaseMaterial(materialSaco || 'NEGRO'), rejilla, diagonales })), [dibujo, material, color, materialSaco, rejilla, diagonales]);
  if (!en3D || !dibujo.paneles.length) return <AlzadoPuerta puerta={p} resultado={resultado} letra={letra} />;
  const { vista, F, H, cotas, rotulos, paneles } = dibujo, nombre = tipoDePuerta(p).nombre, duda = dudaDeTubo(paneles);
  // Fuera de la puerta, la tinta del tema; encima, la que se lea sobre ese color. El plástico siempre es claro.
  const tinta = (c: Pick<CotaFrente, 'sobre' | 'panel'>) => c.sobre === 'fondo' ? '' : `es-tinta-${c.sobre === 'cristal' ? 'oscura' : tintaSobre(colores[c.panel][c.sobre])}`;
  return <section className="puerta-alzado puerta-realista panel panel-vidrio" aria-label="Dibujo realista de la puerta">
    <header><h2>Realista</h2><span>{nombre} · {p.of || 'SIN OF'}</span></header>
    <p>Medidas terminadas · mm · vista por el revés</p>
    {duda && <CampoTuboEt tubo={p.tuboEt} duda={duda} cambiar={cambiarTubo} />}
    <div className="puerta-realista__dibujo" ref={medir}>
      <LimiteFallo onFallo={() => setEn3D(false)}>
        <Suspense fallback={<div className="puerta-realista__lienzo puerta-realista__lienzo--cargando">Preparando el dibujo…</div>}>
          <LienzoFrente3D piezas={dibujo} colores={colores} onFallo={() => setEn3D(false)} />
        </Suspense>
      </LimiteFallo>
      <svg role="img" aria-label={`Puerta ${nombre} de ${medidaPuerta(F)} por ${medidaPuerta(H)} milímetros, dibujo realista`}
        viewBox={`${vista.xMin} ${vista.yMin} ${vista.ancho} ${vista.alto}`}>
        {paneles.map(({ bolsillo: b, rotulacion: r, y0 }, i) => <g key={i} className={`cota-frente es-tinta-${tintaSobre(colores[i].lona)}`}>
          {b && [[b.x, 1], [b.x + b.ancho, -1]].map(([x, s]) => <path key={s} className="cota-frente__marca" d={`M${x} ${y0 + b.y + 5}V${y0 + b.y}h${5 * s}`} />)}
          {r && <text x={r.x + r.ancho} y={y0 + r.y + dibujo.letra * (r.y > dibujo.letra * 2.6 ? -1.5 : 1.1)} style={{ fontSize: `${dibujo.letra * 0.8}px` }} textAnchor="end">ROTULACIÓN</text>}
        </g>)}
        {/* Los números, después de todas las líneas: así ninguna los tacha. */}
        {cotas.map((c, i) => <LineasCota key={i} c={c} tinta={tinta(c)} />)}
        {cotas.map((c, i) => <NumeroCota key={i} c={c} tinta={tinta(c)} />)}
        {rotulos.map((r, i) => <g key={i} className={`cota-frente ${tinta(r)}`}><text x={r.x} y={r.y} style={{ fontSize: `${r.letra}px` }} textAnchor="middle">{r.texto}</text></g>)}
      </svg>
    </div>
    <small>Los colores son orientativos. Para fabricar valen el alzado y el corte.</small>
  </section>;
}

/** Lo que va junto al configurador: el alzado, el dibujo realista o el corte. */
export function DibujoPuerta({ ver, corte, cambiarTubo, ...puerta }: { ver: 'alzado' | 'realista' | 'corte'; corte?: React.ReactNode } & React.ComponentProps<typeof PuertaRealista>) {
  if (ver === 'corte' && corte) return corte;
  return ver === 'realista' ? <PuertaRealista {...puerta} cambiarTubo={cambiarTubo} /> : <AlzadoPuerta {...puerta} />;
}

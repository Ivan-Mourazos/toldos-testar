import React, { Suspense, useMemo, useState } from 'react';
import { tipoDePuerta } from '../../../puertas/clientes.ts';
import type { Puerta, ResultadoPuerta } from '../../../puertas/tipos.ts';
import { colorBaseMaterial } from '../../../remolques/geometry/color-lona.ts';
import { LimiteFallo } from '../../remolques/DibujoRemolque';
import { soporteWebGL } from '../../remolques/soporteWebGL';
import { AlzadoPuerta, Cota } from '../AlzadoPuerta';
import { geometriaPantallaPuerta } from '../alzadoPantalla';
import { textoCotaMm } from '../alzadoEnMm';
import { medidaPuerta } from '../medidasPuertas';
import { letraQueCabe, piezasFrente, sobreLona } from './piezasFrente';

const LienzoFrente3D = React.lazy(() => import('./LienzoFrente3D'));

/** La puerta terminada como se verá colgada, con las mismas cotas que el alzado. */
export function PuertaRealista({ puerta: p, resultado, letra }: { puerta: Puerta; resultado: ResultadoPuerta; letra: string }) {
  const [en3D, setEn3D] = useState(soporteWebGL);
  const { piezas, letraCota } = useMemo(() => {
    const g = geometriaPantallaPuerta(p, resultado, letra), piezas = piezasFrente(p, g);
    return { piezas, letraCota: letraQueCabe(piezas.cotas, Math.max(g.letraBase, Math.max(piezas.vista.ancho, piezas.vista.alto) * 0.0145), textoCotaMm) };
  }, [p, resultado, letra]);
  const lona = `${p.material} ${p.color}`, { materialSaco } = p, rejilla = p.tgm?.lona === 'rejilla';
  const colores = useMemo(() => ({ lona: colorBaseMaterial(lona), saco: colorBaseMaterial(materialSaco || 'NEGRO'), rejilla }), [lona, materialSaco, rejilla]);
  if (!en3D) return <AlzadoPuerta puerta={p} resultado={resultado} letra={letra} />;
  const { vista, F, H, cotas } = piezas, nombre = tipoDePuerta(p).nombre;
  return <section className="puerta-alzado puerta-realista panel panel-vidrio" aria-label="Dibujo realista de la puerta">
    <header><h2>Realista</h2><span>{nombre} · {p.of || 'SIN OF'}</span></header>
    <p>Medidas terminadas · mm · vista por el revés</p>
    <div className="puerta-realista__dibujo">
      <LimiteFallo onFallo={() => setEn3D(false)}>
        <Suspense fallback={<div className="puerta-realista__lienzo puerta-realista__lienzo--cargando">Preparando el dibujo…</div>}>
          <LienzoFrente3D piezas={piezas} colores={colores} onFallo={() => setEn3D(false)} />
        </Suspense>
      </LimiteFallo>
      <svg role="img" aria-label={`Puerta ${nombre} de ${medidaPuerta(F)} por ${medidaPuerta(H)} milímetros, dibujo realista`}
        style={{ '--puerta-letra': `${letraCota}px` } as React.CSSProperties} viewBox={`${vista.xMin} ${vista.yMin} ${vista.ancho} ${vista.alto}`}>
        {cotas.map((c, i) => <g key={i} className={sobreLona(piezas, c) ? 'es-sobre-lona' : undefined}><Cota c={c} araujo={false} /></g>)}
      </svg>
    </div>
    <small>Los colores son orientativos. Para fabricar valen el alzado y el corte.</small>
  </section>;
}

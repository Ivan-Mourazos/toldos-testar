import React, { useState } from 'react';
import type { RespuestaVistaBolsas, VistaRollo } from '../../bolsas/flujo/tipos.ts';
import { urlSvgDatos } from '../piscinas/VistaPiscina';
import type { EstadoVista } from '../producto/useVistaServidor';

const metros = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;

/** El rollo tumbado, como en la máquina: hacia la derecha, el largo que se gasta. */
function Rollo({ rollo, letra }: { rollo: VistaRollo; letra: string }) {
  const largo = rollo.largo * 100, ancho = rollo.ancho * 100;
  return (
    <figure className="bolsas-rollo">
      <figcaption><strong>{rollo.titulo}</strong><span>{metros(rollo.largo)} de rollo de {metros(rollo.ancho)}</span></figcaption>
      <svg viewBox={`-1 -1 ${largo + 2} ${ancho + 2}`} role="img" aria-label={`Corte de ${rollo.titulo}: ${metros(rollo.largo)}`}>
        <rect className="bolsas-rollo-lona" width={largo} height={ancho} />
        <path className="bolsas-rollo-marcas" d={rollo.marcas} />
        <path className="bolsas-rollo-corte" d={rollo.corte} />
        {rollo.letras.map((l, i) => <text key={i} className={l.letra === letra ? 'es-elegida' : undefined} x={l.x} y={l.y} fontSize={Math.min(l.alto, Math.max(14, largo / 55))}>{l.letra}</text>)}
      </svg>
    </figure>
  );
}

export function VistaBolsas({ vista, hoja, letra, titulo }: { vista: EstadoVista<RespuestaVistaBolsas>; hoja: string | null; letra: string; titulo: string }) {
  const [ver, setVer] = useState<'hoja' | 'corte'>('hoja');
  const { datos, cargando, error, reintentar } = vista, rollos = datos?.rollos ?? [], nombre = [letra, titulo].filter(Boolean).join(' · ');
  const pestana = (cual: typeof ver, texto: string) => <button type="button" role="tab" aria-selected={ver === cual} className={`pestana${ver === cual ? ' pestana-activa' : ''}`} onClick={() => setVer(cual)}>{texto}</button>;
  return (
    <section className="bolsas-vista panel panel-vidrio" aria-label="Hojas y corte" aria-busy={cargando || undefined}>
      <header>
        <div className="tira-3d" role="tablist" aria-label="Qué ver">{pestana('hoja', `Hoja ${nombre}`.trim())}{pestana('corte', 'Corte del pedido')}</div>
        {/* Buscar el reparto que menos lona gasta tarda unos segundos: que no parezca parado. */}
        <span role="status">{cargando ? 'Calculando el corte…' : ''}</span>
      </header>
      {ver === 'hoja' && rollos.length > 0 && <dl className={`bolsas-metros${cargando ? ' is-cargando' : ''}`}>{rollos.map(r => <div key={r.titulo}><dt>{r.titulo}</dt><dd>{metros(r.largo)}</dd></div>)}</dl>}
      {error && <div className="piscina-vista-error" role="alert"><p>{error}</p><button type="button" className="ghost-button" onClick={reintentar}>Volver a intentar</button></div>}
      <div role="tabpanel" aria-label={ver === 'hoja' ? `Hoja ${nombre}`.trim() : 'Corte del pedido'} className={cargando ? 'is-cargando' : undefined}>
        {ver === 'hoja' && hoja && <div className="piscina-vista-hoja hoja-3d"><img src={urlSvgDatos(hoja)} alt={`Hoja de la bolsa ${nombre}`} /></div>}
        {ver === 'corte' && rollos.map(r => <Rollo key={r.titulo} rollo={r} letra={letra} />)}
        {!error && (ver === 'hoja' ? !hoja : !rollos.length) && <p className="piscina-vista-vacia">{cargando ? 'Preparando el dibujo…' : 'Elige el modelo, la medida y la lona para ver el dibujo.'}</p>}
      </div>
    </section>
  );
}

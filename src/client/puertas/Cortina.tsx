import React, { useEffect, useId, useRef, useState } from 'react';
import { FabricCombobox } from '../components/FabricCombobox';
import { SelectField } from '../components/SelectField';
import { SegmentedField } from '../components/SegmentedField';
import { InputDecimal } from '../remolques/InputDecimal';
import { formatearNumeroEs, leerNumeroEs } from '../remolques/numeroEs';
import { datosBobinaCortina } from './bobinaCortina';
import { calcularPuerta } from '../../puertas/calcular.ts';
import { anchoArial } from '../../domain/corteLona/texto.js';
import { calcularCortina, cambiarBastilla, cambiarLleva, LADOS_CORTINA, medidasCortina, MONTAJES_CORTINA, notasCortina, numeroCortina as n, ollaosCortina, REGLAS_CORTINA, rotuloBorde, ruedasCortina } from '../../puertas/cortina.ts';
import { nuevaCortina } from '../../puertas/nuevaCortina.ts';
import type { BordeCortina, ConfiguracionCortina, FijacionBorde, LadoCortina, MontajeCortina, Puerta, TipoBastilla } from '../../puertas/tipos.ts';

const NOMBRE_LADO: Record<LadoCortina, string> = { arriba: 'Arriba', abajo: 'Abajo', izquierda: 'Izquierda', derecha: 'Derecha' };
const BASTILLAS: Record<TipoBastilla, string> = { normal: 'Normal', doble: 'Doble', corte: 'Al corte', especial: 'Especial' };
const FIJACIONES: Record<FijacionBorde, string> = { ruedas: 'Ruedas', ollaos: 'Ollaos', atornillado: 'Atornillado a pared', union: 'Unión con otra lona',
  bolsaTubo: 'Bolsa de tubo', velcro: 'Velcro', mordazas: 'Cintas con mordaza', tiraOjetes: 'Tira con ojetes' };

/** Número en cm con coma (la ficha de cortinas va en cm, Iván 04/12/2026). */
function Cm({ titulo, valor, cambiar }: { titulo: string; valor: number | null; cambiar: (v: number | null) => void }) {
  return <label className="field puerta-campo"><span>{titulo}</span><InputDecimal name={titulo} value={valor} onValor={v => { if (v === null || Number.isFinite(v)) cambiar(v); }} /></label>;
}

const LETRA_ALZADO = 14;
const PASO_ROTULO = 17;
const medidaEnCm = (valor: number) => `${n(valor)} cm`;

function CotaCortina({ desde, hasta, origen, linea, texto, vertical = false }: {
  desde: number; hasta: number; origen: number; linea: number; texto?: string; vertical?: boolean;
}) {
  const centro = (desde + hasta) / 2;
  const trazo = (a: number, b: number, c: number, d: number, clase: string) => vertical
    ? <line className={clase} x1={b} y1={a} x2={d} y2={c} />
    : <line className={clase} x1={a} y1={b} x2={c} y2={d} />;
  const tx = vertical ? linea - 5 : centro;
  const ty = vertical ? centro : linea - 5;
  return <g>
    {trazo(desde, linea, hasta, linea, 'puerta-cota')}
    {trazo(desde, origen, desde, linea, 'puerta-cota-aux')}
    {trazo(hasta, origen, hasta, linea, 'puerta-cota-aux')}
    {trazo(desde, linea - 3, desde, linea + 3, 'puerta-cota')}
    {trazo(hasta, linea - 3, hasta, linea + 3, 'puerta-cota')}
    {texto && <text className="puerta-cota-texto" x={tx} y={ty} textAnchor="middle"
      transform={vertical ? `rotate(-90 ${tx} ${ty})` : undefined}>{texto}</text>}
  </g>;
}

function partirRotulo(rotulo: string, ancho: number) {
  const lineas: string[] = [];
  let linea = '';
  for (const palabra of rotulo.split(/\s+/)) {
    const junta = linea ? `${linea} ${palabra}` : palabra;
    if (linea && anchoArial(junta, LETRA_ALZADO * 0.716) > ancho) {
      lineas.push(linea);
      linea = palabra;
    } else linea = junta;
  }
  return [...lineas, linea];
}

function RotuloCortina({ lineas, x, y, giro }: { lineas: string[]; x: number; y: number; giro?: number }) {
  return <text className="puerta-texto-cabecera" x={x} y={y} textAnchor="middle"
    transform={giro ? `rotate(${giro} ${x} ${y})` : undefined}>
    {lineas.map((linea, i) => <tspan key={i} x={x} dy={i ? PASO_ROTULO : 0}>{linea}</tspan>)}
  </text>;
}

function DibujoCortina({ p, m }: { p: Puerta; m: ReturnType<typeof medidasCortina> }) {
  const lienzo = useRef<HTMLDivElement>(null);
  const descripcion = useId();
  const [tamano, setTamano] = useState({ ancho: 560, alto: 420 });
  useEffect(() => {
    if (!lienzo.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entrada]) => {
      const { width, height } = entrada.contentRect;
      if (width > 0 && height > 0) setTamano({ ancho: width, alto: height });
    });
    observer.observe(lienzo.current);
    return () => observer.disconnect();
  }, []);

  const c = p.cortina!, b = c.bordes;
  const rotulos = Object.fromEntries(LADOS_CORTINA.map(lado => [lado, rotuloBorde(p, lado)])) as Record<LadoCortina, string>;
  const arriba = partirRotulo(rotulos.arriba, tamano.ancho - 32);
  const abajo = partirRotulo(rotulos.abajo, tamano.ancho - 32);
  const izquierda = partirRotulo(rotulos.izquierda, Math.max(170, tamano.alto - 145));
  const derecha = partirRotulo(rotulos.derecha, Math.max(170, tamano.alto - 145));
  const ruedas = ruedasCortina(p).filter(x => x >= 0 && x <= m.ancho);
  const ollaos = ollaosCortina(p);
  const solapes = (['izquierda', 'derecha'] as const).filter(lado =>
    c.medidaDe === 'hueco' && b[lado].lleva.includes('union') && c.solape > 0 && c.solape <= m.ancho);
  const empate = calcularCortina(p).uniones.find(u => u.altura >= 0 && u.altura <= m.altoCorte);
  const altoCabecera = 38 + (ruedas.length ? 28 : 0) + (arriba.length - 1) * PASO_ROTULO;
  const altoPie = 65 + (solapes.length ? 24 : 0) + (abajo.length - 1) * PASO_ROTULO;
  const margenIzq = 77 + izquierda.length * PASO_ROTULO;
  const margenDer = 43 + derecha.length * PASO_ROTULO;
  const espacioX = Math.max(40, tamano.ancho - margenIzq - margenDer);
  const espacioY = Math.max(40, tamano.alto - altoCabecera - altoPie);
  const escala = Math.min(espacioX / m.anchoCorte, espacioY / m.altoCorte);
  const anchoCorte = m.anchoCorte * escala, altoCorte = m.altoCorte * escala;
  const xc = margenIzq + (espacioX - anchoCorte) / 2, yc = altoCabecera + (espacioY - altoCorte) / 2;
  const x0 = xc + b.izquierda.medida * escala, y0 = yc + b.arriba.medida * escala;
  const ancho = m.ancho * escala, alto = m.caida * escala;
  const x1 = x0 + ancho, y1 = y0 + alto, pieCorte = yc + altoCorte;
  const cx = tamano.ancho / 2, cy = yc + altoCorte / 2;
  const puntosRuedas = [...new Set([0, ...ruedas, m.ancho])];
  const tramos = puntosRuedas.slice(1).map((hasta, i) => {
    const desde = puntosRuedas[i];
    return { desde, hasta, texto: n(hasta - desde), centro: (desde + hasta) * escala / 2 };
  });
  const cabenCotasRuedas = tramos.every((tramo, i) => i === 0 || tramo.centro - tramos[i - 1].centro
    > anchoArial(tramo.texto + tramos[i - 1].texto, LETRA_ALZADO * 0.85 * 0.716) / 2 + 5);
  const notas = notasCortina(p).map(nota => nota.replace(/^- /, ''));

  return <>
    <div ref={lienzo} className="cortina-lienzo">
      <svg viewBox={`0 0 ${tamano.ancho} ${tamano.alto}`} role="img"
        aria-label="Lona terminada y cortada vistas por el derecho" aria-describedby={descripcion}>
        <desc id={descripcion}>{`Terminada: ${n(m.ancho)} × ${medidaEnCm(m.caida)}. Cortada: ${n(m.anchoCorte)} × ${medidaEnCm(m.altoCorte)}.`}
          {LADOS_CORTINA.map(lado => ` ${NOMBRE_LADO[lado]}: ${rotulos[lado]}.`)}
          {solapes.length > 0 && ` Solape de ${medidaEnCm(c.solape)} en ${solapes.join(' y ')}.`}
          {empate && ` Empate de ${medidaEnCm(empate.solape)}.`}
        </desc>
        <rect className="cortina-cortada" x={xc} y={yc} width={anchoCorte} height={altoCorte} />
        <rect className="puerta-pano" x={x0} y={y0} width={ancho} height={alto} />

        {solapes.map(lado => {
          const izq = lado === 'izquierda', borde = izq ? x0 : x1;
          const interior = borde + (izq ? 1 : -1) * c.solape * escala;
          return <g key={lado}>
            <line className="puerta-linea-guia" x1={interior} x2={interior} y1={y0} y2={y1} />
            <CotaCortina desde={Math.min(borde, interior)} hasta={Math.max(borde, interior)} origen={y1} linea={pieCorte + 19} />
            <text className="puerta-cota-texto" x={izq ? interior + 5 : interior - 5} y={pieCorte + 16}
              textAnchor={izq ? 'start' : 'end'}>{`SOLAPE ${n(c.solape)} CM`}</text>
          </g>;
        })}
        {empate && <g className="cortina-empate">
          <line x1={xc} x2={xc + anchoCorte} y1={pieCorte - empate.altura * escala} y2={pieCorte - empate.altura * escala} />
          <text className="puerta-texto-cabecera" x={x0 + ancho / 2} y={pieCorte - empate.altura * escala + 18}
            textAnchor="middle">{`EMPATE ${n(empate.solape)} CM`}</text>
        </g>}

        {ruedas.map((x, i) => <circle key={i} className="cortina-rueda" cx={x0 + x * escala} cy={y0 - 4} r={4} />)}
        {ruedas.length > 0 && tramos.map(({ desde, hasta, texto }) =>
          <CotaCortina key={desde} desde={x0 + desde * escala} hasta={x0 + hasta * escala}
            origen={y0 - 8} linea={yc - 18} texto={cabenCotasRuedas ? texto : undefined} />)}
        {ollaos.map((o, i) => <circle key={i} className="cortina-ollao" cx={x0 + o.x * escala} cy={y1 - o.y * escala} r={2.75} />)}
        {LADOS_CORTINA.map(lado => {
          const [a, b] = ollaos.filter(o => o.lado === lado);
          if (!a || !b) return null;
          const vertical = lado === 'izquierda' || lado === 'derecha';
          const separacion = vertical ? b.y - a.y : b.x - a.x;
          return vertical
            ? <CotaCortina key={lado} vertical desde={y1 - b.y * escala} hasta={y1 - a.y * escala}
              origen={x0 + a.x * escala} linea={lado === 'izquierda' ? xc - 15 : xc + anchoCorte + 25} texto={medidaEnCm(separacion)} />
            : <CotaCortina key={lado} desde={x0 + a.x * escala} hasta={x0 + b.x * escala}
              origen={y1 - a.y * escala} linea={lado === 'arriba' ? y0 + 27 : y1 - 12} texto={medidaEnCm(separacion)} />;
        })}

        <CotaCortina vertical desde={y0} hasta={y1} origen={x0} linea={xc - 40} texto={medidaEnCm(m.caida)} />
        {m.altoCorte !== m.caida && <CotaCortina vertical desde={yc} hasta={pieCorte} origen={xc} linea={xc - 59} texto={medidaEnCm(m.altoCorte)} />}
        <CotaCortina desde={x0} hasta={x1} origen={y1} linea={pieCorte + (solapes.length ? 39 : 19)} texto={medidaEnCm(m.ancho)} />
        {m.anchoCorte !== m.ancho && <CotaCortina desde={xc} hasta={xc + anchoCorte} origen={pieCorte}
          linea={pieCorte + (solapes.length ? 57 : 37)} texto={medidaEnCm(m.anchoCorte)} />}

        <RotuloCortina lineas={arriba} x={cx} y={yc - (ruedas.length ? 38 : 14) - (arriba.length - 1) * PASO_ROTULO} />
        <RotuloCortina lineas={abajo} x={cx} y={pieCorte + (solapes.length ? 77 : 53)} />
        <RotuloCortina lineas={izquierda} x={xc - 82 - (izquierda.length - 1) * PASO_ROTULO} y={cy} giro={-90} />
        <RotuloCortina lineas={derecha} x={xc + anchoCorte + 44 + (derecha.length - 1) * PASO_ROTULO} y={cy} giro={90} />
      </svg>
    </div>
    <div className="cortina-pie-alzado">
      <p className="cortina-leyenda">
        <span><i className="puerta-pano" aria-hidden="true" /> Terminada</span>
        <span><i className="cortina-cortada" aria-hidden="true" /> Cortada</span><span>Medidas en cm</span>
      </p>
      {ruedas.length > 0 && !cabenCotasRuedas && <p>Tramos entre ruedas y extremos, de izquierda a derecha: {tramos.map(t => t.texto).join(' · ')} cm</p>}
      {notas.length > 0 && <ul>{notas.map((nota, i) => <li key={i}>{nota}</li>)}</ul>}
    </div>
  </>;
}

export function VistaCortina({ puerta: p }: { puerta: Puerta }) {
  const m = p.cortina && medidasCortina(p);
  const valida = m && p.frente > 0 && [m.ancho, m.caida, m.anchoCorte, m.altoCorte].every(v => Number.isFinite(v) && v > 0);
  return <section className="puerta-alzado cortina-alzado panel panel-vidrio" aria-label="Alzado de la cortina">
    <header><h2>Alzado de la lona</h2><span>Vista por el derecho</span></header>
    {valida ? <DibujoCortina p={p} m={m} /> : <p>Completa el ancho y la caída para ver la lona.</p>}
  </section>;
}

function PosicionesRuedas({ valores, ancho, cambiar }: { valores: number[]; ancho: number; cambiar: (valores: number[] | null) => void }) {
  const id = useId();
  const inicial = valores.map(formatearNumeroEs).join('; ');
  const [texto, setTexto] = useState(inicial);
  const [error, setError] = useState(false);
  return <div className="field puerta-campo puerta-campo-ancho">
    <label htmlFor={`${id}-posiciones`}>Posiciones desde la izquierda (cm)</label>
    <input id={`${id}-posiciones`} name="posicionesRuedas" value={texto} aria-describedby={id} aria-invalid={error || undefined}
      onChange={e => { setTexto(e.target.value); setError(false); }}
      onBlur={() => {
        if (texto === inicial) return;
        const posiciones = texto.trim() ? texto.split(';').map((parte) => leerNumeroEs(parte)) : [];
        if (!posiciones.every((v): v is number => v !== null && Number.isFinite(v) && v >= 0 && v <= ancho)
          || new Set(posiciones).size !== posiciones.length) {
          setError(true);
          return;
        }
        cambiar(posiciones.length ? posiciones : null);
      }} />
    <small id={id} className={error ? 'field-hint-warn' : undefined}>
      {error ? 'Escribe posiciones distintas dentro del ancho de la lona.' : 'Separa con punto y coma. Vacío para repartir automáticamente.'}
    </small>
  </div>;
}

export function ConfigurarCortina({ p, cambiar, corte, derecha, vistas }: {
  p: Puerta; cambiar: (p: Puerta) => void; corte?: React.ReactNode; derecha: 'alzado' | 'corte'; vistas?: React.ReactNode;
}) {
  const id = useId();
  const [bordeAbierto, abrirBorde] = useState<LadoCortina | null>(null);
  const c = p.cortina ?? nuevaCortina(p.modelo === 'CORTINARIEL').cortina!;
  const lona = p.cortina ? p : { ...p, cortina: c };
  const r = calcularPuerta(lona), m = medidasCortina(lona);
  const set = <K extends keyof Puerta>(k: K, v: Puerta[K]) => cambiar({ ...lona, [k]: v, confirmada: false });
  const setC = (cambios: Partial<ConfiguracionCortina>) => cambiar({ ...lona, cortina: { ...c, ...cambios }, confirmada: false });
  const setBorde = (lado: LadoCortina, b: BordeCortina) => setC({ bordes: { ...c.bordes, [lado]: b } });
  const ruedas = ruedasCortina(lona);
  const notaRuedas = ruedas.length ? notasCortina(lona)[0] : '';
  function elegirBobina(valor: string) {
    const bobina = datosBobinaCortina(valor);
    cambiar({ ...lona, confirmada: false, cortina: { ...c, bobina: valor || undefined },
      ...bobina });
  }
  return (
    <div className="puerta-config-alzado cortina-config">
      <section className="puerta-config panel panel-vidrio" aria-label="Configurador de cortina">
        <header><h2>{c.conRiel ? 'Cortina con riel' : 'Cortina sin riel'}</h2><span>medidas en cm</span></header>
        <fieldset>
          <legend>Lona y medidas</legend>
          <div className="puerta-campos form-rejilla">
            <div className="field puerta-campo"><label htmlFor={`${id}-of`}>OF</label>
              <input id={`${id}-of`} name="of" value={p.of} placeholder="SIN OF" spellCheck={false} onChange={e => set('of', e.target.value)} /></div>
            <Cm titulo="Lonas iguales" valor={p.cantidad || null} cambiar={v => set('cantidad', v ?? 0)} />
            <Cm titulo="Ancho del rollo (cm)" valor={p.rollo || null} cambiar={v => set('rollo', v ?? 0)} />
            <SelectField label="Medida de" value={c.medidaDe} options={['lona', 'hueco']} optionLabel={v => v === 'lona' ? 'La lona' : 'El hueco'}
              onChange={v => setC({ medidaDe: v as 'lona' | 'hueco' })} />
            <Cm titulo="Ancho (cm)" valor={p.frente || null} cambiar={v => set('frente', v ?? 0)} />
            <Cm titulo="Caída (cm)" valor={p.alto || null} cambiar={v => set('alto', v ?? 0)} />
            {c.medidaDe === 'hueco' && <Cm titulo="Lonas que cierran el hueco" valor={c.lonasEnHueco} cambiar={v => setC({ lonasEnHueco: Math.max(1, Math.round(v ?? 1)) })} />}
            <SelectField label="Montaje del riel" value={c.montaje} options={Object.keys(MONTAJES_CORTINA)} optionLabel={v => MONTAJES_CORTINA[v as MontajeCortina]}
              onChange={v => setC({ montaje: v as MontajeCortina, descuento: REGLAS_CORTINA.descuentos[v as MontajeCortina] })} />
            <Cm titulo="Descuento de caída (cm)" valor={c.descuento} cambiar={v => setC({ descuento: v ?? 0 })} />
            {c.medidaDe === 'hueco' && <Cm titulo="Solape en la unión (cm)" valor={c.solape} cambiar={v => setC({ solape: v ?? 0 })} />}
          </div>
          <p className="cortina-medidas">{p.frente > 0 && m.caida > 0 ? `Lona terminada ${n(m.ancho)} × ${n(m.caida)} · cortada ${n(m.anchoCorte)} × ${n(m.altoCorte)} cm` : 'Completa el ancho y la caída.'}</p>
        </fieldset>
        <fieldset>
          <legend>Bordes (vista por el derecho)</legend>
          <table className="cortina-bordes">
            <thead><tr><th scope="col">Borde</th><th scope="col">Bastilla</th><th scope="col">cm</th><th scope="col">Lleva</th></tr></thead>
            <tbody>{LADOS_CORTINA.map(lado => {
              const b = c.bordes[lado];
              const desplegado = bordeAbierto === lado;
              const fijacionesId = `${id}-fijaciones-${lado}`;
              const resumen = b.lleva.map(f => FIJACIONES[f]).join(', ') || 'Elegir fijaciones';
              return <React.Fragment key={lado}><tr>
              <th scope="row">{NOMBRE_LADO[lado]}</th>
              <td><select name={`bastilla-${lado}`} aria-label={`Bastilla ${NOMBRE_LADO[lado]}`} value={b.bastilla} onChange={e => setBorde(lado, cambiarBastilla(b, e.target.value as TipoBastilla, c.conRiel))}>
                {Object.entries(BASTILLAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
              <td><InputDecimal name={`medida-${lado}`} aria-label={`Medida de la bastilla ${NOMBRE_LADO[lado]} (cm)`} value={b.medida} onValor={v => setBorde(lado, { ...b, medida: v ?? 0 })} /></td>
              <td><button type="button" className="ghost-button cortina-fijaciones-boton"
                aria-expanded={desplegado} aria-controls={fijacionesId}
                aria-label={`Fijaciones · ${NOMBRE_LADO[lado]} · ${resumen}`} title={resumen}
                onClick={() => abrirBorde(desplegado ? null : lado)}>{resumen}</button></td>
              </tr>
              <tr hidden={!desplegado} className="cortina-fijaciones-fila"><td colSpan={4}>
                <div id={fijacionesId} className="cortina-fijaciones" role="group" aria-label={`Fijaciones de ${NOMBRE_LADO[lado].toLowerCase()}`}>
                {(Object.keys(FIJACIONES) as FijacionBorde[]).filter(f => f !== 'ruedas' || lado === 'arriba').map(f =>
                <label key={f} className="puerta-casilla"><input type="checkbox" name={`${lado}-${f}`} checked={b.lleva.includes(f)}
                  onChange={e => setBorde(lado, cambiarLleva(b, f, e.target.checked, c.conRiel))} />{FIJACIONES[f]}</label>)}
                </div>
              </td></tr></React.Fragment>;
            })}</tbody>
          </table>
        </fieldset>
        {c.bordes.arriba.lleva.includes('ruedas') && <fieldset>
          <legend>Ruedas</legend>
          <div className="puerta-campos form-rejilla">
            <div className="field puerta-campo"><label htmlFor={`${id}-marca`}>Marca</label>
              <input id={`${id}-marca`} value={c.ruedas.marca} onChange={e => setC({ ruedas: { ...c.ruedas, marca: e.target.value.toUpperCase() } })} /></div>
            <Cm titulo="Cuántas" valor={c.ruedas.cantidad} cambiar={v => {
              const cantidad = Math.round(v ?? 0);
              if (cantidad <= 1000) setC({ ruedas: { ...c.ruedas, cantidad, posiciones: null } });
            }} />
            <SegmentedField label="Ruedas dobles" value={c.ruedas.doble ? 'Sí' : 'No'} options={['No', 'Sí']}
              onChange={v => setC({ ruedas: { ...c.ruedas, doble: v === 'Sí' } })} />
            <PosicionesRuedas key={ruedas.join('|')} valores={ruedas} ancho={m.ancho}
              cambiar={posiciones => setC({ ruedas: { ...c.ruedas, cantidad: posiciones?.length ?? c.ruedas.cantidad, posiciones } })} />
          </div>
          {notaRuedas.includes('DEL LADO ATORNILLADO') &&
            <p className="puerta-ayuda">{notaRuedas.replace(/^.* A (.*) CM DEL LADO ATORNILLADO$/, '$1 cm desde el lado atornillado.')}</p>}
        </fieldset>}
        {LADOS_CORTINA.filter(l => c.bordes[l].lleva.includes('ollaos') && c.bordes[l].ollaos).map(lado => { const b = c.bordes[lado], o = b.ollaos!; return <fieldset key={lado}>
          <legend>Ollaos · {NOMBRE_LADO[lado].toLowerCase()}</legend>
          <div className="puerta-campos form-rejilla">
            <div className="field puerta-campo"><label htmlFor={`${id}-${lado}-modelo`}>Modelo</label>
              <input id={`${id}-${lado}-modelo`} value={o.modelo} onChange={e => setBorde(lado, { ...b, ollaos: { ...o, modelo: e.target.value.toUpperCase() } })} /></div>
            <Cm titulo="Del borde (cm)" valor={o.distancia} cambiar={v => setBorde(lado, { ...b, ollaos: { ...o, distancia: v ?? 0 } })} />
            <Cm titulo="Paso máximo (cm)" valor={o.paso} cambiar={v => setBorde(lado, { ...b, ollaos: { ...o, paso: v === null ? REGLAS_CORTINA.ollao.paso : Math.round(v * 100) / 100 } })} />
            <Cm titulo="Desde (cm)" valor={o.desde} cambiar={v => setBorde(lado, { ...b, ollaos: { ...o, desde: v ?? 0 } })} />
            <Cm titulo="Hasta (cm, vacío = todo)" valor={o.hasta} cambiar={v => setBorde(lado, { ...b, ollaos: { ...o, hasta: v } })} />
          </div>
        </fieldset>; })}
        {LADOS_CORTINA.filter(l => c.bordes[l].lleva.includes('mordazas')).map(lado => { const b = c.bordes[lado], md = b.mordazas ?? { cantidad: null, largoCinta: REGLAS_CORTINA.largoCinta }; return <fieldset key={`m-${lado}`}>
          <legend>Cintas con mordaza · {NOMBRE_LADO[lado].toLowerCase()}</legend>
          <div className="puerta-campos form-rejilla">
            <Cm titulo="Cuántas (vacío = una por ollao)" valor={md.cantidad} cambiar={v => setBorde(lado, { ...b, mordazas: { ...md, cantidad: v } })} />
            <Cm titulo="Largo de la cinta (cm)" valor={md.largoCinta} cambiar={v => setBorde(lado, { ...b, mordazas: { ...md, largoCinta: v ?? REGLAS_CORTINA.largoCinta } })} />
          </div>
        </fieldset>; })}
        <fieldset>
          <legend>Material y notas</legend>
          <FabricCombobox label="Buscar bobina" value={c.bobina ?? ''} onChange={elegirBobina} onlyPvc soloReferencia enfocarAlMontar={false} />
          <div className="puerta-campos form-rejilla">
            <div className="field puerta-campo"><label htmlFor={`${id}-material`}>Material</label>
              <input id={`${id}-material`} name="material" value={p.material}
                onChange={e => cambiar({ ...lona, material: e.target.value, cortina: { ...c, bobina: undefined }, confirmada: false })} /></div>
            <div className="field puerta-campo"><label htmlFor={`${id}-color`}>Color</label>
              <input id={`${id}-color`} name="color" value={p.color}
                onChange={e => cambiar({ ...lona, color: e.target.value, cortina: { ...c, bobina: undefined }, confirmada: false })} /></div>
            <Cm titulo="Empate (cm)" valor={c.empate} cambiar={v => setC({ empate: v ?? 0 })} />
          </div>
          <div className="field puerta-campo puerta-campo-ancho">
            <label htmlFor={`${id}-notas`}>Notas del plano</label>
            <textarea id={`${id}-notas`} name="notaPlano" rows={3} value={p.notaPlano ?? ''} onChange={e => set('notaPlano', e.target.value)} />
          </div>
          {p.observaciones && <details className="cortina-texto-rps"><summary>Texto de RPS</summary><p>{p.observaciones}</p></details>}
        </fieldset>
        <div className="puerta-cierre">
          <label className="puerta-casilla"><input type="checkbox" name="confirmada" checked={p.confirmada} onChange={e => cambiar({ ...lona, confirmada: e.target.checked })} />
            Confirmado con el pedido: medidas, bordes, ruedas y ollaos</label>
        </div>
      </section>
      <div className="puerta-derecha">
        <div className="puerta-dibujo">{vistas}{derecha === 'corte' && corte ? corte : <VistaCortina puerta={p} />}</div>
        <section className="puerta-avisos panel panel-vidrio" aria-label="Comprobaciones de la cortina">
          <h2>Qué falta o revisar</h2>
          {r.avisos.length ? <ul>{r.avisos.map(a => <li key={a.codigo} className={a.nivel === 'error' ? 'es-error' : ''}>{a.texto}</li>)}</ul> : <p>Medidas y confección confirmadas.</p>}
        </section>
      </div>
    </div>
  );
}

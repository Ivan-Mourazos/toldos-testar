import React, { useId, useState } from 'react';
import { FabricCombobox } from '../components/FabricCombobox';
import { SelectField } from '../components/SelectField';
import { InputDecimal } from '../remolques/InputDecimal';
import { formatearNumeroEs, leerNumeroEs } from '../remolques/numeroEs';
import { datosBobinaCortina } from './bobinaCortina';
import { calcularPuerta } from '../../puertas/calcular.ts';
import { cambiarBastilla, cambiarLleva, LADOS_CORTINA, medidasCortina, MONTAJES_CORTINA, notasCortina, numeroCortina as n, ollaosCortina, REGLAS_CORTINA, ruedasCortina } from '../../puertas/cortina.ts';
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

export function VistaCortina({ puerta: p }: { puerta: Puerta }) {
  const m = p.cortina && medidasCortina(p);
  const valida = m && p.frente > 0 && m.caida > 0;
  const k = valida ? Math.min(420 / m.ancho, 370 / m.caida) : 1;
  const ancho = valida ? m.ancho * k : 0, alto = valida ? m.caida * k : 0;
  const x0 = 75, y0 = 36;
  return <section className="puerta-alzado panel panel-vidrio" aria-label="Alzado de la cortina">
    <header><h2>Lona terminada</h2><span>Vista por el derecho</span></header>
    {valida ? <svg viewBox={`0 0 ${ancho + x0 + 26} ${alto + y0 + 40}`} role="img" aria-label="Lona terminada vista por el derecho">
      <rect className="puerta-pano" x={x0} y={y0} width={ancho} height={alto} />
      {ruedasCortina(p).map((x, i) => <rect key={i} className="cortina-rueda" x={x0 + x * k - 3} y={y0 - 6} width={6} height={6} />)}
      {ollaosCortina(p).map((o, i) => <circle key={i} className="cortina-ollao" cx={x0 + o.x * k} cy={y0 + alto - o.y * k} r={2.5} />)}
      <text className="puerta-cota-texto" x={x0 + ancho / 2} y={y0 + alto + 24} textAnchor="middle">{n(m.ancho)} cm</text>
      <text className="puerta-cota-texto" x={x0 - 10} y={y0 + alto / 2} textAnchor="end">{n(m.caida)} cm</text>
    </svg> : <p>Completa el ancho y la caída para ver la lona.</p>}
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
        const posiciones = texto.trim() ? texto.split(';').map(leerNumeroEs) : [];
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
          <div className="puerta-campos">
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
            <tbody>{LADOS_CORTINA.map(lado => { const b = c.bordes[lado]; return <tr key={lado}>
              <th scope="row">{NOMBRE_LADO[lado]}</th>
              <td><select name={`bastilla-${lado}`} aria-label={`Bastilla ${NOMBRE_LADO[lado]}`} value={b.bastilla} onChange={e => setBorde(lado, cambiarBastilla(b, e.target.value as TipoBastilla, c.conRiel))}>
                {Object.entries(BASTILLAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
              <td><InputDecimal name={`medida-${lado}`} aria-label={`Medida de la bastilla ${NOMBRE_LADO[lado]} (cm)`} value={b.medida} onValor={v => setBorde(lado, { ...b, medida: v ?? 0 })} /></td>
              <td><details><summary>{b.lleva.map(f => FIJACIONES[f]).join(', ') || 'Elegir fijaciones'}</summary>
                {(Object.keys(FIJACIONES) as FijacionBorde[]).filter(f => f !== 'ruedas' || lado === 'arriba').map(f =>
                <label key={f} className="puerta-casilla"><input type="checkbox" name={`${lado}-${f}`} checked={b.lleva.includes(f)}
                  onChange={e => setBorde(lado, cambiarLleva(b, f, e.target.checked, c.conRiel))} />{FIJACIONES[f]}</label>)}</details></td>
            </tr>; })}</tbody>
          </table>
        </fieldset>
        {c.bordes.arriba.lleva.includes('ruedas') && <fieldset>
          <legend>Ruedas</legend>
          <div className="puerta-campos">
            <div className="field puerta-campo"><label htmlFor={`${id}-marca`}>Marca</label>
              <input id={`${id}-marca`} value={c.ruedas.marca} onChange={e => setC({ ruedas: { ...c.ruedas, marca: e.target.value.toUpperCase() } })} /></div>
            <Cm titulo="Cuántas" valor={c.ruedas.cantidad} cambiar={v => {
              const cantidad = Math.round(v ?? 0);
              if (cantidad <= 1000) setC({ ruedas: { ...c.ruedas, cantidad, posiciones: null } });
            }} />
            <label className="puerta-casilla"><input type="checkbox" checked={c.ruedas.doble} onChange={e => setC({ ruedas: { ...c.ruedas, doble: e.target.checked } })} />Ruedas dobles</label>
            <PosicionesRuedas key={ruedas.join('|')} valores={ruedas} ancho={m.ancho}
              cambiar={posiciones => setC({ ruedas: { ...c.ruedas, cantidad: posiciones?.length ?? c.ruedas.cantidad, posiciones } })} />
          </div>
          {notaRuedas.includes('DEL LADO ATORNILLADO') &&
            <p className="puerta-ayuda">{notaRuedas.replace(/^.* A (.*) CM DEL LADO ATORNILLADO$/, '$1 cm desde el lado atornillado.')}</p>}
        </fieldset>}
        {LADOS_CORTINA.filter(l => c.bordes[l].lleva.includes('ollaos') && c.bordes[l].ollaos).map(lado => { const b = c.bordes[lado], o = b.ollaos!; return <fieldset key={lado}>
          <legend>Ollaos · {NOMBRE_LADO[lado].toLowerCase()}</legend>
          <div className="puerta-campos">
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
          <div className="puerta-campos">
            <Cm titulo="Cuántas (vacío = una por ollao)" valor={md.cantidad} cambiar={v => setBorde(lado, { ...b, mordazas: { ...md, cantidad: v } })} />
            <Cm titulo="Largo de la cinta (cm)" valor={md.largoCinta} cambiar={v => setBorde(lado, { ...b, mordazas: { ...md, largoCinta: v ?? REGLAS_CORTINA.largoCinta } })} />
          </div>
        </fieldset>; })}
        <fieldset>
          <legend>Material y notas</legend>
          <FabricCombobox label="Buscar bobina" value={c.bobina ?? ''} onChange={elegirBobina} onlyPvc soloReferencia enfocarAlMontar={false} />
          <div className="puerta-campos">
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
        <div className="puerta-confirmaciones">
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

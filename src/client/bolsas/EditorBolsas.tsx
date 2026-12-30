import { Plus, X } from 'lucide-react';
import React, { useContext, useState } from 'react';
import { medidasDe, MODELOS } from '../../bolsas/catalogo.ts';
import type { FichaBolsa, LonaBolsa, PedidoBolsas } from '../../bolsas/ficha.ts';
import type { CabeceraBolsasPedido, RespuestaVistaBolsas } from '../../bolsas/flujo/tipos.ts';
import { codigoArticulo, leerReferencia, nombreReferencia, textoMedida } from '../../bolsas/referencia.ts';
import { nuevaBolsa } from '../../bolsas/revisar.ts';
import type { Patron, Referencia } from '../../bolsas/tipos.ts';
import { awningLetter } from '../../domain/awningCompleteness.js';
import { SegmentedField } from '../components/SegmentedField';
import { SelectField } from '../components/SelectField';
import { uid } from '../constants';
import { EstadoModelosContexto } from '../estadoModelos/useEstadoModelos';
import { useVistaServidor } from '../producto/useVistaServidor';
import { InputDecimal } from '../remolques/InputDecimal';
import type { DeRps } from './BolsasView';
import { VistaBolsas } from './VistaBolsas';

type Elementos = PedidoBolsas['elementos'];
const PATRONES: Record<string, Patron> = { Normal: 'normal', Reforzado: 'reforzado' };

/** Al cambiar de modelo se queda la medida si el otro también la tiene; si no, hay que elegirla. */
function cambiarModelo(ficha: FichaBolsa, modelo: Referencia['modelo']): string {
  const actual = leerReferencia(ficha.articulo), igual = actual && medidasDe(modelo).find(r => textoMedida(r) === textoMedida(actual));
  return igual ? codigoArticulo(igual) : modelo;
}

function FilaBolsa({ letra, ficha, lonas, elegida, unica, empezado, onElegir, onChange, onQuitar }: {
  letra: string; ficha: FichaBolsa; lonas: LonaBolsa[]; elegida: boolean; unica: boolean; empezado: boolean;
  onElegir: () => void; onChange: (ficha: FichaBolsa) => void; onQuitar: () => void;
}) {
  const referencia = leerReferencia(ficha.articulo);
  // Con el modelo elegido y sin medida, el artículo es solo el modelo.
  const modelo = referencia?.modelo ?? MODELOS.find(m => m === ficha.articulo) ?? '';
  const medidas = modelo ? medidasDe(modelo).map(codigoArticulo) : [];
  // Una medida de RPS que no está en la lista también se ve.
  if (referencia && !medidas.includes(codigoArticulo(referencia))) medidas.unshift(codigoArticulo(referencia));
  const catalogo = ficha.lona.codigo && !lonas.some(l => l.codigo === ficha.lona.codigo) ? [ficha.lona, ...lonas] : lonas;
  return (
    <tr aria-selected={elegida} onClick={onElegir} onFocus={onElegir}>
      <th scope="row"><button type="button" className="bolsas-letra" aria-label={`Ver la hoja de la bolsa ${letra}`} aria-pressed={elegida}>{letra}</button></th>
      <td><SelectField label={`Modelo de la bolsa ${letra}`} value={modelo} options={MODELOS} placeholder="Elegir" optionLabel={o => o} missing={empezado && !modelo}
        onChange={m => onChange({ ...ficha, articulo: cambiarModelo(ficha, m as Referencia['modelo']) })} /></td>
      <td><SelectField label={`Medida de la bolsa ${letra}`} value={referencia ? codigoArticulo(referencia) : ''} options={medidas} placeholder="Elegir"
        optionLabel={o => o ? textoMedida(leerReferencia(o)!) : ''} missing={Boolean(modelo) && !referencia} onChange={articulo => onChange({ ...ficha, articulo })} /></td>
      <td className="field"><InputDecimal aria-label={`Cantidad de la bolsa ${letra}`} value={ficha.cantidad || null} aria-invalid={!Number.isInteger(ficha.cantidad) || ficha.cantidad < 1 || undefined}
        onValor={cantidad => onChange({ ...ficha, cantidad: cantidad ?? 0 })} /></td>
      <td className="field"><input aria-label={`OF de la bolsa ${letra}`} value={ficha.of} autoComplete="off" onChange={e => onChange({ ...ficha, of: e.target.value })} /></td>
      <td><SelectField label={`Lona de la bolsa ${letra}`} value={ficha.lona.codigo} options={catalogo.map(l => l.codigo)} placeholder="Elegir" missing={!ficha.lona.codigo}
        optionLabel={o => catalogo.find(l => l.codigo === o)?.nombre ?? o} onChange={codigo => onChange({ ...ficha, lona: { ...catalogo.find(l => l.codigo === codigo)! } })} /></td>
      <td><button type="button" className="icon-button" disabled={unica} aria-label={`Quitar la bolsa ${letra}`} title="Quitar" onClick={e => { e.stopPropagation(); onQuitar(); }}><X aria-hidden="true" /></button></td>
    </tr>
  );
}

function PatronPedido({ elementos, deRps, onChange }: { elementos: Elementos; deRps: DeRps; onChange: (patron: Patron) => void }) {
  const patron = elementos[0].input.patron, propuesto = deRps?.patron;
  const rectangulares = elementos.filter(e => e.input.articulo.startsWith('BR')).length;
  return (
    <div className="bolsas-patron">
      <SegmentedField label="Patrón del pedido" value={patron === 'normal' ? 'Normal' : 'Reforzado'} options={Object.keys(PATRONES)} onChange={v => onChange(PATRONES[v])} />
      <p>
        {propuesto && (propuesto.patron === patron ? `${propuesto.motivo}.` : `Cambiado a mano. Por el pedido sería ${propuesto.patron}: ${propuesto.motivo[0].toLowerCase()}${propuesto.motivo.slice(1)}.`)}
        {!propuesto && 'Reforzado, solo para EROM y Acciona.'}
        {rectangulares > 0 && (rectangulares === elementos.length ? ' Las BR2 y BR4 son iguales con los dos.' : ' En las BR2 y BR4 no cambia nada.')}
      </p>
    </div>
  );
}

export function EditorBolsas({ pedido, cabecera, tecnico, lonas, deRps, empezado, onChange }: {
  pedido: PedidoBolsas; cabecera: CabeceraBolsasPedido; tecnico: string; lonas: LonaBolsa[]; deRps: DeRps;
  /** Con la pantalla en blanco no se riñe por lo que falta. */
  empezado: boolean;
  onChange: (elementos: Elementos) => void;
}) {
  const { elementos } = pedido, [elegidaId, setElegidaId] = useState(elementos[0].id);
  const elegida = Math.max(0, elementos.findIndex(e => e.id === elegidaId)), activa = elementos[elegida];
  const vista = useVistaServidor<RespuestaVistaBolsas>('/api/bolsas/vista',
    { pedido: { schemaVersion: 1, kind: 'bolsas', orderCode: pedido.orderCode, elementos }, cabecera: { cliente: cabecera.cliente, fecha: cabecera.fecha }, tecnico });
  // La primera lona que se elige vale también para las bolsas que aún no la tienen: casi siempre es la misma en todo el pedido.
  const cambiar = (id: string, input: FichaBolsa) => onChange(elementos.map(e => e.id === id ? { ...e, input }
    : !e.input.lona.codigo && input.lona.codigo ? { ...e, input: { ...e.input, lona: { ...input.lona } } } : e));
  const unidades = elementos.reduce((n, e) => n + (e.input.cantidad || 0), 0);
  const avisos = empezado ? [...(vista.datos?.avisos ?? [])].sort((a, b) => Number(b.nivel === 'error') - Number(a.nivel === 'error')) : [];

  function anadir() {
    const id = uid(), { of, patron, lona } = elementos.at(-1)!.input;
    onChange([...elementos, { id, input: { ...nuevaBolsa(), of, patron, lona: { ...lona } } }]);
    setElegidaId(id);
  }
  function quitar(i: number) {
    if (elementos[i].id === activa.id) setElegidaId(elementos[i ? i - 1 : 1].id);
    onChange(elementos.filter((_, n) => n !== i));
  }

  const { abrir: abrirEstado } = useContext(EstadoModelosContexto);
  const referencia = leerReferencia(activa.input.articulo), letra = awningLetter(elegida);
  return (
    <div className="bolsas-espacio">
      <section className="bolsas-pedido panel panel-vidrio" aria-label="Bolsas del pedido">
        <PatronPedido elementos={elementos} deRps={deRps} onChange={patron => onChange(elementos.map(e => ({ ...e, input: { ...e.input, patron } })))} />
        <table className="bolsas-tabla">
          <thead><tr><th scope="col"><span className="sr-only">Letra</span></th><th scope="col">Modelo</th><th scope="col">Medida (cm)</th><th scope="col">Cantidad</th><th scope="col">OF</th><th scope="col">Lona</th>
            <th scope="col"><span className="sr-only">Quitar</span></th></tr></thead>
          <tbody>{elementos.map((e, i) => <FilaBolsa key={e.id} letra={awningLetter(i)} ficha={e.input} lonas={lonas} elegida={i === elegida} unica={elementos.length === 1} empezado={empezado}
            onElegir={() => setElegidaId(e.id)} onChange={input => cambiar(e.id, input)} onQuitar={() => quitar(i)} />)}</tbody>
        </table>
        <div className="bolsas-pie">
          <button type="button" className="ghost-button" onClick={anadir}><Plus aria-hidden="true" />Añadir bolsa</button>
          <span>{unidades === 1 ? '1 bolsa' : `${unidades.toLocaleString('es-ES')} bolsas`}</span>
        </div>
        {Boolean(deRps?.avisos.length) && <ul className="bolsas-avisos" aria-label="Para revisar del pedido">{deRps!.avisos.map(a => <li key={a} className="piscina-aviso">{a}</li>)}</ul>}
        {avisos.length > 0 && <ul className="bolsas-avisos" aria-label="Comprobaciones">
          {avisos.map(a => <li key={a.texto} className={`piscina-aviso${a.nivel === 'error' ? ' es-error' : ''}`}>{a.texto}</li>)}
        </ul>}
        {avisos.some(a => a.texto.includes('Estado de los modelos')) && <button type="button" className="ghost-button bolsas-contestar" onClick={() => abrirEstado('estandar:bolsas')}>Contestar la duda</button>}
        {Boolean(deRps?.fuera.length) && <div className="bolsas-fuera">
          <h4>No son bolsas</h4>
          <p>Estas líneas del pedido no entran en el corte. Hay que plantearlas aparte.</p>
          <ul>{deRps!.fuera.map((l, i) => <li key={i}><strong>{l.articulo}</strong> · {l.cantidad.toLocaleString('es-ES')} ud.{l.of && ` · OF ${l.of}`}</li>)}</ul>
        </div>}
      </section>
      <VistaBolsas vista={vista} hoja={vista.datos?.hojas.find(h => h.id === activa.id)?.svg ?? null} letra={elementos.length > 1 ? letra : ''}
        titulo={referencia ? nombreReferencia(referencia) : ''} />
    </div>
  );
}

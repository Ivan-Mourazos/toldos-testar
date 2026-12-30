import { ShoppingBag } from 'lucide-react';
import React from 'react';
import type { PedidoBolsasGuardado } from '../../bolsas/flujo/tipos.ts';
import { herrajesBolsa } from '../../bolsas/herrajes.ts';
import { leerReferencia, textoMedida } from '../../bolsas/referencia.ts';
import { revisarBolsa } from '../../bolsas/revisar.ts';
import { awningLetter } from '../../domain/awningCompleteness.js';
import { normalizeOf } from '../../reviewRules.js';
import { CabeceraDocumento } from '../components/DocumentosPedido';
import { PedidoProductoDetalle, type DetalleProductoProps, type ReglasDetalle } from '../producto/PedidoProductoDetalle';
import { faltaParaAbrirBolsas } from './BolsasView';

const cuantas = (n: number) => n === 1 ? '1 bolsa' : `${n.toLocaleString('es-ES')} bolsas`;

/** Lo que hay que preparar aparte del corte. Las hojas y el corte salen al lado, del DWG guardado. */
function PlanteamientoBolsas({ pedido }: { pedido: PedidoBolsasGuardado }) {
  return (
    <section className="corte-lona panel bloque-3d bolsas-planteamiento" aria-label="Planteamiento">
      <CabeceraDocumento titulo="Planteamiento" icono={<ShoppingBag aria-hidden="true" />} />
      <p>Patrón {pedido.elementos[0]?.input.patron}. En total, {cuantas(pedido.elementos.reduce((n, e) => n + e.input.cantidad, 0))}.</p>
      <table>
        <thead><tr><th scope="col">Bolsa</th><th scope="col">Cantidad</th><th scope="col">Por bolsa</th></tr></thead>
        <tbody>{pedido.elementos.map(({ id, input }, i) => {
          const { referencia } = revisarBolsa(input, awningLetter(i));
          return <tr key={id}><th scope="row">{awningLetter(i)}</th><td>{input.cantidad.toLocaleString('es-ES')}</td>
            <td>{referencia ? herrajesBolsa({ referencia, patron: input.patron }).map(h => h.replace(/%%C/g, 'Ø')).join(' · ').replace(/, · /g, ', ') : 'Sin medida'}</td></tr>;
        })}</tbody>
      </table>
    </section>
  );
}

const reglas: ReglasDetalle<PedidoBolsasGuardado> = {
  tipo: 'bolsas',
  nombres: { one: 'bolsa', many: 'bolsas', none: 'El pedido no tiene bolsas.', femenino: true },
  etiqueta: 'Bolsas',
  icono: ShoppingBag,
  listaElementos: 'Bolsas del pedido',
  falta: faltaParaAbrirBolsas,
  fila(ficha) {
    const r = leerReferencia(ficha.articulo);
    return <>
      <span>{r ? `${r.modelo} ${textoMedida(r)}` : ficha.articulo || 'Sin medida'}</span>
      <span>{cuantas(ficha.cantidad)}</span>
      <span>{`OF ${normalizeOf(ficha.of) || '—'}`}</span>
      <span className="rem-pedido-material">{ficha.lona.nombre || 'Sin lona'}</span>
    </>;
  },
  planteamiento: pedido => <PlanteamientoBolsas pedido={pedido} />,
};

export function PedidoBolsasDetalle(props: DetalleProductoProps<PedidoBolsasGuardado>) {
  return <PedidoProductoDetalle producto={reglas} {...props} />;
}

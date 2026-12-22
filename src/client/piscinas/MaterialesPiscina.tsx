import React from 'react';
import { roundFabricMeters } from '../../domain/reservationFabrics.js';
import type { FichaPiscina, MaterialPiscina } from '../../piscinas/tipos';
import { InputDecimal } from '../remolques/InputDecimal';

type AMano = FichaPiscina['materialesAMano'];
const num = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });

/** Sin valor vuelve a lo calculado; cero es no reservarlo. */
export function corregirCantidad(aMano: AMano, codigo: string, valor: number | null): AMano {
  const nuevo = Object.fromEntries(Object.entries({ ...aMano, [codigo]: valor }).filter((par): par is [string, number] => par[1] !== null));
  return Object.keys(nuevo).length ? nuevo : undefined;
}

/** Lo que se reserva de una lona. La cantidad calculada va en gris dentro de la casilla: escribir encima la cambia y vaciarla la recupera. */
export function MaterialesPiscina({ materiales, codigoLona, aMano, onChange }: {
  materiales: MaterialPiscina[]; codigoLona: string; aMano: AMano; onChange: (aMano: AMano) => void;
}) {
  if (!materiales.length) return <p className="piscina-ayuda">Los materiales salen al completar las medidas.</p>;
  const corregidos = materiales.filter(m => m.codigo && aMano && Object.hasOwn(aMano, m.codigo)).length;
  return <div className="piscina-materiales">
    <table>
      <thead><tr><th scope="col">Material</th><th scope="col">Artículo</th><th scope="col">Cantidad</th></tr></thead>
      <tbody>{materiales.map(m => {
        const escrita = m.codigo ? aMano?.[m.codigo] : undefined, cantidad = escrita ?? m.cantidad;
        const enRps = m.codigo && m.codigo === codigoLona ? roundFabricMeters(cantidad) : cantidad;
        return <tr key={m.codigo || m.nombre} data-corregido={escrita !== undefined || undefined}>
          <th scope="row">{m.nombre}
            {!m.codigo && <small>Resérvalo a mano en RPS.</small>}
            {escrita === 0 && <small>No se reserva.</small>}
            {enRps !== cantidad && <small>En RPS se reservan {num(enRps)} m.</small>}
          </th>
          <td>{m.codigo}</td>
          <td>{m.codigo
            ? <InputDecimal aria-label={`Cantidad de ${m.nombre}`} value={escrita ?? null} placeholder={num(m.cantidad)} onValor={v => onChange(corregirCantidad(aMano, m.codigo, v))} />
            : <span>{num(m.cantidad)}</span>} <span className="piscina-materiales-unidad">{m.unidad}</span></td>
        </tr>;
      })}</tbody>
    </table>
    {corregidos > 0 && <button type="button" className="ghost-button" onClick={() => onChange(undefined)}>Volver a lo calculado</button>}
  </div>;
}

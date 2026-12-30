import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { Producto, ResumenPedido } from '../remolques/SelectorProducto';
import { pedidosSinTerminar, type PedidoSinTerminar } from '../pedidosSinTerminar';

/** Los pedidos con cambios sin guardar de este navegador, entre el buscador y los productos (Iván, 30/12/2026). */
export function PedidosSinTerminar({ pedidos, embudos = false, disabled = false, onSeguir, onLimpiar }: {
  pedidos: Partial<Record<Producto, ResumenPedido>>; embudos?: boolean; disabled?: boolean;
  onSeguir: (producto: Producto) => void; onLimpiar: (pedido: PedidoSinTerminar) => void;
}) {
  const lista = useRef<HTMLUListElement>(null);
  const filas = pedidosSinTerminar(pedidos, embudos);
  // La fila limpiada desaparece con el foco dentro: pasa a la siguiente o, si era la última, al buscador.
  const limpiada = useRef<number | null>(null);
  useEffect(() => {
    if (limpiada.current === null) return;
    const quedan = lista.current?.querySelectorAll<HTMLButtonElement>('.sin-terminar-limpiar') ?? [];
    (quedan[Math.min(limpiada.current, quedan.length - 1)] ?? document.getElementById('order-search-number'))?.focus({ preventScroll: true });
    limpiada.current = null;
  }, [filas.length]);
  if (!filas.length) return null;
  return <section className="sin-terminar" aria-labelledby="sin-terminar-titulo">
    <h2 id="sin-terminar-titulo" className="producto-etiqueta">Sin terminar</h2>
    <ul ref={lista}>
      {filas.map((fila, indice) => <li key={fila.producto}>
        <button type="button" className="sin-terminar-seguir" data-cambio-fluido disabled={disabled}
          aria-label={`Seguir con ${fila.titulo}: ${fila.detalle}`} onClick={() => onSeguir(fila.producto)}>
          <strong>{fila.titulo}</strong><span>{fila.detalle}</span>
        </button>
        <button type="button" className="sin-terminar-limpiar" disabled={disabled} title="Limpiar"
          aria-label={`Limpiar ${fila.titulo}, ${fila.nombre}`} onClick={() => { limpiada.current = indice; onLimpiar(fila); }}>
          <X size={16} aria-hidden="true" />
        </button>
      </li>)}
    </ul>
  </section>;
}

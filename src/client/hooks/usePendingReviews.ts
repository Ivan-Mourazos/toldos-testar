import { useEffect, useRef, useState } from 'react';
import type { PedidoBandeja } from '../types';
import type { Notify } from '../components/NotificationCenter';
import { mergePendingReviews, mergeReviews, pendingYears } from '../ordersInbox';
import { leerPedidosDelAnio } from './listaPedidos';

// Pedidos pendientes de generar, de toldos y de remolques (fase 5), para la bandeja y para el contador «Pedidos · N» de la
// barra superior. Vive en App para que el contador sea correcto desde que se abre la
// página, sin tener que entrar en Pedidos, y se vuelve a leer cada vez que cambia
// `refreshKey` (al guardar un pedido o generar sus archivos).
// `piscinas` es null hasta que llega el catálogo: estas listas leen la carpeta de red y el navegador solo
// abre seis conexiones a la vez, así que si salen antes dejan al catálogo (y a la portada) esperando en la cola.
export function usePendingReviews(refreshKey: number, onError: Notify, piscinas: boolean | null) {
  const [reviews, setReviews] = useState<PedidoBandeja[]>([]);
  // Todos, también los generados: el buscador de la cabecera busca aquí sin preguntar al servidor.
  const [todos, setTodos] = useState<PedidoBandeja[]>([]);
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);

  useEffect(() => {
    if (piscinas === null) return;
    const current = ++requestId.current;
    Promise.all(pendingYears().map((year) => leerPedidosDelAnio(year, undefined, { piscinas })))
      .then((years) => {
        if (current !== requestId.current) return;
        setReviews(mergePendingReviews(years.map((item) => item.pedidos)));
        setTodos(mergeReviews(years.map((item) => item.pedidos)));
        setLoading(false);
        const warning = years.map((item) => item.avisoRemolques).find(Boolean);
        if (warning) onError(warning, { tone: 'error' });
      })
      .catch((error) => {
        if (current !== requestId.current) return;
        setLoading(false);
        onError(error instanceof Error ? error.message : 'No se pudo cargar la bandeja.', { tone: 'error' });
      });
  }, [refreshKey, onError, piscinas]);

  return { reviews, todos, loading };
}

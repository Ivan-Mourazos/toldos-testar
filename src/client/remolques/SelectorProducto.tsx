import React from 'react';
import { Blinds, Boxes, Caravan, DoorOpen, Store, Waves } from 'lucide-react';
import type { CategoriaConModelos } from '../modelosInicio';

export type Producto = 'toldos' | 'remolques' | 'puertas' | 'cortinas' | 'systemdock' | 'piscinas';

// Lo último que se eligió se recuerda en este navegador (como el modo oscuro).
export const PRODUCTO_KEY = 'planteamientos-producto';

export function leerProducto(storage: Storage | null = window.localStorage): Producto {
  try {
    const valor = storage?.getItem(PRODUCTO_KEY);
    return valor === 'remolques' || valor === 'puertas' || valor === 'cortinas' || valor === 'systemdock' || valor === 'piscinas' ? valor : 'toldos';
  } catch {
    return 'toldos';
  }
}

export function guardarProducto(producto: Producto, storage: Storage | null = window.localStorage) {
  try { storage?.setItem(PRODUCTO_KEY, producto); } catch { /* sin almacenamiento: dura hasta recargar */ }
}


export type ResumenPedido = { numero: string; elementos: number };
const nombres = { toldos: 'Toldos', remolques: 'Remolques', puertas: 'Puertas', cortinas: 'Cortinas', systemdock: 'System Dock', piscinas: 'Piscinas' };

/** La categoría se elige en el inicio; dentro del pedido solo se indica el trabajo actual. */
export function SelectorProducto({ producto, pedidos, inicio = false, disabled = false, puertas = true, piscinas = false, transicion, onCategoria, embudos = false }: {
  producto: Producto; onChange: (producto: Producto) => void; pedidos?: Partial<Record<Producto, ResumenPedido>>;
  inicio?: boolean; disabled?: boolean; puertas?: boolean; piscinas?: boolean; transicion?: CategoriaConModelos | null;
  onCategoria?: (categoria: CategoriaConModelos) => void; embudos?: boolean;
}) {
  if (!inicio) return <h2>{embudos?'Embudos':nombres[producto]}{pedidos?.[producto]?.numero.trim() ? ' · '+pedidos[producto]!.numero.trim() : ''}</h2>;
  const tarjetas: Array<[CategoriaConModelos,string,string,React.ReactNode]> = [
    ['toldos','Toldos','Brazos, cofres, verticales y trabajos de tela',<Store key="i" aria-hidden="true"/>],
    ['remolques','Remolques','Lonas y baquetones, con el corte',<Caravan key="i" aria-hidden="true"/>],
    ...(puertas ? [['puertas','Puertas','Enrollables, apilables y autorreparables',<DoorOpen key="i" aria-hidden="true"/>] as [CategoriaConModelos,string,string,React.ReactNode]] : []),
    ...(puertas ? [['cortinas','Cortinas','Lonas cortina, con riel o sin riel',<Blinds key="i" aria-hidden="true"/>] as [CategoriaConModelos,string,string,React.ReactNode]] : []),
    ...(piscinas ? [['piscinas','Piscinas','Rectangulares o con forma, con mordazas o goma',<Waves key="i" aria-hidden="true"/>] as [CategoriaConModelos,string,string,React.ReactNode]] : []),
    ['estandar','Estándar','Combursa, Embudos y System Dock',<Boxes key="i" aria-hidden="true"/>],
  ];
  return <div className="producto-contexto inicio-productos">
    <span className="producto-etiqueta">O empieza uno en blanco</span>
    <div className="inicio-tarjetas" role="group" aria-label="Producto">
      {tarjetas.map(([tipo,nombre,lleva,icono])=>{
        const pedido=tipo==='estandar'?undefined:pedidos?.[tipo];
        const enCurso=pedido && (pedido.numero.trim()||pedido.elementos);
        return <button type="button" key={tipo} data-producto={tipo} style={transicion===tipo?{viewTransitionName:'categoria-inicio'}:undefined} disabled={disabled} aria-label={nombre} title={lleva} className="inicio-tarjeta" onClick={()=>onCategoria?.(tipo)}>
          <span className="inicio-tarjeta-icono">{icono}</span><strong>{nombre}</strong>
          {enCurso?<span className="inicio-tarjeta-estado">A medias: {pedido.numero.trim()||'sin número'}</span>:null}
        </button>;
      })}
    </div>
  </div>;
}

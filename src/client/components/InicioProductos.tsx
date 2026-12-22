import React, { lazy, Suspense, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeft, Blinds, Caravan, DoorOpen, Search, Store, Boxes, Waves } from 'lucide-react';
import { SelectorProducto, type Producto, type ResumenPedido } from '../remolques/SelectorProducto';
import { modelosInicio, type CategoriaConModelos, type ModeloInicio } from '../modelosInicio';
import '../coordina/modelos-inicio.css';
import { fichaPorId } from '../../puertas/clientes.ts';
import { clientesInicioPuertas } from './clientesInicioPuertas';

const LoteSabado = lazy(() => import('../combursa/LoteSabado'));

const nombres = { toldos:'Toldos', puertas:'Puertas', cortinas:'Cortinas', remolques:'Remolques', piscinas:'Piscinas', estandar:'Estándar' };
// Con pocas opciones se ven todas de un vistazo: el buscador solo sale en las listas largas.
const MINIMO_PARA_BUSCAR = 9;
const columnasPara = (n: number) => n > 8 ? 5 : n > 6 ? 4 : n > 4 || n === 3 ? 3 : 2;
const iconos = { toldos:Store, puertas:DoorOpen, cortinas:Blinds, remolques:Caravan, piscinas:Waves, estandar:Boxes };

/** La tarjeta y el panel representan la misma categoría; la transición conserva esa relación. */
export function InicioProductos({ producto, onChange, onModelo, pedidos, puertas, piscinas = false, disabled, disponibles, embudos = false }: {
  producto: Producto; onChange:(producto:Producto)=>void; onModelo:(modelo:ModeloInicio)=>void;
  pedidos:Partial<Record<Producto,ResumenPedido>>; puertas:boolean; piscinas?:boolean; disabled:boolean; disponibles:string[]; embudos?:boolean;
}) {
  const [combursaAbierta,setCombursaAbierta] = useState(false);
  const [categoria,setCategoria] = useState<CategoriaConModelos|null>(null);
  const [anterior,setAnterior] = useState<CategoriaConModelos|null>(null);
  const [busqueda,setBusqueda] = useState('');
  const [clientePuertas,setClientePuertas] = useState<string|null>(null);
  const raiz=useRef<HTMLDivElement>(null), buscador=useRef<HTMLInputElement>(null), panel=useRef<HTMLElement>(null);
  const animando=useRef(false);

  // Todos los pasos de la portada (categoría, cliente y tipo, y sus vueltas) cambian con el mismo efecto.
  function transicionar(cambio:()=>void, foco:()=>void, preparar?:()=>void) {
    if (animando.current) return;
    const actualizar=()=>flushSync(cambio);
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {actualizar();foco();return;}
    preparar?.();
    animando.current=true;
    const transicion=document.startViewTransition(actualizar);
    void transicion.finished.catch(()=>undefined).finally(()=>{animando.current=false;foco();});
  }

  function cambiar(next:CategoriaConModelos|null) {
    const foco=()=>next?(buscador.current??panel.current)?.focus({preventScroll:true}):raiz.current?.querySelector<HTMLButtonElement>(`[data-producto="${anterior}"]`)?.focus();
    transicionar(()=>{setCategoria(next);setClientePuertas(null);setBusqueda('');if(next)setAnterior(next);},foco,()=>{
      if(!next)return;
      raiz.current?.querySelectorAll<HTMLButtonElement>('[data-producto]').forEach(t=>{t.style.viewTransitionName='none';});
      const tarjeta=raiz.current?.querySelector<HTMLButtonElement>(`[data-producto="${next}"]`);
      if(tarjeta)tarjeta.style.viewTransitionName='categoria-inicio';
    });
  }

  // Al pasar de cliente a tipo (y al volver) el foco sigue en el panel: Escape y el tabulador continúan desde ahí.
  function elegirCliente(id:string|null) {
    transicionar(()=>{setClientePuertas(id);setBusqueda('');},()=>panel.current?.focus({preventScroll:true}));
  }

  const eligiendoCliente=categoria==='puertas'&&!clientePuertas;
  const ficha=clientePuertas?fichaPorId(clientePuertas):undefined;
  const grupos=categoria&&!eligiendoCliente?modelosInicio(categoria,disponibles,busqueda,clientePuertas??'portanova'):[];
  const opciones=!categoria?0:eligiendoCliente?clientesInicioPuertas('').length
    :modelosInicio(categoria,disponibles,'',clientePuertas??'portanova').reduce((n,g)=>n+g.modelos.length,0);
  const columnas=columnasPara(opciones);
  const volverA=categoria==='puertas'&&clientePuertas?'Volver a los clientes':'Volver a las categorías';
  const Icono=categoria?iconos[categoria]:Store;
  const resumen=categoria && categoria!=='estandar'?pedidos[categoria]:undefined;
  // El nombre del grupo solo hace falta si hay otro del que distinguirlo (Toldos completos / Solo tela).
  const varios=grupos.length>1||Boolean(busqueda.trim());
  let posicion=0;
  return <div ref={raiz} className="inicio-categorias" onKeyDown={e=>{if(e.key==='Escape'&&categoria){e.preventDefault();cambiar(null);}}}>
    {categoria?<section ref={panel} tabIndex={-1} className={`cat-panel${columnas<4?' es-corto':''}`} aria-label={`Modelos de ${nombres[categoria]}`} style={{viewTransitionName:'categoria-inicio','--cat-columnas':columnas} as React.CSSProperties}>
      <header className="cat-cabecera">
        <button className="cat-volver" type="button" aria-label={volverA} title={volverA} onClick={()=>{if(categoria==='puertas'&&clientePuertas)elegirCliente(null);else cambiar(null);}}><ArrowLeft size={18} aria-hidden="true"/></button>
        <h2 className="cat-titulo"><span className="inicio-tarjeta-icono"><Icono size={20} aria-hidden="true"/></span>{!ficha?nombres[categoria]:ficha.nombre.startsWith('Puertas')?ficha.nombre:`Puertas · ${ficha.nombre}`}</h2>
        {opciones>=MINIMO_PARA_BUSCAR&&<label className="cat-buscar"><Search size={17} aria-hidden="true"/><input ref={buscador} type="search" aria-label={eligiendoCliente?'Buscar cliente':'Buscar modelo'} placeholder="Buscar…" value={busqueda} onChange={e=>setBusqueda(e.target.value)}/></label>}
      </header>
      {(resumen?.numero.trim()||resumen?.elementos)?<button className="ghost-button cat-seguir" type="button" data-cambio-fluido onClick={()=>onChange(categoria as Producto)}>Seguir con {resumen.numero||'el pedido a medias'} · {resumen.elementos} {resumen.elementos===1?'elemento':'elementos'}</button>:null}
      {categoria==='estandar' && (['toldos','systemdock'] as const).map(tipo=>{
        const pedido=tipo==='toldos'&&!embudos?undefined:pedidos[tipo];
        return pedido && (pedido.numero.trim()||pedido.elementos) ? <button key={tipo} className="ghost-button cat-seguir" type="button" data-cambio-fluido onClick={()=>onChange(tipo)}>Seguir con {tipo==='systemdock'?'System Dock':'Embudos'} · {pedido.numero||'el pedido a medias'} · {pedido.elementos} {pedido.elementos===1?'elemento':'elementos'}</button> : null;
      })}
      {eligiendoCliente?<section aria-label="Clientes de Puertas"><div className="cat-rejilla">{clientesInicioPuertas(busqueda).map(f=><button type="button" className="cat-modelo" key={f.id} aria-label={f.nombre} disabled={disabled} onClick={()=>elegirCliente(f.id)}>
        {f.nombre}{!f.habilitado&&<small>Reglas pendientes</small>}
      </button>)}</div></section>:<>
      {ficha&&!ficha.habilitado&&<p className="cat-vacio" role="status">{ficha.aviso}</p>}
      {grupos.length?grupos.map(grupo=><section key={grupo.nombre} aria-label={grupo.nombre}>
        {varios&&<h3 className="cat-sec">{grupo.nombre}</h3>}
        <div className="cat-rejilla">{grupo.modelos.map(modelo=><button type="button" className="cat-modelo" data-cambio-fluido key={modelo.nombre} disabled={modelo.proximamente||(!modelo.valor&&!modelo.accion)||disabled||(modelo.accion==='systemdock'&&!puertas)}
          title={modelo.accion==='systemdock'&&!puertas?'System Dock está en pausa':modelo.proximamente?'Todavía no está disponible':undefined} style={{animationDelay:`${posicion++*14}ms`}} onClick={()=>{if(modelo.accion==='combursa')setCombursaAbierta(true);else if(modelo.accion==='systemdock')onChange('systemdock');else if(modelo.valor)onModelo(modelo.valor);}}>
          {modelo.nombre}{modelo.proximamente&&<small>Próximamente</small>}
        </button>)}</div>
      </section>):<p className="cat-vacio" role="status">No hay modelos con ese nombre.</p>}
      </>}
    </section>:<SelectorProducto inicio transicion={anterior} puertas={puertas} piscinas={piscinas} disabled={disabled} producto={producto} pedidos={pedidos} onChange={onChange} onCategoria={cambiar}/>}
    {combursaAbierta && <Suspense fallback={<p role="status">Abriendo el lote…</p>}><LoteSabado onCerrar={()=>setCombursaAbierta(false)}/></Suspense>}
  </div>;
}

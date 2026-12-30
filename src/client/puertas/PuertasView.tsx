import { conTarea } from '../tareas';
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { debePreguntarAlCorregir } from '../correccionPedido';
import { apuntarFormularioGuardado, leerFormularioGuardado } from '../formularioGuardado';
import { createPortal } from 'react-dom';
import { Eye, FolderOpen, Plus, Save, Trash2, X } from 'lucide-react';
import { alturasTubos, calcularPuerta, huecosEntrada, MODELOS_PUERTAS, nuevaPuerta, yEnTramo } from '../../puertas/calcular.ts';
import { awningLetter } from '../../domain/awningCompleteness.js';
import type { PedidoPuertasGuardado } from '../../puertas/flujo/tipos.ts';
import { anchoAnadidoSystemDock, REGLAS_SYSTEM_DOCK, VARILLAS_SYSTEM_DOCK, varillaSystemDock, type VarillaSystemDock } from '../../puertas/systemDock.ts';
import { ConfigurarAbrigo } from './Abrigo';
import { ConfigurarSacoArena } from './SacoArena';
import { ConfigurarCortina } from './Cortina';
import { esCortina, espejoCortina } from '../../puertas/cortina.ts';
import { nuevaCortina } from '../../puertas/nuevaCortina.ts';
import { esRejilla, notaPlanoEnrollable, panoContinuoEnrollable, ROLLO_REJILLA } from '../../puertas/ventanalesEnrollable.ts';
import { notaPlanoApilable } from '../../puertas/ventanalesApilable.ts';
import { esPedidoMixto, productoDeElementos } from '../../puertas/producto.ts';
import { bajoDobleSaco, envoltorioDobleSaco, MATERIAL_SACO_AMARILLO, medidasSaco, sacoApilable, sacoPuerta, sacoUtil } from '../../puertas/saco.ts';
import type { Entrada, Hueco, ModeloPuerta, Puerta, Ventana } from '../../puertas/tipos.ts';
import type { AskForConfirmation, Notify } from '../components/NotificationCenter';
import { useSeguimiento } from '../hooks/useSeguimiento';
import type { ControlPedido } from '../seguimientoPedido';
import { MenuOpcionesPedido } from '../components/MenuOpcionesPedido';
import { OrderActions } from '../components/OrderActions';
import { SelectField } from '../components/SelectField';
import { SelectorFecha } from '../components/SelectorFecha';
import { SegmentedField } from '../components/SegmentedField';
import { guardarPuertas, guardarPuertasParaRevision, pedidoDesdeGuardado, pedidoDesdeRps, type ModoCargaPuertas, type PedidoPantallaPuertas, type PuertasRps } from './guardarPuertas';
import { guardarBorradorPuertas, leerBorradorPuertas } from './borradoresPuertas';
import { CadPaginasPuertas } from './CadPaginasPuertas';
import { NumeroPuerta as Numero } from './NumeroPuerta';
import { desdeMilimetros, medidaPuerta as num, numeroPuerta, textoMedidasMm } from './medidasPuertas';
import { conEntradasDePuerta } from './ventanasPuertas';
import type { ResumenPedido } from '../remolques/SelectorProducto';
import { DibujoPuerta } from './realista/PuertaRealista';
import { ConfigurarAraujo } from './ConfigurarAraujo';
import { ConfigurarBelts } from './ConfigurarBelts';
import { ConfigurarPuertasLuz } from './ConfigurarPuertasLuz';
import { ConfigurarSantaPau } from './ConfigurarSantaPau';
import { ConfigurarTgm } from './ConfigurarTgm';
import { SimuladorPuerta } from './SimuladorEnrolle';
import { admiteRealista } from './realista/piezasFrente';
import { cabeceraInicialPuertas } from '../components/clientesInicioPuertas';
import { admiteSoloSaco, esSoloSaco } from '../../puertas/soloSaco.ts';
import { fichaDePuerta, fichaPorCodigo, fichaPorId, puertaHabilitada, tipoDePuerta } from '../../puertas/clientes.ts';
import { cambiarTipoDelCliente, nuevaPuertaDeCliente, otraPuertaDelCliente } from '../../puertas/nuevaPuertaCliente.ts';
import { ponerLargoRollo } from '../../puertas/largosRollo.ts';
import { CorteResumen, useVistaCortePuertas } from './VistaCortePuertas';
import { faltaParaAbrir, useFlujoCorte } from './flujoCorte';
import { pedidoValido } from '../flujoCorteDwg';
import { cintasDesdeFila, ejesDesdeTramos, leerCadena } from './cadenaDibujo';
import { textoPendientes } from './pendientes';
import { avanzarConIntro } from '../avanzarConIntro';
import { uid } from '../constants';
import { useContenidoFluido } from '../hooks/useContenidoFluido';
import './puertas.css';

/** Medidas del saco con la regla del 23/10/2026: el del pedido, rematado 10 mm más grande. */
function AyudaSaco({p}:{p:Puerta}) {
  const util=sacoUtil(p);
  if(util===null) return <p className="puerta-ayuda">Pon el saco que dice el pedido, en mm (80, 110, 120…).</p>;
  const s=medidasSaco(util,p.modelo);
  return <p className="puerta-ayuda">Rematado {num(s.rematado)} mm (10 mm más que el pedido){p.modelo==='PUERTAENR'?', libre bajo el paño, + 20 mm de soldar':''} · corte {num(s.corte)} mm{s.altoPestana>0?` · pestaña ${p.modelo==='PUERTAENR'?'65':'100'} × ${num(s.altoPestana)}`:''}. En el plano pone «SACO DE {util}».</p>;
}
function Lista({titulo,valores,cambiar,ayuda,medidas=true}:{titulo:string;valores:number[];cambiar:(n:number[])=>void;ayuda?:string;medidas?:boolean}) {
  const formato=medidas?num:numeroPuerta;
  const [texto,setTexto]=useState(valores.map(formato).join('; ')),[error,setError]=useState(false);
  const [anterior,setAnterior]=useState(valores);
  const ayudaId=useId();
  if(anterior!==valores) { setAnterior(valores); setTexto(valores.map(formato).join('; ')); }
  return <label className="field puerta-campo puerta-campo-ancho"><span>{titulo}</span><input aria-label={titulo} value={texto} aria-invalid={error} aria-describedby={ayudaId} onChange={e=>{
    const t=e.target.value; setTexto(t);
    const partes=t.trim()?t.split(';').map(x=>Number(x.trim().replace(',','.'))):[];
    const mal=partes.some(x=>!Number.isFinite(x)); setError(mal);
  }} onBlur={()=>{const partes=texto.trim()?texto.split(';').map(x=>Number(x.trim().replace(',','.'))):[]; if(partes.every(Number.isFinite)) cambiar(medidas?partes.map(desdeMilimetros):partes);}}/><small id={ayudaId} className={error?'field-hint-warn':undefined}>{error?'Escribe números separados por ;':ayuda||'Separa con ; y usa coma para los decimales.'}</small></label>;
}
function Huecos({huecos,cambiar}:{huecos:Hueco[];cambiar:(h:Hueco[])=>void}) {
  return <div className="puerta-huecos">{huecos.map((h,j)=><div className="puerta-hueco" key={j}>
    {(['x','y','ancho','alto','radio'] as const).map(k=><Numero key={k} titulo={`${k==='x'?'Desde izquierda':k==='y'?'Desde abajo':k} · hueco ${j+1}`} valor={h[k]} cambiar={v=>cambiar(huecos.map((x,i)=>i===j?{...x,[k]:v??0}:x))}/>)}
    <button type="button" className="ghost-button" aria-label={`Quitar hueco ${j+1}`} onClick={()=>cambiar(huecos.filter((_,i)=>i!==j))}><Trash2 size={16}/></button>
  </div>)}<button type="button" className="ghost-button" onClick={()=>cambiar([...huecos,{x:0,y:0,ancho:12,alto:7.5,radio:0.5}])}>Añadir hueco</button></div>;
}
type PestanaPuerta='medidas'|'et'|'ventanas'|'saco'|'otros';
function Configurar({p,cambiar,corte,derecha='alzado',letra='A',vistas}:{p:Puerta;cambiar:(p:Puerta)=>void;corte?:React.ReactNode;derecha?:'alzado'|'realista'|'corte';letra?:string;vistas?:React.ReactNode}) {
  const [pestana,setPestana]=useState<PestanaPuerta>('medidas');
  const formularioFluido=useContenidoFluido<HTMLElement>(pestana);
  const dibujoFluido=useContenidoFluido(derecha);
  const ficha=fichaDePuerta(p);
  if(p.modelo==='ABRIGO')return <ConfigurarAbrigo p={p} cambiar={cambiar} vista={vistas} corte={derecha==='corte'?corte:null}/>;
  if(p.modelo==='SACOARENA')return <ConfigurarSacoArena p={p} cambiar={cambiar} corte={corte} derecha={derecha==='corte'?'corte':'alzado'} vistas={vistas}/>;
  if(esCortina(p))return <ConfigurarCortina p={p} cambiar={cambiar} corte={corte} derecha={derecha==='corte'?'corte':'alzado'} vistas={vistas}/>;
  if(p.clientePuertas&&!puertaHabilitada(p))return <section className="puerta-config panel panel-vidrio" aria-label="Cliente sin reglas de confección"><h2>{ficha.nombre} · confección pendiente</h2><p className="puerta-ayuda">{textoMedidasMm(ficha.aviso??'')}</p><p className="puerta-ayuda">Artículo {p.articuloOrigen||'sin indicar'} · OF {p.of||'SIN OF'} · {num(p.frente)} × {num(p.alto)} mm</p><p className="puerta-ayuda">{p.observaciones}</p></section>;
  if(p.araujo)return <ConfigurarAraujo p={p} cambiar={cambiar} corte={corte} derecha={derecha} letra={letra} vistas={vistas}/>;
  if(p.santapau)return <ConfigurarSantaPau p={p} cambiar={cambiar} corte={corte} derecha={derecha} letra={letra} vistas={vistas}/>;
  if(p.belts)return <ConfigurarBelts p={p} cambiar={cambiar} corte={corte} derecha={derecha} letra={letra} vistas={vistas}/>;
  if(p.puertasluz)return <ConfigurarPuertasLuz p={p} cambiar={cambiar} corte={corte} derecha={derecha} letra={letra} vistas={vistas}/>;
  if(p.tgm)return <ConfigurarTgm p={p} cambiar={cambiar} corte={corte} derecha={derecha} letra={letra} vistas={vistas}/>;
  const resultado=calcularPuerta(p);
  // System Dock: una lona rectangular; sin cristal, saco, tubos ni ventanas (src/puertas/systemDock.ts).
  const sd=p.modelo==='SYSTEMDOCK';
  const set=<K extends keyof Puerta>(k:K,v:Puerta[K])=>cambiar({...p,[k]:v});
  function cadena(parche:Partial<Puerta['apilable']>) {
    const nuevo={...p,apilable:{...p.apilable,...parche}};
    nuevo.entradas=alturasTubos(nuevo).map((altura,i)=>({...p.entradas[i]??{diametro:30 as const,largo:p.frente+(p.frente>600?2:0),alto:12,huecos:huecosEntrada(p.frente+(p.frente>600?2:0),30)},altura}));
    // Las ventanas puestas por tramo siguen centradas en él si cambia la cadena.
    nuevo.ventanas=nuevo.ventanas.map(v=>v.tramo?{...v,y:yEnTramo(nuevo,v.tramo,v.alto)??v.y}:v);
    cambiar(nuevo);
  }
  function entrada(i:number,parche:Partial<Entrada>) { cambiar(conEntradasDePuerta(p,p.entradas.map((e,j)=>j===i?{...e,...parche}:e))); }
  // El paño inferior arranca en el rematado del saco, lo libre (13 con el de 120).
  // Por pestañas, sin un scroll tan largo (Iván, 26/10/2026: «tener un scroll tan grande no es productivo»). Los pasos
  // principales son medidas, E.T., ventanas y saco; lo que casi no se toca, en «Otros ajustes» (Iván, 20/11/2026).
  // El dibujo queda fijo a la derecha.
  const ple=p.modelo==='PUERTAPLE',enr=p.modelo==='PUERTAENR',aut=p.modelo==='PUERTAUTO',solo=esSoloSaco(p);
  const pestanas:Array<[PestanaPuerta,string]>=[['medidas',sd?'Lona':'Medidas'],
    ...((ple||enr)&&!solo?[['et','E.T.']] as Array<[PestanaPuerta,string]>:[]),
    ...((ple||enr||aut)&&!solo?[['ventanas','Ventanas']] as Array<[PestanaPuerta,string]>:[]),
    ...(sd?[]:[['saco','Saco']] as Array<[PestanaPuerta,string]>),
    ['otros','Otros ajustes']];
  const activa=pestanas.some(([k])=>k===pestana)?pestana:'medidas';
  const ver=(k:PestanaPuerta)=>activa===k;
  const propuestaInferior=p.alto-p.enrollable.T-p.enrollable.D-(p.enrollable.ventanales??[]).reduce((s,v)=>s+v.D,0)+3.75-sacoPuerta(p).rematado;
  return <>
    <div className="puerta-config-alzado">
      <section ref={formularioFluido} className="puerta-config panel panel-vidrio" aria-label={sd?'Configurador de System Dock':'Configurador de puerta'}>
        <header><h2>Configurador</h2><span>{sd?'System Dock · lona perimetral':ficha.nombre} · medidas en mm</span></header>
        {!sd&&<div className="tira-3d puerta-pestanas" role="tablist" aria-label="Partes de la puerta">{pestanas.map(([k,t])=><button type="button" role="tab" key={k} aria-selected={activa===k}
          className={`pestana ${activa===k?'pestana-activa':''}`} onClick={()=>setPestana(k)}>{t}</button>)}</div>}
        {ver('medidas')&&<>
        <div className="puerta-campos form-rejilla">
          {/* En el orden en que se leen el pedido y el dibujo (Iván, 25/10/2026): OF y cantidad, que vienen de RPS;
              después el modelo, las medidas y el color. Material y rollos, que casi no cambian, en «Otros ajustes». */}
          <label className="puerta-campo"><span>OF</span><input aria-label={sd?'OF de lona':'OF de puerta'} value={p.of} placeholder="SIN OF" onChange={e=>set('of',e.target.value)}/></label>
          <Numero titulo={sd?'Cantidad de lonas iguales':solo?'Cantidad de sacos iguales':'Cantidad de puertas iguales'} unidad="cantidad" valor={p.cantidad} cambiar={v=>set('cantidad',v??0)}/>
          {!sd&&(p.clientePuertas?<SelectField label="Tipo de puerta" value={tipoDePuerta(p).id} options={ficha.tipos.map(t=>t.id)} optionLabel={v=>ficha.tipos.find(t=>t.id===v)?.nombre??''} onChange={v=>cambiar(cambiarTipoDelCliente(p,v))}/>:<SelectField label="Modelo de puerta" value={p.modelo} options={Object.keys(MODELOS_PUERTAS).filter(v=>v!=='SYSTEMDOCK'&&!esCortina({modelo:v as ModeloPuerta}))} optionLabel={v=>MODELOS_PUERTAS[v as ModeloPuerta]} onChange={v=>{
            const modelo = v as ModeloPuerta;
            cambiar({ ...p, modelo, entradas: [], ventanas: [], confirmada: false, ventanasConfirmadas: false });
          }}/>)}
          <Numero titulo={sd?'Largo de la lona (mm)':'Frente (mm)'} valor={p.frente||null} cambiar={v=>set('frente',v??0)}/>
          {!solo&&!(ple&&p.apilable.sueloInclinado)&&<Numero titulo={sd?'Ancho de la lona (mm)':'Alto (mm)'} valor={p.alto||null} cambiar={v=>set('alto',v??0)}/>}
          {!solo&&<label className="puerta-campo"><span>{sd?'Color':'Color / RAL'}</span><input aria-label={sd?'Color de lona':'Color de puerta'} value={p.color} placeholder={sd?'Negro':'Azul 5002'} onChange={e=>set('color',e.target.value)}/></label>}
        </div>
        {admiteSoloSaco(p)&&<label className="puerta-casilla"><input type="checkbox" checked={solo} onChange={e=>set('soloSaco',e.target.checked)}/>Solo el saco de abajo (sin la puerta)</label>}
        {solo&&<p className="puerta-ayuda">Se hace con las reglas del saco de la puerta {MODELOS_PUERTAS[p.modelo].toLowerCase()}: pon el frente y, en «Saco», el saco útil del pedido. El alto no cuenta.</p>}
        {ple&&!solo&&<>
          <label className="puerta-casilla"><input type="checkbox" checked={Boolean(p.apilable.sueloInclinado)} onChange={e=>cadena({sueloInclinado:e.target.checked?{altoIzquierdo:p.alto,altoDerecho:p.alto}:undefined})}/>Suelo inclinado</label>
          {p.apilable.sueloInclinado&&<><div className="puerta-campos form-rejilla">
            <Numero titulo="Alto del lado izquierdo (mm)" valor={p.apilable.sueloInclinado.altoIzquierdo||null} cambiar={v=>cambiar({...p,alto:v??0,apilable:{...p.apilable,sueloInclinado:{...p.apilable.sueloInclinado!,altoIzquierdo:v??0}}})}/>
            <Numero titulo="Alto del lado derecho (mm)" valor={p.apilable.sueloInclinado.altoDerecho||null} cambiar={v=>cadena({sueloInclinado:{...p.apilable.sueloInclinado!,altoDerecho:v??0}})}/>
          </div><p className="puerta-ayuda">Mirando por el revés, como el alzado y la hoja de pedido de Portanova. Pie y cadena desde el bajo izquierdo; los tubos y la cabecera siguen horizontales. Solo se inclinan el bajo del primer paño y el saco.</p></>}
        </>}
        {sd&&<>
          {/* Varilla negra de 4,5 (la de siempre) o macarrón de 8, que pide más vaina (pedido de 03/12/2026). */}
          <div className="puerta-campos form-rejilla"><SegmentedField label="Varilla" value={varillaSystemDock(p).nombre} options={Object.values(VARILLAS_SYSTEM_DOCK).map(v=>v.nombre)}
            onChange={v=>set('varillaDock',(Object.keys(VARILLAS_SYSTEM_DOCK) as VarillaSystemDock[]).find(k=>VARILLAS_SYSTEM_DOCK[k].nombre===v)??'negra45')}/></div>
          <p className="puerta-ayuda">{p.frente>0&&p.alto>0?`Lona perimetral: corte de ${num(p.frente+REGLAS_SYSTEM_DOCK.largo)} × ${num(p.alto+anchoAnadidoSystemDock(p))} mm.`:'Completa el largo y el ancho para ver el dibujo y el corte.'} +10 mm de largo, al corte, y +{num(anchoAnadidoSystemDock(p))} mm de ancho, con {varillaSystemDock(p).ayuda} a los dos lados. Sin rotulador.</p>
        </>}
        </>}
        {ver('et')&&<>
        {ple&&<fieldset><legend>Tubos</legend>
          <CadenaDibujo p={p} cadena={cadena}/>
          <div className="puerta-campos form-rejilla">
          <Numero titulo={p.apilable.sueloInclinado?'Pie izquierdo hasta primer eje (mm)':'Pie hasta primer eje (mm)'} valor={p.apilable.pie||null} cambiar={v=>cadena({pie:v??0})}/>
          <Numero titulo="Cabecera hasta último eje (mm)" valor={p.apilable.cabecera||null} cambiar={v=>cadena({cabecera:v??0})}/>
          <Numero titulo="Bolsillo superior (mm)" valor={p.apilable.bolsillo} cambiar={v=>cadena({bolsillo:v??0})}/>
          <Lista titulo="Pasos entre tubos (mm)" valores={p.apilable.pasos} cambiar={v=>cadena({pasos:v})} ayuda="Un valor por tramo, de abajo arriba, separado con ;"/>
        </div></fieldset>}
        {ple&&<EntradasApilable p={p} cambiar={cambiar}/>}
        {enr&&<><div className="puerta-campos form-rejilla"><TramosET p={p} cambiar={cambiar}/></div>
        <fieldset><legend>Entradas de tubo y huecos · {p.entradas.length} entradas</legend>
          <p className="puerta-ayuda">Copia los huecos del dibujo. Las ayudas de Ø30 y Ø42 se aplican solo cuando las eliges.</p>
          {p.entradas.map((e,i)=><fieldset className="zona-interna" key={i}><legend>Tubo {i+1} · eje a {num(e.altura)} mm desde abajo</legend><div className="puerta-campos form-rejilla">
            <Numero titulo={`Eje tubo ${i+1} (mm)`} valor={e.altura} cambiar={v=>entrada(i,{altura:v??0})}/>
            <SegmentedField label={`Diámetro tubo ${i+1}`} value={`Ø${e.diametro} mm`} options={['Ø30 mm','Ø42 mm']} onChange={v=>{const d=v==='Ø30 mm'?30:42;entrada(i,{diametro:d,alto:e.alto});}}/>
            <Numero titulo={`Largo entrada ${i+1} (mm)`} valor={e.largo} cambiar={v=>entrada(i,{largo:v??0})}/>
            <p className="puerta-ayuda">Alto de corte: 80 mm · cota del plano: 75 mm</p>
            <button type="button" className="ghost-button" onClick={()=>cambiar(conEntradasDePuerta(p,p.entradas.filter((_,j)=>j!==i)))}>Quitar entrada</button>
          </div><details><summary>Huecos de cutter · {e.huecos.length}</summary><Huecos huecos={e.huecos} cambiar={h=>entrada(i,{huecos:h})}/></details></fieldset>)}
          <button type="button" className="ghost-button" onClick={()=>cambiar(conEntradasDePuerta(p,[...p.entradas,{altura:0,diametro:30,largo:p.frente,alto:8,huecos:[]}]))}>Añadir entrada</button>
        </fieldset></>}
        </>}
        {ver('ventanas')&&<>
        {enr&&<fieldset><legend>Ventanal o ventanas pequeñas</legend>
          <SegmentedField label="Tipo de ventanas" value={p.enrollable.ventanasPequenas?'Ventanas pequeñas':p.enrollable.sinVentanal?'Puerta ciega':'Ventanal'} options={['Ventanal','Ventanas pequeñas','Puerta ciega']} onChange={v=>{
            if(v===(p.enrollable.ventanasPequenas?'Ventanas pequeñas':p.enrollable.sinVentanal?'Puerta ciega':'Ventanal'))return;
            cambiar({...p,ventanas:[],confirmada:false,ventanasConfirmadas:false,enrollable:{...p.enrollable,ventanasPequenas:v==='Ventanas pequeñas',sinVentanal:v==='Puerta ciega',empates:[]}});
          }}/>
          {p.enrollable.ventanasPequenas&&<p className="puerta-ayuda">Paño continuo con huecos individuales. Cristal = hueco + 40 mm; radios editables.</p>}
          {!panoContinuoEnrollable(p)&&<><div className="puerta-campos form-rejilla">
          <Numero titulo={p.enrollable.sinEtArriba?'T · desde arriba al borde del paño (mm)':'T · desde arriba al eje (mm)'} valor={p.enrollable.T||null} cambiar={v=>set('enrollable',{...p.enrollable,T:v??0})}/>
          <Numero titulo={p.enrollable.sinEtArriba?(p.enrollable.sinEtAbajo&&!p.enrollable.ventanales?.length?'D · entre bordes de paño (mm)':'D · del borde del paño al eje (mm)'):p.enrollable.sinEtAbajo&&!p.enrollable.ventanales?.length?'D · del eje al borde del paño (mm)':'D · entre ejes (mm)'} valor={p.enrollable.D} cambiar={v=>set('enrollable',{...p.enrollable,D:v??0})}/>
          <Numero titulo="Margen lateral m (mm)" valor={p.enrollable.margen||null} cambiar={v=>set('enrollable',{...p.enrollable,margen:v??0})}/>
        </div>
          {/* Iván, 27/10/2026 (AR2605247): hay puertas sin E.T. encima del ventanal de arriba. */}
          <label className="puerta-casilla"><input type="checkbox" checked={Boolean(p.enrollable.sinEtArriba)} onChange={e=>set('enrollable',{...p.enrollable,sinEtArriba:e.target.checked})}/>Sin E.T. encima del ventanal: T al borde del paño, sin marcas de E.T.</label>
          <label className="puerta-casilla"><input type="checkbox" checked={Boolean(p.enrollable.sinEtAbajo)} onChange={e=>set('enrollable',{...p.enrollable,sinEtAbajo:e.target.checked})}/>Sin E.T. debajo del ventanal de abajo: cota al borde del paño, sin marcas de E.T.</label>
          {(p.enrollable.ventanales??[]).map((v,i)=><fieldset className="zona-interna" key={i}><legend>Ventanal {i+2} · debajo del anterior</legend><div className="puerta-campos form-rejilla">
            <Numero titulo={p.enrollable.sinEtAbajo&&i===p.enrollable.ventanales!.length-1?`D · del eje al borde del paño ventanal ${i+2} (mm)`:`D · entre ejes ventanal ${i+2} (mm)`} valor={v.D} cambiar={n=>set('enrollable',{...p.enrollable,ventanales:p.enrollable.ventanales!.map((v,j)=>i===j?{...v,D:n??0}:v)})}/>
            <Numero titulo={`Margen lateral ventanal ${i+2} (mm)`} valor={v.margen} cambiar={n=>set('enrollable',{...p.enrollable,ventanales:p.enrollable.ventanales!.map((v,j)=>i===j?{...v,margen:n??0}:v)})}/>
            <button type="button" className="ghost-button" onClick={()=>set('enrollable',{...p.enrollable,ventanales:p.enrollable.ventanales!.filter((_,j)=>j!==i)})}>Quitar ventanal {i+2}</button>
          </div></fieldset>)}
          <button type="button" className="ghost-button" disabled={(p.enrollable.ventanales?.length??0)>=99} onClick={()=>set('enrollable',{...p.enrollable,ventanales:[...p.enrollable.ventanales??[],{D:0,margen:0}]})}>Añadir ventanal debajo</button>
          {Boolean(p.enrollable.ventanales?.length)&&<p className="puerta-ayuda">Ventanales consecutivos: comparten el eje intermedio. Se cortan sus cachos por separado y dos entradas entre ventanales, una por delante y otra por detrás. Indica las cotas del dibujo para cada uno.</p>}
          <p className="puerta-ayuda">Paño inferior: {propuestaInferior>0?`${num(propuestaInferior)} mm`:'pendiente de medidas'} </p></>}
        </fieldset>}
        {ple&&<VentanalesEntreTubos p={p} cambiar={cambiar}/>}
        {(ple||enr&&p.enrollable.ventanasPequenas)&&<VentanasEntreTubos p={p} cambiar={cambiar}/>}
        {aut&&<fieldset><legend>Ventanas individuales · {p.ventanas.length}</legend><p className="puerta-ayuda">Desde izquierda y desde abajo de la puerta terminada. Cristal = hueco + 40 mm en cada dimensión.</p>{p.ventanas.map((v,i)=><fieldset className="zona-interna" key={i}><legend>Ventana {i+1}</legend><div className="puerta-campos form-rejilla">{(['x','y','ancho','alto','radio','radioCristal'] as const).map(k=><Numero key={k} titulo={`${k==='x'?'Desde izquierda':k==='y'?'Desde abajo':k==='radioCristal'?'Radio cristal':k} ventana ${i+1}`} valor={v[k]} cambiar={n=>set('ventanas',p.ventanas.map((w,j)=>j===i?{...w,[k]:n??0}:w))}/>)}<button type="button" className="ghost-button" onClick={()=>set('ventanas',p.ventanas.filter((_,j)=>j!==i))}>Quitar ventana</button></div></fieldset>)}<button type="button" className="ghost-button" onClick={()=>set('ventanas',[...p.ventanas,{x:0,y:0,ancho:0,alto:0,radio:2,radioCristal:4}])}>Añadir ventana</button><FilasVentanas cambiar={v=>set('ventanas',[...p.ventanas,...v])}/></fieldset>}
        </>}
        {ver('saco')&&<fieldset><legend>Saco</legend>
          <AcabadoSaco p={p} cambiar={cambiar}/>
          {enr&&<><div className="puerta-campos form-rejilla"><SacoUtil valor={sacoUtil(p)} cambiar={v=>set('enrollable',{...p.enrollable,saco:v})}/></div><AyudaSaco p={p}/></>}
          {ple&&<div className="puerta-campos form-rejilla">
            <SacoUtil titulo={p.apilable.doble&&!solo?'Saco interior útil (mm)':undefined} valor={p.apilable.saco} cambiar={v=>cadena({saco:v})}/>
            {p.apilable.doble&&!solo&&<SacoUtil titulo="Saco exterior útil (mm)" habituales={[130,160,170]} valor={p.apilable.sacoExterior??null} cambiar={v=>cadena({sacoExterior:v})}/>}
            <SegmentedField label="Pestaña del saco por el revés" value={p.apilable.ladoPestana==='derecha'?'Derecha':'Izquierda'} options={['Izquierda','Derecha']} onChange={v=>cadena({ladoPestana:v==='Derecha'?'derecha':'izquierda'})}/>
            {!solo&&<label className="puerta-casilla"><input type="checkbox" checked={p.apilable.doble} onChange={e=>cadena({doble:e.target.checked})}/>Doble saco</label>}
            {p.apilable.doble&&!solo?<AyudaDobleSaco p={p}/>:<AyudaSaco p={p}/>}</div>}
          {aut&&<><div className="puerta-campos form-rejilla"><SacoUtil valor={sacoUtil(p)} cambiar={v=>set('autorreparable',{...p.autorreparable,saco:v})}/></div><AyudaSaco p={p}/></>}
        </fieldset>}
        {solo&&ver('otros')&&<fieldset><legend>Material del saco · {p.materialSaco||'sin material'} · rollo {p.rolloSaco?`${num(p.rolloSaco)} mm`:'sin poner'}</legend><div className="puerta-campos form-rejilla">
          <label className="puerta-campo"><span>Material de saco</span><input aria-label="Material de saco" value={p.materialSaco} onChange={e=>set('materialSaco',e.target.value)}/></label>
          <Numero titulo="Rollo de saco (mm)" valor={p.rolloSaco||null} cambiar={v=>set('rolloSaco',v??0)}/>
          <Numero titulo="Margen de las marcas al borde (mm)" valor={p.margenMarcas} cambiar={v=>set('margenMarcas',v??0)}/>
        </div></fieldset>}
        {solo&&ver('otros')&&<label className="field puerta-campo puerta-campo-ancho"><span>Nota en el plano (opcional)</span><textarea aria-label="Nota en el plano" placeholder="Solo si queréis que salga en el plano" value={p.notaPlano??''} onChange={e=>set('notaPlano',e.target.value)}/></label>}
        {!solo&&(sd||ver('otros'))&&<fieldset><legend>Materiales y rollos · {p.material||'sin material'} · rollo {p.rollo?`${num(p.rollo)} mm`:'sin poner'}</legend><div className="puerta-campos form-rejilla">
          <label className="puerta-campo"><span>Material de lona</span><input aria-label="Material de lona" value={p.material} onChange={e=>set('material',e.target.value)}/></label>
          <Numero titulo="Rollo de lona (mm)" valor={p.rollo||null} cambiar={v=>set('rollo',v??0)}/>
          {!sd&&<Numero titulo="Rollo transparente (mm)" valor={p.rolloCristal||null} cambiar={v=>set('rolloCristal',v??0)}/>}
        </div>{!sd&&<div className="puerta-campos form-rejilla">
          <label className="puerta-campo"><span>Transparente</span><input aria-label="Material transparente" value={p.materialCristal} onChange={e=>{const materialCristal=e.target.value;
            // La rejilla viene en rollo de 300 (Iván, 02/12/2026, AR2605828): al cambiar a rejilla, se pone su rollo.
            cambiar({...p,materialCristal,...(esRejilla(materialCristal)&&!esRejilla(p.materialCristal)?{rolloCristal:ROLLO_REJILLA}:{})});}}/></label>
          <label className="puerta-campo"><span>Material de saco</span><input aria-label="Material de saco" value={p.materialSaco} onChange={e=>set('materialSaco',e.target.value)}/></label>
          <Numero titulo="Rollo de saco (mm)" valor={p.rolloSaco||null} cambiar={v=>set('rolloSaco',v??0)}/>
          <Numero titulo="Margen de las marcas al borde (mm)" valor={p.margenMarcas} cambiar={v=>set('margenMarcas',v??0)}/>
        </div>}</fieldset>}
        {!sd&&!solo&&ver('otros')&&<>
        {ple&&<fieldset><legend>Empates · {resultado.empates.length?`tubos ${resultado.empates.join(', ')}`:'sin empate'}</legend><p className="puerta-ayuda">La propuesta usa el tubo más alto que cabe en el rollo y deja su entrada incorporada al paño inferior.</p><label className="puerta-casilla"><input type="checkbox" checked={p.apilable.empates===null} onChange={e=>cadena({empates:e.target.checked?null:resultado.empates})}/>Proponer según el rollo</label>{p.apilable.empates!==null&&<Lista medidas={false} titulo="Números de tubo para empate" valores={p.apilable.empates} cambiar={v=>cadena({empates:v})}/>}</fieldset>}
        {enr&&<EmpatesEnrollable p={p} cambiar={cambiar}/>}
        {aut&&<fieldset><legend>Empates</legend><div className="puerta-campos form-rejilla"><Lista titulo="Empates desde abajo del cuerpo (mm)" valores={p.autorreparable.empates} cambiar={v=>set('autorreparable',{...p.autorreparable,empates:v})}/></div></fieldset>}
        {aut&&<fieldset><legend>Autorreparable</legend><p className="puerta-ayuda">Dos entradas (F + 110 mm) × 210 mm. El cuerpo arranca en el rematado del saco y acaba 35 mm por encima del alto; se añaden 20 mm por empate.</p>
          <label className="puerta-casilla"><input type="checkbox" checked={Boolean(p.autorreparable.espaciadorCentral)} onChange={e=>set('autorreparable',{...p.autorreparable,espaciadorCentral:e.target.checked})}/>Espaciador central (líneas verticales en medio del dibujo)</label>
          <div className="puerta-campos form-rejilla"><Numero titulo="Rayas laterales a (mm del borde, según el pedido)" valor={p.autorreparable.distanciaEspaciador??10} cambiar={v=>set('autorreparable',{...p.autorreparable,distanciaEspaciador:v??0})}/></div></fieldset>}
        <label className="puerta-casilla"><input type="checkbox" checked={p.bolsillo} onChange={e=>set('bolsillo',e.target.checked)}/>Bolsillo · solo marcas, si lo pide el dibujo</label>
        {p.bolsillo&&<fieldset><legend>Posición del bolsillo según el dibujo · mm</legend><div className="puerta-campos form-rejilla">
          <Numero titulo="Distancia del bolsillo al borde (mm)" valor={p.medidasBolsillo.distancia||null} cambiar={v=>set('medidasBolsillo',{...p.medidasBolsillo,distancia:v??0})}/>
          <Numero titulo="Ancho del bolsillo (mm)" valor={p.medidasBolsillo.ancho||null} cambiar={v=>set('medidasBolsillo',{...p.medidasBolsillo,ancho:v??0})}/>
          <SegmentedField label="Lado del bolsillo por el revés" value={p.medidasBolsillo.lado==='izquierdo'?'Izquierdo':'Derecho'} options={['Izquierdo','Derecho']} onChange={v=>set('medidasBolsillo',{...p.medidasBolsillo,lado:v==='Izquierdo'?'izquierdo':'derecho'})}/>
          <Numero titulo="Altura superior del bolsillo desde el bajo terminado (mm)" valor={p.medidasBolsillo.altoSuperior??18} cambiar={v=>set('medidasBolsillo',{...p.medidasBolsillo,altoSuperior:v})}/>
          <button type="button" className="ghost-button" onClick={()=>set('medidasBolsillo',{...p.medidasBolsillo,altoSuperior:null})}>Usar altura propuesta</button>
        </div><p className="puerta-ayuda">Propuesta: 10 mm sobre el saco doblado + 170 mm de bolsillo = 180 mm. Puedes corregirla. Solo se marcan dos esquinas en L de 5 mm.</p></fieldset>}
        <label className="field puerta-campo puerta-campo-ancho"><span>Nota en el plano (opcional)</span><textarea aria-label="Nota en el plano" placeholder="Solo si queréis que salga en el plano" value={p.notaPlano??(enr?notaPlanoEnrollable(p):ple?notaPlanoApilable(p):'')} onChange={e=>set('notaPlano',e.target.value)}/></label>
        </>}
        {/* Una casilla para todo (Iván, 25/10/2026): modelo, medidas y ventanas se miran a la vez en el dibujo. */}
        <div className="puerta-cierre">
          <label className="puerta-casilla"><input type="checkbox" checked={p.confirmada&&(sd||p.ventanasConfirmadas)}
            onChange={e=>cambiar({...p,confirmada:e.target.checked,ventanasConfirmadas:sd||e.target.checked})}/>
            {sd?'Confirmado con el pedido: medidas de la lona':solo?'Confirmado con el pedido: modelo, frente y saco':`Confirmado con el dibujo: modelo, medidas y ${p.modelo==='PUERTAENR'&&!panoContinuoEnrollable(p)?'ventanal':'ventanas (o puerta ciega)'}`}</label>
        </div>
      </section>
      {/* Lo que falta, junto al alzado: se ve sin bajar hasta el final (Iván, 25/10/2026). */}
      <div className="puerta-derecha" ref={dibujoFluido}>
        {/* El dibujo y su conmutador Alzado/Corte van juntos: el conmutador en la cabecera, sin tapar el dibujo. */}
        <div className="puerta-dibujo">{vistas}<DibujoPuerta ver={derecha} corte={corte} puerta={p} cambiarTubo={tuboEt => cambiar({ ...p, tuboEt })} resultado={resultado} letra={letra} /></div>
        <section className="puerta-avisos panel panel-vidrio" aria-label="Comprobaciones de puerta">
          <h2>Qué falta o revisar <span>{textoPendientes(resultado.avisos.filter(a=>a.nivel==='error').length)}</span></h2>
          {resultado.avisos.length?<ul>{resultado.avisos.map((a,i)=><li key={i} className={a.nivel==='error'?'es-error':''}>{textoMedidasMm(a.texto)}</li>)}</ul>:<p>Todo listo: las medidas comprobadas son coherentes.</p>}
        </section>
      </div>
    </div>
    <SimuladorPuerta p={p}/>
    <details className="puerta-piezas panel panel-vidrio"><summary>Piezas calculadas · {resultado.piezas.reduce((s,p)=>s+p.cantidad,0)} piezas{resultado.alternativasSaco?' y alternativas de saco':''}</summary><table><thead><tr><th>Pieza</th><th>Corte (mm)</th><th>Material</th><th>Cantidad</th><th>Huecos</th></tr></thead><tbody>{[...resultado.piezas,...resultado.alternativasSaco?.entero??[]].map((x,i)=><tr key={i}><td>{x.nombre}</td><td>{num(x.ancho)} × {num(x.alto)}</td><td>{x.material}</td><td>{x.cantidad}</td><td>{x.huecos.length}</td></tr>)}</tbody></table>{resultado.alternativasSaco&&<p className="puerta-ayuda">El saco entero y el saco partido son alternativas de la misma pieza.</p>}</details>
  </>;
}
function EmpatesEnrollable({p,cambiar}:{p:Puerta;cambiar:(p:Puerta)=>void}) {
  const valores=p.enrollable.empates;
  const set=(empates:Puerta['enrollable']['empates'])=>cambiar({...p,enrollable:{...p.enrollable,empates}});
  const editar=(i:number,parche:Partial<Puerta['enrollable']['empates'][number]>)=>set(valores.map((v,j)=>i===j?{...v,...parche}:v));
  return <fieldset><legend>Empates de enrollable · {valores.length?'reparto del técnico':'propuesta según rollo'}</legend><p className="puerta-ayuda">Se aprovecha la entrada más alta que cabe en el rollo. Si no hay una entrada viable, unión horizontal de 20 mm. Puedes indicar otro reparto.</p>
    {valores.map((u,i)=><fieldset className="zona-interna" key={i}><legend>Empate {i+1}</legend><div className="puerta-campos form-rejilla">
      {!panoContinuoEnrollable(p)&&<SegmentedField label={`Paño de empate ${i+1}`} value={u.pano==='superior'?'Superior':'Inferior'} options={['Superior','Inferior']} onChange={v=>editar(i,{pano:v==='Superior'?'superior':'inferior',tubo:undefined})}/>}
      <SelectField label={`Tipo de unión ${i+1}`} value={u.tubo?.toString()??''} options={p.entradas.map((_,j)=>String(j+1))} allowEmpty emptyLabel="Horizontal · 20 mm" placeholder="Horizontal · 20 mm" optionLabel={v=>v?`En entrada ${v} · 75 mm`:'Horizontal · 20 mm'} onChange={v=>{
        const tubo=v?Number(v):undefined;
        const origen=u.pano==='superior'&&!panoContinuoEnrollable(p)?p.alto-p.enrollable.T-3.75:sacoPuerta(p).rematado;
        editar(i,tubo?{tubo,altura:p.entradas[tubo-1].altura-origen,solape:7.5}:{tubo:undefined,solape:2});
      }}/>
      <Numero titulo={`Altura desde el borde del paño · empate ${i+1}`} valor={u.altura} cambiar={v=>editar(i,{altura:v??0})}/>
      <button type="button" className="ghost-button" onClick={()=>set(valores.filter((_,j)=>i!==j))}>Quitar empate</button>
    </div></fieldset>)}
    <button type="button" className="ghost-button" onClick={()=>set([...valores,{pano:panoContinuoEnrollable(p)?'inferior':'superior',altura:0,solape:2}])}>Añadir empate manual</button>
    {valores.length>0&&<button type="button" className="ghost-button" onClick={()=>set([])}>Usar propuesta del rollo</button>}
  </fieldset>;
}
/**
 * Entradas de las apilables (Iván, 26/10/2026: «si tengo que poner cada recorte me mato; es una sí y otra no; los
 * recortes de los lados van siempre: pon un sí o no y listo»). Las cintas, una vez: la fila del dibujo desde la
 * izquierda (hasta el primer recorte, el recorte, hasta el siguiente…), y la derecha la pone la web. Cada tubo, en una
 * línea, con Cintas No/Sí; los huecos de los lados los pone siempre la web. Los huecos a mano, plegados.
 */
function EntradasApilable({p,cambiar}:{p:Puerta;cambiar:(p:Puerta)=>void}) {
  const centrales=(e:Entrada)=>e.huecos.filter(h=>h.x>1.01&&h.x+h.ancho<e.largo-1.01).map(h=>h.x);
  const conCintas=(e:Entrada)=>centrales(e).length>0;
  const primera=p.entradas.find(conCintas), xs=primera?centrales(primera):[];
  const tubos=p.entradas.flatMap((e,i)=>conCintas(e)?[i+1]:[]);
  const [texto,setTexto]=useState(''),[aviso,setAviso]=useState('');
  const huecos=(e:Entrada,cintas:boolean,posiciones=xs)=>huecosEntrada(e.largo,e.diametro,cintas?posiciones:[]);
  const leer=()=>{
    if(!texto.trim()) { setAviso(''); return; }
    const r=cintasDesdeFila(texto.trim().split(/[\s;]+/).map(x=>Number(x.replace(',','.'))),p.frente,12,'mm');
    if('error' in r) { setAviso(textoMedidasMm(r.error)); return; }
    // La primera vez, una sí y otra no empezando por el tubo de abajo; después, en los que ya las llevan.
    const ninguna=!tubos.length;
    cambiar({...p,entradas:p.entradas.map((e,i)=>({...e,huecos:huecos(e,ninguna?i%2===0:conCintas(e),r.xs)}))});
    setAviso(`Recortes a ${r.xs.map(num).join(', ')} mm${ninguna?' · puestos en los tubos 1, 3, 5…':''}.`);
  };
  const tubo=(i:number,parche:Partial<Entrada>,cintas=conCintas(p.entradas[i]))=>{
    if(cintas&&!xs.length) { setAviso('Escribe antes la fila de las cintas del dibujo.'); return; }
    cambiar({...p,entradas:p.entradas.map((e,j)=>{ if(j!==i) return e; const n={...e,...parche}; return {...n,huecos:huecos(n,cintas)}; })});
  };
  return <fieldset><legend>Entradas de tubo y cintas · {p.entradas.length} · {tubos.length?`cintas en los tubos ${tubos.join(', ')} a ${xs.map(num).join(', ')} mm`:<span className="puerta-falta">sin cintas todavía</span>}</legend>
    <label className="field puerta-campo puerta-campo-ancho"><span>Cintas del dibujo, desde la izquierda (mm)</span>
      <input aria-label="Cintas del dibujo" value={texto} placeholder="60 380 120 1540" onChange={e=>setTexto(e.target.value)}
        onBlur={leer} onKeyDown={e=>{ if(e.key==='Enter') leer(); }}/>
      <small>{aviso||'Como en el dibujo: hasta el primer recorte, el recorte (120), hasta el siguiente… Solo la mitad izquierda: la derecha la pone la web.'}</small></label>
    {p.entradas.map((e,i)=><div className="puerta-campos form-rejilla puerta-tubo-fila" key={i}>
      <span className="puerta-tubo-nombre">Tubo {i+1} · eje a {num(e.altura)} mm</span>
      <SegmentedField label={`Diámetro tubo ${i+1}`} value={`Ø${e.diametro} mm`} options={['Ø30 mm','Ø42 mm']} onChange={v=>{const d=v==='Ø30 mm'?30:42;tubo(i,{diametro:d,alto:d===42?13.5:12});}}/>
      <Numero titulo={`Largo entrada ${i+1} (mm)`} valor={e.largo} cambiar={v=>tubo(i,{largo:v??0})}/>
      <Numero titulo={`Alto entrada ${i+1} (mm)`} valor={e.alto} cambiar={v=>tubo(i,{alto:v??0})}/>
      <SegmentedField label={`Cintas tubo ${i+1}`} value={conCintas(e)?'Sí':'No'} options={['No','Sí']} onChange={v=>tubo(i,{},v==='Sí')}/>
    </div>)}
    <details><summary>Huecos a mano (solo excepciones)</summary>
      <p className="puerta-ayuda">Los de los lados y los de las cintas ya los pone la web. Si cambias el diámetro, el largo o las cintas de un tubo, sus huecos se vuelven a poner solos.</p>
      {p.entradas.map((e,i)=><fieldset className="zona-interna" key={i}><legend>Tubo {i+1} · {e.huecos.length} huecos</legend><Huecos huecos={e.huecos} cambiar={h=>cambiar({...p,entradas:p.entradas.map((x,j)=>j===i?{...x,huecos:h}:x)})}/></fieldset>)}
    </details>
  </fieldset>;
}
function SacoUtil({valor,cambiar,titulo='Saco útil del pedido (mm)',habituales=[80,110,120]}:{valor:number|null;cambiar:(n:number|null)=>void;titulo?:string;habituales?:number[]}) {
  return <div className="puerta-saco-util">
    <Numero unidad="mm" titulo={titulo} valor={valor} cambiar={cambiar}/>
    <div className="puerta-saco-rapido" role="group" aria-label={`${titulo}: medidas habituales`}>
      {habituales.map(mm=><button type="button" key={mm} className={`chip-3d ${valor===mm?'glass-chip-activo':''}`} aria-pressed={valor===mm} onClick={()=>cambiar(mm)}>{mm}</button>)}
    </div>
  </div>;
}
/** Doble saco: el interior sale del paño y el exterior es un envoltorio aparte (Iván, 19/11/2026, AR2605641). */
function AyudaDobleSaco({p}:{p:Puerta}) {
  const mm=(cm:number)=>(cm*10).toLocaleString('es-ES',{maximumFractionDigits:1});
  const interior=sacoApilable(p), env=envoltorioDobleSaco(p);
  return <p className="puerta-ayuda">El saco interior de {p.apilable.saco??80} queda rematado de {mm(interior.rematado)} mm: el paño empieza {mm(-bajoDobleSaco(p))} mm por debajo del bajo y lleva la solapa y los velcros. Envoltorio exterior de {env.util}{p.apilable.sacoExterior==null?' (interior + 50)':''}: tira lisa de (F − 60) × {mm(env.corte)} mm, centrada al ancho de la puerta.</p>;
}
/** Las E.T. de la enrollable con los tramos de la hoja (Iván, 26/10/2026): la web hace las sumas. */
function TramosET({p,cambiar}:{p:Puerta;cambiar:(p:Puerta)=>void}) {
  const [texto,setTexto]=useState(''),[aviso,setAviso]=useState('');
  const aplicar=()=>{
    if(!texto.trim()) { setAviso(''); return; }
    const r=ejesDesdeTramos(texto,p.alto,'mm');
    if('error' in r) { setAviso(textoMedidasMm(r.error)); return; }
    cambiar(conEntradasDePuerta(p,r.ejes.map((altura,i)=>({...(p.entradas[i]??{diametro:30 as const,largo:p.frente,alto:8,huecos:[]}),altura}))));
    setAviso(`Leído en mm: ${r.ejes.length} E.T. con el eje a ${r.ejes.map(num).join(', ')} mm desde abajo.`);
  };
  return <label className="field puerta-campo puerta-campo-ancho"><span>Tramos de las E.T. del dibujo, de abajo arriba (como en la hoja)</span>
    <input aria-label="Tramos de las E.T." value={texto} placeholder="600 710 600" onChange={e=>setTexto(e.target.value)}
      onBlur={aplicar} onKeyDown={e=>{ if(e.key==='Enter') aplicar(); }}/>
    <small>{aviso||'Del bajo al primer eje y de eje a eje, en mm. La web hace las sumas y pone el eje de cada E.T.; se corrigen en «Entradas de tubo».'}</small></label>;
}
function CadenaDibujo({p,cadena}:{p:Puerta;cadena:(parche:Partial<Puerta['apilable']>)=>void}) {
  const [texto,setTexto]=useState(''),[aviso,setAviso]=useState('');
  const inclinado=Boolean(p.apilable.sueloInclinado);
  const aplicar=()=>{
    if(!texto.trim()) { setAviso(''); return; }
    const c=leerCadena(texto,p.alto,'mm');
    if(!c) { setAviso('Escribe las cotas separadas por espacios, de abajo arriba.'); return; }
    // Con suelo inclinado el pie de cada lado es distinto: se pone a mano el del lado izquierdo.
    cadena(inclinado?{pasos:c.pasos,cabecera:c.cabecera}:{pie:c.pie,pasos:c.pasos,cabecera:c.cabecera});
    const total=c.pie+c.pasos.reduce((s,v)=>s+v,0)+c.cabecera;
    setAviso(`Leído en mm: ${inclinado?'':`pie ${num(c.pie)} · `}${c.pasos.length} pasos · cabecera ${num(c.cabecera)} mm · suma ${num(total)} mm.`);
  };
  return <label className="field puerta-campo puerta-campo-ancho"><span>Cadena del dibujo, de abajo arriba (como en la hoja, en mm)</span>
    <input aria-label="Cadena del dibujo" value={texto} placeholder="310 580 550 580 550 580 700" onChange={e=>setTexto(e.target.value)}
      onBlur={aplicar} onKeyDown={e=>{ if(e.key==='Enter') aplicar(); }}/>
    <small>{aviso||(inclinado?'Rellena los pasos y la cabecera; el pie izquierdo va en su campo.':'Rellena el pie, los pasos y la cabecera de una vez. Se pueden corregir debajo.')}</small></label>;
}
export function AcabadoSaco({ p, cambiar }: { p: Puerta; cambiar: (p: Puerta) => void }) {
  // El saco amarillo/negro se corta de LAC900 amarillo y las franjas negras se pintan después (Iván, 01/12/2026).
  const negro = 'LAC900 NEGRO', diagonales = 'Amarillo con franjas negras';
  const material = p.materialSaco.trim().toUpperCase();
  const acabado = p.sacoDiagonalesAmarillas ? diagonales
    : material === MATERIAL_SACO_AMARILLO ? 'Amarillo' : material === negro ? 'Negro' : 'Personalizado';
  const opciones = ['Negro', 'Amarillo', diagonales];
  if (acabado === 'Personalizado') opciones.push(acabado);
  return <SelectField label="Acabado del saco" value={acabado} options={opciones} onChange={v=>{
    if (v === acabado || v === 'Personalizado') return;
    const amarillo = v === 'Amarillo' || v === diagonales;
    cambiar({ ...p, materialSaco: amarillo ? MATERIAL_SACO_AMARILLO : negro,
      rolloSaco: amarillo ? 300 : p.rolloSaco, sacoDiagonalesAmarillas: v === diagonales });
  }}/>;
}

const nombreTramoEntreTubos = (tubos: number[], tramo: number) =>
  tramo < tubos.length ? `Entre tubo ${tramo} y ${tramo + 1} · ${num(n2(tubos[tramo] - tubos[tramo - 1]))} mm`
    : `Tramo ${tramo} fuera de la cadena`;

export function VentanalesEntreTubos({ p, cambiar }: { p: Puerta; cambiar: (p: Puerta) => void }) {
  const a = p.apilable;
  const tubos = alturasTubos(p);
  const ventanales = a.ventanales ?? [];
  const margen = a.margenVentanales ?? ventanales[0]?.margen ?? 0;
  const tramos = [...new Set([...tubos.slice(1).map((_, i) => i + 1), ...ventanales.map(v => v.tramo)])].sort((a, b) => a - b);
  const poner = (parche: Partial<Puerta['apilable']>) => cambiar({ ...p, apilable: { ...a, ...parche } });
  const marcar = (tramo: number, activo: boolean) => {
    const resto = ventanales.filter(v => v.tramo !== tramo);
    if (activo) resto.push({ tramo, margen });
    poner({ margenVentanales: margen, ventanales: resto.sort((a, b) => a.tramo - b.tramo) });
  };
  return <fieldset><legend>Ventanales corridos</legend>
    <p className="puerta-ayuda">Marca los tramos que llevan ventanal. El margen se mide a cada lado.</p>
    <div className="puerta-campos form-rejilla">
      <Numero titulo="Margen común (mm)" valor={margen || null} cambiar={m => {
        const comun = m ?? 0;
        poner({ margenVentanales: comun, ventanales: ventanales.map(v => v.margen === margen ? { ...v, margen: comun } : v) });
      }}/>
    </div>
    {tramos.length > 0 ? <div className="puerta-tramos-ventanal">
      {tramos.map(tramo => <label className="puerta-casilla" key={tramo}>
        <input type="checkbox" name="tramosVentanal" value={tramo} checked={ventanales.some(v => v.tramo === tramo)}
          onChange={e => marcar(tramo, e.currentTarget.checked)}/>
        {nombreTramoEntreTubos(tubos, tramo)}
      </label>)}
    </div> : <p className="puerta-ayuda">Añade los tubos en «E.T.» para poder marcar los tramos.</p>}
    {ventanales.length > 0 && <div className="puerta-campos form-rejilla">
      {ventanales.map((v, i) => <Numero key={v.tramo} titulo={`Margen lateral ventanal del tramo ${v.tramo} (mm)`} valor={v.margen}
        cambiar={m => poner({ margenVentanales: margen, ventanales: ventanales.map((otro, j) => i === j ? { ...otro, margen: m ?? 0 } : otro) })}/>)}
    </div>}
  </fieldset>;
}

/**
 * Ventanas de las apilables como vienen en la hoja (Iván, 26/10/2026: «no es cómodo, y me pide la medida desde abajo,
 * que a nosotros no nos la dan»): en qué tramo, entre qué tubos, van; a cuánto del borde izquierdo; ancho y alto. Se
 * centran en el tramo. Varias iguales seguidas, de una vez, con su separación. Los radios, comunes a todas.
 */
export function VentanasEntreTubos({p,cambiar}:{p:Puerta;cambiar:(p:Puerta)=>void}) {
  const tubos=p.modelo==='PUERTAENR'?p.entradas.map(e=>e.altura):alturasTubos(p), tramos=tubos.slice(1).map((_,i)=>i+1);
  const nombreTramo=(t:number)=>nombreTramoEntreTubos(tubos,t);
  const [nueva,setNueva]=useState({tramo:0,x:0,ancho:0,alto:0,cuantas:1,separacion:0});
  const radio=p.ventanas[0]?.radio??2, radioCristal=p.ventanas[0]?.radioCristal??4;
  const poner=(ventanas:Ventana[])=>cambiar({...p,ventanas});
  const cambiarVentana=(i:number,parche:Partial<Ventana>)=>poner(p.ventanas.map((v,j)=>{
    if(j!==i) return v;
    const w={...v,...parche};
    return w.tramo?{...w,y:yEnTramo(p,w.tramo,w.alto)??w.y}:w;
  }));
  const tramoNueva=nueva.tramo||tramos[0]||0;
  const puedeAñadir=tramoNueva>0&&nueva.ancho>0&&nueva.alto>0&&Number.isInteger(nueva.cuantas)&&nueva.cuantas>=1&&nueva.cuantas<=20;
  const añadir=()=>{
    const y=yEnTramo(p,tramoNueva,nueva.alto); if(y===null) return;
    poner([...p.ventanas,...Array.from({length:nueva.cuantas},(_,i)=>({x:n2(nueva.x+i*(nueva.ancho+nueva.separacion)),y,ancho:nueva.ancho,alto:nueva.alto,radio,radioCristal,tramo:tramoNueva}))]);
  };
  const opciones=tramos.map(String);
  return <fieldset><legend>Ventanas · {p.ventanas.length||'ninguna'}</legend>
    <p className="puerta-ayuda">Como en la hoja: el tramo entre tubos donde va, la distancia desde la izquierda, el ancho y el alto; la web la centra en el tramo. Cristal = hueco + 40 mm.</p>
    {!tramos.length&&<p className="puerta-ayuda puerta-falta">Pon antes los tubos o las E.T.: los tramos salen de sus ejes.</p>}
    {p.ventanas.map((v,i)=><div className="puerta-campos form-rejilla puerta-ventana-fila" key={i}>
      {v.tramo
        ? <SelectField label={`Tramo ventana ${i+1}`} value={String(v.tramo??'')} options={opciones} optionLabel={t=>nombreTramo(Number(t))} onChange={t=>cambiarVentana(i,{tramo:Number(t)})}/>
        : <Numero titulo={`Desde abajo ventana ${i+1} (mm)`} valor={v.y} cambiar={y=>cambiarVentana(i,{y:y??0})}/>}
      <Numero titulo={`Desde izquierda ventana ${i+1} (mm)`} valor={v.x} cambiar={x=>cambiarVentana(i,{x:x??0})}/>
      <Numero titulo={`Ancho ventana ${i+1} (mm)`} valor={v.ancho||null} cambiar={a=>cambiarVentana(i,{ancho:a??0})}/>
      <Numero titulo={`Alto ventana ${i+1} (mm)`} valor={v.alto||null} cambiar={a=>cambiarVentana(i,{alto:a??0})}/>
      <button type="button" className="ghost-button" onClick={()=>poner(p.ventanas.filter((_,j)=>j!==i))}>Quitar</button>
    </div>)}
    <fieldset><legend>Añadir ventanas</legend><div className="puerta-campos form-rejilla">
      <SelectField label="Tramo de la ventana" value={String(tramoNueva||'')} options={opciones} optionLabel={t=>nombreTramo(Number(t))} onChange={t=>setNueva({...nueva,tramo:Number(t)})}/>
      <Numero titulo="Desde la izquierda, la primera (mm)" valor={nueva.x} cambiar={v=>setNueva({...nueva,x:v??0})}/>
      <Numero titulo="Ancho de la ventana (mm)" valor={nueva.ancho||null} cambiar={v=>setNueva({...nueva,ancho:v??0})}/>
      <Numero titulo="Alto de la ventana (mm)" valor={nueva.alto||null} cambiar={v=>setNueva({...nueva,alto:v??0})}/>
      <Numero titulo="Cuántas iguales seguidas" unidad="cantidad" valor={nueva.cuantas} cambiar={v=>setNueva({...nueva,cuantas:v??1})}/>
      <Numero titulo="Separación entre ellas (mm)" valor={nueva.separacion} cambiar={v=>setNueva({...nueva,separacion:v??0})}/>
      <button type="button" className="ghost-button" disabled={!puedeAñadir} onClick={añadir}>Añadir</button>
    </div></fieldset>
    {p.ventanas.length>0&&<div className="puerta-campos form-rejilla">
      <Numero titulo="Radio del hueco, todas (mm)" valor={radio} cambiar={r=>poner(p.ventanas.map(v=>({...v,radio:r??0})))}/>
      <Numero titulo="Radio del cristal, todas (mm)" valor={radioCristal} cambiar={r=>poner(p.ventanas.map(v=>({...v,radioCristal:r??0})))}/>
    </div>}
  </fieldset>;
}
const n2=(v:number)=>Math.round(v*100)/100;
function FilasVentanas({cambiar}:{cambiar:(v:Ventana[])=>void}) {
  const [fila,setFila]=useState({x:0,y:0,ancho:0,alto:0,columnas:1,pilar:0});
  const campos=[['x','Desde la izquierda, la primera'],['y','Desde abajo'],['ancho','Ancho de la ventana'],['alto','Alto de la ventana'],['columnas','Cuántas iguales seguidas'],['pilar','Separación entre ellas']] as const;
  return <fieldset><legend>Añadir ventanas</legend><div className="puerta-campos form-rejilla">{campos.map(([k,titulo])=><Numero key={k} titulo={titulo} unidad={k==='columnas'?'cantidad':'cm'} valor={fila[k]} cambiar={v=>setFila({...fila,[k]:v??0})}/>)}<button type="button" className="ghost-button" disabled={!Number.isInteger(fila.columnas)||fila.columnas<1||fila.columnas>20} onClick={()=>cambiar(Array.from({length:fila.columnas},(_,i)=>({x:fila.x+i*(fila.ancho+fila.pilar),y:fila.y,ancho:fila.ancho,alto:fila.alto,radio:2,radioCristal:4})))}>Añadir</button></div></fieldset>;
}
const NOMBRES = { puertas: 'Puertas', cortinas: 'Cortinas', systemdock: 'System Dock' } as const;
const hoy = () => new Date().toISOString().slice(0, 10);
const nuevaLona = (): Puerta => ({ ...nuevaPuerta('SYSTEMDOCK'), material: REGLAS_SYSTEM_DOCK.material, color: REGLAS_SYSTEM_DOCK.color, rollo: REGLAS_SYSTEM_DOCK.rollo, ventanasConfirmadas: true });
const pedidoVacio = (producto: 'puertas' | 'systemdock' | 'cortinas', origen?:Puerta): PedidoPantallaPuertas => ({ schemaVersion: 1, kind: 'puertas', orderCode: '', cabecera: { cliente: '', fecha: hoy() }, elementos: [{ id: 'puerta-1', input: producto === 'systemdock' ? nuevaLona() : producto === 'cortinas' ? nuevaCortina(origen?.modelo !== 'CORTINASINRIEL') : origen?otraPuertaDelCliente(origen):nuevaPuerta() }] });
const tieneDatos = (p: PedidoPantallaPuertas) => Boolean(p.orderCode.trim() || p.cabecera.cliente.trim() || p.elementos.some(e => e.input.frente || e.input.alto || e.input.of));

export function PuertasView({ controlRef, producto = 'puertas', activo, onResumenChange, usuario, notify, askForConfirmation, accionesDestino, accionesVisibles = true, pedidoGuardadoSolicitado, pedidoRpsSolicitado, onGuardado, onVerGuardado, modeloInicialSolicitado }: {
  modeloInicialSolicitado?: {id:number;modelo:Exclude<ModeloPuerta,'SYSTEMDOCK'>;cliente?:string;tipo?:string}|null;
  producto?: 'puertas' | 'systemdock' | 'cortinas';
  /** Para limpiar esta pantalla desde la portada. */
  controlRef?: React.RefObject<ControlPedido | null>;
  activo: boolean;
  onResumenChange: (r: ResumenPedido) => void;
  usuario: string;
  notify: Notify;
  askForConfirmation: AskForConfirmation;
  /** Donde van «Limpiar» y «Guardar para revisión»: la barra de arriba, como en toldos y remolques. */
  accionesDestino?: HTMLElement | null;
  accionesVisibles?: boolean;
  /** «Corregir» o «Reutilizar datos» de un pedido guardado (Pedidos). */
  pedidoGuardadoSolicitado?: { id: number; pedido: PedidoPuertasGuardado; modo: ModoCargaPuertas } | null;
  /** «Buscar pedido» con un pedido de puertas de RPS. */
  pedidoRpsSolicitado?: { id: number; numero: string; rps: PuertasRps } | null;
  /** Tras «Guardar para revisión»: Pedidos vuelve a leer sus listas. */
  onGuardado?: () => void;
  /** Tras «Guardar»: abre el pedido en su ficha, como si se entrara de nuevo (Iván, 26/11/2026). */
  onVerGuardado?: (orderCode: string, limpiar: () => void) => void;
}) {
  const sd = producto === 'systemdock';
  const nombre = NOMBRES[producto];
  const [pedido, setPedido] = useState<PedidoPantallaPuertas>(() => pedidoVacio(producto));
  const abrigo=pedido.elementos.every(e=>e.input.modelo==='ABRIGO');
  const sacos=pedido.elementos.length>0&&pedido.elementos.every(e=>e.input.modelo==='SACOARENA');
  const formularioGuardado = useRef(leerFormularioGuardado('puertas'));
  const [fotoGuardada, setFotoGuardada] = useState<string | null>(() => leerFormularioGuardado('puertas'));
  const seguimiento = useSeguimiento(pedido);
  /** Hay algo escrito que se perdería: un pedido recién abierto, o igual que el guardado, se vuelve a traer. */
  const hayTrabajo = useCallback(() => tieneDatos(pedido) && !seguimiento.sinTocar()
    && JSON.stringify(pedido) !== formularioGuardado.current, [pedido, seguimiento]);
  const [indice, setIndice] = useState(0);
  const elementoFluido=useContenidoFluido(String(indice));
  const vistaCorte = useVistaCortePuertas(pedido, activo);
  const cambiarLargo = (clave: string, metros: number | null) => setPedido(p => ({
    ...p, largosRollo: ponerLargoRollo(p.largosRollo, clave, metros),
  }));
  const flujo = useFlujoCorte({ pedido, usuario, notify, askForConfirmation, activo });
  const [derecha, setDerecha] = useState<'alzado' | 'realista' | 'corte'>('alzado');
  const [guardando, setGuardando] = useState(false);
  const [trayendo, setTrayendo] = useState(false);
  const [editandoCodigo, setEditandoCodigo] = useState<string | null>(null);
  const [cadVersion, setCadVersion] = useState(0);
  const [vistaPreviaAbierta, setVistaPreviaAbierta] = useState(false);
  const [vistaPreviaTab, setVistaPreviaTab] = useState<'cad' | 'corte'>('cad');
  const vistaPreviaRef = useRef<HTMLButtonElement>(null);
  const vistaPreviaDialogRef = useRef<HTMLDivElement>(null);
  const espacio = useRef<HTMLDivElement>(null);
  const codigoNormal = (v: string) => v.replace(/[.\s]/g, '').trim().toUpperCase();
  const enEdicion = Boolean(editandoCodigo && codigoNormal(pedido.orderCode) === codigoNormal(editandoCodigo));

  useEffect(() => {
    if (!vistaPreviaAbierta) return;
    const focusFrame = requestAnimationFrame(() => vistaPreviaDialogRef.current?.querySelector<HTMLElement>('.pdf-carousel, button')?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setVistaPreviaAbierta(false);
      requestAnimationFrame(() => vistaPreviaRef.current?.focus());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(focusFrame);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [vistaPreviaAbierta]);
  useLayoutEffect(() => {
    const zona = espacio.current;
    if (!zona) return;
    // Solo cambia el encuadre de la pantalla: el alzado compartido con el plano conserva sus medidas.
    const encuadrar = () => {
      const svg = zona.querySelector<SVGSVGElement>('.puerta-alzado > svg');
      if (!svg) return;
      const caja = svg.getBBox();
      if (!(caja.width > 0 && caja.height > 0)) return;
      const margen = Math.max(caja.width, caja.height) * .012;
      svg.setAttribute('viewBox', `${caja.x - margen} ${caja.y - margen} ${caja.width + 2 * margen} ${caja.height + 2 * margen}`);
    };
    const ajustarAlto = () => {
      const cabecera = document.querySelector('.cabecera')?.getBoundingClientRect().bottom ?? 64;
      const dibujo = zona.querySelector('.puerta-alzado, .puerta-corte-resumen');
      if (!dibujo) return;
      zona.style.setProperty('--puerta-techo', `${cabecera + 12}px`);
      const techo = Math.max(cabecera + 12, dibujo.getBoundingClientRect().top);
      // Respeta también el espacio bajo el editor: al final de página el sticky termina en su contenedor.
      const pie = Math.max(12, document.documentElement.scrollHeight - zona.getBoundingClientRect().bottom - window.scrollY);
      zona.style.setProperty('--puerta-alto', `${Math.max(240, window.innerHeight - techo - pie)}px`);
    };
    encuadrar();
    ajustarAlto();
    const cambios = new MutationObserver(() => { encuadrar(); ajustarAlto(); });
    cambios.observe(zona, { childList: true, subtree: true });
    window.addEventListener('scroll', ajustarAlto, { passive: true });
    window.addEventListener('resize', ajustarAlto);
    return () => {
      cambios.disconnect();
      window.removeEventListener('scroll', ajustarAlto);
      window.removeEventListener('resize', ajustarAlto);
    };
  }, [pedido, indice, derecha]);
  const ultimoSolicitado = useRef<number | null>(null);
  const ultimoModelo = useRef<number|null>(null);
  useEffect(()=>{
    if(!modeloInicialSolicitado||ultimoModelo.current===modeloInicialSolicitado.id)return;
    ultimoModelo.current=modeloInicialSolicitado.id;
    void (async()=>{
      if(hayTrabajo()&&await askForConfirmation({title:`¿Empezar otro pedido de ${nombre}?`,message:'Se perderá el que tienes a medias.',confirmLabel:'Empezar pedido',cancelLabel:'Conservar formulario',tone:'warning'})!=='confirm')return;
      const ficha=modeloInicialSolicitado.cliente?fichaPorId(modeloInicialSolicitado.cliente):undefined;
      setEditandoCodigo(null);
      const { modelo, tipo } = modeloInicialSolicitado;
      const input = esCortina({ modelo }) ? nuevaCortina(modelo === 'CORTINARIEL')
        : ficha && tipo ? nuevaPuertaDeCliente(ficha.id, tipo) : nuevaPuerta(modelo);
      seguimiento.alCargar();
      setPedido({...pedidoVacio(producto),...(ficha?{cabecera:cabeceraInicialPuertas(ficha,hoy())}:{}),elementos:[{id:uid(),input}]});
      setIndice(0);
    })();
  },[modeloInicialSolicitado,hayTrabajo,seguimiento,askForConfirmation,producto,nombre]);
  useEffect(() => { onResumenChange({ numero: pedido.orderCode, elementos: tieneDatos(pedido) ? pedido.elementos.length : 0, cliente: pedido.cabecera.cliente }); }, [pedido, onResumenChange]);

  useEffect(() => {
    if (!pedidoGuardadoSolicitado || productoDeElementos(pedidoGuardadoSolicitado.pedido.elementos) !== producto || ultimoSolicitado.current === pedidoGuardadoSolicitado.id) return;
    ultimoSolicitado.current = pedidoGuardadoSolicitado.id;
    const { pedido: guardado, modo } = pedidoGuardadoSolicitado;
    void (async () => {
      if ((modo === 'reutilizar' ? hayTrabajo() : debePreguntarAlCorregir(pedido.orderCode, guardado.orderCode, hayTrabajo())) && await askForConfirmation({ title: `¿Abrir ${guardado.orderCode}?`,
        message: `Se perderá lo que tienes ahora en ${nombre}.`, confirmLabel: 'Abrir pedido', cancelLabel: 'Conservar pantalla', tone: 'warning' }) !== 'confirm') return;
      const cargado = pedidoDesdeGuardado(guardado, modo, hoy());
      const foto = apuntarFormularioGuardado('puertas', modo === 'corregir' ? JSON.stringify(cargado) : null);
      formularioGuardado.current = foto;
      setFotoGuardada(foto);
      setEditandoCodigo(modo === 'corregir' ? guardado.orderCode : null);
      seguimiento.alCargar();
      setPedido(cargado);
      setIndice(0);
      notify(modo === 'corregir' ? 'Cambia lo que necesites y pulsa «Guardar».' : 'Cambia el número y las OF si es un pedido nuevo.',
        { tone: 'info', title: modo === 'corregir' ? `Editando ${guardado.orderCode}` : `Datos de ${guardado.orderCode} cargados` });
    })();
  }, [pedidoGuardadoSolicitado, pedido, hayTrabajo, seguimiento, askForConfirmation, notify, producto, nombre]);

  const cargarDeRps = useCallback((rps: PuertasRps, numero: string) => {
    setEditandoCodigo(null);
    seguimiento.alCargar();
    setPedido(pedidoDesdeRps(rps, numero, hoy()));
    setIndice(0);
    const n = rps.puertas.length;
    const lonas = n > 0 && rps.puertas.every(p => p.modelo === 'SYSTEMDOCK' || esCortina(p));
    // Lo que RPS no aclara va en su lista, una cosa por línea.
    const extra = rps.avisos.length ? { details: rps.avisos } : {};
    if(n>0&&rps.puertas.every(p=>p.modelo==='ABRIGO')){
      notify('Revisa las medidas con el pedido.',{tone:'success',title:'Abrigo de Portanova cargado',...extra});
      return;
    }
    if(n>0&&rps.puertas.every(p=>p.modelo==='SACOARENA')) {
      notify('Revisa las medidas con el pedido.',{tone:'success',title:`${n} ${n===1?'saco traído':'sacos traídos'} de RPS`,...extra});
      return;
    }
    notify(`Revisa ${lonas ? 'las medidas con el pedido' : 'modelo y medidas con el dibujo del cliente'}.`,
      { tone: 'success', title: `${n} ${lonas ? (n === 1 ? 'lona traída' : 'lonas traídas') : n === 1 ? 'puerta traída' : 'puertas traídas'} de RPS`, ...extra });
  }, [notify, seguimiento]);
  const ultimoRps = useRef<number | null>(null);
  useEffect(() => {
    if (!pedidoRpsSolicitado || productoDeElementos(pedidoRpsSolicitado.rps.puertas.map(input => ({ input }))) !== producto || ultimoRps.current === pedidoRpsSolicitado.id) return;
    ultimoRps.current = pedidoRpsSolicitado.id;
    const { numero, rps } = pedidoRpsSolicitado;
    void (async () => {
      if (hayTrabajo() && await askForConfirmation({ title: `¿Abrir ${numero}?`,
        message: `Se perderá lo que tienes ahora en ${nombre}.`, confirmLabel: 'Abrir pedido', cancelLabel: 'Conservar pantalla', tone: 'warning' }) !== 'confirm') return;
      cargarDeRps(rps, numero);
    })();
  }, [pedidoRpsSolicitado, hayTrabajo, askForConfirmation, cargarDeRps, producto, nombre]);


  const cabecera = (cambios: Partial<PedidoPantallaPuertas['cabecera']>) => setPedido({ ...pedido, cabecera: { ...pedido.cabecera, ...cambios } });

  // El pedido en RPS (solo lectura): si existe un borrador de puertas para ese número, ofrece abrirlo antes.
  async function traerDeRps() {
    setTrayendo(true);
    try {
      const borrador = await leerBorradorPuertas(pedido.orderCode);
      if (borrador) {
        const eleccion = await askForConfirmation({
          title: `${borrador.orderCode} tiene un borrador`,
          message: 'Sigue con él o empieza con los datos de RPS.',
          confirmLabel: 'Abrir borrador',
          alternativeLabel: 'Traer de RPS',
          alternativeTone: 'neutral',
          cancelLabel: 'Cancelar',
          tone: 'warning',
        });
        if (eleccion === 'cancel' || eleccion === 'dismiss') return;
        if (eleccion === 'confirm') {
          // Puertas, Cortinas y System Dock comparten los borradores: cada uno se abre en su pantalla.
          const suyo = productoDeElementos(borrador.contenido.pedido.elementos);
          if (suyo !== producto) {
            const donde = NOMBRES[suyo];
            notify(`Entra en ${donde}, escribe el número y pulsa «Traer de RPS».`, { tone: 'warning', title: `Ese borrador es de ${donde}` });
            return;
          }
          setEditandoCodigo(null);
          seguimiento.alCargar();
          setPedido(borrador.contenido.pedido);
          setIndice(0);
          notify(borrador.orderCode, { tone: 'info', title: 'Borrador abierto' });
          return;
        }
      }
      const respuesta = await conTarea('Buscando el pedido en RPS', pedido.orderCode.trim(), () => fetch(`/api/puertas/rps-pedido?numero=${encodeURIComponent(pedido.orderCode.trim())}`));
      const datos = await respuesta.json().catch(() => ({})) as { error?: string; pedido?: PuertasRps | null };
      if (!respuesta.ok) throw new Error(datos.error || 'No se pudo consultar RPS.');
      if (!datos.pedido) { notify('Comprueba el número.', { tone: 'warning', title: 'Ese pedido no está en RPS' }); return; }
      const { cliente, fecha, puertas } = datos.pedido;
      if (esPedidoMixto(puertas.map(input => ({ input })))) {
        notify('Lleva puertas y System Dock juntos. Escríbelo a mano, cada cosa en su pantalla.', { tone: 'warning', title: 'No se ha traído el pedido' });
        return;
      }
      if (puertas.length && productoDeElementos(puertas.map(input => ({ input }))) !== producto) {
        notify('Ábrelo con «Buscar pedido» en la página principal.', { tone: 'warning', title: 'Este pedido es de otro producto' });
        return;
      }
      const sinPuertas = !pedido.elementos.some(e => e.input.frente || e.input.alto || e.input.of);
      if (puertas.length && sinPuertas) { cargarDeRps(datos.pedido, pedido.orderCode); return; }
      if (puertas.length && pedido.elementos.some(e => !esCortina(e.input) && fichaDePuerta(e.input).id !== fichaPorCodigo(cliente.codigo).id)) {
        if (await askForConfirmation({title:'El pedido es de otro cliente',message:'Se cambia el formulario por lo de RPS, con las reglas de ese cliente. Se pierde lo que tienes escrito.',confirmLabel:'Traer pedido',cancelLabel:'Conservar formulario',tone:'warning'}) === 'confirm') cargarDeRps(datos.pedido,pedido.orderCode);
        return;
      }
      cabecera({ cliente: cliente.nombre, fecha: fecha || pedido.cabecera.fecha, clienteRps: { codigo: cliente.codigo, nombre: cliente.nombre } });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo consultar RPS.', { tone: 'error' });
    } finally {
      setTrayendo(false);
    }
  }

  async function guardar(regenerar = false) {
    if (!usuario) { notify('Elige quién eres en «Soy» antes de guardar.', { tone: 'warning' }); return; }
    if (!pedido.orderCode.trim()) { notify('Indica el número de pedido para guardar.', { tone: 'warning' }); return; }
    setGuardando(true);
    try {
      const resultado = regenerar
        ? await guardarPuertasParaRevision({ pedido, usuario, preguntar: askForConfirmation, notify, regenerar: true })
        : await guardarPuertas({ pedido, usuario, enEdicion, preguntar: askForConfirmation, notify });
      if (resultado.ok) {
        onGuardado?.();
        void flujo.refrescar();
        setCadVersion((v) => v + 1);
        const foto = apuntarFormularioGuardado('puertas', JSON.stringify(pedido));
        formularioGuardado.current = foto;
        setFotoGuardada(foto);
        if (regenerar) {
          setEditandoCodigo(resultado.review?.orderCode ?? pedido.orderCode);
        } else {
          const limpiar = () => {
            setEditandoCodigo(null);
            setPedido(pedidoVacio(producto, pedido.elementos[0]?.input));
            setIndice(0);
          };
          if (onVerGuardado) onVerGuardado(resultado.review?.orderCode ?? pedido.orderCode, limpiar);
          else limpiar();
        }
      }
    } catch {
      notify('No se pudo guardar el pedido.', { tone: 'error' });
    } finally {
      setGuardando(false);
    }
  }

  async function guardarBorrador(): Promise<boolean> {
    const numero = pedido.orderCode.trim();
    if (!numero) { notify('Indica el número de pedido para guardar el borrador.', { tone: 'warning', title: 'Falta el número' }); return false; }
    if (!usuario) { notify('Elige quién eres en «Soy» antes de guardar el borrador.', { tone: 'warning' }); return false; }
    setGuardando(true);
    try {
      const resultado = await guardarBorradorPuertas({ numero, pedido, usuario, confirmar: askForConfirmation });
      if (!resultado.ok) {
        if (resultado.mensaje) notify(resultado.mensaje, { tone: 'error' });
        return false;
      }
      onGuardado?.();
      setEditandoCodigo(null);
      setPedido(pedidoVacio(producto, pedido.elementos[0]?.input));
      setIndice(0);
      notify(resultado.borrador.orderCode, { tone: 'success', title: 'Borrador guardado' });
      return true;
    } finally {
      setGuardando(false);
    }
  }

  function vaciar() {
    setEditandoCodigo(null);
    seguimiento.marcarTocado();
    setPedido(pedidoVacio(producto, pedido.elementos[0]?.input));
    setIndice(0);
  }

  useEffect(() => {
    if (!controlRef) return undefined;
    controlRef.current = {
      hayDatos: () => tieneDatos(pedido),
      sinTocar: () => !hayTrabajo(),
      alInteractuar: seguimiento.alInteractuar,
      limpiar: () => {
        vaciar();
        return () => {
          seguimiento.marcarTocado();
          setPedido(pedido);
          setEditandoCodigo(editandoCodigo);
          setIndice(indice);
        };
      },
    };
    return () => { controlRef.current = null; };
  });

  async function limpiar() {
    if (hayTrabajo() && await askForConfirmation({ title: '¿Limpiar la pantalla?', message: 'Se borra lo que has escrito. Lo guardado no cambia.',
      confirmLabel: 'Limpiar', cancelLabel: 'Conservar', tone: 'warning' }) !== 'confirm') return;
    vaciar();
    notify('Listo para un pedido nuevo.', { tone: 'success', title: 'Pantalla limpia' });
  }

  const faltaCorte = faltaParaAbrir(pedido);
  const motivoBorrador = enEdicion
    ? 'El pedido ya existe. Usa «Guardar».'
    : trayendo
      ? 'Espera a que se cargue el pedido.'
      : !pedido.orderCode.trim()
        ? 'Escribe el número de pedido.'
        : undefined;
  const motivoAbrirCorte = !pedidoValido(pedido.orderCode)
    ? 'Escribe un número de pedido válido.'
    : !flujo.hayPlano && flujo.paso.paso === 'sin-flujo'
      ? 'No hay corte disponible.'
      : !flujo.hayPlano && flujo.paso.paso === 'incompleto'
        ? flujo.paso.motivo
        : undefined;
  const motivoRegenerar = faltaCorte ?? undefined;

  const acciones = (
    <OrderActions hidden={!accionesVisibles}>
      <button ref={vistaPreviaRef} className="ghost-button" type="button" disabled={guardando || flujo.ocupado}
        onClick={() => { setVistaPreviaTab(pedidoValido(pedido.orderCode) ? 'cad' : 'corte'); setVistaPreviaAbierta(true); }}>
        <Eye aria-hidden="true" />Vista previa
      </button>
      <MenuOpcionesPedido
        corte={flujo}
        ocupado={guardando || flujo.ocupado}
        motivoBorrador={motivoBorrador}
        motivoRegenerar={motivoRegenerar}
        guardarBorrador={guardarBorrador}
        regenerar={() => guardar(true)}
        limpiar={limpiar}
      />
      <button aria-busy={flujo.ocupado} type="button" className="ghost-button" disabled={guardando || flujo.ocupado || Boolean(motivoAbrirCorte)}
        title={motivoAbrirCorte} onClick={() => void flujo.abrir()}>
        <FolderOpen aria-hidden="true" />{flujo.ocupado ? 'Abriendo…' : 'Abrir corte'}
      </button>
      <button type="button" className="primary-button" disabled={guardando || flujo.ocupado || !pedido.orderCode.trim()} aria-busy={guardando}
        title={!pedido.orderCode.trim() ? 'Escribe el número de pedido.' : undefined} onClick={() => void guardar()}>
        <Save aria-hidden="true" />{guardando ? 'Guardando…' : 'Guardar'}
      </button>
    </OrderActions>
  );

  const cerrarVistaPrevia = () => {
    setVistaPreviaAbierta(false);
    requestAnimationFrame(() => vistaPreviaRef.current?.focus());
  };

  const accionesModal = (
    <>
      <div className="orders-scope tira-3d glass-chip" role="group" aria-label="Contenido de la vista previa">
        <button type="button" className={vistaPreviaTab === 'cad' ? 'pestana-activa' : undefined} aria-pressed={vistaPreviaTab === 'cad'} onClick={() => setVistaPreviaTab('cad')}>Dibujo CAD</button>
        <button type="button" className={vistaPreviaTab === 'corte' ? 'pestana-activa' : undefined} aria-pressed={vistaPreviaTab === 'corte'} onClick={() => setVistaPreviaTab('corte')}>Corte calculado</button>
      </div>
      <button className="icon-button" type="button" onClick={cerrarVistaPrevia} aria-label="Cerrar vista previa"><X aria-hidden="true" /></button>
    </>
  );

  const piezaActiva = pedido.elementos[indice].input;
  const conRealista = admiteRealista(piezaActiva), ladoDerecho = derecha === 'realista' && !conRealista ? 'alzado' : derecha;
  const cortinaActiva = esCortina(piezaActiva);
  const soloCortinas = pedido.elementos.every(e => esCortina(e.input));
  const nombrePieza = abrigo ? 'pieza' : sd || cortinaActiva ? 'lona' : sacos ? 'saco' : 'puerta';
  const fechaId = useId();
  const anadirPieza = (input: Puerta) => {
    setPedido({ ...pedido, elementos: [...pedido.elementos, { id: uid(), input }] });
    setIndice(pedido.elementos.length);
  };
  return <div ref={espacio} className={`puertas-pantalla puerta-editor${sd?' systemdock-pantalla':''}${cortinaActiva?' puerta-editor-cortina':''}`} onKeyDown={avanzarConIntro}>
    {accionesDestino ? createPortal(acciones, accionesDestino) : acciones}
    <section className="puerta-cabecera order-header panel rem-cabecera"><div className="order-header-group order-header-general"><h3>Datos del pedido</h3><div className="order-header-grid">
      <div className="puerta-pedido"><label className="field puerta-campo"><span>Número de pedido</span><input aria-label={`Número de pedido de ${nombre}`} value={pedido.orderCode} placeholder="AR2600000" onChange={e=>setPedido({...pedido,orderCode:e.target.value})}/></label>
      <button aria-busy={trayendo} type="button" className="ghost-button" disabled={trayendo || !pedido.orderCode.trim()} onClick={() => void traerDeRps()}>{trayendo ? 'Consultando…' : 'Traer de RPS'}</button>
      </div><label className="field puerta-campo"><span>Cliente</span><input aria-label={`Cliente de ${nombre}`} value={pedido.cabecera.cliente.replace(/DISTRIBUCIONS INDUSTRIALS SANTA PAU,?\s*S\.?L\.?/g,'Santa Pau').replace(/SANTA PAU/g,'Santa Pau').replace(/FABRICADOS LA SELVA PUERTAS LUZ,?\s*S\.?L\.?/g,'Puertas Luz').replace(/BELTS VIGO,?\s*S\.?L\.?/g,'Belts Vigo').replace(/ARAUJO/g,'Araujo').replace(/PORTANOVA/g,'Portanova')} onChange={e=>cabecera({cliente:e.target.value,clienteRps:undefined})}/></label>
      <div className="field puerta-campo"><label htmlFor={fechaId}>Fecha</label><SelectorFecha id={fechaId} aria-label={`Fecha del pedido de ${nombre}`} value={pedido.cabecera.fecha} onChange={fecha => cabecera({ fecha })} /></div>
    </div></div>
    </section>
    <div className={`puerta-selector${cortinaActiva ? ' puerta-selector-cortina' : ''}`}>
      <div className="tira-3d" role="group" aria-label={sd || cortinaActiva ? 'Lonas del pedido' : sacos ? 'Sacos del pedido' : 'Puertas del pedido'}>
        {pedido.elementos.map((e,i)=><button type="button" key={e.id} className={`pestana ${indice===i?'pestana-activa':''}`}
          aria-pressed={indice===i} onClick={()=>setIndice(i)}>{e.input.abrigo?.parte ?? (e.input.modelo==='SYSTEMDOCK'||esCortina(e.input)?'Lona':e.input.modelo==='SACOARENA'?'Saco':'Puerta')} {i+1} · {e.input.of||'SIN OF'}</button>)}
      </div>
      <button className="ghost-button" type="button" onClick={()=>anadirPieza(sd ? nuevaLona() : cortinaActiva
        ? nuevaCortina(piezaActiva.modelo === 'CORTINARIEL') : otraPuertaDelCliente(pedido.elementos[0].input))}>
        {!cortinaActiva && <Plus size={16}/>}Añadir {nombrePieza}
      </button>
      {cortinaActiva && piezaActiva.cortina && <button className="ghost-button" type="button"
        onClick={()=>anadirPieza({ ...espejoCortina(piezaActiva), confirmada: false })}>Añadir lona en espejo</button>}
      {pedido.elementos.length > 1 && <button className="ghost-button" type="button" onClick={()=>{
        setPedido({...pedido,elementos:pedido.elementos.filter((_,i)=>i!==indice)});
        setIndice(Math.max(0,indice-1));
      }}>{!cortinaActiva && <Trash2 size={16}/>}Quitar {nombrePieza}</button>}
    </div>
    {/* El conmutador va dentro de la columna del dibujo y lo acompaña al bajar por el formulario. */}
    <div className="puerta-espacio" ref={elementoFluido}><Configurar key={pedido.elementos[indice].id} p={pedido.elementos[indice].input} cambiar={p=>setPedido({...pedido,elementos:pedido.elementos.map((e,i)=>i===indice?{...e,input:p}:e)})} corte={<CorteResumen vista={vistaCorte} largos={pedido.largosRollo} cambiarLargo={cambiarLargo} enCm={soloCortinas}/>} derecha={ladoDerecho} letra={awningLetter(indice)}
      vistas={<div className="tira-3d puerta-vistas" role="group" aria-label="Ver junto al configurador">{(conRealista?['alzado','realista','corte'] as const:['alzado','corte'] as const).map(v=><button type="button" key={v} className={`pestana ${ladoDerecho===v?'pestana-activa':''}`} aria-pressed={ladoDerecho===v} onClick={()=>setDerecha(v)}>{v==='alzado'?'Alzado':v==='realista'?'Realista':'Corte'}</button>)}</div>}/></div>
    {vistaPreviaAbierta && (
      <div ref={vistaPreviaDialogRef} className="pdf-preview-backdrop" role="dialog" aria-modal="true" aria-label="Vista previa del planteamiento">
        <div className="pdf-preview-window" data-fluido="">
          {vistaPreviaTab === 'cad' ? (
            <CadPaginasPuertas
              orderCode={pedido.orderCode.trim()}
              version={String(cadVersion)}
              desactualizadoLocal={enEdicion && JSON.stringify(pedido) !== fotoGuardada}
              motivoLocal="Has cambiado datos del formulario después de generar el DWG."
              onActualizarCorte={usuario && !faltaCorte ? () => guardar(true) : undefined}
              actualizando={guardando}
              enModal
              heading={<strong>Vista previa del planteamiento</strong>}
              actions={accionesModal}
            />
          ) : (
            <div className="pdf-carousel">
              <div className="pdf-carousel-toolbar">
                <div className="pdf-carousel-heading"><strong>Vista previa del planteamiento</strong></div>
                <div className="pdf-carousel-actions">{accionesModal}</div>
              </div>
              <div className="pdf-carousel-stage puerta-modal-corte">
                <CorteResumen vista={vistaCorte} largos={pedido.largosRollo} cambiarLargo={cambiarLargo} enCm={soloCortinas} />
              </div>
            </div>
          )}
        </div>
      </div>
    )}
  </div>;
}

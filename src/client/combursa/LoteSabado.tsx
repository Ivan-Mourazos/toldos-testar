import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { abrirCorteDwg } from '../abrirCorte';
import { NotificationCenter, useNotifications } from '../components/NotificationCenter';
import { SelectorFecha } from '../components/SelectorFecha';
import { VistaCorte } from './VistaCorte';
import { HojaCortador } from './HojaCortador';
import { PaletsLote } from './PaletsLote';
import type { NuevaLineaManual } from './LineaManual';
import type { Lote } from './tipos';

// La entrega puede caer cualquier día (Iván, 10/12/2026): se parte de hoy.
function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const numero = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 });
type Manual = { id: string; referencia: string; descripcion: string; cantidad: number; of: string };

export default function LoteSabado({ onCerrar }: { onCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [vista, setVista] = useState<'lineas' | 'corte' | 'papel'>('lineas');
  const [suelto, setSuelto] = useState(false);
  const [pedido, setPedido] = useState('');
  const [fecha, setFecha] = useState(hoy);
  const [sueltas, setSueltas] = useState<Record<string, boolean>>({});
  // El palet lo pone el técnico a mano, del correo de Producción (Iván, 28/10/2026).
  const [palets, setPalets] = useState<Record<string, number>>({});
  // Líneas metidas a mano (Iván, 10/12/2026): se suman a las de RPS o, si RPS falla, van solas.
  const [manuales, setManuales] = useState<Manual[]>([]);
  const [sinRps, setSinRps] = useState(false);
  const [lote, setLote] = useState<Lote | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const [envio, setEnvio] = useState('');
  const n = useNotifications();
  useEffect(() => { dialogo.current?.showModal(); }, []);
  const usuario = () => localStorage.getItem('toldos-testar-usuario') || '';
  const invalidar = () => { setAbierto(false); setConfirmado(false); setEnvio(''); };
  const descartar = async () => !manuales.length || await n.askForConfirmation({
    title: '¿Descartar las líneas a mano?',
    message: 'Se pierden las líneas que has añadido y sus palets.',
    confirmLabel: 'Descartar líneas', tone: 'warning',
  }) === 'confirm';
  // Con el corte ya enviado no hay nada que perder.
  const cerrar = async () => { if (envio || await descartar()) onCerrar(); };
  const cambiar = async (modo: boolean, numeroPedido = '') => {
    if (!await descartar()) return;
    setSuelto(modo); setPedido(numeroPedido); setError(''); setVista('lineas');
    setLote(null); setSueltas({}); setPalets({}); setManuales([]); setSinRps(false); invalidar();
  };
  const origen = (soloManual: boolean) => suelto ? { pedido } : { fecha, sinRps: soloManual };
  const post = async (accion: string, opciones = sueltas, porLinea = palets, lineas = manuales, soloManual = sinRps) => {
    const body = JSON.stringify({ ...origen(soloManual), sueltas: opciones, palets: porLinea, manuales: lineas, savedBy: usuario() });
    const { ok, datos } = await fetch(`/api/assa/lote/${accion}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
      .then(async respuesta => ({ ok: respuesta.ok, datos: await respuesta.json() }))
      .catch(error => {
        if (!suelto) throw error;
        throw new Error('No se recibió la respuesta del pedido. Comprueba la conexión y vuelve a intentarlo.');
      });
    if (!ok) throw new Error(datos.error || (suelto ? 'No se pudo preparar el pedido. Revisa el número y las líneas.' : 'No se pudo preparar el lote.'));
    return datos;
  };
  const cargar = async (opciones = sueltas, porLinea = palets, lineas = manuales, soloManual = sinRps) => {
    setVista('lineas'); setOcupado(true); setError(''); invalidar();
    const aplicar = () => { setSueltas(opciones); setPalets(porLinea); setManuales(lineas); setSinRps(soloManual); };
    if (!suelto) aplicar();
    try {
      const datos = await post('vista', opciones, porLinea, lineas, soloManual) as Lote;
      if (suelto) { aplicar(); setPedido(datos.pedido!); }
      setLote(datos);
    } catch (e) {
      if (!suelto) setLote(null);
      setError(e instanceof Error ? e.message : suelto ? 'No se pudo cargar el pedido. Vuelve a intentarlo.' : 'No se pudo leer RPS.');
    } finally { setOcupado(false); }
  };
  const abrir = async () => {
    setOcupado(true); setConfirmado(false); setEnvio('');
    try {
      const ok = await abrirCorteDwg({ ruta: '/api/assa/lote/borrador', orderCode: lote!.nombre,
        cuerpo: { ...origen(sinRps), sueltas, palets, manuales }, usuario: usuario(), preguntar: n.askForConfirmation, notify: n.notify });
      setAbierto(ok);
    } finally { setOcupado(false); }
  };
  const confirmar = async () => {
    setOcupado(true); setError('');
    try { await post('confirmar'); setConfirmado(true); n.notify('Corte confirmado. Ya puedes enviar la prueba.', { tone: 'success' }); }
    catch (e) { setConfirmado(false); setError(e instanceof Error ? e.message : 'No se pudo confirmar.'); }
    finally { setOcupado(false); }
  };
  const enviar = async () => {
    setOcupado(true); setError('');
    try { const datos = await post('enviar'); setEnvio(datos.ruta); }
    catch (e) { setConfirmado(false); setError(e instanceof Error ? e.message : 'No se pudo enviar.'); }
    finally { setOcupado(false); }
  };
  const validas = lote ? lote.lineas.length - lote.aMano : 0;
  const anadirManual = (l: NuevaLineaManual) => {
    const id = crypto.randomUUID();
    void cargar(sueltas, { ...palets, [`manual-${id}`]: l.palet },
      [...manuales, { id, referencia: l.referencia, descripcion: l.descripcion, cantidad: l.cantidad, of: l.of }]);
  };
  const quitarManual = (l: Lote['lineas'][number]) => {
    const resto = { ...palets };
    delete resto[l.IDOrderLine];
    void cargar(sueltas, resto, manuales.filter(m => `manual-${m.id}` !== l.IDOrderLine));
  };
  // Al poner el palet en una línea, las del mismo pedido que aún no lo tienen van al mismo; luego se cambian una a una.
  const conPalet = (l: Lote['lineas'][number], v: number | null) => {
    const siguiente = { ...palets };
    if (v == null || !Number.isInteger(v) || v < 1 || v > 99) { delete siguiente[l.IDOrderLine]; return siguiente; }
    siguiente[l.IDOrderLine] = v;
    if (lote?.paletsOficina) return siguiente;
    for (const o of lote?.lineas ?? []) if (o.CodOrder === l.CodOrder && siguiente[o.IDOrderLine] === undefined) siguiente[o.IDOrderLine] = v;
    return siguiente;
  };
  return createPortal(<>
    <dialog ref={dialogo} className="combursa-dialogo" aria-labelledby="combursa-titulo" onCancel={e => { e.preventDefault(); if (!ocupado) void cerrar(); }}>
      <div className="combursa-pagina">
        <header className="glass-header combursa-cabecera">
          <div><span className="combursa-cliente">COMBURSA · ASSA ABLOY</span><h1 id="combursa-titulo">{lote?.nombre ?? (suelto ? 'Pedido suelto' : 'Lote de entrega')}</h1></div>
          <nav className="combursa-vistas tira-3d" aria-label="Modo de preparación">
            {['Lote de entrega', 'Pedido suelto'].map((titulo, i) => {
              const modo = i === 1;
              return <button key={titulo} type="button" disabled={ocupado} aria-pressed={suelto === modo}
                className={suelto === modo ? 'pestana-activa' : undefined}
                onClick={() => { if (modo !== suelto) void cambiar(modo); }}>{titulo}</button>;
            })}
          </nav>
          <button className="ghost-button" type="button" disabled={ocupado} onClick={() => void cerrar()}><ArrowLeft size={16} aria-hidden="true" /> Volver</button>
        </header>
        <form className="glass-panel combursa-fecha" onSubmit={e => { e.preventDefault(); if (!ocupado && !(suelto && lote)) void cargar(sueltas, palets, manuales, false); }}>
          {suelto ? <>
            <label className="form-campo"><span>Número de pedido</span>
              <input value={pedido} placeholder="AR.26.06013" autoComplete="off" disabled={ocupado}
                onChange={e => void cambiar(true, e.target.value)} />
            </label>
            {!lote && <button className="ghost-button" type="submit" disabled={ocupado} aria-busy={ocupado}>{ocupado ? 'Preparando…' : 'Empezar pedido'}</button>}
          </> : <>
          <div className="form-campo"><label htmlFor="combursa-fecha">Fecha de entrega</label><SelectorFecha id="combursa-fecha" value={fecha} disabled={ocupado} required onChange={valor => { setFecha(valor); setLote(null); setSueltas({}); setPalets({}); setManuales([]); setSinRps(false); invalidar(); }} /></div>
          <button className="ghost-button" type="submit" disabled={ocupado} aria-busy={ocupado}>{ocupado ? 'Preparando…' : 'Leer lote de RPS'}</button>
          </>}
          {lote && <dl className="combursa-resumen">
            {!suelto && <div><dt>Pedidos</dt><dd>{new Set(lote.lineas.filter(l => !l.manual).map(l => l.CodOrder)).size}</dd></div>}
            <div><dt>Líneas</dt><dd>{lote.lineas.length}</dd></div>
            <div><dt>Unidades</dt><dd>{numero(lote.totalUnidades)}</dd></div>
            <div><dt>Validadas</dt><dd>{validas}</dd></div>
            <div><dt>A mano</dt><dd>{lote.aMano}</dd></div>
          </dl>}
        </form>
        {error && <div role="alert" className="combursa-aviso">{error}
          {!suelto && !lote && !sinRps && <p>Si RPS no responde, puedes preparar el lote metiendo las líneas a mano.
            <button type="button" className="ghost-button" disabled={ocupado} onClick={() => void cargar(sueltas, palets, manuales, true)}>Seguir sin RPS</button></p>}
        </div>}
        {lote ? <>
          <nav className="combursa-vistas tira-3d" aria-label={suelto ? 'Vistas del pedido' : 'Vistas del lote'}>
            <button type="button" className={vista === 'lineas' ? 'pestana-activa' : undefined} aria-pressed={vista === 'lineas'} onClick={() => setVista('lineas')}>Palets</button>
            <button type="button" className={vista === 'corte' ? 'pestana-activa' : undefined} aria-pressed={vista === 'corte'} onClick={() => setVista('corte')}>Dibujos · {lote.programas.length}</button>
            <button type="button" className={vista === 'papel' ? 'pestana-activa' : undefined} aria-pressed={vista === 'papel'} onClick={() => setVista('papel')}>Papel del cortador</button>
          </nav>
          <div className="combursa-contenido" aria-busy={ocupado}>
          {vista === 'lineas' && <PaletsLote lote={lote} ocupado={ocupado} sueltas={sueltas}
            onPalet={(linea, palet) => void cargar(sueltas, conPalet(linea, palet))}
            onSueltas={(codigo, suelta) => void cargar({ ...sueltas, [codigo]: suelta })}
            onAnadirManual={anadirManual} onQuitarManual={quitarManual} />}
          {vista === 'corte' && (lote.programas.length ? <VistaCorte programas={lote.programas} /> : <p className="combursa-ayuda">No hay programas de corte para estas líneas.</p>)}
          {vista === 'papel' && (lote.cortador.length ? <HojaCortador lote={lote} /> : <p className="combursa-ayuda">No hay cantidades para imprimir.</p>)}
          </div>
          <footer className="glass-panel combursa-acciones">
            <div><strong>{envio ? 'Prueba enviada' : confirmado ? 'Corte confirmado' : abierto ? 'Revisa el DWG y confirma el corte' : !lote.paletsCompletos ? 'Asigna los palets para preparar el corte' : !lote.programas.length ? 'No hay líneas para cortar' : !lote.dwgDisponible ? 'ODA no está disponible para preparar el DWG' : 'Revisa las líneas y los dibujos'}</strong><small>{envio || lote.avisos[0] || `Destino de prueba: ${lote.destino}`}</small></div>
            <button type="button" className="ghost-button" disabled={ocupado || !lote.programas.length || !lote.dwgDisponible || !lote.paletsCompletos} onClick={() => void abrir()}>Abrir corte</button>
            <button type="button" className="ghost-button" disabled={ocupado || !abierto} onClick={() => void confirmar()}>Confirmar corte</button>
            <button type="button" className="primary-button" disabled={ocupado || !confirmado || Boolean(envio)} onClick={() => void enviar()}>Enviar prueba al bot</button>
          </footer>
        </> : suelto ? null : <div className="glass-panel combursa-vacio"><CalendarDays size={30} aria-hidden="true" /><h2>Prepara la próxima entrega</h2><p>Elige la fecha de entrega para ver los pedidos, las cantidades y sus OF.</p></div>}
      </div>
    </dialog>
    <NotificationCenter toasts={n.toasts} dialog={n.dialog} onDismissToast={n.dismissToast} onResolveDialog={n.resolveDialog} />
  </>, document.getElementById('root')!);
}

import { useEffect, useId, useRef, useState } from 'react';
import { CortesDelPlano, type CorteDelPlanoCliente } from './CortesDelPlano';
import type { Notify } from './NotificationCenter';

interface Candidato {
  id: string;
  nombre: string;
  carpeta: string;
  fecha: string;
  valido: boolean;
  usable: boolean;
  motivo: string;
  avisos?: string[];
  coincide: boolean;
  sha256: string;
  vista?: CorteDelPlanoCliente[];
}

interface ResultadoBusqueda {
  candidatos: Candidato[];
  ultimaCopia: Candidato | null;
  carpetasInaccesibles: string[];
  escrituraActivada: boolean;
}

export function TablaCandidatos({ candidatos, elegido, guardando, elegir }: {
  candidatos: Candidato[];
  elegido?: string;
  guardando: boolean;
  elegir: (candidato: Candidato) => void;
}) {
  const grupo = useId();
  return <table className="buscar-plano-tabla">
    <thead><tr><th>Archivo</th><th>Carpeta</th><th>Fecha</th><th>¿Sirve para el corte?</th></tr></thead>
    <tbody>{candidatos.map(c => {
      const carpeta = grupo + '-carpeta-' + c.id;
      return <tr key={c.id}>
        <td><label><input type="radio" name={grupo} checked={elegido === c.id} aria-describedby={carpeta} disabled={guardando}
          onChange={() => elegir(c)} />{c.nombre}</label></td>
        <td id={carpeta}>{c.carpeta}</td><td>{new Date(c.fecha).toLocaleString('es-ES')}</td>
        <td>{c.valido ? c.coincide ? 'Sí · mismo corte' : 'Sí' : 'No'}</td>
      </tr>;
    })}</tbody>
  </table>;
}

export function BuscarPlanoToldos({ ruta, filename, usuario, notify, cerrar, actualizado }: {
  ruta: string; filename: string; usuario: string; notify: Notify; cerrar: () => void; actualizado: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const [lista, setLista] = useState<ResultadoBusqueda | null>(null);
  const [elegido, setElegido] = useState<Candidato | null>(null);
  const [vista, setVista] = useState<Candidato | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const consulta = ruta + '?plano=' + encodeURIComponent(filename);

  useEffect(() => { dialogo.current?.showModal(); }, []);
  useEffect(() => {
    const control = new AbortController();
    fetch(consulta, { signal: control.signal }).then(async r => {
      const datos = await r.json();
      if (!r.ok) throw new Error(datos.error || 'No se pudo buscar el plano.');
      setLista(datos);
    }).catch(e => { if (!control.signal.aborted) setError(e.message); });
    return () => control.abort();
  }, [consulta]);

  const id = elegido?.id;
  useEffect(() => {
    if (!id) return;
    const control = new AbortController();
    fetch(consulta + '&vista=' + encodeURIComponent(id), { signal: control.signal }).then(async r => {
      const datos = await r.json() as ResultadoBusqueda & { error?: string };
      const candidato = datos.ultimaCopia ?? datos.candidatos?.[0];
      if (!r.ok || !candidato) throw new Error(datos.error || 'El archivo ha cambiado. Cierra la ventana y vuelve a buscarlo.');
      setVista(candidato);
    }).catch(e => { if (!control.signal.aborted) setError(e.message); });
    return () => control.abort();
  }, [consulta, id]);

  const seleccionado = vista?.id === id ? vista : null;
  function elegir(candidato: Candidato) {
    setError('');
    setElegido(candidato);
  }
  async function usar() {
    if (!seleccionado?.usable || guardando || !usuario || !lista?.escrituraActivada) return;
    setGuardando(true);
    try {
      const respuesta = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plano: filename, usuario, id: seleccionado.id, sha256: seleccionado.sha256 }) });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.error || 'No se pudo guardar la copia del plano.');
      const aviso = datos.faltanPlanos ? 'Plano recuperado. Faltan otros planos del corte.'
        : datos.requiereRevision ? 'Plano recuperado. Devuelve las OF a revisión en CoordinaOT.' : 'Plano recuperado.';
      notify(aviso, { tone: datos.requiereRevision || datos.faltanPlanos ? 'warning' : 'success' });
      actualizado();
      cerrar();
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar la copia del plano.'); }
    finally { setGuardando(false); }
  }

  return <dialog ref={dialogo} className="destino-entrega buscar-plano-toldos bloque-3d" aria-labelledby={titulo}
    onCancel={e => { if (guardando) e.preventDefault(); else cerrar(); }}>
    <h2 id={titulo}>Buscar plano</h2>
    <div className="buscar-plano-contenido">
      <p>{filename}</p>
      {error && <p role="alert">{error}</p>}
      {lista ? <>
        {lista.carpetasInaccesibles.length > 0 && <p role="status">No se han podido consultar todas las carpetas.</p>}
        {lista.candidatos.length > 0
          ? <TablaCandidatos candidatos={lista.candidatos} elegido={id} guardando={guardando} elegir={elegir} />
          : <p>No se han encontrado planos para este pedido.</p>}
        {lista.ultimaCopia && <button type="button" className="accion-plano-texto" disabled={guardando}
          onClick={() => lista.ultimaCopia && elegir(lista.ultimaCopia)}>Recuperar la última copia</button>}
        {elegido && <section aria-label="Vista previa del corte">
          <h3>{elegido.nombre}</h3>
          {seleccionado ? <>
            {seleccionado.motivo && <p>{seleccionado.motivo}</p>}
            {seleccionado.avisos?.map(aviso => <p key={aviso} role="status">{aviso}</p>)}
            {Boolean(seleccionado.vista?.length) && <CortesDelPlano cortes={seleccionado.vista ?? []} />}
          </> : !error && <p role="status">Leyendo el plano…</p>}
        </section>}
      </> : !error && <p role="status">Buscando en las carpetas del pedido…</p>}
    </div>
    <footer>
      <button type="button" className="accion-plano-texto" disabled={guardando} onClick={cerrar}>Cerrar</button>
      {elegido && <button type="button" className="primary-button boton-3d" aria-busy={guardando} onClick={() => void usar()}
        disabled={guardando || !usuario || !lista?.escrituraActivada || !seleccionado?.usable}
        title={seleccionado?.motivo || (!usuario ? 'Elige quién eres en «Soy».' : !lista?.escrituraActivada ? 'La escritura del corte no está activada.' : undefined)}>
        {guardando ? 'Guardando…' : 'Usar este ' + elegido.nombre.split('.').at(-1)?.toUpperCase()}
      </button>}
    </footer>
  </dialog>;
}

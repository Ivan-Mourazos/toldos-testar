import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { LARGO_MAXIMO, REVISOR, type AccionPendiente, type Pendiente } from '../../estadoModelos/tipos.ts';
import { controlLabel } from '../components/controlLabels';
import { enMinuscula, gruposModelos, porRevisar, textoEstado, textoPendientes, type FilaModelo, type FiltroModelos } from './lista';
import type { EstadoModelosCliente } from './useEstadoModelos';
import '../coordina/estado-modelos.css';

const FILTROS: [FiltroModelos, string][] = [['pendientes', 'Con algo pendiente'], ['todos', 'Todos'], ['listos', 'Listos']];
const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString('es-ES');

/** Qué falta en cada modelo y sus respuestas (diseño del 30/12/2026). */
export function EstadoModelosView({ datos, usuario, modeloInicial }: { datos: EstadoModelosCliente; usuario: string; modeloInicial?: string }) {
  const { estado, error, cargar } = datos;
  const [filtro, setFiltro] = useState<FiltroModelos>('pendientes');
  const [busqueda, setBusqueda] = useState('');
  const [abiertos, setAbiertos] = useState<string[]>(modeloInicial ? [modeloInicial] : []);
  const pagina = useRef<HTMLDivElement>(null);
  const llevado = useRef(false);

  // Se llega desde la marca de un modelo: se enseña ese, ya desplegado.
  useEffect(() => {
    if (!estado || !modeloInicial || llevado.current) return;
    llevado.current = true;
    const fila = pagina.current?.querySelector<HTMLButtonElement>(`[data-modelo="${CSS.escape(modeloInicial)}"]`);
    fila?.scrollIntoView({ block: 'start' });
    fila?.focus({ preventScroll: true });
  }, [estado, modeloInicial]);

  if (!estado) return <div className="estado-modelos">{error
    ? <div role="alert" className="estado-modelos-aviso"><p>{error}</p><button type="button" className="ghost-button" onClick={() => void cargar()}>Reintentar</button></div>
    : <p role="status">Leyendo la lista…</p>}</div>;

  const revisor = usuario === REVISOR;
  const sinRevisar = porRevisar(estado.pendientes).length;
  // Al revisar la última respuesta, la lista «por revisar» se queda vacía: se vuelve a la de siempre.
  const vista: FiltroModelos = filtro === 'por-revisar' && !sinRevisar ? 'pendientes' : filtro;
  const grupos = gruposModelos(estado.pendientes, vista, busqueda);
  const alternar = (id: string) => setAbiertos((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  return <div ref={pagina} className="estado-modelos">
    <p className="estado-modelos-intro">Lo que falta por saber o por hacer en cada modelo. Las respuestas no cambian ningún cálculo hasta que se revisan y se programan.</p>
    {estado.ilegible && <p role="alert" className="estado-modelos-aviso">No se han podido leer las respuestas guardadas. Se ve la lista de partida y no se puede guardar nada hasta arreglarlo.</p>}
    <div className="estado-modelos-barra">
      <div className="orders-scope tira-3d glass-chip" role="group" aria-label="Qué modelos se ven">
        {FILTROS.map(([valor, texto]) => <button key={valor} type="button" className={vista === valor ? 'pestana-activa' : undefined} aria-pressed={vista === valor} onClick={() => setFiltro(valor)}>{texto}</button>)}
        {revisor && sinRevisar > 0 && <button type="button" className={vista === 'por-revisar' ? 'pestana-activa' : undefined} aria-pressed={vista === 'por-revisar'}
          onClick={() => { setFiltro('por-revisar'); setAbiertos((a) => [...new Set([...a, ...porRevisar(estado.pendientes).map((p) => p.modelo)])]); }}>{sinRevisar === 1 ? '1 respuesta por revisar' : `${sinRevisar} respuestas por revisar`}</button>}
      </div>
      <label className="cat-buscar"><Search size={17} aria-hidden="true" /><input type="search" aria-label="Buscar modelo" placeholder="Buscar modelo…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></label>
    </div>
    {grupos.length ? grupos.map((grupo) => <section key={grupo.producto} aria-label={grupo.producto}>
      <h3 className="cat-sec">{grupo.producto}</h3>
      <ul className="estado-modelos-lista">
        {grupo.filas.map((fila) => <Modelo key={fila.id} fila={fila} abierto={abiertos.includes(fila.id)} alternar={() => alternar(fila.id)}
          datos={datos} usuario={usuario} revisor={revisor} bloqueado={Boolean(estado.ilegible)} />)}
      </ul>
    </section>) : <p className="cat-vacio" role="status">{busqueda.trim() ? 'No hay modelos con ese nombre en esta lista.' : 'No hay nada en esta lista.'}</p>}
  </div>;
}

type Comun = { datos: EstadoModelosCliente; usuario: string; revisor: boolean; bloqueado: boolean };

function Modelo({ fila, abierto, alternar, ...comun }: Comun & { fila: FilaModelo; abierto: boolean; alternar: () => void }) {
  const [apuntando, setApuntando] = useState(false);
  const resumen = [fila.enEstudio && 'En estudio', fila.vivas.length ? textoPendientes(fila.vivas.length) : !fila.enEstudio && 'Listo'].filter(Boolean).join(' · ');
  const idPanel = `estado-${fila.id.replace(/\W+/g, '-')}`;
  return <li>
    <button type="button" className="estado-modelo" data-modelo={fila.id} aria-expanded={abierto} aria-controls={abierto ? idPanel : undefined} onClick={alternar}>
      <ChevronRight size={16} aria-hidden="true" /><strong>{fila.nombre}</strong><span>{resumen}</span>
    </button>
    {abierto && <div id={idPanel} className="estado-modelo-panel">
      {fila.vivas.length > 0 && <ol>{fila.vivas.map((p) => <Cosa key={p.id} p={p} {...comun} />)}</ol>}
      {apuntando
        ? <NuevaDudaForm modelo={fila.id} {...comun} alCerrar={() => setApuntando(false)} />
        : <button type="button" className="ghost-button" disabled={comun.bloqueado || !comun.usuario} onClick={() => setApuntando(true)}>Apuntar una duda</button>}
      {fila.cerradas.length > 0 && <details className="estado-cerradas"><summary>Cerradas ({fila.cerradas.length})</summary><ul>{fila.cerradas.map((p) => <Cosa key={p.id} p={p} {...comun} />)}</ul></details>}
    </div>}
  </li>;
}

/** Guarda y enseña el fallo sin perder lo escrito. */
function useGuardar() {
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState('');
  async function guardar(accion: () => Promise<unknown>, alAcabar?: () => void) {
    setGuardando(true);
    setFallo('');
    try { await accion(); alAcabar?.(); } catch (e) { setFallo((e as Error).message); } finally { setGuardando(false); }
  }
  return { guardando, fallo, guardar };
}

function Cosa({ p, datos, usuario, revisor, bloqueado }: Comun & { p: Pendiente }) {
  const [abierto, setAbierto] = useState<'responder' | 'devolver' | null>(null);
  const [texto, setTexto] = useState('');
  const { guardando, fallo, guardar } = useGuardar();
  const parado = bloqueado || guardando || !usuario;
  const hacer = (accion: AccionPendiente, extra: { texto?: string; nota?: string } = {}) =>
    guardar(() => datos.cambiar(p.id, { accion, version: p.version, usuario, ...extra }), () => { setAbierto(null); setTexto(''); });
  const abrir = (cual: 'responder' | 'devolver') => {
    setAbierto(cual);
    setTexto(cual === 'responder' ? p.respuesta?.texto ?? '' : '');
  };
  const cierre = p.cerrada && ` el ${fechaCorta(p.cerrada.fecha)}${p.cerrada.como ? `: ${p.cerrada.como}` : ''}`;
  const dato = [`${textoEstado(p)}${cierre ?? ''}`, p.creada && `Apuntada por ${controlLabel(p.creada.por)} el ${fechaCorta(p.creada.fecha)}`].filter(Boolean).join(' · ');
  const sePuedeResponder = p.tipo === 'duda' && (p.estado === 'abierta' || p.estado === 'contestada');

  return <li className="estado-cosa">
    <p className="estado-cosa-pregunta">{p.pregunta}</p>
    {dato && <p className="estado-cosa-dato">{dato}</p>}
    {p.mientras && p.estado !== 'cerrada' && <p className="estado-cosa-dato">Mientras tanto: {enMinuscula(p.mientras)}</p>}
    {p.nota && p.estado === 'abierta' && <p className="estado-cosa-nota"><strong>Se vuelve a preguntar:</strong> {p.nota}</p>}
    {p.respuesta && <blockquote className="estado-respuesta"><p>{p.respuesta.texto}</p>
      <footer>Lo apuntó {controlLabel(p.respuesta.por)} el {fechaCorta(p.respuesta.fecha)}</footer></blockquote>}

    {abierto === null && <div className="estado-acciones">
      {sePuedeResponder && <button type="button" className="ghost-button" disabled={parado} onClick={() => abrir('responder')}>{p.estado === 'contestada' ? 'Cambiar la respuesta' : 'Responder'}</button>}
      {revisor && p.estado === 'contestada' && <button type="button" className="ghost-button" disabled={parado} onClick={() => void hacer('aprobar')}>Dar por buena</button>}
      {revisor && (p.estado === 'contestada' || p.estado === 'aprobada') && <button type="button" className="ghost-button" disabled={parado} onClick={() => abrir('devolver')}>Volver a preguntar</button>}
      {revisor && p.estado !== 'cerrada' && <button type="button" className="enlace-estado" disabled={parado} onClick={() => void hacer('cerrar')}>{p.tipo === 'falta' ? 'Ya está hecho' : 'Cerrar la duda'}</button>}
      {revisor && p.estado === 'cerrada' && !p.cerrada?.como && <button type="button" className="ghost-button" disabled={parado} onClick={() => void hacer('reabrir')}>Reabrir</button>}
    </div>}
    {abierto && <form className="estado-formulario" onSubmit={(e) => { e.preventDefault(); void hacer(abierto, abierto === 'responder' ? { texto: texto.trim() } : { nota: texto.trim() || undefined }); }}>
      <label className="form-campo"><span>{abierto === 'responder' ? 'Respuesta' : 'Qué falta por aclarar'}</span><textarea autoFocus rows={3} maxLength={LARGO_MAXIMO} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      <div className="estado-acciones">
        <button type="submit" className="primary-button" disabled={parado || !texto.trim()}>{guardando ? 'Guardando…' : abierto === 'responder' ? 'Guardar respuesta' : 'Volver a preguntar'}</button>
        <button type="button" className="ghost-button" disabled={guardando} onClick={() => setAbierto(null)}>Cancelar</button>
      </div>
    </form>}
    {fallo && <p role="alert" className="estado-fallo">{fallo}</p>}
  </li>;
}

function NuevaDudaForm({ modelo, datos, usuario, bloqueado, alCerrar }: Comun & { modelo: string; alCerrar: () => void }) {
  const [pregunta, setPregunta] = useState('');
  const { guardando, fallo, guardar } = useGuardar();
  return <form className="estado-formulario" onSubmit={(e) => { e.preventDefault(); void guardar(() => datos.crear({ modelo, pregunta: pregunta.trim(), usuario }), alCerrar); }}>
    <label className="form-campo"><span>Qué no está claro o qué falta</span><textarea autoFocus rows={3} maxLength={LARGO_MAXIMO} value={pregunta} onChange={(e) => setPregunta(e.target.value)} /></label>
    <div className="estado-acciones">
      <button type="submit" className="primary-button" disabled={bloqueado || guardando || !usuario || !pregunta.trim()}>{guardando ? 'Guardando…' : 'Guardar la duda'}</button>
      <button type="button" className="ghost-button" disabled={guardando} onClick={alCerrar}>Cancelar</button>
    </div>
    {fallo && <p role="alert" className="estado-fallo">{fallo}</p>}
  </form>;
}

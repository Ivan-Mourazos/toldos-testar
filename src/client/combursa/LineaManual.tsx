import React, { useEffect, useId, useRef, useState } from 'react';

export type NuevaLineaManual = { referencia: string; descripcion: string; cantidad: number; palet: number; of: string };
type Conocida = { codigo: string; descripcion: string | null };

// Se pide una vez por sesión: son las referencias del catálogo y las que ya han pasado por RPS.
let conocidas: Promise<Conocida[]> | null = null;
const leerConocidas = () => conocidas ??= fetch('/api/assa/referencias')
  .then(r => r.ok ? r.json() as Promise<Conocida[]> : [])
  .catch(() => { conocidas = null; return []; });

/** El código sin prefijo: «H0K420150-2» y «420150-0002» son la misma referencia. */
export function codigoDe(referencia: string) {
  const m = referencia.toUpperCase().match(/(4\d{5})\s*-\s*(\d{1,4})\b/);
  return m ? `${m[1]}-${m[2].padStart(4, '0')}` : referencia.trim().toUpperCase();
}

/**
 * Línea del lote metida a mano (Iván, 10/12/2026): por si RPS falla o le falta una línea al lote.
 * Las medidas salen de la descripción, como en RPS; se propone la última conocida de la referencia.
 */
export function LineaManual({ ocupado, onAnadir, onCancelar, pedido }: {
  pedido?: string;
  ocupado: boolean; onAnadir: (linea: NuevaLineaManual) => void; onCancelar: () => void;
}) {
  const id = useId();
  const [lista, setLista] = useState<Conocida[]>([]);
  const [referencia, setReferencia] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const propuesta = useRef('');
  const primero = useRef<HTMLInputElement>(null);
  useEffect(() => { primero.current?.focus(); void leerConocidas().then(setLista); }, []);
  const cambiarReferencia = (valor: string) => {
    setReferencia(valor);
    const conocida = lista.find(r => r.codigo === codigoDe(valor))?.descripcion ?? '';
    // Solo se cambia la descripción si el técnico no la ha tocado.
    if (descripcion === propuesta.current) setDescripcion(conocida);
    propuesta.current = conocida;
  };
  return <form className="combursa-manual" aria-labelledby={`${id}-titulo`} onSubmit={e => {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    onAnadir({ referencia: referencia.trim().toUpperCase(), descripcion: descripcion.trim(),
      cantidad: Number(datos.get('cantidad')), palet: Number(datos.get('palet')), of: String(datos.get('of') ?? '').trim() });
  }}>
    <h3 id={`${id}-titulo`}>Línea a mano</h3>
    <div className="combursa-manual-campos">
      <label htmlFor={`${id}-ref`}>Referencia
        <input ref={primero} id={`${id}-ref`} name="referencia" list={`${id}-refs`} required value={referencia}
          maxLength={40}
          autoComplete="off" autoCorrect="off" autoCapitalize="characters" spellCheck={false}
          onChange={e => cambiarReferencia(e.target.value)} />
      </label>
      <datalist id={`${id}-refs`}>{lista.map(r => <option key={r.codigo} value={r.codigo} />)}</datalist>
      <label htmlFor={`${id}-desc`} className="combursa-manual-descripcion">Descripción con las medidas
        <input id={`${id}-desc`} name="descripcion" required maxLength={300} value={descripcion}
          aria-describedby={`${id}-ayuda`} autoComplete="off" spellCheck={false}
          onChange={e => setDescripcion(e.target.value)} />
      </label>
      <label htmlFor={`${id}-uds`}>Uds.
        <input id={`${id}-uds`} name="cantidad" type="number" required min={1} max={9999} step={1} inputMode="numeric" />
      </label>
      <label htmlFor={`${id}-palet`}>Palet
        <input id={`${id}-palet`} name="palet" defaultValue={pedido ? 1 : undefined} type="number" required min={1} max={99} step={1} inputMode="numeric" />
      </label>
      <label htmlFor={`${id}-of`}>OF (si se sabe)
        <input id={`${id}-of`} name="of" maxLength={20} inputMode="numeric" autoComplete="off" spellCheck={false} />
      </label>
      <div className="combursa-manual-acciones">
        <button className="primary-button" type="submit" disabled={ocupado}>Añadir línea</button>
        <button className="ghost-button" type="button" onClick={onCancelar}>Cancelar</button>
      </div>
    </div>
    <small id={`${id}-ayuda`}>{!pedido && 'Como en RPS: '}NT, NB y NH en mm. Si la referencia ya ha salido antes, se rellena con la última.</small>
  </form>;
}

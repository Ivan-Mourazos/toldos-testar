import React from 'react';
import type { LonaResult } from '../../remolques/calc/lona.ts';
import type { BaquetonResult } from '../../remolques/calc/baqueton.ts';
import type { GanadoResult } from '../../remolques/calc/ganado.ts';
import { sinPosiciones, type ModoOllaos } from '../../remolques/calc/ollaos.ts';
import { avisosGanchos, sinReves } from '../../remolques/calc/ganchos.ts';
import { InputDecimal } from './InputDecimal';
import { avanzarConIntro } from '../avanzarConIntro';

// Resultados del cálculo, los de `Resultados.tsx` de la web de remolques: tarjetas de datos,
// tabla del reparto de ollaos (o su editor cuando van «según se indica») y notas. Los
// números salen de `calcLona` / `calcBaqueton`; aquí solo se dan formato.

export interface RepartoOllaos {
  laterales: number[];
  atras: number[];
  delante: number[];
}

type ClaveReparto = keyof RepartoOllaos;

const fmt = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });

const filas: Array<{ clave: ClaveReparto; nombre: string }> = [
  { clave: 'laterales', nombre: 'LATERALES · ATRÁS A ADELANTE' },
  { clave: 'atras', nombre: 'ATRÁS · IZQUIERDA A DERECHA' },
  { clave: 'delante', nombre: 'DELANTE · IZQUIERDA A DERECHA' },
];
const huecosReparto = (reparto: RepartoOllaos) => Array.from({ length: Math.max(12, ...filas.map(({ clave }) => reparto[clave].length)) }, (_, i) => i);
/** Las casillas de un lado: las de siempre y, al completarlas, una más. */
const casillas = (minimo: number, ocupadas: number) => Array.from({ length: Math.max(minimo, ocupadas + 1) }, (_, i) => i);

/** Cambia una casilla de una lista de posiciones: vaciarla la quita y no se saltan huecos.
 *  Devuelve null si el valor no vale (y entonces no se cambia nada). */
function cambiarPosicion(lista: number[], indice: number, valor: number | null): number[] | null {
  const siguiente = [...lista];
  if (valor === null) {
    if (indice < siguiente.length) siguiente.splice(indice, 1);
  } else {
    if (!Number.isFinite(valor) || valor <= 0 || indice > siguiente.length) return null;
    siguiente[indice] = valor;
  }
  return siguiente;
}

export interface GanchosPantalla {
  /** Sobre el remolque, como vienen en el pedido. */
  ganchos: RepartoOllaos;
  alReves: Record<ClaveReparto, boolean>;
  extremos: boolean;
  avisos: string[];
  error?: string;
  onChange: (ganchos: RepartoOllaos, alReves: Record<ClaveReparto, boolean>) => void;
}

/** Lo que el editor de ganchos necesita de una lona o un baquetón; undefined en los otros modos. */
export function pantallaGanchos(
  input: { modoOllaos: ModoOllaos; ganchos?: RepartoOllaos; ganchosAlReves?: Record<ClaveReparto, boolean>; ollaosExtremos?: boolean },
  error: string | undefined,
  onChange: GanchosPantalla['onChange'],
): GanchosPantalla | undefined {
  if (input.modoOllaos !== 'SEGUN GANCHOS') return undefined;
  const ganchos = input.ganchos ?? sinPosiciones();
  return {
    ganchos,
    alReves: input.ganchosAlReves ?? sinReves(),
    extremos: input.ollaosExtremos ?? true,
    avisos: avisosGanchos(ganchos).map((aviso) => aviso.mensaje),
    error,
    onChange,
  };
}

function Dato({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="rem-dato">
      <span>{label}</span>
      <strong>{valor}</strong>
    </div>
  );
}

function TablaReparto({ reparto }: { reparto: RepartoOllaos }) {
  const huecos = huecosReparto(reparto);
  return (
    <div className="rem-tabla-caja scroll-thin">
      <table className="rem-tabla">
        <thead>
          <tr>
            <th scope="col">Reparto de ollaos</th>
            {huecos.map((i) => <th key={i} scope="col">{i + 1}</th>)}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {filas.map(({ clave, nombre }) => {
            const posiciones = reparto[clave];
            return (
              <tr key={clave}>
                <th scope="row">{nombre}</th>
                {huecos.map((i) => <td key={i}>{posiciones[i] != null ? fmt(posiciones[i]) : '–'}</td>)}
                <td className="rem-tabla-total">{posiciones.length}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function EditorOllaos({ reparto, error, onChange, tituloId }: {
  reparto: RepartoOllaos;
  error?: string;
  onChange: (reparto: RepartoOllaos) => void;
  tituloId?: string;
}) {
  const cambiar = (clave: ClaveReparto, indice: number, valor: number | null) => {
    const siguiente = cambiarPosicion(reparto[clave], indice, valor);
    if (siguiente) onChange({ ...reparto, [clave]: siguiente });
  };

  return (
    <div className={`rem-ollaos-editor${error ? ' is-invalido' : ''}`} data-campo-grupo="ollaosManuales">
      <header>
        <h4 id={tituloId}>Ollaos a medida</h4>
        <span>Posiciones desde el origen · cm · Se añaden casillas al completar</span>
      </header>
      {filas.map(({ clave, nombre }) => {
        const posiciones = reparto[clave];
        return (
          <section key={clave} className="rem-ollaos-fila">
            <div className="rem-ollaos-nombre">
              <p>{nombre}</p>
              <span>{posiciones.length} {posiciones.length === 1 ? 'ollao' : 'ollaos'}</span>
            </div>
            <div className="rem-ollaos-casillas">
              {casillas(12, posiciones.length).map((indice) => (
                <label key={indice}>
                  <span>{indice + 1}</span>
                  <InputDecimal
                    data-campo={clave === 'laterales' && indice === 0 ? 'ollaosManuales' : undefined}
                    aria-invalid={Boolean(error && posiciones.length === 0)}
                    aria-label={`${nombre}, ollao ${indice + 1}`}
                    disabled={indice > posiciones.length}
                    value={posiciones[indice]}
                    onValor={(valor) => cambiar(clave, indice, valor)}
                  />
                </label>
              ))}
            </div>
          </section>
        );
      })}
      {error && <p role="alert" className="rem-error rem-ollaos-error">{error}</p>}
    </div>
  );
}

export function DialogoOllaos({ reparto, error, onChange }: Omit<React.ComponentProps<typeof EditorOllaos>, 'tituloId'>) {
  const dialogo = React.useRef<HTMLDialogElement>(null);
  const titulo = React.useId();
  function abrir() {
    const ventana = dialogo.current;
    if (!ventana) return;
    ventana.showModal();
    ventana.querySelector<HTMLInputElement>('input[value=""]:enabled')?.focus();
  }
  return (
    <div className="form-campo rem-span-2 rem-ollaos-acceso">
      <button type="button" className="ghost-button" aria-haspopup="dialog" onClick={abrir}>
        Editar ollaos a medida
      </button>
      <dialog ref={dialogo} className="panel rem-ollaos-dialogo" aria-labelledby={titulo} onKeyDown={(evento) => {
        if (evento.key === 'Enter' && evento.target instanceof HTMLInputElement) {
          avanzarConIntro(evento);
          evento.stopPropagation();
        }
      }}>
        <EditorOllaos reparto={reparto} error={error} onChange={onChange} tituloId={titulo} />
        <form method="dialog"><button className="primary-button">Cerrar</button></form>
      </dialog>
    </div>
  );
}

function EditorGanchos({ ganchos, alReves, error, onChange }: GanchosPantalla) {
  return (
    <div className={`rem-ollaos-editor${error ? ' is-invalido' : ''}`} data-campo-grupo="ganchos">
      <header>
        <h4>Ganchos del pedido</h4>
        <span>Sobre el remolque · cm</span>
      </header>
      {filas.map(({ clave, nombre }) => {
        const posiciones = ganchos[clave];
        return (
          <section key={clave} className="rem-ollaos-fila">
            <div className="rem-ollaos-nombre">
              <p>{nombre}</p>
              <span>{posiciones.length} {posiciones.length === 1 ? 'gancho' : 'ganchos'}</span>
              <label className="rem-ganchos-reves">
                <input
                  type="checkbox"
                  checked={alReves[clave]}
                  onChange={(evento) => onChange(ganchos, { ...alReves, [clave]: evento.target.checked })}
                />
                Medido al revés
              </label>
            </div>
            <div className="rem-ollaos-casillas">
              {casillas(11, posiciones.length).map((indice) => (
                <label key={indice}>
                  <span>{indice + 1}</span>
                  <InputDecimal
                    data-campo={clave === 'laterales' && indice === 0 ? 'ganchos' : undefined}
                    aria-invalid={Boolean(error && posiciones.length < 2)}
                    aria-label={`${nombre}, gancho ${indice + 1}`}
                    disabled={indice > posiciones.length}
                    value={posiciones[indice]}
                    onValor={(valor) => {
                      const siguiente = cambiarPosicion(posiciones, indice, valor);
                      if (siguiente) onChange({ ...ganchos, [clave]: siguiente }, alReves);
                    }}
                  />
                </label>
              ))}
            </div>
          </section>
        );
      })}
      {error && <p role="alert" className="rem-error rem-ollaos-error">{error}</p>}
    </div>
  );
}

function Ollaos({ modo, reparto, primerOllao, primerCabezas, error, onChange, ganchos }: {
  modo: ModoOllaos;
  reparto: RepartoOllaos;
  primerOllao: number;
  primerCabezas?: number;
  error?: string;
  onChange: (reparto: RepartoOllaos) => void;
  ganchos?: GanchosPantalla;
}) {
  // Sin modo elegido no hay reparto que enseñar: una tabla vacía se leería como «este remolque
  // no lleva ollaos», que es justo lo que nadie ha dicho.
  if (modo === '') {
    return <p className="rem-vacio-resultado">Elige cómo van repartidos los ollaos para verlos aquí.</p>;
  }
  if (modo === 'SIN OLLAOS') {
    return <p className="rem-vacio-resultado">Este remolque va sin ollaos.</p>;
  }
  return (
    <div className="rem-ollaos">
      {modo === 'SEGUN SE INDICA' ? (
        <EditorOllaos reparto={reparto} error={error} onChange={onChange} />
      ) : (
        <>
          {modo === 'SEGUN GANCHOS' && ganchos && (
            <>
              <EditorGanchos {...ganchos} />
              {ganchos.avisos.length > 0 && (
                <ul className="rem-ganchos-avisos" role="status">
                  {ganchos.avisos.map((aviso) => <li key={aviso}>{aviso}</li>)}
                </ul>
              )}
            </>
          )}
          <TablaReparto reparto={reparto} />
        </>
      )}
      {modo === 'REPARTIDOS' && (
        <p className="rem-pie-ollaos">{primerCabezas == null || primerCabezas === primerOllao
          ? `Primer y último ollao a ${fmt(primerOllao)} cm del borde.`
          : `Primer y último ollao a ${fmt(primerOllao)} cm del borde en los laterales y a ${fmt(primerCabezas)} cm en las cabezas.`}</p>
      )}
      {modo === 'SEGUN GANCHOS' && (
        <p className="rem-pie-ollaos">
          {ganchos?.extremos
            ? `Un ollao entre cada par de ganchos y uno en cada extremo, a ${fmt(primerOllao)} cm del borde.`
            : 'Un ollao entre cada par de ganchos.'}
          {' '}Posiciones sobre la lona hecha.
        </p>
      )}
    </div>
  );
}

function Notas({ notas }: { notas: string[] }) {
  if (notas.length === 0) return null;
  return (
    <ul className="rem-notas">
      {notas.map((n) => <li key={n}>{n}</li>)}
    </ul>
  );
}

type PropsComunes = {
  modoOllaos: ModoOllaos;
  primerOllao: number;
  /** Primer ollao de las cabezas; ausente = el de los laterales. */
  primerOllaoCabezas?: number;
  errorOllaos?: string;
  onOllaosChange: (reparto: RepartoOllaos) => void;
  ollaosEnFormulario?: boolean;
  ganchos?: GanchosPantalla;
};

/** Con el remolque distinto detrás, el contorno lleva una medida en cada punta (el paño se corta en
 *  trapecio): «169,3 del. / 170,8 tras.», como la lona hecha. Sin la de detrás, una raya. */
function contornoPuntas(res: LonaResult): string {
  const detras = res.contornoAtrasAjustado ? fmt(res.contornoAtrasAjustado) : '—';
  return `${fmt(res.contornoAjustado)} del. / ${detras} tras.`;
}

export function ResultadosLona({ res, modoOllaos, primerOllao, primerOllaoCabezas, errorOllaos, onOllaosChange, ollaosEnFormulario, ganchos }: PropsComunes & { res: LonaResult }) {
  const sesgada = res.contornoAtrasAjustado !== undefined;
  return (
    <div className="rem-resultados" aria-label="Resultados de la lona" role="group">
      <div className="rem-datos">
        <Dato
          label="Lona hecha"
          valor={res.lonaHecha.anchoAtras != null && res.lonaHecha.anchoAtras !== res.lonaHecha.ancho
            ? `${fmt(res.lonaHecha.largo)} × ${fmt(res.lonaHecha.ancho)} del. / ${fmt(res.lonaHecha.anchoAtras)} tras.`
            : `${fmt(res.lonaHecha.largo)} × ${fmt(res.lonaHecha.ancho)}`}
        />
        {!res.contornoSoldado && <Dato label={`Contorno corte (+${fmt(res.ajusteContorno)})`}
          valor={!res.contornoAjustado ? '—' : sesgada ? contornoPuntas(res) : fmt(res.contornoAjustado)} />}
        <Dato label="Paño delantero" valor={`${fmt(res.panoDelantero.ancho)} × ${fmt(res.panoDelantero.alto)}`} />
        <Dato label="Paño trasero" valor={`${fmt(res.panoTrasero.ancho)} × ${fmt(res.panoTrasero.alto)}`} />
        {res.contornoSoldado ? <>
          <Dato label="Paño techo" valor={`${fmt(res.contornoSoldado.techo.ancho)} × ${fmt(res.contornoSoldado.techo.alto)}`} />
          <Dato label="Laterales con pico (2)" valor={`${fmt(res.contornoSoldado.lateral.ancho)} × ${fmt(res.contornoSoldado.lateral.alto)}`} />
          <Dato label="Solape soldadura" valor={`${fmt(res.contornoSoldado.desarrollo.solape)} cm`} />
        </> : <Dato label="Paño contorno" valor={!res.panoContorno ? '—' : sesgada
          ? `${fmt(res.panoContorno.ancho)} × ${contornoPuntas(res)}`
          : `${fmt(res.panoContorno.ancho)} × ${fmt(res.panoContorno.alto)}`} />}
        <Dato label="Recoge delante" valor={res.recogeDelanteTexto} />
        <Dato label="Recoge atrás" valor={res.recogeAtrasTexto} />
        <Dato label="Metros de tela" valor={res.metrosTela > 0 ? `${fmt(res.metrosTela)} m` : '—'} />
      </div>
      {(!ollaosEnFormulario || modoOllaos !== 'SEGUN SE INDICA')
        && <Ollaos modo={modoOllaos} reparto={res.reparto} primerOllao={primerOllao} primerCabezas={primerOllaoCabezas} error={errorOllaos} onChange={onOllaosChange} ganchos={ganchos} />}
      <Notas notas={res.notas} />
    </div>
  );
}

export function ResultadosBaqueton({ res, modoOllaos, primerOllao, primerOllaoCabezas, errorOllaos, onOllaosChange, ollaosEnFormulario, ganchos }: PropsComunes & { res: BaquetonResult }) {
  return (
    <div className="rem-resultados" aria-label="Resultados del baquetón" role="group">
      <div className="rem-datos">
        <Dato label="Paño único" valor={`${fmt(res.panoUnico.largo)} × ${fmt(res.panoUnico.ancho)}`} />
        <Dato label="Lona hecha" valor={`${fmt(res.remolqueHecho.largo)} × ${fmt(res.remolqueHecho.ancho)}`} />
        <Dato label="Baquetón + costura" valor={fmt(res.baquetonCostura)} />
        <Dato label="Esquinas del./tras." valor={`${fmt(res.esquinaDelante)} / ${fmt(res.esquinaDetras)}`} />
        <Dato label="Delante" valor={res.baquetonDelantero != null ? `${fmt(res.baquetonDelantero)} · NO EN LÍNEA` : 'EN LÍNEA'} />
        <Dato label="Detrás" valor={res.baquetonTrasero != null ? `${fmt(res.baquetonTrasero)} · NO EN LÍNEA` : 'EN LÍNEA'} />
        <Dato label="Superficie" valor={`${fmt(res.superficieM2)} m²/ud`} />
        <Dato label="Metros de tela" valor={res.metrosTela > 0 ? `${fmt(res.metrosTela)} m` : '—'} />
      </div>
      {(!ollaosEnFormulario || modoOllaos !== 'SEGUN SE INDICA')
        && <Ollaos modo={modoOllaos} reparto={res.reparto} primerOllao={primerOllao} primerCabezas={primerOllaoCabezas} error={errorOllaos} onChange={onOllaosChange} ganchos={ganchos} />}
      <Notas notas={res.notas} />
    </div>
  );
}

/** El de ganado: sus piezas de la plantilla (terminado y corte) y lo que gasta de rollo. Sin ollaos que repartir. */
export function ResultadosGanado({ res, cantidad }: { res: GanadoResult; cantidad: number }) {
  return (
    <div className="rem-resultados" aria-label="Resultados del remolque de ganado" role="group">
      <div className="rem-datos">
        <Dato label="Modelo" valor={res.modelo || '—'} />
        <Dato label="Corte" valor={res.corteConjunto ? `${cantidad} juegos juntos` : cantidad > 1 ? `1 juego · X${cantidad}` : '1 juego'} />
        <Dato label={res.corteConjunto ? 'Plantilla' : 'Largo de rollo'} valor={`${fmt(res.largoJuego)} cm por juego`} />
        <Dato label="Metros de tela" valor={res.metrosTela > 0 ? `${fmt(res.metrosTela)} m` : '—'} />
      </div>
      <table className="gan-piezas">
        <thead><tr><th>Pieza</th><th>Terminado</th><th>Corte</th><th>Acabado</th></tr></thead>
        <tbody>
          {res.piezas.map((p) => (
            <tr key={p.nombre}><td>{p.nombre}</td><td>{p.hecho || '—'}</td><td>{p.corte || '—'}</td><td>{p.acabado || '—'}</td></tr>
          ))}
        </tbody>
      </table>
      <Notas notas={res.notas} />
    </div>
  );
}

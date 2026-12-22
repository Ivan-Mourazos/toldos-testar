import React, { useId, useRef, useState } from 'react';
import type { CabeceraPiscinas, LonaPiscinaDisponible } from '../../piscinas/flujo/tipos.ts';
import { nuevaPiscina } from '../../piscinas/pedido.ts';
import type { FichaPiscina as FichaPiscinaTipo, PedidoPiscinas } from '../../piscinas/tipos.ts';
import { uid } from '../constants';
import { FichaPiscina, type MemoriaLona } from './FichaPiscina';
import { useVistaPiscinas } from './useVistaPiscinas';
import { VistaPiscina } from './VistaPiscina';

export interface EditorPiscinasProps {
  pedido: PedidoPiscinas;
  cabecera: CabeceraPiscinas;
  tecnico: string;
  lonas: LonaPiscinaDisponible[];
  onChange: (pedido: PedidoPiscinas) => void;
  soloLectura?: boolean;
}

export function letraLonaPiscina(indice: number): string {
  let letra = '';
  for (let numero = indice + 1; numero > 0; numero = Math.floor((numero - 1) / 26)) {
    letra = String.fromCharCode(65 + (numero - 1) % 26) + letra;
  }
  return letra;
}

export function clonarFichaPiscina(ficha: FichaPiscinaTipo): FichaPiscinaTipo {
  return {
    ...ficha,
    lona: { ...ficha.lona },
    forma: ficha.forma.tipo === 'rectangulo'
      ? { ...ficha.forma }
      : {
          tipo: 'poligono',
          lados: [...ficha.forma.lados],
          diagonales: ficha.forma.diagonales.map(d => ({ ...d })),
        },
    amarre: ficha.amarre.tipo === 'goma'
      ? { ...ficha.amarre }
      : {
          ...ficha.amarre,
          porLado: [...ficha.amarre.porLado],
          carracas35: { ...ficha.amarre.carracas35 },
        },
    rejilla: ficha.rejilla ? { ...ficha.rejilla } : null,
    ...(ficha.materialesAMano ? { materialesAMano: { ...ficha.materialesAMano } } : {}),
  };
}

function clonarMemoria(memoria?: MemoriaLona): MemoriaLona {
  if (!memoria) return {};
  return {
    ...(memoria.rectangulo ? { rectangulo: { ...memoria.rectangulo } } : {}),
    ...(memoria.poligono ? { poligono: { tipo: 'poligono', lados: [...memoria.poligono.lados], diagonales: memoria.poligono.diagonales.map(d => ({ ...d })) } } : {}),
    ...(memoria.mordaza ? { mordaza: { ...memoria.mordaza, porLado: [...memoria.mordaza.porLado], carracas35: { ...memoria.mordaza.carracas35 } } } : {}),
    ...(memoria.goma ? { goma: { ...memoria.goma } } : {}),
    ...(memoria.rejilla ? { rejilla: { ...memoria.rejilla } } : {}),
  };
}

export function fichaTieneDatos(ficha: FichaPiscinaTipo): boolean {
  const base = nuevaPiscina();
  if (ficha.of.trim() !== '') return true;
  if (ficha.lona.codigo !== '' || ficha.lona.nombre !== '' || ficha.lona.rollo > 0) return true;
  if (ficha.medidasSon !== base.medidasSon || ficha.aumento !== base.aumento) return true;
  if (ficha.ladoCasa !== null || ficha.refuerzo !== 0 || ficha.reparto !== null) return true;
  if (ficha.rejilla !== null || ficha.notas.trim() !== '') return true;
  if (ficha.materialesAMano && Object.keys(ficha.materialesAMano).length > 0) return true;
  if (ficha.forma.tipo === 'poligono') return true;
  if (ficha.forma.largo > 0 || ficha.forma.ancho > 0) return true;
  if (ficha.amarre.tipo === 'goma') return true;
  const a = ficha.amarre;
  const b = base.amarre;
  if (b.tipo !== 'mordaza') return true;
  return a.rosca !== b.rosca
    || a.inox !== b.inox
    || a.largoCinta !== b.largoCinta
    || a.distancia !== b.distancia
    || a.esquinas !== b.esquinas
    || a.cintasTensado !== b.cintasTensado
    || a.carracas35.cantidad !== b.carracas35.cantidad
    || a.carracas35.largo !== b.carracas35.largo
    || a.reutilizaAnclajes !== b.reutilizaAnclajes
    || a.porLado.some(v => v !== null);
}

export function anadirLonaPedido(pedido: PedidoPiscinas, id = uid()): PedidoPiscinas {
  return {
    ...pedido,
    elementos: [...pedido.elementos, { id, input: nuevaPiscina() }],
  };
}

export function duplicarLonaPedido(pedido: PedidoPiscinas, indice: number, id = uid()): PedidoPiscinas {
  const origen = pedido.elementos[indice];
  if (!origen) return pedido;
  return {
    ...pedido,
    elementos: [...pedido.elementos, { id, input: clonarFichaPiscina(origen.input) }],
  };
}

export function quitarLonaPedido(pedido: PedidoPiscinas, indice: number): PedidoPiscinas {
  if (pedido.elementos.length <= 1 || indice < 0 || indice >= pedido.elementos.length) return pedido;
  return {
    ...pedido,
    elementos: pedido.elementos.filter((_, i) => i !== indice),
  };
}

export function EditorPiscinas({
  pedido,
  cabecera,
  tecnico,
  lonas,
  onChange,
  soloLectura = false,
}: EditorPiscinasProps) {
  const baseId = useId();
  const [activaId, setActivaId] = useState<string>(() => pedido.elementos[0]?.id ?? '');
  const [confirmandoQuitarId, setConfirmandoQuitarId] = useState<string | null>(null);
  const [memoriaPorId, setMemoriaPorId] = useState<Record<string, MemoriaLona>>({});
  const botonesPestana = useRef<Array<HTMLButtonElement | null>>([]);

  const vista = useVistaPiscinas({ pedido, cabecera, tecnico });

  const elementos = pedido.elementos;
  const indiceEncontrado = elementos.findIndex(e => e.id === activaId);
  const indice = indiceEncontrado >= 0 ? indiceEncontrado : 0;
  const activo = elementos[indice];

  if (!activo) return null;

  const letraActiva = letraLonaPiscina(indice);
  const panelId = `${baseId}-panel-${activo.id}`;
  const pestanaActivaId = `${baseId}-tab-${activo.id}`;

  const seleccionarIndice = (nuevoIndice: number, enfocar = false) => {
    const objetivo = elementos[nuevoIndice];
    if (!objetivo) return;
    setActivaId(objetivo.id);
    setConfirmandoQuitarId(null);
    if (enfocar) {
      botonesPestana.current[nuevoIndice]?.focus();
    }
  };

  const manejarTeclaPestana = (evento: React.KeyboardEvent<HTMLButtonElement>, i: number) => {
    const total = elementos.length;
    if (total <= 1) return;
    let siguiente: number | null = null;
    if (evento.key === 'ArrowRight' || evento.key === 'ArrowDown') siguiente = (i + 1) % total;
    else if (evento.key === 'ArrowLeft' || evento.key === 'ArrowUp') siguiente = (i - 1 + total) % total;
    else if (evento.key === 'Home') siguiente = 0;
    else if (evento.key === 'End') siguiente = total - 1;
    if (siguiente === null) return;
    evento.preventDefault();
    seleccionarIndice(siguiente, true);
  };

  const anadir = () => {
    if (soloLectura) return;
    const nuevoId = uid();
    onChange(anadirLonaPedido(pedido, nuevoId));
    setActivaId(nuevoId);
    setConfirmandoQuitarId(null);
  };

  const duplicar = () => {
    if (soloLectura) return;
    const nuevoId = uid();
    setMemoriaPorId(anterior => ({ ...anterior, [nuevoId]: clonarMemoria(anterior[activo.id]) }));
    onChange(duplicarLonaPedido(pedido, indice, nuevoId));
    setActivaId(nuevoId);
    setConfirmandoQuitarId(null);
  };

  const eliminarActiva = () => {
    if (soloLectura || elementos.length <= 1) return;
    const siguiente = elementos[indice === 0 ? 1 : indice - 1];
    setMemoriaPorId(anterior => {
      const resto = { ...anterior };
      delete resto[activo.id];
      return resto;
    });
    onChange(quitarLonaPedido(pedido, indice));
    if (siguiente) setActivaId(siguiente.id);
    setConfirmandoQuitarId(null);
  };

  const solicitarQuitar = () => {
    if (soloLectura || elementos.length <= 1) return;
    if (fichaTieneDatos(activo.input)) {
      setConfirmandoQuitarId(activo.id);
      return;
    }
    eliminarActiva();
  };

  const cambiarFichaActiva = (nuevaFicha: FichaPiscinaTipo, nuevaMemoria: MemoriaLona) => {
    if (soloLectura) return;
    setMemoriaPorId(anterior => ({ ...anterior, [activo.id]: nuevaMemoria }));
    setConfirmandoQuitarId(null);
    onChange({
      ...pedido,
      elementos: elementos.map((e, i) => (i === indice ? { ...e, input: nuevaFicha } : e)),
    });
  };

  const vistaLona = vista.datos?.lonas.find(l => l.id === activo.id) ?? null;
  const hojaSvg = vista.datos?.hojas.find(h => h.id === activo.id)?.svg ?? null;

  return (
    <div className="piscina-editor">
      <div className="piscina-barra-lonas">
        <div className="tira-3d" role="tablist" aria-label="Lonas del pedido">
          {elementos.map((elemento, i) => {
            const letra = letraLonaPiscina(i);
            const seleccionada = i === indice;
            const of = elemento.input.of.trim();
            return (
              <button
                key={elemento.id}
                ref={el => { botonesPestana.current[i] = el; }}
                id={`${baseId}-tab-${elemento.id}`}
                type="button"
                role="tab"
                aria-selected={seleccionada}
                aria-controls={seleccionada ? panelId : undefined}
                tabIndex={seleccionada ? 0 : -1}
                className={`pestana${seleccionada ? ' pestana-activa' : ''}`}
                onClick={() => seleccionarIndice(i)}
                onKeyDown={evento => manejarTeclaPestana(evento, i)}
              >
                {of ? `LONA ${letra} · ${of}` : `LONA ${letra}`}
              </button>
            );
          })}
        </div>

        {!soloLectura && (
          <div className="piscina-acciones-lonas">
            <button type="button" className="ghost-button" onClick={anadir}>
              Añadir lona
            </button>
            <button type="button" className="ghost-button" onClick={duplicar}>
              Duplicar lona
            </button>
            <button
              type="button"
              className="ghost-button"
              disabled={elementos.length <= 1}
              onClick={solicitarQuitar}
            >
              Quitar lona
            </button>
          </div>
        )}

        {!soloLectura && confirmandoQuitarId === activo.id && elementos.length > 1 && (
          <div className="piscina-confirmar-quitar" role="alert">
            <span>¿Quitar LONA {letraActiva}? Se perderán sus datos.</span>
            <button type="button" className="danger-button" onClick={eliminarActiva}>
              Sí, quitar
            </button>
            <button type="button" className="ghost-button" onClick={() => setConfirmandoQuitarId(null)}>
              Cancelar
            </button>
          </div>
        )}
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={pestanaActivaId}
        className="piscina-espacio"
      >
        <div className="piscina-izquierda">
          <FichaPiscina
            key={activo.id}
            ficha={activo.input}
            lonas={lonas}
            vista={vistaLona}
            memoria={memoriaPorId[activo.id] ?? {}}
            onChange={cambiarFichaActiva}
            soloLectura={soloLectura}
          />
        </div>

        <div className="piscina-derecha">
          <VistaPiscina
            letra={letraActiva}
            svg={hojaSvg}
            avisos={vistaLona?.avisos ?? []}
            cargando={vista.cargando}
            error={vista.error}
            onReintentar={vista.reintentar}
          />
        </div>
      </div>
    </div>
  );
}

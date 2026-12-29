import React, { useId, useState } from 'react';
import type { TuboEt } from '../../../puertas/tipos.ts';
import { cabeEnEntrada, entradaMinima, leerTubo } from '../../../puertas/tuboEt.ts';
import { medidaPuerta } from '../medidasPuertas';
import type { PanelFrente } from './piezasFrente';

const medida = ({ diametro, grueso }: TuboEt) => [diametro, ...(grueso ? [grueso] : [])].map(n => n.toLocaleString('es-ES')).join('×');
const nombre = (t: TuboEt) => `${t.grueso ? '' : 'Ø'}${medida(t)}`;

/** Si a alguna E.T. le falta el dato del tubo, el que se le ha supuesto y los anchos (cm) de esas E.T. */
export function dudaDeTubo(paneles: PanelFrente[]): { supuesto: TuboEt | null; altos: number[] } | null {
  const dudosas = paneles.flatMap(q => q.entradas).filter(e => e.dato && e.dato !== 'sabido');
  if (!dudosas.length) return null;
  const s = dudosas.find(e => e.dato === 'deducido');
  return { supuesto: s ? { diametro: s.diametro, ...(s.grueso ? { grueso: s.grueso } : {}) } : null, altos: [...new Set(dudosas.map(e => Math.round(e.alto * 100) / 100))].sort((a, b) => a - b) };
}

/** Lo que pide ese tubo frente a lo que se corta, soldando lo mínimo. */
export function comprobacionTubo(t: TuboEt, altos: number[]): { cabe: boolean; texto: string } {
  const cortas = altos.filter(a => !cabeEnEntrada(t, a)), pide = `${nombre(t)} pide una E.T. de al menos ${Math.ceil(entradaMinima(t) * 10 - 0.01)} mm`;
  const lista = (xs: number[]) => xs.map(medidaPuerta).join(' y ');
  return cortas.length ? { cabe: false, texto: `${pide}: la de ${lista(cortas)} mm se queda corta.` } : { cabe: true, texto: `${pide}: la de ${lista(altos)} mm vale.` };
}

/** Para completar el tubo cuando la hoja no lo dice. Cada valor válido se aplica al momento. */
export function CampoTuboEt({ tubo, duda, cambiar }: { tubo?: TuboEt; duda: NonNullable<ReturnType<typeof dudaDeTubo>>; cambiar: (t: TuboEt | undefined) => void }) {
  const [texto, setTexto] = useState(tubo ? medida(tubo) : ''), [fuera, setFuera] = useState(true), id = useId();
  const [anterior, setAnterior] = useState(tubo), leido = leerTubo(texto);
  if (anterior !== tubo) {
    setAnterior(tubo);
    // Al cambiar de puerta o de pedido; mientras se escribe, el texto se deja como está.
    if (tubo ? !leido || medida(leido) !== medida(tubo) : leido) setTexto(tubo ? medida(tubo) : '');
  }
  const mal = fuera && texto.trim() !== '' && !leido, prueba = tubo && !mal ? comprobacionTubo(tubo, duda.altos) : null;
  return <div className="puerta-realista__tubo">
    <label htmlFor={id}>Tubo de las E.T. (mm)</label>
    <input id={id} value={texto} placeholder={duda.supuesto ? medida(duda.supuesto) : ''} aria-invalid={mal || prueba?.cabe === false} aria-describedby={`${id}-ayuda`}
      onFocus={() => setFuera(false)} onBlur={() => setFuera(true)}
      onChange={e => {
        setTexto(e.target.value);
        const t = leerTubo(e.target.value);
        if (t || !e.target.value.trim()) cambiar(t ?? undefined);
      }} />
    <small id={`${id}-ayuda`} role="status" className={mal || prueba?.cabe === false ? 'es-error' : undefined}>
      {mal ? 'Escribe el diámetro, por ejemplo 40, o la pletina, por ejemplo 30x10.'
        : prueba ? prueba.texto
          : duda.supuesto ? `La hoja no lo dice. Se dibuja con ${nombre(duda.supuesto)}; escribe el que lleva.`
            : 'La hoja no lo dice. Escribe el diámetro (40) o la pletina (30x10).'}
    </small>
  </div>;
}

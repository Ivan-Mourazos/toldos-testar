import { useState } from 'react';
import { colorAci } from '../../cmt/colorAci.ts';
import { claveCapa, type CapaPlano } from '../../cmt/preparacion/capas.ts';
import type { DecisionesPreparacion } from '../../cmt/preparacion/index.ts';
import { HERRAMIENTAS, type Herramienta } from '../../cmt/preparacion/tipos.ts';
import { SelectField } from '../components/SelectField';
import { aplicarDecision, ETIQUETAS } from './Pendientes';
import { mm } from './conversion';

type HerramientasPorCapa = Record<string, Herramienta>;

export function decisionesDeCapas(valor: DecisionesPreparacion, cambios: HerramientasPorCapa, base: HerramientasPorCapa) {
  const capas = new Map(Object.entries(valor.capas ?? {}));
  for (const [capa, herramienta] of Object.entries(cambios)) {
    const clave = claveCapa(capa);
    for (const nombre of capas.keys()) {
      if (claveCapa(nombre) === clave) capas.delete(nombre);
    }
    if (herramienta !== base[clave]) capas.set(capa, herramienta);
  }
  return aplicarDecision(valor, { capas: Object.fromEntries(capas) });
}

interface Props {
  capas: CapaPlano[];
  base: HerramientasPorCapa;
  valor: DecisionesPreparacion;
  ocupado?: boolean;
  onAplicar: (decisiones: DecisionesPreparacion) => void;
}

export function CapasPlano({ capas, base, valor, ocupado, onAplicar }: Props) {
  const [borrador, setBorrador] = useState<{ capas: CapaPlano[]; cambios: HerramientasPorCapa }>();
  const elecciones = borrador?.capas === capas ? borrador.cambios : {};
  const filas = capas.filter(c => c.origen !== 'nueva');
  if (!filas.length) return null;
  const cambios = Object.fromEntries(filas.flatMap(({ capa, herramienta }) =>
    Object.hasOwn(elecciones, capa) && elecciones[capa] !== herramienta ? [[capa, elecciones[capa]]] : []));

  return <details className="cmt-notas cmt-capas-plano">
    <summary>Capas del plano</summary>
    <fieldset disabled={ocupado} aria-label="Herramientas de las capas del plano">
      {filas.map(({ capa, color, piezas, herramienta }) => {
        const elegida = Object.hasOwn(elecciones, capa) ? elecciones[capa] : herramienta;
        const inicial = base[claveCapa(capa)];
        const soloPlano = inicial !== undefined && elegida !== inicial;
        return <div className="cmt-capa" key={capa}>
          <span className="cmt-muestra" style={{ backgroundColor: color === 7 ? 'var(--text)' : colorAci(color) ?? 'transparent' }}
            title={color ? `Color ACI ${color}` : 'Sin color de capa'} />
          <span><strong>{capa}</strong><small>{mm(piezas)} {piezas === 1 ? 'elemento' : 'elementos'}{soloPlano && ' · Solo en este plano'}</small></span>
          <SelectField label={`Herramienta para ${capa}`} value={elegida ?? ''} options={HERRAMIENTAS}
            optionLabel={h => ETIQUETAS[h as Herramienta]}
            onChange={h => setBorrador({ capas, cambios: { ...elecciones, [capa]: h as Herramienta } })} />
        </div>;
      })}
      <button type="button" className="ghost-button" disabled={!Object.keys(cambios).length}
        onClick={() => onAplicar(decisionesDeCapas(valor, cambios, base))}>Aplicar capas</button>
    </fieldset>
  </details>;
}

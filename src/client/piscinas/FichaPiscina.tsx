import React, { useId } from 'react';
import type { LonaPiscinaDisponible, VistaLonaPiscina } from '../../piscinas/flujo/tipos.ts';
import { nuevaPiscina } from '../../piscinas/pedido.ts';
import type {
  AmarreGoma,
  AmarreMordaza,
  FichaPiscina as FichaPiscinaTipo,
  FormaPiscina,
  MordazasAMedida,
  RejillaPiscina,
} from '../../piscinas/tipos.ts';
import { NumberField } from '../components/NumberField';
import { SegmentedField } from '../components/SegmentedField';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { InputDecimal } from '../remolques/InputDecimal';
import { formatearNumeroEs } from '../remolques/numeroEs';
import { MaterialesPiscina } from './MaterialesPiscina';
import { MordazasMedidas } from './MordazasMedidas';
import { CamposPoligono, nombreLadoPoligono, poligonoPorDefecto } from './CamposPoligono';

export interface MemoriaLona {
  rectangulo?: Extract<FormaPiscina, { tipo: 'rectangulo' }>;
  poligono?: Extract<FormaPiscina, { tipo: 'poligono' }>;
  mordaza?: AmarreMordaza;
  aMedida?: (MordazasAMedida | null)[];
  goma?: AmarreGoma;
  rejilla?: RejillaPiscina;
}

export interface FichaPiscinaProps {
  ficha: FichaPiscinaTipo;
  lonas: LonaPiscinaDisponible[];
  vista: VistaLonaPiscina | null;
  memoria: MemoriaLona;
  onChange: (ficha: FichaPiscinaTipo, memoria: MemoriaLona) => void;
  soloLectura?: boolean;
}

const MATERIALES_REJILLA: ReadonlyArray<{ valor: RejillaPiscina['material']; etiqueta: string }> = [
  { valor: 'PANPISCINA', etiqueta: 'Paño de stock de 35' },
  { valor: 'SEDOCRAZ15P300', etiqueta: 'Sedocrom 3ª azul' },
  { valor: 'cliente', etiqueta: 'La trae el cliente' },
];

const REJILLA_DEFECTO: RejillaPiscina = {
  ancho: 30,
  largo: 0,
  lado: 0,
  distancia: 0,
  material: 'PANPISCINA',
};

const GOMA_DEFECTO: AmarreGoma = {
  tipo: 'goma',
  distancia: 50,
  diametro: 8,
  metros: 0,
  ganchos: 0,
};

function numeroLadosForma(forma: FormaPiscina): number {
  return forma.tipo === 'rectangulo' ? 4 : Math.max(3, forma.lados.length);
}

function ajustarIndicesAlContorno(ficha: FichaPiscinaTipo, totalLados: number): FichaPiscinaTipo {
  const ladoCasa = ficha.ladoCasa != null && ficha.ladoCasa < totalLados ? ficha.ladoCasa : null;
  const rejilla = ficha.rejilla
    ? { ...ficha.rejilla, lado: ficha.rejilla.lado < totalLados ? ficha.rejilla.lado : 0 }
    : null;
  const amarre = ficha.amarre.tipo === 'mordaza'
    ? { ...ficha.amarre, porLado: ficha.amarre.porLado.slice(0, totalLados),
      ...(ficha.amarre.aMedida && { aMedida: ficha.amarre.aMedida.slice(0, totalLados) }) }
    : ficha.amarre;
  return { ...ficha, ladoCasa, rejilla, amarre };
}

export function seleccionarLona(
  ficha: FichaPiscinaTipo,
  codigo: string,
  lonas: LonaPiscinaDisponible[],
): FichaPiscinaTipo {
  const elegida = lonas.find(l => l.codigo === codigo);
  if (!elegida) {
    return { ...ficha, lona: { codigo: '', nombre: '', rollo: 0 } };
  }
  return {
    ...ficha,
    lona: { codigo: elegida.codigo, nombre: elegida.nombre, rollo: elegida.rollo },
  };
}

export function cambiarFormaFicha(
  ficha: FichaPiscinaTipo,
  tipo: FormaPiscina['tipo'],
  memoria: MemoriaLona,
): { ficha: FichaPiscinaTipo; memoria: MemoriaLona } {
  if (ficha.forma.tipo === tipo) return { ficha, memoria };
  const nuevaMemoria: MemoriaLona = { ...memoria, [ficha.forma.tipo]: ficha.forma };
  const siguienteForma: FormaPiscina = tipo === 'rectangulo'
    ? nuevaMemoria.rectangulo ?? { tipo: 'rectangulo', largo: 0, ancho: 0 }
    : nuevaMemoria.poligono ?? poligonoPorDefecto(4);

  // Cada forma tiene sus repartos: el elegido no vale para la otra.
  const actualizada = ajustarIndicesAlContorno({ ...ficha, forma: siguienteForma, reparto: null }, numeroLadosForma(siguienteForma));
  return { ficha: actualizada, memoria: nuevaMemoria };
}

export function cambiarAmarreFicha(
  ficha: FichaPiscinaTipo,
  tipo: 'mordaza' | 'goma',
  memoria: MemoriaLona,
): { ficha: FichaPiscinaTipo; memoria: MemoriaLona } {
  if (ficha.amarre.tipo === tipo) return { ficha, memoria };
  const nuevaMemoria: MemoriaLona = { ...memoria, [ficha.amarre.tipo]: ficha.amarre };
  const siguienteAmarre = tipo === 'mordaza' ? nuevaMemoria.mordaza ?? nuevaPiscina().amarre : nuevaMemoria.goma ?? GOMA_DEFECTO;
  return { ficha: { ...ficha, amarre: siguienteAmarre }, memoria: nuevaMemoria };
}

export function cambiarRejillaFicha(
  ficha: FichaPiscinaTipo,
  activa: boolean,
  memoria: MemoriaLona,
): { ficha: FichaPiscinaTipo; memoria: MemoriaLona } {
  const yaActiva = ficha.rejilla !== null;
  if (yaActiva === activa) return { ficha, memoria };
  const nuevaMemoria: MemoriaLona = { ...memoria };
  if (!activa) {
    if (ficha.rejilla) nuevaMemoria.rejilla = { ...ficha.rejilla };
    return { ficha: { ...ficha, rejilla: null }, memoria: nuevaMemoria };
  }
  const recuperada = nuevaMemoria.rejilla ? { ...nuevaMemoria.rejilla } : { ...REJILLA_DEFECTO };
  const totalLados = numeroLadosForma(ficha.forma);
  if (recuperada.lado >= totalLados) recuperada.lado = 0;
  return { ficha: { ...ficha, rejilla: recuperada }, memoria: nuevaMemoria };
}

export function actualizarMordazaLado(
  ficha: FichaPiscinaTipo,
  indice: number,
  valor: number | null,
): FichaPiscinaTipo {
  if (ficha.amarre.tipo !== 'mordaza') return ficha;
  const totalLados = numeroLadosForma(ficha.forma);
  const porLado = Array.from({ length: totalLados }, (_, i) => {
    if (i === indice) return valor === null ? null : Math.max(0, Math.round(valor));
    return ficha.amarre.tipo === 'mordaza' ? (ficha.amarre.porLado[i] ?? null) : null;
  });
  return { ...ficha, amarre: { ...ficha.amarre, porLado } };
}

/** «Por igual» o «A medida». Lo escrito a medida se recuerda por si se vuelve. */
export function cambiarPosicionMordazas(ficha: FichaPiscinaTipo, memoria: MemoriaLona, aMedida: boolean): { ficha: FichaPiscinaTipo; memoria: MemoriaLona } {
  if (ficha.amarre.tipo !== 'mordaza' || aMedida === (ficha.amarre.aMedida !== undefined)) return { ficha, memoria };
  const { aMedida: escritas, ...amarre } = ficha.amarre;
  if (!aMedida) return { ficha: { ...ficha, amarre }, memoria: { ...memoria, aMedida: escritas } };
  const lados = Array.from({ length: numeroLadosForma(ficha.forma) }, (_, i) => memoria.aMedida?.[i] ?? null);
  return { ficha: { ...ficha, amarre: { ...amarre, aMedida: lados } }, memoria };
}

export function actualizarMordazasAMedida(ficha: FichaPiscinaTipo, indice: number, valor: MordazasAMedida): FichaPiscinaTipo {
  if (ficha.amarre.tipo !== 'mordaza') return ficha;
  const escritas = ficha.amarre.aMedida ?? [];
  const aMedida = Array.from({ length: numeroLadosForma(ficha.forma) }, (_, i) => i === indice ? valor : escritas[i] ?? null);
  return { ...ficha, amarre: { ...ficha.amarre, aMedida } };
}

export function formatearMlPiscina(ml: number): string {
  return ml.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function FichaPiscina({ ficha, lonas, vista, memoria, onChange, soloLectura = false }: FichaPiscinaProps) {
  const baseId = useId();
  const avisos = vista?.avisos ?? [];
  const totalLados = numeroLadosForma(ficha.forma);
  const opcionesLados = Array.from({ length: totalLados }, (_, i) => String(i));
  const etiquetaLado = (indiceTexto: string) =>
    indiceTexto === '' ? 'Sin indicar' : nombreLadoPoligono(Number(indiceTexto), totalLados);

  const actualizar = (parche: Partial<FichaPiscinaTipo>) => {
    if (soloLectura) return;
    onChange({ ...ficha, ...parche }, memoria);
  };

  const actualizarMordaza = (parche: Partial<AmarreMordaza>) => {
    if (soloLectura || ficha.amarre.tipo !== 'mordaza') return;
    onChange({ ...ficha, amarre: { ...ficha.amarre, ...parche } }, memoria);
  };

  const actualizarGoma = (parche: Partial<AmarreGoma>) => {
    if (soloLectura || ficha.amarre.tipo !== 'goma') return;
    onChange({ ...ficha, amarre: { ...ficha.amarre, ...parche } }, memoria);
  };

  const actualizarRejilla = (parche: Partial<RejillaPiscina>) => {
    if (soloLectura || !ficha.rejilla) return;
    onChange({ ...ficha, rejilla: { ...ficha.rejilla, ...parche } }, memoria);
  };

  // Lista de lonas con la actual incluida si ya venía guardada de un pedido anterior.
  const lonasConActual = ficha.lona.codigo && !lonas.some(l => l.codigo === ficha.lona.codigo)
    ? [ficha.lona, ...lonas]
    : lonas;

  const errorLona = avisos.find(a => a.codigo === 'lona' && a.nivel === 'error');
  // En una ficha recién abierta no se marca nada: el rojo sale cuando ya se ha empezado a rellenar.
  const empezada = Boolean(ficha.of.trim() || ficha.lona.codigo || (ficha.forma.tipo === 'rectangulo' && (ficha.forma.largo || ficha.forma.ancho)));
  const errorMedidasRect = ficha.forma.tipo === 'rectangulo' && empezada
    ? avisos.find(a => a.codigo === 'medidas' && a.nivel === 'error')
    : undefined;
  const errorRefuerzo = avisos.find(a => a.codigo === 'refuerzo' && a.nivel === 'error');
  const errorRejilla = avisos.find(a => (a.codigo === 'rejilla-medidas' || a.codigo === 'rejilla-fuera') && a.nivel === 'error');

  // Si falta una medida, se marca solo esa; si la rejilla se sale de la lona, puede ser por cualquiera.
  const rejillaMal = (medida: number) => errorRejilla?.codigo === 'rejilla-fuera' || (Boolean(errorRejilla) && !(medida > 0));

  const repartos = vista?.repartos ?? [];
  const opcionesReparto = repartos.length > 1
    ? [
        { id: null as string | null, etiqueta: 'Las dos opciones' },
        ...repartos.map(r => ({ id: r.id as string | null, etiqueta: `${r.nombre} · ${formatearMlPiscina(r.ml)} ML` })),
      ]
    : [];
  const repartoActivo = opcionesReparto.find(o => o.id === ficha.reparto)?.etiqueta ?? 'Las dos opciones';

  const errLonaId = `${baseId}-err-lona`;
  const errRectId = `${baseId}-err-rect`;
  const errRefuerzoId = `${baseId}-err-refuerzo`;
  const errRejillaId = `${baseId}-err-rejilla`;
  const notasId = `${baseId}-notas`;

  return (
    <fieldset className="piscina-ficha panel panel-vidrio" disabled={soloLectura}>
      <section className="piscina-bloque" aria-labelledby={`${baseId}-b1`}>
        <h3 id={`${baseId}-b1`} className="form-seccion-titulo">Lona y medidas</h3>
        <div className="form-rejilla piscina-rejilla-3">
          <TextField
            label="OF"
            value={ficha.of}
            placeholder="SIN OF"
            onChange={of => actualizar({ of })}
          />
          <div className="piscina-span-2 piscina-campo-envoltura" aria-describedby={errorLona ? errLonaId : undefined}>
            <SelectField
              label="Lona"
              value={ficha.lona.codigo}
              options={lonasConActual.map(l => l.codigo)}
              placeholder="Elegir lona…"
              missing={Boolean(errorLona)}
              optionLabel={codigo => {
                const l = lonasConActual.find(item => item.codigo === codigo);
                return l ? `${l.nombre} · ${formatearNumeroEs(l.rollo)} cm` : codigo;
              }}
              onChange={codigo => actualizar(seleccionarLona(ficha, codigo, lonasConActual))}
            />
            {errorLona && <p id={errLonaId} className="piscina-campo-error" role="alert">{errorLona.texto}</p>}
          </div>
        </div>

        <div className="form-rejilla piscina-rejilla-3">
          <SegmentedField
            label="Las medidas son"
            value={ficha.medidasSon === 'hueco' ? 'Hueco' : 'Lona hecha'}
            options={['Hueco', 'Lona hecha']}
            onChange={v => actualizar({ medidasSon: v === 'Hueco' ? 'hueco' : 'hecha' })}
          />
          {ficha.medidasSon === 'hueco' && (
            <NumberField
              label="Aumento por lado (cm)"
              value={ficha.aumento}
              escrito
              onChange={v => actualizar({ aumento: v ?? 0 })}
            />
          )}
          <SegmentedField
            label="Forma"
            value={ficha.forma.tipo === 'rectangulo' ? 'Rectángulo' : 'Polígono'}
            options={['Rectángulo', 'Polígono']}
            onChange={v => {
              if (soloLectura) return;
              const { ficha: nueva, memoria: mem } = cambiarFormaFicha(
                ficha,
                v === 'Rectángulo' ? 'rectangulo' : 'poligono',
                memoria,
              );
              onChange(nueva, mem);
            }}
          />
        </div>

        {ficha.forma.tipo === 'rectangulo' ? (
          <div className="piscina-campo-envoltura" aria-describedby={errorMedidasRect ? errRectId : undefined}>
            <div className="form-rejilla piscina-rejilla-3">
              <NumberField
                label="Largo (cm)"
                value={ficha.forma.largo || null}
                escrito
                missing={Boolean(errorMedidasRect && !(ficha.forma.largo > 0))}
                onChange={v => actualizar({ forma: { tipo: 'rectangulo', largo: v ?? 0, ancho: ficha.forma.tipo === 'rectangulo' ? ficha.forma.ancho : 0 } })}
              />
              <NumberField
                label="Ancho (cm)"
                value={ficha.forma.ancho || null}
                escrito
                missing={Boolean(errorMedidasRect && !(ficha.forma.ancho > 0))}
                onChange={v => actualizar({ forma: { tipo: 'rectangulo', largo: ficha.forma.tipo === 'rectangulo' ? ficha.forma.largo : 0, ancho: v ?? 0 } })}
              />
              <SelectField
                label="Lado casa"
                value={ficha.ladoCasa === null ? '' : String(ficha.ladoCasa)}
                options={opcionesLados}
                allowEmpty
                emptyLabel="Sin indicar"
                placeholder="Sin indicar"
                optionLabel={etiquetaLado}
                onChange={v => actualizar({ ladoCasa: v === '' ? null : Number(v) })}
              />
            </div>
            {errorMedidasRect && <p id={errRectId} className="piscina-campo-error" role="alert">{errorMedidasRect.texto}</p>}
          </div>
        ) : (
          <>
            <CamposPoligono
              forma={ficha.forma}
              ladoCasa={ficha.ladoCasa}
              avisos={avisos}
              soloLectura={soloLectura}
              onChange={forma => {
                if (soloLectura) return;
                onChange(ajustarIndicesAlContorno({ ...ficha, forma }, numeroLadosForma(forma)), memoria);
              }}
            />
            <div className="form-rejilla piscina-rejilla-3">
              <SelectField
                label="Lado casa"
                value={ficha.ladoCasa === null ? '' : String(ficha.ladoCasa)}
                options={opcionesLados}
                allowEmpty
                emptyLabel="Sin indicar"
                placeholder="Sin indicar"
                optionLabel={etiquetaLado}
                onChange={v => actualizar({ ladoCasa: v === '' ? null : Number(v) })}
              />
            </div>
          </>
        )}

        {opcionesReparto.length > 0 && (
          <div className="piscina-reparto">
            <SegmentedField
              label="Reparto de los paños"
              value={repartoActivo}
              options={opcionesReparto.map(o => o.etiqueta)}
              onChange={etiqueta => {
                const elegida = opcionesReparto.find(o => o.etiqueta === etiqueta);
                actualizar({ reparto: elegida?.id ?? null });
              }}
            />
          </div>
        )}
      </section>

      <section className="piscina-bloque" aria-labelledby={`${baseId}-b2`}>
        <h3 id={`${baseId}-b2`} className="form-seccion-titulo">Amarre</h3>
        <div className="form-rejilla piscina-rejilla-3">
          <SegmentedField
            label="Amarre"
            value={ficha.amarre.tipo === 'mordaza' ? 'Mordaza' : 'Goma'}
            options={['Mordaza', 'Goma']}
            onChange={v => {
              if (soloLectura) return;
              const { ficha: nueva, memoria: mem } = cambiarAmarreFicha(
                ficha,
                v === 'Mordaza' ? 'mordaza' : 'goma',
                memoria,
              );
              onChange(nueva, mem);
            }}
          />

          {ficha.amarre.tipo === 'mordaza' && (
            <>
              <SegmentedField
                label="Rosca"
                value={ficha.amarre.rosca}
                options={['M8', 'M10']}
                onChange={v => actualizarMordaza({ rosca: v === 'M10' ? 'M10' : 'M8' })}
              />
              <SegmentedField
                label="Inox"
                value={ficha.amarre.inox ? 'Sí' : 'No'}
                options={['No', 'Sí']}
                onChange={v => actualizarMordaza({ inox: v === 'Sí' })}
              />
            </>
          )}
        </div>

        {ficha.amarre.tipo === 'mordaza' ? (
          <>
            <div className="form-rejilla piscina-rejilla-3">
              <NumberField
                label="Largo de cinta (cm)"
                value={ficha.amarre.largoCinta || null}
                escrito
                onChange={v => actualizarMordaza({ largoCinta: v ?? 0 })}
              />
              <NumberField
                label="Distancia entre mordazas (cm)"
                value={ficha.amarre.distancia || null}
                escrito
                onChange={v => actualizarMordaza({ distancia: v ?? 0 })}
              />
              <NumberField
                label="Cintas de tensado"
                value={ficha.amarre.cintasTensado}
                escrito
                onChange={v => actualizarMordaza({ cintasTensado: v == null ? 0 : Math.max(0, Math.round(v)) })}
              />
            </div>

            <div className="form-rejilla piscina-rejilla-3">
              <div className="piscina-span-2">
                <SegmentedField
                  label="Esquinas"
                  value={ficha.amarre.esquinas === 'carraca' ? 'Carraca de 25' : 'Mordaza en diagonal'}
                  options={['Carraca de 25', 'Mordaza en diagonal']}
                  onChange={v => actualizarMordaza({ esquinas: v === 'Carraca de 25' ? 'carraca' : 'mordaza' })}
                />
              </div>
              <SegmentedField
                label="Reutiliza anclajes"
                value={ficha.amarre.reutilizaAnclajes ? 'Sí' : 'No'}
                options={['No', 'Sí']}
                onChange={v => actualizarMordaza({ reutilizaAnclajes: v === 'Sí' })}
              />
            </div>

            <div className="form-rejilla piscina-rejilla-3">
              <NumberField
                label="Carracas de 35"
                value={ficha.amarre.carracas35.cantidad}
                escrito
                onChange={v => actualizarMordaza({
                  carracas35: {
                    ...ficha.amarre.tipo === 'mordaza' ? ficha.amarre.carracas35 : { cantidad: 0, largo: 0 },
                    cantidad: v == null ? 0 : Math.max(0, Math.round(v)),
                  },
                })}
              />
              <NumberField
                label="Largo carraca 35 (cm)"
                value={ficha.amarre.carracas35.largo || null}
                escrito
                onChange={v => actualizarMordaza({
                  carracas35: {
                    ...ficha.amarre.tipo === 'mordaza' ? ficha.amarre.carracas35 : { cantidad: 0, largo: 0 },
                    largo: v ?? 0,
                  },
                })}
              />
            </div>

            <div className="piscina-mordazas-lado">
              <SegmentedField
                label="Mordazas por lado"
                value={ficha.amarre.aMedida ? 'A medida' : 'Por igual'}
                options={['Por igual', 'A medida']}
                onChange={v => {
                  if (soloLectura) return;
                  const { ficha: nueva, memoria: mem } = cambiarPosicionMordazas(ficha, memoria, v === 'A medida');
                  onChange(nueva, mem);
                }}
              />
              {ficha.amarre.aMedida ? (
                <MordazasMedidas
                  aMedida={ficha.amarre.aMedida}
                  totalLados={totalLados}
                  vista={vista}
                  onChange={(i, valor) => { if (!soloLectura) onChange(actualizarMordazasAMedida(ficha, i, valor), memoria); }}
                />
              ) : <div className="form-rejilla piscina-mordazas-rejilla">
                {Array.from({ length: totalLados }, (_, i) => {
                  const lado = nombreLadoPoligono(i, totalLados);
                  const calculada = vista?.intermedias[i];
                  const valor = ficha.amarre.tipo === 'mordaza' ? (ficha.amarre.porLado[i] ?? null) : null;
                  const inputId = `${baseId}-mordaza-${i}`;
                  return (
                    <label className="form-campo" key={lado} htmlFor={inputId}>
                      <span>{lado}</span>
                      <InputDecimal
                        id={inputId}
                        aria-label={`Mordazas en lado ${lado}`}
                        value={valor}
                        placeholder={calculada != null ? String(calculada) : ''}
                        onValor={v => {
                          if (soloLectura) return;
                          onChange(actualizarMordazaLado(ficha, i, v), memoria);
                        }}
                      />
                    </label>
                  );
                })}
              </div>}
            </div>
          </>
        ) : (
          <div className="form-rejilla piscina-rejilla-4">
            <NumberField
              label="Distancia entre ollaos (cm)"
              value={ficha.amarre.distancia || null}
              escrito
              onChange={v => actualizarGoma({ distancia: v ?? 0 })}
            />
            <NumberField
              label="Diámetro (mm)"
              value={ficha.amarre.diametro || null}
              escrito
              onChange={v => actualizarGoma({ diametro: v ?? 0 })}
            />
            <NumberField
              label="Metros de goma (m)"
              value={ficha.amarre.metros || null}
              escrito
              onChange={v => actualizarGoma({ metros: v ?? 0 })}
            />
            <NumberField
              label="Ganchos"
              value={ficha.amarre.ganchos}
              escrito
              onChange={v => actualizarGoma({ ganchos: v == null ? 0 : Math.max(0, Math.round(v)) })}
            />
          </div>
        )}
      </section>

      <section className="piscina-bloque" aria-labelledby={`${baseId}-b3`}>
        <h3 id={`${baseId}-b3`} className="form-seccion-titulo">Extras</h3>
        <div className="form-rejilla piscina-rejilla-3">
          <SegmentedField
            label="Rejilla"
            value={ficha.rejilla ? 'Sí' : 'No'}
            options={['No', 'Sí']}
            onChange={v => {
              if (soloLectura) return;
              const { ficha: nueva, memoria: mem } = cambiarRejillaFicha(ficha, v === 'Sí', memoria);
              onChange(nueva, mem);
            }}
          />
          <div className="piscina-campo-envoltura" aria-describedby={errorRefuerzo ? errRefuerzoId : undefined}>
            <SegmentedField
              label="Refuerzo (cm)"
              value={ficha.refuerzo === 0 ? 'No' : String(ficha.refuerzo)}
              options={['No', '35', '40']}
              missing={Boolean(errorRefuerzo)}
              onChange={v => actualizar({ refuerzo: v === '35' ? 35 : v === '40' ? 40 : 0 })}
            />
            {errorRefuerzo && <p id={errRefuerzoId} className="piscina-campo-error" role="alert">{errorRefuerzo.texto}</p>}
          </div>
        </div>

        {ficha.rejilla && (
          <div className="piscina-campo-envoltura piscina-rejilla-campos" aria-describedby={errorRejilla ? errRejillaId : undefined}>
            <div className="form-rejilla piscina-rejilla-4">
              <NumberField
                label="Ancho rejilla (cm)"
                value={ficha.rejilla.ancho || null}
                escrito
                missing={rejillaMal(ficha.rejilla.ancho)}
                onChange={v => actualizarRejilla({ ancho: v ?? 0 })}
              />
              <NumberField
                label="Largo rejilla (cm)"
                value={ficha.rejilla.largo || null}
                escrito
                missing={rejillaMal(ficha.rejilla.largo)}
                onChange={v => actualizarRejilla({ largo: v ?? 0 })}
              />
              <SelectField
                label="Lado paralelo"
                value={String(ficha.rejilla.lado)}
                options={opcionesLados}
                optionLabel={etiquetaLado}
                missing={errorRejilla?.codigo === 'rejilla-fuera'}
                onChange={v => actualizarRejilla({ lado: Number(v) })}
              />
              <NumberField
                label="Distancia al lado (cm)"
                value={ficha.rejilla.distancia}
                escrito
                missing={errorRejilla?.codigo === 'rejilla-fuera'}
                onChange={v => actualizarRejilla({ distancia: v ?? 0 })}
              />
            </div>
            <div className="form-rejilla piscina-rejilla-3">
              <div className="piscina-span-2">
                <SelectField
                  label="Material de la rejilla"
                  value={ficha.rejilla.material}
                  options={MATERIALES_REJILLA.map(m => m.valor)}
                  optionLabel={v => MATERIALES_REJILLA.find(m => m.valor === v)?.etiqueta ?? v}
                  onChange={v => actualizarRejilla({ material: v as RejillaPiscina['material'] })}
                />
              </div>
            </div>
            {errorRejilla && <p id={errRejillaId} className="piscina-campo-error" role="alert">{errorRejilla.texto}</p>}
          </div>
        )}
      </section>

      <section className="piscina-bloque" aria-labelledby={`${baseId}-b4`}>
        <h3 id={`${baseId}-b4`} className="form-seccion-titulo">Notas</h3>
        <label className="form-campo piscina-notas" htmlFor={notasId}>
          <span>Notas para el plano</span>
          <textarea
            id={notasId}
            rows={3}
            value={ficha.notas}
            onChange={e => actualizar({ notas: e.target.value })}
          />
        </label>
      </section>

      <section className="piscina-bloque" aria-labelledby={`${baseId}-b5`}>
        <h3 id={`${baseId}-b5`} className="form-seccion-titulo">Materiales para reservar</h3>
        <MaterialesPiscina
          materiales={vista?.materiales ?? []}
          codigoLona={ficha.lona.codigo}
          aMano={ficha.materialesAMano}
          onChange={materialesAMano => actualizar({ materialesAMano })}
        />
      </section>
    </fieldset>
  );
}

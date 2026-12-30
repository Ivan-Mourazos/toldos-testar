import { Waves } from 'lucide-react';
import React, { useState } from 'react';
import { awningLetter } from '../../domain/awningCompleteness.js';
import { roundFabricMeters } from '../../domain/reservationFabrics.js';
import { ladoAMedida } from '../../piscinas/amarres.ts';
import { calcularPiscina } from '../../piscinas/calcular.ts';
import type { PedidoPiscinasGuardado } from '../../piscinas/flujo/tipos.ts';
import { materialesPiscina } from '../../piscinas/materiales.ts';
import type { FichaPiscina, RejillaPiscina } from '../../piscinas/tipos.ts';
import { normalizeOf } from '../../reviewRules.js';
import { CabeceraDocumento } from '../components/DocumentosPedido';
import { useContenidoFluido } from '../hooks/useContenidoFluido';
import { PedidoProductoDetalle, type DetalleProductoProps, type ReglasDetalle } from '../producto/PedidoProductoDetalle';
import { nombreDiagonal, nombreLadoPoligono } from './CamposPoligono';
import { faltaParaAbrirPiscinas } from './PiscinasView';

const MATERIAL_REJILLA_ETIQUETA: Record<RejillaPiscina['material'], string> = {
  PANPISCINA: 'Paño de stock de 35',
  SEDOCRAZ15P300: 'Sedocrom 3ª azul',
  cliente: 'La trae el cliente',
};

const num = (valor: number) => valor.toLocaleString('es-ES', { maximumFractionDigits: 2 });

function resumenMedidas(ficha: FichaPiscina): string {
  if (ficha.forma.tipo === 'rectangulo') {
    return `${num(ficha.forma.largo)} × ${num(ficha.forma.ancho)} cm`;
  }
  return `Polígono · ${ficha.forma.lados.length} lados`;
}

function FichaLecturaPiscina({ ficha }: { ficha: FichaPiscina }) {
  const calculo = calcularPiscina(ficha);
  const materiales = materialesPiscina(ficha, calculo);
  const nLados = ficha.forma.tipo === 'rectangulo' ? 4 : ficha.forma.lados.length;
  const repartoNombre = ficha.reparto
    ? (calculo.repartos.find(r => r.id === ficha.reparto)?.nombre ?? ficha.reparto)
    : calculo.repartos.length > 1
      ? 'Las dos opciones'
      : calculo.repartos[0]?.nombre ?? 'Automático';

  return (
    <div className="piscina-lectura">
      <div className="piscina-lectura-bloque">
        <h4>Lona y medidas</h4>
        <dl className="piscina-lectura-pares">
          <div><dt>OF</dt><dd>{ficha.of.trim() || '—'}</dd></div>
          <div><dt>Lona</dt><dd>{ficha.lona.nombre ? `${ficha.lona.nombre} (${ficha.lona.codigo || 'sin código'} · ${num(ficha.lona.rollo)} cm)` : '—'}</dd></div>
          <div><dt>Las medidas son</dt><dd>{ficha.medidasSon === 'hueco' ? `Hueco (+${num(ficha.aumento)} cm por lado)` : 'Lona hecha'}</dd></div>
          <div>
            <dt>Forma</dt>
            <dd>
              {ficha.forma.tipo === 'rectangulo'
                ? `Rectángulo · ${num(ficha.forma.largo)} × ${num(ficha.forma.ancho)} cm`
                : `Polígono de ${ficha.forma.lados.length} lados`}
            </dd>
          </div>
          {ficha.forma.tipo === 'poligono' && (
            <div className="piscina-lectura-ancho">
              <dt>Lados (cm)</dt>
              <dd>{ficha.forma.lados.map((l, i) => `${nombreLadoPoligono(i, nLados)} ${num(l)}`).join(' · ')}</dd>
            </div>
          )}
          {ficha.forma.tipo === 'poligono' && ficha.forma.diagonales.length > 0 && (
            <div className="piscina-lectura-ancho">
              <dt>Diagonales (cm)</dt>
              <dd>{ficha.forma.diagonales.map(d => `${nombreDiagonal(d.desde, d.hasta)} ${num(d.medida)}`).join(' · ')}</dd>
            </div>
          )}
          <div><dt>Lado casa</dt><dd>{ficha.ladoCasa == null ? 'Sin indicar' : nombreLadoPoligono(ficha.ladoCasa, nLados)}</dd></div>
          <div><dt>Reparto de paños</dt><dd>{repartoNombre}</dd></div>
        </dl>
      </div>

      <div className="piscina-lectura-bloque">
        <h4>Amarre</h4>
        {ficha.amarre.tipo === 'mordaza' ? (
          <dl className="piscina-lectura-pares">
            <div><dt>Tipo</dt><dd>Mordaza</dd></div>
            <div><dt>Rosca</dt><dd>{ficha.amarre.rosca}</dd></div>
            <div><dt>Inox</dt><dd>{ficha.amarre.inox ? 'Sí' : 'No'}</dd></div>
            <div><dt>Largo de cinta</dt><dd>{num(ficha.amarre.largoCinta)} cm</dd></div>
            <div><dt>Distancia entre mordazas</dt><dd>{num(ficha.amarre.distancia)} cm</dd></div>
            <div><dt>Esquinas</dt><dd>{ficha.amarre.esquinas === 'carraca' ? 'Carraca de 25' : 'Mordaza en diagonal'}</dd></div>
            <div><dt>Cintas de tensado</dt><dd>{num(ficha.amarre.cintasTensado)}</dd></div>
            <div><dt>Reutiliza anclajes</dt><dd>{ficha.amarre.reutilizaAnclajes ? 'Sí' : 'No'}</dd></div>
            {ficha.amarre.carracas35.cantidad > 0 && (
              <div><dt>Carracas de 35</dt><dd>{`${num(ficha.amarre.carracas35.cantidad)} × ${num(ficha.amarre.carracas35.largo)} cm`}</dd></div>
            )}
            <div className="piscina-lectura-ancho">
              <dt>Mordazas por lado</dt>
              <dd>
                {Array.from({ length: nLados }, (_, i) => {
                  const lado = nombreLadoPoligono(i, nLados);
                  const medida = ficha.amarre.tipo === 'mordaza' ? ladoAMedida(ficha.amarre, i) : null;
                  if (medida) return `${lado}: ${num(medida.medidas.length)} a medida desde ${lado[medida.desde === 'inicio' ? 0 : 1]} (${medida.medidas.map(num).join(' - ')})`;
                  const manual = ficha.amarre.tipo === 'mordaza' ? ficha.amarre.porLado[i] : null;
                  const total = manual ?? calculo.intermedias[i]?.length;
                  return `${lado}: ${total != null ? num(total) : '—'}${manual != null ? ' (a mano)' : ''}`;
                }).join(' · ')}
              </dd>
            </div>
          </dl>
        ) : (
          <dl className="piscina-lectura-pares">
            <div><dt>Tipo</dt><dd>Goma</dd></div>
            <div><dt>Distancia entre ollaos</dt><dd>{num(ficha.amarre.distancia)} cm</dd></div>
            <div><dt>Diámetro</dt><dd>{num(ficha.amarre.diametro)} mm</dd></div>
            <div><dt>Metros de goma</dt><dd>{num(ficha.amarre.metros)} m</dd></div>
            <div><dt>Ganchos</dt><dd>{num(ficha.amarre.ganchos)}</dd></div>
          </dl>
        )}
      </div>

      <div className="piscina-lectura-bloque">
        <h4>Extras y notas</h4>
        <dl className="piscina-lectura-pares">
          <div>
            <dt>Rejilla</dt>
            <dd>
              {ficha.rejilla
                ? `${num(ficha.rejilla.ancho)} × ${num(ficha.rejilla.largo)} cm · lado ${nombreLadoPoligono(ficha.rejilla.lado, nLados)} a ${num(ficha.rejilla.distancia)} cm · ${MATERIAL_REJILLA_ETIQUETA[ficha.rejilla.material]}`
                : 'No'}
            </dd>
          </div>
          <div><dt>Refuerzo</dt><dd>{ficha.refuerzo ? `${ficha.refuerzo} cm` : 'No'}</dd></div>
          {ficha.notas.trim() && (
            <div className="piscina-lectura-ancho">
              <dt>Notas</dt>
              <dd className="piscina-lectura-notas">{ficha.notas.trim()}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="piscina-lectura-bloque">
        <h4>Materiales</h4>
        {materiales.length > 0 ? (
          <div className="piscina-materiales">
            <table>
              <thead>
                <tr>
                  <th scope="col">Material</th>
                  <th scope="col">Artículo</th>
                  <th scope="col">Cantidad</th>
                </tr>
              </thead>
              <tbody>
                {materiales.map(m => {
                  const escrita = m.codigo ? ficha.materialesAMano?.[m.codigo] : undefined;
                  const cantidad = escrita ?? m.cantidad;
                  const enRps = m.codigo && m.codigo === ficha.lona.codigo ? roundFabricMeters(cantidad) : cantidad;
                  return (
                    <tr key={m.codigo || m.nombre} data-corregido={escrita !== undefined || undefined}>
                      <th scope="row">
                        {m.nombre}
                        {!m.codigo && <small>Resérvalo a mano en RPS.</small>}
                        {escrita === 0 && <small>No se reserva.</small>}
                        {escrita !== undefined && escrita > 0 && <small>Cantidad corregida a mano.</small>}
                        {enRps !== cantidad && <small>En RPS se reservan {num(enRps)} m.</small>}
                      </th>
                      <td>{m.codigo}</td>
                      <td>{`${num(cantidad)} ${m.unidad}`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="piscina-ayuda">Sin materiales calculados.</p>
        )}
      </div>
    </div>
  );
}

function PlanteamientoPiscinas({ pedido }: { pedido: PedidoPiscinasGuardado }) {
  const [indice, setIndice] = useState(0);
  const segura = Math.min(indice, Math.max(0, pedido.elementos.length - 1));
  const elegida = pedido.elementos[segura];
  const fluido = useContenidoFluido(String(segura));

  return (
    <section className="corte-lona panel bloque-3d piscina-planteamiento" aria-label="Planteamiento">
      <CabeceraDocumento titulo="Planteamiento" icono={<Waves aria-hidden="true" />} />
      {pedido.elementos.length > 1 && (
        <div className="tira-3d puerta-planteamiento-pestanas" role="tablist" aria-label="Lonas del planteamiento">
          {pedido.elementos.map(({ id, input }, i) => (
            <button
              type="button"
              role="tab"
              key={id}
              aria-selected={i === segura}
              className={`pestana ${i === segura ? 'pestana-activa' : ''}`}
              onClick={() => setIndice(i)}
            >
              {`LONA ${awningLetter(i)}${input.of.trim() ? ` · ${input.of.trim()}` : ''}`}
            </button>
          ))}
        </div>
      )}
      <div ref={fluido}>
        {elegida && <FichaLecturaPiscina key={elegida.id} ficha={elegida.input} />}
      </div>
    </section>
  );
}

const reglas: ReglasDetalle<PedidoPiscinasGuardado> = {
  tipo: 'piscinas',
  nombres: { one: 'lona', many: 'lonas', none: 'El pedido no tiene lonas.', femenino: true },
  etiqueta: 'Lona Piscina',
  icono: Waves,
  listaElementos: 'Lonas del pedido',
  falta: faltaParaAbrirPiscinas,
  fila: ficha => <>
    <span>{ficha.medidasSon === 'hueco' ? `Lona piscina · hueco (+${num(ficha.aumento)} cm)` : 'Lona piscina · hecha'}</span>
    <span>{resumenMedidas(ficha)}</span>
    <span>{`OF ${normalizeOf(ficha.of ?? '') || '—'}`}</span>
    <span className="rem-pedido-material" title={ficha.lona.nombre || undefined}>
      {ficha.lona.nombre ? `${ficha.lona.nombre} · ${num(ficha.lona.rollo)} cm` : 'Sin lona'}
    </span>
  </>,
  planteamiento: pedido => <PlanteamientoPiscinas pedido={pedido} />,
};

export function PedidoPiscinasDetalle(props: DetalleProductoProps<PedidoPiscinasGuardado>) {
  return <PedidoProductoDetalle producto={reglas} {...props} />;
}

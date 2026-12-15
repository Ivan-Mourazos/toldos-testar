import React from 'react';
import { lineasObservaciones } from '../../remolques/hoja/observaciones.ts';
import { COLUMNAS_POR_TRAMO, COLUMNAS_POR_TRAMO_A_LO_ANCHO, tramosTabla, type PaginaHojaDatos, type TablaPosiciones } from '../../remolques/hoja/pagina.ts';
import type { CapturaVista, VistaHoja } from '../remolques/render/captura';
import { CapaCotasHoja } from './CapaCotasHoja';
import { DibujoGanado } from '../remolques/DibujoGanado';
import { distribucionHoja, type MedidaMm } from './medidas';
import type { DibujoCadHoja } from '../../remolques/hoja/tipos.ts';

// Una hoja de taller (A4 apaisado) de un elemento del pedido. Mismo contenido y orden que la hoja
// de la web vieja, con el dibujo nuevo: arriba las dos 3/4 sin cotas, abajo las vistas rectas con
// cotas y la posición de cada ollao y gancho. Sin notas del cálculo: lo único escrito aparte son
// las observaciones del técnico.

const fmt = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });

const NOMBRE_VISTA: Record<VistaHoja, string> = {
  'tres-cuartos': '3/4 DESDE DELANTE',
  'tres-cuartos-detras': '3/4 DESDE DETRÁS',
  delante: 'VISTA DE DELANTE',
  detras: 'VISTA DE DETRÁS',
  lateral: 'VISTA LATERAL',
  'detalle-delante': 'RECOGIDA DELANTE',
  'detalle-detras': 'RECOGIDA DETRÁS',
};

function DatoCabecera({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return <div className="hoja-cab-dato"><span>{etiqueta}</span><strong>{valor}</strong></div>;
}

interface PropsVista {
  vista: VistaHoja;
  captura: CapturaVista | null;
  medida: MedidaMm;
  nota: string | null;
  /** En los detalles, la cara y su recogida («DELANTE: GOMA»). */
  titulo?: string;
  /** Lo que se escribe si no hay captura. */
  vacio?: string;
}

function Vista({ vista, captura, medida: { ancho, alto }, nota, titulo, vacio = 'SIN DIBUJO' }: PropsVista) {
  return (
    // El nombre va encima del recuadro, fuera: dentro pisaba los rótulos DELANTE / DETRÁS.
    <figure className={`hoja-vista hoja-vista-${vista}`} style={{ width: `${ancho}mm` }}>
      {/* El título del detalle puede ser largo («DETRÁS: PUENTES HIJOS DE PEDRO LÓPEZ»): baja la letra y, si no, en dos líneas. */}
      {titulo
        ? <figcaption className="hoja-una-linea hoja-o-partir" data-letra-minima="5.5">{titulo}</figcaption>
        : <figcaption>{NOMBRE_VISTA[vista]}</figcaption>}
      <div className="hoja-vista-marco" style={{ height: `${alto}mm` }}>
        {captura ? (
          <>
            <img src={captura.png} alt={NOMBRE_VISTA[vista]} />
            <CapaCotasHoja captura={captura} />
          </>
        ) : <span className="hoja-sin-dibujo">{vacio}</span>}
        {/* La recogida de esa cara, en la franja que la captura deja libre al pie (Iván, 30/09/2026). */}
        {nota && <p className="hoja-vista-nota hoja-una-linea" data-letra-minima="6">{nota}</p>}
      </div>
    </figure>
  );
}

/** Cada número con su unidad, sin partir («0 CM», «DE 5 CM»): en la columna estrecha se partían. */
const sinPartirMedidas = (texto: string) => texto.replace(/(\d) (?=(CM|MM|ML|M)\b)/gi, '$1\u00a0').replace(/ \u00d7 /g, '\u00a0\u00d7\u00a0');

/** El SVG del plano, estirado a su recuadro (conserva la proporción: «meet»). */
const svgAjustado = (svg: string) => svg.replace(/<svg([^>]*?) width="[^"]*" height="[^"]*"/, '<svg$1 width="100%" height="100%"');

/** El dibujo de confección del remolque, tal como está en su presentación del plano (Iván, 10/12/2026). */
function DibujoCad({ dibujo }: { dibujo: DibujoCadHoja }) {
  return (
    <figure className="hoja-cad">
      <figcaption>DIBUJO DE CONFECCIÓN</figcaption>
      <div className="hoja-cad-marco" dangerouslySetInnerHTML={{ __html: svgAjustado(dibujo.svg) }} />
    </figure>
  );
}

function Tabla({ tabla, porTramo = COLUMNAS_POR_TRAMO }: { tabla: TablaPosiciones; porTramo?: number }) {
  return (
    <section className={`hoja-tabla-bloque${tabla.columnas > 16 ? ' a-tramos' : ''}`}>
      <span className="hoja-rotulo">{tabla.titulo}</span>
      {tramosTabla(tabla, porTramo).map((tramo) => {
        const columnas = Array.from({ length: tramo.columnas }, (_, i) => tramo.inicio + i);
        return (
          <table key={tramo.inicio} className="hoja-tabla">
            <thead>
              <tr>
                <th className="hoja-tabla-nombre" />
                {columnas.map((i) => <th key={i}>{i + 1}</th>)}
                <th className="hoja-tabla-total">TOTAL</th>
              </tr>
            </thead>
            <tbody>
              {tramo.filas.map((fila) => (
                <tr key={fila.nombre}>
                  <td className="hoja-tabla-nombre">{fila.nombre}</td>
                  {columnas.map((i) => <td key={i}>{fila.posiciones[i] == null ? '' : fmt(fila.posiciones[i])}</td>)}
                  <td className="hoja-tabla-total">{fila.posiciones.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      })}
    </section>
  );
}

/**
 * `tablasAncho`: en la hoja con dibujo, las tablas de ollaos y ganchos a todo el ancho, también bajo la columna de
 * datos (Iván, 15/12/2026: «que la fila de ollaos aproveche ese ancho entero»). HojaPedido.tsx lo quita si así no
 * caben las observaciones.
 */
export function PaginaHoja({ pagina, vistas, tablasAncho = true }: { pagina: PaginaHojaDatos; vistas: Partial<Record<VistaHoja, CapturaVista>> | null; tablasAncho?: boolean }) {
  const { cabecera } = pagina;
  const { nivel, conDetalles, medida, soloAncho } = distribucionHoja(pagina);
  const nota = (v: VistaHoja) => (v === 'delante' ? pagina.notasVistas?.delante : v === 'detras' ? pagina.notasVistas?.detras : null) ?? null;
  const conDibujo = Boolean(pagina.dibujoCad) && !pagina.ganado;
  const aLoAncho = conDibujo && (tablasAncho || soloAncho);
  const porTramo = aLoAncho ? COLUMNAS_POR_TRAMO_A_LO_ANCHO : COLUMNAS_POR_TRAMO;
  const vista = (v: VistaHoja) => <Vista vista={v} captura={vistas?.[v] ?? null} medida={medida(v)} nota={conDibujo ? null : nota(v)} />;
  // La esquina de cada recogida, de cerca; en el título la cara y su recogida (Iván, 15/12/2026).
  const detalle = (cara: 'delante' | 'detras') => {
    const v = cara === 'delante' ? 'detalle-delante' : 'detalle-detras';
    const recogida = pagina.recogidas?.[cara] ?? null;
    return <Vista vista={v} captura={recogida ? vistas?.[v] ?? null : null} medida={medida(v)} nota={null}
      titulo={recogida ? `${cara === 'delante' ? 'DELANTE' : 'DETRÁS'}: ${recogida}` : undefined} vacio={recogida ? 'SIN DIBUJO' : 'SIN RECOGIDA'} />;
  };
  const observaciones = lineasObservaciones(pagina.observaciones === '—' ? '' : pagina.observaciones);
  const tablas = (
    <>
      {/* Sin ollaos, dicho: que nadie piense que falta la tabla. El de ganado los lleva en su dibujo. */}
      {pagina.ollaos.filas.length > 0 ? <Tabla tabla={pagina.ollaos} porTramo={porTramo} /> : !pagina.ganado && (
        <section className="hoja-tabla-bloque"><strong className="hoja-cab-grande">{pagina.ollaos.titulo}</strong></section>
      )}
      {pagina.ganchos && <Tabla tabla={pagina.ganchos} porTramo={porTramo} />}
    </>
  );
  return (
    <article className={`hoja-pagina${['', ' con-ganchos', ' vistas-minimas'][nivel]}${pagina.ganado ? ' hoja-ganado' : ''}${conDibujo ? ' con-cad' : ''}${aLoAncho ? ' tablas-a-lo-ancho' : ''}`} data-titulo={pagina.titulo} data-clave={pagina.clave} data-solo-ancho={soloAncho || undefined}>
      <header className="hoja-cabecera">
        <div className="hoja-logo"><img src="/logo-tgm-transparent.png" alt="TGM" /></div>
        <div>
          <span className="hoja-rotulo">CLIENTE</span>
          <strong className="hoja-cab-grande">{cabecera.cliente}</strong>
          <div className="hoja-cab-datos">
            <DatoCabecera etiqueta="REALIZADO POR" valor={cabecera.realizadoPor} />
            <DatoCabecera etiqueta="REVISADO POR" valor={cabecera.revisadoPor} />
          </div>
        </div>
        <div>
          <span className="hoja-rotulo">Nº PEDIDO</span>
          <strong className="hoja-cab-grande">{cabecera.numeroPedido}</strong>
          <div className="hoja-cab-datos">
            <DatoCabecera etiqueta="O.F." valor={cabecera.of} />
            <DatoCabecera etiqueta="FECHA" valor={cabecera.fecha} />
          </div>
        </div>
      </header>

      <h1 className="hoja-titulo">{pagina.titulo}</h1>

      <section className="hoja-banda">
        {pagina.banda.map((celda) => (
          <div key={celda.titulo} className="hoja-celda">
            <span className="hoja-rotulo">{celda.titulo}</span>
            {conDibujo ? (
              // Con el dibujo, cada celda en una línea (Iván, 10/12/2026: «algunos cogen en una línea»): el hueco que
              // deja la banda es para el dibujo. Si ni con la letra a 9 pt cabe, parte solo por los « · ».
              <strong className="hoja-celda-linea hoja-una-linea hoja-o-partir" data-letra-minima="9">
                {celda.lineas.map((l) => l.replace(/ /g, '\u00a0')).join(' · ')}
              </strong>
            ) : celda.lineas.map((linea, i) => <strong key={i} className="hoja-celda-linea">{linea}</strong>)}
            {celda.notas.map((nota, i) => <span key={i} className="hoja-celda-nota">{nota}</span>)}
          </div>
        ))}
      </section>

      <section className="hoja-cuerpo">
        <div className="hoja-columna">
          {pagina.grupos.map((grupo) => (
            <div key={grupo.titulo} className="hoja-grupo">
              <span className="hoja-rotulo">{grupo.titulo}</span>
              <dl>
                {grupo.datos.map((dato) => (
                  <div key={dato.etiqueta} className="hoja-dato">
                    <dt>{dato.etiqueta}</dt>
                    <dd>{dato.valores.map((valor, i) => <span key={i}>{conDibujo ? sinPartirMedidas(valor) : valor}</span>)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
          <div className="hoja-grupo">
            <span className="hoja-rotulo">MATERIAL</span>
            {/* En una línea: si no cabe, la letra baja hasta 7 pt y, si ni así, «…» (HojaPedido.tsx). */}
            {/* Con el dibujo, el material entero en dos líneas si hace falta: cortado con «…» se perdía (Iván, 10/12/2026). */}
            {conDibujo
              ? <p className="hoja-material hoja-material-entero">{pagina.material}</p>
              : <p className="hoja-material hoja-una-linea" data-letra-minima="7">{pagina.material}</p>}
            {/* Debajo, en una línea, los ML del corte de su lona (Iván, 16/11/2026). Si ni con la letra a 7 pt cabe (con
                restos), en dos líneas: cortado con «…» se perdían los ML de los restos (Iván, 15/12/2026). */}
            {pagina.metrosCorte && (
              <p className="hoja-material hoja-una-linea hoja-o-partir" data-letra-minima="7">{sinPartirMedidas(pagina.metrosCorte)}</p>
            )}
          </div>
          <div className="hoja-grupo hoja-grupo-observaciones">
            <span className="hoja-rotulo">OBSERVACIONES</span>
            {/* Una por línea, numeradas y siempre en negrita (Iván, 30/09/2026). */}
            {observaciones.length > 0 ? (
              <ol className="hoja-observaciones">
                {observaciones.map((linea, i) => (
                  <li key={i}><span className="hoja-obs-numero">{i + 1}.</span><span>{linea}</span></li>
                ))}
              </ol>
            ) : <p className="hoja-observaciones-vacias">—</p>}
          </div>
        </div>
        {/* El de ganado no tiene vistas 3D: el dibujo de confección de su plantilla. */}
        {pagina.ganado ? (
          <div className="hoja-dibujo hoja-dibujo-ganado"><DibujoGanado modelo={pagina.ganado.modelo} medidas={pagina.ganado.medidasCal} cantidad={pagina.ganado.cantidad} compacto /></div>
        ) : conDibujo && pagina.dibujoCad ? (
          // Con el dibujo de confección: las vistas con sus medidas en una columna y el dibujo, el resto del cuerpo.
          // Las tablas, debajo: a todo el ancho o, si así no caben las observaciones, solo bajo las vistas y el dibujo
          // (hoja.css, .tablas-a-lo-ancho).
          <>
            <div className="hoja-derecha">
              <div className="hoja-dibujo hoja-dibujo-cad">
                <div className="hoja-columna-vistas">
                  <div className="hoja-fila">{vista('delante')}{vista('detras')}</div>
                  {vista('lateral')}
                  {conDetalles && <div className="hoja-fila">{detalle('delante')}{detalle('detras')}</div>}
                </div>
                <DibujoCad dibujo={pagina.dibujoCad} />
              </div>
            </div>
            <div className="hoja-tablas">{tablas}</div>
          </>
        ) : (
          <div className="hoja-dibujo">
            <div className="hoja-fila">{vista('tres-cuartos')}{vista('tres-cuartos-detras')}</div>
            <div className="hoja-fila">{vista('delante')}{vista('detras')}{vista('lateral')}</div>
          </div>
        )}
      </section>

      {!conDibujo && tablas}
    </article>
  );
}

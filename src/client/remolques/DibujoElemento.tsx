import React from 'react';
import { altoParedLateral, recorteDelantero } from '../../remolques/calc/lona.ts';
import { cierrePuertaLateral } from '../../remolques/calc/puerta-lateral.ts';
import type { CalcParams } from '../../remolques/calc/params.ts';
import type { ElementoEscena } from '../../remolques/escena/tipos.ts';
import { DibujoRemolque } from './DibujoRemolque';
import { Escena3D } from './Escena3D';

// El dibujo de un elemento (lona o baquetón): el render 3D y, de respaldo, el dibujo técnico de la
// web de remolques. Lo usan la pantalla de Remolques y el pedido guardado abierto en Pedidos, para
// que los dos enseñen lo mismo. Sin `onSnapshotReady` ni `onObservacionesChange`: las
// observaciones se escriben por líneas en el formulario (Iván, 30/09/2026).
export function DibujoElemento({ elemento, params }: { elemento: ElementoEscena; params: CalcParams }) {
  if (elemento.tipo === 'lona') {
    const { input: lona, res } = elemento;
    const puerta = res.puertaLateral;
    const largo = res.lonaHecha.largo;
    const pared = altoParedLateral(lona);
    const fmt = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });
    return (
      <DibujoRemolque tipo="lona" input={lona} res={res} params={params}
        respaldo={(
          <><Escena3D modo="lona" medidasHechas={res.lonaHecha} largo={lona.largo} ancho={lona.ancho} anchoAtras={lona.anchoAtras}
            delanteraDesde={recorteDelantero(lona)}
            altoDelante={lona.altoDelante} altoAtras={lona.traseraPorArriba ? 0 : lona.altoAtras}
            aguas={lona.aguas} direccionAguas={lona.direccionAguas} radioCumbrera={lona.radioCumbrera} radioHombro={lona.radioHombro}
            radioEsquina={lona.radioEsquina} chaflan={lona.chaflan} modoChaflan={lona.modoChaflan} anchoPlanoSuperior={lona.anchoPlanoSuperior}
            radioChaflanAbajo={lona.radioChaflanAbajo} radioChaflanArriba={lona.radioChaflanArriba}
            ollaos={res.reparto}
            recogeDelante={lona.recogeDelante} recogeAtras={lona.recogeAtras}
            bastillaEnfundar={lona.bastillaEnfundar}
            tipoPerfil={lona.tipoPerfil} ventana={lona.ventana}
            ventanaAncho={lona.ventanaAncho} ventanaAlto={lona.ventanaAlto}
            material={lona.material} />
            {puerta && (
              <figure>
                <svg role="img" aria-label={`Puerta en el lateral ${puerta.lado}`} width="100%" height="90"
                  viewBox={`-2 -2 ${largo + 4} ${pared + 4}`} fill="none" stroke="currentColor">
                  <rect width={largo} height={pared} />
                  <path d={`M${puerta.inicio} ${pared} V${pared - puerta.alto} H${puerta.fin} V${pared}`} strokeWidth="2" />
                </svg>
                <figcaption className="rem-nota">
                  Delante a la izquierda · Lateral {puerta.lado} · {fmt(puerta.ancho)} × {fmt(puerta.alto)} cm
                  · A {fmt(puerta.distancia)} cm de {puerta.desde === 'delante' ? 'delante' : 'detrás'} · {cierrePuertaLateral(puerta)}
                </figcaption>
              </figure>
            )}
          </>
        )} />
    );
  }
  const { input: baq, res } = elemento;
  return (
    <DibujoRemolque tipo="baqueton" input={baq} res={res} params={params}
      respaldo={(
        <Escena3D modo="baqueton" medidasHechas={res.remolqueHecho} largo={baq.largo} ancho={baq.ancho}
          altoDelante={0} altoAtras={0} tipoPerfil="TIPO 01"
          baqueton={baq.baqueton} baquetonDelantero={res.baquetonDelantero} baquetonTrasero={res.baquetonTrasero}
          material={baq.material} ollaos={res.reparto} />
      )} />
  );
}

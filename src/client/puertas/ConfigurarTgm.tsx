import React, { useId, useMemo, useState } from 'react';
import { calcularPuertaDerivada } from '../../puertas/calcular.ts';
import { fichaDePuerta, fichaPorId, usaCotasCliente } from '../../puertas/clientes.ts';
import { sacoIntegradoEnrollable } from '../../puertas/saco.ts';
import { BASTILLA_ARRIBA_TGM, calcularTgm, conTramoMaximo, cotaDelVentanalTgm, derivarPuertaTgm, enrolleTgm, marcasDesdeCotasTgm, maxTubosTgm, SOLDADURA_BASE_TGM, TIRA_LATERAL, tramoVentanalDesdeCota, tubosPorTramoMaximo } from '../../puertas/tgm.ts';
import { VENTANA_HABITUAL } from '../../puertas/alvarellosRps.ts';
import type { Puerta } from '../../puertas/tipos.ts';
import { SelectField } from '../components/SelectField';
import { SegmentedField } from '../components/SegmentedField';
import { AlzadoPuerta } from './AlzadoPuerta';
import { PuertaRealista } from './realista/PuertaRealista';
import { NumeroPuerta as Numero } from './NumeroPuerta';
import { SimuladorEnrolle, SimuladorPuerta } from './SimuladorEnrolle';
import { TramosHoja } from './TramosHoja';
import { medidaPuerta, numeroPuerta, textoMedidasMm } from './medidasPuertas';

type Tgm = NonNullable<Puerta['tgm']>;
type PestanaTgm = 'medidas' | 'et' | 'saco' | 'otros';
// Pasos principales: medidas, E.T. y saco. El resto queda en «Otros ajustes».
const PESTANAS_TGM: Array<[PestanaTgm, string]> = [['medidas', 'Medidas'], ['et', 'E.T.'], ['saco', 'Saco'], ['otros', 'Otros ajustes']];

export function ConfigurarTgm({ p, cambiar, corte, derecha, letra, vistas }: {
  p: Puerta;
  cambiar: (p: Puerta) => void;
  corte?: React.ReactNode;
  derecha: 'alzado' | 'realista' | 'corte';
  letra: string;
  vistas?: React.ReactNode;
}) {
  const t = p.tgm!;
  const deLaHoja = usaCotasCliente(p);
  const cliente = deLaHoja ? 'Puertas genéricas' : fichaDePuerta(p).nombre;
  // Alvarellos: confección fija, de rejilla con E.T. sándwich arriba o de PVC con ventana; se pide el alto de la lona, no el del hueco.
  const conEtArriba = t.arriba === 'et', alvarellos = conTramoMaximo(p), pvcAlvarellos = alvarellos && t.lona === 'pvc';
  const valoresFicha = (fichaDePuerta(p).enrolle ?? fichaPorId('tgm')!.enrolle)!;
  const ayudaCotas = useId();
  const [pestana, setPestana] = useState<PestanaTgm>('medidas');
  const [borradorCotas, setBorradorCotas] = useState<string | null>(null);
  const [errorCotas, setErrorCotas] = useState('');
  const { enrolle, derivada, resultado } = useMemo(() => {
    const enrolle = enrolleTgm(p);
    return {
      enrolle,
      derivada: derivarPuertaTgm(p, enrolle) ?? { ...p, enrollable: { ...p.enrollable, sinVentanal: true } },
      resultado: calcularTgm(p, calcularPuertaDerivada, enrolle),
    };
  }, [p]);

  const datos = (cambios: Partial<Puerta>) => cambiar({ ...p, ...cambios, confirmada: false, ventanasConfirmadas: false });
  const medidas = (cambios: Partial<Tgm>, otros?: Partial<Puerta>) => datos({ ...otros, tgm: { ...t, ...cambios } });
  const ajustes = (cambios: Partial<Tgm['ajustes']>) => medidas({ ajustes: { ...t.ajustes, ...cambios } });
  const alternativas = t.abajo === 'envolvente' ? resultado.alternativasSaco : null;
  const piezas = [...resultado.piezas, ...(alternativas?.entero ?? [])];
  // Sin elegir (pedidos anteriores), lo decide el material: unido si el saco es de la misma lona.
  const sacoUnido = t.sacoUnido ?? sacoIntegradoEnrollable(p) !== null;
  const errores = resultado.avisos.filter(a => a.nivel === 'error').length;
  const marcas = enrolle?.colocacion.marcas ?? [];
  const cotas = t.ventanal ?marcas.slice(1).map((m, i) => numeroPuerta((m - marcas[i]) / 10)).reverse().join(' ') : '';
  const texto = (titulo: string, campo: 'of' | 'material' | 'color' | 'materialSaco' | 'materialCristal') => <label className="field puerta-campo">
    <span>{titulo}</span><input value={p[campo]} onChange={e => datos({ [campo]: e.target.value })} />
  </label>;

  function aplicarCotas() {
    const valores = (borradorCotas ?? cotas).trim().split(/[\s;]+/).filter(Boolean).map(v => Number(v.replace(',', '.')));
    const tubosManual = marcasDesdeCotasTgm(p, valores);
    if (!tubosManual) {
      setErrorCotas(`Escribe ${Math.max(1, t.nTubos - 1)} cotas positivas que quepan en el alto de la puerta. Comprueba antes las medidas del bajo.`);
      return;
    }
    medidas({ tubosManual });
    setErrorCotas('');
    setBorradorCotas(null);
  }

  function restaurarAjustes() {
    const { margen, desvio, altoPerfil, anchoPerfil, anguloPerfil, engordeMinimo, engorde, tolerancia, soldaduraEntrada } = valoresFicha;
    ajustes({ margen, desvio, altoPerfil, anchoPerfil, anguloPerfil, engordeMinimo, engorde, tolerancia, soldaduraEntrada, ...(valoresFicha.tramoMaximo ? { tramoMaximo: valoresFicha.tramoMaximo } : {}) });
  }

  /** Con el alto cambia cuántos tubos hacen falta, salvo que el número venga de la hoja. Los colocados a mano ya no valen. */
  function cambiarAltoLona(altoHueco: number, anadido: number) {
    const deLaCuenta = t.nTubos === tubosPorTramoMaximo(p, t.altoHueco + t.anadido) || !t.altoHueco;
    medidas({ altoHueco, anadido, tubosManual: null, ...(deLaCuenta ? { nTubos: tubosPorTramoMaximo(p, altoHueco + anadido) } : {}) }, { alto: altoHueco });
  }

  function elegirLona(opcion: string) {
    const lona = opcion === 'Rejilla' ? 'rejilla' : 'pvc';
    if (lona === t.lona) return;
    let material = p.material;
    if (lona === 'rejilla' && ['LAC650', 'LAC900'].includes(material.trim().toUpperCase())) material = 'REJILLA';
    if (lona === 'pvc' && /^rejilla\b/i.test(material)) material = 'LAC900';
    medidas({ lona }, { material });
  }

  return <>
    <div className="puerta-config-alzado puerta-config-tgm">
      <section className="puerta-config panel panel-vidrio" aria-label={`Configurador ${cliente}`}>
        <header><h2>Datos de la puerta</h2><span>{cliente}</span></header>
        <div className="tira-3d puerta-pestanas" role="tablist" aria-label="Partes de la puerta">{PESTANAS_TGM.map(([k, nombre]) => [k, k === 'saco' && alvarellos ? (pvcAlvarellos ? 'Ventana y fuelle' : 'Faldilla') : nombre] as const).map(([k, nombre]) => <button type="button" role="tab" key={k}
          aria-selected={pestana === k} className={`pestana ${pestana === k ? 'pestana-activa' : ''}`} onClick={() => setPestana(k)}>{nombre}</button>)}</div>
        {pestana === 'medidas' && <div className="puerta-campos form-rejilla">
          {texto('OF de puerta', 'of')}
          <Numero titulo="Cantidad de puertas iguales" unidad="cantidad" valor={p.cantidad || null} cambiar={v => datos({ cantidad: Math.trunc(v ?? 0) })} />
          <Numero titulo="Frente (mm)" valor={p.frente || null} cambiar={v => datos({ frente: v ?? 0 })} />
          {deLaHoja ? <Numero titulo="Alto terminado (mm)" valor={p.alto || null} cambiar={v => datos({ alto: v ?? 0 })} />
            : alvarellos ? <>
          <Numero titulo="Alto del pedido (mm)" valor={t.altoHueco || null} cambiar={v => cambiarAltoLona(v ?? 0, t.anadido)} />
          <Numero titulo="Añadido para enrollar (mm)" valor={t.anadido} cambiar={v => cambiarAltoLona(t.altoHueco, v ?? 0)} />
          <p className="puerta-ayuda puerta-campo-ancho">{t.altoHueco > 0 && <>La lona sale de <strong>{((t.altoHueco + t.anadido) * 10).toLocaleString('es-ES', { maximumFractionDigits: 1 })} mm</strong> de alto. </>}
            Si el pedido da el alto del hueco, escribe lo que se añade para enrollar; si ya da el total, deja 0.</p>
          </> : <>
          <Numero titulo="Alto del hueco (mm)" valor={t.altoHueco || null} cambiar={v => medidas({ altoHueco: v ?? 0 }, { alto: v ?? 0 })} />
          <Numero titulo={t.ventanal && t.abajo === 'saco' ? 'Alto total con saco (mm)' : 'Alto total (mm, opcional)'} valor={t.altoTotal} cambiar={altoTotal => medidas({ altoTotal })} />
          </>}
          {texto('Color de puerta', 'color')}
          {pvcAlvarellos && texto('Material de lona', 'material')}
          {!alvarellos && <>
          <SegmentedField label="Lona" value={t.lona === 'rejilla' ? 'Rejilla' : 'PVC'} options={['PVC', 'Rejilla']} onChange={elegirLona} />
          <SegmentedField label="Arriba" value={t.arriba === 'bastilla' ? 'Bastilla' : 'Varilla'} options={['Varilla', 'Bastilla']}
            onChange={v => medidas({ arriba: v === 'Bastilla' ? 'bastilla' : 'varilla' })} />
          {t.arriba === 'bastilla' ? <Numero titulo="Bastilla de arriba (cm)" unidad="cantidad"
            valor={t.bastillaArriba === undefined ? BASTILLA_ARRIBA_TGM : t.bastillaArriba}
            cambiar={bastillaArriba => medidas({ bastillaArriba })} />
            : <SegmentedField label="Varilla de arriba" value={t.varilla === 'blanca' ? 'Blanca 5,5' : t.varilla === 'negra' ? 'Negra 4,5' : ''}
              options={['Blanca 5,5', 'Negra 4,5']} missing={!t.varilla} onChange={v => medidas({ varilla: v === 'Blanca 5,5' ? 'blanca' : 'negra' })} />}
          </>}
          {!deLaHoja && !alvarellos && <label className="puerta-casilla puerta-campo-ancho">
            <input type="checkbox" checked={Boolean(t.ventanal)} onChange={e => {
              setBorradorCotas(null);
              setErrorCotas('');
              medidas({ ventanal: e.target.checked ? { tramo: Math.max(1, t.nTubos - (t.abajo === 'saco' ? 1 : 2)) } : undefined });
            }} />
            Ventanal de lado a lado
          </label>}
        </div>}
        {pestana === 'et' && <div className="puerta-campos form-rejilla">
          {!deLaHoja && <>
          <Numero titulo={`Número de tubos (máx. ${maxTubosTgm(p)})`} unidad="cantidad" valor={t.nTubos || null} cambiar={v => medidas({ nTubos: Math.trunc(v ?? 0) })} />
          <Numero titulo="Diámetro de los tubos (mm)" unidad="mm" valor={t.diametroTubo || null} cambiar={v => medidas({ diametroTubo: v ?? 0 })} />
          </>}
          <Numero titulo="Ancho de E.T. (mm)" valor={t.anchoEt || null} cambiar={v => medidas({ anchoEt: v ?? 0 }, { enrollable: { ...p.enrollable, anchoEt: v ?? 0 } })} />
          {!deLaHoja && <>
          {!alvarellos && <Numero titulo="Añadido para enrollar (mm)" valor={t.anadido} cambiar={v => medidas({ anadido: v ?? 0 })} />}
          <Numero titulo="Diámetro de enrolle (mm)" unidad="mm" valor={t.diametroEnrolle || null} cambiar={v => medidas({ diametroEnrolle: v ?? 0 })} />
          </>}
          {deLaHoja && <>
          <Numero titulo="Soldadura de la E.T. (cm, opcional)" unidad="cantidad" valor={t.soldaduraEt ?? null}
            cambiar={soldaduraEt => medidas({ soldaduraEt })} />
          {t.ventanal && <Numero titulo="Margen lateral del ventanal (mm)" valor={p.enrollable.margen}
            cambiar={v => datos({ enrollable: { ...p.enrollable, margen: v ?? 0 } })} />}
          <TramosHoja key={letra} p={p} medidas={medidas} entradas={derivada.entradas.length} />
          </>}
          {!deLaHoja && t.ventanal && <>
          <Numero titulo="Soldadura de la E.T. (cm)" unidad="cantidad" valor={t.soldaduraEt ?? null}
            cambiar={soldaduraEt => medidas({ soldaduraEt })} />
          <Numero titulo="Tramo del ventanal desde abajo" unidad="cantidad" valor={t.ventanal.tramo || null}
            cambiar={v => medidas({ ventanal: { tramo: v ?? 0 } })} />
          <label className="field puerta-campo puerta-campo-ancho">
            <span>Cotas de la hoja (cm, centro a centro, de abajo arriba)</span>
            <input aria-describedby={ayudaCotas} aria-invalid={Boolean(errorCotas)} value={borradorCotas ?? cotas} onChange={e => { setBorradorCotas(e.currentTarget.value); setErrorCotas(''); }}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); aplicarCotas(); } }} />
          </label>
          <p id={ayudaCotas} className="puerta-ayuda puerta-campo-ancho">Separa las cotas con espacios. En el tramo del ventanal, suma el ancho de una E.T. al plástico visible.</p>
          <div className="puerta-campo-ancho"><button type="button" className="ghost-button" onClick={aplicarCotas}>Aplicar cotas</button></div>
          {errorCotas && <p role="status" className="simulador-enrolle__error puerta-campo-ancho">{errorCotas}</p>}
          </>}
        </div>}
        {pestana === 'saco' && <div className="puerta-campos form-rejilla">
          {pvcAlvarellos ? <>
            <SegmentedField label="Ventana" value={t.ventana ? 'Sí' : 'No'} options={['No', 'Sí']}
              onChange={v => medidas({ ventana: v === 'Sí' ? t.ventana ?? { ancho: 0, ...VENTANA_HABITUAL } : undefined })} />
            <SegmentedField label="Fuelle" value={typeof t.faldilla === 'number' ? 'Sí' : 'No'} options={['No', 'Sí']}
              onChange={v => medidas({ faldilla: v === 'Sí' ? t.faldilla ?? 0 : null })} />
            {t.ventana && <>
              <Numero titulo="Ancho de la ventana (mm)" valor={t.ventana.ancho || null} cambiar={v => medidas({ ventana: { ...t.ventana!, ancho: v ?? 0 } })} />
              <Numero titulo="Alto del cristal cortado (mm)" valor={t.ventana.alto || null} cambiar={v => medidas({ ventana: { ...t.ventana!, alto: v ?? 0 } })} />
              <Numero titulo="Tramo de la ventana desde abajo" unidad="cantidad" valor={t.ventana.tramo || null} cambiar={v => medidas({ ventana: { ...t.ventana!, tramo: Math.trunc(v ?? 0) } })} />
              {texto('Material transparente', 'materialCristal')}
              <p className="puerta-ayuda puerta-campo-ancho">Va centrada entre los dos tubos de su tramo{t.ventana.alto > 4 && <> y se ven <strong>{((t.ventana.alto - 4) * 10).toLocaleString('es-ES', { maximumFractionDigits: 1 })} mm</strong> de alto</>}. Con 700 de corte salen dos cristales a lo ancho del rollo de 1400. El ancho es el que se ve; el cristal lleva 20 mm más por cada lado.</p>
            </>}
            {typeof t.faldilla === 'number' && <Numero titulo="Lo que cuelga el fuelle (mm)" valor={t.faldilla || null} cambiar={v => medidas({ faldilla: v ?? 0 })} />}
          </> : conEtArriba ? <SegmentedField label="Faldilla" value={t.abajo === 'saco' ? 'Sí' : 'No'} options={['No', 'Sí']}
            onChange={v => medidas({ abajo: v === 'Sí' ? 'saco' : 'tubo' }, { enrollable: { ...p.enrollable, sinSaco: v === 'No',
              ...(v === 'Sí' && t.abajo !== 'saco' ? { saco: 150 } : {}) } })} />
            : <SegmentedField label="Abajo" value={t.abajo === 'envolvente' ? 'Tubo con saco envolvente' : t.abajo === 'saco' ? 'Saco' : 'Tubo'} options={['Saco', 'Tubo', 'Tubo con saco envolvente']} onChange={v => {
            const abajo = v === 'Saco' ? 'saco' : v === 'Tubo' ? 'tubo' : 'envolvente';
            if (abajo === t.abajo) return;
            // En la hoja, el ventanal sigue en la misma cota aunque cambie lo de abajo.
            const cota = deLaHoja ? cotaDelVentanalTgm(p) : null;
            const tramo = cota === null ? null : tramoVentanalDesdeCota({ ...p, tgm: { ...t, abajo } }, cota);
            medidas({ abajo, ...(deLaHoja && t.ventanal ? { ventanal: tramo === null ? undefined : { tramo } } : {}) },
              { enrollable: { ...p.enrollable, sinSaco: abajo !== 'saco' } });
          }} />}
          {deLaHoja && t.abajo === 'saco' && t.lona !== 'rejilla' && <SegmentedField label="Saco" value={sacoUnido ? 'Unido a la puerta' : 'Aparte'}
            options={['Unido a la puerta', 'Aparte']} onChange={v => medidas({ sacoUnido: v === 'Unido a la puerta' })} />}
          {deLaHoja && t.abajo === 'saco' && t.lona !== 'rejilla' && <p className="puerta-ayuda puerta-campo-ancho">
            {sacoUnido ? 'Unido: sale de la misma lona de la puerta, doblado y soldado en la E.T. de abajo.' : 'Aparte: pieza suelta que se une con velcro.'}
          </p>}
          {t.abajo === 'saco' && <Numero titulo={conEtArriba ? 'Lo que cuelga la faldilla (mm)' : 'Saco útil (mm)'} unidad="mm" valor={p.enrollable.saco ?? null}
            cambiar={saco => datos({ enrollable: { ...p.enrollable, saco } })} />}
          {t.abajo === 'envolvente' && <Numero titulo="Saco terminado (mm)" valor={t.terminado ?? null} cambiar={terminado => medidas({ terminado })} />}
          {!alvarellos && t.abajo !== 'saco' && t.lona !== 'rejilla' && <Numero titulo="Soldadura del último tubo (mm)" valor={t.soldadura === undefined ? SOLDADURA_BASE_TGM : t.soldadura} cambiar={soldadura => medidas({ soldadura })} />}
          {t.abajo !== 'tubo' && t.lona !== 'rejilla' && !(deLaHoja && t.abajo === 'saco' && sacoUnido) && texto('Material del saco', 'materialSaco')}
        </div>}
        {pestana === 'otros' && <>
        <div className="puerta-campos form-rejilla">
          {!pvcAlvarellos && texto('Material de lona', 'material')}
          <Numero titulo="Rollo de lona (mm)" valor={p.rollo} cambiar={v => datos({ rollo: v ?? 0 })} />
          {t.lona === 'rejilla' && <SelectField label={conEtArriba ? 'PVC de las E.T. y de las tiras' : t.abajo === 'saco' ? 'PVC de las E.T. y del saco' : 'PVC de las E.T.'} value={t.materialEt} options={['LAC650', 'LAC900']}
            optionLabel={v => v} onChange={v => medidas({ materialEt: v === 'LAC650' ? 'LAC650' : 'LAC900' })} />}
          {!deLaHoja && <Numero titulo="Grosor de la lona (mm)" unidad="mm" valor={t.grosor || null} cambiar={v => medidas({ grosor: v ?? 0 })} />}
          {conEtArriba ? <Numero titulo="Tira de PVC de cada lado (mm)" valor={t.tira === undefined ? TIRA_LATERAL : t.tira}
            cambiar={tira => medidas({ tira })} />
            : !alvarellos && <SegmentedField label="Laterales" value={t.laterales === 'bastilla' ? 'Bastilla' : 'Al corte'} options={['Al corte', 'Bastilla']}
            onChange={v => medidas({ laterales: v === 'Bastilla' ? 'bastilla' : 'corte' })} />}
          {t.laterales === 'bastilla' && <Numero titulo="Bastilla por lado (mm)" valor={t.bastilla ?? null}
            cambiar={bastilla => medidas({ bastilla })} />}
          <label className="field puerta-campo puerta-campo-ancho"><span>Nota en el plano (opcional)</span>
            <textarea aria-label="Nota en el plano" placeholder="Indicaciones que saldrán debajo del dibujo de la puerta"
              value={p.notaPlano ?? ''} onChange={e => datos({ notaPlano: e.target.value })} /></label>
        </div>
        {!deLaHoja && <details className="puerta-tgm-ajustes" open>
          <summary>Ajustes del enrolle</summary>
          <div className="puerta-campos form-rejilla">
            <Numero titulo="Margen mínimo (mm)" unidad="mm" valor={t.ajustes.margen} cambiar={v => ajustes({ margen: v ?? 0 })} />
            {t.ajustes.engordeMinimo !== undefined && <Numero titulo="Engorde por vuelta, rollo apretado (mm)" unidad="mm" valor={t.ajustes.engordeMinimo} cambiar={v => ajustes({ engordeMinimo: v ?? 0 })} />}
            <Numero titulo={t.ajustes.engordeMinimo === undefined ? 'Engorde del rollo por vuelta (mm)' : 'Engorde por vuelta, rollo flojo (mm)'} unidad="mm" valor={t.ajustes.engorde ?? null} cambiar={v => ajustes({ engorde: v ?? 0 })} />
            <Numero titulo="Error al colocar cada tubo (mm)" unidad="mm" valor={t.ajustes.tolerancia ?? null} cambiar={v => ajustes({ tolerancia: v ?? 0 })} />
            {t.ajustes.soldaduraEntrada !== undefined && <Numero titulo="Soldadura de cada borde de la E.T. (mm)" unidad="mm" valor={t.ajustes.soldaduraEntrada} cambiar={v => ajustes({ soldaduraEntrada: v ?? 0 })} />}
            <Numero titulo="Desvío máximo (mm)" unidad="mm" valor={t.ajustes.desvio} cambiar={v => ajustes({ desvio: v ?? 0 })} />
            {t.ajustes.tramoMaximo !== undefined && <Numero titulo="Máximo entre dos tubos (mm)" unidad="mm" valor={t.ajustes.tramoMaximo} cambiar={v => ajustes({ tramoMaximo: v ?? 0 })} />}
            {!alvarellos && <>
            <Numero titulo="Alto del perfil fleco (mm)" unidad="mm" valor={t.ajustes.altoPerfil} cambiar={v => ajustes({ altoPerfil: v ?? 0 })} />
            <Numero titulo="Ancho del perfil fleco (mm)" unidad="mm" valor={t.ajustes.anchoPerfil} cambiar={v => ajustes({ anchoPerfil: v ?? 0 })} />
            <Numero titulo="Ángulo mínimo al perfil (°)" unidad="cantidad" valor={t.ajustes.anguloPerfil} cambiar={v => ajustes({ anguloPerfil: v ?? 0 })} />
            </>}
          </div>
          <button type="button" className="ghost-button" onClick={restaurarAjustes}>Restaurar valores por defecto</button>
        </details>}
        </>}
        <div className="puerta-cierre">
          <label className="puerta-casilla">
            <input type="checkbox" checked={p.confirmada && p.ventanasConfirmadas}
              onChange={e => cambiar({ ...p, confirmada: e.target.checked, ventanasConfirmadas: e.target.checked })} />
            Confirmado con el dibujo y los rollos reales
          </label>
        </div>
      </section>
      <div className="puerta-derecha">
        <div className="puerta-dibujo">
          {vistas}{derecha === 'corte' && corte ? corte
            : derecha === 'realista' ? <PuertaRealista puerta={derivada} resultado={resultado} letra={letra} />
            : <AlzadoPuerta puerta={derivada} resultado={resultado} letra={letra} />}
        </div>
        <section className="puerta-avisos panel panel-vidrio" aria-label="Comprobaciones de puerta">
          <h2>Qué falta o revisar <span>{errores} pendientes</span></h2>
          {resultado.avisos.length > 0 && <ul>{resultado.avisos.map(a => <li key={`${a.codigo}-${a.texto}`} className={a.nivel === 'error' ? 'es-error' : undefined}>
            {textoMedidasMm(a.texto)}
          </li>)}</ul>}
        </section>
      </div>
    </div>
    {deLaHoja ? <SimuladorPuerta p={derivada} /> : (enrolle ? <SimuladorEnrolle enrolle={enrolle} frente={p.frente * 10} lona={`${p.material} ${p.color}`} manual={t.tubosManual !== null} soloManual={Boolean(t.ventanal)}
      cambiarManual={tubosManual => medidas({ tubosManual })}
      recalcular={t.ajustes.soldaduraEntrada === undefined ? () => ajustes({ engordeMinimo: valoresFicha.engordeMinimo, engorde: valoresFicha.engorde, tolerancia: t.ajustes.tolerancia ?? valoresFicha.tolerancia, soldaduraEntrada: valoresFicha.soldaduraEntrada }) : undefined} />
      : <section className="simulador-enrolle panel panel-vidrio" aria-label="Simulador de enrolle">
        <h2>Simulador de enrolle</h2><p className="puerta-ayuda">{t.ventanal ? 'Completa las medidas y aplica las cotas de la hoja en E.T. para comprobar el enrolle.' : 'Escribe el frente y el alto del hueco para ver el enrolle.'}</p>
      </section>)}
    <details className="puerta-piezas panel panel-vidrio">
      <summary>Piezas calculadas · {piezas.reduce((s, x) => s + x.cantidad, 0)} piezas</summary>
      <table><thead><tr><th>Pieza</th><th>Corte (mm)</th><th>Material</th><th>Cantidad</th></tr></thead>
        <tbody>{[...piezas, ...(alternativas?.partido ?? [])].map(x => <tr key={x.id}><td>{alternativas?.partido.includes(x) ? 'Alternativa · ' : ''}{x.nombre}</td><td>{medidaPuerta(x.ancho)} × {medidaPuerta(x.alto)}</td>
          <td>{x.material}</td><td>{x.cantidad}</td></tr>)}</tbody>
      </table>
    </details>
  </>;
}

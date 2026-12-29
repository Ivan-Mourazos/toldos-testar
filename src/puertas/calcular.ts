import type { AvisoPuerta, Entrada, Hueco, ModeloPuerta, PiezaPuerta, Puerta, ResultadoPuerta } from './tipos.ts';
import { ROLLOS_PORTANOVA } from './clientePortanova.ts';
import { repartirPanos, type RepartoPanos } from './empates.ts';
import { marcasBolsillo } from './bolsillo.ts';
import { numerarBorde } from './unionesCorte.ts';
import { calcularSystemDock } from './systemDock.ts';
import { calcularAbrigo } from './abrigo.ts';
import { calcularCortina, esCortina } from './cortina.ts';
import { calcularSacoArena, REGLAS_SACO_ARENA } from './sacoArena.ts';
import { esSoloSaco, puertaDelSaco, quedarseConElSaco } from './soloSaco.ts';
import { calcularAraujo } from './araujo.ts';
import { calcularBelts } from './belts.ts';
import { calcularPuertasLuz } from './puertasluz.ts';
import { calcularSantaPau } from './santapau.ts';
import { abajoRejillaTgm, aumentoArribaTgm, calcularTgm, conTramoMaximo, corteFaldillaTgm, envoltorioTgm, marcaArribaTgm, rayasSoldaduraEtTgm, SANDWICH_ENROLLE, tiraLateralTgm } from './tgm.ts';
import { fichaDePuerta, puertaHabilitada, usaCotasCliente } from './clientes.ts';
import { anchoCristalVentanal, esRejilla, EXTRA_CACHO_VENTANAL, panoContinuoEnrollable, rejillaEnteraEnrollable, ROLLO_REJILLA, semianchoEtVentanal, SOLAPE_VENTANAL, tramosRejilla, ventanalesEnrollable } from './ventanalesEnrollable.ts';
import { ventanalesApilable } from './ventanalesApilable.ts';
import { flechaEmpate } from './marcasEmpate.ts';
import { ensancharPieza, huecosSinEscuadrado, llevaEscuadrado } from './escuadrado.ts';
import { bajoDobleSaco, desnivelSuelo, envoltorioDobleSaco, espejarPieza, inclinarSaco, pestanaDerecha, sacoApilable, sacoIntegradoEnrollable, sacoPuerta, sacoSoldadoEnEtTgm, sacoUtil, anchoSoldaduraSacoEnrollable, utilSacoExterior } from './saco.ts';

export const MODELOS_PUERTAS: Record<ModeloPuerta, string> = { PUERTAENR: 'Enrollable', PUERTAPLE: 'Apilable', PUERTAUTO: 'Autorreparable', SYSTEMDOCK: 'System Dock', ABRIGO: 'Abrigo', SACOARENA: 'Saco confeccionado', CORTINARIEL: 'Cortina con riel', CORTINASINRIEL: 'Cortina sin riel' };
export const REGLAS_ENROLLABLE = { solapeEntrada:7.5, corteEntrada:8, unionNormal:2 };
export function solapeEntradaEnrollable(p: Puerta): number {
  return p.tgm?.lona === 'pvc' || p.tgm?.arriba === 'et' ? p.tgm.anchoEt : REGLAS_ENROLLABLE.solapeEntrada;
}
const n = (x: number) => Math.round(x * 10000) / 10000;
const positivo = (x: number) => Number.isFinite(x) && x > 0 && x <= 3000;
const numero = (x: number) => x.toLocaleString('es-ES', { maximumFractionDigits: 2 });
// Los rollos de Portanova para todas las puertas, también las que se empiezan a mano (Iván, 25/10/2026).
export function nuevaPuerta(modelo: ModeloPuerta = 'PUERTAENR'): Puerta {
  return { modelo, articuloOrigen:'', frente: 0, alto: 0, of: '', cantidad: 1, margenMarcas:1.5, confirmada: false, ventanasConfirmadas: false, bolsillo:false, medidasBolsillo:{distancia:0,ancho:0,lado:'izquierdo',altoSuperior:null},
    material: 'LAC900', color: '', materialCristal: 'TRANSP. 1000MI', materialSaco: 'LAC900 NEGRO', sacoDiagonalesAmarillas: false,
    ...ROLLOS_PORTANOVA, ...(modelo==='ABRIGO'?{abrigo:{parte:'frente' as const,corto:0},material:'LONA 3 MM',color:'NEGRO',rollo:160,ventanasConfirmadas:true}:{}), ...(modelo==='SACOARENA'?{material:REGLAS_SACO_ARENA.material,color:REGLAS_SACO_ARENA.color,rollo:REGLAS_SACO_ARENA.rollo,ventanasConfirmadas:true}:{}), observaciones: '', entradas: [], ventanas: [],
    enrollable: { T: 0, D: 60, margen: 0, empates: [], saco: 120 },
    apilable: { pie: 0, pasos: [], cabecera: 0, bolsillo: 24, saco: null, doble: false, empates: null },
    autorreparable: { empates: [], saco: 120 } };
}
/** Lo que sobresale la E.T. por cada lado del frente (apilables de más de 6 m: 1 cm). Las cintas se miden desde
 * el borde de la puerta; en la E.T. van desplazadas esta cantidad. */
export function desfaseCintas(e: Pick<Entrada, 'largo'>, frente: number): number {
  const d = (e.largo - frente) / 2;
  return Number.isFinite(d) && d > 0 && d < 5 ? n(d) : 0;
}
export function alturasTubos(p: Puerta): number[] {
  let y = p.apilable.pie;
  return [y, ...p.apilable.pasos.map(paso => (y = n(y + paso)))];
}
/** Altura desde abajo de una ventana centrada en el tramo entre el tubo n y el n + 1, o null si ese tramo no existe. */
export function yEnTramo(p: Puerta, tramo: number, alto: number): number | null {
  const t = p.modelo === 'PUERTAENR' ? p.entradas.map(e => e.altura) : alturasTubos(p);
  if (!Number.isInteger(tramo) || tramo < 1 || tramo >= t.length) return null;
  return n((t[tramo - 1] + t[tramo]) / 2 - alto / 2);
}
export function huecosEntrada(largo: number, diametro: number, cintas: number[] = [], altoEt?: number): Hueco[] {
  const alto = altoEt ?? (diametro === 42 ? 13.5 : 12), h = diametro === 42 ? 9.5 : 7.5;
  return [{ x: 1, y: (alto - h) / 2, ancho: 5, alto: h, radio: 0.5 },
    { x: largo - 6, y: (alto - h) / 2, ancho: 5, alto: h, radio: 0.5 },
    ...cintas.map(x => ({ x, y: (alto - h) / 2, ancho: 12, alto: h, radio: 0.5 }))];
}
const seCruzan = (a: Hueco, b: Hueco) => a.x < b.x + b.ancho - 0.001 && b.x < a.x + a.ancho - 0.001 && a.y < b.y + b.alto - 0.001 && b.y < a.y + a.alto - 0.001;

// En las puertas de gris 9006 (plata en el stock) las E.T. se cortan en gris 7038 (Iván, 03/12/2026).
const COLOR_PLATA = /(?:GRIS\s+)?PLATA(?:\s+9006)?|GRIS\s+9006|\b9006\b/i;
function etPlataEnGris7038(r: ResultadoPuerta): ResultadoPuerta {
  let cambiadas = 0;
  for (const x of r.piezas) {
    if (x.clase !== 'entrada' || /^(?:saco|faldilla)/i.test(x.nombre) || /\/\s*NEGRO/i.test(x.material) || !COLOR_PLATA.test(x.material)) continue;
    x.material = x.material.replace(COLOR_PLATA, 'GRIS 7038'); cambiadas++;
  }
  if (cambiadas && !r.avisos.some(a => a.codigo === 'ET_7038'))
    r.avisos.push({ codigo: 'ET_7038', nivel: 'aviso', texto: 'Puerta plata: las E.T. se cortan en gris 7038.' });
  return r;
}

export function calcularPuerta(p: Puerta): ResultadoPuerta {
  return etPlataEnGris7038(calcularPuertaSinEt7038(p));
}

function calcularPuertaSinEt7038(p: Puerta): ResultadoPuerta {
  if (esCortina(p)) return calcularCortina(p);
  if (p.modelo === 'ABRIGO') return calcularAbrigo(p);
  if (p.modelo === 'SACOARENA') return calcularSacoArena(p);
  if (esSoloSaco(p)) return quedarseConElSaco(calcularPuertaSinEt7038(puertaDelSaco(p)), p);
  if(p.clientePuertas&&!puertaHabilitada(p))return {version:1,piezas:[],alternativasSaco:null,empates:[],uniones:[],bolsillo:null,avisos:[{codigo:'CLIENTE_SIN_REGLAS',nivel:'error',texto:fichaDePuerta(p).aviso??'Falta contrastar las reglas de este cliente.'}]};
  if (p.araujo) return calcularAraujo(p);
  if (p.santapau) return calcularSantaPau(p);
  if (p.belts) return calcularBelts(p);
  if (p.puertasluz) return calcularPuertasLuz(p);
  if (p.tgm) return calcularTgm(p, calcularPuertaDerivada);
  if (p.modelo === 'SYSTEMDOCK') return calcularSystemDock(p);
  return calcularPuertaDerivada(p);
}

/** Calcula las piezas de una puerta con sus cotas y entradas ya resueltas. */
export function calcularPuertaDerivada(p: Puerta): ResultadoPuerta {
  return etPlataEnGris7038(calcularDerivadaSinEt7038(p));
}

function calcularDerivadaSinEt7038(p: Puerta): ResultadoPuerta {
  const piezas: PiezaPuerta[] = [], avisos: AvisoPuerta[] = [];
  const aviso = (codigo: string, texto: string, nivel: 'error' | 'aviso' = 'error') => { if (!avisos.some(a => a.codigo === codigo && a.texto === texto)) avisos.push({ codigo, texto, nivel }); };
  const r: ResultadoPuerta = { version: 1, piezas, alternativasSaco: null, empates: [], uniones:[], bolsillo:null, avisos };
  const sinSaco = p.modelo === 'PUERTAENR' && p.enrollable.sinSaco;
  const rejilla = p.modelo === 'PUERTAENR' && p.tgm?.lona === 'rejilla';
  if (!p.confirmada) aviso('MODELO', 'Falta marcar «Confirmado con el dibujo»: comprueba el modelo, las medidas y las ventanas con el dibujo del cliente.');
  if (!sinSaco && (p.modelo==='PUERTAENR'||p.modelo==='PUERTAUTO') && sacoUtil(p)===null) aviso('SACO', 'Falta el saco útil del pedido (en mm: 80, 110, 120…).');
  if(p.articuloOrigen && p.articuloOrigen!==p.modelo)aviso('ARTICULO_MODELO',`En RPS pone ${p.articuloOrigen} pero has elegido ${MODELOS_PUERTAS[p.modelo].toLowerCase()}: mira en el dibujo del cliente cuál es.`, 'aviso');
  if (!positivo(p.frente) || !positivo(p.alto)) aviso('MEDIDAS', 'Faltan el frente y el alto de la puerta (en cm).');
  if (!Number.isInteger(p.cantidad) || p.cantidad < 1 || p.cantidad > 50) aviso('CANTIDAD', 'La cantidad de puertas iguales tiene que ser un número entero entre 1 y 50.');
  if (!positivo(p.rollo)) aviso('ROLLO', 'Falta el ancho del rollo de lona (en «Materiales y rollos»).');
  if (!p.material.trim() || !p.color.trim()) aviso('MATERIAL', 'Faltan el material o el color de la lona.');
  // Con la casilla única las dos van juntas; solo un pedido guardado antes puede tener una sin la otra.
  if (p.confirmada && !p.ventanasConfirmadas) aviso('VENTANAS', 'Falta confirmar las ventanas con el dibujo (o que la puerta es ciega).');
  if (!p.of.trim() || p.of.trim().toUpperCase()==='SIN OF') aviso('SIN_OF', 'Sin OF: se puede ver y revisar, pero no se guardan archivos hasta poner la OF.', 'aviso');
  if (p.modelo === 'PUERTAPLE' && /enrollable|varilla\s+superior/i.test(p.observaciones)) aviso('TEXTO_MODELO', 'El texto del pedido habla de enrollable o de varilla superior: comprueba en el dibujo que es apilable.', 'aviso');
  const franjaApilable = p.modelo === 'PUERTAPLE' && Boolean(p.apilable.ventanales?.length);
  // Mosquitera (AR2605828, AR2602026): ventanas de rejilla hechas como el transparente; solo cambia el material (Iván, 01/12/2026).
  const mosquitera = /mosquitera/i.test(p.observaciones);
  if (esRejilla(p.materialCristal) && p.rolloCristal !== ROLLO_REJILLA) aviso('ROLLO_REJILLA', `El rollo de la rejilla es de ${ROLLO_REJILLA * 10} mm: ponlo en «Rollo transparente».`, 'aviso');
  if (mosquitera && !esRejilla(p.materialCristal)) aviso('MOSQUITERA', 'El pedido lleva mosquitera: pon la rejilla en «Material transparente» (por ejemplo, REJ. 3ª AZUL 5015).', 'aviso');
  if ((!rejilla && !mosquitera && /rejilla/i.test(p.observaciones)) || (!franjaApilable && /franja corrida/i.test(p.observaciones))
    || /anti\s*vand[aá]lica|recambio/i.test(p.observaciones)) aviso('FUERA_FASE', 'El texto del pedido pide algo que la web todavía no despieza (rejilla, antivandálica, recambio…): hazlo a mano.');
  if (avisos.some(a => ['MEDIDAS', 'CANTIDAD'].includes(a.codigo))) return r;
  const bastilla = p.tgm?.laterales === 'bastilla' ? p.tgm.bastilla ?? 0 : 0;
  const envoltorio = envoltorioTgm(p);
  if (p.tgm?.laterales === 'bastilla' && !positivo(bastilla)) aviso('TGM_BASTILLA', 'Introduce la bastilla por lado en el pedido.');
  const tira = tiraLateralTgm(p);
  if (p.tgm?.laterales === 'tira' && !(positivo(tira) && 2 * tira < p.frente)) aviso('TGM_TIRA', 'Escribe cuánto mide la tira de cada lado; las dos tienen que caber en el frente.');
  if (p.tgm && p.tgm.abajo !== 'saco' && p.tgm.soldadura !== undefined && !positivo(p.tgm.soldadura ?? 0))
    aviso('TGM_SOLDADURA', 'Introduce una soldadura del último tubo mayor que cero.');
  if (envoltorio && (envoltorio.bajoLona < 0.5 || !positivo(envoltorio.terminado) ||
      envoltorio.bajoLona + p.tgm!.diametroTubo / 10 > envoltorio.terminado ||
      envoltorio.alto < 16 || p.frente <= 6 || envoltorio.terminado + envoltorio.soldadura >= p.alto))
    aviso('TGM_ENVOLTORIO', 'Revisa el saco terminado. El tubo debe caber bajo la raya del cierre con al menos 5 mm libres sobre el doblez. Comprueba también el espacio para la pestaña y la soldadura.');
  if (avisos.some(a => ['TGM_BASTILLA', 'TGM_TIRA', 'TGM_ENVOLTORIO', 'TGM_SOLDADURA'].includes(a.codigo))) return r;
  const escuadrado = llevaEscuadrado(p);
  const ancho = p.frente + (!escuadrado && p.modelo === 'PUERTAPLE' && p.frente > 600 ? 2 : 0);
  const lateral = (ancho - p.frente) / 2;
  if (lateral || escuadrado) aviso('ESCUADRADO', 'Frente mayor de 6 m: se añade 1 cm por cada lado para escuadrar.', 'aviso');
  const lona = `${p.material.trim()} ${p.color.trim()}`.trim();
  const materialEntrada = rejilla ? `${p.tgm!.materialEt} ${p.color.trim()}`.trim() : lona;
  // Puerta negra (9005) con saco negro: es el mismo material, así que el saco se corta en la lona de la puerta, entero y
  // sin la alternativa en dos (Iván, 20/11/2026, AR2605669). Antes solo lo hacían las apilables.
  const esNegro = (texto: string) => /negro|9005|\bblack\b/i.test(texto);
  const sacoEnLona = !sacoSoldadoEnEtTgm(p) && esNegro(p.color) && esNegro(p.materialSaco);
  const materialSaco = sacoEnLona ? lona : p.materialSaco, rolloSaco = sacoEnLona ? p.rollo : p.rolloSaco;
  function pieza(nombre: string, clase: PiezaPuerta['clase'], w: number, h: number, material = lona, rollo = p.rollo, cantidad = 1): PiezaPuerta {
    return { id: `${clase}-${piezas.length}-${nombre}`, nombre, clase, ancho: n(w), alto: n(h), material, rollo, cantidad: cantidad * p.cantidad,
      of: p.of.trim() || 'SIN OF', radio: 0, contorno: [[0,0],[n(w),0],[n(w),n(h)],[0,n(h)]], marcas: [], textos: [], huecos: [] };
  }
  const agregar = (x: PiezaPuerta) => {
    // La rejilla se corta tumbada, con su ancho a lo largo del rollo, como en la puerta (Iván, 02/12/2026, AR2605828 B).
    if (x.clase === 'cristal' && esRejilla(x.material) && x.alto <= x.rollo) x.sinGiro = true;
    piezas.push(x); return x;
  };
  // Las cintas (recortes centrales) se escriben desde el borde de la puerta, como en el dibujo del cliente, y
  // su lado derecho es simétrico respecto al frente. Si la E.T. es más larga que el frente (apilables de más
  // de 6 m: 1 cm por lado para escuadrar), se pasan a la E.T. sumando esa mitad. Sin esto, en el AR2605391
  // (864, E.T. 866) la cinta de la izquierda quedaba a 29 del borde de la E.T. y la de la derecha a 31.
  const huecosET = (e: Entrada): Hueco[] => escuadrado ? huecosSinEscuadrado(e, p.frente) : e.huecos.map(h => {
    const extremo = h.x <= 1.01 ? 'izquierda' as const : h.x + h.ancho >= e.largo - 1.01 ? 'derecha' as const : null;
    return extremo ? { ...h, abierto: extremo } : { ...h, x: n(h.x + desfaseCintas(e, p.frente)) };
  });
  function marca(x:PiezaPuerta,y:number,direccion?:1|-1,m=p.margenMarcas) {
    y=n(y);
    if(y<0||y>x.alto) return;
    if(x.marcas.some(s=>Math.abs(s[1]-y)<.001&&Math.abs(s[3]-y)<.001&&Math.abs(s[2]-s[0])>x.ancho/2))return;
    x.marcas.push([m,y,x.ancho-m,y]);
    if(direccion){const cx=x.ancho/2,base=n(y+direccion),punta=n(base+direccion*1.53205);
      x.marcas.push([cx,y,cx,base],[cx-.8,base,cx+.8,base],[cx-.8,base,cx,punta],[cx,punta,cx+.8,base]);
    }
  }
  function comprobarHueco(v: Hueco, w: number, h: number, nombre: string) {
    if (![v.x,v.y,v.ancho,v.alto,v.radio].every(Number.isFinite) || !positivo(v.ancho) || !positivo(v.alto) || v.radio < 0 || 2 * v.radio > Math.min(v.ancho,v.alto) || v.x < 0 || v.y < 0 || v.x + v.ancho > w + 0.01 || v.y + v.alto > h + 0.01) aviso('HUECO', `${nombre}: hueco o radio fuera de la pieza.`);
  }
  const paneles: Array<{ pieza: PiezaPuerta; desde: number; hasta: number }> = [];
  let numeroUnion = 0;
  function panel(nombre: string, desde: number, hasta: number) {
    const x = agregar(pieza(nombre, 'pano', ancho, hasta - desde));
    x.origenAlzado = [-lateral, desde];
    if (p.modelo === 'PUERTAENR' && p.enrollable.ventanasPequenas) x.rotulosEnHueco = true;
    paneles.push({ pieza: x, desde, hasta }); return x;
  }
  // Apilables y enrollables: el empate en una E.T. va como en las apilables (Iván, 06/11/2026, AR2605429).
  const etUne=p.modelo==='PUERTAPLE'||p.modelo==='PUERTAENR';
  function reparto(plan:RepartoPanos,nombre:string) {
    if(plan.error) aviso('EMPATE',plan.error);
    const numeros = plan.uniones.map(() => ++numeroUnion);
    for(const [i,t] of plan.tramos.entries()) {
      const x=panel(`${nombre}${plan.tramos.length>1?` ${i+1}`:''}`,t.desde,t.hasta);
      if(t.unionInferior!==undefined) {
        const u=plan.uniones[t.unionInferior];
        if(u.tubo) marca(x,u.solape,-1);
        else { marca(x,u.solape); x.marcas.push(...flechaEmpate(x.ancho/2,u.solape,-1)); }
        // Apilable: en un tubo la E.T. ya une los dos paños y no lleva mininúmeros (Iván, 23/10/2026, AR2605035).
        if(!(u.tubo && etUne)) numerarBorde(x,numeros[t.unionInferior],'abajo');
      }
      if(t.unionSuperior!==undefined) {
        const u=plan.uniones[t.unionSuperior];
        // Iván, 27/10/2026: en los empates normales se marca solo el paño superior; abajo quedan los mininúmeros.
        if(!(u.tubo && etUne)) numerarBorde(x,numeros[t.unionSuperior],'arriba');
        if(u.tubo && p.entradas[u.tubo-1]) x.huecos.push(...huecosET(p.entradas[u.tubo-1]).map(h=>({...h,y:n(x.alto-u.solape+h.y)})));
        // Apilable: la E.T. que va dentro del paño se rotula en él, para que no parezca que falta (Iván, 23/10/2026).
        if(u.tubo && etUne) (x.entradasIncorporadas??=[]).push({tubo:u.tubo,y:n(x.alto-u.solape/2),alto:u.solape});
      }
    }
  }
  // Mosquitera (Iván, 02/12/2026, AR2605828): la rejilla va entera como un paño; si no cabe en el rollo, se empata donde
  // se acaban los 3 m con 2 cm de solape, como los paños de siempre (raya y flecha en la de arriba, mininúmeros en las
  // dos). Cada E.T. que la cruza lleva su raya de rotulador con flecha en el borde de abajo, para saber dónde va.
  // `desde` y `hasta`, de abajo arriba; `ets`, las E.T. que la cruzan (con su origen en el alzado).
  function rejillaEmpatada(nombre: string, desde: number, hasta: number, x0: number, w: number, ets: PiezaPuerta[]) {
    const plan = tramosRejilla(desde, hasta, w, p.rolloCristal);
    if (plan.error) aviso('EMPATE', `Rejilla: ${plan.error}`);
    const numeros = plan.uniones.map(() => ++numeroUnion);
    // Las rayas no llegan al borde: empiezan pasados los 2 cm que montan las tiras de los lados, y un poco más
    // (Iván, 02/12/2026).
    const margenRaya = SOLAPE_VENTANAL + p.margenMarcas;
    for (const [i, t] of plan.tramos.entries()) {
      const x = agregar(pieza(`${nombre}${plan.tramos.length > 1 ? ` · ${i + 1}` : ''}`, 'cristal', w, t.hasta - t.desde, p.materialCristal, p.rolloCristal));
      x.origenAlzado = [x0, n(t.desde)];
      if (t.unionInferior !== undefined) {
        const u = plan.uniones[t.unionInferior];
        marca(x, u.solape, undefined, margenRaya); x.marcas.push(...flechaEmpate(x.ancho / 2, u.solape, -1));
        numerarBorde(x, numeros[t.unionInferior], 'abajo');
      }
      if (t.unionSuperior !== undefined) numerarBorde(x, numeros[t.unionSuperior], 'arriba');
      for (const et of ets) if (et.origenAlzado) marca(x, et.origenAlzado[1] - t.desde, 1, margenRaya);
    }
  }
  // La E.T. de TGM se corta al ancho del pedido y se suelda 2-3 cm arriba y abajo, con el tubo en el centro (Q-TGM03).
  const corteEt = p.modelo === 'PUERTAENR' ? p.enrollable.anchoEt ?? REGLAS_ENROLLABLE.corteEntrada : 0;
  function piezaEntrada(nombre: string, eje: number, largo: number, alto: number, material: string, huecos: Hueco[] = []) {
    const x = agregar(pieza(nombre, 'entrada', largo, alto, material));
    x.huecos = [...huecos];
    x.origenAlzado = [0, eje - alto / 2];
    return x;
  }
  function entrada(e: Entrada, i: number) {
    const alto = p.modelo === 'PUERTAENR' ? corteEt : e.alto;
    return piezaEntrada(`Entrada de tubo ${i + 1}`, e.altura, e.largo - (escuadrado ? 2 : 0), alto, materialEntrada, huecosET(e));
  }
  /** Iván, 25/11/2026: entre dos ventanales corridos siempre van una E.T. delantera y otra trasera. */
  function entradaEntreVentanales(numero: number, eje: number, largo: number, alto: number, huecos: Hueco[] = []) {
    const nombre = `Entrada entre ventanales ${numero}`;
    const delantera = piezaEntrada(`${nombre} · delantera`, eje, largo, alto, lona, huecos);
    // Iván, 26/11/2026 (AR2605742): solo la delantera lleva los recortes; la trasera va entera.
    piezaEntrada(`${nombre} · trasera`, eje, largo, alto, lona);
    // Los cachos se emparejan con la delantera. La trasera no lleva mininúmeros.
    return delantera;
  }
  function numerarCacho(cacho: PiezaPuerta, otra: PiezaPuerta, x: number) {
    const [ax, ay] = cacho.origenAlzado!, [bx, by] = otra.origenAlzado!;
    const y = n((Math.max(ay, by) + Math.min(ay + cacho.alto, by + otra.alto)) / 2);
    const numero = ++numeroUnion;
    for (const [destino, ox, oy] of [[cacho, ax, ay], [otra, bx, by]] as const)
      (destino.unionesCorte ??= []).push({ x: n(x - ox), y: n(y - oy), numero });
  }
  function sacoConPestana(w: number, h: number, pestana: number, altoPestana: number, desde: number, nombre = 'Saco') {
    const x = pieza(nombre, 'saco', w + pestana, h, materialSaco, rolloSaco);
    x.contorno = [[pestana,0],[w+pestana,0],[w+pestana,h],[pestana,h],[pestana,desde+altoPestana],[0,desde+altoPestana],[0,desde],[pestana,desde]];
    return x;
  }
  if (p.modelo === 'PUERTAENR') {
    const e = p.enrollable, ventanales=ventanalesEnrollable(p);
    const solapeEt = solapeEntradaEnrollable(p);
    const mitadEt = semianchoEtVentanal(p), aumentoArriba = aumentoArribaTgm(p), marcaArriba = marcaArribaTgm(p);
    const soldaduraEt = rayasSoldaduraEtTgm(p);
    // Puertas genéricas: la raya va en el otro borde de su E.T., al ancho que tenga; Portanova, a 7,5.
    const bordeEt = usaCotasCliente(p) ? solapeEt : 7.5;
    const altoVentanales=ventanales.reduce((s,v)=>s+v.D,0), s = sacoPuerta(p);
    const sacoIntegrado = sacoIntegradoEnrollable(p);
    // Sin saco, se corta lona por debajo del bajo terminado para doblarla y soldarla alrededor del tubo (Q-TGM04).
    const bajoRejilla = abajoRejillaTgm(p);
    const origenInferior = bajoRejilla ? bajoRejilla.bajoLona
      : sinSaco ? (envoltorio?.bajoLona ?? 0) - (e.cierreBajo ?? 0) : sacoIntegrado?.bordeCorte ?? s.rematado;
    // La E.T. que no lleva el ventanal, arriba o abajo (Iván, 27/10/2026, AR2605247): ni se corta ni se marca.
    const ciega=panoContinuoEnrollable(p);
    const etVentanal=(t:Entrada)=>!ciega&&(Boolean(e.sinEtArriba)&&Math.abs(t.altura-(p.alto-e.T))<.01
      ||Boolean(e.sinEtAbajo)&&Math.abs(t.altura-(p.alto-e.T-altoVentanales))<.01);
    // El paño inferior arranca en el rematado del saco, lo libre (13 con el de 120), y acaba donde siempre; el saco
    // sube 2 más para la soldadura (Iván, 24/10/2026).
    const bordeSuperior = p.alto - e.T - (e.sinEtArriba ? 0 : mitadEt);
    const bordeInferior = p.alto - e.T - altoVentanales + (e.sinEtAbajo ? 0 : mitadEt);
    const inferior = n(bordeInferior - origenInferior);
    if (!ciega && (!positivo(e.T) || ventanales.some(v=>!positivo(v.D)||v.altoVisible<=0||!Number.isFinite(v.margen)||v.margen<0||2*v.margen>=p.frente) || e.T + altoVentanales >= p.alto)) aviso('VENTANAL', 'Revisa T, las cotas de los ventanales y los márgenes laterales.');
    // Las E.T. de los bordes del ventanal salen de «Entradas de tubo», no de T y D: si falta alguna, la web cortaba
    // menos E.T. de las que lleva la puerta sin avisar (AR2605639: solo la de 60, faltaban las de 131 y 191).
    if (!ciega && !rejilla && positivo(e.T)) {
      // Las de entre ventanales las pone la web (delantera y trasera); las de arriba y abajo, el pedido.
      // Iván, 19/11/2026: obligatorias, y el alzado y el plano solo dibujan las que están metidas.
      const bordes=[...e.sinEtArriba?[]:[n(p.alto-e.T)],...e.sinEtAbajo?[]:[n(p.alto-e.T-altoVentanales)]];
      const faltan=bordes.filter(y=>!p.entradas.some(t=>Math.abs(t.altura-y)<=1));
      if(faltan.length)aviso('ET_FALTA',`Falta la E.T. del ventanal con el eje a ${faltan.map(y=>numero(y)).join(' y ')} cm (alto − T y − D): añádela en «Entradas de tubo» o escribe los tramos del dibujo. Si no lleva, marca «Sin E.T.».`);
    }
    const incorporadas=new Set<number>();
    // Sin ventanal, un solo paño del rematado del saco a la cabecera (Iván, 06/11/2026, AR2605429).
    const panos=ciega
      ? [['inferior',n(p.alto+aumentoArriba-origenInferior),origenInferior]] as const
      : [['superior',p.alto+aumentoArriba-bordeSuperior,bordeSuperior],['inferior',inferior,origenInferior]] as const;
    for (const [nombre,h,origen] of panos) {
      // En rejilla los paños se reparten por el ancho del rollo, con la unión normal de 2 cm.
      const manual=rejilla?[]:e.empates.filter(u=>u.pano===nombre);
      const tubos=rejilla?[]:p.entradas.map((t,i)=>({eje:t.altura-origen,solape:solapeEt,tubo:i+1})).filter(t=>!etVentanal(p.entradas[t.tubo-1]));
      const aumentoBajo = sacoIntegrado && nombre === 'inferior' ? s.rematado - origen : 0;
      const indicados = manual.map(u => {
        // En PVC TGM, un empate en la E.T. sigue la posición y el ancho actuales del tubo.
        const tubo = p.tgm?.lona === 'pvc' && u.tubo ? tubos.find(t => t.tubo === u.tubo) : undefined;
        return tubo ?? { eje: u.altura + aumentoBajo, solape: u.solape, tubo: u.tubo };
      });
      const evitar=p.tgm?.arriba==='et'?p.entradas.map(t=>({desde:t.altura-origen-solapeEt/2,hasta:t.altura-origen+solapeEt/2})):[];
      const plan=repartirPanos({desde:0,hasta:h,frente:ancho + 2 * bastilla,rollo:p.rollo,tubos,normal:true,evitar,indicados:indicados.length?indicados:undefined});
      const antes=paneles.length;
      reparto(plan,ciega?'Paño':`Paño ${nombre}`);
      r.uniones.push(...plan.uniones.map(u=>({altura:u.eje+origen,solape:u.solape,tubo:u.tubo})));
      plan.uniones.forEach(u=>{if(u.tubo)incorporadas.add(u.tubo);});
      // El origen del tramo se conserva también para el alzado y las ventanas de la futura ficha.
      const grupo=paneles.slice(antes);
      // También en el dibujo: sin esto los mininúmeros de los paños salían contados desde el bajo de la puerta (27/10/2026).
      for(const panel of grupo) {panel.desde+=origen;panel.hasta+=origen;panel.pieza.origenAlzado=[-lateral,panel.desde];}
      const marcarEn=(y:number,dir?:1|-1)=>{const panel=grupo.find(t=>y>=t.desde&&y<=t.hasta);if(panel)marca(panel.pieza,y-panel.desde,dir);};
      if(nombre==='inferior') {
        // El doblez del saco unido no lleva raya: solo donde llega el borde al soldar (Iván, 25/11/2026).
        if(sacoIntegrado) marcarEn(sacoIntegrado.soldarHasta); else if(!sinSaco) marcarEn(origen + anchoSoldaduraSacoEnrollable(p));
        else if(e.marcaCierre!==undefined) marcarEn(origen + e.marcaCierre);
      }
      else if(!e.sinEtArriba && !soldaduraEt) marcarEn(origen + bordeEt, -1);
      const cabecera = ciega || nombre === 'superior';
      if(cabecera) marcarEn(origen+h-marcaArriba);
      else if(!e.sinEtAbajo && !soldaduraEt) marcarEn(origen+h-bordeEt,1);
      for(const [i,t] of p.entradas.entries()) {
        if(plan.uniones.some(u=>u.tubo===i+1)||etVentanal(t))continue;
        if(soldaduraEt) {
          const mediaLuz = solapeEt / 2 - soldaduraEt;
          for(const y of [t.altura-mediaLuz,t.altura+mediaLuz]) marcarEn(y);
        } else {
          // Las de Alvarellos llevan la raya en el borde de arriba, con la flecha hacia la E.T.
          const arriba=p.tgm?.arriba==='et', y=t.altura+(arriba?solapeEt:-solapeEt)/2;
          if(y>origen+bordeEt && y<origen+h-(cabecera?marcaArriba:bordeEt)-.001)marcarEn(y,arriba?-1:1);
        }
      }
    }
    if(ventanales.length===1) {
      const altoCristal = ventanales[0].altoCorte;
      const anchoCristal = anchoCristalVentanal(p.frente,e.margen) + (e.margen===0 ? 2*bastilla : 0);
      const cristal = agregar(pieza('Cristal del ventanal', 'cristal', anchoCristal, altoCristal, p.materialCristal,p.rolloCristal));
      if(e.margen===0 && bastilla)
        for(const x of [bastilla, cristal.ancho-bastilla]) cristal.marcas.push([x,0,x,cristal.alto]);
      if(e.margen>0 && !bastilla) agregar(pieza('Cachos laterales', 'cacho', e.margen+EXTRA_CACHO_VENTANAL,altoCristal,lona,p.rollo,2));
      if(e.margen>0 && bastilla) {
        for(const lado of ['izquierdo','derecho']) {
          const cacho = agregar(pieza(`Cacho lateral ${lado}`, 'cacho', e.margen+EXTRA_CACHO_VENTANAL+bastilla,altoCristal));
          const x = lado==='izquierdo' ? bastilla+EXTRA_CACHO_VENTANAL : e.margen;
          cacho.marcas.push([x,0,x,cacho.alto]);
        }
      }
    } else if (ventanales.length > 1) {
      // AR2605065 (A) y AR2605038 (D): los cachos son piezas sueltas, no huecos de un paño entero.
      const separaciones: PiezaPuerta[] = [];
      let eje=p.alto-e.T;
      for(let i=0;i<ventanales.length-1;i++) {
        eje=n(eje-ventanales[i].D);
        separaciones.push(entradaEntreVentanales(i+1, eje, p.frente, corteEt));
        p.entradas.forEach((t,j)=>{if(Math.abs(t.altura-eje)<.001)incorporadas.add(j+1);});
      }
      const superior=paneles.find(t=>t.desde<=bordeSuperior+.001&&t.hasta>bordeSuperior)!;
      const inferior=paneles.find(t=>t.desde<bordeInferior&&t.hasta>=bordeInferior-.001)!;
      // Mosquitera (Iván, 02/12/2026, AR2605828): rejilla entera de arriba abajo y cachos de una pieza; las E.T. de
      // en medio, igual (delantera y trasera). Solo si todos los ventanales tienen el mismo margen.
      if(rejillaEnteraEnrollable(p,ventanales)) {
        const v=ventanales[0], ultimoV=ventanales.at(-1)!, alto=n(ultimoV.corteHasta-v.corteDesde);
        const etiqueta=`ventanales 1 a ${ventanales.length}`;
        rejillaEmpatada(`Rejilla de los ${etiqueta}`,n(p.alto-ultimoV.corteHasta),n(p.alto-v.corteDesde),v.margen-SOLAPE_VENTANAL,anchoCristalVentanal(p.frente,v.margen),separaciones);
        if(v.margen>0) for(const [lado,nombre] of ['izquierdo','derecho'].entries()) {
          const cacho=agregar(pieza(`Cacho ${nombre} · ${etiqueta}`,'cacho',v.margen+EXTRA_CACHO_VENTANAL,alto));
          cacho.origenAlzado=[lado===0?-1:p.frente-v.margen,n(p.alto-ultimoV.corteHasta)];
          const xPuerta=lado===0?4:p.frente-4;
          for(const otra of [superior?.pieza,...separaciones,inferior?.pieza]) {
            if(otra) numerarCacho(cacho,otra,xPuerta);
            else numeroUnion++;
          }
        }
      } else for(const [i,v] of ventanales.entries()) {
        agregar(pieza(`Cristal del ventanal ${i+1}`,'cristal',anchoCristalVentanal(p.frente,v.margen),v.altoCorte,p.materialCristal,p.rolloCristal));
        if(v.margen===0) continue;
        for(const [lado,nombre] of ['izquierdo','derecho'].entries()) {
          const cacho=agregar(pieza(`Cacho ${nombre} · ventanal ${i+1}`,'cacho',v.margen+EXTRA_CACHO_VENTANAL,v.altoCorte));
          cacho.origenAlzado=[lado===0?-1:p.frente-v.margen,n(p.alto-v.corteHasta)];
          // Cada pareja de mininúmeros en el mismo punto de la puerta (Iván, 27/10/2026: «no quedan exactos»): a 4 cm del
          // borde de la puerta, no del de cada pieza (el cacho es 1 cm más ancho para escuadrar), y en medio de lo que se
          // solapan las dos piezas. Antes el del cacho quedaba 1 cm hacia fuera y, en la E.T. del medio, 0,25 desplazado.
          const xPuerta=lado===0?4:p.frente-4;
          // En la E.T. del medio solo se numera la delantera; la de detrás no hace falta (Iván, 22/10/2026).
          const unirArriba=i===0?superior?.pieza:separaciones[i-1];
          const unirAbajo=i===ventanales.length-1?inferior?.pieza:separaciones[i];
          if(unirArriba) numerarCacho(cacho,unirArriba,xPuerta);
          else numeroUnion++;
          if(unirAbajo) numerarCacho(cacho,unirAbajo,xPuerta);
          else numeroUnion++;
        }
      }
    }
    if (envoltorio) {
      const w = p.frente - 6, h = envoltorio.alto;
      const entero = sacoConPestana(w, h, 12, 14, h - 16, 'Envoltorio del tubo');
      if (sacoEnLona) agregar(entero);
      else {
        const izquierda = sacoConPestana(w / 2 + 1, h, 12, 14, h - 16, 'Envoltorio partido · con pestaña');
        const derecha = pieza('Envoltorio partido · sin pestaña', 'saco', w / 2 + 1, h, materialSaco, rolloSaco);
        numerarBorde(izquierda, ++numeroUnion, 'derecha');
        numerarBorde(derecha, numeroUnion, 'izquierda');
        r.alternativasSaco = { entero: [entero], partido: [izquierda, derecha] };
      }
    }
    if(!sinSaco && !sacoIntegrado){
      const mitad=(p.frente+6.5+2)/2;
      // El saco entero y, de alternativa, en dos mitades, por si aprovecha mejor el rollo, como en las apilables
      // (Iván, 06/11/2026, AR2605429). Siempre las dos opciones: la casilla «saco en dos piezas», que dejaba solo
      // las mitades, ya no existe (Iván, 02/12/2026, AR2605639); en pedidos guardados con ella se ignora.
      agregar(sacoConPestana(p.frente,s.corte,6.5,s.altoPestana,s.corte/2));
      if(!sacoEnLona){
        const izquierda=sacoConPestana(mitad-6.5,s.corte,6.5,s.altoPestana,s.corte/2,'Saco partido · con pestaña');
        const derecha=pieza('Saco partido · sin pestaña','saco',mitad,s.corte,p.materialSaco,p.rolloSaco);
        numerarBorde(izquierda,++numeroUnion,'derecha');
        numerarBorde(derecha,numeroUnion,'izquierda');
        r.alternativasSaco={entero:[],partido:[izquierda,derecha]};
      }
    }
    // Sin E.T. encima o debajo del ventanal, una entrada a esa altura no se corta: se avisa por si sobra en el pedido.
    if(p.entradas.some(etVentanal))aviso('ET_VENTANAL','Marcado sin E.T. en el ventanal, pero hay una entrada a esa altura: no se corta. Quítala del pedido si sobra.','aviso');
    p.entradas.forEach((t,i)=>{if(!incorporadas.has(i+1)&&!etVentanal(t))entrada(t,i);});
    if (bajoRejilla) {
      // El tubo de abajo va en la E.T. sándwich y el saco, si lo lleva, es de PVC aparte soldado en ella (AR2605499).
      const conEtArriba = p.tgm?.arriba === 'et';
      if (conEtArriba) agregar(pieza('E.T. sándwich de arriba', 'entrada', p.frente, SANDWICH_ENROLLE.corte, materialEntrada));
      agregar(pieza('E.T. sándwich', 'entrada', p.frente, bajoRejilla.corteSandwich, materialEntrada));
      if (bajoRejilla.corteSaco) agregar(pieza(conEtArriba ? 'Faldilla' : 'Saco de PVC', 'entrada', p.frente, bajoRejilla.corteSaco, materialEntrada));
    }
    // El fuelle de Alvarellos en PVC se corta como el de rejilla y se suelda en la E.T. de abajo (AR2604410 y AR2606014).
    if (p.tgm?.lona === 'pvc' && p.tgm.faldilla) agregar(pieza('Faldilla', 'entrada', p.frente, corteFaldillaTgm(p.tgm.faldilla, p.tgm.diametroTubo), lona));
    // Una por lado, a todo el alto de la lona sin contar lo que cuelga por debajo.
    if (tira) agregar(pieza('Tira lateral', 'entrada', n(p.alto - (bajoRejilla?.colgado ?? 0)), tira, materialEntrada, p.rollo, 2));
  } else if (p.modelo === 'PUERTAPLE') {
    const a = p.apilable, alturas = alturasTubos(p);
    const suelo = a.sueloInclinado, desnivel = desnivelSuelo(p);
    if (suelo && (!positivo(suelo.altoIzquierdo) || !positivo(suelo.altoDerecho) || Math.abs(suelo.altoIzquierdo-p.alto)>.05))
      aviso('SUELO_ALTOS', 'Revisa los altos izquierdo y derecho; el alto de la cadena debe coincidir con el izquierdo.');
    if (suelo && Math.min(a.pie,a.pie-desnivel)<=0)
      aviso('SUELO_PANO', 'La diferencia de altos se come el paño de abajo: revisa las dos cadenas del pedido.');
    else if (suelo && Math.min(a.pie,a.pie-desnivel)-(p.entradas[0]?.alto??12)/2 <= sacoApilable(p).rematado+2)
      aviso('SUELO_SACO', 'No queda sitio para el saco y su soldadura bajo la primera entrada: revisa los altos.');
    if (!positivo(a.pie) || !positivo(a.cabecera) || a.pasos.some(x => !positivo(x)) || Math.abs(alturas.at(-1)!+a.cabecera-p.alto) > 0.05) aviso('CADENA', `La cadena del dibujo (pie + pasos + cabecera) suma ${numero(alturas.at(-1)!+a.cabecera)} cm y el alto es ${numero(p.alto)} cm: tienen que coincidir.`);
    if (!a.saco) aviso('SACO', 'Falta el saco útil del pedido (en mm: 80, 110, 120…).');
    if(a.doble && utilSacoExterior(p)<=(a.saco??80)) aviso('SACO_DOBLE','El saco exterior del doble saco tiene que ser mayor que el interior (el pedido suele pedir 50 mm más).');
    // Iván, 23/10/2026 (AR2605035): olvidar los recortes de las cintas es grave; si ninguna E.T. los lleva, se avisa.
    const cintas = (e: Entrada) => e.huecos.some(h => h.x > 1.01 && h.x + h.ancho < e.largo - 1.01);
    if(p.entradas.length && !p.entradas.some(cintas)) aviso('CINTAS','Ninguna entrada de tubo lleva recortes de cinta: mira el dibujo y ponlos en «Recortes de cintas».','aviso');
    if (p.entradas.length !== alturas.length) aviso('ENTRADAS', 'Falta una entrada de tubo por cada tubo de la cadena (en «Entradas de tubo y huecos»).');
    if (!positivo(a.bolsillo)) aviso('BOLSILLO', 'Falta el bolsillo superior del dibujo (en «Tubos y saco»).');
    const bajo = a.doble ? bajoDobleSaco(p) : sacoApilable(p).rematado;
    const arriba = p.alto + a.bolsillo / 2;
    const entradaEn = (i: number) => p.entradas[i-1]?.alto ?? 12;
    let empates = a.empates===null?null:[...a.empates];
    if (empates && (new Set(empates).size !== empates.length || empates.some((v,i) => !Number.isInteger(v) || v<1 || v>alturas.length || (i>0 && v<=(a.empates??[])[i-1])))) {
      aviso('EMPATE', 'Los tubos de empate deben existir, estar ordenados y no repetirse.');
      empates=[];
    }
    const { ventanales, tubosCompartidos, avisos: avisosVentanales } = ventanalesApilable(p, alturas);
    avisos.push(...avisosVentanales);
    const tubosVentanal = new Set(ventanales.flatMap(v => [v.tramo, v.tramo + 1]));
    if (empates?.some(t => tubosVentanal.has(t))) {
      aviso('EMPATE_VENTANAL', 'Hay un empate en una E.T. del ventanal. Elige otro tubo en «Otros ajustes».');
      empates = empates.filter(t => !tubosVentanal.has(t));
    }
    const tubos=alturas.map((eje,i)=>({eje,solape:entradaEn(i+1),tubo:i+1})).filter(t=>!tubosVentanal.has(t.tubo));
    // La caja incluye el extremo más bajo; los tubos y empates conservan su cota horizontal.
    const pendiente = desnivel / p.frente;
    const minimoBajo = Math.min(-lateral*pendiente,(ancho-lateral)*pendiente);
    const base = bajo + minimoBajo;
    if (ventanales.length && (ventanales[0].corteDesde <= bajo + Math.max(-lateral*pendiente,(ancho-lateral)*pendiente)
      || ventanales.at(-1)!.corteHasta >= arriba)) {
      aviso('VENTANAL_REMATE', 'El ventanal invade el saco o la cabecera. Revisa las cotas de los tubos.');
    }
    const grupos: Array<{ desde: number; hasta: number; nombre: string }> = [];
    let desde = base;
    for (const v of ventanales) {
      // Dos tramos seguidos se encuentran en las E.T. del tubo común, sin un paño entre ellos.
      if (!tubosCompartidos.has(v.tramo) && v.visibleDesde > desde)
        grupos.push({ desde, hasta: v.visibleDesde, nombre: `Paño bajo ventanal ${v.tramo}` });
      desde = v.visibleHasta;
    }
    grupos.push({ desde, hasta: arriba, nombre: ventanales.length ? 'Paño superior' : 'Paño' });
    for (const g of grupos) {
      const plan = repartirPanos({ ...g, frente:ancho, rollo:p.rollo, tubos,
        indicados: empates === null ? undefined : tubos.filter(t => empates?.includes(t.tubo)
          && (!ventanales.length || t.eje > g.desde && t.eje < g.hasta)) });
      reparto(plan, g.nombre);
      r.empates.push(...plan.uniones.flatMap(u => u.tubo ? [u.tubo] : []));
      r.uniones.push(...plan.uniones.map(u => ({ altura:u.eje, solape:u.solape, tubo:u.tubo })));
    }
    empates = r.empates;
    const entradasSueltas = new Map<number, PiezaPuerta>();
    for (const [i,e] of p.entradas.entries()) {
      if (tubosCompartidos.has(i+1)) {
        entradasSueltas.set(i+1, entradaEntreVentanales(i+1, e.altura, e.largo - (escuadrado ? 2 : 0), e.alto, huecosET(e)));
      } else if (!empates.includes(i+1)) entradasSueltas.set(i+1, entrada(e,i));
      const esperado = e.diametro === 42 ? 13.5 : 12;
      if (Math.abs(e.alto-esperado)>0.01) aviso('DIAMETRO', `Tubo ${i+1}: Ø${e.diametro} propone entrada de ${numero(esperado)} cm; revisa la excepción de ${numero(e.alto)} cm.`, 'aviso');
      for (const panel of paneles) {
        const abreArriba = ventanales.some(v => v.tramo === i && v.visibleHasta === panel.desde);
        const y = alturas[i] + (abreArriba ? e.alto/2 : -e.alto/2) - panel.desde;
        if (y>=0 && y<=panel.pieza.alto && !empates.includes(i+1)) marca(panel.pieza,y,abreArriba ? -1 : 1);
      }
    }
    for (const v of ventanales) {
      p.ventanas.forEach((ventana, i) => {
        if (ventana.y < v.visibleHasta && ventana.y + ventana.alto > v.visibleDesde)
          aviso('VENTANAL_VENTANA', `La ventana individual ${i+1} invade el ventanal del tramo ${v.tramo}. Cambia una de tramo o quítala.`);
      });
    }
    // Mosquitera (Iván, 02/12/2026, AR2605828): la rejilla va entera de donde empieza el primer ventanal hasta donde
    // acaba el último, sin partirse en las E.T., y los cachos laterales también de una pieza. Las E.T. de entre
    // ventanales siguen igual: una delante y otra detrás. Si no cabe en el rollo (300), se empata en una E.T.
    // Con transparente, cada tramo lleva su cristal y sus cachos.
    const rejillaCorrida = esRejilla(p.materialCristal);
    const bloques: Array<typeof ventanales> = [];
    for (const v of ventanales) {
      const ultimoBloque = bloques.at(-1);
      if (rejillaCorrida && ultimoBloque && tubosCompartidos.has(v.tramo) && ultimoBloque[0].margen === v.margen) ultimoBloque.push(v);
      else bloques.push([v]);
    }
    const nombreTramos = (b: typeof ventanales) => b.length === 1 ? `ventanal ${b[0].tramo}` : `ventanales ${b[0].tramo} a ${b.at(-1)!.tramo}`;
    for (const bloque of bloques) {
      const v = bloque[0], ultimoV = bloque.at(-1)!;
      const unico = bloque.length === 1;
      const etiqueta = nombreTramos(bloque);
      const altoCorte = ultimoV.corteHasta - v.corteDesde;
      // Las E.T. de en medio del bloque cruzan la rejilla y el cacho entero: también llevan su mininúmero.
      const medio = bloque.slice(1).flatMap(x => entradasSueltas.get(x.tramo) ?? []);
      if (rejillaCorrida) rejillaEmpatada(`Rejilla ${unico ? 'del' : 'de los'} ${etiqueta}`, v.corteDesde, ultimoV.corteHasta, v.margen - SOLAPE_VENTANAL, anchoCristalVentanal(p.frente,v.margen), medio);
      else {
        const cristal = agregar(pieza(`Cristal del ${etiqueta}`, 'cristal', anchoCristalVentanal(p.frente,v.margen), altoCorte, p.materialCristal, p.rolloCristal));
        cristal.origenAlzado = [v.margen - SOLAPE_VENTANAL, v.corteDesde];
      }
      const arriba = paneles.find(t => t.desde === ultimoV.visibleHasta)?.pieza ?? entradasSueltas.get(ultimoV.tramo + 1);
      const abajo = paneles.find(t => t.hasta === v.visibleDesde)?.pieza ?? entradasSueltas.get(v.tramo);
      for (const [lado, nombre] of ['izquierdo', 'derecho'].entries()) {
        const cacho = agregar(pieza(`Cacho ${nombre} · ${etiqueta}`, 'cacho', v.margen + EXTRA_CACHO_VENTANAL, altoCorte));
        cacho.origenAlzado = [lado === 0 ? -EXTRA_CACHO_VENTANAL : p.frente - v.margen, v.corteDesde];
        const distancia = Math.min(4, v.margen / 2);
        const x = lado === 0 ? distancia : p.frente - distancia;
        if (arriba) numerarCacho(cacho, arriba, x);
        for (const et of medio.slice().reverse()) numerarCacho(cacho, et, x);
        if (abajo) numerarCacho(cacho, abajo, x);
      }
    }
    const ultimo = paneles.at(-1)!.pieza;
    ultimo.marcas.push([1.5,ultimo.alto-a.bolsillo,ancho-1.5,ultimo.alto-a.bolsillo]);
    const s = sacoApilable(p);
    // Soldadura del saco en el paño de abajo: sin doble saco, a 2 cm de su borde inferior (Iván, 18/11/2026, AR2605391);
    // con doble saco, el faldón baja rematado + 2 y al doblarse sobre el bajo llega a +(rematado + 2), soldando 2 cm
    // hacia abajo para que quede el rematado exacto: 2 × (rematado + 2) desde el borde de corte (Iván, 23/11/2026, AR2605641).
    const ySoldadura = a.doble ? 2 * (s.rematado + 2) : 2;
    if (desnivel) {
      const primero = paneles[0], x = primero.pieza;
      const bajoEn = (posicion:number) => n(bajo+pendiente*(posicion-lateral)-primero.desde);
      x.contorno = [[0,bajoEn(0)],[ancho,bajoEn(ancho)],[ancho,x.alto],[0,x.alto]];
      const m = p.margenMarcas;
      x.marcas.push([m,bajoEn(m)+ySoldadura,ancho-m,bajoEn(ancho-m)+ySoldadura]);
    } else marca(paneles[0].pieza,ySoldadura);
    // Iván, 23/11/2026 (AR2605641 y plantilla Portanova): la pestaña lateral del cierre se corta aparte en la lona
    // (10 cm de pestaña + 2 cm para soldar en la lona × rematado) para no desperdiciar material en el paño grande.
    if (a.doble) agregar(pieza('Solapa de cierre del saco', 'refuerzo', 12, s.rematado, lona, p.rollo));
    const env = envoltorioDobleSaco(p), h = a.doble ? env.corte : s.corte;
    const w = a.doble ? env.ancho : ancho;
    const pestana = a.doble ? env.pestana : 10, altoPestana = a.doble ? env.altoPestana : s.altoPestana;
    // La pestaña a 2 cm del borde de arriba, como en el dibujo (Iván, 28/10/2026, AR2605035: en el corte salía a 2 del de
    // abajo, el saco volteado). El corte dibuja la pieza con la y hacia arriba.
    // En doble saco el envoltorio exterior es una tira lisa sin pestaña ni velcros (plantilla Portanova y AR2605641).
    const desdePestana = h - 2 - altoPestana;
    const entero = a.doble
      ? pieza('Envoltorio del doble saco', 'saco', w, h, materialSaco, rolloSaco)
      : sacoConPestana(w, h, pestana, altoPestana, desdePestana, 'Saco');
    // Con franjas, solo los guardados antes en negro se cortan de la lona negra; los nuevos van en LAC900 amarillo.
    if (sacoEnLona || esNegro(p.color) && p.sacoDiagonalesAmarillas && esNegro(p.materialSaco)) { entero.material=lona; entero.rollo=p.rollo; agregar(entero); }
    else {
      const izquierdo = a.doble
        ? pieza('Envoltorio partido · izquierda', 'saco', w / 2 + 1, h, p.materialSaco, p.rolloSaco)
        : sacoConPestana(w / 2 + 1, h, pestana, altoPestana, desdePestana, 'Saco partido · con pestaña');
      const derecho = pieza(a.doble ? 'Envoltorio partido · derecha' : 'Saco partido · sin pestaña', 'saco', w / 2 + 1, h, p.materialSaco, p.rolloSaco);
      numerarBorde(izquierdo,++numeroUnion,'derecha');
      numerarBorde(derecho,numeroUnion,'izquierda');
      r.alternativasSaco = { entero: [entero], partido: [izquierdo,derecho] };
    }
    if (pestanaDerecha(p) && !a.doble) {
      espejarPieza(entero);
      const mitades = r.alternativasSaco?.partido;
      // La mitad con pestaña pasa a la derecha; la lista sigue de izquierda a derecha.
      if (mitades) { mitades.forEach(espejarPieza); mitades.reverse(); }
    }
    if (desnivel) {
      inclinarSaco(entero,pendiente);
      const mitades = r.alternativasSaco?.partido;
      if (mitades) {
        inclinarSaco(mitades[0],pendiente);
        inclinarSaco(mitades[1],pendiente,w/2-1);
      }
    }
    if (a.doble) aviso('DOBLE_SACO', `Doble saco: saco interior de ${a.saco ?? 80} integrado en el paño (solapa aparte de 12 × ${numero(s.rematado)} con velcro de 5 bravo al revés y velcro de 5 suave al derecho en la lona) y envoltorio liso de ${env.util} aparte (F − 6) × ${numero(env.corte)}, centrado al ancho de la puerta. Cerrar E.T. 2 cm máximo.`, 'aviso');
  } else {
    const empates = p.autorreparable.empates;
    // El cuerpo arranca en el rematado del saco (12 con el de 120 antes del 23/10/2026); los empates, desde ahí.
    const s = sacoPuerta(p), r0 = s.rematado;
    const plan=repartirPanos({desde:r0,hasta:p.alto+3.5,frente:ancho,rollo:p.rollo,normal:true,indicados:empates.length?empates.map(eje=>({eje:eje+r0,solape:2})):undefined});
    reparto(plan,'Paño'); r.uniones.push(...plan.uniones.map(u=>({altura:u.eje,solape:u.solape})));
    for(const {pieza:x,desde,hasta} of paneles) {
      for(const distancia of [3.5,20,30]) {
        const y=p.alto-distancia;
        if(y>=desde && y<=hasta) marca(x,y-desde);
      }
      if(desde===r0) marca(x,2);
    }
    // AR2604904: desde DISCO1, no desde los extremos de la raya horizontal.
    const distancia=p.autorreparable.distanciaEspaciador??10;
    if(!Number.isFinite(distancia)||distancia<=0||distancia*2>=ancho) aviso('ESPACIADOR','Revisa la distancia de las rayas laterales al borde según el pedido.');
    else for(const {pieza:x,desde} of paneles) {
      // Las rayas paran 2 cm antes de cada borde y a 30 cm de la cabecera terminada.
      const fin=n(Math.min(x.alto-2,p.alto-30-desde));
      if(fin<=2) continue;
      const posiciones=[distancia,ancho-distancia,...(p.autorreparable.espaciadorCentral?[ancho/2-1.9]:[])];
      for(const posicion of posiciones) x.marcas.push([n(posicion),2,n(posicion),fin]);
    }
    agregar(pieza('Entrada de tubo','entrada',p.frente+11,21));
    agregar(pieza('Entrada de tubo','entrada',p.frente+11,21));
    agregar(pieza(`Saco de ${sacoUtil(p) ?? 120}`,'saco',p.frente,s.corte,materialSaco,rolloSaco));
    // Como en las demás puertas, de alternativa el saco en dos, con 1 cm más cada mitad para soldarlas (Iván, 06/11/2026:
    // «no puede ser que unas pongan el saco de una manera y otras no»).
    if(!sacoEnLona){
      const mitad=p.frente/2+1;
      const izquierda=pieza('Saco partido · izquierda','saco',mitad,s.corte,p.materialSaco,p.rolloSaco);
      const derecha=pieza('Saco partido · derecha','saco',mitad,s.corte,p.materialSaco,p.rolloSaco);
      numerarBorde(izquierda,++numeroUnion,'derecha');
      numerarBorde(derecha,numeroUnion,'izquierda');
      r.alternativasSaco={entero:[],partido:[izquierda,derecha]};
    }
  }
  for (const [i,v] of p.ventanas.entries()) {
    if (p.modelo === 'PUERTAENR' && !p.enrollable.ventanasPequenas) { aviso('VENTANA_MODELO','Elige ventanas pequeñas para introducir huecos individuales en la enrollable.'); break; }
    if (v.x < 0 || v.x+v.ancho>p.frente || v.y<0 || v.y+v.alto>p.alto) aviso('VENTANA_FRENTE',`Ventana ${i+1}: no cabe dentro del frente o del alto.`);
    comprobarHueco(v,p.frente,p.alto,`Ventana ${i+1}`);
    if (p.ventanas.slice(0,i).some(o => seCruzan(o,v))) aviso('VENTANAS_SOLAPADAS',`Ventana ${i+1}: se solapa con otra ventana.`);
    if (p.modelo === 'PUERTAENR') {
      // El cristal solapa 2 cm: tampoco debe invadir las E.T., los empates o los remates.
      const desde = v.y - 2, hasta = v.y + v.alto + 2;
      const mediaEt = p.tgm ? solapeEntradaEnrollable(p) / 2 : 3.75;
      if (p.entradas.some(e => desde < e.altura + mediaEt - .051 && hasta > e.altura - mediaEt + .051)) aviso('VENTANA_TUBOS',`Ventana ${i+1}: el cristal invade una entrada de tubo.`);
      // Con el tubo abajo no hay saco: el límite es la raya del cierre.
      const bajo = p.tgm?.ventana ? p.tgm.marcaCierre - p.tgm.cierreBajo - .051 : sacoPuerta(p).rematado + 2;
      if (desde < bajo || hasta > p.alto - (p.tgm ? marcaArribaTgm(p) - aumentoArribaTgm(p) : 3.5) + .051 || r.uniones.some(u => desde < u.altura + u.solape / 2 && hasta > u.altura - u.solape / 2)) aviso('VENTANA_EMPATE',`Ventana ${i+1}: el cristal invade un empate o un remate del paño.`);
    }
    if (p.modelo === 'PUERTAPLE') {
      const alturas = alturasTubos(p);
      let inferior = -1;
      alturas.forEach((y,i) => { if (y<=v.y) inferior=i; });
      const superior = inferior+1, e0=p.entradas[inferior]?.alto ?? 12, e1=p.entradas[superior]?.alto ?? 12;
      if (inferior<0 || superior>=alturas.length || v.y<alturas[inferior]+e0/2 || v.y+v.alto>alturas[superior]-e1/2) aviso('VENTANA_TUBOS',`Ventana ${i+1}: el alto o la posición no caben entre sus tubos.`);
    }
    const destino = paneles.find(x => v.y>=x.desde && v.y+v.alto<=x.hasta);
    if (!destino) aviso('VENTANA_EMPATE',`Ventana ${i+1}: cruza un empate o un remate del paño.`);
    else destino.pieza.huecos.push({ ...v,x:v.x+lateral,y:n(v.y-destino.desde) });
    const cristal = agregar(pieza(`Cristal ${i+1}`,'cristal',v.ancho+4,v.alto+4,p.materialCristal,p.rolloCristal));
    // El cristal de una ventana se corta en horizontal, como va en la puerta (Iván, 03/12/2026, AR2605862).
    if (cristal.alto <= cristal.rollo) cristal.sinGiro = true;
    cristal.radio=v.radioCristal;
  }
  if (p.modelo === 'PUERTAENR' && p.enrollable.ventanasPequenas && !p.ventanas.length) aviso('VENTANAS', 'Añade las ventanas pequeñas del dibujo o elige puerta ciega.');
  for (const [i,e] of p.entradas.entries()) {
    if (!positivo(e.largo) || !positivo(e.alto) || !Number.isFinite(e.altura) || e.altura<0 || e.altura>p.alto) aviso('ENTRADA',`Entrada ${i+1}: revisa largo, alto y cota.`);
    for (const [j,h] of e.huecos.entries()) {
      comprobarHueco(h,e.largo,e.alto,`Entrada ${i+1}`);
      if (e.huecos.slice(0,j).some(o => seCruzan(o,h))) aviso('HUECOS_SOLAPADOS',`Entrada ${i+1}: hay huecos que se solapan.`);
    }
  }
  // Sin medida propuesta: la del pedido (Iván, 26/10/2026, AR2605035: se quedó el 20 propuesto y el pedido decía 21).
  if(p.bolsillo && (!positivo(p.medidasBolsillo.distancia) || !positivo(p.medidasBolsillo.ancho))) aviso('BOLSILLO_COTA','Faltan la distancia al borde y el ancho del bolsillo: escríbelos como vienen en el pedido.');
  else if(p.bolsillo) {
    const b=p.medidasBolsillo, x=b.lado==='izquierdo'?b.distancia:p.frente-b.distancia-b.ancho;
    // Con el suelo inclinado, la altura cuenta desde el bajo en el sitio del bolsillo, que sube con él (AR2605035).
    const arriba=(b.altoSuperior??18)+desnivelSuelo(p)*(x+b.ancho/2)/p.frente;
    if(!Number.isFinite(arriba)) aviso('BOLSILLO_COTA','Revisa la altura del bolsillo desde el bajo terminado.');
    else {
      const destino=paneles.find(t=>arriba>=t.desde && arriba<=t.hasta);
      if(!positivo(b.ancho)||!Number.isFinite(b.distancia)||b.distancia<0||x<0||x+b.ancho>p.frente || arriba<17 || arriba>p.alto || !destino || arriba-destino.desde<.5) aviso('BOLSILLO_COTA','El bolsillo no cabe en esa posición: revisa distancia, ancho y altura del dibujo.');
      else {
        destino.pieza.marcas.push(...marcasBolsillo({...b,altoSuperior:arriba},p.frente,destino.desde,lateral));
        r.bolsillo={x,y:arriba-17,ancho:b.ancho,alto:17};
      }
    }
  }
  const todas = [...piezas,...(r.alternativasSaco?.entero??[]),...(r.alternativasSaco?.partido??[])];
  if (escuadrado) todas.forEach(x => ensancharPieza(x));
  if (bastilla) for (const { pieza: pano } of paneles) {
    ensancharPieza(pano, bastilla);
    // Alvarellos marca dónde llega el borde de la bastilla, no el doblez (AR2604410 y AR2606014).
    const raya = conTramoMaximo(p) ? 2 * bastilla : bastilla;
    for (const x of [raya, pano.ancho - raya]) pano.marcas.push([x, 0, x, pano.alto]);
  }
  if(!Number.isFinite(p.margenMarcas)||p.margenMarcas<0||2*p.margenMarcas>=ancho)aviso('MARCAS','Revisa el margen de las marcas respecto al borde.');
  for (const x of todas) {
    if (!positivo(x.ancho) || !positivo(x.alto)) aviso('PIEZA',`${x.nombre}: las medidas de corte deben ser positivas.`);
    if (!positivo(x.rollo)) aviso('ROLLO_MATERIAL',`Introduce el ancho real del rollo de ${x.material}.`);
    else if (Math.min(x.ancho,x.alto)>x.rollo+0.01) aviso('NO_CABE',`${x.nombre}: no cabe en el rollo de ${numero(x.rollo)} cm.`);
    if (!x.material.trim()) aviso('MATERIAL',`${x.nombre}: falta el material.`);
    if (!Number.isFinite(x.radio) || x.radio<0 || 2*x.radio>Math.min(x.ancho,x.alto)) aviso('RADIO',`${x.nombre}: radio de esquina imposible.`);
    if (x.unionesCorte?.some(u=>![u.x,u.y].every(Number.isFinite)||u.x<0||u.x>x.ancho||u.y<0||u.y>x.alto)) aviso('UNION_MARCA',`${x.nombre}: no caben las marcas de unión a 4 cm de las puntas. Revisa el despiece.`);
    x.huecos.forEach(h => comprobarHueco(h,x.ancho,x.alto,x.nombre));
  }
  return r;
}

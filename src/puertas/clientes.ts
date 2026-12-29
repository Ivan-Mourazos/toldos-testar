import type { ModeloPuerta, Puerta } from './tipos.ts';

export interface TipoPuertaCliente {
  id: string; nombre: string; modelo: Exclude<ModeloPuerta,'SYSTEMDOCK'>;
  calculo?: 'medidas';
  forma?: 'sueltos'|'continua'; piezaInicial?: 'tramo'|'bolsa';
  /** Con qué confección y material empieza una puerta nueva de este tipo. */
  inicio?: Pick<Puerta, 'material' | 'color'> & Partial<Pick<Puerta, 'materialCristal'>> & Pick<NonNullable<Puerta['tgm']>, 'arriba' | 'abajo' | 'laterales'>
    & Partial<Pick<NonNullable<Puerta['tgm']>, 'lona' | 'tira' | 'bastilla' | 'bastillaArriba'>>;
}
export interface FichaClientePuertas {
  id: string; nombre: string; codigoRps: string; unidadHoja: 'cm'|'mm'; habilitado: boolean;
  calculo: 'portanova'|'araujo'|'santapau'|'tgm'|'belts'|'puertasluz'|'pendiente'; aviso?: string;
  rollos: { rollo: number; rolloCristal: number; rolloSaco: number }; rollosConfirmados: boolean;
  remates: string; perfiles: Record<string,{aumento:number;marca:number;nombre?:string;aviso?:string}>;
  perfilInicial?: string;
  rotulacion?: { desdeBajo: number; dosCaras: boolean };
  rotulos: { espaciador: string; cremallera: string; plantilla: 'portanova'|'general' };
  tipos: TipoPuertaCliente[]; articulos: Record<string,string>;
  enrolle?: {
    diametroEnrolle: number; diametroTubo: number; grosor: number; engordeMinimo: number; engorde: number; tolerancia: number; soldaduraEntrada: number; anadido: number; anchoEt: number; nTubos: number;
    margen: number; desvio: number; altoPerfil: number; anchoPerfil: number; anguloPerfil: number;
    cierreBajo: number; marcaCierre: number;
    /** mm de máximo entre un tubo y otro. Con él, la web propone cuántos tubos lleva según el alto. */
    tramoMaximo?: number;
  } & Pick<NonNullable<Puerta['tgm']>, 'lona' | 'materialEt'>;
}
/** Node lee la carpeta; Vite incluye esos mismos JSON al compilar. No hay una lista de clientes en el código. */
function archivosNode(): Record<string,unknown> {
  const fs=process.getBuiltinModule('node:fs'),path=process.getBuiltinModule('node:path'),url=process.getBuiltinModule('node:url');
  const carpeta=path.join(path.dirname(url.fileURLToPath(import.meta.url)),'clientes');
  return Object.fromEntries(fs.readdirSync(carpeta).filter(n=>n.endsWith('.json')).map(n=>[n,JSON.parse(fs.readFileSync(path.join(carpeta,n),'utf8'))]));
}
const archivos:Record<string,unknown>=typeof process!=='undefined'&&typeof process.getBuiltinModule==='function'
  ? archivosNode() : import.meta.glob('./clientes/*.json',{eager:true,import:'default'});
export function validarFichaClientePuertas(valor:unknown):FichaClientePuertas {
  const f=valor as FichaClientePuertas;
  if(!f||!f.id||!f.nombre||typeof f.codigoRps!=='string'||!['cm','mm'].includes(f.unidadHoja)||typeof f.habilitado!=='boolean'||!['portanova','araujo','santapau','tgm','belts','puertasluz','pendiente'].includes(f.calculo)
    ||!f.rollos||!Object.values(f.rollos).every(n=>Number.isFinite(n)&&n>0)||!f.rotulos||!f.perfiles||!Array.isArray(f.tipos)||!f.tipos.length||!f.articulos
    ||f.tipos.some(t=>!t.id||!t.nombre||!['PUERTAENR','PUERTAPLE','PUERTAUTO',...(f.id==='portanova'?['SACOARENA','ABRIGO']:[])].includes(t.modelo))||f.tipos.some(t=>t.calculo!==undefined&&(t.calculo!=='medidas'||t.modelo!=='PUERTAENR'))||Object.values(f.articulos).some(t=>!f.tipos.some(x=>x.id===t))
    ||f.calculo==='tgm'&&!valoresEnrolleValidos(f.enrolle))throw new Error('Ficha de cliente de Puertas inválida. Revisa src/puertas/clientes/.');
  return f;
}

function valoresEnrolleValidos(e: FichaClientePuertas['enrolle']): boolean {
  return !!e && Number.isFinite(e.engordeMinimo) && e.engordeMinimo >= 0 && Number.isFinite(e.engorde) && e.engorde >= e.engordeMinimo && Number.isFinite(e.tolerancia) && e.tolerancia >= 0 && Number.isFinite(e.soldaduraEntrada) && e.soldaduraEntrada >= 0 && Number.isFinite(e.altoPerfil) && e.altoPerfil >= 0
    && Number.isFinite(e.anadido) && e.anadido >= 0 && (e.tramoMaximo === undefined || Number.isFinite(e.tramoMaximo) && e.tramoMaximo > 0)
    && (e.lona === 'pvc' || e.lona === 'rejilla') && (e.materialEt === 'LAC650' || e.materialEt === 'LAC900')
    && [e.diametroEnrolle, e.diametroTubo, e.grosor, e.anchoEt, e.nTubos, e.margen, e.desvio, e.anchoPerfil, e.anguloPerfil,
      e.cierreBajo, e.marcaCierre]
      .every(n => Number.isFinite(n) && n > 0);
}

export const fichasClientesPuertas=Object.values(archivos).map(validarFichaClientePuertas).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
if(new Set(fichasClientesPuertas.map(f=>f.id)).size!==fichasClientesPuertas.length||new Set(fichasClientesPuertas.filter(f=>f.codigoRps).map(f=>f.codigoRps)).size!==fichasClientesPuertas.filter(f=>f.codigoRps).length)throw new Error('Fichas de Puertas con identificador o código RPS repetido.');
export const fichaPorId=(id:string)=>fichasClientesPuertas.find(f=>f.id===id);
export const fichaPorCodigo=(codigo:string)=>fichasClientesPuertas.find(f=>f.codigoRps&&f.codigoRps===codigo.trim())??fichaPorId('general')!;
/** Los documentos antiguos no se migran: sin marca de ARAUJO conservan la confección anterior. */
export const fichaDePuerta=(p:Pick<Puerta,'clientePuertas'|'araujo'>)=>fichaPorId(p.clientePuertas??(p.araujo?'araujo':'portanova'))??fichaPorId('general')!;
export const tipoDePuerta=(p:Puerta)=>{
  const f=fichaDePuerta(p);
  return f.tipos.find(t=>t.id===p.tipoPuerta)??f.tipos.find(t=>t.modelo===p.modelo&&(!p.araujo||t.forma===p.araujo.forma))??f.tipos[0];
};

export const tipoHabilitado = (ficha: FichaClientePuertas, tipo: TipoPuertaCliente) =>
  ficha.habilitado && (ficha.calculo !== 'pendiente' || tipo.calculo === 'medidas');

export const puertaHabilitada = (p: Puerta) => tipoHabilitado(fichaDePuerta(p), tipoDePuerta(p));

export const usaCotasCliente = (p: Pick<Puerta, 'clientePuertas' | 'tipoPuerta'>) =>
  p.clientePuertas !== undefined && fichaPorId(p.clientePuertas)?.tipos.some(t => t.id === p.tipoPuerta && t.calculo === 'medidas') === true;

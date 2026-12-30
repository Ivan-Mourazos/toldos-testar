// Cuentas y filtros de «Estado de los modelos», sin pantalla: lo que se ve en el selector y en la página.
import { MODELOS_CON_ESTADO, type ModeloConEstado } from '../../estadoModelos/modelos.ts';
import type { EstadoModelos, Pendiente } from '../../estadoModelos/tipos.ts';
import { controlLabel } from '../components/controlLabels';

export type FiltroModelos = 'pendientes' | 'todos' | 'listos' | 'por-revisar';
export interface FilaModelo { id: string; nombre: string; enEstudio: boolean; vivas: Pendiente[]; cerradas: Pendiente[] }
export interface GrupoFilas { producto: string; filas: FilaModelo[] }

export const estaViva = (p: Pendiente) => p.estado !== 'cerrada';
/** Primero lo que se puede contestar y luego lo que falta por hacer, siempre en el orden de la lista. */
export const ordenadas = (pendientes: Pendiente[]) => [...pendientes].sort((a, b) => Number(a.tipo === 'falta') - Number(b.tipo === 'falta'));
export const porRevisar = (pendientes: Pendiente[]) => pendientes.filter((p) => p.estado === 'contestada');

export function vivasDe(estado: EstadoModelos | null, modelo: string | undefined): Pendiente[] {
  return estado && modelo ? ordenadas(estado.pendientes.filter((p) => p.modelo === modelo && estaViva(p))) : [];
}

export const textoPendientes = (n: number) => (n === 1 ? '1 cosa pendiente' : `${n} cosas pendientes`);
export const nombreModelo = (m: ModeloConEstado) => m.nombre ?? controlLabel(m.id.slice(m.id.indexOf(':') + 1));

/** En qué punto está. Una duda sin contestar no lleva nada: basta la pregunta (Iván, 30/12/2026). */
export function textoEstado(p: Pendiente): string {
  if (p.estado === 'contestada') return 'Contestada, falta revisarla';
  if (p.estado === 'aprobada') return 'Aprobada, falta aplicarla';
  if (p.estado === 'cerrada') return 'Cerrada';
  return p.tipo === 'falta' ? 'Falta hacerlo en la web' : '';
}

/** «Usa las diagonales.» detrás de «Mientras tanto:» va en minúscula; «P801…» se queda igual. */
export const enMinuscula = (s: string) => s.replace(/^\p{Lu}(?=\p{Ll}|\s)/u, (c) => c.toLocaleLowerCase('es'));

const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim();

export function gruposModelos(pendientes: Pendiente[], filtro: FiltroModelos, busqueda = ''): GrupoFilas[] {
  const termino = normalizar(busqueda);
  const grupos = new Map<string, FilaModelo[]>();
  for (const modelo of MODELOS_CON_ESTADO) {
    const suyas = pendientes.filter((p) => p.modelo === modelo.id);
    const fila: FilaModelo = { id: modelo.id, nombre: nombreModelo(modelo), enEstudio: Boolean(modelo.enEstudio), vivas: ordenadas(suyas.filter(estaViva)), cerradas: suyas.filter((p) => !estaViva(p)) };
    if (filtro === 'pendientes' && !fila.vivas.length) continue;
    if (filtro === 'listos' && (fila.vivas.length || fila.enEstudio)) continue;
    if (filtro === 'por-revisar' && !porRevisar(fila.vivas).length) continue;
    if (termino && !normalizar(`${fila.nombre} ${modelo.producto}`).includes(termino)) continue;
    grupos.set(modelo.producto, [...(grupos.get(modelo.producto) ?? []), fila]);
  }
  return [...grupos].map(([producto, filas]) => ({ producto, filas: filas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) }));
}

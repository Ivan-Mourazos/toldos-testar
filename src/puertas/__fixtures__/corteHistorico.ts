import { archivoCortePuertas, type generarCortePuertas } from '../corte.ts';
import { tieneOpciones, COLOR_OPCIONES } from '../opcionesRestos.ts';

// Para las huellas previas a las dos opciones. Se compara la misma colocación con restos,
// quitando exclusivamente su cabecera nueva y la copia que no necesita resto.
export function corteHistorico(vista: ReturnType<typeof generarCortePuertas>) {
  const cortes = vista.cortes.filter(c => c.opcion !== 'principal' || !tieneOpciones(c)).map(c =>
    c.opcion !== 'con-restos' ? c : { ...c, opcion: 'principal' as const,
      entidades: { ...c.entidades, textos: c.entidades.textos.filter(t => t.color !== COLOR_OPCIONES) } });
  return { ...vista, cortes, archivo: vista.archivo && archivoCortePuertas(vista.archivo.nombre, cortes) };
}

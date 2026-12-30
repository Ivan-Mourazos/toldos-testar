import type { DetalleConfirmacion } from './components/NotificationCenter';

const sinExtension = (nombre: string) => nombre.replace(/\.pdf$/i, '');

/** «Oficina Tecnica/2026» para AR26…, como la llama la gente. */
export function carpetaDelAnio(codigo: string) {
  const anio = /^AR\.?(\d{2})/i.exec(codigo)?.[1];
  return `Oficina Tecnica${anio ? `/20${anio}` : ''}`;
}

/**
 * Los PDF que se van a sustituir de verdad, cada uno con lo que es (Iván, 30/12/2026, AR2606153: la lista repetía el
 * mismo PDF con dos nombres y anunciaba un DWG y un DXF «-10» que no existen). El plano y el corte no van aquí:
 * no se tocan al hacer el PDF y al pasar a producción tienen su propia pregunta.
 */
export function pdfDeLaEntrega(codigo: string, numero: number, archivos: { filename: string }[] = [], copiaAnual?: string): DetalleConfirmacion[] {
  const hoja = `${codigo}-${numero}.pdf`;
  const clave = (nombre: string) => sinExtension(nombre).replaceAll('.', '').toUpperCase();
  const vistos = new Set([clave(hoja)]);
  const guardada = archivos.find(a => /\.pdf$/i.test(a.filename) && clave(a.filename) === clave(hoja));
  const lista: DetalleConfirmacion[] = [{ texto: guardada?.filename ?? hoja, 
    // Desde la segunda entrega, la copia del año se llama igual.
    nota: `Hoja del pedido, en Planteamientos${copiaAnual && clave(copiaAnual) === clave(hoja) ? ` y en ${carpetaDelAnio(codigo)}` : ''}` }];
  for (const filename of [copiaAnual, ...archivos.map(a => a.filename)]) {
    // La estructura se guarda aparte, con su propio botón.
    if (!filename || !/\.pdf$/i.test(filename) || /\(estructura\)/i.test(filename) || vistos.has(clave(filename))) continue;
    vistos.add(clave(filename));
    lista.push({ texto: filename, nota: `La misma hoja, en ${carpetaDelAnio(codigo)}` });
  }
  return lista;
}

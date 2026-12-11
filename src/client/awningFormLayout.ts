// Cada fila tiene doce columnas. El último campo de la fila puede crecer hasta
// su tope (`maximos`, por defecto 12) y, si es corto, las columnas sobrantes
// quedan vacías a la derecha; nunca se adelanta otro campo para rellenar un hueco.
export function repartirFilas(minimos: number[], inicios: boolean[] = [], maximos: number[] = []): number[] {
  const filas: Array<Array<{ minimo: number; maximo: number }>> = [];
  let fila: Array<{ minimo: number; maximo: number }> = [];
  for (const [index, minimo] of minimos.entries()) {
    const maximo = Math.min(12, Math.max(minimo, maximos[index] ?? 12));
    if (fila.length && (inicios[index] || fila.reduce((sum, campo) => sum + campo.minimo, 0) + minimo > 12)) {
      filas.push(fila);
      fila = [];
    }
    fila.push({ minimo, maximo });
  }
  if (fila.length) filas.push(fila);
  const spans: number[] = [];
  for (const campos of filas) {
    let libres = 12;
    for (let i = 0; i < campos.length; i++) {
      const span = i === campos.length - 1 ? Math.min(libres, campos[i].maximo) : campos[i].minimo;
      spans.push(span);
      libres -= span;
    }
  }
  return spans;
}

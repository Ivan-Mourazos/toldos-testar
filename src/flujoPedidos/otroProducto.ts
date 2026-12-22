type Consulta = (codigo: string) => Promise<boolean>;

// Mantener el orden de cada guardado también conserva el aviso que se da si coinciden varios registros antiguos.
const consultar = {
  toldos: ['remolques', 'puertas', 'piscinas'],
  remolques: ['puertas', 'toldos', 'piscinas'],
  puertas: ['toldos', 'remolques', 'piscinas'],
  piscinas: ['toldos', 'remolques', 'puertas'],
} as const;

export function crearComprobadorProducto(almacenes: {
  toldos: Consulta; remolques: Consulta; puertas: Consulta; piscinas?: Consulta;
}) {
  return async (destino: keyof typeof consultar, codigo: string) => {
    for (const tipo of consultar[destino]) {
      if (await almacenes[tipo]?.(codigo)) return tipo;
    }
    return null;
  };
}

const formatoMl = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
const m = n => `${formatoMl.format(n)} m`;
const nombre = f => [f.codigo, f.descripcion].filter(Boolean).join(' ');

/** @param {{ codigo: string, descripcion: string, necesita: number, stock: number, reservado: number, reservadoPropio: number, disponible: number, bobinaMayor?: number, tramos?: number[] }[]} faltas */
export function textoAvisoStock(faltas) {
  if (!faltas.length) return [];
  return [
    ...faltas.map(f => (f.bobinaMayor !== undefined && f.tramos
      ? `${nombre(f)}: faltan bobinas para ${f.tramos.map(m).join(' + ')} (máxima ${m(f.bobinaMayor)}, total ${m(f.disponible)}). Usa una por rollo, todas de la misma marca.`
      : f.bobinaMayor !== undefined
      ? `${nombre(f)}: necesitas ${m(f.necesita)} y la mayor bobina tiene ${m(f.bobinaMayor)}. Hay ${m(f.disponible)} en total, pero no puedes juntar bobinas ni marcas.`
      : `${nombre(f)}: faltan ${m(f.necesita - f.disponible)}. Necesitas ${m(f.necesita)} y hay ${m(f.disponible)}${f.reservado > 0 ? ` libres (${m(f.stock)} en stock y ${m(f.reservado)} reservados por otros pedidos)` : ' en stock'}.`)
      + (f.reservadoPropio > 0 ? ` Reservado para este pedido: ${m(f.reservadoPropio)} (no se resta).` : '')),
    'Al pasar el pedido en CoordinaOT podrás mandar el correo a Compras y Almacén.',
  ];
}

/** Lonas que no llegan en su ancho pero sí en uno más ancho: se pregunta si avisar a Compras.
 * @param {{ codigo: string, descripcion: string, necesita: number, masAncha: { codigo: string, ancho: number, bobina: number } }[]} dudas */
export function textoDudasAncho(dudas) {
  return dudas.map(d => `No llega ninguna bobina de ${nombre(d)} (necesita ${m(d.necesita)}), `
    + `pero hay una de ${d.masAncha.ancho} AN con ${m(d.masAncha.bobina)} (${d.masAncha.codigo}).`);
}

/** Lo que se decidió no avisar: se cortará de la bobina más ancha. @param {Parameters<typeof textoDudasAncho>[0]} dudas */
export function textoAnchoSinAviso(dudas) {
  return dudas.map(d => `${nombre(d)}: no se avisa a Compras; se cortará de la bobina de ${d.masAncha.ancho} AN (${d.masAncha.codigo}, ${m(d.masAncha.bobina)}).`);
}

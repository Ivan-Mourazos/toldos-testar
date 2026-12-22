/** El nombre de archivo se construye solo con los dígitos capturados. */
export function normalizarPedido(valor) {
  const partes = typeof valor === 'string' && /^AR(\.| +)?(\d{2})\1(\d{5})$/i.exec(valor.trim());
  if (!partes) throw Object.assign(new Error('Escribe el pedido como AR.26.06013 o AR2606013.'), { statusCode: 409 });
  const [, , anio, numero] = partes;
  return { codigo: `AR.${anio}.${numero}`, nombre: `AR${anio}${numero}`, anio: '20' + anio };
}

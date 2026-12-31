// Los avisos del conversor cuentan lo que ha hecho con el plano, pero escritos así parecían fallos
// (Iván, 16/12/2026). Al técnico se le enseñan como pasos dados y, si hay que mirar algo, se le dice qué.
// El conversor conserva sus textos: solo cambia lo que se ve en «Planos a corte».

const NOMBRES = {
  cotas: ['cota', 'cotas'], bloques: ['bloque', 'bloques'], polilíneas: ['polilínea', 'polilíneas'],
  HATCH: ['relleno', 'rellenos'], WIPEOUT: ['tapado', 'tapados'], IMAGE: ['imagen', 'imágenes'],
  VIEWPORT: ['ventana de presentación', 'ventanas de presentación'], POINT: ['punto', 'puntos'],
  'de espacio papel': ['elemento de la presentación', 'elementos de la presentación'],
};
const nombre = (n, tipo) => {
  const [uno, varios] = NOMBRES[tipo] ?? [tipo, tipo];
  return `${n} ${Number(n) === 1 ? uno : varios}`;
};
const lista = partes => partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0];
// «30 cotas y 1 bloques» o «2 HATCH, 1 IMAGE»: cada trozo es «número tipo».
const cuentas = texto => lista(texto.split(/, | y (?=\d)/).map(t => {
  const m = /^(\d+) (.+)$/.exec(t.trim());
  return m ? nombre(m[1], m[2]) : t.trim();
}));

const PASOS = [
  [/^Plano DWG en metros: se pasa a mm/, () => 'Medidas pasadas de metros a mm'],
  [/^El DXF está en metros: se pasa a mm/, () => 'Medidas pasadas de metros a mm'],
  [/^Por su tamaño, el DXF está en metros: se pasa a mm/, () => 'Medidas pasadas de metros a mm (por el tamaño del dibujo)'],
  [/^El DXF está en centímetros: se pasa a mm/, () => 'Medidas pasadas de centímetros a mm'],
  [/^El DXF ya está en mm$/, () => 'Medidas ya en mm'],
  [/^Se han descompuesto (\d+) textos de varias líneas$/, n => `${n === '1' ? 'Separado en renglones 1 texto' : `Separados en renglones ${n} textos`} de varias líneas`],
  [/^Se han descompuesto (.+)$/, t => `Descompuestos en trazos: ${cuentas(t)}`],
  [/^Se han omitido las rayas de subrayado/, () => 'Quitadas las rayas de subrayado o tachado de los textos'],
  [/^Se han omitido (.+?)(?: \(no se cortan\))?$/, t => `Apartados porque no se cortan: ${cuentas(t)}`],
  [/^Se han quitado ([\d.,]+) mm de trazos repetidos$/, mm => `Quitados ${mm} mm de trazos que iban dos veces por el mismo sitio`],
  [/^Hay (\d+) elementos en la capa 0 que no son el marco: no se cortan$/, n => `Apartados porque no se cortan: ${n} elementos de la capa 0 que no son el marco`],
  [/^Se ha quitado la leyenda del corte o de oficina/, () => 'Quitada la leyenda del corte o de la oficina'],
  [/^Se han descartado (\d+) textos .*«sin textos»$/, n => `Quitados ${n} textos con «Convertir sin textos»`],
  [/^El carácter (.) se dibuja con la fuente de reserva/, ch => `El símbolo ${ch} se ha dibujado con otra fuente porque Arial no lo tiene`],
  [/^La fuente (.+) no está disponible junto a Arial; se ha sustituido por Arial$/, f => `Textos con la fuente ${f} dibujados con Arial: mira en la vista previa que se lean bien`],
  [/^El estilo usa la fuente (.+): revisa el texto en la vista previa$/, f => `Textos con la fuente ${f}: mira en la vista previa que se lean bien`],
  [/^Hay controles de párrafo sin contraste CAD: (.+)$/, c => `Un texto lleva ${c}: mira en la vista previa que quede bien colocado`],
  [/^La polilínea tiene un solo vértice/, () => 'Quitada una polilínea de un solo punto, que no dibuja nada'],
  [/^La entidad (\S+) se proyecta al plano XY/, () => 'Llevado a planta lo que no estaba en el plano XY'],
  [/^La capa (.+) queda sin herramienta/, c => `La capa ${c} va sin herramienta: asígnala en CUTMatic`],
];

/** Texto del aviso como paso dado, o null si no es uno de los conocidos. */
export function pasoDado(motivo) {
  for (const [patron, texto] of PASOS) {
    const m = patron.exec(motivo);
    if (m) return texto(...m.slice(1));
  }
  return null;
}

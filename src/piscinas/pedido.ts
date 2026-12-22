import type { FichaPiscina, PedidoPiscinas, RepartoPanos } from './tipos.ts';

/** Topes para que un dato equivocado no deje al servidor calculando sin fin. */
const MEDIDA_MAXIMA = 6000, CANTIDAD_MAXIMA = 999;

const repartos: readonly RepartoPanos['id'][] = ['corto', 'largo', 'lado', 'libre'];

export function nuevaPiscina(): FichaPiscina {
  return {
    of: '',
    lona: { codigo: '', nombre: '', rollo: 0 },
    medidasSon: 'hueco',
    aumento: 25,
    forma: { tipo: 'rectangulo', largo: 0, ancho: 0 },
    ladoCasa: null,
    amarre: {
      tipo: 'mordaza',
      rosca: 'M8',
      inox: false,
      largoCinta: 60,
      distancia: 70,
      esquinas: 'carraca',
      porLado: [],
      cintasTensado: 1,
      carracas35: { cantidad: 0, largo: 0 },
      reutilizaAnclajes: false,
    },
    rejilla: null,
    refuerzo: 0,
    reparto: null,
    notas: '',
  };
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

function letraLona(indice: number): string {
  let letra = '';
  for (let numero = indice + 1; numero > 0; numero = Math.floor((numero - 1) / 26)) {
    letra = String.fromCharCode(65 + (numero - 1) % 26) + letra;
  }
  return letra;
}

function leerFicha(valor: unknown, error: (campo: string) => never): FichaPiscina {
  function objeto(valor: unknown, campo: string): Record<string, unknown> {
    return esObjeto(valor) ? valor : error(campo);
  }
  function texto(valor: unknown, campo: string): string {
    return typeof valor === 'string' ? valor : error(campo);
  }
  function opcionBinaria(valor: unknown, campo: string): boolean {
    return typeof valor === 'boolean' ? valor : error(campo);
  }
  function medida(valor: unknown, campo: string): number {
    return typeof valor === 'number' && valor >= 0 && valor <= MEDIDA_MAXIMA ? valor : error(campo);
  }
  function entero(valor: unknown, campo: string): number {
    const numero = medida(valor, campo);
    return Number.isInteger(numero) && numero <= CANTIDAD_MAXIMA ? numero : error(campo);
  }
  function opcion<T extends string | number>(valor: unknown, opciones: readonly T[], campo: string): T {
    const elegida = opciones.find(opcion => opcion === valor);
    return elegida ?? error(campo);
  }
  function lista<T>(valor: unknown, campo: string, leer: (elemento: unknown) => T): T[] {
    return Array.isArray(valor) ? Array.from(valor, leer) : error(campo);
  }

  function leerForma(valor: unknown): FichaPiscina['forma'] {
    const forma = objeto(valor, 'la forma');
    const tipo = opcion(forma.tipo, ['rectangulo', 'poligono'], 'el tipo de forma');
    if (tipo === 'rectangulo') {
      return { tipo, largo: medida(forma.largo, 'el largo'), ancho: medida(forma.ancho, 'el ancho') };
    }
    return {
      tipo,
      lados: lista(forma.lados, 'los lados', lado => medida(lado, 'la medida de los lados')),
      diagonales: lista(forma.diagonales, 'las diagonales', valor => {
        const diagonal = objeto(valor, 'la diagonal');
        return {
          desde: entero(diagonal.desde, 'la esquina inicial de la diagonal'),
          hasta: entero(diagonal.hasta, 'la esquina final de la diagonal'),
          medida: medida(diagonal.medida, 'la medida de la diagonal'),
        };
      }),
    };
  }

  function leerAmarre(valor: unknown): FichaPiscina['amarre'] {
    const amarre = objeto(valor, 'el amarre');
    const tipo = opcion(amarre.tipo, ['mordaza', 'goma'], 'el tipo de amarre');
    const distancia = medida(amarre.distancia, 'la distancia entre amarres');
    if (tipo === 'goma') {
      return {
        tipo, distancia,
        diametro: medida(amarre.diametro, 'el diámetro de la goma'),
        metros: medida(amarre.metros, 'los metros de goma'),
        ganchos: entero(amarre.ganchos, 'el número de ganchos'),
      };
    }
    const carracas35 = objeto(amarre.carracas35, 'las carracas de 35 mm');
    return {
      tipo, distancia,
      rosca: opcion(amarre.rosca, ['M8', 'M10'], 'la rosca'),
      inox: opcionBinaria(amarre.inox, 'la opción inox'),
      largoCinta: medida(amarre.largoCinta, 'el largo de cinta'),
      esquinas: opcion(amarre.esquinas, ['carraca', 'mordaza'], 'el amarre de las esquinas'),
      porLado: lista(amarre.porLado, 'las mordazas por lado',
        cantidad => cantidad === null ? null : entero(cantidad, 'las mordazas por lado')),
      cintasTensado: entero(amarre.cintasTensado, 'el número de cintas de tensado'),
      carracas35: {
        cantidad: entero(carracas35.cantidad, 'el número de carracas de 35 mm'),
        largo: medida(carracas35.largo, 'el largo de cinta de las carracas de 35 mm'),
      },
      reutilizaAnclajes: opcionBinaria(amarre.reutilizaAnclajes, 'la opción de reutilizar anclajes'),
      ...(amarre.aMedida !== undefined && { aMedida: lista(amarre.aMedida, 'las mordazas a medida', valor => {
        if (valor === null) return null;
        const lado = objeto(valor, 'las mordazas a medida');
        return {
          desde: opcion(lado.desde, ['inicio', 'fin'], 'la esquina desde la que se miden las mordazas'),
          medidas: lista(lado.medidas, 'las mordazas a medida', m => medida(m, 'las mordazas a medida')),
        };
      }) }),
    };
  }

  function leerRejilla(valor: unknown): FichaPiscina['rejilla'] {
    if (valor === null) return null;
    const rejilla = objeto(valor, 'la rejilla');
    return {
      ancho: medida(rejilla.ancho, 'el ancho de la rejilla'),
      largo: medida(rejilla.largo, 'el largo de la rejilla'),
      lado: entero(rejilla.lado, 'el lado de la rejilla'),
      distancia: medida(rejilla.distancia, 'la distancia de la rejilla al lado'),
      material: opcion(rejilla.material, ['PANPISCINA', 'SEDOCRAZ15P300', 'cliente'], 'el material de la rejilla'),
    };
  }

  function leerMateriales(valor: unknown): Record<string, number> {
    return Object.fromEntries(Object.entries(objeto(valor, 'las cantidades de la reserva'))
      .map(([codigo, cantidad]) => [codigo, medida(cantidad, 'las cantidades de la reserva')]));
  }

  const ficha = objeto(valor, 'la ficha');
  const lona = objeto(ficha.lona, 'el material de la lona');
  return {
    of: texto(ficha.of, 'la orden de fabricación'),
    lona: {
      codigo: texto(lona.codigo, 'el código de la lona'),
      nombre: texto(lona.nombre, 'el nombre de la lona'),
      rollo: medida(lona.rollo, 'el ancho de rollo'),
    },
    medidasSon: opcion(ficha.medidasSon, ['hueco', 'hecha'], 'el origen de las medidas'),
    aumento: medida(ficha.aumento, 'el aumento'),
    forma: leerForma(ficha.forma),
    ladoCasa: ficha.ladoCasa === null ? null : entero(ficha.ladoCasa, 'el lado casa'),
    amarre: leerAmarre(ficha.amarre),
    rejilla: leerRejilla(ficha.rejilla),
    refuerzo: opcion(ficha.refuerzo, [0, 35, 40], 'el refuerzo'),
    reparto: ficha.reparto === null ? null : opcion(ficha.reparto, repartos, 'el reparto'),
    notas: texto(ficha.notas, 'las notas'),
    ...(ficha.materialesAMano === undefined ? {} : { materialesAMano: leerMateriales(ficha.materialesAMano) }),
  };
}

export function leerPedidoPiscinas(valor: unknown): PedidoPiscinas {
  if (!esObjeto(valor) || valor.kind !== 'piscinas' || valor.schemaVersion !== 1
    || typeof valor.orderCode !== 'string' || !Array.isArray(valor.elementos) || valor.elementos.length === 0) {
    throw new Error('Revisa el pedido de piscinas. El formato no es válido o faltan las lonas.');
  }
  const ids = new Set<string>();
  const elementos = Array.from<unknown, PedidoPiscinas['elementos'][number]>(valor.elementos, (elemento, indice) => {
    function error(campo: string): never {
      throw new Error(`Lona ${letraLona(indice)}: revisa ${campo}.`);
    }
    if (!esObjeto(elemento)) return error('la ficha');
    const { id, input } = elemento;
    if (typeof id !== 'string' || !id.trim() || ids.has(id)) return error('el identificador');
    ids.add(id);
    return { id, input: leerFicha(input, error) };
  });
  return { schemaVersion: 1, kind: 'piscinas', orderCode: valor.orderCode, elementos };
}

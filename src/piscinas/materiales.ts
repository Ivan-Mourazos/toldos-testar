import type { CalculoPiscina, FichaPiscina, MaterialPiscina } from './tipos.ts';

export function materialesPiscina(ficha: FichaPiscina, calculo: CalculoPiscina): MaterialPiscina[] {
  const materiales: MaterialPiscina[] = [];
  function anadir(codigo: string, nombre: string, cantidad: number, unidad: MaterialPiscina['unidad'] = 'ud') {
    const redondeada = unidad === 'm'
      ? Math.round((cantidad + cantidad * Number.EPSILON) * 100) / 100
      : cantidad;
    if (redondeada > 0) materiales.push({ codigo, nombre, cantidad: redondeada, unidad });
  }

  if (ficha.lona.codigo && calculo.reparto) {
    anadir(ficha.lona.codigo, ficha.lona.nombre, calculo.reparto.largoRollo / 100, 'm');
  }

  const { amarre, rejilla } = ficha;
  if (amarre.tipo === 'mordaza') {
    const puntos = calculo.intermedias.reduce((total, lado) => total + lado.length, calculo.esquinas.length);
    const carracas25 = amarre.esquinas === 'carraca' ? calculo.esquinas.length : 0;
    const mordazas = puntos - carracas25;
    const { inox, cintasTensado, carracas35 } = amarre;

    anadir('PIQUETACIN25MM4,', 'Piquete soldado de 25 mm', puntos);
    anadir('PASABLSNEGR25MM', 'Pasador BLS negro de 25 mm', puntos);
    anadir(inox ? 'HEBIPRAIA425MM' : 'HEBIPRHC25MM',
      inox ? 'Hebilla de presión inox de 25 mm' : 'Hebilla de presión de 25 mm', mordazas + cintasTensado);
    anadir(inox ? 'TENCARAIA425MMNM' : 'TENCARAC25MMNM',
      inox ? 'Carraca inox de 25 mm' : 'Carraca de 25 mm', carracas25);
    anadir(inox ? 'TENCARACIN35MMNM' : 'TENCARAC35MMNM',
      inox ? 'Carraca inox de 35 mm' : 'Carraca de 35 mm', carracas35.cantidad);
    anadir('CINTASNEGR25MM', 'Cinta negra de 25 mm', (puntos * (amarre.largoCinta + 15) + 200 * cintasTensado) / 100, 'm');
    anadir('CINTANEGR35MM', 'Cinta negra de 35 mm', carracas35.cantidad * carracas35.largo / 100, 'm');

    if (!amarre.reutilizaAnclajes) {
      if (amarre.rosca === 'M8') {
        anadir('CONPISACINM8', 'Conjunto piscina M8', puntos);
      } else {
        anadir('TORPISACINM1018', 'Tornillo piscina M10', puntos);
        anadir('TACHEMLATOM10', 'Taco piscina M10', puntos);
      }
    }
  } else {
    if (amarre.diametro === 8) anadir('GOMAELBLAN8MM', 'Goma elástica blanca de 8 mm', amarre.metros, 'm');
    else anadir('', `Goma de ${amarre.diametro.toLocaleString('es-ES')} mm (código por confirmar)`, amarre.metros, 'm');
    anadir('', 'Gancho San Cristóbal (código por confirmar)', amarre.ganchos);
  }

  anadir('CINPVCNEGR45MM', 'Tira de PVC negra de 45 mm', calculo.perimetro / 100, 'm');
  if (rejilla?.material === 'PANPISCINA') {
    anadir('PANPISCINA', 'Paño de rejilla para piscina', rejilla.largo / 100, 'm');
  }
  if (rejilla?.material === 'SEDOCRAZ15P300') {
    anadir('SEDOCRAZ15P300', 'Sedocrom azul de 300 cm', rejilla.ancho * Math.ceil(rejilla.largo / 300) / 100, 'm');
  }
  return materiales;
}

import { ladoAMedida } from './amarres.ts';
import { letraEsquina } from './geometria.ts';
import type { CalculoPiscina, FichaPiscina } from './tipos.ts';

const numero = (valor: number) => valor.toLocaleString('es-ES');

export function notaFabricacion(ficha: FichaPiscina, calculo: CalculoPiscina): string[] {
  const nota = ['BASTILLA NORMAL + TIRA TODO ALREDEDOR'];
  const { amarre } = ficha;
  if (amarre.tipo === 'mordaza') {
    const carracas25 = amarre.esquinas === 'carraca' ? calculo.esquinas.length : 0;
    const puntos = calculo.intermedias.reduce((total, lado) => total + lado.length, calculo.esquinas.length);
    const mordazas = puntos - carracas25;
    const inox = amarre.inox ? ' INOX' : '';
    if (carracas25 > 0) {
      nota.push(`- ${numero(carracas25)} CARRACAS (2,5)${inox} COSIDAS (EN ESQUINAS)`);
    }
    if (mordazas > 0) nota.push(`- ${numero(mordazas)} MORDAZAS (2,5)${inox} COSIDAS`);
    if (puntos > 0) {
      nota.push(`- CINTAS NEGRAS CON PIQUETE DE ${numero(amarre.largoCinta)} CM DE LARGO`);
      nota.push(amarre.reutilizaAnclajes ? '- REUTILIZAR ANCLAJES' : `- TACOS PISCINA (${amarre.rosca})`);
    }
    const aMedida = calculo.intermedias.flatMap((_, i) => {
      const lado = ladoAMedida(amarre, i);
      if (!lado) return [];
      const extremos = [letraEsquina(i), letraEsquina((i + 1) % calculo.intermedias.length)];
      return [`${extremos.join('')} DESDE ${extremos[lado.desde === 'inicio' ? 0 : 1]}: ${lado.medidas.map(numero).join(' - ')}`];
    });
    if (aMedida.length) nota.push('- MORDAZAS A MEDIDA, EN CM DESDE LA ESQUINA DE LA LONA HECHA:', ...aMedida);
    if (amarre.cintasTensado > 0) {
      const cintas = amarre.cintasTensado === 1 ? 'CINTA' : `${numero(amarre.cintasTensado)} CINTAS`;
      nota.push(`- ${cintas} (2,5) CON MORDAZA PARA TENSADO LONA 200 CM`);
    }
    if (amarre.carracas35.cantidad > 0) {
      nota.push(`- ${numero(amarre.carracas35.cantidad)} CARRACAS (3,5)${inox} CON CINTA DE ${numero(amarre.carracas35.largo)} CM`);
    }
  } else {
    if (amarre.distancia > 0) nota.push(`- OLLAOS CADA ${numero(amarre.distancia)} CM`);
    if (amarre.metros > 0) nota.push(`- ${numero(amarre.metros)} M DE GOMA DE ${numero(amarre.diametro)} MM`);
    if (amarre.ganchos > 0) nota.push(`- ${numero(amarre.ganchos)} GANCHOS SAN CRISTÓBAL`);
  }

  if (ficha.refuerzo) nota.push(`+ REFUERZO DE ${ficha.refuerzo} CM A CONTINUACIÓN`);
  return nota.concat(ficha.notas.split(/\r?\n/).map(linea => linea.trim()).filter(Boolean));
}

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AR2605269, AR2605710 } from '../../piscinas/casos.ts';
import type { LonaPiscinaDisponible, VistaLonaPiscina } from '../../piscinas/flujo/tipos.ts';
import { contornoForma } from '../../piscinas/geometria.ts';
import { leerPedidoPiscinas, nuevaPiscina } from '../../piscinas/pedido.ts';
import type { FichaPiscina as FichaPiscinaTipo, PedidoPiscinas } from '../../piscinas/tipos.ts';
import { leerNumeroEs } from '../remolques/numeroEs';
import {
  CamposPoligono,
  cambiarNumeroLados,
  faltaDiagonalComprobacion,
  paresComprobacionDisponibles,
  type FormaPoligono,
} from './CamposPoligono';
import {
  EditorPiscinas,
  anadirLonaPedido,
  duplicarLonaPedido,
  fichaTieneDatos,
  quitarLonaPedido,
} from './EditorPiscinas';
import {
  FichaPiscina,
  actualizarMordazaLado,
  cambiarAmarreFicha,
  cambiarFormaFicha,
  cambiarRejillaFicha,
  seleccionarLona,
  type MemoriaLona,
} from './FichaPiscina';
import { VistaPiscina, ordenarAvisosPiscina } from './VistaPiscina';

const LONAS: LonaPiscinaDisponible[] = [
  { codigo: 'REC250AZ', nombre: 'RECOVER AZUL/NEGRO 250', rollo: 250 },
  { codigo: 'REC300AZ', nombre: 'RECOVER AZUL/NEGRO 300', rollo: 300 },
  { codigo: 'NS86VC250', nombre: 'NS86 VERDE/CREMA 250', rollo: 250 },
];

const CABECERA = { cliente: 'PISCINAS GALICIA', fecha: '2026-12-22' };

function pedidoCon(fichas: FichaPiscinaTipo[]): PedidoPiscinas {
  return {
    schemaVersion: 1,
    kind: 'piscinas',
    orderCode: 'AR2605269',
    elementos: fichas.map((input, i) => ({ id: `lona-${i + 1}`, input })),
  };
}

describe('FichaPiscina · coma decimal y selección de lona', () => {
  it('pinta las medidas en cm con coma decimal en casillas escritas a mano', () => {
    const ficha: FichaPiscinaTipo = {
      ...AR2605269,
      medidasSon: 'hueco',
      aumento: 25.5,
      forma: { tipo: 'rectangulo', largo: 867.5, ancho: 467.25 },
    };
    const html = renderToStaticMarkup(
      <FichaPiscina ficha={ficha} lonas={LONAS} vista={null} memoria={{}} onChange={() => undefined} />,
    );
    expect(html).toContain('inputMode="decimal"');
    expect(html).toContain('value="867,5"');
    expect(html).toContain('value="467,25"');
    expect(html).toContain('value="25,5"');
    expect(leerNumeroEs('867,5')).toBe(867.5);
  });

  it('al elegir una lona guarda sus tres datos: codigo, nombre y rollo', () => {
    const inicial = nuevaPiscina();
    const actualizada = seleccionarLona(inicial, 'REC300AZ', LONAS);
    expect(actualizada.lona).toEqual({
      codigo: 'REC300AZ',
      nombre: 'RECOVER AZUL/NEGRO 300',
      rollo: 300,
    });
    const html = renderToStaticMarkup(
      <FichaPiscina ficha={actualizada} lonas={LONAS} vista={null} memoria={{}} onChange={() => undefined} />,
    );
    expect(html).toContain('RECOVER AZUL/NEGRO 300');
  });

  it('el aumento por lado solo aparece cuando las medidas son del hueco', () => {
    const conHueco = renderToStaticMarkup(
      <FichaPiscina ficha={{ ...nuevaPiscina(), medidasSon: 'hueco' }} lonas={LONAS} vista={null} memoria={{}} onChange={() => undefined} />,
    );
    const hecha = renderToStaticMarkup(
      <FichaPiscina ficha={{ ...nuevaPiscina(), medidasSon: 'hecha' }} lonas={LONAS} vista={null} memoria={{}} onChange={() => undefined} />,
    );
    expect(conHueco).toContain('Aumento por lado (cm)');
    expect(hecha).not.toContain('Aumento por lado (cm)');
  });
});

describe('Punto 3 · mordazas por lado con calculada como placeholder y vaciar vuelve a null', () => {
  it('muestra vista.intermedias como placeholder, fija al escribir y vuelve a null al vaciar', () => {
    const vista: VistaLonaPiscina = {
      id: 'lona-1',
      letra: 'A',
      avisos: [],
      repartos: [],
      materiales: [],
      intermedias: [12, 6, 12, 6],
      lados: [867, 467, 867, 467],
    };

    const inicial = { ...AR2605269 };
    const htmlInicial = renderToStaticMarkup(
      <FichaPiscina ficha={inicial} lonas={LONAS} vista={vista} memoria={{}} onChange={() => undefined} />,
    );
    expect(htmlInicial).toMatch(/aria-label="Mordazas en lado AB"[^>]*placeholder="12"|placeholder="12"[^>]*aria-label="Mordazas en lado AB"/);
    expect(htmlInicial).toMatch(/aria-label="Mordazas en lado BC"[^>]*placeholder="6"|placeholder="6"[^>]*aria-label="Mordazas en lado BC"/);

    // Escribir fija el número en ese lado sin dejar huecos undefined.
    const fijada = actualizarMordazaLado(inicial, 0, 10);
    expect(fijada.amarre.tipo === 'mordaza' && fijada.amarre.porLado).toEqual([10, null, null, null]);
    expect(() => leerPedidoPiscinas(pedidoCon([fijada]))).not.toThrow();

    // Vaciarla vuelve a la calculada (null).
    const vaciada = actualizarMordazaLado(fijada, 0, null);
    expect(vaciada.amarre.tipo === 'mordaza' && vaciada.amarre.porLado[0]).toBeNull();
    expect(() => leerPedidoPiscinas(pedidoCon([vaciada]))).not.toThrow();
  });
});

describe('Punto 5 · reparto de los paños cuando hay más de uno', () => {
  const vistaDosOpciones: VistaLonaPiscina = {
    id: 'lona-1',
    letra: 'A',
    avisos: [],
    repartos: [
      { id: 'largo', nombre: 'Menos lona', ml: 17.52, panos: 3 },
      { id: 'corto', nombre: 'Paños al lado corto', ml: 19.04, panos: 4 },
    ],
    materiales: [],
    intermedias: [12, 6, 12, 6],
    lados: [867, 467, 867, 467],
  };

  it('oculta el selector con 0 o 1 reparto y lo muestra con «Las dos opciones» y ML con coma cuando hay más de uno', () => {
    const htmlUno = renderToStaticMarkup(
      <FichaPiscina
        ficha={AR2605269}
        lonas={LONAS}
        vista={{ ...vistaDosOpciones, repartos: [vistaDosOpciones.repartos[0]] }}
        memoria={{}}
        onChange={() => undefined}
      />,
    );
    expect(htmlUno).not.toContain('Reparto de los paños');

    const htmlDos = renderToStaticMarkup(
      <FichaPiscina ficha={AR2605269} lonas={LONAS} vista={vistaDosOpciones} memoria={{}} onChange={() => undefined} />,
    );
    expect(htmlDos).toContain('Reparto de los paños');
    expect(htmlDos).toContain('Las dos opciones');
    expect(htmlDos).toContain('Menos lona · 17,52 ML');
    expect(htmlDos).toContain('Paños al lado corto · 19,04 ML');
    // Con reparto null, la opción activa es «Las dos opciones».
    expect(htmlDos).toMatch(/aria-pressed="true">Las dos opciones</);

    const htmlElegido = renderToStaticMarkup(
      <FichaPiscina
        ficha={{ ...AR2605269, reparto: 'largo' }}
        lonas={LONAS}
        vista={vistaDosOpciones}
        memoria={{}}
        onChange={() => undefined}
      />,
    );
    expect(htmlElegido).toMatch(/aria-pressed="true">Menos lona · 17,52 ML</);
  });
});

describe('Punto 7 · cambiar de forma, amarre o rejilla y volver no pierde lo escrito', () => {
  it('conserva rectángulo ↔ polígono, mordaza ↔ goma y Rejilla Sí ↔ No mientras el pedido solo lleva lo activo', () => {
    let ficha: FichaPiscinaTipo = {
      ...nuevaPiscina(),
      forma: { tipo: 'rectangulo', largo: 867, ancho: 467 },
      amarre: {
        tipo: 'mordaza',
        rosca: 'M10',
        inox: true,
        largoCinta: 75,
        distancia: 65,
        esquinas: 'mordaza',
        porLado: [10, null, 10, null],
        cintasTensado: 2,
        carracas35: { cantidad: 2, largo: 120 },
        reutilizaAnclajes: true,
      },
      rejilla: { ancho: 35, largo: 500, lado: 1, distancia: 80, material: 'SEDOCRAZ15P300' },
    };
    let memoria: MemoriaLona = {};

    // Rectángulo → polígono → rellenar polígono → volver a rectángulo → volver a polígono
    ({ ficha, memoria } = cambiarFormaFicha(ficha, 'poligono', memoria));
    expect(ficha.forma.tipo).toBe('poligono');
    const poliEscrito = AR2605710.forma;
    ficha = { ...ficha, forma: poliEscrito };
    ({ ficha, memoria } = cambiarFormaFicha(ficha, 'rectangulo', memoria));
    expect(ficha.forma).toEqual({ tipo: 'rectangulo', largo: 867, ancho: 467 });
    ({ ficha, memoria } = cambiarFormaFicha(ficha, 'poligono', memoria));
    expect(ficha.forma).toEqual(poliEscrito);

    // Mordaza → goma → rellenar goma → volver a mordaza → volver a goma
    ({ ficha, memoria } = cambiarAmarreFicha(ficha, 'goma', memoria));
    expect(ficha.amarre.tipo).toBe('goma');
    ficha = { ...ficha, amarre: { tipo: 'goma', distancia: 45, diametro: 10, metros: 32.5, ganchos: 44 } };
    ({ ficha, memoria } = cambiarAmarreFicha(ficha, 'mordaza', memoria));
    expect(ficha.amarre).toMatchObject({ tipo: 'mordaza', rosca: 'M10', inox: true, largoCinta: 75, carracas35: { cantidad: 2, largo: 120 } });
    ({ ficha, memoria } = cambiarAmarreFicha(ficha, 'goma', memoria));
    expect(ficha.amarre).toEqual({ tipo: 'goma', distancia: 45, diametro: 10, metros: 32.5, ganchos: 44 });

    // Rejilla Sí → No → Sí
    ({ ficha, memoria } = cambiarRejillaFicha(ficha, false, memoria));
    expect(ficha.rejilla).toBeNull();
    ({ ficha, memoria } = cambiarRejillaFicha(ficha, true, memoria));
    expect(ficha.rejilla).toEqual({ ancho: 35, largo: 500, lado: 1, distancia: 80, material: 'SEDOCRAZ15P300' });

    // El pedido solo lleva los valores activos y pasa la validación del contrato.
    expect(() => leerPedidoPiscinas(pedidoCon([ficha]))).not.toThrow();
  });
});

describe('CamposPoligono · AR.26.05710, diagonales y esquinas entrantes', () => {
  it('el polígono del AR.26.05710 pinta seis letras A–F en el croquis SVG y sus lados/diagonales', () => {
    const forma = AR2605710.forma as FormaPoligono;
    const html = renderToStaticMarkup(
      <CamposPoligono forma={forma} ladoCasa={null} onChange={() => undefined} />,
    );
    expect(html).toContain('<svg');
    for (const letra of ['A', 'B', 'C', 'D', 'E', 'F']) {
      expect(html).toMatch(new RegExp(`<text[^>]*>${letra}</text>`));
    }
    for (const lado of ['AB', 'BC', 'CD', 'DE', 'EF', 'FA']) {
      expect(html).toContain(`Lado ${lado}`);
    }
    for (const diag of ['AC', 'AD', 'AE']) {
      expect(html).toContain(`Diagonal ${diag}`);
    }
    expect(html).toContain('value="497,64"');
    expect(html).toContain('value="718,21"');
    expect(html).toContain('Añadir diagonal de comprobación');
  });

  it('pide una diagonal de comprobación si más de una esquina entra hacia dentro y muestra aviso si una diagonal no cuadra', () => {
    // Hexágono estrellado desde A con dos esquinas entrantes (C y E):
    // A(0,0), B(400,0), C(300,150), D(300,350), E(150,250), F(0,350)
    const pts: Array<[number, number]> = [[0, 0], [400, 0], [300, 150], [300, 350], [150, 250], [0, 350]];
    const d = (i: number, j: number) => Math.round(Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]) * 100) / 100;
    const formaConDosEntrantes: FormaPoligono = {
      tipo: 'poligono',
      lados: [d(0, 1), d(1, 2), d(2, 3), d(3, 4), d(4, 5), d(5, 0)],
      diagonales: [
        { desde: 0, hasta: 2, medida: d(0, 2) },
        { desde: 0, hasta: 3, medida: d(0, 3) },
        { desde: 0, hasta: 4, medida: d(0, 4) },
      ],
    };
    const { puntos } = contornoForma(formaConDosEntrantes);
    expect(puntos).toHaveLength(6);
    expect(faltaDiagonalComprobacion(formaConDosEntrantes, puntos)).toEqual([2, 4]);

    const htmlAviso = renderToStaticMarkup(
      <CamposPoligono forma={formaConDosEntrantes} ladoCasa={null} onChange={() => undefined} />,
    );
    expect(htmlAviso).toContain('diagonal de comprobación');

    // Al añadir una diagonal de comprobación que cuadra, desaparece la petición.
    const formaConComprobacion: FormaPoligono = {
      ...formaConDosEntrantes,
      diagonales: [...formaConDosEntrantes.diagonales, { desde: 1, hasta: 4, medida: d(1, 4) }],
    };
    expect(faltaDiagonalComprobacion(formaConComprobacion, contornoForma(formaConComprobacion).puntos)).toEqual([]);

    // Si la diagonal de comprobación no cuadra, enseña el aviso de contornoForma.
    const formaMal: FormaPoligono = {
      ...formaConDosEntrantes,
      diagonales: [...formaConDosEntrantes.diagonales, { desde: 1, hasta: 4, medida: d(1, 4) + 15 }],
    };
    const htmlMal = renderToStaticMarkup(
      <CamposPoligono forma={formaMal} ladoCasa={null} onChange={() => undefined} />,
    );
    expect(htmlMal).toContain('no cuadra con los lados');
  });

  it('cambiar el número de lados conserva los existentes y ofrece solo parejas no vecinas para comprobación', () => {
    const base = cambiarNumeroLados({ tipo: 'poligono', lados: [500, 400, 500, 400], diagonales: [{ desde: 0, hasta: 2, medida: 640 }] }, 5);
    expect(base.lados).toEqual([500, 400, 500, 400, 0]);
    expect(base.diagonales).toEqual([
      { desde: 0, hasta: 2, medida: 640 },
      { desde: 0, hasta: 3, medida: 0 },
    ]);
    const disponibles = paresComprobacionDisponibles(5, base.diagonales);
    expect(disponibles).toEqual([
      { desde: 1, hasta: 3 },
      { desde: 1, hasta: 4 },
      { desde: 2, hasta: 4 },
    ]);
  });
});

describe('VistaPiscina y EditorPiscinas', () => {
  it('enseña el SVG con <img> data:image/svg+xml, avisa errores antes que avisos y enseña texto vacío sin hoja', () => {
    const vacia = renderToStaticMarkup(
      <VistaPiscina letra="A" svg={null} avisos={[]} cargando={false} error={null} onReintentar={() => undefined} />,
    );
    expect(vacia).toContain('Escribe las medidas para ver el plano.');

    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>';
    const conHoja = renderToStaticMarkup(
      <VistaPiscina
        letra="A"
        svg={svg}
        avisos={[
          { codigo: 'lado-corto', nivel: 'aviso', texto: 'Aviso de prueba' },
          { codigo: 'lona', nivel: 'error', texto: 'Error de prueba' },
        ]}
        cargando
        error="No se pudo preparar la vista previa."
        onReintentar={() => undefined}
      />,
    );
    expect(conHoja).toContain(`src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}"`);
    expect(conHoja).not.toContain('<rect width="10"');
    expect(conHoja).toContain('is-cargando');
    expect(conHoja).toContain('No se pudo preparar la vista previa.');
    expect(conHoja).toContain('Volver a intentar');
    expect(conHoja.indexOf('Error de prueba')).toBeLessThan(conHoja.indexOf('Aviso de prueba'));
    expect(ordenarAvisosPiscina([
      { codigo: 'a', nivel: 'aviso', texto: '1' },
      { codigo: 'e', nivel: 'error', texto: '2' },
    ]).map(x => x.nivel)).toEqual(['error', 'aviso']);
  });

  it('EditorPiscinas pinta pestañas LONA A, LONA B, los 4 bloques y nunca se queda sin lonas', () => {
    const pedido = pedidoCon([AR2605269, nuevaPiscina()]);
    const html = renderToStaticMarkup(
      <EditorPiscinas pedido={pedido} cabecera={CABECERA} tecnico="IVÁN" lonas={LONAS} onChange={() => undefined} />,
    );
    expect(html).toContain('LONA A');
    expect(html).toContain('LONA B');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Lona y medidas');
    expect(html).toContain('Amarre');
    expect(html).toContain('Extras');
    expect(html).toContain('Notas');
    expect(html).toContain('Añadir lona');
    expect(html).toContain('Duplicar lona');
    expect(html).toContain('Quitar lona');

    // Añadir, duplicar y quitar; quitar la última nunca deja el pedido vacío.
    const conTres = anadirLonaPedido(pedido, 'lona-3');
    expect(conTres.elementos).toHaveLength(3);
    const duplicado = duplicarLonaPedido(pedido, 0, 'lona-copia');
    expect(duplicado.elementos).toHaveLength(3);
    expect(duplicado.elementos[2].input).toEqual(AR2605269);
    expect(duplicado.elementos[2].input).not.toBe(AR2605269);

    expect(fichaTieneDatos(nuevaPiscina())).toBe(false);
    expect(fichaTieneDatos(AR2605269)).toBe(true);

    const uno = quitarLonaPedido(pedido, 1);
    expect(uno.elementos).toHaveLength(1);
    const sigueUno = quitarLonaPedido(uno, 0);
    expect(sigueUno.elementos).toHaveLength(1);

    // En modo solo lectura oculta los botones de edición de lonas y deshabilita el formulario.
    const soloLectura = renderToStaticMarkup(
      <EditorPiscinas pedido={pedido} cabecera={CABECERA} tecnico="IVÁN" lonas={LONAS} onChange={() => undefined} soloLectura />,
    );
    expect(soloLectura).not.toContain('Añadir lona');
    expect(soloLectura).not.toContain('Duplicar lona');
    expect(soloLectura).not.toContain('Quitar lona');
    expect(soloLectura).toMatch(/<fieldset class="piscina-ficha panel panel-vidrio" disabled=""/);
  });

  it('muestra los controles «No · Sí» en ese orden y los campos de goma cuando se elige Goma', () => {
    const htmlMordaza = renderToStaticMarkup(
      <FichaPiscina ficha={AR2605269} lonas={LONAS} vista={null} memoria={{}} onChange={() => undefined} />,
    );
    expect(htmlMordaza).toMatch(/aria-label="Inox"[^>]*><button[^>]*>No<\/button><button[^>]*>Sí<\/button>/);
    expect(htmlMordaza).toMatch(/aria-label="Reutiliza anclajes"[^>]*><button[^>]*>No<\/button><button[^>]*>Sí<\/button>/);
    expect(htmlMordaza).toMatch(/aria-label="Rejilla"[^>]*><button[^>]*>No<\/button><button[^>]*>Sí<\/button>/);

    const htmlGoma = renderToStaticMarkup(
      <FichaPiscina
        ficha={{ ...nuevaPiscina(), amarre: { tipo: 'goma', distancia: 50, diametro: 8, metros: 28.5, ganchos: 40 } }}
        lonas={LONAS}
        vista={null}
        memoria={{}}
        onChange={() => undefined}
      />,
    );
    expect(htmlGoma).toContain('Distancia entre ollaos (cm)');
    expect(htmlGoma).toContain('Diámetro (mm)');
    expect(htmlGoma).toContain('Metros de goma (m)');
    expect(htmlGoma).toContain('value="28,5"');
    expect(htmlGoma).toContain('Ganchos');
  });
});

describe('correcciones de la revisión', () => {
  it('al cambiar de forma suelta el reparto elegido, que era de la otra', () => {
    expect(cambiarFormaFicha({ ...AR2605269, reparto: 'corto' }, 'poligono', {}).ficha.reparto).toBeNull();
  });

  it('encima de la hoja no repite lo que ya sale junto a su campo', () => {
    const html = renderToStaticMarkup(<VistaPiscina letra="A" svg={null} cargando={false} error={null} onReintentar={() => {}} avisos={[
      { codigo: 'lona', nivel: 'error', texto: 'Elige la lona para repartir los paños.' },
      { codigo: 'panos', nivel: 'error', texto: 'Dibújala a mano en ZWCAD.' },
    ]} />);
    expect(html).not.toContain('Elige la lona');
    expect(html).toContain('Dibújala a mano en ZWCAD.');
  });
});

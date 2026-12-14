import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { calcularVista, Escena3D, type OpcionesVista } from './Escena3D';

// El dibujo técnico de respaldo (sin WebGL) con lo nuevo del render (Iván, 01/10/2026): la cota de
// las aguas también detrás y legible aunque sean pocas, el alto de la ventana donde quepa y la
// cremallera en su sitio, en el paño a 5 cm de la esquina y no sobre la costura.
const base: OpcionesVista = {
  modo: 'lona', tipoPerfil: 'TIPO 02', largo: 250, anchoNear: 121, anchoFar: 121, altoNear: 90, altoFar: 90,
  aguas: 8, radioCumbrera: 0, radioHombro: 0, radioEsquina: 0, chaflan: 0, radioChaflanAbajo: 0, radioChaflanArriba: 0,
  conVentana: false, ventanaAncho: 0, ventanaAlto: 0, ollaosNear: [], ollaosLaterales: [], lateralesDesdeFar: true, conBastilla: false,
};

describe('cremallera en el dibujo de respaldo', () => {
  it('en el paño, a 5 cm de cada esquina hacia dentro, de abajo hasta 4 cm por debajo de la cima de la esquina', () => {
    const d = calcularVista(base);
    const cm = d.escala;
    expect(d.cremalleras.izquierda.x).toBeCloseTo(d.costuraIzq.x + 5 * cm, 5);
    expect(d.cremalleras.derecha.x).toBeCloseTo(d.costuraDcha.x - 5 * cm, 5);
    for (const c of [d.cremalleras.izquierda, d.cremalleras.derecha]) {
      expect(c.yBase).toBeCloseTo(d.costuraIzq.yBase, 5);
      expect(c.yTop).toBeCloseTo(d.costuraIzq.yTop + 4 * cm, 5);
    }
  });

  it('se dibuja como una banda oscura con dientes y tirador, sin tocar las costuras', () => {
    const html = renderToStaticMarkup(
      <Escena3D modo="lona" medidasHechas={{ largo: 251, ancho: 121 }} largo={250} ancho={120} altoDelante={90} altoAtras={0}
        tipoPerfil="TIPO 02" aguas={8} recogeDelante="CREMALLERA" recogeAtras="NO" material="LONA ALPHA :GRIS" />,
    );
    expect(html.match(/data-cremallera="banda"/g)).toHaveLength(2);
    expect(html.match(/data-cremallera="tirador"/g)).toHaveLength(2);
  });
});

describe('puentes en el dibujo de respaldo', () => {
  // Iván, 14/12/2026: «los puentes Esva son atrás, y los laterales sí van de lado».
  const dibujo = (recogida: string) => renderToStaticMarkup(
    <Escena3D modo="lona" medidasHechas={{ largo: 251, ancho: 121 }} largo={250} ancho={120} altoDelante={90} altoAtras={0}
      tipoPerfil="TIPO 02" aguas={8} recogeDelante={recogida} recogeAtras="NO" />,
  );
  it('los Esva van en el paño, con la solapa en cada esquina; los laterales, sobre la costura', () => {
    expect(dibujo('PUENTES ESVA').match(/data-recogida="puentes-en-pano"/g)).toHaveLength(2);
    for (const tipo of ['PUENTES LATERALES', 'PUENTES HIJOS DE PEDRO LOPEZ']) {
      expect(dibujo(tipo)).not.toContain('puentes-en-pano');
    }
  });

  it('los laterales muestran huecos, cinta y hebillas en las costuras y los de Hijos de Pedro López conservan sus trabillas', () => {
    const svg = dibujo('PUENTES LATERALES');
    expect(svg.match(/data-recogida="puentes-laterales"/g)).toHaveLength(2);
    expect(svg.match(/data-puente="cinta"/g)).toHaveLength(2);
    expect(svg).toContain('<ellipse');
    expect(svg).toContain('data-puente="hebilla"');
    expect(dibujo('PUENTES HIJOS DE PEDRO LOPEZ')).not.toContain('data-puente=');
  });

  it('Esva: en ambas solapas la cinta pasa junto a la costura, sobre los huecos y bajo las hebillas', () => {
    const solapas = dibujo('PUENTES ESVA').split('data-recogida="puentes-en-pano"').slice(1);
    expect(solapas).toHaveLength(2);
    solapas.forEach((grupo, i) => {
      const svg = grupo.split('</g>')[0];
      const [, inicio, ancho] = svg.match(/<rect x="([^"]+)"[^>]* width="([^"]+)"/)!;
      const huecos = [...svg.matchAll(/<ellipse cx="([^"]+)"/g)];
      expect(huecos.length).toBeGreaterThan(0);
      const eje = Number(huecos[0][1]);
      const fraccion = (eje - Number(inicio)) / Number(ancho);
      const desdeCostura = i === 0 ? fraccion : 1 - fraccion;
      expect(desdeCostura).toBeGreaterThan(0);
      expect(desdeCostura).toBeLessThan(0.5);
      const [, x, anchoCinta] = svg.match(/data-puente="cinta" x="([^"]+)"[^>]* width="([^"]+)"/)!;
      expect(Number(x) + Number(anchoCinta) / 2).toBeCloseTo(eje);
      const [fondo, frente] = svg.split('data-puente="cinta"');
      expect(fondo.match(/<ellipse/g)).toHaveLength(huecos.length);
      expect(frente.match(/data-puente="hebilla"/g)).toHaveLength(huecos.length);
    });
  });
});

describe('cotas del dibujo de respaldo', () => {
  it('las aguas se acotan delante y detrás', () => {
    const html = renderToStaticMarkup(
      <Escena3D modo="lona" medidasHechas={{ largo: 251, ancho: 121 }} largo={250} ancho={120} altoDelante={90} altoAtras={0}
        tipoPerfil="TIPO 02" aguas={8} recogeDelante="NO" recogeAtras="NO" />,
    );
    expect(html.match(/>AGUAS 8</g)).toHaveLength(2);
  });

  it('unas aguas pequeñas llevan las flechas por fuera', () => {
    const html = renderToStaticMarkup(
      <Escena3D modo="lona" medidasHechas={{ largo: 251, ancho: 121 }} largo={250} ancho={120} altoDelante={90} altoAtras={0}
        tipoPerfil="TIPO 02" aguas={8} recogeDelante="NO" recogeAtras="NO" />,
    );
    expect(html).toContain('marker-start="url(#cota-fuera)"');
    const grande = renderToStaticMarkup(
      <Escena3D modo="lona" medidasHechas={{ largo: 251, ancho: 121 }} largo={250} ancho={120} altoDelante={90} altoAtras={0}
        tipoPerfil="TIPO 02" aguas={40} recogeDelante="NO" recogeAtras="NO" />,
    );
    expect(grande).not.toContain('url(#cota-fuera)');
  });

  it('el alto de la ventana pasa dentro cuando entre ella y el borde de la lona no cabe el número', () => {
    const conVentana = (anchoNear: number, ventanaAncho: number, extra: Partial<OpcionesVista> = {}) =>
      calcularVista({ ...base, anchoNear, anchoFar: anchoNear, conVentana: true, ventanaAncho, ventanaAlto: 30, ...extra }).ventana!;
    const holgada = conVentana(200, 60);
    expect(holgada.cotas!.alto.desde.x).toBeLessThan(holgada.x);
    // La ventana queda a unos 20 cm del borde; en un remolque de 2,2 m, a esta escala, son menos de 32 px.
    const justa = conVentana(220, 210);
    expect(justa.cotas!.alto.desde.x).toBeGreaterThan(justa.x);
  });
});


describe('delantera más corta en el dibujo de respaldo', () => {
  it('sube el paño cercano 17 cm y conserva el borde de los laterales', () => {
    const normal = calcularVista(base);
    const recortada = calcularVista({ ...base, desdeNear: 17 });
    expect(recortada.frente[0].y).toBeCloseTo(normal.frente[0].y - 17 * normal.escala);
    expect(recortada.lateralNear).toEqual(normal.lateralNear);
    expect(recortada.lateralFar).toEqual(normal.lateralFar);
    expect(recortada.altoDesde.y).toBeCloseTo(recortada.frente[0].y);
  });

  it('también sube el paño lejano al mirar desde detrás', () => {
    const normal = calcularVista(base);
    const recortada = calcularVista({ ...base, desdeFar: 17 });
    expect(recortada.fondo[0].y).toBeCloseTo(normal.fondo[0].y - 17 * normal.escala);
    expect(recortada.frente).toEqual(normal.frente);
    expect(recortada.lateralFar).toEqual(normal.lateralFar);
  });
});

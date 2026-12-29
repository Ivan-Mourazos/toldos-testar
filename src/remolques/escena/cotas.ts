import { excelRound } from "../calc/redondeo.ts";
import type { PuertaLateral } from "../calc/puerta-lateral.ts";
import { ANCHO_CREMALLERA, CREMALLERA_A_ESQUINA, SEPARACION_COTA, SEPARACION_COTA_VENTANA, SEPARACION_ETIQUETA } from "./constantes.ts";
import type { CotaEscena, CuerpoBaqueton, CuerpoLona, EtiquetaEscena, Gancho, LadoBorde, Marca, Perfil2D, Vec3, VentanaEscena, Vista } from "./tipos.ts";

const fmt = (n: number) => n.toLocaleString("es-ES", { maximumFractionDigits: 1 });
const r1 = (v: number) => excelRound(v, 1);
const S = SEPARACION_COTA;

/** Vista en la que se lee cada lado; el izquierdo no tiene vista propia. */
const VISTA_DEL_LADO: Record<LadoBorde, Vista | null> = { delante: "delante", atras: "detras", derecho: "lateral", izquierdo: null };

/** `suelo`: donde apoyan las ruedas. Las cotas de abajo van por debajo, para no cruzar las ruedas.
 *  `lado`: hasta dónde sale el guardabarros. Desde arriba, el largo se acota por fuera de él. */
export function cotasCuerpo(cuerpo: CuerpoLona | CuerpoBaqueton, suelo: number, lado: number): CotaEscena[] {
  const yAbajo = suelo - S;
  const L = cuerpo.largo;
  if (cuerpo.tipo === "lona") {
    const wD = cuerpo.perfilDelante[cuerpo.perfilDelante.length - 1][0] * 2;
    const wA = cuerpo.perfilAtras[cuerpo.perfilAtras.length - 1][0] * 2;
    const hD = Math.max(...cuerpo.perfilDelante.map(([, y]) => y));
    const hA = Math.max(...cuerpo.perfilAtras.map(([, y]) => y));
    const wMax = Math.max(wD, wA);
    // Con la trasera a la línea por arriba (AR2605158), la vista de detrás acota el paño trasero, que empieza
    // más arriba; de lado, el remolque sigue con su alto.
    const desde = cuerpo.traseraDesde ?? 0;
    const delanteDesde = cuerpo.delanteraDesde ?? 0;
    // Con radio en la cumbrera el pico del perfil queda por debajo del alto pedido (79,4 con 80, AR2605589):
    // la línea llega al alto pedido y el número es lo que mide la línea, nunca otro (Iván, 17/11/2026).
    const altoD = cuerpo.altosPedido?.delante ?? hD;
    const altoA = cuerpo.altosPedido?.atras ?? hA;
    return [
      { vistas: ["lateral", "tres-cuartos"], desde: [wMax / 2, yAbajo, 0], hasta: [wMax / 2, yAbajo, L], texto: fmt(L) },
      { vistas: ["arriba"], desde: [Math.max(wMax / 2, lado) + S, 0, 0], hasta: [Math.max(wMax / 2, lado) + S, 0, L], texto: fmt(L) },
      { vistas: ["delante", "tres-cuartos"], desde: [-wD / 2, yAbajo, L], hasta: [wD / 2, yAbajo, L], texto: fmt(wD) },
      { vistas: ["arriba"], desde: [-wD / 2, 0, L + S], hasta: [wD / 2, 0, L + S], texto: fmt(wD) },
      { vistas: ["detras"], desde: [-wA / 2, yAbajo, 0], hasta: [wA / 2, yAbajo, 0], texto: fmt(wA) },
      { vistas: ["delante", "tres-cuartos"], desde: [-wD / 2 - S, delanteDesde, L], hasta: [-wD / 2 - S, altoD, L], texto: fmt(r1(altoD - delanteDesde)) },
      { vistas: ["lateral"], desde: [wD / 2, 0, L + S], hasta: [wD / 2, altoD, L + S], texto: fmt(altoD) },
      { vistas: ["detras"], desde: [wA / 2 + S, desde, 0], hasta: [wA / 2 + S, altoA, 0], texto: fmt(r1(altoA - desde)) },
      // Trasera que baja más que la delantera (AR2605589: 97 con 80): lo que baja de más, al otro lado, para que se vea
      // que no son iguales (Iván, 10/12/2026).
      ...(desde < 0 ? [{ vistas: ["detras"] as Vista[], desde: [-wA / 2 - S, desde, 0] as Vec3, hasta: [-wA / 2 - S, 0, 0] as Vec3, texto: fmt(r1(-desde)) }] : []),
      { vistas: ["lateral"], desde: [wA / 2, 0, -S], hasta: [wA / 2, altoA, -S], texto: fmt(altoA) },
    ];
  }
  const W = cuerpo.ancho;
  return [
    { vistas: ["lateral", "tres-cuartos"], desde: [W / 2, yAbajo, 0], hasta: [W / 2, yAbajo, L], texto: fmt(L) },
    { vistas: ["arriba"], desde: [Math.max(W / 2, lado) + S, 0, 0], hasta: [Math.max(W / 2, lado) + S, 0, L], texto: fmt(L) },
    { vistas: ["delante", "tres-cuartos"], desde: [-W / 2, yAbajo, L], hasta: [W / 2, yAbajo, L], texto: fmt(W) },
    { vistas: ["arriba"], desde: [-W / 2, 0, L + S], hasta: [W / 2, 0, L + S], texto: fmt(W) },
    { vistas: ["detras"], desde: [-W / 2, yAbajo, 0], hasta: [W / 2, yAbajo, 0], texto: fmt(W) },
    { vistas: ["delante"], desde: [-W / 2 - S, 0, L], hasta: [-W / 2 - S, -cuerpo.caidaDelante, L], texto: fmt(cuerpo.caidaDelante) },
    { vistas: ["detras"], desde: [W / 2 + S, 0, 0], hasta: [W / 2 + S, -cuerpo.caidaAtras, 0], texto: fmt(cuerpo.caidaAtras) },
    { vistas: ["lateral"], desde: [W / 2, 0, -S], hasta: [W / 2, -cuerpo.caidaLateral, -S], texto: fmt(cuerpo.caidaLateral) },
  ];
}

/**
 * Las aguas (TIPO 02 y TIPO 03), de frente y de espaldas: del hombro a la cumbrera, con su medida, al
 * otro lado del alto (Iván, 30/09/2026). `altos`: los altos totales de cada cara; el hombro queda las
 * aguas por debajo, como en el perfil.
 */
export function cotasAguas(cuerpo: CuerpoLona, aguas: number, altos: { delante: number; atras: number }): CotaEscena[] {
  if (!(aguas > 0)) return [];
  const L = cuerpo.largo;
  const wD = cuerpo.perfilDelante[cuerpo.perfilDelante.length - 1][0] * 2;
  const wA = cuerpo.perfilAtras[cuerpo.perfilAtras.length - 1][0] * 2;
  if (cuerpo.cumbreraTransversal != null) {
    const pico = cuerpo.cumbreraTransversal;
    const x = Math.max(wD, wA) / 2 + S;
    return [
      { vistas: ["lateral"], desde: [x, 0, L / 2], hasta: [x, pico, L / 2], texto: fmt(pico) },
      { vistas: ["lateral"], desde: [x, pico - aguas, L / 2 + 2 * S], hasta: [x, pico, L / 2 + 2 * S], texto: fmt(aguas) },
    ];
  }
  const hombro = (alto: number) => r1(alto - Math.min(aguas, alto));
  return [
    { vistas: ["delante"], desde: [wD / 2 + S, hombro(altos.delante), L], hasta: [wD / 2 + S, altos.delante, L], texto: fmt(aguas) },
    { vistas: ["detras"], desde: [-wA / 2 - S, hombro(altos.atras), 0], hasta: [-wA / 2 - S, altos.atras, 0], texto: fmt(aguas) },
  ];
}

/** Hasta dónde llega la lona por el lado de x positivo a la altura `y` (el perfil va centrado). */
export function bordeLona(perfil: Perfil2D, y: number): number {
  let x = 0;
  for (let i = 1; i < perfil.length; i++) {
    const [xa, ya] = perfil[i - 1];
    const [xb, yb] = perfil[i];
    if ((y < Math.min(ya, yb)) || (y > Math.max(ya, yb))) continue;
    const t = yb === ya ? 1 : (y - ya) / (yb - ya);
    x = Math.max(x, xa + (xb - xa) * t);
  }
  return x;
}

/**
 * La ventana, de frente: el ancho por debajo de ella (con el número debajo, para no pisarla) y el alto
 * a su lado. El alto lleva además el borde de la lona junto al número y la misma cota por dentro de la
 * ventana: con un remolque estrecho y una ventana ancha, el número no cabe fuera (Iván, 01/10/2026).
 */
export function cotasVentana(ventana: VentanaEscena | null, perfil?: Perfil2D, { cremallera = false } = {}): CotaEscena[] {
  if (!ventana) return [];
  const [x, y, z] = ventana.centro;
  const abajo = r1(y - ventana.alto / 2);
  const arriba = r1(y + ventana.alto / 2);
  const derecha = r1(x + ventana.ancho / 2);
  const izquierda = r1(x - ventana.ancho / 2);
  return [
    { vistas: ["delante"], desde: [izquierda, abajo - SEPARACION_COTA_VENTANA, z], hasta: [derecha, abajo - SEPARACION_COTA_VENTANA, z], texto: fmt(ventana.ancho), textoDebajo: true },
    {
      vistas: ["delante"], desde: [derecha + SEPARACION_COTA_VENTANA, abajo, z], hasta: [derecha + SEPARACION_COTA_VENTANA, arriba, z], texto: fmt(ventana.alto),
      ...(perfil ? {
        hueco: {
          // Con cremallera delante, el sitio acaba en su banda, a 5 cm de la esquina: el número no la pisa.
          borde: [r1(bordeLona(perfil, y) - (cremallera ? CREMALLERA_A_ESQUINA + ANCHO_CREMALLERA / 2 : 0)), y, z],
          dentro: { desde: [r1(derecha - SEPARACION_COTA_VENTANA), abajo, z], hasta: [r1(derecha - SEPARACION_COTA_VENTANA), arriba, z] },
        },
      } : {}),
    },
  ];
}

export function cotasPuertaLateral(p: PuertaLateral, largo: number, punto: (distancia: number, alto: number) => Vec3): CotaEscena[] {
  const delante = p.desde === "delante";
  const jamba = delante ? p.inicio : p.fin;
  const medio = (p.inicio + p.fin) / 2;
  const nivel = p.alto + 6;
  return [
    { vistas: ["lateral"], desde: punto(p.inicio, nivel), hasta: punto(p.fin, nivel), texto: fmt(p.ancho), soloEnSuLado: true },
    { vistas: ["lateral"], desde: punto(delante ? 0 : largo, nivel), hasta: punto(jamba, nivel), texto: fmt(p.distancia), soloEnSuLado: true },
    { vistas: ["lateral"], desde: punto(medio, 0), hasta: punto(medio, p.alto), texto: fmt(p.alto), soloEnSuLado: true },
  ];
}

export function etiquetasMarcas(ollaos: Marca[], ganchos: Gancho[]): EtiquetaEscena[] {
  const etiquetas: EtiquetaEscena[] = [];
  for (const o of ollaos) {
    const vista = VISTA_DEL_LADO[o.lado];
    if (vista) etiquetas.push({ vistas: [vista], punto: [o.punto[0], o.punto[1] + SEPARACION_ETIQUETA, o.punto[2]], texto: fmt(o.posicion), hacia: "arriba" });
  }
  // Los ganchos genéricos no son una medida: solo se rotulan los del pedido.
  for (const g of ganchos) {
    const vista = VISTA_DEL_LADO[g.lado];
    if (vista && g.delPedido) etiquetas.push({ vistas: [vista], punto: [g.punto[0], g.punto[1] - SEPARACION_ETIQUETA, g.punto[2]], texto: fmt(g.posicion), hacia: "abajo" });
  }
  return etiquetas;
}

/** El plano real entre curvas, ya con la demasía de la lona hecha. */
export function cotasPlanoSuperior(cuerpo: CuerpoLona, plano: number, altos: { delante: number; atras: number }): CotaEscena[] {
  return [
    { vistas: ["delante"], desde: [-plano / 2, altos.delante + S / 3, cuerpo.largo], hasta: [plano / 2, altos.delante + S / 3, cuerpo.largo], texto: fmt(plano) },
    { vistas: ["detras"], desde: [-plano / 2, altos.atras + S / 3, 0], hasta: [plano / 2, altos.atras + S / 3, 0], texto: fmt(plano) },
  ];
}

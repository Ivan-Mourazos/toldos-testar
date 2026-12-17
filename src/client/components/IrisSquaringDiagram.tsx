import { normalizeIrisParameters } from '../../domain/irisParameters.js';
import { buildIrisSquaringView } from '../../domain/irisSquaringView.js';
import type { Awning } from '../types';
import { irisSquaringLayout, textWidth, type Corners, type Label, type LayoutInput } from './irisSquaringLayout';

type Check = { id: string; level: 'ok' | 'warn' | 'error'; text: string; side?: 'left' | 'right' | null };
type View = {
  assumeSquare: boolean;
  exaggeration: number;
  drawCorners: Corners;
  drawToldo: { left: number; right: number; drop: number };
  measures: { frontTop: number; frontBottom: number; exitLeft: number; exitRight: number; diagonal1: number; diagonal2: number };
  toldo: { width: number; drop: number };
  frontBottomFromDiagonals: number;
  showDiagonalFront: boolean;
  guideCuts: { left: number; right: number };
  guides: { left: number; right: number };
  slack: { left: number; right: number };
  checks: Check[];
};
type Limits = { compensatorNeededCm?: number; compensatorMaxCm?: number };

const cm = (value: number) => value.toLocaleString('es-ES', { maximumFractionDigits: 1 });
const positive = (value: unknown) => (Number(value) > 0 ? Number(value) : 0);
const named = (name: string, value: number) => (value > 0 ? `${name} ${cm(value)}` : name);

// Hueco tipo para la plantilla: un poco fuera de escuadra, para que se vea qué es cada medida.
const TEMPLATE: Corners = { topLeft: { x: 0, y: 0 }, topRight: { x: 300, y: 0 }, bottomLeft: { x: 16, y: 236 }, bottomRight: { x: 290, y: 250 } };
const SQUARE_TEMPLATE: Corners = { topLeft: { x: 0, y: 0 }, topRight: { x: 300, y: 0 }, bottomLeft: { x: 0, y: 250 }, bottomRight: { x: 300, y: 250 } };

/** El desfase de cada esquina, en el color de lo que pide: nada, compensadora o ni con ella. */
function slackTone(value: number, limits: Limits): Label['tone'] {
  if (value > (limits.compensatorMaxCm ?? 2.5)) return 'error';
  if (value > (limits.compensatorNeededCm ?? 1.5)) return 'warn';
  return 'suave';
}

/** Qué rótulos lleva el dibujo: con el hueco medido o, mientras faltan medidas, la plantilla. */
export function irisSquaringLayoutInput(awning: Awning, view: View | null, guideCuts?: { left: number; right: number }, limits: Limits = {}): LayoutInput {
  const square = awning.irisAssumeSquare === true;
  if (!view) {
    return {
      corners: square ? SQUARE_TEMPLATE : TEMPLATE,
      top: named('Frente superior', positive(awning.irisFrontTop)),
      bottom: square ? undefined : named('Frente inferior', positive(awning.irisFrontBottom)),
      left: [named('Salida izquierda', positive(awning.irisExitLeft))],
      right: square ? undefined : [named('Salida derecha', positive(awning.irisExitRight))],
      diagonals: square ? undefined : {
        one: named('Diagonal 1', positive(awning.irisDiagonal1)), two: named('Diagonal 2', positive(awning.irisDiagonal2)),
        oneShort: named('D1', positive(awning.irisDiagonal1)), twoShort: named('D2', positive(awning.irisDiagonal2))
      }
    };
  }
  const { measures } = view;
  const cuts = guideCuts ?? view.guideCuts;
  // La guía se corta a la altura del hueco menos el descuento del manual: el corte sale del cálculo.
  const guide = (side: string, cut: number | undefined, exit: number, height: number) => [
    cut && cut > 0 ? `Guía ${side}: corte ${cm(cut)}` : `Guía ${side}`,
    cm(exit) === cm(height) ? `hueco ${cm(height)}` : `salida ${cm(exit)} · hueco ${cm(height)}`
  ];
  const slack = (value: number) => (value > 0 ? { text: `${cm(value)} cm`, tone: view.checks.length === 1 || view.checks.at(-1)?.level === 'ok' ? 'suave' as const : slackTone(value, limits) } : undefined);
  return {
    corners: view.drawCorners,
    toldo: { ...view.drawToldo, text: `Toldo ${cm(view.toldo.width)} × ${cm(view.toldo.drop)}` },
    top: named('Frente superior', measures.frontTop),
    bottom: view.showDiagonalFront
      ? `Frente inf. ${cm(measures.frontBottom)} · por diagonales ${cm(view.frontBottomFromDiagonals)}`
      : named('Frente inferior', measures.frontBottom),
    left: guide('MFI', cuts.left, measures.exitLeft, view.guides.left),
    right: guide('MFD', cuts.right, measures.exitRight, view.guides.right),
    diagonals: view.assumeSquare ? undefined : {
      one: named('Diagonal 1', measures.diagonal1), two: named('Diagonal 2', measures.diagonal2),
      oneShort: named('D1', measures.diagonal1), twoShort: named('D2', measures.diagonal2)
    },
    slack: { left: slack(view.slack.left), right: slack(view.slack.right) }
  };
}

function LabelText({ label }: { label: Label }) {
  const transform = label.rotate ? `translate(${label.x} ${label.y}) rotate(${label.rotate})` : undefined;
  const x = label.rotate ? 0 : label.x;
  const y = label.rotate ? 0 : label.y;
  return (
    <text className={`iris-sq-t-${label.tone}${label.bold ? ' is-bold' : ''}`} transform={transform} x={x} y={y}
      fontSize={label.size} textAnchor={label.anchor} dominantBaseline={label.rotate ? 'auto' : undefined}>
      {label.lines.length === 1 ? label.lines[0] : label.lines.map((line, index) => (
        <tspan key={line} x={x} dy={index === 0 ? 0 : label.size + 3}>{line}</tspan>
      ))}
    </text>
  );
}

/**
 * Leyenda corta dentro del dibujo (Iván, 17/12/2026: el párrafo que explicaba los colores
 * sobraba). Muestra de cada trazo y, si los hay, cuánto se exageran los desfases.
 */
function Legend({ width, y, exaggeration, toldo, byDiagonals }: { byDiagonals: boolean; width: number; y: number; exaggeration: number; toldo: boolean }) {
  const size = 10;
  const items: Array<{ key: string; text: string; mark: 'toldo' | 'hueco' | 'diagonal' | null }> = [
    ...(toldo ? [{ key: 'toldo', text: 'Toldo', mark: 'toldo' as const }] : []),
    { key: 'hueco', text: byDiagonals ? 'Hueco por diagonales' : 'Hueco medido', mark: 'hueco' },
    { key: 'diagonal', text: 'Diagonales', mark: 'diagonal' },
    ...(exaggeration > 1 ? [{ key: 'desfase', text: `Desfases ×${exaggeration}, cotas reales`, mark: null }] : [])
  ];
  const markW = 16;
  const gap = 14;
  const widths = items.map((item) => (item.mark ? markW + 5 : 0) + textWidth(item.text, size));
  let x = (width - widths.reduce((sum, value) => sum + value, 0) - gap * (items.length - 1)) / 2;
  return (
    <g className="iris-sq-leyenda" aria-hidden="true">
      {items.map((item, index) => {
        const start = x;
        x += widths[index] + gap;
        const textX = start + (item.mark ? markW + 5 : 0);
        return (
          <g key={item.key}>
            {item.mark === 'toldo' && <rect className="iris-sq-toldo" x={start} y={y - 8} width={markW} height={9} />}
            {item.mark === 'hueco' && <line className="iris-sq-hueco" x1={start} y1={y - 4} x2={start + markW} y2={y - 4} />}
            {item.mark === 'diagonal' && <line className="iris-sq-diagonal" x1={start} y1={y - 4} x2={start + markW} y2={y - 4} />}
            <text x={textX} y={y} fontSize={size}>{item.text}</text>
          </g>
        );
      })}
    </g>
  );
}

/**
 * Dibujo del escuadrado del Iris (Iván, 08/10/2026). Mientras faltan medidas es una plantilla que
 * dice qué es cada cota (sobre todo, cuál es la diagonal 1 y cuál la 2); con las medidas, dibuja el
 * hueco medido, sus diagonales, el rectángulo del toldo y cada guía con su corte. Sustituye al
 * dibujo en CAD. Los desfases van exagerados para que se vean; las cotas son las reales.
 */
export function IrisSquaringDiagram({ awning, parameters, guideCuts, part = 'all' }: { awning: Awning; parameters?: unknown; guideCuts?: { left: number; right: number }; part?: 'all' | 'diagram' | 'legend' }) {
  const view = buildIrisSquaringView(awning, (parameters ?? {}) as object) as View | null;
  const square = awning.irisAssumeSquare === true;
  const layout = irisSquaringLayout(irisSquaringLayoutInput(awning, view, guideCuts, normalizeIrisParameters(parameters ?? {}) as Limits));
  const corners = view ? view.drawCorners : square ? SQUARE_TEMPLATE : TEMPLATE;
  const [tl, tr, br, bl] = [corners.topLeft, corners.topRight, corners.bottomRight, corners.bottomLeft].map(layout.at);
  const polygon = [tl, tr, br, bl].map((p) => `${p.x},${p.y}`).join(' ');
  const toldo = view && { a: layout.at({ x: view.drawToldo.left, y: 0 }), b: layout.at({ x: view.drawToldo.right, y: view.drawToldo.drop }) };
  const tick = 4;

  return (
    <figure className={`iris-squaring${view ? '' : ' is-template'}`} aria-label={part === 'legend' ? 'Notas del escuadrado' : 'Escuadrado del hueco'}>
      {part !== 'legend' && <svg viewBox={`0 0 ${layout.width} ${layout.height}`} role="img"
        aria-label={view ? `Hueco de ${cm(view.measures.frontTop)} por ${cm(view.guides.left)} y ${cm(view.guides.right)}; toldo de ${cm(view.toldo.width)} por ${cm(view.toldo.drop)}` : 'Plantilla de las medidas del hueco'}>
        {toldo && <rect className="iris-sq-toldo" x={toldo.a.x} y={toldo.a.y} width={toldo.b.x - toldo.a.x} height={toldo.b.y - toldo.a.y} />}
        <polygon className="iris-sq-hueco" points={polygon} />
        {!square && <line className="iris-sq-diagonal" x1={tr.x} y1={tr.y} x2={bl.x} y2={bl.y} />}
        {!square && <line className="iris-sq-diagonal" x1={tl.x} y1={tl.y} x2={br.x} y2={br.y} />}
        {view && (
          <g className="iris-sq-cota">
            {layout.dims.map((dim) => (
              <g key={dim.x}>
                <line x1={dim.x} y1={dim.y1} x2={dim.x} y2={dim.y2} />
                <line x1={dim.x - tick} y1={dim.y1} x2={dim.x + tick} y2={dim.y1} />
                <line x1={dim.x - tick} y1={dim.y2} x2={dim.x + tick} y2={dim.y2} />
              </g>
            ))}
          </g>
        )}
        <g className="iris-sq-texto">
          {layout.labels.map((label) => <LabelText key={label.key} label={label} />)}
        </g>
        {view && <Legend byDiagonals={view.showDiagonalFront} width={layout.width} y={layout.height - 6} exaggeration={view.exaggeration} toldo />}
      </svg>}
      {part !== 'diagram' && <figcaption>
        {view ? (
          <>
            <ul className="iris-squaring-checks">
              {view.checks.map((check) => <li key={check.id} className={`is-${check.level}`}>{check.text}</li>)}
            </ul>
          </>
        ) : (
          <p className="iris-squaring-note">{square
            ? 'Hueco escuadrado: basta con el frente superior y la salida izquierda.'
            : 'Qué es cada medida: la diagonal 1 va de la esquina de arriba a la derecha a la de abajo a la izquierda (cierra con la salida izquierda); la diagonal 2, de arriba a la izquierda a abajo a la derecha. Al completar las seis, sale el dibujo del hueco medido con el toldo.'}</p>
        )}
      </figcaption>}
    </figure>
  );
}

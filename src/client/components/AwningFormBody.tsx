import React, { Children, Fragment, isValidElement } from 'react';
import type { Awning } from '../types';
import { READ_GROUPS, readGroupOf } from '../readGroups';
import type { ReadGroupId } from '../readGroups';
import { repartirFilas } from '../awningFormLayout';
import { IrisSquaringDiagram } from './IrisSquaringDiagram';
import { DatoFijo } from './DatoFijo';
import { NumberField } from './NumberField';
import { SegmentedField } from './SegmentedField';
import { SelectField } from './SelectField';
import { curtainEtLabels, controlLabel } from './controlLabels';

type Item = { key: string; node: React.ReactNode; label: string; group: ReadGroupId; minimum: number; maximum?: number; after?: string; start?: boolean };
type NodeProps = { children?: React.ReactNode; label?: string; options?: string[]; className?: string; role?: string; part?: string; 'aria-label'?: string; 'data-form-group'?: ReadGroupId };

function esSiNo(options?: string[]) {
  if (!options || options.length !== 2) return false;
  const labels = options.map(controlLabel);
  return labels.includes('No') && labels.includes('Sí');
}

function topeDeCampo(node: React.ReactElement<NodeProps>, label: string, minimum: number): number {
  if (label === 'OF') return Math.max(minimum, 4);
  if (node.type === NumberField || node.type === DatoFijo) return minimum;
  if (node.type === SegmentedField) {
    const options = node.props.options;
    if (!options || options.length <= 1 || esSiNo(options)) return Math.max(minimum, 3);
    if (options.length === 2) return Math.max(minimum, 6);
    return Math.max(minimum, 9);
  }
  if (node.type === SelectField && label !== 'Dibujo de confección') return Math.max(minimum, 6);
  return 12;
}

const orden = [
  'OF', 'Frente', 'Frente de tela', 'Salida', 'Caída', 'Salida brazo', 'Caída de tela', 'Alto terminado (cm)', 'Bamba (cm)',
  'Ajuste de tela (cm)', 'Ajuste de salida de tela', 'Ajuste de salida (cm)', 'Sumar para enrolle y tubo (cm)', 'Sumar a la caída (cm)',
  'Tela', 'Rotulación tela', 'Curva bamba', 'Tela bamba', 'Remate', 'Color remate', 'Rotulación bamba',
  'Empate indicado por cliente', 'Cara hacia el interior (ventana)', 'Tipo', 'Delante',
  'Variante', 'Configuración Antica', 'Altura soporte-brazo (cm)', 'Posición de trabajo', 'Configuración de brazos',
  'Terminales · confirmar con taller', 'Nº de brazos', 'Nº brazos', 'Lado del brazo suelto', 'Tubo de carga', 'Soporte', 'Tipo de soporte', 'Para capota',
  'Tipo de guía', 'Fijación de la guía', 'Forma del cofre', 'Secur Wind Block', 'Telón', 'Cremallera nueva', 'Color cremallera', 'Lacado',
  'Ventana', 'Confección', 'Laterales', 'Abajo', curtainEtLabels.tube, curtainEtLabels.name, curtainEtLabels.increase, curtainEtLabels.mark,
  'Cara del velcro', 'Lado del velcro', 'Color del velcro', 'Ancho velcro (cm)', 'Alto velcro (cm)', 'Arriba', 'Confección solapas',
  'Dispositivo', 'Color cadena', 'Altura instalación', 'Color mecanismos', 'Motor', 'Motor Electra', 'Accionamiento', 'Sensor', 'Posición motor', 'Lado máquina', 'Color manivela', 'Altura manivela',
  'Colocación', 'Tipo de pared', 'Dibujo de confección',
  'Sujeción del suplemento', 'Indicar sujeción', 'Distancia entre broches (cm)', 'Solape sobre la onda (cm)',
  'Remate inferior', 'Indicar remate', 'Bastilla de unión (cm)', 'Bastilla lateral (cm)', 'Bastilla inferior (cm)',
  'Obs. estructura', 'Obs. tela'
];

const anticaCampos = ['Soporte', 'Altura soporte-brazo (cm)', 'Tubo de carga', 'Ø del tubo (mm)', 'Bajar más de 90° (+15)', 'Contrapeso'];

const amplios = new Set([
  'Tela', 'Tela bamba', 'Variante', 'Configuración Antica', 'Posición de trabajo', 'Configuración de brazos',
  'Terminales · confirmar con taller', 'Tubo de carga', 'Soporte', 'Tipo de soporte', 'Para capota', 'Laterales', 'Abajo', curtainEtLabels.tube, 'Arriba', 'Ventana', 'Confección',
  'Empate indicado por cliente', 'Cara hacia el interior (ventana)', 'Telón', 'Dibujo de confección', 'Ajuste de salida de tela', 'Ajuste de salida (cm)',
  'Sumar para enrolle y tubo (cm)', 'Diagonal 1 (a salida izq.)', 'Diagonal 2 (a salida der.)',
  'Sujeción del suplemento', 'Indicar sujeción', 'Indicar remate', 'Distancia entre broches (cm)', 'Solape sobre la onda (cm)', 'Remate inferior'
]);

const TELA_A_LO_ANCHO = new Set(['Tela', 'Tela bamba']);

function prioridad({ label, key }: Item, model: string) {
  if (model === 'EMBUDO') {
    const embudo = ['OF', 'Forma del embudo', 'Alto del embudo (cm)', 'Contorno (cm)', 'Contorno de arriba (cm)',
      'Contorno de abajo (cm)', 'Cierre (cm)', 'Cantidad', 'Tela', 'Remate de arriba', 'Bastilla de arriba (cm)',
      'Remate de abajo', 'Bastilla de abajo (cm)', 'Sujeción del embudo', 'Ancho de cinta (mm)',
      'Largo de cinta (cm)', 'Largo de cinta larga (cm)', 'Largo de cinta corta (cm)'];
    if (embudo.includes(label)) return embudo.indexOf(label) - 100;
  }
  // Configurador de la Antica (16/12/2026): en su orden, donde iba «Configuración Antica».
  // En Cambio Antica va delante, con la tela.
  if ((model === 'ANTICA' || model === 'CAMBIO ANTICA') && anticaCampos.includes(label)) {
    return (model === 'CAMBIO ANTICA' ? -1 : orden.indexOf('Configuración Antica')) + anticaCampos.indexOf(label) / 100;
  }
  if (model === 'IRIS') {
    const iris = ['OF', 'Variante', 'Hueco escuadrado', 'Frente superior', 'Salida izquierda', 'Frente inferior', 'Salida derecha', 'Diagonal 1 (a salida izq.)', 'Diagonal 2 (a salida der.)', 'Escuadrado del hueco', 'Tipo de guía', 'Forma del cofre'];
    const campo = key.startsWith('iris:') ? 'Escuadrado del hueco' : label;
    if (iris.includes(campo)) return iris.indexOf(campo) - 100;
    if (['Medida a ventana desde', 'Suelo-ventana', 'Tubo-ventana', 'Altura ventana'].includes(label)) return orden.indexOf('Telón') + 0.25;
  }
  // Cambio Iris (17/12/2026): las medidas de la ventana van con el telón, como en el Iris.
  if (model === 'CAMBIO IRIS' && ['Medida a ventana desde', 'Suelo-ventana', 'Tubo-ventana', 'Ventana hasta arriba', 'Altura ventana'].includes(label)) return orden.indexOf('Telón') + 0.25;
  if (model === 'HERA' && label === 'Variante') return -1;
  if (model === 'HERA' && label === 'Arriba') return 0;
  if (model === 'HERA' && label === 'Abajo') return 1;
  if (model === 'CAMBIO CORTINA' && label === 'Arriba') return orden.indexOf('Ventana') + 0.1;
  if (/^Nº brazos ·/.test(label)) return orden.indexOf('Nº brazos');
  if (label === 'Ajuste de salida de tela' || label === 'Ajuste de salida (cm)') return orden.indexOf('Ventana') + 0.5;
  if (label === 'Salida ventana' || label === 'Medida a ventana desde' || label === 'Esquina' || label === 'Suelo-ventana' || label === 'Tubo-ventana' || label === 'Altura ventana') return orden.indexOf('Ventana') + 0.25;
  const index = orden.indexOf(label);
  return index < 0 ? 1000 : index;
}

// Se separan solo los envoltorios de presentación: los controles y sus callbacks
// se conservan. Cada modo agrupa los mismos controles para editar o leer la ficha.
export function AwningFormBody({ reading, awning, children }: { reading: boolean; awning: Awning; children: React.ReactNode }) {
  const items: Item[] = [];
  function recoger(nodes: React.ReactNode, path = '') {
    Children.forEach(nodes, (node, index) => {
      if (!isValidElement<NodeProps>(node)) return;
      const props = node.props;
      const key = `${path}/${node.key ?? index}`;
      if (props.className === 'awning-form-section-title') return;
      if (props.label) {
        const label = props.label;
        const group = awning.model === 'IRIS' && label === 'Variante' ? 'medidas' : readGroupOf(label);
        const minimum = label.startsWith('Obs. ') || amplios.has(label) ? 6 : 3;
        items.push({ key: `campo:${label}`, node, label, group, minimum });
      } else if (node.type === IrisSquaringDiagram) {
        items.push({ key: `iris:${props.part}`, node, label: '', group: 'medidas', minimum: 12 });
      } else if (props['data-form-group']) {
        items.push({ key: `bloque:${props['data-form-group']}`, node, label: '', group: props['data-form-group'], minimum: 12 });
      } else if (props.className === 'curtain-window-measures') {
        recoger(props.children, key);
      } else if (props.role === 'alert' || props.role === 'status') {
        const after = props.className?.includes('model-switch-prompt') ? 'Nº de brazos'
          : props.className?.includes('awning-row-warn') ? 'OF'
          : props.className?.includes('drawing-choice-missing') ? 'Dibujo de confección'
          : items.at(-1)?.label;
        items.push({ key: `aviso:${props.className || after}`, node, label: '', group: 'pie', minimum: 12, after });
      } else if (node.type === Fragment || (node.type === 'div' && !props.role && !props.className?.includes('drawing-choice-missing'))) {
        recoger(props.children, key);
      } else {
        items.push({ key, node, label: '', group: 'pie', minimum: 12 });
      }
    });
  }
  recoger(children);

  // Excepciones aprobadas: el ajuste abre la fila textil si las cuatro medidas
  // llenan la primera. El dibujo comparte Colocación, o Tela si no hay montaje.
  const medidas = items.filter(item => item.group === 'medidas' && !item.label.startsWith('Ajuste'));
  const ventanaConReferencia = items.some(item => item.label === 'Medida a ventana desde');
  for (const item of items) {
    // La referencia ocupa media fila y las tres cotas la otra media, también
    // después de eliminar el antiguo envoltorio de las medidas de ventana.
    if (ventanaConReferencia) {
      if (item.label === 'Medida a ventana desde') item.minimum = 6;
      if (['Esquina', 'Suelo-ventana', 'Tubo-ventana', 'Altura ventana'].includes(item.label)) item.minimum = 2;
    }
    if (item.label === 'Ajuste de tela (cm)' && medidas.reduce((sum, field) => sum + field.minimum, 0) >= 12) item.group = 'tela';
    // El ajuste depende de Ventana: aparece detrás, sin mover el control pulsado.
    if (['Ajuste de salida de tela', 'Ajuste de salida (cm)'].includes(item.label)) item.group = 'estructura';
    if (item.label === 'Dibujo de confección') item.group = items.some(field => field.group === 'colocacion') ? 'colocacion' : 'tela';
    if ((awning.model === 'CAMBIO TELA' || awning.model === 'CAMBIO IRIS') && item.label === 'Sumar para enrolle y tubo (cm)') { item.group = 'tela'; item.minimum = 3; }
    if (awning.model === 'CAMBIO IRIS' && ['Ventana hasta arriba', 'Cremallera nueva', 'Color cremallera'].includes(item.label)) item.group = 'estructura';
    if (awning.model === 'CAMBIO ANTICA' && ['Configuración Antica', 'Sumar a la caída (cm)', ...anticaCampos].includes(item.label)) item.group = 'tela';
    if (awning.model === 'HERA' && ['Arriba', 'Abajo'].includes(item.label)) item.minimum = 3;
    // «Cambio de tela» no cabe en un tercio de tarjeta.
    if (awning.model === 'ENROLLABLE') { if (item.label === 'Tipo') item.minimum = 5; if (item.label === 'Delante') item.minimum = 4; }
    if (awning.model === 'IRIS' && item.label.startsWith('Diagonal ')) item.minimum = 4;
    if (awning.model === 'IRIS') {
      if (!reading && ['Tipo de guía', 'Forma del cofre'].includes(item.label)) {
        item.group = 'medidas';
        item.minimum = 6;
      }
      if (item.label === 'Secur Wind Block') item.minimum = 2;
    }
    // Variante, soporte y lacado llenan una fila; Ventana y Confección usan
    // después media fila cada una para que sus opciones sigan legibles.
    if (awning.model === 'ELECTRA') {
      if (item.label === 'Variante') item.minimum = 4;
      if (item.label === 'Tipo de soporte') item.minimum = 5;
    }
    // Las tres opciones de cabecera de las cortinas caben juntas (5 + 3 + 4).
    // Ventana conserva así una fila compartida antes de abrir sus medidas.
    if (awning.model === 'CORTINA' || awning.model === 'SELENA') {
      if (item.label === 'Soporte') item.minimum = 5;
      if (item.label === 'Ventana') item.minimum = 4;
    }
    // Sin estructura de montaje, estas dos elecciones comparten Rotulación tela.
    if (awning.model === 'CAMBIO CORTINA' && ['Ventana', 'Arriba'].includes(item.label)) item.minimum = 4;
    // Sin montaje que continúe esta fila, el ajuste y los dos remates llenan
    // doce columnas (4 + 3 + 5), sin dejar Abajo separado de Laterales.
    if (awning.model === 'CAMBIO CORTINA') {
      if (item.label === 'Ajuste de salida de tela') item.minimum = 4;
      if (item.label === 'Laterales') item.minimum = 3;
      if (item.label === 'Abajo') item.minimum = 5;
    }
    if (awning.model === 'BAMBALINA') {
      if (item.label === 'Curva bamba') item.group = 'medidas';
      if (item.label === 'Remate') item.minimum = 3;
      if (item.label === 'Dibujo de confección' && items.some(field => field.label === 'Color remate')) item.minimum = 3;
    }
    if (awning.model === 'EMBUDO') {
      if (item.label === 'Remate de arriba' || item.label === 'Remate de abajo') { item.minimum = 6; item.maximum = 6; }
      if (item.label === 'Remate de abajo' || item.label === 'Sujeción del embudo') item.start = true;
    }
    // Las tres bastillas son medidas del mismo bloque y caben en tercios.
    if (item.label.startsWith('Bastilla ')) item.minimum = 4;
    if (['Cara del velcro', 'Lado del velcro', 'Color del velcro'].includes(item.label)) item.minimum = 4;
    if (item.label === curtainEtLabels.name) item.start = true;
    if ([curtainEtLabels.name, curtainEtLabels.increase, curtainEtLabels.mark].includes(item.label)) item.minimum = 4;
    if (item.label === 'Cara del velcro') item.start = true;
    if (['Ancho velcro (cm)', 'Alto velcro (cm)'].includes(item.label)) item.minimum = 6;
    if (item.label === 'Ancho velcro (cm)') item.start = true;
    if (item.label === 'Confección solapas') item.minimum = 6;
    if (/^Solapa [A-Z0-9]+ · largo/.test(item.label)) { item.start = true; item.minimum = 4; }
    if (/^Solapa [A-Z0-9]+ · forma$/.test(item.label)) item.minimum = 4;
    if (/^Solapa [A-Z0-9]+ · ancho \(cm\)$/.test(item.label)) item.minimum = 4;
    if (/^Solapa [A-Z0-9]+ · ancho punta 1/.test(item.label)) { item.start = true; item.minimum = 6; }
    if (/^Solapa [A-Z0-9]+ · ancho punta 2/.test(item.label)) item.minimum = 6;
    if (/^Solapa [A-Z0-9]+ · cara velcro( 2)?$/.test(item.label)) { item.start = true; item.minimum = 4; item.maximum = 4; }
    if (/^Solapa [A-Z0-9]+ · lado velcro( 2)?$/.test(item.label)) { item.minimum = 4; item.maximum = 4; }
    if (/^Solapa [A-Z0-9]+ · color velcro( 2)?$/.test(item.label)) { item.minimum = 4; item.maximum = 4; }
    if (/^Solapa [A-Z0-9]+ · ancho velcro( 2)? \(cm\)$/.test(item.label)) { item.start = true; item.minimum = 4; item.maximum = 4; }
    if (/^Solapa [A-Z0-9]+ · segundo lado largo$/.test(item.label)) { item.minimum = 4; item.maximum = 8; }
    if (item.maximum === undefined && isValidElement<NodeProps>(item.node) && item.label) {
      item.maximum = topeDeCampo(item.node, item.label, item.minimum);
    }
  }

  // Al editar se leen tres bloques; los controles conservan sus claves y su padre.
  if (!reading) {
    for (const item of items) {
      if (['Nº de brazos', 'Nº brazos'].includes(item.label) || /^Nº brazos ·/.test(item.label)) item.group = 'medidas';
      else if (['Bamba (cm)', 'Tela', 'Tela bamba', 'Curva bamba', 'Remate', 'Color remate', 'Rotulación tela', 'Rotulación bamba', 'Ajuste de tela (cm)', 'Dibujo de confección', 'Tipo', 'Delante'].includes(item.label)) item.group = 'tela';
      else if (['accionamiento', 'colocacion'].includes(item.group)) item.group = 'estructura';
    }
  }
  const gruposPresentacion = reading ? READ_GROUPS : [
    { id: 'medidas', title: 'Medidas' },
    { id: 'estructura', title: 'Estructura' },
    { id: 'tela', title: 'Tela' },
    ...READ_GROUPS.filter(group => ['observaciones', 'pie', 'otros'].includes(group.id)),
  ];
  const grupos = gruposPresentacion.map(group => ({ ...group,
    fields: items.filter(item => item.group === group.id && !item.after).sort((a, b) => prioridad(a, awning.model) - prioridad(b, awning.model)),
  })).filter(group => group.fields.length);
  // Los detalles de Ventana empiezan en la fila siguiente: los botones no se
  // estrechan bajo el ratón cuando aparece el primer detalle.
  const estructura = grupos.find(group => group.id === 'estructura');
  const detallesVentana = new Set(['Salida ventana', 'Medida a ventana desde', 'Esquina', 'Suelo-ventana', 'Tubo-ventana', 'Altura ventana', 'Ajuste de salida de tela', 'Ajuste de salida (cm)']);
  const primerDetalle = estructura?.fields.find(item => detallesVentana.has(item.label));
  if (primerDetalle) primerDetalle.start = true;
  // Cada bloque empieza en su fila; nunca se mezclan campos bajo otro título.

  // Una sola lista de hermanos con claves de campo. Los cambios de grupo solo
  // alteran coordenadas, nunca la identidad ni el padre de un control.
  const celdas: React.ReactNode[] = [];
  let fila = 1;
  for (const group of grupos) {
    // En lectura, cada par etiqueta-valor ocupa media tarjeta: con los anchos de edición la
    // etiqueta y el valor no cabían y las palabras se partían («Moto / r», 16/10/2026). El
    // croquis, los avisos y las notas, a todo lo ancho.
    // La tela del catálogo lleva su descripción entera: en media tarjeta salía en diez líneas
    // (AR2605907), así que va a todo lo ancho.
    const spans = reading
      ? group.fields.map(item => (item.label && group.id !== 'pie' && !TELA_A_LO_ANCHO.has(item.label) ? 6 : 12))
      : repartirFilas(
        group.fields.map(item => item.minimum),
        group.fields.map(item => !!item.start),
        group.fields.map(item => item.maximum ?? 12)
      );
    let columna = 1;
    let avisos: Item[] = [];
    const cerrarFila = () => {
      fila += 2;
      columna = 1;
      for (const aviso of avisos) {
        celdas.push(<div className="awning-cell awning-context-warning" key={aviso.key} style={{ gridColumn: '1 / -1', gridRow: fila++ }}>{aviso.node}</div>);
      }
      avisos = [];
    };
    // Los tres títulos de edición y los de lectura ocupan su propia fila.
    if (group.id !== 'pie' && (reading || ['medidas', 'estructura', 'tela'].includes(group.id))) {
      celdas.push(<h5 className={reading ? 'read-group-title' : 'awning-edit-group-title'} data-group={group.id} key={`titulo-${group.id}`} style={{ gridColumn: '1 / -1', gridRow: fila++ }}>{group.title}</h5>);
    }
    group.fields.forEach((item, index) => {
      // Lo que pide fila nueva o no cabe en lo que queda empieza la siguiente.
      if (columna > 1 && ((!reading && item.start) || columna + spans[index] > 13)) cerrarFila();
      celdas.push(<div className={`awning-cell${group.id === 'pie' ? ' awning-form-footnotes' : ''}`} data-field={item.label || undefined} data-logical-group={item.group} key={item.key} style={{ gridColumn: `${columna} / span ${spans[index]}`, gridRow: `${fila} / span 2` }}>{item.node}</div>);
      avisos.push(...items.filter(aviso => aviso.after === item.label));
      columna += spans[index];
      if (columna > 12) cerrarFila();
    });
    // Un grupo que acaba con la fila a medias la cierra: el título del siguiente va debajo.
    if (columna > 1) cerrarFila();
  }
  // En lectura la rejilla coloca sola: un par oculto (p. ej. «Tela bamba» igual que la tela) no
  // deja hueco. En edición las coordenadas son fijas para que nada salte al aparecer un campo.
  if (reading) {
    return <div className="awning-form-grid awning-column-body">{celdas.map(celda => React.isValidElement<{ style?: React.CSSProperties }>(celda)
      ? React.cloneElement(celda, { style: { gridColumn: String(celda.props.style?.gridColumn ?? '').replace(/^\d+ \/ (span \d+)$/, '$1') } })
      : celda)}</div>;
  }
  return <div className="awning-form-grid">{celdas}</div>;
}

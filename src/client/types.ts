import type { ResumenPedidoRemolques } from '../remolques/flujo/tipos.ts';
import type { ResumenPedidoPuertas } from '../puertas/flujo/tipos.ts';
import type { ResumenPedidoBolsas } from '../bolsas/flujo/tipos.ts';
import type { ResumenPedidoPiscinas } from '../piscinas/flujo/tipos.ts';
import type { FilaPedidos } from '../filaPedidos.ts';

export type Model = {
  code: string;
  family: string;
  subtype: string;
  ruleSheet: string;
  supportsMultipleArms: boolean;
};

// Campo que falta para dar un toldo por completo (src/domain/awningCompleteness.js).
export type MissingField = { field: string; label: string };

export type Catalog = {
  source: { workbook: string; lastReviewed: string };
  models: Model[];
  fabricStats: { total: number; widths: number[]; materials: string[] };
  referenceStats: { total: number; groups: string[] };
  features: { heraEnabled: boolean; puertasEnabled?: boolean; piscinasEnabled?: boolean };
};

export type SolapaItem = {
  nombre: string;
  largo: number | null;
  ancho: number | null;
  oblicua: boolean;
  ancho2: number | null;
  anchoIzq?: number | null;
  anchoDer?: number | null;
  bastilla?: boolean;
  velcroTipo: 'BRAVO' | 'SUAVE';
  velcroLado: 'POR DERECHO' | 'POR REVÉS';
  velcroColor: 'BLANCO' | 'NEGRO';
  velcroAncho: number;
  velcro2Tipo: 'BRAVO' | 'SUAVE';
  velcro2Lado: 'POR DERECHO' | 'POR REVÉS';
  velcro2Color: 'BLANCO' | 'NEGRO';
  velcro2Ancho: number;
  velcroDerDistinto?: boolean;
};

export type EmbudoConfiguration = {
  forma: string;
  alto: number | null;
  contornoArriba: number | null;
  contornoAbajo: number | null;
  cierre: number | null;
  remateArriba: string;
  remateAbajo: string;
  bastillaArriba: number | null;
  bastillaAbajo: number | null;
  sujecion: string;
  anchoCinta: number | null;
  largoCinta: number | null;
  largoCintaCorta?: number | null;
};

export type RemateFaldon = {
  tipo: 'ET' | 'ET_BN' | 'ET_FLEJE' | 'BN' | 'BN_OLLAOS' | 'BN_VELCRO' | 'BN_SOLAPA' | 'BN_TIRA' | 'AL_CORTE' | 'UNION_FRONTAL';
  bastilla?: number | null;
  prolongacion?: number | null;
  flejeDesde?: number | null;
  flejeHasta?: number | null;
  desplazamientoFleje?: number | null;
  velcro?: 'BRAVO' | 'SUAVE';
  velcroCara?: 'DERECHO' | 'REVÉS';
  anchoVelcro?: 3 | 5;
  pasoOllaos?: number | null;
  tiraConOreja?: boolean;
  largoTira?: number | null;
  extremoOllaos?: number | null;
};

export type OrigenDiagonal = 'PARED' | 'RECORTE' | 'ESCALON' | 'DELANTE';

export type FaldonConfiguration = {
  tipo: 'LATERAL' | 'FRONTAL';
  mano?: 'MFI' | 'MFD' | null;
  encuentroTubo?: 'ESTANDAR' | 'PEDIDO' | 'MANUAL' | null;
  anchoEncuentro?: number | null;
  bajadaEncuentro?: number | null;
  recorteAbajo?: { ancho: number | null; alto: number | null } | null;
  bajoDesdeSuelo?: number | null;
  separacion?: number | null;
  medidaCentroACentro?: number | null;
  alturaDesdeSueloAtras?: number | null;
  alturaDesdeSueloDelante?: number | null;
  desnivelBajo?: number | null;
  medidaDesdePared?: number | null;
  anchoFaldon?: number | null;
  saliente?: number | null;
  alturaAtras?: number | null;
  alturaDelante?: number | null;
  diagonal?: number | null;
  origenDiagonal?: OrigenDiagonal;
  diagonal2?: number | null;
  origenDiagonal2?: OrigenDiagonal;
  frente?: number | null;
  alturaIzq?: number | null;
  alturaDer?: number | null;
  cara?: 'DERECHO' | 'REVÉS';
  ventana?: { alto: number | null; izquierda: number | null; derecha: number | null; abajo: number | null; rolloCristal?: 137 | 140 } | null;
  puerta?: { ancho: number | null; desdeIzquierda: number | null; alto: number | null } | null;
  remates?: Record<string, RemateFaldon>;
};

export type Awning = {
  letra?: string;
  id: string;
  workType: 'FULL_AWNING' | 'FABRIC_ONLY';
  of: string;
  model: string;
  units: number | null;
  width: number | null;
  projection: number | null;
  dropArmMode: 'STANDARD' | 'VERTICAL_170';
  dropArmVerticalAllowanceCm: number | null;
  height: number | null;
  heraJoin: '' | 'NINGUNO' | 'VERTICAL' | 'HORIZONTAL';
  heraTopFinish: string;
  heraBottomFinish: string;
  heraChainColor: '' | 'BLANCO' | 'NEGRO';
  heraInteriorFace: '' | 'DERECHO' | 'REVÉS';
  hasValance: boolean | null;
  valanceHeight: number | null;
  valanceCurve: string;
  valanceFabric: string;
  // Bambalina suelta: bastilla de cada borde en cm, 0 al corte; sin el borde, la de siempre (Iván, 20/11/2026).
  bambaBastillas?: { izq?: number; der?: number; abajo?: number; arriba?: number };
  fabricImage?: string | null;
  fabricDiagramOverride: '' | 'TOLDO-VELCRO' | 'CAMBIO ENROLLABLE' | 'SUPLEMENTO';
  /** Trabajo de tela ENROLLABLE: nuevo o cambio de tela, y qué lleva delante. Vacío = sin elegir. */
  rollerJob?: '' | 'NUEVO' | 'CAMBIO TELA';
  rollerFront?: '' | 'PLETINA' | 'VARILLA';
  // Dibujo del taller elegido a mano en la tarjeta; vacío = automático.
  workshopDrawingId?: string;
  supplementFastening: string;
  supplementFasteningOther: string;
  supplementFasteningPitchCm: number | null;
  supplementWaveOverlapCm: number | null;
  supplementJoinHemCm: number | null;
  supplementSideHemCm: number | null;
  supplementBottomHemCm: number | null;
  supplementBottomFinish: string;
  supplementBottomFinishOther: string;
  remate: string;
  remateColor: string;
  structureColor: string;
  rotFabric: string;
  rotValance: string;
  armCount: number | null;
  armConfiguration?: 'STANDARD' | 'CROSSED';
  crossedAdditionalTerminals?: boolean | null;
  device: string;
  placement: string;
  wallType: string;
  tubeLoad: string;
  destination: string;
  supportSystem: string;
  motorPower: string;
  /** Ágata Box: RADIO (Sunea IO, por defecto) o INTERRUPTOR (Orea WT, sin mando). */
  motorControl?: string;
  submodel: string;
  sensor: string;
  machineSide: string;
  crankHeight: number | null;
  anticaCrankColor?: 'AUTOMÁTICO' | 'BLANCA' | 'NEGRA';
  curtainHasWindow: boolean | null;
  curtainFinish: '' | 'NORMAL' | 'VELCRO' | 'TUBO';
  curtainEtTube?: 'Ø30' | 'Ø40' | 'Ø45' | 'Ø50' | '40×20' | 'Otro';
  curtainEtName?: string;
  curtainEtIncreaseCm?: number | null;
  curtainEtMarkCm?: number | null;
  curtainBottomFinish?: '' | 'TUBO DE CARGA' | 'ET';
  curtainWindowReference?: '' | 'SUELO' | 'TUBO DE CARGA';
  curtainFabricAdjustment?: '' | 'NINGUNO' | 'TUBO DE CARGA' | 'ET' | 'PERSONALIZADO';
  curtainFabricAdjustmentCm?: number | null;
  curtainSupport: '' | 'UNIVERSAL 3 AGUJEROS' | 'MAXISCREEM' | 'SOPORTE ELIT VERTICAL';
  electraSupport: '' | ElectraSupport;
  /** Electra con guías: cómo se cierra abajo. Sin indicar = kit retenedor de Llaza (Iván, 26/10/2026, NC 10188). */
  /** Electra con guías para capota: «PASADOR» (cierra con pasador); vacío, con el kit retenedor. */
  electraGuideLock?: '' | 'KIT RETENEDOR' | 'PASADOR';
  curtainWindowExit: number | null;
  curtainWindowCorner: number | null;
  curtainWindowFloorHeight: number | null;
  curtainWindowHeight: number | null;
  curtainWindowToTop: boolean;
  curtainFabricDeductionCm: number | null;
  /** Opción antigua de Cortina; el ajuste actual se guarda en curtainFabricAdjustment. */
  curtainSkipBottomDeduction: boolean;
  /** Cambio de cortina: cómo va arriba. Remachado lleva bastilla. */
  curtainTopFinish: '' | 'VARILLA' | 'REMACHADO';
  curtainVelcroType?: '' | 'SUAVE' | 'BRAVO';
  curtainVelcroSide?: '' | 'POR DERECHO' | 'POR REVÉS';
  curtainVelcroColor?: '' | 'BLANCO' | 'NEGRO';
  curtainVelcroWidth?: number | null;
  curtainVelcroHeight?: number | null;
  bastilla?: boolean;
  sideFinish?: 'BASTILLA' | 'AL CORTE';
  solapas?: SolapaItem[];
  embudo?: EmbudoConfiguration;
  faldon?: FaldonConfiguration;
  curtainFabricWidthDiscountCm: number | null;
  curtainRollTubeDiscountCm: number | null;
  curtainLoadProfileDiscountCm: number | null;
  boxMinimumLineCm: number | null;
  boxProfileDiscountCm: number | null;
  boxRollDiscountCm: number | null;
  boxFabricWidthDiscountCm: number | null;
  boxProtectorDiscountCm: number | null;
  xacMinimumLineCm: number | null;
  xacFabricWidthDiscountCm: number | null;
  xacRollDiscountCm: number | null;
  xacLoadBarDiscountCm: number | null;
  pointFabricWidthDiscountCm: number | null;
  pointRollDiscountCm: number | null;
  pointLoadBarDiscountCm: number | null;
  pointFabricDropMultiplier: number | null;
  pointFabricDropAllowanceCm: number | null;
  monoblockMinimumLineCm: number | null;
  monoblockMaximumLineCm: number | null;
  monoblockSupportCount: number | null;
  monoblockFabricWidthDiscountCm: number | null;
  monoblockRollDiscountCm: number | null;
  monoblockLoadBarDiscountCm: number | null;
  monoblockSquareBarDiscountCm: number | null;
  monoblockFabricDropAllowanceCm: number | null;
  maxisFabricWidthDiscountCm: number | null;
  maxisRollDiscountCm: number | null;
  maxisLoadBarDiscountCm: number | null;
  maxisBoxProfileDiscountCm: number | null;
  maxisFabricDropAllowanceCm: number | null;
  electraFabricWidthDiscountCm: number | null;
  electraRollDiscountCm: number | null;
  electraLoadBarDiscountCm: number | null;
  electraBoxProfileDiscountCm: number | null;
  electraGuideDiscountCm: number | null;
  electraFabricDropAllowanceCm: number | null;
  irisGuideType: '' | 'ESTÁNDAR' | 'PEQUEÑA' | 'COMPENSADORA';
  irisGuideFixing: '' | 'FRONTAL' | 'ENTRE PAREDES';
  irisBoxShape: '' | 'REDONDO' | 'CUADRADO';
  irisWindBlock: boolean;
  irisGlassCurtain: boolean;
  /** Cambio Iris: se reserva cremallera XL nueva (Iván, 17/12/2026). */
  cambioIrisNewZip: boolean;
  /** Cambio Iris todo de cristal: color de la cremallera, que no sale de la lona (Q-CI01). */
  cambioIrisZipColor: '' | 'BLANCA' | 'GRIS';
  irisAssumeSquare: boolean;
  irisFrontTop: number | null;
  irisFrontBottom: number | null;
  irisExitLeft: number | null;
  irisExitRight: number | null;
  irisDiagonal1: number | null;
  irisDiagonal2: number | null;
  irisFabricDropAllowanceCm: number | null;
  ambarFabricWidthDiscountCm: number | null;
  ambarRollDiscountCm: number | null;
  ambarProfileDiscountCm: number | null;
  ambarFabricDropMultiplier: number | null;
  ambarFabricDropAllowanceCm: number | null;
  agataMinimumLineCm: number | null;
  agataSupportCount: number | null;
  agataFabricWidthDiscountCm: number | null;
  agataRollDiscountCm: number | null;
  agataFabricDropAllowanceCm: number | null;
  fabricJobWidthAdjustmentCm: number | null;
  fabricJobDropAllowanceCm: number | null;
  fabricJobValanceExtraCm: number | null;
  anticaVariant: '' | 'SOPORTE FIJO 3 AGUJEROS' | 'TUBO 30X10' | 'TUBO 30X10 CON BAMBA' | 'TUBO 50X30 CONTRAPESO' | 'TUBO 50X30 SIN BAMBA' | 'ENTRADA TUBO Ø33 MM' | 'ENTRADA TUBO Ø42 MM';
  anticaMeasurementMode: '' | 'BASE' | 'FINISHED';
  /** Configurador nuevo de la Antica (16/12/2026). Los pedidos antiguos usan anticaVariant. */
  anticaSupport?: '' | '3 AGUJEROS' | 'OTRO';
  anticaLoadTube?: '' | '50X30' | '30X10' | 'REDONDO';
  anticaTubeDiameterMm?: number | null;
  /** Bajar más de 90° (+15 cm a la caída). Sí por defecto. */
  anticaLowerMore?: boolean;
  anticaCounterweight?: '' | 'SI' | 'NO';
  /** Galicia, Monoblock 350 y Ágata con brazos impares: lado del brazo y el soporte sueltos; vacío = lo decide el taller. */
  looseSide: '' | 'IZQUIERDO' | 'DERECHO';
  /** Diana vertical con cable: kit de montaje del cable, se indica en el pedido (Q-D01). */
  /** Cambio Antica: centímetros que el técnico suma a la caída medida de la tela. */
  cambioAnticaExtraCm: number | null;
  /** Toldos completos: centímetros que el técnico suma (o quita, en negativo) a la caída de tela. */
  fabricDropAdjustmentCm: number;
  cambioTelaExtraCm: number | null;
  anticaSupportHeight: number | null;
  reglasModificadas: boolean;
  fabric: string;
  structureEdit?: StructureEdit | null;
  structureArmCount?: number | null;
  structureNotes: string;
  structureNotesEdited?: boolean;
  fabricNotes: string;
};

export type Device = 'MOTOR' | 'MAQ. INTERIOR' | 'MAQ. EXTERIOR';
type DiscountMatrix = Record<string, Record<Device, number>>;

type SharedModelParameters = {
  standardMaxWidth: number;
  privateTube: string;
  businessTube: string;
  fabricDropAllowanceCm: number;
  seamAllowanceCm: number;
  seamBaseCm: number;
  stockLengths: number[];
  widthDiscounts: DiscountMatrix;
  rollTubeDiscounts: DiscountMatrix;
  fabricWidthDiscounts: DiscountMatrix;
};

export type ArzuaProParameters = SharedModelParameters & {
  motor70WidthFrom: number;
  minimumLineByArm: { arm: number; values: Record<Device, number> }[];
};

export type GaliciaParameters = SharedModelParameters & {
  armSwitchWidth: number;
  minimumLineByProjection: {
    projection: number;
    values: Record<2 | 3, Record<Device, number>>;
  }[];
};

export type BoxDevice = 'MAQUINA' | 'MOTOR';

export type BoxParameters = {
  standardMaxWidth: number;
  fabricDropAllowanceCm: number;
  seamAllowanceCm: number;
  seamBaseCm: number;
  stockLengths: number[];
  profileDiscountCm: Record<BoxDevice, number>;
  rollDiscountCm: Record<BoxDevice, number>;
  fabricWidthDiscountCm: Record<BoxDevice, number>;
  protectorDiscountCm: Record<BoxDevice, number>;
  minimumLineByProjection: {
    projection: number;
    values: Record<BoxDevice, number>;
  }[];
  motorPowerByProjection: { projection: number; power: number }[];
};

export type CortinaDevice = 'MAQ. INTERIOR' | 'MAQ. EXTERIOR' | 'MOTOR';

export type CortinaParameters = {
  standardMaxWidth: number;
  standardMaxDrop: number;
  fabricDropAllowanceCm: number;
  /** Cortina: descuento inferior de la tela por defecto (18). Selena, 0. */
  bottomDeductionCm: number;
  seamAllowanceCm: number;
  seamBaseCm: number;
  stockLengths: number[];
  fabricWidthDiscounts: Record<CortinaDevice, number>;
  rollTubeDiscounts: Record<CortinaDevice, number>;
  loadProfileDiscounts: Record<CortinaDevice, number>;
};

export type CambioCortinaParameters = {
  fabricDropAllowanceCm: number;
  bottomDeductionCm: number;
  seamAllowanceCm: number;
  seamBaseCm: number;
};

export type XacobeoParameters = {
  standardMaxWidth: number;
  fabricDropAllowanceCm: number;
  seamAllowanceCm: number;
  seamBaseCm: number;
  stockLengths: number[];
  fabricWidthDiscounts: Record<Device, number>;
  rollTubeDiscounts: Record<Device, number>;
  loadBarDiscounts: Record<Device, number>;
  minimumLineByProjection: {
    projection: number;
    values: Record<Device, number>;
  }[];
};

export type PuntoRectoParameters = {
  standardMaxWidth: number;
  armSwitchWidth: number;
  fabricDropMultiplier: number;
  fabricDropAllowanceCm: number;
  verticalFabricDropAllowanceCm: number;
  seamAllowanceCm: number;
  seamBaseCm: number;
  stockLengths: number[];
  fabricWidthDiscounts: Record<BoxDevice, number>;
  rollTubeDiscounts: Record<BoxDevice, number>;
  loadBarDiscounts: Record<BoxDevice, number>;
  motorPowerByArm: Record<2 | 3 | 4, string>;
};

export type Monoblock350Device = 'MAQUINA' | 'MOTOR';
export type Monoblock350Parameters = {
  fabricDropAllowanceCm: number;
  valanceExtraCm: number;
  seamAllowanceCm: number;
  seamBaseCm: number;
  stockLengths: number[];
  squareBarStockLength: number;
  supportGapThresholdCm: number;
  supportEdgeOffsetCm: number;
  curronStartWidthCm: number;
  curronSecondWidthCm: number;
  discounts: Record<Monoblock350Device, {
    fabric: number;
    roll: number;
    loadBar: number;
    squareBar: number;
  }>;
  dimensionalRules: {
    projection: number;
    values: Record<2 | 3 | 4, {
      minimum: number;
      maximum: number;
      motorTorqueNm: number;
      motorPower: string;
    }>;
  }[];
};

export type MaxiscreemVariantGroup = 'COFRE' | 'SIN_COFRE';
export type MaxiscreemParameters = {
  standardMaxWidth: number;
  standardMaxDrop: number;
  fabricDropAllowanceCm: number;
  valanceExtraCm: number;
  seamAllowanceCm: number;
  seamBaseCm: number;
  rollStockLengths: number[];
  profileStockLengths: number[];
  guideDiscountCm: number;
  discounts: Record<MaxiscreemVariantGroup, Record<BoxDevice, {
    fabric: number;
    roll: number;
    loadBar: number;
    boxProfile: number;
  }>>;
};

export type ElectraMatrixSupport = 'SOPORTE ELIT VERTICAL' | 'SOPORTES ALMAGRO' | 'UNIVERSAL 3 AGUJEROS' | 'SOPORTE MAXISCREEN';
export type ElectraSupport = ElectraMatrixSupport | 'SOPORTE MAXISCREEM BOX';
export type ElectraParameters = {
  standardMaxWidth: number;
  standardMaxDrop: number;
  fabricDropAllowanceCm: Record<CortinaDevice, number>;
  seamAllowanceCm: number;
  seamBaseCm: number;
  rollStockLengths: number[];
  profileStockLengths: number[];
  guideStockLengths: number[];
  supportDiscounts: Record<ElectraMatrixSupport, Record<CortinaDevice, {
    fabric: number;
    roll: number;
    loadBar: number;
    guide: number;
  }>>;
  cofreDiscounts: Record<CortinaDevice, {
    fabric: number;
    roll: number;
    loadBar: number;
    boxProfile: number;
  }>;
};

export type AmbarPlacementGroup = 'FRONTAL_TECHO' | 'ENTRE_PAREDES';

export type AmbarBoxParameters = {
  standardMaxWidth: number;
  fabricDropMultiplier: number;
  fabricDropAllowanceCm: number;
  verticalFabricDropAllowanceCm: number;
  seamAllowanceCm: number;
  seamBaseCm: number;
  profileStockLengths: number[];
  rollStockLengths: number[];
  fabricWidthDiscounts: Record<AmbarPlacementGroup, Record<BoxDevice, number>>;
  rollTubeDiscounts: Record<AmbarPlacementGroup, Record<BoxDevice, number>>;
  profileDiscounts: Record<AmbarPlacementGroup, Record<BoxDevice, number>>;
  motorPower: string;
};

export type AgataDevice = 'MAQUINA' | 'MOTOR';
export type AgataRuleVariant = 'OPEN' | 'SEMI' | 'COFRE';
export type AgataPieceDiscounts = {
  squareBar: number;
  loadBar: number;
  diffuser: number;
  lira: number;
  protector: number;
  enclosure: number;
  roll: number;
  fabric: number;
};

export type AgataBoxParameters = {
  standardMaxWidth: number;
  maxWidthByArms: Record<2 | 3 | 4, number>;
  fabricDropAllowanceCm: number;
  seamAllowanceCm: number;
  seamBaseCm: number;
  rollStockLengths: number[];
  profileStockLength: number;
  supportBaseStartWidth: number;
  supportBaseStepWidth: number;
  minimumLineByProjection: {
    projection: number;
    values: Record<AgataDevice, Record<2 | 3 | 4, number>>;
  }[];
  motorPowerByProjection: {
    projection: number;
    values: Record<2 | 3 | 4, number>;
  }[];
  discounts: Record<AgataRuleVariant, Record<AgataDevice, AgataPieceDiscounts>>;
};

export type FabricJobModel = 'CAMBIO TELA' | 'ENROLLABLE' | 'BAMBALINA' | 'CAMBIO ANTICA';
export type FabricJobParameters = {
  dropAllowanceByModel: Record<FabricJobModel, number>;
  anticaSeparateValanceAllowanceCm: number;
  valanceExtraCm: number;
  seamAllowanceCm: number;
  seamBaseCm: number;
};

export type DrawingConditionField = 'device' | 'placement' | 'submodel' | 'machineSide' | 'supportSystem' | 'tubeLoad' | 'hasValance' | 'valanceCurve' | 'curtainHasWindow' | 'curtainFinish' | 'curtainBottomFinish' | 'curtainSupport' | 'electraSupport' | 'irisGuideType' | 'irisGuideFixing' | 'irisWindBlock' | 'anticaVariant' | 'anticaMeasurementMode' | 'anticaSupport' | 'anticaLoadTube' | 'anticaCounterweight' | 'fabricDiagramOverride';
export type DrawingCondition = { field: DrawingConditionField; value: string };
export type DrawingVariant = {
  id: string;
  name: string;
  /** Los dibujos antiguos son automáticos; los nuevos se eligen a mano por defecto. */
  usage: 'manual' | 'auto';
  enabled: boolean;
  image: string | null;
  conditions: DrawingCondition[];
};
export type DrawingParameters = { byModel: Record<string, DrawingVariant[]> };

export type RuleParameters = {
  arzuaPro: ArzuaProParameters;
  galicia: GaliciaParameters;
  perlaBox: BoxParameters;
  coralBox: BoxParameters;
  cuarzoBox: BoxParameters;
  cortina: CortinaParameters;
  selena: CortinaParameters;
  cambioCortina: CambioCortinaParameters;
  xacobeo: XacobeoParameters;
  puntoRecto: PuntoRectoParameters;
  monoblock350: Monoblock350Parameters;
  maxiscreem: MaxiscreemParameters;
  electra: ElectraParameters;
  ambarBox: AmbarBoxParameters;
  agataBox: AgataBoxParameters;
  fabricJobs: FabricJobParameters;
  drawings: DrawingParameters;
};

export type StructureRow = {
  id: string; num: number; name: string; reference: string | null;
  units: number; length: number | null; reservationQuantity: number;
  unitCode: string; kind: 'piece' | 'anchoring';
};
export type StructureEdit = { signature: string; rows: StructureRow[] };
export type StructureEditorState = StructureEdit & {
  baseRows: StructureRow[]; modified: boolean; stale: boolean; referencesToCheck: string[];
};

export type Calculation = {
  orderCode: string;
  ofs: {
    awningId?: string;
    awningIndex?: number;
    of: string;
    description: string;
    materials: { code: string; description?: string; quantity: number; aggregation?: 'sum' | 'max' }[];
    structureEditor?: StructureEditorState;
    despiece?: {
      rows: { num: number; name: string; reference: string | null; units: number; length: number | null }[];
      anchoring: { name: string; reference: string | null; units: number } | null;
    } | null;
    calculation?: {
      model: string;
      valid: boolean;
      missingFields?: MissingField[];
      /** Excepción técnica: por qué hace falta y qué valores del candado difieren del normal. */
      exception?: { reasons: string[]; changes: { field: string; label: string; value: number | string; standard: number | string }[] };
      minimumLine: number;
      // Todos los modelos los devuelven. En IRIS no son copia de lo que
      // escribió el técnico: salen del escuadrado del hueco.
      width?: number | null;
      projection?: number | null;
      fabricWidth: number;
      fabricDrop: number;
      dropArmMode?: Awning['dropArmMode'];
      dropArmAngle?: number | null;
      dropArmVerticalAllowanceCm?: number;
      fabricUsageDrop?: number;
      fabricMl: number;
      totalFabricMl?: number;
      reservedFabricMl?: number;
      reservedFabricPanels?: number;
      reservedValanceFabricMl?: number;
      reservedValanceFabricPanels?: number;
      totalReservedFabricMl?: number;
      fabricPanels?: number;
      fabricCode?: string;
      fabricDescription?: string;
      fabricRollWidth?: number;
      structureLength: number;
      rollTubeLength?: number;
      stockLength: number | null;
      supportSystem?: string;
      motorPower?: string;
      armCount?: number;
      requiredArmCount?: number;
      maximumLine?: number;
      curronCount?: number;
      tubeLoad?: string;
      curtainFabricDeductionCm?: number;
      curtainSupport?: string;
      curtainFabricWidthDiscountCm?: number;
      curtainRollTubeDiscountCm?: number;
      curtainLoadProfileDiscountCm?: number;
      boxMinimumLineCm?: number;
      boxProfileDiscountCm?: number;
      boxRollDiscountCm?: number;
      boxFabricWidthDiscountCm?: number;
      boxProtectorDiscountCm?: number;
      xacMinimumLineCm?: number;
      xacFabricWidthDiscountCm?: number;
      xacRollDiscountCm?: number;
      xacLoadBarDiscountCm?: number;
      ambarFabricWidthDiscountCm?: number;
      ambarRollDiscountCm?: number;
      ambarProfileDiscountCm?: number;
      ambarFabricDropMultiplier?: number;
      ambarFabricDropAllowanceCm?: number;
      agataMinimumLineCm?: number;
      agataSupportCount?: number;
      agataFabricWidthDiscountCm?: number;
      agataRollDiscountCm?: number;
      agataFabricDropAllowanceCm?: number;
      supportCount?: number;
      profileSupportCount?: number;
      submodel?: string;
      squareBarLength?: number;
      loadBarLength?: number;
      diffuserLength?: number;
      liraLength?: number;
      protectorLength?: number;
      enclosureLength?: number;
      mainFabricMl?: number;
      mainFabricPanels?: number;
      valanceFabricCode?: string;
      valanceFabricDescription?: string;
      valanceFabricWidth?: number;
      valanceFabricMl?: number;
      valanceFabricPanels?: number;
      valanceDrop?: number;
      fabricJobWidthAdjustmentCm?: number;
      fabricJobDropAllowanceCm?: number;
      fabricJobValanceExtraCm?: number;
      monoblockMinimumLineCm?: number;
      monoblockMaximumLineCm?: number;
      monoblockSupportCount?: number;
      monoblockFabricWidthDiscountCm?: number;
      monoblockRollDiscountCm?: number;
      monoblockLoadBarDiscountCm?: number;
      monoblockSquareBarDiscountCm?: number;
      monoblockFabricDropAllowanceCm?: number;
      guideType?: string;
      guideLength?: number;
      boxProfileLength?: number;
      rollStockLength?: number;
      profileStockLength?: number;
      maxisFabricWidthDiscountCm?: number;
      maxisRollDiscountCm?: number;
      maxisLoadBarDiscountCm?: number;
      maxisBoxProfileDiscountCm?: number;
      maxisFabricDropAllowanceCm?: number;
      electraSupport?: string;
      electraFabricWidthDiscountCm?: number;
      electraRollDiscountCm?: number;
      electraLoadBarDiscountCm?: number;
      electraBoxProfileDiscountCm?: number;
      electraGuideDiscountCm?: number;
      electraFabricDropAllowanceCm?: number;
      guideStockLength?: number | null;
      height?: number;
      chainLength?: number | null;
      chainRingLength?: number | null;
      chainRingCode?: string;
      heraVariant?: string;
      heraJoin?: Awning['heraJoin'];
      fabricCutWidth?: number;
      fabricCutDrop?: number;
      fabricPanelLength?: number;
      seamCount?: number;
      seamAllowanceCm?: number;
      squaringAllowanceCm?: number;
      acrylicHemAllowanceCm?: number;
      specialTubeRequired?: boolean;
    };
  }[];
  diagnostics: { source?: string; level: 'error' | 'pending' | 'warn' | 'info'; awningId?: string; awningIndex?: number; missingFields?: MissingField[]; message: string }[];
  totals: { awnings: number; materials: number };
};

export type CalculationState = 'idle' | 'validating' | 'ready' | 'error';

export type DraftState = {
  corteLona?: import('./corteLona').EstadoCorte | null;
  orderCode: string;
  customer: string;
  orderDate: string;
  technician: string;
  reviewer: string;
  fabric: string;
  sameFabric: boolean;
  remate: string;
  remateColor: string;
  structureColor: string;
  rotTela: string;
  rotBamba: string;
  notes: string;
  awnings: Awning[];
  fabricProposals?: FabricProposal[];
  confirmedFabricProposals?: number[];
};

export type FabricProposalOption = { selection: string; label: string };

// Telas propuestas del catálogo a partir del texto de RPS, agrupadas por toldos que
// comparten la misma frase. Desde el 30/09/2026 la más probable ya viene puesta
// (`preselected`) y el técnico la comprueba o elige otra.
export type FabricProposal = { awningIds: string[]; phrase: string; options: FabricProposalOption[]; preselected?: string };

export type OrderAutofill = {
  source: string;
  order: DraftState;
  recovered: string[];
  pending: string[];
  warnings: string[];
  fabricProposals?: FabricProposal[];
  // Resumen final: qué se ha rellenado, qué no y por qué, en frases cortas
  // (rediseño 4 §10).
  summary?: string[];
};

export type WorkflowSettings = {
  corteDirectoEnabled?: boolean;
  corteMaquinaDxfDirectory?: string;
  corteMaquinaCmtDirectory?: string;
  corteLonaBotDirectory?: string;
  corteLonaPlanoDirectory?: string;
  corteLonaDxfDirectory?: string;
  /** Borradores del corte (flujo del DWG): la carpeta en el servidor y la misma vista desde los PC. */
  corteBorradoresDirectory?: string;
  corteBorradoresRed?: string;
  schemaVersion: number;
  productionEnabled: boolean;
  reviewDirectory: string;
  planteamientosDirectory: string;
  rpsUploadDirectory: string;
  rpsPlanteamientosDirectory: string;
  /** Hoja de taller de remolques: AR…-10.pdf (la carpeta que procesa RPS). */
  remolquesPlanteamientosDirectory: string;
  /** Hoja de taller de remolques: <año>/AR….pdf, con {YYYY}. */
  remolquesOficinaTecnicaDirectory: string;
  /** Pedidos de remolques guardados (fase 5): carpeta interna del servidor, un JSON por pedido. */
  remolquesRevisionDirectory: string;
  /** Borradores de toldos y remolques: carpeta interna del servidor, un JSON por pedido a medias. */
  draftsDirectory: string;
};

export type WorkflowReadiness = {
  reviewReady: boolean;
  productionReady: boolean;
  missing: string[];
};

export type WorkflowDirectoryCheck = {
  checkedAt: string;
  ok: boolean;
  directories: {
    key: string;
    label: string;
    path: string;
    ok: boolean;
    error: string;
  }[];
};

export type ReviewStatus = 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'PRODUCED' | 'TERMINADO_SIN_GENERAR';

// Estado de las OF en CoordinaOT (respuesta de /api/coordina/ofs).
export type CoordinaStatus = {
  disponible: boolean;
  /** `autor`: quien lleva la OF en CoordinaOT, también si la ha cogido otro técnico (23/10/2026). */
  /** `prioridad`: la del pedido en CoordinaOT (1 poca, 2 normal, 3 prioritario), para el borde de la fila (11/11/2026). */
  ofs?: Record<string, { estado: string; nota?: string; actualizado?: string | null; revisor?: string; autor?: string; prioridad?: 1 | 2 | 3 }>;
  motivo?: string;
};

export type ReviewSummary = {
  terminadoSinGenerar?: { usuario: string; motivo?: string; fecha: string; estadoAnterior: ReviewStatus };
  ofsEntregaActual?: string[];
  entregas?: import('../entregasTipos').EntregaPedido[];
  entregaActual?: number;
  corteNoRegenerado?: boolean;
  corteSimulado?: boolean;
  updatedBy?: string;
  enviosCorte?: import('../corteEnviosTipos').EnvioCorte[];
  corteLona?: import('./corteLona').EstadoCorte | null;
  corteLonaEstado?: 'hecho' | 'falta' | 'viejo';
  planosCorte?: { files: { filename: string; savedPath: string; writtenAt: string }[]; avisos: string[] };
  /** El corte confirmado del DWG revisado (flujo del DWG): con él, «Abrir corte» en la revisión. */
  corteConfirmado?: { por: string; fecha: string; filename: string };
  schemaVersion: number;
  kind: 'toldos-testar-review';
  orderCode: string;
  status: ReviewStatus;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  reviewedAt: string | null;
  reviewedBy: string;
  reviewNote: string;
  production: null | {
    createdAt: string;
    createdBy?: string;
    files: { type: string; of?: string; filename: string; savedPath: string }[];
    excludedNonAcrylicFabrics?: { code: string; description: string; ofs?: string[] }[];
  };
  summary: {
    customer: string;
    orderDate: string;
    technician: string;
    reviewer: string;
    awnings: number;
    ofs: string[];
    models: string[];
    diagnostics: number;
    /** Estado de cada toldo (se calcula al listar). */
    awningList?: { letter: string; model: string; of: string; state: 'ok' | 'warn' | 'error'; notes: string[] }[];
  };
};

/** Una fila de Pedidos: toldos, remolques, puertas, piscinas o bolsas. */
export type PedidoBandeja = FilaPedidos<ReviewSummary> | FilaPedidos<ResumenPedidoRemolques> | FilaPedidos<ResumenPedidoPuertas> | FilaPedidos<ResumenPedidoPiscinas> | FilaPedidos<ResumenPedidoBolsas>;

export type ReviewPackage = ReviewSummary & {
  order: DraftState & { parameters?: RuleParameters; parametersVersion?: number | null };
  ediciones?: { usuario: string; fecha: string; nota: string }[];
  /** Reservas de material hechas desde «Hacer por separado», por OF. */
  reservasAparte?: Record<string, { usuario: string; fecha: string }>;
};

export type ActiveTab = 'order' | 'parameters' | 'reviews' | 'historial' | 'settings' | 'cmt' | 'modelos';

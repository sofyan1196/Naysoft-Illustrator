export type ToolId =
  | 'select'
  | 'direct'
  | 'groupSelect'
  | 'lasso'
  | 'magicWand'
  | 'pen'
  | 'curvature'
  | 'pencil'
  | 'blobBrush'
  | 'scissors'
  | 'knife'
  | 'eraser'
  | 'shapeBuilder'
  | 'blend'
  | 'line'
  | 'rect'
  | 'roundedRect'
  | 'ellipse'
  | 'polygon'
  | 'star'
  | 'spiral'
  | 'text'
  | 'areaType'
  | 'typeOnPath'
  | 'gradient'
  | 'eyedropper'
  | 'artboard'
  | 'width'
  | 'brush'
  | 'livePaint'
  | 'freeTransform'
  | 'liquify'
  | 'gradientMesh'
  | 'symbolSprayer'
  | 'measure'
  | 'hand'
  | 'zoom';

export interface AnchorHandle {
  dx: number;
  dy: number;
}

export interface AnchorPoint {
  x: number;
  y: number;
  handleIn?: AnchorHandle;
  handleOut?: AnchorHandle;
  smooth?: boolean;
}

export interface GradientStop {
  offset: number;
  color: string;
}

export interface GradientFill {
  type: 'linear' | 'radial';
  angle: number;
  stops: GradientStop[];
}

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten';

export interface BlendMeta {
  blendId: string;
  role: 'start' | 'end' | 'step';
  mode: 'steps' | 'distance' | 'smooth';
  steps: number;
  distancePx?: number;
  stepIndex?: number;
  reverse?: boolean;
}

export interface StrokeWidthPoint {
  id: string;
  t: number; // Normalized [0..1] along path length
  widthLeft: number; // px distance to left normal
  widthRight: number; // px distance to right normal
}

export type BrushType = 'basic' | 'calligraphy' | 'art' | 'pattern' | 'scatter';

export interface BrushPreset {
  id: string;
  name: string;
  type: BrushType;
  size: number;
  angle: number; // degrees (-90..90)
  roundness: number; // 0.15..1
  spacing: number; // px or % factor
  sizeJitter: number; // 0..1
  scatterJitter: number; // 0..40 px
  rotationJitter: number; // 0..180 deg
  patternMotif?: 'dots' | 'chevron' | 'diamond' | 'dash';
  custom?: boolean;
}

export interface BrushStrokeMeta extends BrushPreset {
  brushId: string;
  seed: number;
}

export interface LivePaintMeta {
  groupId: string;
  role: 'face' | 'edge';
  faceIndex?: number;
}

export type FreeTransformMode = 'free' | 'distort' | 'perspective' | 'shear';

export type LiquifyMode =
  | 'warp'
  | 'twirl'
  | 'pucker'
  | 'bloat'
  | 'scallop'
  | 'crystallize'
  | 'wrinkle';

export type WarpPresetId =
  | 'arc'
  | 'arch'
  | 'bulge'
  | 'flag'
  | 'wave'
  | 'fish'
  | 'rise'
  | 'inflate';

export interface EnvelopeDistortConfig {
  mode: 'warp' | 'mesh';
  preset?: WarpPresetId;
  bend: number; // -100..100
  hDistort: number; // -100..100
  vDistort: number; // -100..100
  rows: number;
  cols: number;
  controlPoints: Array<{ x: number; y: number }>;
  sourceBounds?: BoundingBox;
  sourceObject?: VectorObject;
}

export interface GradientMeshNode {
  id: string;
  row: number;
  col: number;
  x: number;
  y: number;
  color: string;
  opacity: number;
  handleLeft?: AnchorHandle;
  handleRight?: AnchorHandle;
  handleUp?: AnchorHandle;
  handleDown?: AnchorHandle;
}

export interface GradientMeshData {
  rows: number;
  cols: number;
  nodes: GradientMeshNode[];
}

export interface DropShadowEffect {
  enabled: boolean;
  dx: number;
  dy: number;
  blur: number;
  color: string;
  opacity: number;
}

export interface EffectsConfig {
  dropShadow?: DropShadowEffect;
  blur?: number;
}

export type ColorModel = 'rgb' | 'cmyk' | 'hsb' | 'grayscale' | 'spot';

export type RenderingIntent =
  | 'perceptual'
  | 'relative-colorimetric'
  | 'saturation'
  | 'absolute-colorimetric';

export type DocumentUnit = 'px' | 'mm' | 'cm' | 'in' | 'pt' | 'pica';

export interface IccLutTable {
  inChannels: number;
  outChannels: number;
  gridPoints: number;
  clut: number[];
  inputTables?: number[][];
  outputTables?: number[][];
}

export interface IccLutData {
  a2b0?: IccLutTable;
  b2a0?: IccLutTable;
}

export interface IccProfileInfo {
  id: string;
  name: string;
  colorSpace: 'CMYK' | 'RGB';
  pcs: 'Lab' | 'XYZ';
  whitePoint: 'D50' | 'D65';
  maxInkCoverage: number; // % (e.g., 300 for FOGRA39, 280 for SWOPv2, 240 for Uncoated)
  dotGain: number; // % midtone dot gain
  gamutScale: number; // 0..1 chroma compression
  custom?: boolean;
  description?: string;
  lutData?: IccLutData;
}

export interface ColorSwatch {
  id: string;
  name: string;
  hex: string;
  cmyk: [number, number, number, number]; // 0..100 each
  type: 'process' | 'global' | 'spot';
  spotGroup?: string;
}

export interface PrintSeparationsConfig {
  enabled: boolean;
  c: boolean;
  m: boolean;
  y: boolean;
  k: boolean;
  spots: Record<string, boolean>;
}

export interface PrintSettings {
  unit: DocumentUnit;
  bleedPx: number; // e.g., ~8.504 px = 3 mm at 72 dpi
  safeMarginPx: number; // e.g., ~14.17 px = 5 mm at 72 dpi
  showBleed: boolean;
  showSafeArea: boolean;
  showCropMarks: boolean;
  showRegistrationMarks: boolean;
  showColorBars: boolean;
  overprintPreview: boolean;
  softProofing: boolean;
  iccProfileId: string;
  renderingIntent: RenderingIntent;
  separations: PrintSeparationsConfig;
}

export interface SymbolDefinition {
  id: string;
  name: string;
  category: 'Ikon' | 'Lencana' | 'Percetakan' | 'Kustom';
  viewBoxWidth: number;
  viewBoxHeight: number;
  items: VectorObject[];
}

export interface GraphicStyleItem {
  id: string;
  name: string;
  fill: string | null;
  gradient?: GradientFill | null;
  patternId?: string | null;
  stroke: string | null;
  strokeWidth: number;
  strokeDash?: 'solid' | 'dashed' | 'dotted';
  strokeCap?: 'butt' | 'round' | 'square';
  strokeJoin?: 'miter' | 'round' | 'bevel';
  opacity: number;
  blendMode?: BlendMode;
  effects?: EffectsConfig;
}

export type PatternTileType = 'grid' | 'brick-row' | 'hex';

export interface PatternSwatch {
  id: string;
  name: string;
  tileWidth: number;
  tileHeight: number;
  tileType: PatternTileType;
  spacingX: number;
  spacingY: number;
  background?: string | null;
  items: VectorObject[];
  custom?: boolean;
}

export interface ImageCropRect {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  width: number; // normalized 0.05..1
  height: number; // normalized 0.05..1
}

export interface BaseVectorObject {
  id: string;
  name: string;
  fill: string | null;
  gradient?: GradientFill | null;
  patternId?: string | null;
  stroke: string | null;
  strokeWidth: number;
  strokeDash?: 'solid' | 'dashed' | 'dotted';
  strokeCap?: 'butt' | 'round' | 'square';
  strokeJoin?: 'miter' | 'round' | 'bevel';
  widthProfile?: StrokeWidthPoint[];
  brushMeta?: BrushStrokeMeta | null;
  livePaintMeta?: LivePaintMeta | null;
  envelope?: EnvelopeDistortConfig | null;
  gradientMesh?: GradientMeshData | null;
  blendMode?: BlendMode;
  blendMeta?: BlendMeta | null;
  effects?: EffectsConfig;
  fillSwatchId?: string | null;
  strokeSwatchId?: string | null;
  fillTint?: number; // 0..100
  strokeTint?: number; // 0..100
  overprintFill?: boolean;
  overprintStroke?: boolean;
  opacity: number;
  rotation: number;
  visible: boolean;
  locked: boolean;
  layerId: string;
  groupId?: string | null;
  parentId?: string | null;
  clipGroupId?: string | null;
  isClipMask?: boolean;
  metadata?: Record<string, unknown>;
}

export interface VectorPath extends BaseVectorObject {
  type: 'path';
  points: AnchorPoint[];
  holes?: AnchorPoint[][];
  fillRule?: 'evenodd' | 'nonzero';
  closed: boolean;
}

export interface VectorRect extends BaseVectorObject {
  type: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
}

export interface VectorEllipse extends BaseVectorObject {
  type: 'ellipse';
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface VectorPolygon extends BaseVectorObject {
  type: 'polygon';
  cx: number;
  cy: number;
  radius: number;
  innerRadius?: number;
  sides: number;
  isStar: boolean;
}

export interface FontEntry {
  id: string;
  family: string;
  category: 'Sans' | 'Serif' | 'Display' | 'Mono' | 'Kustom';
  googleUrl?: string;
  custom?: boolean;
}

export interface VectorText extends BaseVectorObject {
  type: 'text';
  x: number;
  y: number;
  text: string;
  fontSize: number;
  fontFamily: string;
  fontWeight: string;
  fontStyle?: 'normal' | 'italic';
  letterSpacing?: number;
  lineHeight?: number;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  textDecoration?: 'none' | 'underline' | 'line-through' | 'underline line-through';
  typeMode?: 'point' | 'area' | 'onPath';
  verticalText?: boolean;
  boxWidth?: number;
  boxHeight?: number;
  paragraphSpacing?: number;
  firstLineIndent?: number;
  kerning?: number;
  scaleX?: number;
  scaleY?: number;
  baselineShift?: number;
  strikethrough?: boolean;
  openTypeCase?: 'normal' | 'uppercase' | 'lowercase' | 'small-caps';
  openTypeTabularNums?: boolean;
  pathPoints?: AnchorPoint[];
  pathClosed?: boolean;
  pathStartOffset?: number;
  pathFlip?: boolean;
  pathAlign?: 'baseline' | 'center' | 'ascender' | 'descender';
  showPathStroke?: boolean;
}

export interface VectorImage extends BaseVectorObject {
  type: 'image';
  x: number;
  y: number;
  width: number;
  height: number;
  href: string;
  embedMode: 'embedded' | 'linked';
  linkStatus: 'ok' | 'missing';
  sourceFilename?: string;
  naturalWidth: number;
  naturalHeight: number;
  cropRect?: ImageCropRect;
}

export interface VectorSymbolInstance extends BaseVectorObject {
  type: 'symbol';
  symbolId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type VectorObject =
  | VectorPath
  | VectorRect
  | VectorEllipse
  | VectorPolygon
  | VectorText
  | VectorImage
  | VectorSymbolInstance;

export interface VectorLayer {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  locked: boolean;
}

export interface Artboard {
  name: string;
  width: number;
  height: number;
  background: string;
}

export interface ArtboardItem extends Artboard {
  id: string;
  x: number;
  y: number;
}

export interface RulerGuide {
  id: string;
  orientation: 'horizontal' | 'vertical';
  pos: number;
}

export const CURRENT_DOCUMENT_SCHEMA_VERSION = 2;

export interface DocumentAssetManifest {
  linkedImages: Array<{ objectId: string; filename: string; status: 'ok' | 'missing' }>;
  fonts: string[];
  swatchesCount: number;
  symbolsCount: number;
  patternsCount: number;
}

export interface VectorDocument {
  id: string;
  schemaVersion?: number;
  title: string;
  artboard: Artboard;
  artboards?: ArtboardItem[];
  activeArtboardId?: string;
  guides?: RulerGuide[];
  showGuides?: boolean;
  guidesLocked?: boolean;
  layers: VectorLayer[];
  objects: VectorObject[];
  swatches?: ColorSwatch[];
  printSettings?: PrintSettings;
  colorProfile?: string;
  customIccProfiles?: IccProfileInfo[];
  symbols?: SymbolDefinition[];
  graphicStyles?: GraphicStyleItem[];
  patterns?: PatternSwatch[];
  assetManifest?: DocumentAssetManifest;
  sourceFormat?: string;
  importWarnings?: string[];
  cloudProjectId?: string;
  collabRoomId?: string;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type AlignMode = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

export type ArrangeMode = 'front' | 'forward' | 'backward' | 'back';

export type PathfinderOp = 'unite' | 'minus' | 'intersect' | 'exclude' | 'divide' | 'minusBack';

export interface SmartGuide {
  orientation: 'vertical' | 'horizontal';
  pos: number;
  start: number;
  end: number;
}

export type PrintUnit = 'mm' | 'cm' | 'in' | 'pt' | 'px';
export type BleedMode = 'expand' | 'inset';
export type CropMarksMode = 'disabled' | 'corners' | 'registration';
export type FoldGuideMode = 'none' | 'bifold' | 'trifold' | 'gatefold' | 'spine';
export type PrintColorSpace = 'cmyk' | 'rgb' | 'gray';
export type PrintExportFormat = 'pdf' | 'png' | 'jpg';

export interface PrintEdgeValues {
  top: number;
  bottom: number;
  left: number;
  right: number;
  linked: boolean;
}

export interface PrintDocumentConfig {
  id?: string;
  name: string;
  width: number;
  height: number;
  unit: PrintUnit;
  pages: number;
  margins: PrintEdgeValues;
  bleed: PrintEdgeValues;
  bleedMode: BleedMode;
  cropMarks: CropMarksMode;
  foldGuides?: FoldGuideMode;
  spineMm?: number;
  ppi: number; // 72, 150, 300, 600
}

export interface PrintStoredPreset extends PrintDocumentConfig {
  id: string;
  createdAt: number;
}

export interface PrintPreflightIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  category: 'dpi' | 'bleed' | 'margin' | 'color' | 'stroke';
  title: string;
  detail: string;
  nodeId: string;
  nodeName: string;
}

export interface PrintFrameSummary {
  id: string;
  name: string;
  widthPx: number;
  heightPx: number;
  widthMm: number;
  heightMm: number;
  ppi: number;
  hasPrintConfig: boolean;
  hasGuides: boolean;
  guidesVisible: boolean;
  bleedMm: PrintEdgeValues;
  marginsMm: PrintEdgeValues;
  bleedMode: BleedMode;
  cropMarks: CropMarksMode;
}

export interface PrintReviewReport {
  frames: PrintFrameSummary[];
  issues: PrintPreflightIssue[];
  scannedNodeCount: number;
  imageCount: number;
  lowResImageCount: number;
}

export interface PrintExportPagePayload {
  id: string;
  name: string;
  pngBytes: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
  trimWidthPt: number;
  trimHeightPt: number;
  bleedTopPt: number;
  bleedBottomPt: number;
  bleedLeftPt: number;
  bleedRightPt: number;
  bleedMode: BleedMode;
  cropMarks: CropMarksMode;
  effectiveDpi: number;
  wasCapped: boolean;
}

const PRINT_CONFIG_KEY = 'print_studio_config';
const PRINT_ROLE_KEY = 'print_studio_role';
const PRINT_GRIDS_KEY = 'print_studio_layout_grids';
const PRINT_GRID_STYLE_ID_KEY = 'print_studio_grid_style_id';
const CUSTOM_PRESETS_STORAGE_KEY = 'print_studio_custom_presets_v1';
const RECENT_CONFIGS_STORAGE_KEY = 'print_studio_recent_configs_v1';
const GUIDES_GROUP_NAME = '[Print Guides]';
const MM_PER_INCH = 25.4;
const PT_PER_INCH = 72;

const BLEED_GRID_COLOR: RGBA = { r: 0.94, g: 0.25, b: 0.45, a: 0.22 };
const MARGIN_GRID_COLOR: RGBA = { r: 0.02, g: 0.71, b: 0.83, a: 0.16 };
const FOLD_LINE_GRID_COLOR: RGBA = { r: 0.96, g: 0.62, b: 0.04, a: 0.65 };
const SPINE_GRID_COLOR: RGBA = { r: 0.96, g: 0.62, b: 0.04, a: 0.24 };

export function unitToMm(value: number, unit: PrintUnit, ppi = 300): number {
  const safeVal = Number.isFinite(value) ? value : 0;
  switch (unit) {
    case 'mm':
      return safeVal;
    case 'cm':
      return safeVal * 10;
    case 'in':
      return safeVal * MM_PER_INCH;
    case 'pt':
      return (safeVal / PT_PER_INCH) * MM_PER_INCH;
    case 'px':
      return (safeVal / Math.max(1, ppi)) * MM_PER_INCH;
    default:
      return safeVal;
  }
}

export function mmToPt(mm: number): number {
  return (mm / MM_PER_INCH) * PT_PER_INCH;
}

export function mmToPx(mm: number, ppi: number): number {
  return (mm / MM_PER_INCH) * Math.max(1, ppi);
}

export function pxToMm(px: number, ppi: number): number {
  return (px / Math.max(1, ppi)) * MM_PER_INCH;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clampPositive(n: number, fallback: number): number {
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function clampNonNegative(n: number): number {
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function normalizeEdges(edges?: Partial<PrintEdgeValues>): PrintEdgeValues {
  return {
    top: clampNonNegative(Number(edges && edges.top !== undefined ? edges.top : 0)),
    bottom: clampNonNegative(Number(edges && edges.bottom !== undefined ? edges.bottom : 0)),
    left: clampNonNegative(Number(edges && edges.left !== undefined ? edges.left : 0)),
    right: clampNonNegative(Number(edges && edges.right !== undefined ? edges.right : 0)),
    linked: edges && edges.linked !== undefined ? Boolean(edges.linked) : true,
  };
}

function normalizeConfig(raw: Partial<PrintDocumentConfig>): PrintDocumentConfig {
  const unit: PrintUnit =
    raw.unit === 'cm' || raw.unit === 'in' || raw.unit === 'pt' || raw.unit === 'px'
      ? raw.unit
      : 'mm';
  const ppi = clampPositive(Number(raw.ppi || 300), 300);
  const pages = Math.max(1, Math.min(50, Math.round(Number(raw.pages || 1))));
  const bleedMode: BleedMode = raw.bleedMode === 'inset' ? 'inset' : 'expand';
  const cropMarks: CropMarksMode =
    raw.cropMarks === 'corners' || raw.cropMarks === 'registration'
      ? raw.cropMarks
      : 'disabled';
  const foldGuides: FoldGuideMode =
    raw.foldGuides === 'bifold' ||
    raw.foldGuides === 'trifold' ||
    raw.foldGuides === 'gatefold' ||
    raw.foldGuides === 'spine'
      ? raw.foldGuides
      : 'none';
  const spineMm = clampNonNegative(Number(raw.spineMm || 0));

  return {
    id: raw.id,
    name: (raw.name || 'Print Document').trim() || 'Print Document',
    width: clampPositive(Number(raw.width || 100), 100),
    height: clampPositive(Number(raw.height || 150), 150),
    unit,
    pages,
    margins: normalizeEdges(raw.margins),
    bleed: normalizeEdges(raw.bleed),
    bleedMode,
    cropMarks,
    foldGuides,
    spineMm,
    ppi,
  };
}

function parseSavedConfig(node: BaseNode): PrintDocumentConfig | null {
  try {
    const raw = node.getPluginData(PRINT_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeConfig(parsed);
  } catch {
    return null;
  }
}

function isPrintGuideNode(node: SceneNode): boolean {
  if (node.getPluginData(PRINT_ROLE_KEY) === 'guide') return true;
  return node.name === GUIDES_GROUP_NAME;
}

function getLayoutGridSignature(grid: LayoutGrid): string {
  if (grid.pattern === 'GRID') {
    return `GRID|${Math.round(grid.sectionSize * 10)}`;
  }
  const r = grid.color ? Math.round(grid.color.r * 100) : 0;
  const g = grid.color ? Math.round(grid.color.g * 100) : 0;
  const b = grid.color ? Math.round(grid.color.b * 100) : 0;
  const a = grid.color ? Math.round(grid.color.a * 100) : 0;
  const sec = grid.sectionSize !== undefined ? Math.round(grid.sectionSize * 10) : -1;
  const off = grid.offset !== undefined ? Math.round(grid.offset * 10) : -1;
  const gut = Math.round(grid.gutterSize * 10);
  return `${grid.pattern}|${grid.alignment}|${grid.count}|${sec}|${off}|${gut}|${r},${g},${b},${a}`;
}

function getSavedPrintGridSignatures(frame: FrameNode): string[] {
  try {
    const raw = frame.getPluginData(PRINT_GRIDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

function partitionFrameLayoutGrids(frame: FrameNode): {
  printGrids: LayoutGrid[];
  userGrids: LayoutGrid[];
} {
  const savedSigs = getSavedPrintGridSignatures(frame);
  if (savedSigs.length === 0) {
    return { printGrids: [], userGrids: frame.layoutGrids.slice() };
  }

  const remaining = new Map<string, number>();
  for (let i = 0; i < savedSigs.length; i += 1) {
    remaining.set(savedSigs[i], (remaining.get(savedSigs[i]) || 0) + 1);
  }

  const printGrids: LayoutGrid[] = [];
  const userGrids: LayoutGrid[] = [];
  const existing = frame.layoutGrids;
  for (let i = 0; i < existing.length; i += 1) {
    const grid = existing[i];
    const sig = getLayoutGridSignature(grid);
    const count = remaining.get(sig) || 0;
    if (count > 0) {
      remaining.set(sig, count - 1);
      printGrids.push(grid);
    } else {
      userGrids.push(grid);
    }
  }

  return { printGrids, userGrids };
}

function createBandLayoutGrid(
  pattern: 'COLUMNS' | 'ROWS',
  alignment: 'MIN' | 'MAX',
  sectionSize: number,
  offset: number,
  color: RGBA,
  count = 1,
  gutterSize = 1
): RowsColsLayoutGrid {
  // Figma switches COLUMNS/ROWS layout grids to outline-only lines when gutterSize === 0.
  // Rounding to integer pixels avoids float32 drift and subpixel gaps between adjacent bands.
  return {
    pattern,
    alignment,
    count,
    sectionSize: Math.max(1, Math.round(sectionSize)),
    offset: Math.max(0, Math.round(offset)),
    gutterSize: Math.max(1, Math.round(gutterSize)),
    color,
    visible: true,
  };
}

function createHairline(
  name: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  weight: number
): VectorNode {
  const vec = figma.createVector();
  vec.name = name;
  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  const dx1 = x1 - minX;
  const dy1 = y1 - minY;
  const dx2 = x2 - minX;
  const dy2 = y2 - minY;
  vec.x = minX;
  vec.y = minY;
  vec.vectorPaths = [
    {
      windingRule: 'NONE',
      data: `M ${dx1.toFixed(2)} ${dy1.toFixed(2)} L ${dx2.toFixed(2)} ${dy2.toFixed(2)}`,
    },
  ];
  vec.strokes = [{ type: 'SOLID', color: { r: 0.08, g: 0.08, b: 0.08 }, opacity: 0.95 }];
  vec.strokeWeight = weight;
  vec.fills = [];
  vec.setPluginData(PRINT_ROLE_KEY, 'guide');
  return vec;
}

function createRegistrationTarget(
  name: string,
  cx: number,
  cy: number,
  radius: number,
  weight: number
): SceneNode[] {
  const nodes: SceneNode[] = [];
  const circle = figma.createEllipse();
  circle.name = `${name} Ring`;
  circle.x = cx - radius;
  circle.y = cy - radius;
  circle.resize(radius * 2, radius * 2);
  circle.fills = [];
  circle.strokes = [{ type: 'SOLID', color: { r: 0.08, g: 0.08, b: 0.08 }, opacity: 0.95 }];
  circle.strokeWeight = weight;
  circle.setPluginData(PRINT_ROLE_KEY, 'guide');
  nodes.push(circle);

  const arm = radius * 1.65;
  nodes.push(createHairline(`${name} H`, cx - arm, cy, cx + arm, cy, weight));
  nodes.push(createHairline(`${name} V`, cx, cy - arm, cx, cy + arm, weight));
  return nodes;
}

function resolvePrintGridStyleName(frameName: string): string {
  const cleaned = (frameName || '').replace(/\s*·\s*Page\s+\d+$/i, '').trim();
  return cleaned || 'Print Guide';
}

function buildPrintGridStyleDescription(config: PrintDocumentConfig): string {
  const bleedLabel =
    config.bleed.top === config.bleed.bottom &&
    config.bleed.top === config.bleed.left &&
    config.bleed.top === config.bleed.right
      ? `${round2(config.bleed.top)}${config.unit}`
      : `${round2(config.bleed.top)}/${round2(config.bleed.right)}/${round2(config.bleed.bottom)}/${round2(config.bleed.left)}${config.unit}`;
  const marginLabel =
    config.margins.top === config.margins.bottom &&
    config.margins.top === config.margins.left &&
    config.margins.top === config.margins.right
      ? `${round2(config.margins.top)}${config.unit}`
      : `${round2(config.margins.top)}/${round2(config.margins.right)}/${round2(config.margins.bottom)}/${round2(config.margins.left)}${config.unit}`;
  const parts = [
    `Print Studio · ${round2(config.width)}×${round2(config.height)}${config.unit} @ ${config.ppi} PPI`,
    `Bleed ${bleedLabel}`,
    `Safe ${marginLabel}`,
  ];
  if (config.foldGuides && config.foldGuides !== 'none') {
    parts.push(`Fold: ${config.foldGuides}`);
  }
  return parts.join(' · ');
}

async function upsertPrintGridStyle(
  frame: FrameNode,
  config: PrintDocumentConfig,
  printGrids: LayoutGrid[]
): Promise<GridStyle | null> {
  const prevStyleId = frame.getPluginData(PRINT_GRID_STYLE_ID_KEY);

  if (printGrids.length === 0) {
    if (prevStyleId && frame.gridStyleId === prevStyleId) {
      await frame.setGridStyleIdAsync('');
    }
    frame.setPluginData(PRINT_GRID_STYLE_ID_KEY, '');
    frame.setPluginData(PRINT_GRIDS_KEY, JSON.stringify([]));
    return null;
  }

  const styleName = resolvePrintGridStyleName(frame.name);
  const localStyles = await figma.getLocalGridStylesAsync();

  let style: GridStyle | undefined;
  if (prevStyleId) {
    style = localStyles.find((s) => s.id === prevStyleId);
  }
  if (!style) {
    style = localStyles.find((s) => s.name === styleName);
  }
  if (!style) {
    style = figma.createGridStyle();
  }

  style.name = styleName;
  style.description = buildPrintGridStyleDescription(config);
  style.layoutGrids = printGrids;

  await frame.setGridStyleIdAsync(style.id);
  frame.setPluginData(PRINT_GRID_STYLE_ID_KEY, style.id);
  frame.setPluginData(
    PRINT_GRIDS_KEY,
    JSON.stringify(printGrids.map((grid) => getLayoutGridSignature(grid)))
  );
  return style;
}

async function buildGuidesForFrame(
  frame: FrameNode,
  config: PrintDocumentConfig
): Promise<void> {
  // Remove any previously created Print Guides group / legacy dashed overlays on this frame
  const existing = frame.children.filter((child) => isPrintGuideNode(child));
  for (let i = 0; i < existing.length; i += 1) {
    existing[i].remove();
  }

  // If frame currently has raw unstyled Print Studio grids, clear them cleanly before applying style
  const { userGrids } = partitionFrameLayoutGrids(frame);
  if (!frame.gridStyleId && userGrids.length !== frame.layoutGrids.length) {
    frame.layoutGrids = userGrids;
  }

  const ppi = config.ppi;
  const toGuidePx = (val: number): number => {
    const raw = mmToPx(unitToMm(val, config.unit, ppi), ppi);
    return raw > 0 ? Math.max(1, Math.round(raw)) : 0;
  };
  const bleedTopPx = toGuidePx(config.bleed.top);
  const bleedBottomPx = toGuidePx(config.bleed.bottom);
  const bleedLeftPx = toGuidePx(config.bleed.left);
  const bleedRightPx = toGuidePx(config.bleed.right);

  const marginTopPx = toGuidePx(config.margins.top);
  const marginBottomPx = toGuidePx(config.margins.bottom);
  const marginLeftPx = toGuidePx(config.margins.left);
  const marginRightPx = toGuidePx(config.margins.right);

  const hasBleed =
    bleedTopPx > 0 || bleedBottomPx > 0 || bleedLeftPx > 0 || bleedRightPx > 0;
  const hasMargins =
    marginTopPx > 0 || marginBottomPx > 0 || marginLeftPx > 0 || marginRightPx > 0;

  const trimX = hasBleed ? bleedLeftPx : 0;
  const trimY = hasBleed ? bleedTopPx : 0;
  const trimW = Math.max(1, frame.width - bleedLeftPx - bleedRightPx);
  const trimH = Math.max(1, frame.height - bleedTopPx - bleedBottomPx);

  const printGrids: LayoutGrid[] = [];
  const guideNodes: SceneNode[] = [];

  // Native Figma Layout Grids for Bleed zone (outer edge -> trim boundary)
  if (hasBleed) {
    if (bleedLeftPx > 0) {
      printGrids.push(
        createBandLayoutGrid('COLUMNS', 'MIN', bleedLeftPx, 0, BLEED_GRID_COLOR)
      );
    }
    if (bleedRightPx > 0) {
      printGrids.push(
        createBandLayoutGrid('COLUMNS', 'MAX', bleedRightPx, 0, BLEED_GRID_COLOR)
      );
    }
    if (bleedTopPx > 0) {
      printGrids.push(
        createBandLayoutGrid('ROWS', 'MIN', bleedTopPx, 0, BLEED_GRID_COLOR)
      );
    }
    if (bleedBottomPx > 0) {
      printGrids.push(
        createBandLayoutGrid('ROWS', 'MAX', bleedBottomPx, 0, BLEED_GRID_COLOR)
      );
    }
  }

  // Native Figma Layout Grids for Safe Margins (trim boundary -> inner safe area)
  if (hasMargins) {
    const safeW = trimW - marginLeftPx - marginRightPx;
    const safeH = trimH - marginTopPx - marginBottomPx;
    if (safeW > 4 && safeH > 4) {
      if (marginLeftPx > 0) {
        printGrids.push(
          createBandLayoutGrid(
            'COLUMNS',
            'MIN',
            marginLeftPx,
            bleedLeftPx,
            MARGIN_GRID_COLOR
          )
        );
      }
      if (marginRightPx > 0) {
        printGrids.push(
          createBandLayoutGrid(
            'COLUMNS',
            'MAX',
            marginRightPx,
            bleedRightPx,
            MARGIN_GRID_COLOR
          )
        );
      }
      if (marginTopPx > 0) {
        printGrids.push(
          createBandLayoutGrid(
            'ROWS',
            'MIN',
            marginTopPx,
            bleedTopPx,
            MARGIN_GRID_COLOR
          )
        );
      }
      if (marginBottomPx > 0) {
        printGrids.push(
          createBandLayoutGrid(
            'ROWS',
            'MAX',
            marginBottomPx,
            bleedBottomPx,
            MARGIN_GRID_COLOR
          )
        );
      }
    }
  }

  // Native Figma Layout Grids for Fold / Crease / Spine guides
  const foldMode = config.foldGuides || 'none';
  if (foldMode !== 'none') {
    const creasePx = Math.max(1, Math.round(ppi / 150));
    if (foldMode === 'bifold') {
      printGrids.push(
        createBandLayoutGrid(
          'COLUMNS',
          'MIN',
          creasePx,
          trimX + trimW / 2 - creasePx / 2,
          FOLD_LINE_GRID_COLOR
        )
      );
    } else if (foldMode === 'trifold') {
      printGrids.push(
        createBandLayoutGrid(
          'COLUMNS',
          'MIN',
          creasePx,
          trimX + trimW / 3 - creasePx / 2,
          FOLD_LINE_GRID_COLOR,
          2,
          Math.max(0, trimW / 3 - creasePx)
        )
      );
    } else if (foldMode === 'gatefold') {
      printGrids.push(
        createBandLayoutGrid(
          'COLUMNS',
          'MIN',
          creasePx,
          trimX + trimW * 0.25 - creasePx / 2,
          FOLD_LINE_GRID_COLOR,
          3,
          Math.max(0, trimW * 0.25 - creasePx)
        )
      );
    } else if (foldMode === 'spine') {
      const spinePx = Math.max(4, Math.min(trimW * 0.45, mmToPx(config.spineMm || 10, ppi)));
      printGrids.push(
        createBandLayoutGrid(
          'COLUMNS',
          'MIN',
          spinePx,
          trimX + (trimW - spinePx) / 2,
          SPINE_GRID_COLOR
        )
      );
    }
  }

  await upsertPrintGridStyle(frame, config, printGrids);

  // Optional visual Crop Marks & Registration marks drawn outside the bleed edge
  if (config.cropMarks !== 'disabled') {
    const markLen = Math.max(12, Math.round(mmToPx(5, ppi)));
    const markOffset = Math.max(6, Math.round(mmToPx(2.5, ppi)));
    const markWeight = Math.max(0.75, round2(mmToPx(0.18, ppi)));

    const tx0 = trimX;
    const ty0 = trimY;
    const tx1 = trimX + trimW;
    const ty1 = trimY + trimH;

    const topOut = Math.min(0, ty0) - markOffset;
    const botOut = Math.max(frame.height, ty1) + markOffset;
    const leftOut = Math.min(0, tx0) - markOffset;
    const rightOut = Math.max(frame.width, tx1) + markOffset;

    // Top-left corner marks
    guideNodes.push(createHairline('Crop TL V', tx0, topOut - markLen, tx0, topOut, markWeight));
    guideNodes.push(createHairline('Crop TL H', leftOut - markLen, ty0, leftOut, ty0, markWeight));
    // Top-right corner marks
    guideNodes.push(createHairline('Crop TR V', tx1, topOut - markLen, tx1, topOut, markWeight));
    guideNodes.push(createHairline('Crop TR H', rightOut, ty0, rightOut + markLen, ty0, markWeight));
    // Bottom-left corner marks
    guideNodes.push(createHairline('Crop BL V', tx0, botOut, tx0, botOut + markLen, markWeight));
    guideNodes.push(createHairline('Crop BL H', leftOut - markLen, ty1, leftOut, ty1, markWeight));
    // Bottom-right corner marks
    guideNodes.push(createHairline('Crop BR V', tx1, botOut, tx1, botOut + markLen, markWeight));
    guideNodes.push(createHairline('Crop BR H', rightOut, ty1, rightOut + markLen, ty1, markWeight));

    if (config.cropMarks === 'registration') {
      const regRadius = Math.max(4, Math.round(mmToPx(1.8, ppi)));
      const regMid = markOffset + markLen * 0.5;
      const cx = tx0 + trimW / 2;
      const cy = ty0 + trimH / 2;
      guideNodes.push(
        ...createRegistrationTarget('Reg Top', cx, Math.min(0, ty0) - regMid, regRadius, markWeight),
        ...createRegistrationTarget(
          'Reg Bottom',
          cx,
          Math.max(frame.height, ty1) + regMid,
          regRadius,
          markWeight
        ),
        ...createRegistrationTarget('Reg Left', Math.min(0, tx0) - regMid, cy, regRadius, markWeight),
        ...createRegistrationTarget(
          'Reg Right',
          Math.max(frame.width, tx1) + regMid,
          cy,
          regRadius,
          markWeight
        )
      );
    }

    // Ensure crop marks outside frame bounds remain visible on canvas
    frame.clipsContent = false;
  }

  if (guideNodes.length > 0) {
    for (let i = 0; i < guideNodes.length; i += 1) {
      frame.appendChild(guideNodes[i]);
    }
    const group = figma.group(guideNodes, frame);
    group.name = GUIDES_GROUP_NAME;
    group.locked = true;
    group.expanded = false;
    group.setPluginData(PRINT_ROLE_KEY, 'guide');
    frame.appendChild(group);
  }
}

export async function createPrintArtboards(
  rawConfig: Partial<PrintDocumentConfig>
): Promise<{ createdIds: string[]; count: number; pixelWidth: number; pixelHeight: number }> {
  const config = normalizeConfig(rawConfig);
  const ppi = config.ppi;

  const trimWidthMm = unitToMm(config.width, config.unit, ppi);
  const trimHeightMm = unitToMm(config.height, config.unit, ppi);
  const bleedTopMm = unitToMm(config.bleed.top, config.unit, ppi);
  const bleedBottomMm = unitToMm(config.bleed.bottom, config.unit, ppi);
  const bleedLeftMm = unitToMm(config.bleed.left, config.unit, ppi);
  const bleedRightMm = unitToMm(config.bleed.right, config.unit, ppi);

  const totalWidthMm =
    config.bleedMode === 'expand' ? trimWidthMm + bleedLeftMm + bleedRightMm : trimWidthMm;
  const totalHeightMm =
    config.bleedMode === 'expand' ? trimHeightMm + bleedTopMm + bleedBottomMm : trimHeightMm;

  const pixelWidth = Math.max(10, Math.round(mmToPx(totalWidthMm, ppi)));
  const pixelHeight = Math.max(10, Math.round(mmToPx(totalHeightMm, ppi)));

  const pageGap = Math.max(80, Math.round(pixelWidth * 0.12));
  const totalSpanWidth = config.pages * pixelWidth + (config.pages - 1) * pageGap;
  const center = figma.viewport.center;
  const startX = Math.round(center.x - totalSpanWidth / 2);
  const startY = Math.round(center.y - pixelHeight / 2);

  const createdFrames: FrameNode[] = [];
  for (let i = 0; i < config.pages; i += 1) {
    const frame = figma.createFrame();
    const pageSuffix = config.pages > 1 ? ` · Page ${String(i + 1).padStart(2, '0')}` : '';
    frame.name = `${config.name} (${round2(config.width)}×${round2(config.height)}${config.unit})${pageSuffix}`;
    frame.resize(pixelWidth, pixelHeight);
    frame.x = startX + i * (pixelWidth + pageGap);
    frame.y = startY;
    frame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
    frame.clipsContent = config.cropMarks === 'disabled';
    frame.setPluginData(PRINT_CONFIG_KEY, JSON.stringify(config));

    await buildGuidesForFrame(frame, config);
    figma.currentPage.appendChild(frame);
    createdFrames.push(frame);
  }

  figma.currentPage.selection = createdFrames;
  figma.viewport.scrollAndZoomIntoView(createdFrames);

  await recordPrintRecentConfig(config);

  return {
    createdIds: createdFrames.map((f) => f.id),
    count: createdFrames.length,
    pixelWidth,
    pixelHeight,
  };
}

export async function applyPrintSetupToSelection(
  rawConfig: Partial<PrintDocumentConfig>
): Promise<{ updatedCount: number }> {
  const frames = getTargetFramesFromSelection();
  if (frames.length === 0) {
    throw new Error('Select at least one Frame on canvas to apply print guides.');
  }
  const baseConfig = normalizeConfig(rawConfig);
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    const ppi = baseConfig.ppi;
    const widthMm = round2(pxToMm(frame.width, ppi));
    const heightMm = round2(pxToMm(frame.height, ppi));
    const frameConfig: PrintDocumentConfig = {
      ...baseConfig,
      name: frame.name,
      width:
        baseConfig.bleedMode === 'expand'
          ? Math.max(
              1,
              round2(
                widthMm -
                  unitToMm(baseConfig.bleed.left, baseConfig.unit, ppi) -
                  unitToMm(baseConfig.bleed.right, baseConfig.unit, ppi)
              )
            )
          : widthMm,
      height:
        baseConfig.bleedMode === 'expand'
          ? Math.max(
              1,
              round2(
                heightMm -
                  unitToMm(baseConfig.bleed.top, baseConfig.unit, ppi) -
                  unitToMm(baseConfig.bleed.bottom, baseConfig.unit, ppi)
              )
            )
          : heightMm,
      unit: 'mm',
      margins: {
        top: round2(unitToMm(baseConfig.margins.top, baseConfig.unit, ppi)),
        bottom: round2(unitToMm(baseConfig.margins.bottom, baseConfig.unit, ppi)),
        left: round2(unitToMm(baseConfig.margins.left, baseConfig.unit, ppi)),
        right: round2(unitToMm(baseConfig.margins.right, baseConfig.unit, ppi)),
        linked: baseConfig.margins.linked,
      },
      bleed: {
        top: round2(unitToMm(baseConfig.bleed.top, baseConfig.unit, ppi)),
        bottom: round2(unitToMm(baseConfig.bleed.bottom, baseConfig.unit, ppi)),
        left: round2(unitToMm(baseConfig.bleed.left, baseConfig.unit, ppi)),
        right: round2(unitToMm(baseConfig.bleed.right, baseConfig.unit, ppi)),
        linked: baseConfig.bleed.linked,
      },
    };
    frame.setPluginData(PRINT_CONFIG_KEY, JSON.stringify(frameConfig));
    await buildGuidesForFrame(frame, frameConfig);
  }
  return { updatedCount: frames.length };
}

function getTargetFramesFromSelection(fallbackToPagePrintFrames = false): FrameNode[] {
  const selected = figma.currentPage.selection;
  const frames: FrameNode[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < selected.length; i += 1) {
    let cur: BaseNode | null = selected[i];
    while (cur && cur.parent && cur.parent.type !== 'PAGE' && cur.parent.type !== 'SECTION') {
      cur = cur.parent;
    }
    if (cur && cur.type === 'FRAME' && !seen.has(cur.id)) {
      seen.add(cur.id);
      frames.push(cur);
    }
  }

  if (frames.length === 0 && fallbackToPagePrintFrames) {
    const children = figma.currentPage.children;
    for (let i = 0; i < children.length; i += 1) {
      const child = children[i];
      if (child.type === 'FRAME' && parseSavedConfig(child)) {
        frames.push(child);
      }
    }
    frames.sort((a, b) => (Math.abs(a.y - b.y) > 40 ? a.y - b.y : a.x - b.x));
  }

  return frames;
}

export async function togglePrintGuidesVisibility(forceVisible?: boolean): Promise<{
  affectedFrames: number;
  visible: boolean;
}> {
  const frames = getTargetFramesFromSelection(true);
  let targetVisible = forceVisible;
  if (targetVisible === undefined) {
    let anyVisible = false;
    for (let i = 0; i < frames.length; i += 1) {
      const frame = frames[i];
      const linkedStyleId = frame.getPluginData(PRINT_GRID_STYLE_ID_KEY);
      if (linkedStyleId && frame.gridStyleId === linkedStyleId && frame.layoutGrids.length > 0) {
        if (frame.layoutGrids.some((g) => g.visible !== false)) {
          anyVisible = true;
          break;
        }
      }
      const { printGrids } = partitionFrameLayoutGrids(frame);
      const guides = frame.children.filter((c) => isPrintGuideNode(c));
      if (printGrids.some((g) => g.visible !== false) || guides.some((g) => g.visible)) {
        anyVisible = true;
        break;
      }
    }
    targetVisible = !anyVisible;
  }

  let affected = 0;
  const updatedStyleIds = new Set<string>();

  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    const savedSigs = getSavedPrintGridSignatures(frame);
    const linkedStyleId = frame.getPluginData(PRINT_GRID_STYLE_ID_KEY);
    const guides = frame.children.filter((c) => isPrintGuideNode(c));
    let frameAffected = false;

    if (linkedStyleId && frame.gridStyleId === linkedStyleId) {
      if (!updatedStyleIds.has(linkedStyleId)) {
        try {
          const style = await figma.getStyleByIdAsync(linkedStyleId);
          if (style && style.type === 'GRID' && style.layoutGrids.length > 0) {
            style.layoutGrids = style.layoutGrids.map((grid) => ({
              ...grid,
              visible: targetVisible,
            }));
            updatedStyleIds.add(linkedStyleId);
            frameAffected = true;
          }
        } catch {
          // Ignore missing style
        }
      } else {
        frameAffected = true;
      }
    } else if (savedSigs.length > 0 && frame.layoutGrids.length > 0) {
      const remaining = new Map<string, number>();
      for (let s = 0; s < savedSigs.length; s += 1) {
        remaining.set(savedSigs[s], (remaining.get(savedSigs[s]) || 0) + 1);
      }

      let matchedAny = false;
      const nextGrids = frame.layoutGrids.map((grid) => {
        const sig = getLayoutGridSignature(grid);
        const count = remaining.get(sig) || 0;
        if (count > 0) {
          remaining.set(sig, count - 1);
          matchedAny = true;
          return { ...grid, visible: targetVisible };
        }
        return grid;
      });

      if (matchedAny) {
        frame.layoutGrids = nextGrids;
        frameAffected = true;
      }
    }

    if (guides.length > 0) {
      frameAffected = true;
      for (let j = 0; j < guides.length; j += 1) {
        guides[j].visible = targetVisible;
      }
    }

    if (frameAffected) {
      affected += 1;
    }
  }
  return { affectedFrames: affected, visible: targetVisible };
}

function summarizeFrame(frame: FrameNode): PrintFrameSummary {
  const saved = parseSavedConfig(frame);
  const ppi = saved ? saved.ppi : 300;
  const bleedMm: PrintEdgeValues = saved
    ? {
        top: round2(unitToMm(saved.bleed.top, saved.unit, ppi)),
        bottom: round2(unitToMm(saved.bleed.bottom, saved.unit, ppi)),
        left: round2(unitToMm(saved.bleed.left, saved.unit, ppi)),
        right: round2(unitToMm(saved.bleed.right, saved.unit, ppi)),
        linked: saved.bleed.linked,
      }
    : { top: 0, bottom: 0, left: 0, right: 0, linked: true };
  const marginsMm: PrintEdgeValues = saved
    ? {
        top: round2(unitToMm(saved.margins.top, saved.unit, ppi)),
        bottom: round2(unitToMm(saved.margins.bottom, saved.unit, ppi)),
        left: round2(unitToMm(saved.margins.left, saved.unit, ppi)),
        right: round2(unitToMm(saved.margins.right, saved.unit, ppi)),
        linked: saved.margins.linked,
      }
    : { top: 0, bottom: 0, left: 0, right: 0, linked: true };

  const linkedStyleId = frame.getPluginData(PRINT_GRID_STYLE_ID_KEY);
  const hasStyleGuides =
    Boolean(linkedStyleId && frame.gridStyleId === linkedStyleId) &&
    frame.layoutGrids.length > 0;
  const { printGrids } = partitionFrameLayoutGrids(frame);
  const guides = frame.children.filter((c) => isPrintGuideNode(c));
  const widthMm = saved
    ? round2(unitToMm(saved.width, saved.unit, ppi))
    : round2(pxToMm(frame.width, ppi));
  const heightMm = saved
    ? round2(unitToMm(saved.height, saved.unit, ppi))
    : round2(pxToMm(frame.height, ppi));

  return {
    id: frame.id,
    name: frame.name,
    widthPx: Math.round(frame.width),
    heightPx: Math.round(frame.height),
    widthMm,
    heightMm,
    ppi,
    hasPrintConfig: Boolean(saved),
    hasGuides: hasStyleGuides || printGrids.length > 0 || guides.length > 0,
    guidesVisible:
      (hasStyleGuides && frame.layoutGrids.some((g) => g.visible !== false)) ||
      printGrids.some((g) => g.visible !== false) ||
      guides.some((g) => g.visible),
    bleedMm,
    marginsMm,
    bleedMode: saved ? saved.bleedMode : 'expand',
    cropMarks: saved ? saved.cropMarks : 'disabled',
  };
}

export async function inspectPrintSelection(): Promise<PrintReviewReport> {
  const frames = getTargetFramesFromSelection(true);
  const summaries = frames.map((f) => summarizeFrame(f));
  const issues: PrintPreflightIssue[] = [];
  let scannedNodeCount = 0;
  let imageCount = 0;
  let lowResImageCount = 0;

  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    const summary = summaries[i];
    const ppi = summary.ppi;

    const bleedLeftPx = mmToPx(summary.bleedMm.left, ppi);
    const bleedRightPx = mmToPx(summary.bleedMm.right, ppi);
    const bleedTopPx = mmToPx(summary.bleedMm.top, ppi);
    const bleedBottomPx = mmToPx(summary.bleedMm.bottom, ppi);

    const safeLeft = bleedLeftPx + mmToPx(summary.marginsMm.left, ppi);
    const safeTop = bleedTopPx + mmToPx(summary.marginsMm.top, ppi);
    const safeRight = frame.width - bleedRightPx - mmToPx(summary.marginsMm.right, ppi);
    const safeBottom = frame.height - bleedBottomPx - mmToPx(summary.marginsMm.bottom, ppi);
    const hasMargins =
      summary.marginsMm.top > 0 ||
      summary.marginsMm.bottom > 0 ||
      summary.marginsMm.left > 0 ||
      summary.marginsMm.right > 0;
    const hasBleed =
      summary.bleedMm.top > 0 ||
      summary.bleedMm.bottom > 0 ||
      summary.bleedMm.left > 0 ||
      summary.bleedMm.right > 0;

    if (!summary.hasPrintConfig) {
      issues.push({
        id: `no-config-${frame.id}`,
        severity: 'info',
        category: 'bleed',
        title: 'Standard Figma frame (no print profile)',
        detail: `"${frame.name}" has no saved bleed/margin setup. Export assumes ${ppi} DPI or apply guides below.`,
        nodeId: frame.id,
        nodeName: frame.name,
      });
    }

    const frameBox = frame.absoluteBoundingBox;
    const stack: SceneNode[] = frame.children.slice();

    while (stack.length > 0) {
      const node = stack.pop();
      if (!node || !node.visible || isPrintGuideNode(node)) continue;
      scannedNodeCount += 1;

      if ('children' in node && Array.isArray(node.children)) {
        for (let c = 0; c < node.children.length; c += 1) {
          stack.push(node.children[c]);
        }
      }

      // 1. Check IMAGE fills effective DPI
      if ('fills' in node && Array.isArray(node.fills)) {
        for (let f = 0; f < node.fills.length; f += 1) {
          const paint = node.fills[f];
          if (paint && paint.type === 'IMAGE' && paint.visible !== false && paint.imageHash) {
            imageCount += 1;
            try {
              const img = figma.getImageByHash(paint.imageHash);
              if (img) {
                const size = await img.getSizeAsync();
                const physicalWidthIn = Math.max(0.01, node.width / ppi);
                const physicalHeightIn = Math.max(0.01, node.height / ppi);
                const effDpiX = size.width / physicalWidthIn;
                const effDpiY = size.height / physicalHeightIn;
                const minDpi = Math.round(Math.min(effDpiX, effDpiY));
                if (minDpi < 240) {
                  lowResImageCount += 1;
                  issues.push({
                    id: `dpi-${node.id}-${f}`,
                    severity: minDpi < 150 ? 'error' : 'warning',
                    category: 'dpi',
                    title: `Low image resolution (${minDpi} DPI)`,
                    detail: `"${node.name}" (${size.width}×${size.height}px) prints below 300 DPI at current scale.`,
                    nodeId: node.id,
                    nodeName: node.name,
                  });
                }
              }
            } catch {
              // Ignore inaccessible remote image hashes
            }
          }
        }
      }

      // 2. Check Text layers intruding outside Safe Margin
      if (node.type === 'TEXT' && hasMargins && frameBox && node.absoluteBoundingBox) {
        const nb = node.absoluteBoundingBox;
        const relLeft = nb.x - frameBox.x;
        const relTop = nb.y - frameBox.y;
        const relRight = relLeft + nb.width;
        const relBottom = relTop + nb.height;
        if (
          relLeft < safeLeft - 1 ||
          relTop < safeTop - 1 ||
          relRight > safeRight + 1 ||
          relBottom > safeBottom + 1
        ) {
          issues.push({
            id: `margin-${node.id}`,
            severity: 'warning',
            category: 'margin',
            title: 'Text outside safe margin',
            detail: `"${node.name}" sits too close to the trim edge and may be clipped during cutting.`,
            nodeId: node.id,
            nodeName: node.name,
          });
        }
      }

      // 3. Check elements stopping at Trim edge without extending to Bleed edge
      if (
        hasBleed &&
        node.type !== 'TEXT' &&
        node.type !== 'GROUP' &&
        frameBox &&
        node.absoluteBoundingBox &&
        (node.width >= frame.width * 0.45 || node.height >= frame.height * 0.45)
      ) {
        const nb = node.absoluteBoundingBox;
        const relLeft = nb.x - frameBox.x;
        const relTop = nb.y - frameBox.y;
        const relRight = relLeft + nb.width;
        const relBottom = relTop + nb.height;
        const tol = Math.max(2, mmToPx(0.8, ppi));
        const stopsAtLeftTrim = bleedLeftPx > 0 && Math.abs(relLeft - bleedLeftPx) <= tol;
        const stopsAtTopTrim = bleedTopPx > 0 && Math.abs(relTop - bleedTopPx) <= tol;
        const stopsAtRightTrim =
          bleedRightPx > 0 && Math.abs(relRight - (frame.width - bleedRightPx)) <= tol;
        const stopsAtBottomTrim =
          bleedBottomPx > 0 && Math.abs(relBottom - (frame.height - bleedBottomPx)) <= tol;

        if (stopsAtLeftTrim || stopsAtTopTrim || stopsAtRightTrim || stopsAtBottomTrim) {
          issues.push({
            id: `bleed-${node.id}`,
            severity: 'warning',
            category: 'bleed',
            title: 'Background stops at trim edge',
            detail: `"${node.name}" touches the trim line without extending into the bleed area.`,
            nodeId: node.id,
            nodeName: node.name,
          });
        }
      }

      // 4. Check ultra-thin hairline strokes (< 0.25pt)
      if ('strokes' in node && Array.isArray(node.strokes) && node.strokes.length > 0) {
        const hasVisibleStroke = node.strokes.some((s) => s && s.visible !== false);
        if (hasVisibleStroke && typeof node.strokeWeight === 'number' && node.strokeWeight > 0) {
          const strokePt = (node.strokeWeight / ppi) * PT_PER_INCH;
          if (strokePt < 0.24) {
            issues.push({
              id: `stroke-${node.id}`,
              severity: 'warning',
              category: 'stroke',
              title: `Hairline stroke (${round2(strokePt)} pt)`,
              detail: `"${node.name}" stroke is thinner than 0.25 pt and may disappear in offset printing.`,
              nodeId: node.id,
              nodeName: node.name,
            });
          }
        }
      }

      // 5. Check tiny print typography (< 6pt) & dark small text rich-black safety
      if (node.type === 'TEXT') {
        const rawFontSize = typeof node.fontSize === 'number' ? node.fontSize : 0;
        if (rawFontSize > 0) {
          const printPt = (rawFontSize / ppi) * PT_PER_INCH;
          if (printPt < 5.9) {
            issues.push({
              id: `small-text-${node.id}`,
              severity: 'warning',
              category: 'margin',
              title: `Tiny print text (${round2(printPt)} pt)`,
              detail: `"${node.name}" renders below 6 pt at ${ppi} DPI and may lose legibility in offset printing.`,
              nodeId: node.id,
              nodeName: node.name,
            });
          } else if (printPt <= 12 && Array.isArray(node.fills)) {
            const darkColorFill = node.fills.find(
              (fl) =>
                fl &&
                fl.type === 'SOLID' &&
                fl.visible !== false &&
                Math.max(fl.color.r, fl.color.g, fl.color.b) < 0.22 &&
                Math.max(fl.color.r, fl.color.g, fl.color.b) -
                  Math.min(fl.color.r, fl.color.g, fl.color.b) >
                  0.04
            );
            if (darkColorFill) {
              issues.push({
                id: `rich-black-${node.id}`,
                severity: 'info',
                category: 'color',
                title: `Tinted dark small text (${round2(printPt)} pt)`,
                detail: `"${node.name}" uses non-neutral dark RGB — keep "Pure 100% K-Black" enabled on export or use neutral black to prevent CMYK misregistration.`,
                nodeId: node.id,
                nodeName: node.name,
              });
            }
          }
        }
      }
    }
  }

  return {
    frames: summaries,
    issues: issues.slice(0, 60),
    scannedNodeCount,
    imageCount,
    lowResImageCount,
  };
}

export async function preparePrintExportPages(options: {
  targetDpi: number;
  includeCropMarks: boolean;
  includeRegistration: boolean;
  includeBleed: boolean;
  hideGuides: boolean;
}): Promise<{ pages: PrintExportPagePayload[]; suggestedFileName: string }> {
  const frames = getTargetFramesFromSelection(true);
  if (frames.length === 0) {
    throw new Error('Select at least one Frame (or create a Print Studio artboard) to export.');
  }

  const targetDpi = clampPositive(Number(options.targetDpi || 300), 300);
  const pages: PrintExportPagePayload[] = [];
  const MAX_EXPORT_DIM = 4096;

  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    const summary = summarizeFrame(frame);
    const framePpi = summary.ppi;

    const bleedTopMm = options.includeBleed ? summary.bleedMm.top : 0;
    const bleedBottomMm = options.includeBleed ? summary.bleedMm.bottom : 0;
    const bleedLeftMm = options.includeBleed ? summary.bleedMm.left : 0;
    const bleedRightMm = options.includeBleed ? summary.bleedMm.right : 0;

    const trimWidthPt = mmToPt(summary.widthMm);
    const trimHeightPt = mmToPt(summary.heightMm);
    const bleedTopPt = mmToPt(bleedTopMm);
    const bleedBottomPt = mmToPt(bleedBottomMm);
    const bleedLeftPt = mmToPt(bleedLeftMm);
    const bleedRightPt = mmToPt(bleedRightMm);

    // Compute export scale so final raster pixels match targetDpi relative to physical size
    let desiredScale = targetDpi / Math.max(1, framePpi);
    const maxDim = Math.max(frame.width, frame.height);
    let wasCapped = false;
    if (maxDim * desiredScale > MAX_EXPORT_DIM) {
      desiredScale = MAX_EXPORT_DIM / maxDim;
      wasCapped = true;
    }
    desiredScale = Math.max(0.25, Math.min(4, desiredScale));

    // Temporarily hide [Print Guides] & enable clipsContent so guides/canvas marks never bake into raster
    const guides = frame.children.filter((c) => isPrintGuideNode(c));
    const prevVisibility: boolean[] = [];
    const prevClips = frame.clipsContent;

    if (options.hideGuides) {
      for (let g = 0; g < guides.length; g += 1) {
        prevVisibility.push(guides[g].visible);
        guides[g].visible = false;
      }
      frame.clipsContent = true;
    }

    let pngBytes: Uint8Array;
    try {
      pngBytes = await frame.exportAsync({
        format: 'PNG',
        constraint: { type: 'SCALE', value: desiredScale },
      });
    } finally {
      if (options.hideGuides) {
        for (let g = 0; g < guides.length; g += 1) {
          guides[g].visible = prevVisibility[g];
        }
        frame.clipsContent = prevClips;
      }
    }

    const pixelWidth = Math.max(1, Math.round(frame.width * desiredScale));
    const pixelHeight = Math.max(1, Math.round(frame.height * desiredScale));
    const effectiveDpi = Math.round(framePpi * desiredScale);

    const cropMarks: CropMarksMode = options.includeCropMarks
      ? options.includeRegistration
        ? 'registration'
        : 'corners'
      : 'disabled';

    pages.push({
      id: frame.id,
      name: frame.name,
      pngBytes,
      pixelWidth,
      pixelHeight,
      trimWidthPt,
      trimHeightPt,
      bleedTopPt,
      bleedBottomPt,
      bleedLeftPt,
      bleedRightPt,
      bleedMode: summary.bleedMode,
      cropMarks,
      effectiveDpi,
      wasCapped,
    });
  }

  const baseName = (frames[0].name || 'print-export')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();

  return {
    pages,
    suggestedFileName: baseName || 'print-export',
  };
}

export async function getPrintStudioStorage(): Promise<{
  customPresets: PrintStoredPreset[];
  recentConfigs: PrintStoredPreset[];
}> {
  let customPresets: PrintStoredPreset[] = [];
  let recentConfigs: PrintStoredPreset[] = [];
  try {
    const saved = await figma.clientStorage.getAsync(CUSTOM_PRESETS_STORAGE_KEY);
    if (Array.isArray(saved)) customPresets = saved;
  } catch {}
  try {
    const recent = await figma.clientStorage.getAsync(RECENT_CONFIGS_STORAGE_KEY);
    if (Array.isArray(recent)) recentConfigs = recent;
  } catch {}
  return { customPresets, recentConfigs };
}

export async function savePrintCustomPreset(
  rawConfig: Partial<PrintDocumentConfig>
): Promise<PrintStoredPreset[]> {
  const normalized = normalizeConfig(rawConfig);
  const { customPresets } = await getPrintStudioStorage();
  const entry: PrintStoredPreset = {
    ...normalized,
    id: `preset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
  };
  const filtered = customPresets.filter(
    (p) => p.name.toLowerCase() !== entry.name.toLowerCase()
  );
  const next = [entry, ...filtered].slice(0, 30);
  await figma.clientStorage.setAsync(CUSTOM_PRESETS_STORAGE_KEY, next);
  return next;
}

export async function deletePrintCustomPreset(presetId: string): Promise<PrintStoredPreset[]> {
  const { customPresets } = await getPrintStudioStorage();
  const next = customPresets.filter((p) => p.id !== presetId);
  await figma.clientStorage.setAsync(CUSTOM_PRESETS_STORAGE_KEY, next);
  return next;
}

export async function recordPrintRecentConfig(
  config: PrintDocumentConfig
): Promise<PrintStoredPreset[]> {
  const { recentConfigs } = await getPrintStudioStorage();
  const entry: PrintStoredPreset = {
    ...config,
    id: `recent_${Date.now()}`,
    createdAt: Date.now(),
  };
  const sig = `${config.name}|${config.width}x${config.height}${config.unit}|${config.ppi}`;
  const filtered = recentConfigs.filter(
    (r) => `${r.name}|${r.width}x${r.height}${r.unit}|${r.ppi}` !== sig
  );
  const next = [entry, ...filtered].slice(0, 12);
  try {
    await figma.clientStorage.setAsync(RECENT_CONFIGS_STORAGE_KEY, next);
  } catch {}
  return next;
}

export async function focusPrintNodeById(nodeId: string): Promise<boolean> {
  const node = await figma.getNodeByIdAsync(nodeId);
  if (!node || !('visible' in node)) return false;
  const sceneNode = node as SceneNode;
  figma.currentPage.selection = [sceneNode];
  figma.viewport.scrollAndZoomIntoView([sceneNode]);
  return true;
}

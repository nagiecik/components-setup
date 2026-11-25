// Perspective Mockup (Angle-style 4-corner projective warp) — Figma Sandbox Module
// Target: ES2018 (Figma Plugin Sandbox)

export interface QuadPoint {
  x: number;
  y: number;
}

export interface NormalizedQuad {
  tl: QuadPoint;
  tr: QuadPoint;
  br: QuadPoint;
  bl: QuadPoint;
}

export interface PerspectiveWarpOptions {
  rotation: 0 | 90 | 180 | 270;
  flipX: boolean;
  flipY: boolean;
  scale: 1 | 2 | 3;
  fit: 'stretch' | 'cover' | 'contain';
  preserveOverlays: boolean;
}

export interface MockupNodeSummary {
  id: string;
  name: string;
  type: string;
  width: number;
  height: number;
  isVector: boolean;
  vertexCount: number;
  isPerspectiveQuad: boolean;
  quad?: NormalizedQuad;
  linkedSourceId?: string | null;
  linkedSourceName?: string | null;
  savedOptions?: Partial<PerspectiveWarpOptions> | null;
}

const PD_SOURCE_ID = 'perspective_mockup_source_id';
const PD_ROTATION = 'perspective_mockup_rotation';
const PD_FLIP_X = 'perspective_mockup_flip_x';
const PD_FLIP_Y = 'perspective_mockup_flip_y';
const PD_SCALE = 'perspective_mockup_scale';
const PD_FIT = 'perspective_mockup_fit';
const PD_PRESERVE = 'perspective_mockup_preserve';

const MAX_FIGMA_IMAGE_DIM = 4096;

function readSavedOptions(node: SceneNode): Partial<PerspectiveWarpOptions> | null {
  try {
    const srcId = node.getPluginData(PD_SOURCE_ID);
    if (!srcId) return null;
    const rotRaw = parseInt(node.getPluginData(PD_ROTATION), 10);
    const rotation: 0 | 90 | 180 | 270 =
      rotRaw === 90 || rotRaw === 180 || rotRaw === 270 ? rotRaw : 0;
    const scaleRaw = parseInt(node.getPluginData(PD_SCALE), 10);
    const scale: 1 | 2 | 3 = scaleRaw === 1 || scaleRaw === 3 ? scaleRaw : 2;
    const fitRaw = node.getPluginData(PD_FIT);
    const fit: 'stretch' | 'cover' | 'contain' =
      fitRaw === 'cover' || fitRaw === 'contain' ? fitRaw : 'stretch';
    const preserveRaw = node.getPluginData(PD_PRESERVE);
    return {
      rotation,
      flipX: node.getPluginData(PD_FLIP_X) === 'true',
      flipY: node.getPluginData(PD_FLIP_Y) === 'true',
      scale,
      fit,
      preserveOverlays: preserveRaw === '' ? true : preserveRaw === 'true'
    };
  } catch (e) {
    return null;
  }
}

function saveMockupPluginData(
  node: SceneNode,
  sourceId: string,
  options: PerspectiveWarpOptions
): void {
  try {
    node.setPluginData(PD_SOURCE_ID, sourceId);
    node.setPluginData(PD_ROTATION, String(options.rotation));
    node.setPluginData(PD_FLIP_X, options.flipX ? 'true' : 'false');
    node.setPluginData(PD_FLIP_Y, options.flipY ? 'true' : 'false');
    node.setPluginData(PD_SCALE, String(options.scale));
    node.setPluginData(PD_FIT, options.fit);
    node.setPluginData(PD_PRESERVE, options.preserveOverlays ? 'true' : 'false');
  } catch (e) {
    // Ignore pluginData errors on locked/restricted nodes
  }
}

function cross2D(o: QuadPoint, a: QuadPoint, b: QuadPoint): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/**
 * Computes the convex hull (Andrew's monotone chain) for a set of 2D points.
 */
function convexHull(points: QuadPoint[]): QuadPoint[] {
  if (points.length <= 3) return points.slice();
  const sorted = points.slice().sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  const lower: QuadPoint[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    while (lower.length >= 2 && cross2D(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: QuadPoint[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross2D(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/**
 * Deduplicates nearly-coincident vertices within a small epsilon.
 */
function dedupePoints(points: QuadPoint[], eps: number): QuadPoint[] {
  const out: QuadPoint[] = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    let dup = false;
    for (let j = 0; j < out.length; j++) {
      const dx = p.x - out[j].x;
      const dy = p.y - out[j].y;
      if (dx * dx + dy * dy <= eps * eps) {
        dup = true;
        break;
      }
    }
    if (!dup) out.push(p);
  }
  return out;
}

/**
 * Reduces a polygon (>4 vertices, e.g. a rounded-corner perspective quad) to its
 * 4 dominant corners by iteratively collapsing the shortest/flattest edges.
 */
function reducePolygonToQuad(hull: QuadPoint[]): QuadPoint[] {
  if (hull.length <= 4) return hull;
  const pts = hull.slice();

  // If the hull has <= 20 points, find the exact maximum-area quadrilateral for highest fidelity.
  if (pts.length <= 20) {
    let bestArea = -1;
    let bestQuad: QuadPoint[] = [pts[0], pts[1], pts[2], pts[3]];
    const n = pts.length;
    for (let a = 0; a < n - 3; a++) {
      for (let b = a + 1; b < n - 2; b++) {
        for (let c = b + 1; c < n - 1; c++) {
          for (let d = c + 1; d < n; d++) {
            const p0 = pts[a];
            const p1 = pts[b];
            const p2 = pts[c];
            const p3 = pts[d];
            const area =
              0.5 *
              Math.abs(
                p0.x * p1.y - p1.x * p0.y +
                p1.x * p2.y - p2.x * p1.y +
                p2.x * p3.y - p3.x * p2.y +
                p3.x * p0.y - p0.x * p3.y
              );
            if (area > bestArea) {
              bestArea = area;
              bestQuad = [p0, p1, p2, p3];
            }
          }
        }
      }
    }
    return bestQuad;
  }

  // Fallback for dense hulls: pick extreme corners along 4 diagonal directions.
  const dirs: QuadPoint[] = [
    { x: -1, y: -1 },
    { x: 1, y: -1 },
    { x: 1, y: 1 },
    { x: -1, y: 1 }
  ];
  return dirs.map((dir) => {
    let best = pts[0];
    let bestDot = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const dot = pts[i].x * dir.x + pts[i].y * dir.y;
      if (dot > bestDot) {
        bestDot = dot;
        best = pts[i];
      }
    }
    return best;
  });
}

/**
 * Orders 4 quad vertices clockwise in screen coordinates (Y-down) starting from Top-Left:
 * [TL, TR, BR, BL].
 */
function orderQuadClockwiseFromTopLeft(pts: QuadPoint[]): NormalizedQuad {
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    cx += pts[i].x;
    cy += pts[i].y;
  }
  cx /= pts.length;
  cy /= pts.length;

  // In Y-down coordinates, increasing atan2(y - cy, x - cx) goes clockwise.
  const ordered = pts.slice().sort((a, b) => {
    return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx);
  });

  // Rotate array so index 0 is the corner closest to top-left (minimum x + y).
  let tlIdx = 0;
  let minSum = Infinity;
  for (let i = 0; i < ordered.length; i++) {
    const sum = ordered[i].x + ordered[i].y;
    if (sum < minSum) {
      minSum = sum;
      tlIdx = i;
    }
  }

  return {
    tl: ordered[tlIdx % 4],
    tr: ordered[(tlIdx + 1) % 4],
    br: ordered[(tlIdx + 2) % 4],
    bl: ordered[(tlIdx + 3) % 4]
  };
}

/**
 * Extracts normalized [0..1] 4-corner quad coordinates from a Figma SceneNode.
 * Handles VECTOR nodes with warped vertices (including rounded-corner quads),
 * as well as RECTANGLE / FRAME fallback nodes.
 */
export function extractNormalizedQuad(node: SceneNode): {
  quad: NormalizedQuad;
  vertexCount: number;
  isPerspectiveQuad: boolean;
} {
  const defaultQuad: NormalizedQuad = {
    tl: { x: 0, y: 0 },
    tr: { x: 1, y: 0 },
    br: { x: 1, y: 1 },
    bl: { x: 0, y: 1 }
  };

  if (node.type === 'VECTOR') {
    const vn = node.vectorNetwork;
    if (vn && Array.isArray(vn.vertices) && vn.vertices.length >= 4) {
      const rawPts: QuadPoint[] = vn.vertices.map((v) => ({ x: v.x, y: v.y }));
      const spanDiag = Math.sqrt(node.width * node.width + node.height * node.height) || 1;
      const uniquePts = dedupePoints(rawPts, Math.max(0.5, spanDiag * 0.002));

      if (uniquePts.length >= 4) {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < rawPts.length; i++) {
          if (rawPts[i].x < minX) minX = rawPts[i].x;
          if (rawPts[i].y < minY) minY = rawPts[i].y;
          if (rawPts[i].x > maxX) maxX = rawPts[i].x;
          if (rawPts[i].y > maxY) maxY = rawPts[i].y;
        }
        const spanW = maxX - minX > 0.001 ? maxX - minX : (node.width || 1);
        const spanH = maxY - minY > 0.001 ? maxY - minY : (node.height || 1);

        const quadPts = uniquePts.length === 4
          ? uniquePts
          : reducePolygonToQuad(convexHull(uniquePts));

        if (quadPts.length === 4) {
          const normalized = quadPts.map((p) => ({
            x: (p.x - minX) / spanW,
            y: (p.y - minY) / spanH
          }));
          const ordered = orderQuadClockwiseFromTopLeft(normalized);
          const eps = 0.005;
          const isAxisAlignedRect =
            Math.abs(ordered.tl.x) < eps && Math.abs(ordered.tl.y) < eps &&
            Math.abs(ordered.tr.x - 1) < eps && Math.abs(ordered.tr.y) < eps &&
            Math.abs(ordered.br.x - 1) < eps && Math.abs(ordered.br.y - 1) < eps &&
            Math.abs(ordered.bl.x) < eps && Math.abs(ordered.bl.y - 1) < eps;

          return {
            quad: ordered,
            vertexCount: vn.vertices.length,
            isPerspectiveQuad: !isAxisAlignedRect
          };
        }
      }
    }
  }

  return {
    quad: defaultQuad,
    vertexCount: 4,
    isPerspectiveQuad: false
  };
}

function canReceiveImageFill(node: SceneNode): boolean {
  return (
    node.type === 'VECTOR' ||
    node.type === 'RECTANGLE' ||
    node.type === 'POLYGON' ||
    node.type === 'STAR' ||
    node.type === 'ELLIPSE' ||
    node.type === 'BOOLEAN_OPERATION' ||
    node.type === 'FRAME'
  );
}

function isGoodSourceNode(node: SceneNode): boolean {
  return (
    node.type === 'FRAME' ||
    node.type === 'COMPONENT' ||
    node.type === 'INSTANCE' ||
    node.type === 'GROUP' ||
    node.type === 'SECTION' ||
    node.type === 'RECTANGLE'
  );
}

async function buildNodeSummary(node: SceneNode): Promise<MockupNodeSummary> {
  const isVector = node.type === 'VECTOR';
  const extracted = canReceiveImageFill(node) ? extractNormalizedQuad(node) : null;
  let linkedSourceId: string | null = null;
  let linkedSourceName: string | null = null;
  let savedOptions: Partial<PerspectiveWarpOptions> | null = null;

  try {
    const rawLinked = node.getPluginData(PD_SOURCE_ID);
    if (rawLinked) {
      linkedSourceId = rawLinked;
      savedOptions = readSavedOptions(node);
      const linkedNode = await figma.getNodeByIdAsync(rawLinked);
      if (linkedNode && 'name' in linkedNode) {
        linkedSourceName = linkedNode.name;
      }
    }
  } catch (e) {}

  return {
    id: node.id,
    name: node.name,
    type: node.type,
    width: Math.round(node.width),
    height: Math.round(node.height),
    isVector,
    vertexCount: extracted ? extracted.vertexCount : 0,
    isPerspectiveQuad: extracted ? extracted.isPerspectiveQuad : false,
    quad: extracted ? extracted.quad : undefined,
    linkedSourceId,
    linkedSourceName,
    savedOptions
  };
}

export async function getPerspectiveMockupState(): Promise<{
  selection: MockupNodeSummary[];
  suggestedTarget: MockupNodeSummary | null;
  suggestedSource: MockupNodeSummary | null;
  pageFrames: Array<{ id: string; name: string; type: string; width: number; height: number }>;
}> {
  const selection = figma.currentPage.selection;
  const summaries: MockupNodeSummary[] = [];
  for (let i = 0; i < selection.length; i++) {
    summaries.push(await buildNodeSummary(selection[i]));
  }

  let suggestedTarget: MockupNodeSummary | null = null;
  let suggestedSource: MockupNodeSummary | null = null;

  if (summaries.length >= 2) {
    // Prefer a perspective vector or linked vector as Target, and a Frame/Component/Instance as Source.
    const vectorTarget =
      summaries.find((s) => s.isVector && s.isPerspectiveQuad) ||
      summaries.find((s) => s.isVector) ||
      summaries.find((s) => Boolean(s.linkedSourceId));

    if (vectorTarget) {
      suggestedTarget = vectorTarget;
      suggestedSource =
        summaries.find((s) => s.id !== vectorTarget.id && isGoodSourceNode(selection.find((n) => n.id === s.id)!)) ||
        summaries.find((s) => s.id !== vectorTarget.id) ||
        null;
    } else {
      suggestedSource = summaries[0];
      suggestedTarget = summaries[1];
    }
  } else if (summaries.length === 1) {
    const single = summaries[0];
    if (single.isVector || single.linkedSourceId) {
      suggestedTarget = single;
      if (single.linkedSourceId) {
        const linked = await figma.getNodeByIdAsync(single.linkedSourceId);
        if (linked && linked.type !== 'DOCUMENT' && linked.type !== 'PAGE') {
          suggestedSource = await buildNodeSummary(linked as SceneNode);
        }
      }
    } else if (isGoodSourceNode(selection[0])) {
      suggestedSource = single;
    } else {
      suggestedTarget = single;
    }
  }

  // Collect top-level frames/components/instances on the current page for quick Source picker
  const pageFrames: Array<{ id: string; name: string; type: string; width: number; height: number }> = [];
  const children = figma.currentPage.children;
  for (let i = 0; i < children.length && pageFrames.length < 80; i++) {
    const ch = children[i];
    if (
      ch.type === 'FRAME' ||
      ch.type === 'COMPONENT' ||
      ch.type === 'INSTANCE' ||
      ch.type === 'SECTION'
    ) {
      if (ch.width >= 32 && ch.height >= 32) {
        pageFrames.push({
          id: ch.id,
          name: ch.name,
          type: ch.type,
          width: Math.round(ch.width),
          height: Math.round(ch.height)
        });
      }
    }
  }

  return {
    selection: summaries,
    suggestedTarget,
    suggestedSource,
    pageFrames
  };
}

export async function preparePerspectiveWarpJob(params: {
  sourceId: string;
  targetId: string;
  options: PerspectiveWarpOptions;
}): Promise<{
  sourceId: string;
  targetId: string;
  sourceName: string;
  targetName: string;
  sourcePngBytes: Uint8Array;
  targetWidth: number;
  targetHeight: number;
  outWidth: number;
  outHeight: number;
  quad: NormalizedQuad;
  options: PerspectiveWarpOptions;
}> {
  const sourceBase = await figma.getNodeByIdAsync(params.sourceId);
  const targetBase = await figma.getNodeByIdAsync(params.targetId);

  if (!sourceBase || sourceBase.type === 'DOCUMENT' || sourceBase.type === 'PAGE') {
    throw new Error('Source screen frame not found on canvas.');
  }
  if (!targetBase || targetBase.type === 'DOCUMENT' || targetBase.type === 'PAGE') {
    throw new Error('Target vector layer not found on canvas.');
  }

  const sourceNode = sourceBase as SceneNode;
  const targetNode = targetBase as SceneNode;

  if (!canReceiveImageFill(targetNode) || !('fills' in targetNode)) {
    throw new Error(`Target layer "${targetNode.name}" cannot receive an image fill.`);
  }
  if (targetNode.width < 1 || targetNode.height < 1) {
    throw new Error('Target layer has invalid zero dimensions.');
  }
  if (sourceNode.width < 1 || sourceNode.height < 1) {
    throw new Error('Source layer has invalid zero dimensions.');
  }

  const quality: 1 | 2 | 3 =
    params.options && (params.options.scale === 1 || params.options.scale === 3)
      ? params.options.scale
      : 2;

  const { quad } = extractNormalizedQuad(targetNode);

  // Compute output texture dimensions clamped safely to Figma's 4096px limit
  const rawOutW = Math.max(1, Math.round(targetNode.width * quality));
  const rawOutH = Math.max(1, Math.round(targetNode.height * quality));
  const outScaleFactor = Math.min(1, MAX_FIGMA_IMAGE_DIM / Math.max(rawOutW, rawOutH));
  const outWidth = Math.max(1, Math.round(rawOutW * outScaleFactor));
  const outHeight = Math.max(1, Math.round(rawOutH * outScaleFactor));

  // Export source at crisp resolution without exceeding 4096px
  const maxSourceDim = Math.max(sourceNode.width, sourceNode.height);
  const desiredExportScale = Math.min(quality, MAX_FIGMA_IMAGE_DIM / Math.max(1, maxSourceDim));
  const exportScale = Math.max(0.5, Math.round(desiredExportScale * 100) / 100);

  const sourcePngBytes = await sourceNode.exportAsync({
    format: 'PNG',
    constraint: { type: 'SCALE', value: exportScale }
  });

  return {
    sourceId: sourceNode.id,
    targetId: targetNode.id,
    sourceName: sourceNode.name,
    targetName: targetNode.name,
    sourcePngBytes,
    targetWidth: targetNode.width,
    targetHeight: targetNode.height,
    outWidth,
    outHeight,
    quad,
    options: {
      rotation: params.options.rotation || 0,
      flipX: Boolean(params.options.flipX),
      flipY: Boolean(params.options.flipY),
      scale: quality,
      fit: params.options.fit || 'stretch',
      preserveOverlays: params.options.preserveOverlays !== false
    }
  };
}

export async function applyPerspectiveWarpResult(params: {
  targetId: string;
  sourceId: string;
  warpedPngBytes: Uint8Array;
  options: PerspectiveWarpOptions;
}): Promise<{ targetName: string }> {
  const targetBase = await figma.getNodeByIdAsync(params.targetId);
  if (!targetBase || targetBase.type === 'DOCUMENT' || targetBase.type === 'PAGE' || !('fills' in targetBase)) {
    throw new Error('Target layer is no longer available.');
  }

  const targetNode = targetBase as GeometryMixin & SceneNode;
  const bytes = params.warpedPngBytes instanceof Uint8Array
    ? params.warpedPngBytes
    : new Uint8Array(params.warpedPngBytes);

  const image = figma.createImage(bytes);
  const newImagePaint: ImagePaint = {
    type: 'IMAGE',
    scaleMode: 'FILL',
    imageHash: image.hash,
    visible: true,
    opacity: 1
  };

  if (params.options.preserveOverlays && Array.isArray(targetNode.fills)) {
    const existing = targetNode.fills as readonly Paint[];
    const existingImgIdx = existing.findIndex((p) => p.type === 'IMAGE');
    if (existingImgIdx !== -1) {
      // Replace the existing image fill in-place, preserving glare/gradient overlays above it
      const nextFills = existing.slice();
      nextFills[existingImgIdx] = newImagePaint;
      targetNode.fills = nextFills;
    } else {
      // Keep translucent/gradient overlays above the base solid placeholder fill
      const overlays = existing.filter((p) => {
        if (p.visible === false) return false;
        if (p.type === 'GRADIENT_LINEAR' || p.type === 'GRADIENT_RADIAL' || p.type === 'GRADIENT_ANGULAR' || p.type === 'GRADIENT_DIAMOND') {
          return true;
        }
        if (p.type === 'SOLID' && typeof p.opacity === 'number' && p.opacity < 0.98) {
          return true;
        }
        return false;
      });
      targetNode.fills = [newImagePaint].concat(overlays);
    }
  } else {
    targetNode.fills = [newImagePaint];
  }

  saveMockupPluginData(targetNode, params.sourceId, params.options);
  return { targetName: targetNode.name };
}

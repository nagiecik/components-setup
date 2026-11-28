export interface QrStudioConfig {
  contentType: 'url' | 'text' | 'wifi' | 'email' | 'phone' | 'vcard';
  payload: string;
  fields?: Record<string, string>;
  ecc: 'L' | 'M' | 'Q' | 'H';
  moduleStyle: 'square' | 'rounded' | 'dots' | 'fluid';
  eyeStyle: 'square' | 'rounded' | 'circle';
  fgColor: string;
  fgColor2?: string;
  useGradient?: boolean;
  gradientAngle?: number;
  eyeColor?: string;
  customEyeColor?: boolean;
  bgColor: string;
  transparentBg: boolean;
  quietZone: number;
  sizePx: number;
  logoCutout: 'none' | 'small' | 'medium' | 'large';
}

export interface QrInsertRequest {
  svg: string;
  name: string;
  sizePx: number;
  config: QrStudioConfig;
  replaceSelected?: boolean;
  embedSelectedLogo?: boolean;
}

export interface QrBatchItem {
  svg: string;
  name: string;
  config: QrStudioConfig;
}

export interface QrBatchInsertRequest {
  items: QrBatchItem[];
  sizePx: number;
  columns?: number;
}

const QR_CONFIG_KEY = 'qr_studio_config';

function isQrStudioNode(node: SceneNode | null | undefined): node is FrameNode {
  if (!node || node.type !== 'FRAME') return false;
  try {
    return Boolean(node.getPluginData(QR_CONFIG_KEY));
  } catch {
    return false;
  }
}

export function readSelectedQrConfig(): {
  nodeId: string;
  nodeName: string;
  config: QrStudioConfig;
} | null {
  const sel = figma.currentPage.selection;
  for (let i = 0; i < sel.length; i += 1) {
    let curr: BaseNode | null = sel[i];
    while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
      if (curr.type === 'FRAME') {
        try {
          const raw = curr.getPluginData(QR_CONFIG_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as QrStudioConfig;
            return {
              nodeId: curr.id,
              nodeName: curr.name,
              config: parsed,
            };
          }
        } catch {
          // Ignore malformed JSON
        }
      }
      curr = curr.parent;
    }
  }
  return null;
}

export function insertQrSvgToCanvas(req: QrInsertRequest): {
  nodeId: string;
  nodeName: string;
  replaced: boolean;
  sizePx: number;
} {
  const svgString = String(req.svg || '').trim();
  if (!svgString || svgString.indexOf('<svg') === -1) {
    throw new Error('Invalid SVG markup for QR code.');
  }

  const targetSize = Math.max(48, Math.min(4096, Math.round(Number(req.sizePx) || 256)));

  // Capture candidate center logo from current selection BEFORE mutating selection
  let logoSource: SceneNode | null = null;
  if (req.embedSelectedLogo) {
    const sel = figma.currentPage.selection;
    if (sel.length === 1 && !isQrStudioNode(sel[0])) {
      logoSource = sel[0];
    }
  }

  const created = figma.createNodeFromSvg(svgString);
  created.name = (req.name || 'QR Code').trim() || 'QR Code';
  created.clipsContent = true;

  // Ensure exact square target dimensions with proportional scaling
  if (created.width > 0 && created.height > 0) {
    created.resize(targetSize, targetSize);
  }

  // Embed cloned selected layer neatly centered inside the safe logo cutout zone
  if (logoSource && 'clone' in logoSource) {
    try {
      const cutoutRatio =
        req.config && req.config.logoCutout === 'small'
          ? 0.18
          : req.config && req.config.logoCutout === 'large'
            ? 0.26
            : 0.22;
      const padSize = Math.max(20, Math.round(targetSize * cutoutRatio));
      const padBg = figma.createRectangle();
      padBg.name = 'Logo Safe Pad';
      padBg.resize(padSize, padSize);
      padBg.cornerRadius = Math.round(padSize * 0.18);
      padBg.x = Math.round((targetSize - padSize) / 2);
      padBg.y = Math.round((targetSize - padSize) / 2);
      const hexBg = (req.config && req.config.bgColor) || '#FFFFFF';
      const hexMatch = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hexBg);
      const padColor: RGB = hexMatch
        ? {
            r: parseInt(hexMatch[1], 16) / 255,
            g: parseInt(hexMatch[2], 16) / 255,
            b: parseInt(hexMatch[3], 16) / 255,
          }
        : { r: 1, g: 1, b: 1 };
      padBg.fills = req.config && req.config.transparentBg ? [] : [{ type: 'SOLID', color: padColor }];
      created.appendChild(padBg);

      const cloned = logoSource.clone();
      const maxLogoDim = Math.max(12, Math.round(padSize * 0.78));
      if (cloned.width > 0 && cloned.height > 0) {
        const scale = Math.min(maxLogoDim / cloned.width, maxLogoDim / cloned.height);
        const nw = Math.max(1, cloned.width * scale);
        const nh = Math.max(1, cloned.height * scale);
        if ('resize' in cloned) {
          cloned.resize(nw, nh);
        }
      }
      cloned.name = `Center Logo (${logoSource.name})`;
      created.appendChild(cloned);
      cloned.x = Math.round((targetSize - cloned.width) / 2);
      cloned.y = Math.round((targetSize - cloned.height) / 2);
    } catch {
      // Non-fatal: still insert QR if selected node cannot be cloned
    }
  }

  // Persist config so selecting this QR later allows non-destructive editing
  try {
    created.setPluginData(QR_CONFIG_KEY, JSON.stringify(req.config || {}));
  } catch {
    // Ignore storage errors
  }

  // Check if we should replace an existing selected QR Studio frame in-place
  let replaced = false;
  if (req.replaceSelected) {
    const sel = figma.currentPage.selection;
    let existingQr: FrameNode | null = null;
    for (let i = 0; i < sel.length; i += 1) {
      let curr: BaseNode | null = sel[i];
      while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
        if (isQrStudioNode(curr as SceneNode)) {
          existingQr = curr as FrameNode;
          break;
        }
        curr = curr.parent;
      }
      if (existingQr) break;
    }

    if (existingQr && existingQr.parent && 'insertChild' in existingQr.parent) {
      const parent = existingQr.parent;
      const idx = parent.children.indexOf(existingQr);
      const oldX = existingQr.x;
      const oldY = existingQr.y;
      const oldW = existingQr.width;
      const oldH = existingQr.height;

      if (parent.type === 'FRAME' || parent.type === 'GROUP' || parent.type === 'SECTION' || parent.type === 'PAGE') {
        if (idx >= 0) {
          parent.insertChild(idx, created);
        } else {
          parent.appendChild(created);
        }
      }
      created.x = oldX;
      created.y = oldY;
      if (oldW > 0 && oldH > 0 && Math.abs(oldW - targetSize) < 1) {
        created.resize(oldW, oldH);
      }
      existingQr.remove();
      replaced = true;
    }
  }

  if (!replaced) {
    const sel = figma.currentPage.selection;
    if (sel.length === 1 && sel[0].type === 'FRAME' && !isQrStudioNode(sel[0])) {
      // Place neatly centered inside selected frame (great for Print Studio artboards!)
      const host = sel[0];
      host.appendChild(created);
      created.x = Math.round((host.width - created.width) / 2);
      created.y = Math.round((host.height - created.height) / 2);
    } else if (sel.length > 0 && sel[0].absoluteBoundingBox) {
      // Place cleanly to the right of current selection
      const box = sel[0].absoluteBoundingBox;
      figma.currentPage.appendChild(created);
      created.x = Math.round(box.x + box.width + 48);
      created.y = Math.round(box.y);
    } else {
      // Center in current viewport
      figma.currentPage.appendChild(created);
      const center = figma.viewport.center;
      created.x = Math.round(center.x - created.width / 2);
      created.y = Math.round(center.y - created.height / 2);
    }
  }

  figma.currentPage.selection = [created];
  figma.viewport.scrollAndZoomIntoView([created]);

  return {
    nodeId: created.id,
    nodeName: created.name,
    replaced,
    sizePx: targetSize,
  };
}

export function insertBatchQrSvgsToCanvas(req: QrBatchInsertRequest): {
  count: number;
  sizePx: number;
} {
  const items = Array.isArray(req.items) ? req.items.slice(0, 60) : [];
  if (items.length === 0) {
    throw new Error('Provide at least one line to generate batch QR codes.');
  }
  const targetSize = Math.max(48, Math.min(2048, Math.round(Number(req.sizePx) || 220)));
  const cols = Math.max(1, Math.min(8, Math.round(Number(req.columns) || Math.min(4, items.length))));
  const gap = Math.max(24, Math.round(targetSize * 0.16));
  const rows = Math.ceil(items.length / cols);
  const totalW = cols * targetSize + (cols - 1) * gap;
  const totalH = rows * targetSize + (rows - 1) * gap;
  const center = figma.viewport.center;
  const startX = Math.round(center.x - totalW / 2);
  const startY = Math.round(center.y - totalH / 2);

  const createdNodes: FrameNode[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!item || !item.svg || item.svg.indexOf('<svg') === -1) continue;
    const node = figma.createNodeFromSvg(item.svg);
    node.name = (item.name || `QR ${i + 1}`).trim() || `QR ${i + 1}`;
    node.clipsContent = true;
    if (node.width > 0 && node.height > 0) {
      node.resize(targetSize, targetSize);
    }
    try {
      node.setPluginData(QR_CONFIG_KEY, JSON.stringify(item.config || {}));
    } catch {}
    const col = i % cols;
    const row = Math.floor(i / cols);
    node.x = startX + col * (targetSize + gap);
    node.y = startY + row * (targetSize + gap);
    figma.currentPage.appendChild(node);
    createdNodes.push(node);
  }

  if (createdNodes.length > 0) {
    figma.currentPage.selection = createdNodes;
    figma.viewport.scrollAndZoomIntoView(createdNodes);
  }

  return { count: createdNodes.length, sizePx: targetSize };
}

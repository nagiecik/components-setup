const fs = require('fs');
const path = require('path');

const DEFAULT_MAMF_DIR = path.resolve(__dirname, '../../../win-Workspace/mamf/mamf-any-frontend');
const MAMF_DIR = process.env.MAMF_FRONTEND_DIR ? path.resolve(process.env.MAMF_FRONTEND_DIR) : DEFAULT_MAMF_DIR;
const BUTTON_TSX_PATH = path.join(MAMF_DIR, 'src/components/ui/button/Button.tsx');
const BUTTON_TYPES_PATH = path.join(MAMF_DIR, 'src/components/ui/button/types.ts');
const OUT_FILE = path.resolve(__dirname, '../src/generator/generated/buttonSpec.generated.ts');

const GAP_PX_MAP = {
  'extra-small': { px: 8, varName: 'spacing/extra-small' },
  small: { px: 12, varName: 'spacing/small' },
  base: { px: 16, varName: 'spacing/base' },
  medium: { px: 20, varName: 'spacing/medium' },
  'semi-large': { px: 24, varName: 'spacing/semi-large' },
  large: { px: 32, varName: 'spacing/large' },
};

const HEIGHT_CLASS_MAP = {
  'h-9': 36,
  'h-10': 40,
  'h-11': 44,
  'h-12': 48,
  'h-14': 56,
  'h-16': 64,
};

function parseUnionLiterals(source, typeName) {
  const re = new RegExp(`export\\s+type\\s+${typeName}\\s*=\\s*([^\\n;]+)`);
  const match = source.match(re);
  if (!match) return [];
  return Array.from(match[1].matchAll(/'([^']+)'/g)).map((m) => m[1]);
}

function parseSwitchBlock(blockText) {
  const result = {};
  const re = /case\s+'([^']+)':\s*\n\s*return\s+'([^']*)'/g;
  let m;
  while ((m = re.exec(blockText)) !== null) {
    result[m[1]] = m[2];
  }
  return result;
}

function parseColorTokens(classStr) {
  const tokens = (classStr || '').split(/\s+/).filter(Boolean);
  let bg = null;
  let text = null;
  let border = null;
  let disabledBg = null;
  let disabledText = null;
  let disabledBorder = null;

  for (const t of tokens) {
    if (t.startsWith('bg-')) bg = t.slice(3);
    else if (t.startsWith('text-')) text = t.slice(5);
    else if (t.startsWith('border-') && t !== 'border' && !/^border-\d/.test(t)) border = t.slice(7);
    else if (t.startsWith('disabled:bg-')) disabledBg = t.slice(12);
    else if (t.startsWith('disabled:text-')) disabledText = t.slice(14);
    else if (t.startsWith('disabled:border-')) disabledBorder = t.slice(16);
  }

  return { bg, text, border, disabledBg, disabledText, disabledBorder };
}

function parseSizeEntry(classStr, hoverClassStr, iconClassStr) {
  const tokens = (classStr || '').split(/\s+/).filter(Boolean);
  let gap = 8;
  let gapVar = 'spacing/extra-small';
  let paddingX = 24;
  let paddingXVar = 'spacing/semi-large';
  let height = 48;
  let cornerRadius = 24;
  let cornerRadiusVar = 'radius/base';
  let hoverRadius = 16;
  let hoverRadiusVar = 'radius/hover-base';
  let fontSize = 16;
  let textStyleName = 'default/body/large/bold';
  let iconSize = 20;

  for (const t of tokens) {
    if (t.startsWith('gap-')) {
      const k = t.slice(4);
      if (GAP_PX_MAP[k]) {
        gap = GAP_PX_MAP[k].px;
        gapVar = GAP_PX_MAP[k].varName;
      }
    } else if (t.startsWith('px-')) {
      const k = t.slice(3);
      if (GAP_PX_MAP[k]) {
        paddingX = GAP_PX_MAP[k].px;
        paddingXVar = GAP_PX_MAP[k].varName;
      }
    } else if (HEIGHT_CLASS_MAP[t]) {
      height = HEIGHT_CLASS_MAP[t];
    } else if (/^rounded-\[(\d+)px\]$/.test(t)) {
      cornerRadius = parseInt(t.match(/^rounded-\[(\d+)px\]$/)[1], 10);
      cornerRadiusVar = 'constant/full';
    } else if (t === 'rounded-full') {
      cornerRadius = 9999;
      cornerRadiusVar = 'constant/full';
    } else if (t === 'text-body-small') {
      fontSize = 12;
      textStyleName = 'default/body/small/bold';
    } else if (t === 'text-body-medium') {
      fontSize = 14;
      textStyleName = 'default/body/medium/bold';
    } else if (t === 'text-body-large') {
      fontSize = 16;
      textStyleName = 'default/body/large/bold';
    }
  }

  if (hoverClassStr) {
    if (hoverClassStr.includes('rounded-hover-small')) {
      hoverRadius = 12;
      hoverRadiusVar = 'radius/hover-small';
    } else if (hoverClassStr.includes('rounded-hover-base')) {
      hoverRadius = 16;
      hoverRadiusVar = 'radius/hover-base';
    } else if (hoverClassStr.includes('rounded-hover-large')) {
      hoverRadius = 20;
      hoverRadiusVar = 'radius/hover-large';
    }
  }

  if (iconClassStr) {
    if (iconClassStr.includes('w-4')) iconSize = 16;
    else if (iconClassStr.includes('w-5')) iconSize = 20;
    else if (iconClassStr.includes('w-6')) iconSize = 24;
  }

  return {
    gap,
    gapVar,
    paddingX,
    paddingXVar,
    height,
    cornerRadius,
    cornerRadiusVar,
    hoverRadius,
    hoverRadiusVar,
    fontSize,
    textStyleName,
    iconSize,
  };
}

function syncMamfButtonSpec() {
  if (!fs.existsSync(BUTTON_TSX_PATH) || !fs.existsSync(BUTTON_TYPES_PATH)) {
    if (fs.existsSync(OUT_FILE)) {
      console.log('[DS Sync] mamf-any-frontend not found at default path — using cached buttonSpec.generated.ts');
      return;
    }
    throw new Error(`Could not locate MAMF Button source at ${BUTTON_TSX_PATH}`);
  }

  const tsx = fs.readFileSync(BUTTON_TSX_PATH, 'utf8');
  const typesTs = fs.readFileSync(BUTTON_TYPES_PATH, 'utf8');

  const types = parseUnionLiterals(typesTs, 'ButtonType');
  const sizes = parseUnionLiterals(typesTs, 'ButtonSize');

  const pressedIdx = tsx.indexOf("if (pressed === 'True')");
  const hoverIdx = tsx.indexOf("if (hover === 'True')");
  const defaultSwitchIdx = tsx.indexOf('switch (type)', hoverIdx + 1);
  const typeFnEndIdx = tsx.indexOf('const sizeClasses', defaultSwitchIdx);

  const pressedMap = pressedIdx >= 0 && hoverIdx > pressedIdx ? parseSwitchBlock(tsx.slice(pressedIdx, hoverIdx)) : {};
  const hoverMap = hoverIdx >= 0 && defaultSwitchIdx > hoverIdx ? parseSwitchBlock(tsx.slice(hoverIdx, defaultSwitchIdx)) : {};
  const defaultMap = defaultSwitchIdx >= 0 && typeFnEndIdx > defaultSwitchIdx ? parseSwitchBlock(tsx.slice(defaultSwitchIdx, typeFnEndIdx)) : {};

  const sizeClassesBlock = tsx.match(/const\s+sizeClasses[^=]*=\s*\{([\s\S]*?)\n\}/);
  const hoverClassesBlock = tsx.match(/const\s+hoverClasses[^=]*=\s*\{([\s\S]*?)\n\}/);
  const iconSizeClassesBlock = tsx.match(/const\s+iconSizeClasses[^=]*=\s*\{([\s\S]*?)\n\}/);

  const sizeClassMap = {};
  if (sizeClassesBlock) {
    for (const m of sizeClassesBlock[1].matchAll(/(\w+):\s*'([^']*)'/g)) {
      sizeClassMap[m[1]] = m[2];
    }
  }

  const hoverClassMap = {};
  if (hoverClassesBlock) {
    for (const s of sizes) {
      const m = hoverClassesBlock[1].match(new RegExp(`${s}:\\s*\\{[\\s\\S]*?True:\\s*'([^']*)'`));
      if (m) hoverClassMap[s] = m[1];
    }
  }

  const iconSizeClassMap = {};
  if (iconSizeClassesBlock) {
    for (const m of iconSizeClassesBlock[1].matchAll(/(\w+):\s*'([^']*)'/g)) {
      iconSizeClassMap[m[1]] = m[2];
    }
  }

  const defaultTextMatch = tsx.match(/Text\s*=\s*'([^']+)'/);
  const defaultLabel = defaultTextMatch ? defaultTextMatch[1] : 'ButtonText';
  const fontFamily = tsx.includes('font-palanquin') ? 'Palanquin' : 'Inter';

  const typeSpecs = {};
  for (const t of types) {
    const defTok = parseColorTokens(defaultMap[t] || '');
    const hovTok = parseColorTokens(hoverMap[t] || '');
    const prsTok = parseColorTokens(pressedMap[t] || '');
    typeSpecs[t] = {
      Default: {
        fillToken: defTok.bg,
        textToken: defTok.text || 'on-surface',
        strokeToken: defTok.border,
      },
      Hover: {
        fillToken: hovTok.bg,
        textToken: hovTok.text || defTok.text || 'on-surface',
        strokeToken: hovTok.border,
      },
      Pressed: {
        fillToken: prsTok.bg,
        textToken: prsTok.text || defTok.text || 'on-surface',
        strokeToken: prsTok.border,
      },
      Disabled: {
        fillToken: defTok.disabledBg,
        textToken: defTok.disabledText || 'on-surface-disabled',
        strokeToken: defTok.disabledBorder,
      },
    };
  }

  const sizeSpecs = {};
  for (const s of sizes) {
    sizeSpecs[s] = parseSizeEntry(sizeClassMap[s], hoverClassMap[s], iconSizeClassMap[s]);
  }

  const spec = {
    sourceFile: 'mamf-any-frontend/src/components/ui/button/Button.tsx',
    fontFamily,
    defaultLabel,
    types,
    sizes,
    states: ['Default', 'Hover', 'Pressed', 'Disabled'],
    typeSpecs,
    sizeSpecs,
  };

  const outDir = path.dirname(OUT_FILE);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const content = `// AUTO-GENERATED by scripts/syncMamfButtonSpec.js from mamf-any-frontend/src/components/ui/button/Button.tsx
// Do not edit manually — run \`npm run build\` after updating Button.tsx in mamf-any-frontend.

export interface MamfButtonStateStyle {
  fillToken: string | null;
  textToken: string;
  strokeToken: string | null;
}

export interface MamfButtonSizeSpec {
  gap: number;
  gapVar: string;
  paddingX: number;
  paddingXVar: string;
  height: number;
  cornerRadius: number;
  cornerRadiusVar: string;
  hoverRadius: number;
  hoverRadiusVar: string;
  fontSize: number;
  textStyleName: string;
  iconSize: number;
}

export interface MamfButtonSpec {
  sourceFile: string;
  fontFamily: string;
  defaultLabel: string;
  types: string[];
  sizes: string[];
  states: Array<'Default' | 'Hover' | 'Pressed' | 'Disabled'>;
  typeSpecs: Record<string, Record<'Default' | 'Hover' | 'Pressed' | 'Disabled', MamfButtonStateStyle>>;
  sizeSpecs: Record<string, MamfButtonSizeSpec>;
}

export const MAMF_BUTTON_SPEC: MamfButtonSpec = ${JSON.stringify(spec, null, 2)};
`;

  fs.writeFileSync(OUT_FILE, content, 'utf8');
  console.log(`[DS Sync] Synced Button spec from mamf-any-frontend (${types.length} types × ${sizes.length} sizes)`);
}

if (require.main === module) {
  syncMamfButtonSpec();
}

module.exports = { syncMamfButtonSpec };

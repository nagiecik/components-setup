const fs = require('fs');
const path = require('path');

const DEFAULT_MAMF_DIR = path.resolve(__dirname, '../../../win-Workspace/mamf/mamf-any-frontend');
const MAMF_DIR = process.env.MAMF_FRONTEND_DIR ? path.resolve(process.env.MAMF_FRONTEND_DIR) : DEFAULT_MAMF_DIR;
const DS_CSS_PATH = path.join(MAMF_DIR, 'src/design-system/theme/design-system.css');
const TRANSITIONS_PATH = path.join(MAMF_DIR, 'src/design-system/theme/transitions.ts');
const BUTTON_TSX_PATH = path.join(MAMF_DIR, 'src/components/ui/button/Button.tsx');

const UI_TARGETS = [
  { file: path.resolve(__dirname, '../ui.html'), forceDark: false },
  { file: path.resolve(__dirname, '../ui-generator.html'), forceDark: true },
];

const BUTTON_COLOR_KEYS = [
  'primary',
  'primary-hover',
  'primary-dark',
  'primary-disabled',
  'on-primary-default',
  'on-primary-disabled',
  'surface',
  'surface-subtle',
  'surface-popout',
  'surface-disabled',
  'on-surface',
  'on-surface-disabled',
  'layer-lower',
  'layer-low',
  'layer-base',
  'layer-higher',
  'outline-low',
  'outline-base',
  'outline-high',
  'error-default',
  'error-hover',
  'error-dark',
  'error-disabled',
  'on-error-default',
  'on-error-disabled',
];

function extractCssVarsFromBlock(blockText, keys) {
  const out = {};
  for (const key of keys) {
    const re = new RegExp(`--color-${key}\\s*:\\s*([^;]+);`);
    const m = blockText.match(re);
    if (m) out[key] = m[1].trim();
  }
  return out;
}

function extractTransitions() {
  let bezier = 'cubic-bezier(0.25, 1, 0.5, 1)';
  let durationMs = 700;
  if (fs.existsSync(TRANSITIONS_PATH)) {
    const src = fs.readFileSync(TRANSITIONS_PATH, 'utf8');
    const bMatch = src.match(/HOVER_BEZIER\s*=\s*'([^']+)'/);
    const dMatch = src.match(/HOVER_DURATION_MS\s*=\s*(\d+)/);
    if (bMatch) bezier = bMatch[1];
    if (dMatch) durationMs = parseInt(dMatch[1], 10) || 700;
  }
  return { bezier, durationMs };
}

function parseButtonStateTokens(tsx) {
  const pressedIdx = tsx.indexOf("if (pressed === 'True')");
  const hoverIdx = tsx.indexOf("if (hover === 'True')");
  const defaultSwitchIdx = tsx.indexOf('switch (type)', hoverIdx + 1);
  const typeFnEndIdx = tsx.indexOf('const sizeClasses', defaultSwitchIdx);

  const parseSwitch = (slice) => {
    const map = {};
    const re = /case\s+'([^']+)':\s*\n\s*return\s+'([^']*)'/g;
    let m;
    while ((m = re.exec(slice)) !== null) map[m[1]] = m[2];
    return map;
  };

  const parseTokens = (cls) => {
    const tokens = (cls || '').split(/\s+/).filter(Boolean);
    const res = { bg: null, text: null, border: null, disabledBg: null, disabledText: null, disabledBorder: null };
    for (const t of tokens) {
      if (t.startsWith('bg-')) res.bg = t.slice(3);
      else if (t.startsWith('text-')) res.text = t.slice(5);
      else if (t.startsWith('border-') && t !== 'border' && !/^border-\d/.test(t)) res.border = t.slice(7);
      else if (t.startsWith('disabled:bg-')) res.disabledBg = t.slice(12);
      else if (t.startsWith('disabled:text-')) res.disabledText = t.slice(14);
      else if (t.startsWith('disabled:border-')) res.disabledBorder = t.slice(16);
    }
    return res;
  };

  const pressedMap = pressedIdx >= 0 && hoverIdx > pressedIdx ? parseSwitch(tsx.slice(pressedIdx, hoverIdx)) : {};
  const hoverMap = hoverIdx >= 0 && defaultSwitchIdx > hoverIdx ? parseSwitch(tsx.slice(hoverIdx, defaultSwitchIdx)) : {};
  const defaultMap = defaultSwitchIdx >= 0 && typeFnEndIdx > defaultSwitchIdx ? parseSwitch(tsx.slice(defaultSwitchIdx, typeFnEndIdx)) : {};

  const out = {};
  for (const name of Object.keys(defaultMap)) {
    out[name.toLowerCase()] = {
      default: parseTokens(defaultMap[name]),
      hover: parseTokens(hoverMap[name]),
      pressed: parseTokens(pressedMap[name]),
    };
  }
  return out;
}

function buildVarLines(tokenMap) {
  return Object.entries(tokenMap)
    .map(([k, v]) => `      --ds-color-${k}: ${v};`)
    .join('\n');
}

function buildVariantCss(variantKey, spec) {
  const cls = `.ds-btn--${variantKey}`;
  const bg = (tok) => (tok ? `var(--ds-color-${tok})` : 'transparent');
  const txt = (tok) => (tok ? `var(--ds-color-${tok})` : 'inherit');
  const brd = (tok) => (tok ? `1px solid var(--ds-color-${tok})` : '1px solid transparent');

  return `
    ${cls} {
      background: ${bg(spec.default.bg)};
      color: ${txt(spec.default.text)};
      border: ${brd(spec.default.border)};
    }
    ${cls}:hover:not(:disabled) {
      background: ${bg(spec.hover.bg || spec.default.bg)};
      color: ${txt(spec.hover.text || spec.default.text)};
      border: ${brd(spec.hover.border || spec.default.border)};
    }
    ${cls}:active:not(:disabled) {
      background: ${bg(spec.pressed.bg || spec.hover.bg || spec.default.bg)};
      color: ${txt(spec.pressed.text || spec.default.text)};
      border: ${brd(spec.pressed.border || spec.default.border)};
    }
    ${cls}:disabled {
      background: ${bg(spec.default.disabledBg)};
      color: ${txt(spec.default.disabledText || 'on-surface-disabled')};
      border: ${brd(spec.default.disabledBorder)};
    }`;
}

function generateMamfUiStyleBlock(lightVars, darkVars, transitions, buttonVariants, forceDark) {
  const rootVarsBlock = forceDark
    ? `:root {\n${buildVarLines(darkVars)}\n      --ds-hover-bezier: ${transitions.bezier};\n      --ds-hover-duration: ${transitions.durationMs}ms;\n      --ds-radius-pill: 9999px;\n      --ds-radius-hover-xs: 8px;\n      --ds-radius-hover-sm: 12px;\n      --ds-radius-hover-base: 16px;\n    }`
    : `:root {\n${buildVarLines(lightVars)}\n      --ds-hover-bezier: ${transitions.bezier};\n      --ds-hover-duration: ${transitions.durationMs}ms;\n      --ds-radius-pill: 9999px;\n      --ds-radius-hover-xs: 8px;\n      --ds-radius-hover-sm: 12px;\n      --ds-radius-hover-base: 16px;\n    }\n    @media (prefers-color-scheme: dark) {\n      :root {\n${buildVarLines(darkVars)}\n      }\n    }`;

  const variantsCss = Object.entries(buttonVariants)
    .map(([k, spec]) => buildVariantCss(k, spec))
    .join('\n');

  return `<style id="mamf-ds-ui">
    /* AUTO-SYNCED from mamf-any-frontend (design-system.css + Button.tsx + transitions.ts) on npm run build */
    ${rootVarsBlock}

    .ds-btn {
      display: inline-flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 6px;
      font-family: inherit;
      font-weight: 600;
      line-height: 1;
      white-space: nowrap;
      border-radius: var(--ds-radius-pill);
      cursor: pointer;
      outline: none;
      text-decoration: none;
      box-sizing: border-box;
      transition: all var(--ds-hover-duration) var(--ds-hover-bezier);
    }
    .ds-btn:focus-visible {
      outline: 2px solid var(--ds-color-primary);
      outline-offset: 2px;
    }
    .ds-btn:active:not(:disabled) {
      transform: scale(0.95);
    }
    .ds-btn:disabled {
      cursor: not-allowed;
      pointer-events: none;
    }

    /* Compact plugin-scale + DS sizes with Shape Morph on hover */
    .ds-btn--xs {
      height: 28px;
      padding: 0 12px;
      font-size: 11px;
      gap: 6px;
    }
    .ds-btn--xs:hover:not(:disabled) {
      border-radius: var(--ds-radius-hover-xs);
    }
    .ds-btn--sm {
      height: 36px;
      padding: 0 16px;
      font-size: 12px;
      gap: 8px;
    }
    .ds-btn--sm:hover:not(:disabled) {
      border-radius: var(--ds-radius-hover-sm);
    }
    .ds-btn--base {
      height: 44px;
      padding: 0 20px;
      font-size: 13px;
      gap: 8px;
    }
    .ds-btn--base:hover:not(:disabled) {
      border-radius: var(--ds-radius-hover-base);
    }
    .ds-btn--lg {
      height: 52px;
      padding: 0 28px;
      font-size: 14px;
      gap: 10px;
    }
    .ds-btn--lg:hover:not(:disabled) {
      border-radius: var(--ds-radius-hover-base);
    }
    .ds-btn--full {
      width: 100%;
    }
${variantsCss}
  </style>`;
}

function syncMamfUiSystem() {
  if (!fs.existsSync(DS_CSS_PATH) || !fs.existsSync(BUTTON_TSX_PATH)) {
    console.log('[DS UI Sync] mamf-any-frontend not found — keeping existing embedded MAMF DS styles');
    return;
  }

  const dsCss = fs.readFileSync(DS_CSS_PATH, 'utf8');
  const darkIdx = dsCss.indexOf('.mode-dark,');
  const darkContrastIdx = dsCss.indexOf('.mode-dark-contrast,');
  const lightBlock = darkIdx > 0 ? dsCss.slice(0, darkIdx) : dsCss;
  const darkBlock = darkIdx > 0 ? dsCss.slice(darkIdx, darkContrastIdx > darkIdx ? darkContrastIdx : undefined) : dsCss;

  const lightVars = extractCssVarsFromBlock(lightBlock, BUTTON_COLOR_KEYS);
  const darkVars = extractCssVarsFromBlock(darkBlock, BUTTON_COLOR_KEYS);
  const transitions = extractTransitions();
  const buttonVariants = parseButtonStateTokens(fs.readFileSync(BUTTON_TSX_PATH, 'utf8'));

  let updatedCount = 0;
  for (const target of UI_TARGETS) {
    if (!fs.existsSync(target.file)) continue;
    const html = fs.readFileSync(target.file, 'utf8');
    const styleBlock = generateMamfUiStyleBlock(lightVars, darkVars, transitions, buttonVariants, target.forceDark);
    const existingRe = /<style id="mamf-ds-ui">[\s\S]*?<\/style>/;

    let nextHtml;
    if (existingRe.test(html)) {
      nextHtml = html.replace(existingRe, styleBlock);
    } else if (html.includes('</head>')) {
      nextHtml = html.replace('</head>', `  ${styleBlock}\n</head>`);
    } else {
      continue;
    }

    if (nextHtml !== html) {
      fs.writeFileSync(target.file, nextHtml, 'utf8');
      updatedCount++;
    }
  }

  console.log(
    `[DS UI Sync] Synced MAMF DS tokens & .ds-btn (${Object.keys(buttonVariants).length} variants) into plugin UI (${updatedCount} file(s) updated)`
  );
}

if (require.main === module) {
  syncMamfUiSystem();
}

module.exports = { syncMamfUiSystem };

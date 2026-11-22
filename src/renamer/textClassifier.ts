import { sanitizePascalCase } from '../utils/strings';
import { CACHED_VARIABLES_MAP, CACHED_STYLE_ID_TO_LABEL_MAP } from '../variables/autoBinder';
import {
  KNOWN_SEMANTIC_TEXT_LOOKUP,
  KNOWN_SEMANTIC_TEXT_ROLES,
  classifyTextAuthorIntent,
  isCleanCustomIdentifier,
  isNameDerivedFromCharacters,
  isVagueTextWorkingName,
  normalizeForComparison
} from './namingRules';

export { normalizeForComparison, isNameDerivedFromCharacters };

export const ALLOWED_TEXT_ROLES = new Set(KNOWN_SEMANTIC_TEXT_ROLES.map(r => r.toLowerCase()));

export function isAllowedTextRole(name: string): boolean {
  if (!name) return false;
  const trimmed = name.trim();
  if (isVagueTextWorkingName(trimmed)) return false;
  if (KNOWN_SEMANTIC_TEXT_LOOKUP.has(normalizeForComparison(trimmed))) return true;
  return isCleanCustomIdentifier(trimmed);
}

/**
 * Priority 1 Author Intent Lock for TEXT layers.
 * Returns normalized PascalCase role when the author explicitly assigned a semantic/domain name
 * (e.g. "Number", "StepNumber", "Price", "MonthlyTotal", "Title", "Label").
 */
export function getExistingSemanticRole(name: string, characters: string): string | null {
  const result = classifyTextAuthorIntent(name, characters);
  return result.intent === 'preserve' ? result.normalizedName : null;
}

export function isTimeOrDatePattern(text: string): boolean {
  if (!text) return false;
  const t = text.toLowerCase();
  if (/\b\d{1,2}:\d{2}(:\d{2})?(\s*(am|pm))?\b/i.test(t)) return true;
  if (/\b(dzis|dzisiaj|wczoraj|jutro|today|yesterday|tomorrow)\b/i.test(t)) return true;
  if (/\b\d+\s*(m|min|minut|minuty|godz|godzin|godziny|sek|sekund|dni|h|s|d)\s*(temu|ago)\b/i.test(t)) return true;
  if (/\b(teraz|przed chwila|just now|recently|chwile temu)\b/i.test(t)) return true;
  if (/\b\d{1,4}[\.\/\-]\d{1,2}[\.\/\-]\d{1,4}\b/.test(t)) return true;
  if (/\b(stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|wrzesnia|pazdziernika|listopada|grudnia)\b/i.test(t)) return true;
  if (/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december)\b/i.test(t)) return true;
  if (/\b(logowanie|zalogowano|logowani[ae]|login|last login|updated|zaktualizowano|utworzono|created|timestamp|data|godzina)\b/i.test(t)) return true;
  return false;
}

export function isPricePattern(text: string): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (trimmed.length > 24) return false;
  return /^([+-]?\s*(?:[$€£¥]|pln|usd|eur|gbp|chf)\s*\d[\d\s.,]*|\d[\d\s.,]*\s*(?:z[łl]|pln|usd|eur|gbp|chf|[$€£¥])(?:\s*\/\s*[a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ.]+)?)$/i.test(trimmed);
}

export function isPercentagePattern(text: string): boolean {
  if (!text) return false;
  return /^[+-]?\s*\d+(?:[.,]\d+)?\s*%$/.test(text.trim());
}

export function isStandaloneNumberPattern(text: string): boolean {
  if (!text) return false;
  return /^#?\d{1,4}\.?$/.test(text.trim());
}

export function isKeyValueStructure(text: string): boolean {
  if (!text) return false;
  if (/^https?:/i.test(text)) return false;
  return /^[^:\n\r]{2,30}:\s*.+$/i.test(text.trim());
}

export function isMutedColorOrStyle(fillTokenName: string, textStyleName: string): boolean {
  const f = (fillTokenName || '').toLowerCase();
  const s = (textStyleName || '').toLowerCase();
  return /muted|subtle|onsurfacevariant|variant|secondary|tertiary|disabled|placeholder/i.test(f) ||
         /muted|subtle|caption|small|helper/i.test(s);
}

export function getDeterministicTextFallback(item: {
  fontSize?: number | string;
  fontStyle?: string;
  textStyleName?: string;
  fillTokenName?: string;
  characters?: string;
}): string {
  const style = (item.textStyleName || '').toLowerCase();
  const fill = (item.fillTokenName || '').toLowerCase();
  const weight = (item.fontStyle || '').toLowerCase();
  const numSize = typeof item.fontSize === 'number' ? item.fontSize : 14;
  const chars = item.characters || '';

  if (isTimeOrDatePattern(chars)) {
    return 'Timestamp';
  }
  if (isPricePattern(chars)) {
    return 'Price';
  }
  if (isPercentagePattern(chars)) {
    return 'Percentage';
  }
  if (style.includes('display') || style.includes('headline') || numSize >= 20) {
    return 'Heading';
  }
  if (style.includes('title') || (numSize >= 16 && (weight.includes('bold') || weight.includes('medium') || weight.includes('semibold')))) {
    return 'Title';
  }
  if (style.includes('overline') || style.includes('eyebrow')) {
    return 'Overline';
  }
  if (style.includes('caption') || numSize <= 12 || isMutedColorOrStyle(fill, style)) {
    return 'Caption';
  }
  if (style.includes('label')) {
    return 'Label';
  }
  if (style.includes('body') || numSize >= 13) {
    return 'Description';
  }
  return 'Label';
}

export function guardContainerTextSiblingsDeduplication(
  items: Array<{
    node?: SceneNode;
    name: string;
    fontSize: number;
    fontStyle: string;
    textStyleName: string;
    isMuted?: boolean;
    locked?: boolean;
  }>
): void {
  const byName = new Map<string, typeof items>();
  for (const item of items) {
    const lower = item.name.toLowerCase();
    if (!byName.has(lower)) byName.set(lower, []);
    byName.get(lower)!.push(item);
  }

  for (const [nameLower, dupes] of byName.entries()) {
    if (dupes.length < 2) continue;

    // Never mutate Priority-1 author-locked siblings; keep locked ones first so only unlocked ones disambiguate
    dupes.sort((a, b) => {
      const aLocked = a.locked ? 1 : 0;
      const bLocked = b.locked ? 1 : 0;
      if (bLocked !== aLocked) return bLocked - aLocked;
      if (b.fontSize !== a.fontSize) return b.fontSize - a.fontSize;
      const bWeight = /bold|black|heavy|medium|semibold/i.test(b.fontStyle) ? 1 : 0;
      const aWeight = /bold|black|heavy|medium|semibold/i.test(a.fontStyle) ? 1 : 0;
      if (bWeight !== aWeight) return bWeight - aWeight;
      const bTitle = b.textStyleName.toLowerCase().includes('title') ? 1 : 0;
      const aTitle = a.textStyleName.toLowerCase().includes('title') ? 1 : 0;
      return bTitle - aTitle;
    });

    const assignIfUnlocked = (idx: number, nextName: string) => {
      if (dupes[idx] && !dupes[idx].locked) {
        dupes[idx].name = nextName;
      }
    };

    if (nameLower === 'caption') {
      assignIfUnlocked(
        0,
        dupes[0].textStyleName.toLowerCase().includes('title')
          ? 'Title'
          : (dupes[0].fontSize >= 16 ? 'Title' : 'Value')
      );
      assignIfUnlocked(1, 'Caption');
      if (dupes.length > 2) assignIfUnlocked(2, 'MetaText');
    } else if (nameLower === 'title') {
      assignIfUnlocked(0, 'Title');
      assignIfUnlocked(1, dupes[1].textStyleName.toLowerCase().includes('body') ? 'Description' : 'Subtitle');
      if (dupes.length > 2) assignIfUnlocked(2, 'Caption');
    } else if (nameLower === 'heading') {
      assignIfUnlocked(0, 'Heading');
      assignIfUnlocked(1, 'Subheading');
      if (dupes.length > 2) assignIfUnlocked(2, 'Description');
    } else if (nameLower === 'description' || nameLower === 'bodytext') {
      assignIfUnlocked(0, 'Description');
      assignIfUnlocked(1, dupes[1].isMuted ? 'Caption' : 'MetaText');
      if (dupes.length > 2) assignIfUnlocked(2, 'Footnote');
    } else if (nameLower === 'label') {
      assignIfUnlocked(0, 'Label');
      assignIfUnlocked(1, 'Value');
      if (dupes.length > 2) assignIfUnlocked(2, 'Caption');
    } else if (nameLower === 'value') {
      assignIfUnlocked(0, 'Value');
      assignIfUnlocked(1, 'Caption');
      if (dupes.length > 2) assignIfUnlocked(2, 'MetaText');
    } else if (nameLower === 'price') {
      assignIfUnlocked(0, 'Price');
      assignIfUnlocked(1, 'OldPrice');
      if (dupes.length > 2) assignIfUnlocked(2, 'Discount');
    } else if (nameLower === 'metatext') {
      assignIfUnlocked(0, 'MetaText');
      assignIfUnlocked(1, 'Caption');
    }
  }
}

export interface TextSiblingSnapshot {
  name: string;
  characters: string;
  fontSize: number;
  fontStyle: string;
  textStyleName: string;
  isMuted: boolean;
  isLocked?: boolean;
}

export function classifyTextLayerSemantic(item: {
  currentName?: string;
  characters?: string;
  fontSize?: number | string;
  fontStyle?: string;
  fontFamily?: string;
  textStyleName?: string;
  fillTokenName?: string;
  parentName?: string;
  parentLayoutMode?: 'HORIZONTAL' | 'VERTICAL' | 'NONE';
  siblingIndex?: number;
  totalSiblingTexts?: number;
  siblingTexts?: TextSiblingSnapshot[];
  componentPropertyName?: string;
  rootComponentName?: string;
  isLooseText?: boolean;
  hasInstanceSibling?: boolean;
  prevSiblingType?: string;
  nextSiblingType?: string;
  indexInParent?: number;
}): string {
  // PRIORITY 0: Icon font detection (Material Symbols / Icon text styles)
  const styleName = (item.textStyleName || '').toLowerCase();
  const fontFamily = (item.fontFamily || '').toLowerCase();
  const siblingIndex = typeof item.siblingIndex === 'number' ? item.siblingIndex : 0;
  const totalSiblings = typeof item.totalSiblingTexts === 'number' ? item.totalSiblingTexts : 1;
  const isIcon =
    styleName.startsWith('icon/') ||
    styleName.includes('/icon/') ||
    fontFamily.includes('material symbols') ||
    /material symbols/i.test(styleName);

  if (isIcon) {
    if (totalSiblings > 1) {
      if (siblingIndex === 0) return 'LeadingIcon';
      if (siblingIndex === totalSiblings - 1) return 'TrailingIcon';
    }
    return 'Icon';
  }

  // PRIORITY 1: Author Semantic Intent Lock (e.g. "Number", "StepNumber", "Price", "MonthlyTotal", "Title")
  if (item.currentName) {
    const existingRole = getExistingSemanticRole(item.currentName, item.characters || '');
    if (existingRole) {
      return existingRole;
    }
  }
  if (item.componentPropertyName) {
    const propPascal = sanitizePascalCase(item.componentPropertyName);
    const propRole = getExistingSemanticRole(propPascal, item.characters || '');
    if (propRole) {
      return propRole;
    }
  }

  const chars = (item.characters || '').trim();
  const charsLower = chars.toLowerCase();
  const parentName = (item.parentName || '').trim();
  const parentLower = parentName.toLowerCase();
  const rootCompName = (item.rootComponentName || '').trim();
  const rootLower = rootCompName.toLowerCase();
  const fillName = (item.fillTokenName || '').toLowerCase();
  const weight = (item.fontStyle || '').toLowerCase();
  const fontSize = typeof item.fontSize === 'number' ? item.fontSize : 14;
  const isLoose = Boolean(item.isLooseText || item.hasInstanceSibling);
  const prevType = item.prevSiblingType || '';
  const nextType = item.nextSiblingType || '';
  const indexInParent = typeof item.indexInParent === 'number' ? item.indexInParent : siblingIndex;

  const isMuted = isMutedColorOrStyle(fillName, styleName);
  const isSmall = fontSize <= 12 || /small|caption|footnote/i.test(styleName);
  const isUnderComponent =
    prevType === 'INSTANCE' ||
    prevType === 'FRAME' ||
    (indexInParent > 0 && (Boolean(item.hasInstanceSibling) || item.parentLayoutMode === 'VERTICAL'));
  const isAboveComponent =
    indexInParent === 0 &&
    (nextType === 'INSTANCE' || nextType === 'FRAME' || Boolean(item.hasInstanceSibling));

  const isDisplayOrHeadline = styleName.includes('display') || styleName.includes('headline');
  const isTitleStyle = styleName.includes('title');
  const isBodyStyle = styleName.includes('body');
  const isLabelStyle = styleName.includes('label');

  // PRIORITY 2: High-confidence semantic content & structural patterns
  if (/^\d+\s*[\/|\\]\s*\d+$/.test(chars) || parentLower.includes('counter') || (parentLower.includes('footer') && /^\d+/.test(chars))) {
    return 'CharacterCount';
  }
  if (/^(ctrl|cmd|⌘|shift|alt|opt|tab|esc|enter|return)(\+[a-z0-9]+)?$/i.test(chars) || /^(⌘[a-z0-9]|ctrl\s*\+\s*[a-z0-9])$/i.test(chars)) {
    return 'Shortcut';
  }
  if (parentLower.includes('lead') || parentLower.includes('prefix') || parentLower.includes('addon')) {
    if (/^(https?:\/\/|\/|\$|€|£|#)/i.test(chars)) return 'Prefix';
  }
  if (parentLower.includes('trail') || parentLower.includes('suffix') || parentLower.includes('unit') || parentLower.includes('addon')) {
    if (/^(\.com|\.pl|\.org|\.io|pln|usd|eur|kg|g|cm|m|km|px|%|\/h|\/s)$/i.test(chars)) return 'Suffix';
  }
  if (/^(https?:\/\/)/i.test(chars)) return 'Prefix';
  if (/^(\.com|\.pl|\.org|\.io)$/i.test(chars)) return 'Suffix';
  if (/^(pln|usd|eur|\$|€|kg|cm|%|px)$/i.test(chars)) {
    return parentLower.includes('trail') ? 'Suffix' : 'Prefix';
  }
  if (chars === '*' || charsLower === '(opcjonalne)' || charsLower === 'opcjonalne' || charsLower === '(optional)' || charsLower === 'optional') {
    return chars === '*' ? 'RequiredIndicator' : 'OptionalTag';
  }
  if (isPricePattern(chars)) {
    return 'Price';
  }
  if (isPercentagePattern(chars)) {
    return 'Percentage';
  }
  if (isStandaloneNumberPattern(chars)) {
    if (parentLower.includes('step') || rootLower.includes('step')) return 'StepNumber';
    if (parentLower.includes('badge') || parentLower.includes('number') || parentLower.includes('count') || parentLower.includes('indicator')) {
      return 'Number';
    }
    if (totalSiblings === 1 && fontSize <= 18) {
      return 'Number';
    }
  }
  if (rootLower.includes('button') || rootLower.includes('btn') || parentLower.includes('button') || parentLower.includes('btn')) {
    return 'ButtonText';
  }

  // Key: Value structure
  if (isKeyValueStructure(chars)) {
    if (isTimeOrDatePattern(chars)) {
      return 'Timestamp';
    }
    if (isUnderComponent || isMuted || isSmall) {
      return 'MetaText';
    }
    if (fontSize >= 15 || weight.includes('bold') || weight.includes('medium') || indexInParent === 0) {
      return 'StatusText';
    }
    return 'Value';
  }

  // PRIORITY 3: Relational hierarchy among UN-LOCKED text siblings inside the same container.
  // Excluding Priority-1 locked siblings ensures a locked "Number" never shifts "Title"+"Description" into a triplet!
  if (item.siblingTexts && item.siblingTexts.length >= 2) {
    const unlockedEntries: Array<{ origIndex: number; snap: TextSiblingSnapshot }> = [];
    for (let i = 0; i < item.siblingTexts.length; i++) {
      const s = item.siblingTexts[i];
      const sLocked = typeof s.isLocked === 'boolean'
        ? s.isLocked
        : Boolean(getExistingSemanticRole(s.name, s.characters));
      if (!sLocked || i === siblingIndex) {
        unlockedEntries.push({ origIndex: i, snap: s });
      }
    }

    const relIdx = unlockedEntries.findIndex(e => e.origIndex === siblingIndex);
    const unlockedCount = unlockedEntries.length;

    if (relIdx !== -1 && unlockedCount === 2) {
      const top = unlockedEntries[0].snap;
      const bot = unlockedEntries[1].snap;
      const isTop = relIdx === 0;

      // Case 1: Upper smaller/lighter, Lower larger/heavier/Title
      if (top.fontSize < bot.fontSize || (!top.textStyleName.toLowerCase().includes('title') && bot.textStyleName.toLowerCase().includes('title'))) {
        if (isTop) {
          if (top.textStyleName.toLowerCase().includes('overline') || top.textStyleName.toLowerCase().includes('eyebrow')) {
            return 'Eyebrow';
          }
          return top.textStyleName.toLowerCase().includes('label') ? 'Label' : 'Caption';
        }
        return 'Title';
      }

      // Case 2: Upper larger/Title, Lower smaller/Body/Label
      if (top.fontSize > bot.fontSize || (top.textStyleName.toLowerCase().includes('title') && !bot.textStyleName.toLowerCase().includes('title'))) {
        if (isTop) {
          return top.textStyleName.toLowerCase().includes('display') || top.textStyleName.toLowerCase().includes('headline')
            ? 'Heading'
            : 'Title';
        }
        if (bot.textStyleName.toLowerCase().includes('body') || (bot.characters && bot.characters.length > 30)) {
          return 'Description';
        }
        if (bot.textStyleName.toLowerCase().includes('subtitle') || bot.textStyleName.toLowerCase().includes('label')) {
          return 'Subtitle';
        }
        return bot.isMuted ? 'Caption' : 'Description';
      }

      // Case 3: Same fontSize, different weight or emphasis
      if (top.fontSize === bot.fontSize) {
        const topIsHeavier = /bold|black|heavy|medium|semibold/i.test(top.fontStyle);
        const botIsHeavier = /bold|black|heavy|medium|semibold/i.test(bot.fontStyle);
        if (topIsHeavier && !botIsHeavier) {
          return isTop ? 'Title' : (bot.isMuted ? 'Caption' : 'Description');
        }
        if (!topIsHeavier && botIsHeavier) {
          return isTop ? (top.isMuted ? 'Caption' : 'Label') : 'Value';
        }
        if (top.isMuted && !bot.isMuted) {
          return isTop ? 'Caption' : 'Value';
        }
        if (!top.isMuted && bot.isMuted) {
          return isTop ? 'Title' : 'Caption';
        }
      }
    }

    if (relIdx !== -1 && unlockedCount === 3) {
      if (relIdx === 0) return 'Eyebrow';
      if (relIdx === 1) return 'Title';
      return 'Description';
    }
  }

  // PRIORITY 4: Direct mapping from assigned Text Style
  if (isDisplayOrHeadline) {
    return 'Heading';
  }
  if (isTitleStyle) {
    return (siblingIndex > 0 && (parentLower.includes('stack') || parentLower.includes('heading') || parentLower.includes('header')))
      ? 'Subtitle'
      : 'Title';
  }
  if (isBodyStyle) {
    return (parentLower.includes('title') || parentLower.includes('header') || isUnderComponent) ? 'Description' : 'BodyText';
  }
  if (styleName.includes('overline') || styleName.includes('eyebrow')) {
    return 'Overline';
  }
  if (isLabelStyle) {
    if (isAboveComponent || siblingIndex === 0) return 'Label';
    return isUnderComponent ? 'Caption' : 'Label';
  }

  // PRIORITY 5: Positional, Component & Parent Context
  if (!isTitleStyle && !isDisplayOrHeadline) {
    if (isTimeOrDatePattern(chars)) {
      return 'Timestamp';
    }
    if (isUnderComponent) {
      if (
        parentLower.includes('input') ||
        parentLower.includes('field') ||
        parentLower.includes('form') ||
        rootLower.includes('input') ||
        rootLower.includes('textarea') ||
        /help|hint|opis|err/i.test(charsLower)
      ) {
        return 'HelperText';
      }
      return isSmall || isMuted ? 'Caption' : 'MetaText';
    }
  }

  if (isAboveComponent || (isLoose && indexInParent === 0 && item.parentLayoutMode === 'VERTICAL')) {
    if (fontSize >= 16) {
      return fontSize >= 20 ? 'SectionTitle' : 'Title';
    }
    if (isSmall || styleName.includes('overline') || /overline/i.test(charsLower)) {
      return 'Overline';
    }
    return 'Label';
  }

  if (isTimeOrDatePattern(chars)) {
    return 'Timestamp';
  }

  if (rootLower.includes('input') || rootLower.includes('textarea') || rootLower.includes('select') || rootLower.includes('field') || rootLower.includes('combobox')) {
    if (parentLower.includes('label')) return 'Label';
    if (parentLower.includes('desc') || parentLower.includes('helper') || parentLower.includes('error') || parentLower.includes('hint')) return 'HelperText';
    if (parentLower.includes('footer') && /^\d+/.test(chars)) return 'CharacterCount';
    return 'Value';
  }

  if (parentLower.includes('label') || parentLower === 'fieldlabel') {
    return 'Label';
  }
  if (parentLower.includes('desc') || parentLower.includes('helper') || parentLower.includes('error') || parentLower.includes('hint') || parentLower.includes('message')) {
    return 'HelperText';
  }
  if (rootLower.includes('badge') || rootLower.includes('tag') || rootLower.includes('chip') || parentLower.includes('badge') || parentLower.includes('tag') || parentLower.includes('chip')) {
    return 'BadgeText';
  }
  if (parentLower.includes('titlerow') || parentLower.includes('headerrow') || parentLower.includes('headergroup') || parentLower.includes('titlegroup') || parentLower === 'header') {
    return 'Title';
  }

  if (totalSiblings === 3) {
    if (siblingIndex === 0) return 'Eyebrow';
    if (siblingIndex === 1) return 'Title';
    return 'Description';
  }
  if (totalSiblings === 2) {
    return siblingIndex === 0 ? 'Title' : 'Description';
  }

  if (rootLower.includes('datapoint') || rootLower.includes('stat') || rootLower.includes('metric') || parentLower.includes('metric') || parentLower.includes('stat') || parentLower.includes('keyvalue')) {
    if (fontSize > 16 || weight.includes('bold') || weight.includes('medium') || /^\d+/.test(chars)) {
      return 'Value';
    }
    return 'Label';
  }

  return getDeterministicTextFallback(item);
}

export async function getNodeFillTokenName(node: TextNode): Promise<string> {
  const syncVal = getNodeFillTokenNameSync(node);
  if (syncVal) return syncVal;
  try {
    if (node.boundVariables && (node.boundVariables as any).fills) {
      const boundFills = (node.boundVariables as any).fills;
      if (Array.isArray(boundFills) && boundFills.length > 0 && boundFills[0]?.id) {
        const varId = boundFills[0].id;
        const variable = await figma.variables.getVariableByIdAsync(varId).catch(() => null);
        if (variable) {
          CACHED_VARIABLES_MAP.set(variable.id, variable);
          return variable.name;
        }
      }
    }
    if (node.fills && Array.isArray(node.fills) && node.fills.length > 0) {
      const firstPaint = node.fills[0];
      if (firstPaint && typeof firstPaint === 'object' && (firstPaint as any).boundVariables?.color) {
        const colorVar = (firstPaint as any).boundVariables.color;
        const varId = colorVar.id;
        if (varId) {
          const variable = await figma.variables.getVariableByIdAsync(varId).catch(() => null);
          if (variable) {
            CACHED_VARIABLES_MAP.set(variable.id, variable);
            return variable.name;
          }
        }
      }
    }
    if (typeof (node as any).fillStyleId === 'string' && (node as any).fillStyleId) {
      const style = await figma.getStyleByIdAsync((node as any).fillStyleId).catch(() => null);
      if (style) return style.name;
    }
  } catch (_) {}
  return '';
}

export function getNodeFillTokenNameSync(node: TextNode): string {
  try {
    if (node.boundVariables && (node.boundVariables as any).fills) {
      const boundFills = (node.boundVariables as any).fills;
      if (Array.isArray(boundFills) && boundFills.length > 0 && boundFills[0]?.id) {
        const varId = boundFills[0].id;
        const cached = CACHED_VARIABLES_MAP.get(varId);
        if (cached) return cached.name;
        const v = (figma.variables as any).getVariableById(varId);
        if (v) return v.name;
      }
    }
    if (node.fills && Array.isArray(node.fills) && node.fills.length > 0) {
      const firstPaint = node.fills[0];
      if (firstPaint && typeof firstPaint === 'object' && (firstPaint as any).boundVariables?.color) {
        const colorVar = (firstPaint as any).boundVariables.color;
        if (colorVar.id) {
          const cached = CACHED_VARIABLES_MAP.get(colorVar.id);
          if (cached) return cached.name;
          const v = (figma.variables as any).getVariableById(colorVar.id);
          if (v) return v.name;
        }
      }
    }
    if (typeof (node as any).fillStyleId === 'string' && (node as any).fillStyleId) {
      const s = figma.getStyleById((node as any).fillStyleId);
      if (s) return s.name;
    }
  } catch (_) {}
  return '';
}

export function classifyTextNodeDirectly(txt: TextNode, resolvedParentName?: string, rootComponentName?: string): string {
  let textStyleName = '';
  if (typeof txt.textStyleId === 'string' && txt.textStyleId) {
    textStyleName = CACHED_STYLE_ID_TO_LABEL_MAP.get(txt.textStyleId) || '';
    if (!textStyleName) {
      try {
        const style = figma.getStyleById(txt.textStyleId);
        if (style) textStyleName = style.description ? `${style.name} ${style.description}` : style.name;
      } catch (_) {}
    }
  }

  const fillTokenName = getNodeFillTokenNameSync(txt);

  const parent = txt.parent;
  const parentName = resolvedParentName || (parent ? (parent.name || '') : '');
  const parentLayoutMode = (parent && 'layoutMode' in parent) ? (parent.layoutMode as 'HORIZONTAL' | 'VERTICAL' | 'NONE') : 'NONE';
  const parentChildren = parent && 'children' in parent && Array.isArray(parent.children) ? parent.children : [];
  const indexInParent = parentChildren.indexOf(txt);
  const hasInstanceSibling = parentChildren.some(c => c !== txt && c.type === 'INSTANCE');
  const isLooseText = parentChildren.some(c => c !== txt && c.type !== 'TEXT');
  const prevSibling = indexInParent > 0 ? parentChildren[indexInParent - 1] : null;
  const nextSibling = indexInParent >= 0 && indexInParent < parentChildren.length - 1 ? parentChildren[indexInParent + 1] : null;
  const prevSiblingType = prevSibling ? prevSibling.type : '';
  const nextSiblingType = nextSibling ? nextSibling.type : '';

  const textSiblings = parentChildren.filter(c => c.type === 'TEXT') as TextNode[];
  let siblingIndex = textSiblings.indexOf(txt);
  if (siblingIndex < 0) siblingIndex = 0;
  const totalSiblingTexts = textSiblings.length || 1;

  const siblingTexts: TextSiblingSnapshot[] = textSiblings.map(s => {
    let sStyle = '';
    if (typeof s.textStyleId === 'string' && s.textStyleId) {
      sStyle = CACHED_STYLE_ID_TO_LABEL_MAP.get(s.textStyleId) || '';
      if (!sStyle) {
        try {
          const st = figma.getStyleById(s.textStyleId);
          if (st) sStyle = st.description ? `${st.name} ${st.description}` : st.name;
        } catch (_) {}
      }
    }
    const sFill = getNodeFillTokenNameSync(s);
    const sWeight = (s.fontName && typeof s.fontName === 'object' && 'style' in s.fontName)
      ? (s.fontName as FontName).style
      : '';
    return {
      name: s.name || '',
      characters: s.characters || '',
      fontSize: typeof s.fontSize === 'number' ? s.fontSize : 14,
      fontStyle: sWeight,
      textStyleName: sStyle,
      isMuted: isMutedColorOrStyle(sFill, sStyle),
      isLocked: Boolean(getExistingSemanticRole(s.name || '', s.characters || ''))
    };
  });

  let componentPropertyName = '';
  if (txt.componentPropertyReferences && typeof txt.componentPropertyReferences === 'object') {
    const charRef = (txt.componentPropertyReferences as any).characters;
    if (charRef && typeof charRef === 'string') {
      const rawProp = charRef.split('#')[0].trim();
      if (rawProp) {
        componentPropertyName = sanitizePascalCase(rawProp);
      }
    }
  }

  const fontStyle = (txt.fontName && typeof txt.fontName === 'object' && 'style' in txt.fontName)
    ? (txt.fontName as FontName).style
    : '';
  const fontFamily = (txt.fontName && typeof txt.fontName === 'object' && 'family' in txt.fontName)
    ? (txt.fontName as FontName).family
    : '';

  return classifyTextLayerSemantic({
    currentName: txt.name || '',
    characters: txt.characters || '',
    fontSize: typeof txt.fontSize === 'number' ? txt.fontSize : 14,
    fontStyle,
    fontFamily,
    textStyleName,
    fillTokenName,
    parentName,
    parentLayoutMode,
    siblingIndex,
    totalSiblingTexts,
    siblingTexts,
    componentPropertyName,
    rootComponentName: rootComponentName || '',
    isLooseText,
    hasInstanceSibling,
    prevSiblingType,
    nextSiblingType,
    indexInParent
  });
}

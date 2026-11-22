import { AuthorNamingIntent } from '../types/renamer';
import { isIgnoredName } from '../utils/nodes';
import { sanitizePascalCase, toPascalCase } from '../utils/strings';

/**
 * Unified Design System & Dev Handoff Layer Naming Rules.
 *
 * Priority Model:
 *   P0 - Immutable boundaries (Root, Variant, Instance, Slot, System/Ignored/Locked)
 *   P1 - Author Semantic Intent Lock (e.g. Number, StepNumber, Price, MonthlyTotal, CardHeader)
 *   P2 - Vague / Working Name Upgrade (e.g. Content, Container, Box, Wrapper, Frame 12, Zawartosc)
 *   P3 - Hierarchy, Landmarks, Nesting & Cascading (Parent -> Child context, anti-redundancy, no ancestor echo)
 *   P4 - Homogeneous Collections (.map() -> CardGrid, CardList, ButtonGroup, BadgeGroup, FieldGroup, TabList, StepList, ItemList/Group)
 *   P5 - Typography & Relational Sibling Contrast (un-locked siblings only)
 *   P6 - Output Safety Invariant (never emit IGNORED_KEYWORDS like Wrapper/Backdrop/BG or accidental Slot names)
 */

export const KNOWN_SEMANTIC_TEXT_ROLES: string[] = [
  // Typography & editorial hierarchy
  'Display', 'Headline', 'Heading', 'Subheading', 'Title', 'Subtitle',
  'SectionTitle', 'CardTitle', 'ModalTitle', 'DialogTitle', 'AlertTitle',
  'Eyebrow', 'Overline', 'Kicker', 'Lead', 'Description', 'Summary',
  'Excerpt', 'Body', 'BodyText', 'Caption', 'Footnote', 'Note', 'Quote', 'Microcopy',

  // Numeric, counters, pricing & metrics
  'Number', 'StepNumber', 'PageNumber', 'ItemNumber', 'OrderNumber',
  'PolicyNumber', 'PhoneNumber', 'AccountNumber', 'CardNumber',
  'Index', 'Rank', 'Count', 'Counter', 'BadgeCount', 'CharacterCount',
  'Price', 'OldPrice', 'SalePrice', 'OriginalPrice', 'MonthlyPrice', 'AnnualPrice',
  'Amount', 'Total', 'Subtotal', 'Tax', 'Fee', 'Discount', 'Savings',
  'Currency', 'Percentage', 'Percent', 'Rate', 'Score', 'Rating',
  'Metric', 'MetricValue', 'MetricLabel', 'Stat', 'StatValue', 'StatLabel',
  'Quantity', 'Qty', 'Unit', 'Delta', 'Trend', 'Balance', 'Limit',

  // Forms, controls & interactive labels
  'Label', 'FieldLabel', 'Value', 'InputValue', 'Placeholder',
  'HelperText', 'Hint', 'ErrorMessage', 'ErrorText', 'WarningText',
  'SuccessText', 'InfoText', 'ValidationMessage',
  'RequiredIndicator', 'OptionalTag', 'Prefix', 'Suffix',
  'ButtonText', 'ButtonLabel', 'ActionLabel', 'LinkText', 'Link',
  'TabLabel', 'NavLabel', 'StepLabel', 'OptionLabel', 'MenuLabel',
  'TooltipText', 'BreadcrumbLabel',

  // Metadata, status, tags & identity
  'MetaText', 'Metadata', 'Status', 'StatusText', 'BadgeText', 'BadgeLabel',
  'Tag', 'TagLabel', 'Category', 'Timestamp', 'Date', 'Time', 'DateTime',
  'Duration', 'Period', 'Schedule', 'DueDate', 'Shortcut', 'Key', 'Code',
  'Version', 'Author', 'Name', 'FullName', 'FirstName', 'LastName',
  'Username', 'Handle', 'Initials', 'Role', 'Company', 'Department',
  'Email', 'Phone', 'Address', 'Location', 'Url', 'Domain', 'Source',
  'Channel', 'Message', 'AlertDescription', 'NotificationText',

  // Icon fonts (Material Symbols / Icon styles)
  'Icon', 'LeadingIcon', 'TrailingIcon'
];

export const KNOWN_SEMANTIC_TEXT_LOOKUP = new Map<string, string>(
  KNOWN_SEMANTIC_TEXT_ROLES.map(role => [role.toLowerCase(), role])
);

/**
 * Curated dev-friendly semantic container roles (React / Tailwind / Figma Dev Mode).
 * Deliberately EXCLUDES vague placeholders ("Content", "Container", "Box", "Wrapper", "Stack", "Row")
 * and system-ignored keywords ("Wrapper", "IconWrapper", "MediaWrapper", "Backdrop", "BG").
 */
export const KNOWN_SEMANTIC_FRAME_ROLES: string[] = [
  // Top-level structural landmarks
  'Header', 'Subheader', 'Body', 'Footer', 'Sidebar', 'Aside', 'Main', 'Hero',
  'Toolbar', 'TopBar', 'BottomBar', 'AppBar', 'NavBar',
  'Breadcrumb', 'Pagination', 'Stepper', 'Accordion', 'Drawer', 'Banner', 'Alert', 'Toast', 'Popover', 'Tooltip',
  'ModalHeader', 'ModalBody', 'ModalFooter',
  'CardHeader', 'CardBody', 'CardFooter',
  'DialogHeader', 'DialogBody', 'DialogFooter',

  // Semantic content & layout groups
  'HeadingGroup', 'TitleGroup', 'HeaderRow', 'HeaderGroup', 'TitleRow',
  'TextStack', 'TextGroup', 'CopyGroup', 'TextRow', 'InlineTextRow',
  'FooterRow', 'MetaRow', 'MetaGroup', 'InfoRow', 'InfoGroup',
  'DetailRow', 'Details', 'DetailsGroup', 'Summary', 'SummaryRow',
  'KeyValueRow', 'SplitRow', 'MainRow', 'MainGroup',
  'PriceGroup', 'MetricGroup', 'StatGroup', 'ValueGroup',
  'AuthorRow', 'UserInfo', 'ProfileHeader',
  'FieldLabel', 'FieldDescription', 'FieldHeader', 'FieldFooter', 'FieldRow', 'FieldGroup', 'FieldControl',
  'InputBox', 'InputRow', 'InputGroup', 'FormActions', 'FormFields',
  'SearchBar', 'FilterBar', 'SortBar',
  'LeadingGroup', 'TrailingGroup', 'Leading', 'Trailing',
  'PrefixFrame', 'SuffixFrame', 'Addon', 'LeadingAddon', 'TrailingAddon',

  // Actions & navigation
  'Actions', 'ActionBar', 'ActionRow', 'ActionGroup', 'HeaderActions', 'FooterActions',
  'ButtonGroup', 'Controls', 'ControlGroup', 'LinkGroup',
  'NavList', 'NavGroup', 'MenuList', 'TabList', 'TabGroup', 'StepList', 'StepsGroup', 'BreadcrumbList',

  // Homogeneous repeating collections (.map() loops)
  'CardGroup', 'CardList', 'CardGrid',
  'ItemGroup', 'ItemList', 'ItemGrid',
  'BadgeGroup', 'TagGroup', 'ChipGroup', 'AvatarGroup',
  'MediaGrid', 'OptionList', 'FeatureList',
  'IndicatorsRow', 'MarkersRow',

  // Media, badges & visual primitives
  'Media', 'MediaFrame', 'ImageFrame', 'Thumbnail', 'Avatar', 'AvatarFrame', 'Logo', 'BrandMark',
  'IconFrame', 'LeadingIconFrame', 'TrailingIconFrame',
  'Badge', 'BadgeFrame', 'NumberBadge', 'StepBadge', 'CountBadge', 'IconBadge', 'Pill', 'Chip',
  'LabelFrame', 'TextContainer', 'NumberContainer', 'TitleContainer', 'LabelContainer', 'ControlContainer',
  'Indicator', 'StepIndicator', 'Divider', 'Separator',
  'Track', 'ProgressBar', 'Fill', 'Bar', 'Thumb', 'Handle', 'Marker', 'Dot', 'StepItem',
  'Surface', 'Overlay', 'PlaceholderBox',
  'CheckboxFrame', 'RadioFrame', 'SwitchTrack'
];

export const LAYOUT_FALLBACK_FRAME_NAMES = new Set<string>([
  'columnstack', 'rowstack'
]);

export const KNOWN_SEMANTIC_FRAME_LOOKUP = new Map<string, string>(
  KNOWN_SEMANTIC_FRAME_ROLES.map(role => [role.toLowerCase(), role])
);

/**
 * Vague or default working frame names that MUST ALWAYS be upgraded to dev-friendly semantic names.
 * Critically includes "Content" and its vague compounds ("MainContent", "ContentBox", etc.)!
 */
export const VAGUE_WORKING_FRAME_NAMES = new Set<string>([
  'content', 'contents', 'maincontent', 'innercontent', 'bodycontent', 'cardcontent',
  'modalcontent', 'dialogcontent', 'itemcontent', 'textcontent', 'framecontent',
  'contentbox', 'contentarea', 'contentcontainer', 'contentwrapper', 'contentstack',
  'contentrow', 'contentgroup', 'contentframe', 'contentblock', 'contentholder',
  'container', 'containers', 'containerstack', 'containerrow', 'containerbox',
  'wrapper', 'wrap', 'rowwrapper', 'iconwrapper', 'mediawrapper', 'leadingiconwrapper', 'trailingiconwrapper',
  'box', 'holder', 'inner', 'outer', 'block', 'area', 'part', 'thing', 'div', 'span',
  'section', 'layout', 'autolayout', 'flex', 'grid', 'row', 'col', 'column', 'stack',
  'frame', 'group', 'groupcontainer', 'layer', 'element', 'item', 'items', 'node',
  'left', 'right', 'top', 'bottom', 'center', 'middle', 'side', 'leftside', 'rightside',
  'data', 'info', 'stuff', 'misc', 'new', 'temp', 'tmp', 'test', 'untitled', 'draft', 'copy',
  'rectangle', 'vector', 'ellipse', 'line', 'star', 'polygon', 'shape',
  // Common Polish working placeholder names
  'zawartosc', 'tresc', 'kontener', 'ramka', 'grupa', 'sekcja', 'blok', 'obszar',
  'element', 'gora', 'dol', 'lewa', 'prawa', 'srodek', 'tekst', 'napis', 'kopia', 'warstwa'
]);

/**
 * Vague or default text layer names that should be replaced by semantic classification.
 */
export const VAGUE_WORKING_TEXT_NAMES = new Set<string>([
  'text', 'txt', 'copy', 'content', 'string', 'lorem', 'loremipsum',
  'sample', 'sampletext', 'dummy', 'dummytext', 'paragraph', 'words',
  'info', 'data', 'item', 'element', 'layer', 'frame', 'group',
  'new', 'temp', 'tmp', 'test', 'untitled', 'draft',
  'tekst', 'napis', 'tresc', 'kopia', 'warstwa'
]);

/**
 * Frame names that must NEVER be emitted as final output by Fast or AI naming.
 */
export const BANNED_OUTPUT_FRAME_NAMES = new Set<string>([
  'content', 'contents', 'maincontent', 'innercontent', 'contentbox', 'contentarea',
  'contentcontainer', 'contentwrapper', 'contentstack', 'contentrow',
  'container', 'containerstack', 'containerrow',
  'wrapper', 'rowwrapper', 'iconwrapper', 'mediawrapper', 'leadingiconwrapper', 'trailingiconwrapper',
  'box', 'div', 'span', 'stack', 'row', 'column', 'col', 'frame', 'group',
  'layer', 'element', 'inner', 'outer', 'holder', 'block', 'area', 'backdrop'
]);

export function normalizeForComparison(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'l')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Checks if a name is a Figma default or vague working name (e.g. "Frame 12", "Content", "Box 2").
 */
export function isVagueFrameWorkingName(name: string): boolean {
  if (!name) return true;
  const trimmed = name.trim();
  if (!trimmed) return true;

  const norm = normalizeForComparison(trimmed);
  if (!norm) return true;
  if (VAGUE_WORKING_FRAME_NAMES.has(norm)) return true;

  // Strip trailing digits/indices (e.g. "Frame 12", "Content 2", "Section 3", "Box_1")
  const withoutTrailingDigits = norm.replace(/\d+$/, '');
  if (withoutTrailingDigits && VAGUE_WORKING_FRAME_NAMES.has(withoutTrailingDigits)) {
    return true;
  }

  if (/^(frame|group|rectangle|vector|ellipse|line|star|polygon|auto\s*layout|container|content|box|wrapper|div|element|stack|row|column|col|section|block|layer|copy)[\s\d_#-]*$/i.test(trimmed)) {
    return true;
  }

  return false;
}

export function isVagueTextWorkingName(name: string): boolean {
  if (!name) return true;
  const trimmed = name.trim();
  if (!trimmed) return true;

  const norm = normalizeForComparison(trimmed);
  if (!norm) return true;
  if (VAGUE_WORKING_TEXT_NAMES.has(norm)) return true;

  const withoutTrailingDigits = norm.replace(/\d+$/, '');
  if (withoutTrailingDigits && VAGUE_WORKING_TEXT_NAMES.has(withoutTrailingDigits)) {
    return true;
  }

  return false;
}

/**
 * Checks whether a text layer's name is just Figma's automatic copy of its text characters.
 */
export function isNameDerivedFromCharacters(nodeName: string, characters: string): boolean {
  if (!nodeName || !characters) return false;
  const normName = normalizeForComparison(nodeName);
  const normChars = normalizeForComparison(characters);
  if (!normName || !normChars) return false;

  // If the name is a known semantic role (e.g. "Title", "Number", "Label") and text isn't a long sentence starting with it,
  // treat it as intentional rather than auto-derived.
  if (KNOWN_SEMANTIC_TEXT_LOOKUP.has(normName)) {
    const trimmedChars = characters.trim().toLowerCase();
    if (trimmedChars.length <= 30) {
      return false;
    }
  }

  if (normName === normChars) return true;
  if (normName.length >= 3 && normChars.startsWith(normName)) return true;
  if (normChars.length >= 3 && normName.startsWith(normChars)) return true;

  return false;
}

/**
 * Checks if a raw author-provided string looks like a clean, deliberate English semantic identifier
 * (1-3 words, ASCII letters/digits, no sentence punctuation, not purely numeric).
 */
export function isCleanCustomIdentifier(rawName: string): boolean {
  if (!rawName) return false;
  const trimmed = rawName.trim();
  if (trimmed.length < 2 || trimmed.length > 32) return false;

  // Reject non-ASCII (e.g. Polish diacritics -> upgrade to clean English DS names)
  if (/[^\x20-\x7E]/.test(trimmed)) return false;

  // Reject sentence punctuation, slashes, colons, currency, parens, etc.
  if (/[^a-zA-Z0-9\s_-]/.test(trimmed)) return false;

  // Reject starting with a digit or ending with an arbitrary copy index like "Card 2" / "Header 1"
  if (/^\d/.test(trimmed)) return false;
  if (/[\s_-]\d+$/.test(trimmed)) return false;

  // Split camelCase / spaces / hyphens / underscores into words and check word count (1 to 3 words)
  const words = trimmed
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[\s_-]+/)
    .filter(Boolean);

  if (words.length === 0 || words.length > 3) return false;

  const pascal = sanitizePascalCase(trimmed);
  if (!pascal || pascal.length < 2 || pascal.length > 28) return false;

  return true;
}

/**
 * Safety Invariant: generated non-slot frame names must NEVER collide with
 * IGNORED_KEYWORDS (wrapper, backdrop, bg, glass, bezel, statusbar...) or Slot detection.
 */
export function isSafeGeneratedFrameName(name: string, allowSlot: boolean = false): boolean {
  if (!name) return false;
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 28) return false;

  const lower = trimmed.toLowerCase();
  if (BANNED_OUTPUT_FRAME_NAMES.has(lower)) return false;
  if (!allowSlot && lower.includes('slot')) return false;
  if (isIgnoredName(trimmed)) return false;

  return true;
}

/**
 * Priority 1 Intent Detector for TEXT layers.
 * Distinguishes:
 *   - 'preserve': explicit author semantic role (e.g. "Number", "StepNumber", "Price", "MonthlyTotal")
 *   - 'upgrade': vague placeholder (e.g. "Text", "Content", "Copy", "Lorem")
 *   - 'default': Figma auto-named from literal characters or unstructured string
 */
export function classifyTextAuthorIntent(
  rawName: string,
  characters: string
): { intent: AuthorNamingIntent; normalizedName: string | null } {
  const trimmed = (rawName || '').trim();
  if (!trimmed) {
    return { intent: 'default', normalizedName: null };
  }

  if (isVagueTextWorkingName(trimmed)) {
    return { intent: 'upgrade', normalizedName: null };
  }

  const norm = normalizeForComparison(trimmed);

  // 1. Exact match against curated Design System & domain text roles (e.g. "Number", "number", "step_number" -> "StepNumber")
  const knownRole = KNOWN_SEMANTIC_TEXT_LOOKUP.get(norm);
  if (knownRole) {
    const charsLower = (characters || '').trim().toLowerCase();
    // Guard: if characters is a long sentence literally starting with that word (e.g. "Title of this policy is..."),
    // Figma may have auto-truncated the layer name to that first word.
    if (charsLower.length > 30 && charsLower.startsWith(trimmed.toLowerCase())) {
      return { intent: 'default', normalizedName: null };
    }
    return { intent: 'preserve', normalizedName: knownRole };
  }

  // 2. If derived from literal text characters, it's Figma auto-naming, not author intent.
  if (isNameDerivedFromCharacters(trimmed, characters)) {
    return { intent: 'default', normalizedName: null };
  }

  // 3. Deliberate custom domain identifier written by the designer/developer (e.g. "PolicyId", "MonthlyPremium", "Iban")
  if (isCleanCustomIdentifier(trimmed)) {
    const pascal = toPascalCase(trimmed);
    if (pascal && pascal.length <= 28 && !isIgnoredName(pascal) && !VAGUE_WORKING_TEXT_NAMES.has(pascal.toLowerCase())) {
      return { intent: 'preserve', normalizedName: pascal };
    }
  }

  return { intent: 'default', normalizedName: null };
}

/**
 * Priority 1 Intent Detector for FRAME / GROUP containers.
 * Distinguishes:
 *   - 'preserve': intentional dev-friendly semantic landmark/component container (e.g. "Header", "Body", "NumberBadge", "PricingBreakdown")
 *   - 'upgrade': vague working placeholder (e.g. "Content", "Container", "Box", "Wrapper", "Frame 12", "Zawartosc")
 *   - 'default': non-standard / noisy name needing semantic classification
 */
export function classifyFrameAuthorIntent(
  rawName: string,
  isSlotNode: boolean = false
): { intent: AuthorNamingIntent; normalizedName: string | null } {
  const trimmed = (rawName || '').trim();
  if (!trimmed) {
    return { intent: 'upgrade', normalizedName: null };
  }

  // Explicit slot markers are preserved under Priority 0
  if (isSlotNode || /^slot(\s+\d+)?$/i.test(trimmed)) {
    return { intent: 'preserve', normalizedName: /^slot$/i.test(trimmed) ? 'Slot' : trimmed };
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'leadingslot' || lower === 'leading slot') return { intent: 'preserve', normalizedName: 'LeadingSlot' };
  if (lower === 'trailingslot' || lower === 'trailing slot') return { intent: 'preserve', normalizedName: 'TrailingSlot' };
  if (lower === 'bottomslot' || lower === 'bottom slot') return { intent: 'preserve', normalizedName: 'BottomSlot' };

  // Only explicit Slot containers are locked under Priority 0.
  // For all regular FRAME / GROUP layers, plugin structural and auto-layout
  // conventions take priority over legacy author-written or Figma auto-generated names.
  return { intent: 'upgrade', normalizedName: null };
}

/**
 * Cascading Anti-Redundancy: strips redundant root component prefix from *generated* names.
 * Example: inside root "Card", generated "CardBody" -> "Body", "CardHeader" -> "Header".
 * Never strips if remainder would be empty, too short, or unsafe.
 */
export function stripRedundantComponentPrefix(candidateName: string, rootComponentName: string): string {
  if (!candidateName || !rootComponentName) return candidateName;

  // Extract base component token (e.g. "Cards / Pricing Card" -> "PricingCard" and last segment "Card")
  const segments = rootComponentName.split('/').map(s => s.trim()).filter(Boolean);
  const lastSegment = segments.length > 0 ? segments[segments.length - 1] : rootComponentName;
  const cleanRoot = sanitizePascalCase(lastSegment.split(',')[0].split('=')[0].trim());
  if (!cleanRoot || cleanRoot.length < 3) return candidateName;

  if (
    candidateName.length > cleanRoot.length + 2 &&
    candidateName.startsWith(cleanRoot)
  ) {
    const remainder = candidateName.slice(cleanRoot.length);
    if (remainder && /^[A-Z]/.test(remainder) && KNOWN_SEMANTIC_FRAME_LOOKUP.has(remainder.toLowerCase())) {
      return remainder;
    }
  }

  return candidateName;
}

/**
 * Cascading Non-Repetition Guard: prevents nested ancestor echo (e.g. Body > Body, Header > Header, Actions > Actions).
 */
export function resolveAncestorCollision(
  candidateName: string,
  ancestorNames: string[],
  layoutMode: 'HORIZONTAL' | 'VERTICAL' | 'NONE',
  containsText: boolean
): string {
  if (!candidateName || !ancestorNames || ancestorNames.length === 0) return candidateName;

  const ancestorSet = new Set(ancestorNames.map(a => (a || '').trim().toLowerCase()).filter(Boolean));
  const candLower = candidateName.toLowerCase();

  if (!ancestorSet.has(candLower)) {
    return candidateName;
  }

  // Semantic cascade remapping when nested inside an identical landmark
  const cascadeFallbacks: Record<string, string[]> = {
    header: ['HeaderRow', 'TitleGroup', 'HeadingGroup', 'RowStack', 'ColumnStack'],
    headerrow: ['TitleGroup', 'LeadingGroup', 'RowStack'],
    body: ['DetailsGroup', 'MainGroup', 'TextStack', 'ColumnStack', 'RowStack'],
    footer: ['FooterRow', 'MetaRow', 'ActionGroup', 'RowStack', 'ColumnStack'],
    footerrow: ['MetaRow', 'ActionGroup', 'RowStack'],
    actions: ['ButtonGroup', 'ActionGroup', 'ControlGroup', 'RowStack'],
    actionbar: ['ButtonGroup', 'ActionGroup', 'RowStack'],
    textstack: ['HeadingGroup', 'TextGroup', 'CopyGroup', 'ColumnStack'],
    headinggroup: ['TitleGroup', 'TextStack', 'ColumnStack'],
    inforow: ['DetailRow', 'MetaRow', 'RowStack'],
    metarow: ['MetaGroup', 'DetailRow', 'RowStack'],
    leadinggroup: ['TitleGroup', 'InfoRow', 'RowStack'],
    trailinggroup: ['ActionGroup', 'MetaRow', 'RowStack']
  };

  const candidates = cascadeFallbacks[candLower] || (
    layoutMode === 'HORIZONTAL'
      ? (containsText ? ['InfoRow', 'DetailRow', 'RowStack'] : ['RowStack', 'ControlGroup'])
      : (containsText ? ['DetailsGroup', 'ColumnStack'] : ['ColumnStack'])
  );

  for (const alt of candidates) {
    if (!ancestorSet.has(alt.toLowerCase()) && isSafeGeneratedFrameName(alt, false)) {
      return alt;
    }
  }

  return layoutMode === 'HORIZONTAL' ? 'RowStack' : 'ColumnStack';
}

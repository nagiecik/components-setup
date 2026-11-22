import { hasVisibleFillsOrStrokes, isSlotContainer, isSlotLayer } from '../slots/slots';
import { getBoundTextPropertyName, isIgnoredName, isSystemOrIgnoredNode } from '../utils/nodes';
import { checkChildrenHomogeneity, getInstanceBaseName } from '../utils/geometry';
import { sanitizePascalCase, toPascalCase } from '../utils/strings';
import {
  BANNED_OUTPUT_FRAME_NAMES,
  classifyFrameAuthorIntent,
  classifyTextAuthorIntent,
  isNameDerivedFromCharacters,
  isSafeGeneratedFrameName,
  isVagueFrameWorkingName,
  isVagueTextWorkingName,
  resolveAncestorCollision,
  stripRedundantComponentPrefix
} from './namingRules';
import {
  classifyTextNodeDirectly,
  getExistingSemanticRole,
  isAllowedTextRole,
  isPricePattern,
  isStandaloneNumberPattern
} from './textClassifier';

export interface FrameClassificationContext {
  depth: number;
  isDirectRootChild: boolean;
  rootComponentName: string;
  parentName: string;
  parentLayoutMode: 'HORIZONTAL' | 'VERTICAL' | 'NONE';
  ancestorNames: string[];
  siblingIndex: number;
  siblingCount: number;
  siblingNames: string[];
}

export function nodeContainsText(node: SceneNode): boolean {
  if (node.type === 'TEXT') return true;
  if (node.type === 'INSTANCE') return false; // Stop recursion at instance boundaries
  if ('children' in node && Array.isArray(node.children)) {
    for (const child of node.children) {
      if (nodeContainsText(child)) return true;
    }
  }
  return false;
}

export function isGenericLayerName(name: string): boolean {
  return isVagueFrameWorkingName(name);
}

/**
 * Returns normalized semantic container name ONLY when Priority 1 Author Intent is 'preserve'.
 * Vague working names such as "Content", "Container", "Box", "Wrapper", "Frame 12" always return null
 * so they are upgraded to dev-friendly semantic names.
 */
export function getExistingSemanticFrameName(
  frame: FrameNode | GroupNode,
  _isDirectRootChild?: boolean,
  _hasContentAncestor?: boolean
): string | null {
  if (isSlotContainer(frame)) {
    return 'Slot';
  }
  const intent = classifyFrameAuthorIntent(frame.name || '', false);
  return intent.intent === 'preserve' ? intent.normalizedName : null;
}

function getInstanceHintText(inst: InstanceNode): string {
  const mainName = inst.mainComponent?.name || '';
  const setName =
    inst.mainComponent?.parent && inst.mainComponent.parent.type === 'COMPONENT_SET'
      ? inst.mainComponent.parent.name
      : '';
  return `${inst.name || ''} ${mainName} ${setName}`.toLowerCase();
}

function isIconLikeNode(node: SceneNode): boolean {
  if (node.type === 'INSTANCE') {
    const hint = getInstanceHintText(node);
    return /\bicon\b|icons\/|lucide|material|chevron|arrow|close|check|plus|minus|search|info|alert|star|heart|trash|edit|menu/i.test(hint);
  }
  if (node.type === 'VECTOR' || node.type === 'BOOLEAN_OPERATION') {
    const w = 'width' in node ? node.width : 0;
    const h = 'height' in node ? node.height : 0;
    return w > 0 && h > 0 && w <= 36 && h <= 36;
  }
  return false;
}

function isButtonLikeNode(node: SceneNode): boolean {
  if (node.type === 'INSTANCE') {
    const hint = getInstanceHintText(node);
    return /\b(button|btn|cta|iconbutton|linkbutton|action)\b/i.test(hint);
  }
  return false;
}

function isMediaLikeNode(node: SceneNode): boolean {
  if (node.type === 'RECTANGLE' || node.type === 'ELLIPSE') {
    if ('fills' in node && Array.isArray((node as any).fills)) {
      if ((node as any).fills.some((f: Paint) => f && f.visible !== false && f.type === 'IMAGE')) {
        return true;
      }
    }
  }
  const name = (node.name || '').toLowerCase();
  if (/image|img|photo|picture|media|thumb|thumbnail|video|cover|banner|illustration|avatar/i.test(name)) {
    return true;
  }
  if (node.type === 'INSTANCE') {
    const hint = getInstanceHintText(node);
    if (/avatar|image|media|thumbnail|logo|illustration/i.test(hint)) {
      return true;
    }
  }
  return false;
}

function isBadgeOrTagLikeNode(node: SceneNode): boolean {
  if (node.type === 'INSTANCE') {
    const hint = getInstanceHintText(node);
    return /\b(badge|tag|chip|pill|status)\b/i.test(hint);
  }
  const name = (node.name || '').toLowerCase();
  return /\b(badge|tag|chip|pill|numberbadge|stepbadge)\b/i.test(name);
}

function isVisualOrLeadingAnchor(node: SceneNode): boolean {
  if (isIconLikeNode(node) || isMediaLikeNode(node) || isBadgeOrTagLikeNode(node)) {
    return true;
  }
  if (node.type === 'TEXT') {
    const txt = node as TextNode;
    const nameLower = (txt.name || '').trim().toLowerCase();
    if (nameLower === 'number' || nameLower === 'stepnumber' || nameLower === 'index' || nameLower === 'counter') {
      return true;
    }
    if (isStandaloneNumberPattern(txt.characters || '')) {
      return true;
    }
  }
  if (node.type === 'FRAME' || node.type === 'GROUP') {
    const nameLower = (node.name || '').trim().toLowerCase();
    if (/icon|avatar|media|thumb|badge|number|step|logo|dot|indicator|checkbox|radio/i.test(nameLower)) {
      return true;
    }
    const ch = 'children' in node && Array.isArray(node.children) ? node.children : [];
    if (ch.length === 1 && (isIconLikeNode(ch[0]) || isMediaLikeNode(ch[0]) || isVisualOrLeadingAnchor(ch[0]))) {
      return true;
    }
  }
  return false;
}

function deriveContextFromNode(
  frame: FrameNode | GroupNode,
  isDirectRootChild: boolean,
  plannedNames?: Map<string, string>
): FrameClassificationContext {
  const ancestorNames: string[] = [];
  let rootComponentName = '';
  let depth = 0;

  let curr: BaseNode | null = frame.parent;
  while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
    if (curr.type === 'COMPONENT_SET') {
      rootComponentName = curr.name || '';
      break;
    }
    if (curr.type === 'COMPONENT') {
      if (curr.parent && curr.parent.type === 'COMPONENT_SET') {
        rootComponentName = curr.parent.name || '';
      } else {
        rootComponentName = curr.name || '';
      }
      break;
    }
    const planned = plannedNames ? plannedNames.get(curr.id) : undefined;
    const label = (planned || curr.name || '').trim();
    if (label) ancestorNames.unshift(label);
    depth++;
    curr = curr.parent;
  }

  const parent = frame.parent;
  const parentName = parent
    ? ((plannedNames && plannedNames.get(parent.id)) || parent.name || '')
    : '';
  const parentLayoutMode = (parent && 'layoutMode' in parent)
    ? (parent.layoutMode as 'HORIZONTAL' | 'VERTICAL' | 'NONE')
    : 'NONE';

  const siblings = parent && 'children' in parent && Array.isArray(parent.children)
    ? parent.children.filter(c => !isSystemOrIgnoredNode(c))
    : [];
  const siblingIndex = Math.max(0, siblings.indexOf(frame));
  const siblingCount = Math.max(1, siblings.length);
  const siblingNames = siblings.map(s => (plannedNames && plannedNames.get(s.id)) || s.name || '');

  return {
    depth: Math.max(1, depth + 1),
    isDirectRootChild: isDirectRootChild || depth === 0,
    rootComponentName,
    parentName,
    parentLayoutMode,
    ancestorNames,
    siblingIndex,
    siblingCount,
    siblingNames
  };
}

function finalizeGeneratedFrameName(
  candidate: string,
  mode: 'HORIZONTAL' | 'VERTICAL' | 'NONE',
  containsText: boolean,
  ctx: FrameClassificationContext
): string {
  let name = sanitizePascalCase(candidate);
  name = stripRedundantComponentPrefix(name, ctx.rootComponentName);
  name = resolveAncestorCollision(name, ctx.ancestorNames, mode, containsText);

  if (!isSafeGeneratedFrameName(name, false)) {
    name = mode === 'HORIZONTAL' ? 'RowStack' : 'ColumnStack';
  }
  return name;
}

/**
 * Full Design System & Dev Handoff Auto Layout / Frame classifier.
 *
 * Hierarchy & Priority order:
 *  P0: Slot containers
 *  P1: Plugin structural & Auto Layout conventions (always take priority over legacy author or Figma-auto frame names)
 *  P2: Visual / Geometric primitives (Divider, Track/Fill, Thumb, Indicator, empty Surface/Overlay)
 *  P3: Single-child containers (Leading/TrailingIconFrame, AvatarFrame, MediaFrame, NumberBadge, Badge, *Container)
 *  P4: Homogeneous repeating collections (.map() -> CardGrid/CardList/CardGroup, ButtonGroup, BadgeGroup, FieldGroup, TabList, StepList, ItemList/Group)
 *  P5: Semantic composition & hierarchy landmarks (TextStack/HeadingGroup, Form fields, Actions, Header/Body/Footer, LeadingGroup/TrailingGroup, InfoRow/MetaRow/SplitRow)
 *  P6: Cascading anti-redundancy, ancestor non-repetition & Output Safety Invariant
 */
export function classifyAutoLayoutFrame(
  frame: FrameNode | GroupNode,
  isDirectRootChild: boolean,
  _hasContentAncestor: boolean = false,
  providedContext?: FrameClassificationContext
): string {
  const ctx = providedContext || deriveContextFromNode(frame, isDirectRootChild);

  // PRIORITY 0: Slot containers
  if (isSlotContainer(frame)) {
    const rawLower = (frame.name || '').trim().toLowerCase();
    if (rawLower.includes('lead') && rawLower.includes('slot')) return 'LeadingSlot';
    if (rawLower.includes('trail') && rawLower.includes('slot')) return 'TrailingSlot';
    if (rawLower.includes('bottom') && rawLower.includes('slot')) return 'BottomSlot';
    return 'Slot';
  }

  const children = 'children' in frame && Array.isArray(frame.children) ? frame.children : [];
  const mode: 'HORIZONTAL' | 'VERTICAL' | 'NONE' =
    'layoutMode' in frame && (frame.layoutMode === 'HORIZONTAL' || frame.layoutMode === 'VERTICAL')
      ? frame.layoutMode
      : 'NONE';
  const wrap = 'layoutWrap' in frame ? frame.layoutWrap : 'NO_WRAP';
  const primaryAlign = 'primaryAxisAlignItems' in frame ? (frame as FrameNode).primaryAxisAlignItems : 'MIN';
  const currentName = (frame.name || '').trim();
  const lowerName = currentName.toLowerCase();
  const rootLower = (ctx.rootComponentName || '').toLowerCase();
  const parentLower = (ctx.parentName || '').toLowerCase();
  const ancestorLower = ctx.ancestorNames.map(a => a.toLowerCase());
  const containsText = nodeContainsText(frame);
  const hasSurface = hasVisibleFillsOrStrokes(frame);
  const hasPadding =
    ('paddingTop' in frame && (frame.paddingTop || 0) > 0) ||
    ('paddingBottom' in frame && (frame.paddingBottom || 0) > 0) ||
    ('paddingLeft' in frame && (frame.paddingLeft || 0) > 0) ||
    ('paddingRight' in frame && (frame.paddingRight || 0) > 0);
  const w = 'width' in frame ? frame.width : 0;
  const h = 'height' in frame ? frame.height : 0;

  // Explicit slot layer (bound componentPropertyReferences or Actions)
  if (isSlotLayer(frame) && !isVagueFrameWorkingName(currentName)) {
    if (lowerName.includes('lead') && lowerName.includes('slot')) return 'LeadingSlot';
    if (lowerName.includes('trail') && lowerName.includes('slot')) return 'TrailingSlot';
    if (lowerName.includes('bottom') && lowerName.includes('slot')) return 'BottomSlot';
    if (lowerName === 'actions') return 'Actions';
  }

  // PRIORITY 2: Geometric & visual primitives
  if ((h > 0 && h <= 2 && w > 12) || (w > 0 && w <= 2 && h > 12) || lowerName.includes('divider') || lowerName.includes('separator')) {
    return 'Divider';
  }

  const isHorizontalTrack = w >= 36 && h > 0 && h <= 16 && w / h >= 2.5;
  const isVerticalTrack = h >= 36 && w > 0 && w <= 16 && h / w >= 2.5;
  const isTrackContext =
    lowerName.includes('bar') ||
    lowerName.includes('track') ||
    lowerName.includes('progress') ||
    rootLower.includes('progress') ||
    rootLower.includes('slider') ||
    rootLower.includes('scrollbar');
  if ((isHorizontalTrack || isVerticalTrack) && isTrackContext) {
    if (parentLower.includes('track') || lowerName.includes('fill') || lowerName.includes('range')) {
      return 'Fill';
    }
    return lowerName.includes('progress') ? 'ProgressBar' : 'Track';
  }
  if (parentLower.includes('track') && !containsText) {
    return 'Fill';
  }

  if (
    lowerName.includes('thumb') ||
    lowerName.includes('handle') ||
    lowerName.includes('knob') ||
    (!containsText && w > 0 && w <= 36 && h > 0 && h <= 36 && Math.abs(w - h) <= 6 && (rootLower.includes('switch') || rootLower.includes('slider')))
  ) {
    return 'Thumb';
  }

  if (!containsText && (lowerName.includes('indicat') || (h > 0 && h <= 4 && w >= 16 && rootLower.includes('tab')))) {
    return 'Indicator';
  }

  // Empty decorative / surface frame
  if (children.length === 0) {
    if (lowerName.includes('overlay') || lowerName.includes('scrim')) return 'Overlay';
    if (lowerName.includes('placeholder')) return 'PlaceholderBox';
    if (w > 0 && h > 0 && w <= 20 && h <= 20 && Math.abs(w - h) <= 2) {
      if (rootLower.includes('carousel') || rootLower.includes('pag') || parentLower.includes('indicat')) return 'Dot';
      if (rootLower.includes('step') || parentLower.includes('step')) return 'StepItem';
      return 'Indicator';
    }
    return 'Surface';
  }

  // PRIORITY 3: Single-child container (children.length === 1) — NEVER emit "Wrapper" (triggers IGNORED_KEYWORDS!)
  if (children.length === 1) {
    const ch = children[0];
    const isLeadingPos = ctx.parentLayoutMode === 'HORIZONTAL' && ctx.siblingCount >= 2 && ctx.siblingIndex === 0;
    const isTrailingPos = ctx.parentLayoutMode === 'HORIZONTAL' && ctx.siblingCount >= 2 && ctx.siblingIndex === ctx.siblingCount - 1;

    if (isIconLikeNode(ch)) {
      if (/lead|left|start/i.test(currentName) || isLeadingPos) return 'LeadingIconFrame';
      if (/trail|right|end/i.test(currentName) || isTrailingPos) return 'TrailingIconFrame';
      return hasSurface ? 'IconBadge' : 'IconFrame';
    }

    const clips = 'clipsContent' in frame ? Boolean(frame.clipsContent) : false;
    if (isMediaLikeNode(ch) || (clips && (ch.type === 'RECTANGLE' || ch.type === 'VECTOR') && w > 28 && h > 28)) {
      const isAvatar =
        /avatar|profile|user/i.test((ch.name || '') + ' ' + currentName) ||
        (w <= 80 && h <= 80 && Math.abs(w - h) <= 4 && 'cornerRadius' in frame && typeof (frame as FrameNode).cornerRadius === 'number' && ((frame as FrameNode).cornerRadius as number) >= w / 2 - 2);
      return isAvatar ? 'AvatarFrame' : 'MediaFrame';
    }

    if (ch.type === 'TEXT') {
      const txt = ch as TextNode;
      const txtRole = getExistingSemanticRole(txt.name || '', txt.characters || '');
      const txtRoleLower = (txtRole || '').toLowerCase();
      const isNumeric =
        txtRoleLower === 'number' ||
        txtRoleLower === 'stepnumber' ||
        txtRoleLower === 'counter' ||
        txtRoleLower === 'count' ||
        txtRoleLower === 'badgecount' ||
        isStandaloneNumberPattern(txt.characters || '');

      if (hasSurface) {
        if (isNumeric) {
          return rootLower.includes('step') ? 'StepBadge' : 'NumberBadge';
        }
        if (h > 0 && h <= 44 && w <= 220) {
          return rootLower.includes('tag') ? 'Tag' : 'Badge';
        }
        return 'LabelFrame';
      }

      if (txtRole && txtRole.length <= 14 && isSafeGeneratedFrameName(`${txtRole}Container`, false)) {
        return finalizeGeneratedFrameName(`${txtRole}Container`, mode, true, ctx);
      }
      return finalizeGeneratedFrameName('TextContainer', mode, true, ctx);
    }

    if (ch.type === 'INSTANCE') {
      const base = sanitizePascalCase(getInstanceBaseName(ch as InstanceNode));
      if (base && base.length >= 2 && base.length <= 16) {
        const candidate = `${base}Container`;
        if (isSafeGeneratedFrameName(candidate, false)) {
          return finalizeGeneratedFrameName(candidate, mode, containsText, ctx);
        }
      }
      return finalizeGeneratedFrameName('ControlContainer', mode, containsText, ctx);
    }

    // Single nested frame (e.g. "Content" wrapping a single inner stack/row)
    if (ch.type === 'FRAME' || ch.type === 'GROUP') {
      if (ctx.isDirectRootChild && ctx.siblingCount === 1) {
        return finalizeGeneratedFrameName('Body', mode, containsText, ctx);
      }
      if (isLeadingPos) return finalizeGeneratedFrameName('LeadingGroup', mode, containsText, ctx);
      if (isTrailingPos) return finalizeGeneratedFrameName('TrailingGroup', mode, containsText, ctx);
      return finalizeGeneratedFrameName(mode === 'HORIZONTAL' ? 'MainRow' : 'Body', mode, containsText, ctx);
    }
  }

  // PRIORITY 4: Homogeneous repeating children (.map() collection handoff)
  const homo = checkChildrenHomogeneity(children);
  if (homo.isHomogeneous && homo.itemKind !== 'text') {
    if (wrap === 'WRAP') {
      if (homo.itemKind === 'card') return 'CardGrid';
      if (homo.itemKind === 'badge') return 'BadgeGroup';
      return 'ItemGrid';
    }
    if (homo.itemKind === 'card') return mode === 'VERTICAL' ? 'CardList' : 'CardGroup';
    if (homo.itemKind === 'button') {
      if (ctx.isDirectRootChild || parentLower === 'footer' || parentLower === 'header') {
        return finalizeGeneratedFrameName('Actions', mode, containsText, ctx);
      }
      return 'ButtonGroup';
    }
    if (homo.itemKind === 'badge') return 'BadgeGroup';
    if (homo.itemKind === 'input') return 'FieldGroup';
    if (homo.itemKind === 'tab') return 'TabList';
    if (rootLower.includes('step') || lowerName.includes('step')) return 'StepList';
    return mode === 'VERTICAL' ? 'ItemList' : 'ItemGroup';
  }

  // Homogeneous small non-text indicator/step/dot items (>= 3)
  if (!containsText && children.length >= 3 && mode === 'HORIZONTAL') {
    const allSmall = children.every(c => {
      const cw = 'width' in c ? c.width : 0;
      const ch = 'height' in c ? c.height : 0;
      return cw <= 36 && ch <= 36;
    });
    if (allSmall) {
      if (rootLower.includes('step') || lowerName.includes('step')) return 'StepsGroup';
      if (rootLower.includes('carousel') || rootLower.includes('pag') || lowerName.includes('dot') || lowerName.includes('indicat')) {
        return 'IndicatorsRow';
      }
      return 'MarkersRow';
    }
  }

  // All buttons/actions (even heterogeneous primary + secondary button variants)
  if (children.length >= 2 && children.every(isButtonLikeNode)) {
    if (ctx.isDirectRootChild || parentLower === 'footer' || parentLower === 'header' || primaryAlign === 'SPACE_BETWEEN') {
      return finalizeGeneratedFrameName(primaryAlign === 'SPACE_BETWEEN' ? 'ActionBar' : 'Actions', mode, containsText, ctx);
    }
    return 'ButtonGroup';
  }

  // All badges/tags/chips (even heterogeneous badge components)
  if (children.length >= 2 && children.every(isBadgeOrTagLikeNode)) {
    return 'BadgeGroup';
  }

  // PRIORITY 5: Semantic composition & hierarchy landmarks
  const allTextChildren = children.length >= 2 && children.every(c => c.type === 'TEXT');

  // 5A. Pure TEXT containers
  if (allTextChildren) {
    const textChildren = children as TextNode[];
    const hasPriceText = textChildren.some(t => isPricePattern(t.characters || '') || /price|amount|total/i.test(t.name || ''));
    if (hasPriceText) {
      return finalizeGeneratedFrameName('PriceGroup', mode, true, ctx);
    }

    if (mode === 'VERTICAL') {
      const inHeaderContext = parentLower.includes('header') || ancestorLower.includes('header');
      const hasHeadingOrTitle = textChildren.some(t => {
        const fs = typeof t.fontSize === 'number' ? t.fontSize : 14;
        return fs >= 16 || /title|heading|headline|display/i.test(t.name || '');
      });
      if (inHeaderContext || (ctx.siblingIndex === 0 && ctx.siblingCount >= 2 && hasHeadingOrTitle && textChildren.length <= 3)) {
        return finalizeGeneratedFrameName('HeadingGroup', mode, true, ctx);
      }
      if (rootLower.includes('stat') || rootLower.includes('metric') || rootLower.includes('kpi')) {
        return finalizeGeneratedFrameName('MetricGroup', mode, true, ctx);
      }
      return finalizeGeneratedFrameName('TextStack', mode, true, ctx);
    }

    if (mode === 'HORIZONTAL') {
      const isFormRoot = /input|field|form|select|textarea/.test(rootLower) || ancestorLower.some(a => /field|input|form/.test(a));
      if (isFormRoot) {
        const hasReq = textChildren.some(t => (t.characters || '').trim() === '*' || /required|optional/i.test(t.name || ''));
        if (hasReq || ctx.siblingIndex === 0) return finalizeGeneratedFrameName('FieldLabel', mode, true, ctx);
        return finalizeGeneratedFrameName('FieldFooter', mode, true, ctx);
      }
      if (primaryAlign === 'SPACE_BETWEEN') {
        return finalizeGeneratedFrameName('KeyValueRow', mode, true, ctx);
      }
      const allSmallTexts = textChildren.every(t => (typeof t.fontSize === 'number' ? t.fontSize : 14) <= 13);
      if (allSmallTexts) {
        return finalizeGeneratedFrameName('MetaRow', mode, true, ctx);
      }
      return finalizeGeneratedFrameName('TextRow', mode, true, ctx);
    }
  }

  // 5B. Form / Input specialized regions
  const isFormContext = /input|field|form|select|textarea|combobox|search/.test(rootLower);
  if (isFormContext) {
    if (hasSurface && mode === 'HORIZONTAL' && containsText) {
      return finalizeGeneratedFrameName('InputBox', mode, true, ctx);
    }
    if (ctx.isDirectRootChild && ctx.parentLayoutMode === 'VERTICAL') {
      if (ctx.siblingIndex === 0 && !hasSurface && containsText) {
        return finalizeGeneratedFrameName('FieldLabel', mode, true, ctx);
      }
      if (ctx.siblingIndex === ctx.siblingCount - 1 && !hasSurface && containsText) {
        return finalizeGeneratedFrameName('FieldFooter', mode, true, ctx);
      }
    }
  }

  // 5C. Depth-1 structural landmarks (direct children of Component / Variant root)
  const hasLeadingVisualChild = children.length >= 2 && isVisualOrLeadingAnchor(children[0]);
  const hasTrailingControlChild = children.length >= 2 && (isButtonLikeNode(children[children.length - 1]) || isIconLikeNode(children[children.length - 1]));
  const hasAnyButton = children.some(isButtonLikeNode);

  if (ctx.isDirectRootChild && ctx.parentLayoutMode === 'VERTICAL' && ctx.siblingCount >= 2) {
    const isFirst = ctx.siblingIndex === 0;
    const isLast = ctx.siblingIndex === ctx.siblingCount - 1;

    if (isFirst) {
      if (!containsText && children.some(isMediaLikeNode)) {
        return finalizeGeneratedFrameName('Media', mode, false, ctx);
      }
      if (containsText) {
        return finalizeGeneratedFrameName(mode === 'HORIZONTAL' ? 'HeaderRow' : 'Header', mode, true, ctx);
      }
    }

    if (isLast) {
      if (hasAnyButton) {
        return finalizeGeneratedFrameName(containsText && !children.every(isButtonLikeNode) ? 'Footer' : 'Actions', mode, containsText, ctx);
      }
      if (containsText && mode === 'HORIZONTAL') {
        return finalizeGeneratedFrameName('FooterRow', mode, true, ctx);
      }
      if (containsText) {
        return finalizeGeneratedFrameName('Footer', mode, true, ctx);
      }
    }

    // Middle / main content region between Header & Footer (upgrades working name "Content" -> "Body"!)
    if (!isFirst && !isLast) {
      if (!containsText && children.some(isMediaLikeNode)) {
        return finalizeGeneratedFrameName('Media', mode, false, ctx);
      }
      if (mode === 'HORIZONTAL' && hasLeadingVisualChild && containsText) {
        return finalizeGeneratedFrameName('InfoRow', mode, true, ctx);
      }
      return finalizeGeneratedFrameName('Body', mode, containsText, ctx);
    }
  }

  // Depth-1 horizontal root (e.g. ListItem, StepCard, Alert, Banner, NavItem):
  // e.g. [Number / Icon] [Content (upgraded -> Body / TextStack / DetailsGroup)] [Actions / TrailingGroup]
  if (ctx.isDirectRootChild && ctx.parentLayoutMode === 'HORIZONTAL' && ctx.siblingCount >= 2) {
    const isFirst = ctx.siblingIndex === 0;
    const isLast = ctx.siblingIndex === ctx.siblingCount - 1;

    if (isFirst && !containsText) {
      return finalizeGeneratedFrameName('LeadingGroup', mode, false, ctx);
    }
    if (isLast && !containsText) {
      return finalizeGeneratedFrameName(hasAnyButton ? 'Actions' : 'TrailingGroup', mode, false, ctx);
    }
    if (isLast && hasAnyButton && !children.some(c => c.type === 'TEXT')) {
      return finalizeGeneratedFrameName('Actions', mode, containsText, ctx);
    }
    if (mode === 'VERTICAL' && containsText) {
      return finalizeGeneratedFrameName('Body', mode, true, ctx);
    }
    if (mode === 'HORIZONTAL' && containsText) {
      return finalizeGeneratedFrameName(isFirst ? 'LeadingGroup' : 'InfoRow', mode, true, ctx);
    }
  }

  // Single direct child under root (e.g. root Card > single "Content" container):
  // NEVER leave it as "Content" -> upgrade to "Body" / "MainRow" / "HeaderRow"!
  if (ctx.isDirectRootChild && ctx.siblingCount === 1) {
    if (mode === 'HORIZONTAL') {
      if (primaryAlign === 'SPACE_BETWEEN' && containsText) {
        return finalizeGeneratedFrameName('HeaderRow', mode, true, ctx);
      }
      if (hasLeadingVisualChild && containsText) {
        return finalizeGeneratedFrameName('MainRow', mode, true, ctx);
      }
      return finalizeGeneratedFrameName('MainRow', mode, containsText, ctx);
    }
    return finalizeGeneratedFrameName('Body', mode, containsText, ctx);
  }

  // 5D. Nested semantic sub-containers (depth >= 2)
  if (mode === 'HORIZONTAL') {
    if (wrap === 'WRAP') {
      return finalizeGeneratedFrameName(containsText ? 'ItemGrid' : 'CardGrid', mode, containsText, ctx);
    }

    const inHeader = parentLower === 'header' || ancestorLower.includes('header');
    const inFooter = parentLower === 'footer' || ancestorLower.includes('footer');

    if (inHeader) {
      if (hasAnyButton && !children.some(c => c.type === 'TEXT')) {
        return finalizeGeneratedFrameName('HeaderActions', mode, containsText, ctx);
      }
      if (hasLeadingVisualChild && containsText) {
        return finalizeGeneratedFrameName('TitleGroup', mode, true, ctx);
      }
      if (primaryAlign === 'SPACE_BETWEEN' && containsText) {
        return finalizeGeneratedFrameName('HeaderRow', mode, true, ctx);
      }
    }

    if (inFooter) {
      if (hasAnyButton) {
        return finalizeGeneratedFrameName('FooterActions', mode, containsText, ctx);
      }
      if (containsText) {
        return finalizeGeneratedFrameName('MetaRow', mode, true, ctx);
      }
    }

    if (ctx.siblingIndex === 0 && containsText && (hasTrailingControlChild || primaryAlign === 'SPACE_BETWEEN' || /header|title|head/i.test(currentName))) {
      return finalizeGeneratedFrameName('HeaderRow', mode, true, ctx);
    }
    if (ctx.siblingIndex === ctx.siblingCount - 1 && ctx.siblingCount >= 2 && containsText && (hasAnyButton || primaryAlign === 'SPACE_BETWEEN')) {
      return finalizeGeneratedFrameName('FooterRow', mode, true, ctx);
    }
    if (primaryAlign === 'SPACE_BETWEEN' && containsText) {
      return finalizeGeneratedFrameName('SplitRow', mode, true, ctx);
    }
    if (hasLeadingVisualChild && containsText) {
      return finalizeGeneratedFrameName('InfoRow', mode, true, ctx);
    }
    if (containsText && children.some(isBadgeOrTagLikeNode)) {
      return finalizeGeneratedFrameName('TitleGroup', mode, true, ctx);
    }

    return finalizeGeneratedFrameName('RowStack', mode, containsText, ctx);
  }

  if (mode === 'VERTICAL') {
    if (hasPadding && containsText && !ancestorLower.includes('body')) {
      return finalizeGeneratedFrameName('Body', mode, true, ctx);
    }
    if (ancestorLower.includes('body') && containsText && children.length >= 2) {
      return finalizeGeneratedFrameName('DetailsGroup', mode, true, ctx);
    }
    return finalizeGeneratedFrameName('ColumnStack', mode, containsText, ctx);
  }

  return finalizeGeneratedFrameName('ColumnStack', mode, containsText, ctx);
}

/**
 * Deterministic post-processing guardrail applied to both Fast Mode and AI Mode outputs.
 * Enforces:
 *   - Priority 0: Page/Section root protection & Slot preservation
 *   - Priority 1: Author Intent Lock (never overwrites "Number", "StepNumber", "Price", etc.)
 *   - Priority 2: Vague-name rejection ("Content", "Container", "Wrapper", "Box", "Backdrop", etc.)
 *   - Cascading Anti-Redundancy & Ancestor Non-Repetition (reads plannedNames if provided)
 *   - Output Safety Invariant (never emits IGNORED_KEYWORDS or accidental Slot names)
 */
export function sanitizeLayerNameByContext(
  rawNewName: string,
  node: SceneNode,
  rootCompName: string,
  plannedNames?: Map<string, string>
): string {
  // Never rename a top-level root component/frame/group on Page or Section
  if (node.parent && (node.parent.type === 'PAGE' || node.parent.type === 'SECTION')) {
    return toPascalCase(node.name || rawNewName);
  }

  let name = sanitizePascalCase(rawNewName);
  const rootLower = (rootCompName || '').toLowerCase();

  // Root context guardrail: ban Slider/Range specific words if root component doesn't match
  if (!rootLower.includes('slider') && !rootLower.includes('range')) {
    name = name.replace(/^Slider([A-Z])/, '$1');
    if (name === 'Slider') name = 'Track';
    if (name === 'Tick' || name === 'TickMark') name = 'Marker';
  }

  if (node.type === 'TEXT') {
    const txt = node as TextNode;
    const chars = txt.characters || '';

    // PRIORITY 1: Always preserve explicit author semantic intent on existing node
    const existingSemantic = getExistingSemanticRole(txt.name, chars);
    if (existingSemantic) {
      return existingSemantic;
    }

    const parentResolved = txt.parent
      ? ((plannedNames && plannedNames.get(txt.parent.id)) || txt.parent.name || '')
      : '';

    if (
      !name ||
      name.length > 28 ||
      isVagueTextWorkingName(name) ||
      isIgnoredName(name) ||
      isNameDerivedFromCharacters(name, chars) ||
      !isAllowedTextRole(name)
    ) {
      return classifyTextNodeDirectly(txt, parentResolved, rootCompName);
    }

    return name;
  }

  if (node.type === 'FRAME' || node.type === 'GROUP') {
    if (isSlotContainer(node)) {
      const rawLower = (node.name || '').trim().toLowerCase();
      if (rawLower.includes('lead') && rawLower.includes('slot')) return 'LeadingSlot';
      if (rawLower.includes('trail') && rawLower.includes('slot')) return 'TrailingSlot';
      if (rawLower.includes('bottom') && rawLower.includes('slot')) return 'BottomSlot';
      return 'Slot';
    }

    const frame = node as FrameNode | GroupNode;
    const isDirectRootChild = Boolean(
      node.parent && (node.parent.type === 'COMPONENT' || node.parent.type === 'COMPONENT_SET')
    );
    const ctx = deriveContextFromNode(frame, isDirectRootChild, plannedNames);
    if (rootCompName && !ctx.rootComponentName) {
      ctx.rootComponentName = rootCompName;
    }

    // PRIORITY 1: Always preserve explicit author semantic frame intent (never overwrites e.g. "PricingBreakdown")
    const existingIntent = classifyFrameAuthorIntent(frame.name || '', false);
    if (existingIntent.intent === 'preserve' && existingIntent.normalizedName) {
      return existingIntent.normalizedName;
    }

    const lower = name.toLowerCase();
    const containsText = nodeContainsText(frame);
    const mode: 'HORIZONTAL' | 'VERTICAL' | 'NONE' =
      'layoutMode' in frame && (frame.layoutMode === 'HORIZONTAL' || frame.layoutMode === 'VERTICAL')
        ? frame.layoutMode
        : 'NONE';

    const isUnsafeOrBanned =
      !name ||
      BANNED_OUTPUT_FRAME_NAMES.has(lower) ||
      !isSafeGeneratedFrameName(name, false) ||
      isVagueFrameWorkingName(name);

    const hasTextWordWithoutText =
      !containsText && /text|title|heading|header|label|description|copy|body/i.test(lower);

    if (isUnsafeOrBanned || hasTextWordWithoutText) {
      return classifyAutoLayoutFrame(frame, isDirectRootChild, false, ctx);
    }

    // Homogeneous collection enforcement: don't allow generic Stack/Row on repeating identical items
    const children = 'children' in frame && Array.isArray(frame.children) ? frame.children : [];
    const homo = checkChildrenHomogeneity(children);
    if (homo.isHomogeneous && homo.itemKind !== 'text') {
      if (/stack|row/i.test(name) || isVagueFrameWorkingName(name)) {
        return classifyAutoLayoutFrame(frame, isDirectRootChild, false, ctx);
      }
    }

    // Cascading anti-redundancy & ancestor non-repetition
    name = stripRedundantComponentPrefix(name, ctx.rootComponentName);
    name = resolveAncestorCollision(name, ctx.ancestorNames, mode, containsText);

    if (!isSafeGeneratedFrameName(name, false)) {
      return classifyAutoLayoutFrame(frame, isDirectRootChild, false, ctx);
    }
  }

  return name;
}

/**
 * Disambiguates duplicate sibling frame names inside the same parent without touching
 * Priority-1 author-locked frames or homogeneous repeating pairs.
 */
export function disambiguateSiblingFrameNames(
  siblings: Array<{
    name: string;
    layoutMode?: 'HORIZONTAL' | 'VERTICAL' | 'NONE';
    containsText: boolean;
    locked?: boolean;
    positionInParent?: 'only' | 'first' | 'middle' | 'last';
    parentLayoutMode?: 'HORIZONTAL' | 'VERTICAL' | 'NONE';
    ancestorNames?: string[];
  }>
): void {
  const byName = new Map<string, typeof siblings>();
  for (const s of siblings) {
    const key = (s.name || '').trim().toLowerCase();
    if (!key) continue;
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key)!.push(s);
  }

  for (const [nameLower, group] of byName.entries()) {
    if (group.length < 2) continue;

    // Never rename homogeneous semantic item groups if all are locked
    if (group.every(g => g.locked)) continue;

    // Positional semantic disambiguation for pairs
    if (group.length === 2) {
      const first = group[0];
      const second = group[1];
      const pLayout = first.parentLayoutMode || 'VERTICAL';
      const ancestors = new Set((first.ancestorNames || []).map(a => a.toLowerCase()));

      if (pLayout === 'HORIZONTAL') {
        if (!first.locked && !ancestors.has('leadinggroup')) first.name = 'LeadingGroup';
        if (!second.locked && !ancestors.has('trailinggroup')) second.name = 'TrailingGroup';
        continue;
      }

      if (nameLower === 'body' || nameLower === 'columnstack' || nameLower === 'detailsgroup') {
        if (!first.locked && !ancestors.has('header') && first.containsText) {
          first.name = 'Header';
        }
        if (!second.locked && !ancestors.has('body')) {
          second.name = first.name.toLowerCase() === 'body' ? 'DetailsGroup' : 'Body';
        }
        continue;
      }

      if (nameLower === 'rowstack' || nameLower === 'inforow' || nameLower === 'splitrow') {
        if (!first.locked && !ancestors.has('headerrow') && first.containsText) {
          first.name = 'HeaderRow';
        }
        if (!second.locked && !ancestors.has('footerrow') && second.containsText) {
          second.name = 'FooterRow';
        }
        continue;
      }
    }

    // Indexed fallback for 3+ identical non-locked sibling containers
    let idx = 1;
    for (const item of group) {
      if (item.locked) continue;
      if (idx > 1) {
        item.name = `${item.name}${idx}`;
      }
      idx++;
    }
  }
}

export function sanitizeLayerNamesSync(
  node: BaseNode,
  isPascalCaseOnly: boolean = false,
  options?: { recursive?: boolean; visited?: Set<string> }
): void {
  if (!node) return;
  if (options?.visited) {
    if (options.visited.has(node.id)) return;
    options.visited.add(node.id);
  }
  if (isSystemOrIgnoredNode(node as any)) {
    return;
  }

  // Skip instances of other components completely
  if (node.type === 'INSTANCE') {
    return;
  }

  if (node.type === 'TEXT') {
    const txt = node as TextNode;
    // Preserve layers already bound to a valid TEXT component property so re-running Master Setup stays idempotent
    if (getBoundTextPropertyName(txt)) {
      return;
    }
    const rawName = (txt.name || '').trim();
    const chars = txt.characters || '';

    // PRIORITY 1: Respect explicit author semantic/domain intent (e.g. "Number", "StepNumber", "Price", "Title")
    const intent = classifyTextAuthorIntent(rawName, chars);
    if (intent.intent === 'preserve' && intent.normalizedName) {
      if (txt.name !== intent.normalizedName) txt.name = intent.normalizedName;
      return;
    }

    // Never concatenate raw characters into PascalCase; classify semantically instead
    if (
      isNameDerivedFromCharacters(rawName, chars) ||
      rawName.length > 28 ||
      isVagueTextWorkingName(rawName) ||
      !isAllowedTextRole(rawName)
    ) {
      const semantic = classifyTextNodeDirectly(txt);
      if (txt.name !== semantic) {
        txt.name = semantic;
      }
    } else {
      const pascal = toPascalCase(rawName);
      if (pascal && txt.name !== pascal) {
        txt.name = pascal;
      }
    }
    return;
  }

  if ('name' in node && typeof (node as any).name === 'string') {
    const rawName = (node as any).name.trim();
    if (rawName) {
      const isVariantInSet = node.type === 'COMPONENT' && node.parent && node.parent.type === 'COMPONENT_SET';
      if (isVariantInSet) {
        // Sanitize variant property and value cases to PascalCase
        const parts = rawName.split(',').map((part) => {
          const eqIdx = part.indexOf('=');
          if (eqIdx === -1) {
            return toPascalCase(part.trim());
          }
          const k = part.substring(0, eqIdx).trim();
          const v = part.substring(eqIdx + 1).trim();
          const pascalK = /^property\s*\d+$/i.test(k) ? 'Type' : toPascalCase(k);
          const pascalV = toPascalCase(v);
          return pascalK ? `${pascalK}=${pascalV}` : `${k}=${pascalV}`;
        });
        const newName = parts.join(', ');
        if ((node as any).name !== newName) {
          (node as any).name = newName;
        }
      } else if (!isPascalCaseOnly && (node.type === 'FRAME' || node.type === 'GROUP')) {
        // Leave vague working names (e.g. Frame 1, Content) untouched for Phase 2 unless clean PascalCase normalization applies
        const intent = classifyFrameAuthorIntent(rawName, isSlotContainer(node));
        if (intent.intent === 'preserve' && intent.normalizedName) {
          if ((node as any).name !== intent.normalizedName) {
            (node as any).name = intent.normalizedName;
          }
        }
      } else {
        const pascal = toPascalCase(rawName);
        if (pascal && (node as any).name !== pascal) {
          (node as any).name = pascal;
        }
      }
    }
  }

  if (options?.recursive !== false && 'children' in node && (node as any).children) {
    for (const child of (node as any).children) {
      sanitizeLayerNamesSync(child, isPascalCaseOnly, options);
    }
  }
}

export async function sanitizeLayerNames(
  node: BaseNode,
  isPascalCaseOnly: boolean = false,
  options?: { recursive?: boolean; visited?: Set<string> }
) {
  sanitizeLayerNamesSync(node, isPascalCaseOnly, options);
}

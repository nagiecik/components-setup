import { AiLayerScanItem, AuthorNamingIntent } from '../types/renamer';
import {
  hasVisibleFillsOrStrokes,
  isSlotContainer,
  isSlotLayer,
  unwrapRedundantSlotWrappers
} from '../slots/slots';
import { getBoundTextPropertyName, isSystemOrIgnoredNode, isSystemOrIgnoredPropName } from '../utils/nodes';
import {
  FrameClassificationContext,
  classifyAutoLayoutFrame,
  disambiguateSiblingFrameNames,
  nodeContainsText
} from './frameClassifier';
import {
  classifyTextLayerSemantic,
  getExistingSemanticRole,
  getNodeFillTokenName,
  getNodeFillTokenNameSync,
  guardContainerTextSiblingsDeduplication,
  isMutedColorOrStyle
} from './textClassifier';
import {
  classifyFrameAuthorIntent,
  classifyTextAuthorIntent
} from './namingRules';
import { getInstanceBaseName } from '../utils/geometry';
import { sanitizePascalCase } from '../utils/strings';
import { CACHED_STYLE_ID_TO_LABEL_MAP } from '../variables/autoBinder';

export let lastAiRenamerPeerMap: Map<string, string[]> = new Map();
export let lastAiRenamerRootIds: string[] = [];

function getPositionInParent(index: number, count: number): 'only' | 'first' | 'middle' | 'last' {
  if (count <= 1) return 'only';
  if (index <= 0) return 'first';
  if (index >= count - 1) return 'last';
  return 'middle';
}

function buildAncestorChain(
  node: SceneNode,
  resolvedFrameNames: Map<string, string>
): string[] {
  const chain: string[] = [];
  let curr: BaseNode | null = node.parent;
  while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
    if (curr.type === 'COMPONENT' || curr.type === 'COMPONENT_SET') break;
    const resolved = resolvedFrameNames.get(curr.id) || curr.name || '';
    if (resolved) chain.unshift(resolved);
    curr = curr.parent;
  }
  return chain;
}

function buildChildrenSummary(frame: FrameNode | GroupNode): AiLayerScanItem['childrenSummary'] {
  const childrenSummary: NonNullable<AiLayerScanItem['childrenSummary']> = [];
  if ('children' in frame && Array.isArray(frame.children)) {
    for (const ch of frame.children) {
      if (isSystemOrIgnoredNode(ch)) continue;
      const sItem: NonNullable<AiLayerScanItem['childrenSummary']>[number] = {
        type: ch.type,
        name: ch.name || ''
      };
      if (ch.type === 'TEXT') {
        const txt = ch as TextNode;
        sItem.characters = (txt.characters || '').slice(0, 40);
        sItem.fontSize = typeof txt.fontSize === 'number' ? txt.fontSize : 'mixed';
        sItem.fontStyle =
          txt.fontName && typeof txt.fontName === 'object' && 'style' in txt.fontName
            ? (txt.fontName as FontName).style
            : '';
      } else if (ch.type === 'INSTANCE') {
        const inst = ch as InstanceNode;
        if (inst.mainComponent) {
          sItem.mainComponentName = inst.mainComponent.name || '';
          if (inst.mainComponent.parent && inst.mainComponent.parent.type === 'COMPONENT_SET') {
            sItem.parentComponentName = inst.mainComponent.parent.name;
          }
        }
        sItem.componentBaseName = getInstanceBaseName(inst);
      }
      childrenSummary.push(sItem);
    }
  }
  return childrenSummary;
}

export function scanLayersForAiRenamingSync(): {
  items: AiLayerScanItem[];
  totalVariantsCount: number;
  targetRoots: SceneNode[];
} {
  lastAiRenamerPeerMap.clear();
  lastAiRenamerRootIds = [];
  const selection = figma.currentPage.selection;
  if (!selection || selection.length === 0) {
    return { items: [], totalVariantsCount: 0, targetRoots: [] };
  }

  // Resolve target roots: promote variants or nested layers inside a COMPONENT_SET to the parent COMPONENT_SET
  const targetRoots: SceneNode[] = [];
  for (const node of selection) {
    if (node.type === 'COMPONENT_SET') {
      if (!targetRoots.includes(node)) targetRoots.push(node);
    } else if (node.type === 'COMPONENT') {
      const host =
        node.parent && node.parent.type === 'COMPONENT_SET'
          ? (node.parent as SceneNode)
          : node;
      if (!targetRoots.includes(host)) targetRoots.push(host);
    } else {
      let host: SceneNode | null = null;
      let p: BaseNode | null = node;
      while (p && p.type !== 'PAGE' && p.type !== 'DOCUMENT') {
        if (p.type === 'COMPONENT_SET') {
          host = p as SceneNode;
          break;
        }
        if (p.type === 'COMPONENT') {
          host =
            p.parent && p.parent.type === 'COMPONENT_SET'
              ? (p.parent as SceneNode)
              : (p as SceneNode);
          break;
        }
        if (!host && (p.type === 'FRAME' || p.type === 'GROUP')) {
          host = p as SceneNode;
        }
        p = p.parent;
      }
      if (host && !targetRoots.includes(host)) {
        targetRoots.push(host);
      }
    }
  }

  lastAiRenamerRootIds = targetRoots.map(r => r.id);

  const collectedItems: AiLayerScanItem[] = [];
  let totalVariants = 0;
  const resolvedFrameNames = new Map<string, string>();
  const itemByNodeId = new Map<string, AiLayerScanItem>();

  function resolveTextStyleLabelSync(styleId: string): string {
    if (!styleId) return '';
    const cached = CACHED_STYLE_ID_TO_LABEL_MAP.get(styleId);
    if (cached) return cached;
    try {
      const style = figma.getStyleById(styleId);
      if (style) {
        const label = style.description ? `${style.name} ${style.description}` : style.name;
        CACHED_STYLE_ID_TO_LABEL_MAP.set(styleId, label);
        return label;
      }
    } catch (_) {}
    return '';
  }

  function processTextNode(
    txt: TextNode,
    peerNodes: TextNode[],
    peerIds: string[],
    rootCompName: string,
    depth: number,
    parentPathPrefix: string
  ): void {
    // Variant inheritance: if ANY peer (preferring default variant first) is already bound to a valid
    // TEXT component property OR has an explicit Priority-1 author lock, inherit that name across all peers!
    let inheritedLockedName: string | null = null;
    let resolvedIntent: AuthorNamingIntent = 'default';

    for (const peer of peerNodes) {
      const boundPropName = getBoundTextPropertyName(peer);
      if (boundPropName) {
        // Prefer the peer's existing name if it already matches the bound prop (ignoring trailing index suffixes like "Label 2")
        const baseBound = boundPropName.replace(/\s+\d+$/, '').trim();
        inheritedLockedName =
          peer.name && peer.name.trim().toLowerCase() === baseBound.toLowerCase()
            ? peer.name.trim()
            : baseBound || boundPropName;
        resolvedIntent = 'preserve';
        break;
      }
    }

    if (!inheritedLockedName) {
      for (const peer of peerNodes) {
        const peerIntent = classifyTextAuthorIntent(peer.name || '', peer.characters || '');
        if (peerIntent.intent === 'preserve' && peerIntent.normalizedName) {
          inheritedLockedName = peerIntent.normalizedName;
          resolvedIntent = 'preserve';
          break;
        }
        if (peer === txt) {
          resolvedIntent = peerIntent.intent;
        }
      }
    }

    // If all peers already match the locked semantic role exactly, nothing to rename
    if (inheritedLockedName && peerNodes.every(p => p.name === inheritedLockedName)) {
      return;
    }

    for (const pid of peerIds) {
      lastAiRenamerPeerMap.set(pid, peerIds);
    }

    const parent = txt.parent;
    const ancestorPath = buildAncestorChain(txt, resolvedFrameNames);
    const parentName =
      ancestorPath.length > 0
        ? ancestorPath[ancestorPath.length - 1]
        : parent
          ? (resolvedFrameNames.get(parent.id) || parent.name || '')
          : '';
    const parentLayoutMode =
      parent && 'layoutMode' in parent
        ? (parent.layoutMode as 'HORIZONTAL' | 'VERTICAL' | 'NONE')
        : 'NONE';
    const parentChildren =
      parent && 'children' in parent && Array.isArray(parent.children)
        ? parent.children.filter(c => !isSystemOrIgnoredNode(c))
        : [];
    const indexInParent = Math.max(0, parentChildren.indexOf(txt));
    const siblingCount = Math.max(1, parentChildren.length);
    const positionInParent = getPositionInParent(indexInParent, siblingCount);
    const hasInstanceSibling = parentChildren.some(c => c !== txt && c.type === 'INSTANCE');
    const isLooseText = parentChildren.some(c => c !== txt && c.type !== 'TEXT');
    const prevSibling = indexInParent > 0 ? parentChildren[indexInParent - 1] : null;
    const nextSibling =
      indexInParent >= 0 && indexInParent < parentChildren.length - 1
        ? parentChildren[indexInParent + 1]
        : null;
    const prevSiblingType = prevSibling ? prevSibling.type : '';
    const nextSiblingType = nextSibling ? nextSibling.type : '';

    const textSiblings = parentChildren.filter(c => c.type === 'TEXT') as TextNode[];
    const totalSiblingTexts = textSiblings.length || 1;
    let siblingIndex = textSiblings.indexOf(txt);
    if (siblingIndex < 0) siblingIndex = 0;

    const siblingTexts = textSiblings.map(s => {
      let sStyleName = '';
      if (typeof s.textStyleId === 'string' && s.textStyleId) {
        sStyleName = CACHED_STYLE_ID_TO_LABEL_MAP.get(s.textStyleId) || '';
        if (!sStyleName) {
          try {
            const st = figma.getStyleById(s.textStyleId);
            if (st) sStyleName = st.description ? `${st.name} ${st.description}` : st.name;
          } catch (_) {}
        }
      }
      const sFontStyle =
        s.fontName && typeof s.fontName === 'object' && 'style' in s.fontName
          ? (s.fontName as FontName).style
          : '';
      return {
        name: s.name || '',
        characters: s.characters || '',
        fontSize: typeof s.fontSize === 'number' ? s.fontSize : 14,
        fontStyle: sFontStyle,
        textStyleName: sStyleName,
        isMuted: isMutedColorOrStyle('', sStyleName),
        isLocked: Boolean(getExistingSemanticRole(s.name || '', s.characters || ''))
      };
    });

    const textStyleName =
      typeof txt.textStyleId === 'string' && txt.textStyleId
        ? resolveTextStyleLabelSync(txt.textStyleId)
        : '';

    const fillTokenName = getNodeFillTokenNameSync(txt);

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

    const fontStyle =
      txt.fontName && typeof txt.fontName === 'object' && 'style' in txt.fontName
        ? (txt.fontName as FontName).style
        : '';
    const fontFamily =
      txt.fontName && typeof txt.fontName === 'object' && 'family' in txt.fontName
        ? (txt.fontName as FontName).family
        : '';

    const suggestedName =
      inheritedLockedName ||
      classifyTextLayerSemantic({
        currentName: txt.name || '',
        characters: (txt.characters || '').slice(0, 100),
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
        rootComponentName: rootCompName,
        isLooseText,
        hasInstanceSibling,
        prevSiblingType,
        nextSiblingType,
        indexInParent
      });

    const fullParentPath =
      ancestorPath.length > 0
        ? `${parentPathPrefix} > ${ancestorPath.join(' > ')}`
        : parentPathPrefix;

    const scanItem: AiLayerScanItem = {
      id: txt.id,
      name: txt.name || '',
      type: 'TEXT',
      authorIntent: resolvedIntent,
      lockedName: inheritedLockedName || undefined,
      containsText: true,
      rootComponentName: rootCompName,
      width: Math.round('width' in txt ? txt.width : 0),
      height: Math.round('height' in txt ? txt.height : 0),
      characters: (txt.characters || '').slice(0, 100),
      fontSize: typeof txt.fontSize === 'number' ? txt.fontSize : 'mixed',
      fontStyle,
      textStyleName,
      fillTokenName,
      isLooseText,
      hasInstanceSibling,
      prevSiblingType,
      nextSiblingType,
      indexInParent,
      positionInParent,
      siblingCount,
      suggestedName,
      parentName,
      parentLayoutMode,
      ancestorPath,
      siblingIndex,
      totalSiblingTexts,
      componentPropertyName,
      parentPath: fullParentPath,
      depth,
      peerIds
    };

    collectedItems.push(scanItem);
    itemByNodeId.set(txt.id, scanItem);
  }

  function processFrameNode(
    frame: FrameNode | GroupNode,
    peerNodes: (FrameNode | GroupNode)[],
    peerIds: string[],
    rootCompName: string,
    depth: number,
    isDirectRootChild: boolean,
    parentPathPrefix: string
  ): void {
    // Variant inheritance: check if any peer (default variant first) has an explicit Priority-1 author lock
    let inheritedLockedName: string | null = null;
    let resolvedIntent: AuthorNamingIntent = 'upgrade';

    for (const peer of peerNodes) {
      const peerIntent = classifyFrameAuthorIntent(peer.name || '', isSlotContainer(peer));
      if (peerIntent.intent === 'preserve' && peerIntent.normalizedName) {
        inheritedLockedName = peerIntent.normalizedName;
        resolvedIntent = 'preserve';
        break;
      }
      if (peer === frame) {
        resolvedIntent = peerIntent.intent;
      }
    }

    // If all peers already carry the exact locked semantic name, record it for descendants and skip renaming
    if (inheritedLockedName && peerNodes.every(p => p.name === inheritedLockedName)) {
      for (const pid of peerIds) {
        resolvedFrameNames.set(pid, inheritedLockedName);
      }
      return;
    }

    for (const pid of peerIds) {
      lastAiRenamerPeerMap.set(pid, peerIds);
    }

    const parent = frame.parent;
    const ancestorPath = buildAncestorChain(frame, resolvedFrameNames);
    const parentName =
      ancestorPath.length > 0
        ? ancestorPath[ancestorPath.length - 1]
        : parent
          ? (resolvedFrameNames.get(parent.id) || parent.name || '')
          : '';
    const parentLayoutMode =
      parent && 'layoutMode' in parent
        ? (parent.layoutMode as 'HORIZONTAL' | 'VERTICAL' | 'NONE')
        : 'NONE';
    const parentChildren =
      parent && 'children' in parent && Array.isArray(parent.children)
        ? parent.children.filter(c => !isSystemOrIgnoredNode(c))
        : [];
    const siblingIndex = Math.max(0, parentChildren.indexOf(frame));
    const siblingCount = Math.max(1, parentChildren.length);
    const positionInParent = getPositionInParent(siblingIndex, siblingCount);
    const siblingNames = parentChildren.map(s => resolvedFrameNames.get(s.id) || s.name || '');

    const classificationContext: FrameClassificationContext = {
      depth,
      isDirectRootChild,
      rootComponentName: rootCompName,
      parentName,
      parentLayoutMode,
      ancestorNames: ancestorPath,
      siblingIndex,
      siblingCount,
      siblingNames
    };

    const containsText = nodeContainsText(frame);
    const layoutMode = 'layoutMode' in frame ? frame.layoutMode : 'NONE';
    const layoutWrap = 'layoutWrap' in frame ? frame.layoutWrap : 'NO_WRAP';
    const primaryAxisAlignItems =
      'primaryAxisAlignItems' in frame ? (frame as FrameNode).primaryAxisAlignItems : undefined;
    const counterAxisAlignItems =
      'counterAxisAlignItems' in frame ? (frame as FrameNode).counterAxisAlignItems : undefined;
    const paddingTop = 'paddingTop' in frame ? frame.paddingTop : 0;
    const paddingBottom = 'paddingBottom' in frame ? frame.paddingBottom : 0;
    const paddingLeft = 'paddingLeft' in frame ? frame.paddingLeft : 0;
    const paddingRight = 'paddingRight' in frame ? frame.paddingRight : 0;
    const itemSpacing = 'itemSpacing' in frame ? frame.itemSpacing : 0;
    const clipsContent = 'clipsContent' in frame ? frame.clipsContent : false;
    const hasVisualSurface = hasVisibleFillsOrStrokes(frame);
    const isSlot = isSlotLayer(frame);

    const suggestedName =
      inheritedLockedName ||
      classifyAutoLayoutFrame(frame, isDirectRootChild, false, classificationContext);

    for (const pid of peerIds) {
      resolvedFrameNames.set(pid, suggestedName);
    }

    const fullParentPath =
      ancestorPath.length > 0
        ? `${parentPathPrefix} > ${ancestorPath.join(' > ')}`
        : parentPathPrefix;

    const scanItem: AiLayerScanItem = {
      id: frame.id,
      name: frame.name || '',
      type: frame.type as 'FRAME' | 'GROUP',
      authorIntent: resolvedIntent,
      lockedName: inheritedLockedName || undefined,
      containsText,
      rootComponentName: rootCompName,
      width: Math.round('width' in frame ? frame.width : 0),
      height: Math.round('height' in frame ? frame.height : 0),
      layoutMode: layoutMode as any,
      layoutWrap: layoutWrap as any,
      primaryAxisAlignItems,
      counterAxisAlignItems,
      paddingTop,
      paddingBottom,
      paddingLeft,
      paddingRight,
      itemSpacing,
      clipsContent,
      hasVisualSurface,
      isSlot,
      parentName,
      parentLayoutMode,
      ancestorPath,
      parentPath: fullParentPath,
      depth,
      indexInParent: siblingIndex,
      positionInParent,
      siblingCount,
      childrenSummary: buildChildrenSummary(frame),
      peerIds,
      suggestedName,
      isDirectRootChild,
      hasContentAncestor: false
    };

    collectedItems.push(scanItem);
    itemByNodeId.set(frame.id, scanItem);
  }

  for (const root of targetRoots) {
    if (root.type === 'COMPONENT_SET') {
      for (const child of (root as ComponentSetNode).children) {
        if (child.type === 'COMPONENT') {
          unwrapRedundantSlotWrappers(child);
        }
      }
    } else {
      unwrapRedundantSlotWrappers(root);
    }

    if (root.type === 'COMPONENT_SET') {
      const compSet = root as ComponentSetNode;
      const rootCompName = compSet.name || '';
      const rawVariants = compSet.children.filter((c): c is ComponentNode => c.type === 'COMPONENT');
      totalVariants += rawVariants.length;

      // Order variants with defaultVariant FIRST so representative peers & author locks inherit from Default
      let defaultVariant: ComponentNode | null = null;
      try {
        defaultVariant = compSet.defaultVariant || null;
      } catch (_) {}
      const variants: ComponentNode[] = [];
      if (defaultVariant && rawVariants.includes(defaultVariant)) {
        variants.push(defaultVariant);
      }
      for (const v of rawVariants) {
        if (!variants.includes(v)) variants.push(v);
      }

      // Group nodes by `${relPath}::${type}` so FRAME and TEXT nodes never collide across variants
      const nodesByPeerKey = new Map<string, { relPath: string; depth: number; nodes: SceneNode[] }>();

      const collectVariantTree = (node: SceneNode, relPath: string, depth: number) => {
        // Priority 0 boundary: stop recursion at INSTANCE, SLOT, or SYSTEM/IGNORED nodes
        if (
          node.type === 'INSTANCE' ||
          isSlotContainer(node) ||
          isSystemOrIgnoredNode(node, compSet) ||
          (node.name && isSystemOrIgnoredPropName(node.name))
        ) {
          return;
        }

        if (node.type === 'FRAME' || node.type === 'GROUP' || node.type === 'TEXT') {
          const peerKey = `${relPath}::${node.type}`;
          const existing = nodesByPeerKey.get(peerKey);
          if (existing) {
            existing.nodes.push(node);
          } else {
            nodesByPeerKey.set(peerKey, { relPath, depth, nodes: [node] });
          }
        }

        if ('children' in node && Array.isArray(node.children)) {
          node.children.forEach((child, index) => {
            const nextPath = relPath ? `${relPath}.${index}` : `${index}`;
            collectVariantTree(child, nextPath, depth + 1);
          });
        }
      };

      for (const variant of variants) {
        variant.children.forEach((child, index) => {
          collectVariantTree(child, `${index}`, 1);
        });
      }

      // Process in strict top-down depth order (parents before children) so resolvedFrameNames cascade cleanly!
      const orderedPeerGroups = Array.from(nodesByPeerKey.values()).sort((a, b) => a.depth - b.depth);

      for (const group of orderedPeerGroups) {
        const peerNodes = group.nodes;
        if (!peerNodes || peerNodes.length === 0) continue;
        const rep = peerNodes[0];
        const peerIds = peerNodes.map(p => p.id);

        if (rep.type === 'TEXT') {
          processTextNode(
            rep as TextNode,
            peerNodes as TextNode[],
            peerIds,
            rootCompName,
            group.depth,
            `${compSet.name} [Variant]`
          );
        } else {
          processFrameNode(
            rep as FrameNode | GroupNode,
            peerNodes as (FrameNode | GroupNode)[],
            peerIds,
            rootCompName,
            group.depth,
            group.depth === 1,
            `${compSet.name} [Variant]`
          );
        }
      }
    } else {
      // Standalone COMPONENT, FRAME, or GROUP
      const rootCompName = root.name || '';

      const scanSubtree = (node: SceneNode, depth: number) => {
        if (
          node.type === 'INSTANCE' ||
          isSlotContainer(node) ||
          isSystemOrIgnoredNode(node, root) ||
          (node.name && isSystemOrIgnoredPropName(node.name))
        ) {
          return;
        }

        if (node.type === 'FRAME' || node.type === 'GROUP') {
          const frame = node as FrameNode | GroupNode;
          processFrameNode(
            frame,
            [frame],
            [frame.id],
            rootCompName,
            depth,
            depth === 1,
            rootCompName || 'Component'
          );
        } else if (node.type === 'TEXT') {
          const txt = node as TextNode;
          processTextNode(
            txt,
            [txt],
            [txt.id],
            rootCompName,
            depth,
            rootCompName || 'Component'
          );
        }

        if ('children' in node && Array.isArray(node.children)) {
          for (const ch of node.children) {
            scanSubtree(ch, depth + 1);
          }
        }
      };

      if ('children' in root && Array.isArray((root as any).children)) {
        // Never rename the root node itself — its name defines the target component name
        for (const ch of (root as FrameNode | GroupNode | ComponentNode).children) {
          scanSubtree(ch, 1);
        }
      }
    }
  }

  // Post-processing Guard 1: Disambiguate duplicate TEXT sibling roles in the same container (respecting Priority-1 locks)
  const textsByParent = new Map<string, AiLayerScanItem[]>();
  for (const it of collectedItems) {
    if (it.type === 'TEXT') {
      const key = `${it.rootComponentName}::${it.parentPath || ''}::d${it.depth}`;
      if (!textsByParent.has(key)) textsByParent.set(key, []);
      textsByParent.get(key)!.push(it);
    }
  }
  for (const group of textsByParent.values()) {
    if (group.length > 1) {
      const mapped = group.map(g => ({
        name: g.suggestedName || g.name,
        fontSize: typeof g.fontSize === 'number' ? g.fontSize : 14,
        fontStyle: g.fontStyle || '',
        textStyleName: g.textStyleName || '',
        isMuted: isMutedColorOrStyle(g.fillTokenName || '', g.textStyleName || ''),
        locked: g.authorIntent === 'preserve',
        item: g
      }));
      guardContainerTextSiblingsDeduplication(mapped);
      for (const m of mapped) {
        m.item.suggestedName = m.name;
      }
    }
  }

  // Post-processing Guard 2: Disambiguate duplicate non-locked FRAME sibling names in the same container
  const framesByParent = new Map<string, AiLayerScanItem[]>();
  for (const it of collectedItems) {
    if (it.type === 'FRAME' || it.type === 'GROUP') {
      const key = `${it.rootComponentName}::${it.parentPath || ''}::d${it.depth}`;
      if (!framesByParent.has(key)) framesByParent.set(key, []);
      framesByParent.get(key)!.push(it);
    }
  }
  for (const group of framesByParent.values()) {
    if (group.length > 1) {
      const mapped = group.map(g => ({
        name: g.suggestedName || g.name,
        layoutMode: g.layoutMode,
        containsText: g.containsText,
        locked: g.authorIntent === 'preserve',
        positionInParent: g.positionInParent,
        parentLayoutMode: g.parentLayoutMode,
        ancestorNames: g.ancestorPath || [],
        item: g
      }));
      disambiguateSiblingFrameNames(mapped);
      for (const m of mapped) {
        m.item.suggestedName = m.name;
      }
    }
  }

  return { items: collectedItems, totalVariantsCount: totalVariants, targetRoots };
}

export async function scanLayersForAiRenaming(): Promise<{
  items: AiLayerScanItem[];
  totalVariantsCount: number;
  targetRoots: SceneNode[];
}> {
  const selection = figma.currentPage.selection;
  if (selection && selection.length > 0) {
    // Preload any uncached textStyle labels and fill token names asynchronously before running the sync scan
    const preloadStyleAndFillCaches = async (node: SceneNode) => {
      if (!node || (node as any).removed) return;
      if (node.type === 'TEXT') {
        const txt = node as TextNode;
        if (typeof txt.textStyleId === 'string' && txt.textStyleId && !CACHED_STYLE_ID_TO_LABEL_MAP.has(txt.textStyleId)) {
          try {
            const st = await figma.getStyleByIdAsync(txt.textStyleId);
            if (st) {
              CACHED_STYLE_ID_TO_LABEL_MAP.set(txt.textStyleId, st.description ? `${st.name} ${st.description}` : st.name);
            }
          } catch (_) {}
        }
        try { await getNodeFillTokenName(txt); } catch (_) {}
        return;
      }
      if (node.type === 'INSTANCE' || isSlotContainer(node)) return;
      if ('children' in node && Array.isArray((node as any).children)) {
        for (const ch of (node as any).children) {
          await preloadStyleAndFillCaches(ch as SceneNode);
        }
      }
    };
    for (const root of selection) {
      await preloadStyleAndFillCaches(root);
    }
  }
  return scanLayersForAiRenamingSync();
}

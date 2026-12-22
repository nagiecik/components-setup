import { ResolvedVariable } from '../types/variables';
import { isSystemOrIgnoredNode, isSystemOrIgnoredPropName } from '../utils/nodes';
import {
  bindColorVariablesRecursively,
  bindOrReplaceField,
  bindRadiusOrReplaceForeign,
  getAllRelevantVariablesForComponentSet,
  normalizeVarPath
} from '../variables/variables';

export function isSlotLayer(node: SceneNode): boolean {
  const name = (node.name || '').trim().toLowerCase();
  if (name.includes('slot') || name === 'actions') {
    return true;
  }
  if ('componentPropertyReferences' in node) {
    const refs = (node as any).componentPropertyReferences;
    if (refs && typeof refs === 'object' && Object.keys(refs).length > 0) {
      return true;
    }
  }
  return false;
}


export function extractSlotPropertyRef(
  node: BaseNode | null | undefined,
  defs?: ComponentPropertyDefinitions
): { field: string; propKey: string } | null {
  if (!node || !('componentPropertyReferences' in node)) return null;
  const refs = (node as any).componentPropertyReferences;
  if (!refs || typeof refs !== 'object') return null;

  for (const candidateField of ['slotContentId', 'slot']) {
    const val = refs[candidateField];
    if (typeof val === 'string' && val.length > 0) {
      return { field: candidateField, propKey: val };
    }
  }

  for (const [field, val] of Object.entries(refs)) {
    if (typeof val !== 'string' || val.length === 0) continue;
    if (defs && defs[val] && (defs[val].type as string) === 'SLOT') {
      return { field, propKey: val };
    }
    if ((node as any).type === 'SLOT' && (field.toLowerCase().includes('slot') || field === 'mainComponent')) {
      return { field, propKey: val };
    }
  }

  return null;
}

export function bindSlotPropertyRef(
  node: BaseNode | null | undefined,
  propKey: string,
  preferredField?: string,
  defs?: ComponentPropertyDefinitions
): boolean {
  if (!node || !('componentPropertyReferences' in node) || !propKey) return false;
  const existing = extractSlotPropertyRef(node, defs);
  if (existing && existing.propKey === propKey) {
    return true;
  }

  const candidateFields: string[] = [];
  for (const f of [preferredField, existing?.field, 'slotContentId', 'slot']) {
    if (f && !candidateFields.includes(f)) {
      candidateFields.push(f);
    }
  }

  const currentRefs =
    (node as any).componentPropertyReferences && typeof (node as any).componentPropertyReferences === 'object'
      ? { ...(node as any).componentPropertyReferences }
      : {};

  for (const field of candidateFields) {
    try {
      const nextRefs: Record<string, string> = { ...currentRefs };
      if (existing && existing.field !== field) {
        delete nextRefs[existing.field];
      }
      nextRefs[field] = propKey;
      (node as any).componentPropertyReferences = nextRefs;

      const verifyRefs = (node as any).componentPropertyReferences;
      if (verifyRefs && verifyRefs[field] === propKey) {
        return true;
      }
    } catch (_) {}
  }

  return false;
}

export function isSlotContainer(n: BaseNode): boolean {
  if (!n) return false;
  if ((n as any).type === 'SLOT') return true;
  if (extractSlotPropertyRef(n)) return true;
  if (n.type !== 'FRAME') return false;
  const name = (n.name || '').trim().toLowerCase();
  return (
    name === 'slot' ||
    name === 'itemsslot' ||
    name === 'contentslot' ||
    name.endsWith('slot') ||
    name.startsWith('slot') ||
    name.includes('slot')
  );
}

export function isInsideSlot(n: SceneNode, root?: SceneNode): boolean {
  let curr: BaseNode | null = n.parent;
  while (curr && curr !== root && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
    if (isSlotContainer(curr)) {
      return true;
    }
    curr = curr.parent;
  }
  return false;
}

export function findDirectSlotContainers(root: BaseNode & ChildrenMixin): (FrameNode | any)[] {
  const result: any[] = [];
  function recurse(n: SceneNode) {
    if (n.type === 'INSTANCE') return;
    if (isSlotContainer(n)) {
      result.push(n);
      return; // Stop at topmost slot container
    }
    if ('children' in n && Array.isArray((n as any).children)) {
      for (const ch of (n as any).children) {
        recurse(ch);
      }
    }
  }
  if ('children' in root && Array.isArray(root.children)) {
    for (const ch of root.children) {
      recurse(ch);
    }
  }
  return result;
}

export function getInstanceFamilyKey(inst: InstanceNode): string {
  if (inst.mainComponent && inst.mainComponent.parent && inst.mainComponent.parent.type === 'COMPONENT_SET') {
    return `set:${inst.mainComponent.parent.name.trim().toLowerCase()}`;
  }
  if (inst.mainComponent) {
    const compName = inst.mainComponent.name.trim().toLowerCase();
    const baseName = compName.split(',')[0].split('=')[0].trim();
    if (baseName && baseName !== compName) {
      return `comp_base:${baseName}`;
    }
    return `comp:${compName}`;
  }
  return `name:${(inst.name || '').trim().toLowerCase()}`;
}

export function normalizeSlotLayoutMode(slotNode: any, parent?: any): 'HORIZONTAL' | 'VERTICAL' {
  if (slotNode && 'children' in slotNode && Array.isArray(slotNode.children) && slotNode.children.length >= 2) {
    const c0 = slotNode.children[0];
    const c1 = slotNode.children[1];
    if (c0 && c1 && typeof c0.x === 'number' && typeof c1.x === 'number') {
      const deltaY = Math.abs(c1.y - c0.y);
      const deltaX = Math.abs(c1.x - c0.x);
      if (deltaY > deltaX) return 'VERTICAL';
      if (deltaX > deltaY) return 'HORIZONTAL';
    }
  }
  if (parent && 'layoutMode' in parent) {
    if (parent.layoutMode === 'VERTICAL') return 'VERTICAL';
    if (parent.layoutMode === 'HORIZONTAL') return 'HORIZONTAL';
  }
  return 'HORIZONTAL';
}

export function sanitizeSlotFrame(slotNode: any, parent?: any): void {
  if (!slotNode || slotNode.removed) return;
  try {
    if ('layoutGrids' in slotNode && Array.isArray(slotNode.layoutGrids) && slotNode.layoutGrids.length > 0) {
      slotNode.layoutGrids = [];
    }
  } catch (_) {}
  try {
    if ('gridStyleId' in slotNode && slotNode.gridStyleId) {
      slotNode.gridStyleId = '';
    }
  } catch (_) {}

  try {
    const currentMode = 'layoutMode' in slotNode ? (slotNode.layoutMode as string) : 'NONE';
    if (currentMode === 'GRID' || currentMode === 'NONE') {
      const desiredMode = normalizeSlotLayoutMode(slotNode, parent);
      slotNode.layoutMode = desiredMode;
    }
  } catch (err) {
    console.warn('[sanitizeSlotFrame] Could not set layoutMode:', err);
    try { slotNode.layoutMode = 'HORIZONTAL'; } catch (_) {}
  }

  try {
    if ('layoutWrap' in slotNode && slotNode.layoutWrap === 'WRAP') {
      slotNode.layoutWrap = 'NO_WRAP';
    }
  } catch (_) {}
}

export function applySlotMetricsAndVariables(
  slotNode: FrameNode | any,
  parent: FrameNode | ComponentNode | any,
  preloadedVars?: Map<string, Variable>
): void {
  if (!slotNode || !('setBoundVariable' in slotNode)) return;

  sanitizeSlotFrame(slotNode, parent);

  // Clear fills and strokes
  try { slotNode.fills = []; } catch (_) {}
  try { slotNode.strokes = []; } catch (_) {}

  // Find varNone (constant/none, none, constant/zero)
  let varNone: Variable | undefined = undefined;
  if (preloadedVars) {
    for (const v of preloadedVars.values()) {
      if (!v || !v.name) continue;
      const lower = v.name.toLowerCase().trim();
      const norm = normalizeVarPath(v.name);
      if (
        norm === 'constant/none' ||
        norm === 'none' ||
        norm === 'constant/zero' ||
        lower === 'constant/none' ||
        lower === 'none' ||
        lower === 'constant/zero' ||
        lower.endsWith('/none') ||
        lower.endsWith('/zero')
      ) {
        varNone = v;
        break;
      }
    }
  }

  if (!varNone && figma.variables && typeof figma.variables.getLocalVariables === 'function') {
    try {
      const localVars = figma.variables.getLocalVariables('FLOAT');
      for (const v of localVars) {
        if (!v || !v.name) continue;
        const lower = v.name.toLowerCase().trim();
        const norm = normalizeVarPath(v.name);
        if (
          norm === 'constant/none' ||
          norm === 'none' ||
          norm === 'constant/zero' ||
          lower === 'constant/none' ||
          lower === 'none' ||
          lower === 'constant/zero' ||
          lower.endsWith('/none') ||
          lower.endsWith('/zero')
        ) {
          varNone = v;
          break;
        }
      }
    } catch (_) {}
  }

  if (varNone) {
    try {
      const scopes = (varNone as any).scopes || [];
      const neededScopes: VariableScope[] = ['GAP', 'CORNER_RADIUS'];
      let changed = false;
      const newScopes = [...scopes];
      for (const s of neededScopes) {
        if (!newScopes.includes(s) && !newScopes.includes('ALL_SCOPES' as any)) {
          newScopes.push(s);
          changed = true;
        }
      }
      if (changed) (varNone as any).scopes = newScopes;
    } catch (_) {}

    // Bind paddings (all 0)
    try { slotNode.setBoundVariable('paddingTop', varNone); } catch (_) {}
    try { slotNode.setBoundVariable('paddingBottom', varNone); } catch (_) {}
    try { slotNode.setBoundVariable('paddingLeft', varNone); } catch (_) {}
    try { slotNode.setBoundVariable('paddingRight', varNone); } catch (_) {}

    // Bind corner radius (all 0)
    try {
      slotNode.setBoundVariable('cornerRadius', varNone);
    } catch (_) {
      try { slotNode.setBoundVariable('topLeftRadius', varNone); } catch (_) {}
      try { slotNode.setBoundVariable('topRightRadius', varNone); } catch (_) {}
      try { slotNode.setBoundVariable('bottomLeftRadius', varNone); } catch (_) {}
      try { slotNode.setBoundVariable('bottomRightRadius', varNone); } catch (_) {}
    }
  }

  if ('cornerSmoothing' in slotNode) {
    try { slotNode.cornerSmoothing = 0.6; } catch (_) {}
  }

  // Handle itemSpacing / gap (skip Auto / SPACE_BETWEEN spacing)
  const slotBv = (slotNode as any).boundVariables;
  const isAutoGap = slotNode.primaryAxisAlignItems === 'SPACE_BETWEEN';
  const isAutoCounterGap = (slotNode as any).counterAxisAlignContent === 'SPACE_BETWEEN';
  const isAlreadyBoundSpacing = Boolean(slotBv && (slotBv.itemSpacing || slotBv.counterAxisSpacing));

  if (!isAlreadyBoundSpacing && (!isAutoGap || !isAutoCounterGap)) {
    let inheritedSpacingVar: Variable | undefined = undefined;
    const parentBv = parent ? (parent as any).boundVariables : null;
    if (parentBv && parentBv.itemSpacing && typeof parentBv.itemSpacing.id === 'string') {
      const pId = parentBv.itemSpacing.id;
      inheritedSpacingVar = (preloadedVars && preloadedVars.get(pId)) ||
        (figma.variables && typeof figma.variables.getVariableById === 'function' ? figma.variables.getVariableById(pId) : null) ||
        undefined;
    }

    if (inheritedSpacingVar) {
      try {
        if (!(inheritedSpacingVar as any).scopes.includes('GAP') && !(inheritedSpacingVar as any).scopes.includes('ALL_SCOPES')) {
          (inheritedSpacingVar as any).scopes = [...(inheritedSpacingVar as any).scopes, 'GAP'];
        }
      } catch (_) {}
      if (!isAutoGap) {
        try { slotNode.setBoundVariable('itemSpacing', inheritedSpacingVar); } catch (_) {}
      }
      if (!isAutoCounterGap) {
        try { slotNode.setBoundVariable('counterAxisSpacing', inheritedSpacingVar); } catch (_) {}
      }
    } else if (slotNode.itemSpacing === 0 && varNone) {
      if (!isAutoGap) {
        try { slotNode.setBoundVariable('itemSpacing', varNone); } catch (_) {}
      }
      if (!isAutoCounterGap) {
        try { slotNode.setBoundVariable('counterAxisSpacing', varNone); } catch (_) {}
      }
    } else if (slotNode.itemSpacing > 0 && preloadedVars) {
      let matchedSpacingVar: Variable | undefined = undefined;
      if (slotNode.itemSpacing === 12) {
        for (const v of preloadedVars.values()) {
          const norm = normalizeVarPath(v.name || '');
          if (norm === 'layout/base' || norm.endsWith('/layout/base')) {
            matchedSpacingVar = v;
            break;
          }
        }
      }
      if (!matchedSpacingVar) {
        for (const v of preloadedVars.values()) {
          if (v && v.resolvedType === 'FLOAT' && v.valuesByMode) {
            const vals = Object.values(v.valuesByMode);
            if (vals.includes(slotNode.itemSpacing)) {
              const lower = (v.name || '').toLowerCase();
              if (lower.includes('layout') || lower.includes('gap') || lower.includes('spacing')) {
                matchedSpacingVar = v;
                break;
              }
            }
          }
        }
      }
      if (matchedSpacingVar) {
        try {
          if (!(matchedSpacingVar as any).scopes.includes('GAP') && !(matchedSpacingVar as any).scopes.includes('ALL_SCOPES')) {
            (matchedSpacingVar as any).scopes = [...(matchedSpacingVar as any).scopes, 'GAP'];
          }
        } catch (_) {}
        if (!isAutoGap) {
          try { slotNode.setBoundVariable('itemSpacing', matchedSpacingVar); } catch (_) {}
        }
        if (!isAutoCounterGap) {
          try { slotNode.setBoundVariable('counterAxisSpacing', matchedSpacingVar); } catch (_) {}
        }
      }
    }
  }
}

export function hasVisibleFillsOrStrokes(node: BaseNode): boolean {
  if ('fills' in node && Array.isArray((node as any).fills)) {
    if ((node as any).fills.some((f: Paint) => f && f.visible !== false && (typeof f.opacity !== 'number' || f.opacity > 0))) {
      return true;
    }
  }
  if ('strokes' in node && Array.isArray((node as any).strokes)) {
    if ((node as any).strokes.some((s: Paint) => s && s.visible !== false && (typeof s.opacity !== 'number' || s.opacity > 0))) {
      return true;
    }
  }
  if ('effects' in node && Array.isArray((node as any).effects)) {
    if ((node as any).effects.some((e: Effect) => e && e.visible !== false)) {
      return true;
    }
  }
  return false;
}

export function isRedundantSlotWrapper(node: BaseNode | null, root?: BaseNode): boolean {
  if (!node || (node as any).removed) return false;
  if (root && node === root) return false;
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  if (isSlotContainer(node)) return false;
  const parent = node.parent;
  if (!parent || !('insertChild' in parent) || parent.type === 'PAGE' || parent.type === 'COMPONENT_SET') {
    return false;
  }
  if (!('children' in node) || !Array.isArray(node.children) || node.children.length !== 1) {
    return false;
  }
  if (!isSlotContainer(node.children[0])) {
    return false;
  }
  if (hasVisibleFillsOrStrokes(node)) {
    return false;
  }
  return true;
}

export function unwrapRedundantSlotWrappers(
  root: BaseNode,
  preloadedVars?: Map<string, Variable>
): number {
  let unwrappedCount = 0;
  if (!root || !('children' in root)) return 0;

  const slots = findDirectSlotContainers(root as BaseNode & ChildrenMixin);
  for (const slotNode of slots) {
    while (slotNode && !slotNode.removed && isRedundantSlotWrapper(slotNode.parent, root)) {
      const wrapper = slotNode.parent as FrameNode | GroupNode;
      const grandParent = wrapper.parent as BaseNode & ChildrenMixin;
      if (!grandParent || !('insertChild' in grandParent)) break;

      const wrapperIndex = grandParent.children.indexOf(wrapper);
      if (wrapperIndex === -1) break;

      const wrapperLayoutMode = 'layoutMode' in wrapper ? wrapper.layoutMode : 'NONE';
      const wrapperItemSpacing = 'itemSpacing' in wrapper && typeof wrapper.itemSpacing === 'number' ? wrapper.itemSpacing : 0;
      const wrapperPrimaryAlign = 'primaryAxisAlignItems' in wrapper ? wrapper.primaryAxisAlignItems : undefined;
      const wrapperCounterAlign = 'counterAxisAlignItems' in wrapper ? wrapper.counterAxisAlignItems : undefined;
      const wrapperSizingH = 'layoutSizingHorizontal' in wrapper ? (wrapper as any).layoutSizingHorizontal : undefined;
      const wrapperSizingV = 'layoutSizingVertical' in wrapper ? (wrapper as any).layoutSizingVertical : undefined;
      const wrapperLayoutAlign = 'layoutAlign' in wrapper ? (wrapper as any).layoutAlign : undefined;
      const wrapperLayoutGrow = 'layoutGrow' in wrapper ? (wrapper as any).layoutGrow : undefined;

      if (wrapperLayoutMode === 'HORIZONTAL' || wrapperLayoutMode === 'VERTICAL') {
        try { slotNode.layoutMode = wrapperLayoutMode; } catch (_) {}
      }
      if (wrapperItemSpacing > 0 && (!('itemSpacing' in slotNode) || slotNode.itemSpacing === 0)) {
        try { slotNode.itemSpacing = wrapperItemSpacing; } catch (_) {}
      }
      if (wrapperPrimaryAlign) {
        try { slotNode.primaryAxisAlignItems = wrapperPrimaryAlign; } catch (_) {}
      }
      if (wrapperCounterAlign) {
        try { slotNode.counterAxisAlignItems = wrapperCounterAlign; } catch (_) {}
      }

      // Inherit bound spacing variable from wrapper before removing wrapper
      applySlotMetricsAndVariables(slotNode, wrapper, preloadedVars);

      grandParent.insertChild(wrapperIndex, slotNode);

      try {
        if (wrapperSizingH) {
          slotNode.layoutSizingHorizontal = wrapperSizingH === 'FIXED' ? 'HUG' : wrapperSizingH;
        }
      } catch (_) {}
      try {
        if (wrapperSizingV) {
          slotNode.layoutSizingVertical = wrapperSizingV === 'FIXED' ? 'HUG' : wrapperSizingV;
        } else if (slotNode.layoutMode === 'HORIZONTAL' && 'layoutMode' in grandParent && (grandParent as any).layoutMode === 'VERTICAL') {
          slotNode.layoutSizingVertical = 'HUG';
        }
      } catch (_) {}
      try {
        if (wrapperLayoutAlign) (slotNode as any).layoutAlign = wrapperLayoutAlign;
      } catch (_) {}
      try {
        if (wrapperLayoutGrow !== undefined) (slotNode as any).layoutGrow = wrapperLayoutGrow;
      } catch (_) {}

      try {
        wrapper.remove();
        unwrappedCount++;
      } catch (_) {
        break;
      }
    }
  }

  return unwrappedCount;
}

export function findOwningComponent(node: BaseNode | null): ComponentNode | null {
  let curr: BaseNode | null = node;
  while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
    if (curr.type === 'COMPONENT') {
      return curr as ComponentNode;
    }
    curr = curr.parent;
  }
  return null;
}

/**
 * Creates a native Figma SlotNode whenever supported by the owning ComponentNode (or figma global).
 * Note: SlotNode.clone() returns a plain FrameNode per Figma typings, so we always invoke createSlot().
 */
export function createNativeSlotNode(
  owningComponent: ComponentNode | null
): FrameNode | any {
  let slotNode: any = null;

  // 1. Call ComponentNode.createSlot() (if component uses GRID layout, normalize to HORIZONTAL first)
  if (owningComponent && typeof (owningComponent as any).createSlot === 'function') {
    try {
      const compMode = 'layoutMode' in owningComponent ? (owningComponent as any).layoutMode : 'NONE';
      if (compMode === 'GRID') {
        try { (owningComponent as any).layoutMode = 'HORIZONTAL'; } catch (_) {}
      }
      slotNode = (owningComponent as any).createSlot();
    } catch (err) {
      console.warn('[AutoProps] owningComponent.createSlot() error:', err);
      slotNode = null;
    }
  }

  // 2. Fallback to global figma.createSlot() if exposed by runtime
  if (!slotNode && typeof (figma as any).createSlot === 'function') {
    try {
      slotNode = (figma as any).createSlot();
    } catch (err) {
      console.warn('[AutoProps] figma.createSlot() error:', err);
      slotNode = null;
    }
  }

  // 3. Last-resort Frame fallback
  if (!slotNode) {
    slotNode = figma.createFrame();
  }

  return slotNode;
}

/**
 * Upgrades an existing plain FrameNode named "Slot" into a native Figma SlotNode in place,
 * preserving child nodes, order, layout orientation, spacing, and variables.
 */
export function upgradeFrameToNativeSlot(
  oldSlot: FrameNode | any,
  owningComp: ComponentNode | null,
  preloadedVars?: Map<string, Variable>
): FrameNode | any {
  if (!oldSlot || oldSlot.removed) return oldSlot;
  if ((oldSlot as any).type === 'SLOT') {
    applySlotMetricsAndVariables(oldSlot, oldSlot.parent, preloadedVars);
    return oldSlot;
  }

  const parent = oldSlot.parent;
  if (!parent || !('insertChild' in parent) || !owningComp) {
    applySlotMetricsAndVariables(oldSlot, parent, preloadedVars);
    return oldSlot;
  }

  const upgradedSlot = createNativeSlotNode(owningComp);
  if (!upgradedSlot || (upgradedSlot as any).type !== 'SLOT') {
    if (upgradedSlot && upgradedSlot !== oldSlot) {
      try { upgradedSlot.remove(); } catch (_) {}
    }
    applySlotMetricsAndVariables(oldSlot, parent, preloadedVars);
    return oldSlot;
  }

  const oldIdx = parent.children.indexOf(oldSlot);
  const oldMode: 'HORIZONTAL' | 'VERTICAL' =
    'layoutMode' in oldSlot && oldSlot.layoutMode === 'VERTICAL'
      ? 'VERTICAL'
      : normalizeSlotLayoutMode(oldSlot, parent);
  const oldSpacing = 'itemSpacing' in oldSlot && typeof oldSlot.itemSpacing === 'number' ? oldSlot.itemSpacing : 0;
  const oldPrimaryAlign = 'primaryAxisAlignItems' in oldSlot ? oldSlot.primaryAxisAlignItems : undefined;
  const oldCounterAlign = 'counterAxisAlignItems' in oldSlot ? oldSlot.counterAxisAlignItems : undefined;
  const oldSizingH = 'layoutSizingHorizontal' in oldSlot ? (oldSlot as any).layoutSizingHorizontal : undefined;

  try { upgradedSlot.name = oldSlot.name || 'Slot'; } catch (_) {}
  try { upgradedSlot.fills = []; } catch (_) {}
  try { upgradedSlot.strokes = []; } catch (_) {}
  try { upgradedSlot.layoutMode = oldMode; } catch (_) {}
  sanitizeSlotFrame(upgradedSlot, parent);
  try { upgradedSlot.itemSpacing = oldSpacing; } catch (_) {}
  try { if (oldPrimaryAlign) upgradedSlot.primaryAxisAlignItems = oldPrimaryAlign; } catch (_) {}
  try { if (oldCounterAlign) upgradedSlot.counterAxisAlignItems = oldCounterAlign; } catch (_) {}
  try {
    upgradedSlot.paddingLeft = 0;
    upgradedSlot.paddingRight = 0;
    upgradedSlot.paddingTop = 0;
    upgradedSlot.paddingBottom = 0;
  } catch (_) {}

  try {
    if (oldIdx !== -1) {
      parent.insertChild(oldIdx, upgradedSlot);
    } else {
      parent.appendChild(upgradedSlot);
    }
  } catch (insErr) {
    console.warn('[Slots] Could not insert upgraded native SlotNode:', insErr);
    try { upgradedSlot.remove(); } catch (_) {}
    applySlotMetricsAndVariables(oldSlot, parent, preloadedVars);
    return oldSlot;
  }

  try {
    if (oldSizingH && oldSizingH !== 'FIXED') {
      upgradedSlot.layoutSizingHorizontal = oldSizingH;
    } else if ((parent as any).layoutSizingHorizontal === 'HUG') {
      upgradedSlot.layoutSizingHorizontal = 'HUG';
    } else {
      upgradedSlot.layoutSizingHorizontal = 'FILL';
    }
  } catch (_) {}
  try { upgradedSlot.layoutSizingVertical = 'HUG'; } catch (_) {}

  const slotChildren = 'children' in oldSlot && Array.isArray(oldSlot.children) ? [...oldSlot.children] : [];
  for (const ch of slotChildren) {
    try { upgradedSlot.appendChild(ch); } catch (_) {}
    if ('componentPropertyReferences' in ch) {
      try { (ch as any).componentPropertyReferences = null; } catch (_) {}
    }
    if (ch.type === 'INSTANCE') {
      try { (ch as InstanceNode).isExposedInstance = false; } catch (_) {}
    }
  }

  applySlotMetricsAndVariables(upgradedSlot, oldSlot, preloadedVars);
  try { oldSlot.remove(); } catch (_) {}
  return upgradedSlot;
}

export function consolidateRepeatingInstancesIntoSlot(
  root: ComponentNode | FrameNode,
  preloadedVars?: Map<string, Variable>
): (FrameNode | any)[] {
  const slotFrames: any[] = [];
  const candidateParents: (FrameNode | ComponentNode)[] = [];

  // 0. Unwrap any existing redundant wrapper groups/frames (e.g. ItemGroup > Slot) first
  unwrapRedundantSlotWrappers(root, preloadedVars);

  const inspectNode = (n: SceneNode) => {
    if (isSystemOrIgnoredNode(n)) return; // Stop at system/ignored boundary
    if (n.type === 'INSTANCE') return;
    if (isSlotContainer(n)) return; // Stop at Slot boundary
    if (n.type === 'FRAME' || n.type === 'COMPONENT' || (n as any).type === 'SLOT') {
      const frame = n as FrameNode | ComponentNode;
      if ('children' in frame && Array.isArray(frame.children)) {
        candidateParents.push(frame);
        for (const ch of frame.children) {
          inspectNode(ch);
        }
      }
    }
  };
  inspectNode(root);

  for (const parent of candidateParents) {
    if ((parent as any).removed || !parent.parent) continue;
    if (isSlotContainer(parent) || isInsideSlot(parent, root)) {
      if (isSlotContainer(parent)) {
        applySlotMetricsAndVariables(parent, parent.parent, preloadedVars);
        if ('children' in parent && Array.isArray((parent as any).children)) {
          for (const ch of (parent as any).children) {
            if ('componentPropertyReferences' in ch) {
              try { (ch as any).componentPropertyReferences = null; } catch (_) {}
            }
          }
        }
        if (!slotFrames.includes(parent)) {
          slotFrames.push(parent);
        }
      }
      continue;
    }

    // Check existing slot containers in parent
    const existingSlots = ((parent as any).children || []).filter(
      (c: SceneNode) => isSlotContainer(c) && (c.type === 'FRAME' || (c as any).type === 'SLOT')
    ) as FrameNode[];
    const hasExistingNativeSlot = existingSlots.some((s: any) => s.type === 'SLOT');

    // Only treat loose sibling instances as needing unpack if they belong to the SAME component family
    // as instances already inside an existing non-native slot frame; NEVER unpack or overwrite native SlotNodes!
    const slotInstanceFamilies = new Set<string>();
    for (const s of existingSlots) {
      if ('children' in s && Array.isArray(s.children)) {
        for (const ch of s.children) {
          if (ch.type === 'INSTANCE') {
            slotInstanceFamilies.add(getInstanceFamilyKey(ch as InstanceNode));
          }
        }
      }
    }
    const hasLooseMatchingInstances = !hasExistingNativeSlot && ((parent as any).children || []).some(
      (c: SceneNode) =>
        c.type === 'INSTANCE' &&
        !isSlotContainer(c) &&
        slotInstanceFamilies.has(getInstanceFamilyKey(c as InstanceNode))
    );

    let preservedSlotLayoutMode: 'HORIZONTAL' | 'VERTICAL' | null = null;
    let preservedSlotSpacing: number | null = null;

    if (existingSlots.length > 0) {
      if (hasExistingNativeSlot) {
        // Author already configured native SlotNode(s) on this variant — preserve them completely untouched!
        for (const s of existingSlots) {
          if ((s as any).type === 'SLOT' && !slotFrames.includes(s)) {
            slotFrames.push(s);
          }
        }
        continue;
      } else if (hasLooseMatchingInstances) {
        // Unpack incomplete slot containers so loose matching sibling instances can be regrouped cleanly
        for (const oldSlot of existingSlots) {
          if (!preservedSlotLayoutMode && 'layoutMode' in oldSlot && (oldSlot.layoutMode === 'HORIZONTAL' || oldSlot.layoutMode === 'VERTICAL')) {
            preservedSlotLayoutMode = oldSlot.layoutMode;
          }
          if (preservedSlotSpacing === null && 'itemSpacing' in oldSlot && typeof oldSlot.itemSpacing === 'number') {
            preservedSlotSpacing = oldSlot.itemSpacing;
          }
          if ('children' in oldSlot && Array.isArray(oldSlot.children)) {
            const slotChildren = [...oldSlot.children];
            const oldIndex = parent.children.indexOf(oldSlot);
            for (let i = 0; i < slotChildren.length; i++) {
              parent.insertChild(oldIndex + i, slotChildren[i]);
            }
          }
          try { oldSlot.remove(); } catch (_) {}
        }
      } else {
        // Keep native SLOTs intact and upgrade any plain FRAME named Slot into a native SlotNode in place
        const owningComp = findOwningComponent(parent);
        for (const oldSlot of existingSlots) {
          const finalSlot = upgradeFrameToNativeSlot(oldSlot, owningComp, preloadedVars);
          if (finalSlot && 'children' in finalSlot && Array.isArray(finalSlot.children)) {
            for (const ch of finalSlot.children) {
              if ('componentPropertyReferences' in ch) {
                try { (ch as any).componentPropertyReferences = null; } catch (_) {}
              }
              if (ch.type === 'INSTANCE') {
                try { (ch as InstanceNode).isExposedInstance = false; } catch (_) {}
              }
            }
          }
          if (finalSlot && !slotFrames.includes(finalSlot)) slotFrames.push(finalSlot);
        }
      }
    }

    const children = ((parent as any).children || []) as SceneNode[];
    if (children.length < 2) continue;

    let currentRun: InstanceNode[] = [];
    let currentCompKey: string | null = null;
    const instanceRuns: InstanceNode[][] = [];

    for (const child of children) {
      if (child.type === 'INSTANCE' && !isSystemOrIgnoredNode(child) && !isSystemOrIgnoredPropName(child.name)) {
        const inst = child as InstanceNode;
        const compKey = getInstanceFamilyKey(inst);
        if (currentCompKey && compKey === currentCompKey) {
          currentRun.push(inst);
        } else {
          if (currentRun.length >= 2) {
            instanceRuns.push([...currentRun]);
          }
          currentRun = [inst];
          currentCompKey = compKey;
        }
      } else {
        if (currentRun.length >= 2) {
          instanceRuns.push([...currentRun]);
        }
        currentRun = [];
        currentCompKey = null;
      }
    }
    if (currentRun.length >= 2) {
      instanceRuns.push([...currentRun]);
    }

    if (instanceRuns.length === 0) continue;

    // Find the nearest ComponentNode host to invoke createSlot() on
    let owningComponent: ComponentNode | null = null;
    if (parent.type === 'COMPONENT') {
      owningComponent = parent as ComponentNode;
    } else {
      let curr: BaseNode | null = parent;
      while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
        if (curr.type === 'COMPONENT') {
          owningComponent = curr as ComponentNode;
          break;
        }
        curr = curr.parent;
      }
    }

    for (const run of instanceRuns) {
      const slotNode = createNativeSlotNode(owningComponent);

      slotNode.name = 'Slot';
      try { slotNode.fills = []; } catch (_) {}
      try { slotNode.strokes = []; } catch (_) {}

      let effectiveLayoutMode: 'HORIZONTAL' | 'VERTICAL' = 'HORIZONTAL';
      if (preservedSlotLayoutMode) {
        effectiveLayoutMode = preservedSlotLayoutMode;
      } else if ('layoutMode' in parent && (parent.layoutMode === 'HORIZONTAL' || parent.layoutMode === 'VERTICAL') && run.length === children.length) {
        effectiveLayoutMode = parent.layoutMode;
      } else if (run.length >= 2) {
        const deltaY = Math.abs(run[1].y - run[0].y);
        const deltaX = Math.abs(run[1].x - run[0].x);
        effectiveLayoutMode = deltaY > deltaX ? 'VERTICAL' : 'HORIZONTAL';
      } else if ('layoutMode' in parent && parent.layoutMode === 'VERTICAL') {
        effectiveLayoutMode = 'VERTICAL';
      } else if ('layoutMode' in parent && parent.layoutMode === 'HORIZONTAL') {
        effectiveLayoutMode = 'HORIZONTAL';
      }

      try {
        slotNode.layoutMode = effectiveLayoutMode;
      } catch (layoutErr) {
        console.warn('[AutoProps] slotNode.layoutMode error:', layoutErr);
        try { slotNode.layoutMode = 'HORIZONTAL'; } catch (_) {}
      }
      sanitizeSlotFrame(slotNode, parent);
      if (preservedSlotSpacing !== null) {
        slotNode.itemSpacing = preservedSlotSpacing;
      } else if ('itemSpacing' in parent && typeof parent.itemSpacing === 'number') {
        slotNode.itemSpacing = parent.itemSpacing;
      } else {
        slotNode.itemSpacing = 0;
      }
      try { slotNode.primaryAxisAlignItems = parent.primaryAxisAlignItems; } catch (_) {}
      try { slotNode.counterAxisAlignItems = parent.counterAxisAlignItems; } catch (_) {}
      try { slotNode.layoutWrap = 'NO_WRAP'; } catch (_) {}
      slotNode.paddingLeft = 0;
      slotNode.paddingRight = 0;
      slotNode.paddingTop = 0;
      slotNode.paddingBottom = 0;
      slotNode.x = run[0].x;
      slotNode.y = run[0].y;

      const firstIndex = parent.children.indexOf(run[0]);
      parent.insertChild(firstIndex, slotNode);

      try {
        if (effectiveLayoutMode === 'HORIZONTAL') {
          if ((parent as any).layoutSizingHorizontal === 'HUG') {
            slotNode.layoutSizingHorizontal = 'HUG';
          } else {
            slotNode.layoutSizingHorizontal = 'FILL';
          }
          try { slotNode.layoutSizingVertical = 'HUG'; } catch (_) {}
        } else {
          slotNode.layoutSizingHorizontal = 'FILL';
          try { slotNode.layoutSizingVertical = 'HUG'; } catch (_) {}
        }
      } catch (e) {
        try { (slotNode as any).layoutAlign = 'STRETCH'; } catch (e2) {}
      }

      for (const inst of run) {
        slotNode.appendChild(inst);
        try {
          inst.componentPropertyReferences = null;
        } catch (_) {}
        if (effectiveLayoutMode === 'VERTICAL') {
          try {
            inst.layoutSizingHorizontal = 'FILL';
          } catch (e) {}
        }
      }

      applySlotMetricsAndVariables(slotNode, parent, preloadedVars);

      if (!slotFrames.includes(slotNode)) slotFrames.push(slotNode);
    }
  }

  // Final pass: if any parent frame (like ItemGroup) now wraps ONLY a Slot and nothing else, unwrap it so Slot stands on its own!
  unwrapRedundantSlotWrappers(root, preloadedVars);

  return slotFrames;
}


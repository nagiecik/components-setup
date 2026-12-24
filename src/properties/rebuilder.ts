import { AutoPropsOptions, TargetPropDef } from '../types/auto-props';
import { isIgnoredName, isSystemOrIgnoredNode, isSystemOrIgnoredPropName, purgeIgnoredPropertiesAndReferencesSync, safeGetComponentPropertyDefinitions } from '../utils/nodes';
import {
  bindSlotPropertyRef,
  extractSlotPropertyRef,
  findDirectSlotContainers,
  isInsideSlot,
  isSlotContainer,
  sanitizeSlotFrame
} from '../slots/slots';
import { compareVisualSortScore } from '../utils/sorting';
import { syncSetCharacters } from '../utils/fonts';
import {
  cleanInstancePropertyName,
  collectDirectInstances,
  collectDirectTextNodes,
  isIconInstanceNode
} from './collectors';
import {
  findExistingInstanceSwapPropKey,
  findExistingTextPropKey,
  findOrCreateComponentInstanceSwapProperty,
  findOrCreateComponentTextProperty
} from './helpers';

/**
 * Returns the default TEXT component property value for a given property name.
 * Short numeric layers named "Number" (or "Number 2") default to "01" ("02", etc.)
 * so tight numeric containers like step badges never wrap or overflow.
 */
function getDefaultTextPropertyValue(propName: string): string {
  const trimmed = (propName || '').trim();
  const match = /^number(?:\s+(\d+))?$/i.exec(trimmed);
  if (match) {
    if (match[1]) {
      const n = parseInt(match[1], 10);
      return n < 10 ? `0${n}` : String(n);
    }
    return '01';
  }
  return propName;
}

export function cleanRebuildComponentProperties(
  propertyHost: ComponentNode | ComponentSetNode,
  variants: (ComponentNode | FrameNode)[],
  options?: AutoPropsOptions
): { textPropsCount: number; instanceSwapPropsCount: number; booleanPropsCount: number; nestedInstancesCount: number } {
  let textPropsCount = 0;
  let instanceSwapPropsCount = 0;
  let booleanPropsCount = 0;
  let nestedInstancesCount = 0;

  if (variants.length === 0) {
    return { textPropsCount: 0, instanceSwapPropsCount: 0, booleanPropsCount: 0, nestedInstancesCount: 0 };
  }

  try {
    let primaryVariant: SceneNode = propertyHost;
    if (propertyHost.type === 'COMPONENT_SET') {
      const compSet = propertyHost as ComponentSetNode;
      primaryVariant = compSet.defaultVariant || variants[0] || compSet;
    } else if (variants.length > 0) {
      primaryVariant = variants[0];
    }

    // 0. Pre-purge: Purge any ignored/system properties and bindings from propertyHost immediately
    try {
      purgeIgnoredPropertiesAndReferencesSync(propertyHost);
    } catch (_) {}

    const oldDefs = safeGetComponentPropertyDefinitions(propertyHost);

    // 0. Pre-clean: Strictly purge all property bindings and nested instance exposures from all system/ignored nodes
    const sanitizeNodeExposureAndBindings = (n: SceneNode) => {
      try {
        if (!n || (n as any).removed) return;
        if (isSystemOrIgnoredNode(n) || (n.name && isSystemOrIgnoredPropName(n.name))) {
          if ('componentPropertyReferences' in n) {
            try { (n as any).componentPropertyReferences = null; } catch (_) {}
          }
          if (n.type === 'INSTANCE') {
            try { (n as InstanceNode).isExposedInstance = false; } catch (_) {}
          }
          if ('children' in n && (n as any).children) {
            for (const ch of (n as any).children) {
              sanitizeNodeExposureAndBindings(ch);
            }
          }
          return;
        }
        if ('children' in n && (n as any).children) {
          for (const ch of (n as any).children) {
            sanitizeNodeExposureAndBindings(ch);
          }
        }
      } catch (_) {}
    };
    for (const v of variants) {
      sanitizeNodeExposureAndBindings(v);
    }

  const existingBindingsByPropKey = new Map<string, Array<{ node: SceneNode; refType: 'visible' | 'characters' | 'mainComponent' | 'slot' }>>();
  const existingPropKeyByNodeRef = new Map<string, string>();
  for (const variant of variants) {
    const scanBindings = (n: SceneNode) => {
      if (isInsideSlot(n, variant)) return;
      if (isSystemOrIgnoredNode(n)) return; // Strictly ignore system, OS, BG and locked nodes
      if (isSlotContainer(n)) {
        const slotRefInfo = extractSlotPropertyRef(n, oldDefs);
        if (slotRefInfo) {
          if (!existingBindingsByPropKey.has(slotRefInfo.propKey)) existingBindingsByPropKey.set(slotRefInfo.propKey, []);
          existingBindingsByPropKey.get(slotRefInfo.propKey)!.push({ node: n, refType: 'slot' });
          existingPropKeyByNodeRef.set(`${n.id}:slot`, slotRefInfo.propKey);
        }
        const visibleRef = (n as any).componentPropertyReferences?.visible;
        if (typeof visibleRef === 'string' && visibleRef) {
          if (!existingBindingsByPropKey.has(visibleRef)) existingBindingsByPropKey.set(visibleRef, []);
          existingBindingsByPropKey.get(visibleRef)!.push({ node: n, refType: 'visible' });
          existingPropKeyByNodeRef.set(`${n.id}:visible`, visibleRef);
        }
        return; // Do NOT scan inside slot containers!
      }
      if ('componentPropertyReferences' in n && n.componentPropertyReferences) {
        const refs = n.componentPropertyReferences;
        if (refs.visible) {
          if (!existingBindingsByPropKey.has(refs.visible)) existingBindingsByPropKey.set(refs.visible, []);
          existingBindingsByPropKey.get(refs.visible)!.push({ node: n, refType: 'visible' });
          existingPropKeyByNodeRef.set(`${n.id}:visible`, refs.visible);
        }
        if (refs.characters) {
          if (!existingBindingsByPropKey.has(refs.characters)) existingBindingsByPropKey.set(refs.characters, []);
          existingBindingsByPropKey.get(refs.characters)!.push({ node: n, refType: 'characters' });
          existingPropKeyByNodeRef.set(`${n.id}:characters`, refs.characters);
        }
        if (refs.mainComponent) {
          if (!existingBindingsByPropKey.has(refs.mainComponent)) existingBindingsByPropKey.set(refs.mainComponent, []);
          existingBindingsByPropKey.get(refs.mainComponent)!.push({ node: n, refType: 'mainComponent' });
          existingPropKeyByNodeRef.set(`${n.id}:mainComponent`, refs.mainComponent);
        }
        const slotRefInfo = extractSlotPropertyRef(n, oldDefs);
        if (slotRefInfo) {
          if (!existingBindingsByPropKey.has(slotRefInfo.propKey)) existingBindingsByPropKey.set(slotRefInfo.propKey, []);
          existingBindingsByPropKey.get(slotRefInfo.propKey)!.push({ node: n, refType: 'slot' });
          existingPropKeyByNodeRef.set(`${n.id}:slot`, slotRefInfo.propKey);
        }
      }
      if ('children' in n && Array.isArray((n as any).children)) {
        for (const ch of (n as any).children) {
          scanBindings(ch);
        }
      }
    };
    scanBindings(variant);
  }

  const maxTextOccurrences = new Map<string, number>();
  for (const variant of variants) {
    const texts = collectDirectTextNodes(variant);
    const countInVariant = new Map<string, number>();
    for (const t of texts) {
      countInVariant.set(t.name, (countInVariant.get(t.name) || 0) + 1);
    }
    for (const [name, count] of countInVariant.entries()) {
      if (count > (maxTextOccurrences.get(name) || 0)) {
        maxTextOccurrences.set(name, count);
      }
    }
  }

  const maxInstanceOccurrences = new Map<string, number>();
  for (const variant of variants) {
    const instances = collectDirectInstances(variant);
    const countInVariant = new Map<string, number>();
    for (const inst of instances) {
      const cleanInfo = cleanInstancePropertyName(inst.name);
      countInVariant.set(cleanInfo.propName, (countInVariant.get(cleanInfo.propName) || 0) + 1);
    }
    for (const [name, count] of countInVariant.entries()) {
      if (count > (maxInstanceOccurrences.get(name) || 0)) {
        maxInstanceOccurrences.set(name, count);
      }
    }
  }

  const defsByGroup = {
    group3: new Map<string, TargetPropDef>(),
    group4: new Map<string, TargetPropDef>(),
    group5: new Map<string, TargetPropDef>(),
    group6: new Map<string, TargetPropDef>()
  };

  if (options?.enableText !== false) {
    for (const variant of variants) {
      const texts = collectDirectTextNodes(variant);
      texts.sort((a, b) => compareVisualSortScore(a, b, variant));

      const nameIndex = new Map<string, number>();
      for (const textNode of texts) {
        if (options?.disabledTextNames && (options.disabledTextNames.includes(textNode.name) || options.disabledTextNames.includes(textNode.id))) {
          continue;
        }

        const maxCount = maxTextOccurrences.get(textNode.name) || 1;
        let propName = textNode.name;
        if (maxCount > 1) {
          const idx = (nameIndex.get(textNode.name) || 0) + 1;
          nameIndex.set(textNode.name, idx);
          propName = `${textNode.name} ${idx}`;
        }

        // Preserve existing valid TEXT property name & default value if this text layer is already bound
        let textDefaultVal = getDefaultTextPropertyValue(propName);
        const existingCharKey = existingPropKeyByNodeRef.get(`${textNode.id}:characters`);
        const existingCharDef = existingCharKey ? oldDefs[existingCharKey] : undefined;
        if (existingCharKey && existingCharDef && existingCharDef.type === 'TEXT') {
          const existingClean = existingCharKey.split('#')[0].trim();
          if (
            existingClean &&
            !existingClean.includes('/') &&
            !isIgnoredName(existingClean) &&
            !isSystemOrIgnoredPropName(existingClean)
          ) {
            propName = existingClean;
          }
          const existingDefault = String(existingCharDef.defaultValue || '').trim();
          if (existingDefault) {
            textDefaultVal = String(existingCharDef.defaultValue);
          } else {
            textDefaultVal = getDefaultTextPropertyValue(propName);
          }
        }

        if (!defsByGroup.group4.has(propName)) {
          defsByGroup.group4.set(propName, {
            name: propName,
            group: 4,
            type: 'TEXT',
            defaultValue: textDefaultVal,
            representativeNode: textNode,
            bindings: []
          });
        }

        const def = defsByGroup.group4.get(propName)!;
        if (variant === primaryVariant) {
          def.representativeNode = textNode;
          def.defaultValue = textDefaultVal;
        }
        if (!def.bindings.some(b => b.node === textNode && b.refType === 'characters')) {
          def.bindings.push({ node: textNode, refType: 'characters' });
        }

        // Optional text visibility control (Show<TextName>) - strictly disabled by default in full auto,
        // unless already bound on the component or explicitly enabled!
        // If the TEXT node is the sole child of a semantic wrapper FRAME (e.g. JSX tag frame <AlertTitle>),
        // bind the visibility boolean to the wrapper FRAME so hiding it collapses the frame cleanly without leaving an empty gap.
        const semanticTextWrapper =
          textNode.parent &&
          textNode.parent.type === 'FRAME' &&
          textNode.parent !== variant &&
          textNode.parent.children.length === 1
            ? (textNode.parent as FrameNode)
            : null;
        const visibilityTargetNode: SceneNode = semanticTextWrapper || textNode;

        const hasExistingTextVisibilityBinding = Boolean(
          (visibilityTargetNode.componentPropertyReferences &&
            (visibilityTargetNode.componentPropertyReferences as any).visible) ||
          (textNode.componentPropertyReferences &&
            (textNode.componentPropertyReferences as any).visible)
        );
        const allowTextVisibility = options?.enableTextVisibility === true ||
          hasExistingTextVisibilityBinding ||
          (options?.textVisibilityDecisions && (options.textVisibilityDecisions[propName] === true || options.textVisibilityDecisions[textNode.name] === true || options.textVisibilityDecisions[textNode.id] === true));

        if (allowTextVisibility && options?.enableBoolean !== false) {
          const textBoolPropName = propName.startsWith('Show')
            ? propName
            : `Show${propName.charAt(0).toUpperCase() + propName.slice(1)}`;

          if (!defsByGroup.group3.has(textBoolPropName)) {
            defsByGroup.group3.set(textBoolPropName, {
              name: textBoolPropName,
              group: 3,
              type: 'BOOLEAN',
              defaultValue: visibilityTargetNode.visible !== false,
              representativeNode: visibilityTargetNode,
              bindings: []
            });
          }

          const textBoolDef = defsByGroup.group3.get(textBoolPropName)!;
          if (variant === primaryVariant) {
            textBoolDef.representativeNode = visibilityTargetNode;
            textBoolDef.defaultValue = visibilityTargetNode.visible !== false;
          }
          if (!textBoolDef.bindings.some(b => b.node === visibilityTargetNode && b.refType === 'visible')) {
            textBoolDef.bindings.push({ node: visibilityTargetNode, refType: 'visible' });
          }
        }
      }
    }
  }

  for (const variant of variants) {
    const instances = collectDirectInstances(variant);
    instances.sort((a, b) => compareVisualSortScore(a, b, variant));

    const instanceNameIndex = new Map<string, number>();
    for (const inst of instances) {
      if (isInsideSlot(inst, variant)) continue;
      const raw = inst.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (
        raw.includes('statusbar') ||
        raw.includes('homeindicator') ||
        raw.includes('bezel') ||
        raw.includes('wrapper') ||
        raw.includes('iphone') ||
        raw === 'bg' ||
        raw.startsWith('bg') ||
        raw.includes('glass') ||
        inst.locked ||
        isSystemOrIgnoredNode(inst) ||
        isIgnoredName(inst.name) ||
        (inst.mainComponent && isIgnoredName(inst.mainComponent.name)) ||
        (inst.mainComponent?.parent && isIgnoredName(inst.mainComponent.parent.name))
      ) {
        try {
          inst.isExposedInstance = false;
        } catch (_) {}
        continue;
      }
      const cleanInfo = cleanInstancePropertyName(inst.name);
      if (cleanInfo.isSlot || /slot/i.test(inst.name) || isSystemOrIgnoredPropName(cleanInfo.propName)) continue;

      const maxCount = maxInstanceOccurrences.get(cleanInfo.propName) || 1;
      let propBaseName = cleanInfo.propName;
      if (maxCount > 1) {
        const idx = (instanceNameIndex.get(cleanInfo.propName) || 0) + 1;
        instanceNameIndex.set(cleanInfo.propName, idx);
        propBaseName = `${cleanInfo.propName} ${idx}`;
      }

      if (isSystemOrIgnoredPropName(propBaseName)) continue;

      const allowSwap = options?.enableInstanceSwap !== false;
      const isSpecificSwapDisabled =
        options?.disabledInstanceSwapNames?.some(n => n.toLowerCase() === propBaseName.toLowerCase() || n.toLowerCase() === cleanInfo.propName.toLowerCase()) ||
        (options?.instanceSwapDecisions && (options.instanceSwapDecisions[propBaseName] === false || options.instanceSwapDecisions[cleanInfo.propName] === false));

      const mainComp = inst.mainComponent;
      if (allowSwap && !isSpecificSwapDisabled && mainComp && mainComp.id) {
        if (!defsByGroup.group5.has(propBaseName)) {
          defsByGroup.group5.set(propBaseName, {
            name: propBaseName,
            group: 5,
            type: 'INSTANCE_SWAP',
            defaultValue: mainComp.id,
            representativeNode: inst,
            bindings: []
          });
        }

        const swapDef = defsByGroup.group5.get(propBaseName)!;
        if (variant === primaryVariant) {
          swapDef.representativeNode = inst;
          swapDef.defaultValue = mainComp.id;
        }
        if (!swapDef.bindings.some(b => b.node === inst && b.refType === 'mainComponent')) {
          swapDef.bindings.push({ node: inst, refType: 'mainComponent' });
        }
      }

      const allowInstanceShow = options?.enableInstanceShow !== false && options?.enableBoolean !== false;
      const isSpecificShowDisabled =
        (options?.instanceShowDecisions && (options.instanceShowDecisions[propBaseName] === false || options.instanceShowDecisions[cleanInfo.propName] === false));

      if (allowInstanceShow && !isSpecificShowDisabled) {
        const boolPropName = propBaseName.startsWith('Show')
          ? propBaseName
          : `Show${propBaseName.charAt(0).toUpperCase() + propBaseName.slice(1)}`;

        if (!isSystemOrIgnoredPropName(boolPropName)) {
          if (!defsByGroup.group3.has(boolPropName)) {
            defsByGroup.group3.set(boolPropName, {
              name: boolPropName,
              group: 3,
              type: 'BOOLEAN',
              defaultValue: inst.visible !== false,
              representativeNode: inst,
              bindings: []
            });
          }

          const boolDef = defsByGroup.group3.get(boolPropName)!;
          if (variant === primaryVariant) {
            boolDef.representativeNode = inst;
            boolDef.defaultValue = inst.visible !== false;
          }
          if (!boolDef.bindings.some(b => b.node === inst && b.refType === 'visible')) {
            boolDef.bindings.push({ node: inst, refType: 'visible' });
          }
        }
      }

      // Optional: Expose Nested Instance in Figma Component Properties
      // Strictly avoid exposing system, OS or background instances!
      if (
        isSystemOrIgnoredNode(inst) ||
        isSystemOrIgnoredPropName(propBaseName) ||
        isSystemOrIgnoredPropName(cleanInfo.propName) ||
        isSystemOrIgnoredPropName(inst.name) ||
        (inst.mainComponent && isSystemOrIgnoredPropName(inst.mainComponent.name))
      ) {
        try {
          inst.isExposedInstance = false;
        } catch (_) {}
        continue;
      }
      const explicitNestedDecision =
        options?.nestedInstanceDecisions?.[propBaseName] ??
        options?.nestedInstanceDecisions?.[cleanInfo.propName] ??
        options?.nestedInstanceDecisions?.[inst.name] ??
        options?.nestedInstanceDecisions?.[inst.id];
      const shouldExposeNested = explicitNestedDecision !== undefined
        ? Boolean(explicitNestedDecision)
        : (options?.enableNestedInstances === true
            ? !isIconInstanceNode(inst)
            : Boolean(inst.isExposedInstance));

      try {
        const wasAlreadyExposed = Boolean(inst.isExposedInstance);
        if (wasAlreadyExposed !== shouldExposeNested) {
          inst.isExposedInstance = shouldExposeNested;
          if (shouldExposeNested && variant === primaryVariant) {
            nestedInstancesCount++;
          }
        }
      } catch (_) {}
    }

    // Strictly exclude instances inside Slot containers from being exposed
    const slotsInVariant = findDirectSlotContainers(variant);
    for (const slotContainer of slotsInVariant) {
      if ('children' in slotContainer && Array.isArray((slotContainer as any).children)) {
        for (const ch of (slotContainer as any).children) {
          if (ch.type === 'INSTANCE') {
            try {
              (ch as InstanceNode).isExposedInstance = false;
            } catch (_) {}
          }
        }
      }
    }
  }

  const hasExistingNativeSlotsInHost = variants.some(v =>
    findDirectSlotContainers(v).some(s => (s as any).type === 'SLOT')
  );

  if (options?.enableSlotExtract !== false || hasExistingNativeSlotsInHost) {
    if (options?.enableSlotExtract !== false && !hasExistingNativeSlotsInHost) {
      for (const variant of variants) {
        const vSlots = findDirectSlotContainers(variant);
        for (const sf of vSlots) {
          sanitizeSlotFrame(sf, sf.parent);
        }
        if (vSlots.length === 1) {
          vSlots[0].name = 'Slot';
        } else if (vSlots.length > 1) {
          vSlots.sort((a, b) => compareVisualSortScore(a, b, variant));
          vSlots.forEach((s, idx) => {
            s.name = idx === 0 ? 'Slot' : `Slot ${idx + 1}`;
          });
        }
      }
    }

    for (const variant of variants) {
      // Only register SLOT component properties for genuine native SlotNodes (type === 'SLOT')
      // so we never create orphaned "Slot (!)" properties for plain frames.
      const slots = findDirectSlotContainers(variant).filter(s => (s as any).type === 'SLOT');
      slots.sort((a, b) => compareVisualSortScore(a, b, variant));

      const slotNameIndex = new Map<string, number>();
      for (const slotFrame of slots) {
        if (!hasExistingNativeSlotsInHost) {
          sanitizeSlotFrame(slotFrame, slotFrame.parent);
        }
        const existingSlotRef = extractSlotPropertyRef(slotFrame, oldDefs);
        const existingPropBase = existingSlotRef ? existingSlotRef.propKey.split('#')[0].trim() : '';
        const rawName = (existingPropBase || slotFrame.name || '').trim();
        const baseSlotName = rawName || 'Slot';
        let propName = baseSlotName;
        const countMatching = slots.filter(s => {
          const sRef = extractSlotPropertyRef(s, oldDefs);
          const sName = (sRef ? sRef.propKey.split('#')[0].trim() : s.name || '').trim() || 'Slot';
          return sName.toLowerCase() === baseSlotName.toLowerCase();
        }).length;
        if (countMatching > 1) {
          const idx = (slotNameIndex.get(baseSlotName) || 0) + 1;
          slotNameIndex.set(baseSlotName, idx);
          propName = `${baseSlotName} ${idx}`;
        }

        if (!defsByGroup.group6.has(propName)) {
          defsByGroup.group6.set(propName, {
            name: propName,
            group: 6,
            type: 'SLOT',
            representativeNode: slotFrame,
            bindings: []
          });
        }

        const slotDef = defsByGroup.group6.get(propName)!;
        if (variant === primaryVariant) {
          slotDef.representativeNode = slotFrame;
        }
        if (!slotDef.bindings.some(b => b.node === slotFrame && b.refType === 'slot')) {
          slotDef.bindings.push({ node: slotFrame, refType: 'slot' });
        }

        const shouldCreateSlotVisibility =
          options?.enableSlotVisibility !== undefined
            ? options.enableSlotVisibility === true
            : (options?.enableSlotExtract !== false && !hasExistingNativeSlotsInHost && options?.enableBoolean !== false);

        if (shouldCreateSlotVisibility) {
          const slotBoolPropName = propName.startsWith('Show')
            ? propName
            : `Show${propName.charAt(0).toUpperCase() + propName.slice(1)}`;

          if (!defsByGroup.group3.has(slotBoolPropName)) {
            defsByGroup.group3.set(slotBoolPropName, {
              name: slotBoolPropName,
              group: 3,
              type: 'BOOLEAN',
              defaultValue: slotFrame.visible !== false,
              representativeNode: slotFrame,
              bindings: []
            });
          }

          const slotBoolDef = defsByGroup.group3.get(slotBoolPropName)!;
          if (variant === primaryVariant) {
            slotBoolDef.representativeNode = slotFrame;
            slotBoolDef.defaultValue = slotFrame.visible !== false;
          }
          if (!slotBoolDef.bindings.some(b => b.node === slotFrame && b.refType === 'visible')) {
            slotBoolDef.bindings.push({ node: slotFrame, refType: 'visible' });
          }
        }
      }
    }
  }

  const isDisallowedProp = (name: string, type: string) => {
    if (isSystemOrIgnoredPropName(name)) return true;
    const lower = name.toLowerCase().replace(/[\s_#\d-]+/g, '');
    if (lower === 'slot' && type !== 'SLOT') return true;
    if (lower === 'showitem' || lower.startsWith('showitem')) return true;
    if (lower === 'item' && (type === 'INSTANCE_SWAP' || type === 'BOOLEAN')) return true;
    return false;
  };

  // Track every (node, refType) already claimed by newly computed target definitions so we NEVER
  // resurrect stale/renamed old properties alongside updated ones on re-runs.
  const claimedNodeRefs = new Set<string>();
  for (const grp of [defsByGroup.group3, defsByGroup.group4, defsByGroup.group5, defsByGroup.group6]) {
    for (const def of grp.values()) {
      for (const b of def.bindings) {
        claimedNodeRefs.add(`${b.node.id}:${b.refType}`);
      }
    }
  }

  for (const key of Object.keys(oldDefs)) {
    const oldDef = oldDefs[key];
    if (!oldDef || oldDef.type === 'VARIANT' || (oldDef.type as string) === 'SLOT') continue;
    const cleanName = key.split('#')[0].trim();
    if (isDisallowedProp(cleanName, oldDef.type) || isIgnoredName(cleanName) || isIgnoredName(key)) continue;

    const bindings = (existingBindingsByPropKey.get(key) || []).filter(
      b => !isInsideSlot(b.node, primaryVariant) && !claimedNodeRefs.has(`${b.node.id}:${b.refType}`)
    );
    if (bindings.length === 0) continue;

    const repNode = bindings.find(b => primaryVariant === propertyHost || !b.node.parent || b.node.id.startsWith(primaryVariant.id.split(';')[0]))?.node || bindings[0].node;
    if (isInsideSlot(repNode, primaryVariant)) continue;

    if (oldDef.type === 'BOOLEAN') {
      if (!defsByGroup.group3.has(cleanName)) {
        defsByGroup.group3.set(cleanName, {
          name: cleanName,
          group: 3,
          type: 'BOOLEAN',
          defaultValue: Boolean(oldDef.defaultValue),
          representativeNode: repNode,
          bindings
        });
      } else {
        const existing = defsByGroup.group3.get(cleanName)!;
        existing.defaultValue = Boolean(oldDef.defaultValue);
      }
    } else if (oldDef.type === 'TEXT') {
      const existingTextDefault = String(oldDef.defaultValue || '').trim();
      const textDefaultVal = existingTextDefault ? String(oldDef.defaultValue) : getDefaultTextPropertyValue(cleanName);
      if (!defsByGroup.group4.has(cleanName)) {
        defsByGroup.group4.set(cleanName, {
          name: cleanName,
          group: 4,
          type: 'TEXT',
          defaultValue: textDefaultVal,
          representativeNode: repNode,
          bindings
        });
      } else {
        const existing = defsByGroup.group4.get(cleanName)!;
        if (!String(existing.defaultValue || '').trim()) {
          existing.defaultValue = textDefaultVal;
        }
      }
    } else if (oldDef.type === 'INSTANCE_SWAP') {
      if (!defsByGroup.group5.has(cleanName)) {
        defsByGroup.group5.set(cleanName, {
          name: cleanName,
          group: 5,
          type: 'INSTANCE_SWAP',
          defaultValue: String(oldDef.defaultValue),
          preferredValues: (oldDef as any).preferredValues,
          representativeNode: repNode,
          bindings
        });
      } else {
        const existing = defsByGroup.group5.get(cleanName)!;
        if ((oldDef as any).preferredValues && !existing.preferredValues) {
          existing.preferredValues = (oldDef as any).preferredValues;
        }
      }
    }
  }

  const sortGroup = (map: Map<string, TargetPropDef>): TargetPropDef[] => {
    const list = Array.from(map.values());
    list.sort((a, b) => {
      if (a.representativeNode && b.representativeNode) {
        return compareVisualSortScore(a.representativeNode, b.representativeNode, primaryVariant);
      }
      if (a.representativeNode) return -1;
      if (b.representativeNode) return 1;
      return a.name.localeCompare(b.name);
    });
    return list;
  };

  const sortedGroup3 = sortGroup(defsByGroup.group3);
  const sortedGroup4 = sortGroup(defsByGroup.group4);
  const sortedGroup5 = sortGroup(defsByGroup.group5);
  const sortedGroup6 = sortGroup(defsByGroup.group6);

  const fullSortedList = [...sortedGroup3, ...sortedGroup4, ...sortedGroup5, ...sortedGroup6];

  const detachReferencesToKey = (propKeyToRemove: string) => {
    const unbindInSubtree = (n: SceneNode) => {
      if (!n || (n as any).removed) return;
      try {
        if ('componentPropertyReferences' in n && (n as any).componentPropertyReferences) {
          const rawRefs = (n as any).componentPropertyReferences as Record<string, string>;
          const keptRefs: Record<string, string> = {};
          let changed = false;
          for (const [field, val] of Object.entries(rawRefs)) {
            if (val === propKeyToRemove) {
              changed = true;
            } else if (typeof val === 'string') {
              keptRefs[field] = val;
            }
          }
          if (changed) {
            try {
              (n as any).componentPropertyReferences = Object.keys(keptRefs).length > 0 ? keptRefs : null;
            } catch (_) {}
          }
        }
      } catch (_) {}
      if ('children' in n && Array.isArray((n as any).children)) {
        for (const ch of (n as any).children) {
          unbindInSubtree(ch as SceneNode);
        }
      }
    };
    for (const v of variants) {
      unbindInSubtree(v);
    }
  };

  // PASS 1: Plan final deduplicated property names and match each target def to an existing
  // property key in-place (Priority A: existing binding match; Priority B: exact type+name match).
  interface PlannedPropertyOp {
    def: TargetPropDef;
    finalPropName: string;
    matchedExistingKey: string | null;
  }

  const usedPropNames = new Set<string>();
  const plannedReuseKeys = new Set<string>();
  const plannedOps: PlannedPropertyOp[] = [];

  const oldKeysByTypeAndLowerName = new Map<string, string[]>();
  for (const key of Object.keys(oldDefs)) {
    const d = oldDefs[key];
    if (!d || d.type === 'VARIANT' || (d.type as string) === 'SLOT') continue;
    const clean = key.split('#')[0].trim().toLowerCase();
    const mapKey = `${d.type}:${clean}`;
    if (!oldKeysByTypeAndLowerName.has(mapKey)) oldKeysByTypeAndLowerName.set(mapKey, []);
    oldKeysByTypeAndLowerName.get(mapKey)!.push(key);
  }

  for (const def of fullSortedList) {
    if (isIgnoredName(def.name)) continue;
    let finalPropName = def.name;
    let counter = 1;
    while (usedPropNames.has(finalPropName.toLowerCase())) {
      counter++;
      finalPropName = `${def.name} ${counter}`;
    }
    if (isIgnoredName(finalPropName)) continue;
    usedPropNames.add(finalPropName.toLowerCase());

    let matchedExistingKey: string | null = null;
    if (def.type !== 'SLOT') {
      // Priority A: Reuse an existing property of the same type already bound to these exact nodes
      const bindingVoteCounts = new Map<string, number>();
      for (const b of def.bindings) {
        const boundKey = existingPropKeyByNodeRef.get(`${b.node.id}:${b.refType}`);
        if (boundKey && !plannedReuseKeys.has(boundKey) && oldDefs[boundKey]?.type === def.type) {
          bindingVoteCounts.set(boundKey, (bindingVoteCounts.get(boundKey) || 0) + 1);
        }
      }
      let bestVoteKey: string | null = null;
      let bestVoteCount = 0;
      for (const [k, cnt] of bindingVoteCounts.entries()) {
        const cleanMatches = k.split('#')[0].trim().toLowerCase() === finalPropName.toLowerCase();
        const weighted = cnt * 10 + (cleanMatches ? 1 : 0);
        if (weighted > bestVoteCount) {
          bestVoteCount = weighted;
          bestVoteKey = k;
        }
      }
      if (bestVoteKey) {
        matchedExistingKey = bestVoteKey;
      }

      // Priority B: Reuse an unused existing property with identical type and clean name
      if (!matchedExistingKey) {
        const candidates = oldKeysByTypeAndLowerName.get(`${def.type}:${finalPropName.toLowerCase()}`) || [];
        const freeCandidate = candidates.find(k => !plannedReuseKeys.has(k));
        if (freeCandidate) {
          matchedExistingKey = freeCandidate;
        }
      }

      if (matchedExistingKey) {
        plannedReuseKeys.add(matchedExistingKey);
      }
    }

    plannedOps.push({ def, finalPropName, matchedExistingKey });
  }

  // Check whether existing Figma panel order already aligns with plannedOps (Group 3 -> Group 4 -> Group 5 -> Group 6)
  // so any new property (e.g. ShowSlot in Group 3) is placed with its group instead of appended at the very bottom.
  const existingOrderedNonVariantKeys = Object.keys(oldDefs).filter(k => {
    const d = oldDefs[k];
    return Boolean(d && d.type !== 'VARIANT');
  });
  const plannedExistingSequence: string[] = [];
  let sawNewOp = false;
  let hasNewOpBeforeExisting = false;

  for (const op of plannedOps) {
    let resolvedKey = op.matchedExistingKey;
    if (!resolvedKey && op.def.type === 'SLOT') {
      const slotRef =
        extractSlotPropertyRef(op.def.representativeNode, oldDefs) ||
        op.def.bindings.map(b => extractSlotPropertyRef(b.node, oldDefs)).find(Boolean);
      if (slotRef && oldDefs[slotRef.propKey] && (oldDefs[slotRef.propKey].type as string) === 'SLOT') {
        resolvedKey = slotRef.propKey;
      }
    }
    if (resolvedKey) {
      if (sawNewOp) hasNewOpBeforeExisting = true;
      plannedExistingSequence.push(resolvedKey);
    } else {
      sawNewOp = true;
    }
  }

  const keptExistingKeysInOrder = existingOrderedNonVariantKeys.filter(k => plannedExistingSequence.includes(k));
  const isExistingRelativeOrderMatching =
    keptExistingKeysInOrder.length === plannedExistingSequence.length &&
    keptExistingKeysInOrder.every((k, idx) => k === plannedExistingSequence[idx]);
  const canReconcileInPlace = isExistingRelativeOrderMatching && !hasNewOpBeforeExisting;

  // PASS 2: Delete obsolete/duplicate properties (or non-VARIANT / non-SLOT properties when reordering is required).
  // Never delete existing native SLOT properties because deleting a SLOT property breaks/reverts SlotNodes!
  if (!canReconcileInPlace) {
    for (const key of Object.keys(oldDefs)) {
      const d = oldDefs[key];
      if (!d || d.type === 'VARIANT' || (d.type as string) === 'SLOT') continue;
      detachReferencesToKey(key);
      try {
        propertyHost.deleteComponentProperty(key);
        for (const op of plannedOps) {
          if (op.matchedExistingKey === key) {
            op.matchedExistingKey = null;
          }
        }
      } catch (delErr) {
        console.warn(`[AutoProps] Could not delete property ${key} during reorder on ${propertyHost.name}:`, delErr);
      }
    }
  } else {
    for (const key of Object.keys(oldDefs)) {
      const d = oldDefs[key];
      if (!d || d.type === 'VARIANT' || (d.type as string) === 'SLOT') continue;
      if (!plannedReuseKeys.has(key)) {
        detachReferencesToKey(key);
        try {
          propertyHost.deleteComponentProperty(key);
        } catch (delErr) {
          console.warn(`[AutoProps] Could not delete obsolete property ${key} on ${propertyHost.name}:`, delErr);
        }
      }
    }
  }

  // PASS 3: Reconcile in-place (rename changed keys, add only missing keys, update bindings)
  const usedSlotKeys = new Set<string>();
  const usedKeys = new Set<string>();

  for (const { def, finalPropName, matchedExistingKey } of plannedOps) {
    let newKey: string | null = null;
    let wasReusedExistingKey = false;
    const fallbackTextDefault = getDefaultTextPropertyValue(finalPropName);
    const isIconTextLayer =
      def.type === 'TEXT' &&
      (finalPropName.trim().toLowerCase() === 'icon' ||
        def.bindings.some(
          (b) => b.node && (b.node as any).type === 'TEXT' && ((b.node as any).name || '').trim().toLowerCase() === 'icon'
        ));
    const targetTextValue =
      def.type === 'TEXT'
        ? (isIconTextLayer
            ? 'help'
            : (String(def.defaultValue || '').trim() ? String(def.defaultValue) : fallbackTextDefault))
        : finalPropName;

    try {
      if (matchedExistingKey && def.type !== 'SLOT') {
        newKey = matchedExistingKey;
        wasReusedExistingKey = true;
        const currentClean = matchedExistingKey.split('#')[0].trim();
        if (currentClean !== finalPropName && propertyHost.editComponentProperty) {
          try {
            newKey = propertyHost.editComponentProperty(matchedExistingKey, { name: finalPropName }) || matchedExistingKey;
          } catch (renErr) {
            console.warn(`[AutoProps] Could not rename property "${matchedExistingKey}" -> "${finalPropName}":`, renErr);
          }
        }
        if (def.type === 'TEXT' && propertyHost.editComponentProperty) {
          const curDef = safeGetComponentPropertyDefinitions(propertyHost)[newKey];
          if (curDef && (isIconTextLayer ? String(curDef.defaultValue || '') !== 'help' : !String(curDef.defaultValue || '').trim())) {
            try {
              propertyHost.editComponentProperty(newKey, { defaultValue: targetTextValue });
            } catch (_) {}
          }
        }
        usedKeys.add(newKey);
      } else if (def.type === 'BOOLEAN') {
        newKey = propertyHost.addComponentProperty(finalPropName, 'BOOLEAN', Boolean(def.defaultValue));
        usedKeys.add(newKey);
        booleanPropsCount++;
      } else if (def.type === 'TEXT') {
        newKey = propertyHost.addComponentProperty(finalPropName, 'TEXT', targetTextValue);
        usedKeys.add(newKey);
        textPropsCount++;
      } else if (def.type === 'INSTANCE_SWAP') {
        newKey = propertyHost.addComponentProperty(
          finalPropName,
          'INSTANCE_SWAP',
          String(def.defaultValue),
          def.preferredValues ? { preferredValues: def.preferredValues } : undefined
        );
        usedKeys.add(newKey);
        instanceSwapPropsCount++;
      } else if (def.type === 'SLOT') {
        const hasNativeSlotNode = def.bindings.some(b => (b.node as any).type === 'SLOT');
        if (!hasNativeSlotNode) continue;

        const currentDefs = safeGetComponentPropertyDefinitions(propertyHost);
        // 0. Prefer the SLOT property key ALREADY referenced by the representative (or any) native SlotNode
        let matchedKey: string | undefined = undefined;
        let discoveredSlotField: string | undefined = undefined;

        const repRef = extractSlotPropertyRef(def.representativeNode, currentDefs);
        if (repRef && !usedSlotKeys.has(repRef.propKey) && currentDefs[repRef.propKey] && (currentDefs[repRef.propKey].type as string) === 'SLOT') {
          matchedKey = repRef.propKey;
          discoveredSlotField = repRef.field;
        }

        if (!matchedKey) {
          for (const b of def.bindings) {
            const refInfo = extractSlotPropertyRef(b.node, currentDefs);
            if (
              refInfo &&
              !usedSlotKeys.has(refInfo.propKey) &&
              currentDefs[refInfo.propKey] &&
              (currentDefs[refInfo.propKey].type as string) === 'SLOT'
            ) {
              matchedKey = refInfo.propKey;
              discoveredSlotField = refInfo.field;
              break;
            }
          }
        }

        // 1. Check for exact matching unbound slot property by name
        if (!matchedKey) {
          matchedKey = Object.keys(currentDefs).find(k => {
            if (usedSlotKeys.has(k)) return false;
            const d = currentDefs[k];
            if (!d || (d.type as string) !== 'SLOT') return false;
            const clean = k.split('#')[0].trim().toLowerCase();
            return clean === finalPropName.toLowerCase();
          });
        }

        // 2. Fallback to any unused slot property
        if (!matchedKey) {
          matchedKey = Object.keys(currentDefs).find(k => {
            if (usedSlotKeys.has(k)) return false;
            const d = currentDefs[k];
            return d && (d.type as string) === 'SLOT';
          });
        }

        if (matchedKey) {
          const currentClean = matchedKey.split('#')[0].trim();
          if (currentClean !== finalPropName && propertyHost.editComponentProperty) {
            try {
              matchedKey = propertyHost.editComponentProperty(matchedKey, { name: finalPropName }) || matchedKey;
            } catch (_) {}
          }
          newKey = matchedKey;
        } else {
          try {
            newKey = (propertyHost as any).addComponentProperty(finalPropName, 'SLOT', '' as any);
          } catch (e1) {
            try {
              newKey = (propertyHost as any).addComponentProperty(finalPropName, 'SLOT');
            } catch (e2) {
              console.warn(`[AutoProps] Failed to addComponentProperty SLOT "${finalPropName}":`, e2);
            }
          }
        }

        if (newKey) {
          usedSlotKeys.add(newKey);
          usedKeys.add(newKey);
          (def as any)._slotField = discoveredSlotField;
        }
      }
    } catch (addErr) {
      console.warn(`[AutoProps] Failed to addComponentProperty "${finalPropName}" on ${propertyHost.name}:`, addErr);
    }

    if (newKey) {
      for (const binding of def.bindings) {
        try {
          if (binding.refType === 'characters' && binding.node.type === 'TEXT') {
            const textNode = binding.node as TextNode;
            const alreadyBoundToThisKey =
              (textNode.componentPropertyReferences as any)?.characters === newKey ||
              (wasReusedExistingKey && (textNode.componentPropertyReferences as any)?.characters === matchedExistingKey);
            if (!alreadyBoundToThisKey && textNode.characters !== targetTextValue) {
              syncSetCharacters(textNode, targetTextValue);
            }
          }
          if (binding.refType === 'slot') {
            sanitizeSlotFrame(binding.node, binding.node.parent);
            const currentDefs = safeGetComponentPropertyDefinitions(propertyHost);
            const boundOk = bindSlotPropertyRef(
              binding.node,
              newKey,
              (def as any)._slotField,
              currentDefs
            );
            if (!boundOk) {
              // Preserve the node's own active SLOT property if Figma disallowed rebinding across variants
              const fallbackRef = extractSlotPropertyRef(binding.node, currentDefs);
              if (fallbackRef && currentDefs[fallbackRef.propKey] && (currentDefs[fallbackRef.propKey].type as string) === 'SLOT') {
                usedSlotKeys.add(fallbackRef.propKey);
                usedKeys.add(fallbackRef.propKey);
              } else {
                console.warn(`[AutoProps] Could not bind slot reference on ${binding.node.name} to ${newKey}`);
              }
            }
          } else {
            const currentRef = (binding.node.componentPropertyReferences as any)?.[binding.refType];
            if (currentRef !== newKey) {
              try {
                binding.node.componentPropertyReferences = {
                  ...(binding.node.componentPropertyReferences || {}),
                  [binding.refType]: newKey
                };
              } catch (_) {}
            }
          }
        } catch (bindErr) {
          console.warn(`[AutoProps] Could not set ${binding.refType} reference on ${binding.node.name}:`, bindErr);
        }
      }
    }
  }

  // Final cleanup: delete any remaining obsolete or duplicate property key not in usedKeys / usedSlotKeys.
  // Before deleting any SLOT property, verify no live SlotNode in any variant still references it!
  const postDefs = safeGetComponentPropertyDefinitions(propertyHost);
  for (const variant of variants) {
    for (const liveSlot of findDirectSlotContainers(variant)) {
      if ((liveSlot as any).type === 'SLOT') {
        const liveRef = extractSlotPropertyRef(liveSlot, postDefs);
        if (liveRef) {
          usedSlotKeys.add(liveRef.propKey);
          usedKeys.add(liveRef.propKey);
        }
      }
    }
  }
  for (const k of Object.keys(postDefs)) {
    const d = postDefs[k];
    if (!d || d.type === 'VARIANT') continue;
    if ((d.type as string) === 'SLOT') {
      if (!usedSlotKeys.has(k)) {
        try {
          propertyHost.deleteComponentProperty(k);
        } catch (delSlotErr) {
          console.warn(`[AutoProps] Could not delete redundant slot property ${k} on ${propertyHost.name}:`, delSlotErr);
        }
      }
    } else if (!usedKeys.has(k)) {
      detachReferencesToKey(k);
      try {
        propertyHost.deleteComponentProperty(k);
      } catch (delErr) {
        console.warn(`[AutoProps] Could not delete obsolete property ${k} on ${propertyHost.name}:`, delErr);
      }
    }
  }

  // Final post-purge: Ensure all ignored properties and bindings are completely removed
  try {
    purgeIgnoredPropertiesAndReferencesSync(propertyHost);
  } catch (_) {}

  return { textPropsCount, instanceSwapPropsCount, booleanPropsCount, nestedInstancesCount };
  } catch (err) {
    console.warn('[cleanRebuildComponentProperties] Error caught:', err);
    return { textPropsCount, instanceSwapPropsCount, booleanPropsCount, nestedInstancesCount };
  }
}


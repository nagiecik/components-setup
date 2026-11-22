// Destroyer Utility: recursively unbinds all variables, detaches all styles, and clears variable modes
import { loadFontsForTextNode } from '../utils/fonts';

export interface DestroyerResult {
  processedNodes: number;
  unboundVariables: number;
  detachedStyles: number;
  clearedModes: number;
}

const INDIRECT_BOUND_VARIABLE_CONTAINERS = new Set([
  'fills',
  'strokes',
  'effects',
  'layoutGrids',
  'componentProperties',
]);

const TEXT_BINDABLE_FIELDS: ReadonlySet<VariableBindableTextField> = new Set([
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontWeight',
  'letterSpacing',
  'lineHeight',
  'paragraphSpacing',
  'paragraphIndent',
]);

function collectNodesRecursively(
  roots: readonly SceneNode[],
  collected: SceneNode[] = [],
  visitedIds: Set<string> = new Set()
): SceneNode[] {
  for (const node of roots) {
    if (!node || node.removed) continue;
    if (visitedIds.has(node.id)) continue;
    visitedIds.add(node.id);
    collected.push(node);

    if ('children' in node && Array.isArray((node as ChildrenMixin).children)) {
      collectNodesRecursively((node as ChildrenMixin).children as readonly SceneNode[], collected, visitedIds);
    }
  }
  return collected;
}

function stripPaintsVariables(paints: readonly Paint[]): { next: Paint[]; count: number } {
  let count = 0;
  const next: Paint[] = paints.map((paint) => {
    if (paint.type === 'SOLID') {
      const boundVars = (paint as any).boundVariables;
      if (boundVars && Object.keys(boundVars).length > 0) {
        count += Object.keys(boundVars).length;
        try {
          return figma.variables.setBoundVariableForPaint(paint, 'color', null);
        } catch {
          const clone = { ...paint };
          delete (clone as any).boundVariables;
          return clone;
        }
      }
      return paint;
    }

    if (
      (paint.type === 'GRADIENT_LINEAR' ||
        paint.type === 'GRADIENT_RADIAL' ||
        paint.type === 'GRADIENT_ANGULAR' ||
        paint.type === 'GRADIENT_DIAMOND') &&
      Array.isArray(paint.gradientStops)
    ) {
      let stopsChanged = false;
      const cleanedStops: ColorStop[] = paint.gradientStops.map((stop) => {
        const stopBound = (stop as any).boundVariables;
        if (stopBound && Object.keys(stopBound).length > 0) {
          stopsChanged = true;
          count += Object.keys(stopBound).length;
          return {
            color: stop.color,
            position: stop.position,
          };
        }
        return stop;
      });
      if (stopsChanged) {
        return {
          ...paint,
          gradientStops: cleanedStops,
        };
      }
    }

    return paint;
  });

  return { next, count };
}

function stripEffectsVariables(effects: readonly Effect[]): { next: Effect[]; count: number } {
  let count = 0;
  const next: Effect[] = effects.map((effect) => {
    const boundVars = (effect as any).boundVariables;
    if (!boundVars || typeof boundVars !== 'object') return effect;

    const fields = Object.keys(boundVars) as VariableBindableEffectField[];
    if (fields.length === 0) return effect;

    let current: Effect = effect;
    for (const field of fields) {
      if (!boundVars[field]) continue;
      try {
        current = figma.variables.setBoundVariableForEffect(
          current as DropShadowEffect | InnerShadowEffect | BlurEffect,
          field,
          null
        );
        count++;
      } catch {
        // Ignore fields unsupported on this specific effect subtype
      }
    }
    return current;
  });

  return { next, count };
}

function stripLayoutGridVariables(grids: readonly LayoutGrid[]): { next: LayoutGrid[]; count: number } {
  let count = 0;
  const next: LayoutGrid[] = grids.map((grid) => {
    const boundVars = (grid as any).boundVariables;
    if (!boundVars || typeof boundVars !== 'object') return grid;

    const fields = Object.keys(boundVars) as VariableBindableLayoutGridField[];
    if (fields.length === 0) return grid;

    let current: LayoutGrid = grid;
    for (const field of fields) {
      if (!boundVars[field]) continue;
      try {
        current = figma.variables.setBoundVariableForLayoutGrid(current, field, null);
        count++;
      } catch {
        // Ignore fields unsupported on this grid type
      }
    }
    return current;
  });

  return { next, count };
}

async function detachNodeStyles(node: SceneNode, ensureTextFontsLoaded: () => Promise<void>): Promise<number> {
  let detached = 0;

  if (node.type === 'TEXT') {
    const textNode = node as TextNode;

    if (textNode.textStyleId === figma.mixed) {
      await ensureTextFontsLoaded();
      try {
        const segments = textNode.getStyledTextSegments(['textStyleId']);
        for (const seg of segments) {
          if (seg.textStyleId) {
            await textNode.setRangeTextStyleIdAsync(seg.start, seg.end, '');
            detached++;
          }
        }
      } catch {}
    } else if (typeof textNode.textStyleId === 'string' && textNode.textStyleId.length > 0) {
      await ensureTextFontsLoaded();
      try {
        await textNode.setTextStyleIdAsync('');
        detached++;
      } catch {}
    }

    if (textNode.fillStyleId === figma.mixed) {
      await ensureTextFontsLoaded();
      try {
        const segments = textNode.getStyledTextSegments(['fillStyleId']);
        for (const seg of segments) {
          if (seg.fillStyleId) {
            await textNode.setRangeFillStyleIdAsync(seg.start, seg.end, '');
            detached++;
          }
        }
      } catch {}
    } else if (typeof textNode.fillStyleId === 'string' && textNode.fillStyleId.length > 0) {
      await ensureTextFontsLoaded();
      try {
        await textNode.setFillStyleIdAsync('');
        detached++;
      } catch {}
    }
  } else {
    if ('fillStyleId' in node && typeof (node as any).fillStyleId === 'string' && (node as any).fillStyleId.length > 0) {
      try {
        if (typeof (node as any).setFillStyleIdAsync === 'function') {
          await (node as any).setFillStyleIdAsync('');
          detached++;
        }
      } catch {}
    }
  }

  const styleChannels: Array<[string, string]> = [
    ['strokeStyleId', 'setStrokeStyleIdAsync'],
    ['effectStyleId', 'setEffectStyleIdAsync'],
    ['gridStyleId', 'setGridStyleIdAsync'],
  ];

  for (const [propKey, setterKey] of styleChannels) {
    if (propKey in node && typeof (node as any)[propKey] === 'string' && (node as any)[propKey].length > 0) {
      try {
        if (typeof (node as any)[setterKey] === 'function') {
          await (node as any)[setterKey]('');
          detached++;
        }
      } catch {}
    }
  }

  return detached;
}

async function unbindNodeAndRangeVariables(
  node: SceneNode,
  ensureTextFontsLoaded: () => Promise<void>
): Promise<number> {
  let unbound = 0;

  // 1. Paint variables (fills & strokes) — run after fill/stroke style detachment
  if (node.type === 'TEXT') {
    const textNode = node as TextNode;
    if (textNode.fills === figma.mixed) {
      try {
        const segments = textNode.getStyledTextSegments(['fills']);
        for (const seg of segments) {
          if (Array.isArray(seg.fills)) {
            const { next, count } = stripPaintsVariables(seg.fills);
            if (count > 0) {
              await ensureTextFontsLoaded();
              textNode.setRangeFills(seg.start, seg.end, next);
              unbound += count;
            }
          }
        }
      } catch {}
    } else if (Array.isArray(textNode.fills)) {
      const { next, count } = stripPaintsVariables(textNode.fills);
      if (count > 0) {
        await ensureTextFontsLoaded();
        textNode.fills = next;
        unbound += count;
      }
    }
  } else if ('fills' in node && Array.isArray((node as any).fills)) {
    const { next, count } = stripPaintsVariables((node as any).fills as readonly Paint[]);
    if (count > 0) {
      try {
        (node as any).fills = next;
        unbound += count;
      } catch {}
    }
  }

  if ('strokes' in node && Array.isArray((node as any).strokes)) {
    const { next, count } = stripPaintsVariables((node as any).strokes as readonly Paint[]);
    if (count > 0) {
      try {
        (node as any).strokes = next;
        unbound += count;
      } catch {}
    }
  }

  // 2. Effect variables
  if ('effects' in node && Array.isArray((node as any).effects)) {
    const { next, count } = stripEffectsVariables((node as any).effects as readonly Effect[]);
    if (count > 0) {
      try {
        (node as any).effects = next;
        unbound += count;
      } catch {}
    }
  }

  // 3. Layout grid variables
  if ('layoutGrids' in node && Array.isArray((node as any).layoutGrids)) {
    const { next, count } = stripLayoutGridVariables((node as any).layoutGrids as readonly LayoutGrid[]);
    if (count > 0) {
      try {
        (node as any).layoutGrids = next;
        unbound += count;
      } catch {}
    }
  }

  // 4. Text-range bound variables (typography tokens)
  if (node.type === 'TEXT') {
    const textNode = node as TextNode;
    if (textNode.characters.length > 0 && typeof textNode.getStyledTextSegments === 'function') {
      try {
        const segments = textNode.getStyledTextSegments(['boundVariables']);
        for (const seg of segments) {
          const segVars = (seg as any).boundVariables as Record<string, unknown> | undefined;
          if (!segVars) continue;
          for (const field of Object.keys(segVars)) {
            if (!TEXT_BINDABLE_FIELDS.has(field as VariableBindableTextField)) continue;
            if (!segVars[field]) continue;
            await ensureTextFontsLoaded();
            try {
              textNode.setRangeBoundVariable(seg.start, seg.end, field as VariableBindableTextField, null);
              unbound++;
            } catch {}
          }
        }
      } catch {}
    }
  }

  // 5. Direct node boundVariables (width, height, padding, gap, radius, strokeWeight, opacity, visible, characters, etc.)
  const boundVars = ('boundVariables' in node ? (node as any).boundVariables : null) as
    | Record<string, unknown>
    | null
    | undefined;
  if (boundVars && typeof boundVars === 'object' && 'setBoundVariable' in node) {
    for (const field of Object.keys(boundVars)) {
      if (INDIRECT_BOUND_VARIABLE_CONTAINERS.has(field)) continue;
      if (!boundVars[field]) continue;
      try {
        if (node.type === 'TEXT' && TEXT_BINDABLE_FIELDS.has(field as VariableBindableTextField)) {
          await ensureTextFontsLoaded();
        }
        (node as any).setBoundVariable(field as VariableBindableNodeField | VariableBindableTextField, null);
        unbound++;
      } catch {}
    }
  }

  // 6. Instance component property variable bindings
  if (node.type === 'INSTANCE') {
    const inst = node as InstanceNode;
    try {
      const props = inst.componentProperties;
      if (props && typeof props === 'object') {
        const overridesToReset: Record<string, string | boolean> = {};
        let propUnbindCount = 0;
        for (const [propName, propData] of Object.entries(props)) {
          if (propData?.boundVariables && Object.keys(propData.boundVariables).length > 0) {
            overridesToReset[propName] = propData.value;
            propUnbindCount++;
          }
        }
        if (propUnbindCount > 0) {
          inst.setProperties(overridesToReset);
          unbound += propUnbindCount;
        }
      }
    } catch {}
  }

  return unbound;
}

async function clearExplicitModes(node: SceneNode): Promise<number> {
  if (
    !('explicitVariableModes' in node) ||
    !(node as any).explicitVariableModes ||
    typeof (node as any).clearExplicitVariableModeForCollection !== 'function'
  ) {
    return 0;
  }

  const colIds = Object.keys((node as any).explicitVariableModes as Record<string, string>);
  let cleared = 0;
  for (const colId of colIds) {
    try {
      const collection = await figma.variables.getVariableCollectionByIdAsync(colId);
      if (collection) {
        (node as any).clearExplicitVariableModeForCollection(collection);
        cleared++;
      }
    } catch {}
  }
  return cleared;
}

/**
 * Recursively strips all variable bindings, styles, and explicit variable modes
 * across every selected node and all nested child layers down to leaf nodes.
 */
export async function runDestroyerOnSelection(): Promise<DestroyerResult> {
  const selection = figma.currentPage.selection;
  if (!selection || selection.length === 0) {
    figma.notify('Select at least one element on canvas.', { error: true });
    return { processedNodes: 0, unboundVariables: 0, detachedStyles: 0, clearedModes: 0 };
  }

  const allNodes = collectNodesRecursively(selection);
  let unboundVariables = 0;
  let detachedStyles = 0;
  let clearedModes = 0;

  for (const node of allNodes) {
    if (node.removed) continue;

    let fontsLoaded = false;
    const ensureTextFontsLoaded = async () => {
      if (fontsLoaded || node.type !== 'TEXT') return;
      fontsLoaded = true;
      await loadFontsForTextNode(node as TextNode);
    };

    detachedStyles += await detachNodeStyles(node, ensureTextFontsLoaded);
    unboundVariables += await unbindNodeAndRangeVariables(node, ensureTextFontsLoaded);
    clearedModes += await clearExplicitModes(node);
  }

  return {
    processedNodes: allNodes.length,
    unboundVariables,
    detachedStyles,
    clearedModes,
  };
}

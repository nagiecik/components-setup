export type ShaderVariationIntensity = 'seed-only' | 'subtle' | 'medium' | 'wild';

export type ShaderParamRole =
  | 'seed'
  | 'angle'
  | 'point'
  | 'number'
  | 'color'
  | 'boolean'
  | 'other';

export interface InspectedShaderParam {
  defId: string;
  name: string;
  type: string;
  role: ShaderParamRole;
  currentValue: unknown;
  displayValue: string;
  isVariableBound: boolean;
  defaultChecked: boolean;
}

export interface InspectedShaderSummary {
  shaderId: string;
  shaderName: string;
  shaderKind: 'fill' | 'effect';
  layerCount: number;
  instanceCount: number;
  params: InspectedShaderParam[];
}

export interface ShaderSelectionInspection {
  apiSupported: boolean;
  catalogDiagnostic?: string;
  selectedRootCount: number;
  shaderLayerCount: number;
  shaderInstanceCount: number;
  primaryRootName: string;
  shaders: InspectedShaderSummary[];
}

export interface ShaderRandomizeOptions {
  seedMin?: number;
  seedMax?: number;
  intensity?: ShaderVariationIntensity;
  enabledDefIds?: string[];
  preserveVariableBindings?: boolean;
}

export interface ShaderGridOptions extends ShaderRandomizeOptions {
  count?: number;
  columns?: number;
  gapPx?: number;
  labelWithSeed?: boolean;
}

interface ShaderSlotRef {
  node: SceneNode;
  slot: 'fills' | 'strokes' | 'effects';
  index: number;
  shaderId: string;
  shaderKind: 'fill' | 'effect';
  properties: Record<string, ShaderPropertyValue>;
}

const SEED_NAME_RE = /seed|random|hash/i;
const ANGLE_NAME_RE = /angle|rotat|deg/i;

function isNumericString(val: unknown): val is string {
  return typeof val === 'string' && /^-?\d+(\.\d+)?$/.test(val.trim());
}

function isVariableAlias(val: unknown): boolean {
  return Boolean(
    val &&
      typeof val === 'object' &&
      (val as { type?: string }).type === 'VARIABLE_ALIAS'
  );
}

function isPointValue(val: unknown): val is { x: number; y: number } {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.x === 'number' &&
    typeof obj.y === 'number' &&
    obj.radius === undefined &&
    obj.x2 === undefined &&
    obj.color === undefined
  );
}

function isColorValue(val: unknown): val is RGBA | RGB {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.r === 'number' &&
    typeof obj.g === 'number' &&
    typeof obj.b === 'number'
  );
}

function hasShaderApi(): boolean {
  return (
    typeof (figma as unknown as { listAvailableShaders?: unknown }).listAvailableShaders ===
    'function'
  );
}

function classifyParamRole(
  name: string,
  declaredType: string,
  value: unknown
): ShaderParamRole {
  const upperType = (declaredType || '').toUpperCase();
  const isNumLike =
    upperType === 'NUMBER' ||
    upperType === 'INT' ||
    upperType === 'INTEGER' ||
    upperType === 'FLOAT' ||
    typeof value === 'number';

  // Recognize Seed regardless of whether Figma declares it as NUMBER, INT, FLOAT, or numeric TEXT
  if (SEED_NAME_RE.test(name) && (isNumLike || upperType === 'TEXT' || isNumericString(value))) {
    return 'seed';
  }

  if (isNumLike) {
    if (ANGLE_NAME_RE.test(name)) return 'angle';
    return 'number';
  }
  if (upperType === 'POINT' || (upperType === '' && isPointValue(value))) {
    return 'point';
  }
  if (upperType === 'COLOR' || (upperType === '' && isColorValue(value))) {
    return 'color';
  }
  if (upperType === 'BOOLEAN' || (upperType === '' && typeof value === 'boolean')) {
    return 'boolean';
  }
  return 'other';
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function rgbToHex(c: RGB | RGBA): string {
  const toByte = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v * 255)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toByte(c.r)}${toByte(c.g)}${toByte(c.b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) {
    h = (g - b) / d + (g < b ? 6 : 0);
  } else if (max === g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = ((h % 1) + 1) % 1;
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (tVal: number) => {
    let t = tVal;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [hue2rgb(hue + 1 / 3), hue2rgb(hue), hue2rgb(hue - 1 / 3)];
}

function formatDisplayValue(val: unknown): string {
  if (isVariableAlias(val)) return 'Bound Variable';
  if (typeof val === 'number') {
    return Number.isInteger(val) ? String(val) : String(round2(val));
  }
  if (typeof val === 'boolean') return val ? 'On' : 'Off';
  if (typeof val === 'string') return val.length > 18 ? `${val.slice(0, 17)}…` : val;
  if (isPointValue(val)) {
    const isPercentSpace = Math.max(Math.abs(val.x), Math.abs(val.y)) > 1.5;
    if (isPercentSpace) {
      return `${round2(val.x)}%, ${round2(val.y)}%`;
    }
    return `${Math.round(val.x * 100)}%, ${Math.round(val.y * 100)}%`;
  }
  if (isColorValue(val)) {
    return rgbToHex(val);
  }
  return '—';
}

function collectShaderSlotsInSubtree(root: SceneNode): ShaderSlotRef[] {
  const refs: ShaderSlotRef[] = [];
  const stack: SceneNode[] = [root];

  while (stack.length > 0) {
    const node = stack.pop();
    if (!node) continue;

    if ('fills' in node && Array.isArray(node.fills)) {
      for (let i = 0; i < node.fills.length; i += 1) {
        const paint = node.fills[i];
        if (paint && paint.type === 'SHADER') {
          refs.push({
            node,
            slot: 'fills',
            index: i,
            shaderId: paint.id,
            shaderKind: 'fill',
            properties: paint.properties ? { ...paint.properties } : {},
          });
        }
      }
    }

    if ('strokes' in node && Array.isArray(node.strokes)) {
      for (let i = 0; i < node.strokes.length; i += 1) {
        const paint = node.strokes[i];
        if (paint && paint.type === 'SHADER') {
          refs.push({
            node,
            slot: 'strokes',
            index: i,
            shaderId: paint.id,
            shaderKind: 'fill',
            properties: paint.properties ? { ...paint.properties } : {},
          });
        }
      }
    }

    if ('effects' in node && Array.isArray(node.effects)) {
      for (let i = 0; i < node.effects.length; i += 1) {
        const effect = node.effects[i];
        if (effect && effect.type === 'SHADER') {
          refs.push({
            node,
            slot: 'effects',
            index: i,
            shaderId: effect.id,
            shaderKind: 'effect',
            properties: effect.properties ? { ...effect.properties } : {},
          });
        }
      }
    }

    if ('children' in node && Array.isArray(node.children)) {
      for (let c = node.children.length - 1; c >= 0; c -= 1) {
        stack.push(node.children[c]);
      }
    }
  }

  return refs;
}

async function resolveShaderCatalogMap(
  refs: ShaderSlotRef[]
): Promise<{ map: Map<string, Shader>; diagnostic?: string }> {
  const map = new Map<string, Shader>();
  const neededIds = new Set<string>(refs.map((r) => r.shaderId));
  if (neededIds.size === 0) return { map };

  if (!hasShaderApi()) {
    return {
      map,
      diagnostic: 'figma.listAvailableShaders() is not exposed in this Figma build (reload plugin after manifest update).',
    };
  }

  let available: Shader[] = [];
  let listError: string | undefined;

  try {
    available = await figma.listAvailableShaders();
  } catch (e: unknown) {
    listError = e instanceof Error ? e.message : String(e);
  }

  // Pass 1: Direct ID match from listAvailableShaders()
  for (let i = 0; i < available.length; i += 1) {
    const sh = available[i];
    if (!neededIds.has(sh.id)) continue;
    const hasDefs = Boolean(
      sh.propertyDefinitions && Object.keys(sh.propertyDefinitions).length > 0
    );
    if (!sh.imported || !hasDefs) {
      try {
        const imported = await figma.importShaderById(sh.id);
        map.set(sh.id, imported);
        if (imported.id !== sh.id) map.set(imported.id, imported);
        continue;
      } catch {
        // Fall back to listed shader metadata
      }
    }
    map.set(sh.id, sh);
  }

  // Pass 2: Direct importShaderById() for any ID not found in available list
  const missingIds = Array.from(neededIds).filter((id) => !map.has(id));
  for (let i = 0; i < missingIds.length; i += 1) {
    const rawId = missingIds[i];
    try {
      const imported = await figma.importShaderById(rawId);
      map.set(rawId, imported);
      if (imported.id !== rawId) map.set(imported.id, imported);
    } catch {
      // Continue to property-key overlap matching
    }
  }

  // Pass 3: Match remaining shaders by overlapping propertyDefinitions keys
  const stillMissingRefs = refs.filter((r) => !map.has(r.shaderId));
  if (stillMissingRefs.length > 0 && available.length > 0) {
    // Hydrate imported shaders in catalog first so propertyDefinitions are populated
    const hydrated: Shader[] = [];
    for (let i = 0; i < available.length; i += 1) {
      const sh = available[i];
      const hasDefs = Boolean(
        sh.propertyDefinitions && Object.keys(sh.propertyDefinitions).length > 0
      );
      if (hasDefs) {
        hydrated.push(sh);
      } else if (sh.imported) {
        try {
          hydrated.push(await figma.importShaderById(sh.id));
        } catch {
          hydrated.push(sh);
        }
      }
    }

    for (let r = 0; r < stillMissingRefs.length; r += 1) {
      const ref = stillMissingRefs[r];
      if (map.has(ref.shaderId)) continue;
      const propKeys = Object.keys(ref.properties || {});
      if (propKeys.length === 0) continue;

      let bestMatch: Shader | null = null;
      let bestScore = 0;
      for (let h = 0; h < hydrated.length; h += 1) {
        const sh = hydrated[h];
        const defs = sh.propertyDefinitions;
        if (!defs) continue;
        let overlap = 0;
        for (let k = 0; k < propKeys.length; k += 1) {
          if (Object.prototype.hasOwnProperty.call(defs, propKeys[k])) {
            overlap += 1;
          }
        }
        if (overlap > bestScore) {
          bestScore = overlap;
          bestMatch = sh;
        }
      }
      if (bestMatch && bestScore > 0) {
        map.set(ref.shaderId, bestMatch);
      }
    }
  }

  let diagnostic: string | undefined;
  if (map.size === 0) {
    if (listError) {
      diagnostic = `Shader metadata unavailable (${listError})`;
    } else if (available.length === 0) {
      diagnostic = 'Figma returned 0 shaders from listAvailableShaders() — showing raw property IDs.';
    } else {
      diagnostic = `Could not match shader ID against ${available.length} listed shader(s).`;
    }
  }

  return { map, diagnostic };
}

function buildParamsForShader(
  shaderMeta: Shader | undefined,
  sampleProps: Record<string, ShaderPropertyValue>
): InspectedShaderParam[] {
  const defs = shaderMeta && shaderMeta.propertyDefinitions ? shaderMeta.propertyDefinitions : {};
  const defKeys = Object.keys(defs);
  const sampleKeys = Object.keys(sampleProps || {});
  const allDefIds = new Set<string>([...defKeys, ...sampleKeys]);

  const params: InspectedShaderParam[] = [];
  allDefIds.forEach((defId) => {
    const def = defs[defId];
    const currentValue =
      sampleProps && sampleProps[defId] !== undefined
        ? sampleProps[defId]
        : def
        ? def.defaultValue
        : undefined;
    const rawName =
      def && typeof def.name === 'string' && def.name.trim()
        ? def.name.trim()
        : defId;
    const declaredType = def && def.type ? String(def.type) : '';
    const isVar = isVariableAlias(currentValue);
    const role = classifyParamRole(rawName, declaredType, currentValue);

    params.push({
      defId,
      name: rawName,
      type: declaredType || role.toUpperCase(),
      role,
      currentValue,
      displayValue: formatDisplayValue(currentValue),
      isVariableBound: isVar,
      defaultChecked: role === 'seed' && !isVar,
    });
  });

  // Sort: seed first, then angle, point, number, color, boolean, other
  const roleOrder: Record<ShaderParamRole, number> = {
    seed: 0,
    angle: 1,
    point: 2,
    number: 3,
    color: 4,
    boolean: 5,
    other: 6,
  };
  params.sort((a, b) => {
    const diff = roleOrder[a.role] - roleOrder[b.role];
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });

  return params;
}

export async function inspectShaderSelection(): Promise<ShaderSelectionInspection> {
  const apiSupported = hasShaderApi();
  const selection = figma.currentPage.selection;
  if (selection.length === 0) {
    return {
      apiSupported,
      selectedRootCount: 0,
      shaderLayerCount: 0,
      shaderInstanceCount: 0,
      primaryRootName: '',
      shaders: [],
    };
  }

  const allRefs: ShaderSlotRef[] = [];
  const layerIds = new Set<string>();
  const shaderIds = new Set<string>();

  for (let i = 0; i < selection.length; i += 1) {
    const refs = collectShaderSlotsInSubtree(selection[i]);
    for (let r = 0; r < refs.length; r += 1) {
      allRefs.push(refs[r]);
      layerIds.add(refs[r].node.id);
      shaderIds.add(refs[r].shaderId);
    }
  }

  const { map: catalogMap, diagnostic: catalogDiagnostic } = await resolveShaderCatalogMap(allRefs);
  const grouped = new Map<
    string,
    {
      shaderId: string;
      shaderKind: 'fill' | 'effect';
      layerIds: Set<string>;
      instanceCount: number;
      sampleProps: Record<string, ShaderPropertyValue>;
    }
  >();

  for (let i = 0; i < allRefs.length; i += 1) {
    const ref = allRefs[i];
    let entry = grouped.get(ref.shaderId);
    if (!entry) {
      entry = {
        shaderId: ref.shaderId,
        shaderKind: ref.shaderKind,
        layerIds: new Set<string>(),
        instanceCount: 0,
        sampleProps: ref.properties,
      };
      grouped.set(ref.shaderId, entry);
    }
    entry.layerIds.add(ref.node.id);
    entry.instanceCount += 1;
  }

  const shaders: InspectedShaderSummary[] = [];
  grouped.forEach((entry) => {
    const meta = catalogMap.get(entry.shaderId);
    shaders.push({
      shaderId: entry.shaderId,
      shaderName: meta && meta.name ? meta.name : 'Custom Shader',
      shaderKind: meta ? meta.type : entry.shaderKind,
      layerCount: entry.layerIds.size,
      instanceCount: entry.instanceCount,
      params: buildParamsForShader(meta, entry.sampleProps),
    });
  });

  return {
    apiSupported,
    catalogDiagnostic,
    selectedRootCount: selection.length,
    shaderLayerCount: layerIds.size,
    shaderInstanceCount: allRefs.length,
    primaryRootName: selection[0].name,
    shaders,
  };
}

function pickUniqueSeed(minSeed: number, maxSeed: number, used: Set<number>): number {
  const lo = Math.round(Math.min(minSeed, maxSeed));
  const hi = Math.round(Math.max(minSeed, maxSeed));
  const span = Math.max(1, hi - lo + 1);

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const candidate = lo + Math.floor(Math.random() * span);
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  const fallback = lo + Math.floor(Math.random() * span);
  used.add(fallback);
  return fallback;
}

function jitterValueForParam(
  param: InspectedShaderParam,
  currentValue: ShaderPropertyValue | undefined,
  intensity: ShaderVariationIntensity,
  chosenSeed: number
): ShaderPropertyValue | undefined {
  if (param.role === 'seed') {
    if (typeof currentValue === 'string' || param.type.toUpperCase() === 'TEXT') {
      return String(chosenSeed);
    }
    return chosenSeed;
  }

  const strength =
    intensity === 'wild'
      ? 1.0
      : intensity === 'medium'
      ? 0.55
      : intensity === 'subtle'
      ? 0.25
      : 0.35;

  if (param.role === 'angle') {
    if (typeof currentValue !== 'number') return undefined;
    if (intensity === 'wild') {
      if (currentValue >= 0 && currentValue > 90) {
        return Math.round(Math.random() * 360);
      }
      return Math.round(Math.random() * 360 - 180);
    }
    const maxDelta = intensity === 'medium' ? 60 : 20;
    return Math.round(currentValue + (Math.random() * 2 - 1) * maxDelta);
  }

  if (param.role === 'point') {
    if (!isPointValue(currentValue)) return undefined;
    const isPercentSpace = Math.max(Math.abs(currentValue.x), Math.abs(currentValue.y)) > 1.5;
    if (isPercentSpace) {
      if (intensity === 'wild') {
        return {
          x: Math.round(8 + Math.random() * 84),
          y: Math.round(8 + Math.random() * 84),
        };
      }
      const delta = intensity === 'medium' ? 24 : 10;
      return {
        x: Math.round(clamp(currentValue.x + (Math.random() * 2 - 1) * delta, 5, 95)),
        y: Math.round(clamp(currentValue.y + (Math.random() * 2 - 1) * delta, 5, 95)),
      };
    }

    if (intensity === 'wild') {
      return {
        x: round2(0.08 + Math.random() * 0.84),
        y: round2(0.08 + Math.random() * 0.84),
      };
    }
    const delta = intensity === 'medium' ? 0.24 : 0.1;
    return {
      x: round2(clamp(currentValue.x + (Math.random() * 2 - 1) * delta, 0.05, 0.95)),
      y: round2(clamp(currentValue.y + (Math.random() * 2 - 1) * delta, 0.05, 0.95)),
    };
  }

  if (param.role === 'number') {
    if (typeof currentValue !== 'number') return undefined;
    // If user manually selected a numeric parameter in Seed Only mode (e.g. when metadata names are hidden),
    // treat it as a Seed value within [seedMin, seedMax]
    if (intensity === 'seed-only') {
      return chosenSeed;
    }
    const base = currentValue;
    if (base === 0) {
      return round2(Math.random() * 0.35 * strength);
    }
    if (base > 0 && base <= 1) {
      const delta = 0.35 * strength;
      return round2(clamp(base + (Math.random() * 2 - 1) * delta, 0.02, 1));
    }
    const pct = 0.45 * strength;
    const sign = base < 0 ? -1 : 1;
    const mag = Math.abs(base);
    const nextMag = Math.max(0.05, mag * (1 + (Math.random() * 2 - 1) * pct));
    const next = sign * nextMag;
    return Number.isInteger(base) && mag >= 10
      ? Math.round(next)
      : round2(next);
  }

  if (param.role === 'color' && isColorValue(currentValue)) {
    const [h, s, l] = rgbToHsl(currentValue.r, currentValue.g, currentValue.b);
    const hueShift =
      intensity === 'wild'
        ? Math.random() - 0.5
        : (Math.random() * 2 - 1) * (intensity === 'medium' ? 0.16 : 0.06);
    const satShift = (Math.random() * 2 - 1) * 0.12 * strength;
    const lightShift = (Math.random() * 2 - 1) * 0.1 * strength;
    const [r, g, b] = hslToRgb(
      h + hueShift,
      clamp(s + satShift, 0.05, 1),
      clamp(l + lightShift, 0.08, 0.92)
    );
    const alpha =
      'a' in currentValue && typeof currentValue.a === 'number'
        ? currentValue.a
        : 1;
    return { r: round2(r), g: round2(g), b: round2(b), a: alpha };
  }

  if (param.role === 'boolean') {
    return Math.random() > 0.5;
  }

  return undefined;
}

function applyMutationToSubtree(
  root: SceneNode,
  catalogMap: Map<string, Shader>,
  options: {
    chosenSeed: number;
    intensity: ShaderVariationIntensity;
    enabledSet: Set<string> | null;
    preserveVariableBindings: boolean;
  }
): { updatedLayers: number; updatedShaders: number } {
  const refs = collectShaderSlotsInSubtree(root);
  if (refs.length === 0) return { updatedLayers: 0, updatedShaders: 0 };

  // Group mutations per (node, slot) so we only assign node.fills / node.effects once per node
  const byNode = new Map<
    SceneNode,
    {
      fills: Map<number, ShaderPropertyValueMap>;
      strokes: Map<number, ShaderPropertyValueMap>;
      effects: Map<number, ShaderPropertyValueMap>;
    }
  >();

  type ShaderPropertyValueMap = Record<string, ShaderPropertyValue>;

  let updatedShaders = 0;

  for (let i = 0; i < refs.length; i += 1) {
    const ref = refs[i];
    const meta = catalogMap.get(ref.shaderId);
    const params = buildParamsForShader(meta, ref.properties);
    const nextProps: ShaderPropertyValueMap = { ...ref.properties };
    let mutatedAny = false;

    for (let p = 0; p < params.length; p += 1) {
      const param = params[p];
      if (param.role === 'other') continue;

      const currentVal = ref.properties[param.defId];
      if (options.preserveVariableBindings && isVariableAlias(currentVal)) {
        continue;
      }

      let shouldMutate = false;
      if (options.enabledSet && options.enabledSet.size > 0) {
        shouldMutate = options.enabledSet.has(param.defId);
      } else if (options.intensity === 'seed-only') {
        shouldMutate = param.role === 'seed';
      } else {
        shouldMutate =
          param.role === 'seed' ||
          param.role === 'angle' ||
          param.role === 'point' ||
          (options.intensity === 'wild' && param.role === 'number');
      }

      if (!shouldMutate) continue;

      const nextVal = jitterValueForParam(
        param,
        currentVal !== undefined ? currentVal : (param.currentValue as ShaderPropertyValue | undefined),
        options.intensity,
        options.chosenSeed
      );

      if (nextVal !== undefined) {
        nextProps[param.defId] = nextVal;
        mutatedAny = true;
      }
    }

    if (!mutatedAny) continue;
    updatedShaders += 1;

    let bucket = byNode.get(ref.node);
    if (!bucket) {
      bucket = {
        fills: new Map(),
        strokes: new Map(),
        effects: new Map(),
      };
      byNode.set(ref.node, bucket);
    }
    bucket[ref.slot].set(ref.index, nextProps);
  }

  let updatedLayers = 0;
  byNode.forEach((bucket, node) => {
    let touchedNode = false;

    if (bucket.fills.size > 0 && 'fills' in node && Array.isArray(node.fills)) {
      const cloned = node.fills.map((paint, idx) => {
        const nextProps = bucket.fills.get(idx);
        if (nextProps && paint.type === 'SHADER') {
          return { ...paint, properties: nextProps };
        }
        return paint;
      });
      (node as GeometryMixin).fills = cloned;
      touchedNode = true;
    }

    if (bucket.strokes.size > 0 && 'strokes' in node && Array.isArray(node.strokes)) {
      const cloned = node.strokes.map((paint, idx) => {
        const nextProps = bucket.strokes.get(idx);
        if (nextProps && paint.type === 'SHADER') {
          return { ...paint, properties: nextProps };
        }
        return paint;
      });
      (node as GeometryMixin).strokes = cloned;
      touchedNode = true;
    }

    if (bucket.effects.size > 0 && 'effects' in node && Array.isArray(node.effects)) {
      const cloned = node.effects.map((effect, idx) => {
        const nextProps = bucket.effects.get(idx);
        if (nextProps && effect.type === 'SHADER') {
          return { ...effect, properties: nextProps };
        }
        return effect;
      });
      (node as BlendMixin).effects = cloned;
      touchedNode = true;
    }

    if (touchedNode) updatedLayers += 1;
  });

  return { updatedLayers, updatedShaders };
}

export async function randomizeShadersInSelection(
  rawOptions: ShaderRandomizeOptions = {}
): Promise<{ updatedLayers: number; updatedShaders: number; seedsUsed: number[] }> {
  const selection = figma.currentPage.selection;
  if (selection.length === 0) {
    throw new Error('Select at least one layer or frame containing a Shader fill or effect.');
  }

  const seedMin = Number.isFinite(rawOptions.seedMin) ? Number(rawOptions.seedMin) : 1;
  const seedMax = Number.isFinite(rawOptions.seedMax) ? Number(rawOptions.seedMax) : 9999;
  const intensity: ShaderVariationIntensity = rawOptions.intensity || 'seed-only';
  const enabledSet =
    Array.isArray(rawOptions.enabledDefIds) && rawOptions.enabledDefIds.length > 0
      ? new Set(rawOptions.enabledDefIds)
      : null;
  const preserveVariableBindings = rawOptions.preserveVariableBindings !== false;

  const allRefs: ShaderSlotRef[] = [];
  for (let i = 0; i < selection.length; i += 1) {
    const refs = collectShaderSlotsInSubtree(selection[i]);
    for (let r = 0; r < refs.length; r += 1) {
      allRefs.push(refs[r]);
    }
  }

  if (allRefs.length === 0) {
    throw new Error('No Shader fills or effects found in the current selection.');
  }

  const { map: catalogMap } = await resolveShaderCatalogMap(allRefs);
  const usedSeeds = new Set<number>();
  const seedsUsed: number[] = [];
  let totalLayers = 0;
  let totalShaders = 0;

  for (let i = 0; i < selection.length; i += 1) {
    const seed = pickUniqueSeed(seedMin, seedMax, usedSeeds);
    const res = applyMutationToSubtree(selection[i], catalogMap, {
      chosenSeed: seed,
      intensity,
      enabledSet,
      preserveVariableBindings,
    });
    if (res.updatedShaders > 0) {
      totalLayers += res.updatedLayers;
      totalShaders += res.updatedShaders;
      seedsUsed.push(seed);
    }
  }

  if (totalShaders === 0) {
    throw new Error('No mutable shader parameters were selected to randomize.');
  }

  return {
    updatedLayers: totalLayers,
    updatedShaders: totalShaders,
    seedsUsed,
  };
}

export async function generateShaderVariationGrid(
  rawOptions: ShaderGridOptions = {}
): Promise<{ createdCount: number; seedsUsed: number[]; createdIds: string[] }> {
  const selection = figma.currentPage.selection;
  if (selection.length === 0) {
    throw new Error('Select a frame or layer with a Shader fill/effect to generate variations.');
  }

  let sourceRoot: SceneNode | null = null;
  let sourceRefs: ShaderSlotRef[] = [];
  for (let i = 0; i < selection.length; i += 1) {
    const refs = collectShaderSlotsInSubtree(selection[i]);
    if (refs.length > 0) {
      sourceRoot = selection[i];
      sourceRefs = refs;
      break;
    }
  }

  if (!sourceRoot || sourceRefs.length === 0) {
    throw new Error('No Shader fills or effects found in the current selection.');
  }

  const count = clamp(Math.round(Number(rawOptions.count || 6)), 1, 24);
  const defaultCols = count <= 4 ? 2 : count <= 9 ? 3 : 4;
  const columns = clamp(Math.round(Number(rawOptions.columns || defaultCols)), 1, 6);
  const seedMin = Number.isFinite(rawOptions.seedMin) ? Number(rawOptions.seedMin) : 1;
  const seedMax = Number.isFinite(rawOptions.seedMax) ? Number(rawOptions.seedMax) : 9999;
  const intensity: ShaderVariationIntensity = rawOptions.intensity || 'seed-only';
  const enabledSet =
    Array.isArray(rawOptions.enabledDefIds) && rawOptions.enabledDefIds.length > 0
      ? new Set(rawOptions.enabledDefIds)
      : null;
  const preserveVariableBindings = rawOptions.preserveVariableBindings !== false;
  const labelWithSeed = rawOptions.labelWithSeed !== false;

  const { map: catalogMap } = await resolveShaderCatalogMap(sourceRefs);

  // Reserve existing numeric seed values & verify at least one target parameter can be varied
  const usedSeeds = new Set<number>();
  let hasMutableTarget = false;
  for (let i = 0; i < sourceRefs.length; i += 1) {
    const ref = sourceRefs[i];
    const meta = catalogMap.get(ref.shaderId);
    const params = buildParamsForShader(meta, ref.properties);
    for (let p = 0; p < params.length; p += 1) {
      const param = params[p];
      if (param.role === 'other') continue;
      const val = ref.properties[param.defId];
      if (preserveVariableBindings && isVariableAlias(val)) continue;
      if (param.role === 'seed') {
        if (typeof val === 'number' && Number.isFinite(val)) {
          usedSeeds.add(Math.round(val));
        } else if (isNumericString(val)) {
          usedSeeds.add(Math.round(Number(val)));
        }
      }
      if (enabledSet && enabledSet.size > 0) {
        if (enabledSet.has(param.defId)) hasMutableTarget = true;
      } else if (intensity === 'seed-only') {
        if (param.role === 'seed') hasMutableTarget = true;
      } else if (
        param.role === 'seed' ||
        param.role === 'angle' ||
        param.role === 'point' ||
        (intensity === 'wild' && param.role === 'number')
      ) {
        hasMutableTarget = true;
      }
    }
  }

  if (!hasMutableTarget) {
    throw new Error('No shader parameters selected to vary. Check at least one parameter (e.g. Seed) below.');
  }

  const parent = sourceRoot.parent;
  const isFreeContainer =
    parent &&
    (parent.type === 'PAGE' ||
      parent.type === 'SECTION' ||
      (parent.type === 'FRAME' && parent.layoutMode === 'NONE'));
  const targetParent: BaseNode & ChildrenMixin = isFreeContainer
    ? (parent as BaseNode & ChildrenMixin)
    : figma.currentPage;

  const itemW = Math.max(1, sourceRoot.width);
  const itemH = Math.max(1, sourceRoot.height);
  const gap =
    Number.isFinite(rawOptions.gapPx) && Number(rawOptions.gapPx) >= 0
      ? Math.round(Number(rawOptions.gapPx))
      : Math.max(32, Math.round(Math.min(itemW, itemH) * 0.08));

  let startX = sourceRoot.x + itemW + Math.round(gap * 1.5);
  let startY = sourceRoot.y;
  if (!isFreeContainer && sourceRoot.absoluteBoundingBox) {
    startX = Math.round(
      sourceRoot.absoluteBoundingBox.x +
        sourceRoot.absoluteBoundingBox.width +
        gap * 1.5
    );
    startY = Math.round(sourceRoot.absoluteBoundingBox.y);
  }

  const baseName = sourceRoot.name.replace(/\s*·\s*Seed\s+\d+$/i, '').trim() || 'Variation';
  const createdNodes: SceneNode[] = [];
  const seedsUsed: number[] = [];

  for (let idx = 0; idx < count; idx += 1) {
    const clone = sourceRoot.clone();
    const col = idx % columns;
    const row = Math.floor(idx / columns);

    if (targetParent !== clone.parent) {
      targetParent.appendChild(clone);
    }

    clone.x = Math.round(startX + col * (itemW + gap));
    clone.y = Math.round(startY + row * (itemH + gap));

    const seed = pickUniqueSeed(seedMin, seedMax, usedSeeds);
    applyMutationToSubtree(clone, catalogMap, {
      chosenSeed: seed,
      intensity,
      enabledSet,
      preserveVariableBindings,
    });

    clone.name = labelWithSeed
      ? `${baseName} · Seed ${seed}`
      : `${baseName} ${String(idx + 1).padStart(2, '0')}`;

    createdNodes.push(clone);
    seedsUsed.push(seed);
  }

  figma.currentPage.selection = createdNodes;
  figma.viewport.scrollAndZoomIntoView([sourceRoot, ...createdNodes]);

  return {
    createdCount: createdNodes.length,
    seedsUsed,
    createdIds: createdNodes.map((n) => n.id),
  };
}

export async function syncFirstShaderToSelection(): Promise<{
  syncedLayers: number;
  syncedShaders: number;
}> {
  const selection = figma.currentPage.selection;
  if (selection.length < 2) {
    throw new Error('Select at least 2 layers or frames to sync shader settings from the first.');
  }

  const firstRefs = collectShaderSlotsInSubtree(selection[0]);
  if (firstRefs.length === 0) {
    throw new Error('The first selected item does not contain any Shader fill or effect.');
  }

  // Build map of shaderId -> properties from the first selected item
  const sourcePropsByShaderId = new Map<string, Record<string, ShaderPropertyValue>>();
  for (let i = 0; i < firstRefs.length; i += 1) {
    if (!sourcePropsByShaderId.has(firstRefs[i].shaderId)) {
      sourcePropsByShaderId.set(firstRefs[i].shaderId, { ...firstRefs[i].properties });
    }
  }

  let syncedLayers = 0;
  let syncedShaders = 0;

  for (let i = 1; i < selection.length; i += 1) {
    const refs = collectShaderSlotsInSubtree(selection[i]);
    const touchedNodes = new Set<string>();

    const byNode = new Map<SceneNode, ShaderSlotRef[]>();
    for (let r = 0; r < refs.length; r += 1) {
      const ref = refs[r];
      if (!sourcePropsByShaderId.has(ref.shaderId)) continue;
      let list = byNode.get(ref.node);
      if (!list) {
        list = [];
        byNode.set(ref.node, list);
      }
      list.push(ref);
    }

    byNode.forEach((nodeRefs, node) => {
      const fillMap = new Map<number, Record<string, ShaderPropertyValue>>();
      const strokeMap = new Map<number, Record<string, ShaderPropertyValue>>();
      const effectMap = new Map<number, Record<string, ShaderPropertyValue>>();

      for (let k = 0; k < nodeRefs.length; k += 1) {
        const ref = nodeRefs[k];
        const src = sourcePropsByShaderId.get(ref.shaderId);
        if (!src) continue;
        syncedShaders += 1;
        if (ref.slot === 'fills') fillMap.set(ref.index, { ...src });
        else if (ref.slot === 'strokes') strokeMap.set(ref.index, { ...src });
        else effectMap.set(ref.index, { ...src });
      }

      if (fillMap.size > 0 && 'fills' in node && Array.isArray(node.fills)) {
        (node as GeometryMixin).fills = node.fills.map((p, idx) => {
          const next = fillMap.get(idx);
          return next && p.type === 'SHADER' ? { ...p, properties: next } : p;
        });
        touchedNodes.add(node.id);
      }
      if (strokeMap.size > 0 && 'strokes' in node && Array.isArray(node.strokes)) {
        (node as GeometryMixin).strokes = node.strokes.map((p, idx) => {
          const next = strokeMap.get(idx);
          return next && p.type === 'SHADER' ? { ...p, properties: next } : p;
        });
        touchedNodes.add(node.id);
      }
      if (effectMap.size > 0 && 'effects' in node && Array.isArray(node.effects)) {
        (node as BlendMixin).effects = node.effects.map((e, idx) => {
          const next = effectMap.get(idx);
          return next && e.type === 'SHADER' ? { ...e, properties: next } : e;
        });
        touchedNodes.add(node.id);
      }
    });

    syncedLayers += touchedNodes.size;
  }

  if (syncedShaders === 0) {
    throw new Error('No matching shaders found on the remaining selected layers.');
  }

  return { syncedLayers, syncedShaders };
}

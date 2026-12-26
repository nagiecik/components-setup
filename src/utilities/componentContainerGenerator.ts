/**
 * Generates and manages standardized Component Documentation Containers:
 * Section ("<ComponentName>", radius 64, Neutral/SurfaceBackground, NO stroke)
 * └── Main (Frame, 1600px fixed width, Hug height, radius 48 bound to Metrics, clip, Outline/OutlineBase 1px inside)
 *     ├── _Kit/HeaderSection (Header instance, FILL width — Title & Description synced with ComponentSet)
 *     ├── Section (Frame, VERTICAL, FILL width, Hug height, minH 500, gap & padding 64 bound to Metrics Layout/*, no clip)
 *     └── _Kit/HeaderSection (Footer instance, FILL width)
 */

let cachedHeaderId: string | null = null;
let cachedFooterId: string | null = null;

const SECTION_MARGIN = 80;

export interface EnclosingComponentContainer {
  outerSection: SectionNode | null;
  mainFrame: FrameNode;
  contentSection: FrameNode | null;
  topHeader: SceneNode | null;
}

async function findColorVariableByName(targetName: string): Promise<Variable | null> {
  try {
    const vars = await figma.variables.getLocalVariablesAsync('COLOR');
    const norm = targetName.toLowerCase().replace(/[^a-z0-9]/g, '');
    return (
      vars.find((v) => v.name.toLowerCase() === targetName.toLowerCase()) ||
      vars.find((v) => v.name.toLowerCase().replace(/[^a-z0-9]/g, '') === norm) ||
      null
    );
  } catch {
    return null;
  }
}

async function findMetricsFloatVariable(
  groupPrefix: 'layout/' | 'radius/container/' | 'constant/',
  targetValue: number,
  preferredName?: string
): Promise<Variable | null> {
  try {
    const [collections, floatVars] = await Promise.all([
      figma.variables.getLocalVariableCollectionsAsync(),
      figma.variables.getLocalVariablesAsync('FLOAT'),
    ]);
    const metricsCol = collections.find((c) => c.name.trim().toLowerCase() === 'metrics');
    if (!metricsCol) return null;

    const defaultModeId = metricsCol.defaultModeId;
    const candidates = floatVars.filter(
      (v) =>
        v.variableCollectionId === metricsCol.id &&
        v.name.toLowerCase().startsWith(groupPrefix) &&
        !v.name.toLowerCase().includes('_negative') &&
        !v.name.toLowerCase().includes('_focus')
    );

    if (preferredName) {
      const exact = candidates.find(
        (v) => v.name.toLowerCase() === preferredName.toLowerCase()
      );
      if (exact) return exact;
    }

    for (const v of candidates) {
      const val = v.valuesByMode[defaultModeId];
      if (typeof val === 'number' && Math.round(val) === targetValue) {
        return v;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function makeSolidPaint(r: number, g: number, b: number, variable: Variable | null): SolidPaint {
  const base: SolidPaint = { type: 'SOLID', color: { r, g, b } };
  if (variable) {
    try {
      return figma.variables.setBoundVariableForPaint(base, 'color', variable);
    } catch {
      return base;
    }
  }
  return base;
}

function resolveHeaderFooterVariants(target: ComponentSetNode | ComponentNode): {
  header: ComponentNode | null;
  footer: ComponentNode | null;
} {
  if (target.type === 'COMPONENT') {
    return { header: target, footer: target };
  }
  const variants = target.children.filter((c): c is ComponentNode => c.type === 'COMPONENT');
  if (variants.length === 0) return { header: null, footer: null };

  const headerVariant =
    variants.find((v) => /header|top|main/i.test(v.name) && !/footer|bottom/i.test(v.name)) ||
    target.defaultVariant ||
    variants[0];

  const footerVariant =
    variants.find((v) => /footer|bottom/i.test(v.name)) ||
    variants.find((v) => v.id !== headerVariant.id) ||
    headerVariant;

  return { header: headerVariant, footer: footerVariant };
}

async function findKitHeaderSectionFast(): Promise<{
  header: ComponentNode | null;
  footer: ComponentNode | null;
}> {
  if (cachedHeaderId && cachedFooterId) {
    const [h, f] = await Promise.all([
      figma.getNodeByIdAsync(cachedHeaderId),
      figma.getNodeByIdAsync(cachedFooterId),
    ]);
    if (h && h.type === 'COMPONENT' && f && f.type === 'COMPONENT') {
      return { header: h, footer: f };
    }
  }

  try {
    const stored = (await figma.clientStorage.getAsync('kit_header_section_ids')) as
      | { headerId?: string; footerId?: string }
      | undefined;
    if (stored && stored.headerId && stored.footerId) {
      const [h, f] = await Promise.all([
        figma.getNodeByIdAsync(stored.headerId),
        figma.getNodeByIdAsync(stored.footerId),
      ]);
      if (h && h.type === 'COMPONENT' && f && f.type === 'COMPONENT') {
        cachedHeaderId = h.id;
        cachedFooterId = f.id;
        return { header: h, footer: f };
      }
    }
  } catch {
    // Ignore storage read errors
  }

  const searchInPage = (page: PageNode): ComponentSetNode | ComponentNode | null => {
    const found = page.findOne(
      (n) =>
        (n.type === 'COMPONENT_SET' || n.type === 'COMPONENT') &&
        n.name.trim().toLowerCase() === '_kit/headersection'
    );
    return found && (found.type === 'COMPONENT_SET' || found.type === 'COMPONENT') ? found : null;
  };

  let target = searchInPage(figma.currentPage);

  if (!target) {
    const otherPages = figma.root.children.filter((p) => p !== figma.currentPage);
    otherPages.sort((a, b) => {
      const score = (name: string) => (/kit|helper|template|cover|system|component/i.test(name) ? 0 : 1);
      return score(a.name) - score(b.name);
    });

    for (const page of otherPages) {
      try {
        await page.loadAsync();
      } catch {
        continue;
      }
      target = searchInPage(page);
      if (target) break;
    }
  }

  if (!target) {
    return { header: null, footer: null };
  }

  const resolved = resolveHeaderFooterVariants(target);
  if (resolved.header && resolved.footer) {
    cachedHeaderId = resolved.header.id;
    cachedFooterId = resolved.footer.id;
    try {
      await figma.clientStorage.setAsync('kit_header_section_ids', {
        headerId: resolved.header.id,
        footerId: resolved.footer.id,
      });
    } catch {
      // Ignore storage write errors
    }
  }
  return resolved;
}

function createKitFallbackFrame(label: string, height: number): FrameNode {
  const frame = figma.createFrame();
  frame.name = `_Kit/HeaderSection (${label})`;
  frame.layoutMode = 'HORIZONTAL';
  frame.primaryAxisSizingMode = 'FIXED';
  frame.counterAxisSizingMode = 'FIXED';
  frame.resize(1600, height);
  frame.fills = [{ type: 'SOLID', color: { r: 0.98, g: 0.98, b: 0.98 } }];
  frame.strokes = [{ type: 'SOLID', color: { r: 0.68, g: 0.72, b: 0.75 } }];
  frame.strokeWeight = 1;
  frame.strokesIncludedInLayout = false;
  return frame;
}

function isKitHeaderNode(node: SceneNode): boolean {
  const n = node.name.trim().toLowerCase();
  return n === '_kit/headersection' || n.startsWith('_kit/headersection');
}

export function findEnclosingComponentContainer(node: SceneNode): EnclosingComponentContainer | null {
  let curr: BaseNode | null = node.parent;
  let contentSection: FrameNode | null = null;
  let mainFrame: FrameNode | null = null;
  let outerSection: SectionNode | null = null;

  while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
    if (curr.type === 'FRAME') {
      const f = curr as FrameNode;
      const hasKitHeader = f.children.some((ch) => isKitHeaderNode(ch));
      if (hasKitHeader) {
        mainFrame = f;
        if (f.parent && f.parent.type === 'SECTION') {
          outerSection = f.parent as SectionNode;
        }
        break;
      }
      if (!contentSection && f.name.trim().toLowerCase() === 'section') {
        contentSection = f;
      }
    }
    curr = curr.parent;
  }

  if (!mainFrame) return null;

  const topHeader = mainFrame.children.find((ch) => isKitHeaderNode(ch)) || null;
  return { outerSection, mainFrame, contentSection, topHeader };
}

async function setTextNodeCharactersSafe(textNode: TextNode, nextText: string): Promise<boolean> {
  if (textNode.characters === nextText) return false;
  try {
    if (textNode.fontName === figma.mixed) {
      const len = textNode.characters.length;
      if (len > 0) {
        const firstFont = textNode.getRangeFontName(0, 1);
        if (firstFont !== figma.mixed) {
          await figma.loadFontAsync(firstFont);
        }
      }
      const fonts = textNode.getRangeAllFontNames(0, Math.max(0, len));
      for (const f of fonts) {
        await figma.loadFontAsync(f);
      }
    } else {
      await figma.loadFontAsync(textNode.fontName);
    }
    textNode.characters = nextText;
    return true;
  } catch (err) {
    console.warn('[ComponentContainer] Could not update text node:', textNode.name, err);
    return false;
  }
}

async function updateKitHeaderFields(
  topHeader: SceneNode | null,
  title: string,
  description?: string
): Promise<boolean> {
  if (!topHeader) return false;
  let changed = false;

  const cleanTitle = (title || '').trim();
  const cleanDesc = typeof description === 'string' ? description.trim() : '';

  let titleSetViaProp = false;
  let descSetViaProp = false;

  // 1. Prefer TEXT Component Properties on the _Kit/HeaderSection instance
  if (topHeader.type === 'INSTANCE') {
    try {
      const props = topHeader.componentProperties || {};
      const updates: Record<string, string> = {};

      for (const [propKey, propDef] of Object.entries(props)) {
        if (propDef.type !== 'TEXT') continue;
        const baseName = propKey.split('#')[0].trim().toLowerCase();
        if (cleanTitle && (baseName === 'title' || baseName === 'heading' || baseName === 'name')) {
          if (String(propDef.value) !== cleanTitle) {
            updates[propKey] = cleanTitle;
          }
          titleSetViaProp = true;
        } else if (cleanDesc && (baseName === 'description' || baseName === 'subtitle' || baseName === 'desc')) {
          if (String(propDef.value) !== cleanDesc) {
            updates[propKey] = cleanDesc;
          }
          descSetViaProp = true;
        }
      }

      if (Object.keys(updates).length > 0) {
        topHeader.setProperties(updates);
        changed = true;
      }
    } catch (err) {
      console.warn('[ComponentContainer] setProperties failed on _Kit/HeaderSection:', err);
    }
  }

  // 2. Fallback: update direct TEXT layers named Title / Description inside topHeader
  if ('findAll' in topHeader && (!titleSetViaProp || (cleanDesc && !descSetViaProp))) {
    const textNodes = (topHeader as FrameNode | InstanceNode).findAll(
      (n): n is TextNode => n.type === 'TEXT'
    );
    if (!titleSetViaProp && cleanTitle) {
      const titleNode = textNodes.find((t) => /^(title|heading|componenttitle)$/i.test(t.name.trim()));
      if (titleNode) {
        if (await setTextNodeCharactersSafe(titleNode, cleanTitle)) {
          changed = true;
        }
      }
    }
    if (!descSetViaProp && cleanDesc) {
      const descNode = textNodes.find((t) => /^(description|subtitle|desc)$/i.test(t.name.trim()));
      if (descNode) {
        if (await setTextNodeCharactersSafe(descNode, cleanDesc)) {
          changed = true;
        }
      }
    }
  }

  return changed;
}

function resizeOuterSectionToFitMain(outerSection: SectionNode | null, mainFrame: FrameNode): void {
  if (!outerSection) return;
  const targetW = Math.round(mainFrame.width + SECTION_MARGIN * 2);
  const targetH = Math.round(mainFrame.height + SECTION_MARGIN * 2);
  if (Math.round(mainFrame.x) !== SECTION_MARGIN) mainFrame.x = SECTION_MARGIN;
  if (Math.round(mainFrame.y) !== SECTION_MARGIN) mainFrame.y = SECTION_MARGIN;
  if (Math.round(outerSection.width) !== targetW || Math.round(outerSection.height) !== targetH) {
    outerSection.resizeWithoutConstraints(targetW, targetH);
  }
}

async function buildEmptyComponentContainer(containerName: string): Promise<{
  outerSection: SectionNode;
  mainFrame: FrameNode;
  contentSection: FrameNode;
  topHeader: SceneNode;
  kitLinked: boolean;
}> {
  const [bgVar, outlineVar, layoutMassiveVar, radius48Var, constant1Var, kit] = await Promise.all([
    findColorVariableByName('Neutral/SurfaceBackground'),
    findColorVariableByName('Outline/OutlineBase'),
    findMetricsFloatVariable('layout/', 64, 'Layout/6XL'),
    findMetricsFloatVariable('radius/container/', 48),
    findMetricsFloatVariable('constant/', 1, 'Constant/1'),
    findKitHeaderSectionFast(),
  ]);

  const outerSection = figma.createSection();
  outerSection.name = containerName;
  outerSection.fills = [makeSolidPaint(1, 1, 1, bgVar)];
  outerSection.strokes = [];
  if ('cornerRadius' in outerSection) {
    (outerSection as unknown as { cornerRadius: number }).cornerRadius = 64;
  }
  if (layoutMassiveVar) {
    const sectionAny = outerSection as unknown as {
      setBoundVariable: (field: string, variable: Variable) => void;
    };
    let boundCorner = false;
    for (const cornerField of [
      'topLeftRadius',
      'topRightRadius',
      'bottomLeftRadius',
      'bottomRightRadius',
    ]) {
      try {
        sectionAny.setBoundVariable(cornerField, layoutMassiveVar);
        boundCorner = true;
      } catch {
        // Fallback below if SectionNode only accepts single cornerRadius field
      }
    }
    if (!boundCorner) {
      try {
        sectionAny.setBoundVariable('cornerRadius', layoutMassiveVar);
      } catch {
        // Ignore if Figma API does not support cornerRadius binding on SectionNode
      }
    }
  }

  const mainFrame = figma.createFrame();
  mainFrame.name = 'Main';
  mainFrame.resize(1600, 900);
  mainFrame.layoutMode = 'VERTICAL';
  mainFrame.primaryAxisSizingMode = 'AUTO';
  mainFrame.counterAxisSizingMode = 'FIXED';
  mainFrame.itemSpacing = 0;
  mainFrame.paddingTop = 0;
  mainFrame.paddingBottom = 0;
  mainFrame.paddingLeft = 0;
  mainFrame.paddingRight = 0;
  mainFrame.clipsContent = true;
  mainFrame.cornerRadius = 48;
  if (radius48Var) {
    mainFrame.setBoundVariable('topLeftRadius', radius48Var);
    mainFrame.setBoundVariable('topRightRadius', radius48Var);
    mainFrame.setBoundVariable('bottomLeftRadius', radius48Var);
    mainFrame.setBoundVariable('bottomRightRadius', radius48Var);
  }
  mainFrame.fills = [];
  mainFrame.strokes = [makeSolidPaint(0.682, 0.722, 0.745, outlineVar)];
  mainFrame.strokeAlign = 'INSIDE';
  mainFrame.strokeWeight = 1;
  mainFrame.strokesIncludedInLayout = false;
  if (constant1Var) {
    try {
      mainFrame.setBoundVariable('strokeTopWeight', constant1Var);
      mainFrame.setBoundVariable('strokeRightWeight', constant1Var);
      mainFrame.setBoundVariable('strokeBottomWeight', constant1Var);
      mainFrame.setBoundVariable('strokeLeftWeight', constant1Var);
    } catch {
      try {
        (mainFrame as unknown as { setBoundVariable: (f: string, v: Variable) => void }).setBoundVariable(
          'strokeWeight',
          constant1Var
        );
      } catch {
        // Ignore if unsupported
      }
    }
  }

  const topHeader: SceneNode = kit.header
    ? kit.header.createInstance()
    : createKitFallbackFrame('Header', 220);
  topHeader.name = '_Kit/HeaderSection';
  mainFrame.appendChild(topHeader);
  if ('layoutSizingHorizontal' in topHeader) {
    try {
      (topHeader as FrameNode | InstanceNode).layoutSizingHorizontal = 'FILL';
    } catch {
      // Ignore if host sizing rejects FILL
    }
  }

  const contentSection = figma.createFrame();
  contentSection.name = 'Section';
  contentSection.layoutMode = 'VERTICAL';
  contentSection.primaryAxisSizingMode = 'AUTO';
  contentSection.counterAxisSizingMode = 'AUTO';
  contentSection.itemSpacing = 64;
  contentSection.paddingTop = 64;
  contentSection.paddingBottom = 64;
  contentSection.paddingLeft = 64;
  contentSection.paddingRight = 64;
  if (layoutMassiveVar) {
    try {
      contentSection.setBoundVariable('itemSpacing', layoutMassiveVar);
      contentSection.setBoundVariable('paddingTop', layoutMassiveVar);
      contentSection.setBoundVariable('paddingBottom', layoutMassiveVar);
      contentSection.setBoundVariable('paddingLeft', layoutMassiveVar);
      contentSection.setBoundVariable('paddingRight', layoutMassiveVar);
    } catch {
      // Ignore if variable scope does not match
    }
  }
  contentSection.clipsContent = false;
  contentSection.cornerRadius = 0;
  contentSection.fills = [];
  mainFrame.appendChild(contentSection);
  contentSection.layoutSizingHorizontal = 'HUG';
  contentSection.layoutSizingVertical = 'HUG';

  const bottomNode: SceneNode = kit.footer
    ? kit.footer.createInstance()
    : createKitFallbackFrame('Footer', 88);
  bottomNode.name = '_Kit/HeaderSection';
  mainFrame.appendChild(bottomNode);
  if ('layoutSizingHorizontal' in bottomNode) {
    try {
      (bottomNode as FrameNode | InstanceNode).layoutSizingHorizontal = 'FILL';
    } catch {
      // Ignore if host sizing rejects FILL
    }
  }

  outerSection.appendChild(mainFrame);
  mainFrame.primaryAxisSizingMode = 'AUTO';
  mainFrame.counterAxisSizingMode = 'FIXED';
  resizeOuterSectionToFitMain(outerSection, mainFrame);

  return {
    outerSection,
    mainFrame,
    contentSection,
    topHeader,
    kitLinked: Boolean(kit.header),
  };
}

/** Standalone action from Figma Utilities -> Component Container */
export async function generateComponentContainer(containerName?: string): Promise<void> {
  const safeName = (containerName || '').trim() || 'Component';
  const { outerSection, kitLinked } = await buildEmptyComponentContainer(safeName);

  const center = figma.viewport.center;
  outerSection.x = Math.round(center.x - outerSection.width / 2);
  outerSection.y = Math.round(center.y - outerSection.height / 2);

  figma.currentPage.appendChild(outerSection);
  figma.currentPage.selection = [outerSection];
  figma.viewport.scrollAndZoomIntoView([outerSection]);

  const kitStatus = kitLinked ? '_Kit/HeaderSection linked' : '_Kit/HeaderSection not found (placeholders used)';
  figma.notify(`Created Component Container "${safeName}" (${kitStatus}).`);
}

function isItemComponentSetName(name: string): boolean {
  return /item/i.test(name || '');
}

/**
 * Ensures a ComponentSet is wrapped in a Component Container:
 * - Skips sub-item ComponentSets whose name contains "Item" (e.g. `InputArea/Item/Footer`).
 * - If already inside one: updates outer Section name + top _Kit/HeaderSection Title/Description only when changed.
 * - If not inside one: creates the container, moves the ComponentSet into `Section`, sets Title/Description, and fits the outer Section.
 */
export async function ensureComponentSetInContainer(componentSet: ComponentSetNode): Promise<void> {
  if (!componentSet || (componentSet as unknown as { removed?: boolean }).removed) return;
  if (isItemComponentSetName(componentSet.name)) return;

  const existing = findEnclosingComponentContainer(componentSet);
  const setName = componentSet.name.trim() || 'Component';
  const setDesc = (componentSet.description || '').trim();

  if (existing) {
    if (existing.outerSection && existing.outerSection.name !== setName) {
      existing.outerSection.name = setName;
    }
    await updateKitHeaderFields(existing.topHeader, setName, setDesc);
    resizeOuterSectionToFitMain(existing.outerSection, existing.mainFrame);
    return;
  }

  // Capture original canvas coordinates & page before reparenting
  let targetPage: PageNode = figma.currentPage;
  let curr: BaseNode | null = componentSet.parent;
  while (curr && curr.type !== 'PAGE') {
    curr = curr.parent;
  }
  if (curr && curr.type === 'PAGE') {
    targetPage = curr as PageNode;
  }

  const origX = componentSet.absoluteTransform ? componentSet.absoluteTransform[0][2] : componentSet.x;
  const origY = componentSet.absoluteTransform ? componentSet.absoluteTransform[1][2] : componentSet.y;

  const { outerSection, mainFrame, contentSection, topHeader } =
    await buildEmptyComponentContainer(setName);

  targetPage.appendChild(outerSection);
  contentSection.appendChild(componentSet);
  const targetMainWidth = Math.max(1600, Math.ceil(componentSet.width + 128));
  if (mainFrame.width !== targetMainWidth) {
    try {
      mainFrame.resizeWithoutConstraints(targetMainWidth, mainFrame.height);
    } catch {
      // Ignore resize error
    }
  }
  await updateKitHeaderFields(topHeader, setName, setDesc);
  resizeOuterSectionToFitMain(outerSection, mainFrame);

  outerSection.x = Math.round(origX - SECTION_MARGIN);
  outerSection.y = Math.round(origY - SECTION_MARGIN);
}

/**
 * Syncs an existing Component Container's Section name and top _Kit/HeaderSection Title/Description
 * from a ComponentSet (called automatically after Step 5 AI Description or manual description saves).
 */
export async function syncContainerHeaderFromSet(node: ComponentSetNode | ComponentNode): Promise<void> {
  if (!node || (node as unknown as { removed?: boolean }).removed) return;
  const targetSet =
    node.type === 'COMPONENT_SET'
      ? node
      : node.parent && node.parent.type === 'COMPONENT_SET'
        ? (node.parent as ComponentSetNode)
        : null;
  if (!targetSet || isItemComponentSetName(targetSet.name)) return;

  const existing = findEnclosingComponentContainer(targetSet);
  if (!existing) return;

  const setName = targetSet.name.trim() || 'Component';
  const setDesc = (targetSet.description || '').trim();

  if (existing.outerSection && existing.outerSection.name !== setName) {
    existing.outerSection.name = setName;
  }
  await updateKitHeaderFields(existing.topHeader, setName, setDesc);
  resizeOuterSectionToFitMain(existing.outerSection, existing.mainFrame);
}

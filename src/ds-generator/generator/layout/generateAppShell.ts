import { normalizePathForMatch } from '../../utils/strings';
import { extractSlotPropertyRef } from '../../../slots/slots';
import { ensureCollectionModes, smartSetValueForMode, smartSetVariableMeta } from '../../variables/variableHelpers';

export async function ensurePresentationCollection(): Promise<{
  collection: VariableCollection;
  showBezelVar: Variable;
}> {
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  let presentationCol = collections.find(
    (c) => c.name === 'Presentation' || normalizePathForMatch(c.name) === 'presentation'
  );
  if (presentationCol) {
    if (presentationCol.name !== 'Presentation') {
      presentationCol.name = 'Presentation';
    }
  } else {
    presentationCol = figma.variables.createVariableCollection('Presentation');
  }

  const modesMap = ensureCollectionModes(presentationCol, ['Design', 'Client']);
  const designModeId =
    modesMap['Design'] ||
    presentationCol.modes.find((m) => normalizePathForMatch(m.name) === 'design')?.modeId ||
    presentationCol.modes[0]?.modeId;
  const clientModeId =
    modesMap['Client'] ||
    presentationCol.modes.find((m) => normalizePathForMatch(m.name) === 'client')?.modeId ||
    presentationCol.modes[1]?.modeId;

  const allLocalVars = await figma.variables.getLocalVariablesAsync();
  let showBezelVar = allLocalVars.find(
    (v) =>
      v.variableCollectionId === presentationCol!.id &&
      !(v as any).removed &&
      (v.name === 'Show Bezel' || normalizePathForMatch(v.name) === normalizePathForMatch('Show Bezel'))
  );

  if (!showBezelVar) {
    showBezelVar = figma.variables.createVariable('Show Bezel', presentationCol, 'BOOLEAN');
  } else if (showBezelVar.name !== 'Show Bezel') {
    showBezelVar.name = 'Show Bezel';
  }

  smartSetVariableMeta(showBezelVar, {
    description: 'Toggles hardware device bezels globally across Design (false) and Client (true) presentation modes.',
    hiddenFromPublishing: false,
    scopes: ['ALL_SCOPES'],
  });

  if (designModeId) smartSetValueForMode(showBezelVar, designModeId, false);
  if (clientModeId) smartSetValueForMode(showBezelVar, clientModeId, true);

  return { collection: presentationCol, showBezelVar };
}

interface SystemAssets {
  container: FrameNode;
  topToolbarSet: ComponentSetNode;
  bottomNavSet: ComponentSetNode;
  rightDuoBarSet: ComponentSetNode;
  leftNavComp: ComponentNode;
  deviceBezelSet: ComponentSetNode;
}

const COLORS = {
  amber: { r: 0.96, g: 0.62, b: 0.04 },
  emerald: { r: 0.06, g: 0.73, b: 0.51 },
  purple: { r: 0.66, g: 0.33, b: 0.97 },
  indigo: { r: 0.39, g: 0.4, b: 0.95 },
  cyan: { r: 0.02, g: 0.71, b: 0.83 },
  rose: { r: 0.96, g: 0.25, b: 0.37 },
  slate: { r: 0.45, g: 0.48, b: 0.55 },
};

async function loadInterFonts(): Promise<{ regular: FontName; medium: FontName }> {
  const regular: FontName = { family: 'Inter', style: 'Regular' };
  const medium: FontName = { family: 'Inter', style: 'Medium' };
  try {
    await figma.loadFontAsync(regular);
  } catch {
    // ignore
  }
  try {
    await figma.loadFontAsync(medium);
  } catch {
    return { regular, medium: regular };
  }
  return { regular, medium };
}

function styleComponentSetBox(set: ComponentSetNode): void {
  set.layoutMode = 'HORIZONTAL';
  set.layoutWrap = 'WRAP';
  set.primaryAxisSizingMode = 'AUTO';
  set.counterAxisSizingMode = 'AUTO';
  set.itemSpacing = 24;
  set.counterAxisSpacing = 24;
  set.paddingTop = 20;
  set.paddingRight = 20;
  set.paddingBottom = 20;
  set.paddingLeft = 20;
  set.cornerRadius = 12;
  set.strokes = [{ type: 'SOLID', color: { r: 0.59, g: 0.28, b: 1 }, opacity: 0.45 }];
  set.strokeWeight = 1;
  set.dashPattern = [6, 4];
}

function createLabeledPlaceholderComponent(opts: {
  name: string;
  width: number;
  height: number;
  color: RGB;
  label: string;
  font: FontName;
  layoutMode?: 'HORIZONTAL' | 'VERTICAL';
  cornerLabel?: boolean;
  strokeOnly?: boolean;
  strokeWeight?: number;
  clipsContent?: boolean;
}): ComponentNode {
  const comp = figma.createComponent();
  comp.name = opts.name;
  comp.layoutMode = opts.layoutMode || 'HORIZONTAL';
  comp.primaryAxisSizingMode = 'FIXED';
  comp.counterAxisSizingMode = 'FIXED';
  comp.clipsContent = opts.clipsContent !== undefined ? opts.clipsContent : true;
  comp.resize(opts.width, opts.height);

  if (opts.cornerLabel) {
    comp.primaryAxisAlignItems = 'MIN';
    comp.counterAxisAlignItems = 'MAX';
    comp.paddingLeft = 14;
    comp.paddingBottom = 10;
  } else {
    comp.primaryAxisAlignItems = 'CENTER';
    comp.counterAxisAlignItems = 'CENTER';
    comp.paddingLeft = 8;
    comp.paddingRight = 8;
  }

  comp.fills = opts.strokeOnly
    ? []
    : [{ type: 'SOLID', color: opts.color, opacity: 0.14 }];
  comp.strokes = [{ type: 'SOLID', color: opts.color, opacity: 0.55 }];
  comp.strokeWeight = opts.strokeWeight ?? 1;
  comp.strokeAlign = 'INSIDE';
  comp.dashPattern = [4, 4];

  const text = figma.createText();
  text.name = 'Label';
  text.fontName = opts.font;
  text.fontSize = opts.cornerLabel ? 10 : 11;
  text.characters = opts.label;
  text.textAlignHorizontal = opts.cornerLabel ? 'LEFT' : 'CENTER';
  text.fills = [{ type: 'SOLID', color: opts.color, opacity: opts.cornerLabel ? 0.75 : 0.95 }];
  comp.appendChild(text);

  return comp;
}

async function getOrCreateSystemAssets(
  fonts: { regular: FontName; medium: FontName },
  duoScrollEdgeLightStyle?: PaintStyle
): Promise<SystemAssets> {
  let container = figma.currentPage.children.find(
    (n) => n.type === 'FRAME' && n.name === '_App_Shell_System'
  ) as FrameNode | undefined;

  if (!container) {
    container = figma.createFrame();
    container.name = '_App_Shell_System';
    container.layoutMode = 'VERTICAL';
    container.primaryAxisSizingMode = 'AUTO';
    container.counterAxisSizingMode = 'AUTO';
    container.itemSpacing = 32;
    container.paddingTop = 32;
    container.paddingRight = 32;
    container.paddingBottom = 32;
    container.paddingLeft = 32;
    container.cornerRadius = 16;
    container.fills = [{ type: 'SOLID', color: { r: 0.97, g: 0.97, b: 0.98 } }];
    container.strokes = [{ type: 'SOLID', color: { r: 0.85, g: 0.86, b: 0.89 } }];
    container.strokeWeight = 1;
    figma.currentPage.appendChild(container);
  }

  const findSet = (name: string): ComponentSetNode | null =>
    container!.findOne(
      (n) => n.type === 'COMPONENT_SET' && normalizePathForMatch(n.name) === normalizePathForMatch(name)
    ) as ComponentSetNode | null;

  const findComp = (name: string): ComponentNode | null =>
    container!.findOne(
      (n) =>
        n.type === 'COMPONENT' &&
        n.parent === container &&
        normalizePathForMatch(n.name) === normalizePathForMatch(name)
    ) as ComponentNode | null;

  // 1. System/TopToolbar (6 variants)
  let topToolbarSet = findSet('System/TopToolbar');
  if (!topToolbarSet) {
    const specs = [
      { v: 'iPhone', w: 402, h: 116, label: 'TopToolbar · iPhone (Dynamic Island + 54pt)' },
      { v: 'Duo_NoStatus', w: 382, h: 84, label: 'TopToolbar · Duo (No Top Status · 84pt)' },
      { v: 'Duo_WithStatus', w: 669, h: 84, label: 'TopToolbar · Duo Inner Portrait (84pt + 9:41)' },
      { v: 'iPad', w: 1210, h: 86, label: 'TopToolbar · iPad (32pt Status + 54pt Floating Top Tab Bar)' },
      { v: 'Android_Phone', w: 412, h: 108, label: 'TopToolbar · Android Phone (Punch-hole + M3 TopAppBar)' },
      { v: 'Android_Large', w: 852, h: 96, label: 'TopToolbar · Android Large (Tablet/Fold M3 TopAppBar)' },
    ];
    const variants = specs.map((s) => {
      const c = createLabeledPlaceholderComponent({
        name: `Variant=${s.v}`,
        width: s.w,
        height: s.h,
        color: COLORS.amber,
        label: s.label,
        font: fonts.medium,
        layoutMode: 'HORIZONTAL',
      });
      container!.appendChild(c);
      return c;
    });
    topToolbarSet = figma.combineAsVariants(variants, container);
    topToolbarSet.name = 'System/TopToolbar';
    styleComponentSetBox(topToolbarSet);
  }

  // 2. System/BottomNav (2 variants: IsAndroid=False / IsAndroid=True)
  let bottomNavSet = findSet('System/BottomNav');
  if (!bottomNavSet) {
    const specs = [
      { v: 'False', w: 402, h: 80, label: 'BottomNav · iOS Tab Bar' },
      { v: 'True', w: 412, h: 80, label: 'BottomNav · M3 Navigation Bar' },
    ];
    const variants = specs.map((s) => {
      const c = createLabeledPlaceholderComponent({
        name: `IsAndroid=${s.v}`,
        width: s.w,
        height: s.h,
        color: COLORS.emerald,
        label: s.label,
        font: fonts.medium,
        layoutMode: 'HORIZONTAL',
      });
      container!.appendChild(c);
      return c;
    });
    bottomNavSet = figma.combineAsVariants(variants, container);
    bottomNavSet.name = 'System/BottomNav';
    styleComponentSetBox(bottomNavSet);
  }

  // 3. System/RightDuoBar (2 variants: Mode=Main / Mode=Flow)
  let rightDuoBarSet = findSet('System/RightDuoBar');
  if (!rightDuoBarSet) {
    const specs = [
      { v: 'Main', label: 'RightDuoBar · Main (9:41 + Vertical Tabs)' },
      { v: 'Flow', label: 'RightDuoBar · Flow (9:41 + Back Only)' },
    ];
    const variants: ComponentNode[] = [];
    for (const s of specs) {
      const c = createLabeledPlaceholderComponent({
        name: `Mode=${s.v}`,
        width: 84,
        height: 678,
        color: COLORS.purple,
        label: s.label,
        font: fonts.medium,
        layoutMode: 'VERTICAL',
      });
      if (duoScrollEdgeLightStyle) {
        try {
          if (typeof c.setFillStyleIdAsync === 'function') {
            await c.setFillStyleIdAsync(duoScrollEdgeLightStyle.id);
          } else {
            c.fillStyleId = duoScrollEdgeLightStyle.id;
          }
        } catch {
          // keep soft purple fallback fill
        }
      }
      container!.appendChild(c);
      variants.push(c);
    }
    rightDuoBarSet = figma.combineAsVariants(variants, container);
    rightDuoBarSet.name = 'System/RightDuoBar';
    styleComponentSetBox(rightDuoBarSet);
  }

  // 4. System/LeftNav (single ComponentNode: 80 x 800)
  let leftNavComp = findComp('System/LeftNav');
  if (!leftNavComp) {
    leftNavComp = createLabeledPlaceholderComponent({
      name: 'System/LeftNav',
      width: 80,
      height: 800,
      color: COLORS.indigo,
      label: 'LeftNav · M3 Navigation Rail (80dp)',
      font: fonts.medium,
      layoutMode: 'VERTICAL',
    });
    container.appendChild(leftNavComp);
  }

  // 5. System/DeviceBezel (9 variants matching exact Device/Bezel mode strings)
  let deviceBezelSet = findSet('System/DeviceBezel');
  if (!deviceBezelSet) {
    const specs = [
      { v: 'Default', w: 402, h: 874 },
      { v: 'Duo Outer Portrait', w: 466, h: 678 },
      { v: 'Duo Inner Portrait', w: 669, h: 951 },
      { v: 'Duo Inner Landscape', w: 951, h: 669 },
      { v: 'Android Compact', w: 412, h: 915 },
      { v: 'Android Fold Square', w: 852, h: 883 },
      { v: 'iPad Landscape', w: 1210, h: 834 },
      { v: 'Android Tablet Landscape', w: 1280, h: 800 },
      { v: 'Compact Small', w: 360, h: 780 },
    ];
    const variants = specs.map((s) => {
      const c = createLabeledPlaceholderComponent({
        name: `Bezel=${s.v}`,
        width: s.w,
        height: s.h,
        color: COLORS.slate,
        label: `Bezel · ${s.v}`,
        font: fonts.regular,
        layoutMode: 'HORIZONTAL',
        cornerLabel: true,
        strokeOnly: true,
        strokeWeight: 2,
        clipsContent: false,
      });
      container!.appendChild(c);
      return c;
    });
    deviceBezelSet = figma.combineAsVariants(variants, container);
    deviceBezelSet.name = 'System/DeviceBezel';
    styleComponentSetBox(deviceBezelSet);
  } else {
    for (const child of deviceBezelSet.children) {
      if (child.type === 'COMPONENT') {
        child.clipsContent = false;
      }
    }
  }

  return {
    container,
    topToolbarSet,
    bottomNavSet,
    rightDuoBarSet,
    leftNavComp,
    deviceBezelSet,
  };
}

function getDefaultVariant(set: ComponentSetNode, matchName?: string): ComponentNode {
  if (matchName) {
    const matched = set.children.find(
      (c) => c.type === 'COMPONENT' && c.name.toLowerCase() === matchName.toLowerCase()
    ) as ComponentNode | undefined;
    if (matched) return matched;
  }
  return (set.defaultVariant || set.children[0]) as ComponentNode;
}

function tryBindVariantToVariable(
  instance: InstanceNode,
  propName: string,
  variable: Variable
): boolean {
  try {
    const alias = figma.variables.createVariableAlias(variable);
    instance.setProperties({ [propName]: alias });
    return true;
  } catch {
    return false;
  }
}

function createContentSlot(
  owningComponent: ComponentNode,
  parent: FrameNode,
  name: string,
  color: RGB
): SceneNode {
  let slotNode: any = null;
  if (typeof (owningComponent as any).createSlot === 'function') {
    try {
      slotNode = (owningComponent as any).createSlot();
    } catch {
      slotNode = null;
    }
  }
  if (!slotNode && typeof (figma as any).createSlot === 'function') {
    try {
      slotNode = (figma as any).createSlot();
    } catch {
      slotNode = null;
    }
  }

  if (slotNode && slotNode.type === 'SLOT') {
    slotNode.name = name;
    try {
      const defs = owningComponent.componentPropertyDefinitions;
      const ref = extractSlotPropertyRef(slotNode, defs);
      if (ref && ref.propKey && typeof owningComponent.editComponentProperty === 'function') {
        owningComponent.editComponentProperty(ref.propKey, { name });
      }
    } catch {
      // keep default property name
    }
  } else {
    if (slotNode && typeof slotNode.remove === 'function') {
      try {
        slotNode.remove();
      } catch {
        // ignore
      }
    }
    slotNode = figma.createFrame();
    slotNode.name = name;
  }

  try {
    if ('layoutMode' in slotNode) slotNode.layoutMode = 'VERTICAL';
    if ('fills' in slotNode) slotNode.fills = [{ type: 'SOLID', color, opacity: 0.12 }];
    if ('strokes' in slotNode) {
      slotNode.strokes = [{ type: 'SOLID', color, opacity: 0.55 }];
      slotNode.strokeWeight = 1;
      slotNode.strokeAlign = 'INSIDE';
      slotNode.dashPattern = [4, 4];
    }
  } catch {
    // ignore
  }

  parent.appendChild(slotNode);
  return slotNode as SceneNode;
}

export async function handleGenerateAppShell(msg?: { target?: string; appMode?: string }): Promise<void> {
  if (msg && ((msg.target && msg.target !== 'app') || (msg.appMode && msg.appMode !== 'native'))) {
    return;
  }

  try {
    const collections = await figma.variables.getLocalVariableCollectionsAsync();
    const layoutCol = collections.find(
      (c) => c.name === 'Layout' || normalizePathForMatch(c.name) === 'layout'
    );

    if (!layoutCol) {
      figma.notify('Run DS Generator (App → Native) first to create Layout variables.', { error: true });
      return;
    }

    const allLocalVars = await figma.variables.getLocalVariablesAsync();
    const layoutVarsByNorm = new Map<string, Variable>();
    for (const v of allLocalVars) {
      if (v.variableCollectionId !== layoutCol.id || (v as any).removed) continue;
      layoutVarsByNorm.set(normalizePathForMatch(v.name), v);
    }

    const getVar = (name: string): Variable | undefined => layoutVarsByNorm.get(normalizePathForMatch(name));

    const requiredVars = {
      maxWidthScreen: getVar('MaxWidth/Screen'),
      maxHeightScreen: getVar('MaxHeight/Screen'),
      screenRadiusLeading: getVar('Screen/Radius/Leading'),
      screenRadiusTrailing: getVar('Screen/Radius/Trailing'),
      foldHingeGap: getVar('Fold/HingeGap'),
      margin: getVar('Margin'),
      paddingTrailing: getVar('Padding/Trailing'),
      paddingTopFromToolbar: getVar('Padding/Top/From/Toolbar'),
      paddingBottomFromTabBar: getVar('Padding/Bottom/From/TabBar'),
      paddingBottomNoTabBar: getVar('Padding/Bottom/NoTabBar'),
      minWidthElement: getVar('MinWidth/Element'),
      paneSupportingWidth: getVar('Pane/SupportingWidth'),
      paneShowSupporting: getVar('Pane/ShowSupporting'),
      shellShowLeftNav: getVar('Shell/ShowLeftNav'),
      shellShowBottomNav: getVar('Shell/ShowBottomNav'),
      shellShowRightDuoBar: getVar('Shell/ShowRightDuoBar'),
      toolbarVariant: getVar('Toolbar/Variant'),
      stateIsAndroid: getVar('State/IsAndroid'),
      deviceBezel: getVar('Device/Bezel'),
    };

    const missingKeys = Object.entries(requiredVars)
      .filter(([, v]) => !v)
      .map(([k]) => k);

    if (missingKeys.length > 0) {
      figma.notify('Run DS Generator (App → Native) first to create Layout variables.', { error: true });
      return;
    }

    const vars = requiredVars as Record<keyof typeof requiredVars, Variable>;

    const { showBezelVar } = await ensurePresentationCollection();

    const localPaintStyles = await figma.getLocalPaintStylesAsync();
    const duoScrollEdgeLightStyle = localPaintStyles.find(
      (s) =>
        s.name === 'Native/ScrollEdge/DuoTrailing/Light' ||
        normalizePathForMatch(s.name) === normalizePathForMatch('Native/ScrollEdge/DuoTrailing/Light')
    );

    const fonts = await loadInterFonts();
    const system = await getOrCreateSystemAssets(fonts, duoScrollEdgeLightStyle);

    let boundVariantCount = 0;

    const buildShellComponent = (shellKind: 'Main' | 'Flow'): ComponentNode => {
      const shell = figma.createComponent();
      shell.name = `App_Shell/${shellKind}`;
      shell.layoutMode = 'HORIZONTAL';
      shell.primaryAxisSizingMode = 'FIXED';
      shell.counterAxisSizingMode = 'FIXED';
      shell.itemSpacing = 0;
      shell.paddingTop = 0;
      shell.paddingRight = 0;
      shell.paddingBottom = 0;
      shell.paddingLeft = 0;
      shell.clipsContent = false;
      shell.resize(402, 874);
      shell.fills = [];
      figma.currentPage.appendChild(shell);

      shell.setBoundVariable('width', vars.maxWidthScreen);
      shell.setBoundVariable('height', vars.maxHeightScreen);

      const showToolbarKey = shell.addComponentProperty('Show Toolbar', 'BOOLEAN', true);

      const bindScreenViewportChrome = (node: FrameNode) => {
        node.clipsContent = true;
        node.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        node.setBoundVariable('topLeftRadius', vars.screenRadiusLeading);
        node.setBoundVariable('bottomLeftRadius', vars.screenRadiusLeading);
        node.setBoundVariable('topRightRadius', vars.screenRadiusTrailing);
        node.setBoundVariable('bottomRightRadius', vars.screenRadiusTrailing);
      };

      // In App_Shell/Main, wrap Left Nav + Content_Column inside Screen_Viewport (clipped, white fill, screen radii)
      let contentParent: ComponentNode | FrameNode = shell;
      if (shellKind === 'Main') {
        const screenViewport = figma.createFrame();
        screenViewport.name = 'Screen_Viewport';
        screenViewport.layoutMode = 'HORIZONTAL';
        screenViewport.itemSpacing = 0;
        screenViewport.paddingTop = 0;
        screenViewport.paddingRight = 0;
        screenViewport.paddingBottom = 0;
        screenViewport.paddingLeft = 0;
        shell.appendChild(screenViewport);
        screenViewport.layoutSizingHorizontal = 'FILL';
        screenViewport.layoutSizingVertical = 'FILL';
        bindScreenViewportChrome(screenViewport);

        const leftNavInst = system.leftNavComp.createInstance();
        leftNavInst.name = 'Left Nav';
        screenViewport.appendChild(leftNavInst);
        leftNavInst.resize(80, 874);
        leftNavInst.layoutSizingHorizontal = 'FIXED';
        leftNavInst.layoutSizingVertical = 'FILL';
        leftNavInst.setBoundVariable('visible', vars.shellShowLeftNav);

        contentParent = screenViewport;
      }

      // Content_Column (VERTICAL, FILL x FILL, Clip ON; in Flow also carries white fill & screen radii)
      const contentColumn = figma.createFrame();
      contentColumn.name = 'Content_Column';
      contentColumn.layoutMode = 'VERTICAL';
      contentColumn.itemSpacing = 0;
      contentColumn.paddingTop = 0;
      contentColumn.paddingRight = 0;
      contentColumn.paddingBottom = 0;
      contentColumn.paddingLeft = 0;
      contentColumn.clipsContent = true;
      contentColumn.fills = [];
      contentParent.appendChild(contentColumn);
      contentColumn.layoutSizingHorizontal = 'FILL';
      contentColumn.layoutSizingVertical = 'FILL';

      if (shellKind === 'Flow') {
        bindScreenViewportChrome(contentColumn);
      }

      // Workspace_Area (HORIZONTAL, NO_WRAP, FILL x FILL)
      const workspaceArea = figma.createFrame();
      workspaceArea.name = 'Workspace_Area';
      workspaceArea.layoutMode = 'HORIZONTAL';
      workspaceArea.layoutWrap = 'NO_WRAP';
      workspaceArea.primaryAxisAlignItems = 'MIN';
      workspaceArea.fills = [];
      contentColumn.appendChild(workspaceArea);
      workspaceArea.layoutSizingHorizontal = 'FILL';
      workspaceArea.layoutSizingVertical = 'FILL';
      workspaceArea.setBoundVariable('itemSpacing', vars.foldHingeGap);
      workspaceArea.setBoundVariable('paddingLeft', vars.margin);
      workspaceArea.setBoundVariable('paddingRight', vars.paddingTrailing);
      workspaceArea.setBoundVariable('paddingTop', vars.paddingTopFromToolbar);
      workspaceArea.setBoundVariable(
        'paddingBottom',
        shellKind === 'Main' ? vars.paddingBottomFromTabBar : vars.paddingBottomNoTabBar
      );

      // ONLY 2 native Figma Slots inside Workspace_Area
      const mainContent = createContentSlot(shell, workspaceArea, 'Main Content', COLORS.cyan);
      try {
        if ('counterAxisAlignItems' in mainContent) {
          (mainContent as any).counterAxisAlignItems = 'CENTER';
        }
        (mainContent as any).layoutSizingHorizontal = 'FILL';
        (mainContent as any).layoutSizingVertical = 'FILL';
      } catch {
        // ignore
      }
      mainContent.setBoundVariable('minWidth', vars.minWidthElement);

      const supportingPane = createContentSlot(shell, workspaceArea, 'Supporting Pane', COLORS.rose);
      try {
        (supportingPane as any).layoutSizingHorizontal = 'FIXED';
        (supportingPane as any).layoutSizingVertical = 'FILL';
      } catch {
        // ignore
      }
      supportingPane.setBoundVariable('width', vars.paneSupportingWidth);
      supportingPane.setBoundVariable('visible', vars.paneShowSupporting);

      const contentW = Math.round(contentColumn.width) || 402;
      const contentH = Math.round(contentColumn.height) || 874;

      // Top Toolbar (Instance of System/TopToolbar, ABSOLUTE Top + Stretch inside Content_Column)
      const topToolbarInst = getDefaultVariant(system.topToolbarSet, 'Variant=iPhone').createInstance();
      topToolbarInst.name = 'Top Toolbar';
      contentColumn.appendChild(topToolbarInst);
      topToolbarInst.layoutPositioning = 'ABSOLUTE';
      topToolbarInst.resize(contentW, 116);
      topToolbarInst.x = 0;
      topToolbarInst.y = 0;
      topToolbarInst.constraints = { horizontal: 'STRETCH', vertical: 'MIN' };
      topToolbarInst.setBoundVariable('height', vars.paddingTopFromToolbar);
      if (tryBindVariantToVariable(topToolbarInst, 'Variant', vars.toolbarVariant)) {
        boundVariantCount++;
      }
      topToolbarInst.componentPropertyReferences = { visible: showToolbarKey };
      try {
        topToolbarInst.isExposedInstance = true;
      } catch {
        // ignore
      }

      // Main ONLY: Bottom Nav (Instance of System/BottomNav, ABSOLUTE Bottom + Stretch inside Content_Column)
      if (shellKind === 'Main') {
        const bottomNavInst = getDefaultVariant(system.bottomNavSet, 'IsAndroid=False').createInstance();
        bottomNavInst.name = 'Bottom Nav';
        contentColumn.appendChild(bottomNavInst);
        bottomNavInst.layoutPositioning = 'ABSOLUTE';
        bottomNavInst.resize(contentW, 80);
        bottomNavInst.x = 0;
        bottomNavInst.y = contentH - 80;
        bottomNavInst.constraints = { horizontal: 'STRETCH', vertical: 'MAX' };
        if (tryBindVariantToVariable(bottomNavInst, 'IsAndroid', vars.stateIsAndroid)) {
          boundVariantCount++;
        }
        bottomNavInst.setBoundVariable('visible', vars.shellShowBottomNav);
      }

      // Right Duo Bar (Instance of System/RightDuoBar [Mode=Main or Mode=Flow], ABSOLUTE Right + Stretch)
      const rightDuoVariantName = shellKind === 'Main' ? 'Mode=Main' : 'Mode=Flow';
      const rightDuoBarInst = getDefaultVariant(system.rightDuoBarSet, rightDuoVariantName).createInstance();
      rightDuoBarInst.name = 'Right Duo Bar';
      contentColumn.appendChild(rightDuoBarInst);
      rightDuoBarInst.layoutPositioning = 'ABSOLUTE';
      rightDuoBarInst.resize(84, contentH);
      rightDuoBarInst.x = contentW - 84;
      rightDuoBarInst.y = 0;
      rightDuoBarInst.constraints = { horizontal: 'MAX', vertical: 'STRETCH' };
      rightDuoBarInst.setBoundVariable('visible', vars.shellShowRightDuoBar);

      // Device Bezel (Instance of System/DeviceBezel, ABSOLUTE Stretch x Stretch on root App_Shell)
      const bezelInst = getDefaultVariant(system.deviceBezelSet, 'Bezel=Default').createInstance();
      bezelInst.name = 'Device Bezel';
      shell.appendChild(bezelInst);
      bezelInst.layoutPositioning = 'ABSOLUTE';
      bezelInst.resize(402, 874);
      bezelInst.x = 0;
      bezelInst.y = 0;
      bezelInst.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
      if (tryBindVariantToVariable(bezelInst, 'Bezel', vars.deviceBezel)) {
        boundVariantCount++;
      }
      bezelInst.setBoundVariable('visible', showBezelVar);
      bezelInst.locked = true;

      return shell;
    };

    const mainShell = buildShellComponent('Main');
    const flowShell = buildShellComponent('Flow');

    // Place both independent shells side-by-side next to _App_Shell_System
    mainShell.x = Math.round(system.container.x + system.container.width + 80);
    mainShell.y = Math.round(system.container.y);
    flowShell.x = Math.round(mainShell.x + mainShell.width + 80);
    flowShell.y = Math.round(mainShell.y);

    figma.currentPage.selection = [mainShell, flowShell];
    figma.viewport.scrollAndZoomIntoView([mainShell, flowShell]);
    figma.notify(
      `Generated _App_Shell_System + App_Shell/Main & App_Shell/Flow (${boundVariantCount} variant-variable bindings applied).`
    );
  } catch (err: any) {
    figma.notify('Error generating App_Shell skeleton: ' + (err?.message || String(err)), { error: true });
  }
}

import {
  addTrustedAuditLibrary,
  dsRegistry,
  removeTrustedAuditLibrary,
  setNodeAuditIgnored,
} from './audit/registry';
import { detachAllMissingVariables, runAuditTokens, scanDocument } from './audit/inspector';
import {
  ensureComponentSetInContainer,
  generateComponentContainer,
  syncContainerHeaderFromSet,
} from './utilities/componentContainerGenerator';
import {
  exportNodesToCode,
  findExportableComponentsAndSets,
  isNodeOnCurrentPage
} from './export/exporter';
import {
  scanDeepTextLayers,
  sendInitialData,
  sendSelectionToUI,
  setRetextifierDrawerOpen
} from './retextifier/retextifier';
import {
  ComponentSetLayoutMode,
  enforceHugHeightOnComponentSet,
  getComponentSetLayoutMode,
  needsSmartSetup,
  prepareContainersForMasterPipeline,
  prepareContainersForMasterPipelineSync,
  runComponentSetLogic,
  runRenamePascalCaseLogic,
  runSetupComponentSetHorizontalLogic,
  setComponentSetLayoutMode,
  setupComponentSets,
  setupComponentSetSync
} from './components/setup';
import {
  findExistingTargetPage,
  isLibraryComponentsPage,
  isLibraryScreensPage,
  isScreenLibraryNode,
  getOrCreateTargetPage,
  moveSelectedToComponentsPage,
  organizeElementsOnCanvas,
  OrganizeLayoutMode,
  setOrganizeLayoutMode
} from './components/canvas';
import {
  applyMultiPageBackgroundAndTitleCase,
  scanAllPagesSummary
} from './components/pages';
import { handleGenerateComponent, handleGeneratePreset } from './generator/presets';
import { handleConvertCase } from './casing/casing';
import {
  autoCreateTextPropsAndExtractItems,
  autoCreateTextPropsAndExtractItemsAtomic,
  autoCreateTextPropsAndExtractItemsSync,
  collectAutoPropsPreviewData
} from './auto-props/autoProps';
import {
  lastAiRenamerPeerMap,
  lastAiRenamerRootIds,
  scanLayersForAiRenaming,
  scanLayersForAiRenamingSync
} from './renamer/scanner';
import { sanitizePascalCase } from './utils/strings';
import { loadFontsForTextNode, safeLoadFontAndSetCharacters } from './utils/fonts';
import { calculateMatchStats, executeSmartSwapBatch } from './components/smartSwap';
import { executeFontSwapRules, FontSwapRule, scanSelectionFonts } from './components/fontReplacer';
import { sanitizeLayerNameByContext, sanitizeLayerNames, sanitizeLayerNamesSync } from './renamer/frameClassifier';
import {
  areSelectionEventsSuppressed,
  isIgnoredName,
  isSystemOrIgnoredNode,
  isSystemOrIgnoredPropName,
  purgeIgnoredPropertiesAndReferences,
  purgeIgnoredPropertiesAndReferencesSync,
  repairComponentSetVariants,
  safeGetComponentPropertyDefinitions
} from './utils/nodes';
import { collectDirectInstances, collectDirectTextNodes } from './properties/collectors';
import { cleanRebuildComponentProperties } from './properties/rebuilder';
import { reorderComponentSetVariants } from './components/canvas';
import {
  ensureTemporaryMetricsCollection,
  getAllRelevantVariablesForComponentSet,
  preloadBoundVariablesForRoots
} from './variables/variables';
import { runDestroyerOnSelection } from './variables/destroyer';
import { setSelectedImagesToFill } from './utils/imageFit';
import {
  getPerspectiveMockupState,
  preparePerspectiveWarpJob,
  applyPerspectiveWarpResult
} from './mockup/perspectiveMockup';
import {
  createPrintArtboards,
  applyPrintSetupToSelection,
  togglePrintGuidesVisibility,
  inspectPrintSelection,
  preparePrintExportPages,
  getPrintStudioStorage,
  savePrintCustomPreset,
  deletePrintCustomPreset,
  focusPrintNodeById
} from './print/printStudio';
import { insertBatchQrSvgsToCanvas, insertQrSvgToCanvas, readSelectedQrConfig } from './qr/qrStudio';
import {
  exportSelectedNodeForVectorizer,
  insertVectorizedSvgToCanvas,
  inspectVectorizerSelection
} from './vectorizer/vectorizerStudio';
import {
  generateShaderVariationGrid,
  inspectShaderSelection,
  randomizeShadersInSelection,
  syncFirstShaderToSelection
} from './shaders/shaderSeeds';
import {
  runAuditAutoFix,
  runSmartTokenAutoBinder,
  runSmartTokenAutoBinderSync,
  preloadForAtomicAutoBinder,
  syncLibraryTextStylesToCache,
  getLibraryStylesCacheCount,
  preloadAutoBinderCaches
} from './variables/autoBinder';
import { AutoPropsOptions } from './types/auto-props';
import { initDsGeneratorUI } from './ds-generator/init';
import { exportVariablesToJson } from './ds-generator/bridge/exportJson';
import { updateExistingCollectionModes, ensureLayoutStringVariable } from './ds-generator/variables/variableHelpers';
import { handleCreatePalette } from './ds-generator/generator/createPalette';
import { handleGenerateAppShell } from './ds-generator/generator/layout/generateAppShell';

declare const __uiFiles__: { components?: string; generator?: string } | undefined;

type PluginTabMode = 'master' | 'utilities' | 'mockup' | 'generator' | 'audit' | 'builder';

let currentPluginMode: PluginTabMode = 'master';
let currentUiBundle: 'components' | 'generator' | null = null;
let isSmartSwapDrawerOpen = false;
let isPerspectiveMockupDrawerOpen = false;
let isPrintStudioDrawerOpen = false;
let isQrStudioDrawerOpen = false;
let isVectorizerDrawerOpen = false;
let isShaderSeedsDrawerOpen = false;
let selectionSyncTimer: ReturnType<typeof setTimeout> | null = null;

async function sendShaderSeedsSelectionToUI() {
  try {
    const inspection = await inspectShaderSelection();
    figma.ui.postMessage({
      type: 'shader-seeds-selection',
      inspection
    });
  } catch (e) {
    console.warn('[ShaderSeeds] Selection sync error:', e);
  }
}

function sendVectorizerSelectionToUI() {
  try {
    const selection = inspectVectorizerSelection();
    figma.ui.postMessage({
      type: 'vectorizer-selection',
      selection
    });
  } catch (e) {
    console.warn('[Vectorizer] Selection sync error:', e);
  }
}

function sendQrStudioSelectionToUI() {
  try {
    const selectedQr = readSelectedQrConfig();
    figma.ui.postMessage({
      type: 'qr-studio-selection',
      selectedQr
    });
  } catch (e) {
    console.warn('[QrStudio] Selection sync error:', e);
  }
}

async function sendPrintStudioReviewToUI() {
  try {
    const review = await inspectPrintSelection();
    figma.ui.postMessage({
      type: 'print-studio-review-data',
      review
    });
  } catch (e) {
    console.warn('[PrintStudio] Review sync error:', e);
  }
}

async function sendPerspectiveMockupStateToUI() {
  try {
    const data = await getPerspectiveMockupState();
    figma.ui.postMessage({
      type: 'perspective-mockup-state',
      selection: data.selection,
      suggestedTarget: data.suggestedTarget,
      suggestedSource: data.suggestedSource,
      pageFrames: data.pageFrames
    });
  } catch (e) {
    console.warn('[PerspectiveMockup] State sync error:', e);
  }
}

function scheduleSelectionSync() {
  if (currentPluginMode === 'generator' || areSelectionEventsSuppressed()) return;
  if (selectionSyncTimer !== null) {
    clearTimeout(selectionSyncTimer);
  }
  selectionSyncTimer = setTimeout(() => {
    selectionSyncTimer = null;
    if (currentPluginMode === 'generator' || areSelectionEventsSuppressed()) return;
    sendSelectionToUI();
    sendSmartSwapSelectionToUI();
    if (currentPluginMode === 'mockup' || isPerspectiveMockupDrawerOpen) {
      sendPerspectiveMockupStateToUI();
    }
    if (isPrintStudioDrawerOpen) {
      sendPrintStudioReviewToUI();
    }
    if (isQrStudioDrawerOpen) {
      sendQrStudioSelectionToUI();
    }
    if (isVectorizerDrawerOpen) {
      sendVectorizerSelectionToUI();
    }
    if (isShaderSeedsDrawerOpen) {
      sendShaderSeedsSelectionToUI();
    }
  }, 80);
}

async function sendLibraryStylesCacheCount() {
  try {
    const count = await getLibraryStylesCacheCount();
    figma.ui.postMessage({
      type: 'library-styles-cache-count',
      count
    });
  } catch (e) {
    console.warn('Failed to send library styles cache count:', e);
  }
}

function normalizePluginTabMode(raw: any): PluginTabMode {
  if (raw === 'generator') return 'generator';
  if (raw === 'utilities') return 'utilities';
  if (raw === 'mockup') return 'mockup';
  if (raw === 'audit') return 'audit';
  if (raw === 'builder') return 'builder';
  return 'master';
}

async function launchPluginMode(mode: PluginTabMode) {
  const normalized = normalizePluginTabMode(mode);
  currentPluginMode = normalized;
  try {
    await figma.clientStorage.setAsync('last_active_plugin_mode', normalized);
  } catch (e) {}

  const targetBundle: 'components' | 'generator' = normalized === 'generator' ? 'generator' : 'components';

  // Instant in-UI tab switching between Master Setup, Figma Utilities & Perspective Mockup without reloading iframe
  if (currentUiBundle === 'components' && targetBundle === 'components') {
    figma.ui.postMessage({ type: 'active-tab-changed', tab: normalized });
    if (normalized === 'mockup') {
      await sendPerspectiveMockupStateToUI();
    }
    return;
  }

  currentUiBundle = targetBundle;

  const html =
    typeof __uiFiles__ !== 'undefined' && __uiFiles__ && __uiFiles__[targetBundle]
      ? __uiFiles__[targetBundle]!
      : __html__;

  if (targetBundle === 'generator') {
    figma.showUI(html, { width: 640, height: 1024, themeColors: true });
    figma.ui.onmessage = handleUiMessage;
    await initDsGeneratorUI();
    sendLibraryStylesCacheCount();
  } else {
    figma.showUI(html, { width: 640, height: 1024, themeColors: true });
    figma.ui.onmessage = handleUiMessage;
    await sendInitialData(normalized === 'utilities' ? 'utilities' : 'master');
    await sendSmartSwapSelectionToUI();
    sendLibraryStylesCacheCount();
  }
}

interface AiDescriptionTargetPayload {
  nodeId: string;
  name: string;
  type: 'COMPONENT_SET' | 'COMPONENT';
  variants: Array<{
    id: string;
    name: string;
    variantProperties?: Record<string, string> | null;
    width?: number;
    height?: number;
  }>;
}

function safeGetVariantProperties(v: ComponentNode): Record<string, string> | null {
  try {
    return v.variantProperties || null;
  } catch (_) {
    const parsed: Record<string, string> = {};
    const parts = (v.name || '').split(',');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx > 0) {
        const k = part.slice(0, idx).trim();
        const val = part.slice(idx + 1).trim();
        if (k) parsed[k] = val;
      }
    }
    return Object.keys(parsed).length > 0 ? parsed : null;
  }
}

function isKitInternalName(name?: string): boolean {
  return /^_?kit\//i.test((name || '').trim());
}

function findAncestorComponentHost(node: BaseNode | null): ComponentSetNode | ComponentNode | null {
  let curr: BaseNode | null = node;
  while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
    if (curr.type === 'COMPONENT_SET' && !isKitInternalName(curr.name)) {
      return curr as ComponentSetNode;
    }
    if (curr.type === 'COMPONENT') {
      const parentSet = curr.parent && curr.parent.type === 'COMPONENT_SET'
        ? (curr.parent as ComponentSetNode)
        : null;
      const candidate = parentSet || (curr as ComponentNode);
      if (!isKitInternalName(candidate.name)) {
        return candidate;
      }
    }
    curr = curr.parent;
  }
  return null;
}

function findDescendantComponentHosts(container: BaseNode): Array<ComponentSetNode | ComponentNode> {
  if (!('findAll' in container) || typeof (container as any).findAll !== 'function') {
    return [];
  }
  const sets = (container as ChildrenMixin).findAll(
    (n) => n.type === 'COMPONENT_SET' && !isKitInternalName(n.name)
  ) as ComponentSetNode[];
  if (sets.length > 0) return sets;

  return (container as ChildrenMixin).findAll(
    (n) =>
      n.type === 'COMPONENT' &&
      (!n.parent || n.parent.type !== 'COMPONENT_SET') &&
      !isKitInternalName(n.name)
  ) as ComponentNode[];
}

async function ensureContainersForNodes(nodes: readonly SceneNode[]): Promise<void> {
  const seen = new Set<string>();
  for (const node of nodes) {
    if (!node || (node as any).removed) continue;
    let compSet: ComponentSetNode | null = null;
    if (node.type === 'COMPONENT_SET') {
      compSet = node as ComponentSetNode;
    } else if (node.type === 'COMPONENT' && node.parent && node.parent.type === 'COMPONENT_SET') {
      compSet = node.parent as ComponentSetNode;
    } else {
      let curr: BaseNode | null = node.parent;
      while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
        if (curr.type === 'COMPONENT_SET') {
          compSet = curr as ComponentSetNode;
          break;
        }
        curr = curr.parent;
      }
    }
    if (!compSet || (compSet as any).removed || seen.has(compSet.id)) continue;
    seen.add(compSet.id);
    try {
      await ensureComponentSetInContainer(compSet);
    } catch (err: any) {
      console.warn('[MasterSetup] ensureComponentSetInContainer failed:', compSet.name, err);
      figma.notify(`Container error on "${compSet.name}": ${err?.message || err}`, { error: true });
    }
  }
}

function collectDescriptionTargets(nodes: readonly SceneNode[]): AiDescriptionTargetPayload[] {
  const result: AiDescriptionTargetPayload[] = [];
  const seenIds = new Set<string>();

  const pushHost = (host: ComponentSetNode | ComponentNode | null) => {
    if (!host || (host as any).removed || seenIds.has(host.id)) return;
    if (isKitInternalName(host.name)) return;
    seenIds.add(host.id);

    if (host.type === 'COMPONENT_SET') {
      const variants = host.children
        .filter((c): c is ComponentNode => c.type === 'COMPONENT')
        .map(v => ({
          id: v.id,
          name: v.name || 'Default',
          variantProperties: safeGetVariantProperties(v),
          width: Math.round(v.width),
          height: Math.round(v.height),
        }));
      result.push({
        nodeId: host.id,
        name: host.name || 'Component',
        type: 'COMPONENT_SET',
        variants
      });
    } else {
      result.push({
        nodeId: host.id,
        name: host.name || 'Component',
        type: 'COMPONENT',
        variants: [{
          id: host.id,
          name: host.name || 'Default',
          variantProperties: null,
          width: Math.round(host.width),
          height: Math.round(host.height),
        }]
      });
    }
  };

  for (const rawNode of nodes) {
    if (!rawNode || (rawNode as any).removed) continue;

    if (rawNode.type === 'COMPONENT_SET') {
      pushHost(rawNode as ComponentSetNode);
    } else if (rawNode.type === 'COMPONENT') {
      const host = rawNode.parent && rawNode.parent.type === 'COMPONENT_SET'
        ? (rawNode.parent as ComponentSetNode)
        : (rawNode as ComponentNode);
      pushHost(host);
    } else if (rawNode.type === 'INSTANCE') {
      const main = (rawNode as InstanceNode).mainComponent;
      const mainHost = main
        ? (main.parent && main.parent.type === 'COMPONENT_SET' ? (main.parent as ComponentSetNode) : main)
        : null;
      if (mainHost && !isKitInternalName(mainHost.name)) {
        pushHost(mainHost);
      } else {
        const ancestorHost = findAncestorComponentHost(rawNode.parent);
        if (ancestorHost) {
          pushHost(ancestorHost);
        } else {
          // Selected an internal _Kit/* instance (e.g. _Kit/HeaderSection) — resolve the ComponentSet in its enclosing container
          let container: BaseNode | null = rawNode.parent;
          while (container && container.parent && container.parent.type !== 'PAGE') {
            if (container.type === 'SECTION') break;
            container = container.parent;
          }
          if (container) {
            for (const h of findDescendantComponentHosts(container)) {
              pushHost(h);
            }
          }
        }
      }
    } else {
      const ancestorHost = findAncestorComponentHost(rawNode.parent);
      if (ancestorHost) {
        pushHost(ancestorHost);
      } else {
        for (const h of findDescendantComponentHosts(rawNode)) {
          pushHost(h);
        }
      }
    }
  }

  return result;
}

figma.on('selectionchange', () => {
  scheduleSelectionSync();
});

figma.on('currentpagechange', () => {
  scheduleSelectionSync();
});

function resolveSyncTargetName(selection: readonly SceneNode[]): string | null {
  if (selection.length === 0) return null;
  let curr: BaseNode | null = selection[0];
  let bestNode: SceneNode = selection[0];
  while (curr && curr.type !== 'PAGE') {
    if (curr.type === 'COMPONENT_SET') {
      bestNode = curr as SceneNode;
      break;
    }
    if (curr.type === 'COMPONENT' && bestNode.type !== 'COMPONENT_SET') {
      bestNode = curr as SceneNode;
    }
    curr = curr.parent;
  }
  const cleanName = bestNode.name.trim();
  return cleanName ? `<${cleanName}/>` : null;
}

function hasComponentSetInSelection(selection: readonly SceneNode[]): boolean {
  for (const node of selection) {
    let curr: BaseNode | null = node;
    while (curr && curr.type !== 'PAGE') {
      if (curr.type === 'COMPONENT_SET') return true;
      curr = curr.parent;
    }
  }
  return false;
}

async function sendSmartSwapSelectionToUI(forceMatchStats: boolean = false) {
  const selection = figma.currentPage.selection;
  const items = selection.map(n => ({ id: n.id, name: n.name, type: n.type }));
  const nodeTypes = selection.map(n => n.type);
  const isOnLibraryPage =
    isLibraryComponentsPage(figma.currentPage) || isLibraryScreensPage(figma.currentPage);
  const hasComponentSet = hasComponentSetInSelection(selection);
  const syncTargetName = resolveSyncTargetName(selection);

  let suggestedSource: { id: string; name: string; type: string } | null = null;
  let suggestedSources: Array<{ id: string; name: string; type: string }> = [];
  let suggestedTemplate: { id: string; name: string; type: string } | null = null;
  let matchStats: any = null;

  if (selection.length >= 2) {
    const compIdx = selection.findIndex(n => n.type === 'COMPONENT' || n.type === 'COMPONENT_SET');
    const instIdx = selection.findIndex(n => n.type === 'INSTANCE');

    let templateNode: SceneNode | null = null;
    let sourceNodes: SceneNode[] = [];

    if (compIdx !== -1) {
      templateNode = selection[compIdx];
      sourceNodes = selection.filter((_, i) => i !== compIdx);
    } else if (instIdx !== -1) {
      templateNode = selection[instIdx];
      sourceNodes = selection.filter((_, i) => i !== instIdx);
    } else {
      templateNode = selection[selection.length - 1];
      sourceNodes = selection.slice(0, selection.length - 1);
    }

    if (templateNode && sourceNodes.length > 0) {
      suggestedTemplate = { id: templateNode.id, name: templateNode.name, type: templateNode.type };
      suggestedSource = { id: sourceNodes[0].id, name: sourceNodes[0].name, type: sourceNodes[0].type };
      suggestedSources = sourceNodes.map(n => ({ id: n.id, name: n.name, type: n.type }));
      if (forceMatchStats || isSmartSwapDrawerOpen) {
        try {
          matchStats = await calculateMatchStats(sourceNodes[0], templateNode);
        } catch (e) {}
      }
    }
  } else if (selection.length === 1) {
    const single = selection[0];
    if (single.type === 'COMPONENT' || single.type === 'COMPONENT_SET') {
      suggestedTemplate = { id: single.id, name: single.name, type: single.type };
    } else {
      suggestedSource = { id: single.id, name: single.name, type: single.type };
      suggestedSources = [{ id: single.id, name: single.name, type: single.type }];
    }
  }

  figma.ui.postMessage({
    type: 'smart-swap-selection-update',
    count: selection.length,
    nodeTypes,
    isOnLibraryPage,
    hasComponentSet,
    syncTargetName,
    items,
    suggestedSource,
    suggestedSources,
    suggestedTemplate,
    matchStats,
  });
}

async function runMasterSetup(msg: any) {
  try {
    const selection = figma.currentPage.selection;
    if (!selection || selection.length === 0) {
      figma.notify('Select a component, Component Set, or frame on the canvas.', { error: true });
      figma.ui.postMessage({ type: 'master-setup-complete', success: false });
      return;
    }

    const step1Setup = msg.step1Setup !== false;
    const step1Mode: 'full' | 'set-only' = msg.step1Mode === 'set-only' ? 'set-only' : 'full';
    const componentSetLayoutMode: ComponentSetLayoutMode =
      msg.componentSetLayoutMode === 'HORIZONTAL'
        ? 'HORIZONTAL'
        : msg.componentSetLayoutMode === 'VERTICAL'
          ? 'VERTICAL'
          : await getComponentSetLayoutMode();
    if (msg.componentSetLayoutMode === 'HORIZONTAL' || msg.componentSetLayoutMode === 'VERTICAL') {
      await setComponentSetLayoutMode(componentSetLayoutMode);
    }
    const step2BindTokens = msg.step2BindTokens !== false;
    const step2Mode: 'snap' | 'exact' = msg.step2Mode === 'exact' ? 'exact' : 'snap';
    const bindMetrics = msg.bindMetrics !== false;
    const bindColors = msg.bindColors !== false;
    const bindTextStyles = msg.bindTextStyles !== false;
    const ignoreFontFamily = msg.ignoreFontFamily !== false;
    const step3Naming = msg.step3Naming !== false;
    const namingMode: 'fast' | 'ai' = msg.namingMode === 'ai' ? 'ai' : 'fast';
    const step4Props = msg.step4Props !== false;
    const reviewAutoProps = Boolean(msg.reviewAutoProps);
    const moveToComponentsPage = msg.moveToComponentsPage !== false;
    const autoPropsOptions: AutoPropsOptions | undefined =
      typeof msg.autoProps === 'object' && msg.autoProps !== null
        ? { ...msg.autoProps, componentSetLayoutMode }
        : { componentSetLayoutMode };

    // Special Fast-Path: Set Only mode configures the COMPONENT_SET wrapper atomically and finishes
    if (step1Setup && step1Mode === 'set-only' && !step2BindTokens && !step3Naming && !step4Props) {
      await ensureTemporaryMetricsCollection();
      const allRelevantVars = await getAllRelevantVariablesForComponentSet();
      const preloadedTargetPage =
        moveToComponentsPage && !isLibraryComponentsPage(figma.currentPage)
          ? findExistingTargetPage('components')
          : null;
      if (preloadedTargetPage && typeof preloadedTargetPage.loadAsync === 'function') {
        await preloadedTargetPage.loadAsync();
      }

      const compSets = new Set<ComponentSetNode>();
      for (const node of selection) {
        if (node.type === 'COMPONENT_SET') {
          compSets.add(node);
        } else {
          let curr: BaseNode | null = node;
          while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
            if (curr.type === 'COMPONENT_SET') {
              compSets.add(curr as ComponentSetNode);
              break;
            }
            curr = curr.parent;
          }
        }
      }
      const allSets = Array.from(compSets);
      if (allSets.length === 0) {
        figma.notify('No Component Set found in selection.', { error: true });
        figma.ui.postMessage({ type: 'master-setup-complete', success: false });
        return;
      }
      setupComponentSetSync(allSets, componentSetLayoutMode, allRelevantVars, { silent: false });
      const aiDescriptionTargets = collectDescriptionTargets(allSets);
      if (moveToComponentsPage) {
        await moveSelectedToComponentsPage();
      }
      await ensureContainersForNodes(allSets);
      await sendSelectionToUI();
      await sendSmartSwapSelectionToUI();
      figma.ui.postMessage({ type: 'master-setup-complete', success: true, aiDescriptionTargets });
      return;
    }

    // =========================================================================
    // PHASE 0: READ-ONLY PRELOAD (ALL ASYNC IO HAPPENS BEFORE ANY MUTATION)
    // Keeping every await/setTimeout strictly in Phase 0 lets Phases 1–5 execute
    // in a single synchronous tick so Figma records the entire Master Setup as
    // ONE atomic Ctrl+Z Undo step.
    // =========================================================================
    figma.ui.postMessage({
      type: 'master-setup-progress',
      step: 0,
      label: 'Running Master Setup: pre-fetching variables, styles & fonts...'
    });
    await new Promise((r) => setTimeout(r, 10));

    // Collect unique fonts & direct instances across selection (skipping nested instances)
    const uniqueFontKeys = new Set<string>();
    const uniqueFonts: FontName[] = [{ family: 'Inter', style: 'Regular' }];
    uniqueFontKeys.add('Inter::Regular');
    const directInstances: InstanceNode[] = [];
    const rootSet = new Set<BaseNode>(selection);

    const collectPreloadTargets = (node: SceneNode) => {
      if ((node as any).removed) return;
      if (node.type === 'INSTANCE') {
        directInstances.push(node);
        if (!rootSet.has(node)) return;
      }
      if (node.type === 'TEXT') {
        const fn = node.fontName;
        if (fn !== figma.mixed && fn && fn.family && fn.style) {
          const key = `${fn.family}::${fn.style}`;
          if (!uniqueFontKeys.has(key)) {
            uniqueFontKeys.add(key);
            uniqueFonts.push(fn);
          }
        } else if (fn === figma.mixed) {
          try {
            const len = node.characters.length;
            if (len > 0) {
              const allFonts = node.getRangeAllFontNames(0, len);
              for (const f of allFonts) {
                const key = `${f.family}::${f.style}`;
                if (!uniqueFontKeys.has(key)) {
                  uniqueFontKeys.add(key);
                  uniqueFonts.push(f);
                }
              }
            }
          } catch (e) {}
        }
      }
      if ('children' in node && node.children) {
        for (const child of node.children) {
          collectPreloadTargets(child as SceneNode);
        }
      }
    };

    for (const n of selection) {
      collectPreloadTargets(n);
    }

    const effectiveBindTokens = step2BindTokens && (bindMetrics || bindColors || bindTextStyles);
    const binderOptions = {
      mode: step2Mode,
      ignoreFontFamily,
      notify: false,
      setupContainers: step1Setup && step1Mode === 'full',
      bindTokens: effectiveBindTokens,
      bindMetrics,
      bindColors,
      bindTextStyles
    };

    const existingComponentsTargetPage =
      moveToComponentsPage && !isLibraryComponentsPage(figma.currentPage)
        ? findExistingTargetPage('components')
        : null;
    const existingScreensTargetPage =
      moveToComponentsPage && !isLibraryScreensPage(figma.currentPage)
        ? findExistingTargetPage('screens')
        : null;

    const [allRelevantVars, autoBinderPreload, preloadedBoundVars] = await Promise.all([
      ensureTemporaryMetricsCollection().then(() => getAllRelevantVariablesForComponentSet()),
      preloadForAtomicAutoBinder(selection, binderOptions),
      preloadBoundVariablesForRoots(selection),
      Promise.all(
        uniqueFonts.map(async (f) => {
          try {
            await figma.loadFontAsync(f);
          } catch (e) {}
        })
      ),
      Promise.all(
        directInstances.map(async (inst) => {
          if (inst.getMainComponentAsync) {
            try {
              await inst.getMainComponentAsync();
            } catch (e) {}
          }
        })
      ),
      existingComponentsTargetPage && typeof existingComponentsTargetPage.loadAsync === 'function'
        ? existingComponentsTargetPage.loadAsync().catch(() => {})
        : Promise.resolve(),
      existingScreensTargetPage && typeof existingScreensTargetPage.loadAsync === 'function'
        ? existingScreensTargetPage.loadAsync().catch(() => {})
        : Promise.resolve()
    ]);

    // =========================================================================
    // ATOMIC SYNCHRONOUS MUTATION PHASE (ZERO AWAITS / ZERO TIMERS -> 1x Ctrl+Z)
    // =========================================================================

    // Pre-repair any ComponentSet variant syntax errors before inspecting defs
    for (const node of selection) {
      if ((node as any).removed) continue;
      if (node.type === 'COMPONENT_SET') {
        try { repairComponentSetVariants(node as ComponentSetNode); } catch (_) {}
      } else if (node.parent && node.parent.type === 'COMPONENT_SET') {
        try { repairComponentSetVariants(node.parent as ComponentSetNode); } catch (_) {}
      }
    }

    // --- PHASE 0.5: NORMALIZE INSTANCE LAYER NAMES TO LAST SLUG AFTER '/' ---
    const normalizeInstanceNamesToLastSlugSync = (roots: readonly SceneNode[]): void => {
      const visit = (node: SceneNode) => {
        if ((node as any).removed) return;
        if (node.type === 'INSTANCE') {
          if (node.name && node.name.includes('/')) {
            const segments = node.name.split('/').map(s => s.trim()).filter(Boolean);
            const lastSlug = segments.length > 0 ? segments[segments.length - 1] : '';
            if (lastSlug && node.name !== lastSlug) {
              try {
                node.name = lastSlug;
              } catch (_) {}
            }
          }
          // Do not recurse into nested instances to avoid overriding external component internals
          return;
        }
        if ('children' in node) {
          for (const child of node.children) {
            visit(child as SceneNode);
          }
        }
      };

      for (const root of roots) {
        if (!root || (root as any).removed || root.type === 'INSTANCE') continue;
        if ('children' in root) {
          for (const child of root.children) {
            visit(child as SceneNode);
          }
        }
      }
    };
    normalizeInstanceNamesToLastSlugSync(selection);

    // --- PHASE 1: CONTAINER SETUP + SINGLE-PASS TOKEN & STYLE BINDER ---
    let binderStats = { metricsBound: 0, colorsBound: 0, textStylesBound: 0 };
    if (step1Setup || step2BindTokens) {
      if (step1Setup) {
        if (step1Mode === 'set-only') {
          const compSets = new Set<ComponentSetNode>();
          for (const node of figma.currentPage.selection) {
            if (node.type === 'COMPONENT_SET') {
              compSets.add(node);
            } else {
              let curr: BaseNode | null = node;
              while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
                if (curr.type === 'COMPONENT_SET') {
                  compSets.add(curr as ComponentSetNode);
                  break;
                }
                curr = curr.parent;
              }
            }
          }
          if (compSets.size > 0) {
            setupComponentSetSync(Array.from(compSets), componentSetLayoutMode, allRelevantVars, { silent: true });
          }
        } else {
          prepareContainersForMasterPipelineSync(
            figma.currentPage.selection,
            componentSetLayoutMode,
            allRelevantVars,
            preloadedBoundVars
          );
        }
      }

      if (effectiveBindTokens || (step1Setup && step1Mode === 'full')) {
        binderStats = runSmartTokenAutoBinderSync(
          figma.currentPage.selection,
          binderOptions,
          autoBinderPreload
        );
      }
    }

    // --- PHASE 2: SMART LAYER NAMING (SYNCHRONOUS / ZERO-LAG OR AI) ---
    let renamedCount = 0;
    let scannedTargetRoots: SceneNode[] = [];

    if (step3Naming) {
      const { items, totalVariantsCount, targetRoots } = scanLayersForAiRenamingSync();
      scannedTargetRoots = targetRoots || [];

      if (namingMode === 'ai' && items && items.length > 0) {
        // Delegate naming to AI in UI; UI will invoke apply-ai-layer-names which executes Phase 3 atomically
        figma.ui.postMessage({
          type: 'ai-layers-structure-extracted',
          success: true,
          payload: items,
          totalVariantsCount,
          fromMasterPipeline: true
        });
        return;
      }

      // Fast TS Naming Mode (deterministic synchronous TypeScript naming with top-down cascading)
      if (items && items.length > 0) {
        const orderedItems = [...items].sort((a, b) => (a.depth || 0) - (b.depth || 0));
        const seenNodeIds = new Set<string>();
        const plannedNames = new Map<string, string>();

        for (const item of orderedItems) {
          const baseName = item.authorIntent === 'preserve' && item.lockedName
            ? item.lockedName
            : (item.suggestedName || '');
          const suggested = sanitizePascalCase(baseName);
          if (!suggested) continue;
          const peerIds = lastAiRenamerPeerMap.get(item.id) || [item.id];
          for (const tId of peerIds) {
            if (seenNodeIds.has(tId)) continue;
            seenNodeIds.add(tId);
            if (lastAiRenamerRootIds.includes(tId)) continue;
            const node = figma.getNodeById(tId) as SceneNode | null;
            if (node && (node.type === 'FRAME' || node.type === 'GROUP' || node.type === 'TEXT')) {
              if (isSystemOrIgnoredNode(node) || isSystemOrIgnoredPropName(node.name)) continue;
              let detectedRoot = '';
              let curr: BaseNode | null = node.parent;
              while (curr) {
                if (curr.type === 'COMPONENT_SET') {
                  detectedRoot = curr.name || '';
                  break;
                }
                if (curr.type === 'COMPONENT') {
                  detectedRoot = curr.parent && curr.parent.type === 'COMPONENT_SET'
                    ? (curr.parent.name || '')
                    : (curr.name || '');
                  break;
                }
                curr = curr.parent;
              }
              const finalizedName = sanitizeLayerNameByContext(suggested, node, detectedRoot, plannedNames);
              plannedNames.set(node.id, finalizedName);
              if (node.name !== finalizedName) {
                node.name = finalizedName;
                renamedCount++;
              }
            }
          }
        }
      }

      for (const n of figma.currentPage.selection) {
        try {
          if (!isSystemOrIgnoredNode(n) && !isSystemOrIgnoredPropName(n.name)) {
            sanitizeLayerNamesSync(n);
          }
        } catch (e) {}
      }
    }

    // --- PHASE 3: PROPS, SLOTS, ../ITEM EXTRACTION & 6-GROUP SORT ---
    const validRoots: (ComponentSetNode | ComponentNode | FrameNode)[] = [];
    const candidateSources = scannedTargetRoots.length > 0 ? scannedTargetRoots : [...figma.currentPage.selection];
    for (const r of candidateSources) {
      if ((r as any).removed) continue;
      let resolved: SceneNode = r;
      if (r.parent && r.parent.type === 'COMPONENT_SET') {
        resolved = r.parent as ComponentSetNode;
      } else if (r.type !== 'COMPONENT_SET' && r.type !== 'COMPONENT') {
        let p: BaseNode | null = r.parent;
        while (p && p.type !== 'PAGE' && p.type !== 'DOCUMENT') {
          if (p.type === 'COMPONENT_SET') {
            resolved = p as ComponentSetNode;
            break;
          }
          if (p.type === 'COMPONENT') {
            resolved = p.parent && p.parent.type === 'COMPONENT_SET' ? (p.parent as ComponentSetNode) : (p as ComponentNode);
            break;
          }
          p = p.parent;
        }
      }
      if (
        (resolved.type === 'COMPONENT_SET' || resolved.type === 'COMPONENT' || resolved.type === 'FRAME') &&
        !validRoots.includes(resolved as any)
      ) {
        validRoots.push(resolved as any);
      }
    }

    let propsSummaryParts: string[] = [];
    let createdItemSets: ComponentSetNode[] = [];
    let masterNodesToTransfer: (ComponentNode | ComponentSetNode)[] = [];

    if (step4Props && validRoots.length > 0) {
      for (const r of validRoots) {
        if (r.type === 'COMPONENT_SET' || r.type === 'COMPONENT') {
          try {
            purgeIgnoredPropertiesAndReferencesSync(r as ComponentNode | ComponentSetNode);
          } catch (_) {}
        }
      }

      if (reviewAutoProps) {
        const previewData = collectAutoPropsPreviewData(validRoots);
        figma.ui.postMessage({
          type: 'auto-props-preview-needed',
          previewData,
          renamedCount
        });
        figma.ui.postMessage({ type: 'master-setup-complete', success: true });
        figma.notify('Configured tokens & layers! Review properties before applying... ✨');
        await sendSelectionToUI();
        await sendSmartSwapSelectionToUI();
        return;
      }

      const autoRes = autoCreateTextPropsAndExtractItemsAtomic(
        validRoots,
        preloadedBoundVars,
        autoPropsOptions,
        allRelevantVars
      );
      createdItemSets = autoRes.createdItemSets || [];

      const candidateMasters = autoRes.masterNodes && autoRes.masterNodes.length > 0
        ? autoRes.masterNodes
        : (validRoots.filter(r => r.type === 'COMPONENT_SET' || r.type === 'COMPONENT') as (ComponentNode | ComponentSetNode)[]);

      for (const m of candidateMasters) {
        if ((m as any).removed) continue;
        let resolved: ComponentNode | ComponentSetNode = m;
        if (m.type === 'COMPONENT' && m.parent && m.parent.type === 'COMPONENT_SET') {
          resolved = m.parent as ComponentSetNode;
        }
        if (!masterNodesToTransfer.includes(resolved)) {
          masterNodesToTransfer.push(resolved);
        }
      }

      if (autoRes.slotsCreatedCount > 0) {
        propsSummaryParts.push(`${autoRes.slotsCreatedCount} Slot`);
      }
      if (autoRes.extractedItemsCount > 0) {
        propsSummaryParts.push(`${autoRes.extractedItemsCount} .../Item`);
      }
      if (autoRes.instanceSwapPropsCount > 0) {
        propsSummaryParts.push(`${autoRes.instanceSwapPropsCount} INSTANCE_SWAP`);
      }
      if (autoRes.booleanPropsCount > 0) {
        propsSummaryParts.push(`${autoRes.booleanPropsCount} BOOLEAN`);
      }
      if (autoRes.textPropsCount > 0) {
        propsSummaryParts.push(`${autoRes.textPropsCount} TEXT`);
      }
      if (autoRes.nestedInstancesCount > 0) {
        propsSummaryParts.push(`${autoRes.nestedInstancesCount} Nested`);
      }

      for (const r of validRoots) {
        if (r.type === 'COMPONENT_SET' || r.type === 'COMPONENT') {
          try {
            purgeIgnoredPropertiesAndReferencesSync(r as ComponentNode | ComponentSetNode);
          } catch (_) {}
        }
      }
    } else if ((step1Setup || step3Naming) && validRoots.length > 0) {
      for (const r of validRoots) {
        if ((r as any).removed) continue;
        if (r.type === 'COMPONENT_SET') {
          if (!masterNodesToTransfer.includes(r as ComponentSetNode)) masterNodesToTransfer.push(r as ComponentSetNode);
        } else if (r.type === 'COMPONENT') {
          const comp = r as ComponentNode;
          const host = (comp.parent && comp.parent.type === 'COMPONENT_SET') ? (comp.parent as ComponentSetNode) : comp;
          if (!masterNodesToTransfer.includes(host)) masterNodesToTransfer.push(host);
        }

        if (r.type === 'COMPONENT_SET' || r.type === 'COMPONENT') {
          try {
            if (r.type === 'COMPONENT_SET') {
              reorderComponentSetVariants(r);
            }
            const variants =
              r.type === 'COMPONENT_SET'
                ? r.children.filter((c): c is ComponentNode => c.type === 'COMPONENT')
                : [r];
            cleanRebuildComponentProperties(r, variants, {
              enableText: false,
              enableInstanceSwap: false,
              enableBoolean: false,
              enableSlotExtract: false
            });
          } catch (e) {}
        }
      }
    }

    // ==========================================
    // FAZA 4: Transfer Master Componentów na stronę 🔷 Components (synchronicznie!)
    // ==========================================
    if (moveToComponentsPage && masterNodesToTransfer.length === 0 && validRoots.length > 0) {
      for (const r of validRoots) {
        if ((r as any).removed) continue;
        if (r.type === 'COMPONENT_SET') {
          if (!masterNodesToTransfer.includes(r as ComponentSetNode)) masterNodesToTransfer.push(r as ComponentSetNode);
        } else if (r.type === 'COMPONENT') {
          const comp = r as ComponentNode;
          const host = (comp.parent && comp.parent.type === 'COMPONENT_SET') ? (comp.parent as ComponentSetNode) : comp;
          if (!masterNodesToTransfer.includes(host)) masterNodesToTransfer.push(host);
        }
      }
    }

    if (masterNodesToTransfer.length > 0) {
      const isAlreadyOnComponents = isLibraryComponentsPage(figma.currentPage);
      const isAlreadyOnScreens = isLibraryScreensPage(figma.currentPage);

      const positionMatchingItemSetsInline = (master: SceneNode) => {
        const cleanMasterName = master.name.split(',')[0].trim();
        const matchingItemSets = createdItemSets.filter(is => is.name.startsWith(cleanMasterName));
        let currentItemX = master.x + master.width + 64;
        for (const itemSet of matchingItemSets) {
          itemSet.x = currentItemX;
          itemSet.y = master.y;
          currentItemX += itemSet.width + 64;
        }
      };

      if (!moveToComponentsPage) {
        for (const master of masterNodesToTransfer) {
          positionMatchingItemSetsInline(master);
        }
      } else {
        const nodesToTransferToScreens: SceneNode[] = [];
        const nodesToTransferToComponents: SceneNode[] = [];
        const nodesStayingInPlace: SceneNode[] = [];

        for (const masterNode of masterNodesToTransfer) {
          if ((masterNode as any).removed) continue;
          if (isScreenLibraryNode(masterNode)) {
            if (isAlreadyOnScreens) {
              nodesStayingInPlace.push(masterNode);
            } else {
              nodesToTransferToScreens.push(masterNode);
            }
          } else {
            if (isAlreadyOnComponents) {
              nodesStayingInPlace.push(masterNode);
            } else {
              nodesToTransferToComponents.push(masterNode);
            }
          }
        }

        for (const master of nodesStayingInPlace) {
          positionMatchingItemSetsInline(master);
        }

        const screensTargetPage =
          nodesToTransferToScreens.length > 0
            ? existingScreensTargetPage || getOrCreateTargetPage('screens')
            : null;
        const componentsTargetPage =
          nodesToTransferToComponents.length > 0
            ? existingComponentsTargetPage || getOrCreateTargetPage('components')
            : null;

        if (
          (nodesToTransferToScreens.length > 0 && !screensTargetPage) ||
          (nodesToTransferToComponents.length > 0 && !componentsTargetPage)
        ) {
          for (const master of [
            ...(screensTargetPage ? [] : nodesToTransferToScreens),
            ...(componentsTargetPage ? [] : nodesToTransferToComponents)
          ]) {
            positionMatchingItemSetsInline(master);
          }
          figma.notify('Figma Starter plan 3-page limit — Master Component stayed on the current page.');
        }

        const computeNextXForPage = (page: PageNode): number => {
          let maxX = 0;
          for (const ch of page.children) {
            if ('x' in ch && 'width' in ch) {
              const r = (ch as any).x + (ch as any).width;
              if (r > maxX) maxX = r;
            }
          }
          return maxX > 0 ? maxX + 120 : 0;
        };

        const leftBehindInstances: InstanceNode[] = [];
        let movedToScreensCount = 0;
        let movedToComponentsCount = 0;

        const transferGroupToPage = (
          groupNodes: SceneNode[],
          targetPage: PageNode | null,
          expectedName: string,
          isScreensGroup: boolean
        ) => {
          if (!targetPage || groupNodes.length === 0) return;
          if (targetPage.name !== expectedName) {
            try { targetPage.name = expectedName; } catch (_) {}
          }
          let currentTargetX = computeNextXForPage(targetPage);
          const currentTargetY = 0;

          for (const masterNode of groupNodes) {
            if ((masterNode as any).removed) continue;
            const originalParent = masterNode.parent;
            let leftBehindInstance: InstanceNode | null = null;

            if (originalParent && 'children' in originalParent) {
              const originalIndex = originalParent.children.indexOf(masterNode);
              const originalX = masterNode.x;
              const originalY = masterNode.y;
              const originalWidth = masterNode.width;
              const originalHeight = masterNode.height;
              const originalName = masterNode.name;
              const sizingH = (masterNode as any).layoutSizingHorizontal;
              const sizingV = (masterNode as any).layoutSizingVertical;
              const layoutAlign = (masterNode as any).layoutAlign;
              const layoutGrow = (masterNode as any).layoutGrow;
              const layoutPositioning = (masterNode as any).layoutPositioning;

              let compToInstantiate: ComponentNode | null = null;
              if (masterNode.type === 'COMPONENT') {
                compToInstantiate = masterNode as ComponentNode;
              } else if (masterNode.type === 'COMPONENT_SET') {
                const compSet = masterNode as ComponentSetNode;
                compToInstantiate = compSet.defaultVariant || (compSet.children.find(c => c.type === 'COMPONENT') as ComponentNode) || null;
              }

              if (compToInstantiate) {
                try {
                  leftBehindInstance = compToInstantiate.createInstance();
                  if ('insertChild' in originalParent && originalIndex !== -1) {
                    originalParent.insertChild(originalIndex, leftBehindInstance);
                  } else if ('appendChild' in originalParent) {
                    (originalParent as any).appendChild(leftBehindInstance);
                  }

                  leftBehindInstance.x = originalX;
                  leftBehindInstance.y = originalY;
                  try {
                    leftBehindInstance.resize(originalWidth, originalHeight);
                  } catch (_) {}

                  try {
                    if (sizingH) leftBehindInstance.layoutSizingHorizontal = sizingH;
                    if (sizingV) leftBehindInstance.layoutSizingVertical = sizingV;
                    if (layoutAlign) leftBehindInstance.layoutAlign = layoutAlign;
                    if (typeof layoutGrow === 'number') leftBehindInstance.layoutGrow = layoutGrow;
                    if (layoutPositioning) (leftBehindInstance as any).layoutPositioning = layoutPositioning;
                  } catch (_) {}

                  leftBehindInstance.name = originalName.split(',')[0].trim();
                  leftBehindInstances.push(leftBehindInstance);
                } catch (instErr) {
                  console.warn(`[MasterSetup] Could not leave instance for "${masterNode.name}":`, instErr);
                }
              }
            }

            // Przenieś Master Component na targetPage
            try {
              targetPage.appendChild(masterNode);
              masterNode.x = currentTargetX;
              masterNode.y = currentTargetY;
              if (isScreensGroup) movedToScreensCount++;
              else movedToComponentsCount++;
              let nextX = masterNode.x + masterNode.width + 64;

              // Przenieś powiązane .../Item Component Set
              const cleanMasterName = masterNode.name.split(',')[0].trim();
              const matchingItemSets = createdItemSets.filter(is => is.name.startsWith(cleanMasterName));
              for (const itemSet of matchingItemSets) {
                try {
                  targetPage.appendChild(itemSet);
                  itemSet.x = nextX;
                  itemSet.y = currentTargetY;
                  nextX += itemSet.width + 64;
                } catch (e) {
                  console.warn(`[MasterSetup] Could not move itemSet "${itemSet.name}":`, e);
                }
              }

              currentTargetX = nextX + 120;
            } catch (moveErr) {
              console.error(`[MasterSetup] Could not move masterNode "${masterNode.name}" to targetPage:`, moveErr);
            }
          }
        };

        transferGroupToPage(nodesToTransferToComponents, componentsTargetPage, '    🔷 Components', false);
        transferGroupToPage(nodesToTransferToScreens, screensTargetPage, '    🔷 Screens', true);

        // Zaznacz na stronie roboczej nowo powstałe instancje
        if (leftBehindInstances.length > 0) {
          figma.currentPage.selection = leftBehindInstances;
          try {
            figma.viewport.scrollAndZoomIntoView(leftBehindInstances);
          } catch (_) {}
        }
        if (movedToComponentsCount > 0) propsSummaryParts.push('🔷 Components');
        if (movedToScreensCount > 0) propsSummaryParts.push('🔷 Screens');
      }
    }

    const summaryTokens: string[] = [];
    if (binderStats.metricsBound > 0) summaryTokens.push(`${binderStats.metricsBound} metrics`);
    if (binderStats.colorsBound > 0) summaryTokens.push(`${binderStats.colorsBound} schemes`);
    if (binderStats.textStylesBound > 0) summaryTokens.push(`${binderStats.textStylesBound} Text Styles`);
    if (renamedCount > 0) summaryTokens.push(`${renamedCount} warstw nazwanych`);
    const propsSuffix = propsSummaryParts.length > 0 ? ` [${propsSummaryParts.join(', ')}]` : '';
    const tokensText = summaryTokens.length > 0 ? `: ${summaryTokens.join(', ')}` : '';

    // Ostateczny egzekutor na samym końcu runMasterSetup (PO wszystkich sortowaniach, PO Clean Rebuild i PO przeniesieniu na stronę 🔷 Components)
    let deletedProps: string[] = [];
    try {
      const targetSetsToCheck = new Set<ComponentNode | ComponentSetNode>([
        ...masterNodesToTransfer,
        ...((validRoots.filter(r => r.type === 'COMPONENT_SET' || r.type === 'COMPONENT') as (ComponentNode | ComponentSetNode)[]))
      ]);

      for (const targetSet of targetSetsToCheck) {
        if (!targetSet || (targetSet as any).removed) continue;
        const finalDefs = safeGetComponentPropertyDefinitions(targetSet);
        for (const propKey of Object.keys(finalDefs)) {
          if (finalDefs[propKey].type === 'VARIANT' || (finalDefs[propKey].type as string) === 'SLOT') continue;
          const normKey = propKey.split('#')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
          const withoutShow = normKey.startsWith('show') ? normKey.slice(4) : normKey;

          if (
            normKey.includes('statusbar') ||
            normKey.includes('homeindicator') ||
            normKey.includes('bezel') ||
            normKey.includes('iphone') ||
            normKey.includes('wrapper') ||
            withoutShow === 'bg' ||
            withoutShow.startsWith('bg') ||
            withoutShow.includes('glass')
          ) {
            // Odepnij z warstw, żeby Figma pozwoliła usunąć
            if (typeof targetSet.findAll === 'function') {
              try {
                targetSet.findAll().forEach(n => {
                  try {
                    if ('componentPropertyReferences' in n && (n as any).componentPropertyReferences) {
                      const rawRefs = (n as any).componentPropertyReferences;
                      const refs: Record<string, string> = {};
                      let modified = false;
                      for (const [k, v] of Object.entries(rawRefs)) {
                        if (v === propKey) {
                          modified = true;
                        } else if (typeof v === 'string') {
                          refs[k] = v;
                        }
                      }
                      if (modified) {
                        try {
                          (n as any).componentPropertyReferences = Object.keys(refs).length > 0 ? refs : null;
                        } catch (_) {}
                      }
                    }
                  } catch (_) {}
                });
              } catch (_) {}
            }
            try {
              targetSet.deleteComponentProperty(propKey);
              deletedProps.push(propKey.split('#')[0]);
            } catch (e) {
              console.error("Delete failed for", propKey, e);
            }
          }
        }
      }
    } catch (phase5Err) {
      console.warn('[MasterSetup Phase 5 Purge]', phase5Err);
    }

    // Enforce Height = Hug contents on all processed ComponentSets & variants after Auto-Props/Slots
    // and stamp pluginData metadata so subsequent Master Setup runs recognize processed hosts
    for (const nodeToHug of [...masterNodesToTransfer, ...createdItemSets, ...validRoots]) {
      if (nodeToHug && !(nodeToHug as any).removed) {
        if (nodeToHug.type === 'COMPONENT_SET') {
          enforceHugHeightOnComponentSet(nodeToHug as ComponentSetNode);
        }
        if (nodeToHug.type === 'COMPONENT_SET' || nodeToHug.type === 'COMPONENT') {
          try {
            nodeToHug.setPluginData('masterSetupVersion', '2');
            nodeToHug.setPluginData('masterSetupAt', String(Date.now()));
          } catch (_) {}
        }
      }
    }

    const finalRootsForContainer =
      masterNodesToTransfer.length > 0 ? masterNodesToTransfer : validRoots;
    await ensureContainersForNodes(finalRootsForContainer);

    const aiDescriptionTargets = collectDescriptionTargets(finalRootsForContainer);

    figma.notify(`Master Setup complete! Purged excluded: ${deletedProps.join(', ') || '0'}`);

    await sendSelectionToUI();
    await sendSmartSwapSelectionToUI();
    figma.ui.postMessage({
      type: 'master-setup-complete',
      success: true,
      binderStats,
      renamedCount,
      propsSummaryParts,
      aiDescriptionTargets
    });
  } catch (err: any) {
    console.error('[MasterSetup] Error:', err);
    const stack = (err && err.stack) ? String(err.stack) : '';
    const topStack = stack.split('\n').filter(Boolean).slice(0, 3).join(' > ');
    figma.notify(`Master Setup error: ${err?.message || String(err)}${topStack ? ` [${topStack}]` : ''}`, { error: true, timeout: 25000 });
    figma.ui.postMessage({
      type: 'master-setup-complete',
      success: false,
      error: `${err?.message || String(err)}${topStack ? ` [${topStack}]` : ''}`
    });
  }
}

const handleUiMessage = async (msg: any) => {
  if (msg.type === 'subview-state-change') {
    setRetextifierDrawerOpen(!!msg.retextifierOpen);
    isSmartSwapDrawerOpen = !!msg.smartSwapOpen;
    isPerspectiveMockupDrawerOpen = !!msg.perspectiveMockupOpen;
    isPrintStudioDrawerOpen = !!msg.printStudioOpen;
    isQrStudioDrawerOpen = !!msg.qrStudioOpen;
    isVectorizerDrawerOpen = !!msg.vectorizerOpen;
    isShaderSeedsDrawerOpen = !!msg.shaderSeedsOpen;
    return;
  } else if (msg.type === 'pick-color-from-selection') {
    const sel = figma.currentPage.selection;
    if (!sel || sel.length === 0) {
      figma.notify('Select a layer with a fill color on the canvas, then click Eyedropper.');
      return;
    }
    const extractSolidColor = (node: SceneNode): { hex: string; opacity: number } | null => {
      const toHex = (r: number, g: number, b: number) =>
        '#' +
        [r, g, b]
          .map((v) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase();
      if ('fills' in node && Array.isArray(node.fills)) {
        const solid = node.fills.find((p): p is SolidPaint => p.type === 'SOLID' && p.visible !== false);
        if (solid) return { hex: toHex(solid.color.r, solid.color.g, solid.color.b), opacity: solid.opacity ?? 1 };
      }
      if ('strokes' in node && Array.isArray(node.strokes)) {
        const solid = node.strokes.find((p): p is SolidPaint => p.type === 'SOLID' && p.visible !== false);
        if (solid) return { hex: toHex(solid.color.r, solid.color.g, solid.color.b), opacity: solid.opacity ?? 1 };
      }
      if ('children' in node) {
        for (const child of node.children) {
          const found = extractSolidColor(child);
          if (found) return found;
        }
      }
      return null;
    };
    const picked = extractSolidColor(sel[0]);
    if (picked) {
      figma.ui.postMessage({ type: 'picked-color-from-selection', hex: picked.hex, opacity: picked.opacity });
    } else {
      figma.notify('Selected layer has no visible solid fill or stroke.');
    }
    return;
  } else if (msg.type === 'switch-plugin-mode') {
    const targetMode = normalizePluginTabMode(msg.mode);
    await launchPluginMode(targetMode);
    return;
  } else if (msg.type === 'collect-ai-description-targets') {
    const targets = collectDescriptionTargets(figma.currentPage.selection);
    figma.ui.postMessage({
      type: 'ai-description-targets-ready',
      targets
    });
    return;
  } else if (msg.type === 'resize') {
    figma.ui.resize(640, 1024);
    return;
  } else if (msg.type === 'export-variables') {
    await exportVariablesToJson({ autoSync: false, silent: false });
    return;
  } else if (msg.type === 'update-modes') {
    try {
      const cols = await figma.variables.getLocalVariableCollectionsAsync();
      const allVars = await figma.variables.getLocalVariablesAsync();
      const count = updateExistingCollectionModes(cols);
      ensureLayoutStringVariable(cols, allVars);
      figma.notify(`Updated ${count} collection mode(s) to PascalCase / ALLCAPS. ✨`);
    } catch (err: any) {
      figma.notify('Error updating modes: ' + err.message, { error: true });
    }
    return;
  } else if (msg.type === 'create-palette') {
    await handleCreatePalette(msg);
    return;
  } else if (msg.type === 'generate-app-shell') {
    await handleGenerateAppShell(msg);
    return;
  }

  if (msg.type === 'set-tokens') {
    if (msg.tokens) {
      dsRegistry.updateTokens(msg.tokens);
    }
  } else if (msg.type === 'scan') {
    const componentsOnly = Boolean(msg.componentsOnly);
    await scanDocument(msg.scope || 'page', componentsOnly);
  } else if (msg.type === 'audit-tokens') {
    const componentsOnly = Boolean(msg.componentsOnly);
    await runAuditTokens(msg.scope || 'selection', componentsOnly);
  } else if (msg.type === 'audit-auto-fix') {
    const scope: 'selection' | 'page' = msg.scope === 'page' ? 'page' : 'selection';
    const componentsOnly = Boolean(msg.componentsOnly);
    const nodeIds: string[] = Array.isArray(msg.nodeIds) ? msg.nodeIds : [];
    await runAuditAutoFix(nodeIds, {
      mode: msg.mode === 'exact' ? 'exact' : 'snap',
      filter: msg.filter || 'all',
      detachUnmatchedForeign: true,
      notify: true,
    });
    await runAuditTokens(scope, componentsOnly);
    return;
  } else if (msg.type === 'audit-rebind-missing') {
    const scope: 'selection' | 'page' = msg.scope === 'page' ? 'page' : 'selection';
    const componentsOnly = Boolean(msg.componentsOnly);
    const nodeIds: string[] = Array.isArray(msg.nodeIds) ? msg.nodeIds : [];
    await runAuditAutoFix(nodeIds, {
      mode: 'exact',
      filter: 'missing',
      detachUnmatchedForeign: false,
      notify: true,
    });
    await runAuditTokens(scope, componentsOnly);
    return;
  } else if (msg.type === 'audit-detach-missing') {
    const scope: 'selection' | 'page' = msg.scope === 'page' ? 'page' : 'selection';
    const componentsOnly = Boolean(msg.componentsOnly);
    const isDirectSelectionOnly = msg.includeNested === false;
    const detachScope: 'selection' | 'page' = isDirectSelectionOnly ? 'selection' : scope;
    const includeNested = isDirectSelectionOnly ? false : true;
    await detachAllMissingVariables(detachScope, includeNested);
    await runAuditTokens(scope, componentsOnly);
    return;
  } else if (msg.type === 'run-master-setup') {
    await runMasterSetup(msg);
    return;
  } else if (msg.type === 'run-auto-bind-variables') {
    await runSmartTokenAutoBinder(figma.currentPage.selection, {
      mode: msg.mode === 'snap' ? 'snap' : 'exact',
      ignoreFontFamily: Boolean(msg.ignoreFontFamily),
      notify: true
    });
    return;
  } else if (msg.type === 'sync-library-text-styles') {
    try {
      const count = await syncLibraryTextStylesToCache();
      await sendLibraryStylesCacheCount();
      if (count > 0) {
        figma.notify(`Cached ${count} text styles from library! 📥✨`);
      } else {
        figma.notify('No local text styles found in the current file. Open your DS library file and try again.', { error: true });
      }
    } catch (e: any) {
      figma.notify(`Style sync error: ${e.message}`, { error: true });
    }
    return;
  } else if (msg.type === 'get-library-styles-cache-count') {
    await sendLibraryStylesCacheCount();
    return;
  } else if (msg.type === 'toggle-audit-ignore') {
    const nodeIds: string[] = Array.isArray(msg.nodeIds) ? msg.nodeIds : (msg.nodeId ? [msg.nodeId] : []);
    const category: string = msg.category || '';
    const property: string = msg.property || '';
    const ignored: boolean = !!msg.ignored;

    for (const id of nodeIds) {
      try {
        const node = await figma.getNodeByIdAsync(id);
        if (node && 'getPluginData' in node) {
          setNodeAuditIgnored(node as SceneNode, category, property, ignored);
        }
      } catch (err) {
        console.warn('Failed to update ignored audit status for node', id, err);
      }
    }
    const count = nodeIds.length;
    const msgText = ignored
      ? `Ignored issue (${category}) for ${count} layer${count === 1 ? '' : 's'} (saved in file) 👁️`
      : `Restored issue (${category}) for ${count} layer${count === 1 ? '' : 's'} ↩️`;
    figma.notify(msgText);
    await runAuditTokens(msg.scope || 'selection');
  } else if (msg.type === 'trust-audit-library') {
    if (msg.key) {
      addTrustedAuditLibrary({
        key: String(msg.key),
        label: String(msg.label || msg.key),
        source: msg.source === 'remote' ? 'remote' : 'local-other',
      });
      figma.notify(`Marked library "${msg.label || msg.key}" as trusted (excluded from audit) ✓`);
    }
    await runAuditTokens(msg.scope || 'selection');
  } else if (msg.type === 'untrust-audit-library') {
    if (msg.key) {
      removeTrustedAuditLibrary(String(msg.key));
      figma.notify(`Removed library from trusted list — its variables will be audited again ↩️`);
    }
    await runAuditTokens(msg.scope || 'selection');
  } else if (msg.type === 'restore-all-audit-ignored') {
    const nodeIds: string[] = Array.isArray(msg.nodeIds) ? msg.nodeIds : [];
    for (const id of nodeIds) {
      try {
        const node = await figma.getNodeByIdAsync(id);
        if (node && 'setPluginData' in node) {
          (node as any).setPluginData('ignored_audit_issues', JSON.stringify([]));
        }
      } catch (e) {}
    }
    figma.notify(`Restored all ignored rules (${nodeIds.length} layers) ↩️`);
    await runAuditTokens(msg.scope || 'selection');
  } else if (msg.type === 'arrange-grid') {
    await organizeElementsOnCanvas();
  } else if (msg.type === 'generate-component') {
    await handleGenerateComponent(msg.schema, msg.force);
  } else if (msg.type === 'generate-preset') {
    await handleGeneratePreset(msg.presetName, msg.force);
  } else if (msg.type === 'generate-component-container') {
    await generateComponentContainer(msg.name);
  } else if (msg.type === 'open-sync-components-modal') {
    try {
      const selection = figma.currentPage.selection;
      const roots = findExportableComponentsAndSets(selection);
      const validRoots = roots.filter((n) => !n.removed && isNodeOnCurrentPage(n));
      if (!validRoots || validRoots.length === 0) {
        figma.notify('No components or Component Sets found in selection or on this page.', { error: true });
        return;
      }

      // Safe selection on canvas
      try {
        figma.currentPage.selection = validRoots;
        if (validRoots.length > 0) {
          figma.viewport.scrollAndZoomIntoView(validRoots);
        }
      } catch (selErr) {
        console.warn('[Sync] Could not set canvas selection:', selErr);
      }

      const items = validRoots.map((node) => {
        const isSet = node.type === 'COMPONENT_SET';
        let vCount = 1;
        try {
          if (isSet) {
            vCount = (node as ComponentSetNode).children.filter((c) => c.type === 'COMPONENT').length;
          }
        } catch (e) {}
        const parentName = node.parent && node.parent.type !== 'PAGE' ? node.parent.name : '';
        const isPrivate = node.name.startsWith('_') || node.name.startsWith('.');
        let description = '';
        try {
          description = (node as any).description || '';
        } catch (e) {}
        return {
          id: node.id,
          name: node.name,
          type: node.type,
          variantsCount: vCount,
          parentPath: parentName,
          isPrivate,
          description,
        };
      });

      figma.ui.postMessage({
        type: 'sync-components-list',
        items,
      });
    } catch (err: any) {
      console.error('[Sync] Error in open-sync-components-modal:', err);
      figma.notify(`Error opening list: ${err && err.message ? err.message : String(err)}`, { error: true });
    }
  } else if (msg.type === 'sync-selection-from-ui') {
    try {
      const ids: string[] = msg.nodeIds || [];
      const nodesToSelect: SceneNode[] = [];
      for (const id of ids) {
        const node = await figma.getNodeByIdAsync(id);
        if (node && 'visible' in node && !node.removed && isNodeOnCurrentPage(node)) {
          nodesToSelect.push(node as SceneNode);
        }
      }
      figma.currentPage.selection = nodesToSelect;
    } catch (err: any) {
      console.warn('[Sync] Error syncing selection from UI:', err);
    }
  } else if (msg.type === 'focus-sync-node') {
    try {
      if (msg.nodeId) {
        const node = await figma.getNodeByIdAsync(msg.nodeId);
        if (node && 'visible' in node && !node.removed && isNodeOnCurrentPage(node)) {
          figma.viewport.scrollAndZoomIntoView([node as SceneNode]);
        }
      }
    } catch (err: any) {
      console.warn('[Sync] Error focusing node:', err);
    }
  } else if (msg.type === 'export-nodes-by-ids') {
    try {
      const ids: string[] = msg.nodeIds || [];
      const roots: SceneNode[] = [];
      for (const id of ids) {
        const node = await figma.getNodeByIdAsync(id);
        if (node && 'visible' in node && !node.removed && isNodeOnCurrentPage(node)) {
          roots.push(node as SceneNode);
        }
      }
      if (roots.length === 0) {
        figma.notify('No component selected for export.', { error: true });
        return;
      }
      try {
        figma.currentPage.selection = roots;
      } catch (e) {}
      await exportNodesToCode(roots);
    } catch (err: any) {
      console.error('[Export] Error:', err);
      figma.notify(`Export failed: ${err && err.message ? err.message : String(err)}`, { error: true });
    }
  } else if (msg.type === 'export-selected-to-code') {
    try {
      const selection = figma.currentPage.selection;
      const roots = findExportableComponentsAndSets(selection);
      const validRoots = roots.filter((n) => !n.removed && isNodeOnCurrentPage(n));
      if (!validRoots || validRoots.length === 0) {
        figma.notify('Please select a component or frame to export code.', { error: true });
        return;
      }
      await exportNodesToCode(validRoots);
    } catch (err: any) {
      console.error('[Export] Error:', err);
      figma.notify(`Export failed: ${err && err.message ? err.message : String(err)}`, { error: true });
    }
  } else if (msg.type === 'resize-window') {
    figma.ui.resize(640, 1024);
  } else if (msg.type === 'set-organize-layout-mode') {
    const mode: OrganizeLayoutMode = msg.mode === 'rows' ? 'rows' : 'columns';
    await setOrganizeLayoutMode(mode);
  } else if (msg.type === 'set-component-set-layout-mode') {
    const mode: ComponentSetLayoutMode = msg.mode === 'HORIZONTAL' ? 'HORIZONTAL' : 'VERTICAL';
    await setComponentSetLayoutMode(mode);
  } else if (msg.type === 'move-to-components-page') {
    const layoutMode: OrganizeLayoutMode | undefined =
      msg.layoutMode === 'rows' || msg.layoutMode === 'columns' ? msg.layoutMode : undefined;
    await moveSelectedToComponentsPage(layoutMode);
    sendSmartSwapSelectionToUI();
  } else if (msg.type === 'organize-and-library') {
    const layoutMode: OrganizeLayoutMode | undefined =
      msg.layoutMode === 'rows' || msg.layoutMode === 'columns' ? msg.layoutMode : undefined;
    if (layoutMode) {
      await setOrganizeLayoutMode(layoutMode);
    }
    const selection = figma.currentPage.selection;
    const isOnLibrary =
      isLibraryComponentsPage(figma.currentPage) || isLibraryScreensPage(figma.currentPage);
    if (selection.length === 0) {
      await organizeElementsOnCanvas(true, figma.currentPage, layoutMode);
    } else if (!isOnLibrary) {
      await moveSelectedToComponentsPage(layoutMode);
    } else {
      await organizeElementsOnCanvas(false, figma.currentPage, layoutMode);
    }
    sendSmartSwapSelectionToUI();
  } else if (msg.type === 'scan-pages-background') {
    const scan = await scanAllPagesSummary();
    figma.ui.postMessage({
      type: 'page-background-scan',
      pages: scan.pages,
      currentPageHex: scan.currentPageHex,
      fileName: scan.fileName,
      suggestedFileNameTitleCase: scan.suggestedFileNameTitleCase,
      needsFileTitleCase: scan.needsFileTitleCase,
    });
  } else if (msg.type === 'apply-pages-background') {
    const applyBackground = msg.applyBackground !== false;
    const applyTitleCase = msg.applyTitleCase !== false;
    const result = await applyMultiPageBackgroundAndTitleCase({
      hex: msg.hex,
      applyBackground,
      applyTitleCase,
    });
    if (result) {
      const parts: string[] = [];
      if (applyBackground && result.appliedHex) {
        parts.push(`background ${result.appliedHex} on ${result.updatedBackgroundCount} page${result.updatedBackgroundCount === 1 ? '' : 's'}`);
      }
      if (applyTitleCase) {
        parts.push(
          result.renamedPagesCount > 0
            ? `${result.renamedPagesCount} page${result.renamedPagesCount === 1 ? '' : 's'} renamed to Title Case`
            : 'all page names already Title Case'
        );
      }
      figma.notify(`Updated ${parts.join(' · ')}! 🎨`);
      figma.ui.postMessage({
        type: 'page-background-applied',
        pages: result.pages,
        currentPageHex: result.currentPageHex,
        fileName: result.fileName,
        suggestedFileNameTitleCase: result.suggestedFileNameTitleCase,
        needsFileTitleCase: result.needsFileTitleCase,
        updatedBackgroundCount: result.updatedBackgroundCount,
        renamedPagesCount: result.renamedPagesCount,
        appliedHex: result.appliedHex,
      });
    }
  } else if (msg.type === 'get-selection') {
    sendSelectionToUI();
    sendSmartSwapSelectionToUI();
  } else if (msg.type === 'select-nodes') {
    const ids: string[] = msg.nodeIds || [];
    const componentsOnly = Boolean(msg.componentsOnly);
    const nodesToSelect: SceneNode[] = [];
    let skippedCount = 0;

    const isInsideMainComponentOnly = (target: SceneNode): boolean => {
      let curr: BaseNode | null = target;
      let foundComponent = false;
      while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
        if (curr.type === 'INSTANCE') return false;
        if (curr.type === 'COMPONENT' || curr.type === 'COMPONENT_SET') {
          foundComponent = true;
        }
        curr = curr.parent;
      }
      return foundComponent;
    };

    for (const id of ids) {
      const node = await figma.getNodeByIdAsync(id);
      if (node && 'visible' in node) {
        const sceneNode = node as SceneNode;
        if (componentsOnly && !isInsideMainComponentOnly(sceneNode)) {
          skippedCount++;
          continue;
        }
        nodesToSelect.push(sceneNode);
      }
    }

    if (nodesToSelect.length > 0) {
      const firstNode = nodesToSelect[0];
      let parent: BaseNode | null = firstNode;
      while (parent && parent.type !== 'PAGE') {
        parent = parent.parent;
      }
      if (parent && parent.type === 'PAGE' && figma.currentPage !== parent) {
        figma.currentPage = parent as PageNode;
      }

      figma.currentPage.selection = nodesToSelect;
      figma.viewport.scrollAndZoomIntoView(nodesToSelect);
      const skippedSuffix =
        componentsOnly && skippedCount > 0
          ? ` (${skippedCount} in instances/frames skipped)`
          : '';
      figma.notify(
        `Selected ${nodesToSelect.length} layer${nodesToSelect.length > 1 ? 's' : ''}${skippedSuffix}`
      );
    } else if (componentsOnly && skippedCount > 0) {
      figma.notify(
        `No layers inside Components/ComponentSets (${skippedCount} in instances/frames skipped)`,
        { error: true }
      );
    } else {
      figma.notify('Selected layers no longer exist on canvas', { error: true });
    }
  } else if (msg.type === 'run-smart-setup') {
    const selection = figma.currentPage.selection;
    const isSet = hasComponentSetInSelection(selection);
    if (isSet && msg.setMode === 'set-only') {
      await runSetupComponentSetHorizontalLogic();
    } else {
      await runComponentSetLogic();
    }
  } else if (msg.type === 'run-component-set') {
    await runComponentSetLogic();
  } else if (msg.type === 'run-component-set-horizontal') {
    await runSetupComponentSetHorizontalLogic();
  } else if (msg.type === 'rename-pascal-case') {
    await runRenamePascalCaseLogic();
  } else if (msg.type === 'destroy-variables-and-styles') {
    try {
      const result = await runDestroyerOnSelection();
      if (result.processedNodes > 0) {
        const totalDetached = result.unboundVariables + result.detachedStyles + result.clearedModes;
        if (totalDetached > 0) {
          figma.notify(
            `Destroyer: detached ${result.unboundVariables} var(s), ${result.detachedStyles} style(s) across ${result.processedNodes} layer(s).`
          );
        } else {
          figma.notify(`Destroyer: scanned ${result.processedNodes} layer(s) — already raw.`);
        }
        sendSelectionToUI();
      }
      figma.ui.postMessage({
        type: 'destroyer-complete',
        success: result.processedNodes > 0,
        result,
      });
    } catch (e: any) {
      figma.notify(`Destroyer error: ${e?.message || e}`, { error: true });
      figma.ui.postMessage({
        type: 'destroyer-complete',
        success: false,
        error: e?.message || String(e),
      });
    }
  } else if (msg.type === 'set-images-fit-fill') {
    try {
      if (figma.currentPage.selection.length === 0) {
        figma.notify('Select at least one image or container first.', { error: true });
        figma.ui.postMessage({
          type: 'set-images-fit-fill-complete',
          success: false,
          error: 'No selection',
        });
        return;
      }
      const result = setSelectedImagesToFill();
      if (result.updatedFills > 0) {
        figma.notify(
          `Image Fit → Fill: updated ${result.updatedFills} image fill(s) across ${result.updatedNodes} layer(s).`
        );
      } else if (result.totalImageFills > 0) {
        figma.notify(
          `Image Fit → Fill: ${result.totalImageFills} image(s) already set to Fill.`
        );
      } else {
        figma.notify('Image Fit → Fill: no image fills found in selection.', { error: true });
      }
      figma.ui.postMessage({
        type: 'set-images-fit-fill-complete',
        success: true,
        result,
      });
    } catch (e: any) {
      figma.notify(`Image Fit → Fill error: ${e?.message || e}`, { error: true });
      figma.ui.postMessage({
        type: 'set-images-fit-fill-complete',
        success: false,
        error: e?.message || String(e),
      });
    }
  } else if (msg.type === 'save-description') {
    const descText = typeof msg.description === 'string' ? msg.description.trim() : '';

    if (!descText) {
      figma.notify('Description is empty.', { error: true });
      return;
    }

    let normalizedMarkdown = descText;
    if ('util' in figma && typeof (figma as any).util?.normalizeMarkdown === 'function') {
      try {
        normalizedMarkdown = (figma as any).util.normalizeMarkdown(descText);
      } catch (e) {
        console.warn('Markdown normalization error:', e);
      }
    }

    const targetsToUpdate = new Set<ComponentNode | ComponentSetNode>();

    const resolveTargetNodes = (node: BaseNode | null) => {
      if (!node) return;
      let curr: BaseNode | null = node;
      while (curr) {
        if (curr.type === 'COMPONENT_SET') {
          // Update ONLY the ComponentSetNode itself, NOT child variants
          targetsToUpdate.add(curr as ComponentSetNode);
          break;
        }
        if (curr.type === 'COMPONENT') {
          // Update ONLY the specific ComponentNode (variant)
          targetsToUpdate.add(curr as ComponentNode);
          break;
        }
        if (curr.type === 'INSTANCE') {
          const main = (curr as InstanceNode).mainComponent;
          if (main) {
            targetsToUpdate.add(main);
          }
          break;
        }
        curr = curr.parent;
      }
    };

    // 1. Resolve from nodeId asynchronously using getNodeByIdAsync
    if (msg.nodeId) {
      try {
        const node = await figma.getNodeByIdAsync(msg.nodeId);
        resolveTargetNodes(node);
      } catch (err) {
        console.warn('Error fetching node by id:', err);
      }
    }

    // 2. Resolve from all nodes in active selection if targetsToUpdate is empty
    if (targetsToUpdate.size === 0) {
      for (const selNode of figma.currentPage.selection) {
        resolveTargetNodes(selNode);
      }
    }

    let updatedCount = 0;
    for (const target of targetsToUpdate) {
      try {
        if ('description' in target) {
          target.description = descText;
        }
        if ('descriptionMarkdown' in target) {
          (target as any).descriptionMarkdown = normalizedMarkdown;
        }
        if (msg.documentationLink && ('documentationLinks' in target)) {
          try {
            target.documentationLinks = [{ uri: msg.documentationLink }];
          } catch (linkErr) {
            console.warn('Could not set documentationLink on:', target.name, linkErr);
          }
        }
        if (target.type === 'COMPONENT_SET' || target.type === 'COMPONENT') {
          await syncContainerHeaderFromSet(target as ComponentSetNode | ComponentNode);
        }
        updatedCount++;
      } catch (err) {
        console.warn('Could not set description on:', target.name, err);
      }
    }

    if (updatedCount > 0) {
      const firstName = Array.from(targetsToUpdate)[0].name;
      figma.notify(`Applied description to "${firstName}" ✨`);
      sendSelectionToUI();
      figma.ui.postMessage({
        type: 'description-saved',
        name: firstName,
        description: descText,
        success: true
      });
    } else {
      figma.notify('Please select a Component or Component Set on canvas.', {
        error: true,
      });
      figma.ui.postMessage({
        type: 'description-saved',
        success: false,
        message: 'No Component or Component Set found in selection.'
      });
    }
  } else if (msg.type === 'save-batch-descriptions') {
    const { items, documentationLink } = msg as { items: Array<{ nodeId: string; description: string; documentationLink?: string }>; documentationLink?: string };
    let savedCount = 0;

    if (Array.isArray(items)) {
      for (const item of items) {
        try {
          const node = await figma.getNodeByIdAsync(item.nodeId);
          if (node && ('description' in node)) {
            const comp = node as ComponentNode | ComponentSetNode;
            comp.description = item.description;
            if ('descriptionMarkdown' in comp) {
              let norm = item.description;
              if ('util' in figma && typeof (figma as any).util?.normalizeMarkdown === 'function') {
                try {
                  norm = (figma as any).util.normalizeMarkdown(item.description);
                } catch (e) {
                  // ignore
                }
              }
              (comp as any).descriptionMarkdown = norm;
            }
            const docUri = item.documentationLink || documentationLink;
            if (docUri && ('documentationLinks' in comp)) {
              try {
                comp.documentationLinks = [{ uri: docUri }];
              } catch (e) {
                console.warn('Could not set documentationLinks on batch comp:', e);
              }
            }
            await syncContainerHeaderFromSet(comp);
            savedCount++;
          }
        } catch (err) {
          console.warn('Batch item error:', err);
        }
      }
    }

    figma.notify(`Applied descriptions to ${savedCount} variants! ✨`);
    sendSelectionToUI();
  } else if (msg.type === 'set-documentation-link') {
    const docUrl = typeof msg.url === 'string' ? msg.url.trim() : '';
    if (!docUrl) {
      figma.notify('Documentation link is empty.', { error: true });
      return;
    }

    const targetsToUpdate = new Set<ComponentNode | ComponentSetNode>();

    const resolveTargetNodes = (node: BaseNode | null) => {
      if (!node) return;
      let curr: BaseNode | null = node;
      while (curr) {
        if (curr.type === 'COMPONENT_SET') {
          targetsToUpdate.add(curr as ComponentSetNode);
          break;
        }
        if (curr.type === 'COMPONENT') {
          targetsToUpdate.add(curr as ComponentNode);
          break;
        }
        if (curr.type === 'INSTANCE') {
          const main = (curr as InstanceNode).mainComponent;
          if (main) targetsToUpdate.add(main);
          break;
        }
        curr = curr.parent;
      }
    };

    if (msg.nodeId) {
      try {
        const node = await figma.getNodeByIdAsync(msg.nodeId);
        resolveTargetNodes(node);
      } catch (err) {
        console.warn('Error fetching node by id:', err);
      }
    }

    if (targetsToUpdate.size === 0) {
      for (const selNode of figma.currentPage.selection) {
        resolveTargetNodes(selNode);
      }
    }

    let updatedCount = 0;
    for (const target of targetsToUpdate) {
      try {
        if ('documentationLinks' in target) {
          target.documentationLinks = [{ uri: docUrl }];
          if (msg.includeVariants && target.type === 'COMPONENT_SET') {
            for (const child of (target as ComponentSetNode).children) {
              if (child.type === 'COMPONENT') {
                child.documentationLinks = [{ uri: docUrl }];
              }
            }
          }
          updatedCount++;
        }
      } catch (err) {
        console.warn('Could not set documentation link:', err);
      }
    }

    if (updatedCount > 0) {
      const firstName = Array.from(targetsToUpdate)[0].name;
      figma.notify(`Attached documentation link to "${firstName}" 🔗`);
      sendSelectionToUI();
    } else {
      figma.notify('Please select a Component or Component Set on canvas.', { error: true });
    }
  } else if (msg.type === 'save-api-config') {
    if (typeof msg.provider === 'string') {
      await figma.clientStorage.setAsync('ai_provider', msg.provider);
    }
    if (typeof msg.groqApiKey === 'string') {
      await figma.clientStorage.setAsync('groq_api_key', msg.groqApiKey);
    }
    if (typeof msg.groqModel === 'string') {
      await figma.clientStorage.setAsync('groq_model', msg.groqModel);
    }
    if (typeof msg.apiKey === 'string') {
      await figma.clientStorage.setAsync('gemini_api_key', msg.apiKey);
    }
    if (typeof msg.selectedModel === 'string') {
      await figma.clientStorage.setAsync('gemini_selected_model', msg.selectedModel);
    }
    if (typeof msg.promptTone === 'string') {
      await figma.clientStorage.setAsync('gemini_prompt_tone', msg.promptTone);
    }
    figma.notify('AI settings saved! ⚡');
  } else if (msg.type === 'clear-api-config') {
    if (msg.provider === 'groq') {
      await figma.clientStorage.deleteAsync('groq_api_key');
      await figma.clientStorage.deleteAsync('groq_model');
      figma.notify('Groq disconnected.');
    } else {
      await figma.clientStorage.deleteAsync('gemini_api_key');
      await figma.clientStorage.deleteAsync('gemini_selected_model');
      figma.notify('Google Gemini disconnected.');
    }
  } else if (msg.type === 'get-retextifier-layers') {
    const textLayers = await scanDeepTextLayers();
    figma.ui.postMessage({
      type: 'retextifier-layers',
      layers: textLayers,
    });
  } else if (msg.type === 'apply-retextifier') {
    const updates: Array<{ id: string; text: string }> = Array.isArray(msg.updates) ? msg.updates : [];
    let updatedCount = 0;
    let errorCount = 0;

    for (const item of updates) {
      if (!item.id || typeof item.text !== 'string' || item.text.trim() === '') {
        continue;
      }

      try {
        const node = await figma.getNodeByIdAsync(item.id);
        if (node && node.type === 'TEXT') {
          const textNode = node as TextNode;
          await loadFontsForTextNode(textNode);
          try {
            textNode.characters = item.text;
          } catch (charErr) {
            try {
              const fallbackFont = { family: 'Inter', style: 'Regular' };
              await figma.loadFontAsync(fallbackFont);
              textNode.fontName = fallbackFont;
              textNode.characters = item.text;
            } catch (fallbackErr) {
              throw charErr;
            }
          }
          updatedCount++;
        }
      } catch (err) {
        console.warn(`[Retextifier] Could not update text for layer ${item.id}:`, err);
        errorCount++;
      }
    }

    if (updatedCount > 0) {
      figma.notify(`Updated ${updatedCount} text ${updatedCount === 1 ? 'layer' : 'layers'}! ✨`);
      sendSelectionToUI();
      figma.ui.postMessage({
        type: 'retextifier-applied',
        updatedCount,
        layers: await scanDeepTextLayers(),
      });
    } else if (errorCount > 0) {
      figma.notify('Failed to update layers (missing font or layer error).', { error: true });
    } else {
      figma.notify('No changes — no fields were filled.');
    }
  } else if (msg.type === 'scan-layers-for-ai-renaming') {
    try {
      let didAutoSmartSetup = false;
      if (needsSmartSetup(figma.currentPage.selection)) {
        await runComponentSetLogic();
        didAutoSmartSetup = true;
      }

      const { items, totalVariantsCount, targetRoots } = await scanLayersForAiRenaming();
      if (!items || items.length === 0) {
        const validRoots = (targetRoots || []).filter(
          r => r.type === 'COMPONENT_SET' || r.type === 'COMPONENT' || r.type === 'FRAME'
        ) as (ComponentSetNode | ComponentNode | FrameNode)[];

        if (validRoots.length > 0 && msg.autoProps !== false) {
          if (msg.reviewAutoProps === true) {
            const previewData = collectAutoPropsPreviewData(validRoots);
            figma.ui.postMessage({
              type: 'auto-props-preview-needed',
              previewData,
              renamedCount: 0
            });
            figma.notify('Layers are already valid. Configure properties... ✨');
            sendSelectionToUI();
            return;
          }

          // Full auto mode: directly run autoCreateTextPropsAndExtractItemsSync!
          const allTextNodes: TextNode[] = [];
          const allDirectInstances: InstanceNode[] = [];
          for (const r of validRoots) {
            allTextNodes.push(...collectDirectTextNodes(r));
            allDirectInstances.push(...collectDirectInstances(r));
          }

          const [, , , loadedVars] = await Promise.all([
            Promise.all(allTextNodes.map(t => loadFontsForTextNode(t))),
            Promise.all(allDirectInstances.map(async (inst) => {
              if (inst.getMainComponentAsync) {
                try { await inst.getMainComponentAsync(); } catch (e) {}
              }
            })),
            (async () => {
              try { await figma.loadFontAsync({ family: 'Inter', style: 'Regular' }); } catch (e) {}
            })(),
            preloadBoundVariablesForRoots(validRoots)
          ]);

          let autoPropsOptions: any = undefined;
          if (typeof msg.autoProps === 'object' && msg.autoProps !== null) {
            autoPropsOptions = msg.autoProps;
          }

          const autoRes = await autoCreateTextPropsAndExtractItemsSync(validRoots, loadedVars, autoPropsOptions);
          const parts: string[] = [];
          if (didAutoSmartSetup) parts.push('Smart Setup');
          if (autoRes.slotsCreatedCount > 0) parts.push(`${autoRes.slotsCreatedCount} Slot ${autoRes.slotsCreatedCount === 1 ? 'container' : 'containers'}`);
          if (autoRes.instanceSwapPropsCount > 0) parts.push(`${autoRes.instanceSwapPropsCount} INSTANCE_SWAP`);
          if (autoRes.booleanPropsCount > 0) parts.push(`${autoRes.booleanPropsCount} BOOLEAN`);
          if (autoRes.textPropsCount > 0) parts.push(`${autoRes.textPropsCount} TEXT`);
          if (autoRes.extractedItemsCount > 0) parts.push(`${autoRes.extractedItemsCount} .../Item`);
          if (autoRes.nestedInstancesCount > 0) parts.push(`${autoRes.nestedInstancesCount} Nested`);

          const summary = parts.length > 0 ? ` [${parts.join(', ')}]` : '';
          figma.notify(parts.length > 0 ? `Preserved existing structure and filled in missing elements${summary}! ✨` : 'Component already has complete configuration and layer names! ✨');
          sendSelectionToUI();
          figma.ui.postMessage({
            type: 'ai-layer-names-applied',
            count: 0,
            addedCount: parts.length
          });
          return;
        }

        if (validRoots.length > 0) {
          for (const r of validRoots) {
            let host: ComponentSetNode | ComponentNode | null = null;
            if (r.type === 'COMPONENT_SET' || r.type === 'COMPONENT') {
              host = r;
            } else if (r.parent && (r.parent.type === 'COMPONENT_SET' || r.parent.type === 'COMPONENT')) {
              host = r.parent as ComponentSetNode | ComponentNode;
            }
            if (host) {
              try {
                if (host.type === 'COMPONENT_SET') {
                  reorderComponentSetVariants(host);
                }
                const variants = host.type === 'COMPONENT_SET'
                  ? host.children.filter((c): c is ComponentNode => c.type === 'COMPONENT')
                  : [host];
                cleanRebuildComponentProperties(host, variants, {
                  enableText: true,
                  enableInstanceSwap: true,
                  enableBoolean: true,
                  enableSlotExtract: true
                });
              } catch (_) {}
            }
          }
          figma.notify('All layers and properties are organized according to standard. ✨');
          sendSelectionToUI();
          figma.ui.postMessage({
            type: 'ai-layer-names-applied',
            count: 0,
            addedCount: 0
          });
          return;
        } else {
          figma.notify('No frames, groups, or text layers found to rename in selection.', { error: true });
        }
        figma.ui.postMessage({
          type: 'ai-layers-structure-extracted',
          success: false,
          message: 'No eligible layers.'
        });
        return;
      }

      figma.ui.postMessage({
        type: 'ai-layers-structure-extracted',
        success: true,
        payload: items,
        totalVariantsCount
      });
    } catch (err: any) {
      console.error('[SmartRenamer] Scan error:', err);
      figma.notify(`Error scanning layers: ${err && err.message ? err.message : String(err)}`, { error: true });
      figma.ui.postMessage({
        type: 'ai-layers-structure-extracted',
        success: false,
        message: err ? err.message : String(err)
      });
    }
  } else if (msg.type === 'apply-ai-layer-names') {
    try {
      const nameMap: Record<string, string> = msg.nameMap || {};

      // 1. PRE-FETCH PHASE (READ-ONLY ASYNC): Preload nodes and resolve top-down cascading names BEFORE mutating document
      const resolvedCandidates: Array<{ node: SceneNode; newName: string; detectedRoot: string; depth: number }> = [];
      const seenNodeIds = new Set<string>();

      for (const [nodeId, rawName] of Object.entries(nameMap)) {
        if (!rawName || typeof rawName !== 'string') continue;
        const newName = sanitizePascalCase(rawName);
        if (!newName) continue;

        const targetIds = lastAiRenamerPeerMap.get(nodeId) || [nodeId];
        for (const tId of targetIds) {
          if (seenNodeIds.has(tId)) continue;
          seenNodeIds.add(tId);

          try {
            if (lastAiRenamerRootIds.includes(tId)) continue;
            const node = (figma.getNodeById(tId) as SceneNode | null) || (await figma.getNodeByIdAsync(tId) as SceneNode | null);
            if (node && (node.type === 'FRAME' || node.type === 'GROUP' || node.type === 'TEXT')) {
              if (isSystemOrIgnoredNode(node) || isSystemOrIgnoredPropName(node.name)) continue;
              let detectedRoot = '';
              let depth = 0;
              let curr: BaseNode | null = node.parent;
              while (curr && curr.type !== 'PAGE' && curr.type !== 'DOCUMENT') {
                if (curr.type === 'COMPONENT_SET') {
                  detectedRoot = curr.name || '';
                  break;
                }
                if (curr.type === 'COMPONENT') {
                  detectedRoot = curr.parent && curr.parent.type === 'COMPONENT_SET'
                    ? (curr.parent.name || '')
                    : (curr.name || '');
                  break;
                }
                depth++;
                curr = curr.parent;
              }
              resolvedCandidates.push({ node, newName, detectedRoot, depth });
            }
          } catch (nodeErr) {
            console.warn(`[SmartRenamer] Could not resolve node ${tId}:`, nodeErr);
          }
        }
      }

      // Sort top-down (parents before children) so planned ancestor names cascade cleanly
      resolvedCandidates.sort((a, b) => a.depth - b.depth);

      const plannedNames = new Map<string, string>();
      const nodesToRename: Array<{ node: SceneNode; finalizedName: string }> = [];
      for (const cand of resolvedCandidates) {
        const finalizedName = sanitizeLayerNameByContext(cand.newName, cand.node, cand.detectedRoot, plannedNames);
        plannedNames.set(cand.node.id, finalizedName);
        if (cand.node.name !== finalizedName) {
          nodesToRename.push({ node: cand.node, finalizedName });
        }
      }

      // Pre-resolve roots and preload all fonts, icons & bound variables so subsequent mutations run 100% synchronously
      let roots: (ComponentSetNode | ComponentNode | FrameNode)[] = [];
      let preloadedVars = new Map<string, Variable>();
      const rawRoots: (ComponentSetNode | ComponentNode | FrameNode)[] = [];
      for (const id of lastAiRenamerRootIds) {
        try {
          const node = (figma.getNodeById(id) as any) || (await figma.getNodeByIdAsync(id) as any);
          if (node && (node.type === 'COMPONENT_SET' || node.type === 'COMPONENT' || node.type === 'FRAME')) {
            if (!rawRoots.includes(node)) rawRoots.push(node);
          }
        } catch (e) {}
      }
      if (rawRoots.length === 0) {
        for (const node of figma.currentPage.selection) {
          if (node.type === 'COMPONENT_SET' || node.type === 'COMPONENT' || node.type === 'FRAME') {
            if (!rawRoots.includes(node as any)) rawRoots.push(node as any);
          }
        }
      }

      // Normalize roots: promote variants/frames inside a COMPONENT_SET or COMPONENT to their host root
      for (const r of rawRoots) {
        let resolved: ComponentSetNode | ComponentNode | FrameNode = r;
        if (r.parent && r.parent.type === 'COMPONENT_SET') {
          resolved = r.parent as ComponentSetNode;
        } else if (r.type !== 'COMPONENT_SET' && r.type !== 'COMPONENT') {
          let p: BaseNode | null = r.parent;
          while (p && p.type !== 'PAGE' && p.type !== 'DOCUMENT') {
            if (p.type === 'COMPONENT_SET') {
              resolved = p as ComponentSetNode;
              break;
            }
            if (p.type === 'COMPONENT') {
              resolved = (p.parent && p.parent.type === 'COMPONENT_SET')
                ? (p.parent as ComponentSetNode)
                : (p as ComponentNode);
              break;
            }
            p = p.parent;
          }
        }
        if (!roots.includes(resolved)) roots.push(resolved);
      }

      let preloadedRelevantVars: any[] = [];
      let persistedSetLayoutMode: ComponentSetLayoutMode = 'VERTICAL';
      if (msg.autoProps !== false) {
        const allTextNodes: TextNode[] = [];
        const allDirectInstances: InstanceNode[] = [];
        for (const root of roots) {
          const texts = (root.findAll ? root.findAll(n => n.type === 'TEXT') : []) as TextNode[];
          for (const t of texts) allTextNodes.push(t);
          const instances = (root.findAll ? root.findAll(n => n.type === 'INSTANCE') : []) as InstanceNode[];
          for (const inst of instances) {
            allDirectInstances.push(inst);
          }
        }

        const [, , , loadedVars, relevantVars, savedLayoutMode] = await Promise.all([
          Promise.all(allTextNodes.map(t => loadFontsForTextNode(t))),
          Promise.all(allDirectInstances.map(async (inst) => {
            if (inst.getMainComponentAsync) {
              try { await inst.getMainComponentAsync(); } catch (e) {}
            }
          })),
          (async () => {
            try {
              await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
            } catch (e) {}
          })(),
          preloadBoundVariablesForRoots(roots),
          ensureTemporaryMetricsCollection().then(() => getAllRelevantVariablesForComponentSet()),
          getComponentSetLayoutMode()
        ]);
        preloadedVars = loadedVars;
        preloadedRelevantVars = relevantVars;
        persistedSetLayoutMode = savedLayoutMode;
      }

      // 2. ATOMIC SYNCHRONOUS MUTATION PHASE (ZERO AWAITS & ZERO INTERNAL UNDO FLUSHES):
      // All modifications are applied synchronously in a single execution tick without createComponentFromNode.
      // This groups the renames, subcomponent extraction, text properties, and instance swaps
      // into a SINGLE atomic undo step (Ctrl+Z undos everything at once)!
      let renamedCount = 0;
      for (const item of nodesToRename) {
        item.node.name = item.finalizedName;
        renamedCount++;
      }

      let autoPropsOptions: AutoPropsOptions | undefined = undefined;
      if (typeof msg.autoProps === 'object' && msg.autoProps !== null) {
        autoPropsOptions = {
          ...msg.autoProps,
          componentSetLayoutMode:
            msg.autoProps.componentSetLayoutMode === 'HORIZONTAL' || msg.autoProps.componentSetLayoutMode === 'VERTICAL'
              ? msg.autoProps.componentSetLayoutMode
              : persistedSetLayoutMode
        };
      }

      if (msg.reviewAutoProps === true && roots.length > 0) {
        const previewData = collectAutoPropsPreviewData(roots);
        figma.ui.postMessage({
          type: 'auto-props-preview-needed',
          previewData,
          renamedCount
        });
        figma.notify(`Updated names for ${renamedCount} layers! Configure properties... ✨`);
        sendSelectionToUI();
        return;
      }

      let autoPropsSummary = '';
      if (msg.autoProps !== false) {
        try {
          const autoRes = autoCreateTextPropsAndExtractItemsAtomic(
            roots,
            preloadedVars,
            autoPropsOptions,
            preloadedRelevantVars
          );
          if (autoRes.slotsCreatedCount > 0 || autoRes.extractedItemsCount > 0 || autoRes.textPropsCount > 0 || autoRes.instanceSwapPropsCount > 0 || autoRes.booleanPropsCount > 0 || autoRes.nestedInstancesCount > 0) {
            const parts: string[] = [];
            if (autoRes.slotsCreatedCount > 0) {
              parts.push(`${autoRes.slotsCreatedCount} Slot ${autoRes.slotsCreatedCount === 1 ? 'container' : 'containers'}`);
            }
            if (autoRes.extractedItemsCount > 0) {
              parts.push(`${autoRes.extractedItemsCount} ${autoRes.extractedItemsCount === 1 ? 'sub-component' : 'sub-components'} .../Item`);
            }
            if (autoRes.booleanPropsCount > 0) {
              parts.push(`${autoRes.booleanPropsCount} BOOLEAN ${autoRes.booleanPropsCount === 1 ? 'property' : 'properties'}`);
            }
            if (autoRes.textPropsCount > 0) {
              parts.push(`${autoRes.textPropsCount} TEXT ${autoRes.textPropsCount === 1 ? 'property' : 'properties'}`);
            }
            if (autoRes.instanceSwapPropsCount > 0) {
              parts.push(`${autoRes.instanceSwapPropsCount} INSTANCE_SWAP ${autoRes.instanceSwapPropsCount === 1 ? 'property' : 'properties'}`);
            }
            if (autoRes.nestedInstancesCount > 0) {
              parts.push(`${autoRes.nestedInstancesCount} Nested`);
            }
            autoPropsSummary = ` [${parts.join(', ')}]`;
          }
        } catch (autoErr: any) {
          console.error('[SmartRenamer] Error in autoCreateTextPropsAndExtractItemsSync:', autoErr);
        }
      } else {
        // Even if Auto-Properties creation is toggled off, always sort existing properties according to canonical schema
        for (const r of roots) {
          if (r.type === 'COMPONENT_SET' || r.type === 'COMPONENT') {
            try {
              if (r.type === 'COMPONENT_SET') {
                reorderComponentSetVariants(r);
              }
              const variants = r.type === 'COMPONENT_SET'
                ? r.children.filter((c): c is ComponentNode => c.type === 'COMPONENT')
                : [r];
              cleanRebuildComponentProperties(r, variants, {
                enableText: false,
                enableInstanceSwap: false,
                enableBoolean: false,
                enableSlotExtract: false
              });
            } catch (_) {}
          }
        }
      }

      if (renamedCount > 0 || autoPropsSummary) {
        figma.notify(`Updated names for ${renamedCount} layers${autoPropsSummary}! ✨`);
      } else {
        figma.notify('All layers already have valid names matching the standard.');
      }

      const aiDescriptionTargets = collectDescriptionTargets(roots);
      for (const r of roots) {
        if (r && !(r as any).removed && r.type === 'COMPONENT_SET') {
          enforceHugHeightOnComponentSet(r as ComponentSetNode);
        }
      }
      await ensureContainersForNodes(roots);

      sendSelectionToUI();
      figma.ui.postMessage({
        type: 'ai-layer-names-applied',
        count: renamedCount,
        aiDescriptionTargets
      });
    } catch (err: any) {
      console.error('[SmartRenamer] Apply error:', err);
      figma.notify(`Error updating layers: ${err && err.message ? err.message : String(err)}`, { error: true });
      figma.ui.postMessage({
        type: 'ai-layer-names-applied',
        count: 0,
        error: err ? err.message : String(err)
      });
    }
  } else if (msg.type === 'scan-auto-props-preview') {
    try {
      const selection = figma.currentPage.selection;
      const targetRoots: (ComponentSetNode | ComponentNode | FrameNode)[] = [];
      for (const node of selection) {
        let host: SceneNode = node;
        if (node.parent && node.parent.type === 'COMPONENT_SET') {
          host = node.parent;
        }
        if (!targetRoots.includes(host as any) && (host.type === 'COMPONENT_SET' || host.type === 'COMPONENT' || host.type === 'FRAME')) {
          targetRoots.push(host as any);
        }
      }
      if (targetRoots.length === 0) {
        figma.notify('Select a Component or Component Set on the canvas.', { error: true });
        return;
      }
      const previewData = collectAutoPropsPreviewData(targetRoots);
      figma.ui.postMessage({
        type: 'auto-props-preview-data',
        previewData
      });
    } catch (e: any) {
      figma.notify(`Error scanning properties: ${e.message}`, { error: true });
    }
  } else if (msg.type === 'run-auto-props' || msg.type === 'apply-custom-auto-props') {
    try {
      const selection = figma.currentPage.selection;
      const targetRoots: (ComponentSetNode | ComponentNode | FrameNode)[] = [];
      for (const node of selection) {
        let host: SceneNode = node;
        if (node.parent && node.parent.type === 'COMPONENT_SET') {
          host = node.parent;
        }
        if (!targetRoots.includes(host as any) && (host.type === 'COMPONENT_SET' || host.type === 'COMPONENT' || host.type === 'FRAME')) {
          targetRoots.push(host as any);
        }
      }
      if (targetRoots.length === 0 && lastAiRenamerRootIds.length > 0) {
        for (const id of lastAiRenamerRootIds) {
          const n = (figma.getNodeById(id) as any) || (await figma.getNodeByIdAsync(id) as any);
          if (n && (n.type === 'COMPONENT_SET' || n.type === 'COMPONENT' || n.type === 'FRAME')) {
            if (!targetRoots.includes(n as any)) targetRoots.push(n as any);
          }
        }
      }
      if (targetRoots.length === 0) {
        figma.notify('Select a Component or Component Set on the canvas.', { error: true });
        return;
      }

      const allTextNodes: TextNode[] = [];
      const allDirectInstances: InstanceNode[] = [];
      for (const r of targetRoots) {
        allTextNodes.push(...collectDirectTextNodes(r));
        allDirectInstances.push(...collectDirectInstances(r));
      }

      const [, , , loadedVars, relevantVars, persistedSetLayoutMode] = await Promise.all([
        Promise.all(allTextNodes.map(t => loadFontsForTextNode(t))),
        Promise.all(allDirectInstances.map(async (inst) => {
          if (inst.getMainComponentAsync) {
            try { await inst.getMainComponentAsync(); } catch (e) {}
          }
        })),
        (async () => {
          try { await figma.loadFontAsync({ family: 'Inter', style: 'Regular' }); } catch (e) {}
        })(),
        preloadBoundVariablesForRoots(targetRoots),
        ensureTemporaryMetricsCollection().then(() => getAllRelevantVariablesForComponentSet()),
        getComponentSetLayoutMode()
      ]);

      const mergedAutoOpts: AutoPropsOptions = {
        ...(msg.options || {}),
        componentSetLayoutMode:
          msg.options?.componentSetLayoutMode === 'HORIZONTAL' || msg.options?.componentSetLayoutMode === 'VERTICAL'
            ? msg.options.componentSetLayoutMode
            : persistedSetLayoutMode
      };
      const autoRes = autoCreateTextPropsAndExtractItemsAtomic(targetRoots, loadedVars, mergedAutoOpts, relevantVars);
      const parts: string[] = [];
      if (autoRes.instanceSwapPropsCount > 0) parts.push(`${autoRes.instanceSwapPropsCount} INSTANCE_SWAP`);
      if (autoRes.booleanPropsCount > 0) parts.push(`${autoRes.booleanPropsCount} BOOLEAN`);
      if (autoRes.textPropsCount > 0) parts.push(`${autoRes.textPropsCount} TEXT`);
      if (autoRes.extractedItemsCount > 0) parts.push(`${autoRes.extractedItemsCount} .../Item`);
      if (autoRes.nestedInstancesCount > 0) parts.push(`${autoRes.nestedInstancesCount} Nested`);

      for (const r of targetRoots) {
        if (r && !(r as any).removed && r.type === 'COMPONENT_SET') {
          enforceHugHeightOnComponentSet(r as ComponentSetNode);
        }
      }
      await ensureContainersForNodes(targetRoots);
      const aiDescriptionTargets = collectDescriptionTargets(targetRoots);

      const summary = parts.length > 0 ? ` [${parts.join(', ')}]` : '';
      figma.notify(`Component properties applied${summary}! ✨`);
      sendSelectionToUI();
      figma.ui.postMessage({ type: 'auto-props-applied', success: true, aiDescriptionTargets });
    } catch (e: any) {
      console.error('[AutoProps] Apply error:', e);
      figma.notify(`Error creating properties: ${e.message}`, { error: true });
    }
  } else if (msg.type === 'convert-case') {
    await handleConvertCase(msg.caseType, !!msg.skipInstances);
  } else if (msg.type === 'smart-swap-get-selection') {
    await sendSmartSwapSelectionToUI(true);
  } else if (msg.type === 'smart-swap-check-match') {
    try {
      const srcNode = await figma.getNodeByIdAsync(msg.sourceId);
      const tmplNode = await figma.getNodeByIdAsync(msg.templateId);
      if (srcNode && tmplNode) {
        const stats = await calculateMatchStats(srcNode as SceneNode, tmplNode as SceneNode);
        figma.ui.postMessage({
          type: 'smart-swap-match-result',
          stats,
          sourceId: msg.sourceId,
          templateId: msg.templateId,
        });
      }
    } catch (e: any) {
      console.warn('[SmartSwap] Match check error:', e);
    }
  } else if (msg.type === 'smart-swap-execute') {
    try {
      const sourceIds: string[] = Array.isArray(msg.sourceIds) ? msg.sourceIds : (msg.sourceId ? [msg.sourceId] : []);
      const templateId: string = msg.templateId;
      const options = msg.options || {};
      const result = await executeSmartSwapBatch(sourceIds, templateId, options);
      figma.ui.postMessage({
        type: 'smart-swap-complete',
        success: result.success,
        replacedCount: result.replacedCount,
        totalOverrides: result.totalOverrides,
        message: result.message,
      });
      await sendSmartSwapSelectionToUI();
      sendSelectionToUI();
    } catch (e: any) {
      console.error('[SmartSwap] Execute error:', e);
      figma.notify(`Smart Swap error: ${e.message}`, { error: true });
      figma.ui.postMessage({
        type: 'smart-swap-complete',
        success: false,
        message: e.message,
      });
    }
  } else if (msg.type === 'perspective-mockup-get-state') {
    await sendPerspectiveMockupStateToUI();
  } else if (msg.type === 'perspective-mockup-prepare') {
    try {
      const job = await preparePerspectiveWarpJob({
        sourceId: msg.sourceId,
        targetId: msg.targetId,
        options: msg.options || {}
      });
      figma.ui.postMessage({
        type: 'perspective-mockup-warp-job',
        job
      });
    } catch (e: any) {
      const errMsg = (e && e.message) ? e.message : String(e);
      figma.notify(`Perspective Mockup error: ${errMsg}`, { error: true });
      figma.ui.postMessage({
        type: 'perspective-mockup-error',
        error: errMsg
      });
    }
  } else if (msg.type === 'perspective-mockup-apply') {
    try {
      const result = await applyPerspectiveWarpResult({
        targetId: msg.targetId,
        sourceId: msg.sourceId,
        warpedPngBytes: msg.warpedPngBytes,
        options: msg.options || {}
      });
      figma.notify(`Applied perspective mockup to "${result.targetName}" ✨`);
      figma.ui.postMessage({
        type: 'perspective-mockup-complete',
        success: true,
        targetName: result.targetName
      });
      await sendPerspectiveMockupStateToUI();
    } catch (e: any) {
      const errMsg = (e && e.message) ? e.message : String(e);
      figma.notify(`Perspective Mockup error: ${errMsg}`, { error: true });
      figma.ui.postMessage({
        type: 'perspective-mockup-error',
        error: errMsg
      });
    }
  } else if (msg.type === 'font-replacer-scan') {
    try {
      const scanResult = await scanSelectionFonts(Boolean(msg.includeAvailableFonts));
      figma.ui.postMessage({
        type: 'font-replacer-data',
        data: scanResult,
      });
    } catch (e: any) {
      console.error('[FontReplacer] Scan error:', e);
      figma.notify(`Font scan error: ${e.message}`, { error: true });
    }
  } else if (msg.type === 'font-replacer-swap') {
    try {
      const rules: FontSwapRule[] = Array.isArray(msg.rules) ? msg.rules : [];
      const res = await executeFontSwapRules(rules);
      if (res.updatedLayersCount > 0) {
        const firstRule = rules[0];
        if (rules.length === 1 && firstRule) {
          const targetDesc = firstRule.targetStyle
            ? `${firstRule.targetFamily} (${firstRule.targetStyle})`
            : firstRule.targetFamily;
          figma.notify(
            `Replaced font ${firstRule.sourceFamily} with ${targetDesc} in ${res.updatedLayersCount} layer(s)! ✨`
          );
        } else {
          figma.notify(`Replaced fonts in ${res.updatedLayersCount} layer(s)! ✨`);
        }
      } else {
        figma.notify('No matching text layers found to replace.', { error: true });
      }
      const updatedScan = await scanSelectionFonts(false);
      figma.ui.postMessage({
        type: 'font-replacer-swapped',
        updatedLayersCount: res.updatedLayersCount,
        summaryText: res.summaryText,
        data: updatedScan,
      });
      sendSelectionToUI();
    } catch (e: any) {
      console.error('[FontReplacer] Swap error:', e);
      figma.notify(`Font swap error: ${e.message}`, { error: true });
    }
  } else if (msg.type === 'font-replacer-bind-style') {
    try {
      const nodeIds: string[] = Array.isArray(msg.nodeIds) ? msg.nodeIds : [];
      const styleId: string = msg.styleId || '';
      const styleKey: string = msg.styleKey || '';
      let styleObj: TextStyle | null = null;

      if (styleId) {
        try {
          styleObj = (await figma.getStyleByIdAsync(styleId)) as TextStyle | null;
        } catch (e) {}
      }
      if (!styleObj && styleKey) {
        try {
          styleObj = (await figma.importStyleByKeyAsync(styleKey)) as TextStyle | null;
        } catch (e) {}
      }
      if (!styleObj) {
        figma.notify('Could not find or import the text style.', { error: true });
        return;
      }

      let count = 0;
      for (const id of nodeIds) {
        const node = await figma.getNodeByIdAsync(id);
        if (node && node.type === 'TEXT') {
          await (node as TextNode).setTextStyleIdAsync(styleObj.id);
          count++;
        }
      }
      figma.notify(`Bound text style (${styleObj.name}) to ${count} ${count === 1 ? 'layer' : 'layers'}! ✨`);
      const updatedScan = await scanSelectionFonts(false);
      figma.ui.postMessage({
        type: 'font-replacer-data',
        data: updatedScan,
      });
      sendSelectionToUI();
    } catch (e: any) {
      figma.notify(`Style binding error: ${e.message}`, { error: true });
    }
  } else if (msg.type === 'print-studio-init') {
    try {
      const storage = await getPrintStudioStorage();
      const review = await inspectPrintSelection();
      figma.ui.postMessage({
        type: 'print-studio-state',
        customPresets: storage.customPresets,
        recentConfigs: storage.recentConfigs,
        review
      });
    } catch (e: any) {
      figma.ui.postMessage({
        type: 'print-studio-error',
        error: e?.message || String(e)
      });
    }
  } else if (msg.type === 'print-studio-create') {
    try {
      const result = await createPrintArtboards(msg.config || {});
      const storage = await getPrintStudioStorage();
      const review = await inspectPrintSelection();
      figma.notify(
        `Created ${result.count} print artboard${result.count === 1 ? '' : 's'} (${result.pixelWidth}×${result.pixelHeight}px) ✨`
      );
      figma.ui.postMessage({
        type: 'print-studio-created',
        result,
        recentConfigs: storage.recentConfigs,
        review
      });
      sendSelectionToUI();
    } catch (e: any) {
      const errMsg = e?.message || String(e);
      figma.notify(`Print Studio error: ${errMsg}`, { error: true });
      figma.ui.postMessage({ type: 'print-studio-error', error: errMsg });
    }
  } else if (msg.type === 'print-studio-apply-existing') {
    try {
      const res = await applyPrintSetupToSelection(msg.config || {});
      const review = await inspectPrintSelection();
      figma.notify(`Applied print guides to ${res.updatedCount} frame${res.updatedCount === 1 ? '' : 's'} ✨`);
      figma.ui.postMessage({
        type: 'print-studio-review-data',
        review
      });
    } catch (e: any) {
      const errMsg = e?.message || String(e);
      figma.notify(`Print Studio error: ${errMsg}`, { error: true });
      figma.ui.postMessage({ type: 'print-studio-error', error: errMsg });
    }
  } else if (msg.type === 'print-studio-save-preset') {
    try {
      const customPresets = await savePrintCustomPreset(msg.config || {});
      figma.notify(`Saved print preset "${msg.config?.name || 'Custom'}" ✨`);
      figma.ui.postMessage({
        type: 'print-studio-presets-updated',
        customPresets
      });
    } catch (e: any) {
      figma.notify(`Could not save preset: ${e?.message || String(e)}`, { error: true });
    }
  } else if (msg.type === 'print-studio-delete-preset') {
    try {
      const customPresets = await deletePrintCustomPreset(String(msg.presetId || ''));
      figma.ui.postMessage({
        type: 'print-studio-presets-updated',
        customPresets
      });
    } catch (e: any) {
      figma.notify(`Could not delete preset: ${e?.message || String(e)}`, { error: true });
    }
  } else if (msg.type === 'print-studio-review') {
    await sendPrintStudioReviewToUI();
  } else if (msg.type === 'print-studio-toggle-guides') {
    try {
      const res = await togglePrintGuidesVisibility(
        typeof msg.visible === 'boolean' ? msg.visible : undefined
      );
      if (res.affectedFrames > 0) {
        figma.notify(
          `${res.visible ? 'Shown' : 'Hidden'} print guides on ${res.affectedFrames} frame${res.affectedFrames === 1 ? '' : 's'}`
        );
      } else {
        figma.notify('No Print Studio guides found on selected frames.');
      }
      await sendPrintStudioReviewToUI();
    } catch (e: any) {
      figma.notify(`Toggle guides error: ${e?.message || String(e)}`, { error: true });
    }
  } else if (msg.type === 'print-studio-select-node') {
    if (msg.nodeId) {
      const ok = await focusPrintNodeById(String(msg.nodeId));
      if (!ok) {
        figma.notify('Layer no longer exists on canvas.', { error: true });
      }
    }
  } else if (msg.type === 'print-studio-export-prepare') {
    try {
      const prepared = await preparePrintExportPages({
        targetDpi: Number(msg.targetDpi || 300),
        includeCropMarks: Boolean(msg.includeCropMarks),
        includeRegistration: Boolean(msg.includeRegistration),
        includeBleed: msg.includeBleed !== false,
        hideGuides: msg.hideGuides !== false
      });
      figma.ui.postMessage({
        type: 'print-studio-export-ready',
        pages: prepared.pages,
        suggestedFileName: prepared.suggestedFileName,
        exportOptions: msg.exportOptions || {},
        previewOnly: Boolean(msg.previewOnly)
      });
    } catch (e: any) {
      const errMsg = e?.message || String(e);
      figma.notify(`Print Export error: ${errMsg}`, { error: true });
      figma.ui.postMessage({
        type: 'print-studio-export-error',
        error: errMsg
      });
    }
  } else if (msg.type === 'qr-studio-init') {
    sendQrStudioSelectionToUI();
  } else if (msg.type === 'qr-studio-insert') {
    try {
      const result = insertQrSvgToCanvas({
        svg: String(msg.svg || ''),
        name: String(msg.name || 'QR Code'),
        sizePx: Number(msg.sizePx || 256),
        config: msg.config || {},
        replaceSelected: Boolean(msg.replaceSelected),
        embedSelectedLogo: Boolean(msg.embedSelectedLogo)
      });
      figma.notify(
        result.replaced
          ? `Updated vector QR "${result.nodeName}" (${result.sizePx}×${result.sizePx}px) ✨`
          : `Inserted vector QR "${result.nodeName}" (${result.sizePx}×${result.sizePx}px) ✨`
      );
      figma.ui.postMessage({
        type: 'qr-studio-inserted',
        result
      });
      sendQrStudioSelectionToUI();
      sendSelectionToUI();
    } catch (e: any) {
      const errMsg = e?.message || String(e);
      figma.notify(`QR Studio error: ${errMsg}`, { error: true });
      figma.ui.postMessage({
        type: 'qr-studio-error',
        error: errMsg
      });
    }
  } else if (msg.type === 'qr-studio-batch-insert') {
    try {
      const result = insertBatchQrSvgsToCanvas({
        items: Array.isArray(msg.items) ? msg.items : [],
        sizePx: Number(msg.sizePx || 220),
        columns: Number(msg.columns || 4)
      });
      figma.notify(`Generated ${result.count} vector QR code${result.count === 1 ? '' : 's'} in a grid ✨`);
      figma.ui.postMessage({
        type: 'qr-studio-batch-inserted',
        result
      });
      sendSelectionToUI();
    } catch (e: any) {
      const errMsg = e?.message || String(e);
      figma.notify(`Batch QR error: ${errMsg}`, { error: true });
      figma.ui.postMessage({
        type: 'qr-studio-error',
        error: errMsg
      });
    }
  } else if (msg.type === 'vectorizer-init') {
    sendVectorizerSelectionToUI();
  } else if (msg.type === 'vectorizer-load-selection') {
    try {
      const maxDim = Number(msg.maxDimension || 1024);
      const exported = await exportSelectedNodeForVectorizer(maxDim);
      figma.ui.postMessage({
        type: 'vectorizer-source-loaded',
        source: exported
      });
    } catch (e: any) {
      const errMsg = e?.message || String(e);
      figma.notify(`Vectorizer load error: ${errMsg}`, { error: true });
      figma.ui.postMessage({
        type: 'vectorizer-error',
        error: errMsg
      });
    }
  } else if (msg.type === 'vectorizer-insert') {
    try {
      const result = insertVectorizedSvgToCanvas({
        svg: String(msg.svg || ''),
        name: String(msg.name || 'Vectorized Artwork'),
        targetWidth: Number(msg.targetWidth || 256),
        targetHeight: Number(msg.targetHeight || 256),
        sourceNodeId: msg.sourceNodeId ? String(msg.sourceNodeId) : null,
        replaceOriginal: Boolean(msg.replaceOriginal),
        configSummary: msg.configSummary ? String(msg.configSummary) : ''
      });
      figma.notify(
        result.replaced
          ? `Replaced with vector "${result.nodeName}" (${result.vectorCount} paths) ✨`
          : `Inserted vector "${result.nodeName}" (${result.vectorCount} paths) ✨`
      );
      figma.ui.postMessage({
        type: 'vectorizer-inserted',
        result
      });
      sendVectorizerSelectionToUI();
      sendSelectionToUI();
    } catch (e: any) {
      const errMsg = e?.message || String(e);
      figma.notify(`Vectorizer insert error: ${errMsg}`, { error: true });
      figma.ui.postMessage({
        type: 'vectorizer-error',
        error: errMsg
      });
    }
  } else if (msg.type === 'shader-seeds-init') {
    await sendShaderSeedsSelectionToUI();
  } else if (msg.type === 'shader-seeds-randomize') {
    try {
      const result = await randomizeShadersInSelection({
        seedMin: Number(msg.seedMin !== undefined ? msg.seedMin : 1),
        seedMax: Number(msg.seedMax !== undefined ? msg.seedMax : 9999),
        intensity: msg.intensity || 'seed-only',
        enabledDefIds: Array.isArray(msg.enabledDefIds) ? msg.enabledDefIds : [],
        preserveVariableBindings: msg.preserveVariableBindings !== false
      });
      figma.notify(
        `Randomized ${result.updatedShaders} shader${result.updatedShaders === 1 ? '' : 's'} across ${result.updatedLayers} layer${result.updatedLayers === 1 ? '' : 's'} ✨`
      );
      figma.ui.postMessage({
        type: 'shader-seeds-complete',
        action: 'randomize',
        result
      });
      await sendShaderSeedsSelectionToUI();
    } catch (e: any) {
      const errMsg = e?.message || String(e);
      figma.notify(`Shader Seeds error: ${errMsg}`, { error: true });
      figma.ui.postMessage({
        type: 'shader-seeds-error',
        error: errMsg
      });
    }
  } else if (msg.type === 'shader-seeds-grid') {
    try {
      const result = await generateShaderVariationGrid({
        count: Number(msg.count || 6),
        columns: msg.columns ? Number(msg.columns) : undefined,
        seedMin: Number(msg.seedMin !== undefined ? msg.seedMin : 1),
        seedMax: Number(msg.seedMax !== undefined ? msg.seedMax : 9999),
        intensity: msg.intensity || 'seed-only',
        enabledDefIds: Array.isArray(msg.enabledDefIds) ? msg.enabledDefIds : [],
        gapPx: msg.gapPx !== undefined && msg.gapPx !== '' ? Number(msg.gapPx) : undefined,
        labelWithSeed: msg.labelWithSeed !== false,
        preserveVariableBindings: msg.preserveVariableBindings !== false
      });
      figma.notify(
        `Generated ${result.createdCount} shader variation${result.createdCount === 1 ? '' : 's'} on canvas ✨`
      );
      figma.ui.postMessage({
        type: 'shader-seeds-complete',
        action: 'grid',
        result
      });
      await sendShaderSeedsSelectionToUI();
      sendSelectionToUI();
    } catch (e: any) {
      const errMsg = e?.message || String(e);
      figma.notify(`Shader Seeds error: ${errMsg}`, { error: true });
      figma.ui.postMessage({
        type: 'shader-seeds-error',
        error: errMsg
      });
    }
  } else if (msg.type === 'shader-seeds-sync') {
    try {
      const result = await syncFirstShaderToSelection();
      figma.notify(
        `Synced shader parameters to ${result.syncedLayers} layer${result.syncedLayers === 1 ? '' : 's'} ✨`
      );
      figma.ui.postMessage({
        type: 'shader-seeds-complete',
        action: 'sync',
        result
      });
      await sendShaderSeedsSelectionToUI();
    } catch (e: any) {
      const errMsg = e?.message || String(e);
      figma.notify(`Shader Seeds error: ${errMsg}`, { error: true });
      figma.ui.postMessage({
        type: 'shader-seeds-error',
        error: errMsg
      });
    }
  }
};

(async () => {
  let initialMode: PluginTabMode = 'master';
  if (figma.command === 'generator') {
    initialMode = 'generator';
  } else if (figma.command === 'utilities') {
    initialMode = 'utilities';
  } else if (figma.command === 'master' || figma.command === 'components') {
    initialMode = 'master';
  } else {
    try {
      const savedMode = await figma.clientStorage.getAsync('last_active_plugin_mode');
      if (savedMode === 'generator' || savedMode === 'utilities' || savedMode === 'master' || savedMode === 'components' || savedMode === 'mockup' || savedMode === 'audit' || savedMode === 'builder') {
        initialMode = normalizePluginTabMode(savedMode);
      }
    } catch (e) {}
  }
  await launchPluginMode(initialMode);
})();


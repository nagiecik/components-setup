# Repository Rules: `components-setup`

> **Self-Updating Repo Rule**: Read and update ONLY this repo's `.gemini/rules.md` when working here. After any significant architectural change, folder restructure, key bug fix, or new convention, update this file concisely (hard facts only; replace obsolete entries).

## 1. Overview & Stack
- **Language Policy (Strict)**: Respond to the user in **Polish** in chat, but keep **100% of plugin UI copy** (`ui.html`, `ui-generator.html`), `figma.notify` / toast / status / error messages, tooltips, placeholders, code, and comments strictly in **English** — never mix Polish strings into the plugin interface or code.
- **Type**: Dual-mode Figma plugin (`Components Setup & DS Generator`, id: `components-setup`, Figma API `1.0.0`, permission: `teamlibrary`) + local dev bridge (`bridge/`).
- **Language & Tooling**: TypeScript `5.3` (`target: es2018`, `lib: ["es2018"]`), `@figma/plugin-typings`, `esbuild` `0.28` (`build.js` bundles `src/main.ts` -> `code.js`), Node.js bridge (`ws`, `chokidar`).
- **3-Tab Plugin Architecture (`manifest.json` + `ui.html` + `ui-generator.html`)**:
  - `command: "master"` -> `ui.html` (active tab `'master'` — **Master Setup** pipeline steps 1–5 incl. integrated AI Description)
  - `command: "utilities"` -> `ui.html` (active tab `'utilities'` — **Figma Utilities** launcher & `⌘K` search; switches in-iframe via `active-tab-changed` without reload)
  - `command: "generator"` -> `ui-generator.html` (**DS Generator**)
  - Legacy `'components'` mode maps to `'master'` in `last_active_plugin_mode`.

## 2. Build & Scripts
- `npm run build` (`node build.js`) — **MANDATORY after every source edit** to keep compiled `code.js` up to date.
- `npm run watch` (`node build.js --watch`)
- `npm run typecheck` (`tsc --noEmit`)
- `npm run bridge` (`node bridge/server.js`) / `npm run figma:push|pull|status|lint` (`bridge/cli.js`)

## 3. Folder Map
- `src/main.ts`: Plugin entrypoint, `figma.command` routing, UI message dispatch, debounced selection sync (`scheduleSelectionSync`).
- `src/components/`: Component Set setup (`setup.ts`), canvas arrangement & variant ordering (`canvas.ts`), page operations (`pages.ts`), Smart Swap (`smartSwap.ts`), font replacement (`fontReplacer.ts`).
- `src/ds-generator/`: Active Design System Generator (`init.ts`, `bridge/exportJson.ts`, `detector/`, `generator/`, `utils/`, `variables/`).
- `src/variables/`: Metrics collection, bound variable preloading (`variables.ts`), smart token auto-binder & library text-style cache (`autoBinder.ts`), and recursive variable/style stripper (`destroyer.ts` -> `runDestroyerOnSelection`).
- `src/audit/`: Token audit inspector (`inspector.ts`) and trusted library registry (`registry.ts`).
- `src/properties/`: Component property collectors (`collectors.ts`) and clean rebuilders (`rebuilder.ts`).
- `src/auto-props/`, `src/renamer/`, `src/retextifier/`, `src/casing/`, `src/slots/`, `src/generator/`, `src/export/`, `src/types/`, `src/utils/`: Feature modules and shared helpers.
- `bridge/`: Local WebSocket/HTTP sync server & CLI (`server.js`, `cli.js`, `tokens.js`, `presets.js`, `send-component.js`, `tsx-ast-parser.js`).

## 4. Conventions & Pitfalls
- **ES2018 Sandbox Target**: Figma plugin code compiles to `es2018`; avoid unsupported ES2020+ runtime methods without safe fallbacks.
- **Selection Sync Loops**: Guard selection handlers with `currentPluginMode === 'components'` and `areSelectionEventsSuppressed()` during batch mutations.
- **Network Allowlist**: External/local fetches must match `manifest.json` `networkAccess` (`generativelanguage.googleapis.com`, `api.groq.com`, Google OAuth, `localhost:3050`, `localhost:4055`).
- **Layout Responsive Gap & Custom Min/Max Tokens**: `Layout` collection defines 5 published `GAP`-scoped variables (`Gap/Element`, `Gap/Block`, `Gap/Content`, `Gap/Section`, `Gap/Page`) in `createPalette.ts` aliasing `Metrics` `Layout/*`, plus user-defined custom `MaxWidth`/`MinWidth`/`MaxHeight`/`MinHeight` rules where `Auto` width values are always clamped to `<= MaxWidth/Content`.
- **Native Slots & ComponentSet Hug Height (`src/slots/slots.ts`, `src/properties/rebuilder.ts`, `src/components/setup.ts`)**:
  - Always create native `SlotNode` (`type === 'SLOT'`) via `createNativeSlotNode` / `upgradeFrameToNativeSlot` (`component.createSlot()`, never `SlotNode.clone()` which returns a `FrameNode`), preserve/detect its active `SLOT` reference via `extractSlotPropertyRef` (`slotContentId` / `slot`), never delete a `'SLOT'` property referenced by any live `SlotNode`, and only unpack an existing slot if loose sibling instances share the same component family key.
  - Always call `enforceHugHeightOnComponentSet(cs)` after creating or mutating a `ComponentSetNode` so the set + every variant use `layoutSizingVertical = 'HUG'` and variants use `layoutSizingHorizontal = 'FIXED'` (matching resolved `maxWidth` as a plain number when `maxWidth` has a bound variable); if a `ComponentSetNode` already uses `layoutMode === 'GRID'`, preserve its Grid layout and spacing untouched instead of overwriting to `HORIZONTAL`/`VERTICAL` (`preserveGridOrApplyComponentSetLayout`).
- **Atomic Single-Undo Pipeline (`runMasterSetup`, `apply-ai-layer-names`, `apply-custom-auto-props`)**: Keep all async IO (`loadFontAsync`, `getAllRelevantVariablesForComponentSet`, `preloadForAtomicAutoBinder`, `preloadBoundVariablesForRoots`, `getMainComponentAsync`, `existingTargetPage.loadAsync`) strictly in Phase 0 BEFORE any document mutation; execute Phases 1–5 100% synchronously (`prepareContainersForMasterPipelineSync`, `runSmartTokenAutoBinderSync`, `scanLayersForAiRenamingSync`, `sanitizeLayerNamesSync`, `autoCreateTextPropsAndExtractItemsAtomic`, `setupComponentSetSync`, `convertFrameToComponentAtomic`) with zero `setTimeout`/`yieldToMain`/`figma.createComponentFromNode()` so Figma records one atomic `Ctrl+Z` step.
- **Starter Plan Page Limit (`src/components/canvas.ts`)**: `getOrCreateTargetPage` returns `PageNode | null` when `figma.createPage()` throws on 3-page limit; fall back cleanly to `figma.currentPage`.
- **Layer Naming Architecture (`src/renamer/namingRules.ts`)**: Single source of truth for Fast + AI naming priority (P0 immutable boundaries incl. `Slot`/`LeadingSlot`/`TrailingSlot`/`BottomSlot` -> P1 intentional `TEXT` role locks e.g. `Number`/`Price` while regular `FRAME`/`GROUP` names always defer to plugin auto-layout/structural conventions over legacy author or Figma-auto names -> P2 vague working-name upgrade e.g. `Content`/`Container`/`Box` -> P3 top-down cascading landmarks, anti-redundancy & ancestor non-repetition -> P4 `.map()` collections -> P5 unlocked sibling text contrast). **Safety invariant**: never emit `IGNORED_KEYWORDS` (`Wrapper`, `IconWrapper`, `MediaWrapper`, `Backdrop`, `BG`, `Glass`) or accidental `Slot` names on non-slot frames, as `isSystemOrIgnoredNode()` / `isSlotContainer()` would skip their descendants in Auto-Props. `Number` text layers default their `TEXT` property value to `'01'` (`rebuilder.ts`).
- **Idempotent Master Setup & Token Binding (`src/properties/rebuilder.ts`, `src/variables/autoBinder.ts`, `src/components/canvas.ts`, `src/main.ts`)**:
  - `cleanRebuildComponentProperties` reconciles properties in-place (reuses/renames existing bound keys via `editComponentProperty`, never resurrects already-claimed `(node, refType)` old defs, deletes unused/duplicate keys by exact key ID after detaching refs); `getBoundTextPropertyName` locks already-bound `TEXT` layers against renaming in `scanner.ts` and `frameClassifier.ts`; processed hosts receive `masterSetupVersion` pluginData.
  - Phase 0.5 in `runMasterSetup` shortens non-nested `INSTANCE` layer names to their last `/` slug before naming/props; `isScreenLibraryNode` routes any component/set with the `screen` keyword to `    🔷 Screens` in both `canvas.ts` and `runMasterSetup`.
  - `autoBinder.ts` skips `TEXT` nodes inside nested `INSTANCE`s for TextStyle binding, falls back to `Constant`/`Constants` when primary `layout`/`radius` tokens lack an exact match, preserves `SPACE_BETWEEN` auto-gaps, and binds `minWidth`/`maxWidth`/`minHeight`/`maxHeight` to `UI Kit System` -> `Layout` -> `MinMax`.
- **Recursive Variable & Style Unbinding (`src/variables/destroyer.ts`)**:
  - Always detach styles BEFORE unbinding paint/effect/typography variables (`setTextStyleIdAsync('')`, `setFillStyleIdAsync('')`, `setStrokeStyleIdAsync('')`, `setEffectStyleIdAsync('')`, `setGridStyleIdAsync('')`; on `TEXT` with `figma.mixed`, load fonts via `loadFontsForTextNode` and iterate `getStyledTextSegments` + `setRangeTextStyleIdAsync` / `setRangeFillStyleIdAsync`).
  - Strip container-bound variables separately (`fills`/`strokes` via `setBoundVariableForPaint` on `SOLID` + stripping `gradientStops[].boundVariables` on `GRADIENT_*` + `setRangeFills` for mixed `TEXT`; `effects` via `setBoundVariableForEffect`; `layoutGrids` via `setBoundVariableForLayoutGrid`), unbind text-range vars (`setRangeBoundVariable`), skip indirect container keys (`fills`, `strokes`, `effects`, `layoutGrids`, `componentProperties`) when calling `node.setBoundVariable(field, null)`, re-apply `inst.setProperties({ [k]: v.value })` on `INSTANCE`s for variable-bound component props, and clear `explicitVariableModes` via `clearExplicitVariableModeForCollection`.
- **Excluded / Generated Files**: Never edit `code.js` directly (generated), `_backup_monolith/`, or `code.monolith.bak.ts`. Never access any external `design-system-generator` directory; active DS Generator source lives strictly in `src/ds-generator/` and `ui-generator.html`.

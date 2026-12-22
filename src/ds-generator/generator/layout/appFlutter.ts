import {
  APP_NATIVE_DEPRECATED_VARS,
  APP_NATIVE_EXTRA_VAR_SPECS,
  APP_NATIVE_GRID_DESCRIPTION,
  APP_NATIVE_MODE_ALIASES,
  APP_NATIVE_MODE_NAMES,
  APP_NATIVE_OBSOLETE_MODES,
  APP_NATIVE_ORDERED_MODE_KEYS,
  getAppNativeLayoutConfigs,
  populateAppNativeLayoutModeValues,
  type AppLayoutVarSpec,
  type AppNativeLayoutModeConfig,
  type AppNativeModeKey,
} from './appNative';

export type AppImplementationMode = 'native' | 'flutter';

export interface AppLayoutSchemaProvider {
  mode: AppImplementationMode;
  status: 'active' | 'coming_soon';
  modeNames: string[];
  modeAliases: Record<string, string[]>;
  obsoleteModes: string[];
  orderedModeKeys: AppNativeModeKey[];
  deprecatedVars: string[];
  extraVarSpecs: AppLayoutVarSpec[];
  gridDescription: string;
  getLayoutConfigs: (
    appDefaultWidth: number,
    appDefaultHeight: number,
    appMargin: number
  ) => AppNativeLayoutModeConfig[];
  populateModeValues: (
    layoutVarsMap: Record<string, any>,
    modeId: string,
    appConf: AppNativeLayoutModeConfig,
    smartSetValueForMode: (variable: any, modeId: string, value: any) => void
  ) => void;
}

/**
 * Isolated placeholder schema for Custom (Flutter) app layouts.
 * Currently falls back cleanly to the Native schema so Flutter-specific tokens
 * can be added later without polluting appNative.ts.
 */
export const appFlutterLayoutSchema: AppLayoutSchemaProvider = {
  mode: 'flutter',
  status: 'coming_soon',
  modeNames: APP_NATIVE_MODE_NAMES,
  modeAliases: APP_NATIVE_MODE_ALIASES,
  obsoleteModes: APP_NATIVE_OBSOLETE_MODES,
  orderedModeKeys: APP_NATIVE_ORDERED_MODE_KEYS,
  deprecatedVars: APP_NATIVE_DEPRECATED_VARS,
  extraVarSpecs: APP_NATIVE_EXTRA_VAR_SPECS,
  gridDescription: APP_NATIVE_GRID_DESCRIPTION,
  getLayoutConfigs: getAppNativeLayoutConfigs,
  populateModeValues: populateAppNativeLayoutModeValues,
};

export const appNativeLayoutSchema: AppLayoutSchemaProvider = {
  mode: 'native',
  status: 'active',
  modeNames: APP_NATIVE_MODE_NAMES,
  modeAliases: APP_NATIVE_MODE_ALIASES,
  obsoleteModes: APP_NATIVE_OBSOLETE_MODES,
  orderedModeKeys: APP_NATIVE_ORDERED_MODE_KEYS,
  deprecatedVars: APP_NATIVE_DEPRECATED_VARS,
  extraVarSpecs: APP_NATIVE_EXTRA_VAR_SPECS,
  gridDescription: APP_NATIVE_GRID_DESCRIPTION,
  getLayoutConfigs: getAppNativeLayoutConfigs,
  populateModeValues: populateAppNativeLayoutModeValues,
};

export function getAppLayoutSchema(appMode: AppImplementationMode): AppLayoutSchemaProvider {
  return appMode === 'flutter' ? appFlutterLayoutSchema : appNativeLayoutSchema;
}

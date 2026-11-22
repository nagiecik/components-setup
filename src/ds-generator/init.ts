import { updateExistingCollectionModes, ensureLayoutStringVariable } from './variables/variableHelpers';
import { detectColorsFromDocument, detectTypographyFromDocument } from './detector/detectFromDoc';

export async function initDsGeneratorUI(): Promise<void> {
  try {
    const savedSettings = await figma.clientStorage.getAsync('pluginSettings');
    const savedRadiusPreset = await figma.clientStorage.getAsync('pluginRadiusPreset');
    const savedSpacingPreset = await figma.clientStorage.getAsync('pluginSpacingPreset');
    const savedButtonHoverPreset = await figma.clientStorage.getAsync('pluginButtonHoverPreset');
    const savedStylePreset = await figma.clientStorage.getAsync('pluginStylePreset');
    const savedBaseFontSize = await figma.clientStorage.getAsync('pluginBaseFontSize');
    const savedLH_H = await figma.clientStorage.getAsync('pluginLH_H');
    const savedLH_D = await figma.clientStorage.getAsync('pluginLH_D');
    const savedLH_O = await figma.clientStorage.getAsync('pluginLH_O');
    const savedHeadersFont = await figma.clientStorage.getAsync('pluginHeadersFont');
    const savedBodyFont = await figma.clientStorage.getAsync('pluginBodyFont');
    const savedLS_H = await figma.clientStorage.getAsync('pluginLS_H');
    const savedLS_D = await figma.clientStorage.getAsync('pluginLS_D');
    const savedLS_O = await figma.clientStorage.getAsync('pluginLS_O');
    const savedPS_D = await figma.clientStorage.getAsync('pluginPS_D');
    const savedPS_O = await figma.clientStorage.getAsync('pluginPS_O');
    const savedPI_D = await figma.clientStorage.getAsync('pluginPI_D');
    const savedPI_O = await figma.clientStorage.getAsync('pluginPI_O');
    const savedWrap_D = await figma.clientStorage.getAsync('pluginWrap_D');
    const savedWrap_O = await figma.clientStorage.getAsync('pluginWrap_O');
    const savedLayoutMarginXl = await figma.clientStorage.getAsync('pluginLayoutMarginXl');
    const savedLayoutMarginLg = await figma.clientStorage.getAsync('pluginLayoutMarginLg');
    const savedLayoutMargin2xl = await figma.clientStorage.getAsync('pluginLayoutMargin2xl');
    const savedSmPhoneModel = await figma.clientStorage.getAsync('pluginSmPhoneModel');

    const savedHeadersStyles = await figma.clientStorage.getAsync('pluginHeadersStyles');
    const savedBodyStyles = await figma.clientStorage.getAsync('pluginBodyStyles');
    const savedCustomGradients = await figma.clientStorage.getAsync('pluginCustomGradients');
    const savedCustomLayoutSizes = await figma.clientStorage.getAsync('pluginCustomLayoutSizes');
    try {
      await figma.clientStorage.deleteAsync('pluginCustomColors');
    } catch (e) {}

    const savedIncludeMaterialIcons = await figma.clientStorage.getAsync('pluginIncludeMaterialIcons');
    const savedMaterialIconsFamily = await figma.clientStorage.getAsync('pluginMaterialIconsFamily');
    const savedMaterialIconsFill = await figma.clientStorage.getAsync('pluginMaterialIconsFill');
    const savedMaterialIconsWeight = await figma.clientStorage.getAsync('pluginMaterialIconsWeight');

    const savedIncludeSecondaryFont = await figma.clientStorage.getAsync('pluginIncludeSecondaryFont');
    const savedSecondaryHeadersFont = await figma.clientStorage.getAsync('pluginSecondaryHeadersFont');
    const savedSecondaryBodyFont = await figma.clientStorage.getAsync('pluginSecondaryBodyFont');
    const savedSecondaryHeadersStyles = await figma.clientStorage.getAsync('pluginSecondaryHeadersStyles');
    const savedSecondaryBodyStyles = await figma.clientStorage.getAsync('pluginSecondaryBodyStyles');

    const initialCollections = await figma.variables.getLocalVariableCollectionsAsync();
    const updatedModesCount = updateExistingCollectionModes(initialCollections);
    const initialVars = await figma.variables.getLocalVariablesAsync();
    ensureLayoutStringVariable(initialCollections, initialVars);
    if (updatedModesCount > 0) {
      figma.notify(`Updated ${updatedModesCount} collection mode(s) to PascalCase / ALLCAPS. ✨`);
    }

    const detectedSeeds = await detectColorsFromDocument();
    const detectedCustomColors = Array.isArray((detectedSeeds as any)._customColors)
      ? (detectedSeeds as any)._customColors
      : [];
    const seeds: Record<string, any> = Object.assign({}, savedSettings);
    for (const [role, data] of Object.entries(detectedSeeds)) {
      if (role !== '_customColors') {
        seeds[role] = data;
      }
    }

    const detectedTypo = await detectTypographyFromDocument();

    const availableFonts = await figma.listAvailableFontsAsync();
    const fontFamiliesMap: Record<string, string[]> = {};
    for (const f of availableFonts) {
      const fam = f.fontName.family;
      if (!fontFamiliesMap[fam]) fontFamiliesMap[fam] = [];
      if (!fontFamiliesMap[fam].includes(f.fontName.style)) {
        fontFamiliesMap[fam].push(f.fontName.style);
      }
    }
    for (const fam in fontFamiliesMap) {
      fontFamiliesMap[fam].sort();
    }
    const uniqueFamilies = Object.keys(fontFamiliesMap).sort();

    const legacyMap: Record<string, { radius: string; spacing: string }> = {
      default: { radius: 'default', spacing: 'default' },
      sharp: { radius: 'none', spacing: 'compact' },
      playful: { radius: 'full', spacing: 'relaxed' },
      compact: { radius: 'compact', spacing: 'compact' },
      elegant: { radius: 'relaxed', spacing: 'relaxed' }
    };
    const legacyRadius = savedStylePreset && legacyMap[savedStylePreset] ? legacyMap[savedStylePreset].radius : 'default';
    const legacySpacing = savedStylePreset && legacyMap[savedStylePreset] ? legacyMap[savedStylePreset].spacing : 'default';

    // Merge saved custom layout sizes (overrides + custom entries) with detected custom Layout size tokens
    const mergedCustomLayoutSizes: any[] = Array.isArray(savedCustomLayoutSizes) ? [...savedCustomLayoutSizes] : [];
    if (Array.isArray(detectedTypo.customLayoutSizes)) {
      const seenKeys = new Set(
        mergedCustomLayoutSizes.map((s: any) => `${String(s.group || '').toLowerCase()}/${String(s.name || '').trim().toLowerCase()}`)
      );
      for (const ds of detectedTypo.customLayoutSizes) {
        const key = `${String(ds.group || '').toLowerCase()}/${String(ds.name || '').trim().toLowerCase()}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          mergedCustomLayoutSizes.push(ds);
        }
      }
    }

    figma.ui.postMessage({
      type: 'load-settings',
      seeds: seeds,
      radiusPreset: detectedTypo.radiusPreset || savedRadiusPreset || legacyRadius,
      spacingPreset: detectedTypo.spacingPreset || savedSpacingPreset || legacySpacing,
      buttonHoverPreset: detectedTypo.buttonHoverPreset || savedButtonHoverPreset || 'color',
      baseFontSize: detectedTypo.baseFontSize || savedBaseFontSize || 16,
      lhHeading: detectedTypo.lhHeading || savedLH_H || 'default',
      lhDisplay: detectedTypo.lhDisplay || savedLH_D || 'default',
      lhOthers: detectedTypo.lhOthers || savedLH_O || 'default',
      headersFont: detectedTypo.headersFont || savedHeadersFont,
      headersStyles: detectedTypo.headersStyles || savedHeadersStyles,
      bodyFont: detectedTypo.bodyFont || savedBodyFont,
      bodyStyles: detectedTypo.bodyStyles || savedBodyStyles,
      includeSecondaryFont: detectedTypo.includeSecondaryFont !== undefined ? detectedTypo.includeSecondaryFont : (savedIncludeSecondaryFont !== undefined ? savedIncludeSecondaryFont : false),
      secondaryHeadersFont: detectedTypo.secondaryHeadersFont || savedSecondaryHeadersFont,
      secondaryHeadersStyles: detectedTypo.secondaryHeadersStyles || savedSecondaryHeadersStyles,
      secondaryBodyFont: detectedTypo.secondaryBodyFont || savedSecondaryBodyFont,
      secondaryBodyStyles: detectedTypo.secondaryBodyStyles || savedSecondaryBodyStyles,
      fontStyles: fontFamiliesMap,
      lsHeading: detectedTypo.lsHeading !== undefined ? detectedTypo.lsHeading : savedLS_H,
      lsDisplay: detectedTypo.lsDisplay !== undefined ? detectedTypo.lsDisplay : savedLS_D,
      lsOthers: detectedTypo.lsOthers !== undefined ? detectedTypo.lsOthers : savedLS_O,
      psDisplay: detectedTypo.psDisplay !== undefined ? detectedTypo.psDisplay : savedPS_D,
      psOthers: detectedTypo.psOthers !== undefined ? detectedTypo.psOthers : savedPS_O,
      piDisplay: detectedTypo.piDisplay !== undefined ? detectedTypo.piDisplay : savedPI_D,
      piOthers: detectedTypo.piOthers !== undefined ? detectedTypo.piOthers : savedPI_O,
      wrapDisplay: detectedTypo.wrapDisplay || savedWrap_D || 'BALANCE',
      wrapOthers: detectedTypo.wrapOthers || savedWrap_O || 'BALANCE',
      layoutMarginXl: detectedTypo.layoutMarginXl !== undefined ? detectedTypo.layoutMarginXl : (savedLayoutMarginXl !== undefined ? savedLayoutMarginXl : 72),
      layoutMarginLg: detectedTypo.layoutMarginLg !== undefined ? detectedTypo.layoutMarginLg : (savedLayoutMarginLg !== undefined ? savedLayoutMarginLg : null),
      layoutMargin2xl: detectedTypo.layoutMargin2xl !== undefined ? detectedTypo.layoutMargin2xl : (savedLayoutMargin2xl !== undefined ? savedLayoutMargin2xl : null),
      smPhoneModel: detectedTypo.smPhoneModel || savedSmPhoneModel || '393x852',
      customLayoutSizes: mergedCustomLayoutSizes,
      customGradients: savedCustomGradients || [],
      customColors: detectedCustomColors,
      includeMaterialIcons: detectedTypo.includeMaterialIcons !== undefined ? detectedTypo.includeMaterialIcons : (savedIncludeMaterialIcons !== undefined ? savedIncludeMaterialIcons : true),
      materialIconsFamily: detectedTypo.materialIconsFamily || savedMaterialIconsFamily || 'Material Symbols Rounded',
      materialIconsFill: detectedTypo.materialIconsFill !== undefined ? detectedTypo.materialIconsFill : (savedMaterialIconsFill !== undefined ? savedMaterialIconsFill : 0),
      materialIconsWeight: detectedTypo.materialIconsWeight !== undefined ? detectedTypo.materialIconsWeight : (savedMaterialIconsWeight !== undefined ? savedMaterialIconsWeight : 400)
    });

    figma.ui.postMessage({
      type: 'fonts-loaded',
      fonts: uniqueFamilies,
      fontStyles: fontFamiliesMap
    });
  } catch (err) {
    console.error('Error loading DS Generator settings:', err);
  }
}


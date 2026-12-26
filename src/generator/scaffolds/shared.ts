import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';

export const CHEVRON_DOWN_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 9L12 15L18 9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const CHEVRON_UP_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M18 15L12 9L6 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const DEFAULT_FONT_FAMILY = 'Palanquin';

/**
 * Canonical MAMF Default Preset Baseline (shared across /design-system previews & Figma Scaffolder):
 * - Color Mode: Light
 * - Metrics / Spacing: Default (Pico=2, ExtraSmall=4, Small=8, SemiSmall=12, Base=16, Medium=20, SemiLarge=24, Large=32)
 * - Metrics / Size: Default (Nano=16, Pico=24, ExtraSmall=32, Small=40, Base=44, Medium=48, Large=52, ExtraLarge=56)
 * - Radius: Full / Pill (9999px controls, Radius/Container/Base=16px containers)
 * - Hover Style: Color + Morph (12/14/16/18px)
 * - Typography: Palanquin Dark + Palanquin + Material Symbols Rounded
 */
export const MAMF_DEFAULT_PRESET = {
  colorMode: 'Light',
  spacingPreset: 'Default',
  sizePreset: 'Default',
  radiusPreset: 'Full',
  hoverStyle: 'color-morph',
  fontFamily: DEFAULT_FONT_FAMILY,
  spacing: {
    pico: 2,
    extraSmall: 4,
    small: 8,
    semiSmall: 12,
    base: 16,
    medium: 20,
    semiLarge: 24,
    large: 32,
  },
  size: {
    base: 44,
    medium: 48,
    large: 52,
    extraLarge: 56,
    huge: 64,
  },
  radius: {
    pill: 9999,
    containerSmall: 12,
    containerBase: 16,
    containerMedium: 20,
    hoverExtraSmall: 12,
    hoverSmall: 14,
    hoverBase: 16,
    hoverLarge: 18,
  },
} as const;

/**
 * 1:1 JSX Tag-to-Frame Contract: every JSX compound sub-component tag `<Tag>...</Tag>`
 * (e.g. `<AlertTitle>`, `<AlertDescription>`, `<FieldLabel>`, `<CardTitle>`)
 * MUST generate as a Figma FRAME named `Tag` wrapping its inner text/children.
 */
export function wrapTagFrame(tagName: string, innerText: ComponentNodeDef): ComponentNodeDef {
  return {
    type: 'FRAME',
    name: tagName,
    layoutMode: 'HORIZONTAL',
    layoutAlign: 'STRETCH',
    primaryAxisSizingMode: 'FIXED',
    counterAxisSizingMode: 'AUTO',
    primaryAxisAlignItems: 'MIN',
    counterAxisAlignItems: 'CENTER',
    fills: [],
    children: [
      {
        ...innerText,
        name: tagName,
        layoutGrow: 1,
      },
    ],
  };
}

export function makeMaterialIconNode(opts: {
  name: string;
  glyph: string;
  size: '3XS' | '2XS' | 'XS' | 'SM' | 'MD' | 'LG' | 'XL';
  px: number;
  fills: ComponentNodeDef['fills'];
}): ComponentNodeDef {
  return {
    type: 'INSTANCE',
    name: opts.name,
    componentName: 'MaterialIcon',
    variantProperties: { Size: opts.size },
    characters: opts.glyph,
    fontFamily: 'Material Symbols Rounded',
    textStyleName: `Icon/${opts.px}/Light`,
    fontStyle: 'Light',
    fontSize: opts.px,
    lineHeight: opts.px,
    fills: opts.fills,
  };
}

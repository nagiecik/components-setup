import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';
import { dsRegistry } from '../../audit/registry';
import { MAMF_DEFAULT_PRESET, DEFAULT_FONT_FAMILY, makeMaterialIconNode } from './shared';

export function getBreadcrumbScaffold(rootName: string = 'Breadcrumb'): ComponentSchemaDef {
  type BreadcrumbSizeKey = 'SM' | 'MD' | 'LG';
  type SeparatorKey = 'Chevron' | 'Slash';
  type CollapsedKey = 'False' | 'True';

  const sizeSpecs: Record<
    BreadcrumbSizeKey,
    {
      gap: number;
      gapVar: string;
      fontSize: number;
      lineHeight: number;
      textStyleRegular: string;
      textStyleBold: string;
      iconVariantSize: 'XS' | 'SM';
      iconSize: number;
    }
  > = {
    SM: {
      gap: 4,
      gapVar: 'Layout/2XS',
      fontSize: 13,
      lineHeight: 24,
      textStyleRegular: 'Default/Body/Small/Regular',
      textStyleBold: 'Default/Body/Small/Bold',
      iconVariantSize: 'XS',
      iconSize: 16,
    },
    MD: {
      gap: 8,
      gapVar: 'Layout/XS',
      fontSize: 14,
      lineHeight: 26,
      textStyleRegular: 'Default/Body/Medium/Regular',
      textStyleBold: 'Default/Body/Medium/Bold',
      iconVariantSize: 'XS',
      iconSize: 16,
    },
    LG: {
      gap: 8,
      gapVar: 'Layout/XS',
      fontSize: 16,
      lineHeight: 28,
      textStyleRegular: 'Default/Body/Large/Regular',
      textStyleBold: 'Default/Body/Large/Bold',
      iconVariantSize: 'SM',
      iconSize: 20,
    },
  };

  const variants: ComponentNodeDef[] = [];
  const sizes: BreadcrumbSizeKey[] = ['SM', 'MD', 'LG'];
  const separators: SeparatorKey[] = ['Chevron', 'Slash'];
  const collapsedOptions: CollapsedKey[] = ['False', 'True'];

  const makeSeparator = (separator: SeparatorKey, spec: (typeof sizeSpecs)['SM']): ComponentNodeDef => {
    if (separator === 'Slash') {
      return {
        type: 'TEXT',
        name: 'BreadcrumbSeparator',
        fontFamily: DEFAULT_FONT_FAMILY,
        textStyleName: spec.textStyleRegular,
        characters: '/',
        fontStyle: 'Regular',
        fontSize: spec.fontSize,
        lineHeight: spec.lineHeight,
        fills: dsRegistry.getFill('on-surface-disabled'),
      };
    }

    return makeMaterialIconNode({
      name: 'BreadcrumbSeparator',
      glyph: 'chevron_right',
      size: spec.iconVariantSize,
      px: spec.iconSize,
      fills: dsRegistry.getFill('on-surface-disabled'),
    });
  };

  for (const size of sizes) {
    for (const separator of separators) {
      for (const collapsed of collapsedOptions) {
        const spec = sizeSpecs[size];
        const children: ComponentNodeDef[] = [
          {
            type: 'TEXT',
            name: 'HomeLink',
            fontFamily: DEFAULT_FONT_FAMILY,
            textStyleName: spec.textStyleRegular,
            characters: 'Home',
            fontStyle: 'Regular',
            fontSize: spec.fontSize,
            lineHeight: spec.lineHeight,
            fills: dsRegistry.getFill('on-surface-subtle'),
          },
          makeSeparator(separator, spec),
        ];

        if (collapsed === 'True') {
          children.push(
            makeMaterialIconNode({
              name: 'BreadcrumbEllipsis',
              glyph: 'more_horiz',
              size: spec.iconVariantSize,
              px: spec.iconSize,
              fills: dsRegistry.getFill('on-surface-subtle'),
            }),
            makeSeparator(separator, spec)
          );
        }

        children.push(
          {
            type: 'TEXT',
            name: 'ParentLink',
            fontFamily: DEFAULT_FONT_FAMILY,
            textStyleName: spec.textStyleRegular,
            characters: 'Components',
            fontStyle: 'Regular',
            fontSize: spec.fontSize,
            lineHeight: spec.lineHeight,
            fills: dsRegistry.getFill('on-surface-subtle'),
          },
          makeSeparator(separator, spec),
          {
            type: 'TEXT',
            name: 'BreadcrumbPage',
            fontFamily: DEFAULT_FONT_FAMILY,
            textStyleName: spec.textStyleBold,
            characters: 'Breadcrumb',
            fontStyle: 'Bold',
            fontSize: spec.fontSize,
            lineHeight: spec.lineHeight,
            fills: dsRegistry.getFill('on-surface'),
          }
        );

        variants.push({
          type: 'COMPONENT',
          name: `Size=${size}, Separator=${separator}, Collapsed=${collapsed}`,
          layoutMode: 'HORIZONTAL',
          primaryAxisSizingMode: 'AUTO',
          counterAxisSizingMode: 'AUTO',
          primaryAxisAlignItems: 'MIN',
          counterAxisAlignItems: 'CENTER',
          itemSpacing: spec.gap,
          itemSpacingVar: spec.gapVar,
          paddingTop: MAMF_DEFAULT_PRESET.spacing.none,
          paddingBottom: MAMF_DEFAULT_PRESET.spacing.none,
          paddingLeft: MAMF_DEFAULT_PRESET.spacing.none,
          paddingRight: MAMF_DEFAULT_PRESET.spacing.none,
          fills: [],
          children,
        });
      }
    }
  }

  return {
    name: rootName,
    description:
      'The Breadcrumb component set displays the current page hierarchy across SM, MD, and LG sizes with Chevron/Slash separators and optional collapsed ellipsis.',
    variants,
  };
}

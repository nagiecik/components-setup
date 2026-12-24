import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';
import { dsRegistry } from '../../audit/registry';
import { MAMF_DEFAULT_PRESET, DEFAULT_FONT_FAMILY, wrapTagFrame } from './shared';

export function getAttachmentScaffold(rootName: string = 'Attachment'): ComponentSchemaDef {
  type AttachmentSizeKey = 'Small' | 'Base' | 'Large';
  type AttachmentErrorKey = 'False' | 'True';
  type AttachmentElevatedKey = 'False' | 'True';

  const sizeSpecs: Record<
    AttachmentSizeKey,
    {
      pad: number;
      padVar: string;
      gap: number;
      gapVar: string;
      radius: number;
      radiusVar: string;
      mediaDim: number;
      mediaDimVar: string;
      mediaRadius: number;
      mediaRadiusVar: string;
      iconSize: number;
      iconStyle: string;
      titleSize: number;
      titleLH: number;
      titleStyle: string;
      descSize: number;
      descLH: number;
      descStyle: string;
    }
  > = {
    Small: {
      pad: MAMF_DEFAULT_PRESET.spacing.small,
      padVar: 'Layout/Small',
      gap: MAMF_DEFAULT_PRESET.spacing.semiSmall,
      gapVar: 'Layout/SemiSmall',
      radius: MAMF_DEFAULT_PRESET.radius.containerBase,
      radiusVar: 'Radius/Container/Base',
      mediaDim: 44,
      mediaDimVar: 'Size/Base',
      mediaRadius: MAMF_DEFAULT_PRESET.radius.containerSmall,
      mediaRadiusVar: 'Radius/Container/Small',
      iconSize: 20,
      iconStyle: 'Icon/20/Light',
      titleSize: 14,
      titleLH: 26,
      titleStyle: 'Default/Body/Medium/Bold',
      descSize: 12,
      descLH: 24,
      descStyle: 'Default/Label/Large/Regular',
    },
    Base: {
      pad: MAMF_DEFAULT_PRESET.spacing.semiSmall,
      padVar: 'Layout/SemiSmall',
      gap: MAMF_DEFAULT_PRESET.spacing.semiSmall,
      gapVar: 'Layout/SemiSmall',
      radius: MAMF_DEFAULT_PRESET.radius.containerBase,
      radiusVar: 'Radius/Container/Base',
      mediaDim: 48,
      mediaDimVar: 'Size/Medium',
      mediaRadius: MAMF_DEFAULT_PRESET.radius.containerSmall,
      mediaRadiusVar: 'Radius/Container/Small',
      iconSize: 20,
      iconStyle: 'Icon/20/Light',
      titleSize: 16,
      titleLH: 28,
      titleStyle: 'Default/Body/Large/Bold',
      descSize: 13,
      descLH: 24,
      descStyle: 'Default/Body/Small/Regular',
    },
    Large: {
      pad: MAMF_DEFAULT_PRESET.spacing.base,
      padVar: 'Layout/Base',
      gap: MAMF_DEFAULT_PRESET.spacing.base,
      gapVar: 'Layout/Base',
      radius: MAMF_DEFAULT_PRESET.radius.containerMedium,
      radiusVar: 'Radius/Container/Medium',
      mediaDim: 52,
      mediaDimVar: 'Size/Large',
      mediaRadius: MAMF_DEFAULT_PRESET.radius.containerBase,
      mediaRadiusVar: 'Radius/Container/Base',
      iconSize: 24,
      iconStyle: 'Icon/24/Light',
      titleSize: 16,
      titleLH: 28,
      titleStyle: 'Default/Body/Large/Bold',
      descSize: 14,
      descLH: 26,
      descStyle: 'Default/Body/Medium/Regular',
    },
  };

  const variants: ComponentNodeDef[] = [];
  const sizes: AttachmentSizeKey[] = ['Small', 'Base', 'Large'];
  const errors: AttachmentErrorKey[] = ['False', 'True'];
  const elevatedValues: AttachmentElevatedKey[] = ['False', 'True'];

  for (const size of sizes) {
    for (const error of errors) {
      for (const elevated of elevatedValues) {
        const spec = sizeSpecs[size];
        const isError = error === 'True';
        const isElevated = elevated === 'True';

        variants.push({
          type: 'COMPONENT',
          name: `Size=${size}, Error=${error}, Elevated=${elevated}`,
          width: 360,
          layoutMode: 'HORIZONTAL',
          primaryAxisSizingMode: 'FIXED',
          counterAxisSizingMode: 'AUTO',
          counterAxisAlignItems: 'CENTER',
          itemSpacing: spec.gap,
          itemSpacingVar: spec.gapVar,
          paddingTop: spec.pad,
          paddingRight: spec.pad,
          paddingBottom: spec.pad,
          paddingLeft: spec.pad,
          paddingTopVar: spec.padVar,
          paddingRightVar: spec.padVar,
          paddingBottomVar: spec.padVar,
          paddingLeftVar: spec.padVar,
          cornerRadius: spec.radius,
          cornerRadiusVar: spec.radiusVar,
          fills: dsRegistry.getFill('surface'),
          strokes: isElevated
            ? []
            : dsRegistry.getStroke(isError ? 'error-default' : 'outline-lower', 1),
          strokeWeight: isElevated ? 0 : 1,
          ...(isElevated ? { effectStyleName: 'Elevation/Bottom/Lowest' } : {}),
          children: [
            {
              type: 'FRAME',
              name: 'AttachmentMedia',
              width: spec.mediaDim,
              height: spec.mediaDim,
              widthVar: spec.mediaDimVar,
              heightVar: spec.mediaDimVar,
              layoutMode: 'HORIZONTAL',
              primaryAxisSizingMode: 'FIXED',
              counterAxisSizingMode: 'FIXED',
              primaryAxisAlignItems: 'CENTER',
              counterAxisAlignItems: 'CENTER',
              cornerRadius: spec.mediaRadius,
              cornerRadiusVar: spec.mediaRadiusVar,
              fills: dsRegistry.getFill(isError ? 'error-subtle' : 'surface-subtle'),
              children: [
                {
                  type: 'TEXT',
                  name: 'Icon',
                  fontFamily: 'Material Symbols Rounded',
                  textStyleName: spec.iconStyle,
                  characters: isError ? 'error' : 'description',
                  fontStyle: 'Light',
                  fontSize: spec.iconSize,
                  lineHeight: spec.iconSize,
                  fills: dsRegistry.getFill(isError ? 'error-default' : 'on-surface'),
                },
              ],
            },
            {
              type: 'FRAME',
              name: 'AttachmentContent',
              layoutMode: 'VERTICAL',
              layoutGrow: 1,
              primaryAxisSizingMode: 'AUTO',
              counterAxisSizingMode: 'FIXED',
              itemSpacing: MAMF_DEFAULT_PRESET.spacing.pico,
              itemSpacingVar: 'Layout/Pico',
              fills: [],
              children: [
                wrapTagFrame('AttachmentTitle', {
                  type: 'TEXT',
                  name: 'AttachmentTitle',
                  fontFamily: DEFAULT_FONT_FAMILY,
                  textStyleName: spec.titleStyle,
                  characters: isError ? 'raw-export-uncompressed.mov' : 'q4-design-system-audit.pdf',
                  fontStyle: 'Bold',
                  fontSize: spec.titleSize,
                  lineHeight: spec.titleLH,
                  layoutAlign: 'STRETCH',
                  fills: dsRegistry.getFill(isError ? 'error-default' : 'on-surface'),
                }),
                wrapTagFrame('AttachmentDescription', {
                  type: 'TEXT',
                  name: 'AttachmentDescription',
                  fontFamily: DEFAULT_FONT_FAMILY,
                  textStyleName: spec.descStyle,
                  characters: isError ? 'File exceeds 25 MB limit' : 'PDF · 2.4 MB',
                  fontStyle: 'Regular',
                  fontSize: spec.descSize,
                  lineHeight: spec.descLH,
                  layoutAlign: 'STRETCH',
                  fills: dsRegistry.getFill(isError ? 'error-default' : 'on-surface-subtle'),
                }),
              ],
            },
            {
              type: 'FRAME',
              name: 'AttachmentAction',
              width: spec.mediaDim,
              height: spec.mediaDim,
              widthVar: spec.mediaDimVar,
              heightVar: spec.mediaDimVar,
              layoutMode: 'HORIZONTAL',
              primaryAxisSizingMode: 'FIXED',
              counterAxisSizingMode: 'FIXED',
              primaryAxisAlignItems: 'CENTER',
              counterAxisAlignItems: 'CENTER',
              cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
              cornerRadiusVar: 'Radius/Base',
              fills: [],
              children: [
                {
                  type: 'TEXT',
                  name: 'Icon',
                  fontFamily: 'Material Symbols Rounded',
                  textStyleName: spec.iconStyle,
                  characters: 'close',
                  fontStyle: 'Light',
                  fontSize: spec.iconSize,
                  lineHeight: spec.iconSize,
                  fills: dsRegistry.getFill('on-surface'),
                },
              ],
            },
          ],
        });
      }
    }
  }

  return {
    name: rootName,
    description:
      'The Attachment component set displays uploaded files, documents, and image previews with metadata, error feedback, and inline actions across Small, Base, and Large sizes.',
    variants,
  };
}

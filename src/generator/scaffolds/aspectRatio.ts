import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';
import { dsRegistry } from '../../audit/registry';
import { MAMF_DEFAULT_PRESET, DEFAULT_FONT_FAMILY } from './shared';

export function getAspectRatioScaffold(rootName: string = 'AspectRatio'): ComponentSchemaDef {
  const ratioSpecs: Array<{
    name: string;
    width: number;
    height: number;
    label: string;
  }> = [
    { name: '16:9', width: 320, height: 180, label: '16 : 9' },
    { name: '4:3', width: 320, height: 240, label: '4 : 3' },
    { name: '1:1', width: 240, height: 240, label: '1 : 1' },
    { name: '3:4', width: 240, height: 320, label: '3 : 4' },
    { name: '9:16', width: 180, height: 320, label: '9 : 16' },
  ];

  const variants: ComponentNodeDef[] = ratioSpecs.map((spec) => ({
    type: 'COMPONENT',
    name: `Ratio=${spec.name}`,
    width: spec.width,
    height: spec.height,
    layoutMode: 'VERTICAL',
    primaryAxisSizingMode: 'FIXED',
    counterAxisSizingMode: 'FIXED',
    primaryAxisAlignItems: 'CENTER',
    counterAxisAlignItems: 'CENTER',
    itemSpacing: MAMF_DEFAULT_PRESET.spacing.extraSmall,
    itemSpacingVar: 'Layout/ExtraSmall',
    cornerRadius: MAMF_DEFAULT_PRESET.radius.containerBase,
    cornerRadiusVar: 'Radius/Container/Base',
    clipsContent: true,
    fills: dsRegistry.getFill('surface-subtle'),
    strokes: dsRegistry.getStroke('outline-lower', 1),
    strokeWeight: 1,
    children: [
      {
        type: 'TEXT',
        name: 'Icon',
        fontFamily: 'Material Symbols Rounded',
        textStyleName: 'Icon/24/Light',
        characters: 'aspect_ratio',
        fontStyle: 'Light',
        fontSize: 24,
        lineHeight: 24,
        fills: dsRegistry.getFill('on-surface-subtle'),
      },
      {
        type: 'TEXT',
        name: 'RatioLabel',
        fontFamily: DEFAULT_FONT_FAMILY,
        textStyleName: 'Default/Body/Medium/Bold',
        characters: spec.label,
        fontStyle: 'Bold',
        fontSize: 14,
        lineHeight: 26,
        fills: dsRegistry.getFill('on-surface-subtle'),
      },
    ],
  }));

  return {
    name: rootName,
    description:
      'The AspectRatio component set provides responsive media frames locked to standard proportions (16:9, 4:3, 1:1, 3:4, 9:16) with Design System container radius tokens.',
    variants,
  };
}

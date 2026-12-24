import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';
import { dsRegistry } from '../../audit/registry';
import { MAMF_DEFAULT_PRESET, DEFAULT_FONT_FAMILY } from './shared';

export function getAvatarScaffold(rootName: string = 'Avatar'): ComponentSchemaDef {
  type AvatarSizeKey = 'Small' | 'Base' | 'Large';
  type AvatarTypeKey = 'Fallback' | 'Image';
  type AvatarBadgeKey = 'False' | 'True';

  const sizeSpecs: Record<
    AvatarSizeKey,
    {
      dim: number;
      dimVar: string;
      badgeDim: number;
      fontSize: number;
      lineHeight: number;
      textStyle: string;
    }
  > = {
    Small: {
      dim: 32,
      dimVar: 'Size/ExtraSmall',
      badgeDim: 10,
      fontSize: 12,
      lineHeight: 24,
      textStyle: 'Default/Label/Large/Bold',
    },
    Base: {
      dim: 40,
      dimVar: 'Size/Small',
      badgeDim: 12,
      fontSize: 14,
      lineHeight: 26,
      textStyle: 'Default/Body/Medium/Bold',
    },
    Large: {
      dim: 48,
      dimVar: 'Size/Medium',
      badgeDim: 14,
      fontSize: 16,
      lineHeight: 28,
      textStyle: 'Default/Body/Large/Bold',
    },
  };

  const variants: ComponentNodeDef[] = [];
  const sizes: AvatarSizeKey[] = ['Small', 'Base', 'Large'];
  const types: AvatarTypeKey[] = ['Fallback', 'Image'];
  const badges: AvatarBadgeKey[] = ['False', 'True'];

  for (const size of sizes) {
    for (const type of types) {
      for (const showBadge of badges) {
        const spec = sizeSpecs[size];
        const children: ComponentNodeDef[] = [];

        if (type === 'Fallback') {
          children.push({
            type: 'TEXT',
            name: 'Initials',
            fontFamily: DEFAULT_FONT_FAMILY,
            textStyleName: spec.textStyle,
            characters: 'MF',
            fontStyle: 'Bold',
            fontSize: spec.fontSize,
            lineHeight: spec.lineHeight,
            fills: dsRegistry.getFill('on-surface'),
          });
        } else {
          children.push({
            type: 'FRAME',
            name: 'AvatarImage',
            width: spec.dim,
            height: spec.dim,
            widthVar: spec.dimVar,
            heightVar: spec.dimVar,
            cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
            cornerRadiusVar: 'Radius/Large',
            fills: dsRegistry.getFill('layer-higher'),
          });
        }

        if (showBadge === 'True') {
          children.push({
            type: 'FRAME',
            name: 'AvatarBadge',
            layoutPositioning: 'ABSOLUTE',
            x: spec.dim - spec.badgeDim,
            y: spec.dim - spec.badgeDim,
            width: spec.badgeDim,
            height: spec.badgeDim,
            cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
            cornerRadiusVar: 'Radius/Large',
            fills: dsRegistry.getFill('success-default'),
            strokes: dsRegistry.getStroke('surface', 2),
            strokeWeight: 2,
          });
        }

        variants.push({
          type: 'COMPONENT',
          name: `Size=${size}, Type=${type}, ShowBadge=${showBadge}`,
          width: spec.dim,
          height: spec.dim,
          widthVar: spec.dimVar,
          heightVar: spec.dimVar,
          layoutMode: 'HORIZONTAL',
          primaryAxisSizingMode: 'FIXED',
          counterAxisSizingMode: 'FIXED',
          primaryAxisAlignItems: 'CENTER',
          counterAxisAlignItems: 'CENTER',
          cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
          cornerRadiusVar: 'Radius/Large',
          clipsContent: false,
          fills: dsRegistry.getFill('surface-subtle'),
          children,
        });
      }
    }
  }

  return {
    name: rootName,
    description:
      'The Avatar component set represents user profiles with image or initials fallback across Small (32px), Base (40px), and Large (48px) sizes with optional status AvatarBadge.',
    variants,
  };
}

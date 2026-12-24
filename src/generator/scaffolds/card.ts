import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';
import { dsRegistry } from '../../audit/registry';
import { MAMF_DEFAULT_PRESET, DEFAULT_FONT_FAMILY, wrapTagFrame } from './shared';

export function getCardScaffold(rootName: string = 'Card'): ComponentSchemaDef {
  const buildCardVariant = (
    size: 'Default' | 'Small',
    interactive: 'False' | 'True'
  ): ComponentNodeDef => {
    const isSmall = size === 'Small';
    const isInteractive = interactive === 'True';
    const pad = isSmall ? MAMF_DEFAULT_PRESET.spacing.base : MAMF_DEFAULT_PRESET.spacing.semiLarge;
    const gap = isSmall ? MAMF_DEFAULT_PRESET.spacing.small : MAMF_DEFAULT_PRESET.spacing.medium;
    const padVar = isSmall ? 'Layout/Base' : 'Layout/SemiLarge';
    const gapVar = isSmall ? 'Layout/Small' : 'Layout/Medium';

    return {
      type: 'COMPONENT',
      name: `Size=${size}, Interactive=${interactive}`,
      width: 384,
      layoutMode: 'VERTICAL',
      primaryAxisSizingMode: 'AUTO',
      counterAxisSizingMode: 'FIXED',
      itemSpacing: gap,
      itemSpacingVar: gapVar,
      paddingTop: pad,
      paddingBottom: pad,
      paddingLeft: 0,
      paddingRight: 0,
      paddingTopVar: padVar,
      paddingBottomVar: padVar,
      cornerRadius: MAMF_DEFAULT_PRESET.radius.containerBase,
      cornerRadiusVar: 'Radius/Container/Base',
      fills: dsRegistry.getFill('surface'),
      strokes: isInteractive ? [] : dsRegistry.getStroke('outline-lower', 1),
      strokeWeight: isInteractive ? 0 : 1,
      children: [
        {
          type: 'FRAME',
          name: 'CardHeader',
          layoutMode: 'VERTICAL',
          layoutAlign: 'STRETCH',
          primaryAxisSizingMode: 'AUTO',
          counterAxisSizingMode: 'AUTO',
          itemSpacing: MAMF_DEFAULT_PRESET.spacing.pico,
          itemSpacingVar: 'Layout/Pico',
          paddingLeft: pad,
          paddingRight: pad,
          paddingLeftVar: padVar,
          paddingRightVar: padVar,
          fills: [],
          children: [
            wrapTagFrame('CardTitle', {
              type: 'TEXT',
              name: 'Text',
              fontFamily: DEFAULT_FONT_FAMILY,
              textStyleName: 'Default/Title/Medium/Bold',
              characters: 'Design System Card',
              fontStyle: 'Bold',
              fontSize: 18,
              fills: dsRegistry.getFill('on-surface'),
            }),
            wrapTagFrame('CardDescription', {
              type: 'TEXT',
              name: 'Text',
              fontFamily: DEFAULT_FONT_FAMILY,
              textStyleName: 'Default/Body/Medium/Regular',
              characters: 'Adapts to active radius, spacing, and color tokens.',
              fontStyle: 'Regular',
              fontSize: 14,
              fills: dsRegistry.getFill('on-surface-subtle'),
            }),
          ],
        },
        {
          type: 'FRAME',
          name: 'CardContent',
          layoutMode: 'VERTICAL',
          layoutAlign: 'STRETCH',
          primaryAxisSizingMode: 'AUTO',
          counterAxisSizingMode: 'AUTO',
          itemSpacing: MAMF_DEFAULT_PRESET.spacing.extraSmall,
          itemSpacingVar: 'Layout/ExtraSmall',
          paddingLeft: pad,
          paddingRight: pad,
          paddingLeftVar: padVar,
          paddingRightVar: padVar,
          fills: [],
          children: [
            {
              type: 'TEXT',
              name: 'ContentText',
              fontFamily: DEFAULT_FONT_FAMILY,
              textStyleName: 'Default/Body/Medium/Regular',
              characters: 'Use Card to group related content on a clean surface without gray fills.',
              fontStyle: 'Regular',
              fontSize: 14,
              fills: dsRegistry.getFill('on-surface-subtle'),
            },
          ],
        },
        {
          type: 'FRAME',
          name: 'CardFooter',
          layoutMode: 'HORIZONTAL',
          layoutAlign: 'STRETCH',
          primaryAxisSizingMode: 'FIXED',
          counterAxisSizingMode: 'AUTO',
          primaryAxisAlignItems: 'MAX',
          counterAxisAlignItems: 'CENTER',
          paddingTop: MAMF_DEFAULT_PRESET.spacing.small,
          paddingTopVar: 'Layout/Small',
          paddingLeft: pad,
          paddingRight: pad,
          paddingLeftVar: padVar,
          paddingRightVar: padVar,
          itemSpacing: MAMF_DEFAULT_PRESET.spacing.extraSmall,
          itemSpacingVar: 'Layout/ExtraSmall',
          fills: [],
          strokes: dsRegistry.getStroke('outline-lowest', 1),
          strokeWeight: 1,
          children: [
            {
              type: 'FRAME',
              name: 'CardAction',
              layoutMode: 'HORIZONTAL',
              primaryAxisSizingMode: 'AUTO',
              counterAxisSizingMode: 'AUTO',
              primaryAxisAlignItems: 'CENTER',
              counterAxisAlignItems: 'CENTER',
              fills: [],
              children: [
                {
                  type: 'TEXT',
                  name: 'ActionLabel',
                  fontFamily: DEFAULT_FONT_FAMILY,
                  textStyleName: 'Default/Body/Medium/Bold',
                  characters: 'Action',
                  fontStyle: 'Bold',
                  fontSize: 14,
                  fills: dsRegistry.getFill('primary'),
                },
              ],
            },
          ],
        },
      ],
    };
  };

  return {
    name: rootName,
    description:
      'Matches src/components/ui/card/Card.tsx 1:1 (Card -> CardHeader [CardTitle, CardDescription] -> CardContent -> CardFooter [CardAction]).',
    variants: [
      buildCardVariant('Default', 'False'),
      buildCardVariant('Default', 'True'),
      buildCardVariant('Small', 'False'),
      buildCardVariant('Small', 'True'),
    ],
  };
}

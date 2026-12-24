import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';
import { dsRegistry } from '../../audit/registry';
import { MAMF_DEFAULT_PRESET, DEFAULT_FONT_FAMILY, wrapTagFrame } from './shared';

export function getAlertScaffold(rootName: string = 'Alert'): ComponentSchemaDef {
  const variantSpecs = {
    Default: {
      fill: 'surface',
      stroke: 'outline-lower',
      icon: 'on-surface',
      title: 'on-surface',
      iconGlyph: 'info',
      titleText: 'Heads up!',
      descText: 'You can compose Alert with AlertTitle, AlertDescription, and AlertAction.',
    },
    Action: {
      fill: 'action-subtle',
      stroke: 'action-disabled',
      icon: 'action-default',
      title: 'action-default',
      iconGlyph: 'info',
      titleText: 'System update available',
      descText: 'A new token bundle is ready to sync with your Figma library.',
    },
    Success: {
      fill: 'success-subtle',
      stroke: 'success-disabled',
      icon: 'success-default',
      title: 'success-default',
      iconGlyph: 'check_circle',
      titleText: 'Account updated successfully',
      descText: 'Your profile information has been saved and changes are reflected immediately.',
    },
    Warning: {
      fill: 'warning-subtle',
      stroke: 'warning-light',
      icon: 'on-warning-subtle',
      title: 'on-warning-default',
      iconGlyph: 'warning',
      titleText: 'Approaching API quota',
      descText: 'You have used 85% of your monthly requests. Consider upgrading your plan.',
    },
    Error: {
      fill: 'error-subtle',
      stroke: 'error-disabled',
      icon: 'error-default',
      title: 'error-default',
      iconGlyph: 'error',
      titleText: 'Payment failed',
      descText: 'Your payment could not be processed. Please verify your billing details and try again.',
    },
  } as const;

  const buildAlertVariant = (
    variant: keyof typeof variantSpecs,
    showAction: 'False' | 'True'
  ): ComponentNodeDef => {
    const tok = variantSpecs[variant];
    const children: ComponentNodeDef[] = [
      {
        type: 'TEXT',
        name: 'Icon',
        fontFamily: 'Material Symbols Rounded',
        textStyleName: 'Icon/20/Light',
        characters: tok.iconGlyph,
        fontStyle: 'Light',
        fontSize: 20,
        lineHeight: 20,
        fills: dsRegistry.getFill(tok.icon),
      },
      {
        type: 'FRAME',
        name: 'AlertContent',
        layoutMode: 'VERTICAL',
        layoutGrow: 1,
        primaryAxisSizingMode: 'AUTO',
        counterAxisSizingMode: 'FIXED',
        itemSpacing: 4,
        itemSpacingVar: 'Layout/Pico',
        fills: [],
        children: [
          wrapTagFrame('AlertTitle', {
            type: 'TEXT',
            name: 'Text',
            fontFamily: DEFAULT_FONT_FAMILY,
            textStyleName: 'Default/Body/Large/Bold',
            characters: tok.titleText,
            fontStyle: 'Bold',
            fontSize: 16,
            lineHeight: 28,
            fills: dsRegistry.getFill(tok.title),
          }),
          wrapTagFrame('AlertDescription', {
            type: 'TEXT',
            name: 'Text',
            fontFamily: DEFAULT_FONT_FAMILY,
            textStyleName: 'Default/Body/Medium/Regular',
            characters: tok.descText,
            fontStyle: 'Regular',
            fontSize: 14,
            lineHeight: 26,
            fills: dsRegistry.getFill('on-surface-subtle'),
          }),
        ],
      },
    ];

    if (showAction === 'True') {
      children.push({
        type: 'FRAME',
        name: 'AlertAction',
        layoutMode: 'HORIZONTAL',
        primaryAxisSizingMode: 'AUTO',
        counterAxisSizingMode: 'AUTO',
        primaryAxisAlignItems: 'CENTER',
        counterAxisAlignItems: 'CENTER',
        fills: [],
        children: [
          {
            type: 'FRAME',
            name: 'Button',
            layoutMode: 'HORIZONTAL',
            primaryAxisSizingMode: 'AUTO',
            counterAxisSizingMode: 'FIXED',
            primaryAxisAlignItems: 'CENTER',
            counterAxisAlignItems: 'CENTER',
            height: MAMF_DEFAULT_PRESET.size.base,
            paddingLeft: MAMF_DEFAULT_PRESET.spacing.base,
            paddingRight: MAMF_DEFAULT_PRESET.spacing.base,
            paddingLeftVar: 'Layout/Base',
            paddingRightVar: 'Layout/Base',
            cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
            cornerRadiusVar: 'Radius/Full',
            fills: [],
            strokes: dsRegistry.getStroke('outline-base', 1),
            strokeWeight: 1,
            children: [
              {
                type: 'TEXT',
                name: 'Label',
                fontFamily: DEFAULT_FONT_FAMILY,
                textStyleName: 'Default/Body/Medium/Bold',
                characters: 'Enable',
                fontStyle: 'Bold',
                fontSize: 14,
                lineHeight: 26,
                fills: dsRegistry.getFill('on-surface'),
              },
            ],
          },
        ],
      });
    }

    return {
      type: 'COMPONENT',
      name: `Variant=${variant}, ShowAction=${showAction}`,
      width: 440,
      layoutMode: 'HORIZONTAL',
      primaryAxisSizingMode: 'FIXED',
      counterAxisSizingMode: 'AUTO',
      primaryAxisAlignItems: 'MIN',
      counterAxisAlignItems: 'MIN',
      itemSpacing: 12,
      itemSpacingVar: 'Layout/Small',
      paddingTop: 16,
      paddingBottom: 16,
      paddingLeft: 16,
      paddingRight: 16,
      paddingTopVar: 'Layout/Base',
      paddingBottomVar: 'Layout/Base',
      paddingLeftVar: 'Layout/Base',
      paddingRightVar: 'Layout/Base',
      cornerRadius: 16,
      cornerRadiusVar: 'Radius/Container/Base',
      fills: dsRegistry.getFill(tok.fill),
      strokes: dsRegistry.getStroke(tok.stroke, 1),
      strokeWeight: 1,
      children,
    };
  };

  const allVariants = Object.keys(variantSpecs) as Array<keyof typeof variantSpecs>;
  const variants: ComponentNodeDef[] = [
    ...allVariants.map((v) => buildAlertVariant(v, 'False')),
    ...allVariants.map((v) => buildAlertVariant(v, 'True')),
  ];

  return {
    name: rootName,
    description:
      'Matches src/components/ui/alert/Alert.tsx 1:1 (shadcn Base Alert -> Icon + AlertContent [AlertTitle, AlertDescription] + optional AlertAction).',
    variants,
  };
}

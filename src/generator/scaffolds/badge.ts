import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';
import { dsRegistry } from '../../audit/registry';

export function getBadgeScaffold(rootName = 'Badge'): ComponentSchemaDef {
  const variantTokens: Record<
    string,
    {
      fill: string;
      text: string;
      stroke?: string;
      circleFill: string;
      circleText: string;
    }
  > = {
    Neutral: {
      fill: 'layer-lower',
      text: 'on-surface',
      circleFill: 'primary',
      circleText: 'on-primary-default',
    },
    Primary: {
      fill: 'primary',
      text: 'on-primary-default',
      circleFill: 'surface',
      circleText: 'primary',
    },
    Subtle: {
      fill: 'primary-subtle',
      text: 'primary',
      circleFill: 'primary',
      circleText: 'on-primary-default',
    },
    Outline: {
      fill: 'surface',
      stroke: 'outline-base',
      text: 'on-surface-subtle',
      circleFill: 'primary',
      circleText: 'on-primary-default',
    },
    Success: {
      fill: 'success-subtle',
      text: 'on-success-subtle',
      circleFill: 'success-default',
      circleText: 'on-success-default',
    },
    Action: {
      fill: 'action-subtle',
      text: 'on-action-subtle',
      circleFill: 'action-default',
      circleText: 'on-action-default',
    },
    Error: {
      fill: 'error-subtle',
      text: 'on-error-subtle',
      circleFill: 'error-default',
      circleText: 'on-error-default',
    },
    Warning: {
      fill: 'warning-subtle',
      text: 'on-warning-subtle',
      circleFill: 'warning-default',
      circleText: 'on-warning-default',
    },
  };

  const sizeSpecs: Record<
    'Small' | 'Medium' | 'Large',
    {
      height: number;
      padX: number;
      padY: number;
      gap: number;
      fontSize: number;
      lineHeight: number;
      fontStyle: string;
      circleSize: number;
      glyphSize: number;
    }
  > = {
    Small: {
      height: 24,
      padX: 10,
      padY: 2,
      gap: 4,
      fontSize: 11,
      lineHeight: 16,
      fontStyle: 'SemiBold',
      circleSize: 14,
      glyphSize: 11,
    },
    Medium: {
      height: 32,
      padX: 12,
      padY: 4,
      gap: 6,
      fontSize: 13,
      lineHeight: 18,
      fontStyle: 'SemiBold',
      circleSize: 16,
      glyphSize: 12,
    },
    Large: {
      height: 40,
      padX: 16,
      padY: 6,
      gap: 8,
      fontSize: 14,
      lineHeight: 20,
      fontStyle: 'Medium',
      circleSize: 20,
      glyphSize: 14,
    },
  };

  const buildBadgeVariant = (
    variant: keyof typeof variantTokens,
    size: 'Small' | 'Medium' | 'Large',
    showLeadingIcon: 'False' | 'True'
  ): ComponentNodeDef => {
    const tok = variantTokens[variant];
    const spec = sizeSpecs[size];
    const children: ComponentNodeDef[] = [];

    if (showLeadingIcon === 'True') {
      children.push({
        type: 'FRAME',
        name: 'LeadingIcon',
        layoutMode: 'HORIZONTAL',
        primaryAxisSizingMode: 'FIXED',
        counterAxisSizingMode: 'FIXED',
        primaryAxisAlignItems: 'CENTER',
        counterAxisAlignItems: 'CENTER',
        width: spec.circleSize,
        height: spec.circleSize,
        cornerRadius: 9999,
        cornerRadiusVar: 'Radius/Full',
        fills: dsRegistry.getFill(tok.circleFill),
        children: [
          {
            type: 'TEXT',
            name: 'IconGlyph',
            characters: '+',
            fontFamily: 'Palanquin Dark',
            fontStyle: 'Bold',
            fontSize: spec.glyphSize,
            lineHeight: spec.glyphSize,
            fills: dsRegistry.getFill(tok.circleText),
          },
        ],
      });
    }

    children.push({
      type: 'TEXT',
      name: 'BadgeLabel',
      characters: String(variant).toUpperCase(),
      fontFamily: 'Palanquin Dark',
      fontStyle: spec.fontStyle,
      fontSize: spec.fontSize,
      lineHeight: spec.lineHeight,
      fills: dsRegistry.getFill(tok.text),
    });

    return {
      type: 'COMPONENT',
      name: `Variant=${String(variant)}, Size=${size}, ShowLeadingIcon=${showLeadingIcon}`,
      layoutMode: 'HORIZONTAL',
      primaryAxisSizingMode: 'AUTO',
      counterAxisSizingMode: 'FIXED',
      primaryAxisAlignItems: 'CENTER',
      counterAxisAlignItems: 'CENTER',
      height: spec.height,
      paddingLeft: spec.padX,
      paddingRight: spec.padX,
      paddingTop: spec.padY,
      paddingBottom: spec.padY,
      itemSpacing: spec.gap,
      cornerRadius: 9999,
      cornerRadiusVar: 'Radius/Full',
      fills: dsRegistry.getFill(tok.fill),
      strokes: tok.stroke ? dsRegistry.getStroke(tok.stroke, 1) : [],
      strokeWeight: tok.stroke ? 1 : 0,
      children,
    };
  };

  const allVariants = Object.keys(variantTokens) as Array<keyof typeof variantTokens>;
  const variants: ComponentNodeDef[] = [
    ...allVariants.map((v) => buildBadgeVariant(v, 'Medium', 'False')),
    ...allVariants.map((v) => buildBadgeVariant(v, 'Medium', 'True')),
    buildBadgeVariant('Neutral', 'Small', 'False'),
    buildBadgeVariant('Neutral', 'Large', 'False'),
    buildBadgeVariant('Primary', 'Small', 'True'),
    buildBadgeVariant('Primary', 'Large', 'True'),
  ];

  return {
    name: rootName,
    description:
      'Matches src/components/ui/badge/Badge.tsx 1:1 (Badge -> [LeadingIcon -> IconGlyph] + BadgeLabel).',
    variants,
  };
}

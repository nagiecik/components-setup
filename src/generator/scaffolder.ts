import { ComponentNodeDef, ComponentSchemaDef } from '../types/generator';
import { dsRegistry } from '../audit/registry';
import { MAMF_BUTTON_SPEC } from './generated/buttonSpec.generated';

const CHEVRON_DOWN_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 9L12 15L18 9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHEVRON_UP_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M18 15L12 9L6 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const DEFAULT_FONT_FAMILY = 'Palanquin';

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
function wrapTagFrame(tagName: string, innerText: ComponentNodeDef): ComponentNodeDef {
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

export function getAccordionScaffold(rootName: string = 'Accordion'): ComponentSchemaDef {
  const buildAccordionItemFrame = (
    name: string,
    isOpen: boolean,
    isHover: boolean,
    isDisabled: boolean,
    questionText: string,
    answerText: string,
    bordered: boolean
  ): ComponentNodeDef => {
    const titleFill = isDisabled
      ? dsRegistry.getFill('on-surface-subtle')
      : isHover
      ? dsRegistry.getFill('primary')
      : dsRegistry.getFill('on-surface');

    const itemChildren: ComponentNodeDef[] = [
      {
        type: 'FRAME',
        name: 'AccordionTrigger',
        layoutMode: 'HORIZONTAL',
        layoutAlign: 'STRETCH',
        primaryAxisSizingMode: 'FIXED',
        counterAxisSizingMode: 'FIXED',
        height: 48,
        primaryAxisAlignItems: 'SPACE_BETWEEN',
        counterAxisAlignItems: 'CENTER',
        itemSpacing: 12,
        itemSpacingVar: 'spacing/base',
        paddingTop: 12,
        paddingBottom: 12,
        paddingTopVar: 'spacing/medium',
        paddingBottomVar: 'spacing/medium',
        cornerRadius: 4,
        cornerRadiusVar: 'radius/small',
        fills: [],
        children: [
          {
            type: 'TEXT',
            name: 'TriggerText',
            fontFamily: DEFAULT_FONT_FAMILY,
            textStyleName: 'default/body/large/bold',
            characters: questionText,
            fontStyle: 'Bold',
            fontSize: 16,
            fills: titleFill,
          },
          {
            type: 'SVG',
            name: 'ChevronIcon',
            svgContent: isOpen ? CHEVRON_UP_SVG : CHEVRON_DOWN_SVG,
            width: 20,
            height: 20,
          },
        ],
      },
    ];

    if (isOpen) {
      itemChildren.push({
        type: 'FRAME',
        name: 'AccordionContent',
        layoutMode: 'VERTICAL',
        layoutAlign: 'STRETCH',
        primaryAxisSizingMode: 'AUTO',
        counterAxisSizingMode: 'AUTO',
        paddingTop: 2,
        paddingBottom: 20,
        paddingTopVar: 'spacing/extra-small',
        paddingBottomVar: 'spacing/large',
        fills: [],
        children: [
          {
            type: 'TEXT',
            name: 'ContentText',
            fontFamily: DEFAULT_FONT_FAMILY,
            textStyleName: 'default/body/medium/regular',
            characters: answerText,
            fontStyle: 'Regular',
            fontSize: 14,
            fills: dsRegistry.getFill('on-surface-subtle'),
          },
        ],
      });
    }

    return {
      type: 'FRAME',
      name,
      layoutMode: 'VERTICAL',
      layoutAlign: 'STRETCH',
      primaryAxisSizingMode: 'AUTO',
      counterAxisSizingMode: 'AUTO',
      paddingLeft: bordered ? 20 : 0,
      paddingRight: bordered ? 20 : 0,
      paddingLeftVar: bordered ? 'spacing/large' : undefined,
      paddingRightVar: bordered ? 'spacing/large' : undefined,
      fills: [],
      strokes: dsRegistry.getStroke('outline-lowest', 1),
      strokeWeight: 1,
      children: itemChildren,
    };
  };

  const buildAccordionVariant = (
    variant: 'Default' | 'Bordered',
    state: 'Open' | 'Closed',
    hover: 'False' | 'True',
    disabled: 'False' | 'True'
  ): ComponentNodeDef => {
    const isBordered = variant === 'Bordered';
    const isOpen = state === 'Open';
    const isHover = hover === 'True';
    const isDisabled = disabled === 'True';

    return {
      type: 'COMPONENT',
      name: `Variant=${variant}, State=${state}, Hover=${hover}, Disabled=${disabled}`,
      width: 448,
      layoutMode: 'VERTICAL',
      primaryAxisSizingMode: 'AUTO',
      counterAxisSizingMode: 'FIXED',
      cornerRadius: isBordered ? 16 : 0,
      cornerRadiusVar: isBordered ? 'radius/container-base' : undefined,
      fills: dsRegistry.getFill('surface'),
      strokes: isBordered ? dsRegistry.getStroke('outline-lower', 1) : [],
      strokeWeight: isBordered ? 1 : 0,
      children: [
        buildAccordionItemFrame(
          'AccordionItem',
          isOpen,
          isHover,
          isDisabled,
          'How does the theme preset work?',
          'Radius, spacing, and hover styles are driven by CSS custom properties so every component adapts automatically across brands.',
          isBordered
        ),
        buildAccordionItemFrame(
          'AccordionItem',
          false,
          false,
          isDisabled,
          'Can I place Accordion inside a Card?',
          'Yes — wrap Accordion inside CardContent for a clean framed FAQ or settings group.',
          isBordered
        ),
      ],
    };
  };

  return {
    name: rootName,
    description:
      'Matches src/components/ui/accordion/Accordion.tsx 1:1 (Accordion -> AccordionItem -> AccordionTrigger [TriggerText, ChevronIcon] + AccordionContent [ContentText]).',
    variants: [
      buildAccordionVariant('Default', 'Open', 'False', 'False'),
      buildAccordionVariant('Default', 'Closed', 'False', 'False'),
      buildAccordionVariant('Default', 'Closed', 'True', 'False'),
      buildAccordionVariant('Default', 'Closed', 'False', 'True'),
      buildAccordionVariant('Bordered', 'Open', 'False', 'False'),
      buildAccordionVariant('Bordered', 'Closed', 'False', 'False'),
    ],
  };
}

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

export function getButtonScaffold(rootName: string = 'Button'): ComponentSchemaDef {
  const spec = MAMF_BUTTON_SPEC;
  const variants: ComponentNodeDef[] = [];

  for (const type of spec.types) {
    const typeStates = spec.typeSpecs[type];
    if (!typeStates) continue;

    for (const size of spec.sizes) {
      const sz = spec.sizeSpecs[size];
      if (!sz) continue;

      for (const state of spec.states) {
        const st = typeStates[state] || typeStates.Default;
        const isHover = state === 'Hover';
        const radius = isHover ? sz.hoverRadius : sz.cornerRadius;
        const radiusVar = isHover ? sz.hoverRadiusVar : sz.cornerRadiusVar;

        variants.push({
          type: 'COMPONENT',
          name: `Variant=${type}, Size=${size}, State=${state}`,
          layoutMode: 'HORIZONTAL',
          primaryAxisSizingMode: 'AUTO',
          counterAxisSizingMode: 'FIXED',
          primaryAxisAlignItems: 'CENTER',
          counterAxisAlignItems: 'CENTER',
          height: sz.height,
          itemSpacing: sz.gap,
          itemSpacingVar: sz.gapVar,
          paddingTop: 0,
          paddingBottom: 0,
          paddingLeft: sz.paddingX,
          paddingRight: sz.paddingX,
          paddingLeftVar: sz.paddingXVar,
          paddingRightVar: sz.paddingXVar,
          cornerRadius: radius,
          cornerRadiusVar: radiusVar,
          fills: st.fillToken && st.fillToken !== 'transparent' ? dsRegistry.getFill(st.fillToken) : [],
          strokes: st.strokeToken ? dsRegistry.getStroke(st.strokeToken, 1) : [],
          strokeWeight: st.strokeToken ? 1 : 0,
          children: [
            {
              type: 'TEXT',
              name: 'ButtonLabel',
              fontFamily: spec.fontFamily,
              textStyleName: sz.textStyleName,
              characters: spec.defaultLabel,
              fontStyle: 'Bold',
              fontSize: sz.fontSize,
              fills: dsRegistry.getFill(st.textToken),
            },
          ],
        });
      }
    }
  }

  return {
    name: rootName,
    description: `Auto-synced at build time from ${spec.sourceFile} (${spec.types.join('/')}, ${spec.sizes.join('/')}, ${spec.states.join('/')}).`,
    variants,
  };
}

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

export function getFieldScaffold(rootName: string = 'Field'): ComponentSchemaDef {
  const buildFieldVariant = (
    orientation: 'Vertical' | 'Horizontal',
    state: 'Default' | 'Error' | 'Disabled',
    showDescription: 'True' | 'False'
  ): ComponentNodeDef => {
    const isHorizontal = orientation === 'Horizontal';
    const isError = state === 'Error';
    const isDisabled = state === 'Disabled';

    const labelFill = isError
      ? dsRegistry.getFill('error-default')
      : isDisabled
        ? dsRegistry.getFill('on-surface-subtle-muted')
        : dsRegistry.getFill('on-surface');
    const descFill = isDisabled
      ? dsRegistry.getFill('on-surface-subtle-muted')
      : dsRegistry.getFill('on-surface-subtle');
    const controlStroke = isError
      ? dsRegistry.getStroke('error-default', 1)
      : dsRegistry.getStroke('outline-base', 1);

    const controlNode: ComponentNodeDef = isHorizontal
      ? {
          type: 'FRAME',
          name: 'FieldControlSlot',
          layoutMode: 'HORIZONTAL',
          primaryAxisSizingMode: 'FIXED',
          counterAxisSizingMode: 'FIXED',
          primaryAxisAlignItems: 'MAX',
          counterAxisAlignItems: 'CENTER',
          width: 44,
          height: 24,
          paddingLeft: 2,
          paddingRight: 2,
          cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
          cornerRadiusVar: 'Radius/Full',
          fills: isDisabled ? dsRegistry.getFill('layer-low') : dsRegistry.getFill('primary'),
          children: [
            {
              type: 'FRAME',
              name: 'Thumb',
              width: 20,
              height: 20,
              cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
              cornerRadiusVar: 'Radius/Full',
              fills: dsRegistry.getFill('surface'),
            },
          ],
        }
      : {
          type: 'FRAME',
          name: 'FieldControlSlot',
          layoutMode: 'HORIZONTAL',
          layoutAlign: 'STRETCH',
          primaryAxisSizingMode: 'FIXED',
          counterAxisSizingMode: 'FIXED',
          counterAxisAlignItems: 'CENTER',
          height: MAMF_DEFAULT_PRESET.size.medium,
          paddingLeft: MAMF_DEFAULT_PRESET.spacing.base,
          paddingRight: MAMF_DEFAULT_PRESET.spacing.base,
          paddingLeftVar: 'Layout/Base',
          paddingRightVar: 'Layout/Base',
          cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
          cornerRadiusVar: 'Radius/Full',
          fills: dsRegistry.getFill('surface'),
          strokes: controlStroke,
          strokeWeight: 1,
          children: [
            {
              type: 'TEXT',
              name: 'Placeholder',
              fontFamily: DEFAULT_FONT_FAMILY,
              textStyleName: 'Default/Body/Medium/Regular',
              characters: isError ? 'admin' : 'Jane Doe',
              fontStyle: 'Regular',
              fontSize: 14,
              lineHeight: 26,
              fills: isError
                ? dsRegistry.getFill('on-error-subtle')
                : dsRegistry.getFill('on-surface-subtle-muted'),
            },
          ],
        };

    if (isHorizontal) {
      const contentChildren: ComponentNodeDef[] = [
        wrapTagFrame('FieldLabel', {
          type: 'TEXT',
          name: 'Text',
          fontFamily: DEFAULT_FONT_FAMILY,
          textStyleName: 'Default/Body/Medium/Bold',
          characters: 'Product updates',
          fontStyle: 'Bold',
          fontSize: 14,
          lineHeight: 26,
          fills: labelFill,
        }),
      ];

      if (showDescription === 'True') {
        contentChildren.push(
          wrapTagFrame(isError ? 'FieldError' : 'FieldDescription', {
            type: 'TEXT',
            name: 'Text',
            fontFamily: DEFAULT_FONT_FAMILY,
            textStyleName: isError ? 'Default/Label/Large/Medium' : 'Default/Label/Large/Regular',
            characters: isError
              ? 'This setting is required before publishing.'
              : 'Receive concise weekly release summaries by email.',
            fontStyle: isError ? 'Medium' : 'Regular',
            fontSize: 12,
            lineHeight: 22,
            fills: isError ? dsRegistry.getFill('error-default') : descFill,
          })
        );
      }

      return {
        type: 'COMPONENT',
        name: `Orientation=${orientation}, State=${state}, ShowDescription=${showDescription}`,
        width: 360,
        layoutMode: 'HORIZONTAL',
        primaryAxisSizingMode: 'FIXED',
        counterAxisSizingMode: 'AUTO',
        primaryAxisAlignItems: 'SPACE_BETWEEN',
        counterAxisAlignItems: 'CENTER',
        itemSpacing: MAMF_DEFAULT_PRESET.spacing.small,
        itemSpacingVar: 'Layout/Small',
        fills: [],
        children: [
          {
            type: 'FRAME',
            name: 'FieldContent',
            layoutMode: 'VERTICAL',
            layoutGrow: 1,
            primaryAxisSizingMode: 'AUTO',
            counterAxisSizingMode: 'FIXED',
            itemSpacing: MAMF_DEFAULT_PRESET.spacing.pico,
            itemSpacingVar: 'Layout/Pico',
            fills: [],
            children: contentChildren,
          },
          controlNode,
        ],
      };
    }

    const verticalChildren: ComponentNodeDef[] = [
      wrapTagFrame('FieldLabel', {
        type: 'TEXT',
        name: 'Text',
        fontFamily: DEFAULT_FONT_FAMILY,
        textStyleName: 'Default/Body/Medium/Bold',
        characters: 'Full name',
        fontStyle: 'Bold',
        fontSize: 14,
        lineHeight: 26,
        fills: labelFill,
      }),
      controlNode,
    ];

    if (showDescription === 'True') {
      verticalChildren.push(
        wrapTagFrame('FieldDescription', {
          type: 'TEXT',
          name: 'Text',
          fontFamily: DEFAULT_FONT_FAMILY,
          textStyleName: 'Default/Label/Large/Regular',
          characters: 'Use your legal name or preferred team display name.',
          fontStyle: 'Regular',
          fontSize: 12,
          lineHeight: 22,
          fills: descFill,
        })
      );
    }

    if (isError) {
      verticalChildren.push(
        wrapTagFrame('FieldError', {
          type: 'TEXT',
          name: 'Text',
          fontFamily: DEFAULT_FONT_FAMILY,
          textStyleName: 'Default/Label/Large/Medium',
          characters: 'Choose another username.',
          fontStyle: 'Medium',
          fontSize: 12,
          lineHeight: 22,
          fills: dsRegistry.getFill('error-default'),
        })
      );
    }

    return {
      type: 'COMPONENT',
      name: `Orientation=${orientation}, State=${state}, ShowDescription=${showDescription}`,
      width: 360,
      layoutMode: 'VERTICAL',
      primaryAxisSizingMode: 'AUTO',
      counterAxisSizingMode: 'FIXED',
      itemSpacing: MAMF_DEFAULT_PRESET.spacing.extraSmall,
      itemSpacingVar: 'Layout/ExtraSmall',
      fills: [],
      children: verticalChildren,
    };
  };

  const variants: ComponentNodeDef[] = [
    buildFieldVariant('Vertical', 'Default', 'True'),
    buildFieldVariant('Vertical', 'Default', 'False'),
    buildFieldVariant('Vertical', 'Error', 'True'),
    buildFieldVariant('Vertical', 'Disabled', 'True'),
    buildFieldVariant('Horizontal', 'Default', 'True'),
    buildFieldVariant('Horizontal', 'Default', 'False'),
    buildFieldVariant('Horizontal', 'Error', 'True'),
    buildFieldVariant('Horizontal', 'Disabled', 'True'),
  ];

  return {
    name: rootName,
    description:
      'Combine labels, controls, descriptions, and validation errors to compose accessible forms (shadcn/ui 1:1 Field using MAMF Default Preset: Light, Spacing Default, Size Default, Radius Full).',
    variants,
  };
}

export function getInputScaffold(rootName: string = 'Input'): ComponentSchemaDef {
  type InputSizeKey = 'Small' | 'Base' | 'Large';
  type InputStateKey = 'Default' | 'Hover' | 'Focus' | 'Filled' | 'Error' | 'ErrorFocus' | 'Disabled';

  const sizeSpecs: Record<
    InputSizeKey,
    {
      height: number;
      heightVar: string;
      padX: number;
      padXVar: string;
      radiusVar: string;
      hoverRadius: number;
      hoverRadiusVar: string;
      textStyle: string;
      fontStyle: 'Regular' | 'Medium';
      fontSize: number;
      lineHeight: number;
    }
  > = {
    Small: {
      height: 44,
      heightVar: 'Size/Base',
      padX: MAMF_DEFAULT_PRESET.spacing.small,
      padXVar: 'Layout/Small',
      radiusVar: 'Radius/Small',
      hoverRadius: 14,
      hoverRadiusVar: 'Radius/Hover/Small',
      textStyle: 'Default/Body/Medium/Medium',
      fontStyle: 'Medium',
      fontSize: 14,
      lineHeight: 26,
    },
    Base: {
      height: 48,
      heightVar: 'Size/Medium',
      padX: MAMF_DEFAULT_PRESET.spacing.base,
      padXVar: 'Layout/Base',
      radiusVar: 'Radius/Base',
      hoverRadius: 16,
      hoverRadiusVar: 'Radius/Hover/Base',
      textStyle: 'Default/Body/Medium/Medium',
      fontStyle: 'Medium',
      fontSize: 14,
      lineHeight: 26,
    },
    Large: {
      height: 56,
      heightVar: 'Size/ExtraLarge',
      padX: MAMF_DEFAULT_PRESET.spacing.medium,
      padXVar: 'Layout/Medium',
      radiusVar: 'Radius/Large',
      hoverRadius: 18,
      hoverRadiusVar: 'Radius/Hover/Large',
      textStyle: 'Default/Body/Large/Regular',
      fontStyle: 'Regular',
      fontSize: 16,
      lineHeight: 28,
    },
  };

  const buildInputVariant = (size: InputSizeKey, state: InputStateKey): ComponentNodeDef => {
    const spec = sizeSpecs[size];
    const isHover = state === 'Hover';
    const isFocus = state === 'Focus' || state === 'ErrorFocus';
    const isError = state === 'Error' || state === 'ErrorFocus';
    const isDisabled = state === 'Disabled';
    const isFilled = state === 'Filled' || state === 'Focus' || isError;

    const fillToken = isDisabled ? 'surface-disabled' : 'surface';
    const strokeToken = isDisabled
      ? 'outline-lower'
      : isError
        ? 'on-error-subtle'
        : isHover || isFocus
          ? 'outline-high'
          : 'outline-base';
    const textToken = isDisabled
      ? 'on-surface-disabled-muted'
      : isError
        ? 'on-error-subtle'
        : isFilled
          ? 'on-surface-subtle'
          : 'on-surface-subtle-muted';
    const labelText = isDisabled
      ? 'Disabled'
      : isError
        ? 'Invalid value'
        : state === 'Focus'
          ? 'Typing...'
          : state === 'Filled'
            ? 'Value'
            : 'Placeholder';

    const width = 280;
    const children: ComponentNodeDef[] = [
      {
        type: 'FRAME',
        name: 'InputContent',
        layoutMode: 'HORIZONTAL',
        layoutGrow: 1,
        primaryAxisSizingMode: 'FIXED',
        counterAxisSizingMode: 'AUTO',
        counterAxisAlignItems: 'CENTER',
        fills: [],
        children: [
          {
            type: 'TEXT',
            name: 'InputContent',
            fontFamily: DEFAULT_FONT_FAMILY,
            textStyleName: spec.textStyle,
            characters: labelText,
            fontStyle: spec.fontStyle,
            fontSize: spec.fontSize,
            lineHeight: spec.lineHeight,
            fills: dsRegistry.getFill(textToken),
          },
        ],
      },
    ];

    if (isFocus) {
      children.push({
        type: 'FRAME',
        name: 'FocusRing',
        layoutPositioning: 'ABSOLUTE',
        x: -4,
        y: -4,
        width: width + 8,
        height: spec.height + 8,
        cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
        cornerRadiusVar: 'Radius/Full',
        fills: [],
        strokes: dsRegistry.getStroke(isError ? 'on-error-disabled' : 'on-action-disabled', 2),
        strokeWeight: 2,
      });
    }

    return {
      type: 'COMPONENT',
      name: `Size=${size}, State=${state}`,
      width,
      height: spec.height,
      heightVar: spec.heightVar,
      layoutMode: 'HORIZONTAL',
      primaryAxisSizingMode: 'FIXED',
      counterAxisSizingMode: 'FIXED',
      counterAxisAlignItems: 'CENTER',
      itemSpacing: MAMF_DEFAULT_PRESET.spacing.small,
      itemSpacingVar: 'Layout/Small',
      paddingLeft: spec.padX,
      paddingRight: spec.padX,
      paddingLeftVar: spec.padXVar,
      paddingRightVar: spec.padXVar,
      cornerRadius: isHover ? spec.hoverRadius : MAMF_DEFAULT_PRESET.radius.pill,
      cornerRadiusVar: isHover ? spec.hoverRadiusVar : spec.radiusVar,
      clipsContent: !isFocus,
      fills: dsRegistry.getFill(fillToken),
      strokes: dsRegistry.getStroke(strokeToken, 1),
      strokeWeight: 1,
      children,
    };
  };

  const sizes: InputSizeKey[] = ['Small', 'Base', 'Large'];
  const states: InputStateKey[] = ['Default', 'Hover', 'Focus', 'Filled', 'Error', 'ErrorFocus', 'Disabled'];
  const variants: ComponentNodeDef[] = [];
  for (const size of sizes) {
    for (const state of states) {
      variants.push(buildInputVariant(size, state));
    }
  }

  return {
    name: rootName,
    description:
      'Matches src/components/ui/input/Input.tsx 1:1 (Small 44px, Base 48px, Large 56px × Default, Hover, Focus, Filled, Error, ErrorFocus, Disabled with concentric FocusRing).',
    variants,
  };
}

export function getSwitchScaffold(rootName: string = 'Switch'): ComponentSchemaDef {
  type SwitchSizeKey = 'Small' | 'Base' | 'Large';
  type SwitchCheckedKey = 'False' | 'True';
  type SwitchStateKey = 'Default' | 'Hover' | 'Focus' | 'Disabled';

  const sizeSpecs: Record<
    SwitchSizeKey,
    {
      width: number;
      widthVar?: string;
      height: number;
      heightVar?: string;
      thumbSize: number;
      thumbSizeVar?: string;
      padding: number;
      paddingVar: string;
    }
  > = {
    Small: {
      width: 40,
      widthVar: 'Constant/40',
      height: 20,
      heightVar: 'Constant/20',
      thumbSize: 16,
      thumbSizeVar: 'Constant/16',
      padding: MAMF_DEFAULT_PRESET.spacing.pico,
      paddingVar: 'Layout/Pico',
    },
    Base: {
      width: 44,
      widthVar: 'Size/Base',
      height: 24,
      heightVar: 'Constant/24',
      thumbSize: 20,
      thumbSizeVar: 'Constant/20',
      padding: MAMF_DEFAULT_PRESET.spacing.pico,
      paddingVar: 'Layout/Pico',
    },
    Large: {
      width: 48,
      widthVar: 'Size/Medium',
      height: 28,
      heightVar: 'Constant/28',
      thumbSize: 24,
      thumbSizeVar: 'Constant/24',
      padding: MAMF_DEFAULT_PRESET.spacing.pico,
      paddingVar: 'Layout/Pico',
    },
  };

  const buildSwitchVariant = (
    size: SwitchSizeKey,
    checked: SwitchCheckedKey,
    state: SwitchStateKey
  ): ComponentNodeDef => {
    const spec = sizeSpecs[size];
    const isChecked = checked === 'True';
    const isHover = state === 'Hover';
    const isFocus = state === 'Focus';
    const isDisabled = state === 'Disabled';

    const trackFillToken = isDisabled
      ? isChecked
        ? 'primary-disabled'
        : 'surface-disabled'
      : isChecked
        ? isHover
          ? 'primary-hover'
          : 'primary'
        : isHover
          ? 'outline-base'
          : 'outline-low';

    const trackStroke =
      isDisabled && !isChecked ? dsRegistry.getStroke('outline-lower', 1) : [];

    const thumbFillToken =
      isDisabled && !isChecked ? 'on-surface-disabled' : 'surface';

    const children: ComponentNodeDef[] = [
      {
        type: 'FRAME',
        name: 'SwitchThumb',
        width: spec.thumbSize,
        height: spec.thumbSize,
        ...(spec.thumbSizeVar ? { widthVar: spec.thumbSizeVar, heightVar: spec.thumbSizeVar } : {}),
        cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
        cornerRadiusVar: 'Radius/Full',
        fills: dsRegistry.getFill(thumbFillToken),
      },
    ];

    if (isFocus) {
      children.push({
        type: 'FRAME',
        name: 'FocusRing',
        layoutPositioning: 'ABSOLUTE',
        x: -4,
        y: -4,
        width: spec.width + 8,
        height: spec.height + 8,
        cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
        cornerRadiusVar: 'Radius/Full',
        fills: [],
        strokes: dsRegistry.getStroke('on-action-disabled', 2),
        strokeWeight: 2,
      });
    }

    return {
      type: 'COMPONENT',
      name: `Size=${size}, Checked=${checked}, State=${state}`,
      width: spec.width,
      height: spec.height,
      ...(spec.widthVar ? { widthVar: spec.widthVar } : {}),
      ...(spec.heightVar ? { heightVar: spec.heightVar } : {}),
      layoutMode: 'HORIZONTAL',
      primaryAxisSizingMode: 'FIXED',
      counterAxisSizingMode: 'FIXED',
      primaryAxisAlignItems: isChecked ? 'MAX' : 'MIN',
      counterAxisAlignItems: 'CENTER',
      paddingTop: spec.padding,
      paddingRight: spec.padding,
      paddingBottom: spec.padding,
      paddingLeft: spec.padding,
      paddingTopVar: spec.paddingVar,
      paddingRightVar: spec.paddingVar,
      paddingBottomVar: spec.paddingVar,
      paddingLeftVar: spec.paddingVar,
      cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
      cornerRadiusVar: 'Radius/Full',
      clipsContent: !isFocus,
      fills: dsRegistry.getFill(trackFillToken),
      strokes: trackStroke,
      strokeWeight: trackStroke.length > 0 ? 1 : 0,
      children,
    };
  };

  const sizes: SwitchSizeKey[] = ['Small', 'Base', 'Large'];
  const checkedValues: SwitchCheckedKey[] = ['False', 'True'];
  const states: SwitchStateKey[] = ['Default', 'Hover', 'Focus', 'Disabled'];
  const variants: ComponentNodeDef[] = [];
  for (const size of sizes) {
    for (const checked of checkedValues) {
      for (const state of states) {
        variants.push(buildSwitchVariant(size, checked, state));
      }
    }
  }

  return {
    name: rootName,
    description:
      'The Switch component set provides a toggle control for binary on/off settings across forms, toolbars, and preference panels. Includes Small, Base, and Large sizes across Checked (False/True) and Default, Hover, Focus (with concentric FocusRing), and Disabled states.',
    variants,
  };
}

export function getAlertDialogScaffold(rootName: string = 'AlertDialog'): ComponentSchemaDef {
  type AlertDialogSizeKey = 'Base' | 'Small';
  type AlertDialogVariantKey = 'Default' | 'Destructive';
  type AlertDialogMediaKey = 'False' | 'True';

  const buildVariant = (
    size: AlertDialogSizeKey,
    variant: AlertDialogVariantKey,
    showMedia: AlertDialogMediaKey
  ): ComponentNodeDef => {
    const isSmall = size === 'Small';
    const isDestructive = variant === 'Destructive';
    const hasMedia = showMedia === 'True';
    const width = isSmall ? 360 : 480;

    const headerChildren: ComponentNodeDef[] = [];

    if (hasMedia) {
      headerChildren.push({
        type: 'FRAME',
        name: 'AlertDialogMedia',
        width: 48,
        height: 48,
        widthVar: 'Size/Medium',
        heightVar: 'Size/Medium',
        layoutMode: 'HORIZONTAL',
        primaryAxisSizingMode: 'FIXED',
        counterAxisSizingMode: 'FIXED',
        primaryAxisAlignItems: 'CENTER',
        counterAxisAlignItems: 'CENTER',
        cornerRadius: MAMF_DEFAULT_PRESET.radius.containerBase,
        cornerRadiusVar: 'Radius/Container/Base',
        fills: dsRegistry.getFill(isDestructive ? 'error-subtle' : 'layer-low'),
        children: [
          {
            type: 'TEXT',
            name: 'Icon',
            fontFamily: 'Material Symbols Rounded',
            textStyleName: 'Icon/24/Light',
            characters: isDestructive ? 'delete' : 'info',
            fontStyle: 'Light',
            fontSize: 24,
            lineHeight: 24,
            fills: dsRegistry.getFill(isDestructive ? 'error-default' : 'on-surface'),
          },
        ],
      });
    }

    headerChildren.push(
      wrapTagFrame('AlertDialogTitle', {
        type: 'TEXT',
        name: 'Text',
        fontFamily: DEFAULT_FONT_FAMILY,
        textStyleName: 'Default/Title/Medium/Bold',
        characters: isDestructive ? 'Delete workspace?' : 'Are you absolutely sure?',
        fontStyle: 'Bold',
        fontSize: 20,
        lineHeight: 32,
        textAlignHorizontal: isSmall ? 'CENTER' : 'LEFT',
        layoutAlign: 'STRETCH',
        fills: dsRegistry.getFill('on-surface'),
      }),
      wrapTagFrame('AlertDialogDescription', {
        type: 'TEXT',
        name: 'Text',
        fontFamily: DEFAULT_FONT_FAMILY,
        textStyleName: 'Default/Body/Medium/Regular',
        characters: isDestructive
          ? 'This action cannot be undone. This will permanently remove your data from our servers.'
          : 'This action requires confirmation before continuing with the requested change.',
        fontStyle: 'Regular',
        fontSize: 14,
        lineHeight: 26,
        textAlignHorizontal: isSmall ? 'CENTER' : 'LEFT',
        layoutAlign: 'STRETCH',
        fills: dsRegistry.getFill('on-surface-subtle'),
      })
    );

    const cancelButton: ComponentNodeDef = {
      type: 'FRAME',
      name: 'AlertDialogCancel',
      height: 48,
      heightVar: 'Size/Medium',
      layoutMode: 'HORIZONTAL',
      primaryAxisSizingMode: isSmall ? 'FIXED' : 'AUTO',
      counterAxisSizingMode: 'FIXED',
      ...(isSmall ? { layoutGrow: 1 } : {}),
      primaryAxisAlignItems: 'CENTER',
      counterAxisAlignItems: 'CENTER',
      paddingLeft: MAMF_DEFAULT_PRESET.spacing.medium,
      paddingRight: MAMF_DEFAULT_PRESET.spacing.medium,
      paddingLeftVar: 'Layout/Medium',
      paddingRightVar: 'Layout/Medium',
      cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
      cornerRadiusVar: 'Radius/Base',
      fills: [],
      strokes: dsRegistry.getStroke('outline-base', 1),
      strokeWeight: 1,
      children: [
        {
          type: 'TEXT',
          name: 'Label',
          fontFamily: DEFAULT_FONT_FAMILY,
          textStyleName: 'Default/Body/Large/Medium',
          characters: 'Cancel',
          fontStyle: 'Medium',
          fontSize: 16,
          lineHeight: 28,
          fills: dsRegistry.getFill('on-surface'),
        },
      ],
    };

    const actionButton: ComponentNodeDef = {
      type: 'FRAME',
      name: 'AlertDialogAction',
      height: 48,
      heightVar: 'Size/Medium',
      layoutMode: 'HORIZONTAL',
      primaryAxisSizingMode: isSmall ? 'FIXED' : 'AUTO',
      counterAxisSizingMode: 'FIXED',
      ...(isSmall ? { layoutGrow: 1 } : {}),
      primaryAxisAlignItems: 'CENTER',
      counterAxisAlignItems: 'CENTER',
      paddingLeft: MAMF_DEFAULT_PRESET.spacing.medium,
      paddingRight: MAMF_DEFAULT_PRESET.spacing.medium,
      paddingLeftVar: 'Layout/Medium',
      paddingRightVar: 'Layout/Medium',
      cornerRadius: MAMF_DEFAULT_PRESET.radius.pill,
      cornerRadiusVar: 'Radius/Base',
      fills: dsRegistry.getFill(isDestructive ? 'error-default' : 'primary'),
      children: [
        {
          type: 'TEXT',
          name: 'Label',
          fontFamily: DEFAULT_FONT_FAMILY,
          textStyleName: 'Default/Body/Large/Medium',
          characters: isDestructive ? 'Delete' : 'Continue',
          fontStyle: 'Medium',
          fontSize: 16,
          lineHeight: 28,
          fills: dsRegistry.getFill(isDestructive ? 'on-error-default' : 'on-primary-default'),
        },
      ],
    };

    return {
      type: 'COMPONENT',
      name: `Size=${size}, Variant=${variant}, ShowMedia=${showMedia}`,
      width,
      layoutMode: 'VERTICAL',
      primaryAxisSizingMode: 'AUTO',
      counterAxisSizingMode: 'FIXED',
      itemSpacing: MAMF_DEFAULT_PRESET.spacing.semiLarge,
      itemSpacingVar: 'Layout/SemiLarge',
      paddingTop: MAMF_DEFAULT_PRESET.spacing.semiLarge,
      paddingRight: MAMF_DEFAULT_PRESET.spacing.semiLarge,
      paddingBottom: MAMF_DEFAULT_PRESET.spacing.semiLarge,
      paddingLeft: MAMF_DEFAULT_PRESET.spacing.semiLarge,
      paddingTopVar: 'Layout/SemiLarge',
      paddingRightVar: 'Layout/SemiLarge',
      paddingBottomVar: 'Layout/SemiLarge',
      paddingLeftVar: 'Layout/SemiLarge',
      cornerRadius: MAMF_DEFAULT_PRESET.radius.containerLarge,
      cornerRadiusVar: 'Radius/Container/Large',
      fills: dsRegistry.getFill('surface'),
      strokes: dsRegistry.getStroke('outline-lower', 1),
      strokeWeight: 1,
      effectStyleName: 'Elevation/Bottom/Highest',
      children: [
        {
          type: 'FRAME',
          name: 'AlertDialogHeader',
          layoutMode: 'VERTICAL',
          layoutAlign: 'STRETCH',
          primaryAxisSizingMode: 'AUTO',
          counterAxisSizingMode: 'FIXED',
          counterAxisAlignItems: isSmall ? 'CENTER' : 'MIN',
          itemSpacing: MAMF_DEFAULT_PRESET.spacing.small,
          itemSpacingVar: 'Layout/Small',
          fills: [],
          children: headerChildren,
        },
        {
          type: 'FRAME',
          name: 'AlertDialogFooter',
          layoutMode: 'HORIZONTAL',
          layoutAlign: 'STRETCH',
          primaryAxisSizingMode: 'FIXED',
          counterAxisSizingMode: 'AUTO',
          primaryAxisAlignItems: isSmall ? 'MIN' : 'MAX',
          counterAxisAlignItems: 'CENTER',
          itemSpacing: MAMF_DEFAULT_PRESET.spacing.small,
          itemSpacingVar: 'Layout/Small',
          fills: [],
          children: [cancelButton, actionButton],
        },
      ],
    };
  };

  const sizes: AlertDialogSizeKey[] = ['Base', 'Small'];
  const variantKeys: AlertDialogVariantKey[] = ['Default', 'Destructive'];
  const mediaValues: AlertDialogMediaKey[] = ['False', 'True'];
  const variants: ComponentNodeDef[] = [];

  for (const size of sizes) {
    for (const variant of variantKeys) {
      for (const showMedia of mediaValues) {
        variants.push(buildVariant(size, variant, showMedia));
      }
    }
  }

  return {
    name: rootName,
    description:
      'The AlertDialog component set provides a modal confirmation dialog that interrupts the user for critical decisions. Includes Base (480px) and Small (360px centered) sizes, Default and Destructive variants, and optional AlertDialogMedia icon slots.',
    variants,
  };
}

export const SCAFFOLDER_PRESETS: Record<string, () => ComponentSchemaDef> = {
  Button: () => getButtonScaffold('Button'),
  Card: () => getCardScaffold('Card'),
  Accordion: () => getAccordionScaffold('Accordion'),
  Badge: () => getBadgeScaffold('Badge'),
  Alert: () => getAlertScaffold('Alert'),
  AlertDialog: () => getAlertDialogScaffold('AlertDialog'),
  Field: () => getFieldScaffold('Field'),
  Input: () => getInputScaffold('Input'),
  Switch: () => getSwitchScaffold('Switch'),
};

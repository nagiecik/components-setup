import { ComponentNodeDef, ComponentSchemaDef } from '../types/generator';
import { dsRegistry } from '../audit/registry';

const CHEVRON_DOWN_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 9L12 15L18 9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHEVRON_UP_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M18 15L12 9L6 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const DEFAULT_FONT_FAMILY = 'Palanquin';

export function getCardScaffold(rootName: string = 'Card'): ComponentSchemaDef {
  const buildCardVariant = (
    size: 'Default' | 'Small',
    interactive: 'False' | 'True'
  ): ComponentNodeDef => {
    const isSmall = size === 'Small';
    const isInteractive = interactive === 'True';
    const pad = isSmall ? 16 : 24;
    const gap = isSmall ? 12 : 20;
    const padVar = isSmall ? 'spacing/medium' : 'spacing/large';

    return {
      type: 'COMPONENT',
      name: `Size=${size}, Interactive=${interactive}`,
      width: 384,
      layoutMode: 'VERTICAL',
      primaryAxisSizingMode: 'AUTO',
      counterAxisSizingMode: 'FIXED',
      itemSpacing: gap,
      itemSpacingVar: padVar,
      paddingTop: pad,
      paddingBottom: pad,
      paddingLeft: 0,
      paddingRight: 0,
      paddingTopVar: padVar,
      paddingBottomVar: padVar,
      cornerRadius: 16,
      cornerRadiusVar: 'radius/container-base',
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
          itemSpacing: 4,
          itemSpacingVar: 'spacing/small',
          paddingLeft: pad,
          paddingRight: pad,
          paddingLeftVar: padVar,
          paddingRightVar: padVar,
          fills: [],
          children: [
            {
              type: 'TEXT',
              name: 'CardTitle',
              fontFamily: DEFAULT_FONT_FAMILY,
              textStyleName: 'default/title/medium/bold',
              characters: 'Design System Card',
              fontStyle: 'Bold',
              fontSize: 18,
              fills: dsRegistry.getFill('on-surface'),
            },
            {
              type: 'TEXT',
              name: 'CardDescription',
              fontFamily: DEFAULT_FONT_FAMILY,
              textStyleName: 'default/body/medium/regular',
              characters: 'Adapts to active radius, spacing, and color tokens.',
              fontStyle: 'Regular',
              fontSize: 14,
              fills: dsRegistry.getFill('on-surface-subtle'),
            },
          ],
        },
        {
          type: 'FRAME',
          name: 'CardContent',
          layoutMode: 'VERTICAL',
          layoutAlign: 'STRETCH',
          primaryAxisSizingMode: 'AUTO',
          counterAxisSizingMode: 'AUTO',
          itemSpacing: 8,
          itemSpacingVar: 'spacing/base',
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
              textStyleName: 'default/body/medium/regular',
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
          paddingTop: 12,
          paddingTopVar: 'spacing/medium',
          paddingLeft: pad,
          paddingRight: pad,
          paddingLeftVar: padVar,
          paddingRightVar: padVar,
          itemSpacing: 8,
          itemSpacingVar: 'spacing/base',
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
                  textStyleName: 'default/body/medium/bold',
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

export const SCAFFOLDER_PRESETS: Record<string, () => ComponentSchemaDef> = {
  Card: () => getCardScaffold('Card'),
  Accordion: () => getAccordionScaffold('Accordion'),
};

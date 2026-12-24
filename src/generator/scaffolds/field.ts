import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';
import { dsRegistry } from '../../audit/registry';
import { MAMF_DEFAULT_PRESET, DEFAULT_FONT_FAMILY, wrapTagFrame } from './shared';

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

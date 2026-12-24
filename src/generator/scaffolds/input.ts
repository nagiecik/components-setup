import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';
import { dsRegistry } from '../../audit/registry';
import { MAMF_DEFAULT_PRESET, DEFAULT_FONT_FAMILY } from './shared';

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

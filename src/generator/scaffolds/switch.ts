import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';
import { dsRegistry } from '../../audit/registry';
import { MAMF_DEFAULT_PRESET } from './shared';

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

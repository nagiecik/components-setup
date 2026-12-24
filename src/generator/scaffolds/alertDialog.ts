import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';
import { dsRegistry } from '../../audit/registry';
import { MAMF_DEFAULT_PRESET, DEFAULT_FONT_FAMILY, wrapTagFrame } from './shared';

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

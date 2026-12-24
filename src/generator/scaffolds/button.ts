import { ComponentNodeDef, ComponentSchemaDef } from '../../types/generator';
import { dsRegistry } from '../../audit/registry';
import { MAMF_BUTTON_SPEC } from '../generated/buttonSpec.generated';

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

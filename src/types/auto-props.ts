export interface TargetPropDef {
  name: string;
  group: 3 | 4 | 5 | 6;
  type: 'BOOLEAN' | 'TEXT' | 'INSTANCE_SWAP' | 'SLOT';
  defaultValue?: boolean | string;
  preferredValues?: any[];
  representativeNode: SceneNode | null;
  bindings: Array<{ node: SceneNode; refType: 'visible' | 'characters' | 'mainComponent' | 'slot' }>;
}

export interface AutoPropsOptions {
  enableText?: boolean;
  enableInstanceSwap?: boolean;
  enableInstanceShow?: boolean;
  enableBoolean?: boolean;
  enableSlotExtract?: boolean;
  enableSlotVisibility?: boolean;
  enableTextVisibility?: boolean;
  enableNestedInstances?: boolean;
  componentSetLayoutMode?: 'VERTICAL' | 'HORIZONTAL';
  disabledInstanceSwapNames?: string[];
  disabledTextNames?: string[];
  instanceSwapDecisions?: Record<string, boolean>;
  instanceShowDecisions?: Record<string, boolean>;
  textVisibilityDecisions?: Record<string, boolean>;
  nestedInstanceDecisions?: Record<string, boolean>;
}


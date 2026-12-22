export type AppNativeModeKey =
  | 'sm'
  | 'md'
  | 'xl'
  | 'xxl'
  | 'androidCompact'
  | 'androidFoldSquare'
  | 'ipadLandscape'
  | 'androidTabletLandscape'
  | 'compactSmall';

export interface AppLayoutVarSpec {
  name: string;
  type?: string;
  oldName: string | string[];
  hidden: boolean;
  scopes: VariableScope[];
  description?: string;
}

export interface AppNativeLayoutModeConfig {
  canonicalName:
    | 'SM'
    | 'MD'
    | 'XL'
    | '2XL'
    | 'ANDROID_COMPACT'
    | 'ANDROID_FOLD_SQUARE'
    | 'IPAD_LANDSCAPE'
    | 'ANDROID_TABLET_LANDSCAPE'
    | 'COMPACT_SMALL';
  name: string;
  oldName: string;
  key: AppNativeModeKey;
  platform: string;
  display: string;
  deviceType: string;
  orientation: string;
  range: string;
  count: number;
  margin: number;
  gutter: number;
  marginSheet: number;
  foldHingeGap: number;
  maxWidth: number;
  maxHeight: number;
  maxElementWidth: number;
  screenRadiusLeading: number;
  screenRadiusTrailing: number;
  deviceGeneral: string;
  breakpoint: 'Compact' | 'Medium' | 'Expanded' | 'Large';
  cardColumns: number;
  maxWidthCard: number;
  maxWidthForm: number;
  minWidthTile: number;
  maxWidthTile: number;
  showLeftNav: boolean;
  showBottomNav: boolean;
  showRightDuoBar: boolean;
  navVariant: string;
  showSupporting: boolean;
  supportingWidth: number;
  isAndroid: boolean;
  safeAreaTop: number;
  safeAreaBottom: number;
  safeAreaTrailing: number;
  paddingTrailing: number;
  paddingTopNoToolbar: number;
  paddingTopFromToolbar: number;
  paddingTopFromToolbarLarge: number;
  paddingBottomFromTabBar: number;
  paddingBottomNoTabBar: number;
  toolbarHeightDefault: number;
  toolbarHeightLarge: number;
  toolbarVariant: 'iPhone' | 'Duo_NoStatus' | 'Duo_WithStatus' | 'iPad' | 'Android_Phone' | 'Android_Large';
}

export const APP_NATIVE_MODE_NAMES: string[] = [
  'Default',
  'Duo Outer Portrait',
  'Duo Inner Portrait',
  'Duo Inner Landscape',
  'Android Compact',
  'Android Fold Square',
  'iPad Landscape',
  'Android Tablet Landscape',
  'Compact Small',
];

export const APP_NATIVE_MODE_ALIASES: Record<string, string[]> = {
  Default: ['SM'],
  'Duo Outer Portrait': ['MD'],
  'Duo Inner Portrait': ['XL'],
  'Duo Inner Landscape': ['2XL', 'XXL'],
  'Android Compact': [],
  'Android Fold Square': ['Android Fold'],
  'iPad Landscape': [],
  'Android Tablet Landscape': [],
  'Compact Small': [],
};

export const APP_NATIVE_OBSOLETE_MODES: string[] = ['duoouterlandscape', 'duoinnersquare'];

export const APP_NATIVE_ORDERED_MODE_KEYS: AppNativeModeKey[] = [
  'sm',
  'md',
  'xl',
  'xxl',
  'androidCompact',
  'androidFoldSquare',
  'ipadLandscape',
  'androidTabletLandscape',
  'compactSmall',
];

export const APP_NATIVE_DEPRECATED_VARS: string[] = [
  'Display',
  'DeviceType',
  'Orientation',
  'Visibility/Default',
  'Visibility/Duo',
  'Visibility/Duo Outer Portrait',
  'Visibility/Duo Outer Landscape',
  'Visibility/Duo Inner Portrait',
  'Visibility/Duo Inner Landscape',
  'Visibility/Duo Inner Square',
  'MaxWidth/System',
  'MaxWidth/Content',
  'MaxHeight/Element/Overlay',
  'Padding/Top/From/StatusBar',
  'Padding/Top/BrandHeader',
  'Padding/Top/In/Toolbar',
  'Padding/Top/In/AppBar',
  'Padding/Leading',
  'SafeArea/Leading',
  'Radius/Screen/TopLeft',
  'Radius/Screen/TopRight',
  'Radius/Screen/BottomRight',
  'Radius/Screen/BottomLeft',
  'Radius/Content/TopLeft',
  'Radius/Content/TopRight',
  'Radius/Content/BottomRight',
  'Radius/Content/BottomLeft',
  'Screen/Radius/TopLeft',
  'Screen/Radius/TopRight',
  'Screen/Radius/BottomRight',
  'Screen/Radius/BottomLeft',
  'State/IsCompactHeight',
  'State/IsIphone',
  'State/IsDuo',
  'State/IsFoldedInner',
  'State/IsFoldedInnerPortrait',
  'State/IsFoldedInnerLandscape',
  'State/CameraPunchout',
  'State/VerticalBar',
  'Pane/ShowDetail',
  'Fold/HingeGutter',
  'Toolbar/CollapseThreshold',
  'Toolbar/ScrolledSurface',
  'Toolbar/InitialVariant',
  'Toolbar/ScrolledVariant',
  'Header/CollapseThreshold',
  'Header/ScrolledSurface',
];

export const APP_NATIVE_EXTRA_VAR_SPECS: AppLayoutVarSpec[] = [
  // A. Grid & Spacing (paired with base Columns, Gutter, Margin)
  {
    name: 'Margin/Sheet',
    type: 'FLOAT',
    oldName: ['margin/sheet', 'Margin/Sheet'],
    hidden: false,
    scopes: ['GAP'],
    description: 'Horizontal margin inside bottom sheets and modal sheets.',
  },
  {
    name: 'Fold/HingeGap',
    type: 'FLOAT',
    oldName: ['fold/hingeGap', 'Fold/HingeGap'],
    hidden: false,
    scopes: ['GAP'],
    description: 'Resolved horizontal gap (max of Gutter and hinge clearance) for Auto Layout.',
  },

  // B. Viewport & Bezel (paired with base MaxWidth/Screen, MaxHeight/Screen)
  {
    name: 'Screen/Radius/Leading',
    type: 'FLOAT',
    oldName: ['screen/radius/leading', 'Screen/Radius/Leading'],
    hidden: false,
    scopes: ['CORNER_RADIUS'],
    description: 'Leading (TopLeft & BottomLeft) corner radius of the root viewport screen frame.',
  },
  {
    name: 'Screen/Radius/Trailing',
    type: 'FLOAT',
    oldName: ['screen/radius/trailing', 'Screen/Radius/Trailing'],
    hidden: false,
    scopes: ['CORNER_RADIUS'],
    description: 'Trailing (TopRight & BottomRight) corner radius of the root viewport screen frame.',
  },
  {
    name: 'Device/Bezel',
    type: 'STRING',
    oldName: ['device/bezel', 'Device/Bezel'],
    hidden: false,
    scopes: ['ALL_SCOPES'],
    description: 'Device bezel component variant name matching the active layout mode.',
  },
  {
    name: 'Device/General',
    type: 'STRING',
    oldName: ['device/general', 'Device/General'],
    hidden: false,
    scopes: ['ALL_SCOPES'],
    description: 'General device family category (Default, Duo, iPad, Android).',
  },

  // C. Adaptive Content Constraints (paired with base MinWidth/Element)
  {
    name: 'Layout/Breakpoint',
    type: 'STRING',
    oldName: ['layout/breakpoint', 'Layout/Breakpoint'],
    hidden: false,
    scopes: ['ALL_SCOPES'],
    description: 'Adaptive breakpoint size class (Compact, Medium, Expanded).',
  },
  {
    name: 'Grid/CardColumns',
    type: 'FLOAT',
    oldName: ['grid/cardColumns', 'Grid/CardColumns'],
    hidden: false,
    scopes: [],
    description: 'Adaptive card grid column count (keeps foldables even across hinge).',
  },
  {
    name: 'MaxWidth/Card',
    type: 'FLOAT',
    oldName: ['maxWidth/card', 'MaxWidth/Card'],
    hidden: false,
    scopes: ['WIDTH_HEIGHT'],
    description: 'Single-column card ceiling per mode (hinge-safe on foldables).',
  },
  {
    name: 'MaxWidth/Form',
    type: 'FLOAT',
    oldName: ['maxWidth/form', 'MaxWidth/Form'],
    hidden: false,
    scopes: ['WIDTH_HEIGHT'],
    description: 'Upper width constraint for forms across viewports.',
  },
  {
    name: 'MinWidth/Tile',
    type: 'FLOAT',
    oldName: ['minWidth/tile', 'MinWidth/Tile'],
    hidden: false,
    scopes: ['WIDTH_HEIGHT'],
    description: 'Minimum tile width for compact multi-column Auto Layout Wrap grids.',
  },
  {
    name: 'MaxWidth/Tile',
    type: 'FLOAT',
    oldName: ['maxWidth/tile', 'MaxWidth/Tile'],
    hidden: false,
    scopes: ['WIDTH_HEIGHT'],
    description: 'Single-tile width ceiling for compact multi-column Auto Layout Wrap grids.',
  },

  // D. Universal App_Shell & Panes
  {
    name: 'Shell/ShowLeftNav',
    type: 'BOOLEAN',
    oldName: ['shell/showLeftNav', 'Shell/ShowLeftNav'],
    hidden: false,
    scopes: ['ALL_SCOPES'],
    description: 'Shows left-side navigation sidebar/drawer on tablet layouts.',
  },
  {
    name: 'Shell/ShowBottomNav',
    type: 'BOOLEAN',
    oldName: ['shell/showBottomNav', 'Shell/ShowBottomNav'],
    hidden: false,
    scopes: ['ALL_SCOPES'],
    description: 'Shows bottom navigation bar on phones and portrait/square foldables.',
  },
  {
    name: 'Shell/ShowRightDuoBar',
    type: 'BOOLEAN',
    oldName: ['shell/showRightDuoBar', 'Shell/ShowRightDuoBar'],
    hidden: false,
    scopes: ['ALL_SCOPES'],
    description: 'Shows floating right-edge vertical system bar on Duo Outer Portrait & Inner Landscape.',
  },
  {
    name: 'Nav/Variant',
    type: 'STRING',
    oldName: ['nav/variant', 'Nav/Variant'],
    hidden: false,
    scopes: ['ALL_SCOPES'],
    description: 'Navigation chrome variant (BottomBar, DuoVerticalBar, iPadSidebar, M3_NavBar, M3_NavDrawer).',
  },
  {
    name: 'Pane/ShowSupporting',
    type: 'BOOLEAN',
    oldName: ['pane/showSupporting', 'Pane/ShowSupporting'],
    hidden: false,
    scopes: ['ALL_SCOPES'],
    description: 'Whether a side supporting pane is shown alongside primary content.',
  },
  {
    name: 'Pane/ShowInlineSummary',
    type: 'BOOLEAN',
    oldName: ['pane/showInlineSummary', 'Pane/ShowInlineSummary', 'pane/showStickyBar', 'Pane/ShowStickyBar'],
    hidden: false,
    scopes: ['ALL_SCOPES'],
    description: 'Inverse of Pane/ShowSupporting — controls inline summary visibility at bottom of scroll.',
  },
  {
    name: 'Pane/SupportingWidth',
    type: 'FLOAT',
    oldName: ['pane/supportingWidth', 'Pane/SupportingWidth'],
    hidden: false,
    scopes: ['WIDTH_HEIGHT'],
    description: 'Width of the side supporting pane (aligned to hinge on foldables).',
  },
  {
    name: 'State/IsAndroid',
    type: 'BOOLEAN',
    oldName: ['state/isAndroid', 'State/IsAndroid'],
    hidden: false,
    scopes: ['ALL_SCOPES'],
    description: 'True on Android Material 3 modes.',
  },

  // E. Safe Areas, Edge Paddings & Native Toolbars
  {
    name: 'SafeArea/Top',
    type: 'FLOAT',
    oldName: ['safeArea/top', 'SafeArea/Top'],
    hidden: false,
    scopes: ['GAP'],
    description: 'Top safe area inset.',
  },
  {
    name: 'SafeArea/Bottom',
    type: 'FLOAT',
    oldName: ['safeArea/bottom', 'SafeArea/Bottom'],
    hidden: false,
    scopes: ['GAP'],
    description: 'Bottom safe area inset.',
  },
  {
    name: 'SafeArea/Trailing',
    type: 'FLOAT',
    oldName: ['safeArea/trailing', 'SafeArea/Trailing'],
    hidden: false,
    scopes: ['GAP'],
    description: 'Trailing safe area inset (84pt Duo vertical bar).',
  },
  {
    name: 'Padding/Trailing',
    type: 'FLOAT',
    oldName: ['padding/trailing', 'Padding/Trailing'],
    hidden: false,
    scopes: ['GAP'],
    description: 'Resolved trailing horizontal edge padding (max of safe area and margin).',
  },
  {
    name: 'Padding/Top/NoToolbar',
    type: 'FLOAT',
    oldName: [
      'padding/top/noToolbar',
      'Padding/Top/NoToolbar',
      'padding/top/noAppBar',
      'Padding/Top/NoAppBar',
      'padding/top/noAppbar',
      'Padding/Top/NoAppbar',
    ],
    hidden: false,
    scopes: ['GAP'],
    description: 'Top content padding on screens without a toolbar.',
  },
  {
    name: 'Padding/Top/From/Toolbar',
    type: 'FLOAT',
    oldName: [
      'padding/top/from/toolbar',
      'Padding/Top/From/Toolbar',
      'padding/top/from/appBar',
      'Padding/Top/From/AppBar',
      'padding/top/from/appbar',
      'Padding/Top/From/Appbar',
      'padding/top/appbar',
      'Padding/Top/Appbar',
      'padding/top/appBar',
      'Padding/Top/AppBar',
      'padding/screen/appbar',
      'Padding/Screen/Appbar',
      'padding/screen/appBar',
      'Padding/Screen/AppBar',
    ],
    hidden: false,
    scopes: ['GAP'],
    description: 'Top padding offset below the default scrolled toolbar.',
  },
  {
    name: 'Padding/Top/From/ToolbarLarge',
    type: 'FLOAT',
    oldName: ['padding/top/from/toolbarLarge', 'Padding/Top/From/ToolbarLarge'],
    hidden: false,
    scopes: ['GAP'],
    description: 'Top padding offset below the initial large toolbar at scroll y = 0.',
  },
  {
    name: 'Padding/Bottom/From/TabBar',
    type: 'FLOAT',
    oldName: ['padding/bottom/from/tabBar', 'Padding/Bottom/From/TabBar', 'padding/bottom/from/tabbar', 'Padding/Bottom/From/Tabbar'],
    hidden: false,
    scopes: ['GAP'],
    description: 'Bottom clearance padding for scrollable content above bottom navigation bars.',
  },
  {
    name: 'Padding/Bottom/NoTabBar',
    type: 'FLOAT',
    oldName: ['padding/bottom/noTabBar', 'Padding/Bottom/NoTabBar', 'padding/bottom/noTabbar', 'Padding/Bottom/NoTabbar'],
    hidden: false,
    scopes: ['GAP'],
    description: 'Bottom clearance padding for flow screens without a bottom tab bar.',
  },
  {
    name: 'Toolbar/Height/Default',
    type: 'FLOAT',
    oldName: ['toolbar/height/default', 'Toolbar/Height/Default', 'header/nativeBarHeight', 'Header/NativeBarHeight'],
    hidden: false,
    scopes: ['WIDTH_HEIGHT'],
    description: 'Height of the default scrolled toolbar.',
  },
  {
    name: 'Toolbar/Height/Large',
    type: 'FLOAT',
    oldName: ['toolbar/height/large', 'Toolbar/Height/Large', 'toolbar/height/compactLarge', 'Toolbar/Height/CompactLarge'],
    hidden: false,
    scopes: ['WIDTH_HEIGHT'],
    description: 'Height of the initial large toolbar before scroll.',
  },
  {
    name: 'Toolbar/Variant',
    type: 'STRING',
    oldName: ['toolbar/variant', 'Toolbar/Variant'],
    hidden: false,
    scopes: ['ALL_SCOPES'],
    description: 'System/TopToolbar variant selector (iPhone, Duo_NoStatus, Duo_WithStatus, iPad, Android_Phone, Android_Large).',
  },
];

export function getAppNativeLayoutConfigs(
  appDefaultWidth: number,
  appDefaultHeight: number,
  appMargin: number
): AppNativeLayoutModeConfig[] {
  return [
    {
      canonicalName: 'SM',
      name: 'Default',
      oldName: 'sm',
      key: 'sm',
      platform: 'Mobile',
      display: 'Default',
      deviceType: 'Default',
      orientation: 'Default',
      range: `${appDefaultWidth} x ${appDefaultHeight}`,
      count: 4,
      margin: appMargin,
      gutter: 16,
      marginSheet: 16,
      foldHingeGap: 16,
      maxWidth: appDefaultWidth,
      maxHeight: appDefaultHeight,
      maxElementWidth: appDefaultWidth - 2 * appMargin,
      screenRadiusLeading: 48,
      screenRadiusTrailing: 48,
      deviceGeneral: 'Default',
      breakpoint: 'Compact',
      cardColumns: 1,
      maxWidthCard: 370,
      maxWidthForm: 370,
      minWidthTile: 140,
      maxWidthTile: 177,
      showLeftNav: false,
      showBottomNav: true,
      showRightDuoBar: false,
      navVariant: 'BottomBar',
      showSupporting: false,
      supportingWidth: 360,
      isAndroid: false,
      safeAreaTop: 62,
      safeAreaBottom: 34,
      safeAreaTrailing: 0,
      paddingTrailing: 16,
      paddingTopNoToolbar: 78,
      paddingTopFromToolbar: 116,
      paddingTopFromToolbarLarge: 116,
      paddingBottomFromTabBar: 104,
      paddingBottomNoTabBar: 34,
      toolbarHeightDefault: 54,
      toolbarHeightLarge: 54,
      toolbarVariant: 'iPhone',
    },
    {
      canonicalName: 'MD',
      name: 'Duo Outer Portrait',
      oldName: 'md',
      key: 'md',
      platform: 'Tablet',
      display: 'Outer',
      deviceType: 'Duo',
      orientation: 'Portrait',
      range: '466 x 678',
      count: 4,
      margin: 20,
      gutter: 16,
      marginSheet: 16,
      foldHingeGap: 16,
      maxWidth: 466,
      maxHeight: 678,
      maxElementWidth: 362,
      screenRadiusLeading: 6,
      screenRadiusTrailing: 40,
      deviceGeneral: 'Duo',
      breakpoint: 'Compact',
      cardColumns: 1,
      maxWidthCard: 362,
      maxWidthForm: 362,
      minWidthTile: 140,
      maxWidthTile: 173,
      showLeftNav: false,
      showBottomNav: false,
      showRightDuoBar: true,
      navVariant: 'DuoVerticalBar',
      showSupporting: false,
      supportingWidth: 360,
      isAndroid: false,
      safeAreaTop: 0,
      safeAreaBottom: 0,
      safeAreaTrailing: 84,
      paddingTrailing: 84,
      paddingTopNoToolbar: 20,
      paddingTopFromToolbar: 84,
      paddingTopFromToolbarLarge: 84,
      paddingBottomFromTabBar: 20,
      paddingBottomNoTabBar: 20,
      toolbarHeightDefault: 84,
      toolbarHeightLarge: 84,
      toolbarVariant: 'Duo_NoStatus',
    },
    {
      canonicalName: 'XL',
      name: 'Duo Inner Portrait',
      oldName: 'xl',
      key: 'xl',
      platform: 'Desktop',
      display: 'Inner',
      deviceType: 'Duo',
      orientation: 'Portrait',
      range: '669 x 951',
      count: 8,
      margin: 20,
      gutter: 16,
      marginSheet: 20,
      foldHingeGap: 24,
      maxWidth: 669,
      maxHeight: 951,
      maxElementWidth: 520,
      screenRadiusLeading: 40,
      screenRadiusTrailing: 40,
      deviceGeneral: 'Duo',
      breakpoint: 'Medium',
      cardColumns: 2,
      maxWidthCard: 520,
      maxWidthForm: 520,
      minWidthTile: 140,
      maxWidthTile: 162,
      showLeftNav: false,
      showBottomNav: true,
      showRightDuoBar: false,
      navVariant: 'BottomBar',
      showSupporting: false,
      supportingWidth: 360,
      isAndroid: false,
      safeAreaTop: 84,
      safeAreaBottom: 34,
      safeAreaTrailing: 0,
      paddingTrailing: 20,
      paddingTopNoToolbar: 84,
      paddingTopFromToolbar: 84,
      paddingTopFromToolbarLarge: 84,
      paddingBottomFromTabBar: 104,
      paddingBottomNoTabBar: 34,
      toolbarHeightDefault: 84,
      toolbarHeightLarge: 84,
      toolbarVariant: 'Duo_WithStatus',
    },
    {
      canonicalName: '2XL',
      name: 'Duo Inner Landscape',
      oldName: '2xl',
      key: 'xxl',
      platform: 'Desktop',
      display: 'Inner',
      deviceType: 'Duo',
      orientation: 'Landscape',
      range: '951 x 669',
      count: 12,
      margin: 20,
      gutter: 16,
      marginSheet: 20,
      foldHingeGap: 24,
      maxWidth: 951,
      maxHeight: 669,
      maxElementWidth: 560,
      screenRadiusLeading: 40,
      screenRadiusTrailing: 40,
      deviceGeneral: 'Duo',
      breakpoint: 'Expanded',
      cardColumns: 2,
      maxWidthCard: 443,
      maxWidthForm: 560,
      minWidthTile: 180,
      maxWidthTile: 213,
      showLeftNav: false,
      showBottomNav: false,
      showRightDuoBar: true,
      navVariant: 'DuoVerticalBar',
      showSupporting: true,
      supportingWidth: 379,
      isAndroid: false,
      safeAreaTop: 0,
      safeAreaBottom: 0,
      safeAreaTrailing: 84,
      paddingTrailing: 84,
      paddingTopNoToolbar: 20,
      paddingTopFromToolbar: 84,
      paddingTopFromToolbarLarge: 84,
      paddingBottomFromTabBar: 20,
      paddingBottomNoTabBar: 20,
      toolbarHeightDefault: 84,
      toolbarHeightLarge: 84,
      toolbarVariant: 'Duo_NoStatus',
    },
    {
      canonicalName: 'ANDROID_COMPACT',
      name: 'Android Compact',
      oldName: 'androidCompact',
      key: 'androidCompact',
      platform: 'Mobile',
      display: 'Default',
      deviceType: 'Android',
      orientation: 'Portrait',
      range: '412 x 915',
      count: 4,
      margin: appMargin,
      gutter: 16,
      marginSheet: 16,
      foldHingeGap: 16,
      maxWidth: 412,
      maxHeight: 915,
      maxElementWidth: 380,
      screenRadiusLeading: 28,
      screenRadiusTrailing: 28,
      deviceGeneral: 'Android',
      breakpoint: 'Compact',
      cardColumns: 1,
      maxWidthCard: 380,
      maxWidthForm: 380,
      minWidthTile: 140,
      maxWidthTile: 182,
      showLeftNav: false,
      showBottomNav: true,
      showRightDuoBar: false,
      navVariant: 'M3_NavBar',
      showSupporting: false,
      supportingWidth: 360,
      isAndroid: true,
      safeAreaTop: 56,
      safeAreaBottom: 24,
      safeAreaTrailing: 0,
      paddingTrailing: 16,
      paddingTopNoToolbar: 72,
      paddingTopFromToolbar: 108,
      paddingTopFromToolbarLarge: 168,
      paddingBottomFromTabBar: 96,
      paddingBottomNoTabBar: 24,
      toolbarHeightDefault: 52,
      toolbarHeightLarge: 112,
      toolbarVariant: 'Android_Phone',
    },
    {
      canonicalName: 'ANDROID_FOLD_SQUARE',
      name: 'Android Fold Square',
      oldName: 'Android Fold',
      key: 'androidFoldSquare',
      platform: 'Desktop',
      display: 'Inner',
      deviceType: 'AndroidFold',
      orientation: 'Landscape',
      range: '852 x 883',
      count: 12,
      margin: 24,
      gutter: 16,
      marginSheet: 24,
      foldHingeGap: 24,
      maxWidth: 852,
      maxHeight: 883,
      maxElementWidth: 520,
      screenRadiusLeading: 24,
      screenRadiusTrailing: 24,
      deviceGeneral: 'Android',
      breakpoint: 'Expanded',
      cardColumns: 2,
      maxWidthCard: 390,
      maxWidthForm: 520,
      minWidthTile: 140,
      maxWidthTile: 187,
      showLeftNav: true,
      showBottomNav: false,
      showRightDuoBar: false,
      navVariant: 'M3_NavRail',
      showSupporting: true,
      supportingWidth: 390,
      isAndroid: true,
      safeAreaTop: 32,
      safeAreaBottom: 24,
      safeAreaTrailing: 0,
      paddingTrailing: 24,
      paddingTopNoToolbar: 48,
      paddingTopFromToolbar: 96,
      paddingTopFromToolbarLarge: 144,
      paddingBottomFromTabBar: 24,
      paddingBottomNoTabBar: 24,
      toolbarHeightDefault: 64,
      toolbarHeightLarge: 112,
      toolbarVariant: 'Android_Large',
    },
    {
      canonicalName: 'IPAD_LANDSCAPE',
      name: 'iPad Landscape',
      oldName: 'ipadLandscape',
      key: 'ipadLandscape',
      platform: 'Tablet',
      display: 'Default',
      deviceType: 'iPad',
      orientation: 'Landscape',
      range: '1210 x 834',
      count: 12,
      margin: 24,
      gutter: 24,
      marginSheet: 24,
      foldHingeGap: 24,
      maxWidth: 1210,
      maxHeight: 834,
      maxElementWidth: 560,
      screenRadiusLeading: 18,
      screenRadiusTrailing: 18,
      deviceGeneral: 'iPad',
      breakpoint: 'Large',
      cardColumns: 3,
      maxWidthCard: 371,
      maxWidthForm: 560,
      minWidthTile: 160,
      maxWidthTile: 170,
      showLeftNav: false,
      showBottomNav: false,
      showRightDuoBar: false,
      navVariant: 'iPadTopTabBar',
      showSupporting: true,
      supportingWidth: 380,
      isAndroid: false,
      safeAreaTop: 32,
      safeAreaBottom: 20,
      safeAreaTrailing: 0,
      paddingTrailing: 24,
      paddingTopNoToolbar: 48,
      paddingTopFromToolbar: 86,
      paddingTopFromToolbarLarge: 86,
      paddingBottomFromTabBar: 24,
      paddingBottomNoTabBar: 24,
      toolbarHeightDefault: 54,
      toolbarHeightLarge: 54,
      toolbarVariant: 'iPad',
    },
    {
      canonicalName: 'ANDROID_TABLET_LANDSCAPE',
      name: 'Android Tablet Landscape',
      oldName: 'androidTabletLandscape',
      key: 'androidTabletLandscape',
      platform: 'Tablet',
      display: 'Default',
      deviceType: 'AndroidTablet',
      orientation: 'Landscape',
      range: '1280 x 800',
      count: 12,
      margin: 24,
      gutter: 24,
      marginSheet: 24,
      foldHingeGap: 24,
      maxWidth: 1280,
      maxHeight: 800,
      maxElementWidth: 560,
      screenRadiusLeading: 18,
      screenRadiusTrailing: 18,
      deviceGeneral: 'Android',
      breakpoint: 'Large',
      cardColumns: 3,
      maxWidthCard: 368,
      maxWidthForm: 560,
      minWidthTile: 160,
      maxWidthTile: 170,
      showLeftNav: true,
      showBottomNav: false,
      showRightDuoBar: false,
      navVariant: 'M3_NavRail',
      showSupporting: true,
      supportingWidth: 380,
      isAndroid: true,
      safeAreaTop: 24,
      safeAreaBottom: 24,
      safeAreaTrailing: 0,
      paddingTrailing: 24,
      paddingTopNoToolbar: 40,
      paddingTopFromToolbar: 88,
      paddingTopFromToolbarLarge: 136,
      paddingBottomFromTabBar: 24,
      paddingBottomNoTabBar: 24,
      toolbarHeightDefault: 64,
      toolbarHeightLarge: 112,
      toolbarVariant: 'Android_Large',
    },
    {
      canonicalName: 'COMPACT_SMALL',
      name: 'Compact Small',
      oldName: 'compactSmall',
      key: 'compactSmall',
      platform: 'Mobile',
      display: 'Default',
      deviceType: 'Android',
      orientation: 'Portrait',
      range: '360 x 780',
      count: 4,
      margin: 16,
      gutter: 16,
      marginSheet: 16,
      foldHingeGap: 16,
      maxWidth: 360,
      maxHeight: 780,
      maxElementWidth: 328,
      screenRadiusLeading: 24,
      screenRadiusTrailing: 24,
      deviceGeneral: 'Android',
      breakpoint: 'Compact',
      cardColumns: 1,
      maxWidthCard: 328,
      maxWidthForm: 328,
      minWidthTile: 140,
      maxWidthTile: 156,
      showLeftNav: false,
      showBottomNav: true,
      showRightDuoBar: false,
      navVariant: 'M3_NavBar',
      showSupporting: false,
      supportingWidth: 360,
      isAndroid: true,
      safeAreaTop: 32,
      safeAreaBottom: 24,
      safeAreaTrailing: 0,
      paddingTrailing: 16,
      paddingTopNoToolbar: 48,
      paddingTopFromToolbar: 96,
      paddingTopFromToolbarLarge: 144,
      paddingBottomFromTabBar: 96,
      paddingBottomNoTabBar: 24,
      toolbarHeightDefault: 64,
      toolbarHeightLarge: 112,
      toolbarVariant: 'Android_Phone',
    },
  ];
}

export const APP_NATIVE_GRID_DESCRIPTION =
  "Main layout style. Responsive to Frame's layout mode (Default / Duo Outer Portrait / Duo Inner Portrait / Duo Inner Landscape / Android Compact / Android Fold Square / iPad Landscape / Android Tablet Landscape / Compact Small).";

export function populateAppNativeLayoutModeValues(
  layoutVarsMap: Record<string, any>,
  modeId: string,
  appConf: AppNativeLayoutModeConfig,
  smartSetValueForMode: (variable: any, modeId: string, value: any) => void
): void {
  // A. Grid & Spacing
  if (layoutVarsMap['Margin/Sheet']) {
    smartSetValueForMode(layoutVarsMap['Margin/Sheet'], modeId, appConf.marginSheet);
  }
  if (layoutVarsMap['Fold/HingeGap']) {
    smartSetValueForMode(layoutVarsMap['Fold/HingeGap'], modeId, appConf.foldHingeGap);
  }

  // B. Viewport & Bezel
  if (layoutVarsMap['Screen/Radius/Leading']) {
    smartSetValueForMode(layoutVarsMap['Screen/Radius/Leading'], modeId, appConf.screenRadiusLeading);
  }
  if (layoutVarsMap['Screen/Radius/Trailing']) {
    smartSetValueForMode(layoutVarsMap['Screen/Radius/Trailing'], modeId, appConf.screenRadiusTrailing);
  }
  if (layoutVarsMap['Device/Bezel']) {
    smartSetValueForMode(layoutVarsMap['Device/Bezel'], modeId, appConf.name);
  }
  if (layoutVarsMap['Device/General']) {
    smartSetValueForMode(layoutVarsMap['Device/General'], modeId, appConf.deviceGeneral);
  }

  // C. Adaptive Content Constraints
  if (layoutVarsMap['Layout/Breakpoint']) {
    smartSetValueForMode(layoutVarsMap['Layout/Breakpoint'], modeId, appConf.breakpoint);
  }
  if (layoutVarsMap['Grid/CardColumns']) {
    smartSetValueForMode(layoutVarsMap['Grid/CardColumns'], modeId, appConf.cardColumns);
  }
  if (layoutVarsMap['MaxWidth/Card']) {
    smartSetValueForMode(layoutVarsMap['MaxWidth/Card'], modeId, appConf.maxWidthCard);
  }
  if (layoutVarsMap['MaxWidth/Form']) {
    smartSetValueForMode(layoutVarsMap['MaxWidth/Form'], modeId, appConf.maxWidthForm);
  }
  if (layoutVarsMap['MinWidth/Tile']) {
    smartSetValueForMode(layoutVarsMap['MinWidth/Tile'], modeId, appConf.minWidthTile);
  }
  if (layoutVarsMap['MaxWidth/Tile']) {
    smartSetValueForMode(layoutVarsMap['MaxWidth/Tile'], modeId, appConf.maxWidthTile);
  }

  // D. Universal App_Shell & Panes
  if (layoutVarsMap['Shell/ShowLeftNav']) {
    smartSetValueForMode(layoutVarsMap['Shell/ShowLeftNav'], modeId, appConf.showLeftNav);
  }
  if (layoutVarsMap['Shell/ShowBottomNav']) {
    smartSetValueForMode(layoutVarsMap['Shell/ShowBottomNav'], modeId, appConf.showBottomNav);
  }
  if (layoutVarsMap['Shell/ShowRightDuoBar']) {
    smartSetValueForMode(layoutVarsMap['Shell/ShowRightDuoBar'], modeId, appConf.showRightDuoBar);
  }
  if (layoutVarsMap['Nav/Variant']) {
    smartSetValueForMode(layoutVarsMap['Nav/Variant'], modeId, appConf.navVariant);
  }
  if (layoutVarsMap['Pane/ShowSupporting']) {
    smartSetValueForMode(layoutVarsMap['Pane/ShowSupporting'], modeId, appConf.showSupporting);
  }
  if (layoutVarsMap['Pane/ShowInlineSummary']) {
    smartSetValueForMode(layoutVarsMap['Pane/ShowInlineSummary'], modeId, !appConf.showSupporting);
  }
  if (layoutVarsMap['Pane/SupportingWidth']) {
    smartSetValueForMode(layoutVarsMap['Pane/SupportingWidth'], modeId, appConf.supportingWidth);
  }
  if (layoutVarsMap['State/IsAndroid']) {
    smartSetValueForMode(layoutVarsMap['State/IsAndroid'], modeId, appConf.isAndroid);
  }

  // E. Safe Areas, Edge Paddings & Native Toolbars
  if (layoutVarsMap['SafeArea/Top']) {
    smartSetValueForMode(layoutVarsMap['SafeArea/Top'], modeId, appConf.safeAreaTop);
  }
  if (layoutVarsMap['SafeArea/Bottom']) {
    smartSetValueForMode(layoutVarsMap['SafeArea/Bottom'], modeId, appConf.safeAreaBottom);
  }
  if (layoutVarsMap['SafeArea/Trailing']) {
    smartSetValueForMode(layoutVarsMap['SafeArea/Trailing'], modeId, appConf.safeAreaTrailing);
  }
  if (layoutVarsMap['Padding/Trailing']) {
    smartSetValueForMode(layoutVarsMap['Padding/Trailing'], modeId, appConf.paddingTrailing);
  }
  if (layoutVarsMap['Padding/Top/NoToolbar']) {
    smartSetValueForMode(layoutVarsMap['Padding/Top/NoToolbar'], modeId, appConf.paddingTopNoToolbar);
  }
  if (layoutVarsMap['Padding/Top/From/Toolbar']) {
    smartSetValueForMode(layoutVarsMap['Padding/Top/From/Toolbar'], modeId, appConf.paddingTopFromToolbar);
  }
  if (layoutVarsMap['Padding/Top/From/ToolbarLarge']) {
    smartSetValueForMode(layoutVarsMap['Padding/Top/From/ToolbarLarge'], modeId, appConf.paddingTopFromToolbarLarge);
  }
  if (layoutVarsMap['Padding/Bottom/From/TabBar']) {
    smartSetValueForMode(layoutVarsMap['Padding/Bottom/From/TabBar'], modeId, appConf.paddingBottomFromTabBar);
  }
  if (layoutVarsMap['Padding/Bottom/NoTabBar']) {
    smartSetValueForMode(layoutVarsMap['Padding/Bottom/NoTabBar'], modeId, appConf.paddingBottomNoTabBar);
  }
  if (layoutVarsMap['Toolbar/Height/Default']) {
    smartSetValueForMode(layoutVarsMap['Toolbar/Height/Default'], modeId, appConf.toolbarHeightDefault);
  }
  if (layoutVarsMap['Toolbar/Height/Large']) {
    smartSetValueForMode(layoutVarsMap['Toolbar/Height/Large'], modeId, appConf.toolbarHeightLarge);
  }
  if (layoutVarsMap['Toolbar/Variant']) {
    smartSetValueForMode(layoutVarsMap['Toolbar/Variant'], modeId, appConf.toolbarVariant);
  }
}

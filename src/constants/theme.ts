export const colors = {
  bgApp: '#F9F9F9',
  bgCard: '#FFFFFF',
  bgSurface: '#F2F2F7',
  textPrimary: '#1C1C1E',
  textMuted: '#787776',
  textLabel: '#9E9E9E',
  danger: '#C0392B',
  border: 'rgba(60,60,67,0.15)',
  borderLight: 'rgba(60,60,67,0.10)',
  accent: '#007AFF',
  accentSoft: '#EAF3FF',
  dangerSoft: '#FFF1F0',
  star: '#F5A623',
  white: '#FFFFFF',

  // Secondary identity colors for the Tools grid — each tile's icon tint
  // (toolXSoft) pairs with a matching foreground (toolX) so the icon glyph
  // actually matches its own tile instead of every tile sharing one blue
  // icon on top of four different-colored backgrounds.
  toolPurple: '#7C5CFC',
  toolPurpleSoft: '#F3EEFF',
  toolGreen: '#1DA35C',
  toolGreenSoft: '#EAFBF1',
  toolAmber: '#C17D0A',
  toolAmberSoft: '#FFF7E6',
  toolTeal: '#0E8A8A',
  toolTealSoft: '#E6F7F7',

  // Entry-type colors — shared by the amount text, the add-row type toggle,
  // totals, and PDF export, wherever an entry's income/expense sign needs
  // to be visible at a glance.
  income: '#1DA35C',
  incomeSoft: '#EAFBF1',
  expense: '#C0392B',
  expenseSoft: '#FFF1F0',
} as const;

// Reusable elevation presets — a soft, consistent "lift" for primary buttons
// and tappable cards instead of ad-hoc shadow values scattered per screen.
// `elevation` makes these show up on Android; the shadow* fields are for iOS.
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 5,
  },
} as const;

export const typography = {
  sizes: {
    xs: 11,
    sm: 13,
    base: 15,
    md: 17,
    lg: 20,
    xl: 24,
    xxl: 28,
  },
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
} as const;

// Phones get full-width content as always. Past this width (a small/medium
// tablet in portrait, or any foldable/desktop-size window) content is capped
// and centered instead of stretching into unreadably long rows and giant
// controls — apply as `style={[styles.x, layout.content]}` on the outermost
// scroll/list/body container of a screen.
export const layout = {
  content: {
    width: '100%' as const,
    maxWidth: 640,
    alignSelf: 'center' as const,
  },
};

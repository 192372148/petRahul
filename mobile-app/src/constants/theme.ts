/**
 * Stitch "Compassionate Rescue System" Design Tokens
 * Preserved 1:1 from Flutter lib/theme/app_colors.dart & DESIGN.md
 */
export const AppColors = {
  primary: '#00450D',
  onPrimary: '#FFFFFF',
  primaryContainer: '#1B5E20',
  onPrimaryContainer: '#90D689',

  secondary: '#964900',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#FC820C',
  onSecondaryContainer: '#5E2C00',

  tertiary: '#7C000B',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#A70515',
  onTertiaryContainer: '#FFB2AA',

  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#93000A',

  background: '#F4FAFF',
  onBackground: '#111D23',
  surface: '#F4FAFF',
  onSurface: '#111D23',
  surfaceVariant: '#D7E4EC',
  onSurfaceVariant: '#41493E',

  outline: '#717A6D',
  outlineVariant: '#C0C9BB',

  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#E9F6FD',
  surfaceContainer: '#E3F0F8',
  surfaceContainerHigh: '#DDEAF2',
  surfaceContainerHighest: '#D7E4EC',

  inverseSurface: '#263238',
  inverseOnSurface: '#E6F3FB',
  inversePrimary: '#91D78A',

  emergency: '#BA1A1A',
  success: '#4CAF50',
  warning: '#FC820C',
  info: '#5D9BBD',
  textPrimary: '#111D23',
  textSecondary: '#41493E',
  border: '#C0C9BB',
} as const;

export const Spacing = {
  xs: 4,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const colors = {
  darkBlue: '#213458',
  blue: '#33518A',
  gold: '#CC9C40',
  goldDark: '#8A6516',
  goldLight: '#FFCB5C',
  bg: '#F9FAFB',
  bgB2B: '#F0F4FA',
  white: '#FFFFFF',
  textMuted: '#636B78',
  controlBorder: '#7C8592',
  success: '#15803D',
  danger: '#B91C1C',
  warning: '#B45309',
  info: '#3B82F6',
  purple: '#8B5CF6',

  // Neutrals (mockups)
  gray100: '#F3F4F6',
  gray200: '#E5E7EB',
  gray400: '#9CA3AF',
  gray600: '#6B7280',
  gray800: '#1F2937',

  // Tinted backgrounds
  successLight: '#F0FDF4',
  dangerLight: '#FEF2F2',
  warningLight: '#FFFBEB',
  infoLight: '#EFF6FF',
  purpleLight: '#F5F3FF',
} as const;

export type Color = keyof typeof colors;

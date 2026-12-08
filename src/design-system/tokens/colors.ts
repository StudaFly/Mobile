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
} as const;

export type Color = keyof typeof colors;

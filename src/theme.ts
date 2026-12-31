export interface Palette {
  background: string;
  card: string;
  pink: string;
  pinkPressed: string;
  text: string;
  textMuted: string;
  segment: string;
  button: string;
  buttonPressed: string;
  buttonText: string;
  white: string;
  danger: string;
  success: string;
  /** Полупрозрачное «стекло» для ползунков (без нативного Liquid Glass, iOS 18 и ниже). */
  glass: string;
  glassBorder: string;
}

export const lightColors: Palette = {
  background: '#F4F5F7',
  card: '#FFFFFF',
  pink: '#EC1E79',
  pinkPressed: '#C9155F',
  text: '#1B1B1F',
  textMuted: '#8A8A8F',
  segment: '#E3E4E8',
  button: '#E6E7EB',
  buttonPressed: '#D5D7DC',
  buttonText: '#1B1B1F',
  white: '#FFFFFF',
  danger: '#D93025',
  success: '#2E9B5F',
  glass: 'rgba(255, 255, 255, 0.78)',
  glassBorder: 'rgba(255, 255, 255, 0.95)',
};

export const darkColors: Palette = {
  background: '#000000',
  card: '#1C1C1E',
  pink: '#EC1E79',
  pinkPressed: '#C9155F',
  text: '#F2F2F7',
  textMuted: '#8E8E93',
  segment: '#2C2C2E',
  button: '#2C2C2E',
  buttonPressed: '#3A3A3C',
  buttonText: '#F2F2F7',
  white: '#FFFFFF',
  danger: '#FF453A',
  success: '#30D158',
  glass: 'rgba(255, 255, 255, 0.14)',
  glassBorder: 'rgba(255, 255, 255, 0.22)',
};

/** Светлая палитра по умолчанию (для совместимости). */
export const colors = lightColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  card: 24,
  button: 16,
  segment: 4,
  circle: 999,
} as const;

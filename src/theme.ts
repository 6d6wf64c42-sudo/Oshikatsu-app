export const colors = {
  bg: '#F6F0E8',
  frame: '#E7D9CC',
  surface: '#FFFCF8',
  ink: '#241C1A',
  muted: '#7C6E66',
  line: '#E4D5C6',
  accent: '#C5365F',
  accentDark: '#8E2444',
  accentSoft: '#F8E4EB',
  good: '#1F7A62',
  goodSoft: '#E5F3ED',
  white: '#FFFFFF',
};

export const fontNames = {
  regular: 'NotoSansJP_400Regular',
  medium: 'NotoSansJP_500Medium',
  bold: 'NotoSansJP_700Bold',
  display: 'ZenMaruGothic_700Bold',
  displayMedium: 'ZenMaruGothic_500Medium',
} as const;

export type FontWeight = keyof typeof fontNames;

let customFontsEnabled = true;

export function setCustomFontsEnabled(enabled: boolean): void {
  customFontsEnabled = enabled;
}

export function fontFamily(weight: FontWeight): string | undefined {
  return customFontsEnabled ? fontNames[weight] : undefined;
}

export const OSHI_PALETTE = [
  '#C5365F',
  '#E06A2C',
  '#D4A017',
  '#2F8F6B',
  '#2A8A96',
  '#3D6AAD',
  '#6D5BD0',
  '#C44B8A',
  '#8C5A3C',
  '#2C2A32',
] as const;

export const DEFAULT_OSHI_COLOR = OSHI_PALETTE[0];

export function normalizeHexColor(input: string): string | null {
  const match = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(input.trim());
  if (!match) return null;
  let hex = match[1];
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((char) => char + char)
      .join('');
  }
  return `#${hex.toUpperCase()}`;
}

export function softenColor(hex: string, whiteMix = 0.88): string {
  const normalized = normalizeHexColor(hex) ?? DEFAULT_OSHI_COLOR;
  const mix = Math.min(1, Math.max(0, whiteMix));
  const channel = (start: number) => Math.round(start + (255 - start) * mix);
  const red = channel(Number.parseInt(normalized.slice(1, 3), 16));
  const green = channel(Number.parseInt(normalized.slice(3, 5), 16));
  const blue = channel(Number.parseInt(normalized.slice(5, 7), 16));
  const toHex = (value: number) => value.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(red)}${toHex(green)}${toHex(blue)}`;
}

export function textOnColor(hex: string): string {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return '#FFFFFF';
  const red = Number.parseInt(normalized.slice(1, 3), 16);
  const green = Number.parseInt(normalized.slice(3, 5), 16);
  const blue = Number.parseInt(normalized.slice(5, 7), 16);
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.62 ? '#2A2422' : '#FFFFFF';
}

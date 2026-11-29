import { describe, expect, it } from 'vitest';

import { normalizeHexColor, textOnColor } from './color';

describe('colors', () => {
  it('normalizes short and long hex', () => {
    expect(normalizeHexColor('#c36')).toBe('#CC3366');
    expect(normalizeHexColor('c5365f')).toBe('#C5365F');
    expect(normalizeHexColor('red')).toBeNull();
  });

  it('picks readable text on light and dark colors', () => {
    expect(textOnColor('#D4A017')).toBe('#2A2422');
    expect(textOnColor('#2C2A32')).toBe('#FFFFFF');
  });
});

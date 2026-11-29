import { describe, expect, it } from 'vitest';

import { countdownLabel, daysBetween, nextOccurrence, occurrenceInYear, upcomingCountdowns } from './anniversary';

const today = '2026-11-29';

describe('nextOccurrence', () => {
  it('keeps a future one-time date and drops a past one', () => {
    expect(nextOccurrence('2026-12-02', false, today)).toBe('2026-12-02');
    expect(nextOccurrence('2026-11-01', false, today)).toBeNull();
    expect(nextOccurrence('2026-11-29', false, today)).toBe('2026-11-29');
  });

  it('rolls a yearly date into the next year', () => {
    expect(nextOccurrence('2020-01-02', true, '2026-12-30')).toBe('2027-01-02');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(nextOccurrence('2024-03-15', true, today)).toBe('2027-03-15');
  });

  it('uses Feb 28 when a yearly Feb 29 falls in a non-leap year', () => {
    expect(occurrenceInYear(2, 29, 2026)).toBe('2026-02-28');
    expect(occurrenceInYear(2, 29, 2028)).toBe('2028-02-29');
    expect(nextOccurrence('2024-02-29', true, '2026-02-27')).toBe('2026-02-28');
    expect(nextOccurrence('2024-02-29', true, '2026-03-01')).toBe('2027-02-28');
    expect(daysBetween('2026-02-27', '2026-02-28')).toBe(1);
  });
});

describe('upcomingCountdowns', () => {
  it('sorts the nearest dates first and labels the gap', () => {
    const rows = upcomingCountdowns(
      [
        { id: 'later', title: 'ライブ', date: '2027-01-02', repeatsYearly: false },
        { id: 'soon', title: '新譜', date: '2026-12-02', repeatsYearly: false },
        { id: 'past', title: '終了した握手会', date: '2026-01-01', repeatsYearly: false },
        { id: 'birthday', title: '誕生日', date: '1999-12-01', repeatsYearly: true },
      ],
      today,
    );
    expect(rows.map((row) => row.id)).toEqual(['birthday', 'soon', 'later']);
    expect(rows[0]?.daysUntil).toBe(2);
    expect(rows[1]?.daysUntil).toBe(3);
    expect(countdownLabel(0)).toBe('今日');
    expect(countdownLabel(3)).toBe('あと3日');
    expect(countdownLabel(1)).toBe('あと1日');
    expect(rows[0]?.nextDate).toBe('2026-12-01');
  });

  it('respects the limit', () => {
    const rows = upcomingCountdowns(
      [
        { title: 'A', date: '2026-12-01', repeatsYearly: false },
        { title: 'B', date: '2026-12-05', repeatsYearly: false },
      ],
      today,
      1,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.title).toBe('A');
  });
});

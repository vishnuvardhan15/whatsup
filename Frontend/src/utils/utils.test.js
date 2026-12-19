import { describe, expect, it } from 'vitest';
import { buildTimeline } from './timeline';
import { formatDayLabel, formatLastSeen, getInitials, isSameDay } from './format';

const msg = (id, senderId, createdAt) => ({ _id: id, senderId, createdAt, text: 'x' });

describe('buildTimeline', () => {
  it('adds a day separator per day and starts a new group on sender change or a 5-minute gap', () => {
    const now = new Date();
    const at = (minutesAgo) => new Date(now.getTime() - minutesAgo * 60000).toISOString();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60000).toISOString();

    const items = buildTimeline([
      msg('1', 'a', yesterday),
      msg('2', 'a', at(30)), // new day
      msg('3', 'a', at(28)), // same sender, 2 min later -> grouped
      msg('4', 'a', at(10)), // 18 min gap -> new group
      msg('5', 'b', at(9)), // other sender -> new group
    ]);

    const shape = items.map((i) => (i.type === 'day' ? i.label : i.firstOfGroup ? 'NEW' : 'same'));
    expect(shape).toEqual(['Yesterday', 'NEW', 'Today', 'NEW', 'same', 'NEW', 'NEW']);
  });

  it('returns nothing for an empty chat', () => {
    expect(buildTimeline([])).toEqual([]);
  });
});

describe('format helpers', () => {
  it('labels days the way the chat shows them', () => {
    expect(formatDayLabel(new Date())).toBe('Today');
    expect(formatDayLabel(new Date(Date.now() - 24 * 60 * 60000))).toBe('Yesterday');
  });

  it('describes last seen relative to today', () => {
    expect(formatLastSeen(new Date())).toMatch(/^last seen today at /);
    expect(formatLastSeen(new Date(Date.now() - 24 * 60 * 60000))).toMatch(/^last seen yesterday at /);
    expect(formatLastSeen(null)).toBe('');
  });

  it('builds initials for avatars', () => {
    expect(getInitials('Vishnu Vardhan')).toBe('VV');
    expect(getInitials('priya')).toBe('P');
    expect(getInitials('')).toBe('?');
  });

  it('compares calendar days, not 24-hour windows', () => {
    expect(isSameDay('2026-12-18T00:05:00', '2026-12-18T23:55:00')).toBe(true);
    expect(isSameDay('2026-12-17T23:55:00', '2026-12-18T00:05:00')).toBe(false);
  });
});

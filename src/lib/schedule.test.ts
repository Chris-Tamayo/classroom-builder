import { describe, it, expect } from 'vitest';
import { ClassEntry, validateEntry, addMinutesToTime } from '@/types/schedule';
import { layoutOverlaps } from './scheduleLayout';
import { textColorOn, parseHsl } from './color';
import { encodeSchedule, decodeSchedule, sanitizeClass } from './scheduleShare';
import { createStore, loadStore, addPlan, removePlan, renamePlan, setActive, updateActiveClasses, activePlan, nextPlanName, STORAGE_KEY, LEGACY_STORAGE_KEY, MAX_PLANS } from './schedulePlans';
import { buildIcs, googleCalendarUrl, occurrenceDates, defaultSemesterRange, foldLine, countExportable } from './scheduleIcs';
import { computeGeometry, drawSchedule, wrapText, autoHours, autoDays, PRESETS } from './scheduleImage';

const cls = (o: Partial<ClassEntry> & { id: string }): ClassEntry => ({
  name: 'Calc II', days: ['Mon', 'Wed', 'Fri'], startTime: '09:00', endTime: '10:00', color: '220 90% 56%', ...o,
});

describe('validateEntry / time helpers', () => {
  it('rejects bad entries with a message', () => {
    expect(validateEntry({ name: ' ', days: ['Mon'], startTime: '09:00', endTime: '10:00' })).toMatch(/name/i);
    expect(validateEntry({ name: 'A', days: [], startTime: '09:00', endTime: '10:00' })).toMatch(/day/i);
    expect(validateEntry({ name: 'A', days: ['Mon'], startTime: '10:00', endTime: '10:00' })).toMatch(/after/i);
    expect(validateEntry({ name: 'A', days: ['Mon'], startTime: '11:00', endTime: '10:00' })).toMatch(/after/i);
    expect(validateEntry({ name: 'A', days: ['Mon'], startTime: '9:00', endTime: '10:00' })).toMatch(/valid/i);
    expect(validateEntry({ name: 'A', days: ['Mon'], startTime: '09:00', endTime: '10:00' })).toBeNull();
  });
  it('never wraps past midnight', () => {
    expect(addMinutesToTime('09:00', 60)).toBe('10:00');
    expect(addMinutesToTime('23:30', 60)).toBe('23:59');
  });
});

describe('layoutOverlaps', () => {
  it('gives a lone class the full width', () => {
    const m = layoutOverlaps([cls({ id: 'a' })]);
    expect(m.get('a')).toEqual({ col: 0, cols: 1 });
  });
  it('puts overlapping classes side by side', () => {
    const m = layoutOverlaps([cls({ id: 'a', startTime: '09:00', endTime: '10:30' }), cls({ id: 'b', startTime: '10:00', endTime: '11:00' })]);
    expect(m.get('a')).toEqual({ col: 0, cols: 2 });
    expect(m.get('b')).toEqual({ col: 1, cols: 2 });
  });
  it('does not widen back-to-back classes', () => {
    const m = layoutOverlaps([cls({ id: 'a', startTime: '09:00', endTime: '10:00' }), cls({ id: 'b', startTime: '10:00', endTime: '11:00' })]);
    expect(m.get('a')?.cols).toBe(1);
    expect(m.get('b')?.cols).toBe(1);
  });
  it('reuses a free column inside a cluster (A overlaps B and C, B and C do not overlap)', () => {
    const m = layoutOverlaps([
      cls({ id: 'a', startTime: '09:00', endTime: '12:00' }),
      cls({ id: 'b', startTime: '09:00', endTime: '10:00' }),
      cls({ id: 'c', startTime: '10:30', endTime: '11:30' }),
    ]);
    expect(m.get('a')).toEqual({ col: 0, cols: 2 });
    expect(m.get('b')).toEqual({ col: 1, cols: 2 });
    expect(m.get('c')).toEqual({ col: 1, cols: 2 });
  });
  it('treats very short classes as occupying the minimum drawn height', () => {
    const m = layoutOverlaps([cls({ id: 'a', startTime: '09:00', endTime: '09:05' }), cls({ id: 'b', startTime: '09:20', endTime: '10:00' })]);
    expect(m.get('a')?.cols).toBe(2);
  });
  it('handles identical times and empty input', () => {
    const m = layoutOverlaps([cls({ id: 'a' }), cls({ id: 'b' }), cls({ id: 'c' })]);
    expect([...m.values()].every((p) => p.cols === 3)).toBe(true);
    expect(new Set([...m.values()].map((p) => p.col)).size).toBe(3);
    expect(layoutOverlaps([]).size).toBe(0);
  });
});

describe('textColorOn', () => {
  it('uses dark text on light colors and white on dark ones', () => {
    expect(textColorOn('28 100% 72%')).toBe('#111827'); // Peach
    expect(textColorOn('162 63% 55%')).toBe('#111827'); // Mint
    expect(textColorOn('220 90% 56%')).toBe('#ffffff'); // Blue
    expect(textColorOn('220 14% 32%')).toBe('#ffffff'); // Charcoal
  });
  it('falls back safely on junk', () => {
    expect(parseHsl('red')).toBeNull();
    expect(textColorOn('red')).toBe('#ffffff');
  });
});

describe('share codec', () => {
  const sample: ClassEntry[] = [
    cls({ id: '1', name: 'Química orgánica', instructor: 'Dra. Peña', location: 'Edificio B, Aula 3' }),
    cls({ id: '2', name: '数学 & 物理 <b>', days: ['Tue', 'Thu', 'Sun'], startTime: '13:15', endTime: '14:45', color: '350 80% 55%' }),
  ];
  it('round-trips non-Latin text (the old btoa format threw on this)', () => {
    expect(() => btoa(JSON.stringify(sample))).toThrow();
    const back = decodeSchedule(encodeSchedule(sample, 'Plan ñ'));
    expect(back?.name).toBe('Plan ñ');
    expect(back?.classes.map(({ id, ...rest }) => rest)).toEqual(sample.map(({ id, ...rest }) => ({ ...rest, days: rest.days.slice().sort((a, b) => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(a) - ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(b)) })));
  });
  it('produces URL-safe output and gives imported classes new ids', () => {
    const code = encodeSchedule(sample);
    expect(code).toMatch(/^v2\.[A-Za-z0-9_-]+$/);
    expect(decodeSchedule(code)!.classes.every((c) => c.id && !['1', '2'].includes(c.id))).toBe(true);
  });
  it('still opens links made by the old version, including the "+" that URLSearchParams turns into a space', () => {
    const legacy = btoa(JSON.stringify([cls({ id: 'x', name: 'Biology??>>', instructor: '~~~' })]));
    expect(legacy).toContain('+');
    const viaUrl = new URLSearchParams('s=' + legacy).get('s');
    expect(viaUrl).toContain(' ');
    expect(decodeSchedule(viaUrl)?.classes[0].name).toBe('Biology??>>');
    // Every imported class gets a fresh id (regression: index was passed as keepId).
    const two = decodeSchedule(btoa(JSON.stringify([cls({ id: 'x1' }), cls({ id: 'x2' }), cls({ id: 'x3' })])))!;
    expect(two.classes.some((c) => ['x1', 'x2', 'x3'].includes(c.id))).toBe(false);
  });
  it('rejects garbage without throwing', () => {
    for (const bad of [null, undefined, '', 'v2.', 'v2.!!!', 'v2.e30', 'not base64 %%%', btoa('{"a":1}'), btoa('[1,2,3]'), 'x'.repeat(50_000)]) {
      expect(decodeSchedule(bad as string)).toBeNull();
    }
  });
  it('sanitizes hostile fields', () => {
    expect(sanitizeClass({ name: 'A', days: ['Mon', 'Funday'], startTime: '09:00', endTime: '10:00', color: 'red;background:url(x)' })).toMatchObject({ days: ['Mon'], color: '220 90% 56%' });
    expect(sanitizeClass({ name: 'A', days: ['Mon'], startTime: '25:00', endTime: '26:00' })).toBeNull();
    expect(sanitizeClass({ name: 'A', days: ['Mon'], startTime: '10:00', endTime: '09:00' })).toBeNull();
    expect(sanitizeClass({ name: 'x'.repeat(500), days: ['Mon'], startTime: '09:00', endTime: '10:00' })!.name).toHaveLength(80);
    expect(sanitizeClass({ name: 'a\u0000b\nc', days: ['Mon'], startTime: '09:00', endTime: '10:00' })!.name).toBe('a b c');
  });
  it('caps the number of classes', () => {
    const many = Array.from({ length: 100 }, (_, i) => cls({ id: String(i), name: `C${i}` }));
    expect(decodeSchedule(encodeSchedule(many))!.classes).toHaveLength(60);
  });
});

describe('plans store', () => {
  const mem = (init: Record<string, string> = {}) => ({ getItem: (k: string) => init[k] ?? null });
  it('migrates the old single schedule into Plan A', () => {
    const s = loadStore(mem({ [LEGACY_STORAGE_KEY]: JSON.stringify([cls({ id: 'k' })]) }));
    expect(s.plans).toHaveLength(1);
    expect(s.plans[0].name).toBe('Plan A');
    expect(s.plans[0].classes[0]).toMatchObject({ id: 'k', name: 'Calc II' });
  });
  it('survives corrupt storage', () => {
    expect(loadStore(mem({ [STORAGE_KEY]: '{oops' })).plans[0].classes).toEqual([]);
    expect(loadStore(mem({ [STORAGE_KEY]: JSON.stringify({ version: 2, plans: [] }) })).plans).toHaveLength(1);
    expect(loadStore(mem({ [LEGACY_STORAGE_KEY]: '"nope"' })).plans[0].classes).toEqual([]);
  });
  it('drops invalid classes and repairs a bad activeId on load', () => {
    const raw = JSON.stringify({ version: 2, activeId: 'gone', plans: [{ id: 'p1', name: 'Fall', classes: [cls({ id: 'a' }), { name: '' }] }] });
    const s = loadStore(mem({ [STORAGE_KEY]: raw }));
    expect(s.activeId).toBe('p1');
    expect(s.plans[0].classes).toHaveLength(1);
  });
  it('adds copies with fresh ids, activates them, and caps the count', () => {
    let s = createStore([cls({ id: 'a' })]);
    s = addPlan(s, { classes: activePlan(s).classes });
    expect(s.plans.map((p) => p.name)).toEqual(['Plan A', 'Plan B']);
    expect(activePlan(s).name).toBe('Plan B');
    expect(activePlan(s).classes[0].id).not.toBe('a');
    for (let i = 0; i < 10; i++) s = addPlan(s);
    expect(s.plans).toHaveLength(MAX_PLANS);
  });
  it('removes plans, keeps one, renames, switches, edits only the active plan', () => {
    let s = addPlan(createStore(), { name: 'Backup' });
    s = updateActiveClasses(s, (c) => [...c, cls({ id: 'n' })]);
    expect(s.plans[0].classes).toHaveLength(0);
    expect(s.plans[1].classes).toHaveLength(1);
    s = setActive(s, s.plans[0].id);
    s = renamePlan(s, s.plans[0].id, '  Fall 2027 ');
    expect(s.plans[0].name).toBe('Fall 2027');
    expect(renamePlan(s, s.plans[0].id, '   ')).toBe(s);
    s = removePlan(s, s.plans[1].id);
    expect(s.plans).toHaveLength(1);
    s = removePlan(s, s.plans[0].id);
    expect(s.plans).toHaveLength(1);
    expect(nextPlanName([{ id: '1', name: 'Plan A', classes: [] }, { id: '2', name: 'Plan C', classes: [] }])).toBe('Plan B');
  });
});

describe('calendar export', () => {
  const opts = { semesterStart: '2027-01-11', semesterEnd: '2027-01-29', reminderMinutes: 15, now: new Date('2026-12-12T10:00:00Z') }; // Mon -> Fri, 3 weeks
  it('lists the matching weekdays inclusively', () => {
    expect(occurrenceDates('2027-01-11', '2027-01-15', ['Mon', 'Wed', 'Fri'])).toEqual(['2027-01-11', '2027-01-13', '2027-01-15']);
    expect(occurrenceDates('2027-01-12', '2027-01-12', ['Tue'])).toEqual(['2027-01-12']);
    expect(occurrenceDates('2027-01-15', '2027-01-11', ['Mon'])).toEqual([]);
    expect(occurrenceDates('2027-02-31', '2027-03-05', ['Mon'])).toEqual([]);
    expect(occurrenceDates('nope', '2027-03-05', ['Mon'])).toEqual([]);
  });
  it('counts correctly across a DST change', () => {
    // US spring-forward is 2027-03-14; a UTC date walk must not skip or repeat a day.
    expect(occurrenceDates('2027-03-08', '2027-03-19', ['Sun'])).toEqual(['2027-03-14']);
    expect(occurrenceDates('2027-03-01', '2027-03-31', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])).toHaveLength(31);
  });
  it('writes a weekly recurring event starting on the first matching day', () => {
    const ics = buildIcs([cls({ id: 'a', location: 'Hall 2, Rm 4', instructor: 'Dr. Smith; PhD' })], opts);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('DTSTART:20270111T090000\r\n');
    expect(ics).toContain('DTEND:20270111T100000\r\n');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR;COUNT=9\r\n'); // 3 weeks x 3 days
    expect(ics).toContain('SUMMARY:Calc II\r\n');
    expect(ics).toContain('LOCATION:Hall 2\\, Rm 4\r\n');
    expect(ics).toContain('DESCRIPTION:Instructor: Dr. Smith\\; PhD\r\n');
    expect(ics).toContain('TRIGGER:-PT15M\r\n');
    expect(ics).toContain('DTSTAMP:20261212T100000Z\r\n');
    expect(ics).not.toMatch(/[^\r]\n/); // CRLF only
  });
  it('starts a Tue/Thu class on Tuesday even though the term starts Monday, and omits RRULE for a single meeting', () => {
    expect(buildIcs([cls({ id: 'a', days: ['Tue', 'Thu'] })], opts)).toContain('DTSTART:20270112T090000');
    const single = buildIcs([cls({ id: 'a', days: ['Fri'] })], { ...opts, semesterEnd: '2027-01-15' });
    expect(single).toContain('DTSTART:20270115T090000');
    expect(single).not.toContain('RRULE');
  });
  it('skips classes with no date in the term, and omits alarms when disabled', () => {
    const o = { ...opts, semesterEnd: '2027-01-12' };
    expect(countExportable([cls({ id: 'a', days: ['Sat'] }), cls({ id: 'b', days: ['Tue'] })], o)).toBe(1);
    expect(buildIcs([cls({ id: 'a', days: ['Sat'] })], o)).not.toContain('BEGIN:VEVENT');
    expect(buildIcs([cls({ id: 'a' })], { ...opts, reminderMinutes: null })).not.toContain('VALARM');
  });
  it('folds long lines at 75 octets without splitting multi-byte characters', () => {
    const long = 'SUMMARY:' + '数学'.repeat(40);
    const folded = foldLine(long);
    const enc = new TextEncoder();
    for (const [i, part] of folded.split('\r\n').entries()) expect(enc.encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, '')).toBe(long);
    expect(foldLine('SHORT')).toBe('SHORT');
  });
  it('builds a Google Calendar link with the recurrence', () => {
    const url = new URL(googleCalendarUrl(cls({ id: 'a', location: 'Rm 4', instructor: 'Dr. S' }), opts)!);
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('text')).toBe('Calc II');
    expect(url.searchParams.get('dates')).toBe('20270111T090000/20270111T100000');
    expect(url.searchParams.get('recur')).toBe('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR;COUNT=9');
    expect(url.searchParams.get('ctz')).toBeNull();
    expect(googleCalendarUrl(cls({ id: 'a', days: ['Sat'] }), { ...opts, semesterEnd: '2027-01-12' })).toBeNull();
  });
  it('defaults the term to the next Monday and 16 weeks', () => {
    expect(defaultSemesterRange(new Date(2026, 11, 12))).toEqual({ start: '2026-12-14', end: '2027-04-02' }); // Sat -> Mon
    expect(defaultSemesterRange(new Date(2026, 11, 14)).start).toBe('2026-12-14'); // Monday stays
    expect(defaultSemesterRange(new Date(2026, 11, 13)).start).toBe('2026-12-14'); // Sunday -> next day
    expect(new Date(defaultSemesterRange(new Date(2026, 11, 12)).end + 'T00:00:00Z').getUTCDay()).toBe(5);
  });
});

describe('image geometry', () => {
  const classes = [
    cls({ id: 'a', startTime: '09:00', endTime: '10:30' }),
    cls({ id: 'b', startTime: '10:00', endTime: '11:00', days: ['Mon'] }),
    cls({ id: 'c', name: 'Sat lab', days: ['Sat'], startTime: '08:00', endTime: '12:00' }),
  ];
  it('fits hours and days to the content', () => {
    expect(autoHours(classes)).toEqual({ startHour: 8, endHour: 12 });
    expect(autoHours([])).toEqual({ startHour: 8, endHour: 17 });
    expect(autoHours([cls({ id: 'z', startTime: '23:00', endTime: '23:30' })])).toEqual({ startHour: 20, endHour: 24 });
    expect(autoDays(classes)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(autoDays([cls({ id: 'q', days: ['Sun'] })]).at(-1)).toBe('Sun');
  });
  it('keeps every block inside the canvas and inside its day column, and keeps clear of the lock-screen clock', () => {
    for (const preset of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
      const g = computeGeometry({ classes, preset, theme: 'dark', title: 'T' });
      expect(g.width).toBe(PRESETS[preset].width);
      expect(g.blocks.length).toBeGreaterThan(0);
      for (const b of g.blocks) {
        const col = g.days.find((d) => d.day === b.day)!;
        expect(b.x).toBeGreaterThanOrEqual(col.x);
        expect(b.x + b.w).toBeLessThanOrEqual(col.x + col.w + 0.5);
        expect(b.y).toBeGreaterThanOrEqual(g.grid.y - 0.5);
        expect(b.y + b.h).toBeLessThanOrEqual(g.height);
        expect(b.w).toBeGreaterThan(0);
      }
      expect(g.grid.y - g.headerH).toBeGreaterThanOrEqual(g.height * PRESETS[preset].safeTop);
      expect(g.grid.y + g.grid.h).toBeLessThanOrEqual(g.height * (1 - PRESETS[preset].safeBottom) + 1);
    }
  });
  it('draws overlapping classes in separate lanes', () => {
    const g = computeGeometry({ classes, preset: 'share', theme: 'light', title: 'T' });
    const [a, b] = ['a', 'b'].map((id) => g.blocks.find((x) => x.entry.id === id && x.day === 'Mon')!);
    expect(a.x + a.w).toBeLessThanOrEqual(b.x + 0.5);
  });
  it('draws without throwing, including with empty schedules', () => {
    const calls: string[] = [];
    const ctx: any = new Proxy({}, {
      get: (_, k: string) => (k === 'measureText' ? (t: string) => ({ width: t.length * 10 }) : (..._a: unknown[]) => { calls.push(k); }),
      set: () => true,
    });
    for (const list of [classes, []]) drawSchedule(ctx, computeGeometry({ classes: list, preset: 'phone-lock', theme: 'dark', title: 'My schedule' }), { theme: 'dark', title: 'My schedule' });
    expect(calls).toContain('fillText');
    expect(calls).toContain('clip');
  });
  it('wraps and ellipsizes text', () => {
    const m = { measureText: (t: string) => ({ width: t.length * 10 }) } as any;
    expect(wrapText(m, 'Intro to Psychology', 100, 3)).toEqual(['Intro to', 'Psychology']);
    expect(wrapText(m, 'Intro to Organic Chemistry Lab', 100, 2)).toEqual(['Intro to', 'Organic…']);
    // Regression: with one line the cut used to be silent ("Intro to", "10:00 AM – 11:15").
    expect(wrapText(m, 'Intro to Psychology', 100, 1)).toEqual(['Intro to…']);
    expect(wrapText(m, 'Office Hours with Professor', 70, 1)).toEqual(['Office…']);
    expect(wrapText(m, 'Chemistry Lab', 60, 2)).toEqual(['Chemi…', 'Lab']);
    expect(wrapText(m, 'Supercalifragilistic', 80, 1)[0].endsWith('…')).toBe(true);
    expect(wrapText(m, '', 100, 2)).toEqual([]);
  });
});

import { ClassEntry, Day, DAY_INDEX } from '@/types/schedule';

/**
 * Calendar export. One .icalendar file imports into Apple Calendar, Google Calendar, Outlook and
 * basically everything else, so it is the primary path. Each class becomes a single weekly recurring
 * event (RRULE with BYDAY) that runs until the semester end date, rather than dozens of copies.
 *
 * Times are written as "floating" local times (no timezone). Calendars then show the class at
 * 9:00 AM wherever the student's calendar is set, which is what "my class is at 9" means.
 */

export interface CalendarOptions {
  /** First day of the term, YYYY-MM-DD. Classes start on the first matching weekday on or after this. */
  semesterStart: string;
  /** Last day of the term, YYYY-MM-DD (inclusive). */
  semesterEnd: string;
  /** Minutes before each class for a reminder, or null for none. */
  reminderMinutes: number | null;
  calendarName?: string;
  /** Injectable for tests. */
  now?: Date;
}

const BYDAY: Record<Day, string> = { Mon: 'MO', Tue: 'TU', Wed: 'WE', Thu: 'TH', Fri: 'FR', Sat: 'SA', Sun: 'SU' };
const MS_DAY = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const parseDate = (iso: string): number | null => {
  const m = ISO_DATE.exec(iso);
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(t);
  // Reject rollovers like 2027-02-31.
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]) ? t : null;
};

const fmtDate = (t: number): string => new Date(t).toISOString().slice(0, 10);
const compact = (iso: string) => iso.replace(/-/g, '');
const compactTime = (hhmm: string) => hhmm.replace(':', '') + '00';

/** Every date in [start, end] whose weekday is in `days`, as YYYY-MM-DD. Pure UTC date math, so DST never shifts a day. */
export function occurrenceDates(startIso: string, endIso: string, days: Day[]): string[] {
  const s = parseDate(startIso);
  const e = parseDate(endIso);
  if (s === null || e === null || e < s) return [];
  const want = new Set(days.map((d) => DAY_INDEX[d]));
  const out: string[] = [];
  for (let t = s; t <= e; t += MS_DAY) if (want.has(new Date(t).getUTCDay())) out.push(fmtDate(t));
  return out;
}

/** Sensible defaults: the next Monday on or after `today`, running 16 weeks to the Friday after. */
export function defaultSemesterRange(today: Date = new Date()): { start: string; end: string } {
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const dow = new Date(t).getUTCDay();
  const toMonday = (8 - dow) % 7; // 0 when today is Monday
  const start = t + toMonday * MS_DAY;
  const end = start + (16 * 7 - 3) * MS_DAY; // Friday of week 16
  return { start: fmtDate(start), end: fmtDate(end) };
}

const orderedDays = (days: Day[]): Day[] => {
  const mondayFirst: Day[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return mondayFirst.filter((d) => days.includes(d));
};

const rrule = (days: Day[], count: number): string | null =>
  count > 1 ? `FREQ=WEEKLY;BYDAY=${orderedDays(days).map((d) => BYDAY[d]).join(',')};COUNT=${count}` : null;

interface EventPlan {
  firstDate: string;
  count: number;
  rrule: string | null;
}

function planEvent(entry: ClassEntry, opts: CalendarOptions): EventPlan | null {
  const dates = occurrenceDates(opts.semesterStart, opts.semesterEnd, entry.days);
  if (dates.length === 0) return null;
  return { firstDate: dates[0], count: dates.length, rrule: rrule(entry.days, dates.length) };
}

/** RFC 5545 text escaping. */
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Folds a content line to 75 octets without splitting a multi-byte character. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = '';
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > limit) {
      parts.push(cur);
      cur = '';
      bytes = 0;
      limit = 74; // continuation lines start with one space
    }
    cur += ch;
    bytes += b;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function buildIcs(classes: ClassEntry[], opts: CalendarOptions): string {
  const now = opts.now ?? new Date();
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ClassroomBuilder//Class Schedule Maker//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(opts.calendarName ?? 'My Class Schedule')}`,
  ];

  for (const entry of classes) {
    const plan = planEvent(entry, opts);
    if (!plan) continue;
    const details = [entry.instructor ? `Instructor: ${entry.instructor}` : ''].filter(Boolean).join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${entry.id}-${compact(opts.semesterStart)}@classroombuilder.com`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${compact(plan.firstDate)}T${compactTime(entry.startTime)}`,
      `DTEND:${compact(plan.firstDate)}T${compactTime(entry.endTime)}`,
    );
    if (plan.rrule) lines.push(`RRULE:${plan.rrule}`);
    lines.push(`SUMMARY:${esc(entry.name)}`);
    if (entry.location) lines.push(`LOCATION:${esc(entry.location)}`);
    if (details) lines.push(`DESCRIPTION:${esc(details)}`);
    if (opts.reminderMinutes !== null && opts.reminderMinutes >= 0) {
      lines.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${esc(entry.name)}`,
        `TRIGGER:-PT${Math.round(opts.reminderMinutes)}M`,
        'END:VALARM',
      );
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/** How many events would actually be written (classes with no date in the term are skipped). */
export function countExportable(classes: ClassEntry[], opts: CalendarOptions): number {
  return classes.filter((c) => planEvent(c, opts) !== null).length;
}

/**
 * Prefilled "new event" link for Google Calendar: one tab per class, already recurring weekly.
 * No timezone is passed so Google uses the viewer's own calendar timezone.
 */
export function googleCalendarUrl(entry: ClassEntry, opts: CalendarOptions): string | null {
  const plan = planEvent(entry, opts);
  if (!plan) return null;
  const day = compact(plan.firstDate);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: entry.name,
    dates: `${day}T${compactTime(entry.startTime)}/${day}T${compactTime(entry.endTime)}`,
  });
  if (entry.location) params.set('location', entry.location);
  if (entry.instructor) params.set('details', `Instructor: ${entry.instructor}`);
  if (plan.rrule) params.set('recur', `RRULE:${plan.rrule}`);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export const GOOGLE_IMPORT_URL = 'https://calendar.google.com/calendar/u/0/r/settings/export';

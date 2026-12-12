export interface ClassEntry {
  id: string;
  name: string;
  instructor?: string;
  location?: string;
  days: Day[];
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  color: string; // HSL color key
}

export type Day = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export const WEEKDAYS: Day[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
export const ALL_DAYS: Day[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CLASS_COLORS = [
  { name: 'Blue', value: '220 90% 56%' },
  { name: 'Rose', value: '350 80% 55%' },
  { name: 'Emerald', value: '160 84% 39%' },
  { name: 'Amber', value: '38 92% 50%' },
  { name: 'Violet', value: '270 76% 53%' },
  { name: 'Cyan', value: '190 90% 45%' },
  { name: 'Orange', value: '25 95% 53%' },
  { name: 'Teal', value: '174 72% 40%' },
  { name: 'Pink', value: '330 80% 60%' },
  { name: 'Indigo', value: '245 58% 51%' },
  { name: 'Lime', value: '85 70% 42%' },
  { name: 'Red', value: '0 72% 51%' },
  { name: 'Sky', value: '200 95% 48%' },
  { name: 'Fuchsia', value: '292 84% 61%' },
  { name: 'Slate', value: '215 20% 45%' },
  { name: 'Gold', value: '45 93% 47%' },
  { name: 'Coral', value: '16 85% 61%' },
  { name: 'Lavender', value: '260 60% 65%' },
  { name: 'Mint', value: '162 63% 55%' },
  { name: 'Peach', value: '28 100% 72%' },
  { name: 'Berry', value: '328 70% 48%' },
  { name: 'Ocean', value: '205 78% 50%' },
  { name: 'Sage', value: '140 30% 52%' },
  { name: 'Mauve', value: '300 25% 55%' },
  { name: 'Periwinkle', value: '232 77% 66%' },
  { name: 'Cerulean', value: '199 89% 57%' },
  { name: 'Apricot', value: '32 95% 68%' },
  { name: 'Terracotta', value: '14 65% 55%' },
  { name: 'Plum', value: '285 45% 48%' },
  { name: 'Aqua', value: '184 75% 48%' },
  { name: 'Olive', value: '78 45% 42%' },
  { name: 'Charcoal', value: '220 14% 32%' },
] as const;

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${m.toString().padStart(2, '0')} ${ampm}`;
}

export function hasConflict(a: ClassEntry, b: ClassEntry): boolean {
  if (a.id === b.id) return false;
  const sharedDays = a.days.filter(d => b.days.includes(d));
  if (sharedDays.length === 0) return false;
  const aStart = timeToMinutes(a.startTime);
  const aEnd = timeToMinutes(a.endTime);
  const bStart = timeToMinutes(b.startTime);
  const bEnd = timeToMinutes(b.endTime);
  return aStart < bEnd && bStart < aEnd;
}

export const DAY_INDEX: Record<Day, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export const DAY_NAMES: Record<Day, string> = {
  Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday',
};

/** Quick-pick day patterns in the class form. */
export const DAY_PRESETS: { label: string; days: Day[] }[] = [
  { label: 'M W F', days: ['Mon', 'Wed', 'Fri'] },
  { label: 'T Th', days: ['Tue', 'Thu'] },
  { label: 'Every weekday', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] },
];

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const COLOR_RE = /^\d{1,3} \d{1,3}% \d{1,3}%$/;

export function isValidTime(t: unknown): t is string {
  return typeof t === 'string' && TIME_RE.test(t);
}

/** Returns a human-readable problem with the entry, or null when it is valid. */
export function validateEntry(e: Pick<ClassEntry, 'name' | 'days' | 'startTime' | 'endTime'>): string | null {
  if (!e.name.trim()) return 'Give the class a name.';
  if (e.days.length === 0) return 'Pick at least one day.';
  if (!isValidTime(e.startTime) || !isValidTime(e.endTime)) return 'Enter valid start and end times.';
  if (timeToMinutes(e.endTime) <= timeToMinutes(e.startTime)) return 'End time must be after the start time.';
  return null;
}

/** Adds minutes to an HH:mm time, clamped to 23:59 so it never wraps past midnight. */
export function addMinutesToTime(time: string, minutes: number): string {
  const total = Math.min(23 * 60 + 59, Math.max(0, timeToMinutes(time) + minutes));
  return minutesToTime(total);
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

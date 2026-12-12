import { ALL_DAYS, ClassEntry, COLOR_RE, Day, isValidTime, minutesToTime, newId, timeToMinutes } from '@/types/schedule';

/**
 * Share links carry the whole schedule in the URL (no server). The old format was
 * btoa(JSON.stringify(classes)), which throws on any non-Latin-1 text (e.g. "Química", "数学") and
 * grows quickly. The v2 format is compact, UTF-8 safe and URL safe, and everything that is decoded
 * is validated, because anyone can hand-edit a link.
 */

const PREFIX = 'v2.';
export const MAX_CLASSES = 60;
const MAX_TEXT = 80;
const MAX_CODE_LENGTH = 40_000;

interface WireClass {
  n: string;
  i?: string;
  l?: string;
  d: number[];
  s: number;
  e: number;
  c: string;
}
interface Wire {
  v: 2;
  p?: string;
  c: WireClass[];
}

export interface SharedSchedule {
  name?: string;
  classes: ClassEntry[];
}

const toBase64Url = (bytes: Uint8Array): string => {
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (code: string): Uint8Array => {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
};

export function encodeSchedule(classes: ClassEntry[], name?: string): string {
  const wire: Wire = {
    v: 2,
    ...(name ? { p: name.slice(0, MAX_TEXT) } : {}),
    c: classes.slice(0, MAX_CLASSES).map((c) => ({
      n: c.name,
      ...(c.instructor ? { i: c.instructor } : {}),
      ...(c.location ? { l: c.location } : {}),
      d: c.days.map((d) => ALL_DAYS.indexOf(d)),
      s: timeToMinutes(c.startTime),
      e: timeToMinutes(c.endTime),
      c: c.color,
    })),
  };
  return PREFIX + toBase64Url(new TextEncoder().encode(JSON.stringify(wire)));
}

const cleanText = (v: unknown): string | undefined => {
  if (typeof v !== 'string') return undefined;
  // Strip control characters; keep it to a sane length.
  const t = v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_TEXT);
  return t || undefined;
};

/** Validates one class from untrusted input. Returns null if it is unusable. */
export function sanitizeClass(raw: unknown, keepId = false): ClassEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const name = cleanText(r.name);
  const days = Array.isArray(r.days) ? (r.days.filter((d): d is Day => ALL_DAYS.includes(d as Day)) as Day[]) : [];
  const startTime = r.startTime;
  const endTime = r.endTime;
  const color = typeof r.color === 'string' && COLOR_RE.test(r.color) ? r.color : '220 90% 56%';
  if (!name || days.length === 0 || !isValidTime(startTime) || !isValidTime(endTime)) return null;
  if (timeToMinutes(endTime) <= timeToMinutes(startTime)) return null;
  return {
    id: keepId && typeof r.id === 'string' && r.id ? r.id.slice(0, 64) : newId(),
    name,
    instructor: cleanText(r.instructor),
    location: cleanText(r.location),
    days: ALL_DAYS.filter((d) => days.includes(d)),
    startTime,
    endTime,
    color,
  };
}

/** Validates a stored or imported list, dropping unusable rows and duplicate ids. */
export function sanitizeClassList(list: unknown, keepIds = false): ClassEntry[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: ClassEntry[] = [];
  for (const raw of list.slice(0, MAX_CLASSES)) {
    const c = sanitizeClass(raw, keepIds);
    if (!c) continue;
    if (seen.has(c.id)) c.id = newId();
    seen.add(c.id);
    out.push(c);
  }
  return out;
}

const fromWire = (w: WireClass): ClassEntry | null => {
  if (!w || !Array.isArray(w.d) || !Number.isInteger(w.s) || !Number.isInteger(w.e)) return null;
  if (w.s < 0 || w.e > 24 * 60 - 1 || w.s >= 24 * 60) return null;
  return sanitizeClass({
    name: w.n,
    instructor: w.i,
    location: w.l,
    days: w.d.map((i) => ALL_DAYS[i]),
    startTime: minutesToTime(w.s),
    endTime: minutesToTime(w.e),
    color: w.c,
  });
};

/**
 * Decodes the value of the `s` query parameter. Accepts v2 codes and the legacy base64-JSON format.
 * Returns null for anything that is not a usable schedule.
 */
export function decodeSchedule(code: string | null | undefined): SharedSchedule | null {
  if (!code || code.length > MAX_CODE_LENGTH) return null;
  try {
    // A "+" in the legacy format arrives as a space after URLSearchParams decoding.
    const trimmed = code.trim();
    if (trimmed.startsWith(PREFIX)) {
      const wire = JSON.parse(new TextDecoder().decode(fromBase64Url(trimmed.slice(PREFIX.length)))) as Wire;
      if (wire?.v !== 2 || !Array.isArray(wire.c)) return null;
      const classes = wire.c.slice(0, MAX_CLASSES).map(fromWire).filter((c): c is ClassEntry => c !== null);
      return classes.length ? { name: cleanText(wire.p), classes } : null;
    }
    const legacy = JSON.parse(atob(code.replace(/ /g, '+'))) as unknown;
    if (!Array.isArray(legacy)) return null;
    const classes = legacy.slice(0, MAX_CLASSES).map((c) => sanitizeClass(c)).filter((c): c is ClassEntry => c !== null);
    return classes.length ? { classes } : null;
  } catch {
    return null;
  }
}

export function buildShareUrl(origin: string, classes: ClassEntry[], name?: string): string {
  return `${origin}/classroom-schedule-maker?s=${encodeSchedule(classes, name)}`;
}

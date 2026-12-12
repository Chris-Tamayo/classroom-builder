import { ALL_DAYS, ClassEntry, Day, WEEKDAYS, formatTime, timeToMinutes } from '@/types/schedule';
import { layoutOverlaps } from './scheduleLayout';
import { textColorOn } from './color';

export type ImagePreset = 'phone-lock' | 'phone-home' | 'laptop' | 'laptop-hd' | 'share';
export type ImageTheme = 'light' | 'dark';

export interface PresetInfo {
  label: string;
  hint: string;
  width: number;
  height: number;
  /** Fractions of the height kept free for the lock-screen clock / dock so nothing important is covered. */
  safeTop: number;
  safeBottom: number;
  /** Fraction of the width kept free on each side. */
  marginX: number;
  defaultTheme: ImageTheme;
}

export const PRESETS: Record<ImagePreset, PresetInfo> = {
  'phone-lock': {
    label: 'Phone lock screen',
    hint: 'Leaves room for the clock and widgets',
    width: 1179, height: 2556, safeTop: 0.3, safeBottom: 0.1, marginX: 0.05, defaultTheme: 'dark',
  },
  'phone-home': {
    label: 'Phone home screen',
    hint: 'Fills most of the screen',
    width: 1179, height: 2556, safeTop: 0.1, safeBottom: 0.16, marginX: 0.05, defaultTheme: 'dark',
  },
  laptop: {
    label: 'Laptop / Mac (16:10)',
    hint: '2560 × 1600',
    width: 2560, height: 1600, safeTop: 0.07, safeBottom: 0.1, marginX: 0.09, defaultTheme: 'dark',
  },
  'laptop-hd': {
    label: 'Laptop / monitor (16:9)',
    hint: '1920 × 1080',
    width: 1920, height: 1080, safeTop: 0.07, safeBottom: 0.1, marginX: 0.08, defaultTheme: 'dark',
  },
  share: {
    label: 'Image to share or print',
    hint: '2400 × 1800, good for chats and printing',
    width: 2400, height: 1800, safeTop: 0.04, safeBottom: 0.04, marginX: 0.04, defaultTheme: 'light',
  },
};

export interface ImageOptions {
  classes: ClassEntry[];
  preset: ImagePreset;
  theme: ImageTheme;
  title: string;
  /** Defaults to the span of the classes (rounded to whole hours). */
  startHour?: number;
  endHour?: number;
  /** Defaults to Mon–Fri, plus any weekend day that has a class. */
  days?: Day[];
}

export interface BlockGeometry {
  entry: ClassEntry;
  day: Day;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Geometry {
  width: number;
  height: number;
  title: { x: number; y: number; size: number };
  timeColW: number;
  grid: { x: number; y: number; w: number; h: number };
  headerH: number;
  days: { day: Day; x: number; w: number }[];
  hours: { hour: number; y: number }[];
  blocks: BlockGeometry[];
  fontSize: number;
}

export function autoDays(classes: ClassEntry[]): Day[] {
  const used = new Set(classes.flatMap((c) => c.days));
  return ALL_DAYS.filter((d) => WEEKDAYS.includes(d) || used.has(d)).sort(
    (a, b) => (a === 'Sun' ? 7 : ALL_DAYS.indexOf(a)) - (b === 'Sun' ? 7 : ALL_DAYS.indexOf(b)),
  );
}

export function autoHours(classes: ClassEntry[]): { startHour: number; endHour: number } {
  if (classes.length === 0) return { startHour: 8, endHour: 17 };
  const start = Math.min(...classes.map((c) => timeToMinutes(c.startTime)));
  const end = Math.max(...classes.map((c) => timeToMinutes(c.endTime)));
  let startHour = Math.max(0, Math.floor(start / 60));
  let endHour = Math.min(24, Math.ceil(end / 60));
  if (endHour - startHour < 4) endHour = Math.min(24, startHour + 4);
  if (endHour - startHour < 4) startHour = Math.max(0, endHour - 4);
  return { startHour, endHour };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** All the layout maths, with no canvas involved, so it can be unit-tested. */
export function computeGeometry(opts: ImageOptions): Geometry {
  const p = PRESETS[opts.preset];
  const days = opts.days ?? autoDays(opts.classes);
  const auto = autoHours(opts.classes);
  const startHour = opts.startHour ?? auto.startHour;
  const endHour = opts.endHour ?? auto.endHour;

  const left = Math.round(p.width * p.marginX);
  const innerW = p.width - left * 2;
  const top = Math.round(p.height * p.safeTop);
  const bottom = Math.round(p.height * p.safeBottom);
  const innerH = p.height - top - bottom;

  const titleSize = clamp(Math.round(innerW * 0.045), 28, 64);
  const titleBlock = Math.round(titleSize * 1.9);
  const timeColW = Math.round(clamp(innerW * 0.085, 70, 150));
  const headerH = Math.round(clamp(innerW * 0.06, 50, 90));
  const gridW = innerW - timeColW;
  const colW = gridW / days.length;
  const gridY = top + titleBlock + headerH;
  const gridH = Math.max(120, innerH - titleBlock - headerH);
  const hourH = gridH / (endHour - startHour);
  const fontSize = clamp(Math.round(Math.min(colW * 0.11, hourH * 0.26)), 16, 40);

  const dayGeo = days.map((day, i) => ({ day, x: left + timeColW + i * colW, w: colW }));
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => ({
    hour: startHour + i,
    y: gridY + i * hourH,
  }));

  const pad = Math.max(3, Math.round(colW * 0.03));
  const blocks: BlockGeometry[] = [];
  for (const dg of dayGeo) {
    const dayClasses = opts.classes.filter((c) => c.days.includes(dg.day));
    const placed = layoutOverlaps(dayClasses);
    for (const entry of dayClasses) {
      const place = placed.get(entry.id) ?? { col: 0, cols: 1 };
      const s = clamp(timeToMinutes(entry.startTime), startHour * 60, endHour * 60);
      const e = clamp(timeToMinutes(entry.endTime), startHour * 60, endHour * 60);
      if (e <= s) continue;
      const y = gridY + ((s - startHour * 60) / 60) * hourH;
      const h = Math.max(((e - s) / 60) * hourH, fontSize * 1.8);
      const laneW = (dg.w - pad * 2) / place.cols;
      blocks.push({
        entry,
        day: dg.day,
        x: dg.x + pad + place.col * laneW,
        y: y + 2,
        w: laneW - (place.cols > 1 ? 3 : 0),
        h: h - 4,
      });
    }
  }

  return {
    width: p.width,
    height: p.height,
    title: { x: left, y: top + Math.round(titleSize * 1.1), size: titleSize },
    timeColW,
    grid: { x: left + timeColW, y: gridY, w: gridW, h: hourH * (endHour - startHour) },
    headerH,
    days: dayGeo,
    hours,
    blocks,
    fontSize,
  };
}

const THEMES = {
  light: { bg: '#ffffff', fg: '#111827', muted: '#6b7280', line: 'rgba(17,24,39,0.12)', headerBg: 'rgba(17,24,39,0.04)' },
  dark: { bg: '#0b1020', fg: '#f3f4f6', muted: '#9ca3af', line: 'rgba(255,255,255,0.14)', headerBg: 'rgba(255,255,255,0.06)' },
} as const;

const hourLabel = (h: number) => (h === 0 || h === 24 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`);

type Ctx = Pick<
  CanvasRenderingContext2D,
  | 'fillRect' | 'fillText' | 'measureText' | 'beginPath' | 'moveTo' | 'lineTo' | 'stroke' | 'fill' | 'save' | 'restore'
  | 'arcTo' | 'closePath' | 'clip'
> & {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  globalAlpha: number;
};

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/**
 * Word-wraps to at most `maxLines`. If anything is cut, the last line ends with an ellipsis, preferring
 * a word boundary ("Intro to…" rather than "Intro to Ps…"); a single word wider than the line is cut by character.
 */
export function wrapText(ctx: Pick<Ctx, 'measureText'>, text: string, maxWidth: number, maxLines: number): string[] {
  const fits = (str: string) => ctx.measureText(str).width <= maxWidth;
  const cutChars = (str: string) => {
    let t = str;
    while (t.length > 1 && !fits(t + '…')) t = t.slice(0, -1);
    return t + '…';
  };
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (fits(next)) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);

  const out = lines.slice(0, Math.max(1, maxLines));
  const truncated = lines.length > out.length;
  // Oversized single words on lines that are kept.
  for (let i = 0; i < out.length; i++) if (!fits(out[i])) out[i] = cutChars(out[i]);
  if (truncated && out.length) {
    const last = out.length - 1;
    let t = out[last].replace(/…$/, '');
    if (fits(t + '…')) out[last] = t + '…';
    else {
      const sp = t.lastIndexOf(' ');
      out[last] = sp > 0 && fits(t.slice(0, sp) + '…') ? t.slice(0, sp) + '…' : cutChars(t);
    }
  }
  return out;
}

export function drawSchedule(ctx: Ctx, g: Geometry, opts: Pick<ImageOptions, 'theme' | 'title'>): void {
  const t = THEMES[opts.theme];
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, g.width, g.height);

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = t.fg;
  ctx.font = `700 ${g.title.size}px ${FONT}`;
  ctx.fillText(opts.title, g.title.x, g.title.y);

  const headerY = g.grid.y - g.headerH;
  ctx.fillStyle = t.headerBg;
  ctx.fillRect(g.grid.x, headerY, g.grid.w, g.headerH);
  ctx.fillStyle = t.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(g.fontSize * 1.05)}px ${FONT}`;
  for (const d of g.days) ctx.fillText(d.day, d.x + d.w / 2, headerY + g.headerH / 2);

  ctx.strokeStyle = t.line;
  ctx.lineWidth = Math.max(1, Math.round(g.width / 1200));
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = `500 ${Math.round(g.fontSize * 0.8)}px ${FONT}`;
  ctx.fillStyle = t.muted;
  for (const h of g.hours) {
    ctx.beginPath();
    ctx.moveTo(g.grid.x, h.y);
    ctx.lineTo(g.grid.x + g.grid.w, h.y);
    ctx.stroke();
    ctx.fillText(hourLabel(h.hour), g.grid.x - g.fontSize * 0.5, h.y);
  }
  for (const d of g.days) {
    ctx.beginPath();
    ctx.moveTo(d.x, g.grid.y);
    ctx.lineTo(d.x, g.grid.y + g.grid.h);
    ctx.stroke();
  }
  ctx.beginPath();
  const endX = g.grid.x + g.grid.w;
  ctx.moveTo(endX, g.grid.y);
  ctx.lineTo(endX, g.grid.y + g.grid.h);
  ctx.stroke();

  for (const b of g.blocks) {
    const { entry } = b;
    ctx.save();
    ctx.fillStyle = `hsl(${entry.color})`;
    roundRect(ctx, b.x, b.y, b.w, b.h, g.fontSize * 0.45);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(ctx, b.x, b.y, b.w, b.h, g.fontSize * 0.45);
    ctx.clip();
    const ink = textColorOn(entry.color);
    // Narrow lanes (overlapping classes) get smaller text so names stay readable.
    const fs = Math.round(clamp(b.w * 0.14, Math.max(13, g.fontSize * 0.68), g.fontSize));
    const small = Math.round(fs * 0.82);
    const padX = fs * 0.45;
    const padY = fs * 0.4;
    const maxW = b.w - padX * 2;
    const lineH = fs * 1.18;
    const smallH = small * 1.25;
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const room = b.h - padY * 2;
    const reserveTime = room >= lineH + smallH ? smallH : 0;
    const maxNameLines = Math.max(1, Math.min(3, Math.floor((room - reserveTime) / lineH)));
    let y = b.y + padY;
    ctx.font = `700 ${fs}px ${FONT}`;
    for (const line of wrapText(ctx, entry.name, maxW, maxNameLines)) {
      ctx.fillText(line, b.x + padX, y);
      y += lineH;
    }
    ctx.font = `500 ${small}px ${FONT}`;
    const time = `${formatTime(entry.startTime)} – ${formatTime(entry.endTime)}`;
    const timeText = ctx.measureText(time).width <= maxW ? time : formatTime(entry.startTime);
    const extras = [timeText, entry.location, entry.instructor].filter(Boolean) as string[];
    for (const text of extras) {
      if (y + small > b.y + b.h - padY * 0.5) break;
      ctx.fillText(wrapText(ctx, text, maxW, 1)[0] ?? '', b.x + padX, y);
      y += smallH;
    }
    ctx.restore();
  }
}

/** Browser only: renders to an offscreen canvas. */
export function renderScheduleCanvas(opts: ImageOptions): HTMLCanvasElement {
  const g = computeGeometry(opts);
  const canvas = document.createElement('canvas');
  canvas.width = g.width;
  canvas.height = g.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported in this browser');
  drawSchedule(ctx, g, opts);
  return canvas;
}

export const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the image'))), 'image/png'),
  );

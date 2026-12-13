import { useEffect, useMemo, useState } from 'react';
import { Day, ClassEntry, DAY_NAMES, timeToMinutes, formatTime } from '@/types/schedule';
import { layoutOverlaps } from '@/lib/scheduleLayout';
import { textColorOn } from '@/lib/color';
import { cn } from '@/lib/utils';

interface ScheduleGridProps {
  days: Day[];
  classes: ClassEntry[];
  conflicts: Set<string>;
  startHour: number;
  endHour: number;
  onEdit: (entry: ClassEntry) => void;
  onSlotClick?: (day: Day, time: string) => void;
  /** Hides the "now" line, e.g. while rendering for export. */
  hideNow?: boolean;
}

const HOUR_HEIGHT = 64; // px per hour
const MIN_BLOCK_MINUTES = 30;
const JS_DAY: Day[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const hourLabel = (h: number) => (h === 0 || h === 24 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`);

function useNow(enabled: boolean) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!enabled) return;
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, [enabled]);
  return now;
}

export function ScheduleGrid({ days, classes, conflicts, startHour, endHour, onEdit, onSlotClick, hideNow }: ScheduleGridProps) {
  const hours = useMemo(() => Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i), [startHour, endHour]);
  const totalHeight = (endHour - startHour) * HOUR_HEIGHT;
  const now = useNow(!hideNow);
  const today = JS_DAY[now.getDay()];
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const showNow = !hideNow && days.includes(today) && nowMin >= startHour * 60 && nowMin <= endHour * 60;

  const layouts = useMemo(() => {
    const m = new Map<Day, ReturnType<typeof layoutOverlaps>>();
    for (const d of days) m.set(d, layoutOverlaps(classes.filter((c) => c.days.includes(d)), MIN_BLOCK_MINUTES));
    return m;
  }, [days, classes]);

  const handleColumnClick = (day: Day, e: React.MouseEvent<HTMLDivElement>) => {
    if (!onSlotClick) return;
    if ((e.target as HTMLElement).closest('[data-schedule-block]')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const minutes = startHour * 60 + ((e.clientY - rect.top) / HOUR_HEIGHT) * 60;
    // Snap down to the 15 minutes the click landed in, and keep room for a one-hour class.
    const snapped = Math.min(Math.floor(minutes / 15) * 15, 23 * 60);
    const h = Math.floor(snapped / 60);
    const m = snapped % 60;
    onSlotClick(day, `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  };

  const cols = `56px repeat(${days.length}, minmax(${days.length > 5 ? 84 : 96}px, 1fr))`;

  return (
    // overflow-x-auto (not hidden) so narrow phones can scroll the week instead of losing columns.
    <div className="overflow-x-auto rounded-xl border bg-card shadow-sm" aria-label="Weekly class schedule">
      <div className="min-w-max sm:min-w-0">
        <div className="grid border-b bg-muted/30 sticky top-0 z-20" style={{ gridTemplateColumns: cols }}>
          <div className="p-2 border-r" />
          {days.map((day) => (
            <div
              key={day}
              className={cn('p-2 text-center text-sm font-semibold border-r last:border-r-0', !hideNow && day === today && 'text-primary')}
            >
              <abbr title={DAY_NAMES[day]} className="no-underline">{day}</abbr>
            </div>
          ))}
        </div>

        <div className="grid" style={{ gridTemplateColumns: cols }}>
          <div className="relative border-r" style={{ height: totalHeight }}>
            {hours.map((h) => (
              <div
                key={h}
                className="absolute left-0 right-0 px-1.5 text-[11px] text-muted-foreground -translate-y-2 text-right pr-2"
                style={{ top: (h - startHour) * HOUR_HEIGHT }}
              >
                {hourLabel(h)}
              </div>
            ))}
          </div>

          {days.map((day) => {
            const dayClasses = classes.filter((c) => c.days.includes(day));
            const layout = layouts.get(day)!;
            return (
              <div
                key={day}
                className={cn('relative border-r last:border-r-0', onSlotClick && 'cursor-copy')}
                style={{ height: totalHeight }}
                onClick={(e) => handleColumnClick(day, e)}
                title={onSlotClick ? 'Click an empty spot to add a class here' : undefined}
              >
                {hours.map((h) => (
                  <div key={h} className="absolute left-0 right-0 border-t border-border/40" style={{ top: (h - startHour) * HOUR_HEIGHT }} />
                ))}
                {hours.slice(0, -1).map((h) => (
                  <div
                    key={`half-${h}`}
                    className="absolute left-0 right-0 border-t border-dashed border-border/20"
                    style={{ top: (h - startHour) * HOUR_HEIGHT + HOUR_HEIGHT / 2 }}
                  />
                ))}

                {dayClasses.map((entry) => {
                  const s = Math.max(timeToMinutes(entry.startTime), startHour * 60);
                  const e = Math.min(timeToMinutes(entry.endTime), endHour * 60);
                  if (e <= s) return null; // entirely outside the visible hours
                  const top = ((s - startHour * 60) / 60) * HOUR_HEIGHT;
                  const height = Math.max(((e - s) / 60) * HOUR_HEIGHT, (MIN_BLOCK_MINUTES / 60) * HOUR_HEIGHT);
                  const place = layout.get(entry.id) ?? { col: 0, cols: 1 };
                  const width = 100 / place.cols;
                  const ink = textColorOn(entry.color);
                  const compact = height < 44;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      data-schedule-block="true"
                      onClick={() => onEdit(entry)}
                      className={cn(
                        'absolute rounded-md px-1.5 py-1 text-left overflow-hidden shadow-sm transition-[box-shadow,transform] hover:shadow-md hover:z-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 animate-in fade-in-0 zoom-in-95',
                        conflicts.has(entry.id) && 'ring-2 ring-destructive ring-offset-1 ring-offset-card',
                      )}
                      style={{
                        top: top + 1,
                        height: height - 2,
                        left: `calc(${place.col * width}% + 2px)`,
                        width: `calc(${width}% - 4px)`,
                        backgroundColor: `hsl(${entry.color})`,
                        color: ink,
                      }}
                      aria-label={`${entry.name}, ${DAY_NAMES[day]} ${formatTime(entry.startTime)} to ${formatTime(entry.endTime)}${entry.location ? `, ${entry.location}` : ''}${conflicts.has(entry.id) ? ', overlaps another class' : ''}. Edit.`}
                    >
                      <span className={cn('block font-semibold leading-tight', compact ? 'text-[11px] truncate' : 'text-xs line-clamp-2')}>
                        {entry.name}
                      </span>
                      {!compact && (
                        <>
                          <span className="block text-[10px] leading-tight opacity-90 truncate">
                            {formatTime(entry.startTime)} – {formatTime(entry.endTime)}
                          </span>
                          {entry.location && height >= 64 && <span className="block text-[10px] leading-tight opacity-85 truncate">{entry.location}</span>}
                          {entry.instructor && height >= 80 && <span className="block text-[10px] leading-tight opacity-80 truncate">{entry.instructor}</span>}
                        </>
                      )}
                    </button>
                  );
                })}

                {showNow && day === today && (
                  <div
                    className="pointer-events-none absolute left-0 right-0 z-10 border-t-2 border-destructive"
                    style={{ top: ((nowMin - startHour * 60) / 60) * HOUR_HEIGHT }}
                    aria-hidden="true"
                  >
                    <span className="absolute -left-1 -top-[5px] h-2 w-2 rounded-full bg-destructive" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

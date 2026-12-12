import { ClassEntry, Day, WEEKDAYS, formatTime, timeToMinutes } from '@/types/schedule';

export interface ScheduleStats {
  classCount: number;
  /** Total scheduled class time per week, in hours (a class meeting 3 days counts 3 times). */
  hoursPerWeek: number;
  earliest: string | null;
  latest: string | null;
  freeWeekdays: Day[];
  conflictCount: number;
}

/** Pairs of entries that overlap on at least one shared day. */
export function findConflictIds(classes: ClassEntry[]): Set<string> {
  const ids = new Set<string>();
  for (let i = 0; i < classes.length; i++) {
    for (let j = i + 1; j < classes.length; j++) {
      const a = classes[i];
      const b = classes[j];
      if (!a.days.some((d) => b.days.includes(d))) continue;
      if (timeToMinutes(a.startTime) < timeToMinutes(b.endTime) && timeToMinutes(b.startTime) < timeToMinutes(a.endTime)) {
        ids.add(a.id);
        ids.add(b.id);
      }
    }
  }
  return ids;
}

export function scheduleStats(classes: ClassEntry[]): ScheduleStats {
  const minutes = classes.reduce((sum, c) => sum + (timeToMinutes(c.endTime) - timeToMinutes(c.startTime)) * c.days.length, 0);
  const used = new Set(classes.flatMap((c) => c.days));
  return {
    classCount: classes.length,
    hoursPerWeek: Math.round((minutes / 60) * 10) / 10,
    earliest: classes.length ? formatTime(classes.reduce((m, c) => (c.startTime < m ? c.startTime : m), '23:59')) : null,
    latest: classes.length ? formatTime(classes.reduce((m, c) => (c.endTime > m ? c.endTime : m), '00:00')) : null,
    freeWeekdays: classes.length ? WEEKDAYS.filter((d) => !used.has(d)) : [],
    conflictCount: findConflictIds(classes).size,
  };
}

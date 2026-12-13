import { timeToMinutes } from '@/types/schedule';

export interface Placement {
  /** Zero-based column within its overlap cluster. */
  col: number;
  /** Number of columns in the cluster, so width = 1 / cols. */
  cols: number;
}

interface Timed {
  id: string;
  startTime: string;
  endTime: string;
}

/**
 * Calendar-style layout for one day: classes that overlap are placed side by side instead of being
 * drawn on top of each other. Blocks are sorted by start time; each lands in the first column that is
 * free, and every transitively-overlapping group ("cluster") shares one column count.
 *
 * `minMinutes` is the shortest height a block is drawn at, so a 10-minute class that is rendered
 * 30 minutes tall still reserves that space.
 */
export function layoutOverlaps<T extends Timed>(entries: T[], minMinutes = 30): Map<string, Placement> {
  const span = (e: Timed) => {
    const s = timeToMinutes(e.startTime);
    return { s, e: Math.max(timeToMinutes(e.endTime), s + minMinutes) };
  };
  const sorted = [...entries].sort((a, b) => {
    const A = span(a);
    const B = span(b);
    return A.s - B.s || B.e - A.e;
  });

  const out = new Map<string, Placement>();
  let cluster: { id: string; col: number }[] = [];
  let colEnds: number[] = [];
  let clusterEnd = -1;

  const flush = () => {
    for (const m of cluster) out.set(m.id, { col: m.col, cols: colEnds.length });
    cluster = [];
    colEnds = [];
    clusterEnd = -1;
  };

  for (const entry of sorted) {
    const { s, e } = span(entry);
    if (cluster.length > 0 && s >= clusterEnd) flush();
    let col = colEnds.findIndex((end) => end <= s);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(e);
    } else {
      colEnds[col] = e;
    }
    cluster.push({ id: entry.id, col });
    clusterEnd = Math.max(clusterEnd, e);
  }
  flush();
  return out;
}

/**
 * Group-making logic for the random group generator. Pure functions, no DOM, so they can be tested.
 *
 * Groups are found by scoring an arrangement and improving it:
 *   - "keep apart" pairs in the same group and "keep together" pairs split up cost a lot (hard rules);
 *   - pairs that already worked together in saved rounds cost a little, more for recent rounds.
 * The optimizer starts from several random shuffles and repeatedly swaps or moves students between
 * groups while that lowers the score, so it finds far better arrangements than picking the best of a
 * few random shuffles, and every result is still random when nothing needs avoiding.
 */

export type Pair = [string, string];
/** One saved round: every pair of students who were in the same group. Same shape as the old storage. */
export type RoundPairs = Pair[];

export interface GroupRules {
  apart: Pair[];
  together: Pair[];
}

export interface ScoreBreakdown {
  /** Pairs in this arrangement that already happened in a saved round. */
  repeats: number;
  apartBroken: number;
  togetherBroken: number;
  total: number;
}

export type Rng = () => number;

const RULE_WEIGHT = 10_000;
export const MAX_ROUNDS = 20;

const key = (a: string, b: string) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);

/** Reads a pasted roster: one name per line (or tab-separated, as pasted from a spreadsheet row). Commas are kept so "Last, First" works. Trimmed, duplicates removed. */
export function parseRoster(text: string): { names: string[]; duplicates: string[] } {
  const seen = new Map<string, string>();
  const duplicates: string[] = [];
  for (const raw of text.split(/\r?\n|\t/)) {
    const name = raw.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!name) continue;
    const k = name.toLocaleLowerCase();
    if (seen.has(k)) {
      if (!duplicates.includes(name)) duplicates.push(name);
      continue;
    }
    seen.set(k, name);
  }
  return { names: [...seen.values()], duplicates };
}

/** How many groups to make. "size" means "at least this many per group" (the old tool's behaviour). */
export function groupCountFor(n: number, mode: 'groups' | 'size', value: number): number {
  if (n === 0) return 0;
  const v = Math.max(1, Math.floor(value) || 1);
  return mode === 'groups' ? Math.min(v, n) : Math.max(1, Math.floor(n / v));
}

export function shuffle<T>(arr: T[], rng: Rng = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Deals names round-robin so group sizes differ by at most one. */
export function deal(names: string[], groupCount: number): string[][] {
  const groups: string[][] = Array.from({ length: groupCount }, () => []);
  names.forEach((n, i) => groups[i % groupCount].push(n));
  return groups;
}

export function pairsOf(groups: string[][]): RoundPairs {
  const out: RoundPairs = [];
  for (const g of groups) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) out.push(g[i] < g[j] ? [g[i], g[j]] : [g[j], g[i]]);
  return out;
}

/** Weight of each past pair: the newest round counts most. */
export function historyWeights(history: RoundPairs[]): Map<string, number> {
  const w = new Map<string, number>();
  const recent = history.slice(-MAX_ROUNDS);
  recent.forEach((round, i) => {
    const weight = i + 1; // oldest 1 … newest N
    for (const [a, b] of round) w.set(key(a, b), (w.get(key(a, b)) ?? 0) + weight);
  });
  return w;
}

interface Prepared {
  weights: Map<string, number>;
  apart: Set<string>;
  together: Pair[];
}

const prepare = (history: RoundPairs[], rules: GroupRules): Prepared => ({
  weights: historyWeights(history),
  apart: new Set(rules.apart.map(([a, b]) => key(a, b))),
  together: rules.together,
});

function groupCost(group: string[], p: Prepared): number {
  let cost = 0;
  for (let i = 0; i < group.length; i++) {
    for (let j = i + 1; j < group.length; j++) {
      const k = key(group[i], group[j]);
      cost += p.weights.get(k) ?? 0;
      if (p.apart.has(k)) cost += RULE_WEIGHT;
    }
  }
  return cost;
}

function togetherCost(groups: string[][], p: Prepared): number {
  if (!p.together.length) return 0;
  const where = new Map<string, number>();
  groups.forEach((g, i) => g.forEach((n) => where.set(n, i)));
  let broken = 0;
  for (const [a, b] of p.together) if (where.has(a) && where.has(b) && where.get(a) !== where.get(b)) broken++;
  return broken * RULE_WEIGHT;
}

export function scoreGroups(groups: string[][], history: RoundPairs[], rules: GroupRules): ScoreBreakdown {
  const p = prepare(history, rules);
  const present = new Set(groups.flat());
  let repeats = 0;
  let apartBroken = 0;
  for (const [a, b] of pairsOf(groups)) {
    const k = key(a, b);
    if (p.weights.has(k)) repeats++;
    if (p.apart.has(k)) apartBroken++;
  }
  const togetherBroken = rules.together.filter(([a, b]) => present.has(a) && present.has(b)).length
    ? togetherCost(groups, p) / RULE_WEIGHT
    : 0;
  const total = groups.reduce((s, g) => s + groupCost(g, p), 0) + togetherBroken * RULE_WEIGHT;
  return { repeats, apartBroken, togetherBroken, total };
}

export interface MakeGroupsOptions {
  history?: RoundPairs[];
  rules?: GroupRules;
  rng?: Rng;
  restarts?: number;
  /** Improvement passes per restart. */
  passes?: number;
}

/**
 * Makes `groupCount` groups from `names`, keeping sizes within one of each other, while minimising
 * broken rules and repeated pairs. With no history and no rules it is a plain uniform shuffle.
 */
export function makeGroups(names: string[], groupCount: number, opts: MakeGroupsOptions = {}): string[][] {
  const rng = opts.rng ?? Math.random;
  const history = opts.history ?? [];
  const rules = opts.rules ?? { apart: [], together: [] };
  if (names.length === 0 || groupCount < 1) return [];
  const k = Math.min(groupCount, names.length);

  const present = new Set(names);
  const activeRules: GroupRules = {
    apart: rules.apart.filter(([a, b]) => present.has(a) && present.has(b)),
    together: rules.together.filter(([a, b]) => present.has(a) && present.has(b)),
  };
  const p = prepare(history, activeRules);
  const nothingToAvoid = p.weights.size === 0 && p.apart.size === 0 && p.together.length === 0;
  if (nothingToAvoid || k === 1) return deal(shuffle(names, rng), k);

  const total = (gs: string[][]) => gs.reduce((s, g) => s + groupCost(g, p), 0) + togetherCost(gs, p);
  const restarts = opts.restarts ?? 8;
  const passes = opts.passes ?? 40;

  let best: string[][] = [];
  let bestScore = Infinity;
  for (let r = 0; r < restarts && bestScore > 0; r++) {
    const groups = deal(shuffle(names, rng), k);
    let score = total(groups);
    for (let pass = 0; pass < passes && score > 0; pass++) {
      let improved = false;
      // Try swapping two students in different groups (keeps sizes balanced).
      for (let t = 0; t < names.length * 4; t++) {
        const g1 = Math.floor(rng() * k);
        const g2 = Math.floor(rng() * k);
        if (g1 === g2 || !groups[g1].length || !groups[g2].length) continue;
        const i = Math.floor(rng() * groups[g1].length);
        const j = Math.floor(rng() * groups[g2].length);
        [groups[g1][i], groups[g2][j]] = [groups[g2][j], groups[g1][i]];
        const next = total(groups);
        if (next < score) {
          score = next;
          improved = true;
        } else {
          [groups[g1][i], groups[g2][j]] = [groups[g2][j], groups[g1][i]];
        }
      }
      if (!improved) break;
    }
    if (score < bestScore) {
      bestScore = score;
      best = groups.map((g) => [...g]);
    }
  }
  return best;
}

/** CSV with one column per group; quotes cells that contain commas, quotes or line breaks. */
export function groupsToCsv(groups: string[][], labels?: string[]): string {
  const cell = (s: string) => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const rows = Math.max(0, ...groups.map((g) => g.length));
  const header = groups.map((_, i) => cell(labels?.[i] ?? `Group ${i + 1}`)).join(',');
  const body = Array.from({ length: rows }, (_, r) => groups.map((g) => cell(g[r] ?? '')).join(','));
  return [header, ...body].join('\r\n') + '\r\n';
}

/** Validates history read from localStorage (old and new versions use the same shape). */
export function sanitizeHistory(raw: unknown): RoundPairs[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(Array.isArray)
    .map((round) =>
      (round as unknown[]).filter(
        (p): p is Pair => Array.isArray(p) && p.length === 2 && typeof p[0] === 'string' && typeof p[1] === 'string',
      ),
    )
    .slice(-MAX_ROUNDS);
}

export function sanitizePairs(raw: unknown): Pair[] {
  return sanitizeHistory([raw])[0] ?? [];
}

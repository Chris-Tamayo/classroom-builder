import { describe, it, expect } from 'vitest';
import { parseRoster, groupCountFor, deal, makeGroups, scoreGroups, pairsOf, groupsToCsv, sanitizeHistory, shuffle, historyWeights } from './groups';

/** Small deterministic RNG so tests are repeatable. */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const roster = (n: number) => Array.from({ length: n }, (_, i) => `S${String(i + 1).padStart(2, '0')}`);
const sizes = (gs: string[][]) => gs.map((g) => g.length).sort((a, b) => a - b);

describe('parseRoster', () => {
  it('trims, splits lines and tabs, collapses spaces and removes duplicates case-insensitively', () => {
    const r = parseRoster('  Alice  Johnson \n\nbob\r\nBob\tCarla\nALICE JOHNSON\n');
    expect(r.names).toEqual(['Alice Johnson', 'bob', 'Carla']);
    expect(r.duplicates).toEqual(['Bob', 'ALICE JOHNSON']);
  });
  it('keeps "Last, First" names whole', () => {
    expect(parseRoster('Smith, Jane\nDoe, John').names).toEqual(['Smith, Jane', 'Doe, John']);
  });
});

describe('group counts and dealing', () => {
  it('matches the old tool: number of groups, or at least N per group', () => {
    expect(groupCountFor(10, 'groups', 3)).toBe(3);
    expect(groupCountFor(10, 'groups', 50)).toBe(10);
    expect(groupCountFor(10, 'size', 3)).toBe(3);
    expect(groupCountFor(10, 'size', 20)).toBe(1);
    expect(groupCountFor(0, 'groups', 3)).toBe(0);
    expect(groupCountFor(10, 'groups', NaN)).toBe(1);
  });
  it('keeps sizes within one', () => {
    expect(sizes(deal(roster(10), 3))).toEqual([3, 3, 4]);
    expect(sizes(deal(roster(7), 7))).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });
  it('shuffle is a permutation', () => {
    const s = shuffle(roster(30), seeded(1));
    expect([...s].sort()).toEqual(roster(30));
  });
});

describe('makeGroups', () => {
  it('uses everyone exactly once with balanced sizes', () => {
    const names = roster(23);
    const gs = makeGroups(names, 5, { rng: seeded(2), history: [pairsOf(deal(names, 5))] });
    expect(gs.flat().sort()).toEqual(names);
    expect(Math.max(...gs.map((g) => g.length)) - Math.min(...gs.map((g) => g.length))).toBeLessThanOrEqual(1);
  });
  it('honours keep-apart and keep-together rules', () => {
    const names = roster(12);
    const rules = { apart: [['S01', 'S02'], ['S03', 'S04'], ['S01', 'S05']] as [string, string][], together: [['S06', 'S07']] as [string, string][] };
    for (let seed = 1; seed <= 20; seed++) {
      const gs = makeGroups(names, 3, { rng: seeded(seed), rules });
      const s = scoreGroups(gs, [], rules);
      expect(s.apartBroken).toBe(0);
      expect(s.togetherBroken).toBe(0);
    }
  });
  it('ignores rules about absent students', () => {
    const gs = makeGroups(['A', 'B', 'C', 'D'], 2, { rng: seeded(3), rules: { apart: [['A', 'Zed']], together: [['B', 'Gone']] } });
    expect(gs.flat().sort()).toEqual(['A', 'B', 'C', 'D']);
  });
  it('avoids repeat pairs far better than random: 24 students in pairs for 12 saved rounds with zero repeats', () => {
    const names = roster(24);
    const history: ReturnType<typeof pairsOf>[] = [];
    for (let round = 0; round < 12; round++) {
      const gs = makeGroups(names, 12, { rng: seeded(100 + round), history });
      expect(scoreGroups(gs, history, { apart: [], together: [] }).repeats).toBe(0);
      history.push(pairsOf(gs));
    }
  });
  it('beats the old best-of-30-shuffles approach for groups of 4', () => {
    const names = roster(28);
    const rng = seeded(7);
    const history: ReturnType<typeof pairsOf>[] = [];
    let newRepeats = 0;
    let oldRepeats = 0;
    for (let round = 0; round < 6; round++) {
      const gs = makeGroups(names, 7, { rng, history });
      newRepeats += scoreGroups(gs, history, { apart: [], together: [] }).repeats;
      // old approach
      let best = deal(shuffle(names, rng), 7);
      let bestScore = scoreGroups(best, history, { apart: [], together: [] }).total;
      for (let i = 1; i < 30; i++) {
        const c = deal(shuffle(names, rng), 7);
        const sc = scoreGroups(c, history, { apart: [], together: [] }).total;
        if (sc < bestScore) { best = c; bestScore = sc; }
      }
      oldRepeats += scoreGroups(best, history, { apart: [], together: [] }).repeats;
      history.push(pairsOf(gs));
    }
    expect(newRepeats).toBeLessThan(oldRepeats);
  });
  it('handles edge cases', () => {
    expect(makeGroups([], 3)).toEqual([]);
    expect(makeGroups(['A', 'B'], 5, { rng: seeded(1) }).length).toBe(2);
    expect(makeGroups(['A', 'B', 'C'], 1, { rng: seeded(1), history: [[['A', 'B']]] })).toHaveLength(1);
  });
});

describe('history and export', () => {
  it('weights recent rounds more', () => {
    const w = historyWeights([[['A', 'B']], [['A', 'C']]]);
    expect(w.get('A\u0000C')).toBeGreaterThan(w.get('A\u0000B')!);
  });
  it('reads old stored history and drops junk', () => {
    expect(sanitizeHistory([[['A', 'B'], ['C', 'D']], 'x', [['A', 1], ['E', 'F', 'G'], ['H', 'I']]])).toEqual([[['A', 'B'], ['C', 'D']], [['H', 'I']]]);
    expect(sanitizeHistory(null)).toEqual([]);
    expect(sanitizeHistory(Array.from({ length: 30 }, () => [['A', 'B']]))).toHaveLength(20);
  });
  it('escapes CSV cells', () => {
    expect(groupsToCsv([['Smith, Jane', 'Bo "B" Lee'], ['Al']])).toBe('Group 1,Group 2\r\n"Smith, Jane",Al\r\n"Bo ""B"" Lee",\r\n');
  });
});

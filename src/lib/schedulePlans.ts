import { ClassEntry, newId } from '@/types/schedule';
import { sanitizeClassList } from './scheduleShare';

export interface Plan {
  id: string;
  name: string;
  classes: ClassEntry[];
}

export interface PlanStore {
  version: 2;
  activeId: string;
  plans: Plan[];
}

export const STORAGE_KEY = 'class-schedule-plans-v2';
export const LEGACY_STORAGE_KEY = 'class-schedule-data';
export const MAX_PLANS = 6;

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** "Plan A", "Plan B"... the first one not already used. */
export function nextPlanName(plans: Plan[]): string {
  const used = new Set(plans.map((p) => p.name));
  for (const L of LETTERS) if (!used.has(`Plan ${L}`)) return `Plan ${L}`;
  return `Plan ${plans.length + 1}`;
}

export function createStore(classes: ClassEntry[] = []): PlanStore {
  const plan: Plan = { id: newId(), name: 'Plan A', classes };
  return { version: 2, activeId: plan.id, plans: [plan] };
}

const isStore = (v: unknown): v is PlanStore =>
  !!v && typeof v === 'object' && (v as PlanStore).version === 2 && Array.isArray((v as PlanStore).plans) && (v as PlanStore).plans.length > 0;

/**
 * Loads saved plans. Falls back to the old single-schedule key so existing users keep their classes,
 * and to an empty store if anything is missing or corrupt.
 */
export function loadStore(storage: ReadableStorage): PlanStore {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isStore(parsed)) {
        const plans = parsed.plans.slice(0, MAX_PLANS).map((p) => ({
          id: typeof p.id === 'string' && p.id ? p.id : newId(),
          name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 40) : 'Plan',
          classes: sanitizeClassList(p.classes, true),
        }));
        const activeId = plans.some((p) => p.id === parsed.activeId) ? parsed.activeId : plans[0].id;
        return { version: 2, activeId, plans };
      }
    }
    const legacy = storage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const parsed: unknown = JSON.parse(legacy);
      if (Array.isArray(parsed)) return createStore(sanitizeClassList(parsed, true));
    }
  } catch {
    /* fall through to an empty store */
  }
  return createStore();
}

export function saveStore(storage: WritableStorage, store: PlanStore): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* storage full or blocked (private mode): the schedule still works for this session */
  }
}

export const activePlan = (s: PlanStore): Plan => s.plans.find((p) => p.id === s.activeId) ?? s.plans[0];

export function setActive(s: PlanStore, id: string): PlanStore {
  return s.plans.some((p) => p.id === id) ? { ...s, activeId: id } : s;
}

export function addPlan(s: PlanStore, opts: { name?: string; classes?: ClassEntry[] } = {}): PlanStore {
  if (s.plans.length >= MAX_PLANS) return s;
  const plan: Plan = {
    id: newId(),
    name: (opts.name ?? nextPlanName(s.plans)).trim().slice(0, 40) || nextPlanName(s.plans),
    // Copies get fresh ids so the two plans never share an entry.
    classes: (opts.classes ?? []).map((c) => ({ ...c, id: newId() })),
  };
  return { ...s, plans: [...s.plans, plan], activeId: plan.id };
}

export function removePlan(s: PlanStore, id: string): PlanStore {
  if (s.plans.length <= 1) return { ...s, plans: [{ ...s.plans[0], classes: [] }], activeId: s.plans[0].id };
  const plans = s.plans.filter((p) => p.id !== id);
  return { ...s, plans, activeId: s.activeId === id ? plans[0].id : s.activeId };
}

export function renamePlan(s: PlanStore, id: string, name: string): PlanStore {
  const clean = name.trim().slice(0, 40);
  if (!clean) return s;
  return { ...s, plans: s.plans.map((p) => (p.id === id ? { ...p, name: clean } : p)) };
}

export function updateActiveClasses(s: PlanStore, fn: (classes: ClassEntry[]) => ClassEntry[]): PlanStore {
  return { ...s, plans: s.plans.map((p) => (p.id === s.activeId ? { ...p, classes: fn(p.classes) } : p)) };
}

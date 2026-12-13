import { useState, useEffect, useCallback } from 'react';
import { ClassEntry, newId } from '@/types/schedule';
import {
  PlanStore, loadStore, saveStore, activePlan, setActive, addPlan, removePlan, renamePlan, updateActiveClasses, MAX_PLANS,
} from '@/lib/schedulePlans';
import { SharedSchedule } from '@/lib/scheduleShare';

/** localStorage can throw (private mode, blocked cookies). Fall back to memory so the tool still works. */
const getStorage = (): Pick<Storage, 'getItem' | 'setItem'> => {
  try {
    const probe = '__cb_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    const mem = new Map<string, string>();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) };
  }
};

export function useSchedule() {
  const [storage] = useState(getStorage);
  const [store, setStore] = useState<PlanStore>(() => loadStore(storage));

  useEffect(() => {
    saveStore(storage, store);
  }, [storage, store]);

  const plan = activePlan(store);

  const addClass = useCallback((entry: Omit<ClassEntry, 'id'>) => {
    const created: ClassEntry = { ...entry, id: newId() };
    setStore((s) => updateActiveClasses(s, (c) => [...c, created]));
    return created;
  }, []);

  /** Re-adds an entry exactly as it was (used by Undo). */
  const restoreClass = useCallback((entry: ClassEntry) => {
    setStore((s) => updateActiveClasses(s, (c) => (c.some((x) => x.id === entry.id) ? c : [...c, entry])));
  }, []);

  const addMany = useCallback((entries: ClassEntry[]) => {
    setStore((s) => updateActiveClasses(s, (c) => [...c, ...entries]));
  }, []);

  const updateClass = useCallback((id: string, updates: Partial<Omit<ClassEntry, 'id'>>) => {
    setStore((s) => updateActiveClasses(s, (c) => c.map((x) => (x.id === id ? { ...x, ...updates } : x))));
  }, []);

  const deleteClass = useCallback((id: string) => {
    setStore((s) => updateActiveClasses(s, (c) => c.filter((x) => x.id !== id)));
  }, []);

  const replaceClasses = useCallback((list: ClassEntry[]) => {
    setStore((s) => updateActiveClasses(s, () => list));
  }, []);

  const clearAll = useCallback(() => replaceClasses([]), [replaceClasses]);

  const selectPlan = useCallback((id: string) => setStore((s) => setActive(s, id)), []);
  const createPlan = useCallback((opts?: { name?: string; classes?: ClassEntry[] }) => setStore((s) => addPlan(s, opts)), []);
  const deletePlan = useCallback((id: string) => setStore((s) => removePlan(s, id)), []);
  const rename = useCallback((id: string, name: string) => setStore((s) => renamePlan(s, id, name)), []);

  /** Opens a shared schedule as a new plan so the visitor's own classes are never overwritten. */
  const importShared = useCallback((shared: SharedSchedule) => {
    setStore((s) => addPlan(s, { name: shared.name ? `${shared.name} (shared)` : 'Shared schedule', classes: shared.classes }));
  }, []);

  return {
    plans: store.plans,
    activePlan: plan,
    classes: plan.classes,
    canAddPlan: store.plans.length < MAX_PLANS,
    addClass, addMany, restoreClass, updateClass, deleteClass, replaceClasses, clearAll,
    selectPlan, createPlan, deletePlan, renamePlan: rename, importShared,
  };
}

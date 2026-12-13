import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Plus, CalendarPlus, Smartphone, Link2, Trash2, Copy, Pencil, X, Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { useSchedule } from '@/hooks/useSchedule';
import { Day, ClassEntry, WEEKDAYS, timeToMinutes } from '@/types/schedule';
import { ScheduleGrid } from '@/components/schedule/ScheduleGrid';
import { ClassForm } from '@/components/schedule/ClassForm';
import { ExportDialog, ExportTab } from '@/components/schedule/ExportDialog';
import { decodeSchedule } from '@/lib/scheduleShare';
import { findConflictIds, scheduleStats } from '@/lib/scheduleStats';
import { exampleClasses } from '@/lib/scheduleExample';
import { cn } from '@/lib/utils';

interface ScheduleMakerToolProps {
  /** Kept for existing callers; the export / share actions are always shown now. */
  showInlineActions?: boolean;
}

const MON_FIRST: Day[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hourOption = (h: number) => (h === 0 || h === 24 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`);

export const ScheduleMakerTool = (_props: ScheduleMakerToolProps) => {
  const s = useSchedule();
  const { classes } = s;

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ClassEntry | null>(null);
  const [prefill, setPrefill] = useState<{ day?: Day; time?: string }>({});
  const [exportTab, setExportTab] = useState<ExportTab | null>(null);
  const [weekendPref, setWeekendPref] = useState(false);
  const [range, setRange] = useState<{ start: number; end: number } | null>(null); // null = fit to classes
  const [renaming, setRenaming] = useState<string | null>(null);

  // Open a shared link once, as a new plan, then strip ?s= so a refresh does not import it again.
  const importedRef = useRef(false);
  useEffect(() => {
    if (importedRef.current) return;
    importedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('s');
    if (!code) return;
    params.delete('s');
    const qs = params.toString();
    window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
    const shared = decodeSchedule(code);
    if (!shared) {
      toast.error('That share link is broken or incomplete.');
      return;
    }
    if (!s.canAddPlan) {
      toast.error('You already have the maximum number of plans. Delete one, then open the link again.');
      return;
    }
    s.importShared(shared);
    toast.success(`Opened a shared schedule with ${shared.classes.length} class${shared.classes.length === 1 ? '' : 'es'} as a new plan.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasWeekendClass = classes.some((c) => c.days.includes('Sat') || c.days.includes('Sun'));
  const showWeekend = weekendPref || hasWeekendClass;
  const days = showWeekend ? MON_FIRST : WEEKDAYS;

  // Fit the visible hours to the classes (with an hour of padding), unless the user picked a range.
  const fitted = useMemo(() => {
    if (classes.length === 0) return { start: 8, end: 18 };
    const first = Math.min(...classes.map((c) => timeToMinutes(c.startTime)));
    const last = Math.max(...classes.map((c) => timeToMinutes(c.endTime)));
    const start = Math.max(0, Math.min(8, Math.floor(first / 60) - 1));
    const end = Math.min(24, Math.max(start + 6, Math.ceil(last / 60) + 1));
    return { start, end };
  }, [classes]);
  const startHour = range?.start ?? fitted.start;
  const endHour = range?.end ?? fitted.end;

  const conflicts = useMemo(() => findConflictIds(classes), [classes]);
  const stats = useMemo(() => scheduleStats(classes), [classes]);
  const hiddenCount = classes.filter((c) => timeToMinutes(c.endTime) <= startHour * 60 || timeToMinutes(c.startTime) >= endHour * 60).length;

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setPrefill({});
  };

  const openNew = (day?: Day, time?: string) => {
    setEditing(null);
    setPrefill({ day, time });
    setFormOpen(true);
  };

  const handleSave = (entry: Omit<ClassEntry, 'id'>) => {
    if (editing) {
      s.updateClass(editing.id, entry);
      toast.success('Class updated');
    } else {
      s.addClass(entry);
      toast.success(`Added ${entry.name}`);
    }
    closeForm();
  };

  const handleDelete = (entry: ClassEntry) => {
    s.deleteClass(entry.id);
    closeForm();
    toast(`Deleted ${entry.name}`, { action: { label: 'Undo', onClick: () => s.restoreClass(entry) } });
  };

  const handleClear = () => {
    const snapshot = classes;
    s.clearAll();
    toast(`Cleared ${snapshot.length} class${snapshot.length === 1 ? '' : 'es'}`, {
      action: { label: 'Undo', onClick: () => s.replaceClasses(snapshot) },
    });
  };

  const loadExample = () => s.addMany(exampleClasses());

  const duplicatePlan = () => {
    if (!s.canAddPlan) return toast.error('You can keep up to 6 plans.');
    s.createPlan({ classes });
    toast.success('Copied to a new plan. Changes there will not affect the original.');
  };

  const deletePlan = (id: string, name: string) => {
    if (s.plans.length > 1 && !window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    s.deletePlan(id);
  };

  const needClasses = classes.length === 0;

  return (
    <div>
      {/* Plans: compare backup schedules before registration, like Coursicle's backups */}
      <div className="mb-4 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Schedule plans">
        {s.plans.map((p) => {
          const active = p.id === s.activePlan.id;
          if (renaming === p.id) {
            return (
              <form
                key={p.id}
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = new FormData(e.currentTarget).get('name');
                  s.renamePlan(p.id, String(v ?? ''));
                  setRenaming(null);
                }}
              >
                <input
                  name="name"
                  defaultValue={p.name}
                  maxLength={40}
                  autoFocus
                  onBlur={(e) => { s.renamePlan(p.id, e.target.value); setRenaming(null); }}
                  className="h-8 w-32 rounded-full border border-primary bg-background px-3 text-sm"
                  aria-label="Plan name"
                />
              </form>
            );
          }
          return (
            <div key={p.id} className={cn('group flex items-center rounded-full border text-sm', active ? 'border-primary bg-primary/10 text-primary' : 'bg-muted/50 text-muted-foreground')}>
              <button type="button" role="tab" aria-selected={active} onClick={() => s.selectPlan(p.id)} onDoubleClick={() => setRenaming(p.id)} className="h-8 pl-3 pr-2 font-medium">
                {p.name} <span className="opacity-60 font-normal">· {p.classes.length}</span>
              </button>
              {active && (
                <>
                  <button type="button" onClick={() => setRenaming(p.id)} className="h-8 px-1 opacity-70 hover:opacity-100" aria-label={`Rename ${p.name}`}><Pencil className="h-3.5 w-3.5" /></button>
                  {s.plans.length > 1 && (
                    <button type="button" onClick={() => deletePlan(p.id, p.name)} className="h-8 pl-1 pr-2.5 opacity-70 hover:opacity-100" aria-label={`Delete ${p.name}`}><X className="h-3.5 w-3.5" /></button>
                  )}
                </>
              )}
            </div>
          );
        })}
        {s.canAddPlan && (
          <>
            <Button variant="ghost" size="sm" className="h-8 rounded-full" onClick={() => s.createPlan()}><Plus className="h-3.5 w-3.5 mr-1" />New plan</Button>
            {!needClasses && <Button variant="ghost" size="sm" className="h-8 rounded-full" onClick={duplicatePlan}><Copy className="h-3.5 w-3.5 mr-1" />Duplicate</Button>}
          </>
        )}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button className="rounded-full shadow-md shadow-primary/20" onClick={() => openNew()}>
            <Plus className="h-4 w-4 mr-1" /> Add class
          </Button>
          <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
            <input type="checkbox" checked={showWeekend} disabled={hasWeekendClass} onChange={(e) => setWeekendPref(e.target.checked)} className="accent-primary h-4 w-4 rounded" />
            Weekends
          </label>
          <div className="flex items-center gap-1.5 text-sm">
            <label htmlFor="start-hour" className="text-muted-foreground">Hours</label>
            <select id="start-hour" value={startHour} onChange={(e) => setRange({ start: Number(e.target.value), end: Math.max(endHour, Number(e.target.value) + 1) })} className="bg-muted border border-border rounded px-1.5 py-1 text-sm">
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourOption(h)}</option>)}
            </select>
            <span className="text-muted-foreground">to</span>
            <select id="end-hour" aria-label="End hour" value={endHour} onChange={(e) => setRange({ start: startHour, end: Number(e.target.value) })} className="bg-muted border border-border rounded px-1.5 py-1 text-sm">
              {Array.from({ length: 24 }, (_, i) => i + 1).filter((h) => h > startHour).map((h) => <option key={h} value={h}>{hourOption(h)}</option>)}
            </select>
            {range && <button type="button" className="text-xs text-primary underline" onClick={() => setRange(null)}>Fit</button>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="outline" className="rounded-full" disabled={needClasses} onClick={() => setExportTab('calendar')}>
            <CalendarPlus className="h-4 w-4 mr-1" /> Add to calendar
          </Button>
          <Button size="sm" variant="outline" className="rounded-full" disabled={needClasses} onClick={() => setExportTab('image')}>
            <Smartphone className="h-4 w-4 mr-1" /> Wallpaper / image
          </Button>
          <Button size="sm" variant="ghost" className="rounded-full" disabled={needClasses} onClick={() => setExportTab('link')}>
            <Link2 className="h-4 w-4 mr-1" /> Share
          </Button>
          {!needClasses && (
            <Button variant="ghost" size="sm" onClick={handleClear} className="text-destructive hover:text-destructive rounded-full">
              <Trash2 className="h-4 w-4 mr-1" /> Clear
            </Button>
          )}
        </div>
      </div>

      {conflicts.size > 0 && (
        <div className="mb-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-sm text-destructive" role="alert">
          Time conflict: {classes.filter((c) => conflicts.has(c.id)).map((c) => c.name).join(', ')} overlap. They are shown side by side with a red outline.
        </div>
      )}
      {hiddenCount > 0 && (
        <div className="mb-3 rounded-lg border px-4 py-2.5 text-sm text-muted-foreground">
          {hiddenCount} class{hiddenCount === 1 ? ' is' : 'es are'} outside the hours shown. <button type="button" className="text-primary underline" onClick={() => setRange(null)}>Show all</button>
        </div>
      )}

      <div className="relative">
        <ScheduleGrid
          days={days}
          classes={classes}
          conflicts={conflicts}
          startHour={startHour}
          endHour={endHour}
          onEdit={(entry) => { setEditing(entry); setPrefill({}); setFormOpen(true); }}
          onSlotClick={(day, time) => openNew(day, time)}
        />
        {needClasses && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
            <div className="pointer-events-auto max-w-sm rounded-xl border bg-card/95 p-5 text-center shadow-lg backdrop-blur">
              <p className="font-semibold">Start your week</p>
              <p className="mt-1 text-sm text-muted-foreground">Click any empty time slot, or add your first class.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button size="sm" className="rounded-full" onClick={() => openNew()}><Plus className="h-4 w-4 mr-1" />Add class</Button>
                <Button size="sm" variant="outline" className="rounded-full" onClick={loadExample}><Sparkles className="h-4 w-4 mr-1" />Try an example</Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {!needClasses && (
        <p className="mt-3 text-xs text-muted-foreground">
          {stats.classCount} class{stats.classCount === 1 ? '' : 'es'} · {stats.hoursPerWeek} hours a week in class · {stats.earliest} to {stats.latest}
          {stats.freeWeekdays.length > 0 && ` · free on ${stats.freeWeekdays.join(', ')}`}
        </p>
      )}

      <Dialog open={formOpen} onOpenChange={(open) => (open ? setFormOpen(true) : closeForm())}>
        <DialogContent className="sm:max-w-md max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit class' : 'Add a class'}</DialogTitle>
          </DialogHeader>
          {formOpen && (
            <ClassForm
              key={editing?.id ?? `new-${prefill.day}-${prefill.time}`}
              onSave={handleSave}
              onDelete={editing ? () => handleDelete(editing) : undefined}
              onDuplicate={editing ? (entry) => { s.addClass({ ...entry, name: `${entry.name} (copy)` }); closeForm(); toast.success('Duplicated. Change its days or time.'); } : undefined}
              initial={editing ?? undefined}
              usedColors={classes.map((c) => c.color)}
              prefillDay={prefill.day}
              prefillTime={prefill.time}
            />
          )}
        </DialogContent>
      </Dialog>

      <ExportDialog
        open={exportTab !== null}
        onOpenChange={(open) => !open && setExportTab(null)}
        initialTab={exportTab ?? 'calendar'}
        classes={classes}
        planName={s.activePlan.name}
      />
    </div>
  );
};


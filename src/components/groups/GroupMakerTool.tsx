import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Shuffle, Copy, Download, RotateCcw, Check, Maximize2, X, UserX, Link2, Unlink } from 'lucide-react';
import { toast } from 'sonner';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import {
  Pair, RoundPairs, MAX_ROUNDS, parseRoster, groupCountFor, makeGroups, scoreGroups, pairsOf, groupsToCsv, sanitizeHistory, sanitizePairs,
} from '@/lib/groups';
import { downloadBlob } from '@/lib/saveImage';

// Same key and format as before, so teachers keep the pair history they already have.
const HISTORY_KEY = 'classroombuilder-pair-history';
const ROSTER_KEY = 'classroombuilder-group-roster';
const RULES_KEY = 'classroombuilder-group-rules';

const read = <T,>(key: string, parse: (v: unknown) => T, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : parse(JSON.parse(raw));
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* private mode: works for this visit */ }
};

const GROUP_COLORS = ['220 90% 56%', '350 80% 55%', '160 84% 39%', '38 92% 50%', '270 76% 53%', '190 90% 45%', '25 95% 53%', '330 80% 60%'];

export const GroupMakerTool = () => {
  const [rosterText, setRosterText] = useState(() => read(ROSTER_KEY, (v) => (typeof v === 'string' ? v : ''), ''));
  const [absent, setAbsent] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<'groups' | 'size'>('groups');
  const [countText, setCountText] = useState('4');
  const [history, setHistory] = useState<RoundPairs[]>(() => read(HISTORY_KEY, sanitizeHistory, []));
  const [apart, setApart] = useState<Pair[]>(() => read(RULES_KEY, (v) => sanitizePairs((v as { apart?: unknown })?.apart), []));
  const [together, setTogether] = useState<Pair[]>(() => read(RULES_KEY, (v) => sanitizePairs((v as { together?: unknown })?.together), []));
  const [groups, setGroups] = useState<string[][] | null>(null);
  const [saved, setSaved] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [ruleA, setRuleA] = useState('');
  const [ruleB, setRuleB] = useState('');

  useEffect(() => write(ROSTER_KEY, rosterText), [rosterText]);
  useEffect(() => write(RULES_KEY, { apart, together }), [apart, together]);
  useEffect(() => write(HISTORY_KEY, history), [history]);

  const { names, duplicates } = useMemo(() => parseRoster(rosterText), [rosterText]);
  const present = names.filter((n) => !absent.has(n));
  const count = Math.max(1, parseInt(countText, 10) || 1);
  const groupCount = groupCountFor(present.length, mode, count);
  const rules = { apart, together };

  const result = useMemo(() => (groups ? scoreGroups(groups, history, rules) : null), [groups, history, apart, together]); // eslint-disable-line react-hooks/exhaustive-deps

  const generate = () => {
    if (present.length < 2) {
      toast.error('Add at least 2 students who are here today');
      return;
    }
    setGroups(makeGroups(present, groupCount, { history, rules }));
    setSaved(false);
  };

  const saveRound = () => {
    if (!groups) return;
    setHistory((h) => [...h, pairsOf(groups)].slice(-MAX_ROUNDS));
    setSaved(true);
    toast.success('Round saved. Next time, these students will be kept apart where possible.');
  };

  const clearHistory = () => {
    if (history.length && !window.confirm(`Forget all ${history.length} saved rounds?`)) return;
    setHistory([]);
    toast.success('Pair history cleared');
  };

  const toggleAbsent = (name: string) => {
    setAbsent((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const addRule = (kind: 'apart' | 'together') => {
    if (!ruleA || !ruleB || ruleA === ruleB) return;
    const pair: Pair = ruleA < ruleB ? [ruleA, ruleB] : [ruleB, ruleA];
    const exists = (list: Pair[]) => list.some(([a, b]) => a === pair[0] && b === pair[1]);
    if (exists(apart) || exists(together)) return toast.error('There is already a rule for these two students');
    (kind === 'apart' ? setApart : setTogether)((l) => [...l, pair]);
    setRuleA('');
    setRuleB('');
  };

  const copy = async () => {
    if (!groups) return;
    const text = groups.map((g, i) => `Group ${i + 1}:\n${g.join('\n')}`).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Groups copied');
    } catch {
      toast.error('Could not copy in this browser');
    }
  };

  const csv = () => {
    if (!groups) return;
    downloadBlob(new Blob([groupsToCsv(groups)], { type: 'text/csv;charset=utf-8' }), 'groups.csv');
  };

  const onDragEnd = (r: DropResult) => {
    if (!r.destination || !groups) return;
    const next = groups.map((g) => [...g]);
    const [moved] = next[Number(r.source.droppableId)].splice(r.source.index, 1);
    next[Number(r.destination.droppableId)].splice(r.destination.index, 0, moved);
    setGroups(next);
    setSaved(false);
  };

  const ruleList = (list: Pair[], kind: 'apart' | 'together') =>
    list.map(([a, b]) => (
      <li key={`${kind}-${a}-${b}`} className="flex items-center justify-between gap-2 rounded bg-muted/60 px-2 py-1 text-xs">
        <span className="truncate">{a} {kind === 'apart' ? '≠' : '+'} {b}</span>
        <button type="button" aria-label={`Remove rule for ${a} and ${b}`} onClick={() => (kind === 'apart' ? setApart : setTogether)((l) => l.filter((p) => !(p[0] === a && p[1] === b)))}>
          <X className="h-3 w-3" />
        </button>
      </li>
    ));

  return (
    <div>
      <section aria-label="Group settings" className="grid md:grid-cols-[1fr_300px] gap-6 mb-8">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="names-input">Student names (one per line)</Label>
            <Textarea
              id="names-input"
              value={rosterText}
              onChange={(e) => setRosterText(e.target.value)}
              placeholder={'Alice Johnson\nBob Smith\nCharlie Davis\nDana Lee\n...'}
              className="min-h-[200px] font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              {names.length} student{names.length === 1 ? '' : 's'}
              {absent.size > 0 && `, ${present.length} here today`} · saved on this device
              {duplicates.length > 0 && <span className="text-amber-600 dark:text-amber-400"> · duplicate names ignored: {duplicates.join(', ')}</span>}
            </p>
          </div>

          {names.length > 0 && (
            <div>
              <p className="text-xs font-medium mb-1.5 flex items-center gap-1"><UserX className="h-3.5 w-3.5" /> Tap anyone who is absent today</p>
              <div className="flex flex-wrap gap-1.5">
                {names.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => toggleAbsent(n)}
                    aria-pressed={absent.has(n)}
                    className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${absent.has(n) ? 'border-dashed text-muted-foreground line-through opacity-60' : 'bg-muted/50 hover:border-primary/50'}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Group settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RadioGroup value={mode} onValueChange={(v) => setMode(v as 'groups' | 'size')}>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="groups" id="mode-groups" />
                <Label htmlFor="mode-groups" className="cursor-pointer">Number of groups</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="size" id="mode-per" />
                <Label htmlFor="mode-per" className="cursor-pointer">People per group</Label>
              </div>
            </RadioGroup>
            <div className="space-y-1">
              <Label htmlFor="count-input" className="text-xs text-muted-foreground">{mode === 'groups' ? 'How many groups' : 'At least this many per group'}</Label>
              <Input id="count-input" type="number" inputMode="numeric" min={1} max={Math.max(1, present.length)} value={countText} onChange={(e) => setCountText(e.target.value)} />
              {present.length > 1 && (
                <p className="text-xs text-muted-foreground">
                  {groupCount} group{groupCount === 1 ? '' : 's'} of {Math.floor(present.length / groupCount)}
                  {present.length % groupCount ? `–${Math.ceil(present.length / groupCount)}` : ''}
                </p>
              )}
            </div>

            <details className="rounded-md border p-2.5 text-sm" open={apart.length + together.length > 0}>
              <summary className="cursor-pointer font-medium">Keep students apart or together</summary>
              <div className="mt-2 space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                  {[[ruleA, setRuleA, 'First student'], [ruleB, setRuleB, 'Second student']].map(([val, set, label]) => (
                    <select
                      key={label as string}
                      aria-label={label as string}
                      value={val as string}
                      onChange={(e) => (set as (v: string) => void)(e.target.value)}
                      className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="">{label as string}</option>
                      {names.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <Button type="button" size="sm" variant="outline" className="flex-1 h-8 text-xs" disabled={!ruleA || !ruleB || ruleA === ruleB} onClick={() => addRule('apart')}>
                    <Unlink className="h-3.5 w-3.5 mr-1" /> Keep apart
                  </Button>
                  <Button type="button" size="sm" variant="outline" className="flex-1 h-8 text-xs" disabled={!ruleA || !ruleB || ruleA === ruleB} onClick={() => addRule('together')}>
                    <Link2 className="h-3.5 w-3.5 mr-1" /> Together
                  </Button>
                </div>
                {(apart.length > 0 || together.length > 0) && <ul className="space-y-1">{ruleList(apart, 'apart')}{ruleList(together, 'together')}</ul>}
              </div>
            </details>

            <Button onClick={generate} className="w-full rounded-full shadow-md shadow-primary/20" disabled={present.length < 2}>
              <Shuffle className="h-4 w-4 mr-1" /> Generate groups
            </Button>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{history.length ? `${history.length} saved round${history.length === 1 ? '' : 's'} remembered` : 'No saved rounds yet'}</span>
              {history.length > 0 && (
                <button type="button" onClick={clearHistory} className="inline-flex items-center hover:text-foreground"><RotateCcw className="h-3 w-3 mr-1" />Clear</button>
              )}
            </div>
          </CardContent>
        </Card>
      </section>

      {groups && groups.length > 0 && (
        <div className="animate-in fade-in-0 slide-in-from-bottom-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-xl font-semibold">Your groups</h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={generate}><Shuffle className="h-4 w-4 mr-1" /> Shuffle again</Button>
              <Button size="sm" onClick={saveRound} disabled={saved}>
                <Check className="h-4 w-4 mr-1" /> {saved ? 'Round saved' : 'Use these groups'}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPresenting(true)}><Maximize2 className="h-4 w-4 mr-1" /> Present</Button>
              <Button variant="ghost" size="sm" onClick={copy}><Copy className="h-4 w-4 mr-1" /> Copy</Button>
              <Button variant="ghost" size="sm" onClick={csv}><Download className="h-4 w-4 mr-1" /> CSV</Button>
            </div>
          </div>
          {result && (
            <p className="mb-3 text-sm text-muted-foreground" role="status">
              {history.length === 0
                ? 'Click "Use these groups" when you go with them, so future rounds avoid repeating these pairs.'
                : result.repeats === 0
                  ? `No one is paired with someone from your last ${history.length} saved round${history.length === 1 ? '' : 's'}.`
                  : `${result.repeats} repeated pair${result.repeats === 1 ? '' : 's'}, the fewest possible we found with this class size.`}
              {(result.apartBroken > 0 || result.togetherBroken > 0) && (
                <span className="text-destructive"> Some keep-apart/together rules could not all be met with these group sizes.</span>
              )}
              {!saved && history.length > 0 && ' Drag students to adjust, then click "Use these groups".'}
            </p>
          )}

          <DragDropContext onDragEnd={onDragEnd}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {groups.map((group, gi) => (
                <Droppable droppableId={String(gi)} key={gi}>
                  {(provided, snapshot) => (
                    <Card ref={provided.innerRef} {...provided.droppableProps} className={`border-t-4 transition-colors ${snapshot.isDraggingOver ? 'bg-primary/5' : ''}`} style={{ borderTopColor: `hsl(${GROUP_COLORS[gi % GROUP_COLORS.length]})` }}>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold flex items-center justify-between">
                          <span>Group {gi + 1}</span>
                          <span className="text-xs font-normal text-muted-foreground">{group.length}</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pb-3">
                        <ul className="space-y-1 min-h-[2rem]">
                          {group.map((name, ni) => (
                            <Draggable draggableId={name} index={ni} key={name}>
                              {(prov, snap) => (
                                <li ref={prov.innerRef} {...prov.draggableProps} {...prov.dragHandleProps} className={`rounded-md px-3 py-1.5 text-sm cursor-grab active:cursor-grabbing select-none ${snap.isDragging ? 'bg-primary/10 shadow-md' : 'bg-muted/60 hover:bg-muted'}`}>
                                  {name}
                                </li>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                        </ul>
                      </CardContent>
                    </Card>
                  )}
                </Droppable>
              ))}
            </div>
          </DragDropContext>
        </div>
      )}

      <Dialog open={presenting} onOpenChange={setPresenting}>
        <DialogContent className="max-w-[96vw] w-[96vw] h-[92vh] overflow-auto">
          <DialogHeader><DialogTitle className="text-2xl">Groups</DialogTitle></DialogHeader>
          <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
            {groups?.map((g, gi) => (
              <div key={gi} className="rounded-xl border-t-8 bg-card p-4 shadow" style={{ borderTopColor: `hsl(${GROUP_COLORS[gi % GROUP_COLORS.length]})` }}>
                <p className="text-xl font-bold mb-2">Group {gi + 1}</p>
                <ul className="space-y-1 text-2xl">{g.map((n) => <li key={n}>{n}</li>)}</ul>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default GroupMakerTool;

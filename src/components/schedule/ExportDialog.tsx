import { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Image as ImageIcon, Link2, Download, Share, Printer, ExternalLink, Smartphone, Laptop } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { ClassEntry, DAY_NAMES, formatTime } from '@/types/schedule';
import { buildIcs, countExportable, defaultSemesterRange, googleCalendarUrl, GOOGLE_IMPORT_URL } from '@/lib/scheduleIcs';
import { PRESETS, ImagePreset, ImageTheme, renderScheduleCanvas, canvasToBlob } from '@/lib/scheduleImage';
import { buildShareUrl } from '@/lib/scheduleShare';
import { canShareFiles, downloadBlob, isIOS, isMobile, printImage, shareImage } from '@/lib/saveImage';

export type ExportTab = 'calendar' | 'image' | 'link';

interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classes: ClassEntry[];
  planName: string;
  initialTab?: ExportTab;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'schedule';

const REMINDERS: { label: string; value: number | null }[] = [
  { label: 'No reminder', value: null },
  { label: '5 min before', value: 5 },
  { label: '10 min before', value: 10 },
  { label: '15 min before', value: 15 },
  { label: '30 min before', value: 30 },
];

export function ExportDialog({ open, onOpenChange, classes, planName, initialTab = 'calendar' }: ExportDialogProps) {
  const [tab, setTab] = useState<ExportTab>(initialTab);
  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Save or share your schedule</DialogTitle>
          <DialogDescription>Put it in your calendar, on your lock screen, or send it to someone.</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={(v) => setTab(v as ExportTab)}>
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="calendar"><CalendarPlus className="h-4 w-4 mr-1.5" />Calendar</TabsTrigger>
            <TabsTrigger value="image"><ImageIcon className="h-4 w-4 mr-1.5" />Wallpaper</TabsTrigger>
            <TabsTrigger value="link"><Link2 className="h-4 w-4 mr-1.5" />Link</TabsTrigger>
          </TabsList>
          <TabsContent value="calendar"><CalendarTab classes={classes} planName={planName} /></TabsContent>
          <TabsContent value="image">{open && tab === 'image' && <ImageTab classes={classes} planName={planName} />}</TabsContent>
          <TabsContent value="link"><LinkTab classes={classes} planName={planName} /></TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function CalendarTab({ classes, planName }: { classes: ClassEntry[]; planName: string }) {
  const defaults = useMemo(() => defaultSemesterRange(), []);
  const [start, setStart] = useState(defaults.start);
  const [end, setEnd] = useState(defaults.end);
  const [reminder, setReminder] = useState<number | null>(10);
  const opts = { semesterStart: start, semesterEnd: end, reminderMinutes: reminder, calendarName: planName };
  const valid = !!start && !!end && end >= start;
  const exportable = valid ? countExportable(classes, opts) : 0;
  const skipped = classes.length - exportable;

  const downloadIcs = () => {
    const blob = new Blob([buildIcs(classes, opts)], { type: 'text/calendar;charset=utf-8' });
    downloadBlob(blob, `${slug(planName)}.ics`);
    toast.success(isIOS() ? 'Tap the file, then "Add All" to put it in Apple Calendar' : 'Calendar file downloaded');
  };

  return (
    <div className="space-y-5 pt-2">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="term-start">First day of classes</Label>
          <Input id="term-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="term-end">Last day of classes</Label>
          <Input id="term-end" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
        </div>
      </div>
      <div>
        <Label htmlFor="reminder">Reminder</Label>
        <select
          id="reminder"
          className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          value={reminder === null ? '' : String(reminder)}
          onChange={(e) => setReminder(e.target.value === '' ? null : Number(e.target.value))}
        >
          {REMINDERS.map((r) => <option key={r.label} value={r.value === null ? '' : r.value}>{r.label}</option>)}
        </select>
      </div>
      {!valid && <p className="text-sm text-destructive">The last day must be on or after the first day.</p>}
      {valid && skipped > 0 && (
        <p className="text-xs text-muted-foreground">{skipped} class{skipped > 1 ? 'es' : ''} never meet between these dates and will be skipped.</p>
      )}

      <div className="rounded-lg border p-4 space-y-3">
        <div>
          <p className="font-medium">Apple Calendar, Google Calendar or Outlook</p>
          <p className="text-sm text-muted-foreground">
            One file adds every class as a weekly repeating event until your last day, with the room and a reminder.
          </p>
        </div>
        <Button onClick={downloadIcs} disabled={!valid || exportable === 0} className="rounded-full">
          <Download className="h-4 w-4 mr-1.5" /> Download calendar file (.ics)
        </Button>
        <details className="text-sm text-muted-foreground">
          <summary className="cursor-pointer text-foreground">How to add it</summary>
          <ul className="mt-2 space-y-1.5 list-disc pl-5">
            <li><strong>iPhone / iPad:</strong> open the downloaded file and tap <em>Add All</em>.</li>
            <li><strong>Mac:</strong> double-click the file; Calendar opens and asks which calendar to add it to.</li>
            <li>
              <strong>Google Calendar:</strong> on a computer, open{' '}
              <a href={GOOGLE_IMPORT_URL} target="_blank" rel="noopener noreferrer" className="text-primary underline">Settings → Import &amp; export</a>,
              choose the file and click <em>Import</em>. It then syncs to the Google Calendar app on your phone.
            </li>
            <li><strong>Outlook:</strong> Add calendar → Upload from file.</li>
          </ul>
        </details>
      </div>

      <div className="rounded-lg border p-4 space-y-2">
        <p className="font-medium">Or add classes to Google Calendar one at a time</p>
        <p className="text-sm text-muted-foreground">Opens Google Calendar with the class filled in and set to repeat. Works on phones too.</p>
        <ul className="divide-y">
          {classes.map((c) => {
            const url = valid ? googleCalendarUrl(c, opts) : null;
            return (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: `hsl(${c.color})` }} />
                  <span className="truncate text-sm">
                    {c.name}{' '}
                    <span className="text-muted-foreground">
                      · {c.days.map((d) => DAY_NAMES[d].slice(0, 3)).join('/')} {formatTime(c.startTime)}
                    </span>
                  </span>
                </span>
                {url ? (
                  <Button asChild size="sm" variant="outline" className="shrink-0">
                    <a href={url} target="_blank" rel="noopener noreferrer">Add <ExternalLink className="h-3.5 w-3.5 ml-1" /></a>
                  </Button>
                ) : (
                  <span className="text-xs text-muted-foreground shrink-0">No dates in term</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function ImageTab({ classes, planName }: { classes: ClassEntry[]; planName: string }) {
  const [preset, setPreset] = useState<ImagePreset>(() => (isMobile() ? 'phone-lock' : 'laptop'));
  const [theme, setTheme] = useState<ImageTheme>(PRESETS[preset].defaultTheme);
  const [title, setTitle] = useState(planName === 'Plan A' ? 'My Class Schedule' : planName);
  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setBusy(true);
    const t = window.setTimeout(async () => {
      try {
        const canvas = renderScheduleCanvas({ classes, preset, theme, title });
        const b = await canvasToBlob(canvas);
        if (cancelled) return;
        setBlob(b);
        setPreview((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(b);
        });
      } catch {
        if (!cancelled) toast.error('Could not draw the image in this browser');
      } finally {
        if (!cancelled) setBusy(false);
      }
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [classes, preset, theme, title]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const filename = `${slug(title)}-${preset}.png`;
  const isPhone = preset.startsWith('phone');
  const canShare = !!blob && canShareFiles(blob, filename);

  const save = async () => {
    if (!blob) return;
    if (canShare && (await shareImage(blob, filename, title))) return;
    downloadBlob(blob, filename);
    toast.success('Image saved');
  };

  const print = () => {
    const canvas = renderScheduleCanvas({ classes, preset: 'share', theme: 'light', title });
    printImage(canvas.toDataURL('image/png'), title);
  };

  return (
    <div className="grid gap-5 pt-2 sm:grid-cols-[1fr_220px]">
      <div className="space-y-4 order-2 sm:order-1">
        <fieldset>
          <legend className="text-sm font-medium mb-2">Size</legend>
          <div className="grid gap-2">
            {(Object.keys(PRESETS) as ImagePreset[]).map((key) => (
              <label key={key} className={`flex items-start gap-2 rounded-md border p-2.5 cursor-pointer ${preset === key ? 'border-primary bg-primary/5' : ''}`}>
                <input
                  type="radio"
                  name="preset"
                  className="mt-1 accent-primary"
                  checked={preset === key}
                  onChange={() => { setPreset(key); setTheme(PRESETS[key].defaultTheme); }}
                />
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-medium">
                    {key.startsWith('phone') ? <Smartphone className="h-3.5 w-3.5" /> : key.startsWith('laptop') ? <Laptop className="h-3.5 w-3.5" /> : <ImageIcon className="h-3.5 w-3.5" />}
                    {PRESETS[key].label}
                  </span>
                  <span className="block text-xs text-muted-foreground">{PRESETS[key].hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="img-title">Title</Label>
            <Input id="img-title" value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="img-theme">Background</Label>
            <select id="img-theme" className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={theme} onChange={(e) => setTheme(e.target.value as ImageTheme)}>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={!blob || busy} className="rounded-full">
            {canShare ? <Share className="h-4 w-4 mr-1.5" /> : <Download className="h-4 w-4 mr-1.5" />}
            {canShare ? 'Save to Photos / Share' : 'Download PNG'}
          </Button>
          <Button variant="outline" onClick={print} className="rounded-full"><Printer className="h-4 w-4 mr-1.5" /> Print</Button>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {isPhone
            ? 'iPhone: Save Image, then Photos → Share → Use as Wallpaper. Android: open the image → ⋮ → Set as wallpaper.'
            : 'Mac: System Settings → Wallpaper → Add Photo. Windows: right-click the image → Set as desktop background.'}
        </p>
      </div>
      <div className="order-1 sm:order-2 flex justify-center">
        <div className={`relative overflow-hidden rounded-lg border bg-muted ${isPhone ? 'w-40 sm:w-full' : 'w-full'}`}>
          {preview ? (
            <img src={preview} alt={`Preview of ${title}`} className={`w-full h-auto transition-opacity ${busy ? 'opacity-60' : ''}`} />
          ) : (
            <div className="aspect-[9/16] animate-pulse" />
          )}
        </div>
      </div>
    </div>
  );
}

function LinkTab({ classes, planName }: { classes: ClassEntry[]; planName: string }) {
  const url = useMemo(() => buildShareUrl(window.location.origin, classes, planName), [classes, planName]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy. Select the link and copy it manually.');
    }
  };
  const nativeShare = async () => {
    try {
      await navigator.share({ title: planName, url });
    } catch { /* dismissed */ }
  };
  return (
    <div className="space-y-4 pt-2">
      <p className="text-sm text-muted-foreground">
        The whole schedule lives in this link, so nothing is uploaded. When someone opens it, it is added as a new plan and does not replace their own classes.
      </p>
      <Input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Share link" className="font-mono text-xs" />
      <div className="flex flex-wrap gap-2">
        <Button onClick={copy} className="rounded-full"><Link2 className="h-4 w-4 mr-1.5" /> Copy link</Button>
        {typeof navigator !== 'undefined' && 'share' in navigator && (
          <Button variant="outline" onClick={nativeShare} className="rounded-full"><Share className="h-4 w-4 mr-1.5" /> Share…</Button>
        )}
      </div>
    </div>
  );
}

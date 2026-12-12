import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ClassEntry, Day, ALL_DAYS, CLASS_COLORS, DAY_NAMES, DAY_PRESETS, addMinutesToTime, validateEntry, timeToMinutes } from '@/types/schedule';
import { Copy, Trash2 } from 'lucide-react';
import { TimePicker } from './TimePicker';

interface ClassFormProps {
  onSave: (entry: Omit<ClassEntry, 'id'>) => void;
  onDelete?: () => void;
  onDuplicate?: (entry: Omit<ClassEntry, 'id'>) => void;
  initial?: ClassEntry;
  usedColors: string[];
  prefillDay?: Day;
  prefillTime?: string;
}

const MON_FIRST: Day[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const sameDays = (a: Day[], b: Day[]) => a.length === b.length && a.every((d) => b.includes(d));

export function ClassForm({ onSave, onDelete, onDuplicate, initial, usedColors, prefillDay, prefillTime }: ClassFormProps) {
  const nextColor = CLASS_COLORS.find((c) => !usedColors.includes(c.value))?.value ?? CLASS_COLORS[0].value;

  const [name, setName] = useState(initial?.name ?? '');
  const [instructor, setInstructor] = useState(initial?.instructor ?? '');
  const [location, setLocation] = useState(initial?.location ?? '');
  const [days, setDays] = useState<Day[]>(initial?.days ?? (prefillDay ? [prefillDay] : []));
  const [startTime, setStartTime] = useState(initial?.startTime ?? prefillTime ?? '09:00');
  const [endTime, setEndTime] = useState(initial?.endTime ?? addMinutesToTime(prefillTime ?? '09:00', 60));
  const [color, setColor] = useState<string>(initial?.color ?? nextColor);
  const [touched, setTouched] = useState(false);

  const toggleDay = (day: Day) => setDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));

  // Moving the start keeps the class length, like Google Calendar does.
  const changeStart = (next: string) => {
    const length = Math.max(15, timeToMinutes(endTime) - timeToMinutes(startTime));
    setStartTime(next);
    setEndTime(addMinutesToTime(next, length));
  };

  const entry = (): Omit<ClassEntry, 'id'> => ({
    name: name.trim(),
    instructor: instructor.trim() || undefined,
    location: location.trim() || undefined,
    days: ALL_DAYS.filter((d) => days.includes(d)),
    startTime,
    endTime,
    color,
  });

  const error = validateEntry({ name, days, startTime, endTime });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (error) return;
    onSave(entry());
  };

  const duration = timeToMinutes(endTime) - timeToMinutes(startTime);

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="class-name">Class name</Label>
        <Input id="class-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Calculus II" autoFocus maxLength={80} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="location">Room / location</Label>
          <Input id="location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Optional" maxLength={80} />
        </div>
        <div>
          <Label htmlFor="instructor">Instructor</Label>
          <Input id="instructor" value={instructor} onChange={(e) => setInstructor(e.target.value)} placeholder="Optional" maxLength={80} />
        </div>
      </div>

      <fieldset>
        <legend className="text-sm font-medium leading-none">Days</legend>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {MON_FIRST.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => toggleDay(day)}
              className={`min-w-[44px] px-2.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                days.includes(day) ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted text-muted-foreground border-border hover:border-primary/50'
              }`}
              aria-pressed={days.includes(day)}
              aria-label={DAY_NAMES[day]}
            >
              {day}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {DAY_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setDays(p.days)}
              className={`px-2 py-0.5 rounded text-[11px] border ${sameDays(days, p.days) ? 'border-primary text-primary' : 'border-dashed border-border text-muted-foreground hover:text-foreground'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="start-time">Starts</Label>
          <TimePicker id="start-time" label="Start time" value={startTime} onChange={changeStart} />
        </div>
        <div>
          <Label htmlFor="end-time">Ends</Label>
          <TimePicker id="end-time" label="End time" value={endTime} onChange={setEndTime} />
        </div>
      </div>
      {duration > 0 && (
        <p className="-mt-2 text-xs text-muted-foreground">
          {Math.floor(duration / 60) ? `${Math.floor(duration / 60)} h ` : ''}{duration % 60 ? `${duration % 60} min` : ''}
        </p>
      )}

      <fieldset>
        <legend className="text-sm font-medium leading-none">Color</legend>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {CLASS_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setColor(c.value)}
              className={`h-7 w-7 rounded-full border-2 transition-transform ${color === c.value ? 'border-foreground scale-110' : 'border-transparent'}`}
              style={{ backgroundColor: `hsl(${c.value})` }}
              aria-label={c.name}
              aria-pressed={color === c.value}
            />
          ))}
        </div>
      </fieldset>

      {touched && error && (
        <p className="text-sm text-destructive" role="alert">{error}</p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="flex-1 rounded-full">{initial ? 'Save changes' : 'Add class'}</Button>
        {initial && onDuplicate && (
          <Button type="button" variant="outline" className="rounded-full" disabled={!!error} onClick={() => onDuplicate(entry())}>
            <Copy className="h-4 w-4 mr-1" /> Duplicate
          </Button>
        )}
        {onDelete && (
          <Button type="button" variant="ghost" className="rounded-full text-destructive hover:text-destructive" onClick={onDelete}>
            <Trash2 className="h-4 w-4 mr-1" /> Delete
          </Button>
        )}
      </div>
    </form>
  );
}

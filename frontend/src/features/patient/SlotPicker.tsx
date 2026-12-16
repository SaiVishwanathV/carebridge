import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Clock } from 'lucide-react';
import { formatTime, slotsForDay, upcomingDays, type Availability } from './slots';

interface SlotPickerProps {
  value: string;
  onChange: (value: string) => void;
  durationHours: number;
  availability?: Availability;
  error?: string;
}

const dayKey = (date: Date) => date.toDateString();

export function SlotPicker({ value, onChange, durationHours, availability, error }: SlotPickerProps) {
  const duration = Math.max(1, durationHours);
  const days = useMemo(
    () => upcomingDays().map((date) => ({ date, slots: slotsForDay(date, duration, availability) })),
    [duration, availability]
  );
  const firstFree = days.flatMap((d) => d.slots).find((s) => s.state === 'free')?.value ?? '';
  const [pickedDay, setPickedDay] = useState<string | null>(null);

  const [lost, setLost] = useState(false);
  const hasChosen = useRef(false);

  // Suggest the next free time once. If the chosen time later goes (just booked, now past,
  // or the duration no longer fits), clear it and say so: never move the booking silently.
  useEffect(() => {
    if (!value) {
      if (!hasChosen.current && firstFree) onChange(firstFree);
      return;
    }
    hasChosen.current = true;
    if (days.some((d) => d.slots.some((s) => s.value === value && s.state === 'free'))) {
      setLost(false);
      return;
    }
    setPickedDay(dayKey(new Date(value)));
    setLost(true);
    onChange('');
  }, [days, value, firstFree, onChange]);

  const selectedDate = value ? new Date(value) : null;
  const activeKey =
    pickedDay ?? (selectedDate ? dayKey(selectedDate) : dayKey((days.find((d) => d.slots.length) ?? days[0]).date));
  const active = days.find((d) => dayKey(d.date) === activeKey) ?? days[0];
  const end = selectedDate ? new Date(selectedDate.getTime() + duration * 3600_000) : null;

  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-800">
        <CalendarDays className="h-4 w-4 text-[#0E8492]" aria-hidden="true" />
        Shift start date &amp; time<span className="text-red-700" aria-hidden="true">*</span>
      </legend>

      <div role="group" aria-label="Date" className="flex gap-2 overflow-x-auto pb-2">
        {days.map(({ date, slots }) => {
          const free = slots.filter((s) => s.state === 'free').length;
          const isActive = dayKey(date) === activeKey;
          return (
            <button
              key={dayKey(date)}
              type="button"
              aria-pressed={isActive}
              aria-label={`${date.toDateString()}, ${free} times free`}
              onClick={() => setPickedDay(dayKey(date))}
              className={[
                'flex w-16 shrink-0 flex-col items-center rounded-xl border px-2 py-2 transition',
                isActive
                  ? 'border-[#0E8492] bg-[#0E8492] text-white shadow'
                  : free
                    ? 'border-slate-200 bg-white text-slate-800 hover:border-[#0E8492]'
                    : 'border-slate-100 bg-slate-50 text-slate-400',
              ].join(' ')}
            >
              <span className="text-[11px] uppercase">{date.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
              <span className="font-display text-lg font-bold leading-tight">{date.getDate()}</span>
              <span className="text-[11px]">{date.toLocaleDateString('en-IN', { month: 'short' })}</span>
            </button>
          );
        })}
      </div>

      {active.slots.length === 0 ? (
        <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">No working hours on this day. Please choose another date.</p>
      ) : (
        <div role="group" aria-label="Start time" className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {active.slots.map((slot) => {
            const selected = slot.value === value;
            return (
              <button
                key={slot.value}
                type="button"
                data-slot={slot.value}
                disabled={slot.state !== 'free'}
                aria-pressed={selected}
                onClick={() => {
                  setPickedDay(dayKey(active.date));
                  onChange(slot.value);
                }}
                className={[
                  'rounded-lg border px-2 py-2 text-sm font-medium transition',
                  selected
                    ? 'border-[#0E8492] bg-[#0E8492] text-white'
                    : slot.state === 'free'
                      ? 'border-slate-200 bg-white text-slate-800 hover:border-[#0E8492] hover:bg-[#EFFCFC]'
                      : slot.state === 'booked'
                        ? 'cursor-not-allowed border-rose-100 bg-rose-50 text-rose-400'
                        : 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400',
                ].join(' ')}
              >
                {slot.label}
                {slot.state === 'booked' && <span className="block text-[10px] font-semibold uppercase">Booked</span>}
                {slot.state === 'too-long' && <span className="block text-[10px] uppercase">Past hours</span>}
              </button>
            );
          })}
        </div>
      )}

      {selectedDate && end ? (
        <p className="flex items-center gap-2 rounded-lg border border-teal-200 bg-[#EFFCFC] px-4 py-2.5 text-sm text-[#0F6976]" aria-live="polite">
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Starts <strong>{selectedDate.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, {formatTime(selectedDate)}</strong>
            {' '}and ends {dayKey(end) === dayKey(selectedDate) ? '' : `${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, `}{formatTime(end)}
          </span>
        </p>
      ) : (
        <p role="status" className="text-sm text-amber-700">
          {!firstFree
            ? 'No free time fits this duration. Try fewer hours or another care provider.'
            : lost
              ? 'The time you chose is no longer available. Please pick another.'
              : 'Please choose a date and time.'}
        </p>
      )}
      {error && <p role="alert" className="text-xs font-medium text-red-700">{error}</p>}
    </fieldset>
  );
}

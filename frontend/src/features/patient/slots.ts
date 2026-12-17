export interface WeeklyHours {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface Availability {
  isAvailable: boolean;
  weeklyHours: WeeklyHours[];
  busy: { start: string; end: string }[];
}

export type SlotState = 'free' | 'booked' | 'too-long';

export interface Slot {
  /** Local time in the form YYYY-MM-DDTHH:mm. */
  value: string;
  label: string;
  state: SlotState;
}

const HOUR = 3600_000;
export const DAYS_AHEAD = 30;

const pad = (n: number) => String(n).padStart(2, '0');

export function toLocalValue(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

/** The first bookable moment: the next full hour. */
export function nextHour(now = new Date()): Date {
  const next = new Date(now);
  next.setHours(next.getHours() + 1, 0, 0, 0);
  return next;
}

/** Start times for one day. Past hours and hours outside the nurse's working day are left out. */
export function slotsForDay(day: Date, durationHours: number, availability?: Availability, now = new Date()): Slot[] {
  // No weekly hours on record (and agencies) means any hour can be requested.
  const hasHours = Boolean(availability?.weeklyHours.length);
  const windows = hasHours
    ? availability!.weeklyHours.filter((w) => w.dayOfWeek === day.getDay())
    : [{ startTime: '00:00', endTime: '24:00' }];
  const earliest = nextHour(now).getTime();
  const slots: Slot[] = [];

  for (let hour = 0; hour < 24; hour += 1) {
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour);
    const from = start.getTime();
    if (from < earliest) continue;
    const clock = `${pad(hour)}:00`;
    const window = windows.find((w) => clock >= w.startTime && clock < w.endTime);
    if (!window) continue;

    const to = from + durationHours * HOUR;
    const booked = availability?.busy.some((b) => Date.parse(b.start) < to && Date.parse(b.end) > from);
    const [closeHour, closeMinute] = window.endTime.split(':').map(Number);
    const closes = new Date(day.getFullYear(), day.getMonth(), day.getDate(), closeHour, closeMinute).getTime();

    slots.push({
      value: toLocalValue(start),
      label: formatTime(start),
      state: booked ? 'booked' : hasHours && to > closes ? 'too-long' : 'free',
    });
  }
  return slots;
}

export function upcomingDays(now = new Date()): Date[] {
  return Array.from({ length: DAYS_AHEAD }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
}

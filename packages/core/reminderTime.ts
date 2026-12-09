import { localDay } from "./installId";

const two = (n: number): string => String(n).padStart(2, "0");

/** Every time a reminder can go out: the schedule runs on the half hour. */
export const REMINDER_TIMES: string[] = Array.from(
  { length: 48 },
  (_, i) => `${two(Math.floor(i / 2))}:${i % 2 === 0 ? "00" : "30"}`
);

/** What to save when the time changes. A time still to come today counts
 *  yesterday as the last one sent, so today's goes out. A time already past
 *  counts today, so changing it never sends a second verse. */
export function reminderTimeChange(
  time: string,
  now: Date = new Date()
): { last_sent_date: string; reminder_time: string; timezone: string } {
  const clock = `${two(now.getHours())}:${two(now.getMinutes())}`;
  const lastSent = new Date(now);
  if (time > clock) {
    // Noon exists on every day, whatever the clocks do.
    lastSent.setHours(12, 0, 0, 0);
    lastSent.setDate(lastSent.getDate() - 1);
  }
  return {
    last_sent_date: localDay(lastSent),
    reminder_time: time,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

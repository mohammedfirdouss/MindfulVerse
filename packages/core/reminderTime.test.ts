import { describe, expect, it } from "vitest";

import { REMINDER_TIMES, reminderTimeChange } from "./reminderTime";

describe("reminder times", () => {
  it("covers the day in half hours", () => {
    expect(REMINDER_TIMES).toHaveLength(48);
    expect(REMINDER_TIMES.slice(0, 3)).toStrictEqual([
      "00:00",
      "00:30",
      "01:00",
    ]);
    expect(REMINDER_TIMES.at(-1)).toBe("23:30");
  });

  it.each([
    ["20:00", "2026-12-08"],
    ["09:30", "2026-12-08"],
    ["09:05", "2026-12-09"],
    ["09:00", "2026-12-09"],
    ["07:00", "2026-12-09"],
  ])("at 09:05, a change to %s counts %s as the last one sent", (time, day) => {
    expect(reminderTimeChange(time, new Date(2026, 11, 9, 9, 5))).toMatchObject(
      { last_sent_date: day, reminder_time: time }
    );
  });

  it("counts the last day of the month before on the first", () => {
    expect(
      reminderTimeChange("20:00", new Date(2027, 0, 1, 0, 10)).last_sent_date
    ).toBe("2026-12-31");
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendNotification } from "web-push";

import { query, signedInUserId } from "./host";
import reminders from "./send-reminders";

vi.mock(import("web-push"), () => ({ sendNotification: vi.fn() }) as never);
vi.mock(import("./host"), () => ({
  env: (name: string) => name,
  query: vi.fn(),
  signedInUserId: vi.fn(),
}));

const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc";
/** What the claim query returns for that row. */
const CLAIMED = { claim_id: "1", endpoint: ENDPOINT };
const NOON_UTC = Date.UTC(2026, 11, 8, 12);
const row = (over: Record<string, unknown> = {}) => ({
  endpoint: ENDPOINT,
  keys: { auth: "a", p256dh: "p" },
  last_sent_date: null,
  platform: "web",
  reminder_time: "11:50",
  timezone: "UTC",
  user_id: "user-1",
  ...over,
});

const post = (body: unknown, headers: Record<string, string> = {}) =>
  reminders.fetch(
    new Request("https://fn.example/", {
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", ...headers },
      method: "POST",
    })
  );

const scheduled = (header = "run-1") =>
  post(
    {
      data: { scheduled_at: "2026-12-08T12:00:00Z" },
      invocation_id: "run-1",
      trigger: { id: "trigger-1", name: "reminders", type: "schedule" },
      version: 1,
    },
    { "x-neon-trigger-invocation-id": header }
  );

const sql = () => vi.mocked(query).mock.calls.map(([text]) => text);

describe("send-reminders", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: NOON_UTC, toFake: ["Date"] });
    vi.spyOn(console, "error").mockReturnValue();
    vi.spyOn(console, "log").mockReturnValue();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("surahs.json")
          ? Response.json([{ ayahCount: 286, name: "Al-Baqarah", number: 2 }])
          : Response.json([])
      )
    );
  });

  it("refuses a caller without a valid token, before any query", async () => {
    vi.mocked(signedInUserId).mockResolvedValue(null);
    const replies = await Promise.all([
      post({ endpoint: ENDPOINT }),
      post({ endpoint: ENDPOINT }, { Authorization: "Bearer bad" }),
      post({}, { Authorization: "Bearer token" }),
      scheduled("another-run"),
    ]);
    expect(replies.map((r) => r.status)).toStrictEqual([401, 401, 401, 401]);
    expect(query).not.toHaveBeenCalled();
  });

  it.each(["08:00", "12:30", "20:00"])(
    "leaves the %s reminder to the schedule when someone turns it on at noon",
    async (time) => {
      vi.mocked(signedInUserId).mockResolvedValue("user-1");
      vi.mocked(query).mockResolvedValueOnce([row({ reminder_time: time })]);
      const res = await post(
        { endpoint: ENDPOINT },
        { Authorization: "Bearer token" }
      );
      expect(res.status).toBe(200);
      expect(sendNotification).toHaveBeenCalledOnce();
      expect(query).toHaveBeenCalledOnce();
    }
  );

  it("welcomes only the caller's own device, and stamps a time that just passed", async () => {
    vi.mocked(signedInUserId).mockResolvedValue("user-1");
    vi.mocked(query).mockResolvedValueOnce([row()]).mockResolvedValue([]);
    const res = await post(
      { endpoint: ENDPOINT },
      { Authorization: "Bearer token" }
    );
    expect(res.status).toBe(200);
    expect(vi.mocked(query).mock.calls[0][1]).toStrictEqual([
      ENDPOINT,
      "user-1",
    ]);
    expect(sendNotification).toHaveBeenCalledOnce();
    expect(vi.mocked(query).mock.calls[1]).toStrictEqual([
      expect.stringContaining("SET last_sent_date"),
      [ENDPOINT, "2026-12-08"],
    ]);
  });

  it("gives 404 for a device that isn't the caller's", async () => {
    vi.mocked(signedInUserId).mockResolvedValue("user-2");
    vi.mocked(query).mockResolvedValue([]);
    const res = await post(
      { endpoint: ENDPOINT },
      { Authorization: "Bearer token" }
    );
    expect(res.status).toBe(404);
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("sends what is due on schedule, past a row with a bad time zone", async () => {
    vi.mocked(query)
      .mockResolvedValueOnce([
        row({ timezone: "Nowhere/Else" }),
        row({ last_sent_date: "2026-12-08" }),
        row({ reminder_time: "09:00" }),
        row(),
      ])
      .mockResolvedValueOnce([
        {
          surah_tadabbur: { 2: { ayah: 254, updatedAt: NOON_UTC } },
          user_id: "user-1",
        },
      ])
      .mockResolvedValue([CLAIMED]);
    const res = await scheduled();
    await expect(res.json()).resolves.toMatchObject({
      failed: 1,
      sent: 1,
      skipped: 2,
    });
    expect(vi.mocked(sendNotification).mock.calls[0][1]).toContain(
      "/tadabbur/2?v=255"
    );
  });

  it("sends the daily verse when progress can't be read", async () => {
    vi.mocked(query)
      .mockResolvedValueOnce([row()])
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValue([CLAIMED]);
    const res = await scheduled();
    await expect(res.json()).resolves.toMatchObject({ failed: 0, sent: 1 });
    expect(vi.mocked(sendNotification).mock.calls[0][1]).toContain("/checkin");
  });

  it("asks for no progress when nothing is due", async () => {
    vi.mocked(query).mockResolvedValue([]);
    await scheduled();
    expect(sql().join(" ")).not.toContain("surah_tadabbur");
  });

  it("keeps internal errors to itself", async () => {
    vi.mocked(query).mockRejectedValue(new Error("secret detail"));
    const res = await scheduled();
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toStrictEqual({
      error: "internal error",
    });
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getActiveTimesheet,
  getKimaiUser,
  listKimaiActivities,
  listKimaiProjects,
  listKimaiTimesheets,
  restartTimesheet,
  startTimesheet,
  stopTimesheet,
  verifyKimaiToken,
} from "@/lib/kimai/client";
import { resetE2eKimaiTimerState } from "@/lib/kimai/e2e-mock";

const ORIGINAL_KIMAI_BASE_URL = process.env.KIMAI_BASE_URL;

beforeEach(() => {
  process.env.KIMAI_BASE_URL = "https://kimai.example.com";
});

afterEach(() => {
  process.env.KIMAI_BASE_URL = ORIGINAL_KIMAI_BASE_URL;
  vi.restoreAllMocks();
});

describe("Kimai client requests", () => {
  it("sends Bearer auth and start payload to POST /api/timesheets", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({
        id: 99,
        begin: "2026-06-25T10:00:00+0200",
        end: null,
        duration: 0,
        description: "RTG-42: Fix bug",
        project: { id: 1, name: "Internal" },
        activity: { id: 2, name: "Development", project: { id: 1 } },
      }),
    });

    const result = await startTimesheet({
      apiToken: "secret-token",
      projectId: 1,
      activityId: 2,
      description: "RTG-42: Fix bug",
      fetchFn,
    });

    expect(result).toEqual({
      ok: true,
      timesheet: {
        id: 99,
        begin: "2026-06-25T10:00:00+0200",
        end: null,
        duration: 0,
        description: "RTG-42: Fix bug",
        project: { id: 1, name: "Internal" },
        activity: { id: 2, name: "Development", projectId: 1 },
      },
    });

    expect(fetchFn).toHaveBeenCalledWith(
      "https://kimai.example.com/api/timesheets?full=1",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer secret-token",
          Accept: "application/json",
          "Content-Type": "application/json",
        }),
      }),
    );

    const body = JSON.parse(String(fetchFn.mock.calls[0]?.[1]?.body));
    expect(body).toEqual({
      project: 1,
      activity: 2,
      description: "RTG-42: Fix bug",
    });
    expect(body).not.toHaveProperty("begin");
  });

  it("PATCHes stop endpoint for stopTimesheet", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({
        id: 55,
        begin: "2026-06-25T10:00:00+0200",
        end: "2026-06-25T11:00:00+0200",
        duration: 3600,
        description: "RTG-42: Fix bug",
        project: 1,
        activity: 2,
      }),
    });

    const result = await stopTimesheet({
      apiToken: "secret-token",
      timesheetId: 55,
      fetchFn,
    });

    expect(result.ok).toBe(true);
    expect(fetchFn).toHaveBeenCalledWith(
      "https://kimai.example.com/api/timesheets/55/stop",
      expect.objectContaining({
        method: "PATCH",
        headers: expect.objectContaining({
          Authorization: "Bearer secret-token",
        }),
      }),
    );
  });

  it("PATCHes restart endpoint for restartTimesheet", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({
        id: 56,
        begin: "2026-06-25T12:00:00+0200",
        end: null,
        duration: 0,
        description: "RTG-42: Fix bug",
        project: 1,
        activity: 2,
      }),
    });

    await restartTimesheet({
      apiToken: "secret-token",
      timesheetId: 55,
      fetchFn,
    });

    expect(fetchFn).toHaveBeenCalledWith(
      "https://kimai.example.com/api/timesheets/55/restart",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ copy: "all" }),
      }),
    );
  });

  it("returns null active timesheet when Kimai returns an empty collection", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => [],
    });

    const result = await getActiveTimesheet({
      apiToken: "secret-token",
      fetchFn,
    });

    expect(result).toEqual({ ok: true, timesheet: null });
    expect(fetchFn).toHaveBeenCalledWith(
      "https://kimai.example.com/api/timesheets/active",
      expect.any(Object),
    );
  });

  it("parses X-Total-Count from listKimaiTimesheets", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "X-Total-Count": "42" }),
      json: async () => [
        {
          id: 1,
          begin: "2026-06-25T10:00:00+0200",
          end: null,
          duration: 0,
          description: "Work",
          project: { id: 1, name: "Internal" },
          activity: { id: 2, name: "Dev", project: { id: 1 } },
        },
      ],
    });

    const result = await listKimaiTimesheets({
      apiToken: "secret-token",
      params: { page: 1, size: 25, full: true },
      fetchFn,
    });

    expect(result).toEqual({
      ok: true,
      totalCount: 42,
      timesheets: [
        {
          id: 1,
          begin: "2026-06-25T10:00:00+0200",
          end: null,
          duration: 0,
          description: "Work",
          project: { id: 1, name: "Internal" },
          activity: { id: 2, name: "Dev", projectId: 1 },
        },
      ],
    });

    expect(fetchFn).toHaveBeenCalledWith(
      "https://kimai.example.com/api/timesheets?page=1&size=25&full=1",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer secret-token",
        }),
      }),
    );
  });

  it("returns auth error without leaking response body", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => "invalid token secret-value",
    });

    const result = await startTimesheet({
      apiToken: "bad-token",
      projectId: 1,
      activityId: 2,
      description: "Task",
      fetchFn,
    });

    expect(result).toEqual({
      ok: false,
      status: 401,
      error: "Kimai rejected the API token. Check your token in Integrations.",
    });
  });

  it("getKimaiUser maps /api/users/me", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({
        id: 7,
        username: "nour",
        alias: "Nour Edin",
      }),
    });

    const result = await getKimaiUser({
      apiToken: "secret-token",
      fetchFn,
    });

    expect(result).toEqual({
      ok: true,
      user: {
        id: 7,
        username: "nour",
        displayName: "Nour Edin",
      },
    });
  });

  it("verifyKimaiToken succeeds after identity + timesheet list", async () => {
    const fetchFn = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("/api/users/me")) {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({ id: 1, username: "nour", alias: "Nour" }),
        };
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => [],
      };
    });

    const result = await verifyKimaiToken({
      apiToken: "secret-token",
      fetchFn,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.user.username).toBe("nour");
  });

  it("verifyKimaiToken returns 401 from /api/users/me", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => "nope",
    });

    const result = await verifyKimaiToken({
      apiToken: "bad-token",
      fetchFn,
    });

    expect(result).toEqual({
      ok: false,
      status: 401,
      error: "Kimai rejected the API token. Check your token in Integrations.",
    });
  });

  it("verifyKimaiToken reports missing env", async () => {
    delete process.env.KIMAI_BASE_URL;

    const result = await verifyKimaiToken({
      apiToken: "secret-token",
      fetchFn: vi.fn(),
    });

    expect(result).toEqual({
      ok: false,
      error: "Kimai is not configured. Check KIMAI_BASE_URL.",
    });
  });

  it("reports missing KIMAI_BASE_URL", async () => {
    delete process.env.KIMAI_BASE_URL;

    const result = await getActiveTimesheet({
      apiToken: "secret-token",
      fetchFn: vi.fn(),
    });

    expect(result).toEqual({
      ok: false,
      error: "Kimai is not configured. Check KIMAI_BASE_URL.",
    });
  });
});

describe("E2E Kimai mock routing", () => {
  beforeEach(() => {
    process.env.KIMAI_BASE_URL = "https://kimai.example.com";
    resetE2eKimaiTimerState();
  });

  it("returns fixture projects and activities without calling fetch", async () => {
    const fetchFn = vi.fn();

    const projects = await listKimaiProjects({
      apiToken: "token",
      e2eMockHeader: "1",
      fetchFn,
    });
    const activities = await listKimaiActivities({
      apiToken: "token",
      projectId: 1,
      e2eMockHeader: "1",
      fetchFn,
    });

    expect(projects).toEqual({
      ok: true,
      projects: [
        { id: 1, name: "Internal" },
        { id: 2, name: "Client A" },
      ],
    });
    expect(activities).toEqual({
      ok: true,
      activities: [
        { id: 10, name: "Development", projectId: 1 },
        { id: 11, name: "Meetings", projectId: 1 },
      ],
    });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("tracks in-memory active state across start, stop, and restart", async () => {
    const fetchFn = vi.fn();

    const initial = await getActiveTimesheet({
      apiToken: "token",
      e2eMockHeader: "1",
      fetchFn,
    });
    expect(initial.ok).toBe(true);
    if (!initial.ok) {
      return;
    }
    expect(initial.timesheet?.description).toBe("RTG-42: Active mock timer");

    const started = await startTimesheet({
      apiToken: "token",
      projectId: 1,
      activityId: 10,
      description: "RTG-50: New timer",
      e2eMockHeader: "1",
      fetchFn,
    });
    expect(started.ok).toBe(true);
    if (!started.ok) {
      return;
    }

    const active = await getActiveTimesheet({
      apiToken: "token",
      e2eMockHeader: "1",
      fetchFn,
    });
    expect(active.ok).toBe(true);
    if (!active.ok) {
      return;
    }
    expect(active.timesheet?.id).toBe(started.timesheet.id);
    expect(active.timesheet?.description).toBe("RTG-50: New timer");

    const stopped = await stopTimesheet({
      apiToken: "token",
      timesheetId: started.timesheet.id,
      e2eMockHeader: "1",
      fetchFn,
    });
    expect(stopped.ok).toBe(true);
    if (!stopped.ok) {
      return;
    }
    expect(stopped.timesheet.end).not.toBeNull();

    const inactive = await getActiveTimesheet({
      apiToken: "token",
      e2eMockHeader: "1",
      fetchFn,
    });
    expect(inactive).toEqual({ ok: true, timesheet: null });

    const restarted = await restartTimesheet({
      apiToken: "token",
      timesheetId: started.timesheet.id,
      e2eMockHeader: "1",
      fetchFn,
    });
    expect(restarted.ok).toBe(true);
    if (!restarted.ok) {
      return;
    }
    expect(restarted.timesheet.end).toBeNull();
    expect(restarted.timesheet.description).toBe("RTG-50: New timer");
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("paginates fixture timesheets through listKimaiTimesheets", async () => {
    const fetchFn = vi.fn();

    const result = await listKimaiTimesheets({
      apiToken: "token",
      params: { page: 1, size: 25, full: true },
      e2eMockHeader: "1",
      fetchFn,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.totalCount).toBeGreaterThan(25);
    expect(result.timesheets).toHaveLength(25);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

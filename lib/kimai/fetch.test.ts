import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseKimaiListParams } from "@/lib/kimai-list-params";
import {
  fetchE2eKimaiFilterOptions,
  fetchE2eKimaiTimesheets,
  isE2eKimaiMockRequest,
  resetE2eKimaiTimerState,
  e2eKimaiStartTimesheet,
} from "@/lib/kimai/e2e-mock";
import {
  fetchKimaiFilterOptions,
  fetchKimaiTimesheets,
} from "@/lib/kimai/fetch";

const ORIGINAL_KIMAI_BASE_URL = process.env.KIMAI_BASE_URL;
const FIXED_NOW = new Date("2026-06-25T15:30:45");

beforeEach(() => {
  process.env.KIMAI_BASE_URL = "https://kimai.example.com";
});

afterEach(() => {
  process.env.KIMAI_BASE_URL = ORIGINAL_KIMAI_BASE_URL;
  vi.restoreAllMocks();
});

describe("isE2eKimaiMockRequest", () => {
  it("accepts the mock header outside production", () => {
    expect(isE2eKimaiMockRequest("1")).toBe(true);
    expect(isE2eKimaiMockRequest("0")).toBe(false);
    expect(isE2eKimaiMockRequest(null)).toBe(false);
  });
});

describe("fetchE2eKimaiTimesheets", () => {
  beforeEach(() => {
    resetE2eKimaiTimerState();
  });

  it("returns mapped fixture rows with filter options source data", () => {
    const result = fetchE2eKimaiTimesheets(parseKimaiListParams({}), FIXED_NOW);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          description: "RTG-42: Active mock timer",
          projectName: "Internal",
          activityName: "Development",
          running: true,
        }),
      ]),
    );
    expect(result.page).toBe(1);
    expect(result.totalCount).toBeGreaterThan(25);
    expect(result.isLast).toBe(false);
  });

  it("filters, sorts, and paginates fixture rows", () => {
    const filtered = fetchE2eKimaiTimesheets(
      parseKimaiListParams({
        kimaiSearch: "pagination",
        kimaiProject: "1",
        kimaiSort: "begin",
        kimaiOrder: "asc",
      }),
      FIXED_NOW,
    );

    expect(filtered.ok).toBe(true);
    if (!filtered.ok) {
      return;
    }

    expect(filtered.rows.length).toBeGreaterThan(0);
    expect(
      filtered.rows.every(
        (row) =>
          row.description.toLowerCase().includes("pagination") &&
          row.projectName === "Internal",
      ),
    ).toBe(true);

    const pageTwo = fetchE2eKimaiTimesheets(
      { ...parseKimaiListParams({ kimaiSearch: "pagination" }), page: 2 },
      FIXED_NOW,
    );

    expect(pageTwo.ok).toBe(true);
    if (!pageTwo.ok) {
      return;
    }

    expect(pageTwo.page).toBe(2);
    expect(pageTwo.rows[0]?.id).not.toBe(filtered.rows[0]?.id);
  });

  it("filters running entries and date ranges", () => {
    const running = fetchE2eKimaiTimesheets(
      parseKimaiListParams({ kimaiState: "running" }),
      FIXED_NOW,
    );
    const lastSevenDays = fetchE2eKimaiTimesheets(
      parseKimaiListParams({ kimaiRange: "7d" }),
      FIXED_NOW,
    );

    expect(running.ok).toBe(true);
    expect(lastSevenDays.ok).toBe(true);
    if (!running.ok || !lastSevenDays.ok) {
      return;
    }

    expect(running.rows.every((row) => row.running)).toBe(true);
    expect(
      lastSevenDays.rows.every((row) => row.description !== "Older entry outside 30d window"),
    ).toBe(true);
  });

  it("reflects in-memory timer mutations in list results", () => {
    e2eKimaiStartTimesheet({
      projectId: 1,
      activityId: 10,
      description: "RTG-99: Mutable list entry",
    });

    const result = fetchE2eKimaiTimesheets(
      parseKimaiListParams({ kimaiSearch: "RTG-99" }),
      FIXED_NOW,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.rows).toEqual([
      expect.objectContaining({
        description: "RTG-99: Mutable list entry",
        running: true,
      }),
    ]);
  });
});

describe("fetchE2eKimaiFilterOptions", () => {
  it("returns fixture projects and activities", () => {
    const result = fetchE2eKimaiFilterOptions();

    expect(result).toEqual({
      ok: true,
      projects: [
        { id: 1, name: "Internal" },
        { id: 2, name: "Client A" },
      ],
      activities: [
        { id: 10, name: "Development", projectId: 1 },
        { id: 11, name: "Meetings", projectId: 1 },
        { id: 20, name: "Support", projectId: 2 },
      ],
    });
  });
});

describe("fetchKimaiTimesheets", () => {
  it("uses the E2E fixture when the mock header is set", async () => {
    const result = await fetchKimaiTimesheets({
      apiToken: "token",
      listParams: parseKimaiListParams({}),
      e2eMockHeader: "1",
      now: FIXED_NOW,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.rows.some((row) => row.description === "RTG-42: Active mock timer")).toBe(
      true,
    );
  });

  it("maps list API results to rows with pagination metadata", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "X-Total-Count": "30" }),
      json: async () => [
        {
          id: 1,
          begin: "2026-06-25T10:00:00+0200",
          end: "2026-06-25T11:00:00+0200",
          duration: 3600,
          description: "RTG-42: Fix bug",
          project: { id: 1, name: "Internal" },
          activity: { id: 2, name: "Development", project: { id: 1 } },
        },
      ],
    });

    const result = await fetchKimaiTimesheets({
      apiToken: "secret-token",
      listParams: { ...parseKimaiListParams({}), page: 1 },
      fetchFn,
      now: FIXED_NOW,
    });

    expect(result).toEqual({
      ok: true,
      rows: [
        {
          id: 1,
          description: "RTG-42: Fix bug",
          projectName: "Internal",
          activityName: "Development",
          begin: "2026-06-25T10:00:00+0200",
          end: "2026-06-25T11:00:00+0200",
          durationSeconds: 3600,
          running: false,
        },
      ],
      page: 1,
      isLast: false,
      totalCount: 30,
    });

    expect(fetchFn).toHaveBeenCalledWith(
      expect.stringContaining("/api/timesheets?"),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer secret-token",
        }),
      }),
    );
  });

  it("returns client errors from the list endpoint", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers(),
      json: async () => ({}),
    });

    const result = await fetchKimaiTimesheets({
      apiToken: "bad-token",
      listParams: parseKimaiListParams({}),
      fetchFn,
    });

    expect(result).toEqual({
      ok: false,
      status: 401,
      error: "Kimai rejected the API token. Check your token in Integrations.",
    });
  });
});

describe("fetchKimaiFilterOptions", () => {
  it("uses the E2E fixture when the mock header is set", async () => {
    const result = await fetchKimaiFilterOptions({
      apiToken: "token",
      e2eMockHeader: "1",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.projects).toHaveLength(2);
    expect(result.activities).toEqual([]);
  });

  it("returns scoped activities when a project id is provided", async () => {
    const result = await fetchKimaiFilterOptions({
      apiToken: "token",
      e2eMockHeader: "1",
      activityProjectId: 1,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.activities).toEqual([
      { id: 10, name: "Development", projectId: 1 },
      { id: 11, name: "Meetings", projectId: 1 },
    ]);
  });

  it("loads projects from Kimai APIs without fetching all activities by default", async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ "X-Total-Count": "2" }),
      json: async () => [
        { id: 1, name: "Internal" },
        { id: 2, name: "Client A" },
      ],
    });

    const result = await fetchKimaiFilterOptions({
      apiToken: "secret-token",
      fetchFn,
    });

    expect(result).toEqual({
      ok: true,
      projects: [
        { id: 1, name: "Internal" },
        { id: 2, name: "Client A" },
      ],
      activities: [],
    });

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith(
      "https://kimai.example.com/api/projects?visible=1&page=1&size=500",
      expect.any(Object),
    );
  });

  it("loads activities for a project when activityProjectId is set", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ "X-Total-Count": "2" }),
        json: async () => [
          { id: 1, name: "Internal" },
          { id: 2, name: "Client A" },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          { id: 10, name: "Development", project: { id: 1 } },
        ],
      });

    const result = await fetchKimaiFilterOptions({
      apiToken: "secret-token",
      fetchFn,
      activityProjectId: 1,
    });

    expect(result).toEqual({
      ok: true,
      projects: [
        { id: 1, name: "Internal" },
        { id: 2, name: "Client A" },
      ],
      activities: [
        { id: 10, name: "Development", projectId: 1 },
      ],
    });

    expect(fetchFn).toHaveBeenCalledWith(
      "https://kimai.example.com/api/activities?project=1&visible=1",
      expect.any(Object),
    );
  });
});

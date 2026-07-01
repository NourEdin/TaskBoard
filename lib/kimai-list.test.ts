import { describe, expect, it } from "vitest";
import {
  buildKimaiListQuery,
  capKimaiSearchTerm,
  hasActiveKimaiListFilters,
  MAX_KIMAI_SEARCH_LENGTH,
  parseKimaiListParams,
  sanitizeKimaiListParams,
} from "@/lib/kimai-list-params";
import {
  buildKimaiTimesheetsQuery,
  buildKimaiTimesheetsQueryFromListParams,
  mapKimaiTimesheetRow,
  resolveKimaiDateRange,
} from "@/lib/kimai-list-query";
import type { KimaiTimesheet } from "@/lib/kimai/types";

describe("parseKimaiListParams", () => {
  it("returns defaults when search params are empty", () => {
    expect(parseKimaiListParams({})).toEqual({
      search: "",
      filters: {},
      sort: { field: "begin", direction: "desc" },
      range: "all",
      page: 1,
    });
  });

  it("parses filters, sort, and range from URL params", () => {
    expect(
      parseKimaiListParams({
        kimaiSearch: " RTG-42 ",
        kimaiProject: "3",
        kimaiActivity: "7",
        kimaiState: "running",
        kimaiRange: "30d",
        kimaiSort: "end",
        kimaiOrder: "asc",
      }),
    ).toEqual({
      search: "RTG-42",
      filters: {
        project: "3",
        activity: "7",
        state: "running",
      },
      sort: { field: "end", direction: "asc" },
      range: "30d",
      page: 1,
    });
  });

  it("ignores invalid filter and sort values", () => {
    expect(
      parseKimaiListParams({
        kimaiProject: "abc",
        kimaiActivity: "0",
        kimaiState: "paused",
        kimaiRange: "90d",
        kimaiSort: "id",
        kimaiOrder: "up",
      }),
    ).toEqual({
      search: "",
      filters: {},
      sort: { field: "begin", direction: "desc" },
      range: "all",
      page: 1,
    });
  });

  it("always starts at page one from URL params", () => {
    expect(parseKimaiListParams({ kimaiPage: "2" }).page).toBe(1);
  });

  it("caps oversized search terms", () => {
    const oversized = "a".repeat(MAX_KIMAI_SEARCH_LENGTH + 50);
    expect(parseKimaiListParams({ kimaiSearch: oversized }).search).toHaveLength(
      MAX_KIMAI_SEARCH_LENGTH,
    );
    expect(capKimaiSearchTerm(` ${oversized} `)).toHaveLength(
      MAX_KIMAI_SEARCH_LENGTH,
    );
  });
});

describe("sanitizeKimaiListParams", () => {
  it("re-validates sort, filters, range, and search from client input", () => {
    const oversized = "x".repeat(MAX_KIMAI_SEARCH_LENGTH + 10);

    expect(
      sanitizeKimaiListParams(
        {
          search: oversized,
          filters: {
            project: "abc",
            activity: "0",
            state: "paused" as never,
          },
          sort: { field: "id" as never, direction: "up" as never },
          range: "90d" as never,
          page: -1,
        },
        { page: 2 },
      ),
    ).toEqual({
      search: "x".repeat(MAX_KIMAI_SEARCH_LENGTH),
      filters: {},
      sort: { field: "begin", direction: "desc" },
      range: "all",
      page: 2,
    });
  });

  it("preserves valid list params", () => {
    const params = parseKimaiListParams({
      kimaiSearch: "RTG-42",
      kimaiProject: "3",
      kimaiActivity: "7",
      kimaiState: "running",
      kimaiRange: "30d",
      kimaiSort: "end",
      kimaiOrder: "asc",
    });

    expect(sanitizeKimaiListParams(params, { page: 3 })).toEqual({
      ...params,
      page: 3,
    });
  });
});

describe("buildKimaiListQuery", () => {
  it("omits default sort and range values", () => {
    expect(buildKimaiListQuery(parseKimaiListParams({}))).toBe("");
  });

  it("serializes active filters and non-default sort", () => {
    const query = buildKimaiListQuery(
      parseKimaiListParams({
        kimaiSearch: "bug",
        kimaiProject: "1",
        kimaiState: "stopped",
        kimaiRange: "7d",
        kimaiSort: "end",
      }),
    );

    expect(query).toBe(
      "?kimaiSearch=bug&kimaiProject=1&kimaiState=stopped&kimaiRange=7d&kimaiSort=end",
    );
  });
});

describe("hasActiveKimaiListFilters", () => {
  it("detects when any filter is active", () => {
    expect(hasActiveKimaiListFilters(parseKimaiListParams({}))).toBe(false);
    expect(
      hasActiveKimaiListFilters(parseKimaiListParams({ kimaiSearch: "x" })),
    ).toBe(true);
    expect(
      hasActiveKimaiListFilters(parseKimaiListParams({ kimaiRange: "7d" })),
    ).toBe(true);
  });
});

describe("buildKimaiTimesheetsQuery", () => {
  it("builds list query params including array filters", () => {
    expect(
      buildKimaiTimesheetsQuery({
        page: 2,
        size: 25,
        term: "RTG-42",
        projects: [1, 3],
        activities: [7],
        active: 1,
        begin: "2026-06-01T00:00:00",
        end: "2026-06-25T23:59:59",
        orderBy: "begin",
        order: "DESC",
        full: true,
      }),
    ).toBe(
      "?page=2&size=25&term=RTG-42&projects%5B%5D=1&projects%5B%5D=3&activities%5B%5D=7&active=1&begin=2026-06-01T00%3A00%3A00&end=2026-06-25T23%3A59%3A59&orderBy=begin&order=DESC&full=1",
    );
  });
});

describe("buildKimaiTimesheetsQueryFromListParams", () => {
  const fixedNow = new Date("2026-06-25T15:30:45");

  it("maps list params to Kimai API query fields", () => {
    expect(
      buildKimaiTimesheetsQueryFromListParams(
        {
          search: "RTG-42",
          filters: {
            project: "1",
            activity: "2",
            state: "stopped",
          },
          sort: { field: "end", direction: "asc" },
          range: "all",
          page: 2,
        },
        fixedNow,
      ),
    ).toEqual({
      page: 2,
      size: 25,
      term: "RTG-42",
      projects: [1],
      activities: [2],
      active: 0,
      begin: undefined,
      end: undefined,
      orderBy: "end",
      order: "ASC",
      full: true,
    });
  });

  it("maps running state to active=1", () => {
    expect(
      buildKimaiTimesheetsQueryFromListParams(
        {
          ...parseKimaiListParams({ kimaiState: "running" }),
          page: 1,
        },
        fixedNow,
      ).active,
    ).toBe(1);
  });
});

describe("resolveKimaiDateRange", () => {
  const fixedNow = new Date("2026-06-25T15:30:45");

  it("returns no bounds for all-time preset", () => {
    expect(resolveKimaiDateRange("all", fixedNow)).toEqual({});
  });

  it("returns begin/end datetimes for 7d preset", () => {
    expect(resolveKimaiDateRange("7d", fixedNow)).toEqual({
      begin: "2026-06-18T00:00:00",
      end: "2026-06-25T15:30:45",
    });
  });

  it("returns begin/end datetimes for 30d preset", () => {
    expect(resolveKimaiDateRange("30d", fixedNow)).toEqual({
      begin: "2026-05-26T00:00:00",
      end: "2026-06-25T15:30:45",
    });
  });
});

describe("mapKimaiTimesheetRow", () => {
  it("maps stopped entries with project/activity names and duration", () => {
    const timesheet: KimaiTimesheet = {
      id: 10,
      begin: "2026-06-25T10:00:00+0200",
      end: "2026-06-25T11:00:00+0200",
      duration: 3600,
      description: "RTG-42: Fix bug",
      project: { id: 1, name: "Internal" },
      activity: { id: 2, name: "Development", projectId: 1 },
    };

    expect(mapKimaiTimesheetRow(timesheet)).toEqual({
      id: 10,
      description: "RTG-42: Fix bug",
      projectName: "Internal",
      activityName: "Development",
      begin: "2026-06-25T10:00:00+0200",
      end: "2026-06-25T11:00:00+0200",
      durationSeconds: 3600,
      running: false,
    });
  });

  it("marks running entries and falls back to numeric entity names", () => {
    const timesheet: KimaiTimesheet = {
      id: 11,
      begin: "2026-06-25T12:00:00+0200",
      end: null,
      duration: 120,
      description: null,
      project: 5,
      activity: 9,
    };

    expect(mapKimaiTimesheetRow(timesheet)).toEqual({
      id: 11,
      description: "(No description)",
      projectName: "5",
      activityName: "9",
      begin: "2026-06-25T12:00:00+0200",
      end: null,
      durationSeconds: 120,
      running: true,
    });
  });

  it("computes duration from begin/end when duration is zero", () => {
    const timesheet: KimaiTimesheet = {
      id: 12,
      begin: "2026-06-25T10:00:00+0000",
      end: "2026-06-25T10:30:00+0000",
      duration: 0,
      description: "Work",
      project: { id: 1, name: "Internal" },
      activity: { id: 2, name: "Development", projectId: 1 },
    };

    expect(mapKimaiTimesheetRow(timesheet).durationSeconds).toBe(1800);
    expect(mapKimaiTimesheetRow(timesheet).running).toBe(false);
  });

  it("falls back to begin for running entries when duration is zero", () => {
    const timesheet: KimaiTimesheet = {
      id: 13,
      begin: "2026-06-25T12:00:00+0200",
      end: null,
      duration: 0,
      description: "Work",
      project: { id: 1, name: "Internal" },
      activity: { id: 2, name: "Development", projectId: 1 },
    };
    const now = new Date("2026-06-25T12:05:00+0200");

    expect(mapKimaiTimesheetRow(timesheet, now).durationSeconds).toBe(300);
  });
});

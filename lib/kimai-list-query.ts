import {
  KIMAI_PAGE_SIZE,
  type KimaiListParams,
  type KimaiRangePreset,
} from "@/lib/kimai-list-params";
import type { KimaiTimesheet } from "@/lib/kimai/types";
import { computeElapsedSeconds, resolveRunningElapsedSeconds } from "@/lib/kimai/elapsed";

export type KimaiListTimesheetsParams = {
  page?: number;
  size?: number;
  term?: string;
  projects?: number[];
  activities?: number[];
  active?: 0 | 1;
  begin?: string;
  end?: string;
  orderBy?: "begin" | "end";
  order?: "ASC" | "DESC";
  full?: boolean;
};

export type KimaiTimesheetRow = {
  id: number;
  description: string;
  projectName: string;
  activityName: string;
  begin: string;
  end: string | null;
  durationSeconds: number;
  running: boolean;
};

export function formatKimaiDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function resolveKimaiDateRange(
  preset: KimaiRangePreset,
  now: Date = new Date(),
): { begin?: string; end?: string } {
  if (preset === "all") {
    return {};
  }

  const days = preset === "7d" ? 7 : 30;
  const begin = new Date(now);
  begin.setDate(begin.getDate() - days);
  begin.setHours(0, 0, 0, 0);

  return {
    begin: formatKimaiDateTime(begin),
    end: formatKimaiDateTime(now),
  };
}

function parseFilterId(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function mapSortOrder(direction: "asc" | "desc"): "ASC" | "DESC" {
  return direction === "asc" ? "ASC" : "DESC";
}

function mapStateFilter(
  state: KimaiListParams["filters"]["state"],
): 0 | 1 | undefined {
  if (state === "running") {
    return 1;
  }
  if (state === "stopped") {
    return 0;
  }
  return undefined;
}

export function buildKimaiTimesheetsQuery(
  params: KimaiListTimesheetsParams,
): string {
  const searchParams = new URLSearchParams();

  if (params.page !== undefined) {
    searchParams.set("page", String(params.page));
  }
  if (params.size !== undefined) {
    searchParams.set("size", String(params.size));
  }
  if (params.term) {
    searchParams.set("term", params.term);
  }
  if (params.projects?.length) {
    for (const projectId of params.projects) {
      searchParams.append("projects[]", String(projectId));
    }
  }
  if (params.activities?.length) {
    for (const activityId of params.activities) {
      searchParams.append("activities[]", String(activityId));
    }
  }
  if (params.active !== undefined) {
    searchParams.set("active", String(params.active));
  }
  if (params.begin) {
    searchParams.set("begin", params.begin);
  }
  if (params.end) {
    searchParams.set("end", params.end);
  }
  if (params.orderBy) {
    searchParams.set("orderBy", params.orderBy);
  }
  if (params.order) {
    searchParams.set("order", params.order);
  }
  if (params.full) {
    searchParams.set("full", "1");
  }

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export function buildKimaiTimesheetsQueryFromListParams(
  params: KimaiListParams,
  now: Date = new Date(),
): KimaiListTimesheetsParams {
  const { begin, end } = resolveKimaiDateRange(params.range, now);
  const projectId = parseFilterId(params.filters.project);
  const activityId = parseFilterId(params.filters.activity);

  return {
    page: params.page,
    size: KIMAI_PAGE_SIZE,
    term: params.search || undefined,
    projects: projectId !== undefined ? [projectId] : undefined,
    activities: activityId !== undefined ? [activityId] : undefined,
    active: mapStateFilter(params.filters.state),
    begin,
    end,
    orderBy: params.sort.field,
    order: mapSortOrder(params.sort.direction),
    full: true,
  };
}

function resolveEntityName(
  entity: KimaiTimesheet["project"] | KimaiTimesheet["activity"],
): string {
  if (typeof entity === "number") {
    return String(entity);
  }
  return entity.name;
}

function durationFromTimesheet(
  timesheet: KimaiTimesheet,
  now: Date = new Date(),
): number {
  if (timesheet.end === null) {
    return resolveRunningElapsedSeconds(timesheet, now);
  }
  if (timesheet.duration > 0) {
    return timesheet.duration;
  }

  const beginMs = Date.parse(timesheet.begin);
  const endMs = Date.parse(timesheet.end);
  if (!Number.isFinite(beginMs) || !Number.isFinite(endMs) || endMs <= beginMs) {
    return 0;
  }

  return Math.floor((endMs - beginMs) / 1000);
}

export function mapKimaiTimesheetRow(
  timesheet: KimaiTimesheet,
  now: Date = new Date(),
): KimaiTimesheetRow {
  const running = timesheet.end === null;

  return {
    id: timesheet.id,
    description: timesheet.description?.trim() || "(No description)",
    projectName: resolveEntityName(timesheet.project),
    activityName: resolveEntityName(timesheet.activity),
    begin: timesheet.begin,
    end: timesheet.end,
    durationSeconds: durationFromTimesheet(timesheet, now),
    running,
  };
}

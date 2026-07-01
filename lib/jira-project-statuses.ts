import {
  fetchAssignedOpenProjects,
  mapJiraSearchResponse,
  sanitizeJqlLiteral,
} from "@/lib/jira";
import { outboundFetch } from "@/lib/outbound-fetch";

export type JiraProjectStatusGroup = {
  projectKey: string;
  projectName: string;
  statuses: string[];
};

export type JiraProjectStatusesResult =
  | { ok: true; projects: JiraProjectStatusGroup[] }
  | { ok: false; error: string };

type JiraProjectStatusesResponse = Array<{
  statuses?: Array<{ name?: string }>;
}>;

const E2E_JIRA_SEARCH_FIXTURE_FOR_PROJECTS = {
  issues: [
    {
      key: "RTG-42",
      fields: {
        summary: "Mock assigned issue",
        status: { name: "In Progress" },
        priority: { name: "Medium" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "OPS-10",
      fields: {
        summary: "Deploy pipeline fix",
        status: { name: "In Progress" },
        priority: { name: "High" },
        project: { key: "OPS", name: "Operations" },
      },
    },
    {
      key: "WEB-5",
      fields: {
        summary: "Landing page polish",
        status: { name: "In Review" },
        priority: { name: "Low" },
        project: { key: "WEB", name: "Website" },
      },
    },
  ],
};

const E2E_PROJECT_STATUSES_BY_KEY: Record<string, JiraProjectStatusGroup> = {
  RTG: {
    projectKey: "RTG",
    projectName: "RTG",
    statuses: ["To Do", "In Progress", "In Review"],
  },
  OPS: {
    projectKey: "OPS",
    projectName: "Operations",
    statuses: ["To Do", "In Progress", "Done"],
  },
  WEB: {
    projectKey: "WEB",
    projectName: "Website",
    statuses: ["To Do", "In Review"],
  },
};

function uniqueSortedStatuses(statuses: string[]): string[] {
  return [...new Set(statuses)].sort((a, b) => a.localeCompare(b));
}

function mapProjectStatusesResponse(
  data: JiraProjectStatusesResponse,
): string[] {
  const statuses: string[] = [];
  for (const group of data) {
    for (const status of group.statuses ?? []) {
      if (status.name) {
        statuses.push(status.name);
      }
    }
  }
  return uniqueSortedStatuses(statuses);
}

function mergeProjectKeys(
  assignedProjects: Array<{ projectKey: string }>,
  extraProjectKeys: string[],
): string[] {
  const keys = new Set(assignedProjects.map((project) => project.projectKey));
  for (const projectKey of extraProjectKeys) {
    const sanitized = sanitizeJqlLiteral(projectKey);
    if (sanitized) {
      keys.add(sanitized);
    }
  }
  return [...keys].sort((a, b) => a.localeCompare(b));
}

async function fetchProjectName(
  baseUrl: string,
  auth: string,
  projectKey: string,
  fetchFn: typeof fetch,
): Promise<string> {
  try {
    const response = await fetchFn(
      `${baseUrl}/rest/api/3/project/${encodeURIComponent(projectKey)}`,
      {
        headers: {
          Authorization: `Basic ${auth}`,
          Accept: "application/json",
        },
      },
    );

    if (response.ok) {
      const data = (await response.json()) as { name?: string };
      return data.name?.trim() || projectKey;
    }
  } catch {
    // fall through
  }

  return projectKey;
}

async function fetchProjectStatuses(
  baseUrl: string,
  auth: string,
  projectKey: string,
  fetchFn: typeof fetch,
): Promise<string[] | null> {
  const statusesUrl = `${baseUrl}/rest/api/3/project/${encodeURIComponent(projectKey)}/statuses`;

  try {
    const statusesResponse = await fetchFn(statusesUrl, {
      headers: {
        Authorization: `Basic ${auth}`,
        Accept: "application/json",
      },
    });

    if (!statusesResponse.ok) {
      return null;
    }

    const statusesData =
      (await statusesResponse.json()) as JiraProjectStatusesResponse;
    return mapProjectStatusesResponse(statusesData);
  } catch {
    return null;
  }
}

export function fetchE2eJiraProjectStatuses(
  extraProjectKeys: string[] = [],
): JiraProjectStatusesResult {
  const assignedProjects = mapJiraSearchResponse(
    E2E_JIRA_SEARCH_FIXTURE_FOR_PROJECTS,
    "https://example.atlassian.net",
  ).map((issue) => ({
    projectKey: issue.project,
    projectName: issue.project,
  }));

  const uniqueAssigned = new Map(
    assignedProjects.map((project) => [project.projectKey, project]),
  );

  const projectKeys = mergeProjectKeys(
    [...uniqueAssigned.values()],
    extraProjectKeys,
  );

  const projects = projectKeys
    .map((projectKey) => E2E_PROJECT_STATUSES_BY_KEY[projectKey])
    .filter((project): project is JiraProjectStatusGroup => project !== undefined);

  return { ok: true, projects };
}

export async function fetchJiraProjectStatuses({
  siteUrl,
  email,
  apiToken,
  extraProjectKeys = [],
  fetchFn = outboundFetch,
}: {
  siteUrl: string;
  email: string;
  apiToken: string;
  extraProjectKeys?: string[];
  fetchFn?: typeof fetch;
}): Promise<JiraProjectStatusesResult> {
  const assignedResult = await fetchAssignedOpenProjects({
    siteUrl,
    email,
    apiToken,
    fetchFn,
  });

  if (!assignedResult.ok) {
    return assignedResult;
  }

  const projectKeys = mergeProjectKeys(
    assignedResult.projects,
    extraProjectKeys,
  );

  if (projectKeys.length === 0) {
    return { ok: true, projects: [] };
  }

  const baseUrl = siteUrl.replace(/\/$/, "");
  const auth = Buffer.from(`${email}:${apiToken}`).toString("base64");
  const nameByKey = new Map(
    assignedResult.projects.map((project) => [
      project.projectKey,
      project.projectName,
    ]),
  );
  const projects: JiraProjectStatusGroup[] = [];

  for (const projectKey of projectKeys) {
    const statuses = await fetchProjectStatuses(
      baseUrl,
      auth,
      projectKey,
      fetchFn,
    );
    if (!statuses) {
      continue;
    }

    const projectName =
      nameByKey.get(projectKey) ??
      (await fetchProjectName(baseUrl, auth, projectKey, fetchFn));

    projects.push({
      projectKey,
      projectName,
      statuses,
    });
  }

  return { ok: true, projects };
}

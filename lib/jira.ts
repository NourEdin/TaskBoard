export type JiraIssue = {
  key: string;
  summary: string;
  status: string;
  priority: string;
  url: string;
};

export type JiraFetchResult =
  | { ok: true; issues: JiraIssue[] }
  | { ok: false; error: string };

type JiraSearchIssue = {
  key: string;
  fields: {
    summary?: string;
    status?: { name?: string };
    priority?: { name?: string };
  };
};

type JiraSearchResponse = {
  issues?: JiraSearchIssue[];
  isLast?: boolean;
  nextPageToken?: string | null;
};

export function buildAssigneeOpenJql(): string {
  return "assignee = currentUser() AND statusCategory != Done";
}

export function mapJiraSearchResponse(
  data: JiraSearchResponse,
  siteUrl: string,
): JiraIssue[] {
  const baseUrl = siteUrl.replace(/\/$/, "");

  return (data.issues ?? []).map((issue) => ({
    key: issue.key,
    summary: issue.fields.summary ?? "",
    status: issue.fields.status?.name ?? "Unknown",
    priority: issue.fields.priority?.name ?? "None",
    url: `${baseUrl}/browse/${issue.key}`,
  }));
}

export function getJiraSiteUrl(): string | null {
  const url = process.env.JIRA_SITE_URL?.trim();
  return url || null;
}

/** Playwright E2E sends this header; ignored in production. */
export const E2E_JIRA_MOCK_HEADER = "x-playwright-jira-mock";

const E2E_JIRA_SEARCH_FIXTURE: JiraSearchResponse = {
  isLast: true,
  issues: [
    {
      key: "RTG-42",
      fields: {
        summary: "Mock assigned issue",
        status: { name: "In Progress" },
        priority: { name: "Medium" },
      },
    },
    {
      key: "RTG-99",
      fields: {
        summary: "Second mock issue",
        status: { name: "To Do" },
        priority: { name: "Low" },
      },
    },
  ],
};

export function isE2eJiraMockRequest(headerValue: string | null): boolean {
  // E2E sends x-playwright-jira-mock: 1; production ignores it so the header
  // cannot bypass real Jira fetches in a deployed environment.
  return (
    process.env.NODE_ENV !== "production" && headerValue?.trim() === "1"
  );
}

export function fetchE2eJiraFixture(siteUrl: string): JiraFetchResult {
  return {
    ok: true,
    issues: mapJiraSearchResponse(E2E_JIRA_SEARCH_FIXTURE, siteUrl),
  };
}

function logJiraDebug(message: string, details: Record<string, unknown>): void {
  console.info("[jira]", message, details);
}

type FetchAssignedOpenIssuesParams = {
  siteUrl: string;
  email: string;
  apiToken: string;
  fetchFn?: typeof fetch;
};

export async function fetchAssignedOpenIssues({
  siteUrl,
  email,
  apiToken,
  fetchFn = fetch,
}: FetchAssignedOpenIssuesParams): Promise<JiraFetchResult> {
  const baseUrl = siteUrl.replace(/\/$/, "");
  const jql = buildAssigneeOpenJql();
  const auth = Buffer.from(`${email}:${apiToken}`).toString("base64");
  const searchUrl = `${baseUrl}/rest/api/3/search/jql`;

  logJiraDebug("search request", { url: searchUrl, jql });

  let response: Response;
  try {
    response = await fetchFn(searchUrl, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        jql,
        fields: ["summary", "status", "priority"],
        maxResults: 50,
      }),
    });
  } catch (error) {
    logJiraDebug("search unreachable", {
      url: searchUrl,
      error: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: "Could not reach Jira. Check JIRA_SITE_URL." };
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    logJiraDebug("search failed", {
      url: searchUrl,
      status: response.status,
      body,
    });

    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        error: "Jira rejected the credentials. Check your API token and email.",
      };
    }
    return {
      ok: false,
      error: `Jira request failed (${response.status}). Try again later.`,
    };
  }

  let data: JiraSearchResponse;
  try {
    data = (await response.json()) as JiraSearchResponse;
  } catch (error) {
    logJiraDebug("search invalid json", {
      url: searchUrl,
      status: response.status,
      error: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: "Jira returned an invalid response." };
  }

  logJiraDebug("search success", {
    url: searchUrl,
    status: response.status,
    issueCount: data.issues?.length ?? 0,
    keys: (data.issues ?? []).map((issue) => issue.key),
    response: data,
  });

  return { ok: true, issues: mapJiraSearchResponse(data, baseUrl) };
}

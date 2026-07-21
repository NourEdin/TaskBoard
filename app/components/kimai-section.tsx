import Link from "next/link";
import { headers } from "next/headers";
import { IntegrationAuthError } from "@/app/components/integration-auth-error";
import { KimaiIcon } from "@/app/components/kimai-icon";
import { KimaiSectionRefreshButton } from "@/app/components/kimai-section-refresh-button";
import { KimaiListFrame } from "@/app/components/kimai-list-frame";
import {
  KimaiListToolbar,
  type KimaiFilterOptions,
} from "@/app/components/kimai-list-toolbar";
import { KimaiTimesheetList } from "@/app/components/kimai-timesheet-list";
import { isIntegrationAuthError } from "@/lib/integration-auth-error";
import { getCredential } from "@/lib/integration-credentials";
import { getKimaiBaseUrl } from "@/lib/kimai/config";
import {
  E2E_KIMAI_AUTH_FAIL_HEADER,
  E2E_KIMAI_MOCK_HEADER,
} from "@/lib/kimai/e2e-mock";
import {
  fetchKimaiFilterOptions,
  fetchKimaiTimesheets,
} from "@/lib/kimai/fetch";
import {
  buildKimaiListQuery,
  hasActiveKimaiListFilters,
  parseKimaiListParams,
} from "@/lib/kimai-list-params";

type KimaiSectionProps = {
  userId: string;
  searchParams: Record<string, string | string[] | undefined>;
};

export async function KimaiSection({
  userId,
  searchParams,
}: KimaiSectionProps) {
  const listParams = parseKimaiListParams(searchParams);
  const listKey = buildKimaiListQuery(listParams).replace(/^\?/, "") || "default";
  let body: React.ReactNode;
  let toolbar: React.ReactNode = null;
  let initialVisibleCount = 0;

  try {
    const apiToken = await getCredential(userId, "kimai");
    const kimaiBaseUrl = getKimaiBaseUrl();

    if (!apiToken) {
      body = (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Connect Kimai to see your recent timesheet entries.{" "}
          <Link
            href="/settings/integrations"
            className="font-medium text-primary hover:underline"
          >
            Add your API token
          </Link>
          .
        </p>
      );
    } else if (!kimaiBaseUrl) {
      body = (
        <p className="px-4 py-6 text-sm text-destructive" role="alert">
          Kimai is not configured. Ask your administrator to set KIMAI_BASE_URL.
        </p>
      );
    } else {
      const requestHeaders = await headers();
      const e2eMockHeader = requestHeaders.get(E2E_KIMAI_MOCK_HEADER);
      const e2eAuthFailHeader = requestHeaders.get(E2E_KIMAI_AUTH_FAIL_HEADER);

      const activityProjectId = listParams.filters.project
        ? Number.parseInt(listParams.filters.project, 10)
        : undefined;
      const scopedActivityProjectId =
        activityProjectId !== undefined && Number.isFinite(activityProjectId)
          ? activityProjectId
          : undefined;

      const [timesheetsResult, filterOptionsResult] = await Promise.all([
          fetchKimaiTimesheets({
            apiToken,
            listParams,
            e2eMockHeader,
            e2eAuthFailHeader,
          }),
          fetchKimaiFilterOptions({
            apiToken,
            e2eMockHeader,
            activityProjectId: scopedActivityProjectId,
          }),
        ]);

      if (!timesheetsResult.ok) {
        body = isIntegrationAuthError(timesheetsResult) ? (
          <IntegrationAuthError />
        ) : (
          <p className="px-4 py-6 text-sm text-destructive" role="alert">
            {timesheetsResult.error}
          </p>
        );
      } else {
        const filterOptions: KimaiFilterOptions = filterOptionsResult.ok
          ? {
              projects: filterOptionsResult.projects,
              activities: filterOptionsResult.activities,
            }
          : { projects: [], activities: [] };

        const showToolbar =
          timesheetsResult.rows.length > 0 ||
          hasActiveKimaiListFilters(listParams) ||
          filterOptions.projects.length > 0;

        if (showToolbar) {
          toolbar = (
            <KimaiListToolbar
              listParams={listParams}
              filterOptions={filterOptions}
              totalCount={timesheetsResult.totalCount}
            />
          );
        }

        initialVisibleCount = timesheetsResult.rows.length;

        if (timesheetsResult.rows.length === 0) {
          body = (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              {hasActiveKimaiListFilters(listParams)
                ? "No timesheet entries match your search or filters."
                : "No recent timesheet entries in Kimai."}
            </p>
          );
        } else {
          body = (
            <KimaiTimesheetList
              key={listKey}
              initialRows={timesheetsResult.rows}
              listParams={listParams}
              initialPage={timesheetsResult.page}
              initialIsLast={timesheetsResult.isLast}
              kimaiBaseUrl={kimaiBaseUrl}
            />
          );
        }
      }
    }
  } catch {
    body = (
      <p className="px-4 py-6 text-sm text-destructive" role="alert">
        Could not load Kimai timesheets. Try again later.
      </p>
    );
  }

  return (
    <section aria-labelledby="kimai-heading">
      <h2
        id="kimai-heading"
        className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight sm:text-2xl"
      >
        <KimaiIcon className="size-6 shrink-0" />
        Kimai
        <KimaiSectionRefreshButton />
      </h2>
      <KimaiListFrame
        listKey={listKey}
        listParams={listParams}
        initialVisibleCount={initialVisibleCount}
      >
        {toolbar}
        {body}
      </KimaiListFrame>
    </section>
  );
}

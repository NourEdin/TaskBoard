import "server-only";

import { headers } from "next/headers";
import { getCredential, hasCredential } from "@/lib/integration-credentials";
import { getKimaiBaseUrl } from "@/lib/kimai/config";
import { E2E_KIMAI_MOCK_HEADER } from "@/lib/kimai/e2e-mock";
import { fetchKimaiActiveTimesheet } from "@/lib/kimai/timer-ops";
import { toActiveTimerState } from "@/lib/kimai/timer-task";
import type { ActiveTimerState, KimaiProject } from "@/lib/kimai/types";

export type KimaiTimerBootstrap = {
  hasKimaiToken: boolean;
  activeTimer: ActiveTimerState | null;
  kimaiProjects: KimaiProject[];
};

export async function loadKimaiTimerBootstrap(
  userId: string,
): Promise<KimaiTimerBootstrap> {
  const hasKimaiToken = await hasCredential(userId, "kimai");
  const kimaiBaseUrl = getKimaiBaseUrl();
  let activeTimer: ActiveTimerState | null = null;
  const kimaiProjects: KimaiProject[] = [];

  if (hasKimaiToken && kimaiBaseUrl) {
    const apiToken = await getCredential(userId, "kimai");
    const requestHeaders = await headers();
    const e2eMockHeader = requestHeaders.get(E2E_KIMAI_MOCK_HEADER);

    if (apiToken) {
      try {
        const activeResult = await fetchKimaiActiveTimesheet({
          apiToken,
          e2eMockHeader,
        });

        if (activeResult.ok && activeResult.timesheet) {
          activeTimer = toActiveTimerState(activeResult.timesheet);
        }
      } catch {
        // Kimai bootstrap failure must not break other dashboard sections.
      }
    }
  }

  return {
    hasKimaiToken,
    activeTimer,
    kimaiProjects,
  };
}

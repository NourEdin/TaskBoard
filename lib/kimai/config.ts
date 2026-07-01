/** Server-only: Kimai base URL from deployment env. */
export function getKimaiBaseUrl(): string | null {
  const url = process.env.KIMAI_BASE_URL?.trim();
  return url || null;
}

/** Kimai web UI edit URL for a timesheet entry (new tab). */
export function buildKimaiTimesheetUiUrl(
  baseUrl: string,
  timesheetId: number,
): string {
  const normalized = baseUrl.replace(/\/+$/, "");
  return `${normalized}/timesheet/${timesheetId}/edit`;
}

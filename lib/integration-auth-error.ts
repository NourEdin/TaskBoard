/**
 * Classify outbound integration failures as auth errors (401/403).
 * Reuses existing `{ ok: false, status?, error }` result shapes — no new `kind` field.
 */
export function isIntegrationAuthError<T extends { status?: number }>(
  result: T,
): boolean {
  return result.status === 401 || result.status === 403;
}

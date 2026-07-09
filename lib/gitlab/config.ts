/** Server-only: GitLab base URL from deployment env. */
export function getGitLabBaseUrl(): string | null {
  const url = process.env.GITLAB_BASE_URL?.trim();
  return url || null;
}

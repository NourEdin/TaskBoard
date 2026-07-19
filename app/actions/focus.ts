"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { isValidFocusExternalId } from "@/lib/focus";
import {
  hideItem,
  restoreItem,
  snoozeItem,
} from "@/lib/focus-dismissals";
import {
  E2E_GITLAB_MOCK_HEADER,
  isE2eGitLabMockRequest,
} from "@/lib/gitlab/e2e-mock";
import {
  E2E_JIRA_MOCK_HEADER,
  E2E_SNOOZE_PAST_HEADER,
  isE2eJiraMockRequest,
} from "@/lib/jira";
import {
  computeSnoozeUntil,
  isSnoozePreset,
} from "@/lib/snooze-presets";

const ALLOWED_SOURCES = new Set(["jira", "gitlab"]);

function parseTimezoneOffset(raw: string): number | null {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  if (parsed < -840 || parsed > 840) {
    return null;
  }
  return Math.trunc(parsed);
}

export async function hideFocusItemAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) {
    return;
  }

  const source = String(formData.get("source") ?? "").trim();
  const externalId = String(formData.get("externalId") ?? "").trim();
  if (!ALLOWED_SOURCES.has(source) || !isValidFocusExternalId(source, externalId)) {
    return;
  }

  await hideItem(user.id, source, externalId);
  revalidatePath("/");
}

export async function snoozeFocusItemAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) {
    return;
  }

  const source = String(formData.get("source") ?? "").trim();
  const externalId = String(formData.get("externalId") ?? "").trim();
  const preset = String(formData.get("preset") ?? "").trim();
  const timezoneOffset = parseTimezoneOffset(
    String(formData.get("timezoneOffset") ?? ""),
  );

  if (
    !ALLOWED_SOURCES.has(source) ||
    !isValidFocusExternalId(source, externalId) ||
    !isSnoozePreset(preset) ||
    timezoneOffset === null
  ) {
    return;
  }

  const requestHeaders = await headers();
  const usePastSnooze =
    requestHeaders.get(E2E_SNOOZE_PAST_HEADER)?.trim() === "1" &&
    (isE2eJiraMockRequest(requestHeaders.get(E2E_JIRA_MOCK_HEADER)) ||
      isE2eGitLabMockRequest(requestHeaders.get(E2E_GITLAB_MOCK_HEADER)));
  const snoozeUntil = usePastSnooze
    ? new Date(Date.now() - 60_000)
    : computeSnoozeUntil(preset, timezoneOffset);
  await snoozeItem(user.id, source, externalId, snoozeUntil);
  revalidatePath("/");
}

export async function restoreFocusItemAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) {
    return;
  }

  const source = String(formData.get("source") ?? "").trim();
  const externalId = String(formData.get("externalId") ?? "").trim();
  if (!ALLOWED_SOURCES.has(source) || !isValidFocusExternalId(source, externalId)) {
    return;
  }

  await restoreItem(user.id, source, externalId);
  revalidatePath("/");
}

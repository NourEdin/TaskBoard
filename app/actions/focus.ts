"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import {
  hideItem,
  restoreItem,
  snoozeItem,
} from "@/lib/focus-dismissals";
import {
  E2E_JIRA_MOCK_HEADER,
  E2E_SNOOZE_PAST_HEADER,
  isE2eJiraMockRequest,
} from "@/lib/jira";
import {
  computeSnoozeUntil,
  isSnoozePreset,
} from "@/lib/snooze-presets";

const ALLOWED_SOURCES = new Set(["jira"]);
const MAX_EXTERNAL_ID_LENGTH = 64;
const JIRA_ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9]+-\d+$/;

function isValidExternalId(externalId: string): boolean {
  return (
    externalId.length > 0 &&
    externalId.length <= MAX_EXTERNAL_ID_LENGTH &&
    JIRA_ISSUE_KEY_PATTERN.test(externalId)
  );
}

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
  if (!ALLOWED_SOURCES.has(source) || !isValidExternalId(externalId)) {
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
    !isValidExternalId(externalId) ||
    !isSnoozePreset(preset) ||
    timezoneOffset === null
  ) {
    return;
  }

  const requestHeaders = await headers();
  const usePastSnooze =
    isE2eJiraMockRequest(requestHeaders.get(E2E_JIRA_MOCK_HEADER)) &&
    requestHeaders.get(E2E_SNOOZE_PAST_HEADER)?.trim() === "1";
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
  if (!ALLOWED_SOURCES.has(source) || !isValidExternalId(externalId)) {
    return;
  }

  await restoreItem(user.id, source, externalId);
  revalidatePath("/");
}

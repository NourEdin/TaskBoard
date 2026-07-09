/** Task identity for timer start/stop and active-timer display. */
export type TimerTaskRef = {
  source: "jira" | "manual" | "gitlab";
  externalId: string;
  label: string;
  jiraProjectKey?: string;
  gitlabProjectPath?: string;
};

export type KimaiProject = {
  id: number;
  name: string;
};

export type KimaiActivity = {
  id: number;
  name: string;
  projectId: number;
};

/** Kimai timesheet entry from GET /api/timesheets (and related endpoints). */
export type KimaiTimesheet = {
  id: number;
  begin: string;
  end: string | null;
  duration: number;
  description: string | null;
  project: KimaiProject | number;
  activity: KimaiActivity | number;
};

/** Active timer snapshot returned to the client (no API token). */
export type ActiveTimerState = {
  timesheetId: number;
  label: string;
  begin: string;
  /** Kimai `duration` at the time the snapshot was taken. */
  elapsedSeconds: number;
  /** When `elapsedSeconds` was read from Kimai (ISO). Used to tick on the client. */
  elapsedComputedAt: string;
  task?: TimerTaskRef;
};

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  getActiveTimerAction,
  stopTimerAction,
  type TimerActionResult,
} from "@/app/actions/timer";
import { KimaiStartModal } from "@/app/components/kimai-start-modal";
import type { KimaiTimesheetRow } from "@/lib/kimai-list-query";
import type {
  ActiveTimerState,
  KimaiProject,
  TimerTaskRef,
} from "@/lib/kimai/types";
import type { TimerRowProps } from "@/lib/kimai/timer-row";

const ACTIVE_TIMER_POLL_MS = 30_000;

type KimaiTimerContextValue = TimerRowProps & {
  onStartWithoutMapping: (task: TimerTaskRef) => void;
  applyTimerResult: (result: TimerActionResult) => TimerActionResult;
  stopActiveTimer: () => Promise<TimerActionResult>;
  lastStoppedRow: KimaiTimesheetRow | null;
};

const KimaiTimerContext = createContext<KimaiTimerContextValue | null>(null);

type KimaiTimerProviderProps = {
  hasKimaiToken: boolean;
  activeTimer: ActiveTimerState | null;
  kimaiProjects: KimaiProject[];
  children: ReactNode;
};

export function KimaiTimerProvider({
  hasKimaiToken,
  activeTimer: initialActiveTimer,
  kimaiProjects,
  children,
}: KimaiTimerProviderProps) {
  const [modalTask, setModalTask] = useState<TimerTaskRef | null>(null);
  const [activeTimer, setActiveTimer] = useState<ActiveTimerState | null>(
    initialActiveTimer,
  );
  const [lastStoppedRow, setLastStoppedRow] = useState<KimaiTimesheetRow | null>(
    null,
  );
  const router = useRouter();

  const refreshActiveTimer = useCallback(async () => {
    const result = await getActiveTimerAction();
    if (result.ok) {
      setActiveTimer(result.active);
    }
    return result;
  }, []);

  useEffect(() => {
    if (!hasKimaiToken) {
      return;
    }

    const intervalId = window.setInterval(() => {
      void refreshActiveTimer();
    }, ACTIVE_TIMER_POLL_MS);

    return () => window.clearInterval(intervalId);
  }, [hasKimaiToken, refreshActiveTimer]);

  const applyTimerResult = useCallback((result: TimerActionResult) => {
    if (result.ok) {
      setActiveTimer(result.active);
      if (result.stoppedRow) {
        setLastStoppedRow(result.stoppedRow);
      }
      router.refresh();
    }
    return result;
  }, [router]);

  const stopActiveTimer = useCallback(async () => {
    // Resolve the active entry on the server to avoid stale client timesheet ids.
    const result = await stopTimerAction({});
    return applyTimerResult(result);
  }, [applyTimerResult]);

  const onStartWithoutMapping = useCallback((task: TimerTaskRef) => {
    setModalTask(task);
  }, []);

  const closeModal = useCallback(() => {
    setModalTask(null);
  }, []);

  return (
    <KimaiTimerContext.Provider
      value={{
        hasKimaiToken,
        activeTimer,
        onStartWithoutMapping,
        applyTimerResult,
        stopActiveTimer,
        lastStoppedRow,
      }}
    >
      {children}
      {modalTask ? (
        <KimaiStartModal
          task={modalTask}
          kimaiProjects={kimaiProjects}
          onClose={closeModal}
        />
      ) : null}
    </KimaiTimerContext.Provider>
  );
}

export function useKimaiTimer(): KimaiTimerContextValue {
  const context = useContext(KimaiTimerContext);
  if (!context) {
    return {
      hasKimaiToken: false,
      activeTimer: null,
      onStartWithoutMapping: () => {},
      applyTimerResult: (result) => result,
      stopActiveTimer: async () => ({
        ok: false,
        error: "Kimai timer is unavailable.",
      }),
      lastStoppedRow: null,
    };
  }
  return context;
}

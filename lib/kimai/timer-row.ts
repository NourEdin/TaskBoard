import type { ActiveTimerState, TimerTaskRef } from "@/lib/kimai/types";

export type TimerRowProps = {
  hasKimaiToken?: boolean;
  activeTimer?: ActiveTimerState | null;
  onStartWithoutMapping?: (task: TimerTaskRef) => void;
};

export function getTimerActiveRowClass(isActive: boolean): string {
  return isActive ? "border-l-4 border-l-teal-400 bg-teal-400/5" : "";
}

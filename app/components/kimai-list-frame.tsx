"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  applyKimaiListQueryToSearchParams,
  type KimaiListParams,
  type KimaiRangePreset,
  type KimaiSortDirection,
  type KimaiSortField,
  type KimaiStateFilter,
} from "@/lib/kimai-list-params";

type NavigateOverrides = Partial<{
  search: string;
  project: string;
  activity: string;
  state: KimaiStateFilter | "";
  range: KimaiRangePreset;
  sortField: KimaiSortField;
  sortOrder: KimaiSortDirection;
}>;

type KimaiListNavigationContextValue = {
  navigate: (overrides: NavigateOverrides) => void;
  isPending: boolean;
};

type KimaiListCountsContextValue = {
  visibleCount: number;
  setVisibleCount: (count: number) => void;
};

const KimaiListNavigationContext =
  createContext<KimaiListNavigationContextValue | null>(null);

const KimaiListCountsContext = createContext<KimaiListCountsContextValue | null>(
  null,
);

export function useKimaiListNavigation(): KimaiListNavigationContextValue {
  const context = useContext(KimaiListNavigationContext);
  if (!context) {
    throw new Error("useKimaiListNavigation must be used within KimaiListFrame");
  }
  return context;
}

export function useKimaiListCounts(): KimaiListCountsContextValue {
  const context = useContext(KimaiListCountsContext);
  if (!context) {
    throw new Error("useKimaiListCounts must be used within KimaiListFrame");
  }
  return context;
}

type KimaiListFrameProps = {
  listKey: string;
  listParams: KimaiListParams;
  initialVisibleCount: number;
  children: ReactNode;
};

export function KimaiListFrame({
  listKey,
  listParams,
  initialVisibleCount,
  children,
}: KimaiListFrameProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [visibleCount, setVisibleCount] = useState(initialVisibleCount);

  useEffect(() => {
    setVisibleCount(initialVisibleCount);
  }, [listKey, initialVisibleCount]);

  function navigate(overrides: NavigateOverrides) {
    const query = applyKimaiListQueryToSearchParams(
      new URLSearchParams(searchParams.toString()),
      listParams,
      overrides,
    );

    startTransition(() => {
      router.push(query ? `/${query}` : "/", { scroll: false });
    });
  }

  return (
    <KimaiListNavigationContext.Provider value={{ navigate, isPending }}>
      <KimaiListCountsContext.Provider value={{ visibleCount, setVisibleCount }}>
        <div
          className="relative mt-4 overflow-hidden rounded-[var(--radius)] border border-border bg-card"
          aria-busy={isPending}
        >
          {isPending ? (
            <div
              className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-muted"
              aria-hidden="true"
            >
              <div className="jira-list-loading-bar h-full w-1/3 bg-primary" />
            </div>
          ) : null}
          <div
            className={
              isPending
                ? "pointer-events-none opacity-60 transition-opacity"
                : "transition-opacity"
            }
          >
            {children}
          </div>
          {isPending ? (
            <p className="sr-only" role="status">
              Loading Kimai timesheets
            </p>
          ) : null}
        </div>
      </KimaiListCountsContext.Provider>
    </KimaiListNavigationContext.Provider>
  );
}

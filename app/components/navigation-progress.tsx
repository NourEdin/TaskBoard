"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

function isInternalNavigation(
  anchor: HTMLAnchorElement,
  pathname: string,
): boolean {
  if (!anchor.href || anchor.target === "_blank" || anchor.hasAttribute("download")) {
    return false;
  }

  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) {
    return false;
  }

  const current = `${pathname}${window.location.search}`;
  const target = `${url.pathname}${url.search}`;
  return target !== current;
}

export function NavigationProgress() {
  const pathname = usePathname();
  const [isNavigating, setIsNavigating] = useState(false);

  useEffect(() => {
    setIsNavigating(false);
  }, [pathname]);

  useEffect(() => {
    if (!isNavigating) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setIsNavigating(false);
    }, 90_000);

    return () => window.clearTimeout(timeoutId);
  }, [isNavigating]);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const anchor = (event.target as Element).closest("a");
      if (!anchor || !isInternalNavigation(anchor, pathname)) {
        return;
      }

      setIsNavigating(true);
    }

    function handlePopState() {
      setIsNavigating(true);
    }

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handlePopState);
    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handlePopState);
    };
  }, [pathname]);

  if (!isNavigating) {
    return null;
  }

  return (
    <>
      <div
        className="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-muted"
        aria-hidden="true"
      >
        <div className="jira-list-loading-bar h-full w-1/3 bg-primary" />
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        Loading page…
      </p>
    </>
  );
}

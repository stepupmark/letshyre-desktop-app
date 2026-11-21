import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";

// A screen reader hears nothing when a single-page app swaps screens. Name the window after
// the page's heading, and when the old focus went away with the old screen, move it there.
export function useRouteAnnouncer(): void {
  const { pathname } = useLocation();
  const { i18n } = useTranslation();
  const shownPath = useRef<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const heading = document.querySelector("h1");
      const name = heading?.textContent?.trim();
      document.title = name ? `${name} · LetsHyre` : "LetsHyre Secure Interview";
      const isNavigation = shownPath.current !== null && shownPath.current !== pathname;
      shownPath.current = pathname;
      if (isNavigation && heading && document.activeElement === document.body) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);
}

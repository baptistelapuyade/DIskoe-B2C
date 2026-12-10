"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

// UX-27, point 6 of the Figma rule card "Ladezustand von Buttons": after about
// ten seconds of loading, a line under the button says that it takes longer
// than usual. The line is a live region (`role="status"`) that exists from the
// start, empty and out of the layout, so that a screen reader announces the
// text when it appears.
export const LONG_WAIT_MS = 10_000;

export function LongWaitHint({
  active,
  text,
  className = "",
}: {
  // True while the button is in its loading state.
  active: boolean;
  text: string;
  className?: string;
}) {
  const [long, setLong] = useState(false);

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setLong(true), LONG_WAIT_MS);
    return () => {
      window.clearTimeout(timer);
      setLong(false);
    };
  }, [active]);

  return (
    <p
      role="status"
      className={
        long
          ? `text-muted-foreground mt-2 text-sm leading-5 ${className}`.trim()
          : "sr-only"
      }
    >
      {long ? text : ""}
    </p>
  );
}

// For buttons that sit in a row of actions inside their own form (so the hint
// cannot stand under the button without widening the form and pushing the
// buttons beside it): the row is wrapped in a scope, the button reports its
// loading state with `useReportBusy`, and the hint stands once under the whole
// row.
const BusyContext = createContext<((busy: boolean) => void) | null>(null);

export function LongWaitScope({
  text,
  children,
}: {
  text: string;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <BusyContext.Provider value={setBusy}>
      {children}
      <LongWaitHint active={busy} text={text} />
    </BusyContext.Provider>
  );
}

export function useReportBusy(busy: boolean) {
  const report = useContext(BusyContext);
  useEffect(() => {
    if (!report) return;
    report(busy);
    return () => report(false);
  }, [busy, report]);
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { CAPTURE_LIMITS } from "@/lib/domain/capture";

// While a reading runs the page asks the server again every few seconds. The
// server decides what to show (reading, slow, result, failed), so the screen
// changes by itself. Paused while the tab is hidden.
export function ReadingRefresh() {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, CAPTURE_LIMITS.pollMs);

    return () => window.clearInterval(timer);
  }, [router]);

  return null;
}

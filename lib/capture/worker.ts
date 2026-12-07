// Tells the reading service (Edge Function `capture-worker`) that a run is
// waiting. The answer is 202 at once; the reading runs on in the background.
// A failed call is not an error for the organizer: the sweep of the service
// (pg_cron, every minute) picks up a run nobody started. Nothing about the
// material is logged, only the outcome.
export async function startCaptureWorker(runId: string): Promise<boolean> {
  const url = process.env.CAPTURE_WORKER_URL;
  const secret = process.env.CAPTURE_WORKER_SECRET;

  if (!url || !secret || !URL.canParse(url)) {
    console.error("capture worker not configured");
    return false;
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-worker-secret": secret,
      },
      body: JSON.stringify({ action: "extract", runId }),
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });

    if (!response.ok) {
      console.error(`capture worker answered ${response.status}`);
    }
    return response.ok;
  } catch {
    console.error("capture worker not reached");
    return false;
  }
}

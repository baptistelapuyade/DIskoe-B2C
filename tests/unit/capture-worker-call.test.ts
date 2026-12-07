import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { startCaptureWorker } from "@/lib/capture/worker";

// The call of the app to the reading service (Edge Function capture-worker).
// It must never throw and never log the secret.

const URL_OK = "https://example.invalid/functions/v1/capture-worker";
const SECRET = "s3cret-s3cret-s3cret-s3cret-s3cret";
const RUN = "33333333-3333-4333-8333-333333333333";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("CAPTURE_WORKER_URL", URL_OK);
  vi.stubEnv("CAPTURE_WORKER_SECRET", SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("startCaptureWorker", () => {
  it("posts the extract action with the secret header", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 202 });
    vi.stubGlobal("fetch", fetchMock);

    expect(await startCaptureWorker(RUN)).toBe(true);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(URL_OK);
    expect(init.method).toBe("POST");
    expect(init.headers["x-worker-secret"]).toBe(SECRET);
    expect(JSON.parse(init.body)).toEqual({ action: "extract", runId: RUN });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("returns false and calls nothing when the URL is missing", async () => {
    vi.stubEnv("CAPTURE_WORKER_URL", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    expect(await startCaptureWorker(RUN)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns false and calls nothing when the secret is missing", async () => {
    vi.stubEnv("CAPTURE_WORKER_SECRET", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    expect(await startCaptureWorker(RUN)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns false when the URL does not parse", async () => {
    vi.stubEnv("CAPTURE_WORKER_URL", "not a url");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    expect(await startCaptureWorker(RUN)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns false on a non-2xx answer without throwing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 500 }),
    );

    expect(await startCaptureWorker(RUN)).toBe(false);
  });

  it("returns false when the network fails or times out", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));

    expect(await startCaptureWorker(RUN)).toBe(false);
  });

  it("never logs the secret or the run id", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 401 }),
    );
    await startCaptureWorker(RUN);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error(SECRET)));
    await startCaptureWorker(RUN);

    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toContain(SECRET);
    expect(logged).not.toContain(RUN);
  });
});

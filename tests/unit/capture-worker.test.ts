import { describe, expect, it } from "vitest";

import {
  ProviderError,
  type ExtractionProvider,
} from "../../supabase/functions/_shared/capture/provider";
import {
  MAX_ATTEMPTS,
  handleRequest,
  processRun,
  purgeMaterial,
  sweep,
  type ClaimedRun,
  type FinalStatus,
  type WorkerDeps,
} from "../../supabase/functions/_shared/capture/worker";

const RUN = "0f1e2d3c-4b5a-4968-8776-655443322110";
const SECRET = "s".repeat(32);

type Finished = {
  runId: string;
  status: FinalStatus;
  result: unknown;
  model: string | null;
  errorCode: string | null;
};

function makeDeps(
  overrides: Partial<WorkerDeps> & {
    run?: ClaimedRun | null;
    answer?: unknown | Error;
    files?: Record<string, Uint8Array | null>;
  } = {},
) {
  const finished: Finished[] = [];
  const released: string[] = [];
  const logs: Array<Record<string, string | number | boolean>> = [];
  const removed: string[][] = [];
  const claimed: string[] = [];
  const downloaded: string[] = [];

  const answer = overrides.answer ?? {
    title: { value: "Nachtschicht", uncertain: false },
  };
  const provider: ExtractionProvider = {
    model: "fake-model",
    async generate(input) {
      input.onUsage?.({
        promptTokens: 900,
        outputTokens: 120,
        thoughtTokens: 30,
      });
      if (answer instanceof Error) throw answer;
      return answer;
    },
  };
  const files = overrides.files ?? { "u/a.jpg": new Uint8Array([1, 2, 3]) };

  const deps: WorkerDeps = {
    provider,
    async claim(runId) {
      claimed.push(runId);
      return overrides.run === undefined
        ? { id: runId, source_text: null, attempts: 1 }
        : overrides.run;
    },
    async loadFlyers() {
      return Object.keys(files).map((path, index) => ({
        position: index + 1,
        path,
        mimeType: "image/jpeg",
      }));
    },
    async download(path) {
      downloaded.push(path);
      return files[path] ?? null;
    },
    async finish(runId, status, result, model, errorCode) {
      finished.push({ runId, status, result, model, errorCode });
      return true;
    },
    async release(runId) {
      released.push(runId);
    },
    async listPending() {
      return [];
    },
    async purge() {
      return [];
    },
    async removeFiles(paths) {
      removed.push(paths);
    },
    now: () => new Date("2026-11-01T12:00:00Z"),
    log: (entry) => logs.push(entry),
    ...overrides,
  };
  return { deps, finished, released, logs, removed, claimed, downloaded };
}

describe("processRun", () => {
  it("logs the token counts of a reading, and nothing else about its content", async () => {
    const { deps, logs } = makeDeps();
    await processRun(deps, RUN);
    expect(logs.at(-1)).toMatchObject({
      outcome: "done",
      tokens_in: 900,
      tokens_out: 120,
      tokens_think: 30,
    });
  });

  it("logs which thinking level the reading used, so a measurement can be traced", async () => {
    const plain = makeDeps();
    await processRun(plain.deps, RUN);
    expect(plain.logs.at(-1)).toMatchObject({ thinking: "default" });

    const set = makeDeps();
    set.deps.provider = { ...set.deps.provider!, thinkingLevel: "low" };
    await processRun(set.deps, RUN);
    expect(set.logs.at(-1)).toMatchObject({ outcome: "done", thinking: "low" });
  });

  it("claims, reads and finishes a run as done", async () => {
    const { deps, finished, logs } = makeDeps();
    expect(await processRun(deps, RUN)).toBe("done");
    expect(finished).toHaveLength(1);
    expect(finished[0]).toMatchObject({
      runId: RUN,
      status: "done",
      model: "fake-model",
      errorCode: null,
    });
    expect((finished[0].result as { version: number }).version).toBe(1);
    expect(logs.at(-1)).toMatchObject({
      event: "capture_run",
      run: RUN,
      outcome: "done",
    });
  });

  it("finishes as empty when nothing was found", async () => {
    const { deps, finished } = makeDeps({ answer: {} });
    expect(await processRun(deps, RUN)).toBe("empty");
    expect(finished[0]).toMatchObject({
      status: "empty",
      result: null,
      errorCode: null,
    });
  });

  it("does nothing for a run someone else holds or that is finished", async () => {
    const { deps, finished, downloaded } = makeDeps({ run: null });
    expect(await processRun(deps, RUN)).toBe("skipped");
    expect(finished).toEqual([]);
    expect(downloaded).toEqual([]);
  });

  it("does not claim a run when the provider is not configured", async () => {
    const { deps, claimed } = makeDeps({ provider: null });
    expect(await processRun(deps, RUN)).toBe("not_configured");
    expect(claimed).toEqual([]);
  });

  it("fails as unreadable when a file is gone", async () => {
    const { deps, finished, released } = makeDeps({
      files: { "u/a.jpg": null },
    });
    expect(await processRun(deps, RUN)).toBe("failed");
    expect(finished[0]).toMatchObject({
      status: "failed",
      errorCode: "unreadable",
    });
    expect(released).toEqual([]);
  });

  it("reads the images in position order", async () => {
    const { deps, downloaded } = makeDeps({
      files: {
        "u/1.jpg": new Uint8Array([1]),
        "u/2.jpg": new Uint8Array([2]),
        "u/3.jpg": new Uint8Array([3]),
      },
      async loadFlyers() {
        return [
          { position: 3, path: "u/3.jpg", mimeType: "image/jpeg" },
          { position: 1, path: "u/1.jpg", mimeType: "image/jpeg" },
          { position: 2, path: "u/2.jpg", mimeType: "image/jpeg" },
        ];
      },
    });
    await processRun(deps, RUN);
    expect(downloaded).toEqual(["u/1.jpg", "u/2.jpg", "u/3.jpg"]);
  });

  it("reads a text-only run", async () => {
    const { deps, finished } = makeDeps({
      run: { id: RUN, source_text: "Nachtschicht am 20.11.", attempts: 1 },
      files: {},
      answer: {
        title: {
          value: "Nachtschicht",
          evidence: "Nachtschicht",
          uncertain: false,
        },
      },
    });
    expect(await processRun(deps, RUN)).toBe("done");
    expect(finished[0].status).toBe("done");
  });

  describe("failures", () => {
    const transient = new ProviderError(
      "provider_unavailable",
      true,
      "generate 429",
    );

    it("puts a retryable failure back in the queue while attempts are left", async () => {
      for (let attempts = 1; attempts < MAX_ATTEMPTS; attempts += 1) {
        const { deps, finished, released } = makeDeps({
          run: { id: RUN, source_text: null, attempts },
          answer: transient,
        });
        expect(await processRun(deps, RUN)).toBe("released");
        expect(released).toEqual([RUN]);
        expect(finished).toEqual([]);
      }
    });

    it("gives up on the last attempt with the provider's code", async () => {
      const { deps, finished, released } = makeDeps({
        run: { id: RUN, source_text: null, attempts: MAX_ATTEMPTS },
        answer: transient,
      });
      expect(await processRun(deps, RUN)).toBe("failed");
      expect(finished[0]).toMatchObject({
        status: "failed",
        errorCode: "provider_unavailable",
      });
      expect(released).toEqual([]);
    });

    it("does not retry what cannot work", async () => {
      const { deps, finished, released } = makeDeps({
        answer: new ProviderError("provider_error", false, "generate 403"),
      });
      expect(await processRun(deps, RUN)).toBe("failed");
      expect(finished[0]).toMatchObject({
        status: "failed",
        errorCode: "provider_error",
      });
      expect(released).toEqual([]);
    });

    it("logs the step and status of a refused provider call", async () => {
      const { deps, logs } = makeDeps({
        answer: new ProviderError("provider_error", false, "generate 400"),
      });
      await processRun(deps, RUN);
      expect(logs).toContainEqual(
        expect.objectContaining({
          outcome: "failed",
          code: "provider_error",
          detail: "generate 400",
        }),
      );
    });

    it("fails blocked material as unreadable", async () => {
      const { deps, finished } = makeDeps({
        answer: new ProviderError("unreadable", false, "blocked"),
      });
      await processRun(deps, RUN);
      expect(finished[0]).toMatchObject({
        status: "failed",
        errorCode: "unreadable",
      });
    });
  });

  it("never logs material, values or paths", async () => {
    const { deps, logs } = makeDeps({
      run: { id: RUN, source_text: "GEHEIMER TEXT", attempts: 1 },
      answer: {
        title: {
          value: "Geheimer Titel",
          evidence: "GEHEIMER TEXT",
          uncertain: false,
        },
      },
      files: { "uid-123/secret-path.jpg": new Uint8Array([1]) },
    });
    await processRun(deps, RUN);
    const text = JSON.stringify(logs);
    expect(text).not.toContain("GEHEIMER");
    expect(text).not.toContain("Geheimer");
    expect(text).not.toContain("secret-path");
    expect(text).not.toContain("uid-123");
  });
});

describe("sweep and purge", () => {
  it("processes the pending runs and counts them", async () => {
    const { deps, claimed } = makeDeps({
      async listPending() {
        return ["a", "b"];
      },
    });
    expect(await sweep(deps)).toBe(2);
    expect(claimed).toEqual(["a", "b"]);
  });

  it("stops when the time budget is used up", async () => {
    let clock = 0;
    const { deps, claimed } = makeDeps({
      async listPending() {
        return ["a", "b"];
      },
      now: () => new Date((clock += 90_000)),
    });
    await sweep(deps);
    expect(claimed.length).toBeLessThan(2);
  });

  it("removes the files the database function returned", async () => {
    const { deps, removed, logs } = makeDeps({
      async purge() {
        return ["u/a.jpg", "u/b.jpg"];
      },
    });
    expect(await purgeMaterial(deps)).toBe(2);
    expect(removed).toEqual([["u/a.jpg", "u/b.jpg"]]);
    expect(logs.at(-1)).toMatchObject({ event: "capture_purge", files: 2 });
  });

  it("does not call storage when there is nothing to remove", async () => {
    const { deps, removed } = makeDeps();
    expect(await purgeMaterial(deps)).toBe(0);
    expect(removed).toEqual([]);
  });
});

function post(
  body: unknown,
  headers: Record<string, string> = { "x-worker-secret": SECRET },
) {
  return new Request("https://example.test/functions/v1/capture-worker", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("handleRequest", () => {
  it("refuses everything when no usable secret is configured", async () => {
    const { deps } = makeDeps();
    for (const secret of [undefined, "", "short"]) {
      const { response } = await handleRequest(
        post({ action: "sweep" }),
        deps,
        secret,
      );
      expect(response.status).toBe(500);
    }
  });

  it("refuses a missing or wrong secret and wrong methods", async () => {
    const { deps, claimed } = makeDeps();
    const wrongHeaders: Array<Record<string, string>> = [
      {},
      { "x-worker-secret": "wrong" },
      { "x-worker-secret": SECRET + "x" },
    ];
    for (const headers of wrongHeaders) {
      const { response, background } = await handleRequest(
        post({ action: "extract", runId: RUN }, headers),
        deps,
        SECRET,
      );
      expect(response.status).toBe(401);
      expect(background).toBeUndefined();
    }
    const get = new Request("https://example.test/", {
      method: "GET",
      headers: { "x-worker-secret": SECRET },
    });
    expect((await handleRequest(get, deps, SECRET)).response.status).toBe(405);
    expect(claimed).toEqual([]);
  });

  it("answers 202 at once and does the work in the background", async () => {
    const { deps, finished } = makeDeps();
    const { response, background } = await handleRequest(
      post({ action: "extract", runId: RUN }),
      deps,
      SECRET,
    );
    expect(response.status).toBe(202);
    expect(finished).toEqual([]);
    await background;
    expect(finished).toHaveLength(1);
  });

  it("validates the run id and the action", async () => {
    const { deps, claimed } = makeDeps();
    for (const body of [
      { action: "extract" },
      { action: "extract", runId: "1; drop table capture_runs" },
      { action: "extract", runId: 5 },
      { action: "nothing" },
      {},
      "not json",
    ]) {
      const { response } = await handleRequest(post(body), deps, SECRET);
      expect(response.status).toBe(400);
    }
    expect(claimed).toEqual([]);
  });

  it("starts sweep and purge", async () => {
    const { deps, logs } = makeDeps();
    const a = await handleRequest(post({ action: "sweep" }), deps, SECRET);
    const b = await handleRequest(post({ action: "purge" }), deps, SECRET);
    expect([a.response.status, b.response.status]).toEqual([202, 202]);
    await Promise.all([a.background, b.background]);
    expect(logs.map((l) => l.event)).toEqual([
      "capture_sweep",
      "capture_purge",
    ]);
  });

  it("turns a crash in the background into a log line, not an unhandled rejection", async () => {
    const { deps, logs } = makeDeps({
      async claim() {
        throw new Error("db down");
      },
    });
    const { background } = await handleRequest(
      post({ action: "extract", runId: RUN }),
      deps,
      SECRET,
    );
    await background;
    expect(logs.at(-1)).toMatchObject({
      event: "capture_run",
      outcome: "crashed",
    });
  });
});

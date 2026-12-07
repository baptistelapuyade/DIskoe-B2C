import { beforeEach, describe, expect, it, vi } from "vitest";

// Server actions of the capture input and reading (Welle 2, PR 1), run against
// a fake Supabase client. They check the wiring: who may call, what is sent to
// the database and the worker, and that a failing clean-up never blocks the
// organizer. They do not prove the database behaviour (see test:rls).

const PROFILE = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const RUN = "33333333-3333-4333-8333-333333333333";
const ASSET = "44444444-4444-4444-8444-444444444444";

class Redirect extends Error {
  constructor(public readonly to: string) {
    super(`redirect:${to}`);
  }
}
class NotFound extends Error {}

const rpc = vi.fn();
const upload = vi.fn();
const remove = vi.fn();
const insertSingle = vi.fn();
const maybeSingle = vi.fn();
const getUser = vi.fn();
const startWorker = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Redirect(to);
  },
  notFound: () => {
    throw new NotFound();
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/capture/worker", () => ({
  startCaptureWorker: (id: string) => startWorker(id),
}));
vi.mock("@/lib/auth/server", () => ({
  requireOwner: async () => ({ profiles: [{ id: PROFILE }] }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc,
    auth: { getUser },
    storage: { from: () => ({ upload, remove }) },
    from: () => ({
      insert: () => ({ select: () => ({ single: insertSingle }) }),
      select: () => ({ eq: () => ({ maybeSingle }) }),
    }),
  }),
}));

import {
  abortToManual,
  removeCaptureFlyer,
  restartInput,
  retryCapture,
  startCaptureRun,
  uploadCaptureFlyer,
} from "@/app/(organizer)/organizer/events/new/actions";

// A real 1x1 PNG: the check reads the image size, so a bare signature is not
// enough. `padding` grows the file for the size limit.
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

function jpeg(padding = 0): File {
  const bytes = new Uint8Array(PNG_1X1.length + padding);
  bytes.set(PNG_1X1);
  return new File([bytes], "flyer.png", { type: "image/png" });
}

function form(entries: Record<string, string | File>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
}

async function redirected(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof Redirect) return error.to;
    throw error;
  }
  throw new Error("no redirect");
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  getUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
  upload.mockResolvedValue({ error: null });
  remove.mockResolvedValue({ error: null });
  insertSingle.mockResolvedValue({ data: { id: ASSET }, error: null });
  rpc.mockResolvedValue({ data: RUN, error: null });
  startWorker.mockResolvedValue(true);
});

describe("uploadCaptureFlyer", () => {
  it("stores a PNG under the user's folder and returns the asset", async () => {
    const result = await uploadCaptureFlyer(PROFILE, form({ image: jpeg() }));

    expect(result).toEqual({
      status: "ok",
      assetId: ASSET,
      fileName: "flyer.png",
    });
    const [path, , options] = upload.mock.calls[0];
    expect(path).toMatch(/^user-1\/[0-9a-f-]{36}\.png$/);
    expect(options).toMatchObject({ contentType: "image/png", upsert: false });
  });

  it("refuses a profile that is not the caller's", async () => {
    await expect(
      uploadCaptureFlyer(OTHER, form({ image: jpeg() })),
    ).rejects.toBeInstanceOf(NotFound);
    expect(upload).not.toHaveBeenCalled();
  });

  it("answers format for an image whose size cannot be read", async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
    const broken = new File([bytes], "a.jpg", { type: "image/jpeg" });

    expect(await uploadCaptureFlyer(PROFILE, form({ image: broken }))).toEqual({
      status: "error",
      code: "format",
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it("answers format for a non-image and does not touch storage", async () => {
    const text = new File(["hello"], "a.jpg", { type: "image/jpeg" });
    const result = await uploadCaptureFlyer(PROFILE, form({ image: text }));

    expect(result).toEqual({ status: "error", code: "format" });
    expect(upload).not.toHaveBeenCalled();
  });

  it("answers format when no file came", async () => {
    expect(await uploadCaptureFlyer(PROFILE, form({}))).toEqual({
      status: "error",
      code: "format",
    });
  });

  it("answers tooBig above 5 MB with the size", async () => {
    const result = await uploadCaptureFlyer(
      PROFILE,
      form({ image: jpeg(5 * 1024 * 1024 + 10) }),
    );

    expect(result).toMatchObject({ status: "error", code: "tooBig" });
    expect(upload).not.toHaveBeenCalled();
  });

  it("answers failed when storage refuses, and writes no row", async () => {
    upload.mockResolvedValue({ error: { message: "nope" } });

    expect(await uploadCaptureFlyer(PROFILE, form({ image: jpeg() }))).toEqual({
      status: "error",
      code: "failed",
    });
    expect(insertSingle).not.toHaveBeenCalled();
  });

  it("answers failed when the row cannot be written", async () => {
    insertSingle.mockResolvedValue({ data: null, error: { code: "42501" } });

    expect(await uploadCaptureFlyer(PROFILE, form({ image: jpeg() }))).toEqual({
      status: "error",
      code: "failed",
    });
  });

  it("answers failed when nobody is signed in", async () => {
    getUser.mockResolvedValue({ data: { user: null } });

    expect(await uploadCaptureFlyer(PROFILE, form({ image: jpeg() }))).toEqual({
      status: "error",
      code: "failed",
    });
  });

  it("answers failed, not an exception, when storage throws", async () => {
    upload.mockRejectedValue(new Error("network"));

    expect(await uploadCaptureFlyer(PROFILE, form({ image: jpeg() }))).toEqual({
      status: "error",
      code: "failed",
    });
  });
});

describe("removeCaptureFlyer", () => {
  it("removes the file of the asset", async () => {
    maybeSingle.mockResolvedValue({
      data: { private_object_path: "user-1/x.jpg" },
    });

    await removeCaptureFlyer(ASSET);

    expect(remove).toHaveBeenCalledWith(["user-1/x.jpg"]);
  });

  it("rejects an id that is not a UUID", async () => {
    await expect(removeCaptureFlyer("not-a-uuid")).rejects.toBeInstanceOf(
      NotFound,
    );
  });

  it("never throws when the lookup fails", async () => {
    maybeSingle.mockRejectedValue(new Error("down"));

    await expect(removeCaptureFlyer(ASSET)).resolves.toBeUndefined();
  });
});

describe("startCaptureRun", () => {
  it("creates the run, calls the worker and shows the reading page", async () => {
    const to = await redirected(
      startCaptureRun({ profileId: PROFILE, assetIds: [ASSET], text: "" }),
    );

    expect(to).toBe(`/organizer/events/new?profile=${PROFILE}`);
    expect(rpc).toHaveBeenCalledWith("create_capture_run", {
      p_profile_id: PROFILE,
      p_asset_ids: [ASSET],
      p_text: "",
    });
    expect(startWorker).toHaveBeenCalledWith(RUN);
  });

  it("still shows the reading page when the worker is unreachable", async () => {
    startWorker.mockResolvedValue(false);

    const to = await redirected(
      startCaptureRun({ profileId: PROFILE, assetIds: [], text: "Fr 20 Uhr" }),
    );

    expect(to).toBe(`/organizer/events/new?profile=${PROFILE}`);
  });

  it("answers missing without a database call when there is no input", async () => {
    expect(
      await startCaptureRun({ profileId: PROFILE, assetIds: [], text: "  \n" }),
    ).toEqual({ status: "error", code: "missing" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("answers textTooLong above 20,000 characters", async () => {
    expect(
      await startCaptureRun({
        profileId: PROFILE,
        assetIds: [],
        text: "a".repeat(20_001),
      }),
    ).toEqual({ status: "error", code: "textTooLong" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("accepts exactly 20,000 characters", async () => {
    const to = await redirected(
      startCaptureRun({
        profileId: PROFILE,
        assetIds: [],
        text: "a".repeat(20_000),
      }),
    );

    expect(to).toContain(PROFILE);
  });

  it("answers tooMany for more than three images", async () => {
    const ids = [1, 2, 3, 4].map(
      (n) => `${n}${n}${n}${n}${n}${n}${n}${n}-4444-4444-8444-444444444444`,
    );

    expect(
      await startCaptureRun({ profileId: PROFILE, assetIds: ids, text: "" }),
    ).toEqual({ status: "error", code: "tooMany" });
  });

  it("drops ids that are not UUIDs before the database call", async () => {
    await redirected(
      startCaptureRun({
        profileId: PROFILE,
        assetIds: [ASSET, "../../etc/passwd"],
        text: "",
      }),
    );

    expect(rpc.mock.calls[0][1].p_asset_ids).toEqual([ASSET]);
  });

  it("refuses a profile that is not the caller's", async () => {
    await expect(
      startCaptureRun({ profileId: OTHER, assetIds: [ASSET], text: "" }),
    ).rejects.toBeInstanceOf(NotFound);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("sends the organizer to the open run when one exists (run_open)", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "DK003", details: "run_open", message: "run_open" },
    });

    const to = await redirected(
      startCaptureRun({ profileId: PROFILE, assetIds: [ASSET], text: "" }),
    );

    expect(to).toBe(`/organizer/events/new?profile=${PROFILE}`);
    expect(startWorker).not.toHaveBeenCalled();
  });

  it("sends the organizer to the open run on the unique-index race (23505)", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "23505", details: "", message: "duplicate key" },
    });

    const to = await redirected(
      startCaptureRun({ profileId: PROFILE, assetIds: [ASSET], text: "" }),
    );

    expect(to).toBe(`/organizer/events/new?profile=${PROFILE}`);
  });

  it("answers startFailed on an unknown database error and logs no content", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "XX000", details: "", message: "secret flyer text" },
    });

    expect(
      await startCaptureRun({
        profileId: PROFILE,
        assetIds: [],
        text: "secret flyer text",
      }),
    ).toEqual({ status: "error", code: "startFailed" });

    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toContain("secret flyer text");
  });
});

describe("abortToManual and restartInput", () => {
  const data = () => form({ profileId: PROFILE, runId: RUN });

  it("discards the run, removes the files and opens the manual start", async () => {
    rpc.mockResolvedValue({
      data: ["user-1/a.jpg", "user-1/b.png"],
      error: null,
    });

    const to = await redirected(abortToManual(data()));

    expect(rpc).toHaveBeenCalledWith("discard_capture_run", { p_run_id: RUN });
    expect(remove).toHaveBeenCalledWith(["user-1/a.jpg", "user-1/b.png"]);
    expect(to).toBe(`/organizer/events/new/manual?profile=${PROFILE}`);
  });

  it("does not call storage when no file belonged to the run", async () => {
    rpc.mockResolvedValue({ data: [], error: null });

    await redirected(abortToManual(data()));

    expect(remove).not.toHaveBeenCalled();
  });

  it("still opens the manual start when the discard fails", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501" } });

    expect(await redirected(abortToManual(data()))).toBe(
      `/organizer/events/new/manual?profile=${PROFILE}`,
    );
    expect(remove).not.toHaveBeenCalled();
  });

  it("still opens the manual start when the database throws", async () => {
    rpc.mockRejectedValue(new Error("down"));

    expect(await redirected(abortToManual(data()))).toBe(
      `/organizer/events/new/manual?profile=${PROFILE}`,
    );
  });

  it("still opens the manual start when file removal throws", async () => {
    rpc.mockResolvedValue({ data: ["user-1/a.jpg"], error: null });
    remove.mockRejectedValue(new Error("storage down"));

    expect(await redirected(abortToManual(data()))).toBe(
      `/organizer/events/new/manual?profile=${PROFILE}`,
    );
  });

  it("restartInput opens the input page after discarding", async () => {
    rpc.mockResolvedValue({ data: [], error: null });

    expect(await redirected(restartInput(data()))).toBe(
      `/organizer/events/new/material?profile=${PROFILE}`,
    );
    expect(rpc).toHaveBeenCalledWith("discard_capture_run", { p_run_id: RUN });
  });

  it("rejects a run id that is not a UUID", async () => {
    await expect(
      abortToManual(form({ profileId: PROFILE, runId: "x" })),
    ).rejects.toBeInstanceOf(NotFound);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects a profile that is not the caller's", async () => {
    await expect(
      abortToManual(form({ profileId: OTHER, runId: RUN })),
    ).rejects.toBeInstanceOf(NotFound);
  });
});

describe("retryCapture", () => {
  const data = () => form({ profileId: PROFILE, runId: RUN });

  it("requeues the run and calls the worker", async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    const to = await redirected(retryCapture(data()));

    expect(rpc).toHaveBeenCalledWith("retry_capture_run", { p_run_id: RUN });
    expect(startWorker).toHaveBeenCalledWith(RUN);
    expect(to).toBe(`/organizer/events/new?profile=${PROFILE}`);
  });

  it("does not call the worker when the run could not be requeued", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "DK003" } });

    const to = await redirected(retryCapture(data()));

    expect(startWorker).not.toHaveBeenCalled();
    expect(to).toBe(`/organizer/events/new?profile=${PROFILE}`);
  });
});

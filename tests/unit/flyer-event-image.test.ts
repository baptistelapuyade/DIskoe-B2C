import { beforeEach, describe, expect, it, vi } from "vitest";

// "Use as event image" on a flyer of the reading (Welle 2, PR 2c), run against
// a fake Supabase client: only a flyer of this event's reading can be used, the
// same size checks as for an upload apply, and the picture is an own copy (a
// new file and a new row), never the flyer original that the purge deletes.
// The purge and the storage themselves are covered by the e2e test.

const EVENT = "55555555-5555-4555-8555-555555555555";
const FLYER = "44444444-4444-4444-8444-444444444444";
const FLYER_PATH = "user-1/original-flyer.png";
const NEW_ASSET = "77777777-7777-4777-8777-777777777777";
const NEW_USE = "88888888-8888-4888-8888-888888888888";

const download = vi.fn();
const upload = vi.fn();
const insertAsset = vi.fn();
const createConfirmedEventUse = vi.fn();
const ensureEditableEventDraft = vi.fn();
const revisionUpdates: Array<Record<string, unknown>> = [];
let flyerLinks: Array<{ asset_id: string }> = [];

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({ requireOwner: async () => ({}) }));
vi.mock("@/lib/event/draft", () => ({
  createEventDraft: vi.fn(),
  ensureEditableEventDraft: (...args: unknown[]) =>
    ensureEditableEventDraft(...args),
  loadEventRevision: vi.fn(),
}));
vi.mock("@/lib/event/image-use", () => ({
  createConfirmedEventUse: (...args: unknown[]) =>
    createConfirmedEventUse(...args),
}));
vi.mock("@/lib/event/load", () => ({
  requireOwnedEvent: async () => ({
    userId: "user-1",
    event: { id: EVENT, draftRevisionId: "rev-1" },
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    storage: { from: () => ({ download, upload }) },
    from: (table: string) => {
      if (table === "capture_runs") {
        return {
          select: () => ({ eq: async () => ({ data: [{ id: "run-1" }] }) }),
        };
      }

      if (table === "capture_run_flyers") {
        return {
          select: () => ({
            in: () => ({
              eq: () => ({ limit: async () => ({ data: flyerLinks }) }),
            }),
          }),
        };
      }

      if (table === "media_assets") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  private_object_path: FLYER_PATH,
                  original_filename: "flyer.png",
                },
              }),
            }),
          }),
          insert: (row: Record<string, unknown>) => {
            insertAsset(row);
            return {
              select: () => ({
                single: async () => ({ data: { id: NEW_ASSET }, error: null }),
              }),
            };
          },
        };
      }

      return {
        update: (row: Record<string, unknown>) => {
          revisionUpdates.push(row);
          return {
            eq: () => ({
              select: async () => ({ data: [{ id: "rev-1" }], error: null }),
            }),
          };
        },
      };
    },
  }),
}));

import { adoptFlyerAsEventImage } from "@/app/(organizer)/organizer/events/step-actions";

function png(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(64);

  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12); // IHDR
  new DataView(bytes.buffer).setUint32(16, width);
  new DataView(bytes.buffer).setUint32(20, height);

  return bytes;
}

const blobOf = (bytes: Uint8Array) => ({
  arrayBuffer: async () =>
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
});

beforeEach(() => {
  vi.clearAllMocks();
  revisionUpdates.length = 0;
  flyerLinks = [{ asset_id: FLYER }];
  download.mockResolvedValue({ data: blobOf(png(600, 600)), error: null });
  upload.mockResolvedValue({ error: null });
  createConfirmedEventUse.mockResolvedValue(NEW_USE);
  ensureEditableEventDraft.mockResolvedValue({ revisionId: "rev-1" });
});

describe("adoptFlyerAsEventImage", () => {
  it("refuses a file that is no flyer of this event's reading", async () => {
    flyerLinks = [];

    const result = await adoptFlyerAsEventImage(EVENT, FLYER);

    expect(result).toEqual({ status: "error", code: "failed" });
    expect(download).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  it("refuses an id that is not a uuid", async () => {
    const result = await adoptFlyerAsEventImage(EVENT, "../other");

    expect(result).toEqual({ status: "error", code: "failed" });
    expect(download).not.toHaveBeenCalled();
  });

  it("applies the size check of an upload: too small stays unset", async () => {
    download.mockResolvedValue({ data: blobOf(png(200, 200)), error: null });

    const result = await adoptFlyerAsEventImage(EVENT, FLYER);

    expect(result).toEqual({
      status: "error",
      code: "tooSmall",
      width: 200,
      height: 200,
    });
    expect(upload).not.toHaveBeenCalled();
    expect(revisionUpdates).toHaveLength(0);
  });

  it("makes an own copy: a new file, a new row and a new use", async () => {
    const result = await adoptFlyerAsEventImage(EVENT, FLYER);

    expect(result).toEqual({ status: "ok" });

    const [newPath] = upload.mock.calls[0] as [string];

    expect(newPath).not.toBe(FLYER_PATH);
    expect(newPath.startsWith("user-1/")).toBe(true);
    expect(insertAsset).toHaveBeenCalledWith(
      expect.objectContaining({
        private_object_path: newPath,
        original_filename: "flyer.png",
      }),
    );
    expect(createConfirmedEventUse).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ assetId: NEW_ASSET, eventId: EVENT }),
    );
    expect(NEW_ASSET).not.toBe(FLYER);
    expect(revisionUpdates).toEqual([{ event_image_use_id: NEW_USE }]);
  });
});

import { describe, expect, it, vi } from "vitest";

import { claimPreparedProfiles } from "../../lib/auth/claim";

function client(result: () => unknown) {
  const rpc = vi.fn(async () => result());

  return { rpc: rpc as never, calls: rpc };
}

describe("claimPreparedProfiles", () => {
  it("calls the database function without arguments and returns the number", async () => {
    const c = client(() => ({ data: 2, error: null }));

    await expect(claimPreparedProfiles(c)).resolves.toBe(2);
    expect(c.calls).toHaveBeenCalledWith("claim_prepared_profile");
  });

  it("returns 0 when nothing was assigned", async () => {
    await expect(
      claimPreparedProfiles(client(() => ({ data: 0, error: null }))),
    ).resolves.toBe(0);
  });

  it("returns 0 on a database error instead of failing the sign-in", async () => {
    await expect(
      claimPreparedProfiles(
        client(() => ({ data: null, error: { code: "XX000" } })),
      ),
    ).resolves.toBe(0);
  });

  it("returns 0 when the call throws", async () => {
    await expect(
      claimPreparedProfiles(
        client(() => {
          throw new Error("network");
        }),
      ),
    ).resolves.toBe(0);
  });

  it("ignores an unexpected result", async () => {
    await expect(
      claimPreparedProfiles(client(() => ({ data: "1", error: null }))),
    ).resolves.toBe(0);
  });
});

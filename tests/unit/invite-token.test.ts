import { describe, expect, it } from "vitest";

import { inviteUrl, readInviteToken } from "../../lib/auth/invite-token";

const TOKEN = "0123456789abcdef".repeat(4);

describe("readInviteToken", () => {
  it("reads a token with or without the leading #", () => {
    expect(readInviteToken(`#${TOKEN}`)).toBe(TOKEN);
    expect(readInviteToken(TOKEN)).toBe(TOKEN);
  });

  it("rejects anything that is not a 64 character lower case hex token", () => {
    expect(readInviteToken("")).toBeNull();
    expect(readInviteToken("#")).toBeNull();
    expect(readInviteToken(`#${TOKEN.slice(1)}`)).toBeNull();
    expect(readInviteToken(`#${TOKEN}0`)).toBeNull();
    expect(readInviteToken(`#${TOKEN.toUpperCase()}`)).toBeNull();
    expect(readInviteToken(`#t=${TOKEN}`)).toBeNull();
    expect(readInviteToken("#section-2")).toBeNull();
  });
});

describe("inviteUrl", () => {
  it("puts the token after the # and drops a trailing slash of the origin", () => {
    expect(inviteUrl("https://example.test/", TOKEN)).toBe(
      `https://example.test/invite#${TOKEN}`,
    );
    expect(inviteUrl("http://127.0.0.1:3000", TOKEN)).toBe(
      `http://127.0.0.1:3000/invite#${TOKEN}`,
    );
  });
});

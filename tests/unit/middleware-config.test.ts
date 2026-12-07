import { describe, expect, it } from "vitest";

import { config } from "@/middleware";

// The Node.js middleware must not run for Server Action calls: in the
// production build it clones the request body and loses the file of uploads of
// about 0.5 MB and more. The browser run and the e2e test "a large image
// arrives complete" show the effect; this guards the setting itself.

describe("middleware matcher", () => {
  const [entry] = config.matcher;

  it("has one rule that skips requests with the next-action header", () => {
    expect(config.matcher).toHaveLength(1);
    expect(entry).toMatchObject({
      missing: [{ type: "header", key: "next-action" }],
    });
  });

  it("still runs for pages and leaves out static files", () => {
    const source = (entry as { source: string }).source;
    const matcher = new RegExp(`^${source}$`);

    expect(matcher.test("/organizer")).toBe(true);
    expect(matcher.test("/organizer/events/new")).toBe(true);
    expect(matcher.test("/")).toBe(true);
    expect(matcher.test("/_next/static/chunks/app.js")).toBe(false);
    expect(matcher.test("/logo.png")).toBe(false);
    expect(matcher.test("/favicon.ico")).toBe(false);
  });

  it("keeps the Node.js runtime", () => {
    expect(config.runtime).toBe("nodejs");
  });
});

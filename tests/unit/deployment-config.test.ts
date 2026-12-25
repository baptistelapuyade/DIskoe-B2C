import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import nextConfig from "../../next.config";

// Amplify hands only NEXT_PUBLIC_* variables to the running server. Every other
// name has to be listed in amplify.yml, otherwise the feature behind it is
// silently off in the deployment (this happened to AUTH_ATTEMPT_PEPPER).
describe("amplify.yml", () => {
  it("lists every server-side variable the app reads", () => {
    const provided = new Set(["NODE_ENV", "NEXT_RUNTIME"]);
    const files = execFileSync(
      "git",
      ["ls-files", "app", "lib", "components", "*.ts"],
      { encoding: "utf8" },
    )
      .split("\n")
      .filter(
        (file) =>
          /\.tsx?$/.test(file) &&
          !/^(tests|e2e|supabase|scripts)\//.test(file) &&
          !/^(playwright|vitest)\.config/.test(file),
      );
    const used = new Set(
      files.flatMap((file) =>
        [
          ...readFileSync(file, "utf8").matchAll(/process\.env\.([A-Z0-9_]+)/g),
        ].map((match) => match[1]),
      ),
    );
    const listed = new Set(
      /grep -E '\^\(([^)]+)\)='/
        .exec(readFileSync("amplify.yml", "utf8"))?.[1]
        .split("|"),
    );
    const missing = [...used].filter(
      (name) =>
        !name.startsWith("NEXT_PUBLIC_") &&
        !provided.has(name) &&
        !listed.has(name),
    );

    expect(used).toContain("AUTH_ATTEMPT_PEPPER");
    expect(missing).toEqual([]);
  });
});

describe("security headers", () => {
  it("are set on every path and forbid embedding", async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((rule) => rule.source === "/:path*");
    const values = Object.fromEntries(
      (all?.headers ?? []).map(({ key, value }) => [key, value]),
    );

    expect(values["Content-Security-Policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(values["X-Frame-Options"]).toBe("DENY");
    expect(values["X-Content-Type-Options"]).toBe("nosniff");
    expect(values["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
  });
});

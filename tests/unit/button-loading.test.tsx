import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Button } from "@/components/ui/button";

// UX-27: a button that sends something to the server is locked, shows a
// spinner and keeps a readable colour. Primary buttons take the Figma loading
// fill (neutral/600), not the grey of "disabled".

const html = (props: Parameters<typeof Button>[0]) =>
  renderToStaticMarkup(<Button {...props} />);

describe("Button loading", () => {
  it("primary: neutral fill, no dimming, locked, busy, spinner", () => {
    const out = html({
      variant: "primaryLg",
      loading: true,
      children: "Liest aus …",
    });

    expect(out).toContain("bg-neutral-600");
    expect(out).not.toMatch(/\bbg-primary\b(?!-)/);
    expect(out).not.toContain("disabled:opacity-60");
    expect(out).toContain("disabled");
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("animate-spin");
    expect(out).toContain("Liest aus …");
  });

  it("the plain primary variant takes the same fill", () => {
    expect(
      html({ variant: "primary", loading: true, children: "x" }),
    ).toContain("bg-neutral-600");
  });

  it("not loading: primary keeps its colour and the usual disabled look", () => {
    const out = html({ variant: "primaryLg", children: "Weiter" });

    expect(out).toMatch(/\bbg-primary\b/);
    expect(out).not.toContain("bg-neutral-600");
    expect(out).toContain("disabled:opacity-60");
    expect(out).not.toContain("aria-busy");
    expect(out).not.toContain("animate-spin");
  });

  it("outline and ghost loading keep their own fill and are not dimmed", () => {
    for (const variant of [
      "outline",
      "ghost",
      "ghostLg",
      "secondary",
    ] as const) {
      const out = html({ variant, loading: true, children: "x" });

      expect(out).not.toContain("bg-neutral-600");
      expect(out).not.toContain("disabled:opacity-60");
      expect(out).toContain("animate-spin");
    }
  });
});

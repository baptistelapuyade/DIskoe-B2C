import { describe, expect, it } from "vitest";

import { initials } from "@/lib/text/initials";

describe("initials", () => {
  it("takes the first letter of the first and the last word", () => {
    expect(initials("Nachtlicht Kollektiv")).toBe("NK");
    expect(initials("Club der Visionäre")).toBe("CV");
  });

  it("uses two letters of a single word", () => {
    expect(initials("Nachtlicht")).toBe("NA");
    expect(initials("X")).toBe("X");
  });

  it("never shows punctuation", () => {
    expect(initials("Nachtlicht Kollektiv (Test)")).toBe("NT");
    expect(initials("DJ & Friends")).toBe("DF");
    expect(initials("(Test)")).toBe("TE");
    expect(initials("«Halle» 3")).toBe("H3");
  });

  it("keeps digits and non-Latin letters", () => {
    expect(initials("0711 Club")).toBe("0C");
    expect(initials("Ägir Östlund")).toBe("ÄÖ");
  });

  it("falls back to a question mark", () => {
    expect(initials("")).toBe("?");
    expect(initials("  ")).toBe("?");
    expect(initials("& – ?")).toBe("?");
  });
});

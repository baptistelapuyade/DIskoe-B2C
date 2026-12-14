import { describe, expect, it } from "vitest";

import {
  currencyLabel,
  currencyShortLabel,
  formatMoney,
  parseAmount,
  parsePriceInput,
  priceLabel,
} from "../../lib/domain/money";

describe("parsePriceInput", () => {
  it("reads amounts as whole cents", () => {
    expect(parsePriceInput("12")).toEqual({ ok: true, amountMinor: 1200 });
    expect(parsePriceInput("12,5")).toEqual({ ok: true, amountMinor: 1250 });
    expect(parsePriceInput("12,50")).toEqual({ ok: true, amountMinor: 1250 });
    expect(parsePriceInput("12.50")).toEqual({ ok: true, amountMinor: 1250 });
    expect(parsePriceInput("€ 12,50")).toEqual({ ok: true, amountMinor: 1250 });
    expect(parsePriceInput("0,01")).toEqual({ ok: true, amountMinor: 1 });
  });

  it("does not suffer from float rounding", () => {
    expect(parsePriceInput("19,99")).toEqual({ ok: true, amountMinor: 1999 });
    expect(parsePriceInput("0,29")).toEqual({ ok: true, amountMinor: 29 });
    expect(parsePriceInput("1,15")).toEqual({ ok: true, amountMinor: 115 });
  });

  it("rejects zero, so a fixed price is never silently free", () => {
    const zero = parsePriceInput("0");

    expect(zero.ok).toBe(false);
    expect(parsePriceInput("0,00").ok).toBe(false);
  });

  it("rejects unclear, negative and too large input", () => {
    for (const bad of [
      "",
      "abc",
      "-5",
      "1.234",
      "1,234",
      "12,505",
      "1000000",
    ]) {
      expect(parsePriceInput(bad).ok).toBe(false);
    }

    expect(parsePriceInput(undefined).ok).toBe(false);
  });
});

describe("formatMoney", () => {
  it("formats cents without floats", () => {
    expect(formatMoney("de", 1250)).toBe("12,50 €");
    expect(formatMoney("de", 5)).toBe("0,05 €");
    expect(formatMoney("de", 123456)).toBe("1.234,56 €");
  });

  it("refuses non-integers and negative amounts", () => {
    expect(() => formatMoney("de", 12.5)).toThrow();
    expect(() => formatMoney("de", -1)).toThrow();
  });
});

describe("priceLabel (P07)", () => {
  it("shows Frei only for a provided free price", () => {
    expect(priceLabel("de", { state: "provided", model: "free" })).toBe("Frei");
  });

  it("shows an unknown price as open, never as Frei or 0", () => {
    const label = priceLabel("de", { state: "unknown" });

    expect(label).toBe("Preis noch offen");
    expect(label).not.toMatch(/Frei|0/);
  });

  it("shows nothing for an unanswered price", () => {
    expect(priceLabel("de", { state: "unanswered" })).toBeNull();
    expect(priceLabel("de", { state: "skipped" })).toBeNull();
    expect(priceLabel("de", { state: "not_applicable" })).toBeNull();
  });

  it("shows a fixed price in euros", () => {
    expect(
      priceLabel("de", {
        state: "provided",
        model: "fixed",
        amountMinor: 1250,
      }),
    ).toBe("12,50 €");
  });
});

describe("parseAmount", () => {
  it("returns a code, not a German sentence", () => {
    expect(parseAmount("12,50")).toEqual({ ok: true, amountMinor: 1250 });
    expect(parseAmount("")).toEqual({ ok: false, code: "missing" });
    expect(parseAmount(undefined)).toEqual({ ok: false, code: "missing" });
    expect(parseAmount("zwölf")).toEqual({ ok: false, code: "format" });
    expect(parseAmount("0,00")).toEqual({ ok: false, code: "zero" });
    // Seven digits are not an amount a door price can be.
    expect(parseAmount("1000000")).toEqual({ ok: false, code: "format" });
  });
});

describe("priceLabel of the price forms (EVT-04)", () => {
  it("shows a donation, a minimum donation, a from price and a range", () => {
    expect(priceLabel("de", { state: "provided", model: "donation" })).toBe(
      "Eintritt gegen Spende",
    );
    expect(
      priceLabel("de", {
        state: "provided",
        model: "min_donation",
        amountMinor: 500,
      }),
    ).toBe("Eintritt gegen Spende, ab 5,00 €");
    expect(
      priceLabel("de", {
        state: "provided",
        model: "from_price",
        amountMinor: 1000,
      }),
    ).toBe("ab 10,00 €");
    expect(
      priceLabel("de", {
        state: "provided",
        model: "range",
        amountMinor: 800,
        maxAmountMinor: 1500,
      }),
    ).toBe("8,00–15,00 €");
  });

  it("adds 'inkl. Gebühren' only when the fees are stated as included", () => {
    const fixed = {
      state: "provided",
      model: "fixed",
      amountMinor: 1200,
    } as const;

    expect(priceLabel("de", { ...fixed, fees: "included" })).toBe(
      "12,00 € inkl. Gebühren",
    );
    expect(priceLabel("de", { ...fixed, fees: "unknown" })).toBe("12,00 €");
    expect(priceLabel("de", { ...fixed, fees: null })).toBe("12,00 €");
  });
});

describe("other currencies", () => {
  it("uses a symbol for euro, pound and dollar", () => {
    expect(formatMoney("de", 1000, "GBP")).toBe("10,00 £");
    expect(formatMoney("en", 1000, "GBP")).toBe("£10.00");
    expect(formatMoney("de", 1250, "USD")).toBe("12,50 $");
    expect(formatMoney("en", 1250, "USD")).toBe("$12.50");
  });

  it("shows the code for every other currency, with a space", () => {
    expect(formatMoney("de", 1250, "CHF")).toBe("12,50 CHF");
    expect(formatMoney("en", 1250, "CHF")).toBe("CHF 12.50");
    expect(formatMoney("en", 2000, "AUD")).toBe("AUD 20.00");
  });

  it("writes a range with the currency once", () => {
    const range = {
      state: "provided",
      model: "range",
      amountMinor: 1500,
      maxAmountMinor: 4000,
      currency: "GBP",
    } as const;
    expect(priceLabel("de", range)).toBe("15,00–40,00 £");
    expect(priceLabel("en", range)).toBe("£15.00–40.00");
    expect(priceLabel("en", { ...range, currency: "CHF" })).toBe(
      "CHF 15.00–40.00",
    );
  });

  it("falls back to euro only where no currency is given", () => {
    expect(
      priceLabel("en", {
        state: "provided",
        model: "range",
        amountMinor: 1000,
        maxAmountMinor: 2000,
      }),
    ).toBe("€10.00–20.00");
  });
});

describe("English price texts (Z27.price.*)", () => {
  it("formats cents with the symbol first and a decimal point", () => {
    expect(formatMoney("en", 1250)).toBe("€12.50");
    expect(formatMoney("en", 123456)).toBe("€1,234.56");
  });

  it("keeps the rule: free only for a provided free price, unknown is open", () => {
    expect(priceLabel("en", { state: "provided", model: "free" })).toBe("Free");
    expect(priceLabel("en", { state: "unknown" })).toBe("Price not known yet");
    expect(priceLabel("en", { state: "unanswered" })).toBeNull();
  });

  it("words every price form in English", () => {
    expect(priceLabel("en", { state: "provided", model: "donation" })).toBe(
      "Admission by donation",
    );
    expect(
      priceLabel("en", {
        state: "provided",
        model: "min_donation",
        amountMinor: 500,
      }),
    ).toBe("Admission by donation, from €5.00");
    expect(
      priceLabel("en", {
        state: "provided",
        model: "from_price",
        amountMinor: 1000,
      }),
    ).toBe("from €10.00");
    expect(
      priceLabel("en", {
        state: "provided",
        model: "range",
        amountMinor: 800,
        maxAmountMinor: 1500,
        fees: "included",
      }),
    ).toBe("€8.00–15.00 incl. fees");
  });
});

describe("currencyLabel", () => {
  it("names the currency in the language, with its symbol or code", () => {
    expect(currencyLabel("de", "EUR")).toBe("Euro (€)");
    expect(currencyLabel("en", "GBP")).toBe("British Pound (£)");
    expect(currencyLabel("de", "CHF")).toBe("Schweizer Franken (CHF)");
  });
});

describe("currencyShortLabel", () => {
  it("keeps the code readable, with the symbol where there is one", () => {
    expect(currencyShortLabel("EUR")).toBe("EUR (€)");
    expect(currencyShortLabel("GBP")).toBe("GBP (£)");
    expect(currencyShortLabel("USD")).toBe("USD ($)");
    expect(currencyShortLabel("CHF")).toBe("CHF");
  });
});

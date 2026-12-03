// Result of the flyer/text reading (ADR-007, Welle 2). This file is shared by
// the Edge Function (Deno) and the unit tests (Node), so it has no imports and
// uses no runtime-specific API.
//
// The result is a set of SUGGESTIONS. Nothing here is confirmed, nothing is
// public. A field the material does not state is `unanswered` (never an empty
// text, 0 or false). `unknown` exists only for the end: the material says
// explicitly that there is none ("open end").
//
// The limits and enums below repeat `lib/domain/event-publication.ts`; the
// unit test `capture-schema.test.ts` fails when they drift apart.

export const RESULT_VERSION = 1;

export const LIMITS = {
  title: 120,
  placeName: 120,
  addressLine: 200,
  postalCode: 10,
  city: 80,
  url: 300,
  evidence: 160,
  sourceText: 20000,
} as const;

export const PRIMARY_FORMATS = [
  "concert",
  "dj_set",
  "club_night",
  "listening_session",
  "opening",
  "exhibition",
  "screening",
] as const;
export type PrimaryFormat = (typeof PRIMARY_FORMATS)[number];

export const ACCESS_KINDS = [
  "walk_in",
  "door",
  "online_ticket",
  "online_registration",
] as const;
export type AccessKind = (typeof ACCESS_KINDS)[number];

// "unknown" is not extractable: a price the material does not state stays
// unanswered, so that it is never shown as "Frei".
export const EXTRACTABLE_PRICE_MODELS = [
  "fixed",
  "range",
  "from_price",
  "free",
  "donation",
  "min_donation",
] as const;
export type ExtractablePriceModel = (typeof EXTRACTABLE_PRICE_MODELS)[number];

export const MAX_AMOUNT_MINOR = 99_999_900;

// Currencies the reading may report: ISO 4217 codes with two decimal places,
// because the amount is stored in minor units (cent). A currency without two
// decimals (JPY, KRW) is left out on purpose: its amount would be wrong by a
// factor of 100, so such a price is dropped instead. Repeats
// `SUPPORTED_CURRENCIES` in `lib/domain/money.ts`; the unit test
// `capture-schema.test.ts` fails when they drift apart.
export const CURRENCIES = [
  "EUR",
  "GBP",
  "USD",
  "CHF",
  "CAD",
  "AUD",
  "NZD",
  "SEK",
  "NOK",
  "DKK",
  "PLN",
  "CZK",
  "MXN",
  "BRL",
  "DOP",
] as const;
export type Currency = (typeof CURRENCIES)[number];

export const FIELD_NAMES = [
  "title",
  "format",
  "start",
  "end",
  "place",
  "price",
  "access",
] as const;
export type FieldName = (typeof FIELD_NAMES)[number];

export type SuggestionSource = "flyer" | "text" | "both";
export const SOURCES: readonly SuggestionSource[] = ["flyer", "text", "both"];

export type LocalDateTime = { date: string; time: string | null };
export type PlaceValue = {
  name: string | null;
  addressLine: string | null;
  postalCode: string | null;
  city: string | null;
};
export type PriceValue = {
  model: ExtractablePriceModel;
  amountMinor: number | null;
  maxAmountMinor: number | null;
  // Only for models with an amount. null = the material does not say and the
  // place does not tell (the suggestion is then flagged "Bitte prüfen");
  // never a default.
  currency: Currency | null;
};
export type AccessValue = {
  kinds: AccessKind[];
  onlineTicketUrl: string | null;
  onlineRegistrationUrl: string | null;
};

export type FieldValues = {
  title: string;
  format: PrimaryFormat;
  start: LocalDateTime;
  end: LocalDateTime;
  place: PlaceValue;
  price: PriceValue;
  access: AccessValue;
};

export type Alternative<T> = { value: T; source: SuggestionSource };

// "check" = "Bitte prüfen": the reading is not certain (inferred year, a
// shortened end, quote not found in the text, ...).
export type Suggestion<T> =
  | {
      state: "provided";
      value: T;
      source: SuggestionSource;
      check: boolean;
      evidence: string | null;
      alternatives: Alternative<T>[];
    }
  | { state: "unknown"; source: SuggestionSource; check: boolean }
  | { state: "unanswered" };

export type CaptureResult = {
  version: typeof RESULT_VERSION;
  inputs: { flyers: number; text: boolean };
  fields: { [K in FieldName]: Suggestion<FieldValues[K]> };
};

export type ParseContext = {
  flyers: number;
  sourceText: string | null;
  // "YYYY-MM-DD" in Europe/Berlin; only used to flag dates in the past.
  today: string;
};

export type ParseOutcome = {
  result: CaptureResult;
  // Names of fields that were dropped because the value was invalid. No
  // content, so that it can be logged.
  dropped: FieldName[];
  // Number of fields with a usable answer ("provided" or "unknown").
  found: number;
};

// Control characters and the two Unicode line separators.
// Built from char codes, not written as escapes: some deploy paths turn the
// escape text into raw characters, and a raw U+2028 in a regex literal breaks
// the parser.
const CONTROL_CHARS = new RegExp(
  "[" +
    String.fromCharCode(0x00) +
    "-" +
    String.fromCharCode(0x1f) +
    String.fromCharCode(0x7f, 0x2028, 0x2029) +
    "]+",
  "g",
);

const UNANSWERED = { state: "unanswered" } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Single-line text: control characters become spaces, runs of white space
// collapse, ends are trimmed. Returns null for anything that is not a
// non-empty string within the limit (too long means "drop", not "cut": a cut
// title would be a changed fact).
export function cleanLine(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim();
  if (text === "" || text.length > max) return null;
  return text;
}

export function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

function parseLocalDateTime(raw: unknown): LocalDateTime | null {
  if (!isRecord(raw)) return null;
  const date = typeof raw.date === "string" ? raw.date.trim() : "";
  if (!isRealDate(date)) return null;
  let time: string | null = null;
  if (raw.time !== null && raw.time !== undefined && raw.time !== "") {
    const candidate = typeof raw.time === "string" ? raw.time.trim() : "";
    if (!isTime(candidate)) return null;
    time = candidate;
  }
  return { date, time };
}

// Only https links without credentials; the host must contain a dot.
export function cleanUrl(value: unknown): string | null {
  const text = cleanLine(value, LIMITS.url);
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username !== "" || url.password !== "") return null;
  if (!url.hostname.includes(".")) return null;
  return url.toString().length <= LIMITS.url ? url.toString() : null;
}

function parsePlace(raw: unknown): PlaceValue | null {
  if (!isRecord(raw)) return null;
  const place: PlaceValue = {
    name: cleanLine(raw.name, LIMITS.placeName),
    addressLine: cleanLine(raw.addressLine, LIMITS.addressLine),
    postalCode: cleanLine(raw.postalCode, LIMITS.postalCode),
    city: cleanLine(raw.city, LIMITS.city),
  };
  // A present but unusable part makes the whole place unreliable.
  for (const key of ["name", "addressLine", "postalCode", "city"] as const) {
    const given = raw[key];
    if (
      given !== null &&
      given !== undefined &&
      given !== "" &&
      place[key] === null
    ) {
      return null;
    }
  }
  if (!place.name && !place.addressLine && !place.postalCode && !place.city) {
    return null;
  }
  return place;
}

function parseAmount(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (value <= 0 || value > MAX_AMOUNT_MINOR) return null;
  return value;
}

function parseCurrency(
  raw: unknown,
): { ok: true; value: Currency | null } | { ok: false } {
  if (raw === null || raw === undefined || raw === "") {
    return { ok: true, value: null };
  }
  const code = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  return (CURRENCIES as readonly string[]).includes(code)
    ? { ok: true, value: code as Currency }
    : { ok: false };
}

function parsePrice(raw: unknown): PriceValue | null {
  if (!isRecord(raw)) return null;
  const model = raw.model;
  if (
    typeof model !== "string" ||
    !(EXTRACTABLE_PRICE_MODELS as readonly string[]).includes(model)
  ) {
    return null;
  }
  const kind = model as ExtractablePriceModel;
  const given = (v: unknown) => v !== null && v !== undefined;

  if (kind === "free" || kind === "donation") {
    // These carry no amount; an amount or a currency next to them is a
    // contradiction.
    if (
      given(raw.amountMinor) ||
      given(raw.maxAmountMinor) ||
      (given(raw.currency) && raw.currency !== "")
    ) {
      return null;
    }
    return {
      model: kind,
      amountMinor: null,
      maxAmountMinor: null,
      currency: null,
    };
  }

  const amount = parseAmount(raw.amountMinor);
  if (amount === null) return null;

  // A given currency that is not on the list (an unknown code, or one
  // without two decimals) makes the whole price unreliable.
  const currency = parseCurrency(raw.currency);
  if (!currency.ok) return null;

  if (kind === "range") {
    const max = parseAmount(raw.maxAmountMinor);
    if (max === null || max <= amount) return null;
    return {
      model: kind,
      amountMinor: amount,
      maxAmountMinor: max,
      currency: currency.value,
    };
  }

  if (given(raw.maxAmountMinor)) return null;
  return {
    model: kind,
    amountMinor: amount,
    maxAmountMinor: null,
    currency: currency.value,
  };
}

function parseAccess(raw: unknown): AccessValue | null {
  if (!isRecord(raw) || !Array.isArray(raw.kinds)) return null;
  const kinds: AccessKind[] = [];
  for (const kind of raw.kinds) {
    if (
      typeof kind !== "string" ||
      !(ACCESS_KINDS as readonly string[]).includes(kind)
    ) {
      return null;
    }
    if (!kinds.includes(kind as AccessKind)) kinds.push(kind as AccessKind);
  }
  if (kinds.length === 0) return null;

  const ticket = cleanUrl(raw.onlineTicketUrl);
  const registration = cleanUrl(raw.onlineRegistrationUrl);
  const hasGiven = (v: unknown) => v !== null && v !== undefined && v !== "";
  // A given link that is not a usable https link makes the answer unreliable.
  if (hasGiven(raw.onlineTicketUrl) && ticket === null) return null;
  if (hasGiven(raw.onlineRegistrationUrl) && registration === null) return null;

  return {
    kinds,
    // A link only belongs next to its own access kind.
    onlineTicketUrl: kinds.includes("online_ticket") ? ticket : null,
    onlineRegistrationUrl: kinds.includes("online_registration")
      ? registration
      : null,
  };
}

function normalizeForQuote(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function quoteIsInText(evidence: string, sourceText: string): boolean {
  const quote = normalizeForQuote(evidence);
  return quote !== "" && normalizeForQuote(sourceText).includes(quote);
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

// The source must be possible for the input: "text" needs a text, "flyer"
// needs at least one image, "both" needs both. With only one kind of input
// the source is that kind, whatever the model said.
function resolveSource(
  raw: unknown,
  ctx: ParseContext,
): SuggestionSource | null {
  const hasText = ctx.sourceText !== null && ctx.sourceText !== "";
  const hasFlyers = ctx.flyers > 0;
  if (hasFlyers && !hasText) return "flyer";
  if (hasText && !hasFlyers) return "text";
  if (!hasFlyers && !hasText) return null;
  return typeof raw === "string" && (SOURCES as readonly string[]).includes(raw)
    ? (raw as SuggestionSource)
    : null;
}

type FieldParser<T> = (raw: unknown) => T | null;

function parseField<T>(
  raw: unknown,
  parseValue: FieldParser<T>,
  ctx: ParseContext,
  adjust?: (value: T) => { value: T; check: boolean },
): { suggestion: Suggestion<T>; dropped: boolean } {
  if (!isRecord(raw)) return { suggestion: UNANSWERED, dropped: false };
  const given = raw.value;
  if (given === null || given === undefined) {
    return { suggestion: UNANSWERED, dropped: false };
  }

  const source = resolveSource(raw.source, ctx);
  const parsed = source ? parseValue(given) : null;
  if (!source || parsed === null) {
    return { suggestion: UNANSWERED, dropped: true };
  }

  let value: T = parsed;
  let check = raw.uncertain === true;
  if (adjust) {
    const adjusted = adjust(value);
    value = adjusted.value;
    check = check || adjusted.check;
  }

  const evidence = cleanLine(raw.evidence, LIMITS.evidence);
  if (
    source === "text" &&
    ctx.sourceText &&
    (evidence === null || !quoteIsInText(evidence, ctx.sourceText))
  ) {
    // The model must quote what it read; a quote that is not in the text is
    // a reason to ask the organizer to look again, not to trust it.
    check = true;
  }

  const alternatives: Alternative<T>[] = [];
  if (Array.isArray(raw.alternatives)) {
    for (const item of raw.alternatives.slice(0, 2)) {
      if (!isRecord(item)) continue;
      const altSource = resolveSource(item.source, ctx);
      const altValue = parseValue(item.value);
      if (!altSource || altValue === null || sameValue(altValue, value)) {
        continue;
      }
      const adjustedAlt = adjust ? adjust(altValue).value : altValue;
      if (sameValue(adjustedAlt, value)) continue;
      alternatives.push({ value: adjustedAlt, source: altSource });
    }
  }
  // Two different readings are a question for the organizer.
  if (alternatives.length > 0) check = true;

  return {
    suggestion: {
      state: "provided",
      value,
      source,
      check,
      evidence,
      alternatives,
    },
    dropped: false,
  };
}

// A date without a year on the flyer is read with the next possible year;
// a date in the past is flagged either way.
function flagPast(today: string) {
  return (value: LocalDateTime) => ({
    value,
    check: value.date < today,
  });
}

export function parseExtraction(raw: unknown, ctx: ParseContext): ParseOutcome {
  const fields = isRecord(raw) ? raw : {};
  const dropped: FieldName[] = [];

  function run<T>(
    name: FieldName,
    parseValue: FieldParser<T>,
    adjust?: (value: T) => { value: T; check: boolean },
  ): Suggestion<T> {
    const outcome = parseField<T>(fields[name], parseValue, ctx, adjust);
    if (outcome.dropped) dropped.push(name);
    return outcome.suggestion;
  }

  const title = run<string>("title", (v) => cleanLine(v, LIMITS.title));
  const format = run<PrimaryFormat>("format", (v) =>
    typeof v === "string" && (PRIMARY_FORMATS as readonly string[]).includes(v)
      ? (v as PrimaryFormat)
      : null,
  );
  const start = run<LocalDateTime>(
    "start",
    parseLocalDateTime,
    flagPast(ctx.today),
  );
  const place = run<PlaceValue>("place", parsePlace);
  // An amount without a currency is flagged: the currency is never guessed.
  const price = run<PriceValue>("price", parsePrice, (value) => ({
    value,
    check: value.amountMinor !== null && value.currency === null,
  }));
  const access = run<AccessValue>("access", parseAccess);

  // The end: either a date (and time), or the explicit statement that there
  // is none ("open end"). The model marks the second case with openEnd.
  let end: Suggestion<LocalDateTime>;
  const rawEnd = fields.end;
  if (isRecord(rawEnd) && rawEnd.openEnd === true) {
    const source = resolveSource(rawEnd.source, ctx);
    end = source
      ? { state: "unknown", source, check: rawEnd.uncertain === true }
      : UNANSWERED;
    if (!source) dropped.push("end");
  } else {
    end = run<LocalDateTime>("end", parseLocalDateTime);
  }

  // The end cannot be before the start. A time that is not later than the
  // start on the same day means "after midnight": the end is the next day,
  // and it is flagged. Anything else that does not fit is dropped.
  if (end.state === "provided" && start.state === "provided") {
    const s = start.value;
    const e = end.value;
    if (e.date < s.date) {
      end = UNANSWERED;
      dropped.push("end");
    } else if (
      e.date === s.date &&
      s.time !== null &&
      e.time !== null &&
      e.time <= s.time
    ) {
      end = {
        ...end,
        value: { date: addDays(s.date, 1), time: e.time },
        check: true,
      };
    }
  }

  const result: CaptureResult = {
    version: RESULT_VERSION,
    inputs: {
      flyers: ctx.flyers,
      text: ctx.sourceText !== null && ctx.sourceText !== "",
    },
    fields: { title, format, start, end, place, price, access },
  };

  const found = FIELD_NAMES.filter(
    (name) => result.fields[name].state !== "unanswered",
  ).length;

  return { result, dropped, found };
}

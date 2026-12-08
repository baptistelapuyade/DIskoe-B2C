// The rows of the result view (Figma EVT-00g, 00g2, 00h): what the reading
// found, as text, with a pill per row. Pure: it reads the stored result and
// the language and shows suggestions. Nothing here is confirmed; an unstated
// value stays "missing", never an empty text, 0 or "Frei".

import type {
  CaptureResult,
  FieldName,
  PriceValue,
  Suggestion,
  SuggestionSource,
} from "../../supabase/functions/_shared/capture/schema";
import { formatAmountInput, priceLabel } from "../domain/money";
import { formatLocalDate } from "../domain/time";
import { FORMAT_ID, ACCESS_ID, PRICE_MODEL_ID } from "../event/labels";
import { t, type Lang, type MessageId } from "../i18n";

export type ResultRowKey =
  | "title"
  | "format"
  | "start"
  | "end"
  | "place"
  | "price"
  | "access"
  | "description"
  | "atmosphere";

export type ResultPill = "suggestion" | "check" | "missing";

export type ResultRow = {
  key: ResultRowKey;
  label: string;
  pill: ResultPill;
  pillLabel: string;
  // One line per value. A found value and the other source's value (a
  // conflict) or the quote from the material come as extra lines.
  lines: string[];
  // The row has a value from both sources that do not match (EVT-00h).
  conflict: boolean;
};

// Only these rows can be read. Description and atmosphere are never read, so
// they always show "missing" (Figma shows them so, to tell what is still to
// do).
const READ_FIELDS: readonly FieldName[] = [
  "title",
  "format",
  "start",
  "end",
  "place",
  "price",
  "access",
];

const ROWS: readonly ResultRowKey[] = [
  "title",
  "format",
  "start",
  "end",
  "place",
  "price",
  "access",
  "description",
  "atmosphere",
];

const ROW_ID: Record<ResultRowKey, MessageId> = {
  title: "Z37.result.row.title",
  format: "Z37.result.row.format",
  start: "Z37.result.row.start",
  end: "Z37.result.row.end",
  place: "Z37.result.row.place",
  price: "Z37.result.row.price",
  access: "Z37.result.row.access",
  description: "Z37.result.row.description",
  atmosphere: "Z37.result.row.atmosphere",
};

const PILL_ID: Record<ResultPill, MessageId> = {
  suggestion: "Z37.result.pill.suggestion",
  check: "Z37.result.pill.check",
  missing: "Z37.result.pill.missing",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// The stored result is written by the service after its own check. This only
// guards the shape, so that a wrong or newer version shows as "no result"
// instead of breaking the page.
export function parseStoredResult(raw: unknown): CaptureResult | null {
  if (!isRecord(raw) || raw.version !== 1 || !isRecord(raw.fields)) {
    return null;
  }

  return raw as unknown as CaptureResult;
}

function sourceLine(
  lang: Lang,
  source: SuggestionSource,
  value: string,
): string {
  if (source === "flyer") return t(lang, "Z37.result.source.flyer", { value });
  if (source === "text") return t(lang, "Z37.result.source.text", { value });
  return value;
}

function quoteLine(
  lang: Lang,
  source: SuggestionSource,
  evidence: string,
): string {
  return sourceLine(
    lang,
    source,
    t(lang, "Z37.result.quote", { quote: evidence }),
  );
}

export function localText(
  lang: Lang,
  value: { date: string; time: string | null },
): string {
  void lang;
  return value.time
    ? `${formatLocalDate(value.date)} · ${value.time} Uhr`
    : formatLocalDate(value.date);
}

export function priceText(lang: Lang, value: PriceValue): string {
  const { model, amountMinor, maxAmountMinor, currency } = value;

  if (model === "free" || model === "donation") {
    return priceLabel(lang, { state: "provided", model }) ?? "";
  }

  if (amountMinor === null) {
    return t(lang, PRICE_MODEL_ID[model]);
  }

  // No currency was read: the amount is shown without a symbol, never with a
  // default one. The row then carries "Bitte prüfen".
  if (currency === null) {
    return model === "range" && maxAmountMinor !== null
      ? `${formatAmountInput(amountMinor)}–${formatAmountInput(maxAmountMinor)}`
      : formatAmountInput(amountMinor);
  }

  if (model === "range") {
    return (
      priceLabel(lang, {
        state: "provided",
        model,
        amountMinor,
        maxAmountMinor: maxAmountMinor ?? amountMinor,
        currency,
      }) ?? ""
    );
  }

  return (
    priceLabel(lang, { state: "provided", model, amountMinor, currency }) ?? ""
  );
}

function render(
  lang: Lang,
  key: Exclude<ResultRowKey, "description" | "atmosphere">,
  // Narrowed by the caller to the value type of the field.
  value: unknown,
): string {
  switch (key) {
    case "title":
      return value as string;
    case "format":
      return t(lang, FORMAT_ID[value as keyof typeof FORMAT_ID]);
    case "start":
    case "end":
      return localText(lang, value as { date: string; time: string | null });
    case "place": {
      const place = value as {
        name: string | null;
        addressLine: string | null;
        postalCode: string | null;
        city: string | null;
      };
      const town = [place.postalCode, place.city]
        .filter((part): part is string => Boolean(part))
        .join(" ");

      return [place.name, place.addressLine, town]
        .filter((part): part is string => Boolean(part))
        .join(", ");
    }
    case "price":
      return priceText(lang, value as PriceValue);
    case "access": {
      const kinds = (value as { kinds: (keyof typeof ACCESS_ID)[] }).kinds;

      return kinds.map((kind) => t(lang, ACCESS_ID[kind])).join(", ");
    }
  }
}

function row(
  lang: Lang,
  key: ResultRowKey,
  pill: ResultPill,
  lines: string[],
  conflict = false,
): ResultRow {
  return {
    key,
    label: t(lang, ROW_ID[key]),
    pill,
    pillLabel: t(lang, PILL_ID[pill]),
    lines,
    conflict,
  };
}

function missingRow(lang: Lang, key: ResultRowKey): ResultRow {
  return row(lang, key, "missing", [
    t(
      lang,
      key === "end" ? "Z37.result.end.notFound" : "Z37.result.missing.line",
    ),
  ]);
}

// The lines of a found value. With a value of the other source (conflict) both
// are shown with their source. A start or end on the same day with two times
// shows the day once, then "Flyer: 22:00 Uhr · Text: 23:00 Uhr".
function foundLines(
  lang: Lang,
  key: Exclude<ResultRowKey, "description" | "atmosphere">,
  suggestion: Extract<Suggestion<unknown>, { state: "provided" }>,
): string[] {
  const { value, source, alternatives, evidence, check } = suggestion;

  if (alternatives.length > 0) {
    if (key === "start" || key === "end") {
      const first = value as { date: string; time: string | null };
      const others = alternatives.map(
        (alt) => alt.value as { date: string; time: string | null },
      );

      if (others.every((other) => other.date === first.date)) {
        const times = [
          { source, time: first.time },
          ...alternatives.map((alt, index) => ({
            source: alt.source,
            time: others[index].time,
          })),
        ].map((entry) =>
          sourceLine(
            lang,
            entry.source,
            entry.time ? `${entry.time} Uhr` : "–",
          ),
        );

        return [`${formatLocalDate(first.date)} · ${times.join(" · ")}`];
      }
    }

    return [
      sourceLine(lang, source, render(lang, key, value)),
      ...alternatives.map((alt) =>
        sourceLine(lang, alt.source, render(lang, key, alt.value)),
      ),
    ];
  }

  const lines = [render(lang, key, value)];

  // The price always shows the quote it was read from (Figma): an amount
  // without its source text is easy to misread. Other rows only when unsure.
  if (evidence && (key === "price" || check)) {
    lines[0] = `${lines[0]} · ${quoteLine(lang, source, evidence)}`;
  }

  return lines;
}

export function buildResultRows(
  lang: Lang,
  result: CaptureResult,
): { rows: ResultRow[]; conflicts: number } {
  const rows = ROWS.map((key): ResultRow => {
    if (!(READ_FIELDS as readonly string[]).includes(key)) {
      return missingRow(lang, key);
    }

    const field = key as FieldName;
    const suggestion = (result.fields[field] ?? {
      state: "unanswered",
    }) as Suggestion<unknown>;

    if (suggestion.state === "unanswered") return missingRow(lang, key);

    if (suggestion.state === "unknown") {
      // Only the end can be "unknown" (the material says there is none).
      return row(lang, key, "check", [t(lang, "Z37.result.end.open")]);
    }

    const lines = foundLines(
      lang,
      key as Exclude<ResultRowKey, "description" | "atmosphere">,
      suggestion,
    );
    const conflict = suggestion.alternatives.length > 0;
    const pill: ResultPill =
      suggestion.check || conflict || needsCurrency(field, suggestion)
        ? "check"
        : "suggestion";

    return row(lang, key, pill, lines, conflict);
  });

  return { rows, conflicts: rows.filter((entry) => entry.conflict).length };
}

function needsCurrency(
  field: FieldName,
  suggestion: Extract<Suggestion<unknown>, { state: "provided" }>,
): boolean {
  if (field !== "price") return false;

  const price = suggestion.value as PriceValue;

  return price.amountMinor !== null && price.currency === null;
}

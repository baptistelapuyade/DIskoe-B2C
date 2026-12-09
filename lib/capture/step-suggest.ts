// The suggestions of a reading for the steps "date and time", "place" and
// "price and access" (Figma EVT-02d, 03d, 04e, 04e2). Like step 1 (`suggest.ts`) a suggestion
// is shown in the fields but is not saved: only "Passt so" (or what the
// organizer typed) reaches the draft.
//
// A suggestion is offered per group of fields (the beginning, the end, the ways
// in, the price) and only while that group is still empty in the draft. Once a
// group is saved it is the organizer's, and the step shows it without a pill.

import type {
  AccessValue,
  CaptureResult,
  LocalDateTime,
  PriceValue,
  SuggestionSource,
} from "../../supabase/functions/_shared/capture/schema";
import type { StepInput } from "../domain/event-steps";
import { formatAmountInput } from "../domain/money";
import type { EventFormValues } from "../event/values";
import { ACCESS_ID } from "../event/labels";
import { t, type Lang, type MessageId } from "../i18n";
import {
  GROUP_FIELDS,
  isEmptyValue,
  sameFieldValue,
  type GroupKey,
  type STEP_GROUPS,
} from "./groups";
import { localText, placeText, priceText } from "./result";

export type { GroupKey };

export type GroupSuggestion = {
  key: GroupKey;
  // "both" when flyer and text name different values.
  source: SuggestionSource;
  // The reading is not certain ("Bitte prüfen").
  check: boolean;
  evidence: string | null;
  // The form values this suggestion fills.
  input: StepInput;
  // The value of the other source when flyer and text do not match, as text.
  other: { source: SuggestionSource; text: string } | null;
  // The reading says the end is open (the end has no value on purpose).
  endOpen: boolean;
  // A price with an amount but no currency: the currency stays empty.
  currencyUnclear: boolean;
  // The price as it is shown (with its currency), for "Wir haben … genommen".
  amountText: string | null;
  // An online way without a link: the link field says so.
  linkMissing: boolean;
};

function base(
  key: GroupKey,
  source: SuggestionSource,
  check: boolean,
  evidence: string | null,
  input: StepInput,
): GroupSuggestion {
  return {
    key,
    source,
    check,
    evidence,
    input,
    other: null,
    endOpen: false,
    currencyUnclear: false,
    amountText: null,
    linkMissing: false,
  };
}

function when(value: LocalDateTime): { date: string; time: string } {
  return { date: value.date, time: value.time ?? "" };
}

function accessText(lang: Lang, value: AccessValue): string {
  return value.kinds.map((kind) => t(lang, ACCESS_ID[kind])).join(", ");
}

// The groups the reading has something for, in the order of the step.
export function stepSuggestions(
  lang: Lang,
  step: keyof typeof STEP_GROUPS,
  result: CaptureResult,
): GroupSuggestion[] {
  const found: GroupSuggestion[] = [];
  const { fields } = result;

  if (step === "time") {
    for (const key of ["start", "end"] as const) {
      const field = fields[key];

      if (field.state === "unanswered") continue;

      if (field.state === "unknown") {
        // Only the end can be "unknown": the material says there is none.
        found.push({
          ...base(key, field.source, field.check, null, { endUnknown: true }),
          endOpen: true,
        });
        continue;
      }

      const value = when(field.value);
      const alternative = field.alternatives[0];

      found.push({
        ...base(
          key,
          field.alternatives.length > 0 ? "both" : field.source,
          field.check,
          field.evidence,
          key === "start"
            ? { startDate: value.date, startTime: value.time }
            : { endDate: value.date, endTime: value.time },
        ),
        other: alternative
          ? {
              source: alternative.source,
              text: localText(lang, alternative.value),
            }
          : null,
      });
    }

    return found;
  }

  if (step === "place") {
    const place = fields.place;

    if (place.state !== "provided") return found;

    const value = place.value;
    const alternative = place.alternatives[0];

    found.push({
      ...base(
        "place",
        place.alternatives.length > 0 ? "both" : place.source,
        place.check,
        place.evidence,
        // A part the material does not give stays empty (UX-01).
        {
          placeName: value.name ?? "",
          addressLine: value.addressLine ?? "",
          postalCode: value.postalCode ?? "",
          city: value.city ?? "",
        },
      ),
      other: alternative
        ? { source: alternative.source, text: placeText(alternative.value) }
        : null,
    });

    return found;
  }

  const access = fields.access;

  if (access.state === "provided") {
    const value = access.value;
    const alternative = access.alternatives[0];
    const linkMissing =
      (value.kinds.includes("online_ticket") && !value.onlineTicketUrl) ||
      (value.kinds.includes("online_registration") &&
        !value.onlineRegistrationUrl);

    found.push({
      ...base(
        "access",
        access.alternatives.length > 0 ? "both" : access.source,
        access.check,
        access.evidence,
        {
          accessKinds: [...value.kinds],
          onlineTicketUrl: value.onlineTicketUrl ?? "",
          onlineRegistrationUrl: value.onlineRegistrationUrl ?? "",
        },
      ),
      other: alternative
        ? {
            source: alternative.source,
            text: accessText(lang, alternative.value),
          }
        : null,
      linkMissing,
    });
  }

  const price = fields.price;

  if (price.state === "provided") {
    const value: PriceValue = price.value;
    const alternative = price.alternatives[0];
    const hasAmount = value.amountMinor !== null;
    const currencyUnclear = hasAmount && value.currency === null;

    found.push({
      ...base(
        "price",
        price.alternatives.length > 0 ? "both" : price.source,
        price.check || currencyUnclear,
        price.evidence,
        {
          priceModel: value.model,
          priceAmount:
            value.amountMinor !== null
              ? formatAmountInput(value.amountMinor)
              : "",
          priceAmountMax:
            value.model === "range" && value.maxAmountMinor !== null
              ? formatAmountInput(value.maxAmountMinor)
              : "",
          // Never a default: without a read currency the field stays empty.
          priceCurrency: value.currency ?? "",
        },
      ),
      other: alternative
        ? {
            source: alternative.source,
            text: priceText(lang, alternative.value),
          }
        : null,
      currencyUnclear,
      // Only with a currency: without one the amount is shown as it was read.
      amountText:
        value.amountMinor !== null && value.currency !== null
          ? priceText(lang, value)
          : null,
    });
  }

  return found;
}

// A group is still open when the draft holds nothing of it yet.
export function groupIsEmpty(key: GroupKey, saved: EventFormValues): boolean {
  return GROUP_FIELDS[key].every((field) => {
    // The stored currency (the database default) is not an answer.
    if (field === "priceCurrency") return true;

    return isEmptyValue(saved[field as keyof EventFormValues]);
  });
}

// The suggestions that are still to be checked: the draft holds nothing of
// the group yet.
export function pendingSuggestions(
  all: GroupSuggestion[],
  saved: EventFormValues,
): GroupSuggestion[] {
  return all.filter((entry) => groupIsEmpty(entry.key, saved));
}

// The group's fields of `input`, equal to the suggestion?
export function isUntouched(entry: GroupSuggestion, input: StepInput): boolean {
  return GROUP_FIELDS[entry.key].every((field) =>
    sameFieldValue(
      (input as Record<string, unknown>)[field],
      (entry.input as Record<string, unknown>)[field],
    ),
  );
}

// "Später weitermachen" must not turn an unchecked suggestion into a saved
// value. A pending group that still holds its suggestion exactly is left out
// (its fields take the draft's value, which is empty); a group the organizer
// changed is theirs and stays.
export function withoutUntouchedGroups(
  input: StepInput,
  saved: EventFormValues,
  all: GroupSuggestion[],
): StepInput {
  const next: StepInput = { ...input };

  for (const entry of pendingSuggestions(all, saved)) {
    if (!isUntouched(entry, input)) continue;

    for (const field of GROUP_FIELDS[entry.key]) {
      if (field === "priceCurrency") {
        next.priceCurrency = "";
        continue;
      }

      (next as Record<string, unknown>)[field] =
        saved[field as keyof EventFormValues];
    }
  }

  return next;
}

// What the step screen shows of a suggested group: the texts are made here, in
// the language of the organizer (all of them are catalog texts).
export type GroupView = {
  source: SuggestionSource;
  // "Bitte prüfen".
  check: boolean;
  // The value of the other source when flyer and text do not match.
  other: string | null;
  // A line under the group: the open end, the quote of the price, the currency.
  note: string | null;
  // The line at an online link that was not found.
  linkNote: string | null;
  // The reading found an amount but no currency: choosing one is the task.
  currencyOpen: boolean;
  // The end is open: nothing is suggested, so the field gets no pill (catalog
  // rule, UX-04); the note names the source.
  endOpen: boolean;
};

export function groupViews(
  lang: Lang,
  entries: GroupSuggestion[],
): Partial<Record<GroupKey, GroupView>> {
  const views: Partial<Record<GroupKey, GroupView>> = {};

  for (const entry of entries) {
    const other = entry.other
      ? entry.other.source === "flyer"
        ? t(lang, "Z37.result.source.flyer", { value: entry.other.text })
        : entry.other.source === "text"
          ? t(lang, "Z37.result.source.text", { value: entry.other.text })
          : entry.other.text
      : null;
    let note: string | null = null;

    if (entry.endOpen) {
      note = t(lang, `Z37.time.end.open.${entry.source}` as MessageId);
    } else if (entry.key === "price") {
      const quote = entry.evidence;

      if (entry.currencyUnclear) {
        note = t(
          lang,
          `Z37.price.currency.unclear.${entry.source}` as MessageId,
          {
            value: quote ?? entry.input.priceAmount ?? "",
          },
        );
      } else if (quote) {
        note = t(lang, `Z37.price.quote.${entry.source}` as MessageId, {
          quote,
        });

        if (entry.check && entry.amountText) {
          note += ` ${t(lang, "Z37.price.taken", { amount: entry.amountText })}`;
        }
      }
    }

    views[entry.key] = {
      source: entry.source,
      check: entry.check,
      other,
      note,
      linkNote: entry.linkMissing
        ? t(lang, `Z37.price.ticketUrl.missing.${entry.source}` as MessageId)
        : null,
      currencyOpen: entry.currencyUnclear,
      endOpen: entry.endOpen,
    };
  }

  return views;
}

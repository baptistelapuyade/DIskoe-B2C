// The suggestions of a reading as starting values of the first step (Figma
// EVT-01d, 01d2). A suggestion is shown in the field, but it is not saved: only
// "Passt so" (or what the organizer typed) reaches the draft.

import type {
  CaptureResult,
  Suggestion,
  SuggestionSource,
} from "../../supabase/functions/_shared/capture/schema";

export type BasicsField = {
  value: string;
  source: SuggestionSource;
  // The value of the other source when flyer and text do not match.
  other: { value: string; source: SuggestionSource } | null;
};

export type BasicsSuggestion = {
  title: BasicsField | null;
  format: BasicsField | null;
};

function field(suggestion: Suggestion<string> | undefined): BasicsField | null {
  if (!suggestion || suggestion.state !== "provided") return null;

  const other = suggestion.alternatives[0];

  return {
    value: suggestion.value,
    source: suggestion.alternatives.length > 0 ? "both" : suggestion.source,
    other: other ? { value: other.value, source: other.source } : null,
  };
}

export function basicsSuggestion(result: CaptureResult): BasicsSuggestion {
  return {
    title: field(result.fields.title),
    format: field(result.fields.format),
  };
}

// "Später weitermachen" must not turn an unchecked suggestion into a saved
// value. A field that still holds the suggestion exactly is left out; a field
// the organizer changed or wrote is theirs and stays.
export function withoutUntouched(
  input: { title?: string; format?: string },
  suggested: BasicsSuggestion,
): { title: string; format: string } {
  const keep = (value: string | undefined, entry: BasicsField | null) =>
    entry && value === entry.value ? "" : (value ?? "");

  return {
    title: keep(input.title, suggested.title),
    format: keep(input.format, suggested.format),
  };
}

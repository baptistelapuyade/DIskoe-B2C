// The groups of form fields that a reading can suggest (Figma EVT-02d, 03d, 04e):
// shared by the server (what to offer, what to leave out on "later") and the
// step screen (when the pill goes). No imports: it is part of the client code.

export type GroupKey = "start" | "end" | "place" | "access" | "price";

// The form fields that belong to a group. A group counts as touched when any
// of them differs from the suggestion, and as empty in the draft when all of
// them are empty.
export const GROUP_FIELDS: Record<GroupKey, readonly string[]> = {
  start: ["startDate", "startTime"],
  end: ["endDate", "endTime", "endUnknown"],
  place: ["placeName", "addressLine", "postalCode", "city"],
  access: [
    "accessKinds",
    "onlineTicketUrl",
    "onlineRegistrationUrl",
    "onlineTicketAvailability",
  ],
  price: [
    "priceModel",
    "priceAmount",
    "priceAmountMax",
    "priceFees",
    "priceCurrency",
  ],
};

export const STEP_GROUPS = {
  time: ["start", "end"],
  place: ["place"],
  price: ["access", "price"],
} as const satisfies Record<string, readonly GroupKey[]>;

export function isEmptyValue(value: unknown): boolean {
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "boolean") return value === false;

  return value === undefined || value === null || value === "";
}

// Equal as the form sees it: empty text, false and an empty list are all
// "nothing", and a list has no order.
export function sameFieldValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) || Array.isArray(b)) {
    const left = [...((a as string[] | undefined) ?? [])].sort();
    const right = [...((b as string[] | undefined) ?? [])].sort();

    return left.length === right.length && left.every((v, i) => v === right[i]);
  }

  if (isEmptyValue(a) && isEmptyValue(b)) return true;

  return a === b;
}

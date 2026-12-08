// Where "Schließen" on the flyer view leads back to: the screen it was opened
// from (the result, step 1, 2 or 4). The address comes from the query string,
// so only a path inside the organizer area is accepted; anything else falls
// back to the default.
const BACK = /^\/organizer\/[A-Za-z0-9/_-]*(\?profile=[0-9a-f-]{36})?$/;

export function safeBack(raw: unknown, fallback: string): string {
  return typeof raw === "string" && !raw.includes("//") && BACK.test(raw)
    ? raw
    : fallback;
}

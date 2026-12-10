// Invitation links look like /invite#<token>. The token stays in the part of
// the address after "#": a browser never sends it to a server, so it cannot
// end up in server, proxy or Amplify logs. Only the page's own script reads
// it. The token grants nothing; it only lets invitation_preview() show the
// name of the prepared profile before the sign-in.

// Two UUIDs without hyphens (see assign_profile_to_email).
const TOKEN = /^[0-9a-f]{64}$/;

// "#abc…" or "abc…" -> the token, or null when the fragment is anything else.
export function readInviteToken(hash: string): string | null {
  const value = hash.startsWith("#") ? hash.slice(1) : hash;

  return TOKEN.test(value) ? value : null;
}

// What the founder copies. The base is the origin of the current request.
export function inviteUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}/invite#${token}`;
}

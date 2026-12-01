// The letters shown in a name avatar: the first letter (or digit) of the first
// and of the last word. Words without a letter or digit ("&", "(Test)" keeps
// its "T") never leave punctuation in the avatar. Nothing usable gives "?".
export function initials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .map((word) => Array.from(word.replace(/^[^\p{L}\p{N}]+/u, "")))
    .filter((chars) => chars.length > 0);

  if (words.length === 0) {
    return "?";
  }

  const first = words[0];
  const last = words[words.length - 1];

  return (
    words.length > 1 ? [first[0], last[0]] : first.filter(isLetterOrDigit)
  )
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function isLetterOrDigit(char: string): boolean {
  return /[\p{L}\p{N}]/u.test(char);
}

/**
 * Lightweight, zero-dependency inappropriate-language redaction utility.
 * Runs server-side before storing user-submitted remarks so recruiters
 * only see professional, redacted content.
 */

const INAPPROPRIATE_TERMS: readonly string[] = [
  "fuck",
  "fucker",
  "fucking",
  "fucked",
  "shit",
  "shitty",
  "bullshit",
  "bitch",
  "bastard",
  "asshole",
  "dickhead",
  "motherfucker",
  "cunt",
  "slut",
  "whore",
  "nigger",
  "nigga",
  "faggot",
  "retard",
  "retarded",
];

function buildTermPattern(term: string): RegExp {
  const charMap: Record<string, string> = {
    a: "[a@4]",
    e: "[e3]",
    i: "[i1!]",
    o: "[o0]",
    s: "[s$5]",
    t: "[t7]",
  };
  const body = term
    .split("")
    .map((ch) => charMap[ch] ?? ch)
    .join("[\\W_]*");
  return new RegExp(`\\b${body}\\b`, "gi");
}

const TERM_PATTERNS: readonly RegExp[] = INAPPROPRIATE_TERMS.map(
  buildTermPattern
);

export interface RedactionResult {
  text: string;
  redacted: boolean;
}

export function redactInappropriateLanguage(input: string): RedactionResult {
  let text = input;
  let redacted = false;

  for (const pattern of TERM_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) {
      redacted = true;
      pattern.lastIndex = 0;
      text = text.replace(pattern, "[redacted]");
    }
  }

  return { text, redacted };
}

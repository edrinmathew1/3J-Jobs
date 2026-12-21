/** Redact email addresses for logs so PII is never stored in application logs or Sentry. */
export function redactEmail(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 1) return "***";
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  return `${local[0]}***@${domain}`;
}

/** Redact phone numbers keeping only last 2 digits. */
export function redactPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length <= 2) return "***";
  return `***${digits.slice(-2)}`;
}

/** Escape SQL LIKE/ILIKE metacharacters so literal strings cannot act as wildcards. */
export function escapeIlikePattern(value: string): string {
  return value.replace(/([%_\\])/g, "\\$1");
}

/** Sanitize user search input before interpolating into PostgREST filter strings. */
export function sanitizeFilterSearch(raw: string, maxLength = 100): string {
  return escapeIlikePattern(
    raw.trim().slice(0, maxLength).replace(/[,()]/g, " ").replace(/\s+/g, " ")
  );
}

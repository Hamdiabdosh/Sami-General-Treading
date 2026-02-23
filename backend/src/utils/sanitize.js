/**
 * Sanitize free-text input to prevent stored XSS when rendered as HTML.
 * Escapes HTML entities and limits length.
 */
export function sanitizeReason(input) {
  if (input == null || typeof input !== "string") return "";
  let s = input.trim();
  if (s.length > 500) s = s.slice(0, 500);
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

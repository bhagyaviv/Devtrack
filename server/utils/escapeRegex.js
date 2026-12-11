/**
 * Escapes special regular expression characters in user-supplied search strings
 * to prevent ReDoS or unintended regex behavior.
 */
export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

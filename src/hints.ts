/** Small, testable helpers for friendlier playground feedback: targeted
 * follow-up advice when a script fails, and a platform-aware label for the
 * run shortcut. No DOM access — everything here is unit-tested. */

const KNOWN_OPERATIONS = [
  "queryAll",
  "search",
  "projection",
  "legacyProjection",
  "keywordBestMatch",
  "keywordMinimumMatch",
  "predict",
  "oneEditAway",
  "diagnostics",
].join(", ");

export function errorHint(error: unknown): string | null {
  const message = error instanceof Error ? error.message : String(error);
  if (/Unknown operator/i.test(message)) {
    return "Operator names must match the Kiara enum exactly — for example Operator.EQUAL or Operator.BETWEEN.";
  }
  if (/must be an array of strings/i.test(message)) {
    return 'That property expects an array of field-name strings, for example fields: ["year", "title"].';
  }
  if (/Dictionary operations require a string input/i.test(message)) {
    return 'Add an input property with the text to complete, for example input: "interst".';
  }
  if (/Unsupported operation/i.test(message)) {
    return `Valid operations are: ${KNOWN_OPERATIONS}.`;
  }
  if (/Script must return an object or an array/i.test(message)) {
    return "Return a request object such as { conditions: [...] } or a plain array of conditions.";
  }
  if (/must be an indexed text or enum field/i.test(message)) {
    return 'Dictionary operations need an indexed text or enum field — pass keywordFields: ["title"] to choose them explicitly.';
  }
  if (/Unknown field/i.test(message)) {
    return "Pick field names from the editor suggestions — they must exist in the dataset schema.";
  }
  return null;
}

export function shortcutLabel(isApplePlatform: boolean): string {
  return isApplePlatform ? "⌘ Enter" : "Ctrl+Enter";
}
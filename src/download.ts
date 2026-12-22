export interface CsvRow {
  readonly [key: string]: unknown;
}

/**
 * Converts an array of rows to CSV. Columns are the union of row keys in
 * first-seen order; arrays join cells with "|", other non-string values are
 * JSON-encoded, and cells containing commas, quotes, or newlines are quoted.
 * An empty row list produces an empty file.
 */
export function toCsv(rows: readonly CsvRow[]): string {
  const columns: string[] = [];
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!columns.includes(key)) columns.push(key);
    }
  }
  if (rows.length === 0) return "";
  const escape = (value: string): string =>
    /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
  const cell = (value: unknown): string => {
    if (value === null || value === undefined) return "";
    if (Array.isArray(value)) return value.map((item) => cell(item)).join("|");
    if (value instanceof Date) return value.toISOString();
    if (typeof value === "object") return JSON.stringify(value);
    return escape(String(value));
  };
  const lines = [columns.map((column) => cell(column)).join(",")];
  for (const row of rows) {
    lines.push(columns.map((column) => cell(row[column])).join(","));
  }
  return `${lines.join("\n")}\n`;
}

/** Flattens any array result into CSV-ready rows; primitives become a value column. */
export function toCsvRows(items: readonly unknown[]): CsvRow[] {
  return items.map((item) => {
    if (typeof item === "object" && item !== null && !Array.isArray(item)) {
      return item as CsvRow;
    }
    return { value: item };
  });
}

/** Triggers a client-side file download; returns false when the browser blocks it. */
export function downloadTextFile(filename: string, text: string, mediaType: string): boolean {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: `${mediaType};charset=utf-8` }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
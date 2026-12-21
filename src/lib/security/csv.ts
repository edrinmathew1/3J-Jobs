/**
 * Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) by prefixing
 * dangerous leading characters with a single quote, then RFC-4180 quote-escape.
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '""';
  }

  let str = String(value);
  if (/^\s*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildCsvDocument(
  headers: string[],
  rows: Array<Array<unknown>>
): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(",");
  const dataLines = rows.map((row) =>
    row.map((cell) => sanitizeCsvCell(cell)).join(",")
  );
  return [headerLine, ...dataLines].join("\r\n");
}

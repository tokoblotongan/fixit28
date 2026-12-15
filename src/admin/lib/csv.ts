const DANGEROUS_PREFIX_RE = /^[=+\-@\t\r]/;

export function escapeCsvCell(
  value: string | number | null | undefined
): string {
  if (value === null || value === undefined) {
    return '""';
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '0';
    return String(value);
  }

  let text = String(value);
  if (DANGEROUS_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }

  const escapedQuotes = text.replace(/"/g, '""');
  return `"${escapedQuotes}"`;
}

export function buildCsv(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
  delimiter = ';'
): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(delimiter);
  const bodyLines = rows.map((row) =>
    row.map((cell) => escapeCsvCell(cell)).join(delimiter)
  );
  return `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`;
}

export function downloadCsv(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

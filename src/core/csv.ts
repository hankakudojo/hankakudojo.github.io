// Minimal CSV for the files in data/: no quoting, so a value must not contain a comma.
// A row with the wrong number of fields is rejected, which catches a stray comma in a note.

export type Row = Record<string, string>;

export function parseCsv(text: string): Row[] {
  const [header, ...lines] = text.replace(/\r\n/g, "\n").trim().split("\n");
  if (!header) return [];
  const keys = header.split(",");
  return lines.map((line, i) => {
    const values = line.split(",");
    if (values.length !== keys.length) {
      throw new Error(`line ${i + 2}: ${values.length} fields, expected ${keys.length}`);
    }
    return Object.fromEntries(keys.map((k, j) => [k, values[j] ?? ""]));
  });
}

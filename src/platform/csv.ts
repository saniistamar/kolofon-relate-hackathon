/**
 * A small RFC 4180 reader and the matching writer. Quoted fields,
 * embedded newlines and commas, CRLF, a BOM, empty trailing fields.
 * No dependency; `MANIFEST.json` is its oracle (csv.test.ts).
 */

/** One parsed table: the first record is the header. */
export const parseCsv = (text: string): Array<Array<string>> => {
  if (text.startsWith("\uFEFF")) text = text.slice(1)
  const records: Array<Array<string>> = []
  let field = ""
  let record: Array<string> = []
  let inQuotes = false
  let started = false // a quote may open a field that is currently empty
  let i = 0
  const endField = () => {
    record.push(field)
    field = ""
  }
  const endRecord = () => {
    endField()
    records.push(record)
    record = []
  }
  while (i < text.length) {
    const ch = text[i]!
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 2
        } else {
          inQuotes = false
          i += 1
        }
      } else {
        field += ch
        i += 1
      }
      continue
    }
    if (ch === '"' && field.length === 0 && !started) {
      inQuotes = true
      started = true
      i += 1
      continue
    }
    if (ch === ",") {
      endField()
      started = false
      i += 1
      continue
    }
    if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1
      endRecord()
      started = false
      i += 1
      continue
    }
    field += ch
    started = true
    i += 1
  }
  if (field.length > 0 || record.length > 0 || started) endRecord()
  return records
}

export type CsvRow = { readonly [col: string]: string }

/**
 * csv.DictReader semantics: the first record names the columns; a
 * row short of the header reads as "" past its end; a blank line
 * yields no row.
 */
export const rowsOf = (records: ReadonlyArray<ReadonlyArray<string>>): Array<CsvRow> => {
  if (records.length === 0) return []
  const header = records[0]!
  const out: Array<CsvRow> = []
  for (const rec of records.slice(1)) {
    if (rec.length === 1 && rec[0] === "") continue // a blank line
    const row: { [col: string]: string } = {}
    header.forEach((name, i) => {
      row[name] = rec[i] ?? ""
    })
    out.push(row)
  }
  return out
}

export const parseCsvRows = (text: string): Array<CsvRow> => rowsOf(parseCsv(text))

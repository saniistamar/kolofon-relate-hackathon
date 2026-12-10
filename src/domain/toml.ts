/**
 * The one TOML subset schema.toml uses: comments, dotted section
 * headers, and `key = "string"` rows. No dependency; the schema hash
 * keys the paid cache, so the file itself must never change.
 */

export type TomlTable = { [key: string]: TomlTable | string }

const unescape = (raw: string): string => {
  let out = ""
  let i = 0
  while (i < raw.length) {
    const ch = raw[i]!
    if (ch === "\\" && i + 1 < raw.length) {
      const next = raw[i + 1]!
      if (next === "n") out += "\n"
      else if (next === "t") out += "\t"
      else if (next === "r") out += "\r"
      else if (next === '"') out += '"'
      else if (next === "\\") out += "\\"
      else out += next
      i += 2
    } else {
      out += ch
      i += 1
    }
  }
  return out
}

/** Parse the subset; a malformed line returns its number for the error. */
export const parseToml = (text: string): { table: TomlTable; badLine?: number } => {
  const root: TomlTable = {}
  let path: string[] = []
  const lines = text.split(/\r?\n/)
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n]!.trim()
    if (line.length === 0 || line.startsWith("#")) continue
    if (line.startsWith("[")) {
      if (!line.endsWith("]")) return { table: root, badLine: n + 1 }
      path = line.slice(1, -1).split(".").map((p) => p.trim())
      let node = root
      for (const part of path) {
        const child = node[part]
        if (child !== undefined && typeof child !== "object") {
          return { table: root, badLine: n + 1 }
        }
        if (child === undefined) {
          const fresh: TomlTable = {}
          node[part] = fresh
          node = fresh
        } else {
          node = child
        }
      }
      continue
    }
    const eq = line.indexOf("=")
    if (eq < 0) return { table: root, badLine: n + 1 }
    const key = line.slice(0, eq).trim()
    let value = line.slice(eq + 1).trim()
    // a trailing comment only counts outside the quotes
    if (value.startsWith('"')) {
      let end = -1
      let i = 1
      while (i < value.length) {
        if (value[i] === "\\") i += 2
        else if (value[i] === '"') {
          end = i
          break
        } else i += 1
      }
      if (end < 0) return { table: root, badLine: n + 1 }
      value = unescape(value.slice(1, end))
    } else {
      const hash = value.indexOf(" #")
      if (hash >= 0) value = value.slice(0, hash).trim()
    }
    let node = root
    for (const part of path) node = node[part] as TomlTable
    node[key] = value
  }
  return { table: root }
}

/** A nested lookup that never throws. */
export const tableAt = (t: TomlTable, keys: readonly string[]): TomlTable | undefined => {
  let node = t
  for (const key of keys) {
    const child = node[key]
    if (child === undefined || typeof child !== "object") return undefined
    node = child
  }
  return node
}

export const strAt = (t: TomlTable | undefined, key: string): string | undefined => {
  const v = t?.[key]
  return typeof v === "string" ? v : undefined
}

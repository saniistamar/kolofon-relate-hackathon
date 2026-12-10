/**
 * JSON as data, and the canonical text the oracles compare.
 *
 * The canonical form is Python's `json.dumps(value, sort_keys=True,
 * ensure_ascii=False, separators=(",", ":"))`: keys sorted by code
 * point, compact separators, non-ASCII emitted raw. `cmpStr` is
 * Python's `sorted()` on `str`: code-point order, which is what every
 * deterministic order in the port follows.
 */

export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { readonly [key: string]: Json }

export const isJsonObject = (v: Json | undefined): v is { [key: string]: Json } =>
  typeof v === "object" && v !== null && !Array.isArray(v)

/** Python truthiness for the JSON values the cache lines carry. */
export const truthy = (v: Json | undefined): boolean => {
  if (v === undefined || v === null) return false
  if (typeof v === "string") return v.length > 0
  if (Array.isArray(v)) return v.length > 0
  if (typeof v === "boolean") return v
  return true
}

/** Code-point order, as Python compares strings. */
export const cmpStr = (a: string, b: string): number => {
  const ai = Array.from(a)
  const bi = Array.from(b)
  const n = Math.min(ai.length, bi.length)
  for (let i = 0; i < n; i++) {
    const x = ai[i]!.codePointAt(0)!
    const y = bi[i]!.codePointAt(0)!
    if (x !== y) return x < y ? -1 : 1
  }
  return ai.length - bi.length
}

const escapeString = (s: string): string => {
  let out = ""
  for (const ch of s) {
    if (ch === '"') out += '\\"'
    else if (ch === "\\") out += "\\\\"
    else if (ch === "\n") out += "\\n"
    else if (ch === "\r") out += "\\r"
    else if (ch === "\t") out += "\\t"
    else if (ch < " ") {
      const hex = ch.codePointAt(0)!.toString(16)
      out += `\\u${hex.padStart(4, "0")}`
    } else out += ch
  }
  return out
}

/**
 * Canonical JSON text: sorted keys, compact separators, raw
 * non-ASCII. Accepts anything JSON-shaped — Row objects included.
 */
export const canonicalJson = (value: unknown): string => {
  if (value === null) return "null"
  if (typeof value === "boolean") return value ? "true" : "false"
  if (typeof value === "number") {
    if (Number.isInteger(value)) return String(value)
    return pyFloat(value)
  }
  if (typeof value === "string") return `"${escapeString(value)}"`
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`
  if (typeof value === "object") {
    const obj = value as { [key: string]: unknown }
    const keys = Object.keys(obj).sort(cmpStr)
    return `{${keys.map((k) => `"${escapeString(k)}":${canonicalJson(obj[k])}`).join(",")}}`
  }
  return `"${escapeString(String(value))}"`
}

/**
 * Python's repr for a float: shortest round-trip digits, exponent
 * form when the decimal exponent is < -4 or >= 16, and an exponent
 * printed with a sign and at least two digits.
 */
export const pyFloat = (v: number): string => {
  const s = String(v)
  if (!/[eE]/.test(s) && Number.isInteger(v)) return s
  const sign = s.startsWith("-") ? "-" : ""
  const body = sign === "-" ? s.slice(1) : s
  const expForm = /^(\d(?:\.\d+)?)e([+-])(\d+)$/.exec(body)
  if (expForm !== null) {
    // JS exponential form: pad the exponent to two digits
    return `${sign}${expForm[1]}e${expForm[2]}${expForm[3]!.padStart(2, "0")}`
  }
  const fixed = /^(\d+)(?:\.(\d+))?$/.exec(body)
  if (fixed === null) return s
  const intPart = fixed[1]!
  const frac = fixed[2] ?? ""
  let e: number
  if (/^0*$/.test(intPart)) {
    const firstSig = frac.search(/[1-9]/)
    if (firstSig < 0) return `${sign}0` // zero
    e = -(firstSig + 1)
  } else {
    e = intPart.length - 1
  }
  if (e >= 16 || e < -4) {
    const digits = (intPart + frac).replace(/^0+/, "")
    const mantissa = digits.length === 1
      ? digits
      : `${digits[0]}.${digits.slice(1)}`
    const expStr = e >= 0
      ? `+${String(e).padStart(2, "0")}`
      : `-${String(-e).padStart(2, "0")}`
    return `${sign}${mantissa}e${expStr}`
  }
  return s
}

/** Parse a JSON text, or undefined when it is not JSON. */
export const parseJson = (text: string): Json | undefined => {
  try {
    return JSON.parse(text) as Json
  } catch {
    return undefined
  }
}

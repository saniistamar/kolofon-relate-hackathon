import { defineConfig, type Plugin } from "vite"
import { readFileSync, existsSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))

/* ------------------------------------------------------------------ */
/* The licence of every font family, carried into the build.          */
/* ------------------------------------------------------------------ */

function fontLicences(): Plugin {
  const families = [
    "@fontsource/instrument-serif",
    "@fontsource/newsreader",
    "@fontsource/geist-sans",
  ]
  const name = "kolofon-font-licences"
  return {
    name,
    apply: "build",
    generateBundle() {
      const parts: string[] = [
        "The typefaces of this page, with their licences.",
        "All three families are pinned to exact versions in package.json",
        "and distributed under the SIL Open Font License, Version 1.1.",
        "",
      ]
      for (const family of families) {
        parts.push(family)
        const dir = join(here, "node_modules", family)
        let body: string | null = null
        for (const file of ["LICENSE", "LICENSE.txt", "OFL.txt", "OFL.md"]) {
          const candidate = join(dir, file)
          if (existsSync(candidate)) {
            body = readFileSync(candidate, "utf8").trim()
            break
          }
        }
        parts.push(body ?? "Licence file not found beside the package; see its entry on the registry.")
        parts.push("")
      }
      this.emitFile({
        type: "asset",
        fileName: "fonts/LICENCES.txt",
        source: parts.join("\n"),
      })
    },
  }
}

/* ------------------------------------------------------------------ */
/* The favicon: drawn in the build, as the plate is drawn in the page. */
/* ------------------------------------------------------------------ */

function favicon(): Plugin {
  const name = "kolofon-favicon"
  const size = 32
  const ink: [number, number, number] = [0x18, 0x1e, 0x21]
  const red: [number, number, number] = [0x1e, 0x32, 0xa6]
  const paper: [number, number, number] = [0xe3, 0xef, 0xf5]
  function pixels(): Uint8Array {
    const data = new Uint8Array(size * size * 4)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - (size - 1) / 2
        const dy = y - (size - 1) / 2
        const d = Math.sqrt(dx * dx + dy * dy)
        let rgb = paper
        if (Math.abs(d - 10) <= 1.4) rgb = ink
        else if (Math.abs(d - 6.5) <= 1.0) rgb = red
        else if (d <= 2.6) rgb = red
        const at = (y * size + x) * 4
        data[at] = rgb[2]
        data[at + 1] = rgb[1]
        data[at + 2] = rgb[0]
        data[at + 3] = 255
      }
    }
    return data
  }
  function ico(): Buffer {
    const header = Buffer.alloc(6)
    header.writeUInt16LE(0, 0)
    header.writeUInt16LE(1, 2)
    header.writeUInt16LE(1, 4)
    const entry = Buffer.alloc(16)
    entry.writeUInt8(size, 0)
    entry.writeUInt8(size, 1)
    entry.writeUInt8(0, 2)
    entry.writeUInt8(0, 3)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    const info = Buffer.alloc(40)
    info.writeUInt32LE(40, 0)
    info.writeInt32LE(size, 4)
    info.writeInt32LE(size * 2, 8)
    info.writeUInt16LE(1, 12)
    info.writeUInt16LE(32, 14)
    info.writeUInt32LE(0, 16)
    info.writeUInt32LE(size * size * 4, 20)
    const maskRow = Math.ceil(size / 32) * 4
    const mask = Buffer.alloc(maskRow * size)
    const xor = pixels()
    const bytes = header.length + entry.length + info.length + xor.length + mask.length
    entry.writeUInt32LE(info.length + xor.length + mask.length, 8)
    entry.writeUInt32LE(header.length + entry.length, 12)
    return Buffer.concat([header, entry, info, Buffer.from(xor), mask], bytes)
  }
  return { name, apply: "build", generateBundle() {
    this.emitFile({ type: "asset", fileName: "favicon.ico", source: ico() })
  } }
}

export default defineConfig({
  plugins: [fontLicences(), favicon()],
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
  },
})

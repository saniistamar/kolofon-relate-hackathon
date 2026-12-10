import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { pins } from "./pins.ts"

const root = new URL("../../", import.meta.url)
const read = (name: string) => readFileSync(fileURLToPath(new URL(name, root)), "utf8")

describe("the pins", () => {
  it("name the version package.json installs", () => {
    const pkg = JSON.parse(read("package.json")) as {
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    }
    expect(pkg.dependencies["effect"]).toBe(pins.effect.version)
    expect(pkg.dependencies["@effect/platform-node"]).toBe(pins.effect.version)
    expect(pkg.devDependencies["@effect/vitest"]).toBe(pins.effect.version)
  })

  it("name the version mise.toml installs", () => {
    const mise = read("mise.toml")
    expect(mise).toContain(`node = "${pins.node.version}"`)
    expect(mise).toContain(`version = "${pins.relate.version}"`)
  })

  it("name the releases the references hold", () => {
    // The workshop's references/ hold the same releases. The check runs
    // from the workshop root, where those clones live.
    const references = process.env["KOLOFON_REFERENCES"]
    if (references === undefined) {
      return
    }
    expect(readFileSync(`${references}/relate/CHANGELOG.md`, "utf8")).toContain(
      pins.relate.version
    )
  })
})

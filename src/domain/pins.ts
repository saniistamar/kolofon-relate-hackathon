/**
 * The pins. Each one names the version the repository runs against and
 * the place that version is written down. A pin bump edits every site
 * the row names, in one journal entry.
 */

export const pins = {
  /** The relate release the store is built with and read from. */
  relate: {
    version: "1.6.0",
    /** The version in `mise.toml`, which installs the binary. */
    mise: "github:relatedb/relate",
    /** The same release, as the source of the command line and the skill. */
    reference: "references/relate"
  },
  /** The Effect release the TypeScript is written against. */
  effect: {
    version: "4.2.1",
    /** The version in `package.json`, which installs the library. */
    package: "effect",
    /** The same release, as the source of the library. */
    reference: "references/effect"
  },
  /** The node release the build runs on. */
  node: {
    version: "22.23.4",
    mise: "node"
  }
} as const

export type Pin = (typeof pins)[keyof typeof pins]

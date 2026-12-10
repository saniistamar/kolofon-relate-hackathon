# How Kolofon uses Relate

Relate's own documentation is the yardstick. This page lists every
place the build touches the engine, the rule that place answers to,
and what the build does about it. The rules are cited from the skill
that ships with the engine (`.agents/skills/relate/SKILL.md` and its
references) and from the engine's API specification
(`references/relate/docs/api/cli/spec.md`).

## The engine

- **One channel.** The build talks to the `relate` binary and to
  nothing else. The npm client (`@relate/relate`) also exists and
  works, but it is slower on a bulk export (4.0 s and 10.6 s for the
  whole store, against 1.4 s and 2.5 s for the command line) and it
  would be a second engine to keep in step. The binary is pinned by
  mise from the GitHub release, and the checksum sits in `mise.lock`.
- **The version is checked, not assumed.** The build asks the binary
  for its version before it does anything and refuses to run against
  anything but 1.6.0. The rule: "Run `relate --version` first and
  trust it over remembered behavior."
- **The pinned release is the source of the skill.** The skill in
  this repository is the v1.6.0 bundle; a gate compares it with the
  pinned checkout, so the two cannot drift.

## Reading

- **No result is ever short.** Under an agent harness the engine caps
  every statement at 100 rows and says so only in a stderr warning.
  The rule: "A capped result still exits `0`: read `rowCap` before
  treating rows as complete." Every call the build makes passes
  `--max-rows 0`, or the statement carries its own `LIMIT`, and the
  envelope's `truncated` flag is read. This is the defect that made
  the previous siege's determinism gate hollow: the digest hashed 100
  nodes and 100 relations out of 122,494 and 121,297, and reported
  agreement. The digest now prints how many rows it hashed.
- **The machine format is named, never inferred.** The rule: "For
  machine parsing, remember piped or redirected stdout defaults to
  `toon` when agent mode is in effect." Every call passes
  `--mode envelope`, which carries the columns, the column types, the
  rows, a `truncated` flag, the notifications and the plan.
- **Values are parameters, never text.** The rule: "Use
  `$parameters` for all values, never string-interpolated literals."
  Statements are fed on stdin, so a Cypher statement never passes
  through a shell's quoting, and every value travels with `--param`.
- **Reads are fenced.** The rule: "`--read-only` is the fence for
  that." Every read opens the store `--read-only`; only the build's
  own writable step (import, then the ontology, then a checkpoint)
  opens it for writing.
- **Statements are bounded.** The rule: "bound a statement with
  `--timeout DURATION`". Every statement carries a timeout.
- **The engine's own answer is the model.** The digest hashes the
  engine's own text — one JSON object per line, sorted — so two
  builds agree iff the engine says the same thing about both. No
  language's JSON writer gets a vote.

## Writing

- **The store is created by the import and by nothing else.** A
  writable open on a path that does not exist silently does nothing,
  so the build unlinks the target and lets `relate import` write it.
- **The import is checked before it is trusted.** The rule: "Run
  `--check` first on unfamiliar data." The import's JSON report is
  read back: the counts per label and per type must equal the counts
  the projection wrote, and the rejected rows must be zero.
- **The model travels with the data.** The import installs a graph
  type derived from the headers, and the build then stores the
  declared ontology in the store and applies it. The store therefore
  knows its own labels, types and properties, and a reader can ask it
  instead of guessing.

## The model in the store

- **The ontology is read before Cypher is written.** The rule: "Load
  the ontology before generating Cypher from a natural-language
  request — `CALL db.ontology.get()`." The store carries the
  document; a reader enables the preview and reads it.
- **The preview is opt-in and says so.** `db.ontology.*` is a
  preview feature: without the opt-in the call fails with
  "preview feature 'ontology' is not enabled". The build passes the
  opt-in explicitly; the store's own `relate.yaml` carries it for
  everyone else.
- **Descriptions are not graph-type properties.** The apply reports
  what a graph type cannot express ("description on CITES"). The
  descriptions live in the document, which is the part a reader
  wants.

## What we do not do

- No write is trusted without a count: the laws run against the
  store after every build.
- No destructive statement is issued. The build never deletes; the
  store is rebuilt from the committed tables.
- No pipe hides a failure. Success is judged by the exit code and by
  the error envelope, never by the last lines of output.

## What we found, and what we said

The engine's own skill text at v1.6.0 says the npm packages are
"pending their first publish". They are published: `@relate/relate`
and `@relate/relate-wasm` are both on the registry at 1.6.0. The
skills installer writes only `SKILL.md`, so the bundle in this
repository is completed from the pinned checkout. Both are drafts for
`relate agent-feedback`, to be sent only with the reader's approval.

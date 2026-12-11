# How Kolofon uses Relate

Relate's own documentation is the yardstick. This page lists every
place the build touches the engine, the rule that place answers to,
and what the build does about it. The rules are cited from the skill
that ships with the engine (`.agents/skills/relate/SKILL.md` and its
references) and from the engine's API specification
(`references/relate/docs/api/cli/spec.md`).

## The engines

Two engines, one version, one discipline.

- **The binary builds the store.** The pipeline talks to the `relate`
  binary and to nothing else: it checks the version, feeds statements
  on stdin, lifts the row cap, and reads the error envelope. The
  binary is pinned by mise from the GitHub release, and the checksum
  sits in `mise.lock`. The npm client (`@relate/relate`) also exists
  and works, but it is slower on a bulk export (4.0 s and 10.6 s for
  the whole store, against 1.4 s and 2.5 s for the command line), and
  it would be a second engine to keep in step.
- **The page runs the wasm engine.** The explorer boots
  `@relate/relate-wasm` 1.6.0 in the browser, loads the store's rows
  from the compressed asset beside the page, and answers every gesture
  with a query to that engine. The envelope parser is the package's
  own. The page refuses a write before a statement is issued: the
  explorer is read-only by construction.
- **The article runs no engine.** No engine runs in the article's
  page: the bake answers the acts' queries at build time, and the page
  reads the baked file. One store, one truth, and nothing to drift.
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
  rows, a `truncated` flag, the notifications and the plan. The wasm
  engine returns the same envelope, and the page parses it with the
  package's own parser.
- **Values are parameters, never text.** The rule: "Use
  `$parameters` for all values, never string-interpolated literals."
  Statements are fed on stdin, so a Cypher statement never passes
  through a shell's quoting, and every value travels with `--param`.
  What a parameter cannot be: a label, a relation type, or a `SKIP`
  or `LIMIT` count. The query book's statements are linted against
  the declared model instead.
- **Reads are fenced.** The rule: "`--read-only` is the fence for
  that." Every read opens the store `--read-only`; only the build's
  own writable step (import, then the ontology, then a checkpoint)
  opens it for writing. In the page there is no fence to pass: the
  wasm engine is handed rows, not a file, and the statement box
  refuses a write in the page's own code.
- **Statements are bounded.** The rule: "bound a statement with
  `--timeout DURATION`". Every statement carries a timeout.
- **The engine's own answer is the model.** The digest hashes the
  engine's own text — one JSON object per line, sorted — so two
  builds agree iff the engine says the same thing about both. No
  language's JSON writer gets a vote. The explorer's bake keeps the
  same recipe, so the asset and the digest name the same store.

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
  instead of guessing. A node's name is the literal and it is the
  node's id, so the import refuses a duplicate identity and an
  endpoint it cannot resolve.

## The model in the store

- **The ontology is read before Cypher is written.** The rule: "Load
  the ontology before generating Cypher from a natural-language
  request — `CALL db.ontology.get()`." The store carries the
  document; the explorer reads it from the baked asset, and the lens
  and the statement box declare nothing the model does not hold.
- **The preview is opt-in and says so.** `db.ontology.*` is a
  preview feature: without the opt-in the call fails with
  "preview feature 'ontology' is not enabled". The build passes the
  opt-in explicitly; the store's own `relate.yaml` carries it for
  everyone else.
- **Descriptions are not graph-type properties.** The apply reports
  what a graph type cannot express ("description on CITES"). The
  descriptions live in the document, which is the part a reader
  wants.

## The engine's limits, as this build found them

- `shortestPath` works to six hops; the explorer's path bar says so
  in words when it finds nothing within six.
- `labels(n)[0]` and `type(r)` work; a label and a relation type
  cannot be parameters.
- `collect(DISTINCT …)`, `count(DISTINCT …)` and `size(…)` work; the
  forty named queries use them and nothing more exotic.
- The row cap of the agent harness is 100, warned on stderr only;
  `--max-rows 0` lifts it, and the envelope's `truncated` flag is
  read regardless.
- A graph type carries no descriptions; the document does.

## What we do not do

- No write is trusted without a count: the laws run against the
  store after every build.
- No destructive statement is issued. The build never deletes; the
  store is rebuilt from the committed tables.
- No pipe hides a failure. Success is judged by the exit code and by
  the error envelope, never by the last lines of output.
- No read runs past its ceiling. The colophon round read 2,485
  states for 0.27 US dollars under `schema-colophon.toml`, and
  stopped there.
- No engine in the article, and no write from the explorer. The two
  pages read; the pipeline writes.

## What we found, and what we said

The engine's own skill text at v1.6.0 says the npm packages are
"pending their first publish". They are published: `@relate/relate`
and `@relate/relate-wasm` are both on the registry at 1.6.0, and the
explorer now depends on the wasm one. The skills installer writes
only `SKILL.md`, so the bundle in this repository is completed from
the pinned checkout. Both are drafts for `relate agent-feedback`, to
be sent only with the reader's approval.

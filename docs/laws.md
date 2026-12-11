# The laws

Twelve laws. `mise run check` prints one line per law and exits 0 when
they hold; a law with no negative test is not done. Each law below
states the rule, the check that proves it, and the negative test that
proves the check: a fixture in the suite (`pnpm test`) that breaks the
law and expects the finding. The laws are pure functions in
`src/domain/laws.ts`, so the check and the tests call the same code.

Two lines sit above the twelve, because no program can check them:

- **Identity is the literal.** Two spellings are two nodes. The only
  joins past the literal are the ones a dataset publishes. No merges.
- **A read adds no fact the record does not carry.** An interpretation
  is attributed, never asserted. Inference fills gaps; it does not
  interpret.

Beside the second stands the lint of the heuristics: the code of a
heuristic holds no string of the store outside the declarations — the
notation a dataset declares, the declared heuristic names, the Terms,
and the model's own vocabulary. The check prints it as a `lint:` line;
its negative test plants a store string in a heuristic's source and
expects the finding.

1. **Every statement traces to the dataset.** A Record or Page reaches
   its Table by `READ_FROM` and the Table its Dataset by `TABLE_OF`; a
   layer-1 relation carries `origin` and `field`; a Mention carries its
   Record, `field`, `start` and `end`; an `INTERPRETED_AS` names its
   source and its confidence; a lead names its heuristic and its
   basis.
   *Check:* `traceFindings` walks every row of the store against the
   model's own declarations of which types are layer-1 and which are
   leads.
   *Negative test:* a fixture drops one locator of each kind — an
   origin, a field, a start, a source, a confidence, a heuristic, a
   basis, a Record with no Table — and expects each finding.

2. **A mention's place holds its string.** The text of the field, from
   `start` to `end`, is the string of the Name.
   *Check:* `mentionPlaceFindings` slices each field's text at the
   mention's place and compares with the Name by code points. The
   check builds the field texts from the tables.
   *Negative test:* a fixture writes a mention whose slice differs
   from its string, one whose place sits outside the field, and one
   whose field text does not exist.

3. **An interpretation never leaves its input.** Its mention lies in
   the record and the field the source read: a `read:` source names
   its class and its record, and the mention sits in the field that
   class reads; a `pattern:` source names the pattern, and the mention
   sits in the dataset and fields the pattern declares.
   *Check:* `interpretationInputFindings` against the read classes of
   `schema.toml` and the declared pattern inputs.
   *Negative test:* a fixture moves an interpretation to another
   record, another field, and names a source that is neither a read
   nor a declared pattern.

4. **Identity is the literal.** No two Names share one string. No two
   spellings are one node, and no heuristic merges them.
   *Check:* `duplicateNameFindings` counts Name nodes per string over
   the whole store.
   *Negative test:* a fixture carries two Name nodes of one string and
   expects the count.

5. **Nothing merges.** The resolution layer adds relations only. The
   count of every label is the same before and after its rows.
   *Check:* `labelCountsStable` compares the projected counts without
   and with the resolution layer's rows.
   *Negative test:* a fixture adds a row that raises one label's count
   and expects the diff.

6. **Every lead is declared and grounded.** A lead's type is a declared
   type of resolution (`FOLDS_TO`, `FORMS_TO`, `VARIANT_OF`,
   `GLOSS_OF`, `USED_AS`), its heuristic is one of the six declared
   names, and its `basis` is not empty.
   *Check:* `leadFindings` over every lead row in the store.
   *Negative test:* a fixture writes a lead of an undeclared type, an
   undeclared heuristic, and an empty basis.

7. **The store agrees with the declared model.** The ontology document
   the store holds is the document `ontology.yaml` declares; every node
   and relation row uses a declared label, type, property key and
   property type; and `docs/model.md` is the declared model with the
   store's own counts.
   *Check:* `ontologyAgreementFindings`, `rowModelFindings` and
   `modelPageFindings` — three answers, one law.
   *Negative test:* a fixture alters the held document, plants a row
   with an undeclared property, and swaps one count in the generated
   page.

8. **The store gives back what the projection wrote.** The counts per
   label, per type and per heuristic equal `data/store-manifest.json`
   and the heuristic counts of `data/resolution/report.json`, which
   the build writes from the same rows that fed the import.
   *Check:* `countsAgree`, both ways, over the three records.
   *Negative test:* a fixture bumps one recorded count above and one
   store count below, and deletes a record outright.

9. **Two builds, one digest.** The build records the digest of the
   store it wrote; the check recomputes the digest of the store it
   reads and compares. The step's own gate runs `mise run build` twice
   and compares the digests the command prints.
   *Check:* `digestFindings` over the recorded and the recomputed
   digest.
   *Negative test:* a fixture records a different digest and expects
   the finding; a missing record is a finding too.

10. **Every question of the article is a question its bake ran.** Each
    question file in `article/queries/` has an answer in
    `article/data/article.json`, each answer belongs to a file, and an
    empty answer carries its reason.
    *Check:* `articleFindings` over the question ids on file and the
    bake's answers.
    *Negative test:* a fixture with a question and no answer, an answer
    and no file, and an empty answer with no reason.

11. **No result is silently short.** The digest hashed every node and
    every relation — its row count equals the store's own counts — and
    a query that returned zero rows carries its reason.
    *Check:* `silentShortfallFindings` over the digest's row count,
    the store's counts, and every result on file in
    `queries/results/`.
    *Negative test:* a fixture hashes fewer rows than the store holds,
    and files a zero-row answer with no reason.

12. **Nothing secret, and the manifest agrees.** A tracked file
    carries no key's value; every table's row count and sha256 in
    `MANIFEST.json` are true; and no table sits in `data/normalized/`
    that the manifest does not declare.
    *Check:* `secretFindings` scans the tracked files for a
    key-shaped or an assigned key; `manifestAgreementFindings` hashes
    the tables and compares.
    *Negative test:* a fixture plants a key-shaped string, a wrong
    sha256, a wrong row count, and an undeclared file.

One law of form holds outside the twelve, from the store itself: a
rebuild reproduces the same graph. `kolofon digest` hashes the
engine's own text — every node and every relation with all its
properties — and prints how many rows it hashed. Two digests that
agree are the same store, whatever the bundle's engine bytes do. The
bytes of `kolofon.rl` change at every build; the digest is the gate.

# The laws

One line each. `mise run check` prints all ten and exits 0 when they
hold.

1. **A read is a span, or it is nothing.** An inferred row counts only
   when its value occurs verbatim in the state it was read from. A
   value that names a manuscript is not a work: the claim belongs to
   the manuscript it names, and the citation field already carries
   it. No estimate, no forecast, no calendar conversion. The cache
   holds the raw response; the row holds the slice.
2. **Evidence rides the edge.** Every relation carries its origin, and
   the field it was read from. An inferred row also carries the
   sentence, the span, and the model's confidence; a native row also
   carries the table it came from. The sentence is on the edge; the
   span points into the state it was read from.
3. **A shared relation is earned.** A column joins a relation only
   with a written note on what its dataset means by it
   (`docs/fields.md`). Meanings differ, relations stay apart: a
   sponsor is never a copyist, a location is never a place of copying.
4. **Every relation target is a named node.** The store holds no node
   without a name. A relation lands only between two named nodes; the
   import refuses an endpoint it cannot resolve.
5. **The store gives back what the projection wrote.** Its counts per
   label and per relation type equal `data/store-manifest.json`, which
   the build writes from the same rows that fed the import.
6. **Nothing secret.** No key, no token, no closed-source material.
   The reads take `OPENROUTER_API_KEY` from the environment and stop
   without it. A tracked file carries no key's value.
7. **The manifest agrees.** Every table in `data/normalized/` names its
   row count, its sha256 and its licence in `MANIFEST.json`, and the
   bytes agree.
8. **Every relation carries its evidence.** No relation in the store is
   bare: it says where it came from, and what was read.
9. **The store agrees with the declared model.** The ontology the store
   holds is `ontology.yaml`, and every node and relation in the store
   uses a declared label, a declared type and declared property keys,
   with the declared types. The model is declared once.
10. **No result is silently short.** The digest hashes every row and
    prints how many it hashed; a capped answer is an error, never a
    quiet half-answer.

Two laws sit above the ten, because the build cannot check them
itself:

- **Identity is the literal.** Two spellings are two nodes. The only
  joins past the literal are the ones a dataset publishes: an exact,
  unique gazetteer label; the Wikisource scan's own file name; a
  shared shelfmark. No merges of any kind.
- **A read adds no fact the record does not carry.** Inference fills
  gaps; it does not interpret. `Anonymous` means not stated, and no
  edge is made from it.

One law of form, from the store itself: a rebuild reproduces the same
graph. `kolofon digest` hashes the engine's own text — every node and
every relation with all its properties — and prints the number of rows
it hashed; two digests that agree are the same vault, whatever the
bundle's engine bytes do.

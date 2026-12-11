/* The names of the five datasets as a reader knows them. The store keeps
   its own keys; these are the names on the archives, typed here because
   they are words, not counts. */

export const DATASET_NAMES: Readonly<Record<string, string>> = {
  "british-library": "British Library",
  dreamsea: "DREAMSEA",
  wikisource: "Balinese Wikisource",
  wikidata: "Wikidata",
  "kb-gazetteer": "KB gazetteer",
}

/** A dataset's printed name; its key when the page knows no other. */
export function datasetName(key: string): string {
  return DATASET_NAMES[key] ?? key
}

/** A count with its thousands separated, for the page and the notes. */
export function count(n: number): string {
  return n.toLocaleString("en-US")
}

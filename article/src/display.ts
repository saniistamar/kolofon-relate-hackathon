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

/** The dataset a record id names, when it names one. */
export function datasetKey(record: string): string {
  for (const key of Object.keys(DATASET_NAMES)) {
    if (record.startsWith(`${key}:`)) return key
  }
  return ""
}

/** The archive a record comes from, as a reader knows it. A record id
    without a dataset is nothing the page can name, and gets nothing. */
export function archiveOf(record: string): string {
  const key = datasetKey(record)
  return key === "" ? "" : `${datasetName(key)} archive`
}

/** A count with its thousands separated, for the page and the notes. */
export function count(n: number): string {
  return n.toLocaleString("en-US")
}

import { createContext, useContext } from "react"
import type { ArticleData } from "./types"

/* The baked data, once for the whole page. A part reads the answer it
   names; nothing reads a number from anywhere else. */

export const DataContext = createContext<ArticleData | null>(null)

export function useData(): ArticleData {
  const data = useContext(DataContext)
  if (data === null) throw new Error("a part sits outside the article's data")
  return data
}

/** One answer, or a mistake that names the question. */
export function useQuestion(id: string) {
  const data = useData()
  const question = data.queries[id]
  if (question === undefined) throw new Error(`the bake ran no question "${id}"`)
  return question
}

/** One record's fields, or a mistake that names the shelfmark. */
export function useRecord(reference: string) {
  const data = useData()
  const record = data.records[reference]
  if (record === undefined) throw new Error(`the bake holds no record "${reference}"`)
  return record
}

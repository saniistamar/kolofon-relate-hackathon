import { useRecord } from "../data"

export interface FieldProps {
  /** The record the words belong to. */
  readonly record: string
  /** The catalogue field, by its table name. */
  readonly name: string
  /** Draw it as a quotation, or as plain text inside a sentence. */
  readonly block?: boolean
}

/* A field of a record, as the catalogue prints it. The words come from
   the bake; the field name is held to the record by the lint. */
export function Field({ record, name, block = false }: FieldProps) {
  const fields = useRecord(record)
  const value = fields[name]
  if (value === undefined) throw new Error(`the record ${record} carries no field "${name}"`)
  if (value.length === 0) return <em>the field is empty</em>
  return block ? <blockquote>“{value}”</blockquote> : <>{value}</>
}

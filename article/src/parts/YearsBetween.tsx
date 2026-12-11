export interface YearsBetweenProps {
  readonly from: number
  readonly to: number
}

/* The distance between two years, as arithmetic rather than a typed
   count: the years are named, and the difference is computed. */
export function YearsBetween({ from, to }: YearsBetweenProps) {
  return <>{to - from}</>
}

import type { Chapter } from "../src/types"
import { aShelfInLondon } from "./chapter/a-shelf-in-london"
import { explore } from "./chapter/explore"
import { graphOfNames } from "./chapter/graph-of-names"
import { lontar } from "./chapter/lontar"
import { theArchives } from "./chapter/the-archives"
import { theCodeAndTheEpic } from "./chapter/the-code-and-the-epic"
import { theGiftOfBuleleng } from "./chapter/the-gift-of-buleleng"
import { theSumenepCourt } from "./chapter/the-sumenep-court"
import { traditionsToday } from "./chapter/traditions-today"

/* The chapters, in order. A chapter is inserted by its place in this list
   alone: the numbers follow it, and nothing is typed. */

export const chapters: readonly Chapter[] = [
  theGiftOfBuleleng,
  lontar,
  theCodeAndTheEpic,
  aShelfInLondon,
  graphOfNames,
  theSumenepCourt,
  traditionsToday,
  theArchives,
  explore,
]

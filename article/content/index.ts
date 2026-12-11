import type { Chapter } from "../src/types"
import { aYearIsAName } from "./chapter/a-year-is-a-name"
import { confessions } from "./chapter/confessions"
import { epicTwin } from "./chapter/epic-twin"
import { howJoined } from "./chapter/how-joined"
import { howMade } from "./chapter/how-made"
import { leiden } from "./chapter/leiden"
import { mentionAName } from "./chapter/mention-a-name"
import { oneScript } from "./chapter/one-script"
import { oneShelf } from "./chapter/one-shelf"
import { otherCollectors } from "./chapter/other-collectors"
import { siblingCourt } from "./chapter/sibling-court"
import { theColophon } from "./chapter/the-colophon"
import { theCrawfurds } from "./chapter/the-crawfurds"
import { theEpic } from "./chapter/the-epic"
import { theExplorer } from "./chapter/the-explorer"
import { theGift } from "./chapter/the-gift"
import { theGiver } from "./chapter/the-giver"
import { theGuest } from "./chapter/the-guest"
import { theLawBook } from "./chapter/the-law-book"
import { theLontar } from "./chapter/the-lontar"
import { theNameOfAPlace } from "./chapter/the-name-of-a-place"
import { thePrince } from "./chapter/the-prince"
import { theShelf } from "./chapter/the-shelf"
import { theSilences } from "./chapter/the-silences"
import { theSilentShelf } from "./chapter/the-silent-shelf"
import { theStranger } from "./chapter/the-stranger"
import { theTwoNotes } from "./chapter/the-two-notes"
import { threeCollectors } from "./chapter/three-collectors"
import { triangle } from "./chapter/triangle"
import { twentyEight } from "./chapter/twenty-eight"

/* The chapters, in order. A chapter is inserted by its place in this list
   alone: the numbers follow it, and nothing is typed. */

export const chapters: readonly Chapter[] = [
  theGift,
  theGiver,
  theGuest,
  theLontar,
  theColophon,
  theLawBook,
  theEpic,
  oneScript,
  twentyEight,
  oneShelf,
  theShelf,
  theSilentShelf,
  theCrawfurds,
  howJoined,
  theStranger,
  siblingCourt,
  epicTwin,
  thePrince,
  theTwoNotes,
  triangle,
  theNameOfAPlace,
  otherCollectors,
  threeCollectors,
  mentionAName,
  aYearIsAName,
  theSilences,
  leiden,
  confessions,
  howMade,
  theExplorer,
]

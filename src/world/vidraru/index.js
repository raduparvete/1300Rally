import {furnitureSteps} from '../furniture.js'
import {makeDam} from './dam.js'
import {makeDecks,stoneBlocks} from './deck.js'
import {makeEastBank} from './eastBank.js'
import {makeMonument} from './monument.js'
import {makeTunnels} from './tunnels.js'
import {makeQuay} from './quay.js'
import {makeLake} from './water.js'

// Scenery of the Vidraru stage, in the same order when driving and in
// offline collision checks.
export function* makeDamRoad(w){
  yield* furnitureSteps(w)
  yield* makeDam(w)
  yield* makeDecks(w)
  yield* stoneBlocks(w)
  yield* makeTunnels(w)
  yield* makeLake(w)
  yield* makeMonument(w)
  yield* makeEastBank(w)
  yield* makeQuay(w)
}

import {finishWorkshop,workshop} from '../climb/building.js'
import {makeRocks} from './rocks.js'
import {makeRelay} from './relay.js'
import {makeChalet,makeHuts} from './chalet.js'
import {makeRopeways,makeStation} from './cableway.js'
import {makeCairns,makeCross,makeFences,makeParapet,makeRescue} from './summit.js'

// Everything that stands beside the road to Coștila.
export function* makePlateau(w){
  yield* makeRocks(w)
  const k=workshop(w)
  makeRelay(k)
  yield
  makeChalet(k)
  makeHuts(k)
  yield
  makeStation(k)
  makeRopeways(k)
  yield
  makeRescue(k)
  makeCross(k)
  makeFences(k)
  makeParapet(k)
  yield
  makeCairns(k)
  yield
  yield* finishWorkshop(k,'Bucegi')
}

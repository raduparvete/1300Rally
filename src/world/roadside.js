import {whole} from '../steps.js'
import {growSunflowers} from './sunflowers.js'
import {growVines} from './vineyard.js'
import {makeLagoon} from './razim.js'
import {cliffLight} from './cliffLight.js'
import {makeViaduct} from './viaduct.js'
import {makePassage} from './portals.js'
import {furnitureSteps} from './furniture.js';
import {buildingSteps} from './buildings.js';
import { makeGallery } from './gallery.js';
import {makeKarst} from './karst.js'
import { makeCrossing, runningWater } from './stream.js';
import { makeCascade } from './cascade.js';
import { makeForestry } from './forestry.js';
import {makeStalls} from './stalls.js'
import {makeCircuit} from './circuit.js'
import {makeTown} from './sighisoara/index.js'
import {makeDamRoad} from './vidraru/index.js'
import {makePlateau} from './bucegi/index.js'
import {makePoiana} from './poiana/index.js'

// Register the visible structures and physical obstacles in the same order
// when driving and in offline collision checks.
export const makeRoadside=whole(roadsideSteps)
export function* roadsideSteps(w){
  const {track}=w
  if(track.circuit)return yield* makeCircuit(w)
  if(track.winter)return yield* makeTown(w)
  if(track.dam)return yield* makeDamRoad(w)
  if(w.bucegi){
    yield* furnitureSteps(w)
    return yield* makePlateau(w)
  }
  if(w.poiana){
    yield* furnitureSteps(w)
    return yield* makePoiana(w)
  }
  if(track.layby)track.dress?.(w);
  else{
    yield* furnitureSteps(w);
    if(track.gallery&&!w.gorge)makeGallery(w);
    if(w.cascade)makeCascade(w);
    if(w.alpine)makeStalls(w);
    if(w.gorge){
      yield* makeKarst(w);
      yield;
      makePassage(w);
      yield;
      makeViaduct(w);
      yield;
      cliffLight(w);
      yield;
      runningWater(w);
    }else if(track.bridge)makeCrossing(w);
    if(track.bridge&&w.forest)makeForestry(w);
    yield* buildingSteps(w);
    if(w.steppe){
      yield;
      makeLagoon(w);
      yield;
      growSunflowers(w);
      yield;
      growVines(w);
    }
  }
}

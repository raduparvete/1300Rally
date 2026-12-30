// What each sound file holds and when the game needs it. tools/soundPacks.mjs
// cuts the files from the lossless masters in masters/audio.
import {cues,clipRate} from './soundBank.js'
import {motors,stage,weather,rate} from './rallyCues.js'
import {underbody} from './floorCues.js'
import {power} from './powerCues.js'
import {traction} from './tractionCues.js'
import {cabin} from './cabinCues.js'
import {impacts} from './impactsCues.js'
import {turbo} from './turboCues.js'
import {impulses,continuous} from './eventCues.js'
import {sites} from './siteCues.js'
import {places} from './placeCues.js'
import {winter,winterPlaces} from './winterCues.js'
import {lakePlaces,lakeSites} from './lakeCues.js'
import {climbPlaces,climbSites} from './climbCues.js'
import {siren} from './sirenCues.js'

const only=(bank,...names)=>Object.fromEntries(names.map(name=>{
  if(!bank[name])throw Error('No sound '+name)
  return [name,bank[name]]
}))
const except=(bank,...names)=>Object.fromEntries(Object.entries(bank).filter(([name])=>!names.includes(name)))

// The loops of the recorded engine. A turn of the crank must fit them to the
// sample, so they stay lossless. Only a browser without an audio thread for
// the rev sweeps needs them.
const turning=['torque','bark','openPipe','snorkel','bellmouth','jetAir','lowMesh','highMesh','backDrive','idler',
  'closeBox','inputShaft','fanIdle','lug','manifold','primary','secondary','rasp','collector','coasting','rockers',
  'intakeCase','valveFloat','hotPipe','rear','thrum']
const clips=Object.fromEntries(Object.entries(cues).map(([name,[,n]])=>[name,[n]]))
const firing=[...Object.keys(cues).filter(name=>cues[name][2]),'gears']

// Stereo landscapes keep a file each: a stage only ever plays one of them.
const bed=(file,bank,name)=>({file,channels:2,cues:only(bank,name)})
export const packs={
  clips:{file:'/audio/clips.webm',rate:clipRate,cues:except(clips,...firing)},
  crank:{file:'/audio/crank.flac',rate:clipRate,cues:only(clips,...firing)},
  workroom:bed('/audio/workroom.webm',places,'workroom'),
  benchwork:{file:'/audio/benchwork.webm',cues:only(impulses,'benchwork')},
  motors:{file:'/audio/motors.flac',cues:motors},
  gears:{file:'/audio/gears.flac',cues:only(power,...turning)},
  stage:{file:'/audio/stage.webm',cues:stage},
  weather:{file:'/audio/weather.webm',cues:weather},
  underbody:{file:'/audio/underbody.webm',cues:underbody},
  controls:{file:'/audio/controls.webm',cues:except(power,...turning)},
  traction:{file:'/audio/traction.webm',cues:traction},
  impacts:{file:'/audio/impacts.webm',cues:impacts},
  cabin:{file:'/audio/cabin.webm',cues:cabin},
  turbo:{file:'/audio/turbo.webm',cues:turbo},
  impulses:{file:'/audio/impulses.webm',cues:except(impulses,'benchwork')},
  continuous:{file:'/audio/continuous.webm',cues:continuous},
  finish:{file:'/audio/finish.webm',cues:only(sites,'roarL','roarR')},
  thunder:bed('/audio/thunder.webm',places,'thunder'),
  church:{file:'/audio/church.webm',cues:only(sites,'toll','knell','crow')},
  dogs:{file:'/audio/dogs.webm',cues:only(sites,'dogA','dogB','dogC','dogD')},
  herd:{file:'/audio/herd.webm',cues:only(sites,'flock','bleat','moo','clonk')},
  cableway:{file:'/audio/cableway.webm',cues:only(sites,'tram','pylon')},
  sawing:{file:'/audio/sawing.webm',cues:only(sites,'saw')},
  oilfield:{file:'/audio/oilfield.webm',cues:only(sites,'jack')},
  foundry:{file:'/audio/foundry.webm',cues:only(sites,'hammer','furnace')},
  winter:{file:'/audio/winter.webm',cues:winter},
  alp:bed('/audio/alp.webm',places,'alp'),
  pass:bed('/audio/pass.webm',places,'pass'),
  forest:bed('/audio/forest.webm',places,'forest'),
  woods:bed('/audio/woods.webm',places,'woods'),
  pasture:bed('/audio/pasture.webm',places,'pasture'),
  gorge:bed('/audio/gorge.webm',places,'gorge'),
  steppe:bed('/audio/steppe.webm',places,'steppe'),
  hills:bed('/audio/hills.webm',places,'hills'),
  town:bed('/audio/town.webm',winterPlaces,'winter'),
  beech:bed('/audio/beech.webm',lakePlaces,'beech'),
  lake:bed('/audio/lake.webm',lakePlaces,'lake'),
  outlet:{file:'/audio/outlet.webm',cues:lakeSites},
  plateau:bed('/audio/plateau.webm',climbPlaces,'plateau'),
  october:bed('/audio/october.webm',climbPlaces,'october'),
  summit:{file:'/audio/summit.webm',cues:only(climbSites,'mast','scree')},
  hillside:{file:'/audio/hillside.webm',cues:only(climbSites,'city','litter')},
  siren:{file:'/audio/siren.webm',cues:siren}
}
// The offline copy holds the files themselves in the place of their paths.
export const isLossless=file=>file.endsWith('.flac')||file.startsWith('data:audio/flac')
for(const pack of Object.values(packs)){
  pack.rate??=rate
  pack.channels??=1
  pack.lossless=isLossless(pack.file)
}

// The title screen and the open garage.
export const garagePacks=['workroom','benchwork']
// Every drive, on any stage or circuit.
export const drivePacks=['stage','weather','underbody','controls','traction','impacts','cabin','turbo','impulses','continuous','finish','thunder']
// The engine of a browser that refuses the rev sweeps.
export const loopPacks=['motors','gears']
// What stands beside one road and nowhere else.
export const stagePacks={
  balea:['alp','cableway'],
  transalpina:['pass','herd'],
  santa:['forest','dogs','sawing'],
  brasov:['woods','foundry'],
  apuseni:['pasture','church','dogs','herd'],
  bicaz:['gorge'],
  dobrogea:['steppe','dogs','herd'],
  berca:['hills','oilfield'],
  sighisoara:['town','winter','dogs'],
  vidraru:['beech','lake','outlet'],
  costila:['plateau','cableway','summit'],
  poiana:['october','church','dogs','hillside']
}

// What only some cars carry, by the mark in their sound profile.
export const carPacks={siren:['siren']}

// Sounds that turn over and over. The codec does not know that their end
// leads back to their beginning, so the file carries on past both.
export const looped=new Set([
  'floor','grass','spray','surge','rub','sing','wind','brake','chatter','drum','outer','stream','falls','drag','softRut',
  ...Object.keys(continuous),'gravel','rockSlide','flock','tram','jack','furnace','saw',
  'cobble','setts','snowRoll','powder','slush','studStone','studIce','snowSlide','iceSlide','plough',
  ...Object.keys(places).filter(name=>name!=='thunder'),'winter',...Object.keys(lakePlaces),'outlet',
  ...Object.keys(climbPlaces),...Object.keys(climbSites),
  'rain','rainR','rainOuter','brook','cascade','air','tarmac','rubber','scrub','lockup','grind','stones','damp','steam','panel','spool','siren'
])
// Frames either side of every take in a compressed file: the loop itself, or
// silence. They keep neighbours apart and hide a sample more or less.
export const guard=512

import {makeRoadside} from '../src/world/roadside.js'
import {crowdPlan} from '../src/spectators.js'
import {makeStone,readStones} from '../src/world/stone.js'
import {Course} from '../src/scenery.js'
import {propMotion} from '../src/world/propMotion.js'
import {makeGround} from '../src/world/terrain.js'
import {rangeSampler,mountainSampler} from '../src/world/relief.js'
import {localWeather} from '../src/climate.js'
import {Details,random} from '../src/world/core.js'
import {roundSurvey} from '../src/world/sighisoara/relief.js'
import {readTown} from '../src/world/sighisoara/town.js'
import {readWater} from '../src/world/vidraru/water.js'
import {readRocks} from '../src/world/bucegi/rocks.js'
import {readFileSync} from 'node:fs'
import {forestBeds} from '../src/world/woodland.js'
import {readCrowns} from '../src/world/conifers.js'
import * as T from 'three'
const pack=k=>readFileSync(new URL('../public/topography/'+k+'.bin',import.meta.url)),trees=readCrowns(pack('crowns').buffer,pack('stand').buffer)
// The winter stage reads a square survey of its own and the mapped town.
export function winterSurvey(track){
 const survey=roundSurvey(pack(track.id).buffer,track.startAltitude)
 survey.town=readTown(readFileSync(new URL('../public/topography/sighisoara-town.json',import.meta.url)))
 return survey
}
export function build(track,details=true){
 const id=track.id,alpine=id==='balea',forest=id==='santa',gravel=track.surface==='gravel'
 const survey=track.winter?winterSurvey(track):!forest&&!track.circuit?rangeSampler(pack(id).buffer,track.startAltitude):null
 if(survey)survey.land=pack(id+'-land')
 if(track.dam)survey.water=readWater(readFileSync(new URL('../public/topography/vidraru-water.json',import.meta.url)))
 if(id==='costila'&&details)survey.rocks=readRocks(pack('costila-rocks').buffer)
 if(id==='poiana')survey.town=readTown(readFileSync(new URL('../public/topography/poiana-town.json',import.meta.url)))
 if(alpine)survey.incise=mountainSampler(pack(id+'-relief').buffer)
 const w={track,survey,alpine,forest,gorge:id==='bicaz',lush:id==='bicaz'||!!track.dam,dam:track.dam,bucegi:id==='costila',steppe:id==='dobrogea',gravel,trees,group:new T.Group(),climate:localWeather(track),put:m=>w.group.add(m),buildings:[],sightLines:[],cables:{run(){}},rand:random(track.length+961)}
 makeGround(w)
 w.course=new Course(w.ground,w.creek)
 w.texture=()=>new T.Texture()
 if(details){
  w.lampUniforms={rainClock:{value:0}}
  w.details=new Details(w)
  w.stones=readStones(pack('stone').buffer)
  w.yards=readStones(pack('yard').buffer)
  makeRoadside(w)
  makeStone(w)
  w.beds=forestBeds(w).beds
  w.firs=[...w.beds.values()].flat()
  w.details.finish()
  w.course.crowd=crowdPlan(w.track,w.course)
  w.moveProps=propMotion(w.course)
 }
 return w
}

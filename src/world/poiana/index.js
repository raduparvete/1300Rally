import {finishWorkshop,workshop} from '../climb/building.js'
import {Masonry} from '../sighisoara/masonry.js'
import {lookup,within} from '../sighisoara/town.js'
import {makeBlackTower,makeWhiteTower} from './towers.js'
import {makeHouses} from './houses.js'
import {makeOldTown} from './oldTown.js'
import {makeTampa} from './tampa.js'
import {makeRoadsideOfPoiana} from './roadside.js'

// Brașov and everything that stands beside the road up to Poiana.
export function* makePoiana(w){
  const k=workshop(w,{range:2600,near:210})
  // The town below is drawn in a few large pieces and throws no shadows.
  const masses={
    middle:new Masonry(w,{cell:420,range:2600,mirror:200,dry:true}),
    far:new Masonry(w,{cell:900,range:6000,always:true,mirror:200,shadow:false,dry:true})
  }
  k.w.town=w.survey.town
  yield* makeHouses(k,masses)
  yield
  makeWhiteTower(k)
  yield
  makeBlackTower(k)
  yield
  yield* makeOldTown(k,masses)
  yield* makeTampa(k)
  yield
  yield* makeRoadsideOfPoiana(k)
  yield
  w.landmarks=k.solids
  const built=lookup([...w.houses.map(({b,ring})=>({x:b.x,z:b.z,r:b.r,ring})),...k.solids.map(o=>{
    const x=o.ring.reduce((s,p)=>s+p[0],0)/o.ring.length,z=o.ring.reduce((s,p)=>s+p[1],0)/o.ring.length
    return {...o,x,z,r:Math.max(...o.ring.map(p=>Math.hypot(p[0]-x,p[1]-z)))}
  })])
  if(w.course)w.course.indoors=(x,z)=>built(x,z).some(o=>within(o.ring,x,z))
  yield* finishWorkshop(k,'Brașov',masses)
}

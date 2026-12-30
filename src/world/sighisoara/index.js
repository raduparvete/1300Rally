import {timingGates} from '../timingGate.js'
import {sunVector} from '../../climate.js'
import {Masonry,townMaterial} from './masonry.js'
import {buildHouse,levelSite,plotTown} from './houses.js'
import {bakeStreets} from './streetLight.js'
import {clockTower} from './clockTower.js'
import {gateHouses,gateYard} from './gateYard.js'
import {tailorsTower} from './tailorsTower.js'
import {skyline} from './skyline.js'
import {closings,plots} from './plots.js'
import {emblems} from './emblems.js'
import {furniture} from './furniture.js'
import {chimneySmoke} from '../winter/chimneySmoke.js'
import {towerMinutes} from './towerClock.js'
import {lookup,within} from './town.js'

// Outlines from the map that are built by hand instead: the Clock Tower and
// the barbican below it, the Tailors' Tower, the house and arch over Strada
// Turnului, the low house behind the yard wall, and the great churches.
const byHand=new Set([264048674,264045088,264045160,341457128,264044798,264045026,264047011,264051096,223840494,856787663,233081222])

// The town and the road into it, in the order that both the driving game
// and the offline checks build them.
export function* makeTown(w){
  w.town=w.survey.town
  const sun=sunVector(w.track),l=Math.hypot(...sun),toSun=sun.map(v=>v/l)
  const mass=new Masonry(w,{cell:96,range:1500,mirror:160}),fine=new Masonry(w,{cell:64,range:190,mirror:40,shadow:false})
  const k={w,track:w.track,o:mass,fine,ground:(x,z)=>w.ground(x,z),sun:toSun,lamps:[],solids:[]}
  w.houses=yield* plotTown(w,byHand,gateHouses)
  for(const site of w.houses){
    yield
    buildHouse(w,mass,fine,levelSite(w,site),toSun)
  }
  yield
  clockTower(k)
  yield
  gateYard(k)
  yield
  tailorsTower(k)
  yield
  skyline(k)
  yield
  plots(k)
  yield
  closings(k)
  yield
  emblems(k)
  yield
  furniture(k)
  w.townFaces=[mass.faces,fine.faces]
  w.lamps=k.lamps
  w.landmarks=k.solids
  // Whoever looks for a place to stand asks here what is taken by a house.
  const built=lookup([...w.houses.map(({b,ring})=>({x:b.x,z:b.z,r:b.r,ring})),...k.solids])
  if(w.course)w.course.indoors=(x,z)=>built(x,z).some(o=>within(o.ring,x,z))
  yield* bakeStreets(w,k.solids,k.lamps)
  const material=townMaterial(w)
  yield* mass.finish(material,'Town • houses')
  yield* fine.finish(material,'Town • mouldings')
  yield
  chimneySmoke(w)
  // The dials on the Clock Tower keep time with the stage and with its bell.
  w.move=(dt,clock=0)=>{w.towerTime.value=towerMinutes(clock)}
  yield* timingGates(w)
}

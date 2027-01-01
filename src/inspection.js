import {shellFor} from './cars/coachworks/profiles.js'

const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))

// Where to stand for a look at the engine. The older bonnets tip forward, so
// that view is over the scuttle. The Logan's is hinged at the glass: stand in
// front of it, and pan across the car along its engine. The Maxi's lid turns at
// the roof: stand behind the car and look in below it.
export function engineShot(car,{orbit,orbitY=0,zoom=1,pan=0,open=1,aspect=1.6}){
  const {rearEngine,pickup,engineAt}=car,middle=engineAt==='middle',ahead=!!shellFor(car.livery)?.bonnetHinge
  const bearing=orbit-(ahead?2.94:0),elevation=clamp((ahead?.87:middle?.66:1.075)+orbitY,.46,middle?.8:1.53)
  const distance=((car.electric?1.59:rearEngine||middle?1.67:1.88)+.76*(1-open))*Math.max(1,1.36/aspect)*zoom
  const target=car.electric?[.029,.87,-1.04+pan]:car.livery.family==='m461'?[.029,1.006,-1.18+pan]:ahead?[.02-pan,.74,-1.5]:[.029,pickup?.79:.711,(middle?1:rearEngine?1.476:pickup?-1.587:-1.46)+pan]
  const radius=distance*Math.cos(elevation)
  return {target,position:[target[0]+Math.sin(bearing)*radius,target[1]+distance*Math.sin(elevation),target[2]-Math.cos(bearing)*radius]}
}

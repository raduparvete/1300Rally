import {bedRadiator} from './wild/stance.js'

// Metres from the axle midpoint. Follow the front core's centre
// through the same offset and rotation as each engine installation.
// Water submersion is sampled at the core. Vapour escapes at the top
// tank or the damaged end of its seam and rises in world space.
const core=(x,y,z,cap,vent)=>({x,y,z,cap,vent})
const muscel=core(-.036,.88,-1.691,-.161,1.107)
const saloon=core(-.044,.565,-1.87,-.199,.792)
const coupe=core(-.044,.568,-1.7695,-.199,.795)
const utility=core(-.044,.644,-1.9875,-.199,.871)
// The Logan's radiator stands behind the lock panel, below a sloping bonnet.
const front=core(-.02,.565,-1.838,-.199,.784)
// The bottom tank tips towards the fan to clear the rounded apron.
export const rearMount={pivot:.754,tilt:.09,z:1.87*.91+.075}
// Behind the cab of the Vârf, leaning into the air over the roof.
const bed=core(0,bedRadiator.y,bedRadiator.z,.426,bedRadiator.y+bedRadiator.height/2*Math.cos(bedRadiator.lean))
const reach=.565-rearMount.pivot
const rear=core(.044,rearMount.pivot+reach*Math.cos(rearMount.tilt),
  rearMount.z+reach*Math.sin(rearMount.tilt),.199,.818)
// Low behind the spoiler of the Coastă, with its tanks at the sides.
const nose=core(0,.279,-1.822,.359,.385)
export function coolingPack(spec){
  if(spec.radiatorAt==='nose')return nose
  if(spec.loads?.key==='m461')return muscel
  if(spec.rearEngine)return rear
  if(spec.radiatorAt==='bed')return bed
  if(spec.pickup)return utility
  return spec.loads?.key==='logan'?front:spec.loads?.key==='sport'?coupe:saloon
}

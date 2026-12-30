// The blue lights of the patrol car. A lamp is a bulb with a mirror turning
// round it. The angle comes from the clock the wipers and the rain share, so
// a replay shows the same flash at the same metre of road.
const speed=[8.7,8.1],start=[0,2.4]
export const beaconTurn=(clock,i=0)=>start[i]+speed[i]*(clock||0)

// The lamps stand higher than anything else on the car. The first time the
// roof meets the ground they are gone.
export function roofBlow(condition){
  let worst=0
  for(const k of condition?.strikes||[])
    if(k.y>1.17&&k.ny<-.3&&!k.breakaway)worst=Math.max(worst,k.depth)
  return worst
}
export const beaconBroken=condition=>roofBlow(condition)>.012

// Null on every car without the lamps and once the lamps are gone, so the
// key can stay silent there.
export const fitBeacon=livery=>livery?.beacons?false:null
export function toggleBeacon(vehicle){
  if(vehicle.beacon==null||beaconBroken(vehicle.condition))return null
  return vehicle.beacon=!vehicle.beacon
}
export const beaconOn=view=>!!view?.beacon&&!beaconBroken(view.condition)

// Direction of the beam in the frame of the car, across and along.
export const beaconBeam=(clock,i=0)=>{
  const a=beaconTurn(clock,i)
  return [Math.cos(a),-Math.sin(a)]
}
// Fill the two vectors the lit surfaces read. No power means no work there.
export function aimBeacon(lamp,sweep,lamps,view,power){
  if(!lamps.length||!beaconOn(view)){lamp.w=0;return}
  lamp.set(...lamps[0],2.6*power)
  const one=beaconBeam(view.rainClock,0),two=lamps.length>1?beaconBeam(view.rainClock,1):[0,0]
  sweep.set(...one,...two)
}

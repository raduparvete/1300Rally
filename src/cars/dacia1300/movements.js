import {clamp,smooth,pi,mix} from './extSurface.js'

// Start just above nine and three. Both hands turn with the column through
// corrections. On more lock the lower hand takes a short first bite, then
// the upper hand comes back down. Each following pull spans the same arc.
// Measure from the actual rack, so countersteering and replay retrace it.
const period=2.28,firstPull=1.54
export function steeringGrip(angle,side,out={},otherHand=0,rate=10){
  const direction=angle>=0?1:-1
  const travel=Math.abs(angle)
  const pulling=direction===side
  const start=pulling?2.45:1.39
  const short=pulling&&travel<start
  const count=Math.max(0,Math.floor((travel-start)/period))
  const progress=short?clamp((travel-.72)/.63):clamp((travel-start-count*period)/1.01)
  const passed=short?0:count*period+(pulling?firstPull:0)
  const stroke=travel-passed-(short?firstPull:period)*smooth(progress)
  out.polar=(side<0?pi-.112:.112)-direction*stroke
  // At a held angle the fingers close. Let the resin slide against the
  // glove when the other hand is on a lever, without lifting both palms.
  const release=progress>0&&progress<1?Math.sin(pi*progress)**2:0
  out.free=release*smooth(Math.abs(rate)/3.8)*(side<0?1-smooth(otherHand*4.5):1)
  return out
}

const across=gear=>gear<0||gear===5?1.96:gear>2?1:-1
const depth=gear=>gear<0||gear%2===0?1:-1

// Move out of the selected slot, across the centre of the H and then
// into the next slot. A same-plane shift is a single direct stroke.
export function gate(view,out={}){
  out.rate=view.steeringSpeed
  const to=view.gear||1
  const from=view.oldGear||to
  const t=1-clamp((view.shiftWait||0)/.45)
  const x=across(from),y=across(to)
  out.horizontal=mix(x,y,smooth((t-.43)/.125))
  out.longitudinal=x===y?mix(depth(from),depth(to),smooth((t-.314)/.34)):
    depth(from)*(1-smooth((t-.301)/.139))+depth(to)*smooth((t-.546)/.135)
  out.change=smooth(t/.323)*smooth((1-t)/.334)
  out.brake=smooth(view.brakeReach??(view.handbrake?1:0))
  return out
}

// Radians at the pivot of the upright rally lever, shared by both rigs.
export const hydraulicAngle=reach=>-.059+.291*reach

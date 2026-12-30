import {parts} from './battle/breakage.js'

// A bent lower arm shortens the track, a displaced subframe changes
// wheelbase. Measures are metres in the same frame as the body pressings.
// Smooth near zero to keep ordinary stone strikes out of the steering.
export function inset(corner){
  const fold=corner?.arm||0
  return fold*(.036+.091*fold*fold)
}

// Section width in metres. A car can wear wider tyres at the back.
export const sectionOf=(spec,front)=>!front&&spec.rearTyreWidth||spec.tyreWidth

// The tyre, road probes, suspension and visual hub all use this position.
// With the wheel torn away the small brake backing plate can still make
// ground contact, but there is no tread, brake torque or pneumatic trail.
export const stubRadius=.112
export function locateHub(v,i){
  const t=v.tyres[i],w=v.condition.corners[i]
  t.inset=inset(w)
  t.arm=t.side*(v.spec.track*.5-t.inset)
  t.setback=w.setback
  t.bare=!!(v.condition.missing&parts.wheels[i])
  if(t.bare){
    t.fx=t.fy=t.brake=t.speed=t.slip=t.normal=t.load=t.lift=t.wash=t.waterDrag=0
    v.waterByWheel[i]=0
  }
}

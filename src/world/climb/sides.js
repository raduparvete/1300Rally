import {point} from '../core.js'

// The side of the road where the ground falls away.
export function valleyOf(w,s){
  const p=w.track.sample(s),a=point(p,-10),b=point(p,10)
  return w.ground(a.x,a.z)<w.ground(b.x,b.z)?-1:1
}

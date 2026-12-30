import {smooth} from './surface.js'

// Both spans are straight, pitched and unbanked. The deck is a solid
// volume with an underside, not a change to the stream bed. The shoulder
// solver carries a wheel over the kerb and then hands off to the whole
// hull so the rear tyres can still be on the slab as the nose drops.
export function bridgeDeck(w,outer,kerb,rise,thickness){
  const {course,track}=w
  if(!course)return
  const [a,b]=track.bridge,s=(a+b)*.5,p=track.sample(s)
  const half=(b-a)*.5+1,co=Math.cos(p.heading),si=Math.sin(p.heading)
  const grade=(track.sample(b).y-track.sample(a).y)/(b-a)
  const slab=(offset,width,h,top)=>{
    const origin={x:p.x+co*offset,y:p.y+top-h,z:p.z+si*offset}
    const o=course.box(origin,width,half*2,h,p.heading,'concrete')
    o.deckSlope=grade
  }
  slab(0,outer*2,thickness,-.013)
  for(const side of [-1,1])slab(side*.5*(outer+kerb),outer-kerb,rise+.048,rise)
  const deck={s,half,outer,kerb,rise}
  // A loose post falling onto the roadway should stop there, while a
  // piece already below the arch must still be able to pass underneath.
  deck.height=(x,z,y)=>{
    const dx=x-p.x,dz=z-p.z,u=Math.abs(dx*co+dz*si),v=dx*si-dz*co
    if(Math.abs(v)>half||u>outer)return null
    const h=p.y+v*grade
    if(y<h-thickness*.5)return null
    return h+rise*smooth(kerb-.08,kerb+.04,u)
  }
  course.deck=deck
}

export function leavingDeck(v){
  const d=v.course?.deck
  if(!d||!(d.over?.(v.s+v.field.along)??Math.abs(v.s+v.field.along-d.s)<=d.half+.16))return false
  return Math.abs(v.offset)>d.outer-.56
}

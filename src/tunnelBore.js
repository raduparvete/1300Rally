import {Vector3} from 'three'
import {clamp} from './stages.js'
import {smooth} from './surface.js'

// Inside of a rock tunnel, in metres from the middle of the road: straight
// sides up to the spring, then half an ellipse.
export const bore={half:3.95,spring:1.62,rise:3.3,wall:.95}
export const crown=bore.spring+bore.rise
const vault=x=>bore.spring+bore.rise*Math.sqrt(Math.max(0,1-(x/bore.half)**2))
// Half the width of the hill that lies over a tunnel as its own surface.
const lid=8.6
const room=3.4,headroom=.35
export const held=new Vector3()

// Place along the road and to its side, found from a station nearby.
function project(track,{x,y,z},s){
  let p
  for(let i=0;i<9;i++){
    p=track.sample(s)
    const step=(x-p.x)*Math.sin(p.heading)-(z-p.z)*Math.cos(p.heading)
    if(Math.abs(step)<.01)break
    s+=clamp(step,-14,14)
  }
  return {s,p,side:(x-p.x)*Math.cos(p.heading)+(z-p.z)*Math.sin(p.heading),up:y-p.y}
}

// The ground beside a tunnel is the hillside high above it, so a camera
// can't rely on it. Write the nearest spot from which the lens sees the car
// through the bore to `out`. Returns how far to move there, from 0 to 1.
export function boreView(out,eye,subject,vehicle,world){
  const track=vehicle?.track,from=vehicle?.excursion?.station??vehicle?.s
  if(!track?.tunnels?.some(t=>from>t.from-150&&from<t.to+150))return 0
  const a=project(track,subject,from),b=project(track,eye,a.s)
  const depth=(q,t)=>Math.min(q.s-t.from,t.to-q.s)
  const t=track.tunnels.reduce((m,t)=>Math.max(depth(a,t),depth(b,t))>Math.max(depth(a,m),depth(b,m))?t:m)
  const car=depth(a,t),lens=depth(b,t)
  // The car is in the bore, neither on the hill nor beside the mouth.
  const within=smooth(-3,1,car)*(1-smooth(bore.half,bore.half+1.5,Math.abs(a.side)))*(1-smooth(crown-.7,crown+.3,a.up))
  // The lens is in the rock, with the car still or already in the open.
  const buried=eye.y>world?.valley?.above(eye.x,eye.z)?0:smooth(-3,1,lens)*(1-smooth(lid-1.6,lid,Math.abs(b.side)))
  const amount=Math.max(within,buried)
  if(!amount)return 0
  // In front of the mouth the view widens with the distance from it.
  const open=1+Math.max(0,-lens)/Math.max(.5,car)
  const side=clamp(b.side,-room*open,room*open)
  const top=a.up+(vault(clamp(side,-room,room))-headroom-a.up)*open
  out.set(b.p.x+Math.cos(b.p.heading)*side,b.p.y+Math.max(.3,Math.min(top,b.up)),b.p.z+Math.sin(b.p.heading)*side)
  return amount
}

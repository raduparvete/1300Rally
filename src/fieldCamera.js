import {Vector3} from 'three'
import {clamp} from './stages.js'
import {boreView,held} from './tunnelBore.js'

const target=new Vector3()
const escape=new Vector3()
const sight=new Vector3()

// Sample the terrain between the lens and subject, including the lip of
// the road. Lifting the camera is preferable to looking through a bank.
export function liftEye(eye,subject,world,height=.31){
  if(!world?.ground)return
  let y=eye.y
  for(let i=2;i<=10;i++){
    const t=i*.1
    sight.lerpVectors(subject,eye,t)
    const floor=world.ground(sight.x,sight.z)
    y=Math.max(y,subject.y+(floor+height*t-subject.y)/t)
  }
  eye.y=y
}

// Follow the mass centre, never the rotating body axes. The horizon is
// independent of chassis roll. All inputs are part of the recording so
// seeking to the same tick returns to the same shot.
export function followFall(camera,v,world){
  const f=v.excursion,p=f.location
  const age=Math.max(0,v.elapsed-f.at)
  const amount=1-Math.exp(-1.5*age)
  const theta=f.anchor.azimuth
  const along=-(7.31+1.14*amount)
  const out=f.side*(1.47+6.03*amount)
  escape.set(Math.sin(theta)*along+Math.cos(theta)*out,2.14+amount*1.93,
    -Math.cos(theta)*along+Math.sin(theta)*out)
  camera.position.copy(p).add(escape)
  target.copy(p).addScaledVector(f.velocity,.009)
  target.y+=.21
  const inside=boreView(held,camera.position,p,v,world)
  if(inside<1)liftEye(camera.position,p,world,.44)
  if(inside)camera.position.lerp(held,inside)
  camera.lookAt(target)
  const d=camera.position.distanceTo(target)
  camera.fov=clamp(2*Math.atan((2.94+.49*amount)/d)*180/Math.PI,12,48)
}

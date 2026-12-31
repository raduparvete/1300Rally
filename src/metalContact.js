import {isGravel} from './surfaces.js'
import {stepExhaust} from './exhaustDamage.js'
import {stubRadius} from './hubs.js'
import {smooth} from './surface.js'

// Retain short, immutable contact samples in the simulation. Filings left
// behind at a crest stay there even when the next frame is already airborne.
// A slow-motion replay samples the same trail as the live camera.
const clear=Object.freeze([])
export function groundContact(v,dt){
  if(!v.spec?.electric)stepExhaust(v,dt)
  const c=v.condition
  c.grinding=0
  if(!dt){c.scuffs=clear;return}
  const pipe=c.tail
  let source=pipe.touch?pipe:null
  if(c.missing&&!v.excursion){
    for(let i=0;i<4;i++){
      const t=v.tyres[i]
      if(!t.bare||!(t.vertical>0))continue
      const x=t.arm,z=v.spec.wheelbase*(t.front?-.5:.5)+t.setback
      const speed=Math.hypot(v.u-v.rate*x,v.v-v.rate*z)
      const scrape=smooth(1,7,speed)*smooth(0,t.restLoad,t.vertical)
      if(scrape<=c.grinding)continue
      c.grinding=scrape
      if(!source||scrape>source.scrape)source={x,y:v.spec.wheelRadius+v.wheelDrop[i]-stubRadius,z,speed,scrape}
    }
  }
  const last=c.scuffs?.at(-1)
  if(last&&v.elapsed-last.at>.34)c.scuffs=clear
  if(!source||source.speed<1.6||source.scrape<.11||last&&v.elapsed-last.at<.032)return
  const {x,y,z,speed,scrape}=source,f=v.excursion
  const grit=isGravel(v.track,v.s)?.43:1
  const force=scrape*grit*smooth(1.6,12,speed)*(1-.83*(v.puddle||0))
  if(force<.035||f?.waterLoad>.07)return
  const sample=Object.freeze({at:v.elapsed,x,y,z,force,nx:0,ny:1,nz:0,
    u:v.u-v.rate*x,v:v.v-v.rate*z,s:v.s,offset:v.offset,yaw:v.yaw,
    field:v.field?{...v.field}:null,
    excursion:f?{location:f.location.clone(),rotation:f.rotation.clone(),centre:f.centre.clone()}:null})
  c.scuffs=Object.freeze([...(c.scuffs||clear).slice(-9),sample])
}

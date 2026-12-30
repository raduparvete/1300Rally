import {refreshMass} from '../mass.js'
import {shedWheel} from '../droppedWheel.js'
import {shedPanels} from '../droppedPanel.js'
import {parts} from '../parts.js'
export {parts}
const panelMask=parts.front|parts.back|parts.left|parts.right|parts.bonnet|parts.boot|parts.wing

function zone(d,x,z,nx){
  const reach=Math.abs(z)/d.halfLength
  if(reach<.51||reach<.76&&Math.abs(nx)>.69)return x<0?parts.left:parts.right
  return z<0?parts.front:parts.back
}

// A guard protects the core below the belt line. Its crush tubes are
// sacrificial. A second hit on the exposed end reaches the chassis much
// harder, while the actual momentum exchange between cars is unchanged.
export function transmission(v,x,y,z,nx,ny,carContact){
  if(y<.19||y>1.02||Math.abs(ny)>.57)return 1
  const armour=v.spec.armour??1
  const exposed=v.condition.missing&zone(v.spec,x,z,nx)
  return (carContact?.92:1)*(exposed?.978:.84-.09*armour)
}

function release(v,k,bits){
  const c=v.condition
  bits&=~c.missing
  if(!bits)return
  const f=v.excursion
  // The press marks are persistent arrays. Copy only the live joints and
  // sprung-body pose needed to reconstruct a panel, never the history of
  // earlier releases or the entire car. Cameras can arrive many ticks late.
  const pose=bits&panelMask?Object.freeze({
    roll:(v.roll||0)+(v.kickRoll||0),pitch:(v.pitch||0)+(v.kickPitch||0),heave:v.heave||0,
    condition:Object.freeze({
      strikes:c.strikes,missing:c.missing|bits,hood:c.hood,lid:c.lid,trunk:c.trunk,
      frontHang:c.frontHang,backHang:c.backHang,lamps:c.lamps,
      corners:Object.freeze(c.corners.map(w=>Object.freeze({...w})))
    })
  }):null
  const snapshot=Object.freeze({...k,bits,pose,rate:v.rate||0,
    deposits:v.film?.deposits?.snapshot(),
    field:v.field?{...v.field}:null,
    excursion:f?{location:f.location.clone(),rotation:f.rotation.clone(),centre:f.centre.clone()}:null})
  c.missing=(c.missing||0)|bits
  // A road-frame-only simulation has no world in which to place debris.
  const p=v.track?.sample?.(k.s)
  if(p&&Number.isFinite(p.x+p.y+p.z+p.heading+p.slope+p.bank)){
    shedPanels(v,snapshot,bits&panelMask)
    for(let i=0;i<4;i++)if(bits&parts.wheels[i])shedWheel(v,snapshot,i)
  }
  // At most eleven releases, retained independently of the twelve-event
  // impact buffer. A later impact must never reattach a discarded panel.
  c.releases=Object.freeze([...(c.releases||[]),snapshot])
  if(bits&panelMask)refreshMass(v)
}

export function shear(v,k,speed){
  const c=v.condition,d=v.spec
  if(speed<1.38||k.breakaway&&k.material!=='steel')return
  const {x,y,z,nx,ny,along}=k
  const side=x<0?parts.left:parts.right,front=z<0
  const face=zone(d,x,z,nx)
  const competition=!!d.battle
  // The wing of the Vârf stands on the bed, not on a lid.
  const onBed=!!d.pickup
  const structure=competition?.87+.13*(d.armour??1):1
  const hit=speed*(k.carContact?1.12:1)/structure
  // Accumulate work at the brackets, not a global hit-point counter.
  // Glancing along the flank loads the rear welds on a side bar.
  const wear={...c.mountWork}
  let bits=0
  function stress(part,velocity,limit){
    if(c.missing&part||velocity<=1.38)return
    const load=((velocity-1.38)/(limit-1.38))**1.65
    wear[part]=Math.min(1,(wear[part]||0)+load)
    if(wear[part]>=1)bits|=part
  }
  if(Math.abs(ny)<.69&&y>.115&&y<1.15){
    const swipe=Math.min(1.09,Math.abs(along)*.082)
    if(competition&&(face===side||Math.abs(nx)>.42&&Math.abs(x)>.52)){
      stress(side,(hit+swipe)*(face===side?1:.74),3.12)
    }
    if(face!==side){
      // The road cars have bolted bumpers and factory hinges. The
      // competition cars use sacrificial tubes and quick-release pins.
      stress(face,hit*(y>.87?.49:1),competition?3.94:5.86)
      if(competition&&!front)stress(parts.wing,hit,5.41)
      else if(d.downforce&&!front&&!onBed)stress(parts.wing,hit,7.1)
      const threshold=competition?(front?7.46:7.01):(front?10.26:9.78)
      stress(front?parts.bonnet:parts.boot,hit*(y<.31?.72:1),threshold)
    }
  }else if((competition||d.downforce)&&!front&&z>.89&&y>1)stress(parts.wing,hit,competition?3.98:5.6)
  // Only release a wheel when its upright has actually collapsed. An
  // eliminated car can coast to rest, not continue racing on three wheels.
  for(let i=0;i<4;i++)if(c.corners[i].arm>=1)bits|=parts.wheels[i]
  c.mountWork=Object.freeze(wear)
  // A bumper can hang on one bolt before it leaves the car. Drive the
  // original sprung bracket with whichever side was struck.
  if(face!==side&&wear[face]){
    const corner=c.corners[(x>0?2:0)+(front?0:1)]
    corner.mount=Math.max(corner.mount,.71*wear[face])
  }
  if((competition||d.downforce&&!onBed)&&bits&parts.boot)bits|=parts.wing
  release(v,k,bits)
}

import {clamp,mix,noise,smooth} from '../core.js'
import {riverBeds} from './water.js'
import {bore,crown} from '../../tunnelBore.js'
import {bareRock,clearings,crestOver,levelled,underSteps} from './sites.js'

// The ground around the DN7C. The survey gives the hills. The road is cut
// into the slope above it and stands on the slope below it, so near the road
// the ground is held between a cut bank and an embankment. Over a tunnel two
// heights exist at one spot: the floor for the car, and the hill on top.
const verge=1.72,berm=2.46
export const cover=6.25
// The floor of a tunnel ends inside the lining.
const floor=bore.half+bore.wall
export const trench=floor+1.7

export function damGround({track,survey,samples,stride,margin,nearby,approach,pad}){
  const {dam,tunnels,spans}=track,water=dam.water
  const raise=bareRock(water+crestOver),level=levelled(water+crestOver)
  const n=samples.length
  const X=Float64Array.from(samples,p=>p.x),Z=Float64Array.from(samples,p=>p.z),Y=Float64Array.from(samples,p=>p.y)
  const bank=Float64Array.from(samples,p=>p.bank||0),at=k=>k*stride-margin
  // 0 on the ground, 1 on a deck, 2 underground.
  const kind=samples.map((_,k)=>{
    const s=at(k)
    return tunnels.some(t=>s>=t.from&&s<=t.to)?2:spans.some(b=>s>=b.from&&s<=b.to)?1:0
  })
  // Steepest cut and fill beside the road. Rock stands steeper than earth,
  // and the walls of the gorge next to the dam are all rock.
  const rock=s=>smooth(2380,2560,s)*(1-smooth(3000,3060,s))
  const cuts=Float64Array.from(samples,(_,k)=>1.25+1.5*smooth(.34,.72,noise(at(k)*.017,31.7))+.7*rock(at(k)))
  const fills=Float64Array.from(samples,(_,k)=>1.02+.5*noise(at(k)*.021,8.3)+1.5*rock(at(k)))
  // The reservoir reaches behind the east bank. The gorge never does.
  const lakeSide=(x,z)=>(z<dam.z||x>dam.x+dam.radius+110&&z<dam.z+210)&&Math.hypot(x-dam.x,z-dam.z)>dam.radius
  const beds=riverBeds(survey.water)
  // Squares of 64 m that hold a piece of the shore, and their neighbours.
  const shoreline=new Set(),shore=survey.water.shore
  for(let i=0;i<shore.length;i++){
    const [x,z]=shore[i],[u,v]=shore[(i+1)%shore.length],steps=Math.hypot(u-x,v-z)<400?Math.ceil(Math.hypot(u-x,v-z)/40)||1:1
    for(let k=0;k<steps;k++){
      const a=Math.floor((x+(u-x)*k/steps)/64),b=Math.floor((z+(v-z)*k/steps)/64)
      for(let p=-1;p<=1;p++)for(let q=-1;q<=1;q++)shoreline.add((a+p)*65536+b+q)
    }
  }
  const byShore=(x,z)=>shoreline.has(Math.floor(x/64)*65536+Math.floor(z/64))
  // The survey saw the dam as a ridge of ground. Take it out again: the
  // gorge runs on up to the concrete, and the water stands against it.
  const bearing=s=>{const k=clamp((s+margin)/stride,0,n-1)|0;return Math.atan2(X[k]-dam.x,dam.z-Z[k])}
  const a0=bearing(dam.from),a1=bearing(dam.to),lowEnd=Math.min(a0,a1),highEnd=Math.max(a0,a1)
  function withoutDam(x,z,h){
    const u=x-dam.x,v=dam.z-z,r=Math.hypot(u,v)
    if(r<dam.radius-46||r>dam.radius+150)return h
    const a=Math.atan2(u,v),inside=dam.radius*Math.min(a-lowEnd,highEnd-a)
    if(inside<=0)return h
    if(r>=dam.radius){
      const deep=water-7-.12*(r-dam.radius)
      return mix(h,Math.min(h,deep),smooth(1,15,inside)*(1-smooth(60,150,r-dam.radius)))
    }
    const back=dam.radius-r,k=(dam.radius-46)/r
    const open=survey(dam.x+u*k,dam.z-v*k)+.5*(46-back)
    return mix(h,Math.min(h,open),smooth(4,30,inside))
  }

  const natural=(x,z)=>raise(x,z,land(x,z))
  function land(x,z){
    const h=withoutDam(x,z,survey(x,z))
    const fold=noise(x*.016+.46*z*.01,z*.012)-.5,knoll=noise(x*.044,z*.053)-.5
    const dx=survey(x+9,z)-survey(x-9,z),dz=survey(x,z+9)-survey(x,z-9)
    const steep=smooth(.78,1.35,Math.hypot(dx,dz)/18)
    let relief=3.2*fold+1.7*knoll
    if(steep>0){
      // Ribs and gullies in the bare rock of the gorge.
      const rib=1-Math.abs(2*noise(x*.034+.8*knoll,z*.031+fold)-1)
      relief+=steep*(6.5*(rib-.55)+2.4*(noise(x*.115,z*.121)-.5))
    }
    // Keep the shore where the map has it.
    const lake=lakeSide(x,z)
    if(lake)return h+relief*(.12+.88*smooth(.3,8,Math.abs(h-water)))
    const river=beds.nearest(x,z)
    if(!river)return h+relief
    const {d,radius,y}=river
    const bed=d<radius?y-.75*(1-(d/radius)**2):y+.32*(d-radius)
    return mix(bed,h+relief,smooth(radius+1,radius+8,d))
  }
  const near={}
  // Nearest road, and the limits that every length of road nearby sets.
  function limits(x,z){
    const list=nearby(Math.floor(x/16),Math.floor(z/16))
    let best=Infinity,low=-Infinity,high=Infinity
    near.low=-Infinity;near.high=Infinity
    for(let i=0;i<list.length;i++){
      const k=list[i],dx=X[k+1]-X[k],dz=Z[k+1]-Z[k]
      const t=clamp(((x-X[k])*dx+(z-Z[k])*dz)/(dx*dx+dz*dz||1))
      const u=x-X[k]-t*dx,v=z-Z[k]-t*dz,d=Math.hypot(u,v)
      const side=clamp(u*-dz+v*dx<0?-d:d,-pad-2.4,pad+2.4)
      const y=mix(Y[k],Y[k+1],t)+mix(bank[k],bank[k+1],t)*side
      const type=Math.max(kind[k],kind[k+1]),out=Math.max(0,d-pad-verge)
      let a=-Infinity,b=Infinity
      if(type===0){a=y-.095-fills[k]*out;b=y-.095+cuts[k]*Math.max(0,d-pad-berm)}
      else if(type===1){
        // Nothing may reach the deck from below.
        const s=at(k)+t*stride,in_=spans.reduce((m,p)=>Math.max(m,Math.min(s-p.from,p.to-s)),-9)
        b=y-.4-5*smooth(-1,7,in_)+1.4*Math.max(0,d-pad-2.4)
      }
      low=Math.max(low,a);high=Math.min(high,b)
      if(d<best){best=d;near.d=d;near.y=y;near.s=at(k)+t*stride;near.type=type;near.low=a;near.high=b;near.side=u*-dz+v*dx<0?-1:1}
    }
    near.all=low;near.top=high
    return near
  }
  // The land as seen from above, with an unbroken hill over the tunnels.
  function shape(x,z,q){
    let h=natural(x,z)
    h=Math.max(q.all,Math.min(q.top,h))
    h=Math.max(q.low,Math.min(q.high,h))
    for(const t of tunnels){
      const depth=Math.min(q.s-t.from,t.to-q.s)
      if(q.type===2&&depth>1.4)h=Math.max(h,q.y+cover-1.9*Math.max(0,q.d-trench)+.8*smooth(3,20,depth)*(noise(x*.21,z*.21)))
    }
    // Loose stones and ledges on the banks, none on the verge.
    const out=q.d-pad-verge
    if(out>0){
      const wild=smooth(.2,3.5,out)*(1-smooth(24,44,out))
      if(wild>0){
        const ledge=noise(h*.42+x*.05,x*.031-z*.027),chip=noise(x*.61,z*.57)
        h+=wild*(.95*(noise(x*.23,z*.21)-.5)+.6*(ledge-.5)+.34*(chip-.5))
      }
    }
    if(q.side>0)h=Math.min(h,q.y+underSteps(q.s,q.d))
    return level(x,z,h)
  }
  function hill(x,z){
    if(approach(x,z)>=104)return level(x,z,natural(x,z))
    return shape(x,z,limits(x,z))
  }
  function elevation(x,z){
    if(approach(x,z)>=104)return level(x,z,natural(x,z))
    const q=limits(x,z),h=shape(x,z,q)
    if(q.type!==2||q.d>=trench)return h
    return mix(q.y-.095,h,smooth(floor,trench,q.d))
  }
  // Height of the hill where it hides a tunnel, nothing anywhere else. With
  // a height, only for something that is higher than the crown of the bore.
  function above(x,z,y=Infinity){
    if(approach(x,z)>=104)return
    const q=limits(x,z)
    if(q.type!==2||q.d>=8.4||y<q.y+crown||!tunnels.some(t=>q.s>t.from+2&&q.s<t.to-2))return
    return shape(x,z,q)
  }
  const cleaned=(x,z)=>withoutDam(x,z,survey(x,z))
  return {elevation,hill,above,natural,cleaned,lakeSide,byShore,beds,trench,kept:clearings(water+crestOver)}
}

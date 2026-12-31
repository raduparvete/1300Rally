import {Euler,Quaternion,Vector3} from 'three'

// The latch and both hinge leaves share the door's load. Door numbers use
// the same ordering as the windows and wheels: LF, LR, RF, RR. Stations
// are body metres measured from the wheelbase midpoint, nose at -Z.
const doors={
  saloon:[[-.779,.211],[.216,1.083]],
  eleven:[[-.745,.127],[.14,.819]],
  m461:[[-.497,.215]],
  sport:[[-.706,.391]],
  logan:[[-.834,.15],[.165,1.1]],
  pickup:[[-.905,.126]]
}
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
function ramp(x){
  const t=clamp(x,0,1)
  return t*t*(3-2*t)
}

export function doorStations(spec){
  const key=spec?.loads?.key??spec?.family
  return doors[key]||(spec?.pickup?doors.pickup:spec?.rearEngine?doors.eleven:doors.saloon)
}

export function loadDoors(v,k,speed){
  if(speed<2||k.breakaway&&k.material!=='steel')return
  const {x,y=.53,z,nx=0,ny=0,nz=0,along=0}=k
  const side=x<0?-1:1,normal=Math.abs(nx)
  if(normal<.23||Math.abs(x)<.41||y<.24||y>1.31||Math.abs(ny)>.66)return
  const c=v.condition,stations=doorStations(v.spec)
  const height=ramp((y-.24)/.28)*(1-.69*ramp((y-.87)/.44))
  const force=speed*height*ramp((Math.abs(x)-.41)/.28)*(.24+.76*normal)
  for(let n=0;n<stations.length;n++){
    const [pin,catchZ]=stations[n],u=(z-pin)/(catchZ-pin)
    if(u<-.26||u>1.27)continue
    const i=(side<0?0:2)+n
    const load=force*ramp((u+.26)/.37)*ramp((1.27-u)/.36)
    if(load<1.78)continue
    c.doors??=[null,null,null,null]
    const d=c.doors[i]??={latch:0,hinge:0,loose:false,angle:0,rate:0,drop:0,dropRate:0}
    // Work accumulates most strongly at the striker. A glancing scrape can
    // loosen a hinge without opening a fresh lock on the opposite edge.
    const arm=clamp(u,0,1)
    const work=((load-1.78)/(v.spec.battle?4.8:5.25))**1.65
    d.hinge=Math.min(1,d.hinge+work*(.16+.38*(1-arm)))
    d.latch=Math.min(1,d.latch+work*(.63+.59*arm))
    if(d.latch<1)continue
    const open=d.loose
    d.loose=true
    d.dropRate=Math.min(2,d.dropRate+.036*load)
    // With contact still against the outer skin, the unobstructed door
    // cannot spring through the striking object. Release it on rebound.
    if(!open||d.angle<.12){
      d.kick=clamp(.47*load+.21*Math.abs(nz*along),2.7,6.6)
      d.delay=.052
    }else{
      d.rate=Math.min(d.rate,-clamp(load*arm,.9,6.5))
      d.kick=0
    }
  }
}

// A loose door can bear on a wall or the ground without moving the whole
// car. Resolve just the door's available arc. The course grid already has
// clearance for a car's corner, so one query covers all four doors.
const orientation=new Quaternion(),rotation=new Euler(),body=new Quaternion()
const origin=new Vector3(),tip=new Vector3()
function obstacles(v){
  if(!v.course)return
  const f=v.excursion
  if(f?.location){
    orientation.copy(f.rotation)
    origin.copy(f.centre).negate().applyQuaternion(orientation).add(f.location)
  }else if(v.track?.sample){
    const p=v.track.sample(v.s),off=v.field
    const co=Math.cos(v.yaw),si=Math.sin(v.yaw),heading=off?.heading??p.heading+v.yaw
    const slope=off?.grade??p.slope*co+p.bank*si
    const bank=off?.cross??p.bank*co-p.slope*si
    orientation.setFromEuler(rotation.set(Math.atan(slope),-heading,Math.atan(bank),'YXZ'))
    origin.set(off?.x??p.x+v.offset*Math.cos(p.heading),
      (off?.y??p.y+v.offset*p.bank)+v.heave+.012,off?.z??p.z+v.offset*Math.sin(p.heading))
    orientation.multiply(body.setFromEuler(rotation.set(v.pitch,0,-v.roll,'XYZ')))
  }else return
  const nearby=v.course.near?.(origin.x,origin.z)
  return nearby?.length||((f||v.field)&&v.course.ground)?nearby||[]:null
}

function blocked(v,nearby,s,pin,span,d,angle){
  const sin=Math.sin(angle),cos=Math.cos(angle)
  const side=(v.spec.halfWidth||.814)-.035
  const lower=(v.spec.pickup?.428:.383)-d.drop
  const upper=(v.spec.pickup?1.39:1.291)-d.drop
  // Follow the lower outer corner, waist and window frame. A fallen or
  // already dislodged post immediately stops restraining the panel.
  for(let i=0;i<4;i++){
    const arm=span*(i===3?.56:.947)
    const y=i===0?lower:i===2?upper:.727-d.drop
    tip.set(s*(side+arm*sin),y,pin+arm*cos).applyQuaternion(orientation).add(origin)
    if((i===0||i===2)&&(v.excursion||v.field)&&v.course.ground&&tip.y<v.course.ground(tip.x,tip.z)+.046)return true
    for(const o of nearby){
      if(o.deckSlope!=null||tip.y<o.y-.062||tip.y>o.y+o.h+.062||v.cleared?.has(o.id))continue
      const x=tip.x-o.x,z=tip.z-o.z
      if(Math.abs(x*o.co+z*o.si)<o.a+.062&&Math.abs(z*o.co-x*o.si)<o.b+.062)return true
    }
  }
  return false
}

// In-plane motion is about a nearly vertical pin. Gravity at the hinge,
// brake/turn inertia, relative air speed and the check strap all contribute
// torque. A torn lower leaf adds a second, damped degree of freedom.
export function swingDoors(v,dt){
  const panels=v.condition?.doors
  if(!panels||!(dt>0))return
  const stations=doorStations(v.spec)
  const q=v.excursion?.rotation
  const lateral=q?-19.62*(q.x*q.y+q.w*q.z):9.81*Math.sin(v.roll||0)
  const vertical=q?1-2*(q.x*q.x+q.z*q.z):1
  const speed=v.u||0
  let nearby
  for(let i=0;i<4;i++){
    const d=panels[i]
    if(!d?.loose)continue
    const s=i<2?-1:1
    const [pin,end]=stations[i%2],span=end-pin
    const close=.038+.051*d.hinge,stop=(i%2?.91:1.04)+.193*d.hinge
    const side=s*(lateral-(v.ay||0))
    const heave=clamp((v.shake||0)+.46*(v.bump||0),-.9,.9)
    // Keep replay and the slower retired-car ticks within solver stability.
    for(let time=dt;time>1e-8;time-=1/120){
      const step=Math.min(time,1/120)
      if(d.delay>0){
        d.delay-=step
        if(d.delay<=0)d.rate+=d.kick
        else continue
        d.kick=0
      }
      const sin=Math.sin(d.angle),cos=Math.cos(d.angle)
      const slip=s*((v.v||0)-(v.rate||0)*pin)
      const air=speed*sin+slip*cos
      const accel=(side*cos-(v.ax||0)*sin)*1.45/span
      const aero=-.044*air*Math.abs(air)/span
      const bind=.14+.46*d.hinge+.092*heave
      const spring=(bind-d.angle)*(4.7-1.24*d.hinge)
      d.rate+=step*(accel+aero+spring-2.95*d.rate)
      d.angle+=step*d.rate
      if(d.angle>stop){
        d.angle=stop
        d.rate*=-.19
      }else if(d.angle<close){
        d.angle=close
        d.rate=d.rate<-.51?-d.rate*.21:Math.max(0,d.rate)
      }
      const sag=(.018+.13*d.hinge)*(.23+.77*vertical)+.031*sin*vertical+.052*heave
      d.dropRate+=step*(182*(sag-d.drop)-7.2*d.dropRate)
      d.drop=clamp(d.drop+step*d.dropRate,-.108,i%2?.18:.207)
    }
    if(d.angle<=.002)continue
    if(nearby===undefined)nearby=obstacles(v)
    if(nearby&&blocked(v,nearby,s,pin,span,d,d.angle)){
      let a=0,b=d.angle
      for(let j=0;j<6;j++){
        const mid=(a+b)*.5
        if(blocked(v,nearby,s,pin,span,d,mid))b=mid
        else a=mid
      }
      d.angle=a
      d.rate=Math.min(d.rate,-.17*d.rate)
    }
  }
}

import {refreshMass} from './mass.js'
import {settleRide} from './runningGear.js'
import {newSystems,checkFrame,loadUpright,loadBody,loosePanels,runSystems,failureWarning,wheelPositions} from './failures.js'
import {clamp} from './stages.js'
import {smooth} from './surface.js'
import {transmission,shear} from './battle/breakage.js'
import {loadDoors,swingDoors} from './doorDamage.js'
import {inset,locateHub} from './hubs.js'
import {freshExhaust,hitExhaust,exhaustReach} from './exhaustDamage.js'
import {groundContact} from './metalContact.js'
import {copyWheel} from './wheelDebris.js'
import {copyBox} from './debris.js'

// Local impact coordinates are body metres (+X right, -Z forward). The
// inward normal is the direction the obstacle pushes the body. All contact
// sources supply normal approach and actual change in speed in m/s.
const sat=x=>clamp(x,0,1)
const freshCorner=()=>({toe:0,bend:0,damper:0,puncture:0,air:1,flat:0,arm:0,joint:0,hose:0,rim:0,setback:0,mount:0,pane:0,mirror:0})
const empty=Object.freeze([])
export function freshCondition(){
  return {
    ...newSystems(),strikes:empty,events:empty,serial:0,lamps:0,screen:0,crackSide:0,hood:0,
    radiator:0,rupture:null,coolant:1,linePressure:1,temperature:83,motor:0,exhaust:0,power:1,
    corners:Array.from({length:4},freshCorner),doors:null,tail:freshExhaust(),
    releases:empty,missing:0,scuffs:empty,grinding:0,shed:null,panels:null
  }
}
// Strike and debris lists are bounded and immutable. Wheel pressures and
// cooling evolve between contacts and must be copied at every replay key.
export function copyCondition(c){
  return {...c,corners:c.corners.map(w=>({...w})),tail:{...c.tail},
    doors:c.doors?.map(d=>d&&{...d})??null,shed:c.shed?.map(copyWheel)??null,
    panels:c.panels?.map(copyBox)??null}
}
function compress(w,strength,direction,side){
  const force=smooth(.14,.92,strength)
  w.toe=clamp(w.toe+direction*force*.047,-.076,.076)
  w.bend=clamp(w.bend+side*force*.098,-.152,.152)
  w.damper=sat(w.damper+smooth(.26,1,strength)*.81)
  w.puncture=Math.max(w.puncture,smooth(.46,.79,strength))
}
function crease(c,contact){
  const shapes=c.strikes.slice()
  // Keep the strongest hit at a location. Repeated scrapes polish the
  // same strip rather than allocating another dent every solver tick.
  const index=shapes.findIndex(k=>Math.hypot(contact.x-k.x,contact.z-k.z)<.32&&
    Math.abs(contact.y-k.y)<.22&&k.nx*contact.nx+k.nz*contact.nz+k.ny*contact.ny>.73)
  if(index!==-1){
    const old=shapes[index]
    const main=old.depth>contact.depth?old:contact
    shapes[index]=Object.freeze({...main,depth:Math.min(.405,main.depth+.35*Math.min(old.depth,contact.depth)),
      width:Math.max(contact.width,old.width),scar:Math.max(contact.scar,old.scar)})
  }else if(shapes.length<26)shapes.push(contact)
  else{
    const weakest=shapes.reduce((a,t,i)=>t.depth<shapes[a].depth?i:a,0)
    if(contact.depth>shapes[weakest].depth)shapes[weakest]=contact
  }
  c.strikes=Object.freeze(shapes)
}

const softness={earth:.62,rock:1,steel:.89,tree:1.04,concrete:1,timber:.86,wood:.49,
  bale:.18,sign:.29,post:.21,wire:.11,terrain:.78,stone:1}
export function strike(v,{x,y=.53,z,nx=0,ny=0,nz=0,closing,delta,along=0,material='steel',
  breakaway=false,point=null,carContact=false}){
  if(!(closing>1.16)||!(delta>(breakaway?.018:.35)))return null
  const c=v.condition
  const last=c.events.at(-1),now=v.elapsed
  if(last&&!breakaway&&!last.breakaway&&last.material===material&&now-last.at<.15&&
    Math.hypot(last.x-x,last.z-z)<.76&&last.closing*1.3>closing&&last.delta*1.3>delta)return null
  const a=softness[material]??1
  const speed=a*(.44*Math.min(closing,delta*3.1)+.56*delta)
  const stress=sat((speed-1.6)/13.6)
  const high=Math.max(0,y-.82),top=smooth(.9,1.31,y)
  const depth=clamp(.004+.0038*speed+.0011*speed*speed,.004,.364)*(1-top*.36)
  const width=clamp(.26+.032*speed+(material==='steel'?.15:0)+.07*Math.abs(ny),.28,1.06)
  const scar=sat((Math.abs(along)*.027+.2)*smooth(.67,3.8,speed))
  const id=++c.serial
  const size=Math.hypot(nx,ny,nz)||1
  nx/=size;ny/=size;nz/=size
  const transfer=v.spec.battle?transmission(v,x,y,z,nx,ny,carContact):1
  const load=speed*transfer
  const front=smooth(.94,1.95,-z),rear=smooth(.96,2.03,z)
  const middle=v.spec.engineAt==='middle',aft=v.spec.rearEngine||middle
  const reach=aft=>(aft?smooth(1.18,1.835,z):smooth(1.34,1.96,-z))*(.34+.66*sat(aft?-nz:nz))*
    (1-.37*smooth(.28,.808,Math.abs(x)))
  // With the engine behind the seats, the radiator stays in the nose.
  // That of the Vârf stands far inside its bed, out of reach of most blows.
  const block=reach(aft),bay=v.spec.radiatorAt==='bed'?.4*reach(true):middle||v.spec.radiatorAt==='nose'?reach(false):block
  const bottom=1-smooth(.4,.96,y)
  const was=c.lamps
  // Low left/right bits are driving lights, high bits rear clusters.
  if(speed>3.64&&y>.25&&y<1.047){
    for(let i=0;i<2;i++){
      const side=i*2-1
      const range=.213+Math.min(.458,depth*2.52)
      if(front>.548&&Math.abs(x-side*.551)<range)c.lamps|=1<<i
      if(rear>.601&&Math.abs(x-side*.608)<range)c.lamps|=4<<i
    }
  }
  c.screen=sat(c.screen+smooth(7.7,16.3,speed)*(.84*front+.29*rear+.51*top)+
    smooth(3.1,10.6,speed)*smooth(.08,.38,high)*smooth(.2,-.63,z))
  if(c.screen>.04&&!c.crackSide)c.crackSide=x<0?-1:1
  c.hood=sat(c.hood+(front*stress*.71+smooth(-.84,-1.47,z)*.44*sat(-ny))*smooth(.32,.68,y))
  // In Arcade a blow marks the body, glass and lamps. What makes the car go,
  // steer and stop is spared, however often it is hit.
  const spared=!!v.spec.arcade
  if(!spared){
    const split=Math.min(1-c.radiator,smooth(4.5,13,load)*bay*(1-top))
    if(split>0){
      // Keep the dominant split separately from the visible dents. A repair
      // seals the core but leaves the old panel creases on the car.
      if(!c.rupture||split>c.rupture.size)c.rupture=Object.freeze({
        at:now,x,size:split,pressure:c.linePressure
      })
      c.radiator+=split
    }
    c.motor=sat(c.motor+smooth(10,20,load)*block*.57+smooth(6,16,load)*(aft?rear:front)*sat(ny)*bottom*.4)
    if(!v.spec.electric){
      c.exhaust=sat(c.exhaust+smooth(4,12,load)*bottom*exhaustReach(v.spec,x,z,rear))
      hitExhaust(v,{x,y,z,load,delta,closing,bottom})
    }
  }
  loadBody(v,x,y,z,ny,nz,load,closing*transfer,delta*transfer,breakaway)
  if(y<.94&&!spared){
    for(let i=0;i<4;i++){
      const w=c.corners[i],s=i<2?-1:1
      if(w.arm>=1)continue
      const axle=(i%2===0?-.5:.5)*v.spec.wheelbase+w.setback
      const longitudinal=Math.abs(z-axle),lateral=Math.abs(x-s*(v.spec.track*.5-inset(w)))
      const reach=(1-smooth(.77,1.27,longitudinal))*(1-smooth(.24,.91,lateral))
      if(!reach)continue
      const wheelSpeed=load*reach*(.62+.38*bottom)*(1-.18*smooth(.24,.78,longitudinal))
      const sign=(z>axle?-s:s)*(i%2?-.88:1)
      // A landing concentrates the impulse on one small unsprung mass.
      const landing=point?.outside&&!breakaway?Math.min(closing,delta*4.52)*reach*bottom:0
      loadUpright(v,i,Math.max(wheelSpeed,landing),z,nx,nz)
      compress(c.corners[i],sat((wheelSpeed-2.6)/10),sign,s)
    }
  }
  checkFrame(v)
  const impact=Object.freeze({x,y,z,nx,ny,nz,material,breakaway,depth,width,scar,id,stress,
    closing,delta,along,at:now,glass:was^c.lamps,point,s:v.s,offset:v.offset,yaw:v.yaw,u:v.u,v:v.v,carContact})
  loadDoors(v,impact,speed)
  if(speed>1.38)crease(c,impact)
  shear(v,impact,speed)
  if(v.tyres)for(let i=0;i<4;i++)locateHub(v,i)
  c.events=Object.freeze([...c.events.slice(-11),impact])
  // Sound and damage use a short event window. Keep a separate immutable
  // log for pieces that can still be passed on a later lap.
  if(impact.glass||breakaway||stress*30+delta>=1)v.shards=Object.freeze([...(v.shards??[]),impact])
  return impact
}

export function hardLanding(v,t,index){
  if(v.spec.arcade||t.bare||!t.contact||v.speed<85||t.peakLoad<t.restLoad*4.85||t.compression<.064||t.lastRim===t.contact)return
  t.lastRim=t.contact
  const corner=v.condition.corners[index]
  const blow=smooth(4.85,8.5,t.peakLoad/t.restLoad)*smooth(85,145,v.speed)
  corner.damper=sat(corner.damper+.16*blow)
  corner.puncture=sat(corner.puncture+.24*blow)
}

// Release from a fresh split is brief. Only hot, pressurised coolant
// keeps blowing off under the bonnet. A submerged core vents into water.
export function radiatorPlume(v,shutter=0){
  const c=v.condition
  if(!c?.radiator)return 0
  const air=1-smooth(0,.15,v.excursion?.radiatorDepth||0)
  const heat=smooth(88,115,c.temperature)
  const burst=c.rupture
  const age=burst?v.elapsed+shutter-burst.at:0
  if(age<0)return 0
  const spray=burst?burst.pressure*Math.exp(-age*1.16):0
  return air*Math.sqrt(c.radiator)*Math.min(1,c.coolant*4)*
    Math.min(1,.044+.29*c.linePressure+.64*heat+.49*spray)
}

export function conditionStep(v,dt){
  const c=v.condition
  if(c.radiator>0){
    const pump=c.failure?0:sat(v.rpm/4300)
    const pressure=(.14+.86*pump)*sat(c.coolant*3)/(1+7*c.radiator)
    c.linePressure+=(pressure-c.linePressure)*(1-Math.exp(-dt*(.6+3.1*c.radiator)))
  }
  // Allow a leaking radiator to lose water before it starts to boil.
  // Air speed helps only while there is coolant circulating through it.
  if(c.failure)c.temperature=Math.max(65,c.temperature-dt*.24)
  else if(c.radiator>0||c.motor>0||c.temperature!==83){
    const load=v.gas*clamp(v.rpm/v.spec.redline,.18,1.14)
    c.coolant=sat(c.coolant-dt*c.radiator*(.013+.049*c.radiator+.037*load))
    const heat=.38+2.76*load+.28*c.motor
    const capacity=(1-.77*c.radiator)*smooth(.02,.58,c.coolant)*(.9+.072*Math.abs(v.u))
    const rejection=capacity*smooth(78,104,c.temperature)+Math.max(0,c.temperature-83)*.011
    c.temperature=clamp(c.temperature+dt*(heat-rejection),78,139)
    if(c.temperature>118)c.motor=sat(c.motor+dt*.007*load)
  }
  loosePanels(v,dt)
  swingDoors(v,dt)
  c.power=runSystems(v,dt)*clamp((1-.49*c.motor)*(1-.52*smooth(106,131,c.temperature))*(1-.056*c.exhaust),.26,1)
  for(let i=0;i<4;i++){
    const t=v.tyres[i],w=c.corners[i]
    locateHub(v,i)
    if(w.puncture>0)w.air=Math.max(.046,w.air-dt*w.puncture*(.091+.0077*Math.abs(t.speed)+.35*w.puncture))
    w.flat=1-smooth(.09,.86,w.air)
    t.flat=w.flat
    t.air=w.air
    t.damperLoss=w.damper
    t.rim=w.rim
    t.armLoss=w.arm
    t.hose=w.hose
    t.bent=w.bend+t.side*.355*w.arm**4
    t.toe=w.toe*(1+w.arm*.64)+.014*w.rim*Math.sin(t.spin)
  }
}

// The liaison allows the brakes and engine to cool. A restart reloads
// this parcel, never a reference to the previous solver's working state.
export function legReport(v){
  const c=copyCondition(v.condition)
  c.events=empty
  // The damage travels with the car, the shed panels stay on this road.
  c.releases=empty
  c.shed=null
  c.panels=null
  groundContact({condition:c},0)
  if(c.rupture)c.rupture=Object.freeze({...c.rupture,at:c.rupture.at-v.elapsed-8})
  c.temperature=Math.min(c.temperature,87)
  return {condition:c,wear:v.tyres.map(t=>t.wear)}
}
export function enterLeg(v,report){
  if(!report)return
  v.condition=copyCondition(report.condition)
  refreshMass(v)
  for(const [i,t] of v.tyres.entries()){
    t.wear=report.wear[i]
    t.pressure=t.nominal*v.condition.corners[i].air
    t.pressureRatio=t.pressure/t.nominal
  }
  conditionStep(v,0)
  if(v.track.points)settleRide(v,v.track.sample(v.s))
}

export function estimate(c){
  // The compact best-line format stores charges in units of 5 seconds.
  const jobs=[]
  if(c.failure)return jobs
  const flats=c.corners.filter(w=>w.puncture>0).length
  const hubs=c.corners.filter(w=>Math.abs(w.toe)>.001||w.damper>.045||Math.abs(w.bend)>.003).length
  if(flats)jobs.push([flats>1?'Replace {n} tyres':'Replace tyre',20*flats,{n:flats}])
  if(hubs)jobs.push(['Align & repair suspension',5+5*hubs])
  if(c.corners.some(w=>w.hose>.02))jobs.push(['Repair brakes',10])
  if(c.gearbox>.02||c.corners.some(w=>w.joint>.02))jobs.push(['Driveline',15])
  if(c.sump>.01||c.bearings>.01||c.oil<.9)jobs.push(['Sump & lubrication',15])
  if(c.lamps)jobs.push(['Replace lamps',5])
  if(c.radiator>.01||c.motor>.01||c.temperature>101||c.coolant<.89)jobs.push(['Engine & cooling',15])
  if(c.tail?.broken)jobs.push(['Refit exhaust',10])
  else if(c.exhaust>.02)jobs.push(['Seal exhaust',5])
  if(c.screen>.04)jobs.push(['Windscreen',10])
  if(c.rearScreen>.15||c.leftPane>.24||c.rightPane>.24)jobs.push(['Other glass',10])
  else if(c.corners.some(w=>Math.abs(w.mirror)>.12))jobs.push(['Door mirror',5])
  if(c.missing||c.latch>.15||c.boot>.41||c.corners.some(w=>w.mount>.23)||c.doors?.some(d=>d?.loose))
    jobs.push(['Secure panels',c.missing?10:5])
  return jobs
}
export function serviceTime(c){
  return estimate(c).reduce((sum,job)=>sum+job[1],0)
}

export function service(v){
  const c=v.condition,seconds=serviceTime(c)
  if(!seconds)return 0
  const body=c.strikes
  // A roadside service costs time and leaves sheet-metal damage visible.
  // Keep the odometer, tyres' wear, fuel, splits and broken barriers.
  for(let i=0;i<4;i++){
    const t=v.tyres[i]
    if(c.corners[i].puncture){
      t.pressure=t.nominal
      t.pressureRatio=1
      t.wear=0
      t.skin=t.ambient+7
      t.core=t.ambient+4
    }
  }
  v.condition={...freshCondition(),strikes:body,serial:c.serial,hood:c.hood,
    shellWork:c.shellWork,grille:c.grille,roof:c.roof,aperture:c.aperture,boot:c.boot*.36}
  refreshMass(v)
  v.penalty+=seconds
  v.recover(Math.max(0,v.s))
  return seconds
}

export function warning(c){
  const severe=failureWarning(c)
  if(severe)return severe
  const flat=c.corners.findIndex(k=>k.air<.49)
  if(flat!==-1)return 'Flat '+wheelPositions[flat]
  if(c.corners.some(w=>w.puncture>.008))return 'Pressure loss'
  if(c.radiator>.115)return 'Coolant leak'
  if(c.corners.some(w=>Math.abs(w.toe)>.013))return 'Bent suspension'
  if(c.tail?.broken)return 'Loose exhaust'
  if(c.doors?.some(d=>d?.loose))return 'Door unlatched'
  if(c.lamps&3)return (c.lamps&3)===3?'Headlights out':'Headlight out'
  return ''
}

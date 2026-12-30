import {isGravel} from './surfaces.js'
import {hardLanding} from './damage.js'
import {coldWheel} from './rubber.js'
import {solveRide} from './runningGear.js'
import {clamp,mix} from './stages.js'
import {bedSample,hollowDepth,jointHeight,smooth} from './surface.js'
import {sampleFilm,sampleWater} from './hydrology.js'
import {noise} from './noise.js'
import {wrapStation} from './offroad.js'
import {snowUnder} from './snowContact.js'

export function newTyres(spec,climate,previous){
  // Order follows the mesh and the four spray outlets. FL, RL, FR, RR.
  return Array.from({length:4},(_,i)=>({
    ...coldWheel(spec,climate,i,previous?.[i]),
    front:!(i%2),side:i<2?-1:1,arm:spec.track*(i<2?-.5:.5),setback:0,inset:0,bare:false,
    gritRun:0,gritGap:[3.8,14.7,9.3,25.2][i],scoop:0,wave:0,waveAt:0,
    bed:{},cut:{},contact:null,station:null,road:0,lastRoad:0,camber:0,stroke:0,flex:0,shear:0,trailLength:0,aligning:0,velocity:0,damper:0,spring:0,initialized:false,
    // Keep the wheel layout stable when the first car runs onto the verge.
    load:0,grip:0,normal:1,loose:0,shoulder:0,soil:0,soilHeight:0,water:0,wet:0,spin:0,speed:0,slip:0,angle:0,
    snow:null,dig:0,fall:.14,depth:0,freeDepth:0,lift:0,wash:0,waterDrag:0,trail:undefined,fx:0,fy:0,rolling:false,compression:0
  }))
}

function sample(v,t,s,x,plane,dt){
  const gravel=isGravel(v.track,s),realRoad=!!v.track.points
  const wet=sampleFilm(v.track,s,x,v.climate.wetness,v.climate)
  const half=v.track.width*.5
  const shoulder=smooth(-.15,.42,Math.abs(x)-half)
  t.shoulder=shoulder
  t.loose=gravel?1:shoulder
  t.tracked=v.history?.grit(s,x)??0
  if(!gravel)t.loose=Math.max(shoulder,.67*t.tracked)
  let height=0,base=0
  t.water=t.depth=0
  if(realRoad){
    const d=clamp(x,-half,half)
    const bed=bedSample(s,d,half,gravel,t.bed,v.track)
    const q=v.track.sample(s)
    if(gravel)t.loose=1-.135*bed.rut*(1-shoulder)
    base=q.y+q.bank*x+bed.height+jointHeight(v.track,s)
    const verge=Math.max(0,Math.abs(x)-half)
    // The car root sits 12 mm above the reference plane. Account for the camber
    // and the change in grade between the front and back tyre patches.
    height=base-plane-.012-verge*.028
    if(v.field&&(verge>.5||t.soil>.25)){
      height=t.soilHeight-plane-.012
    }
    const snow=v.track.winter?snowUnder(v,t,s,x,dt):null
    if(snow){
      // Slush, mud and broken gravel all come up off the tyre. Clean snow
      // is quieter and has its own spray.
      t.loose=clamp(snow.mud+(gravel?.8*snow.bare:0)+.3*(snow.loose+snow.packed)+.36*snow.slush,0,1)
      height+=snow.firm+.46*snow.bank+snow.stones*(noise(s*7.1,x*6.3)-.5)+1.5*snow.stones*(noise(s*1.37+40,x*1.1)-.5)
    }else if(wet>0&&verge<.64)sampleWater(v.track,s,d,wet,shoulder,t)
    const chatter=noise(s*4.8,x*2.7)-.5
    const gravelStones=noise(s*2.12,x*1.83)-.5
    height+=chatter*(.0017+.007*t.loose)+gravelStones*(.001+.012*t.loose)
    height+=shoulder*.029*(noise(s*1.18,d*2.1)-.5)
  }
  let hit=null
  for(const pit of v.damage){
    if(Math.abs(s-pit.s)>pit.b*1.52||Math.abs(x-pit.d)>pit.a*1.52)continue
    const cut=hollowDepth(pit,x,s,gravel,t.cut)
    if(!cut.bowl&&!cut.rim)continue
    if(cut.bowl>.055){
      const fill=pit.level-(base-cut.depth+cut.lip)
      const pool=smooth(-.002,.005,fill)*wet
      const interior=smooth(.08,.66,cut.bowl)
      t.water=mix(t.water,pool,interior)
      t.depth=mix(t.depth,clamp(fill*1000,0,35)*pool,interior)
      hit=pit
    }
    // Roll a circle over the rim. A narrow hole may be bridged entirely.
    // Probe along travel, even when sliding across the road at an angle.
    let support=cut.lip-cut.depth
    if(support<-.001){
      const radius=v.spec.wheelRadius
      const heading=v.yaw+Math.atan2(v.v,Math.abs(v.u)+.01)*Math.sign(v.u)
      const sin=Math.sin(heading),cos=Math.cos(heading)
      for(let i=1;i<=5;i++){
        const d=.042*i,clearance=radius-Math.sqrt(radius*radius-d*d)
        if(.013-clearance<support)break
        const l=hollowDepth(pit,x-sin*d,s-cos*d,gravel,t.cut)
        support=Math.max(support,l.lip-l.depth-clearance)
        const r=hollowDepth(pit,x+sin*d,s+cos*d,gravel,t.cut)
        support=Math.max(support,r.lip-r.depth-clearance)
      }
    }
    height+=support
  }
  t.contact=hit
  t.wet=t.snow?t.snow.wet:wet*(1-.37*shoulder)
  t.road=height
}

export function followRoad(v,p,dt){
  const spec=v.spec,a=Math.abs(v.u)
  const sin=Math.sin(v.yaw),cos=Math.cos(v.yaw)
  const fade=Math.exp(-dt*13)
  v.bump=Math.max(0,v.bump-7*dt)
  let water=0,gravel=0,shoulder=0,rough=0
  const speedFactor=clamp(a/16,.1,1)
  for(let i=0;i<4;i++){
    const t=v.tyres[i],forward=(t.front?.5:-.5)*spec.wheelbase-t.setback
    const x=v.offset+t.arm*cos+forward*sin
    const raw=v.s+forward*cos-t.arm*sin
    const s=v.track.circuit?wrapStation(v.track,raw):raw
    const prev=t.contact
    sample(v,t,s,x,p.y+p.slope*(raw-v.s)+p.bank*x,dt)
    // Detect crossings rather than membership. At speed a physics step
    // can span a joint. Both wheel paths may cross it in the same step.
    if(v.track.joints&&t.station!==null&&a>1.3){
      for(const edge of v.track.joints){
        if((s>=edge)===(t.station>=edge))continue
        const time=v.elapsed-dt*clamp((s-edge)/(s-t.station),0,1)
        const level=clamp(.17+.012*a,.16,.52)
        const id=++v.bumpCount
        v.knocks[(id-1)%8]={id,time,side:t.side,front:t.front,level,joint:true}
        v.bump=Math.max(v.bump,level*.27)
        v.bumpLevel=level
      }
    }
    t.station=s
    t.across=x
    const hit=t.contact
    if(hit&&hit!==prev&&a>1){
      const centre=clamp(1-((x-hit.d)/hit.a)**2,0,1)
      const jolt=clamp(hit.depth*12*(.14+.86*centre)*Math.min(1,a/12),0,1)
      v.bump=Math.max(v.bump,jolt)
      v.bumpLevel=jolt
      v.bumpSide=t.side
      v.bumpCount++
      v.knocks[(v.bumpCount-1)%8]={id:v.bumpCount,time:v.elapsed,side:t.side,front:t.front,level:jolt}
    }
    if(!t.initialized){
      t.initialized=true
      v.wheelDrop[i]=t.lastRoad=hit?0:t.road
    }
    v.waterByWheel[i]=t.bare?0:mix(t.water,v.waterByWheel[i],fade)
    water+=v.waterByWheel[i]
    gravel+=t.loose
    shoulder+=t.shoulder
  }
  solveRide(v,p,dt)
  if(dt>0&&v.condition)for(let i=0;i<4;i++)hardLanding(v,v.tyres[i],i)
  for(const t of v.tyres)rough+=Math.abs(t.stroke)*.012+Math.abs(t.velocity)*.004
  v.puddle=water*.25
  v.gravel=gravel*.25;v.shoulder=shoulder*.25
  v.roughness=mix(clamp(rough*12*speedFactor,0,1),v.roughness,fade)
}

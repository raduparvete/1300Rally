import {Object3D,Quaternion,Vector3 as V} from 'three'
import {placeCar,TripodShot} from './photography.js'
import {bodyTargets,obstacles} from './still.js'
import {ticksPerSecond} from './replay.js'
import {clamp} from './stages.js'
import {coverAt} from './surface.js'
import {battleCut,battleCameras,freePerch,PackFrame} from './battle/direction.js'

// Rigging notes for features that deserve a particular side or elevation.
// The numbers are metres along each road, not assumptions about lap time.
const stages={
  transalpina:[[147,-7,1.46],[413,7.1,2.1],[637,-5.7,1.05],[973,6.2,1.89],
    [1157,9.3,5.3],[1458,-7.2,3.68],[1813,6.1,.95],[2012,-8,2.8],
    [2295,8,2.3],[2524,-10.7,6.4],[2829,6.2,1.2],[3166,-6.27,1.47],
    [3478,8.1,3.22],[3749,-7.5,2.34]],
  balea:[
    [384,4.07,1.19],[595,10.5,13],[843,-9,12],[1752,11.3,9.3],[1875,-9,14],
    [2069,11,15],[2295,-4.36,1.15],[2609,5.63,2.1],[2847,11,12],[3029,-6.2,1.86],[3177,10,7.8]
  ],
  santa:[[341,-5,.81],[1030,-5.24,2.77],[1270,5.75,2.53],[2292,-4.21,.92],
    [2652,-5.6,1.35],[2861,4.62,3.8],[3064,-4.77,1.01],[3186,-5.6,2.1]],
  bicaz:[[324,3.8,.87],[415,-3.96,1.24],[612,-8.4,7],[806,10,6],
    [1375,4.92,1.13],[1955,-5.24,2.53],[2338,-4.43,1.38],[2700,3.7,.67]],
  dobrogea:[[160,7.8,1.4],[485,-9,4.5],[1217,7,.8],[1489,-5,1.1],
    [2170,14,7.7],[2352,11,5.8],[3178,-7,1.74]],
  apuseni:[[156,5.13,1.31],[622,-7,4.14],[1000,7.44,6],[1810,4.7,.74],
    [2415,6.8,1.8],[2676,9.3,4.89],[2917,6.43,2.03],[3167,-6.2,1.37],[3482,5.6,1.21]],
  vidraru:[[92,-5.6,1.9],[412,-4.6,2.4],[668,4.6,1.9],[934,-5.2,1.8],[1282,-5.2,1.6],[1571,-4,2.2],[1838,-5.7,1.9],
    [2281,-5.2,1.6],[2512,-6.3,2.2],[2726,3.9,1.7],[2812,-3.9,2.1],[2902,-3.9,1.8],[3074,5.8,1.5],[3331,-5.2,2.9],
    [3572,-4.7,1.9],[3806,4.9,2.1]],
  sighisoara:[[118,6.4,1.5],[392,-7.2,3.1],[655,6.2,1.1],[958,7.6,4.2],[1071,-8.4,5.6],[1126,7.2,2.2],
    [1291,-6.2,1.3],[1552,6.6,2.6],[1802,-6.1,1.4],[1938,7.4,3.9],[2287,6.3,2.9],[2391,-6.4,1.7],
    [2706,5.6,1.2],[2896,-5.9,3.4],[3031,4.9,1.6],[3188,-6.8,2.3],[3405,5.9,2.7],[3566,-5.8,1.5],[3702,6.1,1.3]],
  costila:[[96,5.4,1.4],[262,6.2,2.2],[512,-6.4,1.3],[690,5.2,1.1],[1032,-8.2,3.4],[1286,-8.4,3.1],[1410,6.6,2.4],[1742,-5.4,1.2],
    [2072,7.4,3.6],[2330,-5.8,1.5],[2578,-9,4.2],[2738,8.6,3.2],[3062,-5.2,1.1],[3318,-9.4,4.6],[3716,6.2,2],[4040,-6,1.4],
    [4268,8.2,3.4],[4566,-8.6,3.8],[4772,-8,3],[4876,6.4,2.6]],
  poiana:[[82,6.2,1.5],[236,-6.4,2.2],[384,6,1.2],[632,5.8,2],[772,5.6,1.7],[958,-6.8,2.9],[1046,8.6,3.4],[1212,6.2,1.4],[1386,-5.8,2.4],
    [1640,6.6,2.8],[1926,6.2,1.3],[2236,-6,1.9],[2468,6.4,3.1],[2790,-5.6,1.2],[3018,-6.2,2.2],[3262,8.4,3.2],[3476,-5.8,1.4],[3706,6,2.6],
    [4018,5.6,1.8],[4112,5.8,2.4],[4296,5.6,1.6],[4452,-6,1.2],[4670,8.2,3],[4830,-7.2,2.6],[4934,6,1.5]]
}
const duration=[4.25,4.14,4.71,3.8,5.42,4.02,4.95,3.91,4.46]
const onboard=[null,null,3,null,null,1,null,2,null,null,0,null,null,3]
const pace=t=>Math.round(t*ticksPerSecond)
const at=(tape,q,fraction)=>tape.sample(q.start+(q.end-q.start)*fraction)

// Cut on a recovery. Long flat-out sections need shorter shots than a
// hairpin to keep the car large enough at the ends of the pan.
export function editList(tape){
  const clips=[]
  let start=tape.start
  for(const stop of [...tape.cuts,tape.tick]){
    const first=clips.length
    while(start<stop){
      const index=clips.length
      const pose=tape.sample(start)
      const seconds=Math.min(duration[index%duration.length],Math.max(3,76/Math.max(1,Math.abs(pose.u))))
      let end=Math.min(stop,start+pace(seconds))
      if(tape.battle&&index)end=battleCut(tape,start,end,stop,ticksPerSecond)
      const remainder=stop-end
      if(remainder>0&&remainder<pace(1.86)){
        if(seconds+remainder/ticksPerSecond<5.4&&!(tape.battle&&!index))end=stop
        else end=Math.floor((start+stop)/2)
      }
      clips.push({start,end,index,opening:index===first,closing:end===stop})
      start=end
    }
  }
  return clips
}

const line=new V(),velocity=new V(),inverse=new Quaternion(),extent=new V()
function framingLimit(camera,car,spec){
  inverse.copy(camera.quaternion).invert()
  let spread=0
  for(let i=0;i<8;i++){
    extent.set((i&1?1:-1)*(spec.halfWidth+.105),i&2?1.46:0,(i&4?1:-1)*(spec.halfLength+.048))
      .applyQuaternion(car.quaternion).add(car.position).sub(camera.position).applyQuaternion(inverse)
    const span=Math.max(Math.abs(extent.x)/camera.aspect,Math.abs(extent.y))
    spread=Math.max(spread,span/Math.max(.15,-extent.z))
  }
  return .846*10.125/spread
}
export class PanShot extends TripodShot{
  constructor(station,side,rise,wide=false){
    super({station,side,rise,height:.786,pan:-.13,frameY:.51})
    this.broadcast=true
    this.wide=wide
    this.mic={}
  }
  place(c,car,v,world){
    super.place(c,car,v,world)
    const d=line.subVectors(c.position,this.target).length()
    // A zoom pull as the car passes the operator. Allow space for the
    // tail as it slides away from the line of travel. Frame by horizontal
    // angle on narrower windows and by vertical angle on ultrawide.
    const wide=this.wide?.73:1
    const focal=4.46*d/Math.sqrt(1+(d/26)**2)
    const aspect=Math.min(1,c.aspect*9/16)
    const ideal=clamp(focal*wide,5,109)*aspect
    const limit=framingLimit(c,car,v.spec)
    this.focal=ideal/(1+(ideal/limit)**10)**.1
    c.fov=2*Math.atan(10.125/this.focal)*180/Math.PI
    this.focus=this.wide?0:d
    line.normalize()
    velocity.set(v.v,0,-v.u).applyQuaternion(car.quaternion)
    const h=v.track.sample(this.station).heading
    this.mic.distance=d
    this.mic.radial=velocity.dot(line)
    this.mic.pan=Math.sign(this.side)*(line.z*Math.cos(h)-line.x*Math.sin(h))
    this.mic.front=velocity.set(0,0,-1).applyQuaternion(car.quaternion).dot(line)
    // The pair of microphones stays put as the camera head swings past.
    this.mic.listener??={track:v.track,s:this.station,offset:this.side,
      yaw:-Math.sign(this.side)*Math.PI*.5,cover:coverAt(v.track,this.station)}
    this.pack?.compose(this,c,car)
  }
}

// The line check is evaluated only as each camera is first needed.
// Sampling the whole move avoids cutting to a spectator's view through
// the back of a log pile or catching the gallery wall on the way out.
const positions=[.48,.06,.94,.28,.7,.001,.999]
function scouting(tape,q,spec,track,battle){
  const car=new Object3D()
  return (battle?positions.slice(0,3):positions).map(f=>{
    placeCar(car,at(tape,q,f),track)
    return bodyTargets(car,spec)
  })
}

// A slide can bring the car right past the operator between two of the
// expensive obstruction checks. Test the swept pan target against the
// whole recorded line, including reversals and short off-road excursions.
function panPath(tape,clip,track,targets){
  const car=new Object3D(),path=[]
  const last=clip.end-.001
  for(let tick=clip.start;;tick=Math.min(last,tick+8)){
    placeCar(car,tape.sample(tick),track)
    if(targets&&path.length%2===0){
      // Short narrow obstacles can slip between the three full-body
      // checks. Follow the centre and roof through the intervening pan.
      const centre=new V(0,.77,0).applyQuaternion(car.quaternion).add(car.position)
      if(!path.length||targets.at(-1)[0].distanceToSquared(centre)>.12)
        targets.push([centre,new V(0,1.27,.26).applyQuaternion(car.quaternion).add(car.position)])
    }
    path.push(new V(0,.786,-.13).applyQuaternion(car.quaternion).add(car.position))
    if(tick===last)break
  }
  return path
}
function tooClose(path,eye,battle){
  const delta=new V(),offset=new V()
  for(let i=1;i<path.length;i++){
    delta.subVectors(path[i],path[i-1])
    offset.subVectors(eye,path[i-1])
    // A crane can be well above the convoy but still whip through 180°
    // as a car crosses directly underneath. Allow more room at speed.
    if(battle)delta.y=offset.y=0
    const gap=battle?clamp(delta.length()*ticksPerSecond/8*(battle.finish?.25:.31),4.35,8.9):3.05
    const f=clamp(offset.dot(delta)/Math.max(.00001,delta.lengthSq()),0,1)
    if(offset.addScaledVector(delta,-f).lengthSq()<gap*gap)return true
  }
  return false
}

function* roadside(tape,q,world,track,spec){
  if(tape.battle&&track.circuit){
    const rig=battleCameras(tape,q,track)
    if(!rig.plans)return rig
    return yield* selectCamera(tape,q,world,track,spec,rig.plans,rig)
  }
  const a=at(tape,q,0),b=at(tape,q,.999),m=at(tape,q,.5)
  const [lo,hi]=[Math.min(a.s,b.s),Math.max(a.s,b.s)]
  const gallery=track.gallery?hi>track.gallery[0]&&lo<track.gallery[1]:!!track.tunnels?.some(t=>hi>t.from&&lo<t.to)
  const feature=stages[track.id]?.find(([s])=>s>=lo&&s<hi)
  const reverse=b.s<a.s?-1:1
  const stop=hi-lo<7
  const {index,opening,closing}=q
  const onboardMode=onboard[index%onboard.length]
  if(!opening&&!closing&&!feature&&!stop&&onboardMode!==null)
    return {mode:onboardMode}
  const hand=index%2?1:-1
  const verge=track.width*.5
  const point=feature?.[0]??(opening?Math.max(a.s+8,b.s-3):stop?m.s+7.3*hand:
    closing?b.s-8*reverse:at(tape,q,[.58,.44,.69,.38][index%4]).s)
  const side=feature?.[1]??(hand*(verge+[1.72,.52,1.23,2.36][index%4]))
  const rise=feature?.[2]??(opening?.75:gallery?1.66:[1.37,.79,3.4,1.59,2.57][index%5])
  const plans=[
    [point,side,rise],[point,-side,rise],
    [point+3.4,hand*(verge+.5),1.87],[point-3.1,-hand*(verge+.78),2.71],
    [m.s,hand*(verge+.29),3.7],[m.s,-hand*(verge+.38),3.21],
    [m.s,0,gallery?3.96:11.6]
  ]
  if(opening&&a.s<3&&hi<40){
    // Inside the row of boards. Keep the start truss out of the near
    // foreground, even if a short instant replay ends before the gate.
    const at=hi<6?6.75:Math.max(18,hi-1)
    plans.unshift([at,-verge+.09,1.08],[at,verge-.12,1.18])
  }
  if(gallery)plans.unshift([point,4.02,1.51],[m.s,-4.28,1.64])
  return yield* selectCamera(tape,q,world,track,spec,plans)
}

// Crowd meshes move and are instanced, so the static scenery rays can't
// see them. Reserve the full column a fan can occupy, including a lifted
// flag, along the pan. A person close to the lens fills the whole frame.
export function crowdInShot(crowd,eye,path){
  if(!crowd)return false
  for(const g of crowd.groups){
    for(let i=0;i<g.homes.length;i++){
      const home=g.homes[i],dx=home.x-eye.x,dz=home.z-eye.z
      const dist=dx*dx+dz*dz
      if(dist>100*100)continue
      const flag=crowd.people[g.ids[i]].flag
      const top=home.y+(flag?2.87:2.08),radius=flag?1.13:.64
      if(dist<2.1**2&&eye.y<top+.32)return true
      for(const p of path){
        const x=p.x-eye.x,z=p.z-eye.z
        const f=(dx*x+dz*z)/Math.max(.01,x*x+z*z)
        if(f<=0||f>=1)continue
        const y=eye.y+f*(p.y-eye.y)
        if(y<home.y-.24||y>top+.47*f)continue
        if((dx-f*x)**2+(dz-f*z)**2<(radius+.84*f)**2)return true
      }
    }
  }
  return false
}

function* selectCamera(tape,q,world,track,spec,plans,battle){
  const targets=scouting(tape,q,spec,track,battle),eye=new V()
  const path=panPath(tape,q,track,battle&&targets)
  let cost=battle&&!battle.field?3:8,best
  for(const [s,d,y] of plans){
    const shot=new PanShot(s,d,y,y>4.5)
    shot.anchor(eye,track,world)
    if(battle&&!freePerch(world,eye))continue
    if(tooClose(path,eye,battle)||crowdInShot(world.course?.crowd,eye,path))continue
    let score=0
    for(const group of targets){
      if(eye.distanceToSquared(group[0])<10.89){score=Infinity;break}
      if(world.blocked){
        score+=obstacles(eye,group,world.blocked,cost-score)
        if(battle)yield
      }
      if(score>=cost)break
    }
    if(score>=cost)continue
    cost=score;best=shot
    if(!score)break
  }
  if(!best)return {mode:!battle?.field&&q.index%2?3:2}
  if(battle)best.pack=new PackFrame(tape,q,track,best.anchor(eye,track,world),battle.launch)
  return {mode:2,shot:best}
}

// Centre a pan on the actual instant of lift-off, lockup or impact.
// The same sightline and minimum distance checks as a normal broadcast
// apply to both sides of the road, including the full six-car pack.
export function highlightLens(tape,clip,world){
  const {track,spec}=tape.chapters[0].state
  const {s,v,offset}=tape.sample(clip.tick)
  const hand=Math.abs(offset)>1.24?-Math.sign(offset):Math.abs(v)>1.3?-Math.sign(v):clip.index%2?1:-1
  const flight=clip.kind==='air',sideways=clip.kind==='slide',wet=clip.kind==='spray'
  const side=(track.width*.5+(tape.battle?4.1:flight?3.5:2.33))*hand
  // Give racing lines a higher rear three-quarter and water a ground
  // level pass. The other roadside perch is a fallback for each shot.
  const sweep=clip.kind==='turn'||clip.kind==='brake'||clip.kind==='pass'
  const height=flight?.87:wet?.68:sideways?1.31:clip.family==='crash'?2.15:sweep?3.72:1.04
  const pos=s+(flight?-1.5:sideways?2.3:wet?6.3:sweep?-6.5:3.3)
  const plans=[[pos,side,height],[pos,-side,height],[s-4,-side,2.1],[s-2,side,2.64],
    [s+7,-side,3.8],[s+8,side,4.35],[s-4,-side,6.8],[s+9,side,8.35]]
  const scout=selectCamera(tape,clip,world,track,spec,plans,tape.battle?{field:true}:null)
  let step
  do step=scout.next()
  while(!step.done)
  const lens=step.value.shot
  if(lens){
    lens.aperture=.17
    lens.frameY=flight?.54:.51
  }
  // When neither verge is safe, follow from the chase rig.
  return lens??null
}

export class RallyDirector{
  constructor(tape,world){
    this.tape=tape
    this.world=world
    this.clips=editList(tape)
  }
  scout(clip,groups=Infinity){
    if(clip.camera)return clip.camera
    const {spec,track}=this.tape.chapters[0].state
    const pending=clip.pending??=roadside(this.tape,clip,this.world,track,spec)
    let result
    do result=pending.next()
    while(!result.done&&--groups>0)
    if(result.done){
      clip.pending=null
      return clip.camera=result.value
    }
  }
  at(tick){
    const clip=this.clips.find(q=>q.end>tick)??this.clips.at(-1)
    if(!clip)return {mode:2}
    const camera=this.scout(clip)
    if(camera.shot?.pack)camera.shot.pack.tick=tick
    // The circuit fences and trees can require many rays before finding
    // a clear station. Scout ahead a few sight lines per frame instead of
    // stalling playback on each cut. A seek completes the same work now.
    if(this.tape.battle){
      const step=tick-this.tick,next=this.clips[clip.index+1]
      this.tick=tick
      if(next&&!next.camera&&step>0&&step<ticksPerSecond*.2&&tick-clip.start>=step)
        this.scout(next,clamp(Math.ceil(140*step/(clip.end-clip.start)),1,4))
    }
    return camera
  }
}

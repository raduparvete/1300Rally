import {spatialPoint} from './acoustics.js'
import {hash} from './variation.js'
import {point} from './world/core.js'
import {lots} from './world/marisel.js'
import {paddocks} from './world/paddocks.js'
import {homesteads} from './world/enisala.js'
import {stacks,cabins} from './world/cindrel.js'
import {foundry,oilfield} from './world/circuitLand.js'
import {strokeAt} from './world/oilfield.js'
import {tramway,carAt} from './world/cableway.js'
import {ropeways} from './world/bucegi/cableway.js'
import {blackChurch,oldTown} from './world/poiana/sites.js'
import {relayAt} from './world/bucegi/sites.js'
import {belfry,towerStrokes} from './world/sighisoara/towerClock.js'

const sat=x=>Math.min(1,Math.max(0,x))
const dogs=['dogA','dogB','dogC','dogD']

// How each kind of place carries: level at the source, the distance where it
// has halved, how fast it fades after that, and the top of its spectrum.
export const voices={
  toll:{level:1.1,ref:44,fall:1.5,hz:9000},
  knell:{level:1,ref:48,fall:1.5,hz:6000},
  flock:{level:1.1,ref:30,fall:1.7,hz:12000},
  bleat:{level:.9,ref:30,fall:1.7,hz:8000},
  dog:{level:.85,ref:28,fall:1.6,hz:7000},
  crow:{level:.9,ref:42,fall:1.6,hz:9000},
  moo:{level:1,ref:40,fall:1.6,hz:6000},
  clonk:{level:.7,ref:26,fall:1.6,hz:9000},
  tram:{level:.85,ref:30,fall:1.6,hz:9000},
  pylon:{level:1.7,ref:38,fall:1.6,hz:9000},
  jack:{level:1.25,ref:20,fall:1.8,hz:10000},
  furnace:{level:.5,ref:40,fall:1.5,hz:7000},
  hammer:{level:1.15,ref:42,fall:1.5,hz:7000},
  saw:{level:.75,ref:40,fall:1.6,hz:8000},
  outlet:{level:.8,ref:70,fall:1.35,hz:6000},
  mast:{level:.72,ref:52,fall:1.45,hz:9000},
  // A whole town, not a point: it hardly fades between one bend and the next.
  city:{level:.34,ref:700,fall:1.5,hz:9000},
  roar:{level:.5,ref:26,fall:1.4,hz:15000},
  drip:{level:.5,ref:11,fall:1.5,hz:12000},
  cathedral:{level:.62,ref:150,fall:1.35,hz:5000},
  towerBell:{level:.4,ref:110,fall:1.35,hz:7000},
  raven:{level:.62,ref:34,fall:1.6,hz:8000}
}

// Heard as separate calls. The other kinds run as loops.
const calls=new Set(['hammer','dog','crow','roar','drip','towerBell','raven','cathedral'])

export function carry(kind,d,inside){
  const v=voices[kind]
  return {gain:v.level*(inside?.5:1)/(1+(d/v.ref)**v.fall),hz:Math.min(v.hz,inside?5600:15000)/(1+d*.0042)}
}

// Read the positions from the lists that place the scenery, so a bell or a
// pump always sounds from the thing the driver can see.
export function landmarks(track,ground){
  const list=[]
  const on=(x,y,z,o)=>{list.push({x,y,z,id:list.length,...o});return list.at(-1)}
  const beside=(s,d,h,o)=>{
    const p=point(track.sample(s),d)
    return on(p.x,ground(p.x,p.z)+h,p.z,{s,...o})
  }
  const dog=(s,d)=>beside(s,d,.5,{kind:'dog',voice:dogs[Math.floor(hash(s*7+3)*4)]})
  const sheep=(s,d)=>beside(s,d,.7,{kind:'flock'})
  if(track.id==='apuseni'){
    const [s,d]=lots.find(p=>p[2]==='church')
    beside(s,d,11,{kind:'church'})
    // A dog on some of the farms with a gate to the road, never two together.
    let last=-Infinity
    for(const [s,d,kind,,gate] of [...lots].sort((a,b)=>a[0]-b[0])){
      if(gate===undefined||kind==='church'||s-last<150)continue
      dog(s,d*.7)
      last=s
      if(hash(s+1)<.45)beside(s+9,d*1.2,1.4,{kind:'crow'})
    }
    // The flocks graze on the open slope behind the rails.
    for(const [i,line] of paddocks.entries()){
      const near=line[line.length>>1],end=line.at(-1)
      sheep((line[0][0]+end[0])*.5,Math.sign(near[1])*(Math.abs(end[1])+14))
      if(i%2)beside(end[0]-18,near[1]*1.6,1.2,{kind:'herd'})
    }
  }
  if(track.id==='transalpina')for(const [s,d] of [[1890,-64],[3140,-46],[3420,-58]])sheep(s,d)
  if(track.id==='transalpina')for(const [s,d] of [[2460,-48],[2900,52]])beside(s,d,1.2,{kind:'herd'})
  if(track.id==='dobrogea'){
    let last=-Infinity
    for(const [s,side,d] of homesteads){
      if(s-last<90)continue
      dog(s,side*d*.72)
      last=s
    }
    sheep(1240,-70);sheep(2080,66)
  }
  if(track.id==='santa'){
    for(const [s,side] of cabins)if(hash(s)<.62)dog(s,side*13)
    // Felling goes on in the trees above some of the loading bays.
    for(const i of [2,5,10,14,18])beside(stacks[i][0]+14,stacks[i][1]*46,1.2,{kind:'saw'})
  }
  if(track.id==='balea'){
    const line=tramway(ground)
    for(const sign of [1,-1])on(0,0,0,{kind:'tram',line,sign})
  }
  if(track.id==='costila'){
    for(const line of Object.values(ropeways(ground)))for(const sign of [1,-1])on(0,0,0,{kind:'tram',line,sign})
    // The wind sings in the cables of the relay over the hum of the station.
    on(relayAt.x,ground(relayAt.x,relayAt.z)+22,relayAt.z,{kind:'mast'})
  }
  if(track.id==='poiana'){
    // The great bell of the Black Church carries over the old town, and dogs
    // bark at the last gardens below the forest.
    const {x,z,up}=blackChurch.bell
    on(x,ground(x,z)+up,z,{kind:'cathedral'})
    on(oldTown.x,ground(oldTown.x,oldTown.z)+12,oldTown.z,{kind:'city'})
    for(const [s,d] of [[418,14],[1152,-12],[1716,-11],[2088,13]])dog(s,d)
    for(const [s,d] of [[1300,22],[2560,-19],[3840,21],[4520,-24]])beside(s,d,12,{kind:'crow'})
  }
  if(track.winter){
    const top=belfry(track)
    on(top.x,top.y,top.z,{kind:'towerBell'})
    // Jackdaws in the bare crowns above the road and round the old towers.
    on(top.x+5,top.y+9,top.z-4,{kind:'raven'})
    for(const [s,d,h] of [[770,-27,13],[1340,25,12],[3057,-6,17]])beside(s,d,h,{kind:'raven'})
    for(const [s,d] of [[1848,-11],[2056,12],[2241,-10],[2486,9]])dog(s,d)
  }
  if(track.circuit){
    const gravel=track.surface==='gravel'
    let pump=0,hall=0
    for(const [kind,x,z,,depth,h] of gravel?oilfield:foundry){
      if(kind==='pump')on(x,ground(x,z)+2.2,z,{kind:'jack',index:pump++})
      if(!gravel&&kind==='hall'&&depth>45)on(x,ground(x,z)+h*.6,z,{kind:'hammer',index:hall++})
    }
    if(!gravel)for(const [x,z] of [[-46,-92],[73,-99],[134,-11],[277,109]])on(x,ground(x,z)+7,z,{kind:'furnace'})
  }
  // Water comes through the roof of a gallery and lands beside the road.
  if(track.gallery)for(let s=track.gallery[0]+9,i=0;s<track.gallery[1]-5;s+=17,i++)beside(s,(i%2?1:-1)*track.width*.42,.1,{kind:'drip'})
  // The river runs on from the foot of the dam, far below the crest.
  if(track.dam){
    const {x,z,radius}=track.dam,foot=z-radius+34
    on(x,ground(x,foot)+3,foot,{kind:'outlet'})
  }
  if(track.tunnels)for(const {from,to} of track.tunnels)
    for(let s=from+9,i=0;s<to-5;s+=17,i++)beside(s,(i%2?1:-1)*track.width*.42,.1,{kind:'drip'})
  // The spectators on both verges of the finish rise to meet the car.
  for(const side of [-1,1])beside(track.length+(track.circuit?0:7),side*(track.width*.5+4.5),1.6,{kind:'roar',side})
  return list
}

// One-shot calls between two readings of the clock. Every call has a fixed
// place in time, so a replay or an exported clip hears the same ones.
function every(from,to,period,seed,play,jitter=.6){
  for(let k=Math.floor(from/period)-1;k<=Math.floor(to/period);k++){
    const n=seed*911+k*37,at=(k+jitter*hash(n))*period
    if(from<at&&at<=to)play(n,at-to)
  }
}

export class LandmarkSound{
  constructor(){
    this.loops=new Map()
    this.calls=[]
    this.places=null
    this.time=0
  }
  clear(at){
    for(const a of [...this.loops.values(),...this.calls])this.end(a,at)
    this.loops.clear()
    this.calls.length=0
  }
  // An offline mix is scheduled ahead of its clock, so stop at a given time
  // and unplug only once the source has really finished.
  end(a,at){
    a.node.onended=()=>{a.node.disconnect();a.emitter?.node.disconnect()}
    a.node.stop(at)
  }
  // Source, air, distance and direction. Bypasses the car's own Doppler.
  voice(sound,buffer,loop){
    const c=sound.ctx,node=c.createBufferSource(),gain=c.createGain(),filter=c.createBiquadFilter()
    node.buffer=buffer
    node.loop=loop
    filter.type='lowpass'
    filter.Q.value=.3
    const emitter=spatialPoint(sound,sound.weatherBus)
    const pan=!emitter?c.createStereoPanner?.():null
    node.connect(filter).connect(gain)
    if(emitter)gain.connect(emitter.node)
    else if(pan)gain.connect(pan).connect(sound.weatherBus)
    else gain.connect(sound.weatherBus)
    return {node,gain,filter,emitter,pan,fresh:true}
  }
  place(sound,a,p,cam,inside,now,scale){
    const dx=p.x-cam.position.x,dy=p.y-cam.position.y,dz=p.z-cam.position.z
    const d=Math.max(1,Math.hypot(dx,dy,dz)),{gain,hz}=carry(a.kind,d,inside)
    const set=(q,x,lag)=>{if(a.fresh)q.value=x;else q.setTargetAtTime(x,now,lag)}
    if(a.emitter)a.emitter.world(cam,p.x,p.y,p.z,now,sound.field?.axis)
    else if(a.pan){
      const m=cam.matrixWorld.elements
      set(a.pan.pan,.9*(dx*m[0]+dy*m[1]+dz*m[2])/d,.05)
    }
    set(a.filter.frequency,hz,.07)
    a.gain.gain.setTargetAtTime(gain*scale,now,a.fresh&&!a.loop?.001:.09)
    a.fresh=false
    return d
  }
  call(sound,cam,inside,now,rate,place,name,kind,n,lag=0,scale=1,pitch=1){
    const d=Math.hypot(place.x-cam.position.x,place.y-cam.position.y,place.z-cam.position.z)
    if(carry(kind,d,inside).gain*scale<.012||this.calls.length>=8)return
    const buffer=sound.sampler?.pick(name,n)
    if(!buffer)return
    const a=this.voice(sound,buffer,false)
    Object.assign(a,{kind,p:{x:place.x,y:place.y,z:place.z},scale,pitch})
    this.place(sound,a,a.p,cam,inside,now,scale)
    a.node.playbackRate.value=pitch*rate
    // Sound takes its time to arrive from the far side of a valley.
    const begin=now+Math.max(0,lag+d/343)/rate
    a.node.start(begin)
    a.until=begin+buffer.duration/(pitch*rate)*1.12
    this.calls.push(a)
  }
  update(sound,v,cam,inside){
    const {course,track}=v,takes=sound.takes
    if(!takes?.roarL||!course?.terrain||track.id==='workshop')return
    const now=sound.renderTime??sound.ctx.currentTime
    const t=v.wiper?.clock??v.elapsed,from=this.time,dt=t-from
    if(this.course!==course){
      this.clear(now)
      this.course=course
      this.places=landmarks(track,course.terrain)
    }
    const s=v.s,before=this.s
    this.time=t;this.s=s
    const cut=dt<0||dt>.35
    if(cut)this.clear(now)
    const rate=sound.speed||1
    // The listener's own speed towards or away from each place bends its
    // pitch. Ignore the jump when the picture cuts to another camera.
    const eye=cam.position,old=this.eye??={x:eye.x,y:eye.y,z:eye.z}
    const step=dt>0&&!cut?1/dt:0
    let ux=(eye.x-old.x)*step,uy=(eye.y-old.y)*step,uz=(eye.z-old.z)*step
    if(Math.hypot(ux,uy,uz)>75)ux=uy=uz=0
    old.x=eye.x;old.y=eye.y;old.z=eye.z
    const bend=p=>{
      const x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z
      return 1+(ux*x+uy*y+uz*z)/Math.max(3,Math.hypot(x,y,z))/343
    }
    const cover=1-.75*(v.cover||0),rain=v.climate?.rain||0,calm=1-.65*rain
    const near=[]
    for(const p of this.places){
      if(p.kind==='tram'){
        const d=(p.line.car??carAt)(p.sign,t),q=p.line.at(d,p.line.height(d),p.sign*(p.line.gauge??3.5))
        p.x=q.x;p.y=q.y;p.z=q.z;p.d=d
      }
      const kind=voices[p.kind]?p.kind:null
      if(!kind||calls.has(kind))continue
      const {gain}=carry(kind,Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z),inside)
      if(gain>.02)near.push([gain,p])
    }
    // Keep the four strongest running. The rest of an oil field is masked.
    near.sort((a,b)=>b[0]-a[0])
    const heard=new Set(near.slice(0,4).map(a=>a[1]))
    for(const [p,a] of this.loops)if(!heard.has(p)){
      a.gain.gain.setTargetAtTime(0,now,.12)
      a.idle??=now
      if(a.idle+.8<now){this.end(a,now);this.loops.delete(p)}
    }
    for(const p of heard){
      let a=this.loops.get(p)
      if(!a){
        const set=takes[p.kind]
        if(!set)continue
        const {buffer}=set[(p.index??p.id)%set.length]
        a=this.voice(sound,buffer,true)
        a.kind=p.kind;a.loop=true
        a.gain.gain.value=0
        a.node.start(now,buffer.duration*hash(p.id*17+5))
        this.loops.set(p,a)
      }
      a.idle=undefined
      let scale=cover,pitch=.96+.08*hash(p.id*31+9)
      if(p.kind==='flock')scale*=calm
      if(p.kind==='jack'){
        // The motor digs in as the counterweight comes over the top.
        const heave=Math.sin(strokeAt(p.index,t))
        scale*=.86+.2*heave;pitch*=1-.035*heave
      }
      this.place(sound,a,p,cam,inside,now,scale)
      a.node.playbackRate.setTargetAtTime(pitch*rate*bend(p),now,.05)
    }
    for(let i=this.calls.length-1;i>=0;i--){
      const a=this.calls[i]
      if(now>a.until){this.calls.splice(i,1);continue}
      this.place(sound,a,a.p,cam,inside,now,a.scale*cover)
      a.node.playbackRate.setTargetAtTime(a.pitch*rate*bend(a.p),now,.05)
    }
    if(cut||dt===0)return
    const call=(p,name,kind,n,lag,scale,pitch)=>this.call(sound,cam,inside,now,rate,p,name,kind,n,lag,scale*cover,pitch)
    const seed=v.soundSeed||0
    for(const p of this.places){
      const id=p.id*13+seed
      if(p.kind==='church'){
        every(from,t,2.72,id,(n,lag)=>call(p,'toll','toll',n,lag,.86+.2*hash(n+1),1),.035)
        every(from,t,4.13,id+7,(n,lag)=>call(p,'knell','knell',n,lag,.8+.2*hash(n+1),.94),.03)
      }else if(p.kind==='cathedral'){
        every(from,t,3.9,id,(n,lag)=>call(p,'knell','cathedral',n,lag,.84+.2*hash(n+1),.62),.03)
      }else if(p.kind==='flock'){
        every(from,t,3.7,id,(n,lag)=>{
          if(hash(n+1)>.72)return
          const q={x:p.x+22*(hash(n+2)-.5),y:p.y,z:p.z+22*(hash(n+3)-.5)}
          call(q,'bleat','bleat',n,lag,calm*(.55+.5*hash(n+4)),.86+.3*hash(n+5))
        })
      }else if(p.kind==='herd'){
        // Cattle spread over the grass, each with its own bell and voice.
        every(from,t,8.7+2*hash(p.id),id,(n,lag)=>{
          if(hash(n+1)<.75)call({x:p.x+14*(hash(n+2)-.5),y:p.y,z:p.z+14*(hash(n+3)-.5)},'moo','moo',n,lag,calm,.92+.14*hash(n+5))
        })
        every(from,t,1.9,id+5,(n,lag)=>{
          const cow=Math.floor(hash(n+1)*4)
          if(hash(n+4)<.8)call({x:p.x+18*(hash(id+cow)-.5),y:p.y,z:p.z+18*(hash(id+cow+9)-.5)},'clonk','clonk',n,lag,.6+.5*hash(n+6),.84+.09*cow)
        })
      }else if(p.kind==='crow'){
        every(from,t,8.3+hash(p.id),id,(n,lag)=>{
          if(hash(n+1)<.7)call(p,'crow','crow',n,lag,calm,.93+.1*hash(id+2)+.02*hash(n+5))
        },.4)
      }else if(p.kind==='dog'){
        // It hears the car coming, runs to the gate and sees it off.
        const gap=p.s-s,keen=gap>0?1-sat((gap-30)/85):1-sat((-gap-12)/55)
        if(keen>0)every(from,t,1.35,id,(n,lag)=>{
          if(hash(n+1)<.35+.6*keen)call(p,p.voice,'dog',n,lag,calm*(.75+.3*hash(n+4)),.97+.06*hash(id))
        },.3)
      }else if(p.kind==='hammer'){
        // Four or five blows on one forging, then time to turn the next.
        every(from,t,1.55+.7*hash(p.id*5),id,(n,lag)=>{
          if(Math.floor(n/37)%8<3+2*hash(p.id))call(p,'hammer','hammer',n,lag,.8+.3*hash(n+4),.84+.12*hash(p.id*3)+.03*hash(n+5))
        },.04)
      }else if(p.kind==='towerBell'){
        for(const at of towerStrokes(from,t))call(p,'towerBell','towerBell',Math.round(at),at-t,1,1)
      }else if(p.kind==='raven'){
        every(from,t,7.4+4*hash(p.id*7),id,(n,lag)=>{
          if(hash(n+1)<.62)call({x:p.x+16*(hash(n+2)-.5),y:p.y+5*hash(n+6),z:p.z+16*(hash(n+3)-.5)},'raven','raven',n,lag,calm*(.6+.5*hash(n+4)),.96+.2*hash(n+5))
        })
      }else if(p.kind==='drip'){
        every(from,t,3.1+2*hash(p.id*3),id,(n,lag)=>call(p,'drip','drip',n,lag,.6+.5*hash(n+4),.94+.12*hash(n+5)))
      }else if(p.kind==='tram'){
        // The hanger knocks over the guide wheels at every pylon.
        const last=(p.line.car??carAt)(p.sign,from)
        for(const [d] of p.line.nodes)if((last-d)*(p.d-d)<0)call(p,'pylon','pylon',Math.round(d)+id,0,1,.9+.1*hash(d))
      }else if(p.kind==='roar'&&before!==undefined){
        const line=(track.measuredRoad??track).length-14,lap=track.circuit?Math.floor((s-line)/track.length)-Math.floor((before-line)/track.length):before<line&&s>=line?1:0
        if(lap===1)call(p,p.side<0?'roarL':'roarR','roar',Math.floor(s/track.length)+seed,.03,track.circuit?.7:1,1)
      }
    }
  }
}

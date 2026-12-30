// The listener stays at the Web Audio origin. Express each emitter in the
// active camera's axes, including roll, a shoulder offset or a rear view.
// Distance, air absorption and Doppler already belong to the game mixer.
import {Vector3} from 'three'

const sat=x=>Math.min(1,Math.max(0,x))
export const outputs=['Stereo','Headphones','Headphones Pro']

export function direction(cam,x,y,z,out,axis){
  const m=cam.matrixWorld.elements
  x-=cam.position.x;y-=cam.position.y;z-=cam.position.z
  if(axis)return out.set(axis.rightX*x+axis.rightZ*z,y,axis.rightX*z-axis.rightZ*x)
  return out.set(m[0]*x+m[1]*y+m[2]*z,m[4]*x+m[5]*y+m[6]*z,m[8]*x+m[9]*y+m[10]*z)
}

// The tripod has its own fixed microphone pair. Looking through the
// panning camera instead would keep an approaching car in the centre.
export function tripodAxis(mic){
  const ear=mic?.listener
  if(!ear)return
  const h=ear.track.sample(ear.s).heading+ear.yaw
  return {rightX:Math.cos(h),rightZ:Math.sin(h)}
}

export function spatialPoint(sound,dest){
  const ctx=sound.ctx
  if(!ctx.createPanner)return
  const p=ctx.createPanner()
  if(!p.positionX)return
  p.rolloffFactor=0
  p.channelCount=1
  const v=new Vector3()
  let mode
  const choose=()=>{
    const next=sound.settings?.output==='Stereo'?'equalpower':'HRTF'
    if(mode!==next){p.panningModel=mode=next}
  }
  // The first HRTF panner makes the browser load its ear measurements. Ask
  // for them now, so they are ready before the car makes a sound.
  choose()
  const aim=(x,y,z,t)=>{
    choose()
    // Avoid sweeping through the listener between two film shots.
    const d=Math.hypot(x,y,z)||1
    p.positionX.setTargetAtTime(x/d,t,.019)
    p.positionY.setTargetAtTime(y/d,t,.019)
    p.positionZ.setTargetAtTime(z/d,t,.019)
  }
  p.connect(dest)
  return {node:p,aim,world(cam,x,y,z,t,axis){
    direction(cam,x,y,z,v,axis)
    aim(v.x,v.y,v.z,t)
    return v.length()
  }}
}

// Image paths from trim and glass arrive before the first road reflections.
// The diffuse return uses a stereo, exponentially decaying impulse response.
// This is a filter for the car's own audio. It has no source of its own.
export function roomResponse(ctx,small){
  const rate=ctx.sampleRate
  const buffer=ctx.createBuffer(2,Math.round((small?.072:1.26)*rate),rate)
  let state=31003
  for(let ear=0;ear<2;ear++){
    const a=buffer.getChannelData(ear)
    if(small){
      const paths=ear?[[1.27,.46],[2.43,.34],[3.16,-.22],[4.19,.17]]:
        [[.64,.52],[1.84,.32],[2.76,-.28],[3.85,.14]]
      for(const [length,scale] of paths)a[Math.round(rate*length/343)]=scale
    }
    const first=Math.floor(rate*(small?.005:.028))
    const fall=-6.908/((small?.069:1.13)*rate)
    const level=(small?.091:.028)*Math.sqrt(48000/rate)
    for(let i=first;i<a.length;i++){
      state=Math.imul(state,1664525)+1013904223|0
      a[i]=state/2147483648*level*Math.exp((i-first)*fall)
    }
  }
  return buffer
}

// What comes back from each landscape: how soon, how dense, how long, how
// dark. A gorge answers with separate slaps off its walls. Woodland
// scatters a soft wash. On the open plateau only far slopes reply.
// Under the sky most of the sound leaves for good, so all three stay well
// below the car and die away sooner than in a vault. `low` is where a note
// grows too long for the boulders or trunks to turn it back.
const lands={
  forest:{first:.021,span:1.1,fall:.8,level:.0165,dark:3600,low:210,slaps:[[.047,.078],[.083,.06],[.139,.046],[.21,.03]]},
  gorge:{first:.024,span:1.7,fall:1.25,level:.0155,dark:4700,low:160,slaps:[[.043,.19],[.081,.165],[.128,.14],[.206,.115],[.293,.09],[.42,.066],[.63,.048]]},
  open:{first:.12,span:2.1,fall:1.9,level:.011,dark:2100,slaps:[[.31,.07],[.57,.055],[.93,.04]]},
  gallery:{first:.007,span:2.2,fall:1.75,level:.085,dark:5200,slaps:[[.012,.38],[.024,.31],[.037,.27],[.049,.22],[.075,.17]]},
  town:{first:.013,span:1.2,fall:.85,level:.045,dark:4900,slaps:[[.022,.27],[.041,.21],[.069,.15],[.112,.1]]},
  // Plaster fronts four to eight metres away, with snow on every ledge.
  street:{first:.012,span:1,fall:.68,level:.038,dark:3900,slaps:[[.019,.26],[.033,.2],[.052,.14],[.087,.08]]},
  // A vaulted gateway, ten to twenty metres long and barely wider than a car.
  arch:{first:.006,span:.8,fall:.56,level:.09,dark:4700,slaps:[[.009,.36],[.018,.3],[.029,.23],[.046,.16]]}
}
const scenery={bicaz:'gorge',santa:'forest',apuseni:'forest',balea:'open',transalpina:'open',
  dobrogea:'open',brasov:'town',berca:'open',sighisoara:'forest',vidraru:'gorge',costila:'open',poiana:'forest'}
// The road comes out of the trees above Sighișoara and into its streets.
// At Vidraru it climbs a gorge, crosses the open crest and follows the shore.
export const landOf=(track,s=0)=>track?.winter&&s>1790?'street':track?.dam&&s>track.dam.crest[0]?s<track.dam.crest[1]+20?'open':'forest':scenery[track?.id]??(track?.circuit?'town':'forest')

export function landscapeResponse(ctx,kind){
  const {first,span,fall,level,dark,slaps}=lands[kind],rate=ctx.sampleRate
  const buffer=ctx.createBuffer(2,Math.round(span*rate),rate)
  const scale=level*Math.sqrt(48000/rate)
  let state=70199
  const random=()=>{state=Math.imul(state,1664525)+1013904223|0;return state/2147483648}
  for(let ear=0;ear<2;ear++){
    const a=buffer.getChannelData(ear)
    const start=Math.round(first*rate)
    let y=0
    for(let i=start;i<a.length;i++){
      const t=(i-start)/rate
      // Air and leaves take the top off a little more with every metre.
      const k=1-Math.exp(-2*Math.PI*dark*Math.exp(-1.7*t/fall)/rate)
      y+=k*(random()-y)
      a[i]=y*scale*Math.exp(-6.908*t/fall)*Math.min(1,t/.012+.15)/Math.sqrt(k)
    }
    // Alternate walls reply first in alternate ears. Each slap is a
    // cluster a few milliseconds wide, since no cliff is a mirror.
    slaps.forEach(([at,gain],j)=>{
      const near=(j+ear)%2===0,lag=near?0:.0041+.0016*j
      for(let n=0;n<26;n++){
        const i=Math.round((at+lag+.011*Math.abs(random())*(1+at*3))*rate)
        if(i<a.length)a[i]+=gain*(near?1:.62)*random()*.42
      }
    })
  }
  return buffer
}

function space(sound){
  const ctx=sound.ctx
  if(!ctx.createConvolver)return
  function returnPath(small){
    const sum=ctx.createGain(),ir=ctx.createConvolver(),gain=ctx.createGain()
    gain.gain.value=0
    sum.channelCount=1;sum.channelCountMode='explicit'
    ir.normalize=false
    ir.buffer=roomResponse(ctx,small)
    if(small)sound.direct.connect(sum)
    else{
      // The exterior send must follow the direct signal's distance falloff.
      sound.air.connect(sum)
      sound.fieldSend?.connect(sum)
    }
    sum.connect(sound.filter('highpass',small?97:121,.3))
      .connect(sound.filter('lowpass',small?4230:2820,.15))
      .connect(ir).connect(gain).connect(sound.vehicleBus)
    return gain.gain
  }
  // One convolver per landscape, built when a stage first needs it.
  const built=new Map()
  let send
  function land(kind){
    if(!built.has(kind)){
      if(!send){
        send=ctx.createGain()
        sound.air.connect(send)
        sound.fieldSend?.connect(send)
      }
      const ir=ctx.createConvolver(),gain=ctx.createGain()
      gain.gain.value=0;ir.normalize=false
      ir.buffer=landscapeResponse(ctx,kind)
      send.connect(sound.filter('highpass',lands[kind].low??105,.3)).connect(ir).connect(gain).connect(sound.vehicleBus)
      built.set(kind,gain.gain)
    }
    return built.get(kind)
  }
  return {cabin:returnPath(true),land,lands:built}
}

export function carAcoustics(sound){
  if(!sound.ctx.createPanner)return
  const points=[]
  function add(bus,x,y,z){
    const near=sound.ctx.createGain()
    const point=spatialPoint(sound,near)
    if(!point)return bus
    near.connect(bus)
    points.push({point,near:near.gain,x,y,z})
    return point.node
  }
  const inlet=add(sound.engineBus,0,.68,-1.34)
  const pipe=add(sound.engineBus,-.29,.29,2.1)
  const shift=add(sound.engineBus,.01,.46,-.26)
  const block=add(sound.engineBus,.07,.52,-1.22)
  const roof=add(sound.weatherBus,-.13,1.48,.13)
  const dash=add(sound.roadBus,.19,1,-.53)
  const wheels=[0,1,2,3].map(i=>add(sound.roadBus,i<2?-.72:.72,.32,i%2?1.26:-1.26))
  // Whatever the body is scraping along, at the door on that side.
  const door=add(sound.roadBus,.84,.66,.08)
  // A dragging pipe or a bare hub, wherever it last touched the road.
  const belly=add(sound.roadBus,-.29,.12,1.9)
  const vent=add(sound.roadBus,0,.82,-1.71)
  // Rolling noise reaches the seat through carpet and steel. A stone hits
  // that steel directly, so only the continuous beds are muffled.
  const coats=[]
  const treads=wheels.map(arch=>{
    const coat=sound.filter('lowpass',4000,.4)
    coats.push(coat.frequency)
    coat.connect(arch)
    return coat
  })
  const contacts=wheels.map(arch=>{
    const presence=sound.filter('peaking',1870,.78)
    presence.gain.value=2.7
    presence.connect(arch)
    return presence
  })
  // The footwell and rear wheel tubs share the corner emitters. A
  // second pair of contact points sits just below the seat rails.
  const rails=[-1,1].map(side=>{
    const steel=sound.filter('peaking',462,1.35)
    steel.gain.value=3.1
    const edge=sound.filter('peaking',2160,.79)
    edge.gain.value=3.5
    steel.connect(edge).connect(add(sound.roadBus,side*.73,.16,.08))
    return steel
  })
  const floor=[contacts[0],contacts[2],...rails,contacts[1],contacts[3]]
  const xyz=new Vector3()
  const front=new Set([inlet,block])
  let rooms,touching=1,scuff
  return {inlet,pipe,shift,block,roof,dash,door,belly,vent,wheels,treads,contacts,floor,
    update(v,profile,cam,mic,view,t,set,field){
      const root=view?.ext?.root,camera=view?.cam
      const motor=profile.rearEngine?1.47:profile.engineAt==='middle'?.75:null
      const core=v.spec?.radiatorAt,steam=core==='bed'?.88:core==='nose'?null:profile.rearEngine?1.47:null
      const local=camera?.matrixWorld&&root?.quaternion&&(!mic||field.axis)
      touching=Math.sign(v.hitSide)||touching
      scuff=v.condition?.scuffs?.at?.(-1)??scuff
      for(const slot of points){
        const {point,y}=slot,from=point.node===belly&&scuff||slot
        const x=point.node===door?slot.x*touching:from.x
        const home=point.node===vent?steam:front.has(point.node)?motor:null
        const z=home==null?from.z:home-.12*(point.node===block)
        let d=0
        if(local){
          // Seven metres back, true angles put both sides of the car within
          // a few degrees. Spread them so each wheel keeps its own place.
          xyz.set(x*(mic||cam===0||cam===1?1:2.1),y,z).applyQuaternion(root.quaternion).add(root.position)
          d=point.world(camera,xyz.x,xyz.y,xyz.z,t,field.axis)
        }else if(mic)point.aim(0,0,-1,t)
        else{
          const dx=x+(cam===0?.32:0),dy=y-1.23,dz=z-(cam===1?-.7:cam===0?.06:6.7)
          point.aim(dx,dy,dz,t)
          d=Math.hypot(dx,dy,dz)
        }
        // The near front wheel is much closer than the far rear one. A
        // tripod already has the distance to the whole car.
        if(slot.near)set(slot.near,mic||!d?1:Math.min(1.7,Math.max(.6,((cam===0?1.75:cam===1?1.9:7.1)/Math.max(.7,d))**.85)),.03)
      }
      for(const coat of coats)set(coat,cam===0?3300+5200*(field.opening||0):cam===1?8800:12500,.06)
      const output=sound.settings?.output
      const depth=output===outputs[2]?1:output===outputs[1]?.8:.62
      rooms??=space(sound)
      if(!rooms)return
      const inside=cam===0
      const open=field.opening||0,rock=sound.reflectValues
      const tail=sat(((rock?.[2]||0)+(rock?.[3]||0)-.044)*1.58)
      const roof=v.cover||0
      const room=inside?.255*(1-.83*open)*(profile.loadBay?1.18:1):0
      set(rooms.cabin,depth*room,.031)
      if(v.track.id==='workshop')return
      const ear=mic?.listener??v,kind=landOf(v.track,ear.s),outside=(inside?.27+.5*open:cam===1?.62:1)*depth
      const vault=v.track.gallery||v.track.tunnels?'gallery':v.track.passages?'arch':null
      rooms.land(kind)
      if(vault)rooms.land(vault)
      for(const [name,gain] of rooms.lands)
        set(gain,name===vault?.72*roof*outside:name===kind?(.34+.46*tail)*(1-.8*roof)*outside:0,.12)
    }}
}

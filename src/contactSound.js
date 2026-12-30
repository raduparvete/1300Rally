import {clamp} from './stages.js'
import {hash} from './variation.js'

// The event holds the side and a repeatable take. No new random draws
// when a film cuts to another camera or runs at quarter speed.
const steel=['floorTick','sillTap','panKnock','archRing']
const wheelHits={
  tar:['tarTick','peck','grit','ping'],packed:['crumble','peck','grit','ping'],
  shale:['shard','stones','ping','bounce'],earth:['earthHit','liner','crumble','ping'],
  clay:['clayHit','wetTap','mud','splatter'],wetRock:['wetTap','grit','stones'],silt:['wetTap','splatter'],
  snow:['clod'],ice:['iceChunk','clod'],slush:['splatter','clod','wetTap']
}
const wintry=new Set(['snow','ice','slush'])
const detail=(s,e)=>e.kind==='landing'?1:s.settings?.roadDetail??1

// Project a car-fixed emitter onto the camera's right vector. A rear
// view reverses the arches, a side view separates front and rear instead.
export function orientSound(field,v,view,mic){
  const axis=view?.cam?.matrixWorld?.elements
  field.across=1
  field.along=0
  if(mic||!axis||!v.track.sample)return
  const h=v.field?.heading??v.track.sample(v.s).heading+v.yaw
  const c=Math.cos(h),s=Math.sin(h)
  field.across=clamp(axis[0]*c+axis[2]*s,-1,1)
  field.along=clamp(axis[0]*s-axis[2]*c,-1,1)
}

function layers(e,inside,hood,play,take){
  const {kind,front,force:f,seed}=e
  const pitch=.87+(seed*11%1)*.29
  const arch=inside?1.19:front===hood?1:.88
  switch(kind){
    case 'stone':{
      const k=seed*4|0
      const gain=(.122+.37*f)*arch
      const lag=.007+.018*(1-f)
      play(steel[k],gain,pitch,lag,.86)
      // Some stones skip along the floor towards the transmission tunnel.
      if(f>.4&&seed*7%1<.37)play(steel[(k+1)%4],gain*.54,pitch*1.16,lag+.032+.063*seed,.33)
      else if(f>.58)play(seed>.5?'pepper':'ricochet',gain*.49,.74+.21*seed,lag+.017)
      break
    }
    case 'mud':{
      const gain=(.061+.341*f)*arch
      play(seed>.53?'mudSlap':'mudClout',gain,pitch*(1.07-.21*f),.009)
      if(f>.59)play('spatter',gain*.36,.67+.25*seed,.063,.76)
      break
    }
    case 'water':{
      // The leading wheel punches the pool. Ordinary surface water
      // already feeds continuous surge and spray on this side.
      const level=(.024+.234*f+.306*f*f)*(inside?.91:1)*(front?1:.79)
      if(f>.43)play('bowWave',level*1.24,pitch*(1.28-.31*f))
      else play(seed>.37?'sheet':'spatter',level,pitch*(1.46-.56*f))
      if(f>.71)play('spatter',level*.37,pitch,.062+.061*seed,.68)
      break
    }
    case 'branch':
      play(seed<.48?'limb':'twig',.31+.52*f,pitch)
      play(seed>.37?'leaves':'brush',.124+.28*f,pitch*(.82+.48*f),.031)
      break
    case 'leaves':
      play(seed<.5?'leaves':'brush',(.154+.48*f)*(inside?.89:1),pitch*(.91+.46*f))
      break
    case 'landing':
      play('tyre',.19+.54*f,pitch*(front?.92:.78))
      play(front?'clunk':'drop',.071+.29*f,pitch*1.09,.025,.66)
      // A real flight ends with the whole car on its springs and the road
      // surface bursting out from under it.
      if(f>.42)take?.('touchdown',(inside?2.25:1.9)*(f-.3),pitch*(front?1.04:.94),.002)
      break
    case 'grit':
      play('ricochet',(inside?.48:hood?.38:.23)*f,pitch*1.22)
      play('sillTap',.244*f,pitch*1.45,.017,.57)
      break
    case 'mist':
      play('spatter',(inside?.48:hood?.37:.21)*f,pitch)
  }
}

// The front corner drives into ploughed snow. The blow is dull and low, then
// lumps come up over the bonnet and drum on the glass.
function snowBank(s,v,e,inside,hood,delay,pan,arch){
  const seed=Math.round(e.seed*1e7)+(v.soundSeed||0),clip=s.sampler?.pick('snowBank',seed)
  if(!clip)return
  const f=e.force,level=detail(s,e)
  s.hit(clip,level*(.26+.86*f)*(inside?1.08:hood?1:.9),1.12-.2*f+.08*hash(seed+1),delay,pan,s.roadBus,0,arch,seed)
  if(f>.45)s.duck?.(.24*f,delay)
  for(let i=0;i<Math.round(4.4*(f-.18));i++){
    const lag=.09+.11*i+.13*hash(seed+7+i)
    s.hit(s.sampler.pick('clod',seed+31*i),level*(.1+.3*f*hash(seed+13+i))*(inside?1:hood?.8:.45),.84+.3*hash(seed+19+i),
      delay+lag,.5*pan,s.space?.dash??s.roadBus,0,undefined,seed+i)
  }
}

// A frame can step over both axles. In a live mix, retain their separation.
// An offline mix can put the first transient on the precise contact frame.
export function roadSounds(s,v,cam,mic){
  const log=v.roadContacts,previous=s.contactClock
  s.contactClock=v.elapsed
  s.voices?.underbody?.update(v,cam,mic,previous)
  if(!log||!log.count||!(v.elapsed>previous)||v.elapsed-previous>.22||
     !s.level||s.muted||s.settings?.roadVolume===0)return
  const list=log.events
  if(list.at(-1).at<=previous)return
  const inside=cam===0,hood=cam===1
  const scale=mic?.084:inside?.72:hood?.61:.52
  const across=s.field?.across??1,along=s.field?.along??0
  let origin=s.renderTime!=null?v.elapsed:null
  for(const e of list){
    if(e.at<=previous||e.at>v.elapsed)continue
    origin??=e.at
    const delay=e.at-origin,pan=scale*clamp(across*e.side+along*(e.front?1:-1),-1,1)
    const arch=(e.side>0?2:0)+(e.front?0:1)
    if(e.kind==='bank'){
      snowBank(s,v,e,inside,hood,delay,pan,arch)
      continue
    }
    const bank=wheelHits[e.material]
    if(bank&&s.takes?.shard&&(e.kind==='mud'||e.kind==='stone')){
      // The tread and the floor now share the material, with a much
      // shorter impact here. Let the moving layer supply the tail.
      const seed=Math.round(e.seed*1e7)+(v.soundSeed||0),key=bank[Math.floor(hash(seed)*bank.length)]
      const muted=key==='liner'||key==='wetTap'
      const size=hash(seed+1)
      const energy=e.force*(.39+.61*size)
      const gain=detail(s,e)*(.045+.39*energy)*(inside?1.1:.88)*(muted?.55:1)
      const pitch=1.1-.19*size+.065*hash(seed+2)
      s.hit(s.sampler.pick(key,seed),gain,pitch,delay+.004+.011*hash(seed+3),pan,s.contactBus,0,arch,seed)
      if(energy>.65&&hash(seed+4)<.31){
        const grit=wintry.has(e.material)?'clod':e.kind==='mud'?'splatter':e.material==='packed'?'crumble':'blast'
        s.hit(s.sampler.pick(grit,seed+7),gain*.38,.96*pitch,delay+.022+.044*hash(seed+5),pan,s.contactBus,0,arch,seed+7)
      }
      continue
    }
    layers(e,inside,hood,(name,level,pitch,lag=0,width=1)=>{
      s.hit(s.voices.clips[name],level*detail(s,e),pitch,delay+lag,pan*width,s.contactBus??s.roadBus,0,
        width>.6&&Math.abs(e.side)>.2?arch:undefined,Math.round(e.seed*1e7))
    },(name,level,pitch,lag)=>{
      const seed=Math.round(e.seed*1e7),clip=s.sampler?.pick(name,seed)
      if(clip)s.hit(clip,level,pitch,delay+lag,pan,s.roadBus,0,arch,seed)
    })
  }
}

// Reserve a single remote contact in the field mix. A rival ploughing
// into water or landing next to the player takes priority over arch noise.
export function rivalContact(best,v,previous,last,gain,pan,pitch,delay){
  if(gain<.06||!v.roadContacts?.count||!(v.elapsed>previous)||v.elapsed-previous>.22)return best
  const list=v.roadContacts.events
  for(let i=list.length-1;i>=0;i--){
    const e=list[i]
    if(e.at<=previous||e.at<last+.088)break
    if(e.at>v.elapsed||e.kind==='mist'||e.kind==='grit')continue
    const energy=e.force*gain*(e.kind==='stone'?.26:e.kind==='mud'?.51:1)
    if(energy>(best?.energy??.087))best={e,energy,gain,pan,pitch,delay}
  }
  return best
}
export function rivalSound(mix,best,rate,t){
  const {e,gain,pan,pitch,delay}=best
  const clips=mix.sound.voices.clips
  layers(e,false,false,(name,level,tune,lag=0)=>{
    mix.hit(clips[name],level*.49*gain*detail(mix.sound,e),tune*pitch,delay+lag,pan,rate,t)
  })
}

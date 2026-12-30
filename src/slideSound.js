import {drift} from './takes.js'
import {smooth} from './surface.js'
import {now,winterSlide} from './snowSound.js'

const sat=x=>Math.min(1,Math.max(0,x))

// All speeds here are at the tread in m/s. A rolling tyre moves across
// the contact patch in a drift. A locked one also drags along the road.
// Steering angle by itself is silent.
export function slidingPatch(w){
  const across=Math.abs(w.vy||0)
  const along=Math.abs((w.vx||0)-w.speed)
  const relative=Math.hypot(across,along)
  const pace=Math.max(4,Math.abs(w.vx||0))
  const side=smooth(.018,.114,Math.atan2(across,pace))
  const spin=smooth(.05,.218,along/pace)
  const locked=smooth(.17,.8,1-Math.abs(w.speed)/pace)*sat((pace-4)/4)
  const work=Math.sqrt(sat((w.slipWork||0)/8200))
  // Keep the outside wheel louder as weight shifts through a bend.
  const support=w.bare?0:Math.min(1.45,Math.max(0,w.normal))*(1-sat(w.lift||0))
  const demand=Math.max(side,spin)
  const force=demand*smooth(.28,1.31,relative)*support**.57*work**.66
  const c=w.snow
  if(c)return snowPatch(w,c,{force,relative,locked,side,spin,pace,across})
  const soft=sat(Math.max(w.shoulder||0,w.soil||0))
  const wet=sat((w.wet||0)+.33*(w.wash||0))
  const loose=sat(((w.loose||0)-soft)/.86)*(1-soft)
  const packed=sat(w.bed?.rut||0)
  const hard=1-soft-loose
  const power=force*(.61+.39*sat(relative/9))
  const dry=hard*(1-.88*wet)
  return {
    force,relative,locked,
    rub:power*dry*(.33+.13*side),
    howl:power*dry*(.17+.28*side+.19*locked+.06*spin),
    wet:power*hard*wet*.54,
    stones:power*loose*(1-.79*wet)*(.85-.18*packed),
    mud:power*(loose+soft)*wet*.56,
    grass:power*soft*(1-.58*wet)*.46,
    pitch:.8+.188*sat(pace/29)+.15*sat(across/6)-.126*locked+.071*sat(((w.skin??28)-28)/57),
    grit:soft>.35||loose>.38,damp:wet>.38
  }
}

// The same slip on a winter road. Snow, slush and ice each take their share
// of the sound, and rubber only howls where the wheel is down to the road.
function snowPatch(w,c,{force,relative,locked,side,spin,pace,across}){
  const wet=sat(w.wet||0),power=force*(.61+.39*sat(relative/9))
  const {hard,stones,mud,wet:splash,snow,ice}=winterSlide(c,power,wet)
  const dry=hard*(1-.88*wet)
  return {
    force,relative,locked,
    rub:power*dry*(.33+.13*side),
    howl:power*dry*(.17+.28*side+.19*locked+.06*spin),
    wet:splash,
    stones:power*stones*(1-.79*wet)*.76,
    mud:power*mud*.56,
    grass:0,snow,ice,
    pitch:.8+.188*sat(pace/29)+.15*sat(across/6)-.126*locked,
    grit:stones+mud>.38,damp:wet>.38,
    // Nothing gives way on ice, so there is no first bite to hear.
    quiet:c.ice>.4,white:c.packed+c.loose>.42
  }
}

// Each corner has its own moving microphone, one slip envelope and a
// separate memory of breaking traction and hooking up. A change of grip
// can travel across the car as one side goes from tarmac to the verge.
export function slidingSound(s,start){
  const wheels=Array.from({length:4},(_,i)=>{
    const dest=s.space?.treads?.[i]??s.space?.wheels[i]??s.roadBus
    const voices={}
    for(const [key,name] of Object.entries({rub:'sideRub',howl:'singing',wet:'rainSlip',
      stones:'rockSlide',mud:'soilSlide',grass:'turfSlide'})){
      const bank=s.takes[name]
      // FL, RL, FR, RR. Two takes can be shared diagonally. With
      // three takes, the third recording belongs on the opposite side.
      const buffer=bank[(bank.length===2?i+(i>>1):i)%bank.length].buffer
      voices[key]=s.loop(buffer,dest,start,buffer.duration*((i*.273+.13)%1))
    }
    // Added the first time this wheel slides on a winter road.
    const winter=()=>{
      for(const [key,name] of [['snow','snowSlide'],['ice','iceSlide']]){
        const bank=s.takes[name]
        if(!bank)continue
        const {buffer}=bank[i%bank.length]
        voices[key]=s.loop(buffer,dest,now(s),buffer.duration*((i*.273+.13)%1))
      }
    }
    return {voices,winter,gripping:true,peak:0,changed:-1,load:0}
  })
  let last=-1
  const axle=[-1,-1]
  const accents=[null,null]
  function update(v,cam,mic,field,set){
    const t=v.elapsed,dt=t-last
    const audible=s.level&&!s.muted&&s.settings?.roadVolume!==0&&!v.excursion
    const inside=cam===0
    const trim=inside?1.08:cam===1?1.04:.96
    const valid=last>=0&&dt>=0&&dt<.22&&audible
    if(!valid)axle.fill(-1)
    last=t
    accents.fill(null)
    for(let i=0;i<4;i++){
      const wheel=wheels[i],w=v.tyres[i],p=slidingPatch(w)
      const seed=Math.round(t*120)*31+i*131
      const wobble=drift(t*(3.1+i*.7),i*87+618)
      const flutter=drift(t*9.3+v.s*.13,457+i*149)
      const tune=p.pitch*(.923+.031*i+.105*wobble+.04*flutter)
      const rough=.82+.29*wobble+.15*flutter
      if(!wheel.voices.snow&&p.snow+p.ice>0)wheel.winter()
      else if(wheel.voices.snow&&!s.takes.snowSlide)for(const key of ['snow','ice']){
        wheel.voices[key]?.stop?.()
        delete wheel.voices[key]
      }
      const play=(name,rate,color=1)=>{
        const voice=wheel.voices[name]
        if(!voice)return
        const level=audible?trim*(p[name]||0)*color:0
        // The sources keep turning. Schedule a single release, then skip
        // the pitch and level automation until this material returns.
        if(!level&&!voice.sounding)return
        voice.sounding=level>0
        set(voice.gain,level,level>0?.021:.051)
        if(!level)return
        set(voice.rate,rate*field.source,.033)
      }
      play('rub',.73*tune+.12,rough)
      play('howl',tune,.89+.34*(1-wobble))
      play('wet',tune*.97,rough)
      const shear=.65+.4*sat(p.relative/15)+.15*flutter
      play('stones',shear,rough)
      play('mud',shear*.94,1.23-.39*wobble)
      play('grass',shear*.92,rough)
      play('snow',.7+.34*sat(p.relative/14)+.1*flutter,rough)
      play('ice',.78+.3*sat(p.relative/14)+.08*flutter,rough)
      if(!valid){
        wheel.gripping=p.force<.4
        wheel.peak=0;wheel.changed=t;wheel.load=p.force
        continue
      }
      if(!dt)continue
      // One wheel can hop repeatedly on a rough verge in a single slide.
      // Require a sustained recovery before arming another initial bite.
      wheel.load+=(p.force-wheel.load)*(1-Math.exp(-dt/(p.force>wheel.load?.023:.089)))
      wheel.peak=Math.max(wheel.peak,p.force)
      const loss=wheel.gripping&&wheel.load>.47
      const grip=!wheel.gripping&&wheel.load<.15&&p.relative<1.46
      if(!loss&&!grip)continue
      const held=t-wheel.changed
      wheel.changed=t;wheel.gripping=grip
      const peak=wheel.peak
      wheel.peak=loss?p.force:0
      const k=i%2
      if(w.bare||w.normal<.17||w.lift>.58||v.speed<8||t-axle[k]<.246||
        (grip&&(held<.137||peak<.51)))continue
      // Both wheels can break free in the same frame. Give the initial
      // bite to the more heavily loaded tyre, independent of array order.
      const weight=peak*w.normal
      if(accents[k]&&accents[k].weight>=weight)continue
      if(p.quiet||p.white&&grip)continue
      const kind=p.white?'snowBite':p.grit?(p.damp?'sling':'raking'):p.damp?'wetCatch':loss?'breakaway':'regain'
      // A loose surface stops spraying as the tyre grips. Let the moving
      // gravel fade away instead of replaying the initial dig on every exit.
      if(grip&&p.grit)continue
      const gain=(loss?.24:.19)*(p.grit?1.18:1)*(.5+.5*peak)
      accents[k]={kind,gain,rate:tune*(loss?.91:1.13),i,seed,weight}
    }
    for(let k=0;k<2;k++){
      if(!accents[k])continue
      axle[k]=t
      const {kind,gain,rate,i,seed}=accents[k]
      s.hit(s.sampler.pick(kind,seed),gain,rate,0,0,s.roadBus,.082,i,seed)
    }
  }
  return {update}
}

import {hash} from './variation.js'

// Three lateral pairs run from the front tubs to the seat rails and
// rear tubs. A stone loses speed as it skips. A trapped one starts from
// rest as it rolls out of a recess. Both use the same path for all layers.
export function floorPosition(e,t){
  const u=t+(e.kind==='loose'?-.49:.38)*t*(1-t)
  return {x:e.x+(e.endX-e.x)*u,z:e.z+(e.endZ-e.z)*u}
}

export function floorCurves(e){
  const paths=Array.from({length:6},()=>new Float32Array(33))
  for(let i=1;i<32;i++){
    const t=i/32,{x,z}=floorPosition(e,t)
    const lateral=(x+1)*Math.PI/4
    const fade=Math.min(1,t*21,(1-t)*7)
    for(let j=0;j<3;j++){
      const gap=Math.min(1,Math.abs(z-(j-1)))
      const weight=fade*Math.cos(gap*Math.PI*.5)
      paths[j*2][i]=weight*Math.cos(lateral)
      paths[j*2+1][i]=weight*Math.sin(lateral)
    }
  }
  return paths
}

// A transient excites the nearest rib or heat shield instead of sweeping
// with the abrasive part of the sound.
export function floorNode(e,t){
  const {x,z}=floorPosition(e,t)
  return 2*Math.round(z+1)+(x>0?1:0)
}

function stereoRails(s){
  const leftRight=[-1,1].map(side=>{
    const pan=s.ctx.createStereoPanner?.()
    if(!pan)return s.contactBus
    pan.pan.value=side*.79
    pan.connect(s.contactBus)
    return pan
  })
  return [...leftRight,...leftRight,...leftRight]
}

// The first list is the travelling sound, the second is the material
// hitting the floor. Retain the surface at pickup throughout a replay.
const materials={
  packed:[['dust','fines','ribRoll','skitter'],['crumble','liner','chipHop']],
  shale:[['flint','ribs','gouge','skitter','tumble'],['shard','chipHop','bounce','floorRib']],
  tar:[['tarScuff','dust','fines'],['tarTick','liner']],
  silt:[['silt','wetSkip','sluice'],['wetTap','tarTick']],
  wetRock:[['wetGrit','wetSkip','silt','ribRoll'],['wetTap','bounce','shard']],
  wash:[['wetGrit','wetSkip','wave','silt'],['wetTap','clayHit']],
  water:[['sluice','wave','silt'],['rubberFlap','wetTap']],
  clay:[['slurry','clay','wetGrit','frond'],['clayHit','wetTap']],
  earth:[['dust','meadow','grassDrag','woodRasp'],['earthHit','snapRoot','liner']],
  branch:[['woodRasp','meadow'],['snapRoot','floorRib']],
  fern:[['frond','grassDrag','slurry'],['snapRoot','wetTap']],
  leaves:[['grassDrag','meadow','frond'],['snapRoot','earthHit']],
  snow:[['snowSkim'],['clod']],
  ice:[['snowSkim','skitter'],['iceChunk']],
  slush:[['snowSkim','sluice','slurry'],['clod','wetTap']],
  scrape:[['bashplate','gouge'],['panHit','fastener']],
  loose:[['tumble','ribRoll','ribs'],['chipHop','floorRib','bounce']]
}

export function floorArticulation(e,previous){
  const {kind,material,force,seed}=e
  const key=kind==='loose'?kind:material
  const [slides,taps]=materials[key]??materials.shale
  const random=n=>hash(seed+n*1709)
  const pick=(list,n,avoid)=>{
    const i=Math.floor(random(n)*list.length)
    return list[i]===avoid?list[(i+1)%list.length]:list[i]
  }
  const muted=['earth','clay','silt','leaves','fern','water','wash','snow','slush'].includes(key)
  const light=key==='packed'||key==='tar'
  let form=kind
  if(kind==='stone'||kind==='chips'||kind==='mud'||kind==='wash'){
    const chance=random(30)
    if(e.catching)form='roll'
    else if(chance<.18+.36*force&&!muted)form='scatter'
    else if(chance>.86-.21*Number(light)-.13*(1-force))form='tap'
    else if(chance>.62)form='skip'
    else form='glide'
    if(previous?.form===form&&!e.catching){
      const alternatives=muted||light?['tap','skip','glide']:['tap','skip','glide','scatter']
      form=pick(alternatives,32,form)
    }
  }
  return {form,muted,light,slide:pick(slides,1,previous?.slide),tap:pick(taps,2,previous?.tap)}
}

export function underbodyMix(s){
  const c=s.ctx,channels=s.space?.floor??stereoRails(s)
  const active=new Set()
  let previousShape
  function stop(){
    const now=s.renderTime??c.currentTime
    for(const src of active)src.stop(now)
    active.clear()
    previousShape=undefined
  }
  function play(e,start,level){
    const {seed,force,kind}=e
    const random=n=>hash(seed+n*1709)
    const rate=s.field.source
    const span=e.duration/rate
    const curves=floorCurves(e)
    const shape=previousShape=floorArticulation(e,previousShape)
    const {slide,tap,form,muted,light}=shape
    level*=(light?.62:muted?.77:1)*(.43+.69*random(21))

    function source(name,salt,pitch){
      const src=c.createBufferSource()
      src.buffer=s.sampler.pick(name,seed+salt)
      src.playbackRate.value=pitch*rate
      active.add(src)
      src.onended=()=>active.delete(src)
      return src
    }
    function swipe(name,gain,salt){
      const pitch=Math.min(.696/e.duration,.84+.23*random(salt)+.08*force)
      const src=source(name,salt,pitch)
      // A light stone brushing the belly has little low-frequency energy.
      // Keep that weight for the skid plate and the first body strike.
      let rub=src
      if(!muted&&kind!=='scrape'&&s.filter){
        const hz=(kind==='loose'?204:275)+124*(1-force)
        rub=src.connect(s.filter('highpass',hz,.3))
      }
      // Take a different, uninterrupted portion of each recording. The
      // duration is ground travel time, independent of the output rate.
      const length=e.duration*pitch
      const offset=random(salt+1)*Math.max(0,src.buffer.duration-length)
      // The abrasion carries energy while the chip is pressed against
      // the metal. After a rib it loses contact, then lands more softly.
      // Retain a continuous wash for the wetter passes.
      const lift=.30+.37*random(salt+30)
      const depth=muted?.16:form==='scatter'?.66:.43
      const decay=kind==='loose'?.09:.21+.37*random(salt+31)
      const envelope=curves[0].map((_,i)=>{
        const t=i/(curves[0].length-1)
        const air=Math.max(0,1-Math.abs(t-lift)*6)
        return level*gain*(1-depth*air)*(1-decay*t)
      })
      for(let j=0;j<channels.length;j++){
        const path=curves[j]
        if(!path.some(x=>x>.008))continue
        const g=c.createGain()
        g.gain.value=0
        g.gain.setValueCurveAtTime(path.map((x,i)=>envelope[i]*x),start,span)
        rub.connect(g).connect(channels[j])
      }
      src.start(start,offset,length)
    }
    function strike(name,t,gain,pitch){
      const salt=Math.round(t*1531)+51
      const src=source(name,salt,pitch*(.95+.10*random(salt)))
      const g=c.createGain()
      // The hollow body strikes already carry a long, pitched decay.
      // Damp them under the airier material so the panel cannot ring
      // at a different apparent pitch every time a small stone lands.
      const hollow=name==='liner'||name==='wedge'||name==='wetTap'||name==='railEnd'
      const lightChip=name==='floorRib'||name==='shard'||name==='bounce'
      g.gain.value=level*gain*(hollow?.4:lightChip?.71:1)
      src.connect(g).connect(channels[floorNode(e,t)])
      src.start(start+t*span)
    }
    const bounce=.18+.49*random(17)
    const size=.88+.22*random(6)
    if(form==='tap'){
      // A flake may be thrown straight off after a single touch.
      strike(tap,random(9)*.39,.81,size)
      if(random(3)<.32)strike(tap,.73,.32,size*1.17)
      return
    }
    if(form==='skip'){
      strike(tap,.022,.78,size)
      strike(muted?tap:light?'liner':'bounce',bounce,.43,size*1.05)
      if(random(14)<.36)strike(tap,.91,.24,size*.95)
      if(random(3)<.48)swipe(slide,.33,3)
    }else if(form==='scatter'){
      swipe(slide,.84,3)
      swipe(light?'dust':'fines',(.14+.24*force)*(.66+.56*random(10)),8)
      strike(tap,.014,.47,size)
      strike(light?'crumble':'floorRib',bounce,.20+.18*force,.92+.16*random(9))
      if(random(12)<.28)strike('chipHop',.68+.21*random(13),.22,1.06)
    }else if(kind==='scrape'){
      swipe(slide,.97,3)
      strike('panHit',0,.82,.71)
      strike('fastener',.79,.52,.86)
    }else if(kind==='water'||kind==='wash'){
      swipe(slide,.71,3)
      if(force>.49)swipe(slide==='silt'?'wave':'silt',.36,11)
      if(random(12)<.47)strike(tap,bounce,.47,.86)
    }else{
      swipe(slide,kind==='loose'?.96:.92,3)
      if(random(15)<.17+.38*force)strike(tap,bounce,.36+.17*force,size)
    }
    if(e.catching)strike('wedge',.97,.32,1.04)
    else if(!muted&&kind!=='scrape'){
      const exit=random(18)
      if(exit<.19||kind==='loose')
        strike(exit<.06?'heatShield':exit<.14?'rubberFlap':exit<.19?'fastener':'railEnd',.81+.19*random(24),.33,.9+.2*random(11))
      if(exit>.91)strike('shed',1.04,.19,.92)
    }else if(muted&&force>.57&&random(22)<.14)strike('rubberFlap',.92,.24,.87)
  }
  function update(v,cam,mic,previous){
    const elapsed=v.elapsed,gap=elapsed-previous
    const detail=s.settings?.underbodyVolume??s.settings?.roadDetail??1
    if(gap<0||gap>.22||!detail||!s.level||s.muted||s.settings?.roadVolume===0){
      stop()
      return
    }
    const list=v.roadContacts?.floor?.events
    if(!gap||!list?.length||list.at(-1).at<=previous)return
    const inside=cam===0
    const scale=detail*(inside?1:mic?.22:cam===1?.59:.43)
    const now=s.renderTime??c.currentTime
    let origin=s.renderTime!=null?elapsed:null
    for(const e of list){
      if(e.at<=previous||e.at>elapsed)continue
      origin??=e.at
      const start=Math.max(0,now+s.field.delay+(e.at-origin+.024)/s.speed)
      play(e,start,scale*(.27+.79*e.force))
    }
  }
  return {update,stop}
}

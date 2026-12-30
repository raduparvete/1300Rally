import {ticksPerSecond as hz,replayReader} from './replay.js'
import {highlightLens} from './director.js'
import {clamp} from './stages.js'
import {icon} from './icons.js'
import {tr} from './language.js'
import {momentText} from './momentText.js'

const labels={
  slide:'Drift',air:'Jump',spray:'Splash',speed:'Top speed',turn:'Cornering',brake:'Braking',
  impact:'Impact',break:'Through the barrier',loss:'Body damage',roll:'Rollover',contact:'Contact',
  rack:'Rack released',river:'Into the water',pass:'Overtake',failure:'Mechanical failure',
  finish:'Finish',retired:'Retirement',winner:'Victory',eliminated:'Last lap'
}
const crashes=new Set(['impact','break','loss','roll','contact','rack','river','failure','retired'])
const base={roll:62,river:61,break:55,loss:53,rack:49,impact:31,contact:27,retired:15,failure:19,
  slide:36,air:39,spray:29,pass:22,speed:5,brake:2,turn:5,winner:9,eliminated:8,finish:0}
const slow={roll:.37,river:.38,break:.38,loss:.36,impact:.39,contact:.44,slide:.53,air:.39,spray:.46,pass:.63,speed:.83}
const num=n=>String(n).padStart(2,'0')

function candidate(peak){
  const {kind,tick,force=0}=peak
  if(peak.seat||!(kind in base))return
  // The Battle timeline also contains flags for the other five cars. Keep
  // the player in frame and include close opponents in the moving crop.
  const family=crashes.has(kind)?'crash':kind
  const value=peak.value??(kind==='slide'?50*force:kind==='speed'?200*force:force)
  const detail=kind==='slide'?Math.round(value)+'°':kind==='air'?value.toFixed(2)+' s':
    kind==='speed'||(kind==='impact'||kind==='break')&&peak.value?Math.round(value)+' km/h':
    kind==='turn'||kind==='brake'?(value/9.81).toFixed(2)+' g':''
  const scale=kind==='slide'?value*.56:kind==='air'?value*28:kind==='spray'?value*12:
    peak.seat===0?(kind==='impact'||kind==='contact'?force*6:force):kind==='impact'?value*.19:
    kind==='speed'?value*.022:value*.4
  const title=kind==='loss'||kind==='pass'||kind==='contact'?peak.label?.split(' · ').at(-1):null
  return {kind,tick,family,score:base[kind]+Math.min(25,scale),title:title||labels[kind],detail}
}

function bound(clip,tape){
  const {tick,kind}=clip
  const left=tape.cuts.findLast(t=>t<=tick)??tape.start
  const right=(tape.cuts.find(t=>t>tick)??(tape.tick+1))-1
  const lead=kind==='air'||clip.family==='crash'?.91:1.04
  const tail=clip.family==='crash'?1.31:kind==='air'?1.04:.92
  clip.start=Math.max(left,tick-Math.round(lead*hz))
  clip.end=Math.min(right,tick+Math.round(tail*hz))
  const rate=clip.rate=slow[kind]??.69
  clip.centre=2*(tick-clip.start)/hz/(1+rate)
  clip.duration=2*(clip.end-clip.start)/hz/(1+rate)
  return clip
}

export function editHighlights(tape){
  const end=tape.resultTick??(tape.battle?Math.round(tape.decision*hz):tape.tick)
  const candidates=tape.moments.peaks.map(candidate)
    .filter(p=>p&&p.tick>=tape.start&&p.tick<=end)
    .sort((a,b)=>b.score-a.score||a.tick-b.tick)
  const chosen=[]
  // Never label a slower pass "top speed" just because the fastest one
  // overlaps a more interesting splash or sits against a recovery cut.
  const fastest=candidates.find(p=>p.kind==='speed')
  for(const p of candidates){
    if(chosen.length>=3||chosen.some(c=>c.family===p.family))continue
    if(p.kind==='speed'&&p!==fastest)continue
    if(p.score<14&&chosen.length>=2)continue
    bound(p,tape)
    if(p.duration<.89||chosen.some(c=>c.end+hz*.28>=p.start&&p.end+hz*.28>=c.start))continue
    chosen.push(p)
  }
  if(!chosen.length){
    const kind=tape.retired?'retired':tape.entries?.[0]?.status??'finish'
    const title=labels[kind]??'Finish'
    chosen.push(bound({tick:clamp(end,tape.start,tape.tick),kind,title,detail:'',family:'finish'},tape))
  }
  let time=0
  return chosen.sort((a,b)=>a.tick-b.tick).map((clip,index)=>{
    clip.index=index
    clip.in=time
    time+=clip.duration
    clip.out=time
    return clip
  })
}

// Integrate a smoothstep in real time. Both halves meet at the recorded
// peak with exactly the same slow-motion rate and zero acceleration.
export function clipTime(clip,time){
  const delta=time-clip.in-clip.centre
  const span=delta<0?clip.centre:clip.duration-clip.centre
  const u=span>0?clamp(Math.abs(delta)/span,0,1):0
  const distance=span*(clip.rate*u+(1-clip.rate)*u*u*u*(1-.5*u))
  const rate=clip.rate+(1-clip.rate)*u*u*(3-2*u)
  return {tick:clamp(clip.tick+Math.round(Math.sign(delta)*distance*hz),clip.start,clip.end),rate}
}

export class HighlightFilm{
  constructor(tape,origin,selected=0){
    this.highlights=true
    this.origin=origin
    this.selected=selected
    this.tape=tape
    this.clips=editHighlights(tape)
    this.length=this.clips.at(-1).out
    this.reader=replayReader(tape)
    this.clock=0
    this.rate=1
  }
  markup(){
    const markers=this.clips.map(c=>`<i style="flex:${c.duration.toFixed(3)}"></i>`).join('')
    return `<div class="raceFilm highlights">
      <div class="feature"><i></i>${tr('Highlights')} <span>${this.tape.chapters[0].state.track.name}</span></div>
      <div class="reelTitle" aria-live="polite"></div>
      <div class="shutter"></div>
      <div class="segments">${markers}</div>
      ${this.clips.length>1?`<button class="nextShot" data-act="nextShot"><kbd>→</kbd> ${tr('Next shot')}</button>`:''}
      <button class="skipFilm" data-act="skip" title="${tr('Skip highlights (Enter, Space or Esc)')}"><kbd>Enter</kbd> ${tr('Skip')} ${icon('go')}</button>
    </div>`
  }
  next(){
    this.clock=this.clip?.out??this.length
    return this.clock>=this.length
  }
  render(view,audio,ui,dt){
    const t=this.clock
    const clip=this.clips.find(q=>q.out>t)??this.clips.at(-1)
    const {tick,rate}=clipTime(clip,t)
    const cut=this.clip!==clip
    if(cut){
      audio.stop()
      this.clip=clip
      this.lens=highlightLens(this.tape,clip,view.world)
      view.preroll(this.tape,tick,this.reader)
      ui.querySelector('.reelTitle').textContent=num(clip.index+1)+'   /   '+momentText(clip.title)+(clip.detail?'   ·   '+momentText(clip.detail):'')
      const next=ui.querySelector('.nextShot')
      if(next)next.hidden=clip.index===this.clips.length-1
    }
    const v=this.reader.atTick(tick)
    this.reader.present?.(view)
    const lens=this.lens
    if(lens?.pack)lens.pack.tick=tick
    this.mic=v.excursion?null:lens?.mic
    this.rate=rate
    view.draw(v,2,cut?0:(tick-this.tick)/hz,.27,lens,dt)
    this.tick=tick
    audio.update(v,view.car.sound,2,this.mic,rate,view)
    ui.style.setProperty('--iris',String(Math.max(0,1-t/.15,1-(this.length-t)/.18)))
    ui.style.setProperty('--sweep',String(clamp(t/Math.max(.001,this.length),0,1)))
    this.clock+=Math.min(.1,dt)
    return this.clock>=this.length
  }
}

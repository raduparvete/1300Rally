import {assetBytes} from './assetBytes.js'
import {lines,voiceRate} from './copilotCues.js'

// The radio cuts everything over 3.3 kHz, so 16 kHz holds all of it.
export const radioRate=16000
// Every take ships with the open microphone before and after the words. Two
// lines in one call are blended there. The click of the talk button and the
// noise as it is let go come last in the file, between short silences.
export const lead=Math.round(.13*radioRate),trail=Math.round(.1*radioRate)
export const clicks=Array(4).fill(Math.round(.012*radioRate)),closings=Array(4).fill(Math.round(.115*radioRate))
export const silence=320
const shipped=n=>lead+Math.ceil(n*radioRate/voiceRate)+trail

// Where every take starts and how long it is, in frames of the shipped file.
export function layout(){
  const takes={},click=[],closing=[]
  let at=0
  for(const [id,[,...lengths]] of Object.entries(lines))takes[id]=lengths.map(n=>{
    const place=[at,shipped(n)]
    at+=place[1]
    return place
  })
  for(const [list,lengths] of [[click,clicks],[closing,closings]])for(const n of lengths){
    at+=silence
    list.push([at,n])
    at+=n
  }
  return {takes,click,closing,length:at+silence}
}
const map=layout()
// Seconds from pressing the talk button to the end of the call.
export const spoken=id=>Math.max(...map.takes[id].map(p=>p[1]))/radioRate

// The words of a line follow the line before them after this many seconds.
export const pause={in:.09,now:.04}
const pauseAfter=id=>/^in\d/.test(id)?pause.in:id==='now'?pause.now:.12
export function callLength(ids){
  return ids.reduce((sum,id,i)=>sum+spoken(id)-(i?(lead+trail)/radioRate-pauseAfter(ids[i-1]):0),0)+closings[0]/radioRate
}

// One transmission: button, words, button. `turn` picks the takes.
export function assemble(pcm,ids,turn){
  const parts=ids.map((id,i)=>{const list=map.takes[id];return list[turn(id,i,list.length)%list.length]})
  // Two open microphones overlap for whatever the pause leaves over.
  const over=ids.slice(1).map((_,i)=>Math.max(1,lead+trail-Math.round(pauseAfter(ids[i])*radioRate)))
  const [from,tail]=map.closing[turn('closing',0,4)%4],[press,snap]=map.click[turn('click',0,4)%4]
  const words=parts.reduce((n,p,i)=>n+p[1]-(i?over[i-1]:0),0)
  const out=new Float32Array(words+tail)
  let at=0
  parts.forEach(([start,n],i)=>{
    const into=i?over[i-1]:0,on=i<over.length?over[i]:0
    if(i)at-=into
    for(let k=0;k<n;k++){
      let g=1
      if(k<into)g=Math.sqrt((k+.5)/into)
      if(k>=n-on)g*=Math.sqrt((n-k-.5)/on)
      out[at+k]+=g*pcm[start+k]/32768
    }
    at+=n
  })
  const open=Math.round(.004*radioRate)
  for(let k=0;k<snap;k++)out[k]+=pcm[press+k]/32768
  for(let k=0;k<open;k++)out[k]*=k/open
  for(let k=0;k<tail;k++)out[words+k]=pcm[from+k]/32768
  return out
}

let tape
export function fetchTape(){
  return tape??=unpack().catch(error=>{tape=null;throw error})
}
export const dropTape=()=>{tape=null}
async function unpack(){
  const bytes=await assetBytes('/audio/copilot.webm','Co-driver unavailable')
  const pcm=await new OfflineAudioContext(1,1,radioRate).decodeAudioData(bytes)
  if(pcm.numberOfChannels!==1||pcm.sampleRate!==radioRate)throw Error('Incorrect co-driver audio format')
  const from=pcm.getChannelData(0)
  if(Math.abs(from.length-map.length)>radioRate/8)throw Error('Co-driver lines do not match audio')
  // Half the size of what the decoder returns.
  const out=new Int16Array(map.length)
  for(let i=0;i<Math.min(from.length,out.length);i++)out[i]=Math.max(-32768,Math.min(32767,Math.round(from[i]*32768)))
  return out
}

// The loudspeaker beside the driver. It has a fader of its own and does not
// pass through the car's mix, so nothing of the engine has to make room.
// Set against the engine at full throttle: 2 to 5 dB over it where speech
// lies. Rounding the few highest peaks leaves room for a crash beside it.
const loud=1.75,round=x=>{
  const a=Math.abs(x)
  return a<.3?x:Math.sign(x)*(.3+.12*Math.tanh((a-.3)/.12))
}
export class Radio{
  constructor(sound){
    this.sound=sound;this.on=true;this.volume=1
    this.tape=null;this.wanted=false;this.live=new Set()
  }
  set({copilot=true,copilotVolume=1}={}){
    this.on=copilot;this.volume=copilotVolume
    if(this.gain)this.gain.gain.setTargetAtTime(this.level,this.sound.ctx.currentTime,.02)
    if(!this.on)this.quiet()
    if(this.wanted)this.load()
  }
  get level(){return this.on?loud*this.volume:0}
  // Whether a line would reach the driver's ear.
  get heard(){return !!(this.on&&this.volume&&this.tape&&this.sound.ctx&&this.sound.level&&!this.sound.muted)}

  // 29 MB, so only while there is a stage to call.
  load(){
    this.wanted=true
    if(!this.on||this.tape)return Promise.resolve()
    return fetchTape().then(pcm=>{if(this.wanted)this.tape=pcm}).catch(error=>console.warn('Co-driver missing',error))
  }
  drop(){
    this.wanted=false;this.tape=null
    this.quiet();dropTape()
  }

  play(ids,turn,{cut=false,after=null}={}){
    if(!this.heard)return false
    const {ctx,master}=this.sound,now=this.sound.renderTime??ctx.currentTime
    if(!this.gain){
      this.gain=ctx.createGain()
      this.gain.gain.value=this.level
      // Raising 16 kHz to the output rate leaves a faint image over 13 kHz.
      const smooth=[0,1].map(()=>{const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=4200;f.Q.value=0;return f})
      this.input=ctx.createWaveShaper()
      this.input.curve=Float32Array.from({length:2049},(_,i)=>round(i/1024-1))
      this.input.connect(smooth[0]).connect(smooth[1]).connect(this.gain).connect(master)
    }
    if(cut)this.quiet()
    const samples=assemble(this.tape,ids,turn)
    const buffer=ctx.createBuffer(1,samples.length,radioRate)
    buffer.getChannelData(0).set(samples)
    const src=ctx.createBufferSource(),gain=ctx.createGain(),line={src,gain,end:0}
    src.buffer=buffer
    src.connect(gain).connect(this.input)
    const start=after==null?now:Math.max(now,...[...this.live].map(l=>l.end))+after
    line.end=start+buffer.duration
    src.onended=()=>{this.live.delete(line);gain.disconnect()}
    this.live.add(line)
    src.start(start)
    return true
  }
  quiet(){
    if(!this.live.size)return
    const now=this.sound.renderTime??this.sound.ctx.currentTime
    for(const {src,gain} of this.live){
      gain.gain.setTargetAtTime(0,now,.008)
      src.stop(now+.05)
    }
    this.live.clear()
  }
}

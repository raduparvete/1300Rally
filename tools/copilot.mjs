// Puts the co-driver on the radio. Reads the dry lines from masters/audio and
// writes public/audio/copilot.webm. Needs ffmpeg.
//   node tools/copilot.mjs            write the shipped file
//   node tools/copilot.mjs test.wav   the same as a lossless WAV, to measure
import {spawnSync} from 'node:child_process'
import {stat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {lines,voiceRate as rate} from '../src/copilotCues.js'
import {motors,stage} from '../src/rallyCues.js'
import {layout,lead,trail,radioRate,clicks,closings} from '../src/copilotRadio.js'

const at=path=>fileURLToPath(new URL('../'+path,import.meta.url))
function ffmpeg(args,input){
  const run=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{input,maxBuffer:1<<30})
  if(run.status)throw Error(String(run.stderr))
  return run.stdout
}
function master(name){
  const b=ffmpeg(['-i',at('masters/audio/'+name),'-f','f32le','-ac','1','-ar',rate,'-'])
  return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))
}

let state=1300
const random=()=>{state=(state+0x6d2b79f5)|0;let t=Math.imul(state^state>>>15,1|state);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
const normal=()=>Math.sqrt(-2*Math.log(1-random()))*Math.cos(2*Math.PI*random())
const noise=n=>Float64Array.from({length:n},normal)
const rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)
const peak=x=>{const s=Float64Array.from(x,Math.abs).sort();return s[Math.floor(.995*(s.length-1))]}

function biquad(x,[b0,b1,b2,a1,a2]){
  const y=new Float64Array(x.length)
  let p=0,q=0
  for(let i=0;i<x.length;i++){
    const v=x[i],o=b0*v+p
    p=b1*v-a1*o+q
    q=b2*v-a2*o
    y[i]=o
  }
  return y
}
function section(kind,f,q){
  const w=2*Math.PI*f/rate,c=Math.cos(w),a=Math.sin(w)/(2*q),n=1+a
  if(kind==='peak')return [a/n,0,-a/n,-2*c/n,(1-a)/n]
  const s=kind==='low'?1-c:1+c
  return [s/2/n,(kind==='low'?s:-s)/n,s/2/n,-2*c/n,(1-a)/n]
}
// Butterworth edges on both sides.
const quality={2:[Math.SQRT1_2],4:[.541196,1.306563]}
function band(x,low,high,order=4){
  for(const q of quality[order])x=biquad(biquad(x,section('high',low,q)),section('low',high,q))
  return x
}
function squeeze(x,limit=-26,ratio=7){
  const block=32,attack=Math.exp(-block/(.003*rate)),release=Math.exp(-block/(.11*rate)),n=Math.ceil(x.length/block),level=[]
  let v=0
  for(let i=0;i<n;i++){
    let top=0
    for(let k=i*block;k<Math.min(x.length,(i+1)*block);k++)top=Math.max(top,Math.abs(x[k]))
    const keep=top>v?attack:release
    level.push(v=keep*v+(1-keep)*top)
  }
  return x.map((s,i)=>{
    const u=Math.max(0,Math.min(n-1,i/block-.5)),k=Math.min(n-2,u|0),g=n<2?level[0]:level[k]+(level[k+1]-level[k])*(u-k)
    return s*10**(-Math.max(0,20*Math.log10(g+1e-6)-limit)*(1-1/ratio)/20)
  })
}

// What the microphone hears of the car: the recorded engine and road.
const pick=(bank,name)=>{
  let from=0
  for(const [key,lengths] of Object.entries(bank)){
    if(key===name)return [from,lengths[0]]
    from+=lengths.reduce((a,b)=>a+b)
  }
}
const slice=(pcm,[from,n])=>pcm.subarray(from,from+n)
const even=x=>{const r=rms(band(x,330,3000));return Float64Array.from(x,v=>v/r)}
const engine=even(slice(master('motors.flac'),pick(motors,'rocker'))),floor=even(slice(master('stage.flac'),pick(stage,'floor')))
const car=Float64Array.from({length:Math.min(engine.length,floor.length)},(_,i)=>(.45*engine[i]+.89*floor[i])*.77)

function transmit(dry){
  const front=lead*rate/radioRate,back=trail*rate/radioRate,level=.12/rms(dry)
  const from=Math.floor(random()*(car.length-dry.length-front-back))
  let x=Float64Array.from({length:front+dry.length+back},(_,i)=>(dry[i-front]||0)*level+.0075*car[from+i])
  x=band(x,330,3000)
  const throat=biquad(x,section('peak',1750,1.1))
  x=squeeze(x.map((v,i)=>v+.75*throat[i]))
  let top=peak(x)
  x=band(x.map(v=>Math.tanh(2.6*v/top+.12)-Math.tanh(.12)),360,2850)
  top=peak(x)
  const hiss=band(noise(x.length),500,3300,2),even=rms(hiss),step=.05*rate
  const swell=Array.from({length:Math.ceil(x.length/step)+2},()=>Math.min(2.2,Math.max(.3,1+.4*normal())))
  return x.map((v,i)=>{
    const u=i/step,k=u|0
    return v/top*.5+hiss[i]/even*.0085*(swell[k]+(swell[k+1]-swell[k])*(u-k))
  })
}

// Loudness of the words, BS.1770 with both gates. A word that is shorter than
// one 0.4 s block counts by its loudest one.
export function loudness(x,fs=rate){
  // K weighting for any sample rate.
  const shelf=(()=>{const g=10**(3.999843853973347/20),k=Math.tan(Math.PI*1681.974450955533/fs),q=.7071752369554196,b=g**.4996667741545416,a=1+k/q+k*k
    return [(g+b*k/q+k*k)/a,2*(k*k-g)/a,(g-b*k/q+k*k)/a,2*(k*k-1)/a,(1-k/q+k*k)/a]})()
  const high=(()=>{const k=Math.tan(Math.PI*38.13547087602444/fs),q=.5003270373238773,a=1+k/q+k*k
    return [1,-2,1,2*(k*k-1)/a,(1-k/q+k*k)/a]})()
  const y=biquad(biquad(x,shelf),high),size=Math.round(.4*fs),hop=Math.round(.1*fs),blocks=[]
  for(let s=0;s===0||s+size<=y.length;s+=hop){
    let sum=0
    for(let i=s;i<Math.min(y.length,s+size);i++)sum+=y[i]*y[i]
    blocks.push(sum/size)
  }
  const db=v=>-.691+10*Math.log10(v+1e-12),mean=a=>a.reduce((s,v)=>s+v,0)/a.length
  const heard=blocks.filter(v=>db(v)>-70)
  if(!heard.length)return -70
  const gate=db(mean(heard))-10
  return db(mean(heard.filter(v=>db(v)>gate)))
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const map=layout(),out=new Float32Array(map.length*rate/radioRate),scale=rate/radioRate
  const dry=master('copilot.flac')
  let from=0,top=0,gains=0,takes=0
  for(const [id,[,...lengths]] of Object.entries(lines))lengths.forEach((n,i)=>{
    const voice=transmit(dry.subarray(from,from+n)),gain=10**((-18-loudness(voice))/20)
    from+=n;gains+=gain;takes++
    voice.forEach((v,k)=>{out[map.takes[id][i][0]*scale+k]=v*gain;top=Math.max(top,Math.abs(v*gain))})
  })
  if(from!==dry.length)throw Error('Line lengths do not match the master')
  // The same two noises as the approved sample, at the level of the voice.
  const average=.78
  clicks.forEach((n,i)=>{
    const x=band(noise(n*scale),700,3000,2)
    x.forEach((v,k)=>{out[map.click[i][0]*scale+k]=v*Math.exp(-k/(.003*rate))*.35*average*Math.min(1,(x.length-k)/32)})
  })
  closings.forEach((n,i)=>{
    const x=band(noise(n*scale+2000),600,3300,2).subarray(2000),even=rms(x)
    x.forEach((v,k)=>{out[map.closing[i][0]*scale+k]=v/even*.085*average*Math.min(1,.4+.6*k/(.01*rate),(x.length-k)/(.004*rate))})
  })
  const wav=process.argv[2],file=wav||at('public/audio/copilot.webm')
  const input=['-f','f32le','-ar',rate,'-ac','1','-i','-']
  ffmpeg(wav?[...input,'-ar',radioRate,'-c:a','pcm_s16le',file]:
    [...input,'-ar','48000','-af','aresample=48000:filter_size=64:cutoff=0.99','-c:a','libopus','-b:a','40k','-vbr','on','-application','audio','-compression_level','10',
      '-map_metadata','-1','-fflags','+bitexact','-flags:a','+bitexact',file],Buffer.from(out.buffer))
  console.log((out.length/rate).toFixed(1)+' s,',((await stat(file)).size/1e6).toFixed(2),'MB, peak',top.toFixed(2),'gain',(gains/takes).toFixed(3))
}

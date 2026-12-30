// Cuts the shipped sound files from the lossless masters. Needs ffmpeg.
//   node tools/soundPacks.mjs            all packs
//   node tools/soundPacks.mjs stage dogs the named packs
import {spawn} from 'node:child_process'
import {mkdir,stat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {packs,looped,guard} from '../src/soundPacks.js'
import {cues,clipRate} from '../src/soundBank.js'
import {motors,stage,weather,rate} from '../src/rallyCues.js'
import {underbody} from '../src/floorCues.js'
import {power} from '../src/powerCues.js'
import {traction} from '../src/tractionCues.js'
import {cabin} from '../src/cabinCues.js'
import {impacts} from '../src/impactsCues.js'
import {turbo} from '../src/turboCues.js'
import {impulses,continuous} from '../src/eventCues.js'
import {sites} from '../src/siteCues.js'
import {places} from '../src/placeCues.js'
import {winter,winterPlaces} from '../src/winterCues.js'
import {lakePlaces,lakeSites} from '../src/lakeCues.js'
import {climbPlaces,climbSites} from '../src/climbCues.js'
import {siren} from '../src/sirenCues.js'

const at=path=>fileURLToPath(new URL('../'+path,import.meta.url))
const clips=Object.fromEntries(Object.entries(cues).map(([name,[,n]])=>[name,[n]]))
const masters={
  'garage.wav':clips,'motors.flac':motors,'stage.flac':stage,'weather.flac':weather,'underbody.flac':underbody,
  'power.flac':power,'traction.flac':traction,'cabin.flac':cabin,'impacts.flac':impacts,'turbo.flac':turbo,'impulses.flac':impulses,
  'continuous.flac':continuous,'sites.flac':sites,'places.flac':places,'winter.flac':winter,'winterAir.flac':winterPlaces,
  'lakeAir.flac':lakePlaces,'lake.flac':lakeSites,'climbAir.flac':climbPlaces,'climb.flac':climbSites,
  'siren.flac':siren
}
function ffmpeg(args,input){
  return new Promise((ok,no)=>{
    const child=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y',...args]),out=[]
    let text=''
    child.stdout.on('data',d=>out.push(d))
    child.stderr.on('data',d=>text+=d)
    child.on('error',no)
    child.on('close',code=>code?no(Error(text)):ok(Buffer.concat(out)))
    child.stdin.on('error',()=>{})
    child.stdin.end(input)
  })
}

// Interleaved 16-bit frames of one master, opened once.
const open=new Map()
const master=name=>open.get(name)??open.set(name,ffmpeg(['-i',at('masters/audio/'+name),'-f','s16le','-'])).get(name)
async function takes(pack,name){
  const clip=pack.rate===clipRate
  const file=Object.keys(masters).find(f=>(f==='garage.wav')===clip&&masters[f][name]===pack.cues[name]||clip&&f==='garage.wav')
  const pcm=await master(file),bytes=2*pack.channels
  let offset=0
  for(const [other,lengths] of Object.entries(masters[file])){
    if(other!==name){offset+=lengths.reduce((a,b)=>a+b,0);continue}
    return lengths.map(n=>{
      const part=pcm.subarray(offset*bytes,(offset+n)*bytes)
      offset+=n
      if(part.length!==n*bytes)throw Error('Master too short at '+name)
      return part
    })
  }
}

async function make(name){
  const pack=packs[name],parts=[],bytes=2*pack.channels
  for(const key of Object.keys(pack.cues))for(const take of await takes(pack,key)){
    if(pack.lossless){parts.push(take);continue}
    const turn=looped.has(key),edge=guard*bytes
    parts.push(turn?take.subarray(take.length-edge):Buffer.alloc(edge),take,turn?take.subarray(0,edge):Buffer.alloc(edge))
  }
  const file=at('public'+pack.file)
  const codec=pack.lossless?['-c:a','flac','-compression_level','12']:
    // Left alone, ffmpeg picks 24 kHz for a 32 kHz source and loses the top.
    ['-ar','48000','-af','aresample=48000:filter_size=64:cutoff=0.99','-c:a','libopus','-b:a',pack.channels>1?'160k':'96k','-vbr','on','-application','audio','-compression_level','10']
  await ffmpeg(['-f','s16le','-ar',pack.rate,'-ac',pack.channels,'-i','-',...codec,'-map_metadata','-1','-fflags','+bitexact','-flags:a','+bitexact',file],Buffer.concat(parts))
  return [name,(await stat(file)).size]
}

await mkdir(at('public/audio'),{recursive:true})
const names=process.argv.length>2?process.argv.slice(2):Object.keys(packs)
let total=0
for(let i=0;i<names.length;i+=6)for(const [name,size] of await Promise.all(names.slice(i,i+6).map(make))){
  total+=size
  console.log(name.padEnd(12),(size/1e6).toFixed(2),'MB')
}
console.log('Total'.padEnd(12),(total/1e6).toFixed(2),'MB')

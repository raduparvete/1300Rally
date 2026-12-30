import {assetBytes} from './assetBytes.js'
import {hash} from './variation.js'
import {firings} from './rallyCues.js'
import {pulses} from './powerCues.js'
import {packs,looped,guard,garagePacks,drivePacks,loopPacks,stagePacks,carPacks} from './soundPacks.js'
export {hash}
const cycles={...firings,...pulses}

// Every sound that is in memory, by name. The game and the clip exporter
// share it, because decoded buffers can serve a second audio context.
const library={places:{}}
const shelf=new Map()

// Decode one after another. Unpacked, the larger files take 70 MB each.
let queue=Promise.resolve()
function decode(pack,file){
  // Decoding into the recording's native clock keeps the cue boundaries and
  // integral engine cycles sample accurate even on a 44.1 kHz output device.
  const ctx=new OfflineAudioContext(1,1,pack.rate)
  const job=queue.then(()=>ctx.decodeAudioData(file)).then(pcm=>{
    if(pcm.numberOfChannels!==pack.channels||pcm.sampleRate!==pack.rate)throw Error('Incorrect audio format in '+pack.file)
    return Array.from({length:pack.channels},(_,i)=>splitTakes(ctx,pcm.getChannelData(i),pack.cues,pack.rate,!pack.lossless))
  })
  queue=job.catch(()=>{})
  return job
}

// Fetch in parallel. A pack that was given up while it was still on its way
// must not come back later.
function load(name){
  let entry=shelf.get(name)
  if(!entry){
    const pack=packs[name]
    entry={names:Object.keys(pack.cues)}
    shelf.set(name,entry)
    entry.ready=assetBytes(pack.file,'No '+name+' sound').then(file=>decode(pack,file)).then(([left,right])=>{
      if(shelf.get(name)!==entry)return
      // Stereo recordings are true stereo. Each ear gets its own mono buffer,
      // so the mixer can stand them left and right of the car.
      if(right)for(const key of entry.names)library.places[key]=left[key].map((take,i)=>[take.buffer,right[key][i].buffer])
      else Object.assign(library,left)
    }).catch(error=>{
      if(shelf.get(name)===entry)shelf.delete(name)
      throw error
    })
  }
  return entry.ready
}
function drop(name){
  const entry=shelf.get(name)
  if(!entry)return
  shelf.delete(name)
  const from=packs[name].channels>1?library.places:library
  for(const key of entry.names)delete from[key]
}
// One missing landscape or a missing bell leaves the other sounds playing.
const optional=names=>Promise.all(names.map(name=>load(name).catch(error=>console.warn('Sound missing',error))))

// A handful of sounds for the title screen and the open garage.
export async function fetchRoom(){
  await optional(garagePacks)
  return library
}

// Everything a drive on this track can play. Sounds that belong only to
// another stage or another car leave the memory first.
export async function fetchTakes(track,loops=false,profile=null){
  const own=[...stagePacks[track?.id]??[],...Object.keys(carPacks).flatMap(mark=>profile?.[mark]?carPacks[mark]:[])]
  for(const name of new Set([...Object.values(stagePacks),...Object.values(carPacks)].flat()))if(track&&!own.includes(name))drop(name)
  const extra=optional(own)
  try{
    await Promise.all([...drivePacks,...loops?loopPacks:[]].map(load))
  }catch(error){
    console.warn('Using the base sound bank',error)
    return null
  }
  await extra
  return library
}

// The 24 kHz bank. The car, the garage and the menus play from it, and it
// stands in for the takes if those cannot be loaded.
const banks=new Map()
export function fetchBank(name){
  if(!banks.has(name)){
    const pack=packs[name]
    banks.set(name,assetBytes(pack.file,'Sound recordings unavailable').then(file=>decode(pack,file))
      .then(([bank])=>Object.fromEntries(Object.entries(bank).map(([key,[take]])=>[key,take.buffer])))
      .catch(error=>{banks.delete(name);throw error}))
  }
  return banks.get(name)
}

export function splitTakes(ctx,samples,groups,rate=32000,guarded=false){
  let offset=0
  const takes={}
  for(const [name,lengths] of Object.entries(groups)){
    takes[name]=lengths.map((n,i)=>{
      const buffer=ctx.createBuffer(1,n,rate)
      if(guarded)offset+=guard
      const own=samples.subarray(offset,offset+n)
      const data=buffer.getChannelData(0)
      data.set(own)
      offset+=n
      if(guarded){
        // Compression bends the two ends of a loop by a different amount.
        // Start on what follows the end and blend into the start itself.
        if(looped.has(name)){
          const after=samples.subarray(offset,offset+guard)
          const fade=Math.min(guard>>1,after.length)
          for(let k=0;k<fade;k++)data[k]=after[k]+(own[k]-after[k])*k/fade
        }
        offset+=guard
      }
      return {buffer,rpm:(cycles[name]?.[i]||0)*30*rate/n}
    })
  }
  // A compressed file can unpack a few samples shorter, or end in silence.
  // The guard after the last take absorbs it.
  const over=samples.length-offset
  if(guarded?over<-guard/4||over>rate/8:over)throw Error('Cue lengths do not match audio')
  return takes
}

export function drift(x,seed){
  const k=Math.floor(x),u=x-k
  const a=hash(k+seed),b=hash(k+1+seed)
  return a+(b-a)*u*u*(3-2*u)
}

const family={
  shift:'change',lever:'changeDown',overrun:'lift',tyre:'thump',clunk:'strut',drop:'beam',
  loose:'lash',floorTick:'peck',sillTap:'sill',panKnock:'peck',archRing:'stones',
  pepper:'blast',ricochet:'grit',leaves:'leaf',brush:'leaf',limb:'branch',
  mudSlap:'mud',mudClout:'mud',spatter:'splatter',sheet:'splash',bowWave:'pool',
  crack:'glasshit',dent:'bang',bodyIn:'scrunch',earth:'soil',snap:'wood',split:'wood',
  ring:'steel',bolt:'shear',glassTail:'shards',sheetFlex:'guard',beamRock:'bracket',
  cheers:'crowd',shutter:'click',catch:'couple',strike:'striker',start:'starter',fire:'starter'
}
// Draw a full bag without replacement for each sound. At the boundary
// keep the most recent half of the old bag out of the next few draws.
export function sampler(takes,clips){
  const recent=new Map(),names=new Map()
  let order=0
  for(const [name,clip] of Object.entries(clips)){
    const group=family[name]||name
    if(!cycles[group])names.set(clip,group)
  }
  function pick(name,seed){
    const choices=takes[name]
    if(!choices?.length)return
    const count=choices.length
    let bag=recent.get(name)
    if(!bag){bag={pool:[],last:[]};recent.set(name,bag)}
    if(!bag.pool.length)for(let i=0;i<count;i++)bag.pool.push(i)
    let slot=Math.floor(hash(seed+count*71+order)*bag.pool.length)
    while(bag.last.includes(bag.pool[slot]))slot=(slot+1)%bag.pool.length
    const [index]=bag.pool.splice(slot,1)
    bag.last.push(index)
    if(bag.last.length>(count>>1))bag.last.shift()
    return choices[index].buffer
  }
  return {pick,clear(value=0){order=value;recent.clear()},replace(clip,seed){
    return pick(names.get(clip),seed)??clip
  }}
}

import {assetBytes} from '../assetBytes.js'
import {clamp,mix} from '../stages.js'
import {readTown} from './sighisoara/town.js'
import {roundSurvey} from './sighisoara/relief.js'
import {readRocks} from './bucegi/rocks.js'
import {readWater} from './vidraru/water.js'

// The elevation survey is resampled on a local 16 m grid in a stage-aligned
// coordinate frame. Values are absolute heights in eighths of a metre.
// Adapted Copernicus WorldDEM-30, see public/topography/credits.txt.
const length=577
const middle=(length-1)*.5
export function rangeSampler(data,altitude){
  if(data.byteLength!==length*length*2)throw Error('Missing terrain heights')
  const h=new DataView(data)
  return function elevation(x,z){
    const u=clamp(x/16+middle,0,length-1)
    const v=clamp((z+864)/16+middle,0,length-1)
    const i=Math.min(Math.floor(u),length-2),j=Math.min(Math.floor(v),length-2)
    const p=(j*length+i)*2,q=p+length*2
    const a=mix(h.getUint16(p,true),h.getUint16(p+2,true),u-i)
    const b=mix(h.getUint16(q,true),h.getUint16(q+2,true),u-i)
    return mix(a,b,v-j)*.125-altitude
  }
}

// Eroded residuals are relative to the 16 m survey. At six-metre pitch
// the stored byte is a signed quarter metre measured from 128. Fade the
// correction into the unmodified outer ring before reaching the map edge.
export function mountainSampler(buffer){
  if(buffer.byteLength!==1024*1024)throw Error('Missing mountain relief')
  const h=new Uint8Array(buffer)
  return function incision(x,z){
    const u=x/6+511.5,v=(z+864)/6+511.5
    const margin=Math.min(u,v,1023-u,1023-v)
    if(margin<=0)return 0
    const i=Math.floor(u),j=Math.floor(v),p=i+1024*j
    const a=mix(h[p],h[p+1],u-i)
    const b=mix(h[p+1024],h[p+1025],u-i)
    return (mix(a,b,v-j)-128)*.25*Math.min(1,margin/24)
  }
}
const urls={
  transalpina:['/topography/transalpina.bin','/topography/transalpina-land.bin','/topography/transalpina-ridges.bin'],
  balea:['/topography/balea.bin','/topography/balea-land.bin','/topography/balea-relief.bin'],
  apuseni:['/topography/apuseni.bin','/topography/apuseni-land.bin'],
  bicaz:['/topography/bicaz.bin','/topography/bicaz-land.bin'],
  dobrogea:['/topography/dobrogea.bin','/topography/dobrogea-land.bin'],
  sighisoara:['/topography/sighisoara.bin','/topography/sighisoara-land.bin','/topography/sighisoara-town.json'],
  vidraru:['/topography/vidraru.bin','/topography/vidraru-land.bin','/topography/vidraru-ridges.bin','/topography/vidraru-water.json'],
  costila:['/topography/costila.bin','/topography/costila-land.bin','/topography/costila-ridges.bin','/topography/costila-rocks.bin'],
  poiana:['/topography/poiana.bin','/topography/poiana-land.bin','/topography/poiana-ridges.bin','/topography/poiana-town.json']
}
const cache=new Map()
async function heights(url,name){
  return assetBytes(url,'Terrain unavailable for '+name)
}
export async function loadRange(track){
  const files=urls[track.id]
  if(!files||track.layby)return
  if(!cache.has(track.id)){
    const [raw,cover,correction,water]=await Promise.all(files.map(path=>heights(path,track.name)))
    const survey=track.winter?roundSurvey(raw,track.startAltitude):rangeSampler(raw,track.startAltitude)
    if(cover.byteLength!==640*640*2)throw Error('Missing ground cover')
    survey.land=new Uint8Array(cover)
    if(track.winter)survey.town=readTown(correction)
    else if(track.dam)Object.assign(survey,{ridges:correction,water:readWater(water)})
    else if(track.id==='transalpina'||track.hillclimb)Object.assign(survey,{ridges:correction,rocks:track.id==='costila'?readRocks(water):null,town:track.id==='poiana'?readTown(water):null})
    else if(correction)survey.incise=mountainSampler(correction)
    cache.set(track.id,survey)
  }
  return cache.get(track.id)
}

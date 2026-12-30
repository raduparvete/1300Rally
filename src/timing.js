import {clamp,mix} from './stages.js'
import {ticksPerSecond} from './replay.js'

// The eight-stage rally has its own total. Leave earlier rallies and
// individual records in the same driver's save.
export const rallyKey='rally-r10'
// Stage PBs are per surface forecast. A mixed event can only beat an
// event with the same choices on the same legs. Keep both uniform keys
// backwards compatible in their respective times stores.
export function eventKey(choices,stageCount){
  if(!choices?.length||choices.every(x=>x===choices[0]))return rallyKey
  const mask=Array.from({length:stageCount},(_,i)=>+(choices[i]??choices.at(-1)))
  return rallyKey+'.'+mask.join('')
}
export const recordKey=t=>t.recordsId||t.id
// A revised powertrain starts fresh comparisons only for the affected
// car. Older records stay in place, as do the paint and car preferences.
// A Battle car carries its donor's class in its dynamics and keeps its own times.
const clockClass=car=>car.battle?car.id:car.dynamics?.timingClass??car.id
export const weatherKey=dynamic=>dynamic?'.weather1':''
// Arcade has more grip and four aids, so its times stand apart. Those driven
// before there was a choice belong to Simulation and keep their names.
export const modeKey=easy=>easy?'.arcade1':''
export const timesKey=(car,dynamic=false,easy=false)=>'times.'+clockClass(car)+weatherKey(dynamic)+modeKey(easy)
export const lineKey=(car,t,dynamic=false,easy=false)=>'line.'+clockClass(car)+'.'+recordKey(t)+weatherKey(dynamic)+modeKey(easy)
const millis=t=>Math.round(t*1000)
const stamp=t=>millis(t)/1000
export function time(t){
  if(!Number.isFinite(t))return '–:––.–––'
  const ms=millis(t)
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
export function difference(t,precision=3){
  if(!Number.isFinite(t))return '—'
  const amount=Math.abs(t).toFixed(precision)
  return (Number(amount)===0?'±':t>0?'+':'−')+amount
}
export function sectors(run){
  if(!run?.splits||run.splits.length!==2)return []
  // Form intervals from the displayed timing stamps. Subtracting before
  // rounding can make the printed sectors miss the total by a millisecond.
  const [a,b]=run.splits.map(millis)
  return [a/1000,(b-a)/1000,(millis(run.time)-b)/1000]
}
const sum=times=>times.reduce((a,b)=>a+millis(b),0)/1000
// Older rallies stored unrounded splits. Use the same convention when
// presenting those times as when deciding whether a new run beats them.
export const rallyTime=record=>record?.splits?.length?sum(record.splits):record?.time

// The table always refers to the previous benchmark even when the new
// time beats it. Rally splits are individual stage times. Trial splits
// are cumulative times measured at each of the two timing lines.
export function classify(v,records,full,times,stageCount,choices){
  const key=recordKey(v.track)
  const totalKey=eventKey(choices,stageCount)
  const before=records[key],rally=records[totalKey]
  const best=!before||millis(v.time)<millis(before.time)
  const total=full?sum(times):stamp(v.time)
  const complete=full&&times.length===stageCount
  const rallyBest=complete&&(!rally||total<rallyTime(rally))
  const sectorsNow=sectors(v),earlier=sectors(before)
  const reference=full?rally?.splits?.map(stamp)||[]:earlier
  let target=before&&stamp(before.time)
  if(full)target=complete?rallyTime(rally):reference.length>=times.length?sum(reference.slice(0,times.length)):undefined
  if(best){
    records[key]={time:v.time,splits:[...v.splits]}
    if(v.spec?.setup)records[key].setup=v.spec.setup
  }
  if(rallyBest)records[totalKey]={time:total,splits:times.map(stamp)}
  const current=full?times.map(stamp):sectorsNow
  return {total,best,rallyBest,complete,times:current,reference,target,previous:before,
    sectors:sectorsNow,previousSectors:earlier,deltas:current.map((x,i)=>x-reference[i])}
}

// Compact, read-only path for comparison with a personal best. Time is
// the 120 Hz tick number, distance in centimetres, line in millimetres.
// A normal pose takes 12 bytes. The leading byte is the tick interval,
// followed by signed travel in cm. A zero interval carries absolute
// coordinates and the penalty for starts, recoveries and long gaps.
// Nine pose bytes are identical in the old and new representations.
const format=2,maxPoints=50000,poseBytes=9
const byte=x=>clamp(Math.round(x),-127,127)
const int24=(data,i,n)=>{data.setUint8(i,n>>>16);data.setUint16(i+1,n&65535)}
const uint24=(data,i)=>data.getUint8(i)*65536+data.getUint16(i+1)
export function packLine(tape){
  const n=tape.trace.length
  if(tape.start||n<2||n>maxPoints||tape.trace.at(-1).tick!==tape.tick)return null
  const buffer=new ArrayBuffer(n*17),data=new DataView(buffer)
  let k=0,lastTick=0,lastCm=0,penalty=0
  for(const p of tape.trace){
    const cm=Math.round((p.s+5)*100),ds=cm-lastCm,dt=p.tick-lastTick
    if(p.penalty>1275||cm<0||cm>0xffffff||p.tick>0xffffff)return null
    if(k&&dt>0&&dt<=255&&ds>=-32768&&ds<=32767&&p.penalty===penalty){
      data.setUint8(k,dt)
      data.setInt16(k+1,ds)
      k+=3
    }else{
      data.setUint8(k,0)
      int24(data,k+1,p.tick)
      int24(data,k+4,cm)
      data.setUint8(k+7,p.penalty/5)
      k+=8
    }
    lastTick=p.tick;lastCm=cm;penalty=p.penalty
    data.setInt16(k,p.outside?-32768:Math.round(p.offset*1000))
    data.setInt16(k+2,Math.round(p.yaw*1e4))
    data.setInt8(k+4,byte(p.roll*730))
    data.setInt8(k+5,byte(p.pitch*730))
    data.setInt8(k+6,byte(p.heave*1000))
    data.setInt8(k+7,byte(p.steer*200))
    data.setUint8(k+8,Math.round(p.brake*255))
    k+=poseBytes
  }
  const bytes=new Uint8Array(buffer,0,k)
  let raw=''
  for(let i=0;i<bytes.length;i+=0x4000)raw+=String.fromCharCode(...bytes.subarray(i,i+0x4000))
  return {format,points:btoa(raw)}
}
function seek(points,field,x){
  let lo=0,hi=points.length-1
  while(lo+1<hi){
    const i=(lo+hi)>>1
    if(points[i][field]<=x)lo=i
    else hi=i
  }
  return lo
}
export class PersonalLine{
  constructor(points){
    this.points=points
    this.end=points.at(-1).time
    // Take the first crossing of a distance. Waiting, rolling backwards
    // and returning to the road must not refund time already lost.
    this.sections=[]
    let far=-Infinity
    for(let i=0;i<points.length;i++){
      const p=points[i]
      if(p.s<=far)continue
      far=p.s
      this.sections.push({s:p.s,i})
    }
  }
  delta(s,clock){
    if(s<=0)return clock
    if(s>=this.sections.at(-1).s)return clock-this.end
    const index=seek(this.sections,'s',s)
    const near=this.sections[index]
    if(near.s===s)return clock-this.points[near.i].time
    const next=this.sections[index+1].i
    const a=this.points[next-1],b=this.points[next]
    return clock-mix(a.time,b.time-(b.penalty-a.penalty),clamp((s-a.s)/(b.s-a.s),0,1))
  }
  pose(clock){
    if(clock<0||clock>this.end)return null
    const i=seek(this.points,'time',clock)
    const a=this.points[i],b=this.points[i+1]
    if(clock<b.time&&(a.penalty!==b.penalty||a.outside||b.outside))return null
    const f=clamp((clock-a.time)/(b.time-a.time),0,1)
    const read=key=>mix(a[key],b[key],f)
    const d=b.yaw-a.yaw
    return {s:read('s'),offset:read('offset'),yaw:a.yaw+Math.atan2(Math.sin(d),Math.cos(d))*f,
      steer:read('steer'),brake:read('brake'),heave:read('heave'),roll:read('roll'),pitch:read('pitch')}
  }
}

export function unpackLine(record,track,best){
  const legacy=record?.format===1
  if(!best||!legacy&&record?.format!==format||typeof record.points!=='string'||
    record.points.length>4*Math.ceil(maxPoints*17/3))return null
  let bytes
  try{bytes=Uint8Array.from(atob(record.points),s=>s.charCodeAt(0))}catch{return null}
  const data=new DataView(bytes.buffer),points=[]
  let tick=0,cm=0,penalty=0
  for(let k=0;k<bytes.length;){
    const header=k,dt=legacy?0:bytes[k++]
    if(points.length>=maxPoints)return null
    if(legacy){
      if(k+16>bytes.length)return null
      tick=uint24(data,k)
      cm=uint24(data,k+3)
      penalty=bytes[k+15]*5
      k+=6
    }else if(!dt){
      if(k+7+poseBytes>bytes.length)return null
      tick=uint24(data,k)
      cm=uint24(data,k+3)
      penalty=bytes[k+6]*5
      k+=7
    }else{
      if(!header||k+2+poseBytes>bytes.length)return null
      tick+=dt
      cm+=data.getInt16(k)
      k+=2
    }
    const time=tick/ticksPerSecond+penalty,s=cm*.01-5
    const mm=data.getInt16(k),outside=mm===-32768,offset=outside?0:mm*.001
    const last=points.at(-1)
    if(s< -4.01||s>track.length+.01||Math.abs(offset)>track.width+4||
      last&&(last.time>=time||last.penalty>penalty))return null
    points.push({time,s,offset,outside,penalty,yaw:data.getInt16(k+2)*.0001,roll:data.getInt8(k+4)/730,
      pitch:data.getInt8(k+5)/730,heave:data.getInt8(k+6)*.001,steer:data.getInt8(k+7)*.005,
      brake:bytes[k+8]/255})
    k+=poseBytes+(legacy?1:0)
  }
  if(points.length<2)return null
  const end=points.at(-1)
  if(points[0].s!==0||Math.abs(end.s-track.length)>.001||Math.abs(end.time-best.time)>.0005)return null
  return new PersonalLine(points)
}
